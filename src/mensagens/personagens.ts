// Mensagens fixas de PERSONAGENS.
import type { Fixa } from "./tipos.ts";
import { cartao, divisoria, rodape, secao, texto, titulo } from "../ui/container.ts";
import { DIVISORIAS, galhos, kaomoji, lista } from "../ui/enfeites.ts";

const MODELO_FICHA = [
  "```",
  "╭─── ✿ FICHA ✿ ───╮",
  "Nome (sobrenome + nome):",
  "Idade:",
  "Pronomes:",
  "Aniversário (dia/mês):",
  "Cidade onde mora:",
  "Ocupação: (estudante / universitário / trabalho)",
  "Aparência: (link de arte ou descrição)",
  "Personalidade:",
  "História:",
  "Gosta de:",
  "Não gosta de:",
  "Curiosidades:",
  "╰─────────────────╯",
  "```",
].join("\n");

const modelo = (linhas: string[]) => ["```", ...linhas, "```"].join("\n");

export const PERSONAGENS: Record<string, Fixa> = {
  fichas: (ctx) =>
    cartao("personagens", [
      texto(`-# Todo morador da cidade começa aqui. ${kaomoji("animado", "fichas")}`),
      divisoria(),
      secao("📏", "Antes de escrever", lista([
        "**Japão moderno e cotidiano**: sem poderes, magia ou fantasia",
        "Todo personagem tem **18 anos ou mais**, com aparência e jeito de adulto",
        "Aparência com **arte** (desenho, anime, ilustração), nunca foto de pessoa real",
        "Até **2 personagens** por pessoa no começo",
        "Personagem original: inspirar-se pode, copiar personagem de obra não",
      ], "flor")),
      divisoria(),
      secao("📝", "Modelo", `Copie, preencha e poste neste canal:\n${MODELO_FICHA}`),
      divisoria(),
      secao("⏳", "Depois de postar", galhos([
        `A equipe responde em ${ctx.c("aprovacao")} em até **48 h**`,
        `Aprovada: você ganha ${ctx.r("ficha_aprovada")} e as cidades se abrem`,
        `A ficha vai para o ${ctx.c("arquivo")}`,
      ])),
      rodape("Mal podemos esperar para conhecer seu personagem", "amor", "fichas-fim"),
    ], { banner: "fichas" }),

  aprovacao: (ctx) =>
    cartao("personagens", [
      titulo("✅", "Aprovação de Fichas", "Onde a equipe responde cada ficha", "fita"),
      secao("🔍", "Como funciona", galhos([
        `A equipe lê as fichas de ${ctx.c("fichas")} por ordem de chegada`,
        "Responde aqui marcando você, em até 48 h",
        "Se precisar de ajuste, explica o quê: é só editar e avisar",
      ])),
      divisoria(),
      secao("🏷️", "Respostas possíveis", lista([
        "✅ **Aprovada** — bem-vindo(a) à cidade!",
        "✏️ **Ajustes** — falta pouco, veja o que mudar",
        "❌ **Recusada** — fora das regras; a equipe explica o motivo",
      ], "fita")),
      rodape("Paciência: cada ficha é lida com carinho", "fofo", "aprovacao"),
    ]),

  arquivo: () =>
    cartao("personagens", [
      titulo("🗂️", "Arquivo de Personagens", "A galeria oficial dos moradores", "estrela"),
      texto("Cada ficha aprovada é arquivada aqui pela equipe, para todo mundo conhecer quem mora na cidade antes de puxar uma cena."),
      rodape("Quem será seu próximo vizinho?", "feliz", "arquivo"),
    ]),

  relacoes: () =>
    cartao("personagens", [
      titulo("💞", "Relações", "Os laços entre personagens", "coracao"),
      texto(`Registre amizades, romances, rivalidades e famílias para todo mundo saber quem é quem:\n${modelo([
        "💞 Relação",
        "Personagens:",
        "Tipo: amizade / romance / rivalidade / família / colegas",
        "Como se conheceram:",
        "Como estão agora:",
      ])}`),
      divisoria(),
      secao("💭", "Combinados", lista(["Combine com a outra pessoa **antes** de postar", "Romance segue a regra 12 das regras"], "coracao")),
      rodape("Toda grande história começa com um encontro", "amor", "relacoes"),
    ]),

  busca_rp: (ctx) =>
    cartao("personagens", [
      titulo("🔎", "Busca por RP", "Procurando cena agora?", "nuvem"),
      texto(modelo([
        "🔎 Procuro cena!",
        "Personagem:",
        "Onde: (canal da cidade)",
        "Tipo de cena: (encontro, briga de amigos, primeiro dia...)",
        "Quando: (agora / hoje à noite)",
      ])),
      texto(`-# Quem tiver ${ctx.r("ping_busca_rp")} pode ser marcado(a). Uma busca a cada 2 minutos. ${kaomoji("ok", "busca")}`),
    ]),

  busca_parceiros: () =>
    cartao("personagens", [
      titulo("🤝", "Busca por Parceiros", "Para histórias longas", "fita"),
      texto(modelo([
        "🤝 Procuro parceria",
        "Meu personagem:",
        "Ideia de história:",
        "Tipo de relação: (amizade, romance, rivais...)",
        "Frequência: (todo dia, fins de semana...)",
        "Limites: (o que não quero na história)",
      ])),
      rodape("Responda por DM ou marque a pessoa aqui", "fofo", "parceiros"),
    ]),
};

export const EVENTOS: Record<string, Fixa> = {
  calendario: () =>
    cartao("eventos", [
      texto(`-# O tempo no RP acompanha o mês do mundo real. ${kaomoji("feliz", "calendario")}`),
      divisoria(),
      secao("🌸", "Primavera", lista([
        "**Abril** ・ Hanami e início do ano letivo",
        "**Maio** ・ Golden Week",
      ], "sakura")),
      secao("🎐", "Verão", lista([
        "**Julho** ・ Tanabata (7/7) e Natsu Matsuri",
        "**Agosto** ・ Obon e festival de fogos",
      ], "sakura")),
      secao("🍁", "Outono", lista([
        "**Setembro** ・ Tsukimi, a lua cheia",
        "**Outubro** ・ Festival esportivo e Halloween",
        "**Novembro** ・ Festival cultural e folhas de momiji",
      ], "sakura")),
      secao("⛄", "Inverno", lista([
        "**Dezembro** ・ Natal e Ōmisoka",
        "**Janeiro** ・ Ano-Novo e Hatsumōde",
        "**Fevereiro** ・ Setsubun e Dia dos Namorados",
        "**Março** ・ White Day, Hinamatsuri e formatura",
      ], "sakura")),
      texto(`${DIVISORIAS.cerejeira}\n-# Os eventos de cada data são anunciados nos canais desta categoria.`),
    ], { banner: "calendario" }),

  festivais: (ctx) =>
    cartao("eventos", [
      titulo("🏮", "Festivais", "Matsuri, fogos e barraquinhas", "lua"),
      secao("🎆", "Como vai funcionar", galhos([
        "A equipe anuncia o festival aqui, com data e cidade",
        "Os canais da cidade ganham barraquinhas e decoração",
        "Yukata, takoyaki, peixinho dourado e fogos no fim da noite",
        "Cenas do festival podem render cargos e títulos especiais",
      ])),
      texto(`-# Quem tem ${ctx.r("ping_eventos")} é avisado(a) quando abrir. ${kaomoji("animado", "festivais")}`),
    ]),

  eventos_escolares: (ctx) =>
    cartao("eventos", [
      titulo("🏫", "Eventos Escolares", "O ano letivo da Escola Técnica Hanazono", "flor"),
      lista([
        "**Abril** ・ Cerimônia de entrada e escolha de clubes",
        "**Julho** ・ Provas do 1º semestre e férias de verão",
        "**Outubro** ・ Festival esportivo (Undōkai)",
        "**Novembro** ・ Festival cultural (Bunkasai)",
        "**Dezembro** ・ Provas do 2º semestre",
        "**Março** ・ Formatura e despedidas",
      ], "fita"),
      texto(`Vale para quem estuda no ${ctx.c("colegio_portão-da-escola")} — e para quem só vai visitar o festival. A ${ctx.c("universidade_campus-central")} tem o próprio festival universitário em novembro.`),
      rodape("O sinal já vai tocar", "animado", "escolares"),
    ].map((x) => (typeof x === "string" ? texto(x) : x))),

  eventos_sazonais: () =>
    cartao("eventos", [
      titulo("🍂", "Eventos Sazonais", "A cidade muda a cada estação", "sakura"),
      secao("✨", "Como vai funcionar", galhos([
        "A cada estação, a equipe avisa aqui o que mudou na cidade",
        "Os lugares ganham clima novo: neve em Sapporo, sakura em Kyoto, praia lotada em Hanazono",
        "Mensagens de ambientação automáticas nos canais das cidades (em breve)",
      ])),
      rodape("Que estação é a sua favorita?", "fofo", "sazonais"),
    ]),

  eventos_especiais: () =>
    cartao("eventos", [
      titulo("✨", "Eventos Especiais", "Uma vez só, sem aviso prévio", "brilho"),
      lista([
        "📝 Concurso de fichas e de cenas",
        "🎤 Noite do karaokê na call",
        "✍️ Desafio de escrita da semana",
        "🗺️ Caça ao tesouro pelas cidades",
      ], "estrela"),
      rodape("Fique de olho: surpresas aparecem aqui", "animado", "especiais"),
    ].map((x) => (typeof x === "string" ? texto(x) : x))),
};
