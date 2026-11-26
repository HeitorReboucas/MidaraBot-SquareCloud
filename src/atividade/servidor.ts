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
//   GET  /api/estado           a partida da pessoa (começa o relógio de quem estava esperando a página; ?armar=0 só olha)
//   POST /api/jogar            um clique ({ valor }), julgado pelo motor dos minigames
//   GET  /api/imagem/<id>      o prato pronto do fim
//
// Precisa no ambiente: DISCORD_CLIENT_ID e DISCORD_CLIENT_SECRET (OAuth2 do Developer Portal). Porta: PORT (a Square
// Cloud define), senão ATIVIDADE_PORTA, senão 80. ATIVIDADE_DEMO=1 (só no `npm run atividade:demo`) libera o login de
// mentira "demo", para ver a página num navegador comum.

import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { PASTA_EMOJIS } from "../data/emojis.ts";
import { pngDoEmoji } from "../ui/icone.ts";
import { estadoDaCozinha, imagemGuardada, jogarNaCozinha } from "./cozinha.ts";
import type { Configuracao, RespostaDoToken } from "./tipos.ts";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const PASTA_PUBLICA = path.join(RAIZ, "web", "publico");
const PASTA_DA_COZINHA = path.join(RAIZ, "assets", "cozinha");

const demo = () => process.env.ATIVIDADE_DEMO === "1";
export const USUARIO_DEMO = "demo";

// ---------------- Sessões ----------------
// A sessão é um texto aleatório que a página manda em cada pedido; fica só na memória (o bot reiniciou: a página
// faz o login de novo, sem a pessoa perceber).

const SESSOES = new Map<string, { usuario: string; expira: number }>();
const SEIS_HORAS = 6 * 60 * 60_000;
export function abrirSessao(usuario: string, agora = Date.now()): string {
  for (const [s, x] of SESSOES) if (x.expira < agora) SESSOES.delete(s);
  const sessao = randomBytes(24).toString("base64url");
  SESSOES.set(sessao, { usuario, expira: agora + SEIS_HORAS });
  return sessao;
}
export function usuarioDaSessao(cabecalho: string | undefined, agora = Date.now()): string | null {
  const s = cabecalho?.startsWith("Bearer ") ? cabecalho.slice(7) : null;
  const x = s ? SESSOES.get(s) : null;
  return x && x.expira >= agora ? x.usuario : null;
}

/** O login da Activity: o código que o Discord deu à página vira um token (com o segredo do app, que só o bot tem). */
async function trocarCodigo(codigo: string): Promise<{ ok: true; resposta: RespostaDoToken } | { ok: false; status: number; erro: string }> {
  if (demo() && codigo === "demo") return { ok: true, resposta: { access_token: "demo", sessao: abrirSessao(USUARIO_DEMO) } };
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
    .then((r) => (r.ok ? (r.json() as Promise<{ id?: string }>) : null)).catch(() => null);
  if (!eu?.id) return { ok: false, status: 401, erro: "Não deu para saber quem é você." };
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
const RP_LIBERADOS = new Set(["mascote", "mascote_encantada", "mascote_decepcionada", "cozinheiro"]);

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
  if (grupo === "emoji") {
    const e = busca.get("e") ?? "";
    if (!e || e.length > 16) return null;
    return webp(`emoji:${e}`, async () => sharp(await pngDoEmoji(e, 192)).webp({ quality: 86 }).toBuffer());
  }
  return null;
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
    const arq = path.join(PASTA_PUBLICA, "index.html");
    return existsSync(arq) ? enviar(res, 200, readFileSync(arq), TIPOS[".html"]!) : enviar(res, 404, "sem página", "text/plain");
  }
  const estatico = /^\/([a-z0-9-]+\.(?:js|css|map))$/.exec(caminho);
  if (metodo === "GET" && estatico) {
    const arq = path.join(PASTA_PUBLICA, estatico[1]!);
    return existsSync(arq) ? enviar(res, 200, readFileSync(arq), TIPOS[path.extname(arq)]!) : enviar(res, 404, "não existe", "text/plain");
  }
  if (metodo === "GET" && caminho.startsWith("/arte/")) {
    const b = await arte(caminho, url.searchParams);
    return b ? enviar(res, 200, b, "image/webp", "public, max-age=86400") : enviar(res, 404, "sem arte", "text/plain");
  }

  if (caminho === "/api/config" && metodo === "GET") {
    const c: Configuracao = { clientId: process.env.DISCORD_CLIENT_ID ?? "", demo: demo() };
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
    const x = imagemGuardada(imagem[1]!);
    return x ? enviar(res, 200, x.dados, x.tipo, "private, max-age=600") : enviar(res, 404, "a imagem já expirou", "text/plain");
  }

  if (caminho === "/api/estado" || caminho === "/api/jogar") {
    const u = usuarioDaSessao(req.headers.authorization);
    if (!u) return json(res, 401, { erro: "Sessão expirada: abra a Activity de novo." });
    if (caminho === "/api/estado" && metodo === "GET") return json(res, 200, estadoDaCozinha(u, Date.now(), url.searchParams.get("armar") !== "0"));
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
