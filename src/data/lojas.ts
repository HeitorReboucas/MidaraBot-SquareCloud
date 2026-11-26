// Catálogo das LOJAS (economia, etapa 3; proposta aprovada pelo dono em 25/11/2026). Cada loja é uma
// EMPRESA (src/data/empresas.ts): vende no balcão do canal dela e pelo app MidaraMarket.
//   - Preço: cada loja cobra de 85% a 130% do preço BASE do item (src/data/itens.ts), sorteado com a
//     semente "loja:<empresa>:<item>" (sempre o mesmo). A equipe muda pelo /admin lojas.
//   - Estoque máximo pela raridade (ou o número da loja); o estoque mesmo fica em src/sistemas/lojas.ts.

import { sorteador } from "../ui/banner.ts";
import { itemPorId, type ItemDoCatalogo } from "./itens.ts";

export interface Loja {
  /** ID da empresa (src/data/empresas.ts). */
  empresa: string;
  /** Itens à venda: ID do catálogo e, se quiser, o estoque máximo (senão, pela raridade) e um preço fixo. */
  itens: { id: string; maximo?: number; preco?: number }[];
}

const l = (empresa: string, ...itens: (string | [string, number] | [string, number, number])[]): Loja =>
  ({ empresa, itens: itens.map((x) => (typeof x === "string" ? { id: x } : { id: x[0], maximo: x[1], ...(x[2] ? { preco: x[2] } : {}) })) });

export const LOJAS: readonly Loja[] = [
  // Empresas que já existiam e passam a vender
  l("konbini", "onigiri", "ramen_instantaneo", "bento", "agua", "suco_de_caixinha", "cha_verde", "cafe", "energetico", "chocolate"),
  l("cafeteria", "cafe", "cha_verde"),
  l("casa_de_cha", "cha_verde", "mochi"),
  l("livraria", "carta"),
  l("ramen", "tigela_de_ramen"),
  l("padaria", "croissant", "pao_de_melao"),
  l("sushi", "combinado_de_sushi"),
  l("academia", "agua", "energetico", "shake_de_proteina"),
  // Lojas novas
  l("farmacia", "remedio", "kit_primeiros_socorros", "curativo", "lenco_umedecido", "desodorante", "kit_de_higiene"),
  // Celular básico com preço FIXO de 450: cabe nos M¥ 500 iniciais (sem celular não há emprego).
  l("shopping", ["celular_basico", 10, 450], ["celular_popular", 6], ["celular_intermediario", 4], ["celular_top", 2], ["alianca", 1], "bolsa", "mochila_escolar", "mala_de_viagem", "bicicleta"),
  l("concessionaria", ["carro_compacto", 4], ["carro", 3], ["minivan", 2], ["esportivo_luxo", 1]),
  l("motokaze", ["scooter", 5], ["moto", 4], ["moto_esportiva", 2]),
  l("hangar", ["helicoptero", 1], ["jato", 1]),
  l("mercado", "ingredientes", "lenco_umedecido", "desodorante"),
  l("floricultura", "flores", "rosa"),
  l("chocolateria", "chocolate", "caixa_de_bombons"),
  l("doceria", "mochi", "dango"),
  l("confeitaria", "bolo_de_morango"),
  l("bubble_tea", "bubble_tea"),
  l("lanchonete", "hamburguer", "takoyaki"),
  l("izakaya", "karaage", "sake", "cerveja"),
  l("restaurante", "teishoku", "bento"),
  l("pet_shop", "racao"),
  l("brinquedos", "pelucia"),
];

export const lojaDa = (empresa: string | null | undefined) => LOJAS.find((x) => x.empresa === empresa) ?? null;

/** Estoque máximo padrão pela raridade. */
const MAXIMO_POR_RARIDADE: Record<ItemDoCatalogo["raridade"], number> = { comum: 30, incomum: 15, raro: 5, lendario: 1 };
export const maximoPadrao = (loja: Loja, id: string) =>
  loja.itens.find((x) => x.id === id)?.maximo ?? MAXIMO_POR_RARIDADE[itemPorId(id)?.raridade ?? "comum"];

/** Preço padrão do item NESTA loja: base × (85% a 130%), arredondado de 5 em 5 (mínimo 5). */
export function precoPadrao(empresa: string, id: string): number {
  const fixo = lojaDa(empresa)?.itens.find((x) => x.id === id)?.preco;
  if (fixo) return fixo;
  const base = itemPorId(id)?.preco ?? 0;
  const fator = 0.85 + sorteador(`loja:${empresa}:${id}`)() * 0.45;
  return Math.max(5, Math.round((base * fator) / 5) * 5);
}
