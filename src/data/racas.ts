// Raças ORDINÁRIAS (as que saem na criação de ficha), decididas com o dono em 24/11/2026.
//
// - A raça é SORTEADA (botão na ficha), uma vez só por pessoa: não se refaz.
// - Atributos (pedido do dono, 25/11/2026): o valor INICIAL é fixo, definido pela raça. O que
//   se sorteia é o POTENCIAL: o máximo que cada atributo pode alcançar evoluindo, entre o
//   inicial e 3× o inicial (arredondado para baixo; era 2,5× até 26/11/2026, pedido do dono). São os 2 sorteios da ficha: raça e
//   potencial. Combate: d20 + atributo.
// - Só o humano é equilibrado. As outras têm ponto forte e ponto fraco; anjo e demônio,
//   os mais raros, começam mais fortes.
// - Idade: mínimo 18 para TODAS (corpo adulto; regra de maioridade do servidor). O máximo
//   fica bem abaixo do tempo de vida, para ninguém nascer "à beira da morte". Anjo e
//   demônio são os verdadeiros (não envelhecem); meio-anjo/meio-demônio virão como híbridos.
// - Raças extraordinárias e híbridos não saem na criação (evolução, linhagem, hospital).

export type ChaveOrdinaria = "humano" | "elfo" | "feerico" | "demi_humano" | "anjo" | "demonio" | "slime";
/** Híbrido (só por linhagem, nunca no sorteio): "hibrido:<raça>+<raça>", as duas em ordem alfabética. */
export type ChaveHibrida = `hibrido:${string}+${string}`;
export type ChaveRaca = ChaveOrdinaria | ChaveHibrida;
export type ChaveAtributo = "corpo" | "destreza" | "mental" | "social";

export interface Atributo {
  chave: ChaveAtributo;
  nome: string;
  emoji: string;
  resumo: string;
}

export const ATRIBUTOS: readonly Atributo[] = [
  { chave: "corpo", nome: "Corpo", emoji: "💪", resumo: "força e resistência" },
  { chave: "destreza", nome: "Destreza", emoji: "🏃", resumo: "agilidade, reflexo e precisão" },
  { chave: "mental", nome: "Mental", emoji: "🧠", resumo: "sabedoria e inteligência" },
  { chave: "social", nome: "Social", emoji: "💬", resumo: "carisma e presença" },
];

export const ATRIBUTO_MIN = 1;
/** O potencial vai do inicial até inicial × POTENCIAL_X (arredondado para baixo). */
export const POTENCIAL_X = 3;
/** O teto de antes (a migração reescala o potencial já sorteado). */
export const POTENCIAL_X_ANTIGO = 2.5;
export const IDADE_MINIMA = 18;

export type Faixa = readonly [min: number, max: number];
export type Atributos = Record<ChaveAtributo, number>;

export interface Raca {
  chave: ChaveRaca;
  nome: string;
  emoji: string;
  /** Chance de sair no sorteio, em %. A soma de todas é 100. */
  chance: number;
  /** Atributos INICIAIS da raça (iguais para todo personagem dela). */
  inicial: Atributos;
  /** Idade permitida na ficha. */
  idade: Faixa;
  /** Tempo de vida, para a história do mundo (null: não envelhece). */
  viveAte: number | null;
  destaque: string;
  /** Detalhe de ambientação mostrado na ficha. */
  nota?: string;
  /** Pontos nos status de combate (pedido do dono, 27/11/2026): +2 num, +1 noutro, −1 num terceiro (o Humano, versátil, +1 +1). */
  combate: Partial<Record<StatusDeCombate, number>>;
  /** Traços com mecânica (pedido do dono, 26/11/2026): 2 vantagens e 1 desvantagem. */
  vantagens: readonly Traco[];
  desvantagem: Traco;
  lore: Lore;
}

/** Família de minigame: uma marca de cada jogo, para os Dotes que valem num tipo de jogo (Memória Fotográfica, Mente Analítica...). */
export type FamiliaDeMinigame = "memoria" | "analise" | "percepcao" | "atendimento" | "coordenacao";
export const FAMILIAS_DE_MINIGAME: readonly FamiliaDeMinigame[] = ["memoria", "analise", "percepcao", "atendimento", "coordenacao"];
/**
 * Onde vale um bônus de minigame de Destino ou Dote: "todos", um atributo, uma família, "prova" (vestibular e provas),
 * "entrevista", "dificil" (cargos com 🔥), "primeira" (a 1ª rodada) ou um jogo/etapa ("jogo:patinacao", "jogo:cozinha:fogo").
 */
export type AlvoDeMinigame = "todos" | ChaveAtributo | FamiliaDeMinigame | "prova" | "entrevista" | "dificil" | "primeira" | `jogo:${string}`;

/**
 * O que um traço muda, em números (src/sistemas/tracos.ts soma e cada sistema lê): `xp` % de XP de RP; `preco` % nas lojas
 * (negativo = desconto); `vida` pontos de vida máxima; `afinidade` % na afinidade ganha (dos dois do par); `viagem` % a menos
 * no tempo de viagem; `minigame` segundos por rodada nos minigames do atributo; `gasto` multiplica a queda de fome, sede,
 * energia e higiene.
 */
export interface Efeito {
  xp?: number; preco?: number; vida?: number; afinidade?: number; viagem?: number;
  minigame?: Partial<Record<ChaveAtributo, number>>;
  gasto?: Partial<Record<"fome" | "sede" | "energia" | "higiene", number>>;
  /** Pontos nos status de combate (src/sistemas/combate.ts). */
  combate?: Partial<Record<StatusDeCombate, number>>;
  // --- Os campos abaixo vêm só de Destino e Dotes (src/data/destinos.ts, src/data/dotes.ts; plano de 30/11/2026). A soma dos
  // dois tem teto por campo (TETOS_DE_DESTINO_E_DOTES em src/sistemas/tracos.ts); cada sistema liga o seu na fase dele. ---
  /** % a mais no salário do turno (fora o placar do minigame). */
  salario?: number;
  /** % a mais no XP profissional. */
  xpProfissional?: number;
  /** % em imóveis, veículos, obras e cômodos (negativo = desconto; as lojas são o `preco`). */
  precoGrande?: number;
  /** Espaços a mais na mochila. */
  mochila?: number;
  /** Segundos a mais por rodada, por alvo (atributo, família, prova, entrevista, 🔥, 1ª rodada ou um jogo). */
  segundosEm?: Partial<Record<AlvoDeMinigame, number>>;
  /** Perdões (margem de erro) a mais, por alvo. */
  perdao?: Partial<Record<AlvoDeMinigame, number>>;
}

/**
 * STATUS DE COMBATE (pedido do dono, 27/11/2026: a base do combate antes dele existir). Cada um sai dos atributos que VALEM
 * (ficha + acessórios); raças e acessórios somam pontos; os debuffs do corpo tiram (`penalidade`). O combate e os poderes
 * vão ler daqui quando chegarem.
 */
export type StatusDeCombate = "ataque" | "defesa" | "precisao" | "esquiva" | "foco" | "iniciativa";
export const STATUS_DE_COMBATE: readonly { chave: StatusDeCombate; nome: string; emoji: string; de: readonly ChaveAtributo[]; texto: string }[] = [
  { chave: "ataque", nome: "Ataque", emoji: "⚔️", de: ["corpo", "corpo"], texto: "força dos golpes" },
  { chave: "defesa", nome: "Defesa", emoji: "🛡️", de: ["corpo", "destreza"], texto: "quanto aguenta" },
  { chave: "precisao", nome: "Precisão", emoji: "🎯", de: ["destreza", "destreza"], texto: "acertar o alvo" },
  { chave: "esquiva", nome: "Esquiva", emoji: "💨", de: ["destreza", "mental"], texto: "sair do caminho" },
  { chave: "foco", nome: "Foco", emoji: "🕯️", de: ["mental", "mental"], texto: "a base dos poderes" },
  { chave: "iniciativa", nome: "Iniciativa", emoji: "👟", de: ["destreza", "social"], texto: "quem age primeiro" },
];
export interface Traco { nome: string; emoji: string; texto: string; efeito: Efeito }
export interface Lore { origem: string; noJapao: string; aparencia: string; ganchos: readonly string[] }

/**
 * QUANTO MAIS RARA, MAIS FORTE (regra do dono, 27/11/2026; vale para todo ajuste futuro). Três faixas pela chance:
 *   comum (Humano, 75%)            atributos somam 12 ・ combate +2 ・ vantagens pequenas, desvantagem que pesa
 *   rara (Elfo, Feérico, Demi, Slime, 5%) atributos somam 14 ・ combate +3 ・ vantagens médias, desvantagem leve
 *   raríssima (Anjo, Demônio, 2,5%) atributos somam 17 ・ combate +5 ・ vantagens fortes, desvantagem mínima
 * O teste (tests/racas.test.ts) confere que nenhuma raça mais rara fica abaixo de uma mais comum.
 * Os valores de ANTES desta regra estão em INICIAL_ANTES_DA_RARIDADE (a migração das fichas usa).
 */
export const INICIAL_ANTES_DA_RARIDADE: Readonly<Record<ChaveOrdinaria, Atributos>> = {
  humano: { corpo: 3, destreza: 3, mental: 3, social: 3 },
  elfo: { corpo: 2, destreza: 4, mental: 4, social: 3 },
  feerico: { corpo: 1, destreza: 4, mental: 3, social: 4 },
  demi_humano: { corpo: 4, destreza: 4, mental: 2, social: 3 },
  anjo: { corpo: 3, destreza: 3, mental: 5, social: 5 },
  demonio: { corpo: 5, destreza: 4, mental: 3, social: 4 },
  slime: { corpo: 4, destreza: 4, mental: 3, social: 3 },
};

export const RACAS: readonly Raca[] = [
  {
    chave: "humano", nome: "Humano", emoji: "🧑", chance: 75, combate: { iniciativa: 1, foco: 1 },
    inicial: { corpo: 3, destreza: 3, mental: 3, social: 3 },
    idade: [18, 60], viveAte: 80,
    destaque: "Equilibrado em tudo e ganha +10% de XP",
    vantagens: [
      { nome: "Adaptável", emoji: "🌱", texto: "+10% de XP de RP", efeito: { xp: 10 } },
      { nome: "Jeitinho", emoji: "🤝", texto: "Paga 5% menos nas lojas", efeito: { preco: -5 } },
    ],
    desvantagem: { nome: "Vida curta", emoji: "⏳", texto: "−5 de vida máxima", efeito: { vida: -5 } },
    lore: {
      origem: "A maioria da população: construíram as cidades, as escolas e as empresas do Japão moderno.",
      noJapao: "Estão em todo lugar: no trem lotado, no konbini da madrugada, na reunião que podia ser um e-mail.",
      aparencia: "Do jeito que se vê na rua: de todos os estilos, alturas e cabelos.",
      ganchos: ["Esconder dos colegas que tem um amigo anjo", "Ser o único humano num clube cheio de feéricos", "Correr atrás de um sonho com uma vida só"],
    },
  },
  {
    chave: "elfo", nome: "Elfo", emoji: "🧝", chance: 5, combate: { precisao: 2, esquiva: 2, defesa: -1 },
    inicial: { corpo: 2, destreza: 4, mental: 5, social: 3 },
    idade: [18, 500], viveAte: 750,
    destaque: "Ágil e inteligente, mas frágil",
    nota: "Para os elfos, quem tem menos de 100 anos ainda é jovem.",
    vantagens: [
      { nome: "Mente antiga", emoji: "📜", texto: "+4 s por rodada nos minigames de Mental", efeito: { minigame: { mental: 4 } } },
      { nome: "Passos leves", emoji: "🪶", texto: "+3 s por rodada nos minigames de Destreza", efeito: { minigame: { destreza: 3 } } },
    ],
    desvantagem: { nome: "Corpo frágil", emoji: "🥀", texto: "−5 de vida máxima", efeito: { vida: -5 } },
    lore: {
      origem: "Vieram das florestas antigas do norte; contam a história em séculos, não em anos.",
      noJapao: "Muitos viraram professores, bibliotecários e artesãos: profissões em que a paciência vale ouro.",
      aparencia: "Orelhas pontudas, traços finos e um olhar de quem já viu tudo duas vezes.",
      ganchos: ["Reencontrar o neto de um amigo humano de 80 anos atrás", "Não entender gírias novas", "Guardar um segredo de família de 300 anos"],
    },
  },
  {
    chave: "feerico", nome: "Feérico", emoji: "🧚", chance: 5, combate: { esquiva: 2, foco: 2, ataque: -1 },
    inicial: { corpo: 2, destreza: 4, mental: 4, social: 4 },
    idade: [18, 200], viveAte: 300,
    destaque: "Carismático e veloz, mas frágil",
    vantagens: [
      { nome: "Encanto", emoji: "✨", texto: "+25% na afinidade ganha", efeito: { afinidade: 25 } },
      { nome: "Asas", emoji: "🦋", texto: "Viagens 25% mais rápidas", efeito: { viagem: 25 } },
    ],
    desvantagem: { nome: "Delicado(a)", emoji: "rp:traco_delicado", texto: "Cansa 15% mais rápido (energia)", efeito: { gasto: { energia: 1.15 } } },
    lore: {
      origem: "Nasceram onde o mundo das fadas encosta no nosso: jardins, rios e noites de festival.",
      noJapao: "Adoram moda, música e redes sociais; dizem que metade dos influencers de Harajuku tem asas escondidas.",
      aparencia: "Pequenos detalhes mágicos: brilho na pele, asas finas que somem quando querem, olhos da cor das estações.",
      ganchos: ["Fazer uma promessa e não poder quebrá-la", "Perder as asas por um dia", "Se apaixonar no festival de verão"],
    },
  },
  {
    // Demi-humano (pedido do dono, 25/11/2026): humano com traços de animal (orelhas, cauda).
    chave: "demi_humano", nome: "Demi-humano", emoji: "🐾", chance: 5, combate: { ataque: 2, iniciativa: 2, foco: -1 },
    inicial: { corpo: 4, destreza: 5, mental: 2, social: 3 },
    idade: [18, 80], viveAte: 120,
    destaque: "Sentidos aguçados e corpo ágil, mente impulsiva",
    nota: "Humano com traços de animal, como orelhas e cauda.",
    vantagens: [
      { nome: "Instinto", emoji: "🐺", texto: "+4 s por rodada nos minigames de Corpo", efeito: { minigame: { corpo: 4 } } },
      { nome: "Vigor", emoji: "💪", texto: "+15 de vida máxima", efeito: { vida: 15 } },
    ],
    desvantagem: { nome: "Fome animal", emoji: "rp:traco_fome_animal", texto: "Fica com fome 15% mais rápido", efeito: { gasto: { fome: 1.15 } } },
    lore: {
      origem: "Humanos com o sangue de espíritos animais: raposas, gatos, lobos, coelhos.",
      noJapao: "Ótimos em esportes, entregas e segurança; os cafés de Akihabara disputam os de orelha de gato.",
      aparencia: "Orelhas e cauda do animal da família, olhos que brilham no escuro e sentidos aguçados.",
      ganchos: ["A cauda denunciar o que sente", "Uma família de raposas cheia de regras", "O faro achar algo que não devia"],
    },
  },
  {
    // Slime (pedido do dono, 02/12/2026): raça RARA do sorteio, 5% (o Humano caiu de 80% para 75%).
    chave: "slime", nome: "Slime", emoji: "🪼", chance: 5, combate: { defesa: 2, esquiva: 2, ataque: -1 },
    inicial: { corpo: 4, destreza: 4, mental: 3, social: 3 },
    idade: [18, 150], viveAte: 200,
    destaque: "Corpo elástico que aguenta tudo, mas vive com sede",
    nota: "Pode tomar forma humana; o corpo continua de gel por dentro.",
    vantagens: [
      { nome: "Corpo gelatinoso", emoji: "rp:traco_corpo_gelatinoso", texto: "+15 de vida máxima", efeito: { vida: 15 } },
      { nome: "Engolir", emoji: "rp:traco_engolir", texto: "+3 espaços na mochila (guarda coisas dentro de si)", efeito: { mochila: 3 } },
    ],
    desvantagem: { nome: "Precisa de água", emoji: "rp:traco_precisa_de_agua", texto: "Fica com sede 15% mais rápido", efeito: { gasto: { sede: 1.15 } } },
    lore: {
      origem: "Nasceram das fontes termais e dos lagos de montanha, onde a magia da água se juntou e criou vontade própria.",
      noJapao: "Adoram onsen, piscinas e dias de chuva; muitos trabalham em limpeza, entregas e cozinha, onde ter mãos que esticam ajuda.",
      aparencia: "Tomam forma humana com a pele levemente translúcida e brilhante, na cor do humor do dia; quando se distraem, escorrem um pouco.",
      ganchos: ["Derreter de vergonha, literalmente", "Guardar dentro de si algo que não devia", "Mudar de cor quando mente"],
    },
  },
  {
    chave: "anjo", nome: "Anjo", emoji: "😇", chance: 2.5, combate: { defesa: 3, foco: 2, iniciativa: 1, ataque: -1 },
    inicial: { corpo: 3, destreza: 4, mental: 5, social: 5 },
    idade: [18, 1000], viveAte: null,
    destaque: "Mente e presença acima de todos",
    nota: "Não envelhece depois de adulto.",
    vantagens: [
      { nome: "Aura serena", emoji: "rp:traco_aura_serena", texto: "+5 s por rodada nos minigames de Social", efeito: { minigame: { social: 5 } } },
      { nome: "Pureza", emoji: "🦢", texto: "A higiene cai 60% mais devagar", efeito: { gasto: { higiene: 0.4 } } },
    ],
    desvantagem: { nome: "Ingênuo(a)", emoji: "rp:traco_ingenuo", texto: "Paga 5% mais nas lojas (não sabe barganhar)", efeito: { preco: 5 } },
    lore: {
      origem: "Desceram dos céus há séculos; alguns por missão, outros por curiosidade, e ficaram.",
      noJapao: "Médicos, conselheiros e cantores; o MiNews adora quando um anjo é flagrado no karaokê.",
      aparencia: "Asas brancas que recolhem nas costas, um leve halo em dias de sol e uma calma que desarma qualquer um.",
      ganchos: ["Esconder que perdeu a fé", "Uma rivalidade antiga com um demônio do bairro", "Descobrir o primeiro vício humano"],
    },
  },
  {
    chave: "demonio", nome: "Demônio", emoji: "😈", chance: 2.5, combate: { foco: 3, ataque: 2, iniciativa: 1, defesa: -1 },
    inicial: { corpo: 5, destreza: 4, mental: 4, social: 4 },
    idade: [18, 1000], viveAte: null,
    destaque: "Força bruta e poder sombrio",
    nota: "Não envelhece depois de adulto.",
    vantagens: [
      { nome: "Força infernal", emoji: "🔥", texto: "+25 de vida máxima", efeito: { vida: 25 } },
      { nome: "Calor interno", emoji: "rp:traco_calor_interno", texto: "Cansa 30% mais devagar (energia)", efeito: { gasto: { energia: 0.7 } } },
    ],
    desvantagem: { nome: "Desconfiança", emoji: "👁️", texto: "−10% na afinidade ganha", efeito: { afinidade: -10 } },
    lore: {
      origem: "Vieram do submundo por contratos antigos; hoje assinam contratos de trabalho como todo mundo.",
      noJapao: "Advogados, lutadores, chefs de cozinha picante; o povo desconfia, mas ninguém recusa a ajuda deles.",
      aparencia: "Chifres (às vezes escondidos sob o boné), olhos de brasa e uma cauda fina que não para quieta.",
      ganchos: ["Cumprir um contrato que não lembra de ter assinado", "Provar que não é mau ao vizinho", "Ser chamado(a) pelo nome verdadeiro"],
    },
  },
];

export function racaPorChave(chave: string | null | undefined): Raca | null {
  if (chave?.startsWith("hibrido:")) {
    const [a, b] = chave.slice(8).split("+");
    const [ra, rb] = [RACAS.find((r) => r.chave === a), RACAS.find((r) => r.chave === b)];
    return ra && rb ? hibridoDe(ra, rb) : null;
  }
  return RACAS.find((r) => r.chave === chave) ?? null;
}

/**
 * RAÇA DO FILHO (linhagem, pedido do dono 26/11/2026): pais da mesma raça, a mesma; raças diferentes, o HÍBRIDO:
 * humano + X = Meio-X, anjo + demônio = Nefilim, os outros pares "X-Y". Atributos iniciais = média dos pais (para cima),
 * idade máxima = a menor das duas, não envelhece só se nenhum dos dois envelhece. Pai ou mãe HÍBRIDO passa um dos dois
 * lados, sorteado (meio-elfo com humano: o filho sai humano ou meio-elfo), então a linhagem segue sem híbrido de híbrido.
 */
export function racaDoFilho(a: ChaveRaca, b: ChaveRaca, sorte: Sorte = Math.random): ChaveRaca {
  const base = (c: ChaveRaca) => {
    if (!c.startsWith("hibrido:")) return c as ChaveOrdinaria;
    const lados = c.slice(8).split("+") as ChaveOrdinaria[];
    return lados[Math.floor(sorte() * lados.length)] ?? lados[0]!;
  };
  const [x, y] = [base(a), base(b)].sort();
  return x === y ? x! : (`hibrido:${x}+${y}` as ChaveHibrida);
}
function hibridoDe(a: Raca, b: Raca): Raca {
  const humano = a.chave === "humano" ? b : b.chave === "humano" ? a : null;
  const nome = humano ? `Meio-${humano.nome.toLowerCase()}` : [a.chave, b.chave].sort().join("+") === "anjo+demonio" ? "Nefilim" : `${a.nome}-${b.nome.toLowerCase()}`;
  const media = (k: ChaveAtributo) => Math.ceil((a.inicial[k] + b.inicial[k]) / 2);
  return {
    chave: `hibrido:${[a.chave, b.chave].sort().join("+")}` as ChaveHibrida,
    nome,
    emoji: humano?.emoji ?? (nome === "Nefilim" ? "🪽" : a.emoji),
    chance: 0,
    // Combate: a média dos dois lados, arredondada (os pontos fortes dos pais aparecem pela metade).
    combate: Object.fromEntries(STATUS_DE_COMBATE.map((s) => [s.chave, Math.round(((a.combate[s.chave] ?? 0) + (b.combate[s.chave] ?? 0)) / 2)]).filter(([, v]) => v)),
    inicial: { corpo: media("corpo"), destreza: media("destreza"), mental: media("mental"), social: media("social") },
    idade: [IDADE_MINIMA, Math.min(a.idade[1], b.idade[1])],
    viveAte: a.viveAte === null && b.viveAte === null ? null : Math.min(a.viveAte ?? Infinity, b.viveAte ?? Infinity),
    destaque: `Filho(a) de ${a.nome.toLowerCase()} e ${b.nome.toLowerCase()}: o melhor (e o pior) dos dois lados.`,
    nota: "Raça híbrida: só nasce por linhagem.",
    // Uma vantagem de cada lado; a desvantagem sorteada entre as dos dois (a mesma para todo híbrido desse par).
    vantagens: [a.vantagens[0]!, b.vantagens[0]!],
    desvantagem: [a.desvantagem, b.desvantagem][[a.chave, b.chave].sort().join("").length % 2]!,
    lore: {
      origem: `Filhos de ${a.nome.toLowerCase()} com ${b.nome.toLowerCase()}: raros, e cada vez mais comuns.`,
      noJapao: "Crescem entre dois mundos: as festas de uma família e as tradições da outra.",
      aparencia: `Misturam os traços dos dois lados: ${a.lore.aparencia.split(",")[0]!.toLowerCase()} e ${b.lore.aparencia.split(",")[0]!.toLowerCase()}.`,
      ganchos: ["Não se sentir em casa em nenhum dos dois povos", "Descobrir um poder que nenhum dos pais tinha", "Visitar a família do outro lado pela primeira vez"],
    },
  };
}

/** Número aleatório em [0, 1). Trocável nos testes. */
export type Sorte = () => number;

/** Sorteia a raça pelas chances. */
export function sortearRaca(sorte: Sorte = Math.random): Raca {
  let alvo = sorte() * 100;
  for (const r of RACAS) {
    alvo -= r.chance;
    if (alvo < 0) return r;
  }
  return RACAS[0]!;
}

/** Inteiro entre min e max (inclusive). */
export const rolar = ([min, max]: Faixa, sorte: Sorte = Math.random) => min + Math.floor(sorte() * (max - min + 1));

/** Faixa do potencial de um atributo: do inicial até 3× o inicial (para baixo). */
export const faixaDoPotencial = (inicial: number): Faixa => [inicial, Math.floor(inicial * POTENCIAL_X)];

/** Sorteia o POTENCIAL (máximo) de cada atributo, a partir dos iniciais da raça. */
export function rolarPotencial(raca: Raca, sorte: Sorte = Math.random): Atributos {
  return {
    corpo: rolar(faixaDoPotencial(raca.inicial.corpo), sorte),
    destreza: rolar(faixaDoPotencial(raca.inicial.destreza), sorte),
    mental: rolar(faixaDoPotencial(raca.inicial.mental), sorte),
    social: rolar(faixaDoPotencial(raca.inicial.social), sorte),
  };
}

/**
 * Potencial sorteado no teto ANTIGO (2,5×) levado para o novo (3×), mantendo a sorte: quem tirou o máximo continua no
 * máximo, quem tirou o meio continua no meio, quem tirou o mínimo continua no inicial.
 */
export function reescalarPotencial(raca: Raca, pot: Atributos): Atributos {
  const um = (k: ChaveAtributo) => {
    const ini = raca.inicial[k];
    const antes = Math.floor(ini * POTENCIAL_X_ANTIGO) - ini;
    const agora = Math.floor(ini * POTENCIAL_X) - ini;
    const v = pot[k];
    if (v < ini || v > ini + antes) return v; // já fora da faixa antiga (equipe mexeu): não toca
    return antes ? ini + Math.round(((v - ini) * agora) / antes) : v;
  };
  return { corpo: um("corpo"), destreza: um("destreza"), mental: um("mental"), social: um("social") };
}

/** Os campos de número que só somam. */
export const CAMPOS_SOMADOS = ["xp", "preco", "vida", "afinidade", "viagem", "salario", "xpProfissional", "precoGrande", "mochila"] as const;

/** Junta efeitos num só (os % e os pontos somam; o gasto multiplica). */
export function somarEfeitos(...lista: readonly Efeito[]): Efeito {
  const e: Efeito = { minigame: {}, gasto: {}, combate: {} };
  for (const x of lista) {
    for (const k of CAMPOS_SOMADOS) if (x[k]) e[k] = (e[k] ?? 0) + x[k]!;
    for (const campo of ["segundosEm", "perdao"] as const) {
      for (const [k, v] of Object.entries(x[campo] ?? {}) as [AlvoDeMinigame, number][]) {
        const mapa = (e[campo] ??= {});
        mapa[k] = (mapa[k] ?? 0) + v;
      }
    }
    for (const [k, v] of Object.entries(x.minigame ?? {}) as [ChaveAtributo, number][]) e.minigame![k] = (e.minigame![k] ?? 0) + v;
    for (const [k, v] of Object.entries(x.gasto ?? {}) as [keyof NonNullable<Efeito["gasto"]>, number][]) e.gasto![k] = (e.gasto![k] ?? 1) * v;
    for (const [k, v] of Object.entries(x.combate ?? {}) as [StatusDeCombate, number][]) e.combate![k] = (e.combate![k] ?? 0) + v;
  }
  return e;
}

/** Soma os traços de uma raça num efeito só, com os pontos de combate dela. */
export function efeitoDaRaca(r: Raca | null | undefined): Efeito {
  return r ? somarEfeitos(...[...r.vantagens, r.desvantagem].map((t) => t.efeito), { combate: r.combate }) : somarEfeitos();
}

/** Texto curto da chance: "80%", "7,5%". */
export const chanceEmTexto = (r: Raca) => `${r.chance.toLocaleString("pt-BR")}%`;

/** "18 a 60 anos" */
export const faixaDeIdade = (r: Raca) => `${r.idade[0]} a ${r.idade[1].toLocaleString("pt-BR")} anos`;
