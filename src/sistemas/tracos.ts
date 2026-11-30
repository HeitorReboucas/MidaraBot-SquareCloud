// TRAÇOS DAS RAÇAS (pedido do dono, 26/11/2026): o efeito somado da raça de alguém (vantagens e desvantagem, em
// src/data/racas.ts). Cada sistema lê só o número que é dele: XP (progresso), preço (lojas), vida (necessidades), afinidade,
// tempo de viagem, segundos de minigame e o gasto do corpo. Sem ficha: nenhum efeito.
//
// DESTINO E DOTES (plano de 28/11/2026, decisões do dono em 30/11/2026): somam aqui também, mas o que OS DOIS JUNTOS dão tem
// teto por campo (TETOS_DE_DESTINO_E_DOTES). Raça, acessórios, casa e comida continuam com as regras de antes: o teto é só do
// sistema novo, para nada do que os jogadores já têm piorar. Dentro do campo, soma (nunca multiplica); campos diferentes
// multiplicam como antes (XP % × Bilhete 2×).

import { efeitoDaRaca, racaPorChave, somarEfeitos, type AlvoDeMinigame, type Efeito, type StatusDeCombate } from "../data/racas.ts";
import { efeitoDosAcessorios } from "./acessorios-dados.ts";
import { efeitoDoDestinoDe } from "./destino.ts";
import { efeitoDosDotesDe } from "./dotes.ts";
import { FICHAS } from "./ficha/dados.ts";
import { temEspecial } from "./especiais.ts";

/**
 * O teto do que Destino + Dotes somam, por campo. Os de % e pontos são o MÁXIMO a favor; `preco`/`precoGrande` são o desconto
 * máximo (negativo); `gasto` é o menor multiplicador; `segundos` e `perdao` valem por minigame, somando os alvos dele
 * (`extraDoMinigame`). Campo novo no Efeito precisa de teto aqui (o teste confere).
 */
export const TETOS_DE_DESTINO_E_DOTES = {
  xp: 25, salario: 20, xpProfissional: 60, preco: -15, precoGrande: -15, afinidade: 40, viagem: 45, vida: 40, mochila: 7,
  /** Por status de combate. */
  combate: 5,
  /** Menor multiplicador de cada necessidade. */
  gasto: 0.5,
  /** Segundos a mais por rodada, somando todos os alvos que valem num jogo. */
  segundos: 8,
  /** Perdões a mais por partida, somando todos os alvos. */
  perdao: 1,
} as const;
/** O desconto nas lojas nunca passa disso, somando a raça (−5 do Humano) e o Destino + Dotes. */
export const DESCONTO_MAXIMO = -20;

const acima = (v: number | undefined, teto: number) => (v === undefined ? v : Math.min(v, teto));
const abaixo = (v: number | undefined, piso: number) => (v === undefined ? v : Math.max(v, piso));
const mapa = <K extends string>(m: Partial<Record<K, number>> | undefined, f: (v: number) => number) =>
  m && (Object.fromEntries(Object.entries(m).map(([k, v]) => [k, f(v as number)])) as Partial<Record<K, number>>);

/** Aplica o teto do Destino + Dotes num efeito já somado dos dois. */
export function limitarDestinoEDotes(e: Efeito): Efeito {
  const T = TETOS_DE_DESTINO_E_DOTES;
  const out: Efeito = { ...e };
  for (const k of ["xp", "salario", "xpProfissional", "afinidade", "viagem", "vida", "mochila"] as const) {
    const v = acima(e[k], T[k]);
    if (v !== undefined) out[k] = v;
  }
  for (const k of ["preco", "precoGrande"] as const) {
    const v = abaixo(e[k], T[k]);
    if (v !== undefined) out[k] = v;
  }
  const combate = mapa<StatusDeCombate>(e.combate, (v) => Math.min(v, T.combate));
  if (combate) out.combate = combate;
  const gasto = mapa(e.gasto, (v) => Math.max(v, T.gasto));
  if (gasto) out.gasto = gasto;
  const segundosEm = mapa<AlvoDeMinigame>(e.segundosEm, (v) => Math.min(v, T.segundos));
  if (segundosEm) out.segundosEm = segundosEm;
  const perdao = mapa<AlvoDeMinigame>(e.perdao, (v) => Math.min(v, T.perdao));
  if (perdao) out.perdao = perdao;
  return out;
}

/** Destino + Dotes de alguém, já com o teto. */
export const efeitoDeDestinoEDotes = (u: string, agora = Date.now()): Efeito =>
  limitarDestinoEDotes(somarEfeitos(efeitoDoDestinoDe(u), efeitoDosDotesDe(u, agora)));

/** Raça + acessórios limpos (pedido do dono, 27/11/2026) + Destino e Dotes (com o teto deles). */
export function efeitoDe(u: string): Efeito {
  const e = somarEfeitos(efeitoDaRacaQueVale(u), efeitoDosAcessorios(u), efeitoDeDestinoEDotes(u));
  if (e.preco !== undefined && e.preco < DESCONTO_MAXIMO) e.preco = DESCONTO_MAXIMO;
  return e;
}
/** Só o da raça (o guia das raças mostra o traço sem os acessórios). */
export const efeitoDaRacaDe = (u: string): Efeito => efeitoDaRaca(racaPorChave(FICHAS.pegar(u)?.raca));

/** Um efeito multiplicado por `f` (os números; o gasto anda de 1 até o valor dele). */
function escalar(e: Efeito, f: number): Efeito {
  const out: Efeito = {};
  for (const [k, v] of Object.entries(e) as [keyof Efeito, unknown][]) {
    if (typeof v === "number") (out as Record<string, number>)[k] = v * f;
    else if (k === "gasto") out.gasto = Object.fromEntries(Object.entries(v as Record<string, number>).map(([g, x]) => [g, 1 + (x - 1) * f]));
    else if (v && typeof v === "object") (out as Record<string, unknown>)[k] = Object.fromEntries(Object.entries(v as Record<string, number>).map(([g, x]) => [g, x * f]));
  }
  return out;
}
/**
 * O efeito da raça que VALE: a desvantagem some com o Desafiante do Destino e o Livre das Amarras, e pesa a metade com a
 * Facilidade de Adaptação (regra 5 da Integração: vale a melhor, não somam).
 */
export function efeitoDaRacaQueVale(u: string): Efeito {
  const r = racaPorChave(FICHAS.pegar(u)?.raca);
  if (!r) return somarEfeitos();
  const f = temEspecial(u, "anula_desvantagem") ? 0 : temEspecial(u, "desvantagem_metade") ? 0.5 : 1;
  if (f === 1) return efeitoDaRaca(r);
  return somarEfeitos(...r.vantagens.map((t) => t.efeito), escalar(r.desvantagem.efeito, f), { combate: r.combate });
}

/**
 * Segundos e perdões a mais num minigame, pelos alvos que valem nele (o "todos" sempre vale): soma os alvos e aplica o teto
 * (+8 s, +1 perdão). Ex.: a prova de Cálculo é "mental", "analise" e "prova". Só lê `segundosEm`/`perdao`, que vêm só de
 * Destino e Dotes (raça e acessórios continuam no `minigame` de antes).
 */
export function extraDoMinigame(e: Efeito, alvos: readonly AlvoDeMinigame[]): { segundos: number; perdao: number } {
  const todos = new Set<AlvoDeMinigame>(["todos", ...alvos]);
  const soma = (m?: Partial<Record<AlvoDeMinigame, number>>) => [...todos].reduce((s, a) => s + (m?.[a] ?? 0), 0);
  return {
    segundos: Math.min(soma(e.segundosEm), TETOS_DE_DESTINO_E_DOTES.segundos),
    perdao: Math.max(0, Math.min(soma(e.perdao), TETOS_DE_DESTINO_E_DOTES.perdao)),
  };
}
