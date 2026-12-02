// Catálogo dos ESTUDOS (sistema de estudante, 26/11/2026, decidido com o dono; ideia do curso em degraus de um amigo dele):
//
//   - 🛠️ CURSO TÉCNICO GERAL 1, 2 e 3, na Escola Técnica Hanazono: um depois do outro (o 2 pede o 1, o 3 pede o 2).
//     8, 10 e 10 aulas, e uma prova no fim de cada um. Os cargos marcados "@t" pedem um degrau, pela altura do cargo na
//     carreira (o primeiro cargo técnico pede o 1; os "mestres", perto do topo, o 3): `nivelTecnico` abaixo.
//   - 🎓 FACULDADE, na Universidade Seiran: Exatas, Humanas, Saúde ou Geral (gestão). Entra-se pelo VESTIBULAR (o
//     minigame da área, Bom ou mais; Excelente dá bolsa de 50%). 4 períodos de 8 aulas, prova no fim de cada período.
//     Os cargos "@f" pedem a faculdade da área da empresa (`AREA_DA_EMPRESA`).
//   - Estudante é a profissão PRINCIPAL (pedido do dono): quem estuda só tem o emprego de meio período.
//   - Pós-graduação: fica para depois (decisão do dono).
//
// As regras (matrícula, aula, prova, diploma) ficam em src/sistemas/estudos.ts. Este arquivo não importa as empresas
// (as empresas é que importam daqui).

import type { ChaveAtributo } from "./racas.ts";
import { reajustado } from "./reajuste.ts";

export type Area = "exatas" | "humanas" | "saude" | "geral" | "magia";
export type NivelTecnico = 1 | 2 | 3;
/** O que um cargo pede de estudo. */
export type Exigencia = { tipo: "tecnico"; nivel: NivelTecnico } | { tipo: "faculdade"; area: Area };

export type IdDoCurso = "tecnico1" | "tecnico2" | "tecnico3" | Area;
export type TipoDeCurso = "tecnico" | "faculdade";

export interface Curso {
  id: IdDoCurso;
  tipo: TipoDeCurso;
  nome: string;
  emoji: string;
  /** Uma linha sobre o curso. */
  resumo: string;
  /** Chave da escola (ESCOLAS em cidades.ts): é onde as aulas acontecem. */
  escola: "colegio" | "universidade";
  /** Empresa cujo CAIXA recebe a mensalidade (a escola paga os professores com ele). */
  empresa: "escola" | "universidade";
  periodos: number;
  aulasPorPeriodo: number;
  /** M¥ por período (pago ao começar cada um). */
  mensalidade: number;
  nivelMinimo: number;
  /** Curso que precisa estar concluído antes. */
  pede?: IdDoCurso;
  /** Faculdade: entra pelo vestibular. */
  vestibular: boolean;
  /** Atributo que ajuda no minigame (vestibular e provas). */
  atributo: ChaveAtributo;
  /** Id do minigame (src/sistemas/minigames/jogos-estudo.ts). */
  jogo: string;
}

/** Bolsa de quem faz Excelente no vestibular (desconto em todos os períodos). */
export const BOLSA_DO_EXCELENTE = 0.5;
/** Caracteres de RP que fazem a aula valer (igual ao turno). */
export const MINIMO_DA_AULA = 300;
/** Aulas por dia: 2 para quem só estuda, 1 para quem também tem o meio período (pedido do dono). */
export const AULAS_POR_DIA = { soEstuda: 2, comMeioPeriodo: 1 } as const;
/** A aprovação no vestibular vale por estes dias (depois, faz de novo). */
export const DIAS_DA_APROVACAO = 7;

const tecnico = (n: NivelTecnico, aulas: number, nivelMinimo: number): Curso => ({
  id: `tecnico${n}`, tipo: "tecnico", nome: `Técnico Geral ${n}`, emoji: "🛠️",
  resumo: n === 1 ? "O começo: oficina, bancada e as bases de todo ofício." : n === 2 ? "A prática de verdade: o que o cargo de efetivo pede." : "O nível de mestre: o que os cargos do topo pedem.",
  escola: "colegio", empresa: "escola", periodos: 1, aulasPorPeriodo: aulas, mensalidade: reajustado(1_500), nivelMinimo,
  ...(n > 1 ? { pede: `tecnico${n - 1}` as IdDoCurso } : {}), vestibular: false, atributo: "destreza", jogo: "curso:tecnico",
});
const faculdade = (area: Area, nome: string, emoji: string, atributo: ChaveAtributo, resumo: string): Curso => ({
  id: area, tipo: "faculdade", nome: `Faculdade de ${nome}`, emoji, resumo, escola: "universidade", empresa: "universidade",
  periodos: 4, aulasPorPeriodo: 8, mensalidade: reajustado(4_000), nivelMinimo: 10, vestibular: true, atributo, jogo: `curso:${area}`,
});

export const CURSOS: readonly Curso[] = [
  tecnico(1, 8, 5),
  tecnico(2, 10, 5),
  tecnico(3, 10, 5),
  faculdade("exatas", "Exatas", "📐", "mental", "Cálculo, finanças e engenharia: banco, aviação e pesquisa."),
  faculdade("humanas", "Humanas", "📜", "social", "Direito, letras e educação: governo, escolas, jornal e delegacia."),
  faculdade("saude", "Saúde", "🩺", "mental", "Medicina, enfermagem e farmácia: hospital, farmácia, academia e pet shop."),
  faculdade("geral", "Geral", "💼", "social", "Administração e gestão: a gerência de hotéis e do shopping."),
  // 🔮 Cada período aprovado dá 1 estudo de magia (um degrau numa escola à escolha; o único jeito de humano sem dom aprender).
  faculdade("magia", "Magia", "🔮", "mental", "Teoria arcana e as 5 escolas: cada período aprovado vale um degrau de magia."),
];

export const cursoPorId = (id: string | undefined): Curso | undefined => CURSOS.find((c) => c.id === id);
export const cursoDoTecnico = (n: NivelTecnico) => cursoPorId(`tecnico${n}`)!;
export const AREAS: readonly Area[] = ["exatas", "humanas", "saude", "geral", "magia"];
export const aulasDoCurso = (c: Curso) => c.periodos * c.aulasPorPeriodo;

/**
 * A faculdade que os cargos "@f" de cada empresa pedem. Toda empresa com cargo "@f" precisa estar aqui (o
 * catálogo de empresas recusa ao carregar).
 */
export const AREA_DA_EMPRESA: Readonly<Record<string, Area>> = {
  prefeitura: "humanas", delegacia: "humanas", escola: "humanas", universidade: "humanas", jornal: "humanas",
  banco: "exatas", hangar: "exatas",
  hospital: "saude", farmacia: "saude", academia: "saude", pet_shop: "saude",
  hotel: "geral", shopping: "geral",
};

/**
 * O degrau do técnico que o cargo `n` (de `total`) pede: pela altura na carreira. O 1º cargo depois do inicial pede o
 * 1; o último antes do CEO, o 3; os do meio, o 2.
 */
export function nivelTecnico(n: number, total: number): NivelTecnico {
  if (n >= total - 1) return 3;
  const t = total <= 3 ? 1 : (n - 1) / Math.max(1, total - 3);
  return (1 + Math.round(Math.max(0, Math.min(1, t)) * 2)) as NivelTecnico;
}

/** "🛠️ Técnico Geral 2" / "🎓 Faculdade de Saúde". */
export function textoDaExigencia(x: Exigencia): string {
  if (x.tipo === "tecnico") return `🛠️ Técnico Geral ${x.nivel}`;
  const c = cursoPorId(x.area)!;
  return `🎓 ${c.nome}`;
}
