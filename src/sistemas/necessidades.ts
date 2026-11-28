// O CORPO do personagem: ❤️ vida, 🍙 fome, 💧 sede, ⚡ energia e 🧼 higiene (pedido do dono, 25-26/11/2026).
//
// FOME, SEDE, ENERGIA e HIGIENE vão de 0 a 100 e caem com ATIVIDADE (pedido do dono, 26/11/2026), não com o tempo:
//   - RP que dá XP: cada ponto de XP ganho é 1 de esforço (src/sistemas/progresso.ts, registrarRP);
//   - turno de trabalho que valeu: 120 de esforço (meio período 60; src/sistemas/empregos.ts, encerrarTurno);
//   - estudo: 100 por aula válida (src/sistemas/estudos.ts: ESFORCO.estudo).
//   Por esforço: fome −0,10, sede −0,14, energia −0,12, higiene −0,08 (um post de 30 XP: −3 / −4,2 / −3,6 / −2,4).
//   Comer e beber enchem fome e sede; DESCANSAR enche a energia (no hotel e no dormitório, com banho: higiene 100);
//   em casa o banho é no 🚿 Banheiro e o Quarto dá bônus (cômodos: src/data/comodos.ts, src/sistemas/casa.ts).
//
// ❤️ VIDA: o máximo cresce com o Corpo e o nível (80 + 5 por Corpo + 2 por nível acima do 1). Guardamos o DANO
// (o que falta): subir de nível ou de Corpo aumenta a vida junto. Cai por:
//   - atividade com a fome ou a sede em 0: o que a barra não tinha para perder sai da vida;
//   - atividade doente: 0,05 por esforço;
//   - dano de combate e eventos (quando chegarem).
// Volta com Curativo (+15), Kit de primeiros socorros (+50) e descansando (30% do máximo, uma vez a cada 8 h).
//
// Debuffs (o quanto tiram das rolagens; liga quando as rolagens/combate chegarem, `penalidade` já diz):
//   fome/sede/energia abaixo de 25 → Fome / Sede / Cansaço (−1); em 0 → Inanição / Desidratação / Exaustão (−3)
//   higiene abaixo de 25 → Mal cheiroso (−1 em Social); em 0 → Imundo(a) (−3 em Social e NÃO trabalha: nem ponto
//     nem entrevista, até se limpar)
//   vida abaixo de 25% → Ferido(a) (−2); em 0 → Inconsciente (não trabalha nem viaja até ser tratado)
//   24 h com fome, sede ou higiene em 0 → Doença (−2; só o Remédio cura)
//
// A queda com o TEMPO continua no código (QUEDA_POR_HORA), desligada (`QUEDA_LIGADA = false`, pedido do dono).
// Coleção "necessidades", id = id do usuário (o dono da ficha). Conta antiga sem um campo começa com ele cheio.

import { sujarAcessorios, atributoDe } from "./acessorios-dados.ts";
import { colecao } from "../data/banco.ts";
import type { ItemDoCatalogo } from "../data/itens.ts";
import type { ChaveAtributo } from "../data/racas.ts";
import { barra } from "../ui/container.ts";
import { FICHAS } from "./ficha/dados.ts";
import { nivelDe, progressoDe } from "./progresso.ts";
import { efeitoDe } from "./tracos.ts";
import { ehContaAdmin } from "./conta-admin.ts";

export interface Necessidades {
  fome: number;
  sede: number;
  /** Energia (descanso). Ausente = cheia (contas de antes dela). */
  energia?: number;
  /** Higiene (banho). Ausente = cheia. */
  higiene?: number;
  /** Quanto falta na VIDA (o máximo depende do Corpo e do nível). Ausente = vida cheia. */
  dano?: number;
  /** Quando os valores acima foram calculados (ms). */
  em: number;
  /** Desde quando a fome, a sede OU a higiene está em 0 (ms). */
  zeroDesde?: number;
  /** Doença: vem de 24 h com fome, sede ou higiene em 0; só o Remédio cura. */
  doente?: boolean;
  /** Sem Cansaço até (ms): café e energético. */
  semCansacoAte?: number;
  /** Último descanso que recuperou vida (ms): descansar cura uma vez a cada 8 h. */
  curouDescansandoEm?: number;
  /** Efeitos de comida e bebida com prazo (`buff` do item): +% de XP e +segundos nos minigames. */
  buffXp?: Buff;
  buffMinigame?: Buff;
}
export interface Buff { valor: number; ate: number }
const ativo = (b: Buff | undefined, agora: number) => (b && b.ate > agora ? b : undefined);

export const NECESSIDADES = colecao<Necessidades>("necessidades");

export const MAXIMO = 100;
/** Quanto cai por HORA, se a queda com o tempo for religada: a fome zera em 50 h, a sede em ~33 h. */
export const QUEDA_POR_HORA = { fome: 2, sede: 3, energia: 2.5 } as const;
/**
 * DESLIGADA a pedido do dono (25/11/2026): nada cai com o tempo; cai com ATIVIDADE (`gastar`, 26/11/2026).
 * Para religar a queda com o tempo: `true`. A conta continua aqui e nos testes.
 */
export const QUEDA_LIGADA = false;
export type Queda = { fome: number; sede: number; energia?: number };
const SEM_QUEDA: Queda = { fome: 0, sede: 0, energia: 0 };
/** A taxa em uso agora (zero enquanto a queda estiver desligada). */
export const quedaAtual = (): Queda => (QUEDA_LIGADA ? QUEDA_POR_HORA : SEM_QUEDA);
export const LIMITE_DEBUFF = 25;
export const HORAS_ATE_DOENCA = 24;
const HORA = 60 * 60 * 1000;

// ---- Atividade (pedido do dono, 26/11/2026) ----
/** Quanto cada barra perde por ponto de esforço. */
export const GASTO_POR_ESFORCO = { fome: 0.1, sede: 0.14, energia: 0.12, higiene: 0.08 } as const;
/** Esforço de cada atividade. RP: o XP ganho na mensagem. */
export const ESFORCO = { turno: 120, meioPeriodo: 60, estudo: 100 } as const;
/** Doente, cada ponto de esforço tira isto da vida. */
export const DANO_DA_DOENCA = 0.05;

// ---- Vida ----
export const VIDA_BASE = 80;
export const VIDA_POR_CORPO = 5;
export const VIDA_POR_NIVEL = 2;
/** Descansar recupera esta parte da vida máxima, uma vez a cada HORAS_ENTRE_CURAS. */
export const CURA_DO_DESCANSO = 0.3;
export const HORAS_ENTRE_CURAS = 8;
/** Abaixo desta parte da vida máxima: Ferido(a). */
export const LIMITE_FERIDO = 0.25;

const limitar = (n: number) => Math.max(0, Math.min(MAXIMO, Math.round(n * 10) / 10));
const arredondar = (n: number) => Math.max(0, Math.round(n * 10) / 10);

/** Quem nunca teve conta começa cheio. */
export const novas = (agora: number): Necessidades => ({ fome: MAXIMO, sede: MAXIMO, energia: MAXIMO, higiene: MAXIMO, em: agora });
export const energiaDe = (n: Necessidades) => n.energia ?? MAXIMO;
export const higieneDe = (n: Necessidades) => n.higiene ?? MAXIMO;
export const danoDe = (n: Necessidades) => n.dano ?? 0;

/** Vida máxima pelo Corpo (atual) e o nível. */
export const vidaMaxima = (corpo: number, nivel: number) => VIDA_BASE + VIDA_POR_CORPO * corpo + VIDA_POR_NIVEL * Math.max(0, nivel - 1);
/** Vida máxima do personagem de alguém (sem ficha: a base). */
export function vidaMaximaDe(usuario: string): number {
  const corpo = FICHAS.pegar(usuario) ? atributoDe(usuario, "corpo") : 0;
  return vidaMaxima(corpo, nivelDe(progressoDe(usuario).xp).nivel) + (efeitoDe(usuario).vida ?? 0); // traço da raça
}
/** A vida agora (máximo − dano, nunca abaixo de 0). */
export const vidaDe = (n: Necessidades, max: number) => Math.max(0, Math.round((max - danoDe(n)) * 10) / 10);

/** Fome, sede ou higiene em 0 liga o relógio da Doença (guarda o começo); saiu de todas, desliga. */
function relogioDoZero(d: Necessidades, desde: number | undefined, agora: number): Necessidades {
  const { zeroDesde: _z, ...resto } = d;
  const algum = d.fome === 0 || d.sede === 0 || higieneDe(d) === 0;
  return algum ? { ...resto, zeroDesde: desde ?? agora } : resto;
}

/** Os valores AGORA (pura: não grava). */
export function atualizar(n: Necessidades, agora: number, queda: Queda = quedaAtual()): Necessidades {
  const horas = Math.max(0, agora - n.em) / HORA;
  const fome = limitar(n.fome - queda.fome * horas);
  const sede = limitar(n.sede - queda.sede * horas);
  const energia = limitar(energiaDe(n) - (queda.energia ?? 0) * horas);
  // Quando zerou: a primeira que chegou a 0 (ou o que já estava guardado). A higiene só cai com atividade.
  const zerou = (antes: number, taxa: number) => (antes <= 0 || taxa <= 0 ? n.em : n.em + (antes / taxa) * HORA);
  let zeroDesde: number | undefined;
  if (fome === 0 || sede === 0 || higieneDe(n) === 0) {
    const candidatos = [fome === 0 ? zerou(n.fome, queda.fome) : Infinity, sede === 0 ? zerou(n.sede, queda.sede) : Infinity, higieneDe(n) === 0 ? n.em : Infinity];
    zeroDesde = n.zeroDesde ?? Math.min(...candidatos);
  }
  const doente = Boolean(n.doente) || (zeroDesde !== undefined && agora - zeroDesde >= HORAS_ATE_DOENCA * HORA);
  return {
    fome, sede, energia, em: agora,
    ...(n.higiene !== undefined ? { higiene: n.higiene } : {}),
    ...(n.dano ? { dano: n.dano } : {}),
    ...(zeroDesde !== undefined ? { zeroDesde } : {}),
    ...(doente ? { doente } : {}),
    ...(n.semCansacoAte && n.semCansacoAte > agora ? { semCansacoAte: n.semCansacoAte } : {}),
    ...(n.curouDescansandoEm ? { curouDescansandoEm: n.curouDescansandoEm } : {}),
    ...(ativo(n.buffXp, agora) ? { buffXp: n.buffXp } : {}),
    ...(ativo(n.buffMinigame, agora) ? { buffMinigame: n.buffMinigame } : {}),
  };
}

/** +% de XP de RP agora (0 sem efeito). */
export const bonusDeXp = (usuario: string, agora = Date.now()) => ativo(NECESSIDADES.pegar(usuario)?.buffXp, agora)?.valor ?? 0;
/** +segundos por rodada nos minigames agora (0 sem efeito). */
export const segundosDoBuff = (usuario: string, agora = Date.now()) => ativo(NECESSIDADES.pegar(usuario)?.buffMinigame, agora)?.valor ?? 0;

/**
 * Uma ATIVIDADE (RP, turno, estudo) gasta as barras (pura). Com a fome ou a sede em 0, o que faltava sai da
 * vida; doente, a vida perde mais um pouco. `vidaMax` limita o dano (a vida não fica "abaixo de 0").
 */
/** `fator`: o traço da raça multiplica cada queda (ex.: demi-humano tem fome 1,3×). */
export function gastar(n: Necessidades, esforco: number, agora: number, vidaMax = Infinity, fator: Partial<Record<"fome" | "sede" | "energia" | "higiene", number>> = {}): Necessidades {
  const antes = atualizar(n, agora);
  if (!(esforco > 0)) return antes;
  const g = { fome: GASTO_POR_ESFORCO.fome * (fator.fome ?? 1), sede: GASTO_POR_ESFORCO.sede * (fator.sede ?? 1), energia: GASTO_POR_ESFORCO.energia * (fator.energia ?? 1), higiene: GASTO_POR_ESFORCO.higiene * (fator.higiene ?? 1) };
  const cair = (v: number, taxa: number) => ({ fica: limitar(v - taxa * esforco), falta: Math.max(0, taxa * esforco - v) });
  const fome = cair(antes.fome, g.fome);
  const sede = cair(antes.sede, g.sede);
  const dano = Math.min(vidaMax, arredondar(danoDe(antes) + fome.falta + sede.falta + (antes.doente ? DANO_DA_DOENCA * esforco : 0)));
  const depois: Necessidades = {
    ...antes,
    fome: fome.fica, sede: sede.fica,
    energia: limitar(energiaDe(antes) - g.energia * esforco),
    higiene: limitar(higieneDe(antes) - g.higiene * esforco),
    ...(dano > 0 ? { dano } : {}),
  };
  return relogioDoZero(depois, antes.zeroDesde, agora);
}

/** Grava o gasto de uma atividade de alguém. */
export function gastarAgora(usuario: string, esforco: number, agora = Date.now()): Necessidades {
  if (ehContaAdmin(usuario)) return necessidadesDe(usuario, agora); // conta de admin não gasta o corpo nem suja acessório
  sujarAcessorios(usuario, esforco); // a mesma atividade suja os acessórios equipados
  return NECESSIDADES.gravar(usuario, gastar(necessidadesDe(usuario, agora), esforco, agora, vidaMaximaDe(usuario), efeitoDe(usuario).gasto));
}

export type Consumo = { ok: true; antes: Necessidades; depois: Necessidades } | { ok: false; erro: string };

/** Comer, beber, se limpar, fazer curativo ou tomar remédio (pura). */
export function consumir(n: Necessidades, item: ItemDoCatalogo, agora: number): Consumo {
  const antes = atualizar(n, agora);
  const mexe = item.fome !== undefined || item.sede !== undefined || item.higiene !== undefined || item.vida !== undefined || item.cura === "doenca" || !!item.buff;
  if (!mexe) return { ok: false, erro: `${item.emoji} ${item.nome} não é de consumir.` };
  if (item.cura === "doenca" && !antes.doente) return { ok: false, erro: "Você não está doente: guarde o remédio." };
  const so = (campo: "vida" | "higiene") => item[campo] !== undefined && item.fome === undefined && item.sede === undefined && item.cura !== "doenca";
  if (so("vida") && danoDe(antes) === 0) return { ok: false, erro: `Você não está ferido(a): guarde ${item.emoji} ${item.nome}.` };
  if (so("higiene") && higieneDe(antes) >= MAXIMO) return { ok: false, erro: `Você já está limpinho(a): guarde ${item.emoji} ${item.nome}.` };
  const { doente: _d, dano: _v, ...resto } = antes;
  const dano = arredondar(danoDe(antes) - (item.vida ?? 0));
  const depois: Necessidades = {
    ...resto,
    fome: limitar(antes.fome + (item.fome ?? 0)),
    sede: limitar(antes.sede + (item.sede ?? 0)),
    higiene: limitar(higieneDe(antes) + (item.higiene ?? 0)),
    em: agora,
    ...(dano > 0 ? { dano } : {}),
    // A Doença só o Remédio cura.
    ...(antes.doente && item.cura !== "doenca" ? { doente: true } : {}),
  };
  const semCansaco = item.semCansacoHoras ? agora + item.semCansacoHoras * HORA : antes.semCansacoAte;
  if (semCansaco && semCansaco > agora) depois.semCansacoAte = semCansaco;
  else delete depois.semCansacoAte;
  // Efeito com prazo: não acumula; vale o mais forte (o novo, se for maior ou igual ao que ainda está ativo).
  if (item.buff) {
    const campo = item.buff.tipo === "xp" ? "buffXp" : "buffMinigame";
    const atual = ativo(antes[campo], agora);
    if (!atual || item.buff.valor >= atual.valor) depois[campo] = { valor: item.buff.valor, ate: agora + item.buff.horas * HORA };
  }
  // Saiu do zero: o relógio da Doença zera.
  return { ok: true, antes, depois: relogioDoZero(depois, antes.zeroDesde, agora) };
}

// ---------------- Debuffs ----------------

export type Debuff = "fome" | "inanicao" | "sede" | "desidratacao" | "cansaco" | "exaustao" | "mal_cheiroso" | "imundo" | "ferido" | "inconsciente" | "doenca";

/** `valor`: quanto tira das rolagens; `so`: só nas rolagens desse atributo. */
export const DEBUFFS: Record<Debuff, { nome: string; emoji: string; efeito: string; valor: number; so?: ChaveAtributo }> = {
  fome: { nome: "Fome", emoji: "🍙", efeito: "−1 nas rolagens", valor: 1 },
  inanicao: { nome: "Inanição", emoji: "💀", efeito: "−3 nas rolagens; a atividade tira vida; 24 h assim dá Doença", valor: 3 },
  sede: { nome: "Sede", emoji: "💧", efeito: "−1 nas rolagens", valor: 1 },
  desidratacao: { nome: "Desidratação", emoji: "🥵", efeito: "−3 nas rolagens; a atividade tira vida; 24 h assim dá Doença", valor: 3 },
  cansaco: { nome: "Cansaço", emoji: "🥱", efeito: "−1 nas rolagens; descanse ou tome café", valor: 1 },
  exaustao: { nome: "Exaustão", emoji: "😵", efeito: "−3 nas rolagens até descansar", valor: 3 },
  mal_cheiroso: { nome: "Mal cheiroso", emoji: "🦨", efeito: "−1 em Social; banho em casa, descanso no hotel ou no dormitório, ou um item de higiene", valor: 1, so: "social" },
  imundo: { nome: "Imundo(a)", emoji: "🪰", efeito: "−3 em Social; não trabalha até se limpar; 24 h assim dá Doença", valor: 3, so: "social" },
  ferido: { nome: "Ferido(a)", emoji: "🤕", efeito: "−2 nas rolagens; curativo, kit ou descanso", valor: 2 },
  inconsciente: { nome: "Inconsciente", emoji: "💫", efeito: "não trabalha nem viaja até ser tratado(a)", valor: 3 },
  doenca: { nome: "Doença", emoji: "🤒", efeito: "−2 nas rolagens; a atividade tira vida; só o Remédio cura", valor: 2 },
};

/** Os debuffs de agora. Sem `vidaMax`, a vida não entra (Ferido/Inconsciente pedem o máximo). */
export function debuffsDe(n: Necessidades, vidaMax?: number): Debuff[] {
  const d: Debuff[] = [];
  if (vidaMax !== undefined) {
    const v = vidaDe(n, vidaMax);
    if (v === 0) d.push("inconsciente");
    else if (v < vidaMax * LIMITE_FERIDO) d.push("ferido");
  }
  if (n.fome === 0) d.push("inanicao");
  else if (n.fome < LIMITE_DEBUFF) d.push("fome");
  if (n.sede === 0) d.push("desidratacao");
  else if (n.sede < LIMITE_DEBUFF) d.push("sede");
  const e = energiaDe(n);
  const cafe = n.semCansacoAte !== undefined && n.semCansacoAte > n.em;
  if (e === 0) d.push("exaustao");
  else if (e < LIMITE_DEBUFF && !cafe) d.push("cansaco");
  const h = higieneDe(n);
  if (h === 0) d.push("imundo");
  else if (h < LIMITE_DEBUFF) d.push("mal_cheiroso");
  if (n.doente) d.push("doenca");
  return d;
}

/** Quanto os debuffs tiram de uma rolagem (de `atributo`; sem ele, só os gerais). Para as rolagens/combate. */
export function penalidade(n: Necessidades, vidaMax?: number, atributo?: ChaveAtributo): number {
  return debuffsDe(n, vidaMax).reduce((s, d) => s + (!DEBUFFS[d].so || DEBUFFS[d].so === atributo ? DEBUFFS[d].valor : 0), 0);
}

/** O que impede alguém de trabalhar (ponto, entrevista) ou viajar agora, ou null. */
export function impedimento(usuario: string, para: "trabalhar" | "viajar" | "estudar", agora = Date.now()): string | null {
  if (ehContaAdmin(usuario)) return null;
  const n = necessidadesDe(usuario, agora);
  if (vidaDe(n, vidaMaximaDe(usuario)) === 0)
    return `Você está 💫 inconsciente (vida em 0): use um Curativo ou um Kit de primeiros socorros, ou descanse, antes de ${para}.`;
  if (para !== "viajar" && higieneDe(n) === 0)
    return `Você está 🪰 imundo(a) (higiene em 0): ninguém te deixa ${para} assim. Tome banho em casa (🚿 Banheiro), descanse no hotel ou no dormitório (tem banho) ou use um item de higiene.`;
  return null;
}

// ---------------- Descanso ----------------

export type Descanso = { antes: Necessidades; depois: Necessidades; curou: number };

/**
 * Como é o descanso (o Quarto da casa muda isto; src/data/comodos.ts): `banho` (hotel e dormitório: sim; em casa o
 * banho é no Banheiro), a parte da vida que volta e as horas de Bem descansado (sem Cansaço) depois.
 */
export interface JeitoDeDescansar { banho?: boolean; cura?: number; semCansacoHoras?: number }

/** Descansar (pura): enche a energia, dá banho (higiene 100) e recupera vida (uma vez a cada 8 h). */
export function descansar(n: Necessidades, agora: number, vidaMax: number, o: JeitoDeDescansar = {}): Descanso {
  const { banho = true, cura = CURA_DO_DESCANSO, semCansacoHoras = 0 } = o;
  const antes = atualizar(n, agora);
  const podeCurar = !antes.curouDescansandoEm || agora - antes.curouDescansandoEm >= HORAS_ENTRE_CURAS * HORA;
  const curou = podeCurar ? Math.min(danoDe(antes), Math.round(vidaMax * cura)) : 0;
  const { dano: _d, ...resto } = antes;
  const dano = arredondar(danoDe(antes) - curou);
  const semCansacoAte = Math.max(antes.semCansacoAte ?? 0, semCansacoHoras > 0 ? agora + semCansacoHoras * HORA : 0);
  const depois: Necessidades = {
    ...resto, energia: MAXIMO, ...(banho ? { higiene: MAXIMO } : {}),
    ...(dano > 0 ? { dano } : {}),
    ...(curou > 0 ? { curouDescansandoEm: agora } : {}),
    ...(semCansacoAte > agora ? { semCansacoAte } : {}),
  };
  return { antes, depois: relogioDoZero(depois, antes.zeroDesde, agora), curou };
}
/** Grava o descanso de alguém. */
export function descansarAgora(usuario: string, agora = Date.now(), o: JeitoDeDescansar = {}): Descanso {
  const r = descansar(necessidadesDe(usuario, agora), agora, vidaMaximaDe(usuario), o);
  NECESSIDADES.gravar(usuario, r.depois);
  return r;
}
/** "⚡ Energia 40 → 100 ・ 🧼 Higiene 30 → 100 ・ ❤️ Vida +28", para a resposta do descanso. */
export function fraseDoDescanso(r: Descanso): string {
  const banho = higieneDe(r.depois) !== higieneDe(r.antes);
  const bem = r.depois.semCansacoAte && r.depois.semCansacoAte > (r.antes.semCansacoAte ?? 0) ? r.depois.semCansacoAte : 0;
  return [
    `⚡ Energia ${Math.floor(energiaDe(r.antes))} → 100`,
    banho ? `🧼 Higiene ${Math.floor(higieneDe(r.antes))} → 100` : null,
    r.curou > 0 ? `❤️ Vida +${Math.floor(r.curou)}` : danoDe(r.depois) > 0 ? `❤️ a vida volta no próximo descanso, ${HORAS_ENTRE_CURAS} h depois do último` : null,
    bem ? `😌 Bem descansado(a) até <t:${Math.floor(bem / 1000)}:t>` : null,
  ].filter(Boolean).join(" ・ ");
}

/** O banho da casa (Banheiro, Spa): higiene, e às vezes energia e vida (`vida` = parte da vida máxima). */
export interface Banho { higiene: number; energia?: number; vida?: number }

/** Tomar banho (pura). Devolve o antes e o depois; `curou` é a vida que voltou. */
export function banho(n: Necessidades, agora: number, vidaMax: number, b: Banho): Descanso {
  const antes = atualizar(n, agora);
  const curou = Math.min(danoDe(antes), Math.round(vidaMax * (b.vida ?? 0)));
  const { dano: _d, ...resto } = antes;
  const dano = arredondar(danoDe(antes) - curou);
  const depois: Necessidades = {
    ...resto,
    higiene: limitar(higieneDe(antes) + b.higiene),
    energia: limitar(energiaDe(antes) + (b.energia ?? 0)),
    ...(dano > 0 ? { dano } : {}),
  };
  return { antes, depois: relogioDoZero(depois, antes.zeroDesde, agora), curou };
}
/** Grava o banho de alguém. */
export function banhoAgora(usuario: string, b: Banho, agora = Date.now()): Descanso {
  const r = banho(necessidadesDe(usuario, agora), agora, vidaMaximaDe(usuario), b);
  NECESSIDADES.gravar(usuario, r.depois);
  return r;
}
/** "🧼 Higiene 40 → 100 ・ ⚡ Energia 60 → 80 ・ ❤️ Vida +12". */
export function fraseDoBanho(r: Descanso): string {
  const [e0, e1] = [energiaDe(r.antes), energiaDe(r.depois)];
  return [
    `🧼 Higiene ${Math.floor(higieneDe(r.antes))} → ${Math.floor(higieneDe(r.depois))}`,
    e1 !== e0 ? `⚡ Energia ${Math.floor(e0)} → ${Math.floor(e1)}` : null,
    r.curou > 0 ? `❤️ Vida +${Math.floor(r.curou)}` : null,
  ].filter(Boolean).join(" ・ ");
}

/** As necessidades de alguém AGORA (cria cheias na primeira vez). Não grava. */
export function necessidadesDe(usuario: string, agora = Date.now()): Necessidades {
  const salvas = NECESSIDADES.pegar(usuario);
  // Conta de admin: o corpo está sempre cheio (os buffs de comida continuam valendo).
  if (ehContaAdmin(usuario)) return { buffXp: salvas?.buffXp, buffMinigame: salvas?.buffMinigame, ...novas(agora) };
  return salvas ? atualizar(salvas, agora) : novas(agora);
}

// ---------------- Tela ----------------

/** As cinco barras e os debuffs, para a mochila e o perfil. */
export function textoDasNecessidades(n: Necessidades, vidaMax: number): string {
  const linhaDe = (emoji: string, nome: string, v: number, max = MAXIMO) =>
    `${emoji} **${nome}** ${barra(v / max)} **${Math.floor(v)}**${max !== MAXIMO ? `/${max}` : ""}`;
  const debuffs = debuffsDe(n, vidaMax);
  const efeitos = [
    ativo(n.buffXp, n.em) ? `✨ **+${n.buffXp!.valor}% de XP** até <t:${Math.floor(n.buffXp!.ate / 1000)}:t>` : null,
    ativo(n.buffMinigame, n.em) ? `🎯 **+${n.buffMinigame!.valor} s nos minigames** até <t:${Math.floor(n.buffMinigame!.ate / 1000)}:t>` : null,
  ].filter(Boolean);
  return [
    linhaDe("❤️", "Vida", vidaDe(n, vidaMax), vidaMax),
    linhaDe("🍙", "Fome", n.fome),
    linhaDe("💧", "Sede", n.sede),
    linhaDe("⚡", "Energia", energiaDe(n)),
    linhaDe("🧼", "Higiene", higieneDe(n)),
    debuffs.length
      ? `-# ${debuffs.map((d) => `${DEBUFFS[d].emoji} **${DEBUFFS[d].nome}** (${DEBUFFS[d].efeito})`).join(" ・ ")}`
      : "-# Tudo em dia. RP e trabalho gastam fome, sede, energia e higiene: coma e beba pela mochila; descanse e tome banho em casa, no hotel ou no dormitório.",
    efeitos.length ? `-# ${efeitos.join(" ・ ")}` : null,
  ].filter(Boolean).join("\n");
}

/** As barras de alguém agora (a vida máxima pela ficha). */
export const textoDoCorpo = (usuario: string, agora = Date.now()) => textoDasNecessidades(necessidadesDe(usuario, agora), vidaMaximaDe(usuario));
