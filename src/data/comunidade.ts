// Recursos de COMUNIDADE do Discord (pedido do dono, 24/11/2026):
//   - Integração (Onboarding): perguntas que dão cargos na entrada — é o que deixa
//     pronomes, gostos, vida no RP, notificações, DM e COR autoatribuíveis hoje,
//     sem bot. A cor é pergunta de escolha única: um cargo de cor por membro.
//   - Triagem de regras: o membro aceita as regras antes de falar.
//   - Guia do servidor: mensagem de boas-vindas, tarefas e recursos.
// Aplicado por `npm run comunidade`. Chaves = as de cargos.ts e estrutura.ts.

import { CARGOS, cargosDaSecao as secao, type Cargo } from "./cargos.ts";
import { MARCA } from "./marca.ts";

/** Opção de uma pergunta da Integração: dá os `cargos` a quem escolher. */
export interface OpcaoDaPergunta {
  titulo: string;
  emoji: string;
  cargos: string[];
  descricao?: string;
}

export interface Pergunta {
  titulo: string;
  tipo: "botoes" | "lista";
  /** Escolha única. */
  unica?: boolean;
  obrigatoria?: boolean;
  /** Fora da tela de entrada: só em "Canais e Cargos". */
  soDepois?: boolean;
  opcoes: OpcaoDaPergunta[];
}

/** Chave de canal de estrutura.ts. */
type ChaveCanal = string;

const opcao = (c: Cargo, descricao?: string): OpcaoDaPergunta => ({ titulo: c.rotulo, emoji: c.emoji, cargos: [c.chave], descricao });

/** Divisórias que todo membro recebe (a de Administração não: é só da equipe). */
const DIVISORIAS_DO_MEMBRO = CARGOS.filter((c) => c.divisoria && c.chave !== "div_administracao").map((c) => c.chave);

export const DESCRICAO_DO_SERVIDOR =
  "Roleplay slice of life no Japão moderno: escola, amizades, romance e vida na cidade. Servidor 16+, NSFW proibido para menores.";

/** Cargos que todo membro novo recebe: a Integração só dá cargo por resposta, então vão na pergunta obrigatória. */
// Todo mundo começa em Hanazono (cidade natal); o sistema de viagem troca a localização depois.
const BASE_DO_MEMBRO = ["membro", "novato", "loc_hanazono", ...DIVISORIAS_DO_MEMBRO];

/**
 * Perguntas da Integração, na ordem. Não há pergunta de idade: a Triagem de
 * regras já exige aceitar "Tenho 16 anos ou mais" (o dono achou redundante, 24/11/2026;
 * servidor 16+ desde 25/11/2026, pedido do dono).
 */
export const PERGUNTAS: Pergunta[] = [
  {
    titulo: "Quais são seus pronomes?",
    tipo: "botoes",
    opcoes: secao("identidade").map((c) => opcao(c)),
  },
  {
    titulo: "Do que você gosta?",
    tipo: "botoes",
    soDepois: true,
    opcoes: secao("personalidade").map((c) => opcao(c)),
  },
  {
    // Obrigatória: é ela que dá Membro, Novato e as divisórias (BASE_DO_MEMBRO)
    // em QUALQUER resposta. "Visitante" serve para quem só quer conversar.
    titulo: "Como vai ser a vida do seu personagem?",
    obrigatoria: true,
    tipo: "botoes",
    opcoes: secao("vida_rp").filter((c) => c.chave !== "ficha_aprovada").map((c) => ({
      ...opcao(c, ({
        estudante: "Escola Técnica Hanazono",
        universitario: "Universidade Seiran",
        trabalhador: "Café, loja, hotel, escritório...",
        morador: "Vive a vida na cidade",
        visitante: "Só de passagem, ou ainda não sei",
      } as Record<string, string>)[c.chave]),
      cargos: [c.chave, ...BASE_DO_MEMBRO],
    })),
  },
  {
    titulo: "Escolha a cor do seu nome",
    unica: true,
    tipo: "lista",
    opcoes: secao("cores").map((c) => opcao(c, c.hexTexto)),
  },
  // O Discord aceita no máximo 4 perguntas na TELA DE ENTRADA (medido em
  // 24/11/2026: 4 passa, 5 volta TOO_MANY_ONBOARDING_PROMPTS). As com `soDepois`
  // ficam só em "Canais e Cargos" (o membro escolhe quando quiser).
  {
    titulo: "Quer ser avisado(a) de quê?",
    tipo: "botoes",
    soDepois: true,
    opcoes: secao("notificacoes").map((c) => opcao(c)),
  },
  {
    titulo: "Aceita mensagens diretas (DM)?",
    unica: true,
    tipo: "botoes",
    soDepois: true,
    opcoes: secao("mensagens").map((c) => opcao(c)),
  },
];

/** Triagem de regras: o resumo que o membro aceita antes de falar. */
export const TRIAGEM = {
  descricao: `Bem-vindo(a) a ${MARCA.nome}! Leia e aceite os combinados para entrar ♡`,
  regras: [
    "Tenho 16 anos ou mais.",
    "Conteúdo NSFW é proibido para menores de 18: menor não envia, não recebe e não participa de nada NSFW.",
    "Respeito acima de tudo: sem ofensas, assédio, preconceito ou discurso de ódio.",
    "Sem spam, flood ou divulgação sem autorização da equipe.",
    "Nada de conteúdo ilegal, golpes ou links suspeitos, inclusive por DM.",
    "O RP é slice of life no Japão moderno; poderes e combate só pelos sistemas do servidor.",
    "Todo personagem é maior de idade, em qualquer raça; ninguém interpreta criança ou adolescente.",
    "Cena NSFW só entre maiores de 18, nos canais específicos e com o consentimento de todos.",
    "Li as regras completas no canal de regras.",
  ],
};

/** Guia do servidor (Server Guide). action: "ver" abre o canal; "falar" pede uma mensagem. */
export const GUIA: {
  boasVindas: string;
  tarefas: { canal: ChaveCanal; acao: "ver" | "falar"; titulo: string; descricao: string; emoji: string }[];
  recursos: { canal: ChaveCanal; titulo: string; descricao: string }[];
} = {
  boasVindas: `Que bom que você chegou ♡ ${MARCA.nome} é uma cidade japonesa feita de pequenos momentos. Leia as regras, crie seu personagem e escolha onde a sua história começa!`,
  tarefas: [
    { canal: "regras", acao: "ver", titulo: "Leia as regras", descricao: "Os combinados da cidade.", emoji: "📜" },
    { canal: "guia", acao: "ver", titulo: "Conheça as cidades", descricao: "Mapa das cidades, escolas e primeiros passos.", emoji: "🗺️" },
    { canal: "apresentacoes", acao: "falar", titulo: "Apresente-se", descricao: "Conte um pouco sobre você.", emoji: "💐" },
    { canal: "fichas", acao: "ver", titulo: "Crie seu personagem", descricao: "Pelos botões do painel, num tópico só seu.", emoji: "📝" },
    { canal: "chat_geral", acao: "falar", titulo: "Diga oi!", descricao: "Puxe assunto no chat geral.", emoji: "💬" },
  ],
  recursos: [
    { canal: "guia", titulo: "Guia do Servidor", descricao: "Cidades, escolas e como começar." },
    { canal: "regras", titulo: "Regras", descricao: "Leia antes de tudo." },
    { canal: "calendario", titulo: "Calendário", descricao: "As datas especiais do ano japonês." },
    { canal: "suporte", titulo: "Suporte", descricao: "Fale com a equipe." },
  ],
};

/** Tela de boas-vindas (legado, aparece quando a Integração está desligada). */
export const TELA_DE_BOAS_VINDAS = {
  descricao: DESCRICAO_DO_SERVIDOR,
  canais: [
    { canal: "regras", descricao: "Leia as regras", emoji: "📜" },
    { canal: "guia", descricao: "Conheça as cidades", emoji: "🗺️" },
    { canal: "apresentacoes", descricao: "Apresente-se", emoji: "💐" },
    { canal: "fichas", descricao: "Crie seu personagem", emoji: "📝" },
    { canal: "chat_geral", descricao: "Diga oi!", emoji: "💬" },
  ],
};
