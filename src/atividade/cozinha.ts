// A 🍳 COZINHA NA ACTIVITY (pedido do dono, 26/11/2026; piloto antes dos outros minigames): a página da Activity
// (web/cozinha/) só DESENHA e manda os cliques; quem julga continua sendo o motor dos minigames (motor.ts +
// jogos-cozinha.ts), com os mesmos valores dos botões do Discord (p3, cortar, o1, mexer, t2, provar, tirar, virar...).
// Assim não dá para trapacear pela página, e a partida é a MESMA: dá para começar no Discord e seguir na Activity.
//
// TELA INICIAL (pedido do dono, 27/11/2026): a partida aberta pela Activity fica `esperando` e a página mostra a receita,
// as 3 etapas e como jogar; o relógio só corre quando quem cozinha aperta Começar (comecarNaCozinha).
// 👫 EM DUPLA (mesmo pedido): a "sala" é a instância da Activity no Discord (todo mundo que entrou nela). Quem cozinha vê
// na tela inicial quem está na sala e chama alguém (é o ÚNICO jeito de cozinhar junto: o 👫 da receita no Discord saiu,
// pedido do dono, 27/11/2026): quem chamou faz as etapas 1 e 3, quem ajuda faz a 2, e o bot recusa o clique de quem não
// é da vez. A partida continua no nome de quem chamou (o motor é por pessoa). No teste da equipe a dupla fica em
// "atividade-duplas"; na cozinha de casa, no `junto` do COZINHANDO (`chamarAjuda` em casa.ts: quem pode usar a cozinha,
// está na cidade e tem espaço na mochila; vale o melhor tempo e as chances dos dois).
//
// O fim repete o que trabalho.ts faz no Discord: no teste da equipe só o placar; na cozinha de casa, servirPrato
// põe as porções na mochila (em dupla, divididas). O prato pronto é o mesmo desenho do Discord (desenharPrato).

import { randomBytes } from "node:crypto";
import { colecao } from "../data/banco.ts";
import { RECEITAS } from "../data/comodos.ts";
import { itemPorId } from "../data/itens.ts";
import { FICHAS } from "../sistemas/ficha/dados.ts";
import { COZINHANDO, chamarAjuda, cozinhandoAgora, cozinheiroDe, divisaoJunto, parceirosPossiveis, porcoesDa, porcoesPeloPlacar, servirPrato } from "../sistemas/casa.ts";
import { vezDe } from "../sistemas/minigames/tela.ts";
import { FOLGA_DO_FORNO_MS } from "../sistemas/minigames/jogos.ts";
import { INGREDIENTES_DA_MESA, NA_RECEITA, TEMPEROS, pratoDoJogo, type DadosDaCozinha } from "../sistemas/minigames/jogos-cozinha.ts";
import { PARTIDAS, RESULTADOS, RODADAS, TOLERANCIA_MS, armarRelogio, iniciarPartida, jogoDa, responder, type Nivel, type Partida } from "../sistemas/minigames/motor.ts";
import { desenharPrato } from "../ui/cozinha-imagem.ts";
import type { DadosNaTela, EtapaDaCozinha, IngNaTela, NaSala, Pessoa, Recado, Vista, VistaDeNada, VistaDoFim, VistaDoJogo } from "./tipos.ts";

const TODOS: Record<string, IngNaTela> = Object.fromEntries([
  ...Object.entries(INGREDIENTES_DA_MESA).map(([id, x]) => [id, { id, nome: x.nome, emoji: x.emoji }] as const),
  ...TEMPEROS.map((t) => [t.id, { id: t.id, nome: t.nome, emoji: t.emoji }] as const),
]);

const nada = (frase: string): VistaDeNada => ({ tipo: "nada", frase });
const SEM_JOGO = nada("Você não está cozinhando agora. Comece uma receita pelo Discord (👩‍🍳 Com capricho) ou peça à equipe um teste.");

// ---------------- Quem é quem ----------------

/** O nome e a foto do Discord de quem entrou (o login guarda; o personagem, se tiver ficha, vale mais). */
const DO_DISCORD = new Map<string, { nome: string; avatar: string | null }>();
export function lembrarPessoa(u: string, nome: string, avatar: string | null): void {
  DO_DISCORD.set(u, { nome, avatar });
}
/** O código da foto do Discord (o servidor busca a imagem em /arte/avatar/<id>.webp). */
export const avatarDe = (u: string) => DO_DISCORD.get(u)?.avatar ?? null;
export function pessoa(u: string): Pessoa {
  const d = DO_DISCORD.get(u);
  return { id: u, nome: FICHAS.pegar(u)?.nome ?? d?.nome ?? "Alguém", avatar: d?.avatar ? `arte/avatar/${u}.webp` : null };
}
const primeiroNome = (u: string) => pessoa(u).nome.split(" ")[0]!;

// ---------------- A sala (a instância da Activity) ----------------

// Quem está na sala vem do PRÓPRIO DISCORD (GET /applications/<app>/activity-instances/<instância>, com o token do bot:
// os ids de quem está conectado). Não dá para confiar só na página "batendo ponto": com o Discord sem foco, o navegador
// segura os relógios do iframe e a pessoa sumia da sala (aconteceu no 1º teste, 27/11/2026). A marcação da página fica
// só como reserva (o modo demonstração, sem Discord, e se a API falhar).
const SALAS = new Map<string, Map<string, number>>();
const SALA_DE = new Map<string, string>();
const VISTO_HA_MS = 20_000;
const SALA = /^[\w:.-]{1,100}$/;
/** O que o Discord disse de cada instância (ids conectados) e quando. */
const NA_INSTANCIA = new Map<string, { ids: string[]; em: number }>();
const INSTANCIA_VALE_MS = 30_000;
const PERGUNTA_DE_NOVO_MS = 2_000;

export function marcarNaSala(u: string, sala: string, agora = Date.now()): void {
  if (!SALA.test(sala)) return;
  const antiga = SALA_DE.get(u);
  if (antiga && antiga !== sala) SALAS.get(antiga)?.delete(u);
  SALA_DE.set(u, sala);
  const s = SALAS.get(sala) ?? new Map<string, number>();
  s.set(u, agora);
  SALAS.set(sala, s);
}
export const salaDoUsuario = (u: string) => SALA_DE.get(u);

/** Pergunta ao Discord quem está na instância (no máximo a cada 2 s por sala). Quem ainda não fez login na página ganha
 *  o nome e a foto pelo /users do bot. Sem token, fora do Discord ou com erro: fica a marcação da página. */
export async function atualizarInstancia(sala: string | undefined, agora = Date.now()): Promise<void> {
  const app = process.env.DISCORD_CLIENT_ID;
  const token = process.env.DISCORD_TOKEN;
  if (!sala || !SALA.test(sala) || !app || !token) return;
  const antes = NA_INSTANCIA.get(sala);
  if (antes && agora - antes.em < PERGUNTA_DE_NOVO_MS) return;
  NA_INSTANCIA.set(sala, { ids: antes?.ids ?? [], em: agora }); // segura outras perguntas enquanto esta não volta
  const bot = { Authorization: `Bot ${token}` };
  const r = await fetch(`https://discord.com/api/v10/applications/${app}/activity-instances/${encodeURIComponent(sala)}`, { headers: bot })
    .then((x) => (x.ok ? (x.json() as Promise<{ users?: unknown }>) : null)).catch(() => null);
  const ids = Array.isArray(r?.users) ? r.users.filter((x): x is string => typeof x === "string" && /^\d{5,25}$/.test(x)) : null;
  if (!ids) return void (antes ? NA_INSTANCIA.set(sala, antes) : NA_INSTANCIA.delete(sala));
  NA_INSTANCIA.set(sala, { ids, em: agora });
  for (const id of ids) {
    if (DO_DISCORD.has(id)) continue;
    const eu = await fetch(`https://discord.com/api/v10/users/${id}`, { headers: bot })
      .then((x) => (x.ok ? (x.json() as Promise<{ username?: string; global_name?: string | null; avatar?: string | null }>) : null)).catch(() => null);
    if (eu) lembrarPessoa(id, eu.global_name || eu.username || "Alguém", eu.avatar ?? null);
  }
}

/** Quem está na mesma sala que `u` agora (sem ele): pelo Discord, se ele respondeu há pouco; senão, pela página. */
function naSalaDe(u: string, agora: number): string[] {
  const sala = SALA_DE.get(u);
  if (!sala) return [];
  const doDiscord = NA_INSTANCIA.get(sala);
  if (doDiscord && agora - doDiscord.em < INSTANCIA_VALE_MS && doDiscord.ids.length) return doDiscord.ids.filter((x) => x !== u);
  const s = SALAS.get(sala);
  if (!s) return [];
  for (const [x, visto] of s) if (agora - visto > VISTO_HA_MS) s.delete(x);
  return [...s.keys()].filter((x) => x !== u);
}

// ---------------- A dupla ----------------

/** Coleção "atividade-duplas": no TESTE da equipe, quem foi chamado para ajudar (quem chamou → parceiro). */
export const DUPLAS_DE_TESTE = colecao<{ parceiro: string }>("atividade-duplas");

/** Quem ajuda `quemChamou` (no teste ou na cozinha de casa). */
function parceiroDe(quemChamou: string): string | null {
  const p = PARTIDAS.pegar(quemChamou);
  if (!p) return null;
  if (p.modo === "cozinha") return COZINHANDO.pegar(quemChamou)?.junto ?? null;
  return p.modo === "teste" ? DUPLAS_DE_TESTE.pegar(quemChamou)?.parceiro ?? null : null;
}
/** De quem `u` está ajudando a cozinhar. */
function quemChamou(u: string): string | null {
  for (const [dono, c] of COZINHANDO.todos()) if (c.junto === u && PARTIDAS.pegar(dono)?.modo === "cozinha") return dono;
  for (const [dono, d] of DUPLAS_DE_TESTE.todos()) if (d.parceiro === u && PARTIDAS.pegar(dono)?.modo === "teste") return dono;
  return null;
}
/** Está em algum jogo (o dele, ajudando alguém, ou com uma panela no fogo)? */
const ocupado = (x: string) => Boolean(PARTIDAS.pegar(x)) || quemChamou(x) !== null || cozinhandoAgora(x);

interface Achou { p: Partida; item: string; chamou: string; parceiro: string | null }
/** A partida da cozinha em que `u` está: a dele, ou a de quem o chamou para ajudar. */
function partidaDaCozinha(u: string): Achou | VistaDeNada {
  const doDono = (dono: string): Achou | null => {
    const p = PARTIDAS.pegar(dono);
    const item = p ? pratoDoJogo(p.empresa) : null;
    if (!p || !item || (p.modo !== "teste" && p.modo !== "cozinha")) return null;
    return { p, item, chamou: dono, parceiro: parceiroDe(dono) };
  };
  const proprio = doDono(u);
  if (proprio) return proprio;
  const dono = quemChamou(u);
  return (dono && doDono(dono)) || SEM_JOGO;
}

// ---------------- As telas ----------------

function vistaDoJogo(u: string, a: Achou, agora: number, recado?: Recado, acertou?: boolean): VistaDoJogo | VistaDeNada {
  const { p, item } = a;
  const r = NA_RECEITA[item];
  const prato = itemPorId(item);
  if (!r || !prato) return SEM_JOGO;
  // O mesmo formato (o compilador confere que o motor e a página falam a mesma língua).
  const dados: DadosNaTela = p.dados as DadosDaCozinha;
  const esperando = Boolean(p.esperando);
  const daSala = esperando && u === a.chamou ? salaDe(u, a, agora) : undefined;
  return {
    tipo: "jogo",
    modo: p.modo === "teste" ? "teste" : "cozinha",
    prato: { item, nome: prato.nome, emoji: prato.emoji },
    personagem: pessoa(a.chamou).nome,
    rodada: p.rodada, rodadas: RODADAS, acertos: p.acertos, perdoes: p.perdoes, resultados: p.resultados ?? [],
    inicio: p.inicio, prazo: p.prazo, agora, folgaMs: FOLGA_DO_FORNO_MS,
    receita: [...r.ingredientes], temperos: TEMPEROS.map((t) => t.id), frigideira: r.frigideira ?? r.ingredientes[0]!,
    ingredientes: TODOS, dados, segundos: p.segundos, esperando,
    ...(daSala ? { sala: daSala, podeChamar: !a.parceiro } : {}),
    ...(a.parceiro ? { dupla: { quemChamou: pessoa(a.chamou), parceiro: pessoa(a.parceiro), vez: vezDe(p.rodada, a.chamou, a.parceiro), eu: u } } : {}),
    ...(recado ? { recado } : {}), ...(acertou ? { acertou } : {}),
  };
}

/** Quem mais está na sala e se pode ajudar agora (só no teste: cozinhar junto de verdade começa pelo convite no Discord). */
function salaDe(u: string, a: Achou, agora: number): NaSala[] {
  return naSalaDe(u, agora).map((x): NaSala => {
    if (ocupado(x)) return { ...pessoa(x), pode: false, porque: "Está em outro jogo agora." };
    if (a.p.modo === "teste") return { ...pessoa(x), pode: true };
    // Na cozinha de casa: quem pode usar esta cozinha e está na cidade dela.
    const c = COZINHANDO.pegar(a.chamou);
    if (!c || !parceirosPossiveis(a.chamou, c.dono, c.tipo, agora).includes(x)) return { ...pessoa(x), pode: false, porque: "Precisa poder usar esta cozinha e estar na cidade." };
    return { ...pessoa(x), pode: true };
  });
}

/** Na sala de alguém que vai cozinhar: a receita dele e o aviso de esperar ser chamado. */
function vistaDaSala(u: string, agora: number): Vista | null {
  for (const x of naSalaDe(u, agora)) {
    const p = PARTIDAS.pegar(x);
    const item = p ? pratoDoJogo(p.empresa) : null;
    const prato = item ? itemPorId(item) : null;
    if (!p || !item || !prato || (p.modo !== "teste" && p.modo !== "cozinha")) continue;
    const d = p.dados as DadosDaCozinha;
    const frase = p.esperando
      ? `${primeiroNome(x)} está escolhendo como cozinhar. Se te chamar para ajudar, a cozinha abre aqui. ♡`
      : `${primeiroNome(x)} já está cozinhando. Na próxima receita, peça para te chamar antes de começar!`;
    return { tipo: "sala", anfitriao: pessoa(x), prato: { item, nome: prato.nome, emoji: prato.emoji }, etapas: d.etapas as EtapaDaCozinha[], segundos: p.segundos, frase };
  }
  return null;
}

/** O fim de uma receita em dupla, para o outro ver também (a página dele pergunta o estado a cada segundo). */
const FINS = new Map<string, { vista: VistaDoFim; expira: number }>();
function fimGuardado(u: string, agora: number): VistaDoFim | null {
  const f = FINS.get(u);
  if (f && f.expira < agora) FINS.delete(u);
  return f && f.expira >= agora ? f.vista : null;
}

/** A página abriu, recarregou ou perguntou de novo (a cada segundo na tela inicial e na dupla). Só olha: o relógio só
 *  começa pelo comecarNaCozinha. `sala`: a instância da Activity (marca que a pessoa está nela). */
export function estadoDaCozinha(u: string, agora = Date.now(), sala?: string): Vista {
  if (sala) marcarNaSala(u, sala, agora);
  const achou = partidaDaCozinha(u);
  if ("tipo" in achou) return fimGuardado(u, agora) ?? vistaDaSala(u, agora) ?? achou;
  // Largada há muito tempo: a rotina ainda não passou, mas não tem mais o que jogar.
  if (!achou.p.esperando && agora > achou.p.prazo + TOLERANCIA_MS) return nada("Essa panela ficou tempo demais parada e já saiu do fogo.");
  return vistaDoJogo(u, achou, agora);
}

/** Começar (a tela inicial): sozinho, ou chamando `com` (alguém da mesma sala) para ajudar. O relógio corre a partir daqui. */
export function comecarNaCozinha(u: string, com?: string, agora = Date.now()): Vista {
  const achou = partidaDaCozinha(u);
  if ("tipo" in achou) return achou;
  const recado = (frase: string) => vistaDoJogo(u, achou, agora, { tipo: "erro", frase });
  if (achou.chamou !== u) return recado(`Quem começa é ${primeiroNome(achou.chamou)}.`);
  if (!achou.p.esperando) return vistaDoJogo(u, achou, agora);
  if (com) {
    const daSala = salaDe(u, achou, agora).find((x) => x.id === com);
    if (!daSala) return recado("Essa pessoa não está mais nesta Activity.");
    if (!daSala.pode) return recado(daSala.porque ?? "Essa pessoa não pode ajudar agora.");
    if (achou.p.modo === "teste") DUPLAS_DE_TESTE.gravar(u, { parceiro: com });
    else {
      const r = chamarAjuda(u, com, agora);
      if (!r.ok) return recado(r.erro);
    }
  }
  armarRelogio(u, agora);
  return estadoDaCozinha(u, agora);
}

/** Os valores que os botões do jogo mandam (os mesmos do Discord, sem o "mg:b:"). */
const VALOR = /^[a-z]{1,8}\d{0,2}$/;

/** Um clique na página. */
export async function jogarNaCozinha(u: string, valor: string, agora = Date.now()): Promise<Vista> {
  // Clique que não existe, ou antes de começar: nada muda (devolve a tela de agora).
  if (!VALOR.test(valor)) return estadoDaCozinha(u, agora);
  const achou = partidaDaCozinha(u);
  if ("tipo" in achou) return estadoDaCozinha(u, agora);
  if (achou.p.esperando) return vistaDoJogo(u, achou, agora);
  // Em dupla, só joga quem é da vez ("tempo" qualquer um manda: o bot confere o relógio dele).
  if (achou.parceiro && valor !== "tempo") {
    const vez = vezDe(achou.p.rodada, achou.chamou, achou.parceiro);
    if (u !== vez) return vistaDoJogo(u, achou, agora, { tipo: "info", frase: `É a vez de ${primeiroNome(vez)}. Torça daí! ♡` });
  }
  const a = responder(achou.chamou, { tipo: "botao", valor }, agora);
  if (a.estado === "sem-partida") return SEM_JOGO;
  if (a.estado === "continua") {
    const tipo = a.acertou ? "sucesso" : a.recado?.includes("outra chance") ? "aviso" : "erro";
    return vistaDoJogo(u, { ...achou, p: a.partida }, agora, a.recado ? { tipo, frase: a.recado } : undefined, a.acertou);
  }
  const fins = await fimDaCozinha(achou, a.modo === "cozinha" ? "cozinha" : "teste", a.nivel, a.acertos);
  if (achou.parceiro) {
    DUPLAS_DE_TESTE.apagar(achou.chamou);
    for (const [x, f] of Object.entries(fins)) FINS.set(x, { vista: f, expira: agora + 3 * 60_000 });
  }
  return fins[u] ?? fins[achou.chamou]!;
}

/** O fim: a tela de cada um (em dupla, cada um vê as porções dele). */
async function fimDaCozinha(a: Achou, modo: "teste" | "cozinha", nivel: Nivel, acertos: number): Promise<Record<string, VistaDoFim>> {
  const { item, chamou, parceiro } = a;
  const prato = itemPorId(item);
  const cena = { nome: prato?.nome ?? item, emoji: prato?.emoji ?? "🍳" };
  const res = RESULTADOS[nivel];
  const base = { tipo: "fim" as const, modo, prato: { item, ...cena }, nota: nivel, nomeDaNota: res.nome, emojiDaNota: res.emoji, acertos };
  const comQuem = (x: string) => (parceiro ? { com: pessoa(x === chamou ? parceiro : chamou).nome } : {});
  const paraOsDois = (fazer: (x: string) => VistaDoFim) => Object.fromEntries([chamou, ...(parceiro ? [parceiro] : [])].map((x) => [x, fazer(x)]));

  if (modo === "teste") {
    const receita = RECEITAS.find((x) => x.item === item);
    const total = receita ? porcoesPeloPlacar(porcoesDa(receita, 1), nivel) : 0;
    const d = parceiro ? divisaoJunto(total) : null;
    // O prato é desenhado em paralelo (leva segundos no servidor): a tela do fim sai na hora e a imagem chega depois.
    const imagem = guardarImagem(desenharPrato(cena, {
      porcoes: d ? d.quemChamou + d.quemAjudou : total, nota: nivel, acertos, queimou: total === 0,
      ...(d && parceiro ? { divisao: `${d.quemChamou} para ${primeiroNome(chamou)} ・ ${d.quemAjudou} para ${primeiroNome(parceiro)}` } : {}),
      cozinheiro: { nome: cozinheiroDe(chamou).nome, subiu: false },
    }));
    return paraOsDois((x) => ({ ...base, ...comQuem(x), frase: "🧪 Era só um teste: nada mudou no personagem.", imagem, cozinheiro: null }));
  }
  // As porções entram antes de qualquer await (a rotina não serve o mesmo prato junto).
  const servido = servirPrato(chamou, nivel);
  if (!servido) return paraOsDois((x) => ({ ...base, ...comQuem(x), frase: "A panela já tinha saído do fogo.", imagem: null, cozinheiro: null }));
  const junto = servido.junto;
  const imagem = guardarImagem(desenharPrato(cena, {
    porcoes: servido.porcoes + (junto?.porcoes ?? 0), nota: nivel, acertos, queimou: servido.queimou,
    ...(junto ? { divisao: `${servido.porcoes} para ${primeiroNome(chamou)} ・ ${junto.porcoes} para ${primeiroNome(junto.quem)}` } : {}),
    cozinheiro: { nome: servido.pratica.nivel.nome, subiu: servido.pratica.subiu },
  }));
  return paraOsDois((x) => {
    const pratica = x === chamou ? servido.pratica : junto?.pratica ?? servido.pratica;
    const ck = pratica.nivel;
    const ganhou = pratica.ganhou ? ` ・ +${pratica.ganhou} de prática${ck.proximo ? ` (${ck.pontos}/${ck.proximo.pontos})` : ""}` : "";
    return { ...base, ...comQuem(x), frase: servido.frase.replace(/\*\*/g, ""), imagem, cozinheiro: `👩‍🍳 ${ck.nome}${ganhou}` };
  });
}

/** O teste da equipe NA ACTIVITY (`/admin-economia empresas testar jogo:<receita>`): abre na tela inicial. */
export function comecarTesteNaAtividade(u: string, jogo: string, agora = Date.now()): Partida | null {
  if (!pratoDoJogo(jogo) || !jogoDa(jogo)) return null;
  DUPLAS_DE_TESTE.apagar(u);
  FINS.delete(u);
  const p = iniciarPartida(u, jogo, "teste", agora);
  return p && PARTIDAS.gravar(u, { ...p, esperando: true });
}
/** Os minigames que já abrem na Activity (por enquanto, as receitas da cozinha). */
export const abreNaAtividade = (jogo: string) => pratoDoJogo(jogo) !== null;

// ---------------- As imagens do fim (servidas em /api/imagem/<id>) ----------------

// A imagem é guardada AINDA SENDO DESENHADA (uma promessa): o endereço já vai na tela do fim, e quem pede espera ficar pronta.
type Desenho = Promise<{ imagem: Buffer; gif: boolean } | null>;
const IMAGENS = new Map<string, { desenho: Desenho; expira: number }>();
const DEZ_MIN = 10 * 60_000;
function guardarImagem(desenho: Promise<{ imagem: Buffer; gif: boolean }>, agora = Date.now()): string {
  for (const [id, x] of IMAGENS) if (x.expira < agora) IMAGENS.delete(id);
  const id = randomBytes(12).toString("base64url");
  IMAGENS.set(id, { desenho: desenho.catch(() => null), expira: agora + DEZ_MIN });
  return `api/imagem/${id}`;
}
export async function imagemGuardada(id: string, agora = Date.now()): Promise<{ dados: Buffer; tipo: string } | null> {
  const x = IMAGENS.get(id);
  const img = x && x.expira >= agora ? await x.desenho : null;
  return img ? { dados: img.imagem, tipo: img.gif ? "image/gif" : "image/png" } : null;
}
