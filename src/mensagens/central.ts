// CENTRAL: os sistemas. Por pedido do dono (CLAUDE.md, regra 2), por enquanto
// cada canal só EXPLICA como o sistema vai funcionar. Portas: com banner.
import type { Fixa } from "./tipos.ts";
import { cartao, cru, divisoria, imagemDeAsset, progresso, rodape, secao, texto } from "../ui/container.ts";
import { DIVISORIAS, galhos, kaomoji, lista } from "../ui/enfeites.ts";
import { CORES, SECOES_DE_CARGOS, hexTexto } from "../data/cargos.ts";
import { MARCA } from "../data/marca.ts";
import { emojiDoBot } from "../data/emojis.ts";
import { painelDeAniversarios } from "../sistemas/aniversarios.ts";
import { painelDeTickets } from "../sistemas/tickets.ts";
import { COMANDOS } from "../comandos/index.ts";
import { tela } from "./tela.ts";
import { NIVEIS_POR_PONTO } from "../sistemas/progresso.ts";

// Cargos e cores já funcionam pela Integração nativa do Discord (scripts/comunidade.ts).
const JA_FUNCIONA = texto(`✅ **Já funciona!** Escolha em **Canais e Cargos**, no menu do servidor ${kaomoji("animado", "ja-funciona")}`);

export const CENTRAL: Record<string, Fixa> = {
  // Tickets já funcionam (src/sistemas/tickets.ts): o painel tem os botões de abrir.
  suporte: (ctx) => painelDeTickets(ctx),

  cargos: (ctx) => {
    const secoes = SECOES_DE_CARGOS.filter((s) => s.autoatribuivel && s.chave !== "cores");
    const nomeDe: Record<string, string> = {
      identidade: "Identidade", personalidade: "Personalidade",
      notificacoes: "Notificações", mensagens: "Mensagens Diretas",
    };
    // "Vida no RP" saiu daqui (26/11/2026): esses cargos vêm dos sistemas, não da escolha do membro.
    const regraDe: Record<string, string> = {
      identidade: "Quantos quiser.",
      personalidade: "Quantos quiser.",
      notificacoes: "Só é marcado(a) no que escolher.",
      mensagens: "Escolha um: diz se aceita DM.",
    };
    return cartao("central", [
      JA_FUNCIONA,
      divisoria(),
      ...secoes.map((s) => secao(s.emoji, nomeDe[s.chave] ?? s.titulo,
        s.cargos.map((c) => ctx.r(c.chave)).join(" ・ "), regraDe[s.chave])),
      divisoria(),
      secao("🎀", "Como escolher", galhos([
        "Clique no **nome do servidor** (topo da lista de canais)",
        "Abra **Canais e Cargos** e responda às perguntas",
        "Cada resposta dá um cargo; desmarque para tirar",
        `A cor do nome também está lá (mais em ${ctx.c("cores")})`,
      ])),
      rodape("Seu perfil, do seu jeitinho", "feliz", "cargos"),
    ], { banner: "cargos" });
  },

  cores: (ctx) => {
    const paleta = imagemDeAsset("paleta", `Cartela das ${CORES.length} cores de nome`);
    const linhas = CORES.map((c) => `${c.emoji} ${ctx.r(c.chave)} ・ \`${hexTexto(c.hex)}\``);
    const metade = Math.ceil(linhas.length / 2);
    return cartao("central", [
      JA_FUNCIONA,
      paleta?.componente,
      divisoria(),
      // As bolinhas de cor ficam Unicode (decisão do dono): só esses dois textos são `cru`.
      cru(secao(emojiDoBot("🎨"), "A paleta", linhas.slice(0, metade).join("\n"))),
      cru(texto(linhas.slice(metade).join("\n"))),
      divisoria(),
      secao("✨", "Como escolher", galhos([
        "Clique no **nome do servidor** → **Canais e Cargos**",
        "Na pergunta **Escolha a cor do seu nome**, toque na cor",
        "Escolheu outra? A anterior sai sozinha: **uma cor por vez**",
        "Para ficar sem cor, é só desmarcar",
      ]), "A cor da equipe aparece por cima da sua enquanto você tiver um cargo da equipe."),
      rodape("Qual combina com você?", "amor", "cores"),
    ], { banner: "cores", anexos: paleta ? [paleta.arquivo] : [] });
  },

  niveis: (ctx) =>
    cartao("central", [
      texto(`✅ **Já funciona!** Cada cena de RP faz a sua história crescer ${kaomoji("animado", "niveis")}`),
      divisoria(),
      secao("🌟", "Como ganhar XP", galhos([
        "Escreva **roleplay** nos canais das **cidades** e das **escolas** (só RP dá XP)",
        "Texto maior rende mais XP, até **60** por mensagem; mínimo de **50** caracteres",
        "OFF não conta: o que estiver entre **(( ))**, **[[ ]]** ou depois de **//**",
        "Texto colado de uma vez rende só o que daria tempo de escrever",
        "Veja o nível e a barra de XP no **/perfil**",
      ])),
      texto(`-# Exemplo: **Nível 7** ・ ${progresso(420, 700)} XP`),
      divisoria(),
      secao("✨", "Pontos de atributo", lista([
        `A cada **${NIVEIS_POR_PONTO} níveis**, 1 ponto para pôr no atributo que quiser`,
        "Nunca passa do **potencial** sorteado na ficha",
        "Distribua pelo botão **Distribuir pontos** do /perfil",
      ], "fita")),
      divisoria(),
      secao("🏅", "Títulos", lista([
        `**Nv. 1** 🌱 Recém-chegado(a) ・ ganha ${ctx.r("novato")}`,
        `**Nv. 5** 🌷 Morador(a) ・ ${ctx.r("novato")} sai`,
        "**Nv. 10** 🌸 Rosto Conhecido",
        `**Nv. 20** 🦋 Veterano(a) ・ ganha ${ctx.r("veterano")}`,
        "**Nv. 35** 💎 Lenda da Cidade",
        `**Nv. 50** 👑 Patrimônio de ${MARCA.nome}`,
      ], "estrela")),
      rodape("Cada cena vivida conta", "animado", "niveis"),
    ], { banner: "niveis" }),

  // Fórum: esta mensagem vira o POST-TUTORIAL (fixado e trancado para membros).
  sugestoes: () => ({
    ...cartao("central", [
      texto(`Este canal é um **fórum**: cada sugestão é um **post** com a própria conversa ${kaomoji("animado", "forum")}`),
      divisoria(),
      secao("📝", "Como sugerir", galhos([
        "Clique em **Novo post** no topo do canal",
        "**Título** curto que resume a ideia",
        "No texto, explique a ideia e **por que** ela melhora a cidade",
        "Escolha as **tags** do assunto: 🎭 RP, 🏙️ Servidor, 🎆 Eventos ou 🤖 Bot",
        "Publique: um post por sugestão, um a cada 5 minutos",
      ])),
      divisoria(),
      secao("💬", "Como participar", lista([
        "Abra o post de alguém para **conversar** sobre a ideia",
        "Reaja com 👍 no post se você **apoia**",
        "Antes de postar, **procure** se a ideia já existe (lupa no topo)",
      ], "coracao")),
      divisoria(),
      secao("🏷️", "Status (a equipe marca)", lista([
        "💡 **Nova** → 🔍 **Em análise** → ✅ **Aprovada** → 🛠️ **Em andamento**",
        "❌ **Recusada**: a equipe explica o motivo dentro do post",
      ], "fita")),
      rodape("Este post é só de leitura. Toda ideia é bem-vinda", "ok", "sugestoes"),
    ], { banner: "sugestoes" }),
    nomeDoPost: "📌 Como usar o fórum de sugestões",
    tagsDoPost: ["Tutorial"],
  }),

  // Aniversários já funcionam (src/sistemas/aniversarios.ts): o painel tem os botões.
  aniversarios: (ctx) => painelDeAniversarios(ctx),

  // Comandos de barra dos membros (pedido do dono, 25/11/2026). A lista sai de src/comandos/:
  // comando novo de membro aparece aqui sozinho no próximo `montar -- --mensagens`.
  comandos: (ctx) => {
    const deMembro = COMANDOS.filter((c) => !c.soEquipe);
    // No formato dos canais da comunidade (como o Chat Geral), sem banner: pedido do dono.
    return tela("central", ["🤖", "Comandos", "Os comandos do bot ficam aqui", "brilho"], [
      texto("Digite **/** na caixa de mensagem e escolha um comando da lista."),
      secao("⌨️", "Comandos do bot", lista(deMembro.map((c) => `**/${c.nome}** — ${c.descricao}`), "fita")),
      divisoria(),
      secao("💡", "Combinados do canal", lista([
        "Use os comandos aqui, para não encher os outros chats",
        "Resposta só para você aparece com *Só você pode ver esta mensagem*",
        `Ficha, aniversário e suporte são por **botão**: ${ctx.c("fichas")}, ${ctx.c("aniversarios")} e ${ctx.c("suporte")}`,
      ], "coracao")),
      rodape("O bot está à disposição", "fofo", "comandos"),
    ]);
  },
};
