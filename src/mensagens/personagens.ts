// Mensagens fixas de PERSONAGENS.
import type { Fixa } from "./tipos.ts";
import { cartao, divisoria, rodape, secao, texto } from "../ui/container.ts";
import { tela } from "./tela.ts";
import { DIVISORIAS, galhos, kaomoji, lista } from "../ui/enfeites.ts";
import { painelDaFicha } from "../sistemas/ficha/telas.ts";
import { DIAS_LIBERA } from "../sistemas/ficha/aparencias.ts";

const modelo = (linhas: string[]) => ["```", ...linhas, "```"].join("\n");

export const PERSONAGENS: Record<string, Fixa> = {
  // A ficha já funciona (src/sistemas/ficha/): o painel tem os botões.
  fichas: (ctx) => painelDaFicha(ctx),

  aprovacao: (ctx) =>
    tela("personagens", ["✅", "Aprovação de Fichas", "O resultado de cada ficha e a galeria dos moradores", "fita"], [
      secao("🔍", "Como funciona", galhos([
        `A ficha é criada pelos botões de ${ctx.c("fichas")}, num tópico privado`,
        "A equipe analisa e o resultado sai **aqui**",
        "✅ **Aprovada**: a ficha completa do novo morador (esta é a galeria da cidade)",
        "✏️ **Ajustes** ou ❌ **Recusada**: só o resultado; o motivo vai no tópico de quem fez",
      ])),
      rodape("Quem será seu próximo vizinho?", "feliz", "aprovacao"),
    ]),

  aparencias: (ctx) =>
    tela("personagens", ["🎭", "Aparências em Uso", "Personagens de outras obras", "estrela"], [
      secao("📏", "Como funciona", lista([
        "Cada personagem de outra obra tem **um dono só**",
        "Conta o **personagem**, não a obra: Goku do clássico e do Super são o mesmo",
        `Quem fica **${DIAS_LIBERA} dias** sem mandar mensagem no servidor perde a aparência; ela volta sozinha se ninguém tiver pegado`,
        `Para trocar de personagem, use **Editar ficha** em ${ctx.c("fichas")}`,
      ], "flor")),
      rodape("Cada personagem em uso tem um cartão logo abaixo, atualizado sozinho pelo bot", "ok", "aparencias"),
    ], { banner: "aparencias" }),


  midaragram: () =>
    tela("personagens", ["📸", "MidaraGram", "A rede social da cidade", "brilho"], [
      secao("📱", "Como funciona", galhos([
        "Publique pelo **/celular → 📸 MidaraGram**: uma foto e uma legenda do seu personagem",
        "Cada publicação aparece aqui, com ❤️ **Curtir** e 💬 **Comentar**",
        "Quem publicou fica sabendo pelas notificações do celular",
      ], "coracao")),
      texto(`-# Precisa de um celular (qualquer um). Só o bot posta neste canal ${kaomoji("feliz", "gram")}`),
    ]),

  midaranews: () =>
    tela("personagens", ["📰", "MidaraNews", "O jornal da cidade", "brilho"], [
      secao("🗞️", "De onde vem cada notícia", galhos([
        "📣 **Equipe**: avisos e eventos oficiais",
        "🖋️ **Jornal**: matérias de quem trabalha no **📰 Midara Shimbun**, publicadas pelo **/celular → 📰 MidaraNews**",
        "🤖 **Automáticas**: promoções no trabalho, aniversários e o que mais acontecer na cidade",
      ], "estrela")),
      texto(`-# Tudo aparece aqui e no app do celular. Quer escrever? As vagas de repórter estão no 💼 MidaraJobs ${kaomoji("animado", "news")}`),
    ]),

  midaramarket: () =>
    tela("personagens", ["🛍️", "MidaraMarket", "Classificados da cidade", "brilho"], [
      secao("📢", "Como anunciar", galhos([
        "Pelo **/celular → 🛒 MidaraMarket → 📢 Classificados** (celular tier II ou III)",
        "Escreva o que vende ou procura e, se quiser, o preço",
        "Quem se interessar clica em **💬 Tenho interesse**: abre uma conversa no MidaraChat com você",
        "A troca de verdade é pelo **/dar** ou pela mesa do **/trocar** (seguras e confirmadas)",
      ], "coracao")),
      texto(`-# Encerre o anúncio pelo app quando vender. Golpe é banimento ${kaomoji("aviso", "market")}`),
    ]),

  busca_rp: (ctx) =>
    tela("personagens", ["🔎", "Busca por RP", "Procurando cena agora?", "nuvem"], [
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
      secao("🎆", "Como vai funcionar", galhos([
        "A equipe anuncia o festival aqui, com data e cidade",
        "Os canais da cidade ganham barraquinhas e decoração",
        "Yukata, takoyaki, peixinho dourado e fogos no fim da noite",
        "Cenas do festival podem render cargos e títulos especiais",
      ])),
      texto(`-# Quem tem ${ctx.r("ping_eventos")} é avisado(a) quando abrir. ${kaomoji("animado", "festivais")}`),
    ], { banner: "festivais" }),

  eventos_escolares: (ctx) =>
    cartao("eventos", [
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
    ].map((x) => (typeof x === "string" ? texto(x) : x)), { banner: "eventos_escolares" }),

  eventos_sazonais: () =>
    cartao("eventos", [
      secao("✨", "Como vai funcionar", galhos([
        "A cada estação, a equipe avisa aqui o que mudou na cidade",
        "Os lugares ganham clima novo: neve em Sapporo, sakura em Kyoto, praia lotada em Hanazono",
        "Mensagens de ambientação automáticas nos canais das cidades (em breve)",
      ])),
      rodape("Que estação é a sua favorita?", "fofo", "sazonais"),
    ], { banner: "eventos_sazonais" }),

  eventos_especiais: () =>
    cartao("eventos", [
      lista([
        "📝 Concurso de fichas e de cenas",
        "🎤 Noite do karaokê na call",
        "✍️ Desafio de escrita da semana",
        "🗺️ Caça ao tesouro pelas cidades",
      ], "estrela"),
      rodape("Fique de olho: surpresas aparecem aqui", "animado", "especiais"),
    ].map((x) => (typeof x === "string" ? texto(x) : x)), { banner: "eventos_especiais" }),
};
