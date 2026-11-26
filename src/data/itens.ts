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

export type ChaveCategoria = "comida" | "bebidas" | "saude" | "celulares" | "presentes" | "especiais";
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
  { chave: "celulares", nome: "Celulares", emoji: "🔌", resumo: "Liberam o MidaraHub e mais funções, por tier." },
  { chave: "presentes", nome: "Presentes", emoji: "🎊", resumo: "Dar a outro personagem sobe a afinidade de vocês." },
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
  /** Dar de presente sobe a afinidade nisto (relacionamentos, quando existir). */
  afinidade?: number;
  /** Abrir sorteia um item do catálogo (caixa misteriosa). */
  sorteia?: boolean;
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
  ({ id, nome, emoji, categoria, raridade, efeito, ...mecanica });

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
  item("bolo_de_morango", "Bolo de morango", "🍰", "comida", "incomum", "Fome +25; de presente, afinidade +8 (quando os relacionamentos chegarem)", { fome: 25, afinidade: 8, preco: 260 }),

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
  item("celular_basico", "Celular básico", "📱", "celulares", "comum", "Tier I: MidaraChat, MiBank, MidaraJobs e MidaraMap", { tier: 1, preco: 450 }),
  item("celular_popular", "Celular popular", "☎️", "celulares", "comum", "Tier II: + MidaraNews, MidaraGram e MidaraMatch; transferências no MiBank", { tier: 2, preco: 1800 }),
  item("celular_intermediario", "Celular intermediário", "📲", "celulares", "incomum", "Tier III: + MidaraMarket e investimentos; foto nas matérias do jornal", { tier: 3, preco: 4200 }),
  item("celular_top", "Celular top de linha", "📳", "celulares", "raro", "Tier IV: + MidaraHome (moradia), ranking do banco, entrega mais barata", { tier: 4, preco: 12600 }),

  // ---- Presentes (afinidade) ----
  item("carta", "Carta", "💌", "presentes", "comum", "Presente: afinidade +5 (quando os relacionamentos chegarem)", { afinidade: 5, preco: 40 }),
  item("chocolate", "Chocolate", "🍫", "presentes", "comum", "Presente: afinidade +10 (quando os relacionamentos chegarem)", { afinidade: 10, preco: 100 }),
  item("flores", "Buquê de flores", "💐", "presentes", "incomum", "Presente: afinidade +15 (quando os relacionamentos chegarem)", { afinidade: 15, preco: 400 }),
  item("alianca", "Aliança", "💒", "presentes", "lendario", "Pedido de noivado ou casamento (afinidade alta; quando os relacionamentos chegarem)", { preco: 25000 }),
  item("rosa", "Rosa", "🌹", "presentes", "comum", "Presente: afinidade +6 (quando os relacionamentos chegarem)", { afinidade: 6, preco: 120 }),
  item("caixa_de_bombons", "Caixa de bombons", "💝", "presentes", "incomum", "Presente: afinidade +18 (quando os relacionamentos chegarem)", { afinidade: 18, preco: 450 }),
  item("pelucia", "Pelúcia", "🧸", "presentes", "incomum", "Presente: afinidade +20 (quando os relacionamentos chegarem)", { afinidade: 20, preco: 600 }),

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
  item("passe_de_trem", "Passe de trem", "🎫", "especiais", "comum", "Uma viagem de trem para qualquer cidade (gasta 1)", { preco: 300 }),
  item("racao", "Ração", "🦴", "especiais", "comum", "Alimenta o animal de estimação (quando os pets chegarem)", { preco: 150 }),
  item("caixa_misteriosa", "Caixa misteriosa", "🪅", "especiais", "raro", "Abrir: sorteia um item do catálogo (em breve)", { sorteia: true }),
];

const POR_ID = new Map(ITENS.map((x) => [x.id, x]));

export const itemPorId = (id: string | null | undefined): ItemDoCatalogo | null => (id ? POR_ID.get(id) ?? null : null);
export const categoriaPorChave = (c: string | null | undefined): CategoriaDeItem | null => CATEGORIAS_DE_ITEM.find((x) => x.chave === c) ?? null;

/** Dá para CONSUMIR agora (botão Consumir da mochila): muda fome, sede, higiene ou vida, ou cura Doença. */
export const consumivel = (x: ItemDoCatalogo) =>
  x.fome !== undefined || x.sede !== undefined || x.higiene !== undefined || x.vida !== undefined || x.cura === "doenca";
