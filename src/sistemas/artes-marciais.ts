// 🥋 Regras das ARTES MARCIAIS fora da luta (docs/combate/regras-do-combate.md §5): o estilo principal, as técnicas aprendidas e o
// domínio delas (usos), a aula no dojô e a troca de estilo. Números em src/data/artes-marciais.ts; a técnica na luta em
// luta-tecnica.ts; aula entre jogadores em aulas.ts; telas em artes-marciais-telas.ts.

import { colecao, transacao } from "../data/banco.ts";
import {
  AULAS_DE_DOJO_POR_DIA, DOJOS, NIVEL_DA_TECNICA_PROPRIA, TREINO_DO_DOJO, ESTILOS, TECNICAS, TROCA_DE_ESTILO, USOS_POR_DIA, grauDaTecnica, precoNoDojo, type Estilo,
} from "../data/artes-marciais.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { ehContaAdmin } from "./conta-admin.ts";
import { SemSaldo, mover } from "./economia.ts";
import { FICHAS } from "./ficha/dados.ts";
import { estaNaCidade } from "./viagem.ts";
import { nivelDoPersonagem } from "./estudos.ts";

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };
export type Pagamento = "carteira" | "banco";

export interface Marcial {
  principal?: Estilo;
  /** id da técnica → usos (o domínio sai dos usos). */
  tecnicas: Record<string, number>;
  usosDia?: { dia: string; n: number };
  aulasDia?: { dia: string; n: number };
  /** 🏋️ O treino do dia no dojô (a técnica que está sendo treinada no minigame). */
  treino?: { dia: string; tecnica: string };
  /** ✨ Técnica própria (nível 30): nome e descrição do jogador sobre o molde de uma técnica que ele sabe. */
  propria?: { molde: string; nome: string; descricao: string };
}
export const MARCIAIS = colecao<Marcial>("artes-marciais");
export const marcialDe = (u: string): Marcial => MARCIAIS.pegar(u) ?? { tecnicas: {} };
const dia = (agora: number) => hojeEmBrasilia(new Date(agora)).chave;

/** As técnicas da pessoa com o grau (0 Aprendida, 1 Treinada, 2 Dominada). Agarrar todo mundo sabe. */
export function tecnicasDe(u: string): { id: string; usos: number; grau: number }[] {
  const t = { agarrar: 0, ...marcialDe(u).tecnicas };
  return Object.entries(t).filter(([id]) => TECNICAS[id]).map(([id, usos]) => ({ id, usos, grau: grauDaTecnica(usos) }));
}
export const sabe = (u: string, id: string) => id === "agarrar" || id in marcialDe(u).tecnicas;

/** Aprende (pela aula de dojô ou de jogador): a 1ª técnica de estilo escolhe o principal. */
export function darTecnica(u: string, id: string): void {
  const m = marcialDe(u);
  const t = TECNICAS[id];
  if (!t || id in m.tecnicas) return;
  MARCIAIS.gravar(u, { ...m, tecnicas: { ...m.tecnicas, [id]: 0 }, ...(m.principal || !t.estilo ? {} : { principal: t.estilo }) });
}

/** 🏋️ Aula no dojô: na cidade dele, até 2 por dia, o dinheiro para o caixa da academia. */
export function aulaNoDojo(u: string, dojo: string, id: string, pag: Pagamento, agora = Date.now()): Resultado<{ preco: number }> {
  const d = DOJOS.find((x) => x.id === dojo);
  const t = TECNICAS[id];
  if (!d || !t) return { ok: false, erro: "Dojô ou técnica desconhecida." };
  if (!FICHAS.pegar(u)) return { ok: false, erro: "Você precisa de uma ficha aprovada." };
  if (!estaNaCidade(u, d.cidade)) return { ok: false, erro: `O ${d.nome} fica em outra cidade: vá até lá.` };
  if (sabe(u, id)) return { ok: false, erro: `Você já sabe ${t.nome}.` };
  const m = marcialDe(u);
  const hoje = dia(agora);
  const n = m.aulasDia?.dia === hoje ? m.aulasDia.n : 0;
  if (n >= AULAS_DE_DOJO_POR_DIA && !ehContaAdmin(u)) return { ok: false, erro: `Até ${AULAS_DE_DOJO_POR_DIA} aulas de dojô por dia. Volte amanhã!` };
  const preco = precoNoDojo(d, t);
  try {
    transacao(() => {
      mover(`${pag}:${u}`, `empresa:${d.empresa}`, preco, "compra", `Aula de ${t.nome} no ${d.nome}`);
      darTecnica(u, id);
      MARCIAIS.gravar(u, { ...marcialDe(u), aulasDia: { dia: hoje, n: n + 1 } });
    });
  } catch (e) {
    if (e instanceof SemSaldo) return { ok: false, erro: e.message };
    throw e;
  }
  return { ok: true, preco };
}

/** Troca o estilo principal: custa M¥ 2.000 (para a reserva) e as técnicas do antigo voltam a Aprendida. */
export function trocarEstilo(u: string, novo: Estilo, pag: Pagamento): Resultado {
  const m = marcialDe(u);
  if (!ESTILOS[novo]) return { ok: false, erro: "Estilo desconhecido." };
  if (m.principal === novo) return { ok: false, erro: "Esse já é o seu estilo." };
  try {
    transacao(() => {
      if (m.principal) mover(`${pag}:${u}`, "mibank", TROCA_DE_ESTILO, "compra", `Troca de estilo: ${ESTILOS[novo].nome}`);
      const tecnicas = Object.fromEntries(Object.entries(m.tecnicas).map(([id, usos]) => [id, TECNICAS[id]?.estilo === m.principal ? 0 : usos]));
      MARCIAIS.gravar(u, { ...m, principal: novo, tecnicas });
    });
  } catch (e) {
    if (e instanceof SemSaldo) return { ok: false, erro: e.message };
    throw e;
  }
  return { ok: true };
}

/** Usos das técnicas numa luta que vale (teto de 10 por dia, somando). Devolve quantos entraram. */
export function praticarTecnicas(u: string, usos: Record<string, number>, agora = Date.now()): number {
  return transacao(() => {
    const m = marcialDe(u);
    const hoje = dia(agora);
    let livre = USOS_POR_DIA - (m.usosDia?.dia === hoje ? m.usosDia.n : 0);
    const tecnicas = { ...m.tecnicas };
    let ganho = 0;
    for (const [id, n] of Object.entries(usos)) {
      if ((!(id in tecnicas) && id !== "agarrar") || livre <= 0) continue;
      const entra = Math.min(n, livre);
      tecnicas[id] = (tecnicas[id] ?? 0) + entra;
      livre -= entra; ganho += entra;
    }
    if (ganho) MARCIAIS.gravar(u, { ...m, tecnicas, usosDia: { dia: hoje, n: USOS_POR_DIA - livre } });
    return ganho;
  });
}

// ---------------- 🏋️ Treino no dojô (minigame da academia) ----------------

/** Começa o treino de hoje numa técnica que sabe (no dojô, 1× por dia). O minigame abre pelas telas (modo "treino"). */
export function comecarTreino(u: string, dojo: string, id: string, agora = Date.now()): Resultado<{ empresa: string }> {
  const d = DOJOS.find((x) => x.id === dojo);
  if (!d || !TECNICAS[id]) return { ok: false, erro: "Dojô ou técnica desconhecida." };
  if (!estaNaCidade(u, d.cidade)) return { ok: false, erro: `O ${d.nome} fica em outra cidade: vá até lá.` };
  if (!sabe(u, id)) return { ok: false, erro: "Treina-se uma técnica que você já sabe." };
  const m = marcialDe(u);
  if (m.treino?.dia === dia(agora) && !ehContaAdmin(u)) return { ok: false, erro: "Você já treinou hoje. Volte amanhã!" };
  MARCIAIS.gravar(u, { ...m, treino: { dia: dia(agora), tecnica: id } });
  return { ok: true, empresa: d.empresa };
}

/** Fim do treino: usos a mais na técnica pelo placar (TREINO_DO_DOJO; fora do teto de 10 por dia das lutas). */
export function resultadoDoTreino(u: string, nivel: keyof typeof TREINO_DO_DOJO): { tecnica: string; usos: number } | null {
  const m = marcialDe(u);
  const id = m.treino?.tecnica;
  if (!id || !TECNICAS[id]) return null;
  const usos = TREINO_DO_DOJO[nivel];
  if (usos) MARCIAIS.gravar(u, { ...m, tecnicas: { ...m.tecnicas, [id]: (m.tecnicas[id] ?? 0) + usos } });
  return { tecnica: id, usos };
}

// ---------------- ✨ Técnica própria (nível 30) ----------------

export function definirPropria(u: string, molde: string, nome: string, descricao: string): Resultado {
  if (nivelDoPersonagem(u) < NIVEL_DA_TECNICA_PROPRIA && !ehContaAdmin(u)) return { ok: false, erro: `A técnica própria abre no nível ${NIVEL_DA_TECNICA_PROPRIA}.` };
  if (!sabe(u, molde)) return { ok: false, erro: "O molde tem de ser uma técnica que você sabe." };
  const n = nome.trim().replace(/\s+/g, " "), d = descricao.trim().replace(/\s+/g, " ");
  if (n.length < 3 || n.length > 40) return { ok: false, erro: "O nome precisa ter de 3 a 40 caracteres." };
  if (d.length > 200) return { ok: false, erro: "A descrição vai até 200 caracteres." };
  MARCIAIS.gravar(u, { ...marcialDe(u), propria: { molde, nome: n, descricao: d } });
  return { ok: true };
}
