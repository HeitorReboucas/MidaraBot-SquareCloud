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
import { rpNoCanal } from "./relacionamentos.ts";
import { efeitoDe } from "./tracos.ts";
import { fatorDoImpulso } from "./impulsos.ts";
import { ehContaAdmin } from "./conta-admin.ts";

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

/** Novo XP total pela equipe. Se o nível novo der menos pontos do que os já usados, eles voltam. */
export function comXp(atributos: Atributos, p: Progresso, xp: number): { atributos: Atributos; progresso: Progresso; devolveu: boolean } {
  const novo = { ...p, xp: Math.max(0, Math.floor(xp)) };
  if (novo.pontosGastos <= pontosDoNivel(nivelDe(novo.xp).nivel)) return { atributos, progresso: novo, devolveu: false };
  return { ...desfazerPontos(atributos, novo), devolveu: true };
}
export const pontosLivres = (p: Progresso) => Math.max(0, pontosDoNivel(nivelDe(p.xp).nivel) - p.pontosGastos);

/** Títulos por nível (mostrados no guia Níveis e XP). */
export const TITULOS = [
  { nivel: 1, emoji: "🌱", nome: "Recém-chegado(a)" },
  { nivel: 5, emoji: "🌷", nome: "Morador(a)" },
  { nivel: 10, emoji: "🌸", nome: "Rosto Conhecido" },
  { nivel: 20, emoji: "🦋", nome: "Veterano(a)" },
  { nivel: 35, emoji: "💎", nome: "Lenda da Cidade" },
  { nivel: 50, emoji: "👑", nome: "Patrimônio de Midara" },
] as const;
export const tituloDe = (nivel: number) => [...TITULOS].reverse().find((t) => nivel >= t.nivel)!;

/** Cargos de nível que a pessoa deve ter: Novato até o 4, Veterano a partir do 20. */
export const cargosDoNivel = (nivel: number) => ({ novato: nivel < 5, veterano: nivel >= 20 });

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
  const fator = canaisDeRP().has(canal) ? 1 : fatorDeXpNoCanal(m.channelId, pai);
  if (!fator) return null;
  if (!FICHAS.pegar(m.author.id)) return null;
  const antes = progressoDe(m.author.id);
  const ganho = ganhoDaMensagem(textoUtil(m.content).length, m.createdTimestamp, antes.ultima);
  const { contados } = ganho;
  // Comida e bebida com efeito (+% de XP por algumas horas, src/data/itens.ts `buff`).
  // + o traço da raça (humano: +10%), src/sistemas/tracos.ts.
  const xp = Math.round(ganho.xp * fator * (1 + (bonusDeXp(m.author.id, m.createdTimestamp) + (efeitoDe(m.author.id).xp ?? 0)) / 100)) * fatorDoImpulso(m.author.id, "xp", m.createdTimestamp);
  if (!xp) return null;
  // Teto do dia: passou, o RP segue valendo para turno, aula, RP juntos e encontros, só não dá XP (nem cansa).
  if ((contagemDoDia(m.author.id, m.createdTimestamp).rp ?? 0) >= TETO_DE_RP_POR_DIA && !ehContaAdmin(m.author.id)) {
    PROGRESSO.gravar(m.author.id, { ...antes, ultima: m.createdTimestamp });
    rpNoCanal(m.author.id, m.channelId, m.createdTimestamp);
    return { canal, contados };
  }
  const depois = PROGRESSO.gravar(m.author.id, { ...antes, xp: antes.xp + xp, ultima: m.createdTimestamp });
  // Fazer RP cansa (pedido do dono, 26/11/2026): o XP ganho é o esforço (fome, sede, energia e higiene).
  gastarAgora(m.author.id, xp, m.createdTimestamp);
  registrarAcao(m.author.id, "rp", 1, m.createdTimestamp);
  rpNoCanal(m.author.id, m.channelId, m.createdTimestamp); // RP juntos e encontros (relacionamentos.ts)
  const [n0, n1] = [nivelDe(antes.xp).nivel, nivelDe(depois.xp).nivel];
  if (n1 !== n0 || antes.xp === 0) await sincronizarCargosDoNivel(m.member, n1);
  return { canal, contados };
}
