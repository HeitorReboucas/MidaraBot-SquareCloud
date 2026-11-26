// Catálogo dos CÔMODOS da moradia (pedido do dono, 26/11/2026: "dar upgrades em instalações").
//
// Cada moradia é uma PLANTA: já vem com Quarto, Banheiro, Cozinha, Sala e Armazém (no nível 1) e tem espaços livres
// para construir mais. Cada cômodo vai do nível 1 ao teto do tipo de moradia, e cada nível tem função de verdade:
//
//   🛏️ Quarto      descansar (energia, vida e Bem descansado) e abrigar moradores
//   🚿 Banheiro    banho (higiene; do 3 em diante também energia)
//   🍳 Cozinha     Ingredientes viram refeição (receitas por nível)
//   🛋️ Sala        RP dentro da moradia dá XP (uma parte do normal, por nível)
//   📦 Armazém     o baú (espaço)
//   💻 Escritório  segundos a mais nos minigames do trabalho
//   🅿️ Garagem     desconto no combustível de quem sai da cidade da casa
//   🌱 Horta       regar 1 vez por dia: colhe Ingredientes (e rosas)
//   🧖 Spa         (mansão) banho e descanso juntos, também para os convidados
//   🏋️ Academia    (mansão) treino 1 vez por dia: XP, gasta o corpo
//   🍷 Adega       (mansão) espaço a mais no baú, só para bebidas
//   🛬 Heliponto   (mansão) desconto na manutenção semanal de helicóptero e jato
//
// A qualidade antiga (simples/confortável/luxo) virou o nível dos cômodos: simples 1, confortável 2, luxo 3
// (migração em src/sistemas/casa.ts). Obra = dinheiro da CONTA para a reserva + tempo real; uma por vez.
// Decidido com o dono em 26/11/2026 (móveis como item ficaram de fora: seriam só dinheiro com um passo a mais).

import { itemPorId } from "./itens.ts";
import type { TipoDeMoradia } from "./moradias.ts";
import { reajustado, redondo } from "./reajuste.ts";

export type TipoDeComodo =
  | "quarto" | "banheiro" | "cozinha" | "sala" | "armazem" | "escritorio" | "garagem" | "horta"
  | "spa" | "academia" | "adega" | "heliponto";

/** Nível de 1 a 5. Índice 0 de cada tabela = nível 1. */
export type Tabela = readonly [number, number, number, number, number];

export interface DefinicaoDeComodo {
  nome: string;
  emoji: string;
  /** Uma linha: para que serve. */
  resumo: string;
  /** Custo de CONSTRUIR um novo (já sai no nível 1). Os da planta inicial vêm com a moradia. */
  construir: number;
  /** Base do custo de EVOLUIR (× FATOR_DA_EVOLUCAO do nível novo). */
  evoluir: number;
  /** Quantos deste cabem numa moradia. */
  maximo: number;
  /** Onde dá para construir (os da planta inicial existem em todas). */
  onde: readonly TipoDeMoradia[];
  /** O botão de usar (sem: o efeito é passivo). */
  uso?: { rotulo: string; emoji: string };
  /** Convidados também usam (os outros cômodos são só de quem mora). */
  convidados?: boolean;
}

const TODAS: readonly TipoDeMoradia[] = ["apartamento", "casa", "mansao"];
const CASA_E_MANSAO: readonly TipoDeMoradia[] = ["casa", "mansao"];
const MANSAO: readonly TipoDeMoradia[] = ["mansao"];

export const COMODOS: Record<TipoDeComodo, DefinicaoDeComodo> = {
  quarto: { nome: "Quarto", emoji: "🛏️", resumo: "Dormir enche a energia e cura; abriga moradores.", construir: reajustado(4_000), evoluir: reajustado(3_000), maximo: 5, onde: TODAS, uso: { rotulo: "Dormir", emoji: "😴" } },
  banheiro: { nome: "Banheiro", emoji: "🚿", resumo: "Banho: higiene (e energia, com ofurô).", construir: reajustado(4_000), evoluir: reajustado(3_000), maximo: 3, onde: TODAS, uso: { rotulo: "Tomar banho", emoji: "🚿" } },
  cozinha: { nome: "Cozinha", emoji: "🍳", resumo: "Ingredientes viram refeição caseira.", construir: reajustado(0), evoluir: reajustado(3_000), maximo: 1, onde: [], uso: { rotulo: "Cozinhar", emoji: "🍳" } },
  sala: { nome: "Sala", emoji: "🛋️", resumo: "RP aqui dentro dá XP.", construir: reajustado(0), evoluir: reajustado(3_000), maximo: 1, onde: [] },
  armazem: { nome: "Armazém", emoji: "📦", resumo: "O baú da casa.", construir: reajustado(3_000), evoluir: reajustado(3_000), maximo: 2, onde: TODAS },
  escritorio: { nome: "Escritório", emoji: "💻", resumo: "Mais tempo nos minigames do trabalho.", construir: reajustado(6_000), evoluir: reajustado(3_000), maximo: 1, onde: TODAS },
  garagem: { nome: "Garagem", emoji: "🅿️", resumo: "Combustível mais barato saindo daqui.", construir: reajustado(8_000), evoluir: reajustado(4_000), maximo: 1, onde: CASA_E_MANSAO },
  horta: { nome: "Horta", emoji: "🌱", resumo: "Regar todo dia: colhe Ingredientes.", construir: reajustado(5_000), evoluir: reajustado(3_000), maximo: 1, onde: CASA_E_MANSAO, uso: { rotulo: "Regar e colher", emoji: "🌱" } },
  spa: { nome: "Spa", emoji: "🧖", resumo: "Banho e descanso de uma vez, para os convidados também.", construir: reajustado(60_000), evoluir: reajustado(15_000), maximo: 1, onde: MANSAO, uso: { rotulo: "Relaxar no spa", emoji: "🧖" }, convidados: true },
  academia: { nome: "Academia", emoji: "🏋️", resumo: "Treino diário: XP (gasta o corpo).", construir: reajustado(40_000), evoluir: reajustado(10_000), maximo: 1, onde: MANSAO, uso: { rotulo: "Treinar", emoji: "🏋️" } },
  adega: { nome: "Adega", emoji: "🍷", resumo: "Espaço a mais no baú, só para bebidas.", construir: reajustado(30_000), evoluir: reajustado(8_000), maximo: 1, onde: MANSAO },
  heliponto: { nome: "Heliponto", emoji: "🛬", resumo: "Manutenção de helicóptero e jato mais barata.", construir: reajustado(120_000), evoluir: reajustado(30_000), maximo: 1, onde: MANSAO },
};

export const TIPOS_DE_COMODO = Object.keys(COMODOS) as TipoDeComodo[];
export const ehComodo = (x: string): x is TipoDeComodo => x in COMODOS;

// ---------------- Planta de cada tipo de moradia ----------------

export interface Planta {
  /** Vêm com a moradia, no nível 1. */
  iniciais: readonly TipoDeComodo[];
  /** Espaços para construir além dos iniciais. */
  livres: number;
  /** Teto de nível dos cômodos. */
  nivelMaximo: number;
  /** Moradores e baú que o tipo já tem sem cômodo nenhum (somam com Quartos e Armazéns). */
  baseDeMoradores: number;
  baseDoBau: number;
}

const INICIAIS: readonly TipoDeComodo[] = ["quarto", "banheiro", "cozinha", "sala", "armazem"];

export const PLANTAS: Record<TipoDeMoradia, Planta> = {
  apartamento: { iniciais: INICIAIS, livres: 1, nivelMaximo: 3, baseDeMoradores: 0, baseDoBau: 0 },
  casa: { iniciais: INICIAIS, livres: 3, nivelMaximo: 4, baseDeMoradores: 2, baseDoBau: 20 },
  mansao: { iniciais: INICIAIS, livres: 7, nivelMaximo: 5, baseDeMoradores: 7, baseDoBau: 90 },
};

// ---------------- Obras ----------------

/** Evoluir para o nível n custa `evoluir` × isto (índice 0 = nível 1, que não se evolui). */
export const FATOR_DA_EVOLUCAO: Tabela = [0, 1, 2.5, 6, 15];
/** Horas de obra para chegar ao nível n (o nível 1 é construir um cômodo novo). */
export const HORAS_DE_OBRA: Tabela = [6, 6, 24, 48, 96];

export const custoDaEvolucao = (t: TipoDeComodo, nivelNovo: number) => redondo(COMODOS[t].evoluir * (FATOR_DA_EVOLUCAO[nivelNovo - 1] ?? 0));
export const horasDaObra = (nivelNovo: number) => HORAS_DE_OBRA[nivelNovo - 1] ?? 0;

/** IPTU da mansão: cada cômodo pesa pelo nível (5 cômodos no nível 1 = os 5.000 de antes; no 2 = 10.000; no 3 = 20.000). */
export const PESO_NO_IPTU: Tabela = [1, 2, 4, 5, 6];

// ---------------- Efeitos por nível ----------------

export const QUARTO = {
  /** Moradores que o quarto abriga. */
  moradores: [1, 2, 3, 4, 5] as Tabela,
  /** Parte da vida máxima que o descanso recupera (uma vez a cada 8 h). */
  cura: [0.3, 0.35, 0.4, 0.45, 0.5] as Tabela,
  /** Horas de Bem descansado (sem Cansaço) depois de dormir. */
  semCansaco: [0, 2, 4, 6, 8] as Tabela,
} as const;

export const BANHEIRO = {
  higiene: [70, 100, 100, 100, 100] as Tabela,
  /** Energia do ofurô (uma vez a cada HORAS_DO_BONUS). */
  energia: [0, 0, 10, 20, 30] as Tabela,
} as const;

/** Espaço de cada Armazém. */
export const ARMAZEM: Tabela = [10, 30, 60, 120, 250];
/** Parte do XP normal que o RP dentro da moradia dá, pela Sala. */
export const SALA: Tabela = [0.2, 0.4, 0.6, 0.8, 1];
/** Segundos a mais por rodada nos minigames do trabalho. */
export const ESCRITORIO: Tabela = [1, 2, 3, 4, 5];
/** Desconto no combustível de quem sai da cidade da casa. */
export const GARAGEM: Tabela = [0.1, 0.2, 0.3, 0.4, 0.5];
export const HORTA = { ingredientes: [1, 2, 3, 4, 5] as Tabela, rosas: [0, 0, 0, 1, 2] as Tabela } as const;
export const SPA = {
  energia: [20, 30, 40, 50, 60] as Tabela,
  /** Parte da vida máxima (uma vez a cada HORAS_DO_BONUS). */
  vida: [0.1, 0.15, 0.2, 0.25, 0.3] as Tabela,
} as const;
export const ACADEMIA = { xp: [20, 30, 40, 50, 60] as Tabela } as const;
/** O treino gasta como este esforço (fome, sede, energia, higiene: src/sistemas/necessidades.ts). */
export const ESFORCO_DO_TREINO = 250;
/** Energia mínima para treinar. */
export const ENERGIA_PARA_TREINAR = 30;
/** Espaço da Adega (só bebidas). */
export const ADEGA: Tabela = [10, 20, 40, 80, 150];
/** Desconto na manutenção semanal das aeronaves. */
export const HELIPONTO: Tabela = [0.25, 0.35, 0.5, 0.6, 0.75];
/** O bônus de energia do banho e do spa vem uma vez a cada estas horas. */
export const HORAS_DO_BONUS = 8;

// ---------------- Receitas da Cozinha ----------------

export interface Receita {
  /** Item que sai (catálogo). */
  item: string;
  /** Nível da cozinha que libera. */
  nivel: number;
  /** Ingredientes que gasta. */
  ingredientes: number;
  /** Porções que saem (a cozinha no nível 5 faz +1). */
  porcoes: number;
}

export const RECEITAS: readonly Receita[] = [
  { item: "refeicao_caseira", nivel: 1, ingredientes: 2, porcoes: 1 },
  { item: "marmita_caseira", nivel: 2, ingredientes: 3, porcoes: 2 },
  { item: "curry_caseiro", nivel: 3, ingredientes: 4, porcoes: 3 },
  { item: "nabe", nivel: 4, ingredientes: 6, porcoes: 5 },
  // Receitas novas (pedido do dono, 26/11/2026).
  { item: "tamagoyaki", nivel: 1, ingredientes: 2, porcoes: 2 },
  { item: "missoshiro", nivel: 1, ingredientes: 2, porcoes: 2 },
  { item: "gyudon", nivel: 2, ingredientes: 3, porcoes: 2 },
  { item: "legumes_salteados", nivel: 2, ingredientes: 3, porcoes: 3 },
  { item: "gyoza", nivel: 3, ingredientes: 4, porcoes: 4 },
  { item: "tempura", nivel: 4, ingredientes: 5, porcoes: 4 },
];
/** Prática na cozinha (pedido do dono, 26/11/2026): cada prato COM CAPRICHO dá pontos pela nota; o nível de cozinheiro
 *  dá segundos a mais por rodada no minigame (o índice do nível: Aprendiz 0 ... Mestre-cuca +4 s). O rápido não conta. */
export const PONTOS_DE_PRATICA = { excelente: 3, bom: 2, raspando: 1, mal: 0 } as const;
export const NIVEIS_DE_COZINHEIRO: readonly { nome: string; pontos: number }[] = [
  { nome: "Aprendiz", pontos: 0 }, { nome: "Ajudante de cozinha", pontos: 15 }, { nome: "Cozinheiro(a)", pontos: 40 },
  { nome: "Chef da casa", pontos: 90 }, { nome: "Mestre-cuca", pontos: 160 },
];
/** A cozinha no nível 5 faz uma porção a mais em toda receita. */
export const PORCAO_EXTRA_NO_NIVEL = 5;
export const ID_DOS_INGREDIENTES = "ingredientes";
export const ID_DA_ROSA = "rosa";

/** O que o cômodo faz NESTE nível, em uma linha (telas e testes). */
export function efeitoDoNivel(t: TipoDeComodo, n: number): string {
  const i = Math.max(0, Math.min(4, n - 1));
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  switch (t) {
    case "quarto": return `Vida +${pct(QUARTO.cura[i])}${QUARTO.semCansaco[i] ? `, ${QUARTO.semCansaco[i]} h sem Cansaço` : ""}, ${QUARTO.moradores[i]} morador${QUARTO.moradores[i] > 1 ? "es" : ""}`;
    case "banheiro": return `Higiene ${BANHEIRO.higiene[i] >= 100 ? "cheia" : `+${BANHEIRO.higiene[i]}`}${BANHEIRO.energia[i] ? `, energia +${BANHEIRO.energia[i]} (ofurô)` : ""}`;
    case "cozinha": {
      if (n >= PORCAO_EXTRA_NO_NIVEL) return "+1 porção em todas as receitas";
      const novas = RECEITAS.filter((x) => x.nivel === n).map((x) => itemPorId(x.item)?.nome ?? x.item);
      return novas.length ? `Libera ${novas.length > 1 ? `${novas.slice(0, -1).join(", ")} e ${novas.at(-1)}` : novas[0]}` : `${RECEITAS.filter((x) => x.nivel <= n).length} receitas`;
    }
    case "sala": return `RP aqui dentro dá ${pct(SALA[i])} do XP`;
    case "armazem": return `Baú +${ARMAZEM[i]} de espaço`;
    case "escritorio": return `+${ESCRITORIO[i]} s por rodada nos minigames`;
    case "garagem": return `Combustível −${pct(GARAGEM[i])} saindo daqui`;
    case "horta": return `Colhe ${HORTA.ingredientes[i]} Ingrediente${HORTA.ingredientes[i] > 1 ? "s" : ""}${HORTA.rosas[i] ? ` e ${HORTA.rosas[i]} Rosa${HORTA.rosas[i] > 1 ? "s" : ""}` : ""} por dia`;
    case "spa": return `Higiene cheia, energia +${SPA.energia[i]}, vida +${pct(SPA.vida[i])}`;
    case "academia": return `Treino diário: +${ACADEMIA.xp[i]} XP`;
    case "adega": return `Baú +${ADEGA[i]} só para bebidas`;
    case "heliponto": return `Manutenção das aeronaves −${pct(HELIPONTO[i])}`;
  }
}

// ---------------- O que fica guardado na moradia ----------------

/** Um cômodo construído. `id`: o tipo, e "-2", "-3"... para o segundo Quarto, o segundo Banheiro... */
export interface Comodo { id: string; tipo: TipoDeComodo; nivel: number }
/** A obra em andamento (uma por moradia): `comodo` novo (ainda fora da lista) ou um que sobe para `nivel`. */
export interface Obra {
  comodo: string; tipo: TipoDeComodo; nivel: number; ate: number; custo: number; desde: number;
  /** Quem pagou (o dono ou um 🔑 responsável); o reembolso volta para essa pessoa. Ausente = o dono. */
  pagou?: string;
}
