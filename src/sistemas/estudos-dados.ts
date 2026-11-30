// Os DADOS dos estudos (matrículas, diplomas, vestibulares) e as consultas simples, num arquivo à parte: os empregos
// (requisitos, meio período) e a moradia (dormitório) leem daqui sem depender das regras de src/sistemas/estudos.ts.

import { colecao } from "../data/banco.ts";
import type { Area, Exigencia, IdDoCurso } from "../data/estudos.ts";

export interface Matricula {
  curso: IdDoCurso;
  desde: number;
  /** Período atual (0 = o primeiro). O técnico tem um só. */
  periodo: number;
  /** Aulas válidas no período atual. */
  aulas: number;
  /** Pagou a mensalidade do período atual (sem pagar, não assiste aula). */
  pago: boolean;
  /** Desconto da bolsa (0 a 1), em todos os períodos. */
  bolsa?: number;
  /** Aulas válidas no dia (Brasília "AAAA-MM-DD"): até 2, ou 1 com o meio período. */
  diaDaAula?: string;
  aulasNoDia?: number;
  /** Última aula válida (ms): 14 dias sem aula tranca a matrícula. */
  ultimaAula?: number;
  /** Aula aberta: quando começou e quantos caracteres de RP já escreveu na escola. `fora`: contou RP fora da escola (Autodidata). */
  aula?: { inicio: number; caracteres: number; fora?: boolean };
  /** Dia da última tentativa da prova (uma por dia; duas com o Abençoado pelo Destino) e quantas nesse dia. */
  diaDaProva?: string;
  provasNoDia?: number;
  /** Trancada (por inatividade ou pedido): o progresso fica guardado, mas a pessoa deixa de ser estudante. */
  trancada?: number;
  /** Já foi avisada de que vai trancar. */
  avisado?: boolean;
}

/** A matrícula de cada pessoa (uma por vez; ativa ou trancada). */
export const MATRICULAS = colecao<Matricula>("matriculas");

export interface Diplomas {
  /** Maior degrau do Técnico Geral concluído (0 = nenhum). */
  tecnico: number;
  faculdades: Area[];
  /** Quando concluiu cada curso. */
  datas: Partial<Record<IdDoCurso, number>>;
}
export const DIPLOMAS = colecao<Diplomas>("diplomas");
export const diplomasDe = (u: string): Diplomas => DIPLOMAS.pegar(u) ?? { tecnico: 0, faculdades: [], datas: {} };

/** Vestibular de cada pessoa em cada área (id = "<usuário>:<área>"): o dia da tentativa (`n` no dia) e a aprovação. */
export const VESTIBULARES = colecao<{ dia: string; n?: number; aprovado?: { em: number; bolsa: number } }>("vestibulares");

/** Matrícula ativa (não trancada). */
export const matriculaAtiva = (u: string): Matricula | null => {
  const m = MATRICULAS.pegar(u);
  return m && !m.trancada ? m : null;
};
/** Está estudando agora (é a profissão principal dela). */
export const estudando = (u: string) => !!matriculaAtiva(u);

/** Já concluiu o curso? */
export function concluiu(u: string, curso: IdDoCurso): boolean {
  const d = diplomasDe(u);
  if (curso.startsWith("tecnico")) return d.tecnico >= Number(curso.slice(-1));
  return d.faculdades.includes(curso as Area);
}

/** Cumpre o estudo que o cargo pede? */
export function cumpreExigencia(u: string, x: Exigencia): boolean {
  return x.tipo === "tecnico" ? diplomasDe(u).tecnico >= x.nivel : diplomasDe(u).faculdades.includes(x.area);
}
