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
        "Pelo **/celular → 🛒 MidaraMarket → 📢 Classificados** (celular tier III ou IV; o top de linha anuncia 3 de uma vez)",
        "Escreva o que vende ou procura e, se quiser, o preço",
        "Quem se interessar clica em **💬 Tenho interesse**: abre uma conversa no MidaraChat com você",
        "A troca de verdade é pelo **/dar** ou pela mesa do **/trocar** (seguras e confirmadas)",
      ], "coracao")),
      texto(`-# Encerre o anúncio pelo app quando vender. Golpe é banimento ${kaomoji("aviso", "market")}`),
    ]),

  apartamentos: () =>
    tela("personagens", ["🏢", "Apartamentos", "Cada apartamento é um tópico", "brilho"], [
      secao("🔑", "Como funciona", galhos([
        "Compre pelo **/celular → 🏠 MidaraHome**: o bot abre o seu tópico aqui (alugar, só quarto no Hotel Lumière)",
        "**Privado**: só você, os moradores e os convidados entram. **Aberto**: quem tem ficha visita",
        "Pelo painel (no tópico ou no app): 😴 dormir, 🚿 banho, 📦 baú e 👥 convivência",
        "**Contas da casa** (luz, água e gás) toda semana, da conta do dono; sem saldo, a casa fica sem luz até alguém pagar",
      ], "coracao")),
      secao("👥", "Quem mora junto", galhos([
        "👑 **Dono**: tudo. 🔑 **Responsável**: um morador de confiança (convida, escolhe moradores, faz obras do próprio bolso)",
        "🫂 **Morador**: usa os cômodos e o baú. O dono escolhe o que cada cargo pode",
        "💌 **Convidado**: visita; pede para usar quarto, banheiro, cozinha, horta ou academia e, liberado, usa por 24 h",
      ], "fita")),
      secao("🏗️", "Cômodos e obras", galhos([
        "Toda moradia vem com **quarto, banheiro, cozinha, sala e armazém**, e tem espaços livres para construir mais",
        "Cada cômodo sobe de nível por **obra** (paga da conta, leva tempo real, uma por vez): apartamento até o 3, casa até o 4, mansão até o 5",
        "Cada nível faz algo: quarto melhor cura mais, cozinha faz receitas, sala dá XP para o RP aqui dentro, armazém guarda mais...",
        "Casas e mansões ainda podem ter garagem e horta; só a mansão tem spa, academia, adega e heliponto",
      ], "estrela")),
      secao("🔞", "Toda moradia é +18", lista([
        "Apartamentos, casas e mansões são **restritos por idade**: só maiores de 18; menor aqui é banimento",
        "Os personagens são sempre maiores de idade, como em todo o servidor",
        "Tudo com o consentimento de todos; o resto das regras continua valendo",
      ], "flor")),
      texto(`-# Casas (canal próprio) ficam na categoria 🏡 CASAS e mansões (fórum próprio) na 🏰 MANSÕES ${kaomoji("fofo", "apes")}`),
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

