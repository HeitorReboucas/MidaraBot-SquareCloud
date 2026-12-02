// 🧩 DOTES (plano de 28/11/2026, decisões do dono em 30/11/2026; o documento é o Claude Doc "Midara — Destinos e Dotes").
//
// Talentos pequenos, sem raridade: até 6 equipados, pagos com PONTOS DE DOTE (PD). A coleção é permanente; equipar é livre,
// mas o Dote recém-equipado só vale depois da SINTONIA de 1 h (decisão do dono: "pra evitar trocar no meio das coisas").
// Aqui ficam só os DADOS e as regras PURAS (PD, espaços, o que pode ser equipado junto); quem grava é src/sistemas/dotes.ts.
//
//   - Custo 1 = situacional, 2 = padrão, 3 = amplo ou mexe em perdão; 0 e −1 = PECULIARIDADE (desvantagem que devolve ponto).
//   - `efeito`: os números que somam no `efeitoDe` com o teto do Destino + Dotes; `especiais`: mecânica com código própria,
//     ligada nas fases seguintes (ESPECIAIS_DE_DOTE); `futuro`: o que só vale com combate ou poderes.
//   - Todo Dote tem pelo menos um efeito VIVO hoje (número ou especial), não só o futuro (regra do dono: nada de enfeite).

import { ATRIBUTOS, type ChaveAtributo, type Efeito } from "./racas.ts";

export type CategoriaDeDote = "inteligencia" | "fisicos" | "sociais" | "profissionais" | "combate" | "sorte" | "afinidades";
export const CATEGORIAS_DE_DOTE: Readonly<Record<CategoriaDeDote, { nome: string; emoji: string }>> = {
  inteligencia: { nome: "Inteligência e conhecimento", emoji: "📚" },
  fisicos: { nome: "Físicos e corporais", emoji: "💪" },
  sociais: { nome: "Sociais e personalidade", emoji: "💬" },
  profissionais: { nome: "Profissionais e técnicos", emoji: "🛠️" },
  combate: { nome: "Combate e sobrevivência", emoji: "⚔️" },
  sorte: { nome: "Sorte e peculiaridades", emoji: "🍀" },
  afinidades: { nome: "Afinidades especiais", emoji: "🔮" },
};

/** O teto ABSOLUTO de Dotes equipados. */
export const MAXIMO_DE_DOTES = 6;
/** No máximo quantos Dotes de uma mesma categoria. */
export const MAXIMO_POR_CATEGORIA = 3;
/** No máximo quantos Dotes que dão perdão. */
export const MAXIMO_DE_PERDAO = 1;
/** No máximo quantas peculiaridades. */
export const MAXIMO_DE_PECULIARIDADES = 2;
/** Dote recém-equipado só vale depois disso. */
export const SINTONIA_MS = 60 * 60 * 1000;
/** Caixa de Dotes: só em Onyra (decisão do dono, 30/11/2026). */
export const PRECO_DA_CAIXA = 120;
export const CAIXAS_POR_SEMANA = 3;
/** Essências (o repetido da caixa) que compram uma Escolha livre. */
export const ESSENCIAS_POR_ESCOLHA = 5;
/** Conjuntos salvos. */
export const CONJUNTOS_DE_DOTES = 3;

export const ESPECIAIS_DE_DOTE = {
  requisito_mental: "Mental conta +1 nos requisitos de vaga, curso e vestibular",
  caracteres_250: "Aula e turno valem com 250 caracteres úteis (eram 300; meio período 125)",
  lugar_novo: "A primeira mensagem de RP que vale XP em cada lugar novo dá +40 XP",
  cdb_sem_multa: "Resgatar um CDB antes do prazo não paga a multa de 2%",
  afinidade_outra_raca: "+15% de afinidade com personagens de outra raça",
  passagem_10: "Passagens 10% mais baratas",
  livraria: "−15% na Livraria Kotonoha",
  academia_xp: "Treino da Academia (mansão) +25% de XP",
  viagem_bike_moto: "Viagens de bicicleta e moto 20% mais rápidas",
  doenca_36h: "A Doença só chega depois de 36 h (eram 24)",
  salario_topo: "Nos dois cargos do topo da empresa: +8% de salário",
  teto_afinidade_junto: "Teto de afinidade do RP juntos 40 → 55 e do encontro 80 → 100 por dia",
  status_mais_perto: "Os status pedem 10% menos afinidade; terminar tira 100 (eram 200)",
  ver_afinidade: "No /perfil de alguém, vê a afinidade exata e como o corpo dele está",
  teto_chat_20: "Teto de afinidade do MiChat 10 → 20 por dia",
  lazer_xp_25: "XP do placar do lazer +25%",
  excelente_5: "Excelente no minigame do turno paga +5% a mais",
  pratica_mais_1: "+1 de prática na cozinha por prato",
  mal_nao_queima: "Na cozinha, o Mal não queima porção",
  cena_longa: "+10% de XP de RP nas mensagens com 800+ caracteres úteis",
  trocar_missao: "1 vez por dia, troca uma missão do dia (a do teto não)",
  combustivel_15: "Combustível e manutenção de veículos e aeronaves −15%",
  escritorio_1: "Escritório de casa +1 s",
  aula_fora: "1 vez por semana, uma aula vale em qualquer canal de RP da cidade onde está",
  ferido_leve: "Ferido(a) tira −1 (eram −2)",
  inconsciente_volta: "Inconsciente volta sozinho a 10% da vida depois de 6 h",
  descanso_vida: "Descansar recupera +10% de vida a mais",
  horta_mais_1: "Regar a horta dá +1 Ingrediente",
  dificil_metade: "Minigames 🔥 tiram metade dos segundos da dificuldade",
  debuff_em_20: "Fome, Sede e Cansaço só entram em 20 (era 25)",
  local_oculto: "Quem não é seu contato não vê onde você está no /perfil",
  tempo_extra_8: "1 vez por dia, quando o tempo de uma rodada acaba, ganha +8 s e continua",
  debuff_pesado_leve: "Os debuffs de −3 tiram −2",
  brinde: "No balcão, 8% de chance de levar 1 unidade a mais de graça (até 2 por dia; a reserva paga a loja)",
  azar_compensado: "Depois de 2 Mal seguidos, o próximo minigame tem +1 perdão",
  rp_juntos_xp: "No RP juntos, +3 XP por mensagem sua que valer",
  primeiras_mensagens: "As 3 primeiras mensagens de RP do dia dão +40% de XP",
  passagem_combustivel_10: "Passagens e combustível −10%",
  chegada_xp: "A primeira chegada do dia numa cidade diferente da anterior dá +40 XP",
  tentativa_seguida: "Cada tentativa em dias seguidos na mesma entrevista, vestibular ou prova dá +2 s, até +6",
  derrubar: "5% de chance de derrubar a unidade ao consumir comida ou bebida",
  cozinha_primeira_lenta: "Na cozinha, a 1ª etapa −2 s",
  horario_manha: "RP das 5h às 11h +10% de XP; turno aberto antes das 11h +4% de salário",
  horario_noite: "RP das 20h às 4h +10% de XP; turno aberto depois das 20h +4% de salário",
  canal_diferente: "+8% de XP de RP quando a mensagem é num canal diferente da anterior",
  descanso_10h: "Descansar só a cada 10 h (eram 8)",
  afinidade_sobrenatural: "+15% de afinidade com Anjo, Demônio, Feérico e híbridos deles",
  primeiro_erro: "1 vez por dia, o primeiro erro num minigame não conta",
  entrega_metade: "Taxa de entrega do MiMarket pela metade",
  contatos_5: "+5 contatos no MiChat",
  elemento: "O efeito do elemento escolhido (água: banho e higiene +25%; terra: horta +1 Ingrediente e +1 rosa)",
  sem_cansaco: "Cansaço não tira nada",
  relaxar_30: "Lazer de Relaxar recupera 30% a mais",
  riscar_opcao: "Na primeira rodada de todo minigame de menu, uma opção errada aparece riscada",
  post_xp: "1 vez por dia, postar no MiGram dá +30 XP",
  desvantagem_metade: "A desvantagem da raça pesa a metade",
  emprego_novo: "Nos primeiros 7 dias num emprego novo, turnos +5% de salário",
} as const;
export type EspecialDeDote = keyof typeof ESPECIAIS_DE_DOTE;

/** Escolha feita ao equipar: um atributo (Talentoso) ou um elemento (Afinidade Elemental). */
export type TipoDeEscolha = "atributo" | "elemento";
export type Elemento = "fogo" | "agua" | "terra" | "ar";
export const ELEMENTOS: Readonly<Record<Elemento, { nome: string; emoji: string; texto: string }>> = {
  fogo: { nome: "Fogo", emoji: "🔥", texto: "+3 s nas etapas de fogo e frigideira" },
  agua: { nome: "Água", emoji: "💧", texto: "Banho e itens de higiene +25%" },
  terra: { nome: "Terra", emoji: "🌱", texto: "Horta +1 Ingrediente e +1 rosa" },
  ar: { nome: "Ar", emoji: "🌬️", texto: "Viagens 15% mais rápidas" },
};
export const OPCOES_DA_ESCOLHA: Readonly<Record<TipoDeEscolha, readonly string[]>> = {
  atributo: ATRIBUTOS.map((a) => a.chave),
  elemento: Object.keys(ELEMENTOS),
};

export interface Dote {
  chave: string;
  nome: string;
  emoji: string;
  categoria: CategoriaDeDote;
  /** Pontos de Dote: −1 a 3. */
  custo: number;
  texto: string;
  efeito: Efeito | ((escolha: string) => Efeito);
  especiais?: readonly EspecialDeDote[];
  escolha?: TipoDeEscolha;
  incompativeis?: readonly string[];
  /** Desvantagem com troco (Azarado, Desastrado, Teimoso). */
  peculiaridade?: boolean;
  futuro?: string;
  /** Dote ESPECIAL: vem de um marco (o id da conquista), vale sempre, fora dos espaços e sem PD. */
  marco?: string;
}

const d = (chave: string, nome: string, emoji: string, categoria: CategoriaDeDote, custo: number, texto: string,
  efeito: Dote["efeito"], extra: Partial<Dote> = {}): Dote => ({ chave, nome, emoji, categoria, custo, texto, efeito, ...extra });

export const DOTES: readonly Dote[] = [
  // ---------------- Inteligência e conhecimento ----------------
  d("intelectual", "Intelectual", "👨‍🎓", "inteligencia", 2, "Mental conta +1 nos requisitos de vaga, curso e vestibular (não no minigame nem no combate).", {}, { especiais: ["requisito_mental"] }),
  d("genio_natural", "Gênio Natural", "⚗️", "inteligencia", 3, "+1 perdão nos minigames de Mental.", { perdao: { mental: 1 } }),
  d("memoria_fotografica", "Memória Fotográfica", "📽️", "inteligencia", 2, "+5 s nos minigames de memória.", { segundosEm: { memoria: 5 } }),
  d("raciocinio_rapido", "Raciocínio Rápido", "🗯️", "inteligencia", 2, "+4 s na primeira rodada de todo minigame.", { segundosEm: { primeira: 4 } }),
  d("aprendizado_acelerado", "Aprendizado Acelerado", "🔺", "inteligencia", 3, "+20% de XP profissional; aula e turno valem com 250 caracteres úteis.", { xpProfissional: 20 }, { especiais: ["caracteres_250"] }),
  d("curioso_por_natureza", "Curioso por Natureza", "🤔", "inteligencia", 1, "A primeira mensagem de RP que vale XP em cada lugar novo dá +40 XP.", {}, { especiais: ["lugar_novo"] }),
  d("pensamento_estrategico", "Pensamento Estratégico", "♟️", "inteligencia", 2, "Resgatar um CDB antes do prazo não paga a multa de 2%. +2 Iniciativa.", { combate: { iniciativa: 2 } }, { especiais: ["cdb_sem_multa"] }),
  d("mente_analitica", "Mente Analítica", "🧮", "inteligencia", 2, "+5 s nos minigames de análise.", { segundosEm: { analise: 5 } }),
  d("poliglota", "Poliglota", "🔤", "inteligencia", 2, "+15% de afinidade com personagens de outra raça; passagens 10% mais baratas.", {}, { especiais: ["afinidade_outra_raca", "passagem_10"] }),
  d("conhecimento_enciclopedico", "Conhecimento Enciclopédico", "📙", "inteligencia", 2, "Vestibular e provas +4 s; −15% na Livraria Kotonoha.", { segundosEm: { prova: 4 } }, { especiais: ["livraria"] }),
  // ---------------- Físicos e corporais ----------------
  d("atletico", "Atlético", "🥾", "fisicos", 2, "+2 s nos minigames de Corpo; treino da Academia +25% de XP; +1 Ataque.", { segundosEm: { corpo: 2 }, combate: { ataque: 1 } }, { especiais: ["academia_xp"] }),
  d("flexibilidade_natural", "Flexibilidade Natural", "🤸", "fisicos", 1, "Patinação +4 s; +1 Esquiva.", { segundosEm: { "jogo:patinacao": 4 }, combate: { esquiva: 1 } }),
  d("reflexos_rapidos", "Reflexos Rápidos", "🏓", "fisicos", 2, "+2 s nos minigames de Destreza; +2 Iniciativa.", { segundosEm: { destreza: 2 }, combate: { iniciativa: 2 } }),
  d("coordenacao_excepcional", "Coordenação Excepcional", "🤹", "fisicos", 2, "Capricho na cozinha +3 s por etapa; minigames de coordenação +2 s; +1 Precisão.",
    { segundosEm: { coordenacao: 2, "jogo:cozinha": 3 }, combate: { precisao: 1 } }, { incompativeis: ["desastrado"] }),
  d("resistencia_fisica", "Resistência Física", "🫀", "fisicos", 2, "Fome e sede gastam 15% menos; +5 de vida.", { gasto: { fome: 0.85, sede: 0.85 }, vida: 5 }),
  d("agilidade_natural", "Agilidade Natural", "🐇", "fisicos", 2, "Viagens de bicicleta e moto 20% mais rápidas; +2 Esquiva.", { combate: { esquiva: 2 } }, { especiais: ["viagem_bike_moto"] }),
  d("forca_natural", "Força Natural", "🦾", "fisicos", 2, "+3 espaços na mochila; +2 Ataque.", { mochila: 3, combate: { ataque: 2 } }),
  d("equilibrio_perfeito", "Equilíbrio Perfeito", "☯️", "fisicos", 1, "Boliche e patinação +3 s; +1 Defesa.", { segundosEm: { "jogo:boliche": 3, "jogo:patinacao": 3 }, combate: { defesa: 1 } }),
  d("boa_constituicao", "Boa Constituição", "🩻", "fisicos", 2, "+15 de vida; a Doença só chega depois de 36 h.", { vida: 15 }, { especiais: ["doenca_36h"] }),
  d("sentidos_agucados", "Sentidos Aguçados", "👃", "fisicos", 2, "+4 s nos minigames de percepção; +1 Precisão.", { segundosEm: { percepcao: 4 }, combate: { precisao: 1 } }),
  // ---------------- Sociais e personalidade ----------------
  d("carismatico", "Carismático", "😊", "sociais", 2, "+10% de afinidade de todas as fontes.", { afinidade: 10 }),
  d("persuasivo", "Persuasivo", "🫱", "sociais", 2, "+4 s nos minigames de atendimento; +2 s em toda entrevista.", { segundosEm: { atendimento: 4, entrevista: 2 } }),
  d("lider_nato", "Líder Nato", "🔈", "sociais", 2, "Nos dois cargos do topo da empresa: +8% de salário; +1 Iniciativa.", { combate: { iniciativa: 1 } }, { especiais: ["salario_topo"] }),
  d("intimidador", "Intimidador", "😠", "sociais", 1, "+2 Ataque, +1 Iniciativa.", { combate: { ataque: 2, iniciativa: 1 } },
    { incompativeis: ["empatico"], futuro: "Quem luta com você perde 1 de Iniciativa." }),
  d("empatico", "Empático", "💕", "sociais", 2, "Teto diário de afinidade do RP juntos 40 → 55 e do encontro 80 → 100.", {}, { especiais: ["teto_afinidade_junto"], incompativeis: ["intimidador"] }),
  d("diplomatico", "Diplomático", "🦩", "sociais", 2, "Os status pedem 10% menos afinidade; terminar tira 100 (eram 200).", {}, { especiais: ["status_mais_perto"] }),
  d("desenrolado", "Desenrolado", "😎", "sociais", 2, "−5% nas lojas (balcão e MiMarket).", { preco: -5 }),
  d("observador", "Observador", "🧑‍🔬", "sociais", 1, "No /perfil de alguém, vê a afinidade exata e como o corpo dele está; +1 Esquiva.", { combate: { esquiva: 1 } }, { especiais: ["ver_afinidade"] }),
  d("bom_ouvinte", "Bom Ouvinte", "👂", "sociais", 1, "Teto diário de afinidade do MiChat 10 → 20.", {}, { especiais: ["teto_chat_20"] }),
  d("espirito_competitivo", "Espírito Competitivo", "💯", "sociais", 2, "XP do placar do lazer +25%; Excelente no minigame do turno paga +5% a mais.", {}, { especiais: ["lazer_xp_25", "excelente_5"] }),
  // ---------------- Profissionais e técnicos ----------------
  d("talentoso", "Talentoso", "🖌️", "profissionais", 3, "Ao equipar, escolhe um atributo: +3 s nos minigames dele.",
    (escolha) => ({ segundosEm: { [escolha as ChaveAtributo]: 3 } }), { escolha: "atributo" }),
  d("artesao_nato", "Artesão Nato", "🪓", "profissionais", 2, "+4 s na bancada do técnico e nos diagnósticos de carro e moto; +1 de prática na cozinha por prato.",
    { segundosEm: { "jogo:bancada": 4, "jogo:diagnostico": 4 } }, { especiais: ["pratica_mais_1"] }),
  d("maos_habilidosas", "Mãos Habilidosas", "🖐️", "profissionais", 2, "Na cozinha, o Mal não queima porção; capricho +2 s por etapa.",
    { segundosEm: { "jogo:cozinha": 2 } }, { especiais: ["mal_nao_queima"], incompativeis: ["desastrado"] }),
  d("organizado", "Organizado", "📁", "profissionais", 1, "+4 espaços na mochila.", { mochila: 4 }),
  d("meticuloso", "Meticuloso", "🥼", "profissionais", 3, "+1 perdão nos minigames de percepção e de análise.", { perdao: { percepcao: 1, analise: 1 } }),
  d("criatividade_natural", "Criatividade Natural", "〰️", "profissionais", 2, "+10% de XP de RP nas mensagens com 800+ caracteres úteis.", {}, { especiais: ["cena_longa"] }),
  d("bom_negociador", "Bom Negociador", "💱", "profissionais", 2, "−6% em imóveis, veículos, obras e cômodos.", { precoGrande: -6 }),
  d("planejador", "Planejador", "📆", "profissionais", 1, "1 vez por dia, troca uma missão do dia por outra sorteada.", {}, { especiais: ["trocar_missao"] }),
  d("inventivo", "Inventivo", "🧑‍🔧", "profissionais", 2, "Combustível e manutenção de veículos e aeronaves −15%; Escritório de casa +1 s.", {}, { especiais: ["combustivel_15", "escritorio_1"] }),
  d("autodidata", "Autodidata", "📓", "profissionais", 3, "1 vez por semana, uma aula vale em qualquer canal de RP da cidade; +10% de XP profissional.", { xpProfissional: 10 }, { especiais: ["aula_fora"] }),
  // ---------------- Combate e sobrevivência ----------------
  d("instinto_de_combate", "Instinto de Combate", "🥊", "combate", 2, "Ferido(a) tira −1 (eram −2); +2 Ataque, +1 Defesa.", { combate: { ataque: 2, defesa: 1 } },
    { especiais: ["ferido_leve"], futuro: "+1 no d20 do primeiro ataque de cada luta." }),
  d("mira_precisa", "Mira Precisa", "🎑", "combate", 2, "Tiro ao alvo e spare +4 s; +2 Precisão.", { segundosEm: { "jogo:tiro": 4, "jogo:spare": 4 }, combate: { precisao: 2 } }),
  d("maos_leves", "Mãos Leves", "🎈", "combate", 1, "+2 s nas etapas de cortar e temperar da cozinha; +1 Precisão.",
    { segundosEm: { "jogo:cozinha:cortar": 2, "jogo:cozinha:temperar": 2 }, combate: { precisao: 1 } }, { futuro: "Furto." }),
  d("sobrevivente", "Sobrevivente", "🚑", "combate", 2, "Inconsciente volta sozinho a 10% da vida depois de 6 h; descansar recupera +10% de vida a mais.", {}, { especiais: ["inconsciente_volta", "descanso_vida"] }),
  d("cacador_nato", "Caçador Nato", "🏹", "combate", 1, "Regar a horta dá +1 Ingrediente; +1 Precisão.", { combate: { precisao: 1 } }, { especiais: ["horta_mais_1"], futuro: "Rastrear." }),
  d("sangue_frio", "Sangue Frio", "🌨️", "combate", 2, "Minigames 🔥 tiram metade dos segundos da dificuldade; +1 Foco.", { combate: { foco: 1 } }, { especiais: ["dificil_metade"] }),
  d("instinto_de_perigo", "Instinto de Perigo", "‼️", "combate", 2, "Fome, Sede e Cansaço só entram em 20 (era 25); +2 Esquiva, +1 Defesa.", { combate: { esquiva: 2, defesa: 1 } }, { especiais: ["debuff_em_20"] }),
  d("furtivo", "Furtivo", "🥷", "combate", 1, "Quem não é seu contato não vê onde você está no /perfil; +1 Esquiva, +1 Iniciativa.", { combate: { esquiva: 1, iniciativa: 1 } },
    { especiais: ["local_oculto"], futuro: "Furtividade." }),
  d("improvisador", "Improvisador", "🧷", "combate", 2, "1 vez por dia, quando o tempo de uma rodada acaba, ganha +8 s e continua.", {}, { especiais: ["tempo_extra_8"] }),
  d("determinacao_inabalavel", "Determinação Inabalável", "🪨", "combate", 2, "Os debuffs de −3 (Inanição, Desidratação, Exaustão) tiram −2.", {}, { especiais: ["debuff_pesado_leve"] }),
  // ---------------- Sorte e peculiaridades ----------------
  d("sortudo", "Sortudo", "🎍", "sorte", 2, "No balcão, 8% de chance de levar 1 unidade a mais de graça (até 2 por dia).", {}, { especiais: ["brinde"], incompativeis: ["azarado"] }),
  d("azarado", "Azarado", "🐈‍⬛", "sorte", -1, "Primeira rodada de todo minigame −2 s. Depois de 2 Mal seguidos, o próximo tem +1 perdão.", { segundosEm: { primeira: -2 } },
    { especiais: ["azar_compensado"], incompativeis: ["sortudo"], peculiaridade: true }),
  d("no_lugar_certo", "No Lugar Certo", "📮", "sorte", 1, "No RP juntos (mesmo canal, até 10 min), +3 XP por mensagem sua que valer.", {}, { especiais: ["rp_juntos_xp"] }),
  d("no_momento_certo", "No Momento Certo", "🕛", "sorte", 1, "As 3 primeiras mensagens de RP do dia dão +40% de XP.", {}, { especiais: ["primeiras_mensagens"] }),
  d("espirito_aventureiro", "Espírito Aventureiro", "🌍", "sorte", 2, "Passagens e combustível −10%; a primeira chegada do dia numa cidade diferente da anterior dá +40 XP.", {}, { especiais: ["passagem_combustivel_10", "chegada_xp"] }),
  d("teimoso", "Teimoso", "🐐", "sorte", 0, "Cada tentativa em dias seguidos na mesma entrevista, vestibular ou prova dá +2 s, até +6; −10% de afinidade ganha.", { afinidade: -10 },
    { especiais: ["tentativa_seguida"], incompativeis: ["facilidade_de_adaptacao"], peculiaridade: true }),
  d("desastrado", "Desastrado", "🫨", "sorte", -1, "5% de chance de derrubar a unidade ao consumir comida ou bebida; na cozinha, a 1ª etapa −2 s. +5% de afinidade (o jeito é fofo).", { afinidade: 5 },
    { especiais: ["derrubar", "cozinha_primeira_lenta"], incompativeis: ["coordenacao_excepcional", "maos_habilidosas"], peculiaridade: true }),
  d("madrugador", "Madrugador", "🌅", "sorte", 1, "RP das 5h às 11h +10% de XP; turno aberto antes das 11h +4% de salário.", {}, { especiais: ["horario_manha"], incompativeis: ["noturno"] }),
  d("noturno", "Noturno", "🌛", "sorte", 1, "RP das 20h às 4h +10% de XP; turno aberto depois das 20h +4% de salário.", {}, { especiais: ["horario_noite"], incompativeis: ["madrugador"] }),
  d("inquieto", "Inquieto", "🌪️", "sorte", 1, "+8% de XP de RP quando a mensagem é num canal diferente da anterior; viagens 10% mais rápidas; descansar só a cada 10 h.", { viagem: 10 },
    { especiais: ["canal_diferente", "descanso_10h"] }),
  // ---------------- Afinidades especiais ----------------
  d("afinidade_magica", "Afinidade Mágica", "🪄", "afinidades", 2, "+3 s nos minigames de Mental; +2 Foco.", { segundosEm: { mental: 3 }, combate: { foco: 2 } }, { futuro: "Poderes custam 10% menos energia." }),
  d("sensibilidade_sobrenatural", "Sensibilidade Sobrenatural", "👻", "afinidades", 1, "+15% de afinidade com Anjo, Demônio, Feérico e híbridos deles.", {}, { especiais: ["afinidade_sobrenatural"], futuro: "Sente poderes por perto." }),
  d("instinto_arcano", "Instinto Arcano", "☄️", "afinidades", 2, "1 vez por dia, o primeiro erro num minigame não conta; +1 Foco, +1 Esquiva.", { combate: { foco: 1, esquiva: 1 } },
    { especiais: ["primeiro_erro"], futuro: "A primeira magia da cena não falha." }),
  d("facilidade_com_tecnologia", "Facilidade com Tecnologia", "🖥️", "afinidades", 2, "Taxa de entrega do MiMarket pela metade; +5 contatos no MiChat; Games de Akihabara e fliperama +3 s.",
    { segundosEm: { "jogo:games": 3, "jogo:fliperama": 3 } }, { especiais: ["entrega_metade", "contatos_5"] }),
  d("afinidade_elemental", "Afinidade Elemental", "🟠", "afinidades", 2, "Escolhe ao equipar: fogo (+3 s nas etapas de fogo e frigideira), água (banho e higiene +25%), terra (horta +1 Ingrediente e +1 rosa) ou ar (viagens 15% mais rápidas).",
    (escolha) => escolha === "fogo" ? { segundosEm: { "jogo:cozinha:fogo": 3, "jogo:cozinha:frigideira": 3 } } : escolha === "ar" ? { viagem: 15 } : {},
    { escolha: "elemento", especiais: ["elemento"], futuro: "Poderes do elemento +10%." }),
  d("resistencia_mental", "Resistência Mental", "🧘", "afinidades", 2, "Energia gasta 15% menos; Cansaço não tira nada.", { gasto: { energia: 0.85 } },
    { especiais: ["sem_cansaco"], futuro: "Poderes mentais contra você −25%." }),
  d("percepcao_espiritual", "Percepção Espiritual", "👁️‍🗨️", "afinidades", 1, "Lazer de Relaxar (onsen, mirante, aquário, zoológico) recupera 30% a mais.", {}, { especiais: ["relaxar_30"], futuro: "Vê espíritos." }),
  d("intuicao_extraordinaria", "Intuição Extraordinária", "🔆", "afinidades", 2, "Na primeira rodada de todo minigame de menu, uma opção errada aparece riscada.", {}, { especiais: ["riscar_opcao"] }),
  d("talento_artistico", "Talento Artístico", "🎹", "afinidades", 2, "Karaokê +4 s; 1 vez por dia, postar no MiGram dá +30 XP.", { segundosEm: { "jogo:karaoke": 4 } }, { especiais: ["post_xp"] }),
  d("facilidade_de_adaptacao", "Facilidade de Adaptação", "🦎", "afinidades", 2, "A desvantagem da raça pesa a metade; nos primeiros 7 dias num emprego novo, turnos +5% de salário.", {},
    { especiais: ["desvantagem_metade", "emprego_novo"], incompativeis: ["teimoso"] }),
];

/**
 * 🌟 Dotes ESPECIAIS (pedido do dono, 02/12/2026): não saem em caixa nem em Escolha; o marco dá, e valem SEMPRE (fora dos 6
 * espaços, sem PD), somando no teto do Destino + Dotes como os outros.
 */
export const DOTES_ESPECIAIS: readonly Dote[] = [
  d("influencer", "Influencer", "🌟", "sociais", 0, "+15% de afinidade ganha e +2 s por rodada nos minigames de Social.", { afinidade: 15, segundosEm: { social: 2 } }, { marco: "m_convite10" }),
];
export const dotePorChave = (chave: string | null | undefined): Dote | null => DOTES.find((x) => x.chave === chave) ?? DOTES_ESPECIAIS.find((x) => x.chave === chave) ?? null;
export const dotesDa = (c: CategoriaDeDote) => DOTES.filter((x) => x.categoria === c);
/** O efeito de um Dote (com a escolha, para Talentoso e Afinidade Elemental). */
export const efeitoDoDote = (x: Dote, escolha?: string): Efeito =>
  (typeof x.efeito === "function" ? (escolha ? x.efeito(escolha) : {}) : x.efeito);
/** Dá perdão? (no máximo 1 equipado). */
export const ehDePerdao = (x: Dote) => typeof x.efeito !== "function" && Object.keys(x.efeito.perdao ?? {}).length > 0;
export const escolhaValida = (x: Dote, escolha?: string) => !x.escolha || (!!escolha && OPCOES_DA_ESCOLHA[x.escolha].includes(escolha));

// ---------------- Pontos de Dote e espaços (regras puras) ----------------

/** O que conta para os limites. `extraPd`/`extraEspacos` vêm do Destino (Anomalia, Livre das Amarras). */
export interface Jornada { somaDoPotencial: number; nivel: number; marcos: number; extraPd?: number; extraEspacos?: number }

/** A fórmula dos pontos de Dote (o guia lê daqui). */
export const PD = { base: 3, potencialPorPonto: 10, nivelPorPonto: 10, marcosPorPonto: 5, maximoDeMarcos: 3 } as const;
/** PD = 3 + ⌊potencial ÷ 10⌋ + ⌊nível ÷ 10⌋ + min(3, ⌊marcos ÷ 5⌋) + Destino. */
export const pontosDeDote = (j: Jornada) =>
  PD.base + Math.floor(j.somaDoPotencial / PD.potencialPorPonto) + Math.floor(j.nivel / PD.nivelPorPonto)
  + Math.min(PD.maximoDeMarcos, Math.floor(j.marcos / PD.marcosPorPonto)) + (j.extraPd ?? 0);

/** Os degraus dos espaços: 2 na ficha, 3 no 10, 4 no 20, 5 no 35 com 8 marcos, 6 no 50 com 15 marcos. */
export const DEGRAUS_DE_ESPACO: readonly { espacos: number; nivel: number; marcos: number }[] = [
  { espacos: 2, nivel: 1, marcos: 0 },
  { espacos: 3, nivel: 10, marcos: 0 },
  { espacos: 4, nivel: 20, marcos: 0 },
  { espacos: 5, nivel: 35, marcos: 8 },
  { espacos: 6, nivel: 50, marcos: 15 },
];
export function espacosDeDote(j: Jornada): number {
  const base = Math.max(...DEGRAUS_DE_ESPACO.filter((g) => j.nivel >= g.nivel && j.marcos >= g.marcos).map((g) => g.espacos));
  return Math.min(MAXIMO_DE_DOTES, base + (j.extraEspacos ?? 0));
}

export interface Limites { pd: number; espacos: number }
export const custoTotal = (chaves: readonly string[]) => chaves.reduce((s, c) => s + (dotePorChave(c)?.custo ?? 0), 0);

/** Por que esse conjunto não vale (null: vale). Regras de montagem do documento. */
export function problemaDoConjunto(chaves: readonly string[], l: Limites): string | null {
  const lista = chaves.map((c) => dotePorChave(c));
  if (lista.some((x) => !x)) return "Dote desconhecido.";
  const dotes = lista as Dote[];
  if (new Set(chaves).size !== chaves.length) return "O mesmo Dote duas vezes.";
  if (dotes.length > Math.min(l.espacos, MAXIMO_DE_DOTES)) return `Só cabem ${Math.min(l.espacos, MAXIMO_DE_DOTES)} Dotes equipados agora.`;
  const custo = custoTotal(chaves);
  if (custo > l.pd) return `Os Dotes custam ${custo} PD e você tem ${l.pd}.`;
  for (const [cat, info] of Object.entries(CATEGORIAS_DE_DOTE)) {
    if (dotes.filter((x) => x.categoria === cat).length > MAXIMO_POR_CATEGORIA) return `No máximo ${MAXIMO_POR_CATEGORIA} Dotes de ${info.nome}.`;
  }
  if (dotes.filter(ehDePerdao).length > MAXIMO_DE_PERDAO) return "Só cabe 1 Dote de perdão (Gênio Natural ou Meticuloso).";
  if (dotes.filter((x) => x.peculiaridade).length > MAXIMO_DE_PECULIARIDADES) return `No máximo ${MAXIMO_DE_PECULIARIDADES} peculiaridades.`;
  for (const x of dotes) {
    const briga = dotes.find((y) => x.incompativeis?.includes(y.chave));
    if (briga) return `${x.nome} não combina com ${briga.nome}.`;
  }
  return null;
}

/** Pode equipar `novo` junto dos `equipados`? */
export const problemaAoEquipar = (equipados: readonly string[], novo: string, l: Limites): string | null =>
  equipados.includes(novo) ? "Esse Dote já está equipado." : problemaDoConjunto([...equipados, novo], l);

/** Quando os limites caem: tira os ÚLTIMOS equipados até o conjunto valer. Devolve o que fica e o que saiu. */
export function ajustarAosLimites(emOrdem: readonly string[], l: Limites): { ficam: string[]; saem: string[] } {
  const ficam = [...emOrdem];
  const saem: string[] = [];
  while (ficam.length && problemaDoConjunto(ficam, l)) saem.unshift(ficam.pop()!);
  return { ficam, saem };
}
