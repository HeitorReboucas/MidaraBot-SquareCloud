// Catálogo das LOJAS (economia, etapa 3; proposta aprovada pelo dono em 25/11/2026). Cada loja é uma
// EMPRESA (src/data/empresas.ts): vende no balcão do canal dela e pelo app MiMarket.
//   - Preço: cada loja cobra de 85% a 130% do preço BASE do item (src/data/itens.ts), sorteado com a
//     semente "loja:<empresa>:<item>" (sempre o mesmo). A equipe muda pelo /admin lojas.
//   - Estoque máximo pela raridade (ou o número da loja); o estoque mesmo fica em src/sistemas/lojas.ts.

import { sorteador } from "../ui/banner.ts";
import { itemPorId, type ItemDoCatalogo } from "./itens.ts";
import { reajustado } from "./reajuste.ts";

export interface Loja {
  /** ID da empresa (src/data/empresas.ts). */
  empresa: string;
  /** Itens à venda: ID do catálogo e, se quiser, o estoque máximo (senão, pela raridade) e um preço fixo. */
  itens: { id: string; maximo?: number; preco?: number }[];
}

const l = (empresa: string, ...itens: (string | [string, number] | [string, number, number])[]): Loja =>
  ({ empresa, itens: itens.map((x) => (typeof x === "string" ? { id: x } : { id: x[0], maximo: x[1], ...(x[2] ? { preco: reajustado(x[2]) } : {}) })) });

export const LOJAS: readonly Loja[] = [
  // Empresas que já existiam e passam a vender
  l("konbini", "onigiri", "ramen_instantaneo", "bento", "agua", "suco_de_caixinha", "cha_verde", "cafe", "energetico", "chocolate",
    "katsu_sando", "nikuman", "oden", "senbei", "sorvete", "ramune", "calpis", "refrigerante", "iogurte_de_beber", "sopa_de_milho"),
  l("cafeteria", "cafe", "cha_verde", "waffle", "cafe_coado", "sakura_latte", "matcha_latte"),
  l("casa_de_cha", "cha_verde", "mochi", "mugicha", "cha_de_jasmim", "matcha_latte"),
  l("livraria", "carta", "cartao_postal", "marcador_de_livro", "grou_de_papel", "livro_de_poesia", "broche_de_estrela", "broche_de_coruja", "oculos_de_armacao_fina", "monoculo_de_cristal", "pingente_de_ampulheta"),
  l("ramen", "tigela_de_ramen", "udon", "edamame"),
  l("padaria", "croissant", "pao_de_melao", "kare_pan", "donut"),
  l("sushi", "combinado_de_sushi", ["caranguejo", 4], ["unaju", 5]),
  l("academia", "agua", "energetico", "shake_de_proteina", "isotonico", "energetico_duplo", "agua_de_coco", "faixa_de_cabeca", "munhequeira", "oculos_esportivos", "relogio_de_corrida", "fones_esportivos",
    "bo", "bokken", "protecao_de_luta", "escudo_de_choque"),
  // Lojas novas
  l("farmacia", "remedio", "kit_primeiros_socorros", "curativo", "lenco_umedecido", "desodorante", "kit_de_higiene"),
  // Celular Hoshi com preço FIXO (450 + o reajuste de 25%): cabe nos M¥ 1.000 iniciais (sem celular não há emprego).
  l("shopping", ["celular_basico", 10, 450], ["celular_popular", 6], ["celular_intermediario", 4], ["celular_top", 2], ["alianca", 1], "bolsa", "mochila_escolar", "mala_de_viagem", "bicicleta",
    "faca_tatica", "bastao_de_beisebol", "jaqueta_reforcada", "amuleto_do_templo",
    "leque", "omamori", "furin", "perfume", "colar", "relogio", "ingressos_de_cinema", "laco_de_cetim", "bone_esportivo", "oculos_de_leitura"),
  l("concessionaria", ["carro_compacto", 4], ["carro", 3], ["minivan", 2], ["esportivo_luxo", 1]),
  l("motokaze", ["scooter", 5], ["moto", 4], ["moto_esportiva", 2]),
  l("hangar", ["helicoptero", 1], ["jato", 1]),
  l("mercado", "ingredientes", "lenco_umedecido", "desodorante", "morangos", ["pessego_branco", 6], ["melao_premium", 2], "yaki_imo", "suco_de_laranja", "suco_de_maca", "mugicha"),
  l("floricultura", "flores", "rosa", "tulipas", "girassois", "suculenta"),
  l("chocolateria", "chocolate", "caixa_de_bombons"),
  l("doceria", "mochi", "dango", "taiyaki", "kakigori", "caixa_de_balas"),
  l("confeitaria", "bolo_de_morango", "pudim", "cupcake"),
  l("bubble_tea", "bubble_tea", "milkshake", "limonada", "leite_com_mel"),
  l("lanchonete", "hamburguer", "takoyaki", "yakisoba", "okonomiyaki", "pizza", "refrigerante", "limonada"),
  l("izakaya", "karaage", "sake", "cerveja", "yakiniku", "edamame", "highball", "umeshu", "chuhai"),
  l("restaurante", "teishoku", "bento", "unaju", "yakiniku", ["champanhe", 3]),
  l("pet_shop", "racao"),
  l("brinquedos", "pelucia", "chaveiro", ["pelucia_gigante", 3]),
  // Acessórios (pedido do dono, 26/11/2026): do comum (Shopping) às grifes; o luxo só na Galeria, 1 de cada.
  l("boutique", "broche_de_fita", "gravata_de_seda", "chapeu_de_aba", "oculos_de_armacao_fina", "oculos_esportivos", "anel_de_prata", "relogio_social"),
  l("games", "presilha_de_cabelo", "oculos_de_protecao", "luvas_de_precisao", "bandana_de_trabalho", "fones_esportivos", "lupa_de_joalheiro", "relogio_de_bolso"),
  l("galeria", "colar_de_perolas", "pulseira_de_titanio", "oculos_de_ouro", "anel_de_artesao", ["anel_de_prata", 2], ["relogio_social", 2], ["monoculo_de_cristal", 2], ["relogio_de_corrida", 2], ["relogio_de_bolso", 2], ["katana", 2], ["katana_lendaria", 1]),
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
