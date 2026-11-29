// MAPAS DOS CANAIS (pedido do dono, 29/11/2026; PROTÓTIPO: só o 🌸 Parque das Cerejeiras, para o dono ver antes dos outros).
// Cada canal de RP tem o SEU chão pintado (Codex, `assets/mapas/<canal>/chao.webp`, 1600 × 960 = 20 × 12 casas), uma arte só:
// a hora tinge por código. O que fica em cima do chão são OBJETOS do catálogo, iguais em todos os mapas
// (`assets/mapas/objetos/<sprite>.png`, lote 57); os destrutíveis têm a versão quebrada, trocada no lugar.
// Os personagens entram como token com a aparência da ficha.

/** O que a casa do CHÃO é (o que está pintado nele). */
export type Terreno = "livre" | "bloqueia" | "agua" | "dificil";

export interface ObjetoDoMapa {
  nome: string;
  emoji: string;
  /** Arquivo em assets/mapas/objetos/ (sem .png). */
  sprite: string;
  /** A versão quebrada (só os destrutíveis). */
  quebrado?: string;
  /** Pontos de vida (só os destrutíveis). */
  vida?: number;
  /** Ninguém passa pela casa (quebrado, o destrutível vira terreno difícil: entulho). */
  bloqueia: boolean;
  /** Quanto protege quem está atrás. */
  cobertura: "nenhuma" | "meia" | "total";
  /** Altura do desenho em casas (a base ocupa uma casa; o alto passa por cima da casa de trás). */
  altura: number;
  /** Largura máxima do desenho em casas. */
  largura?: number;
  /** Luz que acende ao anoitecer (raio em casas). Quebrado, apaga. */
  luz?: { raio: number; cor: string };
}

export const OBJETOS = {
  banco: { nome: "Banco", emoji: "🪑", sprite: "obj_banco", quebrado: "obj_banco_quebrado", vida: 20, bloqueia: true, cobertura: "meia", altura: 0.95, largura: 1.2 },
  poste: { nome: "Poste", emoji: "💡", sprite: "obj_poste", bloqueia: true, cobertura: "nenhuma", altura: 2.1, largura: 0.8, luz: { raio: 2.8, cor: "#FFD98A" } },
  lanterna: { nome: "Lanterna de pedra", emoji: "🏮", sprite: "obj_lanterna_pedra", quebrado: "obj_lanterna_pedra_quebrada", vida: 40, bloqueia: true, cobertura: "meia", altura: 1.3, largura: 0.9, luz: { raio: 1.7, cor: "#FFB877" } },
  lixeira: { nome: "Lixeira", emoji: "🗑️", sprite: "obj_lixeira", quebrado: "obj_lixeira_amassada", vida: 10, bloqueia: true, cobertura: "meia", altura: 0.9, largura: 0.85 },
  maquina: { nome: "Máquina de bebidas", emoji: "🥤", sprite: "obj_maquina_bebidas", quebrado: "obj_maquina_bebidas_quebrada", vida: 60, bloqueia: true, cobertura: "total", altura: 1.75, largura: 1.05, luz: { raio: 1.6, cor: "#D9FFF1" } },
  arbusto: { nome: "Arbusto", emoji: "🌳", sprite: "obj_arbusto", quebrado: "obj_arbusto_cortado", vida: 15, bloqueia: true, cobertura: "meia", altura: 1.05, largura: 1.15 },
  piquenique: { nome: "Mesa de piquenique", emoji: "🧺", sprite: "obj_piquenique", quebrado: "obj_piquenique_quebrada", vida: 30, bloqueia: true, cobertura: "meia", altura: 1.1, largura: 2 },
} satisfies Record<string, ObjetoDoMapa>;
export type ChaveDoObjeto = keyof typeof OBJETOS;

/** Letras da planta: as do chão e as dos objetos (o objeto fica em cima de chão livre). */
const TERRENO_DA_LETRA: Record<string, Terreno> = { ".": "livre", "=": "livre", "#": "bloqueia", "~": "agua", ",": "dificil" };
const OBJETO_DA_LETRA: Record<string, ChaveDoObjeto> = { b: "banco", p: "poste", l: "lanterna", x: "lixeira", m: "maquina", a: "arbusto", t: "piquenique" };

export interface MapaDoCanal {
  /** Nome do canal (chave do lugar em cidades.ts). */
  canal: string;
  nome: string;
  emoji: string;
  /** Interior: a hora quase não muda a luz (o lugar tem lâmpada). */
  interior: boolean;
  /** Os objetos já estão PINTADOS no chão (`chao.webp`), e `chao_quebrado.webp` é a mesma cena com os destrutíveis
   *  quebrados: o código não cola figurinha, só traz da versão quebrada a área do objeto que quebrou (pedido do dono,
   *  29/11/2026: figurinha colada fica "ctrl c ctrl v"). A planta continua dizendo onde está cada objeto. */
  pintado?: boolean;
  /** Na cena pintada, onde está a lâmpada de cada objeto com luz (casa → px na arte de 1600 × 960): `cabeca` brilha e
   *  `pe` é o centro da poça no chão. Sem isso, o centro da casa e a altura do objeto. */
  luzes?: Readonly<Record<string, { cabeca: readonly [number, number]; pe: readonly [number, number] }>>;
  /** 12 linhas de 20 letras: . livre ・ = ponte (livre) ・ # bloqueia (árvore, parede) ・ ~ água ・ , difícil (areia, mato)
   *  ・ objetos: b banco, p poste, l lanterna de pedra, x lixeira, m máquina de bebidas, a arbusto, t mesa de piquenique. */
  planta: readonly string[];
}

export const COLUNAS = 20;
export const LINHAS = 12;

export const MAPAS: Record<string, MapaDoCanal> = {
  "parque-das-cerejeiras": {
    canal: "parque-das-cerejeiras",
    nome: "Parque das Cerejeiras",
    emoji: "🌸",
    interior: false,
    pintado: true,
    luzes: {
      G6: { cabeca: [557, 345], pe: [557, 478] },
      Q4: { cabeca: [1325, 205], pe: [1325, 338] },
      D11: { cabeca: [312, 742], pe: [300, 868] },
      F3: { cabeca: [472, 205], pe: [472, 246] },
      F6: { cabeca: [437, 455], pe: [437, 502] },
      E11: { cabeca: [395, 800], pe: [395, 895] },
    },
    // Marcada pela pintura (lote 57b): copas em cima e à direita (a trilha sai por baixo delas em T5), as duas metades do
    // lago com a ponte no meio, as pernas do balanço, a caixa de areia e os objetos pintados (a outra metade de um banco
    // ou da mesa de piquenique é # ao lado: quebrado, o ferro continua lá). Lote 57c: a máquina saiu do meio do gramado para a
    // entrada (E11) e a mesa de piquenique entrou no lugar dela.
    planta: [
      "####################",
      ".#...#...#..#...#.##",
      ".~~~~l..a.........##",
      "~~~~~b#.......a.p..#",
      ".===.........b#.....",
      "~~~~.lp............#",
      ".~~~.............x.#",
      ".a......#bx........#",
      "...........#..#....#",
      "........t#.#..#,,,.#",
      "...pm..........,,,.#",
      "...................#",
    ],
  },
};

/** "A1" ... "T12". */
export const nomeDaCasa = (col: number, lin: number) => `${String.fromCharCode(65 + col)}${lin + 1}`;

export interface CasaDoMapa { col: number; lin: number; terreno: Terreno; objeto: ChaveDoObjeto | null }

/** A planta em casas (o teste confere que toda planta tem 12 × 20 e só letras conhecidas). */
export function casasDo(m: MapaDoCanal): CasaDoMapa[] {
  const casas: CasaDoMapa[] = [];
  m.planta.forEach((linha, lin) => [...linha].forEach((c, col) => {
    const objeto = OBJETO_DA_LETRA[c] ?? null;
    casas.push({ col, lin, terreno: objeto ? "livre" : (TERRENO_DA_LETRA[c] ?? "livre"), objeto });
  }));
  return casas;
}

export const letraConhecida = (c: string) => c in TERRENO_DA_LETRA || c in OBJETO_DA_LETRA;
