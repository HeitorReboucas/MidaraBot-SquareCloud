// CATÁLOGO de itens (pedido do dono, 25/11/2026). A equipe só DÁ itens que existem aqui, pelo ID
// (/admin mochila dar): ninguém cria item pelo comando. Item novo = entra nesta lista (com ID único,
// em minúsculas e sem acento) e vai no próximo deploy.
//
// Categorias (cada uma com página própria na mochila e emoji próprio, rp_<categoria>):
//   roupas e acessórios → bônus em Social (carisma) quando usados
//   eletrônicos         → celulares em 3 tiers (cada um libera uma função a mais), e outros aparelhos
//   alimentos           → enchem a fome e evitam o debuff de Fome/Inanição
//   móveis              → funções na casa
//   especiais           → funções e comandos especiais
// Os EFEITOS ficam descritos aqui e passam a valer quando os sistemas deles existirem (Social em uso,
// fome, moradia, celular). Por enquanto a mochila só mostra o efeito.

export type ChaveCategoria = "roupas" | "acessorios" | "eletronicos" | "alimentos" | "moveis" | "especiais";
export type Raridade = "comum" | "incomum" | "raro" | "lendario";

export interface CategoriaDeItem {
  chave: ChaveCategoria;
  nome: string;
  /**
   * Unicode trocado pelo emoji próprio (rp_roupas, rp_acessorios...) em src/data/emojis.ts. Um que NENHUM
   * item usa: o emoji próprio troca o Unicode em todo lugar (o 👕 da categoria viraria a camiseta).
   */
  emoji: string;
  /** O que essa categoria faz (aparece no topo da página dela). */
  resumo: string;
}

export const CATEGORIAS_DE_ITEM: readonly CategoriaDeItem[] = [
  { chave: "roupas", nome: "Roupas", emoji: "👚", resumo: "Vestir dá bônus em Social (carisma)." },
  { chave: "acessorios", nome: "Acessórios", emoji: "📿", resumo: "Usar dá bônus em Social (carisma)." },
  { chave: "eletronicos", nome: "Eletrônicos", emoji: "🔌", resumo: "Celulares liberam o MidaraHub e mais funções, por tier." },
  { chave: "alimentos", nome: "Alimentos", emoji: "🥢", resumo: "Enchem a fome e evitam o debuff de Fome ou Inanição." },
  { chave: "moveis", nome: "Móveis", emoji: "🪞", resumo: "Dão funções novas à sua casa." },
  { chave: "especiais", nome: "Especiais", emoji: "🔮", resumo: "Objetos raros com funções e comandos especiais." },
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
  /** O que o item faz, em uma linha. */
  efeito: string;
  /** Bônus de Social ao usar (roupas e acessórios). */
  social?: number;
  /** Quanto enche a fome, de 0 a 100 (alimentos). */
  fome?: number;
  /** Tier do celular: 1 Hub + Link, 2 + joguinhos, 3 + Midara-Match. */
  tier?: 1 | 2 | 3;
}

const item = (id: string, nome: string, emoji: string, categoria: ChaveCategoria, raridade: Raridade, efeito: string, extra: Partial<ItemDoCatalogo> = {}): ItemDoCatalogo =>
  ({ id, nome, emoji, categoria, raridade, efeito, ...extra });

export const ITENS: readonly ItemDoCatalogo[] = [
  // ---- Roupas (Social) ----
  item("camiseta_basica", "Camiseta básica", "👕", "roupas", "comum", "+1 Social", { social: 1 }),
  item("moletom", "Moletom com capuz", "🧥", "roupas", "comum", "+1 Social", { social: 1 }),
  item("uniforme_escolar", "Uniforme escolar", "👔", "roupas", "comum", "+1 Social (na escola, +2)", { social: 1 }),
  item("tenis_de_corrida", "Tênis de corrida", "👟", "roupas", "comum", "+1 Social", { social: 1 }),
  item("vestido_de_festa", "Vestido de festa", "👗", "roupas", "incomum", "+2 Social", { social: 2 }),
  item("terno_social", "Terno social", "🤵", "roupas", "incomum", "+2 Social", { social: 2 }),
  item("yukata", "Yukata", "👘", "roupas", "incomum", "+2 Social (em festival, +3)", { social: 2 }),
  item("jaqueta_de_couro", "Jaqueta de couro", "🧥", "roupas", "raro", "+3 Social", { social: 3 }),

  // ---- Acessórios (Social) ----
  item("bone", "Boné", "🧢", "acessorios", "comum", "+1 Social", { social: 1 }),
  item("cachecol", "Cachecol", "🧣", "acessorios", "comum", "+1 Social", { social: 1 }),
  item("presilha_de_cabelo", "Presilha de cabelo", "🎀", "acessorios", "comum", "+1 Social", { social: 1 }),
  item("oculos_de_sol", "Óculos de sol", "🕶️", "acessorios", "incomum", "+2 Social", { social: 2 }),
  item("relogio_de_pulso", "Relógio de pulso", "⌚", "acessorios", "incomum", "+2 Social", { social: 2 }),
  item("anel_de_prata", "Anel de prata", "💍", "acessorios", "raro", "+3 Social", { social: 3 }),
  item("bolsa_de_grife", "Bolsa de grife", "👜", "acessorios", "raro", "+3 Social", { social: 3 }),

  // ---- Eletrônicos (celulares por tier) ----
  item("celular_basico", "Celular básico", "📱", "eletronicos", "comum", "Tier 1: MidaraHub (rede social) e Midara-Link (mensagens)", { tier: 1 }),
  item("celular_intermediario", "Celular intermediário", "📱", "eletronicos", "incomum", "Tier 2: tudo do tier 1 e os joguinhos", { tier: 2 }),
  item("celular_top", "Celular top de linha", "📱", "eletronicos", "raro", "Tier 3: tudo do tier 2 e o Midara-Match", { tier: 3 }),
  item("fones_de_ouvido", "Fones de ouvido", "🎧", "eletronicos", "comum", "Ouvir música nas cenas"),
  item("camera_fotografica", "Câmera fotográfica", "📷", "eletronicos", "incomum", "Fotos melhores no MidaraHub"),
  item("console_portatil", "Console portátil", "🎮", "eletronicos", "incomum", "Joguinhos sem precisar do celular tier 2"),
  item("notebook", "Notebook", "💻", "eletronicos", "raro", "Estudar e trabalhar de casa"),

  // ---- Alimentos (fome) ----
  item("cha_verde", "Chá verde", "🍵", "alimentos", "comum", "Fome +5", { fome: 5 }),
  item("suco_de_caixinha", "Suco de caixinha", "🧃", "alimentos", "comum", "Fome +5", { fome: 5 }),
  item("dango", "Dango", "🍡", "alimentos", "comum", "Fome +10", { fome: 10 }),
  item("pao_de_melao", "Pão de melão", "🍞", "alimentos", "comum", "Fome +15", { fome: 15 }),
  item("onigiri", "Onigiri", "🍙", "alimentos", "comum", "Fome +20", { fome: 20 }),
  item("ramen_instantaneo", "Ramen instantâneo", "🍜", "alimentos", "comum", "Fome +35", { fome: 35 }),
  item("bento", "Bentô", "🍱", "alimentos", "incomum", "Fome +50", { fome: 50 }),
  item("sushi_especial", "Sushi especial", "🍣", "alimentos", "raro", "Fome +70", { fome: 70 }),

  // ---- Móveis (casa) ----
  item("planta_de_vaso", "Planta de vaso", "🪴", "moveis", "comum", "Decoração: deixa a casa mais aconchegante"),
  item("luminaria", "Luminária", "💡", "moveis", "comum", "Decoração e cenas de noite"),
  item("cama", "Cama", "🛏️", "moveis", "comum", "Descansar em casa (repõe o sono)"),
  item("escrivaninha", "Escrivaninha", "🪑", "moveis", "incomum", "Estudar em casa"),
  item("sofa", "Sofá", "🛋️", "moveis", "incomum", "Receber visitas na sala"),
  item("televisao", "Televisão", "📺", "moveis", "incomum", "Assistir com quem estiver em casa"),
  item("geladeira", "Geladeira", "🧊", "moveis", "raro", "Guardar comida em casa sem estragar"),

  // ---- Especiais (funções e comandos) ----
  item("chave_de_casa", "Chave de casa", "🔑", "especiais", "incomum", "Abre a sua moradia e deixa convidar gente"),
  item("passe_de_trem", "Passe de trem", "🎫", "especiais", "incomum", "Viagens de trem com desconto"),
  item("diario", "Diário", "📔", "especiais", "comum", "Guardar memórias do personagem"),
  item("omamori", "Omamori", "🧿", "especiais", "raro", "Amuleto de sorte do santuário"),
  item("caixa_misteriosa", "Caixa misteriosa", "🎁", "especiais", "raro", "Abre e dá um item aleatório"),
  item("bilhete_de_loteria", "Bilhete de loteria", "🎟️", "especiais", "lendario", "Concorre ao prêmio do sorteio da cidade"),
];

const POR_ID = new Map(ITENS.map((x) => [x.id, x]));

export const itemPorId = (id: string | null | undefined): ItemDoCatalogo | null => (id ? POR_ID.get(id) ?? null : null);
export const categoriaPorChave = (c: string | null | undefined): CategoriaDeItem | null => CATEGORIAS_DE_ITEM.find((x) => x.chave === c) ?? null;
