// DESTINO E DOTES no motor dos minigames (30/11/2026): o que o sistema novo muda numa partida. O motor (motor.ts) chama
// `prepararPartida` ao começar, `salvamento` e `tempoExtra` ao julgar e `aoTerminar` no fim. Quem não tem nada disso paga só
// umas leituras do banco (`temEspecial` e o efeito somado); nada aqui pode quebrar uma partida (tudo em try/catch no motor).
//
//   - Segundos e perdões por ALVO (`extraDoMinigame` de tracos.ts): o atributo, a FAMÍLIA do jogo, prova, entrevista, 🔥,
//     o jogo (`jogo:<id>` e os apelidos dos Dotes) e, só na 1ª rodada, "primeira". Na cozinha, a etapa da rodada também.
//   - Especiais: fio do destino, 1º minigame do dia, depois do Mal, azar compensado, teimosia, desastrado na cozinha,
//     salvamentos (golpe de sorte, refazer a rodada, primeiro erro), +8 s do improviso, opção riscada e os feitos.

import { colecao } from "../../data/banco.ts";
import type { AlvoDeMinigame, ChaveAtributo, FamiliaDeMinigame } from "../../data/racas.ts";
import { BONUS_DO_MOMENTO, consumirFio, momentoAtivo } from "../destino.ts";
import { registrarFeito } from "../dotes.ts";
import { podeUsarHoje, temEspecial, usarHoje } from "../especiais.ts";
import { nivelDe, progressoDe } from "../progresso.ts";
import { TETOS_DE_DESTINO_E_DOTES, efeitoDeDestinoEDotes, extraDoMinigame } from "../tracos.ts";
import type { Modo, Partida, Sorte } from "./motor.ts";

// ---------------- Família e apelidos de cada jogo ----------------

/** A família de cada jogo (os Dotes "de memória", "de análise"...). Jogo novo precisa de família (o teste confere). */
export const FAMILIA_DO_JOGO: Readonly<Record<string, FamiliaDeMinigame>> = {
  // jogos.ts
  prefeitura: "percepcao", hospital: "analise", delegacia: "analise", banco: "analise", escola: "analise", universidade: "analise",
  salao: "percepcao", livraria: "coordenacao", hotel: "percepcao", padaria: "coordenacao", sushi: "coordenacao", academia: "analise",
  farmacia: "analise", shopping: "analise", mercado: "coordenacao", estacao: "percepcao", chocolateria: "coordenacao", doceria: "coordenacao",
  jornal: "percepcao", concessionaria: "analise", motokaze: "analise",
  // jogos-atendimento.ts: o molde do pedido é atendimento; a casa de chá também (o cliente descreve o chá)
  cafeteria: "atendimento", bubble_tea: "atendimento", confeitaria: "atendimento", floricultura: "atendimento", boutique: "atendimento",
  galeria: "atendimento", casa_de_cha: "atendimento", pet_shop: "atendimento", brinquedos: "atendimento", games: "atendimento",
  ramen: "atendimento", lanchonete: "atendimento", izakaya: "atendimento", restaurante: "atendimento",
  hangar: "percepcao", lavanderia: "percepcao", konbini: "percepcao",
  // jogos-entretenimento.ts (o turno dos 12 lugares de lazer): todos do molde, menos a porta do clube
  onsen: "atendimento", mirante: "atendimento", aquario: "atendimento", zoologico: "atendimento", karaoke: "atendimento", boliche: "atendimento",
  fliperama: "atendimento", patinacao: "atendimento", yumeland: "atendimento", bar: "atendimento", cinema: "atendimento", clube: "percepcao",
  // jogos-estudo.ts
  "curso:tecnico": "coordenacao", "curso:exatas": "analise", "curso:humanas": "analise", "curso:saude": "analise", "curso:geral": "analise", "curso:magia": "analise",
  // jogos-lazer.ts (a diversão e os opcionais da noite)
  "tokyo_bar-midnight-rose:drinque": "atendimento", "tokyo_clube-neon-heart:batida": "memoria",
  "tokyo_karaokê-utahime": "memoria", "osaka_boliche-strike": "percepcao", "osaka_fliperama-game-center": "memoria",
  "sapporo_pista-de-patinação": "analise", "osaka_parque-yumeland": "percepcao",
};
/** A família do jogo (as receitas da cozinha são coordenação). */
export const familiaDoJogo = (id: string): FamiliaDeMinigame | null => FAMILIA_DO_JOGO[id] ?? (id.startsWith("cozinha_") ? "coordenacao" : null);

/** Os apelidos que os Dotes usam (`jogo:tiro`, `jogo:diagnostico`...). Os de lugar de lazer valem no JOGO da diversão (o spare,
 *  o programa, a letra), não no balcão do turno; o fliperama vale nos dois (o Dote é de quem mexe com tecnologia, como os Games). */
export const APELIDOS_DO_JOGO: Readonly<Record<string, readonly `jogo:${string}`[]>> = {
  "osaka_parque-yumeland": ["jogo:tiro"],
  "osaka_boliche-strike": ["jogo:boliche", "jogo:spare"],
  "sapporo_pista-de-patinação": ["jogo:patinacao"],
  "tokyo_karaokê-utahime": ["jogo:karaoke"],
  "osaka_fliperama-game-center": ["jogo:fliperama"],
  fliperama: ["jogo:fliperama"],
  games: ["jogo:games"],
  "curso:tecnico": ["jogo:bancada"],
  concessionaria: ["jogo:diagnostico"],
  motokaze: ["jogo:diagnostico"],
};

/** Os alvos que valem a partida toda (sem "primeira" nem a etapa da cozinha, que são por rodada). */
export function alvosDoJogo(id: string, modo: Modo, atributo: ChaveAtributo, dificuldade = 0): AlvoDeMinigame[] {
  const alvos: AlvoDeMinigame[] = [atributo, `jogo:${id}`, ...(APELIDOS_DO_JOGO[id] ?? [])];
  const familia = familiaDoJogo(id);
  if (familia) alvos.push(familia);
  if (modo === "vestibular" || modo === "prova") alvos.push("prova");
  if (modo === "entrevista") alvos.push("entrevista");
  if (dificuldade > 0) alvos.push("dificil");
  if (id.startsWith("cozinha_")) alvos.push("jogo:cozinha");
  return alvos;
}

// ---------------- O que fica guardado entre partidas ----------------

/** Coleção da PESSOA (sai no reset), id = usuário: o bônus depois do Mal, os Mal seguidos e a teimosia de cada tentativa. */
interface Memoria {
  /** Até quando o próximo minigame tem o bônus de depois do Mal (Alma Indomável). */
  malAte?: number;
  /** Quantos Mal seguidos (Azarado). */
  malSeguidos?: number;
  /** `${modo}:${jogo}` → o último dia de tentativa e quantos dias seguidos (Teimoso). */
  tentativas?: Record<string, { dia: string; n: number }>;
}
export const MEMORIA_DOS_MINIGAMES = colecao<Memoria>("minigames-destino");

const diaDe = (agora: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(agora));
const DIA_MS = 24 * 60 * 60 * 1000;
export const BONUS_DEPOIS_DO_MAL = { segundos: 4, perdao: 1 } as const;
export const TEIMOSIA = { porDia: 2, maximo: 6 } as const;
export const IMPROVISO_S = 8;
export const CHANCE_DO_GOLPE = 0.4;
export const COZINHA_LENTA_S = 2;

// ---------------- Começo da partida ----------------

export interface Preparo {
  /** Segundos a mais em toda rodada (Destino + Dotes, momento e o desconto da 🔥 que o Sangue Frio devolve). */
  segundos: number;
  /** A diferença de cada rodada (a 1ª, a etapa da cozinha), se houver. */
  extras?: number[];
  perdao: number;
  riscar?: true;
  /** O que entrou nesta partida, para a primeira tela. */
  bonus?: string[];
}

/**
 * O que o Destino e os Dotes dão nesta partida. `teste` (a equipe olhando o jogo): só os números, nada se gasta nem se guarda.
 * `tiraDaDificuldade`: os segundos que a 🔥 já tirou (o Sangue Frio devolve a metade). `etapas`: as da cozinha, uma por rodada.
 */
export function prepararPartida(u: string, id: string, modo: Modo, atributo: ChaveAtributo, o: {
  dificuldade: number; tiraDaDificuldade: number; buff: number; rodadas: number; etapas?: readonly string[]; agora: number;
}): Preparo {
  const T = TETOS_DE_DESTINO_E_DOTES;
  const teste = modo === "teste";
  const bonus: string[] = [];
  const e = efeitoDeDestinoEDotes(u, o.agora);
  const alvos = alvosDoJogo(id, modo, atributo, o.dificuldade);

  // Os especiais guardados (gastam ao começar; no teste nada se gasta).
  let segEsp = 0;
  /** O especial que daria +1 perdão (se couber no teto), para a tela. */
  let perdaoEsp: string | null = null;
  const mem = teste ? null : MEMORIA_DOS_MINIGAMES.pegar(u);
  let novaMem: Memoria | null = null;
  if (mem?.malAte !== undefined) {
    novaMem = { ...(novaMem ?? mem) };
    delete novaMem.malAte;
    if (mem.malAte > o.agora && temEspecial(u, "depois_do_mal", o.agora)) {
      segEsp += BONUS_DEPOIS_DO_MAL.segundos;
      perdaoEsp = "🔥 Depois do Mal";
      bonus.push(`🔥 Depois do Mal: +${BONUS_DEPOIS_DO_MAL.segundos} s`);
    }
  }
  if ((mem?.malSeguidos ?? 0) >= 2) {
    novaMem = { ...(novaMem ?? mem!), malSeguidos: 0 };
    if (temEspecial(u, "azar_compensado", o.agora)) perdaoEsp ??= "🐈‍⬛ Azar compensado";
  }
  if (!teste && (modo === "entrevista" || modo === "vestibular" || modo === "prova") && temEspecial(u, "tentativa_seguida", o.agora)) {
    const chave = `${modo}:${id}`;
    const base = novaMem ?? mem ?? {};
    const t = base.tentativas?.[chave];
    const hoje = diaDe(o.agora);
    const n = t?.dia === hoje ? t.n : t?.dia === diaDe(o.agora - DIA_MS) ? t.n + 1 : 0;
    novaMem = { ...base, tentativas: { ...(base.tentativas ?? {}), [chave]: { dia: hoje, n } } };
    const s = Math.min(TEIMOSIA.maximo, TEIMOSIA.porDia * n);
    if (s) {
      segEsp += s;
      bonus.push(`🐐 Teimosia: +${s} s`);
    }
  }
  if (novaMem) MEMORIA_DOS_MINIGAMES.gravar(u, novaMem);

  // Segundos: os alvos de toda rodada e, por rodada, a "primeira" e a etapa da cozinha (tudo no teto de +8 s).
  const naRodada = (r: number) => {
    const extra: AlvoDeMinigame[] = [...(r === 0 ? ["primeira" as const] : []), ...(o.etapas?.[r] ? [`jogo:cozinha:${o.etapas[r]}` as const] : [])];
    return Math.min(T.segundos, extraDoMinigame(e, [...alvos, ...extra]).segundos + segEsp);
  };
  const comum = Math.min(T.segundos, extraDoMinigame(e, alvos).segundos + segEsp);
  const extras = Array.from({ length: o.rodadas }, (_, r) => naRodada(r) - comum);
  // Desastrado: na cozinha, a 1ª etapa −2 s (fora do teto: é desvantagem).
  if (id.startsWith("cozinha_") && temEspecial(u, "cozinha_primeira_lenta", o.agora)) extras[0] = (extras[0] ?? 0) - COZINHA_LENTA_S;

  // Momento de protagonista: buff de tempo, vale o mais forte entre ele e o da comida (não somam).
  let segundos = comum;
  if (momentoAtivo(u, o.agora) && BONUS_DO_MOMENTO.segundos > o.buff) {
    segundos += BONUS_DO_MOMENTO.segundos - o.buff;
    bonus.push(`🎬 Momento de protagonista: +${BONUS_DO_MOMENTO.segundos} s`);
  }
  // Sangue Frio: a 🔥 tira só a metade.
  if (o.tiraDaDificuldade > 0 && temEspecial(u, "dificil_metade", o.agora)) segundos += Math.floor(o.tiraDaDificuldade / 2);

  // Perdões: os números (teto +1) e um especial que caiba no teto; o 1º do dia só gasta se acrescentar.
  let perdao = extraDoMinigame(e, [...alvos, "primeira"]).perdao;
  if (perdao < T.perdao && perdaoEsp) {
    perdao += 1;
    bonus.push(`${perdaoEsp}: +1 chance`);
  } else if (perdao < T.perdao && !teste && temEspecial(u, "perdao_primeiro_do_dia", o.agora) && podeUsarHoje(u, "perdao_primeiro_do_dia", o.agora)) {
    const nivel = nivelDe(progressoDe(u).xp).nivel;
    if ((nivel <= 15 || modo === "entrevista" || modo === "vestibular") && usarHoje(u, "perdao_primeiro_do_dia", o.agora)) {
      perdao += 1;
      bonus.push("☘️ 1º minigame do dia: +1 chance");
    }
  }
  // Fio do destino: +1 perdão fora do teto.
  if (!teste && consumirFio(u)) {
    perdao += 1;
    bonus.push("🧵 Fio do destino: +1 chance");
  }

  return {
    segundos, perdao,
    ...(extras.some((x) => x !== 0) ? { extras } : {}),
    ...(temEspecial(u, "riscar_opcao", o.agora) ? { riscar: true as const } : {}),
    ...(bonus.length ? { bonus } : {}),
  };
}

// ---------------- Durante a partida ----------------

/** A diversão é em dupla (a partida fica no nome de quem convidou)? Lê a coleção do lazer.ts ("lazer-partidas"). */
const DIVERSOES = colecao<{ chave: string; dupla?: string }>("lazer-partidas");
const emDupla = (u: string, p: Partida) => p.modo === "lazer" && (() => {
  const d = DIVERSOES.pegar(u);
  return !!d?.dupla && d.chave === p.empresa;
})();

export type Salvamento = { tipo: "refazer" | "primeiro_erro"; recado: string } | { tipo: "golpe"; recado: string };

/**
 * Uma rodada errada SEM perdão sobrando: um salvamento (no máximo 1 por partida, somando todos). Refazer a rodada (Abençoado
 * pelo Destino; não no lazer em dupla), o primeiro erro do dia (Instinto Arcano) e o golpe de sorte (Filho da Fortuna, 40%;
 * não no teste nem no lazer em dupla). O golpe que não sai também gasta o salvamento da partida.
 */
export function salvamento(u: string, p: Partida, sorte: Sorte, agora: number): Salvamento | null {
  if (p.salvou) return null;
  const dupla = emDupla(u, p);
  if (!dupla && temEspecial(u, "refazer_rodada", agora)) return { tipo: "refazer", recado: "🧵 Abençoado pelo destino: a rodada recomeça, com tempo cheio!" };
  if (p.modo !== "teste" && temEspecial(u, "primeiro_erro", agora) && usarHoje(u, "primeiro_erro", agora)) {
    return { tipo: "primeiro_erro", recado: "🌌 Instinto arcano: o primeiro erro do dia não conta. Outra chance!" };
  }
  if (p.modo !== "teste" && !dupla && temEspecial(u, "golpe_de_sorte", agora)) {
    return sorte() < CHANCE_DO_GOLPE ? { tipo: "golpe", recado: "🎲 Golpe de sorte! A rodada errada virou acerto." } : { tipo: "golpe", recado: "" };
  }
  return null;
}

/** O tempo da rodada acabou: o Improvisador ganha +8 s uma vez por dia (não no teste). */
export const tempoExtra = (u: string, p: Partida, agora: number): boolean =>
  p.modo !== "teste" && temEspecial(u, "tempo_extra_8", agora) && usarHoje(u, "tempo_extra_8", agora);

// ---------------- Fim da partida ----------------

/** O placar saiu (ou a partida foi largada = Mal): guarda o Mal para o próximo e conta os feitos. Nada no teste. */
export function aoTerminar(u: string, empresa: string, modo: Modo, nivel: "excelente" | "bom" | "raspando" | "mal", agora = Date.now()): void {
  if (modo === "teste") return;
  const mal = nivel === "mal";
  const depois = temEspecial(u, "depois_do_mal", agora);
  const azar = temEspecial(u, "azar_compensado", agora);
  if (depois || azar) {
    const mem = MEMORIA_DOS_MINIGAMES.pegar(u) ?? {};
    const nova: Memoria = { ...mem };
    // Um Mal novo só renova o prazo (não acumula).
    if (depois && mal) nova.malAte = agora + DIA_MS;
    if (azar) nova.malSeguidos = mal ? (mem.malSeguidos ?? 0) + 1 : 0;
    MEMORIA_DOS_MINIGAMES.gravar(u, nova);
  }
  if (nivel === "excelente") {
    if (APELIDOS_DO_JOGO[empresa]?.includes("jogo:tiro")) registrarFeito(u, "mira_precisa");
    if (familiaDoJogo(empresa) === "memoria") registrarFeito(u, "memoria_fotografica");
  }
}
