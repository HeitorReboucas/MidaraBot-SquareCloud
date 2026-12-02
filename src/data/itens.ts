// CATÁLOGO de itens (pedido do dono, 25/11/2026). Regra do dono: TODO item tem uma função que é uma
// MECÂNICA com código (nada de item enfeite). A equipe só DÁ itens que existem aqui, pelo ID: ninguém
// cria item pelo comando. Item novo = entra nesta lista (ID único, minúsculas, sem acento) com a
// mecânica dele, e vai no próximo deploy.
//
// Categorias (cada uma com página própria na mochila e emoji próprio, rp_<arte>):
//   comida e bebidas → FOME e SEDE (src/sistemas/necessidades.ts): já funcionam (botão Consumir)
//   saúde            → curam Doença e ferimento (vida); higiene
//   celulares        → 3 tiers: cada um libera um sistema a mais (Hub/Link, joguinhos, Match)
//   presentes        → sobem a afinidade com outro personagem (relacionamentos)
//   especiais        → caixa misteriosa, ração do pet, passe de trem
// Vestuário (Social), veículos (patrimônio) e móveis (casa) ficaram para os sistemas deles (dono, 25/11/2026).
// Efeito de sistema que ainda não existe aparece descrito e liga quando o sistema chegar.
//
// EMOJI do item: cada um tem arte própria (rp_<item>, lote 13). O Unicode é só a chave dessa arte: um que
// não tenha outro sentido no bot (o 🎁 é "presente" no /dar, o 💍 é o cargo Rose Gold, o 💊 é a farmácia),
// senão a arte do item apareceria lá também.

import { reajustado } from "./reajuste.ts";

/** Quanto dura um Bilhete 2× ativado (pedido do dono, 30/11/2026: era 24 h, ficou 6 h). src/sistemas/impulsos.ts lê daqui. */
export const HORAS_DO_BILHETE = 6;
import type { Efeito } from "./racas.ts";

export type ChaveCategoria = "comida" | "bebidas" | "saude" | "celulares" | "presentes" | "acessorios" | "especiais";
export type Raridade = "comum" | "incomum" | "raro" | "lendario";

export interface CategoriaDeItem {
  chave: ChaveCategoria;
  nome: string;
  /**
   * Unicode trocado pelo emoji próprio da categoria (src/data/emojis.ts). Um que NENHUM item usa: o
   * emoji próprio troca o Unicode em todo lugar (o da categoria viraria a arte de um item).
   */
  emoji: string;
  /** O que essa categoria faz (aparece no topo da página dela). */
  resumo: string;
}

export const CATEGORIAS_DE_ITEM: readonly CategoriaDeItem[] = [
  { chave: "comida", nome: "Comida", emoji: "🥢", resumo: "Enche a fome. Fome baixa dá debuff; zerada, Inanição." },
  { chave: "bebidas", nome: "Bebidas", emoji: "🫗", resumo: "Mata a sede. Sede baixa dá debuff; zerada, Desidratação." },
  { chave: "saude", nome: "Saúde", emoji: "🩺", resumo: "Cura Doença e ferimentos; cuida da higiene." },
  { chave: "celulares", nome: "Celulares", emoji: "🔌", resumo: "Liberam o MiHub e mais funções, por tier." },
  { chave: "presentes", nome: "Presentes", emoji: "🎊", resumo: "Dar a outro personagem sobe a afinidade de vocês." },
  { chave: "acessorios", nome: "Acessórios", emoji: "🎀", resumo: "Equipe até 3: somam no atributo do estilo em tudo, até passando do potencial. Sujam com o uso: limpe." },
  { chave: "especiais", nome: "Especiais", emoji: "🔮", resumo: "Itens com funções únicas." },
];

export const RARIDADES: Record<Raridade, { nome: string; marca: string }> = {
  comum: { nome: "Comum", marca: "⚪" },
  incomum: { nome: "Incomum", marca: "🟢" },
  raro: { nome: "Raro", marca: "🔵" },
  lendario: { nome: "Lendário", marca: "🟡" },
};

export interface ItemDoCatalogo {
  /** ID fixo (minúsculas, sem acento, `_`): é por ele que a equipe dá o item. */
  id: string;
  nome: string;
  emoji: string;
  categoria: ChaveCategoria;
  raridade: Raridade;
  /** O que o item faz, em uma linha (aparece na mochila). */
  efeito: string;
  // ---- Mecânica (o código usa estes campos) ----
  /** Consumir muda a fome (−100 a 100). */
  fome?: number;
  /** Consumir muda a sede (−100 a 100). */
  sede?: number;
  /** Consumir recupera esta vida (−dano; src/sistemas/necessidades.ts). */
  vida?: number;
  /** Consumir muda a higiene (0 a 100). */
  higiene?: number;
  /** Consumir cura: Doença (necessidades) ou ferimento (recupera a vida do campo `vida`). */
  cura?: "doenca" | "ferimento";
  /** Consumir tira o Cansaço por estas horas (sono, quando existir). */
  semCansacoHoras?: number;
  /** Tier do celular: 1 Hub + Link, 2 + joguinhos, 3 + Midara-Match. */
  tier?: 1 | 2 | 3 | 4;
  /** Dar de presente (pelo /dar) sobe a afinidade entre os dois nisto (src/sistemas/afinidade.ts). */
  afinidade?: number;
  /**
   * Efeito com prazo ao consumir (pedido do dono, 26/11/2026): `xp` = +valor% de XP de RP; `minigame` = +valor segundos em
   * cada rodada dos minigames (ponto, entrevista, prova, cozinha). Um de cada tipo por vez: o mais forte vale.
   */
  buff?: { tipo: "xp" | "minigame"; valor: number; horas: number };
  /**
   * Acessório para equipar (até 3; src/sistemas/acessorios-dados.ts): o ESTILO diz o atributo, o TIER diz o bônus e quanto
   * suja (TIERS_DE_ACESSORIO), a marca vem de MARCAS. O bônus soma no atributo em TUDO e pode passar do potencial.
   */
  acessorio?: { estilo: EstiloDeAcessorio; tier: TierDeAcessorio };
  /** Abrir sorteia um item do catálogo (caixa misteriosa). */
  sorteia?: boolean;
  /** Bilhete do /premium (comprado com Onyra): ⏫ Ativar liga 2× XP ou 2× Mi-Yens por HORAS_DO_BILHETE (src/sistemas/impulsos.ts). */
  impulso?: "xp" | "ienes";
  /** Veículo próprio (viagem): o MODELO (src/sistemas/viagem.ts, MODELOS). Fica no patrimônio, não ocupa a mochila. */
  veiculo?: string;
  /** Bolsa: aumenta o espaço da mochila nisto (só a MAIOR conta; a bolsa não ocupa espaço). */
  espaco?: number;
  /** Bebida alcoólica: as lojas só vendem para personagem com 20 anos ou mais (lei japonesa). */
  alcool?: boolean;
  // ---- Loja (economia, etapa 3) ----
  /** Preço BASE (M¥). Cada loja cobra de 85% a 130% dele (src/data/lojas.ts). Sem preço: não se vende. */
  preco?: number;
}

const item = (id: string, nome: string, emoji: string, categoria: ChaveCategoria, raridade: Raridade, efeito: string, mecanica: Partial<ItemDoCatalogo> = {}): ItemDoCatalogo =>
  ({ id, nome, emoji, categoria, raridade, efeito, ...mecanica, ...(mecanica.preco ? { preco: reajustado(mecanica.preco) } : {}) });

// ---- Acessórios: estilos, tiers e marcas (pedido do dono, 26/11/2026) ----
export type EstiloDeAcessorio = "formal" | "esportivo" | "intelectual" | "trabalho";
export type TierDeAcessorio = 1 | 2 | 3 | 4;
/** bonus no atributo; suja = multiplicador da sujeira (luxo suja bem menos); raridade = estoque das lojas (lendário = 1). */
export const TIERS_DE_ACESSORIO: Record<TierDeAcessorio, { nome: string; marca: string; bonus: number; suja: number; raridade: Raridade }> = {
  1: { nome: "Comum", marca: "☆", bonus: 1, suja: 1.5, raridade: "comum" },
  2: { nome: "De marca", marca: "✦", bonus: 1, suja: 1, raridade: "incomum" },
  3: { nome: "Grife", marca: "❀", bonus: 2, suja: 0.7, raridade: "raro" },
  4: { nome: "Luxo", marca: "♛", bonus: 3, suja: 0.4, raridade: "lendario" },
};
/** A marca de cada estilo em cada tier. */
export const MARCAS: Record<EstiloDeAcessorio, Record<TierDeAcessorio, string>> = {
  formal: { 1: "Hoshizora Basics", 2: "Atelier Sakura", 3: "Maison Hanabi", 4: "Tsukiyo Haute" },
  esportivo: { 1: "Hoshizora Basics", 2: "Kaze Sports", 3: "Raijin Athletics", 4: "Fūjin Élite" },
  intelectual: { 1: "Hoshizora Basics", 2: "Shiori Papeterie", 3: "Hakase & Co.", 4: "Gekkō Atelier" },
  trabalho: { 1: "Hoshizora Basics", 2: "Kōgu Works", 3: "Takumi Pro", 4: "Meijin Kōbō" },
};
const ATRIBUTO_DO_ESTILO: Record<EstiloDeAcessorio, string> = { formal: "Social", esportivo: "Corpo", intelectual: "Mental", trabalho: "Destreza" };

/**
 * Os bônus PEQUENOS de cada acessório limpo, além do atributo (pedido do dono, 27/11/2026): um status de combate e um bônus de
 * vida por ESTILO, crescendo com o tier (☆ Comum, ✦ De marca, ❀ Grife, ♛ Luxo). Somam em tudo pelo `efeitoDe` (tracos.ts).
 */
const PONTOS = [0, 1, 1, 2, 3] as const;
const PCT = [0, 1, 2, 3, 5] as const;
export const EFEITO_DO_ACESSORIO: Record<EstiloDeAcessorio, (t: TierDeAcessorio) => Efeito> = {
  formal: (t) => ({ combate: { iniciativa: PONTOS[t] }, afinidade: PCT[t] }),
  esportivo: (t) => ({ combate: { ataque: PONTOS[t], esquiva: PONTOS[t] - 1 }, gasto: { fome: 1 - PCT[t] / 100, sede: 1 - PCT[t] / 100, energia: 1 - PCT[t] / 100, higiene: 1 - PCT[t] / 100 } }),
  intelectual: (t) => ({ combate: { foco: PONTOS[t] }, xp: PCT[t] }),
  trabalho: (t) => ({ combate: { precisao: PONTOS[t] }, minigame: { corpo: PONTOS[t], destreza: PONTOS[t], mental: PONTOS[t], social: PONTOS[t] } }),
};
const NOME_DO_COMBATE: Record<string, string> = { ataque: "Ataque", defesa: "Defesa", precisao: "Precisão", esquiva: "Esquiva", foco: "Foco", iniciativa: "Iniciativa" };
/** "+1 Iniciativa, +2% afinidade": o texto dos bônus pequenos. */
export function textoDoEfeitoDoAcessorio(estilo: EstiloDeAcessorio, t: TierDeAcessorio): string {
  const e = EFEITO_DO_ACESSORIO[estilo](t);
  const partes = Object.entries(e.combate ?? {}).filter(([, v]) => v).map(([k, v]) => `+${v} ${NOME_DO_COMBATE[k]}`);
  if (e.afinidade) partes.push(`+${e.afinidade}% afinidade`);
  if (e.xp) partes.push(`+${e.xp}% XP de RP`);
  if (e.gasto) partes.push(`corpo gasta ${PCT[t]}% menos`);
  if (e.minigame) partes.push(`+${PONTOS[t]} s nos minigames`);
  return partes.join(", ");
}
const acess = (id: string, nome: string, emoji: string, estilo: EstiloDeAcessorio, tier: TierDeAcessorio, preco: number) => {
  const t = TIERS_DE_ACESSORIO[tier];
  return item(id, nome, emoji, "acessorios", t.raridade, `${t.marca} ${t.nome} ・ ${MARCAS[estilo][tier]}: +${t.bonus} ${ATRIBUTO_DO_ESTILO[estilo]}, ${textoDoEfeitoDoAcessorio(estilo, tier)} enquanto limpo`, { acessorio: { estilo, tier }, preco });
};

export const ITENS: readonly ItemDoCatalogo[] = [
  // ---- Comida (fome) ----
  item("ingredientes", "Ingredientes", "🥕", "comida", "comum", "Fome +5 crus; na 🍳 Cozinha de casa viram refeição caseira", { fome: 5, preco: 100 }),
  // Feitos na 🍳 Cozinha de casa (src/data/comodos.ts, RECEITAS): não se vendem, saem dos Ingredientes.
  item("refeicao_caseira", "Refeição caseira", "🍚", "comida", "comum", "Fome +50 (feita em casa: 2 Ingredientes)", { fome: 50 }),
  item("marmita_caseira", "Marmita caseira", "🥡", "comida", "comum", "Fome +45, Sede +5 (cozinha nível 2: 3 Ingredientes, 2 porções)", { fome: 45, sede: 5 }),
  item("curry_caseiro", "Curry caseiro", "🥘", "comida", "incomum", "Fome +60 (cozinha nível 3: 4 Ingredientes, 3 porções)", { fome: 60 }),
  item("nabe", "Nabe", "🍲", "comida", "incomum", "Fome +55, Sede +15 (cozinha nível 4: 6 Ingredientes, 5 porções para dividir)", { fome: 55, sede: 15 }),
  // Receitas novas (pedido do dono, 26/11/2026): cada uma com um jeito próprio (a sopa mata a sede; as fritas dão vida).
  item("tamagoyaki", "Tamagoyaki", "🥞", "comida", "comum", "Fome +30, Vida +5 (cozinha nível 1: 2 Ingredientes, 2 porções)", { fome: 30, vida: 5 }),
  item("missoshiro", "Missoshiro", "🥣", "comida", "comum", "Fome +15, Sede +35 (cozinha nível 1: 2 Ingredientes, 2 porções)", { fome: 15, sede: 35 }),
  item("gyudon", "Gyudon", "🍖", "comida", "comum", "Fome +55, Vida +5 (cozinha nível 2: 3 Ingredientes, 2 porções)", { fome: 55, vida: 5 }),
  item("legumes_salteados", "Legumes salteados", "🥗", "comida", "comum", "Fome +35, Vida +10 (cozinha nível 2: 3 Ingredientes, 3 porções)", { fome: 35, vida: 10 }),
  item("gyoza", "Gyoza", "🥟", "comida", "incomum", "Fome +40, Sede +5, Vida +5 (cozinha nível 3: 4 Ingredientes, 4 porções)", { fome: 40, sede: 5, vida: 5 }),
  item("tempura", "Tempurá", "🍤", "comida", "incomum", "Fome +50, Vida +10 (cozinha nível 4: 5 Ingredientes, 4 porções)", { fome: 50, vida: 10 }),
  item("onigiri", "Onigiri", "🍙", "comida", "comum", "Fome +20", { fome: 20, preco: 60 }),
  item("ramen_instantaneo", "Ramen instantâneo", "🍥", "comida", "comum", "Fome +35, Sede −10 (salgado)", { fome: 35, sede: -10, preco: 70 }),
  item("bento", "Bentô", "🍱", "comida", "incomum", "Fome +60", { fome: 60, preco: 220 }),
  item("mochi", "Mochi", "🥮", "comida", "comum", "Fome +15", { fome: 15, preco: 80 }),
  item("dango", "Dango", "🍡", "comida", "comum", "Fome +15", { fome: 15, preco: 90 }),
  item("croissant", "Croissant", "🥐", "comida", "comum", "Fome +20", { fome: 20, preco: 90 }),
  item("pao_de_melao", "Pão de melão", "🍞", "comida", "comum", "Fome +20", { fome: 20, preco: 80 }),
  item("takoyaki", "Takoyaki", "🧆", "comida", "comum", "Fome +25", { fome: 25, preco: 150 }),
  item("karaage", "Karaage", "🍗", "comida", "comum", "Fome +30", { fome: 30, preco: 160 }),
  item("hamburguer", "Hambúrguer", "🍔", "comida", "incomum", "Fome +45, Sede −5", { fome: 45, sede: -5, preco: 200 }),
  item("tigela_de_ramen", "Tigela de ramen", "🍜", "comida", "incomum", "Fome +55, Sede +5 (caldo quente)", { fome: 55, sede: 5, preco: 280 }),
  item("teishoku", "Teishoku", "🍛", "comida", "incomum", "Fome +70 (refeição completa)", { fome: 70, preco: 320 }),
  item("combinado_de_sushi", "Combinado de sushi", "🍣", "comida", "incomum", "Fome +65", { fome: 65, preco: 380 }),
  item("bolo_de_morango", "Bolo de morango", "🍰", "comida", "incomum", "Fome +25; de presente, afinidade +8", { fome: 25, afinidade: 8, preco: 260 }),
  // ---- Leva de 26/11/2026 (pedido do dono: 20+ comidas; os efeitos com prazo ficam nos caros) ----
  item("taiyaki", "Taiyaki", "🎏", "comida", "comum", "Fome +20 (peixinho de massa com feijão doce)", { fome: 20, preco: 110 }),
  item("yakisoba", "Yakisoba", "🍝", "comida", "comum", "Fome +45, Sede −5", { fome: 45, sede: -5, preco: 180 }),
  item("okonomiyaki", "Okonomiyaki", "🫓", "comida", "incomum", "Fome +50 (a panqueca de Osaka)", { fome: 50, preco: 240 }),
  item("katsu_sando", "Katsu sando", "🥪", "comida", "incomum", "Fome +35; +2 s nos minigames por 2 h (\"katsu\" = vencer)", { fome: 35, buff: { tipo: "minigame", valor: 2, horas: 2 }, preco: 260 }),
  item("nikuman", "Nikuman", "🫔", "comida", "comum", "Fome +30 (pãozinho de carne no vapor)", { fome: 30, preco: 120 }),
  item("oden", "Oden", "🍢", "comida", "comum", "Fome +35, Sede +10 (caldo quente)", { fome: 35, sede: 10, preco: 160 }),
  item("udon", "Udon", "🫕", "comida", "incomum", "Fome +50, Sede +10", { fome: 50, sede: 10, preco: 260 }),
  item("yakiniku", "Yakiniku", "🥩", "comida", "incomum", "Fome +55, Vida +5 (churrasco na mesa)", { fome: 55, vida: 5, preco: 380 }),
  item("edamame", "Edamame", "🫛", "comida", "comum", "Fome +15", { fome: 15, preco: 90 }),
  item("senbei", "Senbei", "🍘", "comida", "comum", "Fome +10, Sede −5 (biscoito de arroz)", { fome: 10, sede: -5, preco: 50 }),
  item("kare_pan", "Karê pan", "🥯", "comida", "comum", "Fome +30 (pão frito recheado de curry)", { fome: 30, preco: 110 }),
  item("morangos", "Morangos", "🍒", "comida", "comum", "Fome +10, Sede +10, Vida +5", { fome: 10, sede: 10, vida: 5, preco: 120 }),
  item("pessego_branco", "Pêssego branco", "🍐", "comida", "raro", "Fome +10, Sede +15; +5% de XP de RP por 2 h", { fome: 10, sede: 15, buff: { tipo: "xp", valor: 5, horas: 2 }, preco: 400 }),
  item("melao_premium", "Melão premium", "🍈", "comida", "lendario", "Fome +15, Sede +20; +10% de XP de RP por 3 h (o melão de presente do Japão)", { fome: 15, sede: 20, buff: { tipo: "xp", valor: 10, horas: 3 }, afinidade: 15, preco: 1500 }),
  item("sorvete", "Sorvete de casquinha", "🍦", "comida", "comum", "Fome +10, Sede +10", { fome: 10, sede: 10, preco: 100 }),
  item("kakigori", "Kakigōri", "🍧", "comida", "comum", "Sede +25 (raspadinha de gelo)", { sede: 25, preco: 120 }),
  item("pudim", "Pudim", "🍮", "comida", "comum", "Fome +15", { fome: 15, preco: 140 }),
  item("cupcake", "Cupcake", "🧁", "comida", "comum", "Fome +15; de presente, afinidade +6", { fome: 15, afinidade: 6, preco: 160 }),
  item("donut", "Donut", "🍩", "comida", "comum", "Fome +15", { fome: 15, preco: 90 }),
  item("waffle", "Waffle", "🧇", "comida", "comum", "Fome +20", { fome: 20, preco: 160 }),
  item("pizza", "Fatia de pizza", "🍕", "comida", "comum", "Fome +30, Sede −5", { fome: 30, sede: -5, preco: 150 }),
  item("yaki_imo", "Yaki-imo", "🍠", "comida", "comum", "Fome +25, Vida +5 (batata-doce assada)", { fome: 25, vida: 5, preco: 130 }),
  item("unaju", "Unajū", "🐟", "comida", "raro", "Fome +70, Vida +10; +3 s nos minigames por 3 h (enguia: energia para o dia)", { fome: 70, vida: 10, buff: { tipo: "minigame", valor: 3, horas: 3 }, preco: 650 }),
  item("caranguejo", "Caranguejo de Hokkaido", "🦀", "comida", "raro", "Fome +40, Vida +10; +8% de XP de RP por 2 h", { fome: 40, vida: 10, buff: { tipo: "xp", valor: 8, horas: 2 }, preco: 900 }),

  // ---- Bebidas (sede) ----
  item("agua", "Água", "💧", "bebidas", "comum", "Sede +40", { sede: 40, preco: 30 }),
  item("suco_de_caixinha", "Suco de caixinha", "🧃", "bebidas", "comum", "Sede +25, Fome +5", { sede: 25, fome: 5, preco: 50 }),
  item("cha_verde", "Chá verde", "🍵", "bebidas", "comum", "Sede +20", { sede: 20, preco: 60 }),
  item("cafe", "Café", "🧉", "bebidas", "comum", "Sede +15, tira o Cansaço por 4 h", { sede: 15, semCansacoHoras: 4, preco: 80 }),
  item("energetico", "Energético", "⚡", "bebidas", "incomum", "Sede +10, tira o Cansaço por 8 h", { sede: 10, semCansacoHoras: 8, preco: 150 }),
  item("bubble_tea", "Bubble tea", "🧋", "bebidas", "comum", "Sede +30, Fome +5", { sede: 30, fome: 5, preco: 120 }),
  item("shake_de_proteina", "Shake de proteína", "🥤", "bebidas", "comum", "Sede +25, Fome +15", { sede: 25, fome: 15, preco: 140 }),
  item("cerveja", "Cerveja", "🍺", "bebidas", "comum", "Sede +20 (só 20 anos ou mais)", { sede: 20, alcool: true, preco: 120 }),
  item("sake", "Sake", "🍶", "bebidas", "incomum", "Sede +10 (só 20 anos ou mais)", { sede: 10, alcool: true, preco: 180 }),
  // ---- Leva de 26/11/2026 (pedido do dono: 20+ bebidas) ----
  item("ramune", "Ramune", "🫧", "bebidas", "comum", "Sede +30 (refrigerante da bolinha)", { sede: 30, preco: 90 }),
  item("calpis", "Calpis", "🥛", "bebidas", "comum", "Sede +30, Fome +5", { sede: 30, fome: 5, preco: 100 }),
  item("mugicha", "Mugicha", "🫖", "bebidas", "comum", "Sede +35 (chá de cevada gelado)", { sede: 35, preco: 60 }),
  item("matcha_latte", "Matcha latte", "🌿", "bebidas", "incomum", "Sede +25, Fome +5; +2 s nos minigames por 2 h (foco)", { sede: 25, fome: 5, buff: { tipo: "minigame", valor: 2, horas: 2 }, preco: 280 }),
  item("leite_com_mel", "Leite com mel", "🍯", "bebidas", "comum", "Sede +20, Vida +5", { sede: 20, vida: 5, preco: 120 }),
  item("suco_de_laranja", "Suco de laranja", "🫙", "bebidas", "comum", "Sede +30, Vida +5", { sede: 30, vida: 5, preco: 90 }),
  item("suco_de_maca", "Suco de maçã", "🍎", "bebidas", "comum", "Sede +30", { sede: 30, preco: 80 }),
  item("agua_de_coco", "Água de coco", "🥥", "bebidas", "comum", "Sede +45", { sede: 45, preco: 120 }),
  item("limonada", "Limonada", "🍋", "bebidas", "comum", "Sede +35", { sede: 35, preco: 100 }),
  item("milkshake", "Milkshake", "🍨", "bebidas", "comum", "Sede +20, Fome +15", { sede: 20, fome: 15, preco: 150 }),
  item("refrigerante", "Refrigerante em lata", "🥫", "bebidas", "comum", "Sede +25", { sede: 25, preco: 80 }),
  item("iogurte_de_beber", "Iogurte de beber", "🍼", "bebidas", "comum", "Sede +20, Vida +5", { sede: 20, vida: 5, preco: 90 }),
  item("cha_de_jasmim", "Chá de jasmim", "🌼", "bebidas", "comum", "Sede +25", { sede: 25, preco: 120 }),
  item("sakura_latte", "Sakura latte", "💮", "bebidas", "incomum", "Sede +25, Fome +5; +5% de XP de RP por 2 h (da primavera)", { sede: 25, fome: 5, buff: { tipo: "xp", valor: 5, horas: 2 }, preco: 320 }),
  item("highball", "Highball", "🥂", "bebidas", "comum", "Sede +15 (só 20 anos ou mais)", { sede: 15, alcool: true, preco: 220 }),
  item("umeshu", "Umeshu", "🍸", "bebidas", "incomum", "Sede +15 (licor de ameixa; só 20 anos ou mais)", { sede: 15, alcool: true, preco: 250 }),
  item("champanhe", "Champanhe", "🍾", "bebidas", "raro", "Sede +10; de presente, afinidade +20 (só 20 anos ou mais)", { sede: 10, alcool: true, afinidade: 20, preco: 1800 }),
  item("chuhai", "Chūhai", "🍹", "bebidas", "comum", "Sede +20 (só 20 anos ou mais)", { sede: 20, alcool: true, preco: 180 }),
  item("isotonico", "Isotônico", "🧊", "bebidas", "comum", "Sede +40, Vida +5 (repõe depois do treino)", { sede: 40, vida: 5, preco: 130 }),
  item("energetico_duplo", "Energético duplo", "🔋", "bebidas", "incomum", "Sede +10, tira o Cansaço por 12 h", { sede: 10, semCansacoHoras: 12, preco: 320 }),
  item("sopa_de_milho", "Sopa de milho em lata", "🌽", "bebidas", "comum", "Sede +15, Fome +15 (quentinha, da máquina)", { sede: 15, fome: 15, preco: 100 }),
  item("cafe_coado", "Café coado especial", "☕", "bebidas", "incomum", "Sede +15, tira o Cansaço por 6 h; +2 s nos minigames por 2 h", { sede: 15, semCansacoHoras: 6, buff: { tipo: "minigame", valor: 2, horas: 2 }, preco: 300 }),

  // ---- Saúde ----
  item("remedio", "Remédio", "💉", "saude", "incomum", "Cura a Doença (de fome, sede ou higiene zeradas por muito tempo)", { cura: "doenca", preco: 350 }),
  item("kit_primeiros_socorros", "Kit de primeiros socorros", "⛑️", "saude", "raro", "Vida +50 (trata ferimento e acorda quem está inconsciente)", { cura: "ferimento", vida: 50, preco: 900 }),
  item("curativo", "Curativo", "🩹", "saude", "comum", "Vida +15 (ferimento leve)", { cura: "ferimento", vida: 15, preco: 120 }),
  // Higiene (pedido do dono, 26/11/2026): o banho de verdade é descansar (casa, hotel, dormitório); estes quebram o galho.
  item("lenco_umedecido", "Lenço umedecido", "🧻", "saude", "comum", "Higiene +20 (um banho rápido de emergência)", { higiene: 20, preco: 60 }),
  item("desodorante", "Desodorante", "🧴", "saude", "comum", "Higiene +35", { higiene: 35, preco: 140 }),
  item("kit_de_higiene", "Kit de higiene", "🪥", "saude", "incomum", "Higiene +60 (escova, sabonete e toalhinha para levar)", { higiene: 60, preco: 300 }),

  // ---- Celulares (acesso aos sistemas) ----
  // 4 tiers (pedido do dono, 25/11/2026): o Popular entrou entre o básico e o intermediário.
  item("celular_basico", "Celular Hoshi", "📱", "celulares", "comum", "Tier I: MiChat, MiBank, MiJobs e MiMap", { tier: 1, preco: 450 }),
  item("celular_popular", "Celular Tsuki", "☎️", "celulares", "comum", "Tier II: + MiNews, MiGram e MiMatch; transferências no MiBank", { tier: 2, preco: 1800 }),
  item("celular_intermediario", "Celular Taiyo", "📲", "celulares", "incomum", "Tier III: + MiMarket e investimentos; foto nas matérias do jornal", { tier: 3, preco: 4200 }),
  item("celular_top", "Celular Ginga", "📳", "celulares", "raro", "Tier IV: + MiHome (moradia), ranking do banco, entrega mais barata", { tier: 4, preco: 12600 }),

  // ---- Acessórios (pedido do dono, 26/11/2026): 3 espaços; tier = bônus, sujeira e estoque; do comum ao luxo ----
  // 👔 Formal (Social)
  acess("laco_de_cetim", "Laço de cetim", "🪢", "formal", 1, 220),
  acess("broche_de_fita", "Broche de fita", "🎗️", "formal", 1, 260),
  acess("gravata_de_seda", "Gravata de seda", "👔", "formal", 2, 1_400),
  acess("chapeu_de_aba", "Chapéu de aba", "👒", "formal", 2, 1_600),
  acess("anel_de_prata", "Anel de prata", "💠", "formal", 3, 7_500),
  acess("relogio_social", "Relógio social", "🕰️", "formal", 3, 11_000),
  acess("colar_de_perolas", "Colar de pérolas Tsukiyo", "🦪", "formal", 4, 65_000),
  // 🏃 Esportivo (Corpo)
  acess("faixa_de_cabeca", "Faixa de cabeça", "🎽", "esportivo", 1, 200),
  acess("bone_esportivo", "Boné esportivo", "🧢", "esportivo", 1, 280),
  acess("munhequeira", "Munhequeira", "🤾", "esportivo", 2, 1_300),
  acess("oculos_esportivos", "Óculos esportivos", "🕶️", "esportivo", 2, 1_800),
  acess("relogio_de_corrida", "Relógio de corrida", "⏲️", "esportivo", 3, 9_000),
  acess("fones_esportivos", "Fones esportivos", "🎧", "esportivo", 3, 7_000),
  acess("pulseira_de_titanio", "Pulseira de titânio Fūjin", "🎖️", "esportivo", 4, 58_000),
  // 👓 Intelectual (Mental)
  acess("broche_de_estrela", "Broche de estrela", "✴️", "intelectual", 1, 220),
  acess("oculos_de_leitura", "Óculos de leitura", "👓", "intelectual", 1, 320),
  acess("broche_de_coruja", "Broche de coruja", "🦉", "intelectual", 2, 1_500),
  acess("oculos_de_armacao_fina", "Óculos de armação fina", "🤓", "intelectual", 2, 1_700),
  acess("monoculo_de_cristal", "Monóculo de cristal", "🧐", "intelectual", 3, 8_500),
  acess("pingente_de_ampulheta", "Pingente de ampulheta", "⌛", "intelectual", 3, 6_500),
  acess("oculos_de_ouro", "Óculos de ouro Gekkō", "🌝", "intelectual", 4, 62_000),
  // 🛠️ Trabalho (Destreza)
  acess("presilha_de_cabelo", "Presilha de cabelo", "🪮", "trabalho", 1, 180),
  acess("oculos_de_protecao", "Óculos de proteção", "🥽", "trabalho", 1, 300),
  acess("luvas_de_precisao", "Luvas de precisão", "🧤", "trabalho", 2, 1_400),
  acess("bandana_de_trabalho", "Bandana de trabalho", "🧣", "trabalho", 2, 1_100),
  acess("lupa_de_joalheiro", "Lupa de joalheiro", "🔭", "trabalho", 3, 7_000),
  acess("relogio_de_bolso", "Relógio de bolso", "🕓", "trabalho", 3, 8_000),
  acess("anel_de_artesao", "Anel de artesão Meijin", "🔷", "trabalho", 4, 55_000),
  // ---- Presentes (afinidade) ----
  item("carta", "Carta", "💌", "presentes", "comum", "Presente: afinidade +5", { afinidade: 5, preco: 40 }),
  item("chocolate", "Chocolate", "🍫", "presentes", "comum", "Presente: afinidade +10", { afinidade: 10, preco: 100 }),
  item("flores", "Buquê de flores", "💐", "presentes", "incomum", "Presente: afinidade +15", { afinidade: 15, preco: 400 }),
  item("alianca", "Aliança", "💒", "presentes", "lendario", "Pedido de noivado ou casamento (afinidade alta)", { preco: 25000 }),
  item("rosa", "Rosa", "🌹", "presentes", "comum", "Presente: afinidade +6", { afinidade: 6, preco: 120 }),
  item("caixa_de_bombons", "Caixa de bombons", "💝", "presentes", "incomum", "Presente: afinidade +18", { afinidade: 18, preco: 450 }),
  item("pelucia", "Pelúcia", "🧸", "presentes", "incomum", "Presente: afinidade +20", { afinidade: 20, preco: 600 }),
  // ---- Leva de 26/11/2026 (pedido do dono: 15+ presentes; afinidade pelo /dar, src/sistemas/afinidade.ts) ----
  item("cartao_postal", "Cartão-postal", "🗾", "presentes", "comum", "Presente: afinidade +4", { afinidade: 4, preco: 60 }),
  item("marcador_de_livro", "Marcador de livro", "🔖", "presentes", "comum", "Presente: afinidade +5", { afinidade: 5, preco: 80 }),
  item("grou_de_papel", "Grou de papel", "🕊️", "presentes", "comum", "Presente: afinidade +8 (origami de boa sorte)", { afinidade: 8, preco: 120 }),
  item("caixa_de_balas", "Caixa de balas", "🍬", "presentes", "comum", "Presente: afinidade +7", { afinidade: 7, preco: 150 }),
  item("chaveiro", "Chaveiro fofo", "🗝️", "presentes", "comum", "Presente: afinidade +6", { afinidade: 6, preco: 150 }),
  item("suculenta", "Vaso de suculenta", "🪴", "presentes", "comum", "Presente: afinidade +8", { afinidade: 8, preco: 200 }),
  item("tulipas", "Buquê de tulipas", "🌷", "presentes", "comum", "Presente: afinidade +10", { afinidade: 10, preco: 280 }),
  item("leque", "Leque", "🪭", "presentes", "incomum", "Presente: afinidade +9", { afinidade: 9, preco: 280 }),
  item("omamori", "Omamori", "🧿", "presentes", "incomum", "Presente: afinidade +10 (amuleto do templo)", { afinidade: 10, preco: 300 }),
  item("furin", "Fūrin", "🎐", "presentes", "incomum", "Presente: afinidade +11 (sininho de vento)", { afinidade: 11, preco: 350 }),
  item("girassois", "Buquê de girassóis", "🏵️", "presentes", "incomum", "Presente: afinidade +12", { afinidade: 12, preco: 350 }),
  item("ingressos_de_cinema", "Ingressos de cinema", "🎞️", "presentes", "incomum", "Presente: afinidade +14 (um par)", { afinidade: 14, preco: 400 }),
  item("livro_de_poesia", "Livro de poesia", "📖", "presentes", "incomum", "Presente: afinidade +12", { afinidade: 12, preco: 450 }),
  item("perfume", "Perfume de lavanda", "🪷", "presentes", "raro", "Presente: afinidade +16", { afinidade: 16, preco: 900 }),
  item("pelucia_gigante", "Pelúcia gigante", "🐻", "presentes", "raro", "Presente: afinidade +30", { afinidade: 30, preco: 2200 }),
  item("colar", "Colar delicado", "📿", "presentes", "raro", "Presente: afinidade +20", { afinidade: 20, preco: 2500 }),
  item("relogio", "Relógio de pulso", "⌚", "presentes", "raro", "Presente: afinidade +25", { afinidade: 25, preco: 6000 }),

  // ---- Especiais ----
  // Bolsas (pedido do dono, 25/11/2026): aumentam o espaço da mochila, mas pouco; só a maior conta.
  item("bolsa", "Bolsa", "👜", "especiais", "comum", "Espaço da mochila +4 (só a maior bolsa conta)", { espaco: 4, preco: 300 }),
  item("mochila_escolar", "Mochila escolar", "👝", "especiais", "incomum", "Espaço da mochila +8 (só a maior bolsa conta)", { espaco: 8, preco: 900 }),
  item("mala_de_viagem", "Mala de viagem", "🧳", "especiais", "raro", "Espaço da mochila +12 (só a maior bolsa conta)", { espaco: 12, preco: 2500 }),
  // Veículos (viagem, 25/11/2026): viajar sem passagem; moto e carro levam passageiros e gastam combustível.
  // Os modelos (pedido do dono): velocidade, consumo e lugares em src/sistemas/viagem.ts (MODELOS).
  item("bicicleta", "Bicicleta", "🚲", "especiais", "comum", "Viaja de graça entre cidades perto (25 min)", { veiculo: "bicicleta", preco: 1050 }),
  item("scooter", "Scooter", "🛵", "especiais", "incomum", "Moto econômica: mais lenta, gasta pouco, leva 1; não vai a Sapporo", { veiculo: "scooter", preco: 4200 }),
  item("moto", "Moto urbana", "🏍️", "especiais", "raro", "Moto para qualquer cidade: leva 1, velocidade e consumo normais", { veiculo: "moto", preco: 10500 }),
  item("moto_esportiva", "Moto esportiva", "🛞", "especiais", "raro", "A mais rápida das motos (−30% no tempo), gasta mais, leva 1", { veiculo: "moto_esportiva", preco: 24500 }),
  item("carro_compacto", "Carro compacto", "🚙", "especiais", "raro", "Carro econômico: leva 3, um pouco mais lento, gasta menos", { veiculo: "carro_compacto", preco: 28000 }),
  item("carro", "Sedã", "🚗", "especiais", "raro", "Carro para qualquer cidade: leva 4, velocidade e consumo normais", { veiculo: "carro", preco: 49000 }),
  item("minivan", "Minivan", "🚐", "especiais", "raro", "Leva 6 passageiros; mais lenta e gasta mais", { veiculo: "minivan", preco: 63000 }),
  item("esportivo_luxo", "Esportivo de luxo", "🏎️", "especiais", "lendario", "O mais rápido da estrada (−40% no tempo), gasta o dobro, leva 2", { veiculo: "esportivo_luxo", preco: 175000 }),
  item("helicoptero", "Helicóptero", "🚁", "especiais", "lendario", "Chega NA HORA em qualquer cidade, leva 3; manutenção de M¥ 3.000 por semana", { veiculo: "helicoptero", preco: 560000 }),
  item("jato", "Jato particular", "🛩️", "especiais", "lendario", "Chega NA HORA em qualquer cidade, leva 8; manutenção de M¥ 8.000 por semana", { veiculo: "jato", preco: 1400000 }),
  item("passe_de_trem", "Passe de trem", "🚃", "especiais", "comum", "Uma viagem de trem para qualquer cidade (gasta 1)", { preco: 300 }),
  item("racao", "Ração", "🦴", "especiais", "comum", "Alimenta o animal de estimação (quando os pets chegarem)", { preco: 150 }),
  // Bilhetes do /premium (pedido do dono, 27/11/2026): só se compram com Onyra; ficam na mochila até a pessoa ativar.
  item("impulso_xp", "Bilhete 2× XP", "🆙", "especiais", "lendario", `⏫ Ativar: por ${HORAS_DO_BILHETE} h, o XP de cada mensagem de RP e o das missões resgatadas vale o dobro (o limite de mensagens por dia continua). Ativar outro com um ligado soma +${HORAS_DO_BILHETE} h`, { impulso: "xp" }),
  item("impulso_ienes", "Bilhete 2× Ganhos", "💹", "especiais", "lendario", `⏫ Ativar: por ${HORAS_DO_BILHETE} h, o salário de cada turno e os Mi-Yens das missões resgatadas valem o dobro (o extra sai da reserva do MiBank). Ativar outro com um ligado soma +${HORAS_DO_BILHETE} h`, { impulso: "ienes" }),
  item("caixa_misteriosa", "Caixa misteriosa", "🪅", "especiais", "raro", "Abrir: sorteia um item do catálogo (em breve)", { sorteia: true }),
  // ---- 🗡️ Equipamento de luta (combate, fase 5; os números em src/data/equipamento.ts; equipar pelo /combate) ----
  item("faca_tatica", "Faca tática", "rp:eqp_faca_tatica", "especiais", "comum", "☆ Arma: 1 PA, base 5, vizinho; 30% de Sangrando", { preco: 400 }),
  item("bastao_de_beisebol", "Bastão de beisebol", "rp:eqp_bastao_de_beisebol", "especiais", "comum", "☆ Arma: 2 PA, base 9, vizinho", { preco: 480 }),
  item("bo", "Bō (bastão longo)", "rp:eqp_bo", "especiais", "incomum", "✦ Arma: 2 PA, base 8, alcance 2", { preco: 800 }),
  item("bokken", "Bokken", "rp:eqp_bokken", "especiais", "incomum", "✦ Arma: 2 PA, base 9; +1 no acerto com Karatê", { preco: 960 }),
  item("katana", "Katana", "rp:eqp_katana", "especiais", "raro", "❀ Arma: 2 PA, base 13, vizinho", { preco: 12_000 }),
  item("katana_lendaria", "Katana lendária", "rp:eqp_katana_lendaria", "especiais", "lendario", "♛ Arma: 2 PA, base 14, vizinho; 80 de durabilidade", { preco: 40_000 }),
  item("soco_ingles", "Soco inglês", "rp:eqp_soco_ingles", "especiais", "comum", "☆ Arma: +2 de dano nos socos (ataque básico e técnicas de soco)", { preco: 600 }),
  item("pistola", "Pistola", "rp:eqp_pistola", "especiais", "incomum", "✦ Arma de fogo: 2 PA, dano 12 fixo, alcance 8; 1 bala por tiro; licença", { preco: 6_000 }),
  item("espingarda", "Espingarda", "rp:eqp_espingarda", "especiais", "incomum", "✦ Arma de fogo: 2 PA, dano 18 fixo (−1 por casa além de 1), alcance 3; licença", { preco: 9_600 }),
  item("escudo_de_choque", "Escudo de choque", "rp:eqp_escudo_de_choque", "especiais", "incomum", "✦ Secundária: bloquear dá +2 Defesa; atacar com a arma custa +1 PA", { preco: 1_600 }),
  item("amuleto_do_templo", "Amuleto do templo", "rp:eqp_amuleto_do_templo", "especiais", "incomum", "✦ Secundária: −2 no dano de magia recebido", { preco: 2_400 }),
  item("jaqueta_reforcada", "Jaqueta reforçada", "rp:eqp_jaqueta_reforcada", "especiais", "comum", "☆ Armadura leve: −1 no dano físico recebido", { preco: 1_200 }),
  item("colete_balistico", "Colete balístico", "rp:eqp_colete_balistico", "especiais", "incomum", "✦ Armadura: −2 no dano físico, −4 contra tiro; −1 Esquiva", { preco: 4_800 }),
  item("protecao_de_luta", "Proteção de luta", "rp:eqp_protecao_de_luta", "especiais", "incomum", "✦ Armadura: −2 no dano físico; −1 Esquiva", { preco: 1_600 }),
  item("municao", "Munição (10 balas)", "🔩", "especiais", "comum", "Caixa de 10 balas para pistola e espingarda (gasta na luta)", { preco: 160 }),
];

const POR_ID = new Map(ITENS.map((x) => [x.id, x]));

export const itemPorId = (id: string | null | undefined): ItemDoCatalogo | null => (id ? POR_ID.get(id) ?? null : null);
export const categoriaPorChave = (c: string | null | undefined): CategoriaDeItem | null => CATEGORIAS_DE_ITEM.find((x) => x.chave === c) ?? null;

/** Dá para CONSUMIR agora (botão Consumir da mochila): muda fome, sede, higiene ou vida, ou cura Doença. */
export const consumivel = (x: ItemDoCatalogo) =>
  x.fome !== undefined || x.sede !== undefined || x.higiene !== undefined || x.vida !== undefined || x.cura === "doenca" || !!x.buff;
