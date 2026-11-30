// ACESSÓRIOS equipados (pedido do dono, 26/11/2026): 3 espaços, só acessórios. Os dados e as contas que os outros
// sistemas usam (o corpo suja, o minigame pega o bônus); equipar, tirar, limpar e as telas ficam em acessorios.ts.
//
//   - Cada acessório tem um ESTILO (o atributo: 👔 Formal = Social, 🏃 Esportivo = Corpo, 👓 Intelectual = Mental,
//     🛠️ Trabalho = Destreza) e um TIER (☆ Comum +1, ✦ De marca +1, ❀ Grife +2, ♛ Luxo +3; TIERS_DE_ACESSORIO em itens.ts).
//     O bônus soma no atributo em TUDO (requisitos de vaga, minigames, vida e espaço pelo Corpo...: `atributoDe`) e PODE
//     passar do potencial (pedido do dono, 26/11/2026). Soma do mesmo atributo: no máximo +3.
//   - SUJEIRA de 0 a 100: sobe com a atividade (o mesmo esforço que gasta o corpo), vezes o `suja` do tier (o comum suja
//     1,5×, o luxo 0,4×). Sujo (70+): o bônus some até limpar.

import { colecao } from "../data/banco.ts";
import { EFEITO_DO_ACESSORIO, TIERS_DE_ACESSORIO, itemPorId, type EstiloDeAcessorio } from "../data/itens.ts";
import { somarEfeitos, type ChaveAtributo, type Efeito } from "../data/racas.ts";
import { FICHAS } from "./ficha/dados.ts";
import { temEspecial, tetoDosAcessoriosDe } from "./especiais.ts";

export type Estilo = EstiloDeAcessorio;
export const ESTILOS: Record<Estilo, { nome: string; emoji: string; atributo: ChaveAtributo; onde: string }> = {
  formal: { nome: "Formal", emoji: "👔", atributo: "social", onde: "entrevistas, vagas e trabalhos de Social" },
  esportivo: { nome: "Esportivo", emoji: "🏃", atributo: "corpo", onde: "vida, espaço da mochila e trabalhos de Corpo" },
  intelectual: { nome: "Intelectual", emoji: "👓", atributo: "mental", onde: "provas, vagas e trabalhos de Mental" },
  trabalho: { nome: "Trabalho", emoji: "🛠️", atributo: "destreza", onde: "cozinha, vagas e trabalhos de Destreza" },
};

export const ESPACOS = 3;
export const SUJO = 70;
export const BONUS_MAXIMO = 3;
/** Sujeira por ponto de esforço (× o `suja` do tier): um dia comum (RP + um turno, ~500 de esforço) suja ~25 no De marca. */
export const SUJEIRA_POR_ESFORCO = 0.05;

/** `espacos`: ids do catálogo (null = vazio). `sujeira`: por id (shortcut: duas peças iguais dividem a sujeira; separar se um dia houver item único por instância). */
/** `conjuntos`: até 3 combinações salvas (ids nos espaços), trocadas com um clique. */
export interface Acessorios { espacos: (string | null)[]; sujeira: Record<string, number>; conjuntos?: ((string | null)[] | null)[] }
export const ACESSORIOS = colecao<Acessorios>("acessorios");
export const acessoriosDe = (u: string): Acessorios => {
  const a = ACESSORIOS.pegar(u);
  return { espacos: [...(a?.espacos ?? []), null, null, null].slice(0, ESPACOS), sujeira: a?.sujeira ?? {}, conjuntos: a?.conjuntos ?? [] };
};
export const equipados = (u: string) => acessoriosDe(u).espacos.filter((x): x is string => !!x);
export const sujeiraDe = (a: Acessorios, id: string) => a.sujeira[id] ?? 0;
export const estaSujo = (a: Acessorios, id: string) => sujeiraDe(a, id) >= SUJO;

/**
 * O bônus dos acessórios limpos no atributo (no máximo +3; pode passar do potencial). Destino (30/11/2026): o teto sobe com o
 * Além dos Limites (+4) e o Livre das Amarras (+5), e a Alma de um Rei dá +1 Social que vale como acessório (divide o teto).
 */
export function bonusDeAcessorios(u: string, atributo: ChaveAtributo): number {
  const a = acessoriosDe(u);
  const soma = equipados(u).reduce((s, id) => {
    const x = itemPorId(id)?.acessorio;
    return x && ESTILOS[x.estilo].atributo === atributo && !estaSujo(a, id) ? s + TIERS_DE_ACESSORIO[x.tier].bonus : s;
  }, 0) + (atributo === "social" && temEspecial(u, "social_que_vale") ? SOCIAL_DO_REI : 0);
  // Só pergunta o teto do Destino quando passa do de todos (barato para quem não tem).
  return soma <= BONUS_MAXIMO ? soma : Math.min(soma, tetoDosAcessoriosDe(u, BONUS_MAXIMO));
}
/** Alma de um Rei: +1 Social que vale. */
export const SOCIAL_DO_REI = 1;

/** Os bônus pequenos dos acessórios LIMPOS (combate, afinidade, XP, gasto, minigame), somados. */
export function efeitoDosAcessorios(u: string): Efeito {
  const a = acessoriosDe(u);
  return somarEfeitos(...equipados(u).flatMap((id) => {
    const x = itemPorId(id)?.acessorio;
    return x && !estaSujo(a, id) ? [EFEITO_DO_ACESSORIO[x.estilo](x.tier)] : [];
  }));
}

/** O atributo que VALE agora: o da ficha + os acessórios limpos. Use em tudo que lê atributo (menos subir ponto). */
export const atributoDe = (u: string, atributo: ChaveAtributo, base?: number): number =>
  (base ?? FICHAS.pegar(u)?.atributos?.[atributo] ?? 1) + bonusDeAcessorios(u, atributo);

/** A atividade suja o que está equipado (chamado junto do gasto do corpo). */
export function sujarAcessorios(u: string, esforco: number): void {
  const ids = equipados(u);
  if (!ids.length || esforco <= 0) return;
  const a = acessoriosDe(u);
  const sujeira = { ...a.sujeira };
  for (const id of ids) {
    const tier = itemPorId(id)?.acessorio?.tier ?? 1;
    sujeira[id] = Math.min(100, Math.round(((sujeira[id] ?? 0) + esforco * SUJEIRA_POR_ESFORCO * TIERS_DE_ACESSORIO[tier].suja) * 10) / 10);
  }
  ACESSORIOS.gravar(u, { ...a, sujeira });
}

const NOME_DO_ATRIBUTO: Record<ChaveAtributo, string> = { corpo: "Corpo", destreza: "Destreza", mental: "Mental", social: "Social" };
/** A linha do /perfil: o bônus que vale agora e quantos estão sujos (null sem nada equipado). */
export function textoDosAcessorios(u: string): string | null {
  const ids = equipados(u);
  if (!ids.length) return null;
  const a = acessoriosDe(u);
  const bonus = (Object.keys(NOME_DO_ATRIBUTO) as ChaveAtributo[]).map((k) => [k, bonusDeAcessorios(u, k)] as const).filter(([, b]) => b);
  const sujos = ids.filter((id) => estaSujo(a, id)).length;
  return `🎀 **Acessórios** ${ids.map((id) => itemPorId(id)?.emoji ?? "🎀").join(" ")} ・ ${bonus.length ? bonus.map(([k, b]) => `+${b} ${NOME_DO_ATRIBUTO[k]}`).join(" ・ ") : "sem bônus agora"}${sujos ? `\n-# ⚠️ ${sujos} sujo(s): limpe para o bônus voltar.` : ""}`;
}
