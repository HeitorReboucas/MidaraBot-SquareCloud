// Catálogo da MORADIA (pedido do dono, 25/11/2026; Fase 3 do documento "Sistemas Fundamentais").
//
//   🏢 Apartamento: um TÓPICO privado no canal 🏢・apartamentos (ou no 🔞・apartamentos-18, se for +18).
//   🏡 Casa:        um CANAL de texto próprio na categoria 🏡 MORADIAS.
//   🏰 Mansão:      um FÓRUM próprio na categoria 🏡 MORADIAS (só compra; paga IPTU semanal).
//
// CÔMODOS (26/11/2026): a qualidade (simples, confortável, luxo) saiu; agora a moradia é uma planta de cômodos com
// nível (src/data/comodos.ts), e o baú e os moradores vêm do Armazém e dos Quartos. A qualidade abaixo ficou só para
// a migração das moradias antigas (src/sistemas/casa.ts). Moradia SÓ SE COMPRA
// (o dono tirou o aluguel: alugar é só no hotel); a mansão paga IPTU semanal. Tudo pelo celular (app MiHome), e o
// dinheiro vai para a reserva do MiBank. Uma de cada tipo por personagem. O hotel (Hotel Lumière, Yokohama) aluga
// quartos por noite; o dinheiro vai para o caixa dele.

import { CIDADES } from "./cidades.ts";
import { reajustado, reajustarTabela } from "./reajuste.ts";

export type TipoDeMoradia = "apartamento" | "casa" | "mansao";
export type Qualidade = "simples" | "confortavel" | "luxo";
export type Formato = "topico" | "canal" | "forum";

export interface DefinicaoDeMoradia {
  nome: string;
  emoji: string;
  formato: Formato;
  /** Preço de compra (já vem com a planta inicial no nível 1). */
  compra: number;
  /** IPTU por semana com os 5 cômodos iniciais no nível 1 (0: sem taxa). Com cômodos: src/sistemas/casa-efeitos.ts. */
  iptu: number;
  /** ANTIGO (só a migração): espaço do baú por qualidade. */
  bau: Record<Qualidade, number>;
  /** ANTIGO (só a migração): moradores além do dono, por qualidade. */
  moradores: Record<Qualidade, number>;
  resumo: string;
}

export const MORADIAS: Record<TipoDeMoradia, DefinicaoDeMoradia> = {
  apartamento: {
    nome: "Apartamento", emoji: "🏢", formato: "topico", compra: reajustado(21_000), iptu: reajustado(0),
    bau: { simples: 10, confortavel: 20, luxo: 40 }, moradores: { simples: 1, confortavel: 2, luxo: 3 },
    resumo: "Um tópico só seu no prédio: compacto, prático e barato.",
  },
  casa: {
    nome: "Casa", emoji: "🏡", formato: "canal", compra: reajustado(84_000), iptu: reajustado(0),
    bau: { simples: 30, confortavel: 60, luxo: 120 }, moradores: { simples: 3, confortavel: 5, luxo: 8 },
    resumo: "Um canal inteiro para a sua casa, com espaço para a família.",
  },
  mansao: {
    nome: "Mansão", emoji: "🏰", formato: "forum", compra: reajustado(1_050_000), iptu: reajustado(5_000),
    bau: { simples: 100, confortavel: 200, luxo: 400 }, moradores: { simples: 8, confortavel: 12, luxo: 20 },
    resumo: "Um fórum só seu: um post para cada cômodo, do salão ao jardim.",
  },
};

export const QUALIDADES: Record<Qualidade, { nome: string; emoji: string; fator: number }> = {
  simples: { nome: "Simples", emoji: "🪴", fator: 1 },
  confortavel: { nome: "Confortável", emoji: "🛋️", fator: 2 },
  luxo: { nome: "Luxo", emoji: "♦️", fator: 4 },
};

export const TIPOS = Object.keys(MORADIAS) as TipoDeMoradia[];
export const LISTA_DE_QUALIDADES = Object.keys(QUALIDADES) as Qualidade[];
export const ehTipo = (x: string): x is TipoDeMoradia => x in MORADIAS;
export const ehQualidade = (x: string): x is Qualidade => x in QUALIDADES;

/** O que a moradia ANTIGA custou (qualidade × preço; só a migração e o teste dela). */
export const precoDeCompra = (t: TipoDeMoradia, q: Qualidade = "simples") => MORADIAS[t].compra * QUALIDADES[q].fator;
/** O IPTU ANTIGO por qualidade (a migração confere que o novo, pelos cômodos, bate com ele). */
export const iptuSemanal = (t: TipoDeMoradia, q: Qualidade = "simples") => MORADIAS[t].iptu * QUALIDADES[q].fator;
/**
 * CONTAS DA CASA (luz, água e gás; pedido do dono, 26/11/2026): toda moradia paga por semana, da conta do dono para a
 * reserva. Cada cômodo pesa pelo nível (PESO_NO_IPTU, src/data/comodos.ts) × o valor do tipo, mais um tanto por morador.
 * A mansão paga isso E o IPTU. Conta que não passa: a casa fica sem luz e água (os cômodos param) até alguém pagar.
 */
export const CONTAS = {
  porPeso: reajustarTabela({ apartamento: 50, casa: 80, mansao: 150 }) as Record<TipoDeMoradia, number>,
  porMorador: reajustado(40),
} as const;

/** Vender uma moradia comprada devolve esta parte do preço (da reserva). */
export const PARTE_DA_VENDA = 0.5;

/** Todo apartamento fica em Tokyo (pedido do dono): o canal de apartamentos só aparece para quem está lá. */
export const CIDADE_DOS_APARTAMENTOS = "tokyo";

/** As cidades onde se pode morar (o endereço da moradia; as escolas não têm imóveis). */
export const CIDADES_DE_MORADIA = CIDADES.map((c) => ({ chave: c.chave, nome: c.nome }));

// ---------------- Hotel ----------------

export type TipoDeQuarto = "standard" | "luxo" | "suite";
export const QUARTOS: Record<TipoDeQuarto, { nome: string; emoji: string; noite: number }> = {
  standard: { nome: "Standard", emoji: "🛏️", noite: reajustado(150) },
  luxo: { nome: "Luxo", emoji: "🛋️", noite: reajustado(400) },
  suite: { nome: "Suíte", emoji: "👑", noite: reajustado(1_000) },
};
export const ehQuarto = (x: string): x is TipoDeQuarto => x in QUARTOS;
export const MAX_NOITES = 7;
/** A empresa do hotel (o dinheiro das diárias vai para o caixa dela) e o canal dos quartos. */
export const EMPRESA_DO_HOTEL = "hotel";
export const CANAL_DOS_QUARTOS = "yokohama_quartos-lumière";
/** O dormitório: só estudantes (cargo 🎓 Estudante, que a equipe marca até os estudos existirem). */
export const CANAL_DO_DORMITORIO = "universidade_dormitório-estudantil";
