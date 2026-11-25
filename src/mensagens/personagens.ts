// Mensagens fixas de PERSONAGENS.
import type { Fixa } from "./tipos.ts";
import { cartao, divisoria, rodape, secao, texto, titulo } from "../ui/container.ts";
import { DIVISORIAS, galhos, kaomoji, lista } from "../ui/enfeites.ts";
import { painelDaFicha } from "../sistemas/ficha/telas.ts";
import { DIAS_LIBERA } from "../sistemas/ficha/aparencias.ts";

const modelo = (linhas: string[]) => ["```", ...linhas, "```"].join("\n");

export const PERSONAGENS: Record<string, Fixa> = {
  // A ficha já funciona (src/sistemas/ficha/): o painel tem os botões.
  fichas: (ctx) => painelDaFicha(ctx),

  aprovacao: (ctx) =>
    cartao("personagens", [
      titulo("✅", "Aprovação de Fichas", "Os novos moradores da cidade", "fita"),
      secao("🔍", "Como funciona", galhos([
        `A ficha é criada pelos botões de ${ctx.c("fichas")}, num tópico privado`,
        "A equipe analisa e responde **dentro do tópico** de cada um",
        "Ajustes e recusas ficam só entre você e a equipe",
        "Aprovou: o novo morador aparece **aqui**, e a ficha vai para o " + ctx.c("arquivo"),
      ])),
      rodape("Paciência: cada ficha é lida com carinho", "fofo", "aprovacao"),
    ]),

  aparencias: (ctx) =>
    cartao("personagens", [
      titulo("🎭", "Aparências em Uso", "Personagens de outras obras", "estrela"),
      secao("📏", "Como funciona", lista([
        "Cada personagem de outra obra tem **um dono só**",
        "Conta o **personagem**, não a obra: Goku do clássico e do Super são o mesmo",
        `Quem fica **${DIAS_LIBERA} dias** sem mandar mensagem no servidor perde a aparência; ela volta sozinha se ninguém tiver pegado`,
        `Para trocar de personagem, use **Editar ficha** em ${ctx.c("fichas")}`,
      ], "flor")),
      rodape("A lista abaixo é atualizada sozinha pelo bot", "ok", "aparencias"),
    ]),

  arquivo: () =>
    cartao("personagens", [
      titulo("🗂️", "Arquivo de Personagens", "A galeria oficial dos moradores", "estrela"),
      texto("Cada ficha aprovada é arquivada aqui pela equipe, para todo mundo conhecer quem mora na cidade antes de puxar uma cena."),
      rodape("Quem será seu próximo vizinho?", "feliz", "arquivo"),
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
