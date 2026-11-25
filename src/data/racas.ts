// Raças ORDINÁRIAS (as que saem na criação de ficha), decididas com o dono em 24/11/2026.
//
// - A raça é SORTEADA (botão na ficha), uma vez só por pessoa: não se refaz.
// - Os atributos vão de 1 a 10 e são rolados dentro da faixa da raça. O teto sobe com o
//   nível (sistema de níveis, ainda não feito). Combate: d20 + atributo.
// - Só o humano é equilibrado. As outras têm ponto forte e ponto fraco; anjo e demônio,
//   os mais raros, têm os tetos mais altos.
// - Idade: mínimo 18 para TODAS (corpo adulto; regra de maioridade do servidor). O máximo
//   fica bem abaixo do tempo de vida, para ninguém nascer "à beira da morte". Anjo e
//   demônio são os verdadeiros (não envelhecem); meio-anjo/meio-demônio virão como híbridos.
// - Raças extraordinárias e híbridos não saem na criação (evolução, linhagem, hospital).

export type ChaveRaca = "humano" | "elfo" | "feerico" | "anjo" | "demonio";
export type ChaveAtributo = "corpo" | "destreza" | "mental" | "social";

export interface Atributo {
  chave: ChaveAtributo;
  nome: string;
  emoji: string;
  resumo: string;
}

export const ATRIBUTOS: readonly Atributo[] = [
  { chave: "corpo", nome: "Corpo", emoji: "💪", resumo: "força e resistência" },
  { chave: "destreza", nome: "Destreza", emoji: "🏃", resumo: "agilidade, reflexo e precisão" },
  { chave: "mental", nome: "Mental", emoji: "🧠", resumo: "sabedoria e inteligência" },
  { chave: "social", nome: "Social", emoji: "💬", resumo: "carisma e presença" },
];

export const ATRIBUTO_MIN = 1;
export const ATRIBUTO_MAX = 10;
export const IDADE_MINIMA = 18;

export type Faixa = readonly [min: number, max: number];
export type Atributos = Record<ChaveAtributo, number>;

export interface Raca {
  chave: ChaveRaca;
  nome: string;
  emoji: string;
  /** Chance de sair no sorteio, em %. A soma de todas é 100. */
  chance: number;
  /** Faixa em que cada atributo pode ser rolado na criação. */
  atributos: Record<ChaveAtributo, Faixa>;
  /** Idade permitida na ficha. */
  idade: Faixa;
  /** Tempo de vida, para a história do mundo (null: não envelhece). */
  viveAte: number | null;
  destaque: string;
  /** Detalhe de ambientação mostrado na ficha. */
  nota?: string;
}

export const RACAS: readonly Raca[] = [
  {
    chave: "humano", nome: "Humano", emoji: "🧑", chance: 80,
    atributos: { corpo: [2, 6], destreza: [2, 6], mental: [2, 6], social: [2, 6] },
    idade: [18, 60], viveAte: 80,
    destaque: "Equilibrado em tudo e ganha +10% de XP",
  },
  {
    chave: "elfo", nome: "Elfo", emoji: "🧝", chance: 7.5,
    atributos: { corpo: [1, 4], destreza: [4, 8], mental: [4, 8], social: [2, 6] },
    idade: [18, 500], viveAte: 750,
    destaque: "Ágil e inteligente, mas frágil",
    nota: "Para os elfos, quem tem menos de 100 anos ainda é jovem.",
  },
  {
    chave: "feerico", nome: "Feérico", emoji: "🧚", chance: 7.5,
    atributos: { corpo: [1, 3], destreza: [4, 9], mental: [2, 6], social: [4, 9] },
    idade: [18, 200], viveAte: 300,
    destaque: "Carismático e veloz, muito frágil",
  },
  {
    chave: "anjo", nome: "Anjo", emoji: "😇", chance: 2.5,
    atributos: { corpo: [3, 7], destreza: [2, 6], mental: [5, 10], social: [5, 10] },
    idade: [18, 1000], viveAte: null,
    destaque: "Teto alto na mente e no social",
    nota: "Não envelhece depois de adulto.",
  },
  {
    chave: "demonio", nome: "Demônio", emoji: "😈", chance: 2.5,
    atributos: { corpo: [5, 10], destreza: [3, 8], mental: [2, 6], social: [3, 8] },
    idade: [18, 1000], viveAte: null,
    destaque: "Teto alto no físico, mente mais fraca",
    nota: "Não envelhece depois de adulto.",
  },
];

export function racaPorChave(chave: string | null | undefined): Raca | null {
  return RACAS.find((r) => r.chave === chave) ?? null;
}

/** Número aleatório em [0, 1). Trocável nos testes. */
export type Sorte = () => number;

/** Sorteia a raça pelas chances. */
export function sortearRaca(sorte: Sorte = Math.random): Raca {
  let alvo = sorte() * 100;
  for (const r of RACAS) {
    alvo -= r.chance;
    if (alvo < 0) return r;
  }
  return RACAS[0]!;
}

/** Inteiro entre min e max (inclusive). */
export const rolar = ([min, max]: Faixa, sorte: Sorte = Math.random) => min + Math.floor(sorte() * (max - min + 1));

/** Rola os quatro atributos dentro das faixas da raça. */
export function rolarAtributos(raca: Raca, sorte: Sorte = Math.random): Atributos {
  return {
    corpo: rolar(raca.atributos.corpo, sorte),
    destreza: rolar(raca.atributos.destreza, sorte),
    mental: rolar(raca.atributos.mental, sorte),
    social: rolar(raca.atributos.social, sorte),
  };
}

/** Texto curto da chance: "80%", "7,5%". */
export const chanceEmTexto = (r: Raca) => `${r.chance.toLocaleString("pt-BR")}%`;

/** "18 a 60 anos" */
export const faixaDeIdade = (r: Raca) => `${r.idade[0]} a ${r.idade[1].toLocaleString("pt-BR")} anos`;
