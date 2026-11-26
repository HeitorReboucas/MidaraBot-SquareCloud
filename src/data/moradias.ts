// Catálogo da MORADIA (pedido do dono, 25/11/2026; Fase 3 do documento "Sistemas Fundamentais").
//
//   🏢 Apartamento: um TÓPICO privado no canal 🏢・apartamentos (ou no 🔞・apartamentos-18, se for +18).
//   🏡 Casa:        um CANAL de texto próprio na categoria 🏡 MORADIAS.
//   🏰 Mansão:      um FÓRUM próprio na categoria 🏡 MORADIAS (só compra; paga IPTU semanal).
//
// Qualidade (simples, confortável, luxo) multiplica o preço e aumenta o baú e os moradores. Aluguel e IPTU
// são semanais. Tudo pelo celular (app MidaraHome), e o dinheiro vai para a reserva do MiBank. Uma de cada tipo
// por personagem. O hotel (Hotel Lumière, Yokohama) aluga quartos por noite; o dinheiro vai para o caixa dele.

import { CIDADES } from "./cidades.ts";

export type TipoDeMoradia = "apartamento" | "casa" | "mansao";
export type Qualidade = "simples" | "confortavel" | "luxo";
export type Formato = "topico" | "canal" | "forum";

export interface DefinicaoDeMoradia {
  nome: string;
  emoji: string;
  formato: Formato;
  /** Aluguel por semana na qualidade simples (null: não se aluga). */
  aluguel: number | null;
  /** Compra na qualidade simples. */
  compra: number;
  /** IPTU por semana de quem COMPROU, na qualidade simples (0: sem taxa). */
  iptu: number;
  /** Espaço do baú (unidades) por qualidade. */
  bau: Record<Qualidade, number>;
  /** Moradores além do dono, por qualidade. */
  moradores: Record<Qualidade, number>;
  resumo: string;
}

export const MORADIAS: Record<TipoDeMoradia, DefinicaoDeMoradia> = {
  apartamento: {
    nome: "Apartamento", emoji: "🏢", formato: "topico", aluguel: 300, compra: 30_000, iptu: 0,
    bau: { simples: 10, confortavel: 20, luxo: 40 }, moradores: { simples: 1, confortavel: 2, luxo: 3 },
    resumo: "Um tópico só seu no prédio: compacto, prático e barato.",
  },
  casa: {
    nome: "Casa", emoji: "🏡", formato: "canal", aluguel: 900, compra: 120_000, iptu: 0,
    bau: { simples: 30, confortavel: 60, luxo: 120 }, moradores: { simples: 3, confortavel: 5, luxo: 8 },
    resumo: "Um canal inteiro para a sua casa, com espaço para a família.",
  },
  mansao: {
    nome: "Mansão", emoji: "🏰", formato: "forum", aluguel: null, compra: 1_500_000, iptu: 5_000,
    bau: { simples: 100, confortavel: 200, luxo: 400 }, moradores: { simples: 8, confortavel: 12, luxo: 20 },
    resumo: "Um fórum só seu: um post para cada cômodo, do salão ao jardim.",
  },
};

export const QUALIDADES: Record<Qualidade, { nome: string; emoji: string; fator: number }> = {
  simples: { nome: "Simples", emoji: "🪴", fator: 1 },
  confortavel: { nome: "Confortável", emoji: "🛋️", fator: 2 },
  luxo: { nome: "Luxo", emoji: "💎", fator: 4 },
};

export const TIPOS = Object.keys(MORADIAS) as TipoDeMoradia[];
export const LISTA_DE_QUALIDADES = Object.keys(QUALIDADES) as Qualidade[];
export const ehTipo = (x: string): x is TipoDeMoradia => x in MORADIAS;
export const ehQualidade = (x: string): x is Qualidade => x in QUALIDADES;

export const precoDeCompra = (t: TipoDeMoradia, q: Qualidade) => MORADIAS[t].compra * QUALIDADES[q].fator;
export const aluguelSemanal = (t: TipoDeMoradia, q: Qualidade) => (MORADIAS[t].aluguel === null ? null : MORADIAS[t].aluguel! * QUALIDADES[q].fator);
export const iptuSemanal = (t: TipoDeMoradia, q: Qualidade) => MORADIAS[t].iptu * QUALIDADES[q].fator;
/** Vender uma moradia comprada devolve esta parte do preço (da reserva). */
export const PARTE_DA_VENDA = 0.5;

/** As cidades onde se pode morar (o endereço da moradia; as escolas não têm imóveis). */
export const CIDADES_DE_MORADIA = CIDADES.map((c) => ({ chave: c.chave, nome: c.nome }));

// ---------------- Hotel ----------------

export type TipoDeQuarto = "standard" | "luxo" | "suite";
export const QUARTOS: Record<TipoDeQuarto, { nome: string; emoji: string; noite: number }> = {
  standard: { nome: "Standard", emoji: "🛏️", noite: 150 },
  luxo: { nome: "Luxo", emoji: "🛋️", noite: 400 },
  suite: { nome: "Suíte", emoji: "👑", noite: 1_000 },
};
export const ehQuarto = (x: string): x is TipoDeQuarto => x in QUARTOS;
export const MAX_NOITES = 7;
/** A empresa do hotel (o dinheiro das diárias vai para o caixa dela) e o canal dos quartos. */
export const EMPRESA_DO_HOTEL = "hotel";
export const CANAL_DOS_QUARTOS = "yokohama_quartos-lumière";
/** O dormitório: só estudantes (cargo 🎓 Estudante, que a equipe marca até os estudos existirem). */
export const CANAL_DO_DORMITORIO = "universidade_dormitório-estudantil";
