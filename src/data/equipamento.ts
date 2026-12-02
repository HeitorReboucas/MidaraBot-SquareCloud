// 🗡️ Os números do EQUIPAMENTO de luta (docs/combate/regras-do-combate.md §6; aprovado em 02/12/2026; preços aprovados pelo dono em 02/12/2026).
// Cada peça é um item do catálogo (src/data/itens.ts, categoria Especiais, campo `equipamento`) e mora na mochila; equipar só
// aponta para ela. As regras ficam em src/sistemas/equipamento.ts; o uso na luta, no motor (luta.ts).

import type { TierDeAcessorio } from "./itens.ts";

export type EspacoDeEquipamento = "arma" | "secundaria" | "armadura";
export const ESPACOS: Record<EspacoDeEquipamento, { nome: string; emoji: string }> = {
  arma: { nome: "Arma principal", emoji: "rp:eqp_katana" },
  secundaria: { nome: "Secundária ou escudo", emoji: "rp:eqp_escudo_de_choque" },
  armadura: { nome: "Armadura", emoji: "rp:eqp_colete_balistico" },
};

/** Tier: durabilidade e o que soma na base (☆ +0, ✦ +0, ❀ +1, ♛ +2). */
export const TIERS_DE_EQUIPAMENTO: Record<TierDeAcessorio, { durabilidade: number; base: number }> = {
  1: { durabilidade: 30, base: 0 }, 2: { durabilidade: 45, base: 0 }, 3: { durabilidade: 60, base: 1 }, 4: { durabilidade: 80, base: 2 },
};

export interface Equipamento {
  espaco: EspacoDeEquipamento;
  tier: TierDeAcessorio;
  /** Arma: PA do ataque, base (antes do tier), alcance em casas. */
  pa?: number;
  base?: number;
  alcance?: number;
  /** Arma de fogo: dano FIXO (sem o Ataque), 1 bala por tiro, licença. */
  tiro?: boolean;
  /** Espingarda: −1 de base por casa além de 1. */
  perdePorCasa?: number;
  /** Faca: chance de Sangrando (com CD). */
  sangra?: number;
  /** Bokken: +1 no acerto para quem tem Karatê de principal. */
  karate?: number;
  /** Soco inglês: soma nos socos (ataque básico e as técnicas de soco); não é ataque próprio. */
  soco?: number;
  /** Bastão de beisebol: +2 contra objetos (quando objetos virarem alvo). */
  objetos?: number;
  /** Redução de dano: físico, contra tiro e contra magia. */
  reducao?: { fisico?: number; tiro?: number; magia?: number };
  /** Penalidade na Esquiva. */
  esquiva?: number;
  /** Escudo de choque: bloquear dá +2 Defesa; atacar com a arma principal custa +1 PA. */
  choque?: number;
  /** Só com licença (comprar na Delegacia; usar sem ela arrisca apreensão). */
  licenca?: boolean;
}

/** Por id do item do catálogo. */
export const EQUIPAMENTOS: Record<string, Equipamento> = {
  faca_tatica: { espaco: "arma", tier: 1, pa: 1, base: 5, alcance: 1, sangra: 0.3 },
  bastao_de_beisebol: { espaco: "arma", tier: 1, pa: 2, base: 9, alcance: 1, objetos: 2 },
  bo: { espaco: "arma", tier: 2, pa: 2, base: 8, alcance: 2 },
  bokken: { espaco: "arma", tier: 2, pa: 2, base: 9, alcance: 1, karate: 1 },
  katana: { espaco: "arma", tier: 3, pa: 2, base: 12, alcance: 1 },
  katana_lendaria: { espaco: "arma", tier: 4, pa: 2, base: 12, alcance: 1 },
  soco_ingles: { espaco: "arma", tier: 1, soco: 2 },
  pistola: { espaco: "arma", tier: 2, pa: 2, base: 12, alcance: 8, tiro: true, licenca: true },
  espingarda: { espaco: "arma", tier: 2, pa: 2, base: 18, alcance: 3, tiro: true, perdePorCasa: 1, licenca: true },
  escudo_de_choque: { espaco: "secundaria", tier: 2, choque: 2 },
  amuleto_do_templo: { espaco: "secundaria", tier: 2, reducao: { magia: 2 } },
  jaqueta_reforcada: { espaco: "armadura", tier: 1, reducao: { fisico: 1 } },
  colete_balistico: { espaco: "armadura", tier: 2, reducao: { fisico: 2, tiro: 4 }, esquiva: -1 },
  protecao_de_luta: { espaco: "armadura", tier: 2, reducao: { fisico: 2 }, esquiva: -1 },
};
export const durabilidadeDe = (id: string) => TIERS_DE_EQUIPAMENTO[EQUIPAMENTOS[id]!.tier].durabilidade;
export const baseDaArma = (id: string) => (EQUIPAMENTOS[id]!.base ?? 0) + TIERS_DE_EQUIPAMENTO[EQUIPAMENTOS[id]!.tier].base;
/** As técnicas que são soco (o soco inglês soma nelas e no ataque básico). */
export const TECNICAS_DE_SOCO: ReadonlySet<string> = new Set(["jab", "direto", "gancho", "seiken", "ground_and_pound"]);

/** Munição: cada item é uma caixa de 10 balas. */
export const MUNICAO = "municao";
export const BALAS_POR_CAIXA = 10;
/** Conserto: 1% do preço do item por ponto (70% para o caixa da loja, 30% à reserva, como a venda). */
export const CONSERTO_POR_PONTO = 0.01;

/** 🪪 Licença de arma (🚓 Delegacia de Namba): a prova (minigame da delegacia, Bom+) e a taxa; vale 30 dias. */
export const LICENCA = { preco: 3_000, dias: 30, cidade: "osaka", empresa: "delegacia" } as const;
/** Arma de fogo sem licença numa luta: 30% de apreensão (a arma some, sem licença por 30 dias). */
export const APREENSAO = { chance: 0.3, dias: 30 } as const;
/** O que a Delegacia vende a quem tem licença. */
export const DA_DELEGACIA = ["pistola", "colete_balistico", MUNICAO] as const;

/** 🕶️ Mercado ilegal: escondido no Distrito de Shinsekai (Osaka); acha quem faz RP lá. Preço × 1,8, estoque 1-2 por dia. */
export const MERCADO_ILEGAL = {
  canal: "osaka_distrito-shinsekai", cidade: "osaka", fator: 1.8, estoque: [1, 2] as const,
  itens: ["soco_ingles", "pistola", "espingarda", "colete_balistico", MUNICAO, "faca_tatica"],
} as const;
