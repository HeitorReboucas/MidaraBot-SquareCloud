// O SITE DA ACTIVITY (pedido do dono, 26/11/2026): o mesmo processo do bot também serve a página da Activity do Discord
// (web/publico/) e a API dela. Na Square Cloud o site sai em https://<SUBDOMAIN>.squareweb.app (squarecloud.app), e no
// Developer Portal o "URL Mapping" da Activity aponta "/" para esse endereço. O Discord abre a página num iframe em
// https://<id do app>.discordsays.com e repassa tudo para cá; por isso os caminhos da página são relativos.
//
//   GET  /                     a página (web/publico/index.html) e os arquivos dela (cozinha.js, estilo.css)
//   GET  /arte/...             a arte da cozinha em WebP leve (os PNG do projeto têm 1-2 MB): utensílios, ingredientes,
//                              mascote e qualquer emoji (a arte própria ou o Twemoji)
//   GET  /api/config           o id do app (a página precisa dele para falar com o Discord)
//   POST /api/token            troca o código do login do Discord pela identidade da pessoa e devolve uma SESSÃO
//   GET  /musica.mp3           a música de fundo (Apple Cider, CC0; assets/atividade/)
//   GET  /arte/avatar/<id>     a foto do Discord de quem entrou (para a sala e a dupla)
//   GET  /api/estado           a partida da pessoa, a tela inicial ou a sala (?sala=<instância da Activity> marca que
//                              a pessoa está nela: a página pergunta a cada segundo); só olha, nunca começa o relógio
//   POST /api/comecar          a tela inicial: Começar ({ com?: id } chama alguém da sala para cozinhar junto)
//   POST /api/jogar            um clique ({ valor }), julgado pelo motor dos minigames
//   GET  /api/imagem/<id>      o prato pronto do fim
//   POST /mercadopago          o aviso de pagamento do Mercado Pago (o Pix da Onyra; src/sistemas/pagamentos.ts)
//
// Precisa no ambiente: DISCORD_CLIENT_ID e DISCORD_CLIENT_SECRET (OAuth2 do Developer Portal). Porta: PORT (a Square
// Cloud define), senão ATIVIDADE_PORTA, senão 80. ATIVIDADE_DEMO=1 (só no `npm run atividade:demo`) libera o login de
// mentira "demo" (e "demo:<nome>", outra pessoa de mentira, para testar a dupla em duas abas).

import { avisoDoMercadoPago } from "../sistemas/pagamentos.ts";
import { assinaturaValida } from "../sistemas/mercadopago.ts";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { colecao } from "../data/banco.ts";
import { PASTA_EMOJIS } from "../data/emojis.ts";
import { pngDoEmoji } from "../ui/icone.ts";
import { atualizarInstancia, avatarDe, comecarNaCozinha, estadoDaCozinha, imagemGuardada, jogarNaCozinha, lembrarPessoa, salaDoUsuario } from "./cozinha.ts";
import type { Configuracao, RespostaDoToken } from "./tipos.ts";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const PASTA_PUBLICA = path.join(RAIZ, "web", "publico");
const PASTA_DA_COZINHA = path.join(RAIZ, "assets", "cozinha");
const MUSICA = path.join(RAIZ, "assets", "atividade", "musica.mp3");

const demo = () => process.env.ATIVIDADE_DEMO === "1";
export const USUARIO_DEMO = "demo";

// ---------------- Sessões ----------------
// A sessão é um texto aleatório que a página manda em cada pedido. Fica no banco (coleção "atividade-sessoes"), para
// sobreviver ao bot reiniciar (deploy): só na memória, quem estava na tela inicial apertava Começar e nada acontecia
// (27/11/2026). Se mesmo assim ela sumir (expirou), a página faz o login de novo sozinha e repete o pedido.

const SESSOES = colecao<{ usuario: string; expira: number }>("atividade-sessoes");
const SEIS_HORAS = 6 * 60 * 60_000;
export function abrirSessao(usuario: string, agora = Date.now()): string {
  for (const [s, x] of SESSOES.todos()) if (x.expira < agora) SESSOES.apagar(s);
  const sessao = randomBytes(24).toString("base64url");
  SESSOES.gravar(sessao, { usuario, expira: agora + SEIS_HORAS });
  return sessao;
}
export function usuarioDaSessao(cabecalho: string | undefined, agora = Date.now()): string | null {
  const s = cabecalho?.startsWith("Bearer ") ? cabecalho.slice(7) : null;
  if (!s || !/^[\w-]{20,64}$/.test(s)) return null;
  const x = SESSOES.pegar(s);
  return x && x.expira >= agora ? x.usuario : null;
}

/** O login da Activity: o código que o Discord deu à página vira um token (com o segredo do app, que só o bot tem). */
async function trocarCodigo(codigo: string): Promise<{ ok: true; resposta: RespostaDoToken } | { ok: false; status: number; erro: string }> {
  if (demo() && codigo === "demo") {
    lembrarPessoa(USUARIO_DEMO, "Akemi", null);
    return { ok: true, resposta: { access_token: "demo", sessao: abrirSessao(USUARIO_DEMO) } };
  }
  const outro = demo() ? /^demo:([a-z]{1,12})$/.exec(codigo) : null;
  if (outro) {
    const u = `demo-${outro[1]}`;
    lembrarPessoa(u, outro[1]![0]!.toUpperCase() + outro[1]!.slice(1), null);
    return { ok: true, resposta: { access_token: "demo", sessao: abrirSessao(u) } };
  }
  const id = process.env.DISCORD_CLIENT_ID;
  const segredo = process.env.DISCORD_CLIENT_SECRET;
  if (!id || !segredo) return { ok: false, status: 503, erro: "Falta DISCORD_CLIENT_SECRET (ou DISCORD_CLIENT_ID) no ambiente do bot." };
  const token = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id, client_secret: segredo, grant_type: "authorization_code", code: codigo }),
  }).then((r) => (r.ok ? (r.json() as Promise<{ access_token?: string }>) : null)).catch(() => null);
  if (!token?.access_token) return { ok: false, status: 401, erro: "O Discord não aceitou o login." };
  const eu = await fetch("https://discord.com/api/users/@me", { headers: { Authorization: `Bearer ${token.access_token}` } })
    .then((r) => (r.ok ? (r.json() as Promise<{ id?: string; username?: string; global_name?: string | null; avatar?: string | null }>) : null)).catch(() => null);
  if (!eu?.id) return { ok: false, status: 401, erro: "Não deu para saber quem é você." };
  lembrarPessoa(eu.id, eu.global_name || eu.username || "Alguém", eu.avatar ?? null);
  return { ok: true, resposta: { access_token: token.access_token, sessao: abrirSessao(eu.id) } };
}

// ---------------- Arte (WebP leve, feito uma vez) ----------------

const ARTE = new Map<string, Buffer | null>();
async function webp(chave: string, fazer: () => Promise<Buffer | null>): Promise<Buffer | null> {
  if (!ARTE.has(chave)) ARTE.set(chave, await fazer().catch(() => null));
  return ARTE.get(chave)!;
}
const encolher = (b: Buffer, lado: number) => sharp(b).resize(lado, lado, { fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer();
/** Os nomes que a página pode pedir (nada de caminho solto vindo da URL). */
const NOME = /^[a-z_]{1,32}$/;
/** A arte própria que a página pede pelo nome: a mascote e os ícones da Activity (os do lote 38 ainda vêm sem arte e a
 *  página cai no Twemoji; docs/pedidos-emoji/lote-38-atividade.md). */
const RP_LIBERADOS = new Set(["mascote", "mascote_encantada", "mascote_decepcionada", "cozinheiro",
  "musica", "som", "mudo", "provar", "ficha_da_receita", "teste_da_equipe"]);

async function arte(caminho: string, busca: URLSearchParams): Promise<Buffer | null> {
  const [, grupo = "", arquivo = ""] = caminho.split("/").slice(1);
  const nome = arquivo.replace(/\.webp$/, "");
  if (grupo === "cozinha" && NOME.test(nome)) {
    const arq = path.join(PASTA_DA_COZINHA, `${nome}.png`);
    return existsSync(arq) ? webp(caminho, () => encolher(readFileSync(arq), nome === "mesa" ? 1400 : 640)) : null;
  }
  if (grupo === "ing" && NOME.test(nome)) {
    const arq = path.join(PASTA_EMOJIS, `rp_ing_${nome}.png`);
    return existsSync(arq) ? webp(caminho, () => encolher(readFileSync(arq), 192)) : null;
  }
  if (grupo === "rp" && RP_LIBERADOS.has(nome)) {
    const arq = path.join(PASTA_EMOJIS, `rp_${nome}.png`);
    return existsSync(arq) ? webp(caminho, () => encolher(readFileSync(arq), 384)) : null;
  }
  if (grupo === "avatar" && /^d{5,25}$/.test(nome)) {
    const hash = avatarDe(nome);
    if (!hash || !/^(a_)?[0-9a-f]{32}$/.test(hash)) return null;
    return webp(`avatar:${nome}:${hash}`, async () => {
      const r = await fetch(`https://cdn.discordapp.com/avatars/${nome}/${hash}.png?size=128`);
      return r.ok ? encolher(Buffer.from(await r.arrayBuffer()), 128) : null;
    });
  }
  if (grupo === "emoji") {
    const e = busca.get("e") ?? "";
    if (!e || e.length > 16) return null;
    // ?tw=1: o desenho cru do Twemoji, sem a arte própria (que às vezes quer dizer outra coisa: 🧺 é a lavanderia).
    const cru = busca.get("tw") === "1";
    return webp(`emoji:${e}:${cru}`, async () => sharp(await pngDoEmoji(e, 192, cru)).webp({ quality: 86 }).toBuffer());
  }
  return null;
}

/** A página com a versão de cada arquivo no endereço (`cozinha.js?v=<hash>`). O Cloudflare da Square Cloud guarda .js e
 *  .css por 31 DIAS (ignora o no-cache do bot): sem isso, o Discord seguia com a página velha depois de cada atualização
 *  (27/11/2026). O HTML em si não fica guardado, então o endereço novo chega na hora. */
export function paginaComVersoes(): string | null {
  const arq = path.join(PASTA_PUBLICA, "index.html");
  if (!existsSync(arq)) return null;
  const versaoDe = (nome: string) => {
    const f = path.join(PASTA_PUBLICA, nome);
    return existsSync(f) ? createHash("sha1").update(readFileSync(f)).digest("base64url").slice(0, 10) : "0";
  };
  return readFileSync(arq, "utf8").replace(/(src|href)="([a-z0-9-]+\.(?:js|css))"/g, (_, atributo: string, nome: string) => `${atributo}="${nome}?v=${versaoDe(nome)}"`);
}

/** A versão da arte: nome e tamanho de cada PNG da cozinha e dos emojis (a data não: o clone do deploy muda todas). A arte
 *  é guardada 1 dia pelo navegador (e pelo Discord); com a versão no endereço, arte nova aparece na hora (o 👫 genérico
 *  ficou preso assim, 27/11/2026). */
let versao: string | null = null;
export function versaoDaArte(): string {
  if (versao) return versao;
  const h = createHash("sha1");
  for (const pasta of [PASTA_DA_COZINHA, PASTA_EMOJIS]) {
    if (!existsSync(pasta)) continue;
    for (const f of readdirSync(pasta).filter((x) => x.endsWith(".png")).sort()) {
      const s = statSync(path.join(pasta, f));
      h.update(`${f}:${s.size};`);
    }
  }
  return (versao = h.digest("base64url").slice(0, 10));
}

// ---------------- O servidor ----------------

const TIPOS: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".map": "application/json" };

function enviar(res: ServerResponse, status: number, corpo: Buffer | string, tipo: string, cache = "no-cache"): void {
  res.writeHead(status, { "Content-Type": tipo, "Cache-Control": cache, "X-Content-Type-Options": "nosniff" });
  res.end(corpo);
}
const json = (res: ServerResponse, status: number, dados: unknown) => enviar(res, status, JSON.stringify(dados), "application/json; charset=utf-8", "no-store");

async function lerCorpo(req: IncomingMessage, limite = 4096): Promise<unknown> {
  let tamanho = 0;
  const partes: Buffer[] = [];
  for await (const p of req) {
    tamanho += (p as Buffer).length;
    if (tamanho > limite) throw new Error("grande demais");
    partes.push(p as Buffer);
  }
  return JSON.parse(Buffer.concat(partes).toString("utf8") || "{}");
}

/** Um pedido (exportado para os testes chamarem sem abrir porta). */
export async function atender(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", "http://atividade");
  const caminho = url.pathname;
  const metodo = req.method ?? "GET";

  if (metodo === "GET" && (caminho === "/" || caminho === "/index.html")) {
    const html = paginaComVersoes();
    return html ? enviar(res, 200, html, TIPOS[".html"]!) : enviar(res, 404, "sem página", "text/plain");
  }
  const estatico = /^\/([a-z0-9-]+\.(?:js|css|map))$/.exec(caminho);
  if (metodo === "GET" && estatico) {
    const arq = path.join(PASTA_PUBLICA, estatico[1]!);
    return existsSync(arq) ? enviar(res, 200, readFileSync(arq), TIPOS[path.extname(arq)]!) : enviar(res, 404, "não existe", "text/plain");
  }
  if (metodo === "GET" && caminho === "/musica.mp3") {
    return existsSync(MUSICA) ? enviar(res, 200, readFileSync(MUSICA), "audio/mpeg", "public, max-age=86400") : enviar(res, 404, "sem música", "text/plain");
  }
  if (metodo === "GET" && caminho.startsWith("/arte/")) {
    const b = await arte(caminho, url.searchParams);
    return b ? enviar(res, 200, b, "image/webp", "public, max-age=86400") : enviar(res, 404, "sem arte", "text/plain");
  }

  // 💳 O aviso do Mercado Pago (pagamentos.ts): responde 200 na hora e confere depois. O aviso não é prova: o bot consulta a API.
  if (caminho === "/mercadopago" && metodo === "POST") {
    const corpo = (await lerCorpo(req).catch(() => null)) as { type?: unknown; topic?: unknown; data?: { id?: unknown } } | null;
    const tipo = String(corpo?.type ?? corpo?.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic") ?? "");
    const id = String(corpo?.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
    const h = (n: string) => { const v = req.headers[n]; return Array.isArray(v) ? v[0] : v; };
    if (tipo === "payment" && id && !assinaturaValida(h("x-signature"), h("x-request-id"), url.searchParams.get("data.id") ?? id)) {
      return json(res, 401, { erro: "assinatura" });
    }
    json(res, 200, { ok: true });
    if (tipo === "payment" && id) avisoDoMercadoPago(id).catch((e) => console.error("Mercado Pago (aviso):", e));
    return;
  }

  if (caminho === "/api/config" && metodo === "GET") {
    const c: Configuracao = { clientId: process.env.DISCORD_CLIENT_ID ?? "", demo: demo(), arte: versaoDaArte() };
    return json(res, 200, c);
  }
  if (caminho === "/api/token" && metodo === "POST") {
    const corpo = (await lerCorpo(req).catch(() => null)) as { code?: unknown } | null;
    const codigo = typeof corpo?.code === "string" ? corpo.code : "";
    if (!codigo || codigo.length > 200) return json(res, 400, { erro: "Faltou o código do login." });
    const r = await trocarCodigo(codigo);
    return r.ok ? json(res, 200, r.resposta) : json(res, r.status, { erro: r.erro });
  }
  const imagem = /^\/api\/imagem\/([A-Za-z0-9_-]{8,40})$/.exec(caminho);
  if (imagem && metodo === "GET") {
    const x = await imagemGuardada(imagem[1]!);
    return x ? enviar(res, 200, x.dados, x.tipo, "private, max-age=600") : enviar(res, 404, "a imagem já expirou", "text/plain");
  }

  if (caminho === "/api/estado" || caminho === "/api/jogar" || caminho === "/api/comecar") {
    const u = usuarioDaSessao(req.headers.authorization);
    if (!u) return json(res, 401, { erro: "Sessão expirada: abra a Activity de novo." });
    if (caminho === "/api/estado" && metodo === "GET") {
      const sala = url.searchParams.get("sala") ?? undefined;
      // Quem está na sala vem do Discord (a resposta espera a pergunta, no máximo uma a cada 2 s por sala).
      await atualizarInstancia(sala ?? salaDoUsuario(u));
      return json(res, 200, estadoDaCozinha(u, Date.now(), sala));
    }
    if (caminho === "/api/comecar" && metodo === "POST") {
      const corpo = (await lerCorpo(req).catch(() => null)) as { com?: unknown } | null;
      const com = typeof corpo?.com === "string" && /^[\w-]{1,30}$/.test(corpo.com) ? corpo.com : undefined;
      await atualizarInstancia(salaDoUsuario(u));
      return json(res, 200, comecarNaCozinha(u, com));
    }
    if (caminho === "/api/jogar" && metodo === "POST") {
      const corpo = (await lerCorpo(req).catch(() => null)) as { valor?: unknown } | null;
      const valor = typeof corpo?.valor === "string" ? corpo.valor : "";
      return json(res, 200, await jogarNaCozinha(u, valor));
    }
  }
  return json(res, 404, { erro: "Não existe." });
}

/** Liga o site (o bot chama ao ligar). Se a porta não abrir, só avisa: o bot continua funcionando sem a Activity. */
export function ligarAtividade(): Server {
  const porta = Number(process.env.PORT ?? process.env.ATIVIDADE_PORTA ?? 80);
  const host = process.env.HOST ?? "0.0.0.0";
  const servidor = createServer((req, res) => {
    atender(req, res).catch((e) => {
      console.error("Activity:", e);
      if (!res.headersSent) json(res, 500, { erro: "Algo deu errado no bot." });
      else res.end();
    });
  });
  servidor.on("error", (e) => console.error(`Activity: o site não abriu na porta ${porta} (${(e as { code?: string }).code ?? e.message}). O bot segue sem ela.`));
  servidor.listen(porta, host, () => console.log(`Activity: site no ar na porta ${porta}.`));
  return servidor;
}
