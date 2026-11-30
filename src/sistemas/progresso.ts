// PROGRESSÃO (níveis e XP, 25/11/2026, decidido com o dono a partir da especificação do Midara):
//
//   - Só o ROLEPLAY dá XP: mensagens nos canais de RP (cidades e escolas, e tópicos dentro deles).
//     OFF não conta: o que estiver entre (( )), [[ ]] e o que vier depois de // na linha.
//     Links, menções e emojis também não. Mínimo de 50 caracteres úteis.
//   - XP pelo tamanho, com retorno decrescente: 1,4 × √caracteres, até 60 por mensagem.
//   - TEMPO DE ESCRITA: a mensagem só vale inteira se, desde a última que valeu, deu tempo de
//     escrevê-la a 250 caracteres por minuto (alguém rápido; composição média é ~95/min). Mais
//     rápido que isso (texto colado), vale só a parte que daria tempo. TETO: só as primeiras 25 mensagens
//     do dia dão XP (TETO_DE_RP_POR_DIA em missoes.ts, pedido do dono 27/11/2026; antes não tinha).
//   - Nível n → n+1 pede 100 × n XP, até o 50. A cada 3 níveis, 1 ponto de atributo que o jogador
//     põe onde quiser pelo /perfil, nunca acima do potencial.
//   - Títulos (no guia Níveis e XP); o cargo Novato fica até o nível 4 e o Veterano entra no 20.
//   - Sem aviso no canal: o nível aparece só no /perfil (pedido do dono).

import type { Guild, GuildMember, Message } from "discord.js";
import { colecao } from "../data/banco.ts";
import { lerEstado } from "../data/estado.ts";
import { TODOS_OS_CANAIS } from "../data/estrutura.ts";
import type { Atributos, ChaveAtributo } from "../data/racas.ts";
import { fatorDeXpNoCanal } from "./casa-efeitos.ts";
import { FICHAS } from "./ficha/dados.ts";
import { gastarAgora, bonusDeXp } from "./necessidades.ts";
import { TETO_DE_RP_POR_DIA, contagemDoDia, registrarAcao } from "./missoes.ts";
import { parceirosNoCanal, rpNoCanal } from "./relacionamentos.ts";
import { TETOS_DE_DESTINO_E_DOTES, efeitoDe, efeitoDeDestinoEDotes } from "./tracos.ts";
import { fatorDoImpulso } from "./impulsos.ts";
import { ehContaAdmin } from "./conta-admin.ts";
import { BONUS_DO_MOMENTO, especiaisDoDestino, marcarDiaDaSequencia, momentoAtivo, nivelParaNoticia } from "./destino.ts";
import { especiaisDosDotes, registrarFeito } from "./dotes.ts";
import { temEspecial, tetoDeRpDe, usarHoje, type Especial } from "./especiais.ts";
import { emApuros } from "./necessidades.ts";
import { publicarNoticia } from "./celular/dados.ts";

export interface Progresso {
  /** XP total acumulado. */
  xp: number;
  /** Quando valeu a última mensagem (ms), para o tempo de escrita. */
  ultima?: number;
  /** Pontos de atributo já postos. */
  pontosGastos: number;
  /** Onde cada ponto foi (para a equipe poder desfazer). */
  distribuidos?: Partial<Record<ChaveAtributo, number>>;
  /** O último nível que a pessoa já viu no aviso "subiu de nível" (src/sistemas/aviso-de-nivel.ts). */
  nivelVisto?: number;
  /** O canal da última mensagem de RP (o Inquieto ganha quando muda). */
  canal?: string;
  /** Os canais de RP onde já ganhou XP (o Curioso por Natureza ganha no primeiro de cada um). */
  lugares?: string[];
}

/** Coleção "progresso", id = id do usuário. */
export const PROGRESSO = colecao<Progresso>("progresso");
export const progressoDe = (usuario: string): Progresso => PROGRESSO.pegar(usuario) ?? { xp: 0, pontosGastos: 0 };

export const NIVEL_MAX = 50;
export const MINIMO_DE_CARACTERES = 50;
export const XP_MAX_POR_MENSAGEM = 60;
export const CARACTERES_POR_MINUTO = 250;
/** 1 ponto de atributo a cada 3 níveis (pedido do dono, 26/11/2026; era 5): 16 pontos até o 50. */
export const NIVEIS_POR_PONTO = 3;

// ---------------- Regras (puras) ----------------

/** O texto que conta: sem OFF, links, menções, emojis e espaços sobrando. */
export function textoUtil(conteudo: string): string {
  return conteudo
    .replace(/https?:\/\/\S+/g, " ") // antes do //, senão o link vira OFF pela metade
    .replace(/\(\([\s\S]*?\)\)/g, " ") // ((off))
    .replace(/\[\[[\s\S]*?\]\]/g, " ") // [[off]]
    .replace(/\/\/.*$/gm, " ") // // off até o fim da linha
    .replace(/<a?:\w+:\d+>|<[@#][!&]?\d+>/g, " ") // emoji próprio, menção de pessoa/cargo/canal
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** XP pelo tamanho (retorno decrescente). */
export const xpPorCaracteres = (c: number) => (c < 1 ? 0 : Math.min(XP_MAX_POR_MENSAGEM, Math.round(1.4 * Math.sqrt(c))));

/**
 * Quanto vale a mensagem: `caracteres` úteis, agora e quando valeu a última. Rápida demais (texto
 * colado), vale o XP dos caracteres que daria tempo de escrever.
 */
export function ganhoDaMensagem(caracteres: number, agora: number, ultima?: number): { xp: number; contados: number } {
  if (caracteres < MINIMO_DE_CARACTERES) return { xp: 0, contados: 0 };
  const deuTempo = ultima === undefined ? Infinity : Math.max(0, ((agora - ultima) / 60000) * CARACTERES_POR_MINUTO);
  const contados = Math.floor(Math.min(caracteres, deuTempo));
  return { xp: xpPorCaracteres(contados), contados };
}

/** XP que o nível `n` pede para chegar ao próximo. */
export const xpParaSubir = (n: number) => 100 * n;

/** Nível pelo XP total, e quanto já tem / falta dentro do nível. */
export function nivelDe(xp: number): { nivel: number; noNivel: number; precisa: number } {
  let nivel = 1;
  let resto = Math.max(0, Math.floor(xp));
  while (nivel < NIVEL_MAX && resto >= xpParaSubir(nivel)) {
    resto -= xpParaSubir(nivel);
    nivel++;
  }
  return { nivel, noNivel: nivel === NIVEL_MAX ? 0 : resto, precisa: nivel === NIVEL_MAX ? 0 : xpParaSubir(nivel) };
}

export const pontosDoNivel = (nivel: number) => Math.floor(nivel / NIVEIS_POR_PONTO);

// ---------------- Destino e Dotes (30/11/2026) ----------------

/** As mecânicas especiais de alguém (Destino + Dotes que valem) num Set só, para não perguntar uma por uma. Nunca falha. */
export function especiaisDe(u: string, agora = Date.now()): ReadonlySet<Especial> {
  try {
    return new Set<Especial>([...especiaisDoDestino(u), ...especiaisDosDotes(u, agora)]);
  } catch (e) {
    console.error("Especiais:", e);
    return new Set();
  }
}

/** Prodígio Inigualável: 1 ponto a cada 2 níveis (era 3). */
export const NIVEIS_POR_PONTO_DO_PRODIGIO = 2;
/** Além dos Limites: depois do nível 50, 1 ponto a cada 15.000 XP, até +4. */
export const PONTOS_DEPOIS_DO_50 = { xp: 15_000, maximo: 4 } as const;
/** Quantos níveis dão 1 ponto para `u` (sem `u`: a regra de todos). */
export const niveisPorPontoDe = (u?: string) => (u && temEspecial(u, "pontos_cada_2") ? NIVEIS_POR_PONTO_DO_PRODIGIO : NIVEIS_POR_PONTO);
/** Os pontos que o NÍVEL dá a `u` (o Prodígio muda o passo). */
export const pontosNoNivel = (nivel: number, u?: string) => Math.floor(nivel / niveisPorPontoDe(u));
/** Todos os pontos que o XP dá a `u`: os do nível + os do Além dos Limites depois do 50. */
export function pontosGanhos(xp: number, u?: string): number {
  const nivel = nivelDe(xp).nivel;
  const doNivel = pontosNoNivel(nivel, u);
  if (!u || nivel < NIVEL_MAX || !temEspecial(u, "pontos_pos_50")) return doNivel;
  return doNivel + Math.min(PONTOS_DEPOIS_DO_50.maximo, Math.floor(Math.max(0, xp - xpNoComecoDo(NIVEL_MAX)) / PONTOS_DEPOIS_DO_50.xp));
}

/** XP total no começo do nível `n` (para "definir nível"). */
export const xpNoComecoDo = (n: number) => Array.from({ length: Math.max(0, Math.min(n, NIVEL_MAX) - 1) }, (_, i) => xpParaSubir(i + 1)).reduce((a, b) => a + b, 0);

/**
 * Devolve os pontos distribuídos: os atributos voltam e os pontos ficam livres de novo. Só os pontos
 * registrados em `distribuidos` voltam (nunca abaixo do valor que a ficha tinha antes deles).
 */
export function desfazerPontos(atributos: Atributos, p: Progresso): { atributos: Atributos; progresso: Progresso } {
  const volta = { ...atributos };
  let devolvidos = 0;
  for (const [chave, n] of Object.entries(p.distribuidos ?? {}) as [ChaveAtributo, number][]) {
    volta[chave] = Math.max(1, volta[chave] - n);
    devolvidos += n;
  }
  return { atributos: volta, progresso: { ...p, pontosGastos: Math.max(0, p.pontosGastos - devolvidos), distribuidos: {} } };
}

/** Novo XP total pela equipe. Se o nível novo der menos pontos do que os já usados, eles voltam. `u`: conta o Destino dele. */
export function comXp(atributos: Atributos, p: Progresso, xp: number, u?: string): { atributos: Atributos; progresso: Progresso; devolveu: boolean } {
  const novo = { ...p, xp: Math.max(0, Math.floor(xp)) };
  if (novo.pontosGastos <= pontosGanhos(novo.xp, u)) return { atributos, progresso: novo, devolveu: false };
  return { ...desfazerPontos(atributos, novo), devolveu: true };
}
/**
 * Pontos para distribuir. Com `u`, contam o Prodígio e o Além dos Limites; quem perdeu o Destino com pontos já gastos acima
 * do total novo fica com 0 (nunca negativo; os atributos ficam como estão).
 */
export const pontosLivres = (p: Progresso, u?: string) => Math.max(0, pontosGanhos(p.xp, u) - p.pontosGastos);

/** Títulos por nível (mostrados no guia Níveis e XP). */
export const TITULOS = [
  { nivel: 1, emoji: "🌱", nome: "Recém-chegado(a)" },
  { nivel: 5, emoji: "🌷", nome: "Morador(a)" },
  { nivel: 10, emoji: "🌸", nome: "Rosto Conhecido" },
  { nivel: 20, emoji: "🦋", nome: "Veterano(a)" },
  { nivel: 35, emoji: "♦️", nome: "Lenda da Cidade" },
  { nivel: 50, emoji: "👑", nome: "Patrimônio de Midara" },
] as const;
export const tituloDe = (nivel: number) => [...TITULOS].reverse().find((t) => nivel >= t.nivel)!;

/** Cargos de nível que a pessoa deve ter: Novato até o 4, Veterano a partir do 20. */
export const cargosDoNivel = (nivel: number) => ({ novato: nivel < 5, veterano: nivel >= 20 });

// ---------------- XP de RP com Destino e Dotes ----------------

/** +% das condições do Destino e dos Dotes (somam com o `xp` deles e dividem o mesmo teto, TETOS_DE_DESTINO_E_DOTES.xp). */
export const XP_DAS_CONDICOES = { cena_longa: 10, canal_diferente: 8, horario_manha: 10, horario_noite: 10, contra_a_mare: 15 } as const;
/** Cena longa: a mensagem com estes caracteres úteis. */
export const CENA_LONGA = 800;
/** As primeiras mensagens de RP do dia (com XP) ganham +40%: grande de propósito, FORA do teto. */
export const PRIMEIRAS_DO_DIA = { mensagens: 3, xp: 40 } as const;
/** Fora do teto: o Curioso por Natureza (+40 XP no primeiro RP de cada lugar), o No Lugar Certo (+3 por mensagem no RP juntos). */
export const XP_DO_LUGAR_NOVO = 40;
export const XP_DO_RP_JUNTOS = 3;
/** Líder Nato (Destino), no RP juntos: a OUTRA pessoa ganha +10% e quem tem +5% (uma vez por par, por dia). */
export const XP_DO_LIDER = { outro: 10, lider: 5 } as const;

/** A hora em Brasília (0 a 23). */
export const horaEmBrasilia = (ms: number) =>
  Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", hourCycle: "h23" }).format(new Date(ms))) % 24;
export const ehManha = (ms: number) => { const h = horaEmBrasilia(ms); return h >= 5 && h < 11; };
export const ehNoite = (ms: number) => { const h = horaEmBrasilia(ms); return h >= 20 || h < 4; };

export interface MensagemDeRP {
  /** Caracteres úteis (textoUtil). */
  caracteres: number;
  agora: number;
  canal: string;
  /** O canal da mensagem anterior (Inquieto). */
  canalAnterior?: string;
  /** Mensagens de RP com XP que a pessoa já teve hoje (antes desta). */
  rpHoje: number;
}

/**
 * O +% de XP de RP de agora: raça e acessórios ・ Destino e Dotes com as condições (cena longa, canal diferente, horário,
 * contra a maré), no teto deles ・ as 3 primeiras do dia (fora do teto) ・ o buff temporário mais forte (comida, lazer,
 * encontro ou o Momento de protagonista: vale o mais forte, não somam).
 */
export function percentualDeXp(u: string, c: MensagemDeRP, esp: ReadonlySet<Especial> = especiaisDe(u, c.agora)): number {
  const todos = efeitoDe(u).xp ?? 0;
  const dd = efeitoDeDestinoEDotes(u, c.agora).xp ?? 0;
  let cond = 0;
  if (esp.size) {
    const X = XP_DAS_CONDICOES;
    if (esp.has("cena_longa") && c.caracteres >= CENA_LONGA) cond += X.cena_longa;
    if (esp.has("canal_diferente") && c.canalAnterior && c.canalAnterior !== c.canal) cond += X.canal_diferente;
    if (esp.has("horario_manha") && ehManha(c.agora)) cond += X.horario_manha;
    if (esp.has("horario_noite") && ehNoite(c.agora)) cond += X.horario_noite;
    if (esp.has("contra_a_mare") && emApuros(u, c.agora)) cond += X.contra_a_mare;
  }
  // O teto é do que Destino + Dotes dão JUNTOS: o `xp` deles (já com o teto) + as condições.
  const destinoEDotes = cond ? Math.min(TETOS_DE_DESTINO_E_DOTES.xp, dd + cond) : dd;
  const primeiras = esp.has("primeiras_mensagens") && c.rpHoje < PRIMEIRAS_DO_DIA.mensagens ? PRIMEIRAS_DO_DIA.xp : 0;
  const buff = Math.max(bonusDeXp(u, c.agora), momentoAtivo(u, c.agora) ? BONUS_DO_MOMENTO.xp : 0);
  return todos - dd + destinoEDotes + primeiras + buff;
}

/**
 * O que vem por FORA do teto numa mensagem que deu XP: +XP fixo (lugar novo, RP juntos) e +% do Líder Nato. Também conta
 * os feitos (Curioso por Natureza, Madrugador, Noturno). Grava os usos do dia do Líder. Nunca falha (erro: nada a mais).
 */
export function extrasDoRp(u: string, c: MensagemDeRP & { rpDaCidade: boolean; lugares: readonly string[]; parceiros: readonly string[] }, esp: ReadonlySet<Especial>): { xp: number; pct: number; lugarNovo: boolean } {
  let xp = 0;
  let pct = 0;
  const lugarNovo = c.rpDaCidade && !c.lugares.includes(c.canal);
  try {
    if (lugarNovo) {
      if (esp.has("lugar_novo")) xp += XP_DO_LUGAR_NOVO;
      registrarFeito(u, "curioso_por_natureza", c.canal);
    }
    if (ehManha(c.agora)) registrarFeito(u, "madrugador");
    if (ehNoite(c.agora)) registrarFeito(u, "noturno");
    if (c.parceiros.length) {
      if (esp.has("rp_juntos_xp")) xp += XP_DO_RP_JUNTOS;
      // Um bônus de cada lado por mensagem; cada par vale uma vez por dia (o uso fica com quem ganha).
      const lider = c.parceiros.find((v) => temEspecial(v, "puxar_o_grupo", c.agora) && usarHoje(u, `lider-outro:${v}`, c.agora));
      if (lider) pct += XP_DO_LIDER.outro;
      if (esp.has("puxar_o_grupo") && c.parceiros.some((v) => usarHoje(u, `lider-eu:${v}`, c.agora))) pct += XP_DO_LIDER.lider;
    }
  } catch (e) {
    console.error("XP de RP (extras):", e);
  }
  return { xp, pct, lugarNovo };
}

/** Protagonista de Sua Era: a cada 10 níveis, notícia automática no MiNews. Chame quando alguém subir de nível. */
export function noticiaDoNivel(u: string): void {
  try {
    const marco = nivelParaNoticia(u);
    const nome = FICHAS.pegar(u)?.nome;
    if (marco && nome) publicarNoticia({ titulo: "🎬 Protagonista em ascensão", texto: `🎬 **${nome}** chegou ao nível ${marco}.`, tipo: "auto" });
  } catch (e) {
    console.error("Notícia de nível:", e);
  }
}

// ---------------- Canais de RP ----------------

/** Ids dos canais de RP (perfil "rp": cidades e escolas). */
export function canaisDeRP(): Set<string> {
  const ids = lerEstado().canais;
  // Cidades e escolas (perfil "rp") e o 🚆・vagões: o RP no chat da viagem vale como nas cidades (decisão do dono, 27/11/2026).
  return new Set(TODOS_OS_CANAIS.filter((c) => !c.divisoria && ["rp", "viagem"].includes(c.perfil ?? c.categoria.perfil)).map((c) => ids[c.chave]).filter((id): id is string => !!id));
}

// ---------------- Mensagem de RP ----------------

/** Põe ou tira Novato e Veterano conforme o nível. */
export async function sincronizarCargosDoNivel(membro: GuildMember, nivel: number): Promise<void> {
  const ids = lerEstado().cargos;
  const quer = cargosDoNivel(nivel);
  for (const chave of ["novato", "veterano"] as const) {
    const id = ids[chave];
    if (!id) continue;
    const tem = membro.roles.cache.has(id);
    if (quer[chave] && !tem) await membro.roles.add(id).catch((e) => console.error("Cargo de nível:", e));
    if (!quer[chave] && tem) await membro.roles.remove(id).catch((e) => console.error("Cargo de nível:", e));
  }
}

/** Cargos de nível de quem acabou de ter a ficha aprovada (nível 1: Novato). */
export async function cargosDaFichaNova(guild: Guild, usuario: string): Promise<void> {
  const membro = await guild.members.fetch(usuario).catch(() => null);
  if (membro) await sincronizarCargosDoNivel(membro, nivelDe(progressoDe(usuario).xp).nivel);
}

/**
 * Mensagem nova: se for RP de quem tem ficha, soma o XP (numa gravação só) e, se o nível mudou,
 * acerta os cargos. Silencioso: o nível aparece no /perfil. Devolve o canal e quantos caracteres
 * valeram (o turno de trabalho soma os mesmos, src/sistemas/empregos.ts), ou null.
 */
export async function registrarRP(m: Message): Promise<{ canal: string; contados: number } | null> {
  if (m.author.bot || !m.inGuild() || !m.member) return null;
  const pai = m.channel.isThread() ? m.channel.parentId : null;
  const canal = pai ?? m.channelId;
  // RP nas cidades e escolas vale inteiro; dentro de uma moradia, a 🛋️ Sala dá uma parte (cômodos, casa-efeitos.ts).
  const daCidade = canaisDeRP().has(canal);
  const fator = daCidade ? 1 : fatorDeXpNoCanal(m.channelId, pai);
  if (!fator) return null;
  const u = m.author.id;
  const agora = m.createdTimestamp;
  if (!FICHAS.pegar(u)) return null;
  const antes = progressoDe(u);
  const caracteres = textoUtil(m.content).length;
  const ganho = ganhoDaMensagem(caracteres, agora, antes.ultima);
  const { contados } = ganho;
  const rpHoje = contagemDoDia(u, agora).rp ?? 0;
  const msg: MensagemDeRP = { caracteres, agora, canal, canalAnterior: antes.canal, rpHoje };
  const esp = especiaisDe(u, agora);
  // Comida e bebida com efeito (+% de XP por algumas horas, src/data/itens.ts `buff`), o traço da raça (humano: +10%,
  // tracos.ts) e o Destino e os Dotes (com as condições deles). Se algo do sistema novo falhar, vale a conta de antes.
  let pct: number;
  try {
    pct = percentualDeXp(u, msg, esp);
  } catch (e) {
    console.error("XP de RP:", e);
    pct = bonusDeXp(u, agora) + (efeitoDe(u).xp ?? 0);
  }
  const base = Math.round(ganho.xp * fator * (1 + pct / 100));
  if (!base) return null;
  // Teto do dia (o Livre das Amarras: 35): passou, o RP segue valendo para turno, aula, RP juntos e encontros, só não dá XP (nem cansa).
  const teto = tetoDeRpDe(u, TETO_DE_RP_POR_DIA);
  if (rpHoje >= teto && !ehContaAdmin(u)) {
    PROGRESSO.gravar(u, { ...antes, ultima: agora, canal });
    rpNoCanal(u, m.channelId, agora);
    return { canal, contados };
  }
  // Fora do teto do Destino e dos Dotes: lugar novo, RP juntos, Líder Nato (e os feitos).
  const extras = extrasDoRp(u, { ...msg, rpDaCidade: daCidade, lugares: antes.lugares ?? [], parceiros: parceirosNoCanal(u, m.channelId, agora) }, esp);
  const xp = (base + extras.xp + Math.round(ganho.xp * fator * extras.pct / 100)) * fatorDoImpulso(u, "xp", agora);
  const lugares = extras.lugarNovo ? [...(antes.lugares ?? []), canal] : antes.lugares;
  const depois = PROGRESSO.gravar(u, { ...antes, xp: antes.xp + xp, ultima: agora, canal, ...(lugares ? { lugares } : {}) });
  // Fazer RP cansa (pedido do dono, 26/11/2026): o XP ganho é o esforço (fome, sede, energia e higiene).
  gastarAgora(u, xp, agora);
  registrarAcao(u, "rp", 1, agora);
  // Chegou ao teto do dia: um dia da Persistência Extraordinária (só conta para quem tem o especial).
  if (rpHoje + 1 >= teto) {
    try { marcarDiaDaSequencia(u, agora); } catch (e) { console.error("Sequência:", e); }
  }
  rpNoCanal(u, m.channelId, agora); // RP juntos e encontros (relacionamentos.ts)
  const [n0, n1] = [nivelDe(antes.xp).nivel, nivelDe(depois.xp).nivel];
  if (n1 > n0) noticiaDoNivel(u);
  if (n1 !== n0 || antes.xp === 0) await sincronizarCargosDoNivel(m.member, n1);
  return { canal, contados };
}
