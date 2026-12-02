// ⚔️ O MOTOR da luta (etapa 6, fase 1: docs/combate/regras-do-combate.md §2 e §3). Puro: recebe a luta, a planta do mapa e o
// dado, devolve a luta nova e o que aconteceu. Não lê banco nem Discord (isso é o luta-discord.ts), então o teste roda sem nada.
// Fase 1: 1 contra 1, desarmado, ao vivo: andar, 🏃 avançar, 👊 ataque básico, 🛡️ defender, postura de reação, render-se,
// prazo perdido, nocaute e o teto de rodadas. Fase 2: condições e reações elementais (luta-efeitos.ts), ⬆️ levantar e
// 🤼 soltar-se. Fases 3-5: feitiços, técnicas e equipamento. Fase 6: grupo até 4 × 4 (`rendeu` tira um só) e o modo assíncrono
// (todos agem na mesma rodada; fecha quando todos agiram ou no prazo de 12 h).

import {
  ATAQUE_BASICO, AVANCAR, BLOQUEIO_REDUZ, CONTRA_ATAQUE_ACERTO, CRITICO, DEFENDER, EMPATE_ABAIXO_DE, MANA_POR_TURNO, PA_POR_CASA,
  RODADAS_MAXIMAS, TURNOS_PERDIDOS_PARA_RENDER, danoFisico, rolagem,
} from "../data/combate.ts";
import { CHANCE_DE_CONFUSAO, type Condicao, type Elemento } from "../data/condicoes.ts";
import { COLUNAS, LINHAS, casasDo, objetoDe, type MapaDoCanal } from "../data/mapas.ts";
import { manaDo, paDo, type Escola, type Feitico } from "../data/magia.ts";
import type { ChaveAtributo } from "../data/racas.ts";
import { lancar, naoLanca } from "./luta-magia.ts";
import type { Estilo } from "../data/artes-marciais.ts";
import { custoDaTecnica, usarTecnica } from "./luta-tecnica.ts";
import { TECNICAS } from "../data/artes-marciais.ts";
import { EQUIPAMENTOS, baseDaArma } from "../data/equipamento.ts";
import {
  acertoDe, aplicarCondicao, aplicarElemento, causarDano, custoExtraDeAndar, danoExtraDe, defesaDe, inicioDoTurno, medoImpede, naoMira, novaRodada,
  paDoTurno, parado, tem, tirarCondicao, type EstadoDaCondicao,
} from "./luta-efeitos.ts";

export type Postura = "esquivar" | "bloquear" | "contra";
export const POSTURAS: Record<Postura, { nome: string; emoji: string; como: string }> = {
  esquivar: { nome: "Esquivar", emoji: "💨", como: "o golpe precisa passar da sua Esquiva" },
  bloquear: { nome: "Bloquear", emoji: "🧱", como: "o golpe precisa passar da sua Defesa e o dano cai 2" },
  contra: { nome: "Contra-atacar", emoji: "↩️", como: "golpe corpo a corpo que errar leva um soco de volta (−2 no acerto)" },
};

export interface StatusNaLuta { ataque: number; defesa: number; precisao: number; esquiva: number; foco: number; iniciativa: number }

export interface Lutador {
  u: string;
  nome: string;
  /** O lado (time). Em times, 0 a 3; no todos contra todos, cada um é o seu (0 a 7). */
  lado: number;
  col: number;
  lin: number;
  vida: number;
  vidaMax: number;
  mana: number;
  manaMax: number;
  /** PA que sobram neste turno. */
  pa: number;
  paMax: number;
  nivel: number;
  status: StatusNaLuta;
  postura: Postura;
  /** 🛡️ Defender até a próxima vez dele. */
  defendendo: boolean;
  /** Já usou o 🏃 Avançar neste turno. */
  avancou: boolean;
  /** Já contra-atacou nesta rodada. */
  contraUsado: boolean;
  /** Turnos perdidos seguidos (prazo). */
  perdidos: number;
  /** PA gastos na luta toda (o corpo paga no fim). */
  gastos: number;
  /** Os atributos que valem (resistência às condições). */
  atributos: Record<ChaveAtributo, number>;
  /** Condições de agora (luta-efeitos.ts). */
  cond?: Partial<Record<Condicao, EstadoDaCondicao>>;
  /** A marca do elemento (a de Água é o 💧 Molhado). */
  marca?: { elemento: Elemento; turnos: number };
  /** 🔰 Escudo (absorve dano antes da vida). */
  escudo?: { pontos: number; turnos: number };
  /** 🌱 Semente do Florescer: o próximo golpe nele soma isto. */
  semente?: number;
  /** Quem já encantou (Encantado é 1 vez por luta por alvo). */
  encantadoPor?: string[];
  /** 🔮 Os feitiços do grimório (cópia do começo da luta) e o elemento da afinidade do dom (−1 de mana nele). */
  feiticos?: Feitico[];
  afinidade?: Elemento | null;
  /** Feitiços que acertaram, por escola (a prática no fim, se a luta valeu). */
  acertosMagia?: Partial<Record<Escola, number>>;
  /** 🗡️ Magia na arma: os golpes levam o elemento, o dano a mais e a condição, por uns turnos. */
  naArma?: { elemento: Elemento | null; dano: number; condicao?: Condicao; cd?: number; turnos: number };
  /** 🥋 Estilo principal e as técnicas que sabe (com o grau do domínio). */
  estilo?: Estilo;
  tecnicas?: { id: string; grau: number; nome?: string }[];
  /** Usos das técnicas na luta (o domínio sobe no fim, se valeu). */
  usosTecnica?: Record<string, number>;
  /** Do turno: golpes do estilo (combo do Boxe), andou (Taekwondo), descontos já usados. */
  golpesDoEstilo?: number;
  andou?: boolean;
  tkdUsado?: boolean;
  agarrouGratis?: boolean;
  /** 🗡️ O equipamento (ids do catálogo, só peça inteira) e as balas que tem (soltas + caixas). */
  equip?: { arma?: string; secundaria?: string; armadura?: string; balas: number };
  /** Para o fim da luta: golpes com a arma, golpes recebidos (armadura) e tiros. */
  golpesArma?: number;
  golpesRecebidos?: number;
  tiros?: number;
  /** Saiu da luta sem cair: 🏳️ se rendeu ou ⌛ perdeu 2 turnos (no grupo, a luta segue para os outros). */
  rendeu?: "rendicao" | "prazo";
  /** A menor vida na luta (conquista Virada épica). */
  vidaMin?: number;
}

/** Ainda luta (de pé e não saiu). */
export const ativo = (x: Lutador) => x.vida > 0 && !x.rendeu;

/** Redução de dano do equipamento (armadura + secundária) contra físico, tiro (o maior dos dois) ou magia. */
export function reducaoDe(b: Lutador, tipo: "fisico" | "tiro" | "magia"): number {
  let r = 0;
  for (const id of [b.equip?.armadura, b.equip?.secundaria]) {
    const red = id ? EQUIPAMENTOS[id]?.reducao : undefined;
    if (red) r += tipo === "tiro" ? Math.max(red.tiro ?? 0, red.fisico ?? 0) : red[tipo] ?? 0;
  }
  return r;
}
/** 🥊 O soco inglês soma nos socos (some com o ✋ Desarmado). */
export const socoDe = (a: Lutador) => (a.equip?.arma && !a.cond?.desarmado ? EQUIPAMENTOS[a.equip.arma]?.soco ?? 0 : 0);
/** 🛡️ Escudo de choque: o que ele soma no bloqueio (0 sem escudo). */
export const choqueDe = (b: Lutador) => (b.equip?.secundaria ? EQUIPAMENTOS[b.equip.secundaria]?.choque ?? 0 : 0);

export type ModoDaLuta = "vivo" | "assincrono";
/** Times (até 4 cores) ou todos contra todos (cada um é um lado); pedido de 02/12/2026: "times limitados não é a melhor das ideias". */
export type FormatoDaLuta = "times" | "todos";
export type FimDaLuta = { vencedor: number | null; motivo: "nocaute" | "rendicao" | "prazo" | "rodadas" | "equipe" };

export interface Luta {
  id: string;
  /** Id do canal do Discord e a chave do lugar (o mapa). */
  canal: string;
  lugar: string;
  modo: ModoDaLuta;
  lutadores: Lutador[];
  /** Quem joga agora (índice em `lutadores`, na ordem da iniciativa: `ordem`). */
  ordem: number[];
  vez: number;
  rodada: number;
  /** Fim do prazo do turno de agora (ms). */
  prazo: number;
  /** As últimas linhas do que aconteceu. */
  log: string[];
  /** 🔥 Casas pegando fogo (Incendiar). */
  fogo?: { col: number; lin: number; turnos: number }[];
  /** ⏳ Assíncrono: quem já agiu nesta rodada (todos agem na mesma rodada, em qualquer ordem; fecha quando todos agiram ou no prazo). */
  agiram?: string[];
  /** ☠️ Até a morte: todos aceitaram no desafio; quem cair (vida 0) morre no fim (luta-discord.ts). */
  morte?: boolean;
  /** Times ou todos contra todos (sem: times). */
  formato?: FormatoDaLuta;
  fim?: FimDaLuta;
}

/** O dado: devolve 1 a 20. */
export type Dado = () => number;
export const d20: Dado = () => 1 + Math.floor(Math.random() * 20);

const LOG_MAXIMO = 6;
const anotar = (l: Luta, ...linhas: string[]) => { l.log = [...l.log, ...linhas].slice(-LOG_MAXIMO); };

export const daVez = (l: Luta): Lutador => l.lutadores[l.ordem[l.vez]!]!;
export const lutadorDe = (l: Luta, u: string) => l.lutadores.find((x) => x.u === u) ?? null;
/** Distância em casas (8 direções: diagonal conta 1). */
export const distancia = (a: { col: number; lin: number }, b: { col: number; lin: number }) => Math.max(Math.abs(a.col - b.col), Math.abs(a.lin - b.lin));
export { golpe };
export const inimigosDe = (l: Luta, x: Lutador) => l.lutadores.filter((y) => y.lado !== x.lado && ativo(y));
/** Pode agir agora? Ao vivo, só quem tem a vez; no assíncrono, quem ainda não agiu nesta rodada. */
export const podeAgir = (l: Luta, x: Lutador) => (l.modo === "assincrono" ? ativo(x) && !(l.agiram ?? []).includes(x.u) : daVez(l) === x);
/** Quem falta jogar agora (o aviso da vez marca essas pessoas). */
export const faltamAgir = (l: Luta): Lutador[] => (l.fim ? [] : l.modo === "assincrono" ? l.lutadores.filter((x) => podeAgir(l, x)) : [daVez(l)]);

// ---------------- O mapa na luta ----------------

/** Quanto custa entrar numa casa (null = não dá: parede, objeto que bloqueia, fora do mapa). Água entra, mas custa 2. */
export function custoDaCasa(m: MapaDoCanal, col: number, lin: number): number | null {
  if (col < 0 || lin < 0 || col >= COLUNAS || lin >= LINHAS) return null;
  const c = casasDo(m)[lin * COLUNAS + col]!;
  if (c.terreno === "bloqueia" || (c.objeto && objetoDe(c.objeto).bloqueia)) return null;
  return c.terreno === "agua" ? PA_POR_CASA.agua : c.terreno === "dificil" ? PA_POR_CASA.dificil : PA_POR_CASA.livre;
}

/** O passo de `de` para `para` (vizinhas): o custo, ou o motivo de não dar. */
function passo(l: Luta, m: MapaDoCanal, de: Lutador, dc: number, dl: number, col: number, lin: number): number | string {
  const custo = custoDaCasa(m, col + dc, lin + dl);
  if (custo === null) return "🚧 Não dá para ir para lá.";
  // Na diagonal não se passa espremido entre duas paredes no canto (a regra do /mapa).
  if (dc && dl && custoDaCasa(m, col + dc, lin) === null && custoDaCasa(m, col, lin + dl) === null) return "🚧 Não dá para passar espremido pelo canto.";
  if (l.lutadores.some((y) => y !== de && y.vida > 0 && y.col === col + dc && y.lin === lin + dl)) return "👥 Tem alguém nessa casa.";
  return custo;
}

// ---------------- As ações ----------------

export type Acao =
  | { tipo: "andar"; dc: number; dl: number }
  | { tipo: "avancar"; dc: number; dl: number }
  | { tipo: "atacar"; alvo: string }
  | { tipo: "defender" }
  | { tipo: "levantar" }
  | { tipo: "soltar" }
  | { tipo: "feitico"; indice: number }
  | { tipo: "tecnica"; id: string }
  | { tipo: "arma" }
  | { tipo: "pegar" }
  | { tipo: "postura"; postura: Postura }
  | { tipo: "fim" }
  | { tipo: "render" };

export type Resultado = { ok: true; luta: Luta; linhas: string[] } | { ok: false; erro: string };

/** Um golpe físico de `a` em `b` (o ataque básico; as técnicas da fase 4 usam a mesma conta com a base delas). */
function golpe(
  l: Luta, m: MapaDoCanal, a: Lutador, b: Lutador, base: number, dado: Dado, extraAcerto = 0,
  o: { pesado?: boolean; elemento?: Elemento | null; critMin?: number; danoExtra?: number; aoAcertar?: (b: Lutador) => string[]; tiro?: boolean } = {},
): string[] {
  const bloqueia = b.postura === "bloquear";
  const defesa = defesaDe(b, bloqueia, (b.defendendo ? DEFENDER.bonus : 0) + (bloqueia ? choqueDe(b) : 0));
  const bonus = a.status.precisao + extraAcerto + acertoDe(a, b, true);
  const d = dado();
  const r = rolagem(d, bonus, defesa);
  if (r.acertou && o.critMin && d >= o.critMin) r.critico = true;
  const conta = `🎲 ${d} + ${bonus} = **${r.total}** contra ${r.alvo}`;
  if (!r.acertou) {
    const linhas = [`👊 **${a.nome}** ataca **${b.nome}**: ${conta}, ${d === 1 ? "erra feio" : "erra"}.`];
    // ↩️ Contra-ataque: só corpo a corpo, 1× por rodada, quem estava em postura de contra e de pé.
    if (b.postura === "contra" && !b.contraUsado && b.vida > 0 && distancia(a, b) <= 1) {
      b.contraUsado = true;
      linhas.push(...golpe(l, m, b, a, ATAQUE_BASICO.base + socoDe(b), dado, CONTRA_ATAQUE_ACERTO, { pesado: true }).map((x) => `↩️ ${x}`));
    }
    return linhas;
  }
  const arma = a.naArma;
  // 🔫 Tiro: dano FIXO (a base, sem o Ataque).
  let dano = Math.max(1, (o.tiro ? base : danoFisico(base, a.nivel, a.status.ataque)) + danoExtraDe(a) + (arma?.dano ?? 0) + (o.danoExtra ?? 0));
  if (r.critico) dano = Math.floor(dano * CRITICO);
  if (bloqueia) dano = Math.max(1, dano - BLOQUEIO_REDUZ);
  dano = Math.max(1, dano - reducaoDe(b, o.tiro ? "tiro" : "fisico"));
  if (b.equip?.armadura) b.golpesRecebidos = (b.golpesRecebidos ?? 0) + 1;
  const el = aplicarElemento(l, m, a, b, o.elemento ?? arma?.elemento ?? null, dano, { dado, pesado: o.pesado });
  const tirou = causarDano(b, el.dano);
  if (arma?.condicao) el.linhas.push(...aplicarCondicao(l, b, arma.condicao, { dado, cd: arma.cd, de: a.u }));
  if (o.aoAcertar && b.vida > 0) el.linhas.push(...o.aoAcertar(b));
  return [
    `👊 **${a.nome}** acerta **${b.nome}**: ${conta}${r.critico ? ", ✨ **CRÍTICO**" : ""}, **${tirou}** de dano${bloqueia ? " (bloqueado em parte)" : ""}${tirou < el.dano ? ` (🔰 o escudo segurou ${el.dano - tirou})` : ""}.`,
    ...el.linhas,
    ...(b.vida === 0 ? [`💫 **${b.nome}** caiu!`] : []),
  ];
}

/** Começa o turno de quem tem a vez: PA (pelas condições), +mana, sai do Defender; depois o que dói ou cura por turno. */
function comecarTurno(l: Luta, x: Lutador, agora: number, prazo: number): string[] {
  x.pa = paDoTurno(x); // antes das durações andarem: o Congelado de 1 turno ainda tira este
  x.mana = Math.min(x.manaMax, x.mana + MANA_POR_TURNO);
  x.defendendo = false;
  x.avancou = false;
  if (x.naArma && --x.naArma.turnos <= 0) delete x.naArma;
  x.golpesDoEstilo = 0; x.andou = false; x.tkdUsado = false; x.agarrouGratis = false;
  l.prazo = agora + prazo;
  return inicioDoTurno(l, x);
}

/** Acabou? (nocaute ou o teto de rodadas.) */
function conferirFim(l: Luta): void {
  if (l.fim) return;
  const vivos = new Set(l.lutadores.filter(ativo).map((x) => x.lado));
  if (vivos.size < 2) {
    const vencedor = vivos.size ? [...vivos][0]! : null;
    // Quem perdeu saiu de pé (rendição ou prazo)? Senão, nocaute.
    const saiu = l.lutadores.find((x) => x.lado !== vencedor && x.vida > 0 && x.rendeu)?.rendeu;
    l.fim = { vencedor, motivo: saiu ?? "nocaute" };
    return;
  }
  if (l.rodada > RODADAS_MAXIMAS) {
    // Vence o lado com mais vida (em %); perto demais do 2º = empate.
    const pct = (lado: number) => {
      const xs = l.lutadores.filter((x) => x.lado === lado);
      return xs.reduce((s, x) => s + x.vida, 0) / xs.reduce((s, x) => s + x.vidaMax, 0);
    };
    const ranking = [...new Set(l.lutadores.map((x) => x.lado))].map((lado) => ({ lado, p: pct(lado) })).sort((a, b) => b.p - a.p);
    const [a, b] = [ranking[0]!, ranking[1]!];
    l.fim = { vencedor: a.p - b.p < EMPATE_ABAIXO_DE ? null : a.lado, motivo: "rodadas" };
  }
}

/** Passa a vez (pula quem caiu e quem ficou sem PA, como o Congelado); virar a ordem é rodada nova (zera o contra-ataque). */
function passarAVez(l: Luta, agora: number, prazo: number): void {
  for (let i = 0; i < 2 * l.ordem.length + 1; i++) {
    l.vez = (l.vez + 1) % l.ordem.length;
    if (l.vez === 0) {
      l.rodada++;
      novaRodada(l);
      for (const x of l.lutadores) x.contraUsado = false;
    }
    conferirFim(l);
    if (l.fim) return;
    const x = daVez(l);
    if (!ativo(x)) continue;
    anotar(l, ...comecarTurno(l, x, agora, prazo));
    conferirFim(l);
    if (l.fim) return;
    if (x.vida > 0 && x.pa > 0) return;
    if (x.vida > 0) anotar(l, `⏸️ **${x.nome}** fica sem agir neste turno.`);
  }
}

/** ⏳ Assíncrono: rodada nova para todos (cada um começa o seu turno; quem fica sem PA já conta como agiu). */
function rodadaAssincrona(l: Luta, agora: number, prazo: number, defendem: string[] = []): void {
  for (let i = 0; i < RODADAS_MAXIMAS + 2; i++) {
    l.rodada++;
    novaRodada(l);
    for (const x of l.lutadores) x.contraUsado = false;
    l.agiram = [];
    conferirFim(l);
    if (l.fim) return;
    for (const x of l.lutadores.filter(ativo)) {
      anotar(l, ...comecarTurno(l, x, agora, prazo));
      if (defendem.includes(x.u)) x.defendendo = true; // quem perdeu o prazo fica em 🛡️ Defender nesta rodada
      if (ativo(x) && x.pa <= 0) { anotar(l, `⏸️ **${x.nome}** fica sem agir nesta rodada.`); l.agiram.push(x.u); }
    }
    conferirFim(l);
    if (l.fim || l.lutadores.some((x) => podeAgir(l, x))) return;
  }
}

/** `eu` terminou: ao vivo a vez passa; no assíncrono ele entra em "agiram" e, se todos agiram, a rodada fecha. */
function terminou(l: Luta, eu: Lutador, agora: number, prazo: number): void {
  if (l.modo !== "assincrono") return passarAVez(l, agora, prazo);
  if (!(l.agiram ?? []).includes(eu.u)) l.agiram = [...(l.agiram ?? []), eu.u];
  conferirFim(l);
  if (!l.fim && !l.lutadores.some((x) => podeAgir(l, x))) rodadaAssincrona(l, agora, prazo);
}

/** Uma ação de `u`. `prazo`: o tempo de turno do modo (PRAZO_AO_VIVO_MS...). */
export function agir(luta: Luta, m: MapaDoCanal, u: string, acao: Acao, dado: Dado, agora: number, prazo: number): Resultado {
  if (luta.fim) return { ok: false, erro: "Essa luta já acabou." };
  const l: Luta = structuredClone(luta);
  const eu = lutadorDe(l, u);
  if (!eu) return { ok: false, erro: "Você não está nessa luta." };
  // Render-se e escolher a postura valem fora da vez; o resto, só na sua.
  // Agir tira do 🫥 Oculto (menos render e postura, que nem são "agir").
  if (acao.tipo !== "postura" && acao.tipo !== "render" && podeAgir(l, eu) && eu.cond?.oculto) delete eu.cond.oculto;
  if (acao.tipo === "render") {
    if (!ativo(eu)) return { ok: false, erro: "Você já está fora da luta." };
    const vez = podeAgir(l, eu);
    eu.rendeu = "rendicao";
    const linhas = [`🏳️ **${eu.nome}** se rendeu.`];
    conferirFim(l);
    if (!l.fim && vez) terminou(l, eu, agora, prazo);
    anotar(l, ...linhas);
    return { ok: true, luta: l, linhas };
  }
  if (acao.tipo === "postura") {
    eu.postura = acao.postura;
    return { ok: true, luta: l, linhas: [] };
  }
  if (!podeAgir(l, eu)) return { ok: false, erro: l.modo === "assincrono" ? "Você já agiu nesta rodada: ela fecha quando todos agirem." : `Agora é a vez de **${daVez(l).nome}**.` };
  let linhas: string[] = [];
  switch (acao.tipo) {
    case "andar": {
      if (parado(eu)) return { ok: false, erro: "Você não consegue sair do lugar (🌿 Enraizado ou 🤼 Agarrado)." };
      if (tem(eu, "derrubado")) return { ok: false, erro: "Você está ⬇️ Derrubado(a): levante primeiro (1 PA)." };
      const p = passo(l, m, eu, acao.dc, acao.dl, eu.col, eu.lin);
      if (typeof p === "string") return { ok: false, erro: p };
      const medo = medoImpede(eu, l, eu.col + acao.dc, eu.lin + acao.dl);
      if (medo) return { ok: false, erro: medo };
      const c = p + custoExtraDeAndar(eu);
      if (c > eu.pa) return { ok: false, erro: `Essa casa custa ${c} PA e você tem ${eu.pa}.` };
      eu.col += acao.dc; eu.lin += acao.dl; eu.pa -= c; eu.gastos += c;
      eu.perdidos = 0; eu.andou = true;
      soltarQuemAgarrava(l, eu);
      break;
    }
    case "avancar": {
      if (eu.avancou) return { ok: false, erro: "O 🏃 Avançar é uma vez por turno." };
      if (parado(eu) || tem(eu, "derrubado") || tem(eu, "lento")) return { ok: false, erro: "Agora não dá para avançar (preso, no chão ou 🐢 Lento)." };
      if (eu.pa < AVANCAR.pa) return { ok: false, erro: "Sem PA para avançar." };
      // 2 casas em linha; casa difícil ou água no caminho para na 1ª.
      let andou = 0;
      for (let k = 0; k < AVANCAR.casas; k++) {
        const c = passo(l, m, eu, acao.dc, acao.dl, eu.col, eu.lin);
        const medo = typeof c === "string" ? c : medoImpede(eu, l, eu.col + acao.dc, eu.lin + acao.dl);
        if (typeof c === "string" || medo) { if (!andou) return { ok: false, erro: medo! }; break; }
        eu.col += acao.dc; eu.lin += acao.dl; andou++;
        if (c > 1) break;
      }
      eu.avancou = true; eu.andou = true; eu.pa -= AVANCAR.pa; eu.gastos += AVANCAR.pa;
      eu.perdidos = 0;
      soltarQuemAgarrava(l, eu);
      break;
    }
    case "atacar": {
      const alvo = lutadorDe(l, acao.alvo);
      if (!alvo || alvo.lado === eu.lado || !ativo(alvo)) return { ok: false, erro: "Esse alvo não dá." };
      if (distancia(eu, alvo) > 1) return { ok: false, erro: `**${alvo.nome}** está longe: chegue numa casa vizinha (o soco é corpo a corpo).` };
      const mira = naoMira(eu, alvo, true);
      if (mira) return { ok: false, erro: mira };
      if (eu.pa < ATAQUE_BASICO.pa) return { ok: false, erro: `O ataque custa ${ATAQUE_BASICO.pa} PA e você tem ${eu.pa}.` };
      eu.pa -= ATAQUE_BASICO.pa; eu.gastos += ATAQUE_BASICO.pa;
      eu.perdidos = 0;
      // 😵 Confuso: a ação pode se perder (o PA vai embora).
      if (tem(eu, "confuso") && dado() <= Math.round(CHANCE_DE_CONFUSAO * 20)) { linhas = [`😵 **${eu.nome}** se confunde e o golpe se perde.`]; break; }
      linhas = golpe(l, m, eu, alvo, ATAQUE_BASICO.base + socoDe(eu), dado, 0, { pesado: ATAQUE_BASICO.pa >= 2 });
      break;
    }
    case "feitico": {
      const f = eu.feiticos?.[acao.indice];
      if (!f) return { ok: false, erro: "Esse feitiço não está no seu grimório." };
      const nao = naoLanca(eu, f);
      if (nao) return { ok: false, erro: nao };
      // 😵 Confuso: o feitiço pode se perder (PA e mana vão embora).
      if (tem(eu, "confuso") && dado() <= Math.round(CHANCE_DE_CONFUSAO * 20)) {
        const pa = paDo(f);
        eu.pa -= pa; eu.gastos += pa; eu.mana -= manaDo(f, eu.afinidade); eu.perdidos = 0;
        linhas = [`😵 **${eu.nome}** se confunde e o feitiço se perde.`];
        break;
      }
      const r = lancar(l, m, eu, f, dado);
      if (!r.ok) return r;
      linhas = r.linhas;
      break;
    }
    case "tecnica": {
      const t = TECNICAS[acao.id];
      if (!t) return { ok: false, erro: "Técnica desconhecida." };
      // 😵 Confuso: a técnica pode se perder (o PA vai embora).
      if (tem(eu, "confuso") && eu.tecnicas?.some((x) => x.id === acao.id) && eu.pa >= custoDaTecnica(eu, acao.id) && dado() <= Math.round(CHANCE_DE_CONFUSAO * 20)) {
        const pa = custoDaTecnica(eu, acao.id);
        eu.pa -= pa; eu.gastos += pa; eu.perdidos = 0;
        linhas = [`😵 **${eu.nome}** se confunde e a técnica se perde.`];
        break;
      }
      const r = usarTecnica(l, m, eu, acao.id, dado);
      if (!r.ok) return r;
      linhas = r.linhas;
      break;
    }
    case "arma": {
      const id = eu.equip?.arma;
      const eq = id ? EQUIPAMENTOS[id] : undefined;
      if (!id || !eq?.pa) return { ok: false, erro: "Você não tem arma de ataque equipada (o 🥊 soco inglês soma nos socos)." };
      if (tem(eu, "desarmado")) return { ok: false, erro: "✋ Desarmado(a): pegue a arma antes (🤲 Pegar, 1 PA)." };
      const pa = eq.pa + (choqueDe(eu) ? 1 : 0); // 🛡️ o escudo de choque pesa: +1 PA
      if (eu.pa < pa) return { ok: false, erro: `O ataque com a arma custa ${pa} PA e você tem ${eu.pa}.` };
      if (eq.tiro && eu.equip!.balas - (eu.tiros ?? 0) < 1) return { ok: false, erro: "🔩 Sem munição." };
      const alvo = [...inimigosDe(l, eu)].sort((a, b) => distancia(eu, a) - distancia(eu, b))[0];
      const alcance = eq.alcance ?? 1;
      if (!alvo || distancia(eu, alvo) > alcance) return { ok: false, erro: `Ninguém ao alcance (${alcance} casa${alcance > 1 ? "s" : ""}).` };
      const mira = naoMira(eu, alvo, alcance <= 1);
      if (mira) return { ok: false, erro: mira };
      eu.pa -= pa; eu.gastos += pa; eu.perdidos = 0;
      eu.golpesArma = (eu.golpesArma ?? 0) + 1;
      if (eq.tiro) eu.tiros = (eu.tiros ?? 0) + 1;
      if (tem(eu, "confuso") && dado() <= Math.round(CHANCE_DE_CONFUSAO * 20)) { linhas = [`😵 **${eu.nome}** se confunde e o golpe se perde.`]; break; }
      const base = Math.max(1, baseDaArma(id) - (eq.perdePorCasa ?? 0) * Math.max(0, distancia(eu, alvo) - 1));
      const acerto = eq.karate && eu.estilo === "karate" ? eq.karate : 0;
      linhas = golpe(l, m, eu, alvo, base, dado, acerto, {
        pesado: pa >= 2, tiro: eq.tiro,
        ...(eq.sangra ? { aoAcertar: (b: Lutador) => (dado() <= Math.round(eq.sangra! * 20) ? aplicarCondicao(l, b, "sangrando", { dado, de: eu.u }) : []) } : {}),
      });
      break;
    }
    case "pegar": {
      if (!tem(eu, "desarmado")) return { ok: false, erro: "Sua arma está na mão." };
      if (eu.pa < 1) return { ok: false, erro: "Sem PA para pegar a arma." };
      tirarCondicao(eu, "desarmado"); eu.pa -= 1; eu.gastos += 1; eu.perdidos = 0;
      linhas = [`🤲 **${eu.nome}** pega a arma de volta.`];
      break;
    }
    case "levantar": {
      if (!tem(eu, "derrubado")) return { ok: false, erro: "Você já está de pé." };
      if (eu.pa < 1) return { ok: false, erro: "Sem PA para levantar." };
      tirarCondicao(eu, "derrubado"); eu.pa -= 1; eu.gastos += 1; eu.perdidos = 0;
      linhas = [`⬆️ **${eu.nome}** se levanta.`];
      break;
    }
    case "soltar": {
      const e = eu.cond?.agarrado;
      if (!e) return { ok: false, erro: "Ninguém está te segurando." };
      if (eu.pa < 1) return { ok: false, erro: "Sem PA para se soltar." };
      eu.pa -= 1; eu.gastos += 1; eu.perdidos = 0;
      const d = dado(), t = d + eu.atributos.corpo, cd = e.cd ?? 10;
      if (t >= cd) { tirarCondicao(eu, "agarrado"); linhas = [`🤼 **${eu.nome}** se solta (🎲 ${d} → ${t} contra CD ${cd}).`]; }
      else linhas = [`🤼 **${eu.nome}** tenta se soltar e não consegue (🎲 ${d} → ${t} contra CD ${cd}).`];
      break;
    }
    case "defender": {
      if (eu.defendendo) return { ok: false, erro: "Você já está defendendo." };
      if (eu.pa < DEFENDER.pa) return { ok: false, erro: "Sem PA para defender." };
      eu.defendendo = true; eu.pa -= DEFENDER.pa; eu.gastos += DEFENDER.pa;
      eu.perdidos = 0;
      linhas = [`🛡️ **${eu.nome}** se defende (+${DEFENDER.bonus} Defesa e Esquiva até a próxima vez).`];
      break;
    }
    case "fim": {
      eu.perdidos = 0;
      linhas = [`⏭️ **${eu.nome}** passou a vez (${POSTURAS[eu.postura].emoji} ${POSTURAS[eu.postura].nome}).`];
      terminou(l, eu, agora, prazo);
      break;
    }
  }
  conferirFim(l);
  // Sem PA nenhum, a vez passa sozinha.
  if (!l.fim && acao.tipo !== "fim" && podeAgir(l, eu) && eu.pa <= 0) terminou(l, eu, agora, prazo);
  anotar(l, ...linhas);
  return { ok: true, luta: l, linhas };
}

/** O prazo do turno acabou: quem tinha a vez fica em 🛡️ Defender (sem gastar PA); 2 seguidos = rendição. */
export function prazoPerdido(luta: Luta, agora: number, prazo: number): Luta {
  if (luta.fim || agora < luta.prazo) return luta;
  const l: Luta = structuredClone(luta);
  const defendem: string[] = [];
  for (const x of faltamAgir(l)) {
    x.perdidos++;
    if (x.perdidos >= TURNOS_PERDIDOS_PARA_RENDER) {
      // 2 seguidos = sai da luta (no 1 × 1, é a derrota por prazo).
      x.rendeu = "prazo";
      anotar(l, `⌛ **${x.nome}** perdeu ${TURNOS_PERDIDOS_PARA_RENDER} turnos seguidos: conta como rendição.`);
      continue;
    }
    x.defendendo = true;
    defendem.push(x.u);
    anotar(l, `⌛ **${x.nome}** não jogou a tempo: fica em 🛡️ Defender.`);
  }
  conferirFim(l);
  if (l.fim) return l;
  if (l.modo === "assincrono") rodadaAssincrona(l, agora, prazo, defendem);
  else passarAVez(l, agora, prazo);
  // O Defender de quem perdeu o prazo vale até a próxima vez dele (o comecarTurno do outro não mexe nele).
  return l;
}

/** Quem `x` agarrava fica solto quando `x` se afasta. */
function soltarQuemAgarrava(l: Luta, x: Lutador): void {
  for (const y of l.lutadores) if (y.cond?.agarrado?.de === x.u && distancia(x, y) > 1) tirarCondicao(y, "agarrado");
}

// ---------------- Começar ----------------

export type Ficha1 = Omit<Lutador, "lado" | "col" | "lin" | "pa" | "mana" | "defendendo" | "avancou" | "contraUsado" | "perdidos" | "gastos" | "marca" | "escudo" | "semente" | "encantadoPor" | "acertosMagia" | "naArma" | "usosTecnica" | "golpesDoEstilo" | "andou" | "tkdUsado" | "agarrouGratis" | "golpesArma" | "golpesRecebidos" | "tiros" | "rendeu" | "vidaMin">;

/** Monta a luta: posições, iniciativa (d20 + Iniciativa; empate: maior Iniciativa, depois o dado de novo) e o 1º turno. */
export function comecarLuta(
  o: { id: string; canal: string; lugar: string; modo: ModoDaLuta; morte?: boolean; formato?: FormatoDaLuta },
  lados: Ficha1[][], posicoes: { col: number; lin: number }[][],
  dado: Dado, agora: number, prazo: number,
): Luta {
  const lutadores: Lutador[] = lados.flatMap((fs, i) => fs.map((f, k) => ({
    ...f, lado: i, col: posicoes[i]![k]!.col, lin: posicoes[i]![k]!.lin, mana: f.manaMax, pa: f.paMax,
    defendendo: false, avancou: false, contraUsado: false, perdidos: 0, gastos: 0,
  })));
  const ini = lutadores.map((x) => ({ x, r: dado() + x.status.iniciativa, d: dado() }));
  const ordem = [...ini.keys()].sort((a, b) => ini[b]!.r - ini[a]!.r || ini[b]!.x.status.iniciativa - ini[a]!.x.status.iniciativa || ini[b]!.d - ini[a]!.d);
  const l: Luta = { ...o, lutadores, ordem, vez: 0, rodada: 1, prazo: 0, log: [] };
  anotar(l, `⚔️ A luta começou! 🎲 Iniciativa: ${ordem.map((i) => `**${lutadores[i]!.nome}** ${ini[i]!.r}`).join(" ・ ")}.`);
  // A mana já começa cheia (o +2 do turno só limita no máximo). No assíncrono todos começam a rodada 1 juntos.
  if (o.modo === "assincrono") { l.rodada = 0; rodadaAssincrona(l, agora, prazo); return l; }
  anotar(l, ...comecarTurno(l, daVez(l), agora, prazo));
  return l;
}

/** Duas casas livres a ~`distancia` uma da outra (a mais perto disso), perto de onde o desafiante está. */
export function posicoesIniciais(
  m: MapaDoCanal, distanciaAlvo: number, perto?: { col: number; lin: number } | null,
): [{ col: number; lin: number }, { col: number; lin: number }] | null {
  const livres = casasDo(m).filter((c) => custoDaCasa(m, c.col, c.lin) === 1);
  if (livres.length < 2) return null;
  const centro = perto ?? { col: Math.floor(COLUNAS / 2) - 2, lin: Math.floor(LINHAS / 2) };
  const a = [...livres].sort((x, y) => distancia(x, centro) - distancia(y, centro))[0]!;
  const b = livres.filter((c) => c !== a).sort((x, y) => Math.abs(distancia(x, a) - distanciaAlvo) - Math.abs(distancia(y, a) - distanciaAlvo) || x.lin - y.lin || x.col - y.col)[0]!;
  return [{ col: a.col, lin: a.lin }, { col: b.col, lin: b.lin }];
}

/**
 * Casas para cada lado: cada lado em volta da sua âncora, sem repetir casa. Dois lados: as âncoras de `posicoesIniciais`. Três
 * ou mais (times de 3-4 cores, todos contra todos): a 1ª perto de quem desafiou e cada outra a casa livre mais longe das
 * anteriores (até `distanciaAlvo` + 3, para ninguém começar do outro lado do mapa).
 */
export function posicoesDoGrupo(
  m: MapaDoCanal, distanciaAlvo: number, perto: { col: number; lin: number } | null, quantos: number[],
): { col: number; lin: number }[][] | null {
  if (quantos.length !== 2) return posicoesEspalhadas(m, distanciaAlvo, perto, quantos);
  const ancoras = posicoesIniciais(m, distanciaAlvo, perto);
  if (!ancoras) return null;
  const usadas = new Set<string>();
  const livres = casasDo(m).filter((c) => custoDaCasa(m, c.col, c.lin) === 1);
  const lado = (i: number) => {
    const a = ancoras[i];
    const pos = [...livres].sort((x, y) => distancia(x, a) - distancia(y, a) || distancia(y, ancoras[1 - i]!) - distancia(x, ancoras[1 - i]!))
      .filter((c) => !usadas.has(`${c.col},${c.lin}`)).slice(0, quantos[i]).map((c) => ({ col: c.col, lin: c.lin }));
    for (const c of pos) usadas.add(`${c.col},${c.lin}`);
    return pos;
  };
  usadas.add(`${ancoras[0].col},${ancoras[0].lin}`); usadas.add(`${ancoras[1].col},${ancoras[1].lin}`);
  const a = [ancoras[0], ...lado(0).slice(0, quantos[0] - 1)];
  const b = [ancoras[1], ...lado(1).slice(0, quantos[1] - 1)];
  return a.length === quantos[0] && b.length === quantos[1] ? [a, b] : null;
}

function posicoesEspalhadas(
  m: MapaDoCanal, distanciaAlvo: number, perto: { col: number; lin: number } | null, quantos: number[],
): { col: number; lin: number }[][] | null {
  const livres = casasDo(m).filter((c) => custoDaCasa(m, c.col, c.lin) === 1).map((c) => ({ col: c.col, lin: c.lin }));
  if (livres.length < quantos.reduce((s, n) => s + n, 0)) return null;
  const centro = perto ?? { col: Math.floor(COLUNAS / 2) - 2, lin: Math.floor(LINHAS / 2) };
  const ancoras = [[...livres].sort((x, y) => distancia(x, centro) - distancia(y, centro))[0]!];
  const teto = distanciaAlvo + 3;
  while (ancoras.length < quantos.length) {
    const longe = (c: { col: number; lin: number }) => Math.min(...ancoras.map((a) => distancia(a, c)));
    const perto1 = (c: { col: number; lin: number }) => Math.max(...ancoras.map((a) => distancia(a, c)));
    const melhor = livres.filter((c) => perto1(c) <= teto).sort((x, y) => longe(y) - longe(x) || x.lin - y.lin || x.col - y.col)[0]
      ?? livres.sort((x, y) => longe(y) - longe(x))[0];
    if (!melhor || longe(melhor) === 0) return null;
    ancoras.push(melhor);
  }
  const usadas = new Set(ancoras.map((c) => `${c.col},${c.lin}`));
  const grupos = ancoras.map((a) => [a]);
  // Cada lado pega, por vez, a casa livre mais perto da sua âncora (a mais longe das outras âncoras no empate).
  for (let rodada = 1; grupos.some((g, i) => g.length < quantos[i]!); rodada++) {
    for (let i = 0; i < grupos.length; i++) {
      if (grupos[i]!.length >= quantos[i]!) continue;
      const a = ancoras[i]!;
      const outras = ancoras.filter((_, j) => j !== i);
      const c = livres.filter((x) => !usadas.has(`${x.col},${x.lin}`))
        .sort((x, y) => distancia(x, a) - distancia(y, a) || Math.min(...outras.map((o) => distancia(y, o))) - Math.min(...outras.map((o) => distancia(x, o))))[0];
      if (!c) return null;
      usadas.add(`${c.col},${c.lin}`);
      grupos[i]!.push(c);
    }
    if (rodada > 16) return null;
  }
  return grupos;
}
