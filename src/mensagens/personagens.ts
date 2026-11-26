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

  apartamentos: () =>
    tela("personagens", ["🏢", "Apartamentos", "Cada apartamento é um tópico", "brilho"], [
      secao("🔑", "Como funciona", galhos([
        "Alugue ou compre pelo **/celular → 🏠 MidaraHome**: o bot abre o seu tópico aqui",
        "**Privado**: só você, os moradores e os convidados entram. **Aberto**: quem tem ficha visita",
        "Pelo painel (no tópico ou no app): 😴 descansar, 📦 baú, convidar e escolher moradores",
        "Quer +18? O dono liga pelo painel e o apartamento vai para o 🔞・apartamentos-18",
      ], "coracao")),
      texto(`-# Casas (canal próprio) e mansões (fórum próprio) aparecem nesta categoria ${kaomoji("fofo", "apes")}`),
    ]),

  apartamentos_18: () =>
    tela("personagens", ["🔞", "Apartamentos +18", "Só maiores de 18", "brilho"], [
      secao("📏", "Regras", lista([
        "Conteúdo adulto **só entre maiores de 18**: menor de idade aqui é banimento",
        "Os personagens são sempre maiores de idade, como em todo o servidor",
        "Tudo com consentimento dos dois lados; o resto das regras continua valendo",
      ], "flor")),
      texto(`-# O dono liga e desliga o +18 pelo painel do apartamento (o tópico muda de canal) ${kaomoji("aviso", "apes18")}`),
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

