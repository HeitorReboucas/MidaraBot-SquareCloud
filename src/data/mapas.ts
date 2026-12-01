// MAPAS DOS CANAIS (pedido do dono, 29/11/2026). Cada canal de RP tem a SUA cena pintada pelo Codex (`assets/mapas/<canal>/
// chao.webp`, 1600 × 960 = 20 × 12 casas) com os objetos DENTRO da pintura (figurinha colada por código o dono recusou: "ctrl c
// ctrl v"), e a mesma cena editada com os destrutíveis quebrados (`chao_quebrado.webp`). Uma arte só: a hora tinge por código.
// A planta diz o que cada casa é e onde está cada objeto; os personagens entram como token com a aparência da ficha.
// Moradia de jogador (tópico, canal ou fórum privado) fica sem mapa por enquanto (pedido do dono).

/** O que a casa do CHÃO é (o que está pintado nele). */
export type Terreno = "livre" | "bloqueia" | "agua" | "dificil";

export interface ObjetoDoMapa {
  nome: string;
  emoji: string;
  /** Pontos de vida: só os destrutíveis têm (quebrado, vira entulho = terreno difícil). */
  vida?: number;
  /** Ninguém passa pela casa. */
  bloqueia: boolean;
  /** Quanto protege quem está atrás. */
  cobertura: "nenhuma" | "meia" | "total";
  /** Altura do objeto em casas (onde a lâmpada fica, quando não marcada na arte, e o bloco de mapa sem arte). */
  altura: number;
  /** Largura em casas. */
  largura?: number;
  /** Luz que acende ao anoitecer (raio em casas). Quebrado, apaga. */
  luz?: { raio: number; cor: string };
}

export const OBJETOS = {
  banco: { nome: "Banco", emoji: "🪑", vida: 20, bloqueia: true, cobertura: "meia", altura: 0.95, largura: 1.2 },
  poste: { nome: "Poste", emoji: "💡", bloqueia: true, cobertura: "nenhuma", altura: 2.1, largura: 0.8, luz: { raio: 2.8, cor: "#FFD98A" } },
  lanterna: { nome: "Lanterna de pedra", emoji: "🏮", vida: 40, bloqueia: true, cobertura: "meia", altura: 1.3, largura: 0.9, luz: { raio: 1.7, cor: "#FFB877" } },
  lixeira: { nome: "Lixeira", emoji: "🗑️", vida: 10, bloqueia: true, cobertura: "meia", altura: 0.9, largura: 0.85 },
  maquina: { nome: "Máquina de bebidas", emoji: "🥤", vida: 60, bloqueia: true, cobertura: "total", altura: 1.75, largura: 1.05, luz: { raio: 1.6, cor: "#D9FFF1" } },
  arbusto: { nome: "Arbusto", emoji: "🌳", vida: 15, bloqueia: true, cobertura: "meia", altura: 1.05, largura: 1.15 },
  piquenique: { nome: "Mesa de piquenique", emoji: "🧺", vida: 30, bloqueia: true, cobertura: "meia", altura: 1.1, largura: 2 },
  prateleira: { nome: "Prateleira", emoji: "🗄️", vida: 40, bloqueia: true, cobertura: "total", altura: 1.4 },
  geladeira: { nome: "Geladeira", emoji: "🧊", vida: 50, bloqueia: true, cobertura: "total", altura: 1.6 },
  mesa: { nome: "Mesa", emoji: "🪵", vida: 20, bloqueia: true, cobertura: "meia", altura: 0.9 },
  cadeira: { nome: "Cadeira", emoji: "🪑", vida: 5, bloqueia: false, cobertura: "nenhuma", altura: 0.8 },
  bicicleta: { nome: "Bicicleta", emoji: "🚲", vida: 10, bloqueia: true, cobertura: "nenhuma", altura: 0.9 },
  vaso: { nome: "Vaso", emoji: "🪴", vida: 8, bloqueia: true, cobertura: "meia", altura: 0.9 },
  guardasol: { nome: "Guarda-sol", emoji: "⛱️", vida: 10, bloqueia: false, cobertura: "nenhuma", altura: 1.6 },
  barraca: { nome: "Barraca", emoji: "🍧", vida: 40, bloqueia: true, cobertura: "total", altura: 1.5 },
  lavadora: { nome: "Máquina de lavar", emoji: "🧺", vida: 50, bloqueia: true, cobertura: "total", altura: 1.2 },
  carro: { nome: "Carro", emoji: "🚗", vida: 80, bloqueia: true, cobertura: "total", altura: 1.2, largura: 2 },
  carteira: { nome: "Carteira", emoji: "🪑", vida: 15, bloqueia: false, cobertura: "meia", altura: 0.9 },
  mesaBaixa: { nome: "Mesa", emoji: "🪵", vida: 20, bloqueia: false, cobertura: "meia", altura: 0.9 },
  obstaculo: { nome: "Obstáculo baixo", emoji: "🚧", vida: 8, bloqueia: false, cobertura: "nenhuma", altura: 0.7 },
  objeto: { nome: "Objeto", emoji: "📦", vida: 15, bloqueia: true, cobertura: "meia", altura: 1 },
} satisfies Record<string, ObjetoDoMapa>;
export type ChaveDoObjeto = keyof typeof OBJETOS;
/** O objeto pelo tipo largo (com os campos opcionais), para ler largura e luz sem estreitar. */
export const objetoDe = (k: ChaveDoObjeto): ObjetoDoMapa => OBJETOS[k];

/** Letras da planta: as do chão e as dos objetos (o objeto fica em cima de chão livre). */
const TERRENO_DA_LETRA: Record<string, Terreno> = { ".": "livre", "=": "livre", "#": "bloqueia", "~": "agua", ",": "dificil" };
const OBJETO_DA_LETRA: Record<string, ChaveDoObjeto> = {
  b: "banco", p: "poste", l: "lanterna", x: "lixeira", m: "maquina", a: "arbusto", t: "piquenique", e: "prateleira",
  g: "geladeira", d: "mesa", c: "cadeira", k: "bicicleta", v: "vaso", u: "guardasol", s: "barraca", w: "lavadora",
  r: "carro", o: "objeto", q: "carteira", y: "mesaBaixa", h: "obstaculo",
};

export interface MapaDoCanal {
  /** Nome do canal (chave do lugar em cidades.ts). */
  canal: string;
  nome: string;
  emoji: string;
  /** Interior: a hora quase não muda a luz (o lugar tem lâmpada). */
  interior: boolean;
  /** Num interior, as casas do LADO DE FORA que aparecem (calçada, rua): 12 textos de 20, `x` = fora (pedido do dono, 30/11/2026:
   *  à noite só o lado de fora escurece, o salão continua claro). */
  fora?: readonly string[];
  /** Os objetos já estão PINTADOS no chão (`chao.webp`), e `chao_quebrado.webp` é a mesma cena com os destrutíveis
   *  quebrados: o código não cola figurinha, só traz da versão quebrada a área do objeto que quebrou (pedido do dono,
   *  29/11/2026: figurinha colada fica "ctrl c ctrl v"). A planta continua dizendo onde está cada objeto. */
  pintado?: boolean;
  /** Na cena pintada, onde está a lâmpada de cada objeto com luz (casa → px na arte de 1600 × 960): `cabeca` brilha e
   *  `pe` é o centro da poça no chão. Sem isso, o centro da casa e a altura do objeto. */
  luzes?: Readonly<Record<string, { cabeca: readonly [number, number]; pe: readonly [number, number] }>>;
  /** 12 linhas de 20 letras: . livre ・ = ponte (livre) ・ # bloqueia (árvore, parede) ・ ~ água ・ , difícil (areia, mato)
   *  ・ objetos: as letras de OBJETO_DA_LETRA (b banco, p poste, e prateleira, g geladeira, k bicicleta, u guarda-sol...). */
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
      ".....#......#...#.##",
      ".~~~~l.Aa.....AA..##",
      ",~~~~bB.......aAp..#",
      ".===.........bB.....",
      "~~~~.lp............#",
      ".~~~............Xx.#",
      ".a......Bbx........#",
      "........TT.#..#....#",
      "........tT.#..#,,,.#",
      "...pmM.........,,,.#",
      "...................#",
    ],
  },
  "konbini-24h": {
    canal: "konbini-24h",
    nome: "Konbini 24h",
    emoji: "🏪",
    interior: true,
    pintado: true,
    // Lote 58: geladeiras no fundo (só as duas que racham na arte quebram: F3 e M3), 3 corredores de prateleira (o centro de
    // cada um é o objeto, o resto é #), revistas e caixa eletrônico à esquerda, balcão em L à direita com oden, frango e a
    // cafeteira (Q3), a vitrine com a porta automática (J e K) e a calçada com banco, 2 lixeiras e 2 bicicletas.
    fora: [
      "x..................x",
      "x...................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "#####G######G#######",
      "#####g######g###o..#",
      "##............###...",
      "O##.eE.EEE.EE.#.....",
      "OO#.EE.eEE.eE.#####,",
      "Oo..EE.EEE.EE.#####,",
      "##..EE.EEE.EE.......",
      "#########..#########",
      "#########..#########",
      "##,,,.xx......KkkK##",
      "....................",
    ],
  },
  "praia-de-hanazono": {
    canal: "praia-de-hanazono",
    nome: "Praia de Hanazono",
    emoji: "🏖️",
    interior: false,
    pintado: true,
    luzes: {
      F11: { cabeca: [458, 680], pe: [458, 885] },
      N11: { cabeca: [1053, 680], pe: [1053, 885] },
    },
    // Lote 58: o mar em cima (o píer de madeira em R e S entra nele), pedras à esquerda, a barraca de raspadinha com o
    // isopor (B8), a rede de vôlei no chão da linha 8 (J8 quebra), a cadeira do salva-vidas (O7), 3 guarda-sóis e 2
    // espreguiçadeiras, e embaixo a mureta com a escada (H a L) até o calçadão, com postes, vasos e um banco.
    planta: [
      "~~~~~~~~~~~~~~~~~==~",
      "~~~~~~~~~~~~~~~~~==~",
      "##~#~~~~~~~~~~~~~==~",
      "###..............==.",
      ".....UU....uU....==.",
      ".....u......c.OO....",
      "#S##..........oO.UU.",
      "#s###..#,o,#....cuU.",
      "####.......#........",
      "#######.....########",
      "####vp#.....#pvBb#v#",
      "....................",
    ],
  },
  "ruas-residenciais": {
    canal: "ruas-residenciais",
    nome: "Ruas Residenciais",
    emoji: "🌆",
    interior: false,
    pintado: true,
    // Só a máquina de bebidas acende à noite (rua de bairro sem poste de luz, só os de fiação).
    luzes: { O5: { cabeca: [1137, 300], pe: [1137, 440] } },
    // Lote 58: cruzamento em + (a rua de cima é I a K, a de baixo H a L; a de lado, linhas 7 e 8), as calçadas das linhas 6,
    // os quatro quarteirões com casas, quintais e muros (#), e na frente dos muros: 2 bicicletas, vasos, o espelho convexo
    // (L5), a máquina (O5), a caixa de correio (T4), a cerca viva (C9) e o ponto de lixo com rede (E10). O Jizō não quebra.
    planta: [
      "#####.......########",
      "#####.......########",
      "#####.......########",
      "########...###MM###o",
      "#kKk##v#...o#vm####v",
      ".......#.......#....",
      "....................",
      "....................",
      "##aA###.....########",
      "###Oo##.....########",
      "###OOv#.....########",
      "#####.......########",
    ],
  },
  "estação-de-hanazono": {
    canal: "estação-de-hanazono",
    nome: "Estação de Hanazono",
    emoji: "🚉",
    interior: false,
    pintado: true,
    luzes: {
      C4: { cabeca: [182, 190], pe: [182, 330] },
      R4: { cabeca: [1422, 190], pe: [1422, 330] },
      B11: { cabeca: [133, 680], pe: [133, 840] },
      S11: { cabeca: [1507, 650], pe: [1507, 840] },
      D4: { cabeca: [292, 260], pe: [292, 330] },
    },
    // Lote 58: o mar e a cerca em cima, os trilhos (linha 2, difícil), a plataforma (linhas 3 e 4) com 3 bancos, a
    // máquina (D4) e o quadro de horários (P4), a escada à esquerda (D e E) e o prédio com as catracas no meio (I a K)
    // descendo para a praça: barraca de taiyaki (C7), floreiras, 3 bicicletas, o ponto de ônibus (E10), o relógio (L11),
    // o ponto de táxi à direita e a rua embaixo.
    planta: [
      "####################",
      ",,,,,,,,,,,,,,,,,,,,",
      "....................",
      "..pm.b#..b.#b#.oOp..",
      "##...###...#########",
      "####.###...#########",
      "#SsS..###..#########",
      "vSSS..vv...vvV.kkk.#",
      "#..................#",
      "#..#oO.Vv...vV.....#",
      "#p.........#......p#",
      "##.................#",
    ],
  },
  "lavanderia-bolhas": {
    canal: "lavanderia-bolhas",
    nome: "Lavanderia Bolhas",
    emoji: "🧺",
    interior: true,
    pintado: true,
    // Lote 58: 6 lavadoras no fundo (só H3 e L3 racham na arte), as secadoras empilhadas à direita, a máquina de sabão (D3),
    // a pia e o balcão de dobrar à esquerda, a prateleira de mangá (J5), os 2 carrinhos (F6, O5), a mesa (J7) e as 4
    // cadeiras pastel; a vitrine com a porta (I a L) e a calçada com o vaso e a bicicleta.
    fora: [
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "x...................",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "###o###w###w########",
      "###O...W###W.....###",
      "###..OO##oO##Oo....#",
      "###..oO##OO##OO....#",
      "###....##dD##.#....#",
      "###....##DD##.#....#",
      "###...CccCcCc......#",
      "########....########",
      "########....########",
      "#######......#######",
    ],
  },
  "farmácia-hanazono": {
    canal: "farmácia-hanazono",
    nome: "Farmácia Hanazono",
    emoji: "💊",
    interior: true,
    pintado: true,
    // Lote 58: o balcão de remédios e a cabine de consulta no fundo, prateleiras nas paredes, a mesa de testes com o espelho
    // (C6), 3 corredores (F6, J6, M6), o caixa à direita, o medidor de pressão (S7), o cesto de cestinhas (B9), a vitrine
    // com a porta (I a K) e o carrinho de promoção na calçada (N12).
    fora: [
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xx..........xx....xx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "##############.,,###",
      "##...EE.EE..EE.....#",
      "#OO..EE.EE..ee..####",
      "#Oo..ee.ee..ee..####",
      "#OO..ee.ee..EE....o#",
      "#....EE.EE..EE...,O#",
      "#o..................",
      "#O######...#########",
      "########...#OO######",
      "#...........Oo######",
    ],
  },
  "prefeitura-de-hanazono": {
    canal: "prefeitura-de-hanazono",
    nome: "Prefeitura de Hanazono",
    emoji: "🏢",
    interior: true,
    pintado: true,
    luzes: {
      D11: { cabeca: [252, 775], pe: [252, 850] },
      Q11: { cabeca: [1272, 775], pe: [1272, 850] },
    },
    // Lote 58: os 4 guichês no fundo, o mural (B5) e o porta-folhetos (B7) à esquerda, a máquina de senha (E6), 6 bancos de
    // espera (H e L, linhas 6 a 8), o bebedouro (R4) e o vaso (S4), a mesa de formulários (Q6) com 2 cadeiras, o cantinho
    // infantil, a porta (I a K) e a praça com canteiros, 2 postes e o relógio.
    fora: [
      "x..................x",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "##...,..,..,..,..OVV",
      "##..############.ov#",
      "#o#.................",
      "#O..o.BbB.BbB..DdD#.",
      "#o.,O.BbB.BbB...c.c.",
      ".OO...BbB.BbB,.,.##.",
      ".................,..",
      "########...#########",
      "#..p###.....####p.##",
      "#................,##",
    ],
  },
  "apartamentos-hanazono": {
    canal: "apartamentos-hanazono",
    nome: "Apartamentos Hanazono",
    emoji: "🏠",
    interior: false,
    pintado: true,
    luzes: {
      E10: { cabeca: [360, 620], pe: [360, 805] },
      J3: { cabeca: [745, 185], pe: [745, 262] },
      N3: { cabeca: [1100, 185], pe: [1100, 262] },
      F10: { cabeca: [447, 690], pe: [447, 805] },
    },
    // Lote 58 (a parte PÚBLICA do prédio; as moradias dos jogadores ficam sem mapa): o saguão na linha 3 (elevador, caixas de
    // correio, escada), a porta de vidro (L a N), o pátio com 2 bancos (F6, G7), canteiros e árvores (J7, M5, N9, B8), o
    // barquinho de mola (B6), 4 bicicletas no bicicletário, a casinha do lixo (S9), o poste e a máquina na calçada e o
    // canal no canto de baixo.
    planta: [
      "####################",
      "####################",
      "#########p...p######",
      "###########...######",
      "#...........vV.#####",
      "#oO..bB.....VV.kkkk#",
      ".....Bb.Vv..........",
      "#vV#....VV..VV.##OO#",
      "#VV#.M......Vv.##Oo#",
      "....pm..............",
      "#................###",
      ".................#~~",
    ],
  },
  "casas-de-hanazono": {
    canal: "casas-de-hanazono",
    nome: "Casas de Hanazono",
    emoji: "🏡",
    interior: false,
    pintado: true,
    luzes: { H7: { cabeca: [633, 365], pe: [633, 560] } },
    // Lote 58 (o canal público do bairro; as casas dos jogadores ficam sem mapa): a rua sem saída de pedra (I a K, com o
    // retorno no alto), 4 casas com quintal (#), hortênsias (a), vasos (v), o varal (F7), a bicicleta (E8), o triciclo (L8),
    // o carro (P7), o espelho (M5), o portão que cai (O10), o ponto de lixo (H10) e um poste de luz (H7).
    planta: [
      "#####,,,,###########",
      "#####.,a,#vv########",
      "####v,.##.....AaA,,#",
      "##a...#...........,,",
      "##Aa#.#.....o...####",
      "####.........#..####",
      "####.oOp....#aRr####",
      "####kOO....k#ARRv###",
      "#v...##.....,,....vV",
      "Aa##.#Oo....##o#.aA#",
      "AA##.#OO......O#####",
      "##.................#",
    ],
  },
  "portão-da-escola": {
    canal: "portão-da-escola",
    nome: "Portão da Escola",
    emoji: "🏫",
    interior: false,
    pintado: true,
    // Lote 59: o genkan no alto (armários de sapato; os da direita M2 e O2 e o porta-guarda-chuva N3 quebram),
    // as portas de vidro (I a L), o pátio de pedra com 4 cerejeiras em canteiros, 2 bancos (H6, L8), o canteiro de flores
    // (C6), o bicicletário (5 bicicletas), a guarita (C9), o portão aberto (I a L) e a calçada.
    planta: [
      "#########.##########",
      "########....oOo#####",
      "########....Oo######",
      "########....########",
      "##,,..#B....#..#####",
      "##aA#.#b....#..kkkkk",
      "##AA#......B........",
      "#####.#....b.#....##",
      "##o##.#......#.#####",
      "########....########",
      "########....########",
      "....................",
    ],
  },
  "sala-de-aula": {
    canal: "sala-de-aula",
    nome: "Sala de Aula",
    emoji: "📖",
    interior: true,
    pintado: true,
    // Lote 59: a lousa e o tablado no fundo (a mesa do professor, o púlpito K4 quebra), 6 fileiras de carteiras
    // (F, H, J, L, N e P; as que racham na arte: J6, L7, H8, L8). Pedido do dono: carteira NÃO é parede, é terreno difícil
    // com meia cobertura (passa por cima/entre elas), as janelas à esquerda (B4
    // trinca), as duas portas à direita, os cubículos e o mural embaixo, o vaso (C11) e o armário da limpeza (Q11).
    planta: [
      "####################",
      "####################",
      "##########OO######.#",
      "#o#..##...oO...#...#",
      "##..,,.,.,.,.,.,...#",
      "##..,,.,Qq.,.,.,...#",
      "#...,.,,QQ.q.,.,,...",
      "#...,.Qq.,Qq.,,.,...",
      "#...,.,,.,.,.,,.,...",
      "#.V................#",
      "#.vV###########.oO.#",
      "####################",
    ],
  },
  "corredores": {
    canal: "corredores",
    nome: "Corredores",
    emoji: "🚪",
    interior: true,
    pintado: true,
    // Lote 59: o corredor de lado a lado (linhas 5 a 9) com o outro subindo (I a M, com a escada em L e M), as portas
    // das salas, o mural (E4), o bebedouro, os troféus (P4), os armários (O8 quebra), o banco (I8), o carrinho do festival
    // (S8), vasos e a parede de janelas para o mar embaixo.
    planta: [
      "########V....#######",
      "########v....#######",
      "#######v.....#######",
      "#.#Oo###.....vOo#..#",
      "......##.....VOO#...",
      "....................",
      "V................OO.",
      "vV####v.bB.v##o##Oo#",
      "....................",
      "####################",
      "##################V#",
      "v#################v#",
    ],
  },
  "pátio-escolar": {
    canal: "pátio-escolar",
    nome: "Pátio Escolar",
    emoji: "🌷",
    interior: false,
    pintado: true,
    // Lote 59: a árvore grande no meio com o banco redondo (fixos), a estufa (C8), os canteiros do clube de
    // jardinagem (O3, Q3, P5) com a mangueira (S5), 3 bancos (F5, P6, J11), floreiras (R9, F11, Q11), o bebedouro, os
    // caminhos de tijolo e os prédios nas bordas.
    planta: [
      "####################",
      "####..##############",
      "####.........Aa#aA.#",
      "###..........AA#AA.#",
      "##...b........AaAo.#",
      "##.......##....b....",
      "#OOO....,##.........",
      "#OoO#....,,.........",
      "#OOO#.........#.Vv##",
      "##.........B......##",
      "###..vV....b....vV##",
      "###.................",
    ],
  },
  "terraço-da-escola": {
    canal: "terraço-da-escola",
    nome: "Terraço da Escola",
    emoji: "🌤️",
    interior: false,
    pintado: true,
    // Lote 59: a cerca de arame em volta (o pedaço que rasga é F3) com a vista da cidade e do mar, o banco de tábua
    // (J4), as carteiras (I7, L7) e cadeiras velhas, o ar-condicionado (R6), a caixa d'água, a casinha da escada embaixo à
    // esquerda e as poças.
    planta: [
      "####################",
      "####################",
      "#####o##############",
      "#..##O..BbB.....####",
      "#..............#####",
      "#........c.......oO#",
      "####..CcdCDdcC...OO#",
      "####....DcDD.......#",
      "####.....C.........#",
      "##.................#",
      "##.................#",
      "####################",
    ],
  },
  "biblioteca-escolar": {
    canal: "biblioteca-escolar",
    nome: "Biblioteca Escolar",
    emoji: "📚",
    interior: true,
    pintado: true,
    // Lote 59: estantes nas paredes, 3 estantes altas no meio (H5, L5, P5; só elas e o balcão bloqueiam), a mesa
    // de leitura junto às janelas (D5, terreno difícil, como o sofá) com cadeiras, o porta-revistas (G10), o globo (H10),
    // o balcão da bibliotecária, o carrinho de devolução (R10) e a porta embaixo (J e K).
    planta: [
      "####################",
      "####################",
      "##.,..##..##..##...#",
      "##c,c.##..##..##...#",
      "##CyC.eE..eE..eE...#",
      "##cYc.EE..EE..EE...#",
      "##CYC.##..##..##...#",
      "##.,..............##",
      "##.........#####....",
      "##,,,Ooo...#####.o..",
      "#.,,.OO.............",
      "#########..#########",
    ],
  },
  "laboratório-de-ciências": {
    canal: "laboratório-de-ciências",
    nome: "Laboratório de Ciências",
    emoji: "🧪",
    interior: true,
    pintado: true,
    // Lote 59: 4 bancadas (D e E, H e I, L e M, P e Q; terreno difícil, a vidraria em cima quebra: D7, H7, L7, P7)
    // com banquinhos, o armário de vidro (G3), a bancada do professor e a capela no fundo, o esqueleto (S4), o chuveiro de
    // emergência, os armários da direita, o carrinho e a porta embaixo à direita.
    fora: [
      "x..................x",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
    ],
    planta: [
      "####################",
      "####################",
      "#####Oo#############",
      "###.#OO#######...Oo#",
      "#..,,..,,..,,..,,..#",
      "#..,,..,,..,,..,,..#",
      "#..y,..y,..y,..y,.##",
      "#..,,..,,..,,..,,.##",
      "#..,,..,,..,,..,,.##",
      "#..,,..,,..,,..,,..#",
      "#...............#...",
      "#################...",
    ],
  },
  "sala-de-artes": {
    canal: "sala-de-artes",
    nome: "Sala de Artes",
    emoji: "🎨",
    interior: true,
    pintado: true,
    // Lote 59: 6 cavaletes com telas em roda (H5, M5, E7, O6, G9, M10), a mesa de natureza-morta com o busto (J7,
    // terreno difícil), a pia e a prateleira de tintas no fundo, o secador de telas (R3), estantes e o torno de cerâmica
    // nas laterais, as janelas à esquerda.
    planta: [
      "############OO######",
      "############Oo###OO#",
      "#######..########oO#",
      "###...OO...OO....OO#",
      "###...Oo...Oo......#",
      "###.OO..YYY...oO...#",
      "###.oO..YyY,..OO...#",
      "###.....YYY,.......#",
      "###...oO...OO....###",
      "##....OO...Oo....###",
      "##................##",
      "##..................",
    ],
  },
  "sala-de-música": {
    canal: "sala-de-música",
    nome: "Sala de Música",
    emoji: "🎼",
    interior: true,
    pintado: true,
    // Lote 59: o piano de cauda (fixo) à esquerda, os estojos (G4, N4: o violino quebra), a bateria no tablado (R5),
    // a meia-lua de cadeiras e estantes de partitura (c; não bloqueiam), as estantes de instrumentos à direita e os
    // bancos baixos embaixo (terreno difícil).
    planta: [
      "####################",
      "####################",
      "####################",
      "#####OoO####OoO#OO##",
      "#####...........Oo##",
      "##,##.............##",
      "#....cC......Cc...##",
      "#.....cCC.CCCc....##",
      "#.....CCc..c.C....##",
      "#........c........##",
      "#####.,,,.#.,,,...#.",
      "#####.,,,.#.,,,.....",
    ],
  },
  "quadra-coberta": {
    canal: "quadra-coberta",
    nome: "Quadra Coberta",
    emoji: "🏀",
    interior: true,
    pintado: true,
    // Lote 59: a quadra de madeira com as duas cestas, a rede de vôlei na coluna K (terreno difícil, passa por baixo;
    // K6 rasga), as arquibancadas no alto (difícil) e, junto da parede de baixo, o carrinho de bolas (E12), o palco com as
    // escadinhas, os colchões (O12) e o placar (R12).
    planta: [
      "####################",
      "####,,,,,,,,,,,,####",
      "##.................#",
      "#.........#........#",
      "#.........,........#",
      "#.........o........#",
      "#.........,........#",
      "#.........,........#",
      "#.........#........#",
      "##.#################",
      "##.#OO#######OOO#OO#",
      "####oO#######OoO#oO#",
    ],
  },
  "campo-esportivo": {
    canal: "campo-esportivo",
    nome: "Campo Esportivo",
    emoji: "⚽",
    interior: false,
    pintado: true,
    // Lote 59: o campo de terra batida com a pista em volta (tudo andável), o gol da esquerda que cai (C6) e o da
    // direita (fixo), as barreiras (G9, I9, K9) e os cones (P9) na pista (não bloqueiam), o carrinho de cal (M9), a
    // arquibancada de degraus, a casinha de equipamento (a porta C11 entorta), as torneiras e a cerca com o mar no alto.
    planta: [
      "####################",
      "####################",
      "##.................#",
      "#..................#",
      "..O..............#..",
      "..o..............#..",
      "....................",
      "....................",
      "#.....h.h.h.o.HhH..#",
      "####.,,,,,,,,,,,.###",
      "##o#.,,,,,,,,,,,.###",
      "##..,####....#######",
    ],
  },
  "refeitório": {
    canal: "refeitório",
    nome: "Refeitório",
    emoji: "🍱",
    interior: true,
    pintado: true,
    luzes: {
      R4: { cabeca: [1392,210], pe: [1392,350] },
    },
    // Lote 59: o balcão de comida no fundo (o yakisoba-pan N4 cai), o chá e a água (E4), a máquina de bebidas (R4),
    // 4 mesas compridas com bancos (terreno difícil; as que quebram: F6 e O10) e a porta embaixo (I a L).
    fora: [
      "x..................x",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
    ],
    planta: [
      "####################",
      "####################",
      "############OO###M##",
      "####oO######Oo###m##",
      "##.................#",
      "#.,,Yy,,,..,,,,,,,.#",
      "#..,YY,,,...,,,,,,.#",
      "#..................#",
      "..,,,,,,,..,,,,,,,..",
      "..,,,,,,,..,,,yY,,..",
      "...,,,,,....,,YY,,..",
      "########...#########",
    ],
  },
  "enfermaria": {
    canal: "enfermaria",
    nome: "Enfermaria",
    emoji: "🩹",
    interior: true,
    pintado: true,
    // Lote 59: 3 camas à direita (terreno difícil; as cortinas R3, R6, R9 rasgam), o armário de remédios (D4), a
    // balança (F5), o sofá de espera (K5), a pia, a mesa da enfermeira (E9) com a cadeira (E11), o carrinho e a porta
    // aberta embaixo à esquerda.
    fora: [
      "xxxxxx.........xxxxx",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x...................",
      "x...................",
      "x...................",
      "x...................",
      "....................",
      "....................",
      "....................",
    ],
    planta: [
      "####################",
      "####################",
      "###OO##########,,h,#",
      "###oO##.,,,,#..,HH,#",
      "#####o#.,,y,......##",
      "##.............,,h,#",
      "##.............,HH,#",
      "#.................##",
      "#..YyY,........,,h,#",
      "#..YYY,...,,...,HH,#",
      "#..Cc.,...,,.......#",
      "#.##################",
    ],
  },
  "conselho-estudantil": {
    canal: "conselho-estudantil",
    nome: "Sala do Conselho Estudantil",
    emoji: "📋",
    interior: true,
    pintado: true,
    // Lote 59: a mesa da presidente sob a janela (L4: o abajur cai), o arquivo que tomba (C4), a mesa de reunião
    // (J8, terreno difícil) com 8 cadeiras, a mesinha de chá (R7), as caixas de enfeite do festival (R10), a lousa com
    // post-its, a estante e o frigobar.
    planta: [
      "####################",
      "####################",
      "#######......#######",
      "##oO###,,,,y.#######",
      "##OO###,,,,,.#.#####",
      "###....c.Cc.c......#",
      "###...,,,,,,,,..YyY#",
      "###.Cc,,,y,,,,c..,,#",
      "###.CC,,,,,,,,C....#",
      "###...Cc.c..c...OoO#",
      "##....CC.CC.C...OOO#",
      "######........######",
    ],
  },
  "piscina-da-escola": {
    canal: "piscina-da-escola",
    nome: "Piscina da Escola",
    emoji: "🏊",
    interior: false,
    pintado: true,
    // Lote 59: a piscina de 25 m (água, D a R nas linhas 5 a 8) com os blocos de largada à esquerda, e no deck de cima
    // os bancos (E4, N4), a cadeira do professor (H4), o suporte de pranchas (J4: as pranchas vão parar na água), a tenda
    // com a mesa (Q4); embaixo, os chuveirinhos, o portão e o vestiário.
    planta: [
      "####################",
      "####################",
      "##.................#",
      "##..bBOoOo###bB.oO.#",
      "#..~~~~~~~~~~~~~~~..",
      "#.#~~~~~~~~~~~~~~~..",
      "..#~~~~~~~~~~~~~~~..",
      "..#~~~~~~~~~~~~~~~..",
      "#...................",
      "#...################",
      "#......#############",
      "#......#############",
    ],
  },
  "clube-de-kendo": {
    canal: "clube-de-kendo",
    nome: "Clube de Kendo",
    emoji: "🥋",
    interior: true,
    pintado: true,
    // Lote 59 (canal novo, pedido do dono): o piso de treino livre no meio, o kamidana e o pergaminho no alto, o
    // suporte de shinai e bokken (C4), o banco (B8), as armaduras nas prateleiras da direita (R8 caem), o taiko (R3), a
    // chaleira (C11) e a porta de correr da entrada (J11, não bloqueia).
    fora: [
      "x..................x",
      "x..................x",
      "...................x",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
    ],
    planta: [
      "####################",
      "#################OO#",
      "###....#....#....oO#",
      "#Oo.............####",
      "#OO.............####",
      "###.............####",
      "###.............####",
      "#b..............OoO#",
      "#B.................#",
      "#..................#",
      "##yYY##.Hh...#######",
      "##YYY##......#######",
    ],
  },
  "estação-de-shibuya": {
    canal: "estação-de-shibuya",
    nome: "Estação de Shibuya",
    emoji: "🚉",
    interior: false,
    pintado: true,
    luzes: {
      T5: { cabeca: [1525,370], pe: [1525,480] },
    },
    // Lote 60: a frente da estação com as catracas (H a L) e o saguão atrás, as máquinas de bilhete, a estátua do
    // cachorro (J6, fixa), 2 bancos redondos em volta das árvores (F7, N7), o guarda-volumes (C4), a cabine telefônica (B8),
    // o quiosque (Q5), a máquina de bebidas (T5), 3 bicicletas, os frades de pedra e a faixa de pedestres embaixo.
    planta: [
      "####################",
      "#######.....########",
      "######.......#######",
      "#OoO...............#",
      "#OOO...........###Mm",
      "#........#.....SsS##",
      "#OO.BbB.###.BbBSSS.#",
      "#oO................#",
      "#OO.#..#...#..Kkkk##",
      "#..................#",
      "....................",
      "....................",
    ],
  },
  "cruzamento-de-shibuya": {
    canal: "cruzamento-de-shibuya",
    nome: "Cruzamento de Shibuya",
    emoji: "🚦",
    interior: false,
    pintado: true,
    luzes: {
      F3: { cabeca: [423,95], pe: [423,240] },
      O3: { cabeca: [1165,80], pe: [1165,235] },
      E10: { cabeca: [353,650], pe: [353,800] },
      P10: { cabeca: [1257,650], pe: [1257,805] },
    },
    // Lote 60: o cruzamento em X (as ruas e as faixas todas andáveis), os prédios nos cantos, o koban no alto à
    // direita, o semáforo que entorta (G3), o painel (E3) e a floreira (D4), o táxi amarelo (B6), a carrocinha de crepe (D10),
    // o vaso (F11), o painel (O11), o banco (Q11), 4 postes e as grades das calçadas.
    planta: [
      "######.........#####",
      "####...O.......#####",
      "####opo......#p#####",
      "###v.#........#..###",
      "....................",
      "Rr................##",
      "..................##",
      "###..............###",
      "#....#........#..###",
      "#.Ssp..........p.,##",
      "#.SSVv#......#o.b.##",
      "#.....#......##...##",
    ],
  },
  "metrô-de-tóquio": {
    canal: "metrô-de-tóquio",
    nome: "Metrô de Tóquio",
    emoji: "🚇",
    interior: true,
    pintado: true,
    luzes: {
      L10: { cabeca: [947,760], pe: [947,880] },
    },
    // Lote 60: o vagão parado em cima (bancos = terreno difícil, o corredor na linha 3, as portas abertas F/G e O/P,
    // as janelas que trincam D4, I4, M4, Q4 e as alças N2), a plataforma livre com 2 pilares e floreiras, e no fundo a
    // escada rolante (B, C), o mapa de linhas (I10), 2 bancos (G11, J11), a máquina (L10), a lixeira (N11) e a escada (R, S).
    planta: [
      "####################",
      "##,,,,,,,,,,,h,,,,##",
      "##................##",
      "###o#..#o###o..#o###",
      "....................",
      "...#............#...",
      ".#.#............#.#.",
      "....................",
      "#..##############..#",
      "#..#####o##mM####..#",
      "#..##BbBBbBMMxX##..#",
      "#...................",
    ],
  },
  "shopping-hoshizora": {
    canal: "shopping-hoshizora",
    nome: "Shopping Hoshizora",
    emoji: "🛍️",
    interior: true,
    pintado: true,
    // Lote 60: as escadas rolantes no alto (H/I e L/M, saídas), as vitrines que trincam (E3 roupas, S3 sapatos), a
    // fonte no meio, 4 bancos (F5, O5, G9, N9), as palmeiras (G3, N3, A6, T6, A11, T11), a barraca de crepe e a loja de
    // brinquedos (fixas), o carrinho de acessórios (C10), o balcão de informações (R10) e o guarda-corpo do vão embaixo.
    planta: [
      "#######..##..#######",
      "######V..##..#######",
      "####oOv..##..v####oO",
      "###..OV......VV...OO",
      "V###.bB......Bb.####",
      "v###....####....###v",
      "####...,####,...###V",
      "####....,,,,....####",
      ".....Bb......bB.....",
      "#SsS...........#OoO#",
      "vSSS............OOOv",
      "VV...#############VV",
    ],
  },
  "boutique-harajuku": {
    canal: "boutique-harajuku",
    nome: "Boutique Harajuku",
    emoji: "👗",
    interior: true,
    pintado: true,
    // Lote 60: araras nas paredes, o espelho de camarim (I2), a mesa de suéteres e laços (I4, terreno difícil), 2
    // araras redondas no meio (H7, M7), os provadores, o sofá e a mesinha (difíceis), o caixa à esquerda e, na vitrine, os
    // manequins (E11) e os chapéus e bolsas (P11); a porta no meio embaixo.
    fora: [
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "x..................x",
      "x..................x",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "########o###########",
      "###.######.#########",
      "##....,,y,,...#.#.##",
      "##....,YY,,........#",
      "##.....O....O...,,,#",
      "##....OoO..OoO..,,,#",
      "#####..OO...OO...,,#",
      "#####..............#",
      "#########...###OO###",
      "####oO###...###oO###",
      "####.............###",
    ],
  },
  "cosméticos-miyu": {
    canal: "cosméticos-miyu",
    nome: "Cosméticos Miyu",
    emoji: "💄",
    interior: true,
    pintado: true,
    // Lote 60: prateleiras espelhadas nas paredes, a bancada de maquiagem no alto à direita (as banquetas Q4 e R4
    // caem), 2 ilhas de testers (G6, M6), o pedestal de perfumes (F9), o carrinho de cestinhas (M9), o caixa (fixo) e a
    // porta de vidro (J e K).
    fora: [
      "x..................x",
      "x...................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "x..................x",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "####################",
      "##.............#cc##",
      "##...............C##",
      "##..#OoO..#OoO#...##",
      "##..#OOO..#OOO#....#",
      "#............#####.#",
      "#...Oo.....Oo#####.#",
      "#...OO.....OO......#",
      "#########..#########",
      "#####..........#####",
    ],
  },
  "salão-bijou": {
    canal: "salão-bijou",
    nome: "Salão Bijou",
    emoji: "💇",
    interior: true,
    pintado: true,
    // Lote 60: 4 estações com espelho (H3 e K3 trincam) e as cadeiras de veludo (terreno difícil), os 2 lavatórios à
    // esquerda, o carrinho de escovas e secadores (F7), a recepção (fixa), o sofá e a mesinha de revistas (O9), a planta (S8)
    // e a porta de vidro (J e K).
    fora: [
      "xx................xx",
      "x..................x",
      "x..................x",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "######Oo#Oo#########",
      "#####..,..,..,..,..#",
      "###,...,..,..,..,..#",
      "##,,OO.............#",
      "##,,Oo.......,,,,VV#",
      "##,,OO...........Vv#",
      "#.....####...YyY...#",
      "#.....####.........#",
      "#########..#########",
      "#####.........######",
    ],
  },
  "games-de-akihabara": {
    canal: "games-de-akihabara",
    nome: "Games de Akihabara",
    emoji: "🎮",
    interior: true,
    pintado: true,
    // Lote 60: consoles e jogos nas paredes, a TV de demonstração (E4) com os banquinhos (difíceis), a vitrine de
    // figures (D8), 2 estantes no meio (a da direita L6 tomba), o balcão, as máquinas de gashapon (O9 e P9 caem) e a porta
    // de vidro (J e K).
    fora: [
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "####################",
      "####oO.##.##.#######",
      "######.##.eE......##",
      "##.,,,.##.EE..######",
      "##.....##.##......##",
      "###oO#.##.##..OO####",
      "###OO#........oo####",
      "#########..#########",
      "#########..#########",
      "#######.....########",
    ],
  },
  "cafeteria-sakura": {
    canal: "cafeteria-sakura",
    nome: "Cafeteria Sakura",
    emoji: "☕",
    interior: true,
    pintado: true,
    // Lote 60: o balcão no fundo com a vitrine de bolos (O4 trinca), o banco estofado junto à janela (B e C,
    // difícil), 6 mesinhas com cadeiras (terreno difícil; as que quebram: K6, F9, O9), a estante (S5 tomba), a planta (S9)
    // e a porta embaixo (J e K).
    fora: [
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "#####........#######",
      "############.OoO####",
      "#,,.########.....eE#",
      "#,,.,,,..Yy,.,,,.EE#",
      "#,,.,,,..YY..,,,..##",
      "#,,...............V#",
      "#,,.,yY..,,,.,yY.Vv#",
      "#,,..YY..,,,..YY..##",
      "#########..#########",
      "#########..#########",
    ],
  },
  "bubble-tea-momo": {
    canal: "bubble-tea-momo",
    nome: "Bubble Tea Momo",
    emoji: "🧋",
    interior: true,
    pintado: true,
    // Lote 60: o balcão no fundo (os liquidificadores F5 e os potes de tapioca K5 caem, com as pérolas no chão), o
    // mural de polaroides (R3), a lixeira (S5), a corda da fila (terreno difícil), o balcão da janela com banquetas (difícil),
    // 3 mesinhas (as de baixo R7 e R9 quebram) e a porta de vidro (I a K).
    fora: [
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "#################o##",
      "#####..........,,,X#",
      "##,.#o###Oo###.,,,x#",
      "##,................#",
      "##,...,,,,,,....Yy,#",
      "##,.............YY,#",
      "##,.............,yY#",
      "##,.............,YY#",
      "#....###...###.....#",
      "########...#########",
    ],
  },
  "hangar-haneda": {
    canal: "hangar-haneda",
    nome: "Hangar Haneda",
    emoji: "🛫",
    interior: true,
    pintado: true,
    // Lote 60: o jato (fuselagem e motores bloqueiam; passa por baixo das asas; a escada N9 é andável, o tapete
    // vermelho N10 rasga), o helicóptero no heliponto (só o corpo bloqueia), e na parede do fundo a bancada, as caixas de
    // ferramentas (H4, I4), o carrinho de combustível (J4), as poltronas (L4) e o monitor (P4); o portão aberto embaixo.
    fora: [
      "xxxxxxxxxxxxxxxxxxxx",
      "xx................xx",
      "xx................xx",
      "xx................xx",
      "xx................xx",
      "xx................xx",
      "xx................xx",
      "xx................xx",
      "x..................x",
      "x..................x",
      "x..................x",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "####################",
      "######Oooo,o,##o####",
      "##............#...##",
      "##...#.......##...##",
      "##..##......###...##",
      "##..##.....###....##",
      "###........##.....##",
      "###........#.h....##",
      "###...............##",
      "###.................",
    ],
  },
  "redação-midara-shimbun": {
    canal: "redação-midara-shimbun",
    nome: "Redação Midara Shimbun",
    emoji: "📢",
    interior: true,
    pintado: true,
    // Lote 60: 6 mesas de redator (terreno difícil; E5 e I8 quebram, com papel voando pela sala), o mural de
    // cortiça com fios vermelhos (B6), a sala de vidro do editor no alto à direita (porta P5), os arquivos (C11 tomba), a
    // copiadora, o bebedouro (T8), o cantinho do café (R11) e a porta embaixo (I a K).
    planta: [
      "####################",
      "####################",
      "####################",
      "##.............#.###",
      "OO.YyY.,,,.,,,...,,#",
      "Oo.YYY.,,,.,,,.#####",
      "##..............###O",
      "##.,,,.YyY.,,,..##Oo",
      "##.,,,.YYY.,,,......",
      "##..,...,...,...OOO#",
      "#OoO..........##OoO#",
      "########...#########",
    ],
  },
  "karaokê-utahime": {
    canal: "karaokê-utahime",
    nome: "Karaokê Utahime",
    emoji: "🎤",
    interior: true,
    pintado: true,
    // Lote 60: 3 cabines (rosa B a F, verde H a M, lilás O a S; as paredes entre elas em G e N) com sofá em U
    // (terreno difícil) e a mesinha de bebidas e microfones (D5, K5, Q5 quebram), a TV da verde trinca (K2), as portas na
    // linha 8 (D, K, Q), o corredor com a recepção, a estante de pandeiros e maracas (M10) e os banquinhos.
    fora: [
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
    ],
    planta: [
      "####################",
      "##########o#########",
      "####################",
      "#,...,#,....,#,..,,#",
      "#,.yY,#,.Yy.,#,Yy,,#",
      "#,.YY,#,.YY.,#,YY,,#",
      "#,.,.,#,..,.,#,.,.,#",
      "###.######.#####.###",
      "#..................#",
      "#,,...######oO...,##",
      "#,,....#####OO...,,#",
      "#..................#",
    ],
  },
  "cinema-starlight": {
    canal: "cinema-starlight",
    nome: "Cinema Starlight",
    emoji: "🎬",
    interior: true,
    pintado: true,
    // Lote 60: o balcão de doces no fundo (a pipoqueira H3 trinca), os cartazes (Q2 e A9 caem), a máquina de pelúcia
    // (C6), 2 sofás de veludo (F6, D8), a corda da fila (terreno difícil; K6 cai), o boneco do herói (P5), as portas de
    // cortina das salas à direita (R e S), a bilheteria (fixa) e a entrada embaixo (I a L).
    fora: [
      "x..................x",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "################O###",
      "######O#########o###",
      "#######o.........###",
      "###.#.########OO...#",
      "##O.....,,,,,.Oo...#",
      "##o.Bb#,,,h,,....###",
      "##O.....####.......#",
      "##,bB...####.......#",
      "o#.BB..######......#",
      "#O.................#",
      "#..................#",
      "########....########",
    ],
  },
  "ruas-de-shinjuku": {
    canal: "ruas-de-shinjuku",
    nome: "Ruas de Shinjuku",
    emoji: "🌃",
    interior: false,
    pintado: true,
    luzes: {
      B6: { cabeca: [120,210], pe: [120,450] },
      R6: { cabeca: [1398,265], pe: [1398,450] },
      T11: { cabeca: [1540,585], pe: [1540,870] },
      N10: { cabeca: [1112,735], pe: [1112,860] },
    },
    // Lote 60: a rua molhada no meio (linhas 7 e 8) com as calçadas, o fliperama e o balcão de ramen no alto (os
    // banquinhos H5 a J5 são difíceis), o beco subindo em K e L, a barraca de comida (C10), as caixas de cerveja (F11), a
    // placa (M11), a máquina de bebidas (N10), 2 bicicletas (P11, R11), 3 postes e os frades de pedra.
    planta: [
      "###########.########",
      "###########.########",
      "###########.########",
      "##########..########",
      "###.###,,,..##.###.#",
      ".p...#......#....p..",
      "....................",
      "....................",
      "#.....#.......#..#..",
      "#SsSOO#######mM#####",
      "#SSS#oO#####oMMkKkKp",
      "####################",
    ],
  },
  "bar-midnight-rose": {
    canal: "bar-midnight-rose",
    nome: "Bar Midnight Rose",
    emoji: "🍸",
    interior: true,
    pintado: true,
    // Lote 60: as garrafas na parede (J2 caem e quebram), o balcão de mármore com 6 banquetas (difíceis; G5 e L5
    // caem), o palco com o piano (fixo) e o microfone (S5), 3 mesinhas com poltronas (difíceis; E7 e P7 quebram), o
    // pedestal de rosas (B10), o cabideiro e a porta embaixo (J e K).
    fora: [
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "#########o##########",
      "###............#####",
      "##############...,.#",
      "##..,Cc.,,,c,,....h#",
      "#..................#",
      "#.,Yy,..,,,,..,yY,.#",
      "#.,YY,..,,,,..,YY,.#",
      "#O.................#",
      "#o......#..##......#",
      "#########..#########",
      "#########..#########",
    ],
  },
  "clube-neon-heart": {
    canal: "clube-neon-heart",
    nome: "Clube Neon Heart",
    emoji: "🎶",
    interior: true,
    pintado: true,
    // Lote 60: a pista livre no meio, o palco do DJ no alto (a caixa de som G3 e os toca-discos K3 caem), o canto VIP
    // com o sofá curvo (difícil) e a mesinha (D7), o bar à direita com as banquetas (P5, P8), as cordas de veludo (H11, M11,
    // não bloqueiam) e a entrada embaixo (I a L).
    planta: [
      "####################",
      "####################",
      "###..#o.##o#.##..,##",
      "####....####....#.##",
      "#,,,#..........c#.##",
      "#,,............C#.##",
      "#,,y...........C#.##",
      "#,,,,..........c#.##",
      "####............####",
      "####...............#",
      "######Hh....hH##...#",
      "########....########",
    ],
  },
  "estação-de-umeda": {
    canal: "estação-de-umeda",
    nome: "Estação de Umeda",
    emoji: "🚉",
    interior: true,
    pintado: true,
    luzes: {
      P3: { cabeca: [1245,175], pe: [1245,290] },
    },
    // Lote 61: os corredores em cruz (saídas à esquerda, à direita, embaixo em J/K e a escada no alto à direita), as
    // catracas (I a M) para as plataformas, a padaria (C3), o guarda-volumes (O3) e a máquina (P3), 4 pilares com vasos, 4
    // bancos (só os de cima G6 e N6 quebram), a loja de lembranças (C11) e a conveniência (fixa).
    planta: [
      "########.....####...",
      "########.....####...",
      "#SsS####,,,,,oOm#...",
      "#SS.................",
      "#....#........#.....",
      ".....#bB....Bb#.....",
      "....................",
      "#....#........#....#",
      "#....#,,....,,#....#",
      "#..................#",
      "#OoO............####",
      "#########..#########",
    ],
  },
  "avenida-midosuji": {
    canal: "avenida-midosuji",
    nome: "Avenida Midōsuji",
    emoji: "🏙️",
    interior: false,
    pintado: true,
    luzes: {
      F3: { cabeca: [415,175], pe: [415,390] },
      P2: { cabeca: [1200,45], pe: [1200,270] },
      P10: { cabeca: [1265, 490], pe: [1265, 800] },
    },
    // Lote 61: a avenida de 4 faixas (G a J e L a N, andável) com o canteiro do meio (K, terreno difícil), as calçadas
    // com os ginkgos em canteiros, as vitrines de grife (B2 e T5 trincam), a escultura (D4), o banco (D7), a banca de flores
    // (C10), o táxi branco (H7), o ponto de ônibus (Q4), o banco (R9) e 3 postes.
    planta: [
      "##........,......###",
      "#o#...#...,..#.p.#.#",
      "##.#.p....,#..#P...#",
      "#..##P#...,....PoO.#",
      "#....P....,.....,O.o",
      "##.B......,.......##",
      "##.b...rR.,........#",
      "####...RR.,........#",
      "#SSS.#....,...##.b.#",
      "#SsS......,....p.B.#",
      "###.......,.......##",
      "#.........,........#",
    ],
  },
  "rua-de-dotonbori": {
    canal: "rua-de-dotonbori",
    nome: "Rua de Dotonbori",
    emoji: "🍢",
    interior: false,
    pintado: true,
    luzes: {
      A4: { cabeca: [52,190], pe: [52,310] },
      T4: { cabeca: [1550,185], pe: [1550,310] },
    },
    // Lote 61: o canal (linhas 2 e 3, água) com a ponte em arco (E e F), o calçadão com 2 postes e o banco que
    // quebra (J4), as barracas: carrinho (B6), takoyaki (H6), kushikatsu (fixa), carrinho de frutas (S7), as mesas de pé
    // (terreno difícil; E6, O5, P6, P7), as caixas (F7, N7) e as lojas embaixo com o caranguejo, o polvo e o baiacu (I10 cai).
    planta: [
      "##.,...,..,..,,.,..,",
      "~~~~==~~~~~~~~~~~~~~",
      "~~~~==~~~~~~~~~~~~~~",
      "p......,.b...,..,..p",
      "#SS...###.###.y..###",
      "#sSYy.#s#.###..y.SS#",
      "#....o#S#.###oOy.Ss.",
      "....................",
      "#######O############",
      "#######Oo###########",
      "####################",
      "####################",
    ],
  },
  "ramen-kuidaore": {
    canal: "ramen-kuidaore",
    nome: "Ramen Kuidaore",
    emoji: "🍜",
    interior: true,
    pintado: true,
    // Lote 61: a cozinha aberta no fundo, o balcão em L (E a O e a perna em P), as banquetas (não bloqueiam;
    // D5, F6, H6, J6, L6, N6, P8 caem), a mesinha de 2 lugares (C10), a máquina de tíquete (N9), a água (O10) e a
    // entrada com o noren (I a K).
    fora: [
      "x..................x",
      "x..................x",
      "x..................x",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "####################",
      "##.............#####",
      "##.c############..##",
      "##..############..##",
      "##...c.c.c.c.c.#...#",
      "##.............c...#",
      "#.YY........Oo.....#",
      "#,yY,.......OOoO...#",
      "#......#...#OOOO...#",
      "########...#########",
    ],
  },
  "lanchonete-yume": {
    canal: "lanchonete-yume",
    nome: "Lanchonete Yume",
    emoji: "🍔",
    interior: true,
    pintado: true,
    // Lote 61: 4 cabines de bancos vermelhos junto às janelas (terreno difícil; as mesas F4 e M4 quebram), a jukebox
    // (C4), o balcão comprido com a máquina de milkshake (J6), as tortas e a chapa (fixos), as banquetas (não bloqueiam;
    // I9, K9, L9, N9, P9, Q9 caem), o aparador de temperos, a máquina de chiclete (M10) e a porta (I a K).
    fora: [
      "xxxxxxxxxxxxxxxxxxxx",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "#OO#,Y,.,,,,Y,.,,,.#",
      "#Oo#,y,.,,,,y,.,,,.#",
      "#..............###.#",
      "#.......Oo########.#",
      "#####..............#",
      "#####..###########.#",
      "##......c.cc.c.cc..#",
      "########...#o#######",
      "########...#O#######",
      "..,,,,........,,,,..",
    ],
  },
  "restaurante-familiar-okan": {
    canal: "restaurante-familiar-okan",
    nome: "Restaurante Familiar Okan",
    emoji: "🍱",
    interior: true,
    pintado: true,
    // Lote 61: a cozinha e o balcão dos ingredientes no fundo (o cesto de repolho N3 cai), 4 mesas com chapa de
    // okonomiyaki (fixas) com cadeiras (terreno difícil; F6 e L9 tombam com a panqueca no chão), o tatame à direita com as
    // mesas baixas e almofadas (difíceis), o maneki-neko (P10), a estante de saquê (S10) e a entrada com o noren (I a K).
    fora: [
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "......xxxxxx........",
    ],
    planta: [
      "####################",
      "####################",
      "##.#########Oo.,,,,#",
      "##..,,,...,,...,,,,#",
      "##..###...###..,,,,#",
      "###.,cC...,,...,,,,#",
      "##..,,,...,,,..,,,,#",
      "##..###...###...,,,#",
      "##..,,....Cc,...#OO#",
      "##...........##o#Oo#",
      "########...#########",
      "########...#########",
    ],
  },
  "fliperama-game-center": {
    canal: "fliperama-game-center",
    nome: "Fliperama Game Center",
    emoji: "🕹️",
    interior: true,
    pintado: true,
    // Lote 61: no fundo o jogo de tambor (C3), 2 de corrida (o banco F3 rasga), a cabine de purikura (a cortina L3
    // cai), a troca de fichas (N3) e o balcão de prêmios; 6 máquinas de garra no meio (as 3 de cima G6, K6, N6 estilhaçam) e
    // a entrada embaixo (I a L).
    fora: [
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "##########OOO#######",
      "#OoO.oO##.OoOoO#####",
      "#OOO.OO##....O######",
      "#....OOO.OO.OOO....#",
      "#....OoO.Oo.OoO....#",
      "#....OOO.OO.OOO....#",
      "#....###.##.###....#",
      "#....###.##.###....#",
      "#....###.##.###....#",
      "#..................#",
      "########....########",
    ],
  },
  "boliche-strike": {
    canal: "boliche-strike",
    nome: "Boliche Strike",
    emoji: "🎳",
    interior: true,
    pintado: true,
    // Lote 61: 4 pistas (andáveis) com os pinos no fundo e os retornos de bola (H, K, O), os placares nos postes
    // (I7 e Q7 trincam), 4 sofás curvos (terreno difícil; E9, I9, M9, Q9 rasgam), o rack de bolas (E11), a mesinha de lanche
    // (J11), o balcão de sapatos (Q11), o banco e as plantas nos cantos.
    planta: [
      "####################",
      "####################",
      "##.#.............###",
      "##,...............##",
      "##,....#..#...#...##",
      "##.....#..#...#...##",
      "#...#...o...#...o..#",
      "#..Y,Y.Y,Y.Y,Y.Y,Y.#",
      "#..YyY.YyY.YyY.YyY.#",
      "#..OOO...,,........O",
      "#..OoO..,yY,.#####.o",
      "#..OOO..,Y,..#####.O",
    ],
  },
  "parque-yumeland": {
    canal: "parque-yumeland",
    nome: "Parque Yumeland",
    emoji: "🎡",
    interior: false,
    pintado: true,
    luzes: {
      F3: { cabeca: [405,110], pe: [405,250] },
      C6: { cabeca: [162,400], pe: [162,525] },
      N5: { cabeca: [1103,280], pe: [1103,405] },
      B9: { cabeca: [75,620], pe: [75,760] },
      S8: { cabeca: [1432,565], pe: [1432,705] },
    },
    // Lote 61: a roda-gigante e a plataforma no alto (escada em I a K), o carrossel à esquerda, a fila da montanha-
    // russa (a grade P3 entorta), a casa mal-assombrada à direita, a fonte no meio, a barraca de algodão-doce (E7), o carrinho
    // de balões (C10), o de pipoca (P8), o banco G9 e o P11 (que quebram), o arco de foto (J10) e 5 postes.
    planta: [
      "####################",
      ".###..##..##########",
      ".###,p##...##..o####",
      ".###.###.......#####",
      ".........####p.#####",
      "..p#S#.~~##~~..###.#",
      "...Ss#.~~~~~~.......",
      "..,###........Ss..p.",
      ".pS..Bb##....#SS....",
      "..sS....OoO..#......",
      "##.,,..#O.O#..Bb.###",
      "###.............####",
    ],
  },
  "brinquedos-kuma": {
    canal: "brinquedos-kuma",
    nome: "Brinquedos Kuma",
    emoji: "🧸",
    interior: true,
    pintado: true,
    // Lote 61: estantes de pelúcias, jogos e bonecas no fundo, o urso gigante (S4), a mesa do trenzinho (E6, cai),
    // a ilha de brinquedos no meio (fixa), a estante de bonecas (O6) e o suporte de papel de presente (R7) que tombam, o
    // balcão do caixa, as máquinas de gashapon (C9) e a porta (I a L).
    fora: [
      "x..................x",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "#################OO#",
      "#################Oo#",
      "###OOO...........OO#",
      "###OOO..#####.OO.OO#",
      "###OoO..#####.o..Oo#",
      "#####.........######",
      "#OoO#.........######",
      "#...........#......#",
      "#######.....########",
      "#######.....########",
    ],
  },
  "distrito-shinsekai": {
    canal: "distrito-shinsekai",
    nome: "Distrito Shinsekai",
    emoji: "🏮",
    interior: false,
    pintado: true,
    // Lote 61: a rua comprida descendo da torre (a passagem entre as pernas em I a L), as lojas com o baiacu e o
    // kushikatsu à esquerda, a estátua da sorte (O4, fixa) e a barraca de tiro ao alvo (R8) à direita, as mesas de pé (H6,
    // L5, N9; difíceis), a mesa de shogi com banquinhos (J8), a bicicleta (O7), o banco (H11) e a lixeira (fixa).
    planta: [
      "#########..#########",
      "#########..#########",
      "######........######",
      "######.....Y..######",
      "######.Y...y..######",
      "#####..y......KK####",
      "#####.........kK#SS#",
      "#####...cyc.YY..#sS#",
      "#####.......Yy..####",
      "#####.BBB..........#",
      "##,,#.BbB.....#...##",
      "..................##",
    ],
  },
  "moto-kaze": {
    canal: "moto-kaze",
    nome: "Moto Kaze",
    emoji: "🛠️",
    interior: true,
    pintado: true,
    // Lote 61: a parede de capacetes (F3, caem), as 3 motos da vitrine e a do elevador (fixas), o pilar (J), a
    // estante de pneus (R3), as caixas de ferramenta vermelha (P5) e azul (O8), a bancada (R7), o tambor de óleo (R9), a mesa
    // de vendas com a cadeira (difícil) e o portão de garagem aberto embaixo (H a M).
    fora: [
      "xxxxxxxxxxxxxxxxxxxx",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "xxxxxxx......xxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "#####oO#########Oo##",
      "##.......#.###..OO##",
      "##.##.##.#,###,o.###",
      "####.###.#.###.O.OO#",
      "#........#.......oO#",
      "####..###....Oo..OO#",
      "####..##.........o.#",
      "#.,,...............#",
      "#######......#######",
      "######........######",
    ],
  },
  "izakaya-tanuki": {
    canal: "izakaya-tanuki",
    nome: "Izakaya Tanuki",
    emoji: "🍻",
    interior: true,
    pintado: true,
    // Lote 61: o balcão com a churrasqueira e as garrafas no fundo, 6 banquinhos (não bloqueiam; caem), 3 mesas com
    // cadeiras (terreno difícil; E7, I7, M7 quebram), o tatame à direita com 2 mesas baixas (R4, R6) e almofadas, a porta com
    // o noren (I a L), o tanuki de chapéu (G11, racha) e as caixas de cerveja (N11).
    fora: [
      "x...................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "####################",
      "##.#...........#,,,,",
      "##.###########.#,,,,",
      "##..c.cc.cc.c..#,,,,",
      "##,Yy,.,yY,,yY,#,,,,",
      "##,YY,.,YY,,YY,#....",
      "##,YY,.,YY,,YY,....#",
      "########....########",
      "######o#....OoO#####",
      "######O#....OOO#####",
    ],
  },
  "beco-hōzenji": {
    canal: "beco-hōzenji",
    nome: "Beco Hōzenji",
    emoji: "🌙",
    interior: false,
    pintado: true,
    luzes: {
      H5: { cabeca: [600,270], pe: [600,450] },
      N5: { cabeca: [1055,275], pe: [1055,450] },
    },
    // Lote 61: a viela de pedra subindo até o templinho (a estátua de musgo e a bacia fixas; as conchas K4 se espalham;
    // as lanternas de papel J2 e M2 caem), 2 lanternas de pedra acesas à noite (H5, N5), os vasos (G6, F8, E10, O7, P10), o
    // banco (O8), o noren rasgado (R8) e as fachadas de madeira dos dois lados.
    planta: [
      "####################",
      "#########o##o#######",
      "####################",
      "#########Oo#########",
      "#######p.....p######",
      "######vP.....P######",
      "#####V.......Vv#####",
      "#####v........b##o##",
      "#####V........BV####",
      "####vV.........v####",
      "#####..........#####",
      "#..................#",
    ],
  },
  "delegacia-de-namba": {
    canal: "delegacia-de-namba",
    nome: "Delegacia de Namba",
    emoji: "🚓",
    interior: true,
    pintado: true,
    // Lote 61: a sala de interrogatório no alto à esquerda (mesa e cadeiras difíceis, porta em B), as mesas dos
    // policiais e os arquivos no fundo, o balcão comprido (G a P), o mural de procurados (S6, cai), a estante de achados e
    // perdidos (C8), 2 bancos (H8, M8), o bebedouro (Q8), o vaso (S8) e a porta de vidro (I a L).
    fora: [
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "##,,,##.,.#..,..##.#",
      "#.,,,####,..###....#",
      "#.##############.OO#",
      "#.....##########.Oo#",
      "#.###..............#",
      "#.oOO.BbB..BbB..o.v#",
      "#.OOO...........O.V#",
      "#.###..............#",
      "########....########",
      "########....########",
    ],
  },
  "ponto-de-táxi": {
    canal: "ponto-de-táxi",
    nome: "Ponto de Táxi",
    emoji: "🚕",
    interior: false,
    pintado: true,
    luzes: {
      D10: { cabeca: [310,680], pe: [310,790] },
      F11: { cabeca: [425,720], pe: [425,860] },
    },
    // Lote 61: a calçada coberta no alto com a cobertura de vidro (andável), a porta giratória do prédio, 2 bancos
    // (D5, N5), a fila com cordas (I5, não bloqueia), a guarita do despachante (R4), os 4 táxis na baia (só o 1º e o 3º
    // quebram: E7, L7; 3×2 casas cada), a rua, e embaixo o poste (D11), a máquina de bebidas (F11), floreiras e frades.
    planta: [
      "####################",
      "##.............#..##",
      "#...................",
      "##..............OoO.",
      "...bB.,HhH,,Bb..OOO.",
      "...RRR###.RRR.###...",
      "...RrR###.RrR.###...",
      "...RRR###.RRR.###...",
      "#..................#",
      "#..p.M.............#",
      "###P.m#.#####.####.#",
      "#..................#",
    ],
  },
  "terminal-de-ônibus": {
    canal: "terminal-de-ônibus",
    nome: "Terminal de Ônibus de Kyoto",
    emoji: "🚌",
    interior: false,
    pintado: true,
    luzes: {
      E5: { cabeca: [328,172], pe: [330,350] },
      C11: { cabeca: [210,640], pe: [210,835] },
      F4: { cabeca: [435,240], pe: [435,350] },
    },
    // Lote 65: a estação no alto (a porta automática abre para a praça), a praça com a máquina de bebidas (F4), a de bilhetes
    // (O4), a lixeira que cai (Q5; a outra fica), 2 postes (E5, C11), a rua com os 2 ônibus verdes (só o da esquerda trinca o
    // para-brisa: H7, a frente; o resto do ônibus é #), a ilha de embarque com a cobertura, 3 bancos (F10, J10, M10), as cordas da fila (não
    // bloqueiam) e o quadro das linhas; outra rua embaixo.
    planta: [
      "####################",
      "####################",
      "####.##......#######",
      "###..m#......#oO####",
      "##..pM#......#O#x..#",
      "....###R....####....",
      "....###r....####....",
      "....................",
      "....................",
      ".##..bB.Bb..bB.####.",
      ".#p.HhHHHhHHHhH...#.",
      "....................",
    ],
  },
  "ruas-de-gion": {
    canal: "ruas-de-gion",
    nome: "Ruas de Gion",
    emoji: "🏯",
    interior: false,
    pintado: true,
    luzes: {
      M7: { cabeca: [962,445], pe: [962,560] },
      R7: { cabeca: [1428,385], pe: [1428,580] },
    },
    // Lote 65: as machiya no alto (portas com noren em D4/E4 e N4), as lanternas de papel dos beirais (F3, P3, caem na rua),
    // 4 vasos (C4, I4, M4, S4), 2 bancos de pano vermelho (F4, Q4), o expositor dos 2 quimonos (J4), o riquixá (C6, 2×2 e as
    // varas), a lanterna de pedra (M7) e o poste (R7) acesos à noite, o córrego com os chorões e a ponte de pedra (M e N)
    // que leva à calçada de baixo.
    planta: [
      "####################",
      "####################",
      "#####o#########o####",
      "##v..bB#voOVv.##bBv#",
      "..VV....VVOVV.....V.",
      "..oO........#.......",
      "..OOO.......p....p..",
      "#...................",
      "############==######",
      "#~~~~~~#~~~#==#~#~~~",
      "###~~~~#~~~#==#~#~~#",
      "############...#####",
    ],
  },
  "santuário-inari": {
    canal: "santuário-inari",
    nome: "Santuário Inari",
    emoji: "⛩️",
    interior: false,
    pintado: true,
    luzes: {
      D11: { cabeca: [292,745], pe: [292,845] },
      Q11: { cabeca: [1342,745], pe: [1342,850] },
    },
    // Lote 65: os 2 túneis de torii subindo a montanha (G-H e M-N, andáveis; a floresta é #), o salão do santuário à esquerda
    // (sobe-se pela escada em D8-D9; a caixa de oferendas fica), as 2 raposas de pedra (F5-F6, L5-L6) e o canteiro do meio,
    // a fonte de purificação (O6: a bacia racha e as conchas se espalham; o telhado fica), o quadro das ema (R6), o varal do
    // omikuji (P8), a barraca das máscaras de raposa (S8, 3×3), 2 bancos (F10, N10), 2 lanternas de pedra acesas à noite
    // (D11, Q11) e o torii grande da entrada (os pilares em I e L; sai-se por J-K).
    planta: [
      "######..####..######",
      "######..####..######",
      "######..####..######",
      "######..####..######",
      "######..####..###OO#",
      "######..####..oO#oO#",
      "#####............SSS",
      "###...........OoOSsS",
      "###..............SSS",
      "####.bB......bB....#",
      "###p....#..#....p###",
      "#########..#########",
    ],
  },
  "jardim-de-sakura": {
    canal: "jardim-de-sakura",
    nome: "Jardim de Sakura",
    emoji: "🌸",
    interior: false,
    pintado: true,
    luzes: {
      J3: { cabeca: [730,90], pe: [730,230] },
      R3: { cabeca: [1385,130], pe: [1385,195] },
      D10: { cabeca: [305,680], pe: [305,765] },
    },
    // Lote 65: as cerejeiras nas bordas (troncos e copas fechadas são #), o quiosque da ração (D3, 3×3) com o vaso de
    // hortênsias, a trilha de cascalho em volta, o poste (J3) e 2 lanternas de pedra (R3, D10) acesos à noite, 2 bancos
    // (M3, N10), as toalhas de piquenique (E6, H10: mesa baixa, não bloqueiam), o cavalete (G8) com o banquinho, e o lago
    // das carpas: a ponte vermelha (I7 a L7 e J6-K6) leva à ilhota de pedras (difícil) e as pedras de pisar (P5 a R5) à margem.
    planta: [
      "########..###.######",
      "###SS..#.........###",
      "#.SsS#...p..bB###p#.",
      "...SS......###~~~~..",
      "#........,~~~~,===.#",
      "#..YyY...==#,,,~~~.#",
      "......O.====,#~~~~,.",
      "#..#.,oO#~~#~~~~~~#.",
      "#..#....#,~~~~~###.#",
      "##.p#.YyY...BbB....#",
      "###...............##",
      "###............#####",
    ],
  },
  "bosque-de-bambu": {
    canal: "bosque-de-bambu",
    nome: "Bosque de Bambu",
    emoji: "🌳",
    interior: false,
    pintado: true,
    luzes: {
      O8: { cabeca: [1145,480], pe: [1170,590] },
    },
    // Lote 65: a trilha de terra entre as cercas de bambu trançado (desce do alto à esquerda até embaixo; o bambuzal é #),
    // o riquixá parado na beira (D7), a abertura em H7-H8 para a clareira, os 2 trechos de cerca que quebram (G6, I9: não
    // bloqueiam), o jizō de pedra (J4-J5, fica), o banco (J7), a bica de bambu (N5; a bacia M5 fica), a placa (P5) e a
    // lanterna de papel no poste (O8), acesa à noite.
    planta: [
      "#######..###########",
      "#####,...###########",
      "###,...#############",
      "###...##.#...O#O.###",
      "###...H#.#..#o.o..##",
      "###OO.hH.........###",
      "###oOH...bB...L.####",
      "###OO....BB..Ll.####",
      "####....h......#####",
      "####,...HH##########",
      "#####,....##########",
      "#####,....##########",
    ],
  },
  "casa-de-chá-uji": {
    canal: "casa-de-chá-uji",
    nome: "Casa de Chá Uji",
    emoji: "🍵",
    interior: true,
    pintado: true,
    luzes: {
      O11: { cabeca: [1158,780], pe: [1160,910] },
    },
    // Lote 65: o tokonoma no alto à esquerda (o ikebana H3 cai), o fogareiro afundado com a chaleira de ferro (F4-G4, fica),
    // o balcão do chá (K4 a Q4; o jogo de chá N4 cai) com o corredor dos funcionários atrás (linha 3, entra por R) e a
    // estante das latas e tigelas (N2, cai), 4 mesas baixas com almofadas (difícil; só H8 e O8 racham), a entrada com o
    // noren (B7-C7) e o caminho de pedras, o engawa (linha 10, sai-se da sala por I9-M9; o shōji P9 rasga) e o jardim com a
    // lanterna de pedra acesa à noite (O11) e a bacia de água.
    fora: [
      "xxx...............xx",
      "xxx...............xx",
      "xxx...............xx",
      "x..................x",
      "x..................x",
      "x..................x",
      "xxx................x",
      "xxx................x",
      "xxx................x",
      "xxx................x",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "###########EEeEEE###",
      "#######v.#........##",
      "####,##,..#OOoO##..#",
      "###..,.............#",
      "###...,,,,..,,,,...#",
      "#......YY....YY....#",
      "#..#..,yY,..,Yy,...#",
      "#..#####.....##o####",
      "#..................#",
      "##..,,......#,p.##.#",
      "###......####,#.####",
    ],
  },
  "doceria-tsukimi": {
    canal: "doceria-tsukimi",
    nome: "Doceria Tsukimi",
    emoji: "🍡",
    interior: true,
    pintado: true,
    // Lote 65: a cozinha no fundo (o fogão a vapor fica; o pilão do mochi H3 tomba), a mesa dos doces e a estante dos pratos
    // (P3, cai), a porta de trás com o noren (R2-S2), o balcão com as 4 vitrines (só a E5 racha) e o caixa virado para dentro, com
    // o corredor dos funcionários atrás (linha 4, entra por O5-P5), 3 mesas com cadeiras (racham as de D7 e M7; a do meio fica),
    // o tablado de tatame com a mesa baixa à direita, a entrada com o noren (I10-L11) e, na calçada, o guarda-sol vermelho (B11)
    // e o banco de pano vermelho (D11).
    fora: [
      "x..................x",
      "x..................x",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "######OO######EEE..#",
      "#..##.Oo.####.EeE..#",
      "#..................#",
      "####oO########..####",
      "#..................#",
      "..DdD.###..DdD..,,,#",
      "..,DD.,,,..DD,..,,,#",
      "...................#",
      "UUU#####....########",
      "UuBbBB##....########",
      "#.................##",
    ],
  },
  "mercado-nishiki": {
    canal: "mercado-nishiki",
    nome: "Mercado Nishiki",
    emoji: "🏮",
    interior: false,
    pintado: true,
    // Lote 65 (2ª rodada: na 1ª as barracas de baixo davam as costas para o corredor): o corredor de pedra (linhas 5 a 8)
    // entre as barracas viradas para ele, a viela do meio (J-K) descendo até a borda, as barracas de cima sem corredor atrás
    // (prateleira logo atrás do balcão), as de baixo com o corredor dos funcionários (linha 10, entra pela viela). Quebram:
    // as 3 barricas de picles (B4-D4), as 2 bandejas de peixe seco (F4, H4), as lanternas de papel (E3, P3), as 2 mesas de
    // pé (E6, N6), o carrinho de mão (I6) e as caixas empilhadas (O9). A lixeira dupla (Q6-R6) fica.
    planta: [
      "####################",
      "####################",
      "####o##########o####",
      "#ooo.oOo.######.####",
      "....................",
      "...Dd..OoO...d..##..",
      "...DD..OOO...D......",
      "....................",
      "#########..###oO####",
      "#..................#",
      "#########..#########",
      "#########..#########",
    ],
  },
  "livraria-kotonoha": {
    canal: "livraria-kotonoha",
    nome: "Livraria Kotonoha",
    emoji: "📚",
    interior: true,
    pintado: true,
    luzes: {
      S12: { cabeca: [1488,705], pe: [1488,905] },
    },
    // Lote 65 (refeita a pedido do dono, 01/12/2026: a 1ª tinha a parede da frente feita de estantes viradas para a rua): estantes
    // só nas paredes de dentro, a escada de madeira (C2-C5, difícil) que desce no cantinho dos funcionários atrás do balcão (C6-D8,
    // o banquinho C7; entra-se pela fresta D4-D5, na ponta de cima do balcão E5-E8), a escada de rodinhas na estante do fundo
    // (M2-M3, cai), 3 estantes duplas no meio (G-H e M-N ficam; a do meio, J4-K7, tomba), a poltrona (P4-P5, difícil), a mesinha
    // com o abajur (Q5-R5, racha), o carrinho de livros (Q6-Q7), 2 pilhas de livros (R7, S8: baixas), a vitrine com livros nos
    // suportes dos dois lados da porta de vidro (J9-K10, com o degrau), a jardineira na calçada (G11-H11, quebra) e o poste (S12).
    planta: [
      "####################",
      "##,#########O#######",
      "##,#########o#######",
      "##,...##.EE.##.,..##",
      "##,.#.##.eE.##.,dD##",
      "##..#.##.EE.##..o.##",
      "##,.#.##.EE.##.OOh##",
      "##..#.............h#",
      "#########..#########",
      "#########..#########",
      "......Vv............",
      "..................p.",
    ],
  },
  "ciclovia-do-rio-kamo": {
    canal: "ciclovia-do-rio-kamo",
    nome: "Ciclovia do Rio Kamo",
    emoji: "🚲",
    interior: false,
    pintado: true,
    luzes: {
      E3: { cabeca: [385,88], pe: [385,252] },
      S9: { cabeca: [1500,510], pe: [1500,695] },
      H3: { cabeca: [560,140], pe: [560,240] },
    },
    // Lote 65: em cima o muro de pedra com a escada (O1-P2) e a trilha de cascalho, a máquina de bebidas encostada no muro
    // (H3, racha), os chorões (troncos em B, K e S são #), o poste (E3); o rio raso no meio com as pedras-tartaruga (H5-H7,
    // difícil) de margem a margem; embaixo 3 bancos virados para a ciclovia (C9, J9, M9), as 2 bicicletas no paraciclo (O9,
    // P9: o paraciclo entorta junto), a lixeira (Q9), o outro poste (S9), a ciclovia (linha 10) e a escadinha que desce (D11-D12).
    planta: [
      "##############..####",
      "######MM######..####",
      "....p.Mm............",
      ".#........#.......#.",
      "~~~~~~~,~~~~~~~~~~~~",
      "~~~~~~~,~~~~~~~~~~~~",
      "~~~~~~~,~~~~~~~~~~~~",
      "##..................",
      "##bB.....bB.bBkkxXp.",
      "....................",
      "##................##",
      "###.#.............##",
    ],
  },
  "casas-machiya": {
    canal: "casas-machiya",
    nome: "Casas Machiya",
    emoji: "🏡",
    interior: true,
    pintado: true,
    luzes: {
      J7: { cabeca: [757,410], pe: [757,505] },
    },
    // Lote 65 (2ª rodada: na 1ª os quartos de tatame e o corredor de terra estavam fechados por mureta): o corredor de terra à
    // esquerda, do noren (C11-D11) à cozinha velha (fogão e pia ficam; a estante das panelas F2 cai), a mureta (E4-E6) e o degrau
    // aberto para a madeira (E7-E10), o porta-guarda-chuva (E11), a escada-cômoda (I-K 2-3; nada na frente), o jardim interno
    // (difícil; o bordo G6, a bacia e as pedras são #; entra-se pela falha da borda em H9) com a lanterna de pedra acesa à noite
    // (J7), a varanda em volta; à direita o quarto do fundo (entra por L5; o biombo N3 cai, o tokonoma fica, o bonsai R4 tomba),
    // o trilho das portas de correr abertas (M7-P7, difícil), o par de shōji que rasga (R6), a sala da frente (entra por L8-L10)
    // com a mesa baixa (O9, racha) e as almofadas, e o shōji da frente da varanda (H10, rasga).
    fora: [
      "x..................x",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "#####eE#####OOO#####",
      "#####EE#####OoO#####",
      "#...#......#.....o##",
      "#...#.,,,,,......O##",
      "##..#.#,.#,#....OoO#",
      "##....,..p,#,,,,####",
      "##....#.##,...,,...#",
      "#...........,YyYY,.#",
      "#.....OoOO#.,YYYY,.#",
      "##..v.##############",
      "##..################",
    ],
  },
  "ponte-da-baía": {
    canal: "ponte-da-baía",
    nome: "Ponte da Baía",
    emoji: "🌉",
    interior: false,
    pintado: true,
    luzes: {
      B7: { cabeca: [148,420], pe: [148,565] },
      K7: { cabeca: [815,420], pe: [815,565] },
      S7: { cabeca: [1510,420], pe: [1510,565] },
      J5: { cabeca: [744,320], pe: [744,395] },
    },
    // Lote 65: em cima a pista dos carros atrás da mureta (linhas 1 a 4) e a torre branca da ponte (as bases em B5-C5 e E5-F5);
    // o passeio de pedestres no meio, com 3 bancos virados para o mar (G5, L5, P5), a lixeira que cai (I5; a de O5 fica), a
    // máquina de bebidas encostada na mureta (J5), a bicicleta (R5), 3 postes (B7, K7, S7), os 2 canteiros (L8, P8-Q8, ficam),
    // o mirante que avança sobre o mar (L9-Q9) e os 2 binóculos de moeda no parapeito (E9, N10); a baía lá embaixo.
    planta: [
      "####################",
      "####################",
      "####################",
      "####################",
      ".##.##bBxm.bB.#bBkK.",
      "....................",
      ".p........p.......p.",
      "...........#...##...",
      "####o######......###",
      "~~~~~~~~~~###o####~~",
      "~~~~~~~~~~#######~~~",
      "~~~~~~~~~~~~~~~~~~~~",
    ],
  },
  "estação-minato-mirai": {
    canal: "estação-minato-mirai",
    nome: "Estação Minato Mirai",
    emoji: "🚉",
    interior: true,
    pintado: true,
    luzes: {
      T7: { cabeca: [1530,520], pe: [1520,650] },
      Q12: { cabeca: [1305,712], pe: [1305,935] },
    },
    // Lote 65 (2ª rodada: na 1ª o monitor da bilheteria e a caixa do quiosque estavam virados para o cliente): as escadas
    // rolantes (I-J 1-2) e a escada (L-N 1-2) descendo às plataformas, a fila das 5 catracas (H4-N4, difícil: passa-se por elas),
    // a bilheteria fechada à esquerda (atende-se pelo vidro; a porta dos funcionários é por trás), as máquinas de bilhete na
    // parede (só A7 e B6 racham), as 2 colunas, os 2 bancos de costas em volta do canteiro (I7, L7), o quiosque com a gôndola de
    // salgadinhos que tomba (P5-R5), os armários de moedas, a máquina de bebidas (T7) e a lixeira tripla (T9), a porta de vidro
    // automática (J10-K11) e a praça lá fora com a árvore no vaso (C12, cai) e o poste (Q12).
    fora: [
      "xx................xx",
      "xx................xx",
      "x..................x",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "########,,#,,,######",
      "########,,#,,,######",
      "######.........#####",
      "#######,,,,,,,######",
      "######.........eEE##",
      "#o....#..##..#....##",
      "o#....#.b##b.#....#m",
      "O.......B##B.......M",
      "...................x",
      "#########..#########",
      "##VV#####..#########",
      "##vV............p###",
    ],
  },
  "minato-motors": {
    canal: "minato-motors",
    nome: "Minato Motors",
    emoji: "🛠️",
    interior: true,
    pintado: true,
    luzes: {
      O11: { cabeca: [1142,765], pe: [1142,892] },
    },
    // Lote 65 (3ª rodada: nas outras o monitor da mesa de vendas olhava para o cliente e um carro tapava a porta): o salão com o
    // compacto azul (C4-D5, fica), o sedã branco que racha e amassa (F4-H5), o esportivo vermelho (B7-D8, fica), o tablado das
    // motos (difícil; a azul F6 fica, a vermelha G6 cai), o expositor de folhetos encostado na parede (J3, cai), o sofá (difícil) e
    // a mesinha de centro (L4-M4, racha), a mesa de vendas com o vendedor atrás e 2 cadeiras na frente (J6-L6, racha), o vaso (M9);
    // a passagem para a oficina (N5-N6), o elevador com o carro (P5-R7: passa-se por baixo entre as colunas), a bancada, o carrinho
    // de ferramentas (S4, cai), o macaco (P8), o tambor de óleo (S9) e a pilha de pneus (T8, cai); a porta de vidro (J10-K11) para a
    // calçada com os canteiros e o poste (O11). O portão de vidro dos carros (A10-D11) está fechado.
    fora: [
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "#########oO,,#######",
      "#.##.RrR...yY#.###o#",
      "#.##.RRR.......###.#",
      "#...,#o,.DdD...###.#",
      "####,,,,.,,..#.#.#.#",
      "####.........#.,...o",
      "#...........##....#O",
      "#########..#########",
      "#....###....##p.####",
      "....................",
    ],
  },
  "orla-minato-mirai": {
    canal: "orla-minato-mirai",
    nome: "Orla de Minato Mirai",
    emoji: "🌆",
    interior: false,
    pintado: true,
    luzes: {
      B4: { cabeca: [152,195], pe: [152,318] },
      G4: { cabeca: [488,195], pe: [488,318] },
      K4: { cabeca: [825,195], pe: [825,318] },
    },
    // Lote 65: a baía em cima, o deque de madeira com o gradil, 3 postes (B4, G4, K4) e 3 bancos virados para o calçadão (D4, H4,
    // L4); a plataforma da roda-gigante no canto (entra-se pelas catracas Q4-R4, difícil); na praça o estojo do violão e a caixa
    // de som do artista de rua (E6, F6: baixos, não bloqueiam), as bicicletas compartilhadas (I6 e K6 caem; a do meio fica), o
    // food truck de crepe (N5-Q6, racha), a lixeira bege (B7, cai), os canteiros; os 2 gramados com as mesas de piquenique (G8-H9,
    // M8-N9) e as árvores (troncos D9 e P9); embaixo a fachada dos prédios de vidro com as 3 entradas (B11, J11-K11, S11).
    planta: [
      "~~~~~~~~~~~~~~~#####",
      "~~~~~~~~~~~~~~~#####",
      "..............##..##",
      ".p.bB.pbB.pbB.##,,##",
      ".............RRRR...",
      ".#..hh..k#k..RrRR...",
      "#x................#.",
      "......TT....TT......",
      "...#..tT....tT.#....",
      "....................",
      "#.#######..#######.#",
      "####################",
    ],
  },
  "hotel-lumière": {
    canal: "hotel-lumière",
    nome: "Hotel Lumière",
    emoji: "🏨",
    interior: true,
    pintado: true,
    // Lote 65: o saguão (a recepção é outro canal): a grande escadaria de tapete vermelho subindo (I1-L3, difícil; nada na
    // frente), as portas abertas do salão de casamentos (Q2-R3), o tablado do piano de cauda (fica; o banquinho B4 é difícil),
    // as 4 poltronas em volta de 2 mesinhas (as poltronas B6 e B7 tombam, as mesinhas D6 e D8 racham; E6-E7 ficam), a mesa
    // redonda do meio com o arranjo de flores (J6-K7, racha e o vaso cai), as 2 palmeiras (O6, O8, caem), os 2 sofás de veludo
    // (difícil) com a mesinha (Q7, racha), o carrinho de malas (S6-S7, tomba); a porta giratória (J10-K11, difícil), as 2 portas
    // de vidro (F10, O10) e a entrada de carros lá fora com os 2 topiários (H12, M12).
    fora: [
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "#########,,#########",
      "#########,,#####..##",
      "########,,,,####..##",
      ".,##,...............",
      "....................",
      ".cYy,....DD...v,,,O.",
      ".c..,....dD....Yy.o.",
      ".CYy..........v,,,..",
      "....................",
      "#####.###,,###.#####",
      "#####.###,,###.#####",
      ".......#....#.......",
    ],
  },

  "rua-motomachi": {
    canal: "rua-motomachi",
    nome: "Rua Motomachi",
    emoji: "🌃",
    interior: false,
    pintado: true,
    luzes: {
      B5: { cabeca: [92,215], pe: [92,382] },
      G5: { cabeca: [512,262], pe: [512,382] },
      L5: { cabeca: [932,262], pe: [932,382] },
      B10: { cabeca: [130,612], pe: [130,752] },
      R10: { cabeca: [1432,612], pe: [1432,752] },
    },
    // Lote 65 (2ª rodada: na 1ª a fileira de lojas de baixo deixava uma calçada presa atrás dela, com o café): as lojas de cima
    // com as portas para a calçada, 3 postes (B5, G5, L5), o floreira que racha (D5-E5; a de Q5-R5 fica), o banco (I5), a
    // bicicleta no paraciclo (N5, cai), o cavalete de giz (P5, cai); a rua de tijolos (linhas 6 e 7); na calçada de baixo a
    // floreira de hortênsias (E9-G9, racha), os 2 postes (B10, R10) e o terraço do café com as cadeiras (difícil), as 2
    // mesinhas (K10, N10) e o guarda-sol (L10), que tombam; as lojas de baixo viradas para a calçada.
    planta: [
      "####################",
      "####################",
      "####################",
      "####################",
      ".p.Oo.p.bB.p.k.o##..",
      "....................",
      "....................",
      "....................",
      "....OoO.............",
      ".p.......,du,d...p..",
      "####################",
      "####################",
    ],
  },
  "recepção-lumière": {
    canal: "recepção-lumière",
    nome: "Recepção do Lumière",
    emoji: "🛎️",
    interior: true,
    pintado: true,
    // Lote 65 (2ª rodada: na 1ª o monitor do concierge olhava para o hóspede): o balcão de mármore (G4-O5) com os 3 monitores
    // virados para dentro e o corredor dos funcionários atrás (linha 3; entra-se pela portinhola F4), o painel das chaves e a
    // porta do escritório no fundo, a porta do guarda-malas (C2-C4) e o carrinho de malas (E5-E6, tomba), a mesa do concierge
    // (B7-D8; o monitor D7 quebra), a fila de pedestais com cordão (H6, J6, K7, I8, G8, I9: baixos, caem), os 2 elevadores
    // (nada na frente), os achados e perdidos (R6-S7, cai), o vaso alto (Q7, cai), a sala de espera com as 2 poltronas e o
    // sofá (difícil) e a mesinha (O9-P9, racha), e o arco para o saguão (I11-J12).
    planta: [
      "####################",
      "####################",
      "#####..........#####",
      "###..,#########.####",
      "##..O.#########....#",
      "##,.o..h.h.......Ee#",
      "###o......h.....vEE#",
      "####..h.h....,...,,#",
      "#.......h....,Yy.,,#",
      "##...........,...,,#",
      "########..##########",
      "########..##########",
    ],
  },

  "quartos-lumière": {
    canal: "quartos-lumière",
    nome: "Quartos do Lumière",
    emoji: "🛏️",
    interior: true,
    pintado: true,
    luzes: {
      J5: { cabeca: [787,300], pe: [787,415] },
    },
    // Lote 65 (2ª rodada: na 1ª as portas da parede de baixo davam para uma faixa de chão sem acesso e as máquinas olhavam para
    // ela): o corredor dos quartos (linhas 6-8), as 4 portas de cima (F5, H5, L5, O5) e as 4 aberturas da parede de baixo (linha 8),
    // os 2 elevadores à esquerda (entra-se por A8-C8), o aparador com o vaso de flores (D5, o vaso quebra), os 2 vasos de planta
    // (G5, Q5, caem), a máquina de gelo (I5, fica) e a de bebidas (J5, racha), o carrinho do serviço de quarto (M5-N5, tomba), o
    // carrinho da arrumação (P5, tomba), as 2 poltronas do canto da janela (difícil) e a mesinha redonda (S6, racha).
    planta: [
      "####################",
      "####################",
      "####################",
      "######V#############",
      "###v#.v.#m#.oO.ov###",
      "###.............V,d#",
      "###...............D#",
      "...................#",
      "####################",
      "####################",
      "####################",
      "####################",
    ],
  },
  "aquário-umi-no-hoshi": {
    canal: "aquário-umi-no-hoshi",
    nome: "Aquário Umi no Hoshi",
    emoji: "🐠",
    interior: true,
    pintado: true,
    // Lote 65: o túnel de vidro (C1-D10, sai por cima e por baixo) no meio do tanque grande, o tanque de parede em cima, os 3
    // tanques de águas-vivas (só o rosa, H4-H5, racha e faz a poça), o tanque de toque (J6-K6), os 2 bancos (H7, M7, racham), a
    // lojinha com as prateleiras de pelúcia (J8-L9, caem; o funcionário entra pela abertura I8 e fica em I9, a caixa virada para
    // ele), a lixeira (N10, tomba), a arquibancada (difícil, fixa: a rachadura quase não aparece) com as escadas Q2 e R9, a piscina dos
    // golfinhos e as portas automáticas (J12-K12).
    fora: [
      "xx..xxx.......xxxxxx",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "x..................x",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "##..################",
      "##..###.......#,,~~~",
      "##..##...##...#,,~~~",
      "##..##.O.##.#.#,,~~~",
      "##..##.o....#.#,,~~~",
      "##..##...##...#,,~~~",
      "##..##.b....b..,,~~~",
      "##..##.#.EeE#..,,~~~",
      "##..##.#.EEE##.,,,~~",
      "##..##..#####x...###",
      "#..................#",
      "#########..#########",
    ],
  },
  "padaria-croissant-de-lune": {
    canal: "padaria-croissant-de-lune",
    nome: "Padaria Croissant de Lune",
    emoji: "🥐",
    interior: true,
    pintado: true,
    // Lote 65: a prateleira de pães no fundo (fica) e a da parede esquerda (B3-C7, duas: B4 e B6, tomba), a mesa-ilha com os
    // cestos (F5-J7, duas metades: G6 e J6, racha e os cestos caem), o balcão com a vitrine de doces e a caixa virada para dentro
    // (M5-R7; o funcionário passa pelo piso de ladrilho em volta, L4-M4 e S4-S7), a cozinha aberta: o forno, a mesa de sovar,
    // o carrinho de esfriar pães (M2-N3, cai) e os sacos de farinha (S2-S3, rasgam); as 2 mesinhas da vitrine (D8, M8, tombam)
    // com as cadeiras (difícil), a porta (I9-J10) e, na calçada, o banco (difícil) e o cavalete de giz (Q11, cai).
    fora: [
      "xx.................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "xxxxxxxx..xxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "############OO####O#",
      "#EE#########oO###.o#",
      "#eE.#######........#",
      "#EE..DDDDD..######.#",
      "#eE..DdDDd..######.#",
      "#E...DDDDD..######.#",
      "#.,d,......,d,.....#",
      "###D####..##########",
      "########..##########",
      "##..........,,,.o..#",
      "....................",
    ],
  },
  "confeitaria-ribbon": {
    canal: "confeitaria-ribbon",
    nome: "Confeitaria Ribbon",
    emoji: "🍰",
    interior: true,
    pintado: true,
    // Lote 65: a vitrine de bolos (D4-L5: a parte dos bolos, D4-G5, estilhaça; os macarons e as tortas ficam) e o balcão com a
    // caixa virada para dentro (M4-Q5), o corredor dos funcionários atrás (linha 3, entra-se pela ponta direita R3-R4), a cozinha
    // pela porta do fundo (K1-K2) com a batedeira e o carrinho de esfriar (L1-L2, tomba), o aparador com flores (C4-C5), a torre
    // de macarons na mesinha (J7-K8, cai), as 4 mesas do salão de chá com as cadeiras (difícil; F7 e N9 tombam), a estante de
    // caixas de presente (S4-T9, duas: S5 e S8, cai) e a porta de vidro (J11-K11) com os 2 vasos de rosas na calçada.
    fora: [
      "x..................x",
      "x..................x",
      "x..................x",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "##########.O########",
      "##########.o########",
      "#..................#",
      "#.#OoOo##########.EE",
      "#.#OOOO##########.eE",
      "#.................EE",
      "#...,dD,.OO.,##,..EE",
      "#........oO.......eE",
      "#...,##,....,dD,..EE",
      "#..................#",
      "#########..#########",
      "....................",
    ],
  },
  "floricultura-hanakotoba": {
    canal: "floricultura-hanakotoba",
    nome: "Floricultura Hanakotoba",
    emoji: "💐",
    interior: true,
    pintado: true,
    luzes: {
      S11: { cabeca: [1507,548], pe: [1507,850] },
    },
    // Lote 65: as prateleiras de vasos nas paredes (3 vasos quebram: J1, B3, S3), o aparador, o limoeiro no vaso (B6), a geladeira
    // de flores com porta de vidro (N2-Q3, duas: O3 e Q3, racha), a mesa de montar buquês (F5-K6, duas: G5 e J5, racha), o balcão
    // em L com a caixa virada para dentro (N5-Q7; atrás dele O5-R7, entra-se pela linha 4, entre a geladeira e o balcão), a frente
    // aberta da loja (I8-K8) e,
    // na calçada, as 2 escadinhas de baldes de flores (F9-H11 e M9-O11, tombam), a bicicleta de entrega (B10-D11, cai), o regador
    // (difícil), o vaso de barril (R9-R10), o canteiro com a cerejeira à esquerda e o poste (S11).
    fora: [
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "#########v##########",
      "#############GGGG###",
      "#v###########GgGg#v#",
      "###...............##",
      "###..DdDDdD..#....##",
      "##...DDDDDD..####.##",
      "##...........####..#",
      "########...#########",
      "###..OOO....OOO..#..",
      ".KKK.OoO....OoO.,#..",
      ".KkK.OOO....OOO...p.",
      "....................",
    ],
  },
  "banco-mitsuboshi": {
    canal: "banco-mitsuboshi",
    nome: "Banco Mitsuboshi",
    emoji: "🏦",
    interior: true,
    pintado: true,
    // Lote 65 (2ª rodada: na 1ª as cadeiras de espera olhavam para a porta): as mesas dos funcionários no fundo, o corredor deles
    // (linha 3; entra-se pela portinhola D4 ou pela ponta direita Q3-Q5), o balcão dos 5 guichês com os monitores virados para
    // dentro (E4-P5), as 3 fileiras de cadeiras azuis viradas para o balcão (difícil; as do meio, F7-I7 e K7-N7, tombam), os 3
    // caixas eletrônicos (B5-B10, fixos: a rachadura do B7 é pequena demais), o expositor de folhetos (D7-D8, cai), a cabine do empréstimo (a mesa R7 racha
    // com o monitor; a cadeira do atendente fica presa atrás da mesa, #), a máquina de senhas (G10-G11, racha), o bebedouro (N10-N11),
    // os 2 vasos (F11, O11, caem) e a porta automática (J11-K11).
    fora: [
      "xx.................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "x..................x",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "####################",
      "####################",
      "##................##",
      "##..############...#",
      "##..############...#",
      "##...,,,,.,,,,.#####",
      "##.o.CcCc.CcCc.#DdD#",
      "##.O...........#,,.#",
      "##...,,,,.,,,,.#...#",
      "##..V.o......#.....#",
      "####VvO.#..#.#vV####",
      "####............####",
    ],
  },
  "hospital-minato": {
    canal: "hospital-minato",
    nome: "Hospital Geral Minato",
    emoji: "🏥",
    interior: true,
    pintado: true,
    luzes: {
      Q5: { cabeca: [1345,330], pe: [1300,420] },
    },
    // Lote 65 (3ª rodada: na 1ª as cadeiras olhavam para a porta, o corredor dos funcionários da recepção e o corredor dos
    // consultórios ficavam fechados; na 2ª o cantinho das crianças só abria para a calçada): a recepção com os 3 monitores virados
    // para dentro (A5-G5; os funcionários sentam em B4, D4, F4 e entram pela ponta direita G4), o vaso do canto (H3, cai), a TV e
    // as cadeiras viradas para ela (difícil; o banco do meio, J6-K6, tomba), o jardim interno pela porta de vidro (N3-O3) com o
    // banco (P2-Q2, racha), as máquinas de bebida (Q4-Q5, a rosa racha), a cadeira de rodas (Q7) e a maca (Q8-Q9), que tombam, a
    // passagem para o corredor dos consultórios (R7-R10 para S/T), o vaso (O10, cai), o cantinho das crianças (aberto para a
    // direita; a mesinha C9-D9 racha) e a porta automática (I11-J11).
    fora: [
      ".............xxxxxxx",
      ".............xxxxxxx",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "....................",
      "xxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxx",
    ],
    planta: [
      "#############.....##",
      "#######V#####..bB###",
      "#######v.......#####",
      "#,.,.,..........M#.#",
      "#######,,,,,,..#m#.#",
      ".......,,cC,,,..M#..",
      "#####...........o...",
      "#.,,...,,,,,,,..o.#.",
      "..yY..........V.O.#.",
      "..,,..........v...#.",
      "########..##########",
      "....................",
    ],
  },
  "estação-de-sapporo": {
    canal: "estação-de-sapporo",
    nome: "Estação de Sapporo",
    emoji: "🚉",
    interior: true,
    pintado: true,
    luzes: {
      Q7: { cabeca: [1308,450], pe: [1290,590] },
      R12: { cabeca: [1382,770], pe: [1382,905] },
    },
    // Lote 65 (2ª rodada: na 1ª as lojinhas eram caixas fechadas, sem entrada, e as telas das caixas viradas para o cliente): a
    // escada para as plataformas (H1-M2, difícil), as 4 catracas (linha 3, difícil: passa-se por elas), as 2 colunas (G3-G5, O3-O5),
    // as 2 lojinhas de lembrancinhas abertas para o saguão (estantes; os 2 balcões com caixa saíram a pedido do dono, 01/12/2026, e o
    // chão continua em B5 e B8; a mesinha de cima, C5-D5, é baixa: difícil; a mesinha de baixo, C8, tomba), a
    // árvore de inverno no canteiro (J7-L8), os 2 bancos (H7, N7, racham), as 3 máquinas de bilhete (Q, R, S 4-5: só a do meio fica),
    // a máquina de bebidas (Q6-Q7), os armários de moedas (R7-T8), a lixeira (O8, cai), a porta automática (I10-L11), o porta-guarda-
    // chuva lá fora (M11, tomba), a calçada com os montes de neve (difícil; o canto atrás do poste, S12-T12, fechado) e o poste (R12).
    planta: [
      "#######,,,,,,#######",
      "#######,,,,,,#######",
      "#####.#,,,,,,,#.####",
      "#####.#.......#.O#O#",
      "#.,,..#.......#.o#o#",
      "#####...........M###",
      "#####..b.###Bb..m###",
      "#.d....B.###..x..###",
      "....................",
      "########....########",
      "########....o#######",
      ",,,,,,,.......,,,p##",
    ],
  },
  "parque-odori": {
    canal: "parque-odori",
    nome: "Parque Odori",
    emoji: "🎆",
    interior: false,
    pintado: true,
    luzes: {
      J6: { cabeca: [728,298], pe: [728,440] },
      C9: { cabeca: [162,528], pe: [165,680] },
    },
    // Lote 65: a avenida com a faixa em cima (livre) e o pé da torre de TV (R1-T3, com o prédio), o caminho que sobe à esquerda
    // (coluna C) e o que desce à direita (Q-R 9-12), os gramados de neve (difícil), as árvores e os arbustos (#), o castelo e o urso
    // de neve (F-J e L-N 2-4, fixos), a escultura pela metade com a escada e as pás (Q3-R5, desmorona; a escada encostada em P4 fica difícil para não fechar o gramado de cima), as 2 barracas viradas para o
    // calçadão (milho D5-F6, bebidas N5-O6; tombam), o banco (H6) e o poste (J6), a lixeira tripla (K6-L6), a mesinha alta (I8-I9),
    // o poste de baixo (C9), os 2 bancos virados para o calçadão (E9-F9, M9-N9) e as 3 esculturas de gelo no pedestal (cisne G10-H11,
    // estrela I10-I11, peixe J10-K11; quebram uma a uma).
    planta: [
      ".................###",
      ",#.,################",
      ",,.,,#####,###,,OO##",
      "#,.,######,###,,oO##",
      "#,.SsS,,,,,,,SS,,O##",
      ",,.SSS.b.pxX,sS....#",
      "....................",
      "........d...........",
      ",,p,bB,,D,,,bB,,..,,",
      ",,##,,OOOOO,,,,,..,#",
      "#,,,,,oOooO,,##,..##",
      ",,,#,,,,,,,,,##,..##",
    ],
  },
  "pista-de-patinação": {
    canal: "pista-de-patinação",
    nome: "Pista de Patinação",
    emoji: "⛸️",
    interior: false,
    pintado: true,
    luzes: {
      B5: { cabeca: [130,195], pe: [130,350] },
      S5: { cabeca: [1465,190], pe: [1465,345] },
    },
    // Lote 65 (2ª rodada: na 1ª os bancos davam as costas para a pista e as barracas abriam para a beirada de baixo): a mureta da
    // pista em volta (#) com a entrada J7-K7, o gelo (E4-P6, difícil), o deque com o tapete de borracha, a caixa de som (D2), os 2
    // postes (B5, S5), a lixeira (S6, cai), a cabine de aluguel de patins à esquerda (A8-D11, aberta para o meio, fica), a sapateira
    // (F10-G10, tomba), os 2 bancos virados para a pista (H10-J10, K10-M10, racham), as 2 mesinhas altas (P9-P10, O10) e a barraca de
    // chocolate quente à direita (Q9-S10 e R8-S8, desmorona); passa-se entre a mureta e as cabines por D7-D8 e Q7-Q8; a neve e as árvores em volta (difícil e #). Os postinhos do varal de luzes são
    // finos e ficam livres.
    planta: [
      "####################",
      ",#,#..............##",
      ",..##############..,",
      ",..#,,,,,,,,,,,,#..,",
      ",p.#,,,,,,,,,,,,#.p,",
      ",..#,,,,,,,,,,,,#.x,",
      ",...#####,,#####...,",
      "###..............SS#",
      "####...........dSsS#",
      "####.oOBbBBbB.dDSSS#",
      "####............####",
      ",,,,,,,,,,,,,,,,,,,,",
    ],
  },
  "onsen-jōzankei": {
    canal: "onsen-jōzankei",
    nome: "Onsen Jōzankei",
    emoji: "♨️",
    interior: false,
    pintado: true,
    luzes: {
      I6: { cabeca: [690,360], pe: [690,470] },
    },
    // Lote 65: o salão de descanso da pousada à esquerda (piso de madeira, sem teto; sai-se para as banheiras pelas portas de correr
    // abertas em G6-G7), a geladeira de leite (B3-B4, racha), a estante de yukata (D3-E4, tomba), as 2 poltronas de vime (B5-C5, E5:
    // difícil, ficam) viradas para a mesinha baixa (D5-D6, racha), a mesa de pingue-pongue (C7-E9, racha) com chão livre nas 2 pontas,
    // os 2 bancos baixos (F7-F8, G9-G10, racham); lá fora o chão de pedra, o lavatório com as torneiras (H3-K3) e os banquinhos (difícil),
    // a lanterna de pedra acesa à noite (I6), o suporte dos baldes (J9-K10, tomba), a banheira grande (água, desce-se pelos degraus L7)
    // e a pequena (degraus O10-P11), as pedras em volta, a cerca de bambu e a mata nevada (#).
    planta: [
      "####################",
      "####################",
      "#GEeE.##############",
      "#gEEE.#,,,,#~~~~####",
      "#,,y,.#.#.#~~~~~~###",
      "#..Y....p.#~~~~~####",
      "#.DDDb....#,########",
      "#.DdDB.#.....#######",
      "#.DDDBb##oO..#~~~~##",
      "#.....B##OO..#,,####",
      "########......,,..##",
      "########.###.....###",
    ],
  },
  "sushi-bar-otaru": {
    canal: "sushi-bar-otaru",
    nome: "Sushi Bar Otaru",
    emoji: "🍣",
    interior: true,
    pintado: true,
    luzes: {
      R12: { cabeca: [1365,718], pe: [1365,910] },
    },
    // Lote 65 (2ª rodada: na 1ª o balcão do caixa estava colado na parede da frente, de frente para ela, e o monitor virado para o
    // cliente): o aquário de caranguejos e vieiras (B2-D4, racha), as 3 cabines com os sofás (difícil) virados para a mesa (a do meio,
    // L2-L3, racha), o balcão do caixa em pé (B6-B9; o funcionário passa pela coluna A, entrando por cima), a esteira oval no meio
    // (fixa; a área do chef ficou cheia de bancadas na arte, sem corredor, então é fechada), a vitrine de peixe (H6-J6, racha) e as
    // pilhas de pratos (N6-O6, quebram), as banquetas em volta (difícil; G8, M8 e R7 tombam), a porta de correr com a noren (J10-L11)
    // e a calçada com os montes de neve (difícil) e o poste (R12; o canto depois dele, S12-T12, fechado).
    planta: [
      "####################",
      "#OOO.,##,,,D,,,##,.#",
      "#OoO.,##,,,d,,,##,.#",
      ".OOO...............#",
      "....#############,.#",
      ".#.,###OoO###oO##,.#",
      ".#.,#############c.#",
      ".#..,.c,.,,.c,,.,..#",
      ".#.................#",
      "#########...########",
      "#########...########",
      ",,,,..........,,,p##",
    ],
  },
  "chocolateria-shirayuki": {
    canal: "chocolateria-shirayuki",
    nome: "Chocolateria Shirayuki",
    emoji: "🍫",
    interior: true,
    pintado: true,
    // Lote 65 (3ª rodada: na 1ª o balcão estava colado na parede de vidro, sem passagem para o funcionário; na 2ª a porta da fábrica
    // dava na mesa de embalagem): a fábrica em cima, com as prateleiras de insumos na parede (fixas), a temperadeira (D3-F4), a mesa de
    // aço (H3-K4), o carrinho de resfriar (M2-N3 e M4, tomba) e a mesa de embalagem (O3-R4), o corredor da fábrica (linha 5) e a parede de
    // vidro (linha 6) com a porta da equipe em O6; o corredor do funcionário atrás do balcão (linha 7), a vitrine de chocolates (E8-G8,
    // racha; o resto da vitrine e o balcão do caixa ficam), a estante de caixas de presente na parede da esquerda (B7-C9, cai), a mesa
    // redonda (I10-J10, fica) com a torre de presentes (I9-J9, desaba), o balcão de chocolate quente na parede da direita com as 3
    // banquetas (Q8, R8, R9, tombam), a porta de vidro (J11-K11), a calçada com o banco virado para a rua (O12-P12, racha; ele fecha a calçada estreita, então o
    // trecho depois dele, Q12-T12, fica fechado) e a neve.
    planta: [
      "####################",
      "############O#######",
      "#..###.####.oO####.#",
      "#..###.####.O.####.#",
      "#..................#",
      "##############.#####",
      "#EE...............##",
      "#eE.OoO########.cc##",
      "#EE.....oO.......c##",
      "#.......##........##",
      "#########..#########",
      ",.............bB####",
    ],
  },
  "pet-shop-nekomimi": {
    canal: "pet-shop-nekomimi",
    nome: "Pet Shop Nekomimi",
    emoji: "🐈",
    interior: true,
    pintado: true,
    // Lote 65 (2ª rodada: na 1ª o canto da tosa era raso demais e o portão dava direto na banheira): as baias de vidro na parede
    // da esquerda (B2-D9, fixas, com os gatinhos e o shiba), o canto da tosa atrás da mureta (mesa de tosa, banheira, o secador
    // no pedestal K3, tomba, e a estante de toalhas na parede; o corredor da tosa na linha 4 e o portão em J5), a pirâmide de
    // caminhas (G6-I6, desaba), a arara de roupinhas (K6-M6, tomba), as 2 estantes de ração no meio (a da esquerda, F7-H8, cai; a
    // outra fica), a árvore de gato no canto (Q2-Q4 e P3-P4, tomba), o canto em O5 onde a mureta acaba (passagem para o caixa), o balcão com o caixa de costas para o cliente e o gato dormindo (P6-Q9;
    // o funcionário passa pela coluna R), a estante de roupinhas na parede da direita (S, fixa), a porta (K10-K11) e a calçada.
    planta: [
      "####################",
      "################O###",
      "#######.##o####Oo.##",
      "#####.........#OO.##",
      "#########.####....##",
      "####..OoO.OoO..##.##",
      "####.EeE..###..##..#",
      "####.EEE..###..##..#",
      "####...........##..#",
      "##########.#########",
      "##########.#########",
      "....................",
    ],
  },
  "zoológico-maruyama": {
    canal: "zoológico-maruyama",
    nome: "Zoológico Maruyama",
    emoji: "🦒",
    interior: false,
    pintado: true,
    luzes: {
      I5: { cabeca: [668,258], pe: [670,420] },
      M10: { cabeca: [993,562], pe: [993,758] },
      M5: { cabeca: [1008,330], pe: [1008,430] },
    },
    // Lote 65: o recinto dos pinguins em cima à esquerda (rochas, lago, o vidro com o corrimão; fixo) e o do urso-polar à direita
    // (fosso, mureta), a ilha de neve com as árvores, o poste (I5), a cerca de madeira, a lixeira (L5, cai) e a máquina de bebidas
    // (M4-M5, racha), o caminho que entra pela esquerda (A6-A7) e sai pela direita (T5) e o que desce (I11-J12), os 3 bancos virados
    // para o caminho (F5-G5, O5-P5, N7-O7, racham), o quiosque de lanches aberto para o caminho (B7-F9, duas metades que desabam), a
    // lixeira do quiosque (B10, cai), o mapa de cores (J9-K10, tomba) na ilha com o outro poste (M10), a girafa atrás da cerca alta
    // (P-T, fixa), e a neve (difícil) e as árvores (#) em volta.
    planta: [
      "####################",
      "####################",
      "####################",
      "############M#######",
      "#####bB.p##xm#Bb....",
      ",.......,,,......###",
      ".SSSS#.......bB#####",
      "#SsSsS#....#...#####",
      "#SSSSS...Oo#...#####",
      ",xX.....,OOOp..,####",
      ",.,,,#,,...,,.,,####",
      "#,##,#,#..##########",
    ],
  },
  "lago-shikotsu": {
    canal: "lago-shikotsu",
    nome: "Lago Shikotsu",
    emoji: "🏞️",
    interior: false,
    pintado: true,
    luzes: {
      F7: { cabeca: [440,468], pe: [425,552] },
      R8: { cabeca: [1420,430], pe: [1420,585] },
    },
    // Lote 65 (2ª rodada: na 1ª a casinha de aluguel estava em cima do começo do píer e os bancos davam as costas para o lago): o
    // lago (água) com as pedrinhas da beira (difícil), o píer de 2 casas (J2-K8, ponte) com os 3 pedalinhos de cisne na água (o
    // azul, H3-I4, racha; os outros ficam na água), a casinha de aluguel ao lado do píer (G6-H7, fixa) com o balcão virado para o
    // acampamento, as 2 barracas (B7-C8 e D6-D7, desabam; entre a verde e o lampião, E6-E7, passa-se para a beira), a fogueira (D8, fixa; a borda
    // de pedras em E8 e os troncos, difícil), a mesa de camping
    // (G8, racha) com as 2 cadeiras (F8, H8, tombam), o lampião no poste (F7, tomba), o caminho de cascalho de lado a lado com o
    // ramal até o píer, os 2 bancos virados para o lago (N8-O8, P8-Q8, racham), o poste (R8), a lixeira (S8, cai), a neve (difícil)
    // e as bétulas e os pinheiros nas beiradas (#).
    planta: [
      "#~~~~~~~~~~~~~~~~~~#",
      "#~~~~~~~~==~~~~~~~~#",
      "#~~~~~~OO==~~~~~~~~#",
      "#,~~~~~Oo==~~~~~~~~#",
      "#,,,,~~~~==~~~~~~~,#",
      "##,S,,##,==~~~~,,,,#",
      "#SSs,l###==#,,,,,,,,",
      ",sS#,cdc,==,,bBBbpx,",
      ",..,,...,...........",
      "............,,,,,###",
      "#,##,,##,,,,##,#,###",
      "####,###,,,###,#,,##",
    ],
  },
  "academia-polaris": {
    canal: "academia-polaris",
    nome: "Academia Polaris",
    emoji: "🏋️",
    interior: true,
    pintado: true,
    // Lote 65 (3ª rodada: na 1ª a recepção dava as costas para a sala e o banco olhava para a parede; na 2ª o banco virou um sofá
    // olhando para a parede): a janela com a cidade nevada em cima, as 4 esteiras viradas para ela (G3-M4, fixas), a área de pesos
    // no tapete de borracha (o suporte de halteres na parede, B4-B6, cai; o rack de barra D3-E4 e os 2 bancos de supino, fixos), as
    // 2 bicicletas (H6-H8, J6-J8, tombam) e o remo (L6-L8, fixo), o rack de bolas e colchonetes (O3-P5, tomba), o canto de dança com
    // o espelho e a barra na parede da direita e a caixa de som no tripé (S3, tomba), a recepção paralela à parede da esquerda (C8-C11)
    // com o funcionário e a cadeira entre ela e a parede (coluna B, entrando por cima) e o monitor de costas para o cliente, o
    // bebedouro (D10-D11, tomba), o banco virado para a sala (F11-I11, difícil) e a porta de vidro com o saguão dos armários (L10-O12).
    planta: [
      "####################",
      "##################O#",
      "##.##.#######.OO..o#",
      "#O.##.#######.oO...#",
      "#o.##.........OO...#",
      "#O.....O.O.#.......#",
      "#..##..o.o.#.......#",
      "#.#....O.O.#........",
      "#.#.................",
      "#.#o........###.....",
      "#.#O.,,,,...........",
      "###########....#####",
    ],
  },
  "mirante-moiwa": {
    canal: "mirante-moiwa",
    nome: "Mirante do Monte Moiwa",
    emoji: "🌌",
    interior: false,
    pintado: true,
    luzes: {
      E5: { cabeca: [392,205], pe: [392,345] },
      S7: { cabeca: [1475,395], pe: [1475,545] },
    },
    // Lote 65: o deque de madeira e pedra do mirante, a estação do teleférico à direita com a cabine dentro (fixa; entra-se pela
    // porta larga P5-S5), o quiosque de café aberto para o deque (J3-L4, desaba), a lixeira (I4, cai), o caminho de pedra que vem
    // da cerca (D3-E4), os 2 postes (E5, S7), o sino da felicidade no arco (G6-I6, fixo) sobre o tablado redondo com degraus
    // (G7-I7, difícil), o corrimão dos cadeados (J6-L7, entorta), os 3 bancos de costas para a estação e virados para a cidade
    // (D8-E9, J8-K9, O8-P9, racham), as 2 lunetas no corrimão olhando a cidade (F9-F10, N9-N10, tombam), o corrimão de vidro na
    // beira (fixo) com a cidade nevada lá embaixo, e a neve, as pedras e os pinheiros à esquerda (difícil e #).
    planta: [
      "####################",
      "#####,##,###########",
      "###..,,,,SSS########",
      "##,.....xSsS####.###",
      "###,p..............#",
      "###,..###OoO........",
      "##,...,,,OOO......p.",
      "#,.BB....BB...Bb...#",
      "##.bBO...bB..O....##",
      "#####oO......o.#####",
      "####################",
      "####################",
    ],
  },
  "campus-central": {
    canal: "campus-central",
    nome: "Campus Central",
    emoji: "🎓",
    interior: false,
    pintado: true,
    luzes: {
      F6: { cabeca: [465,315], pe: [465,445] },
      O6: { cabeca: [1140,315], pe: [1140,445] },
      S3: { cabeca: [1452,165], pe: [1452,250] },
    },
    // Lote 65 (Universidade Seiran): a praça do campus com os 2 prédios de tijolinho em cima (as escadarias D3-G3 e N3-Q3, difíceis,
    // até as portas de vidro) e a torre do relógio no meio (fixa), a fonte redonda (I6-L8: o centro bloqueia, a bacia é água), as
    // ginkgos nos canteiros redondos (H5, M5, E9, P9 e as das beiradas), o mural de panfletos (C5-D6, cai), os 4 bancos (J5, G7, N7,
    // J9; o de baixo olha para o caminho de baixo, de costas para a fonte; racham), as 2 lixeiras (G9, N9, caem), as bicicletas no
    // bicicletário (Q6-S6, tombam), a máquina de bebidas encostada no prédio (S3, racha), os 2 postes (F6, O6) e os gramados dos
    // cantos de baixo atrás da cerca viva baixa (difícil).
    planta: [
      "####################",
      "##################M#",
      "###,,,,######,,,,#m#",
      "....................",
      "..OO...#.bB.#...###.",
      "##oO.p..~##~..p.kKK#",
      "......b.~##~.b......",
      "........~~~~........",
      "....#.x..bB..x.#....",
      "#,,,,,........,,,,,#",
      "#....,........,....#",
      "....#,........,#....",
    ],
  },
  "auditório": {
    canal: "auditório",
    nome: "Auditório",
    emoji: "🏛️",
    interior: true,
    pintado: true,
    // Lote 65 (Universidade Seiran; 2ª rodada: na 1ª os corredores entre os blocos de poltronas eram uma frestinha e a cadeira da mesa
    // de som ficava dentro da parede): a tela de projeção em cima, o palco (D4-R5) com as 2 caixas de som no tripé (E3-E4, P3-P4,
    // tombam), o púlpito com microfone (G4, tomba), a mesa da banca com as 3 cadeiras atrás (J3-L4, racha), o arranjo de flores no
    // suporte (N3-N4, cai), as 6 fileiras de poltronas viradas para o palco em 3 blocos (difícil; 3 da última fileira, I9, L9, Q9,
    // rasgam), os corredores (B, G, N, S), a mesa de som de frente para o palco (J11-L11, fixa; a cadeira atrás dela fica presa no
    // recuo da parede, fechada) e as 2 portas duplas em baixo (C11-D12, Q11-R12). As janelas dos lados mostram as cerejeiras lá fora.
    planta: [
      "####################",
      "####################",
      "####O####DDD#O#O####",
      "##..o.o..dDD.o.o..##",
      "##.................#",
      "#..,,,.,,,,,,.,,,,.#",
      "#..,,,.,,,,,,.,,,,.#",
      "#..,,,.,,,,,,.,,,,.#",
      "#.,,,,.,c,,c,.,,c,.#",
      "#..................#",
      "#........###.......#",
      "##..############..##",
    ],
  },
  "salas-de-aula": {
    canal: "salas-de-aula",
    nome: "Salas de Aula",
    emoji: "📖",
    interior: true,
    pintado: true,
    // Lote 65 (Universidade Seiran): o quadro branco com rabiscos e a tela de projeção na parede de cima, a mesa do professor (H4-J4)
    // com o notebook de costas para a turma e a cadeira dele atrás (I3, difícil), o vaso (D3, quebra), o carrinho do projetor
    // (M3-M4, tomba) e a arara de casacos (R3-S4, cai); as mesas compridas em 4 fileiras e 2 colunas (cadeiras do lado de baixo,
    // viradas para a mesa e o quadro: difícil; a 1ª da esquerda, E5-H5 com as cadeiras E6-G6, e a 2ª da direita, J7-N7, racham),
    // o corredor do meio (I) e o da janela (C), o canto do trabalho em grupo (Q8-R9, fixo) com as cadeiras em volta, as lixeiras
    // de reciclagem (S5), a parede de vidro com as ginkgos lá fora e a porta aberta em baixo (J12-K12).
    planta: [
      "####################",
      "####################",
      "###v##..,..#O####OO#",
      "##.....###..o....oO#",
      "##..dDdD.#####....##",
      "##..ccc,.,,,,,.....#",
      "##.#####.dDdDD..,,.#",
      "#..#####.#####.,##,#",
      "#..,,,,,.,,,,,.,##,#",
      "#..#####.#####..,,.#",
      "#..,,,,,.,,,,,.....#",
      "#########..#########",
    ],
  },
  "biblioteca-central": {
    canal: "biblioteca-central",
    nome: "Biblioteca Central",
    emoji: "📚",
    interior: true,
    pintado: true,
    // Lote 65 (Universidade Seiran): um andar da biblioteca. A escada para o andar de cima (B1-C3, difícil), as estantes na parede
    // de cima (F1-N2) e na da direita (T), os vasos (E3, K3), a sala de estudo em grupo de vidro (só se entra pela porta de vidro,
    // Q3-R3, onde ficam as cadeiras da mesa redonda), as 3 estantes soltas (J4-K8 e P4-Q8 tombam, cada uma em 2 partes; a do meio,
    // N4-N8, fica), as 2 mesas de estudo com abajures verdes (a de cima, D5-H5, fixa; a de baixo, D8-H8, racha em 2 partes, e as
    // cadeiras de baixo dela, D9-G9, tombam; cadeiras viradas para a mesa: difícil), o revisteiro (B10-C11, cai), as 2 poltronas
    // viradas para a mesinha baixa (E11-F11, racha), o vaso grande (H11), os 2 postes do alarme (I11, L11) com a porta de vidro
    // (J12-K12), o balcão de empréstimo (M10-Q11, fixo: a bibliotecária fica do lado da sala, com o monitor de costas para quem
    // olha de baixo) e o carrinho de devolução (R10, tomba).
    planta: [
      "#,,#################",
      "#,,#################",
      "#,,##.....#....#,,##",
      "#..,,,,,.EE..#.EE..#",
      "#..#####.Ee..#.Ee..#",
      "#..,,,,,.EE..#.EE..#",
      "#..,,,,,.Ee..#.Ee..#",
      "#..DdDDd.EE..#.EE..#",
      "#..cccc,...........#",
      "#OO,..,.....#####o.#",
      "#oO,yY,##..######..#",
      "#########..#########",
    ],
  },
  "laboratórios": {
    canal: "laboratórios",
    nome: "Laboratórios de Pesquisa",
    emoji: "🔬",
    interior: true,
    pintado: true,
    // Lote 65 (Universidade Seiran; 2ª rodada: na 1ª as cadeiras das mesas de baixo ficavam presas entre a mesa e a parede): na parede
    // de cima o vaso, o carrinho de prateleiras, a capela de exaustão, a pia, os armários de vidro e a geladeira do laboratório (fixos);
    // as 2 bancadas brancas com microscópio, centrífuga e vidraria (D4-I5 e L4-P5, fixas; a vidraria quebra em cima delas) com os
    // banquinhos do lado da sala (difícil; G5 e P5 tombam); o canto dos alunos com as 4 mesas na parede da esquerda (A6-B10), o
    // monitor virado para a cadeira (C6-C10; as 2 de baixo, C9 e C10, tombam), o sofá virado para a mesinha baixa (K7-M8, difícil;
    // a mesinha, K9-M9, racha), a mesinha do café (O8-P8, tomba), a estante de pastas na parede da direita (R7-T9, cai), o quadro
    // branco encostado na parede (S4-S6) e a porta (J11-K11) para a calçada lá fora.
    planta: [
      "####################",
      "####################",
      "####################",
      "#..######..#####..##",
      "#..#,#c,#..,#,#c..##",
      "##,...............##",
      "##,.......,,,....EEE",
      "##........,,,.dD.EeE",
      "##c.......YyY....EEE",
      "##c................#",
      "#########..#########",
      "##................##",
    ],
  },
  "bandejão": {
    canal: "bandejão",
    nome: "Bandejão",
    emoji: "🍛",
    interior: true,
    pintado: true,
    // Lote 65 (Universidade Seiran): a cozinha na parede de cima (fixa) e o corredor dos funcionários atrás do balcão (linha 3, que
    // se alcança pela passagem R3-R5 entre a ponta do balcão e o poste da saída da fila), o balcão de inox com o vidro e as cubas
    // (D4-Q4: a pilha de bandejas, D4, cai; o caixa, P4, de costas para a fila), a fila na frente do balcão (linha 5), a máquina de
    // tíquetes na parede da esquerda (B6-B7, a tela racha), o bebedouro de água e o de chá no suporte (o de chá, B8, tomba), as 4
    // mesas compridas com as cadeiras dos dois lados (difícil; as 2 da esquerda racham, cada uma em 2 partes: E7-I7, E9-I9), a
    // estante de devolução das bandejas (S6-T9), as janelas dos lados com as árvores lá fora e a porta de vidro (J11-K11) para a
    // calçada com os canteiros.
    planta: [
      "####################",
      "####################",
      "##................##",
      "##.o#############.##",
      "##................##",
      "#O..,,,,,..,,,,,..##",
      "#o..DdDDd..#####..##",
      "#o..,,,,,..,,,,,..##",
      "##..DdDDd..######.##",
      "#...,,,,,..,,,,,,...",
      "#########..#########",
      "######.........#####",
    ],
  },
  "café-do-campus": {
    canal: "café-do-campus",
    nome: "Café do Campus",
    emoji: "☕",
    interior: true,
    pintado: true,
    // Lote 65 (Universidade Seiran): o balcão do bar no canto de cima (K4-Q4, fixo) com a máquina de espresso e o moedor do lado do
    // barista, o caixa de costas para quem pede e a vitrine de doces de frente para a sala (M4-P4, racha em 2 partes); o corredor do
    // barista atrás do balcão (linha 3, pela porta dos fundos J2 e pela ponta do balcão R3-R4) com as prateleiras de xícaras e café
    // na parede; o balcão da janela na parede da esquerda com as 4 banquetas (C5-D5, C6, C7, tombam); as 2 mesinhas de 2 cadeiras
    // (F4 e E7, racham com as cadeiras), a mesa comprida com os notebooks e as 6 cadeiras viradas para ela (H7-M7, fixa; cadeiras
    // difíceis), o canto das 2 poltronas viradas para a mesinha redonda (Q8, racha), o vaso alto (R6, quebra) e a estante de livros
    // na parede da direita; a porta de vidro (J10-K11) para a calçada do campus com a ginkgo e o banco virado para a calçada (P12, racha).
    planta: [
      "####################",
      "#########.##########",
      "#########..........#",
      "###.CdC...##oOOo#.##",
      "##cccDc...........##",
      "##c.....,,,,,....v##",
      "#.cCdC.######.,..,##",
      "##.cDc.,,,,,,.,,y,##",
      "....................",
      "#########..#########",
      "#########..####BB###",
      "##.............bB###",
    ],
  },
  "sala-dos-clubes": {
    canal: "sala-dos-clubes",
    nome: "Sala dos Clubes",
    emoji: "🎸",
    interior: true,
    pintado: true,
    luzes: {
      M6: { cabeca: [962,430], pe: [962,520] },
    },
    // Lote 65 (Universidade Seiran; 2ª rodada: na 1ª a TV do clube de anime ficava na frente da porta, o sofá de costas para ela e o
    // pedestal do microfone e a mesa de shogi na frente das portas): o corredor de ponta a ponta (linhas 6-7) com o banco de costas
    // para a parede (F6-G6, difícil), o mural de recrutamento (I6-J6), a máquina de bebidas (M6, racha) e a lixeira (N6, cai). Em cima,
    // cada sala com a sua porta (E5, K5, Q5) e a faixa livre logo depois dela: a da banda (a bateria, D3, tomba; as guitarras no
    // suporte, B4-C5, caem; os amplificadores e o microfone ficam), a do teatro (a arara de figurinos, H3, tomba; o espelho com a
    // banqueta, o cenário e o baú ficam) e a do clube de jogos no tatame (a mesinha de shogi, P4, vira; as almofadas dos dois lados,
    // difíceis). Embaixo, pelas portas F8 e O8: o clube de anime (a TV na parede da esquerda, a mesinha e o sofá virado para ela,
    // difíceis; as estantes de mangá na parede; a mesa de desenho com as cadeiras, H9-I10) e o clube de fotografia (a mesa grande com
    // as câmeras, L10-O10, racha em 2 partes; as cadeiras de cima M9-N9, as de baixo ficam encostadas na parede; o varal de fotos e
    // a estante do equipamento). O gramado lá fora não se alcança.
    planta: [
      "####################",
      "####################",
      "##Oo###oO####.######",
      "#oOO..#OO...#.,yY..#",
      "#OO#.#####.#####.###",
      ".....,,.##.Mmx......",
      "....................",
      "#####.########.#####",
      "##,.,..##.#.,,...###",
      "##,.,..,,.#dDDd....#",
      "####################",
      "####################",
    ],
  },
  "ginásio-poliesportivo": {
    canal: "ginásio-poliesportivo",
    nome: "Ginásio Poliesportivo",
    emoji: "🏟️",
    interior: true,
    pintado: true,
    // Lote 65 (Universidade Seiran; 2ª rodada: na 1ª a parede de vidro entre a quadra e a piscina não tinha porta): as 4 fileiras
    // da arquibancada em cima (difícil) com as 2 escadas (F, K), a quadra de basquete e vôlei com as 2 tabelas (C6, M6, fixas) e a
    // margem em volta; embaixo, o banco do time (E10-H10, racha em 2 partes), o carrinho de bolas (I10, tomba), o bebedouro (K9-K10,
    // cai), a pilha de colchonetes (L10-M10, espalha) e o poste da rede encostado; a porta dupla da entrada (C11) para a calçada e a
    // porta do vestiário (F11, fechada). A parede de vidro fica na coluna N (a porta de vidro em N6, que se alcança por N7 por causa
    // da tabela); do outro lado, a borda da piscina (O, linha 2 e linha 10), as 3 raias (P4-R9, água) com os blocos de largada (fixos),
    // a cadeira do salva-vidas (S4) e o banco das toalhas (S7-S8, racha).
    planta: [
      "####################",
      "#,,,,.,,,,.,,#.....#",
      "#,,,,.,,,,.,,#.###.#",
      "#............#.~~~##",
      "#............#.~~~##",
      "#.#.........#..~~~##",
      "#..............~~~b#",
      "#............#.~~~B#",
      "#.........O..#.~~~.#",
      "#...bBBboOooO#.....#",
      "##.#################",
      ".......#############",
    ],
  },
  "gramado-central": {
    canal: "gramado-central",
    nome: "Gramado Central",
    emoji: "🌳",
    interior: false,
    pintado: true,
    luzes: {
      P3: { cabeca: [1212,100], pe: [1212,238] },
      D8: { cabeca: [252,575], pe: [252,712] },
      R3: { cabeca: [1360,170], pe: [1360,250] },
    },
    // Lote 65 (Universidade Seiran): o gramado na primavera, com o prédio de tijolinho em cima (a porta em J2-K2, o resto fixo) e as
    // sebes; o caminho em volta do gramado (linha 3 em cima, colunas B-C e R-S dos lados, linha 10 embaixo) com as saídas para a
    // esquerda (A6), a direita (T6) e para baixo (J11-K12); as cerejeiras da beirada (fixas) e as 2 grandes no gramado (G5-G6 e
    // O7-O8, só o tronco bloqueia); as 3 toalhas de piquenique: a da cesta, do bentô e da garrafa térmica (K5-L5, a cesta e a
    // garrafa tombam), a do violão e dos livros (H7-I7, difícil) e a das almofadas (J8-K8, difícil); os 4 bancos (C3, S4, E10, P10,
    // racham; os 2 de baixo olham para o caminho), os 2 postes (P3, D8), a máquina de bebidas de costas para a sebe (R3, racha),
    // as 2 lixeiras (B10, C10, caem) e as 3 bicicletas no bicicletário (R11, S11, T10, tombam).
    planta: [
      "####################",
      "#########..#########",
      "##bB...........pMm##",
      "##................b#",
      "#.....#...hH.......#",
      "......#.............",
      "#......,,.....#....#",
      "#..p.....,,...#....#",
      "#..................#",
      "#xx.b.........Bb.KKk",
      "##X,,###...####,,kk#",
      "###..###...####...##",
    ],
  },
  "dormitório-estudantil": {
    canal: "dormitório-estudantil",
    nome: "Dormitório Estudantil",
    emoji: "🏢",
    interior: true,
    pintado: true,
    luzes: {
      G12: { cabeca: [500,860], pe: [500,932] },
      N12: { cabeca: [1085,860], pe: [1085,932] },
    },
    // Lote 65 (Universidade Seiran; 2ª rodada: na 1ª a lavanderia e o canto do mural eram salas fechadas sem porta, o balcão do
    // zelador dava para a parede de fora e as sapateiras estavam de frente para a parede): o térreo comum do dormitório. Em cima,
    // o corredor (linha 3) com as 4 portas dos quartos fechadas, os chinelos ao lado, o mural e os vasos; a sala comum à esquerda
    // com a TV antiga no móvel da parede (C5-C6, cai e racha), as 2 almofadas (E4, E7, rasgam), a mesinha com os salgadinhos e os
    // controles (E5-E6, racha) e o sofá virado para a TV (G5-G6, difícil); a cozinha à direita com a mesa (N5-O6, fixa) e as 4
    // cadeiras (M5, M6, P5, P6, tombam), a geladeira (Q4-Q5), a bancada na parede da direita com a panela de arroz (S6, cai); a
    // sala do zelador embaixo à esquerda (a porta em E8-E9; a mesa e a cadeira atrás dela ficam fechadas; a janela-balcão na parede
    // da direita, F9-F10, virada para o salão); a lavanderia aberta embaixo à direita (as 2 máquinas, Q9-R10, e o cesto, O10, que tomba); o genkan
    // rebaixado (I10-L10) entre as 2 sapateiras (H9-H11, M9-M11), a porta de vidro (J11-K11) e a calçada com os 2 balizadores (G12, N12).
    planta: [
      "####################",
      "####################",
      "###......#........##",
      "###.c...........####",
      "##o.Y.,.....c##c####",
      "##O.yY,.....c##c.#o#",
      "###.c............###",
      "####.#...........###",
      "####.#.#....#...####",
      "####.#.#....#.o.####",
      "########....########",
      "######p......p######",
    ],
  },
};

/** "A1" ... "T12". */
export const nomeDaCasa = (col: number, lin: number) => `${String.fromCharCode(65 + col)}${lin + 1}`;

export interface CasaDoMapa {
  col: number;
  lin: number;
  terreno: Terreno;
  objeto: ChaveDoObjeto | null;
  /** Letra minúscula: a casa do objeto. Maiúscula: extensão do objeto vizinho da mesma letra (ele ocupa várias casas). */
  ancora: boolean;
}

/** A planta em casas (o teste confere que toda planta tem 12 × 20 e só letras conhecidas). */
export function casasDo(m: MapaDoCanal): CasaDoMapa[] {
  const casas: CasaDoMapa[] = [];
  m.planta.forEach((linha, lin) => [...linha].forEach((c, col) => {
    const objeto = OBJETO_DA_LETRA[c.toLowerCase()] ?? null;
    casas.push({ col, lin, terreno: objeto ? "livre" : (TERRENO_DA_LETRA[c] ?? "livre"), objeto, ancora: !!objeto && c === c.toLowerCase() });
  }));
  return casas;
}

export const letraConhecida = (c: string) => c in TERRENO_DA_LETRA || c.toLowerCase() in OBJETO_DA_LETRA;

/** Um objeto do mapa (pedido do dono, 30/11/2026: objeto no canto entre 4 casas ocupa as 4, para a luta ser justa). Cada letra
 *  MINÚSCULA é um objeto; as MAIÚSCULAS da mesma letra ligadas a ele (também na diagonal, dentro do 2×2) são as outras casas que ele ocupa (duas minúsculas
 *  encostadas são dois objetos: duas bicicletas lado a lado quebram separadas). Acertar qualquer casa quebra o objeto inteiro.
 *  `nome` é a casa da minúscula; é ela que vai em `quebrados` (qualquer casa do objeto também vale). */
export interface ObjetoNoMapa { chave: ChaveDoObjeto; nome: string; casas: readonly CasaDoMapa[] }

export function objetosDo(m: MapaDoCanal): ObjetoNoMapa[] {
  const casas = casasDo(m);
  const dono = new Map<CasaDoMapa, number>();
  const grupos: { chave: ChaveDoObjeto; nome: string; casas: CasaDoMapa[] }[] = [];
  // Busca em largura a partir de todas as âncoras juntas: cada maiúscula fica com a âncora mais perto.
  const fila: CasaDoMapa[] = [];
  for (const c of casas) {
    if (!c.objeto || !c.ancora) continue;
    dono.set(c, grupos.length);
    grupos.push({ chave: c.objeto, nome: nomeDaCasa(c.col, c.lin), casas: [c] });
    fila.push(c);
  }
  // Primeiro pelos lados (no empate, o vizinho de lado ganha do vizinho em diagonal); depois o que sobrou, pela diagonal.
  const lados = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  const diagonais = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
  for (const passos of [lados, diagonais]) for (let i = 0; i < fila.length; i++) {
    const a = fila[i]!;
    const g = dono.get(a)!;
    for (const [dc, dl] of passos) {
      const col = a.col + dc, lin = a.lin + dl;
      if (col < 0 || col >= COLUNAS || lin < 0 || lin >= LINHAS) continue;
      const b = casas[lin * COLUNAS + col]!;
      if (b.ancora || b.objeto !== a.objeto || dono.has(b)) continue;
      dono.set(b, g);
      grupos[g]!.casas.push(b);
      fila.push(b);
    }
  }
  // Maiúscula sem âncora ligada (o teste não deixa): vira objeto à parte.
  for (const c of casas) if (c.objeto && !dono.has(c)) grupos.push({ chave: c.objeto, nome: nomeDaCasa(c.col, c.lin), casas: [c] });
  return grupos;
}

/** Maiúsculas soltas, sem objeto da mesma letra ligado (erro de planta). */
export const extensoesSoltas = (m: MapaDoCanal) =>
  objetosDo(m).filter((g) => !g.casas.some((c) => c.ancora)).map((g) => g.nome);

/** O objeto quebrou se qualquer casa dele está em `quebrados`. */
export const quebrou = (o: ObjetoNoMapa, quebrados: ReadonlySet<string>) => o.casas.some((c) => quebrados.has(nomeDaCasa(c.col, c.lin)));

/** Casas onde dá para pisar (livre, difícil, objeto que não bloqueia ou quebrável) que NÃO têm caminho até a maior área do
 *  mapa andando pelos lados (pedido do dono, 30/11/2026: "cuidado com caminhos bloqueados"). Objeto que bloqueia e quebra
 *  conta como parede: o caminho tem que existir sem quebrar nada. */
export function casasIsoladas(m: MapaDoCanal): string[] {
  const casas = casasDo(m);
  const pisavel = (c: CasaDoMapa) => c.terreno !== "bloqueia" && c.terreno !== "agua" && !(c.objeto && objetoDe(c.objeto).bloqueia);
  const area = new Int16Array(casas.length).fill(-1);
  const tamanhos: number[] = [];
  casas.forEach((c, i) => {
    if (!pisavel(c) || area[i] !== -1) return;
    const id = tamanhos.length;
    let n = 0;
    const pilha = [i];
    area[i] = id;
    while (pilha.length) {
      const k = pilha.pop()!;
      n++;
      const col = k % COLUNAS, lin = Math.floor(k / COLUNAS);
      for (const [dc, dl] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const c2 = col + dc, l2 = lin + dl;
        if (c2 < 0 || c2 >= COLUNAS || l2 < 0 || l2 >= LINHAS) continue;
        const j = l2 * COLUNAS + c2;
        if (area[j] === -1 && pisavel(casas[j]!)) { area[j] = id; pilha.push(j); }
      }
    }
    tamanhos.push(n);
  });
  const maior = tamanhos.indexOf(Math.max(...tamanhos));
  return casas.flatMap((c, i) => (area[i] !== -1 && area[i] !== maior ? [nomeDaCasa(c.col, c.lin)] : []));
}
