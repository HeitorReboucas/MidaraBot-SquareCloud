// As MECÂNICAS ESPECIAIS de Destino e Dotes (ESPECIAIS_DE_DESTINO em src/data/destinos.ts, ESPECIAIS_DE_DOTE em src/data/dotes.ts):
// o que não é número somado no `efeitoDe` (sequência, golpe de sorte, teto de RP 35...). Cada sistema pergunta aqui se a
// pessoa tem a dela, no lugar em que ela vale. Dote só conta depois da sintonia; o Destino conta a joia da Coroa.

import { colecao } from "../data/banco.ts";
import type { EspecialDeDestino } from "../data/destinos.ts";
import type { EspecialDeDote } from "../data/dotes.ts";
import { especiaisDoDestino } from "./destino.ts";
import { doteValendo, especiaisDosDotes } from "./dotes.ts";

export type Especial = EspecialDeDestino | EspecialDeDote;

/** A pessoa tem essa mecânica agora (Destino ativo, joia ou Dote que já passou da sintonia)? Nunca falha quem chamou. */
export function temEspecial(u: string, chave: Especial, agora = Date.now()): boolean {
  try {
    return especiaisDoDestino(u).has(chave as EspecialDeDestino) || especiaisDosDotes(u, agora).has(chave as EspecialDeDote);
  } catch (e) {
    console.error("Especiais:", e);
    return false;
  }
}

/** O elemento da Afinidade Elemental (se estiver valendo). */
export const elementoDe = (u: string, agora = Date.now()) => doteValendo(u, "afinidade_elemental", agora)?.escolha ?? null;

/** Redução de debuff: vale a MELHOR (regra 5 da Integração, não somam). Devolve quanto cada debuff tira, pela regra mais forte. */
export function debuffAjustado(u: string, valor: number, tipo: "leve" | "pesado" | "ferido" | "cansaco"): number {
  if (valor <= 0) return valor;
  let v = valor;
  const melhor = (n: number) => (v = Math.min(v, n));
  if (temEspecial(u, "debuff_metade")) melhor(Math.floor(valor / 2));
  if (tipo === "leve" && temEspecial(u, "debuff_leve")) melhor(0);
  if (tipo === "pesado" && (temEspecial(u, "debuff_leve") || temEspecial(u, "debuff_pesado_leve"))) melhor(valor - 1);
  if (tipo === "ferido" && temEspecial(u, "sem_ferido")) melhor(0);
  if (tipo === "ferido" && temEspecial(u, "ferido_leve")) melhor(valor - 1);
  if (tipo === "cansaco" && temEspecial(u, "sem_cansaco")) melhor(0);
  return Math.max(0, v);
}

// ---------------- Usos limitados ("1 vez por dia", "1 vez por semana") ----------------

// Coleção da PESSOA (sai no reset). id = `${u}:${chave}`.
const USOS = colecao<{ dia?: string; semana?: string }>("especiais-usos");
const diaDe = (agora: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(agora));
/** A semana (domingo, Brasília), igual às missões. */
const semanaDe = (agora: number) => {
  const local = new Date(agora - 3 * 3_600_000);
  return diaDe(agora - local.getUTCDay() * 86_400_000);
};
/** Ainda dá para usar `chave` hoje? (não gasta) */
export const podeUsarHoje = (u: string, chave: string, agora = Date.now()) => USOS.pegar(`${u}:${chave}`)?.dia !== diaDe(agora);
/** Gasta o uso do dia de `chave`. Devolve false se já tinha usado hoje. */
export function usarHoje(u: string, chave: string, agora = Date.now()): boolean {
  if (!podeUsarHoje(u, chave, agora)) return false;
  USOS.gravar(`${u}:${chave}`, { ...USOS.pegar(`${u}:${chave}`), dia: diaDe(agora) });
  return true;
}
export const podeUsarNaSemana = (u: string, chave: string, agora = Date.now()) => USOS.pegar(`${u}:${chave}`)?.semana !== semanaDe(agora);
/** Gasta o uso da semana de `chave`. Devolve false se já tinha usado nesta semana. */
export function usarNaSemana(u: string, chave: string, agora = Date.now()): boolean {
  if (!podeUsarNaSemana(u, chave, agora)) return false;
  USOS.gravar(`${u}:${chave}`, { ...USOS.pegar(`${u}:${chave}`), semana: semanaDe(agora) });
  return true;
}
/**
 * A Anomalia do Mundo (quebra_regra): 1 vez por semana, uma regra de "uma por dia" pode ser quebrada (um turno a mais pagando
 * 50%, uma entrada de lazer a mais no mesmo lugar ou uma tentativa de entrevista/vestibular a mais). Quem chama só pede quando
 * a regra já barrou; devolve true e gasta a semana se a pessoa tem o especial e ainda não usou.
 */
export const quebrarRegra = (u: string, agora = Date.now()) => temEspecial(u, "quebra_regra", agora) && usarNaSemana(u, "quebra_regra", agora);

/** O teto de mensagens de RP com XP por dia (Livre das Amarras: 35). */
export const TETO_DE_RP_LIVRE = 35;
export const tetoDeRpDe = (u: string, padrao: number) => (temEspecial(u, "teto_rp_35") ? Math.max(padrao, TETO_DE_RP_LIVRE) : padrao);
/** O teto de bônus dos acessórios por atributo (Além dos Limites: +4; Livre das Amarras: +5). */
export const tetoDosAcessoriosDe = (u: string, padrao: number) => (temEspecial(u, "teto_acessorios_5") ? Math.max(padrao, 5) : temEspecial(u, "teto_acessorios_4") ? Math.max(padrao, 4) : padrao);
