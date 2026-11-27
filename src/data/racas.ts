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

export type ChaveOrdinaria = "humano" | "elfo" | "feerico" | "demi_humano" | "anjo" | "demonio";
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
}

export const RACAS: readonly Raca[] = [
  {
    chave: "humano", nome: "Humano", emoji: "🧑", chance: 80,
    inicial: { corpo: 3, destreza: 3, mental: 3, social: 3 },
    idade: [18, 60], viveAte: 80,
    destaque: "Equilibrado em tudo e ganha +10% de XP",
  },
  {
    chave: "elfo", nome: "Elfo", emoji: "🧝", chance: 5,
    inicial: { corpo: 2, destreza: 4, mental: 4, social: 3 },
    idade: [18, 500], viveAte: 750,
    destaque: "Ágil e inteligente, mas frágil",
    nota: "Para os elfos, quem tem menos de 100 anos ainda é jovem.",
  },
  {
    chave: "feerico", nome: "Feérico", emoji: "🧚", chance: 5,
    inicial: { corpo: 1, destreza: 4, mental: 3, social: 4 },
    idade: [18, 200], viveAte: 300,
    destaque: "Carismático e veloz, muito frágil",
  },
  {
    // Demi-humano (pedido do dono, 25/11/2026): humano com traços de animal (orelhas, cauda).
    chave: "demi_humano", nome: "Demi-humano", emoji: "🐾", chance: 5,
    inicial: { corpo: 4, destreza: 4, mental: 2, social: 3 },
    idade: [18, 80], viveAte: 120,
    destaque: "Sentidos aguçados e corpo ágil, mente impulsiva",
    nota: "Humano com traços de animal, como orelhas e cauda.",
  },
  {
    chave: "anjo", nome: "Anjo", emoji: "😇", chance: 2.5,
    inicial: { corpo: 3, destreza: 3, mental: 5, social: 5 },
    idade: [18, 1000], viveAte: null,
    destaque: "Mente e presença acima de todos",
    nota: "Não envelhece depois de adulto.",
  },
  {
    chave: "demonio", nome: "Demônio", emoji: "😈", chance: 2.5,
    inicial: { corpo: 5, destreza: 4, mental: 3, social: 4 },
    idade: [18, 1000], viveAte: null,
    destaque: "Força bruta, mente mais fraca",
    nota: "Não envelhece depois de adulto.",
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
 * idade máxima = a menor das duas, não envelhece só se nenhum dos dois envelhece. Pais híbridos usam a raça de base
 * do primeiro lado (o híbrido de híbrido fica para depois).
 */
export function racaDoFilho(a: ChaveRaca, b: ChaveRaca): ChaveRaca {
  const base = (c: ChaveRaca) => (c.startsWith("hibrido:") ? (c.slice(8).split("+")[0] as ChaveOrdinaria) : (c as ChaveOrdinaria));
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
    emoji: humano?.emoji ?? (nome === "Nefilim" ? "🌗" : a.emoji),
    chance: 0,
    inicial: { corpo: media("corpo"), destreza: media("destreza"), mental: media("mental"), social: media("social") },
    idade: [IDADE_MINIMA, Math.min(a.idade[1], b.idade[1])],
    viveAte: a.viveAte === null && b.viveAte === null ? null : Math.min(a.viveAte ?? Infinity, b.viveAte ?? Infinity),
    destaque: `Filho(a) de ${a.nome.toLowerCase()} e ${b.nome.toLowerCase()}: o melhor (e o pior) dos dois lados.`,
    nota: "Raça híbrida: só nasce por linhagem.",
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

/** Texto curto da chance: "80%", "7,5%". */
export const chanceEmTexto = (r: Raca) => `${r.chance.toLocaleString("pt-BR")}%`;

/** "18 a 60 anos" */
export const faixaDeIdade = (r: Raca) => `${r.idade[0]} a ${r.idade[1].toLocaleString("pt-BR")} anos`;
