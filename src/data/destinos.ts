// 🌠 DESTINOS (plano de 28/11/2026, decisões do dono em 30/11/2026; o documento é o Claude Doc "Midara — Destinos e Dotes").
//
// Cada personagem tem UM Destino ativo, sorteado por roll. Raridade fixa por Destino, chance igual dentro da raridade.
// Aqui ficam só os DADOS e as regras PURAS (chances, pity, sorteio): quem rola, cobra e grava é src/sistemas/destino.ts.
//
//   - `efeito`: os números que somam no `efeitoDe` (src/sistemas/tracos.ts), com o teto do Destino + Dotes.
//   - `especiais`: mecânicas com código próprio (sequência, capricho do dia, golpe de sorte...), ligadas em fases seguintes.
//     Cada uma está em ESPECIAIS_DE_DESTINO com o texto; o teste confere que nenhum Destino cita chave que não existe.
//   - `futuro`: o que só vale quando o combate ou os poderes existirem (🔒 no documento).
//   - `pp`: o poder estimado na régua do documento (1 PP = +1% de XP de RP). Não aparece para o jogador; o teste confere que
//     a média sobe com a raridade e que cada um fica na faixa da raridade dele.
//
// Pity em escada (decidido): 4 contadores (raro, épico, lendário, mítico), cada um com garantia; o suave faz a garantia quase
// nunca ser preciso. Tirar uma raridade zera o contador dela e os de baixo; os de cima seguem contando. O roll de NASCIMENTO
// (a ficha) não usa nem avança o pity e nunca dá Mítico (decisão do dono: o máximo no nascimento é Lendário).

import type { Efeito, Sorte, StatusDeCombate } from "./racas.ts";

export type RaridadeDeDestino = "incomum" | "raro" | "epico" | "lendario" | "mitico";
export const ORDEM_DAS_RARIDADES: readonly RaridadeDeDestino[] = ["incomum", "raro", "epico", "lendario", "mitico"];
/** As raridades que têm contador de pity (o Incomum é o que sobra). */
export type RaridadeComPity = Exclude<RaridadeDeDestino, "incomum">;
export const RARIDADES_COM_PITY: readonly RaridadeComPity[] = ["raro", "epico", "lendario", "mitico"];

export interface Raridade {
  chave: RaridadeDeDestino;
  nome: string;
  emoji: string;
  /** Chance da raridade num roll normal, em %. A soma das 5 é 100. */
  chance: number;
  /** Pity: a partir de que roll o suave começa (o roll `suave + 1` já sobe), quanto sobe por roll e a garantia. */
  pity?: { suave?: number; passo?: number; garantia: number };
  /** Fragmentos do Destino que o descartado dessa raridade vira. */
  fragmentos: number;
  /** Fragmentos para "Recordar" um Destino dessa raridade do Arquivo (null: não dá). */
  recordar: number | null;
  /** Faixa de PP esperada. */
  pp: readonly [min: number, max: number];
}

export const RARIDADES: Readonly<Record<RaridadeDeDestino, Raridade>> = {
  incomum: { chave: "incomum", nome: "Incomum", emoji: "🟢", chance: 70, fragmentos: 2, recordar: 40, pp: [8, 10] },
  raro: { chave: "raro", nome: "Raro", emoji: "🔵", chance: 22, pity: { garantia: 10 }, fragmentos: 5, recordar: 100, pp: [14, 16] },
  epico: { chave: "epico", nome: "Épico", emoji: "🟣", chance: 6.5, pity: { suave: 30, passo: 6, garantia: 45 }, fragmentos: 15, recordar: 250, pp: [22, 25] },
  lendario: { chave: "lendario", nome: "Lendário", emoji: "🟡", chance: 1.3, pity: { suave: 60, passo: 4, garantia: 85 }, fragmentos: 40, recordar: null, pp: [30, 34] },
  mitico: { chave: "mitico", nome: "Mítico", emoji: "🔴", chance: 0.2, pity: { suave: 220, passo: 1.5, garantia: 280 }, fragmentos: 100, recordar: null, pp: [40, 45] },
};

/** Preços em 💎 Onyra (decisão do dono, 30/11/2026: "pode deixar, fica caro"). */
export const PRECO_DO_ROLL = 160;
export const PRECO_DO_PACOTE = 1_440;
export const ROLLS_NO_PACOTE = 10;
/**
 * 🗄️ Slot de Destino (pedido do dono, 30/11/2026): compra ÚNICA da conta (sobrevive a reset e troca de personagem). Guarda um
 * 2º Destino SEM efeito; a pessoa troca o ativo pelo guardado 1 vez a cada `TROCA_DO_SLOT_MS`. Não dobra o poder.
 */
export const PRECO_DO_SLOT = 800;
export const TROCA_DO_SLOT_MS = 24 * 60 * 60 * 1000;
/** Fragmentos que viram 1 roll grátis. */
export const FRAGMENTOS_POR_ROLL = 50;
/** O resultado pendente some sem escolha depois disso (vale "manter o atual"). */
export const PRAZO_DO_PENDENTE_MS = 24 * 60 * 60 * 1000;

// ---------------- Mecânicas especiais (ligadas nas fases seguintes) ----------------

export const ESPECIAIS_DE_DESTINO = {
  perdao_primeiro_do_dia: "+1 perdão no primeiro minigame do dia (até o nível 15 em todos; depois só em entrevista e vestibular)",
  debuff_leve: "Os debuffs de −1 não tiram nada; os de −3 tiram −2",
  puxar_o_grupo: "Em atividade com outra pessoa, ela ganha +10% e você +5% (1 vez por par, por dia, por tipo)",
  sem_ferido: "Ferido(a) não tira nada",
  depois_do_mal: "Depois de um minigame Mal, o próximo (até 24 h) tem +1 perdão e +4 s",
  entrevista_de_novo: "1 vez por semana, entrevista recusada pode ser tentada de novo no mesmo dia",
  missoes_ienes: "+10% nos Mi-Yens das missões",
  achado: "1 vez por dia, ao bater ponto, 20% de chance de achar M¥ 50 a 200 (da reserva)",
  sequencia: "+1% de XP de RP e de salário por dia seguido com o teto de RP ou um turno, até +12%; um dia parado corta pela metade",
  promocao_rapida: "Promoções pedem 25% menos tempo de experiência",
  nivel_do_cargo: "O nível pedido pelos cargos cai 2",
  golpe_de_sorte: "1 vez por partida, uma rodada errada tem 40% de chance de virar acerto",
  missoes_duas_vezes: "As missões do dia são sorteadas 2 vezes e você escolhe",
  caixa_dupla: "Caixa de Dotes abre 2 e você fica com 1",
  descanso_6h: "Descansar fica livre a cada 6 h (era 8)",
  exaustao_leve: "Exaustão tira −1 (era −3)",
  placar_melhor: "Excelente paga +40% (era +30%) e Bom +15% (era +10%)",
  lazer_xp_30: "XP do placar do lazer +30%",
  potencial_dois: "+1 potencial em dois atributos (escolhe ao receber)",
  filho_potencial: "Filho que nascer de você ganha +1 potencial no seu atributo mais alto",
  heranca_dupla: "Na troca de personagem, o filho herda 2 Dotes seus (em vez de 1)",
  social_que_vale: "+1 Social que vale (como acessório: passa o potencial, divide o teto de +3)",
  entrevista_raspando: "Em entrevista, Raspando já passa",
  ceo_salario: "Como CEO, +10% no próprio salário",
  capricho_do_dia: "À meia-noite sorteia 1 de 6 bônus para o dia (semente pessoa + dia)",
  teto_acessorios_4: "O teto de bônus dos acessórios sobe de +3 para +4 por atributo",
  potencial_maior: "+1 potencial no atributo de maior potencial",
  pontos_pos_50: "Depois do nível 50, cada 15.000 XP dá 1 ponto de atributo (até +4)",
  noticia_nivel: "Notícia automática no MiNews a cada 10 níveis",
  anula_desvantagem: "Anula a desvantagem da raça",
  contra_a_mare: "Com debuff do corpo ou vida abaixo de 50%: +15% de XP de RP e +3 em todos os status de combate",
  nivel_do_cargo_3: "Pode se candidatar com o nível até 3 abaixo do pedido",
  espaco_de_dote: "+1 espaço de Dote (nunca passa de 6)",
  pd_2: "+2 pontos de Dote",
  quebra_regra: "1 vez por semana, quebra uma regra de \"uma por dia\" (turno a mais pagando 50%, entrada de lazer ou tentativa)",
  aulas_menos: "Cursos pedem 25% menos aulas por período",
  pontos_cada_2: "1 ponto de atributo a cada 2 níveis (era 3)",
  potencial_ao_chegar: "Quando um atributo chega ao potencial, o potencial dele sobe 1 (uma vez por atributo)",
  pratica_1_5: "Prática na cozinha ×1,5",
  xp_profissional_1_5: "XP profissional ×1,5",
  potencial_legado: "+2 potencial num atributo e +1 nos outros três (escolhe ao receber)",
  refazer_rodada: "1 vez por partida, refaz uma rodada errada (situação nova, tempo cheio)",
  duas_tentativas: "Entrevista, vestibular e provas: 2 tentativas por dia",
  manutencao_metade: "Manutenção das aeronaves −50%",
  profecias: "3 Profecias por semana (300 XP e M¥ 1.000 cada); as 3 em 4 semanas dão 1 Escolha de Dote",
  joia_da_coroa: "Ganha o efeito inteiro de um Destino Incomum ou Raro (troca 1 vez por semana)",
  noticia_coroa: "Título Coroado(a) e notícia no MiNews ao obter",
  teto_rp_35: "O teto de RP com XP por dia sobe de 25 para 35 mensagens",
  teto_acessorios_5: "O teto de bônus dos acessórios sobe de +3 para +5 por atributo",
  debuff_metade: "Os debuffs do corpo tiram a metade",
  sem_nivel: "Ignora o requisito de NÍVEL de cargos e cursos",
} as const;
export type EspecialDeDestino = keyof typeof ESPECIAIS_DE_DESTINO;

export interface Ativavel { nome: string; emoji: string; recargaHoras: number; texto: string }

/** O que o efeito de um Destino pode depender (hoje só o nível). */
export interface ContextoDoDestino { nivel: number }

export interface Destino {
  chave: string;
  nome: string;
  emoji: string;
  raridade: RaridadeDeDestino;
  /** O que faz, em uma frase para o jogador. */
  texto: string;
  /** Limites e condições. */
  limites: string;
  efeito: Efeito | ((c: ContextoDoDestino) => Efeito);
  especiais?: readonly EspecialDeDestino[];
  ativavel?: Ativavel;
  futuro?: string;
  pp: number;
}

const todos = (n: number): Partial<Record<StatusDeCombate, number>> =>
  ({ ataque: n, defesa: n, precisao: n, esquiva: n, foco: n, iniciativa: n });

export const DESTINOS: readonly Destino[] = [
  // ---------------- Incomum ----------------
  {
    chave: "sorte_de_principiante", nome: "Sorte de Principiante", emoji: "☘️", raridade: "incomum", pp: 9,
    texto: "Até o nível 15: +15% de XP de RP e +1 perdão no primeiro minigame do dia. Do 16 em diante: +6% de XP e o perdão só em entrevista e vestibular.",
    limites: "Feito para enfraquecer: é o Destino do novato.",
    efeito: (c) => ({ xp: c.nivel <= 15 ? 15 : 6 }), especiais: ["perdao_primeiro_do_dia"],
  },
  {
    chave: "espirito_inabalavel", nome: "Espírito Inabalável", emoji: "🗻", raridade: "incomum", pp: 8,
    texto: "Os debuffs de −1 (Fome, Sede, Cansaço, Mal cheiroso) não tiram nada; os de −3 tiram −2. +1 Defesa.",
    limites: "Imundo(a) e Inconsciente continuam impedindo o trabalho.",
    efeito: { combate: { defesa: 1 } }, especiais: ["debuff_leve"],
  },
  {
    chave: "lider_nato", nome: "Líder Nato", emoji: "📯", raridade: "incomum", pp: 8,
    texto: "Em atividade com outra pessoa (lazer em dupla, cozinhar junto, encontro, viagem em grupo, RP juntos), ela ganha +10% do que a atividade dá e você +5%. +2 Iniciativa.",
    limites: "1 vez por par, por dia, por tipo de atividade; a outra ficha aprovada há 7+ dias.",
    efeito: { combate: { iniciativa: 2 } }, especiais: ["puxar_o_grupo"],
  },
  {
    chave: "mente_brilhante", nome: "Mente Brilhante", emoji: "🔦", raridade: "incomum", pp: 9,
    texto: "+3 s nos minigames de Mental; vestibular e provas com +1 perdão. +1 Foco.",
    limites: "O perdão não soma com outro perdão (teto do Destino + Dotes).",
    efeito: { segundosEm: { mental: 3 }, perdao: { prova: 1 }, combate: { foco: 1 } },
  },
  {
    chave: "estrela_ascendente", nome: "Estrela Ascendente", emoji: "🔯", raridade: "incomum", pp: 9,
    texto: "+2% de XP de RP e mais +2% a cada 10 níveis (12% no 50). +1% de salário a cada 10 níveis.",
    limites: "Cresce com a jornada: fraco no começo, forte no fim.",
    efeito: (c) => ({ xp: 2 + 2 * Math.floor(c.nivel / 10), salario: Math.floor(c.nivel / 10) }),
  },
  {
    chave: "sangue_de_guerreiro", nome: "Sangue de Guerreiro", emoji: "🗡️", raridade: "incomum", pp: 8,
    texto: "+15 de vida máxima; Ferido(a) não tira nada. +2 Ataque, +1 Defesa.",
    limites: "Vida e combate somam no teto do Destino + Dotes.",
    efeito: { vida: 15, combate: { ataque: 2, defesa: 1 } }, especiais: ["sem_ferido"],
    futuro: "No combate: o primeiro golpe de cada luta +2.",
  },
  {
    chave: "alma_indomavel", nome: "Alma Indomável", emoji: "🪔", raridade: "incomum", pp: 8,
    texto: "Depois de um minigame Mal, o próximo (até 24 h) tem +1 perdão e +4 s. 1 vez por semana, uma entrevista recusada pode ser tentada de novo no mesmo dia.",
    limites: "O bônus depois do Mal não acumula: um Mal novo só renova o prazo.",
    efeito: {}, especiais: ["depois_do_mal", "entrevista_de_novo"],
  },
  {
    chave: "instinto_agucado", nome: "Instinto Aguçado", emoji: "🪬", raridade: "incomum", pp: 8,
    texto: "+6 s na primeira rodada de todo minigame e +1 s nas outras. +2 Esquiva, +1 Iniciativa.",
    limites: "Os segundos entram no teto de +8 s do Destino + Dotes.",
    efeito: { segundosEm: { primeira: 5, todos: 1 }, combate: { esquiva: 2, iniciativa: 1 } },
    futuro: "No combate: nunca é pego de surpresa.",
  },
  {
    chave: "abencoado_pela_fortuna", nome: "Abençoado pela Fortuna", emoji: "🧧", raridade: "incomum", pp: 8,
    texto: "−4% nas lojas; +10% nos Mi-Yens das missões; 1 vez por dia, ao bater ponto, 20% de chance de um achado de M¥ 50 a 200.",
    limites: "O achado sai da reserva; sem reserva, não acontece.",
    efeito: { preco: -4 }, especiais: ["missoes_ienes", "achado"],
  },
  {
    chave: "persistencia_extraordinaria", nome: "Persistência Extraordinária", emoji: "⛰️", raridade: "incomum", pp: 10,
    texto: "Cada dia seguido em que você chega ao teto de RP ou faz um turno que valeu soma +1% de XP de RP e +1% de salário, até +12%.",
    limites: "Um dia parado corta a sequência pela metade (arredonda para baixo).",
    efeito: {}, especiais: ["sequencia"],
  },
  // ---------------- Raro ----------------
  {
    chave: "destinado_a_grandeza", nome: "Destinado à Grandeza", emoji: "🔱", raridade: "raro", pp: 15,
    texto: "Promoções pedem 25% menos tempo de experiência; o nível pedido pelos cargos cai 2; +5% de salário.",
    limites: "Atributo, diploma e vaga continuam obrigatórios; o CEO continua vaga única.",
    efeito: { salario: 5 }, especiais: ["promocao_rapida", "nivel_do_cargo"],
  },
  {
    chave: "filho_da_fortuna", nome: "Filho da Fortuna", emoji: "🎰", raridade: "raro", pp: 15,
    texto: "1 vez por partida, uma rodada errada tem 40% de chance de virar acerto. −6% nas lojas. Missões do dia sorteadas 2 vezes, você escolhe. Caixa de Dotes abre 2 e você fica com 1.",
    limites: "O golpe de sorte não vale em teste da equipe nem em lazer em dupla.",
    efeito: { preco: -6 }, especiais: ["golpe_de_sorte", "missoes_duas_vezes", "caixa_dupla"],
  },
  {
    chave: "vontade_de_ferro", nome: "Vontade de Ferro", emoji: "⚙️", raridade: "raro", pp: 14,
    texto: "A energia gasta 35% menos; descansar fica livre a cada 6 h; Exaustão tira −1. +2 Foco, +1 Defesa.",
    limites: "A redução de debuff não soma com outra: vale a melhor.",
    efeito: { gasto: { energia: 0.65 }, combate: { foco: 2, defesa: 1 } }, especiais: ["descanso_6h", "exaustao_leve"],
    futuro: "Poderes mentais contra você duram 25% menos.",
  },
  {
    chave: "predestinado_a_vitoria", nome: "Predestinado à Vitória", emoji: "⚜️", raridade: "raro", pp: 15,
    texto: "No placar dos minigames, Excelente paga +40% e Bom +15%. +2 s em todo minigame. XP do placar do lazer +30%.",
    limites: "O bônus do placar sai do caixa da empresa, como hoje.",
    efeito: { segundosEm: { todos: 2 } }, especiais: ["placar_melhor", "lazer_xp_30"],
    futuro: "No combate: ganha os empates de Iniciativa.",
  },
  {
    chave: "herdeiro_de_uma_lenda", nome: "Herdeiro de uma Lenda", emoji: "📃", raridade: "raro", pp: 15,
    texto: "+1 potencial em dois atributos (escolhe ao receber). +8% de XP de RP. Filho seu nasce com +1 potencial; na troca de personagem, o filho herda 2 Dotes seus.",
    limites: "Ao trocar de Destino, o potencial extra sai (os pontos acima voltam livres).",
    efeito: { xp: 8 }, especiais: ["potencial_dois", "filho_potencial", "heranca_dupla"],
  },
  {
    chave: "alma_de_um_rei", nome: "Alma de um Rei", emoji: "🫅", raridade: "raro", pp: 15,
    texto: "+1 Social que vale (como acessório). +15% de afinidade. Em entrevista, Raspando já passa. Como CEO, +10% no próprio salário.",
    limites: "O +1 divide o teto de +3 com os acessórios.",
    efeito: { afinidade: 15 }, especiais: ["social_que_vale", "entrevista_raspando", "ceo_salario"],
  },
  {
    chave: "o_improvavel", nome: "O Improvável", emoji: "🃏", raridade: "raro", pp: 15,
    texto: "Capricho do dia: à meia-noite sorteia 1 de 6 (+20% de XP; +15% de salário; +5 s em todo minigame; −12% nas lojas; +40% de afinidade; viagens 50% mais rápidas). +3% de XP fixo.",
    limites: "Semente pessoa + dia: não dá para re-sortear. Aparece na tela Hoje.",
    efeito: { xp: 3 }, especiais: ["capricho_do_dia"],
  },
  {
    chave: "alem_dos_limites", nome: "Além dos Limites", emoji: "🛸", raridade: "raro", pp: 14,
    texto: "O teto dos acessórios sobe de +3 para +4 por atributo. +1 potencial no atributo de maior potencial. Depois do nível 50, cada 15.000 XP dá 1 ponto (até +4).",
    limites: "Os pontos depois do 50 continuam presos ao potencial.",
    efeito: {}, especiais: ["teto_acessorios_4", "potencial_maior", "pontos_pos_50"],
  },
  // ---------------- Épico ----------------
  {
    chave: "protagonista_de_sua_era", nome: "O Protagonista de Sua Era", emoji: "🎥", raridade: "epico", pp: 23,
    texto: "+12% de XP de RP; +15% de afinidade. Momento de protagonista: 3 h com +50% de XP de RP e +4 s em todo minigame. Notícia no MiNews a cada 10 níveis.",
    limites: "Recarga de 7 dias. O +50% entra na regra dos temporários.",
    efeito: { xp: 12, afinidade: 15 }, especiais: ["noticia_nivel"],
    ativavel: { nome: "Momento de protagonista", emoji: "🎬", recargaHoras: 7 * 24, texto: "3 h com +50% de XP de RP e +4 s em todo minigame" },
  },
  {
    chave: "desafiante_do_destino", nome: "Desafiante do Destino", emoji: "🌩️", raridade: "epico", pp: 23,
    texto: "Anula a desvantagem da raça. Com debuff ou vida abaixo de 50%: +15% de XP e +3 em todos os status. Minigames 🔥 +4 s. Candidata-se com o nível até 3 abaixo.",
    limites: "O atributo pedido pela vaga continua obrigatório.",
    efeito: { segundosEm: { dificil: 4 } }, especiais: ["anula_desvantagem", "contra_a_mare", "nivel_do_cargo_3"],
  },
  {
    chave: "anomalia_do_mundo", nome: "A Anomalia do Mundo", emoji: "🪐", raridade: "epico", pp: 22,
    texto: "+1 espaço de Dote e +2 pontos de Dote. 1 vez por semana, quebra uma regra de \"uma por dia\" (turno a mais pagando 50%, entrada de lazer ou tentativa).",
    limites: "O espaço extra nunca passa do teto absoluto de 6.",
    efeito: {}, especiais: ["espaco_de_dote", "pd_2", "quebra_regra"],
  },
  {
    chave: "genio_entre_genios", nome: "O Gênio entre Gênios", emoji: "🧑‍🎓", raridade: "epico", pp: 23,
    texto: "Cursos pedem 25% menos aulas por período. Provas e vestibular com +1 perdão e +5 s. +4 s nos minigames de Mental. XP profissional +30%. +2 Foco.",
    limites: "Segundos e perdão entram no teto do Destino + Dotes.",
    efeito: { segundosEm: { mental: 4, prova: 5 }, perdao: { prova: 1 }, xpProfissional: 30, combate: { foco: 2 } }, especiais: ["aulas_menos"],
  },
  {
    chave: "prodigio_inigualavel", nome: "Prodígio Inigualável", emoji: "🎋", raridade: "epico", pp: 24,
    texto: "1 ponto de atributo a cada 2 níveis (era 3). Atributo que chega ao potencial ganha +1 de potencial (uma vez cada). Prática na cozinha e XP profissional ×1,5.",
    limites: "Os pontos continuam presos ao potencial; o ganho é chegar lá mais cedo.",
    efeito: {}, especiais: ["pontos_cada_2", "potencial_ao_chegar", "pratica_1_5", "xp_profissional_1_5"],
  },
  // ---------------- Lendário ----------------
  {
    chave: "legado_dos_deuses", nome: "O Legado dos Deuses", emoji: "🏺", raridade: "lendario", pp: 32,
    texto: "+2 potencial num atributo e +1 nos outros três. +25 de vida máxima. +2 Foco. Bênção: tira todos os debuffs e enche o corpo.",
    limites: "Bênção com recarga de 7 dias.",
    efeito: { vida: 25, combate: { foco: 2 } }, especiais: ["potencial_legado"],
    ativavel: { nome: "Bênção", emoji: "🕊️", recargaHoras: 7 * 24, texto: "Tira todos os debuffs (doença inclusa) e enche fome, sede, energia, higiene e vida" },
    futuro: "Poderes: +1 nível de domínio.",
  },
  {
    chave: "abencoado_pelo_destino", nome: "Abençoado pelo Destino", emoji: "🧵", raridade: "lendario", pp: 31,
    texto: "1 vez por partida, refaz uma rodada errada. +10% de XP de RP; −8% nas lojas. Entrevista, vestibular e provas: 2 tentativas por dia. Fio do destino: o próximo minigame com +1 perdão.",
    limites: "Fio do destino com recarga de 24 h. O refazer não vale em lazer em dupla.",
    efeito: { xp: 10, preco: -8 }, especiais: ["refazer_rodada", "duas_tentativas"],
    ativavel: { nome: "Fio do destino", emoji: "🧵", recargaHoras: 24, texto: "O próximo minigame começa com +1 perdão" },
  },
  {
    chave: "herdeiro_celeste", nome: "Herdeiro Celeste", emoji: "☁️", raridade: "lendario", pp: 32,
    texto: "Viagens 40% mais rápidas; manutenção das aeronaves −50%; higiene cai 50% mais devagar; +20% de afinidade; +15 de vida; +6% de XP; +3 Foco, +2 Esquiva, +2 Defesa. Asas do céu: a próxima viagem chega na hora.",
    limites: "Asas do céu com recarga de 24 h, sem passageiros.",
    efeito: { viagem: 40, gasto: { higiene: 0.5 }, afinidade: 20, vida: 15, xp: 6, combate: { foco: 3, esquiva: 2, defesa: 2 } },
    especiais: ["manutencao_metade"],
    ativavel: { nome: "Asas do céu", emoji: "🪽", recargaHoras: 24, texto: "A próxima viagem (sem passageiros) chega na hora" },
    futuro: "Poderes de luz.",
  },
  {
    chave: "escolhido_da_profecia", nome: "O Escolhido da Profecia", emoji: "🌜", raridade: "lendario", pp: 31,
    texto: "3 Profecias por semana, cada uma paga 300 XP e M¥ 1.000; as 3 em 4 semanas dão 1 Escolha de Dote. +10% de XP de RP; +2 em todos os status de combate.",
    limites: "Profecia não paga Onyra. Sem reserva, só o XP.",
    efeito: { xp: 10, combate: todos(2) }, especiais: ["profecias"],
  },
  // ---------------- Mítico ----------------
  {
    chave: "coroa_do_destino", nome: "Coroa do Destino", emoji: "🎇", raridade: "mitico", pp: 45,
    texto: "Joia da coroa: o efeito inteiro de um Destino Incomum ou Raro junto. +15% de XP de RP; +10% de salário; −10% nas lojas; +2 em todos os status. Título Coroado(a).",
    limites: "A joia troca 1 vez por semana e conta nos tetos como o resto.",
    efeito: { xp: 15, salario: 10, preco: -10, combate: todos(2) }, especiais: ["joia_da_coroa", "noticia_coroa"],
  },
  {
    chave: "livre_das_amarras", nome: "Livre das Amarras", emoji: "⛓️‍💥", raridade: "mitico", pp: 43,
    texto: "Teto de RP com XP por dia de 25 para 35; teto dos acessórios de +3 para +5; anula a desvantagem da raça; debuffs pela metade; +1 espaço de Dote; ignora o nível pedido por cargos e cursos.",
    limites: "Atributo, diploma e vaga continuam obrigatórios; o espaço extra respeita o teto de 6.",
    efeito: {}, especiais: ["teto_rp_35", "teto_acessorios_5", "anula_desvantagem", "debuff_metade", "espaco_de_dote", "sem_nivel"],
  },
];

export const destinoPorChave = (chave: string | null | undefined): Destino | null => DESTINOS.find((d) => d.chave === chave) ?? null;
export const destinosDa = (r: RaridadeDeDestino) => DESTINOS.filter((d) => d.raridade === r);
/** O efeito de um Destino para quem está no nível `nivel`. */
export const efeitoDoDestino = (d: Destino, c: ContextoDoDestino): Efeito => (typeof d.efeito === "function" ? d.efeito(c) : d.efeito);
/** Destinos que podem ser a joia da Coroa. */
export const podeSerJoia = (d: Destino) => d.raridade === "incomum" || d.raridade === "raro";

// ---------------- Chances e pity (regras puras) ----------------

/** Rolls seguidos SEM cada raridade (ou melhor). Fica na conta (coleção protegida), não no personagem. */
export type Contadores = Record<RaridadeComPity, number>;
export const CONTADORES_ZERADOS: Contadores = { raro: 0, epico: 0, lendario: 0, mitico: 0 };

/** "normal" (pago ou grátis), "nascimento" (a ficha: sem Mítico, sem pity) e "estelar" (Épico ou melhor garantido). */
export type TabelaDoRoll = "normal" | "nascimento" | "estelar";

const posicao = (r: RaridadeDeDestino) => ORDEM_DAS_RARIDADES.indexOf(r);
/** Chance base de "essa raridade OU MELHOR", em %. */
const acumuladaBase = (r: RaridadeDeDestino) => ORDEM_DAS_RARIDADES.filter((x) => posicao(x) >= posicao(r)).reduce((s, x) => s + RARIDADES[x].chance, 0);

/** Chance de "essa raridade ou melhor" no PRÓXIMO roll, com `contador` rolls seguidos sem ela. */
export function chanceComPity(r: RaridadeComPity, contador: number): number {
  const base = acumuladaBase(r);
  const p = RARIDADES[r].pity!;
  const n = contador + 1;
  if (n >= p.garantia) return 100;
  if (p.suave !== undefined && n > p.suave) return Math.min(100, base + (n - p.suave) * (p.passo ?? 0));
  return base;
}

const arred = (n: number) => Math.round(n * 1e6) / 1e6;

/** As chances de cada raridade no próximo roll (somam 100). */
export function chancesDoRoll(c: Contadores, tabela: TabelaDoRoll = "normal"): Record<RaridadeDeDestino, number> {
  let m: number, l: number, e: number, r: number;
  if (tabela === "nascimento") {
    m = 0;
    l = RARIDADES.lendario.chance;
    e = l + RARIDADES.epico.chance;
    r = e + RARIDADES.raro.chance;
  } else {
    m = chanceComPity("mitico", c.mitico);
    l = Math.max(m, chanceComPity("lendario", c.lendario));
    if (tabela === "estelar") {
      // Épico garantido; Lendário e Mítico na proporção da tabela normal (16,25% e 2,5%), ou o pity se for maior.
      const fator = 100 / acumuladaBase("epico");
      m = Math.max(m, RARIDADES.mitico.chance * fator);
      l = Math.max(l, m, acumuladaBase("lendario") * fator);
      e = 100;
    } else e = Math.max(l, chanceComPity("epico", c.epico));
    r = Math.max(e, chanceComPity("raro", c.raro));
  }
  return { mitico: arred(m), lendario: arred(l - m), epico: arred(e - l), raro: arred(r - e), incomum: arred(100 - r) };
}

/** Sorteia a raridade pelas chances. */
export function sortearRaridade(c: Contadores, tabela: TabelaDoRoll, sorte: Sorte): RaridadeDeDestino {
  const ch = chancesDoRoll(c, tabela);
  let alvo = sorte() * 100;
  for (const r of [...ORDEM_DAS_RARIDADES].reverse()) {
    alvo -= ch[r];
    if (alvo < 0) return r;
  }
  return "incomum";
}

/** Os contadores depois de tirar `r`: zera o dela e os de baixo; os de cima somam 1. */
export function avancarPity(c: Contadores, r: RaridadeDeDestino): Contadores {
  const saiu = posicao(r);
  return Object.fromEntries(RARIDADES_COM_PITY.map((t) => [t, posicao(t) <= saiu ? 0 : c[t] + 1])) as Contadores;
}

/** Sorteia um Destino da raridade; nunca o `ativo` (proteção contra repetido: sai outro da mesma raridade). */
export function sortearDestinoDa(r: RaridadeDeDestino, sorte: Sorte, ativo?: string | null): Destino {
  const lista = destinosDa(r).filter((d) => d.chave !== ativo);
  return lista[Math.floor(sorte() * lista.length)] ?? destinosDa(r)[0]!;
}

/** Um roll inteiro: raridade, Destino e os contadores novos (o nascimento não mexe no pity). */
export function rolarDestino(c: Contadores, tabela: TabelaDoRoll, sorte: Sorte, ativo?: string | null): { destino: Destino; contadores: Contadores } {
  const r = sortearRaridade(c, tabela, sorte);
  return { destino: sortearDestinoDa(r, sorte, ativo), contadores: tabela === "nascimento" ? c : avancarPity(c, r) };
}

/** Quantos rolls faltam para a garantia de cada raridade ("Lendário garantido em 23"). */
export const faltamParaGarantia = (c: Contadores): Contadores =>
  Object.fromEntries(RARIDADES_COM_PITY.map((t) => [t, Math.max(1, RARIDADES[t].pity!.garantia - c[t])])) as Contadores;
