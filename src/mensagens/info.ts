// Mensagens fixas da categoria INFORMAÇÕES (intensidade Festa, skill container-discord).
import type { Fixa } from "./tipos.ts";
import { ButtonStyle } from "discord.js";
import { botao, cartao, divisoria, linha, rodape, secao, texto } from "../ui/container.ts";
import { tela } from "./tela.ts";
import { DIVISORIAS, fancy, galhos, kaomoji, lista, moldura } from "../ui/enfeites.ts";
import { CORES } from "../data/cargos.ts";
import { CIDADES, ESCOLAS, cidadePorChave } from "../data/cidades.ts";
import { MARCA } from "../data/marca.ts";

const regra = (n: number, nome: string, desc: string) => `**${String(n).padStart(2, "0")} ♡ ${nome}**\n${desc}`;

export const INFO: Record<string, Fixa> = {
  boas_vindas: (ctx) =>
    cartao("info", [
      texto(moldura("estrela", [`🌸 ${fancy(MARCA.nome.toUpperCase())} 🌸`, `${"⠀".repeat(2)}ようこそ!`])),
      texto(
        `**${MARCA.nome}** é um servidor de **roleplay slice of life** no **Japão moderno**: escola, amizades, romance, trabalho e vida na cidade.\n` +
          `Aqui cada **categoria é uma cidade** e cada **canal é um lugar de verdade** — a cafeteria, a estação, o terraço da escola. ${kaomoji("feliz", "bv1")}`,
      ),
      divisoria(),
      secao("🗺️", "Por onde começar", galhos([
        `Leia as ${ctx.c("regras")}`,
        `Passeie pelo ${ctx.c("guia")}`,
        `Diga oi em ${ctx.c("apresentacoes")}`,
        `Crie seu personagem em ${ctx.c("fichas")}`,
        `Escolha uma cidade e comece a viver`,
      ])),
      divisoria(),
      secao("🔞", "Servidor 16+", "Para participar, é preciso ter **16 anos ou mais**. Conteúdo **NSFW** é **proibido para menores de 18**."),
      texto(`${DIVISORIAS.coracao}\n-# Dúvidas? Fale com a equipe em ${ctx.c("suporte")} ${kaomoji("fofo", "bv2")}`),
    ], { banner: "boas_vindas" }),

  regras: (ctx) =>
    cartao("info", [
      texto(`-# Leia com carinho: a numeração é a que a equipe cita nos avisos. ${kaomoji("ok", "regras")}`),
      divisoria(),
      secao("🔞", "Servidor 16+ e conteúdo NSFW",
        "Todos os membros precisam ter **16 anos ou mais**. A equipe pode pedir confirmação; quem tiver menos de 16 será removido(a).\n" +
          "Conteúdo **NSFW** (sexual ou explícito) é **proibido para menores de 18**: quem tem 16 ou 17 anos não envia, não recebe e não participa de nada NSFW, em canal nenhum e nem por DM com membros daqui. Envolver menor em NSFW é **banimento direto**.\n" +
          "Para maiores de 18, NSFW só nos **canais específicos** para isso, restritos por idade. Nos lugares de RP e no resto do servidor, nada explícito: corte a cena ou leve para o canal certo."),
      divisoria(),
      secao("💗", "Convivência", [
        regra(1, "Respeito acima de tudo", "Sem ofensas, preconceito, discurso de ódio, assédio ou provocação. Se alguém pedir para uma brincadeira parar, pare."),
        regra(2, "Sem spam e sem flood", "Nada de mensagens repetidas, correntes, menções em massa ou caps lock para chamar atenção."),
        regra(3, "Privacidade", "Não exponha fotos, dados ou conversas de ninguém sem consentimento."),
        regra(4, "Divulgação", "Só com autorização da equipe — inclusive por DM."),
        regra(5, "Nada ilegal", "Conteúdo ilegal, golpes e links suspeitos são proibidos em qualquer canal e na DM de membros."),
        regra(6, "Cada coisa no seu canal", "Leia a descrição do canal antes de postar."),
        regra(7, "Regras do Discord", "Siga os [Termos de Serviço](https://discord.com/terms) e as [Diretrizes da Comunidade](https://discord.com/guidelines)."),
      ].join("\n")),
      divisoria(),
      secao("🎭", "Roleplay", [
        regra(8, "Ficha antes da cena", `Para escrever nas cidades, sua ficha precisa estar aprovada (${ctx.r("ficha_aprovada")}).`),
        regra(9, "Slice of life", "O foco é o cotidiano no Japão moderno. Além dos humanos, existem elfos, feéricos, demi-humanos, anjos e demônios; poderes e combate só pelos sistemas do servidor."),
        regra(10, "Respeite o outro jogador", "Não controle ações ou sentimentos do personagem alheio (godmodding) nem use o que seu personagem não saberia (metagaming)."),
        regra(11, "Maioridade dos personagens", "Todo personagem é **maior de idade**, em qualquer raça: corpo, aparência e jeito de adulto, com a idade dentro da faixa da raça. Não existe personagem menor de idade. Bebida alcoólica só com 20+ (lei japonesa)."),
        regra(12, "Consentimento", "Cenas adultas ou com temas pesados (luto, doença, brigas sérias) só com o consentimento de todos na cena. Avise antes e pare se alguém pedir."),
        regra(13, "Fora do personagem", "Nos canais de RP, fale fora do personagem entre (( parênteses duplos ))."),
      ].join("\n")),
      rodape("Ao participar, você concorda com estas regras.", "amor", "regras-fim"),
    ], { banner: "regras" }),

  guia: (ctx) =>
    cartao("info", [
      texto(
        `Aqui cada **categoria** é uma cidade do Japão e cada **canal** é um lugar físico dela. ` +
          `Você só **vê** a cidade onde seu personagem está (cargo 📍 de localização) e começa na cidade escolhida na ficha. ` +
          `Para ir às outras, compre a passagem na bilheteria da estação ${kaomoji("animado", "guia1")}`,
      ),
      divisoria(),
      secao("🗾", "As cidades", (["hanazono", "tokyo", "kyoto", "osaka", "yokohama", "sapporo"] as const).map((k) => {
        const c = cidadePorChave(k);
        return `${c.emoji} **${c.nome}** ${c.jp} ・ ${ctx.c(`${c.chave}_${c.lugares[0]!.slug}`)}\n-# ${c.lema}`;
      }).join("\n")),
      secao("🏫", "As escolas", ESCOLAS.map((e) =>
        `${e.emoji} **${e.nome}** ${e.jp} ・ ${ctx.c(`${e.chave}_${e.lugares[0].slug}`)}\n-# ${e.rotulo} em ${e.local}. ${e.lema}`,
      ).join("\n"), "Cada escola tem categoria própria, com todos os espaços do campus."),
      divisoria(),
      secao("📜", "Primeiros passos", galhos([
        `Leia as ${ctx.c("regras")}`,
        `Crie sua ficha pelos botões de ${ctx.c("fichas")}`,
        `A equipe responde no seu tópico; aprovada, sai em ${ctx.c("aprovacao")}`,
        `Com ${ctx.r("ficha_aprovada")}, as cidades se abrem para você`,
        `Ache parceiros em ${ctx.c("busca_rp")}`,
      ])),
      divisoria(),
      secao("💭", "Dicas para a cena", lista([
        "Comece dizendo **onde** e **quando** (hora, clima, estação)",
        "Escreva em terceira pessoa; capriche nos detalhes do lugar",
        "Deixe espaço para o outro personagem reagir",
        "Fora do personagem, use (( parênteses duplos ))",
      ], "flor")),
      divisoria(),
      secao("🧸", "Sistemas da cidade",
        lista([
          `${ctx.c("suporte")} tickets com a equipe`,
          `${ctx.c("cargos")} e ${ctx.c("cores")} para se personalizar`,
          `${ctx.c("niveis")}, ${ctx.c("sugestoes")} e ${ctx.c("aniversarios")}`,
          `${ctx.c("midaranews")} com as notícias e os eventos da cidade (pelo /celular)`,
        ], "fita"),
        "Como cada sistema funciona, com os números de verdade: o botão aqui embaixo (ou /guia)."),
      texto(`${DIVISORIAS.cerejeira}\n-# Boa estadia ${kaomoji("tchau", "guia2")}`),
      // Abre o /guia só para quem clicou (src/guias/telas.ts: clique em mensagem pública vira resposta efêmera).
      linha(botao({ id: "guia:menu", rotulo: "Abrir os guias", emoji: "📖", estilo: ButtonStyle.Primary })),
    ], { banner: "guia" }),

  anuncios: (ctx) =>
    tela("info", ["🎉", "A cidade abriu!", "Inauguração oficial", "estrela"], [
      texto(
        `As cortinas noren foram penduradas, as lanternas acesas e o primeiro trem chegou à estação ${kaomoji("animado", "inauguracao")}\n` +
          `São **${CIDADES.length} cidades**, **${ESCOLAS.length} escolas** e **${[...CIDADES, ...ESCOLAS].reduce((n, c) => n + c.lugares.length, 0)} lugares** esperando por histórias.`,
      ),
      divisoria(),
      secao("💌", "Para começar", galhos([`${ctx.c("boas_vindas")}`, `${ctx.c("regras")}`, `${ctx.c("guia")}`])),
      divisoria(),
      secao("🔔", "Quer ser avisado(a)?",
        `O cargo ${ctx.r("ping_anuncios")} vai poder ser pego em ${ctx.c("cargos")} quando o painel abrir.`),
      rodape("Com carinho, a equipe", "amor", "anuncio-1"),
    ], { banner: "anuncios" }),

  atualizacoes: (ctx) =>
    tela("info", ["🆕", "Versão 1.0 ・ Inauguração", "24/11/2026", "fita"], [
      secao("✨", "O que chegou", lista([
        "6 cidades e todos os lugares de RP, cada um com descrição e ambientação",
        "Escola Técnica Hanazono e Universidade Seiran, cada uma com categoria própria",
        "Comunidade ativada: perguntas de entrada e aceite das regras",
        "Cargos e cores de nome em **Canais e Cargos** (menu do servidor)",
        `Cargos com divisórias e ${CORES.length} cores de nome`,
        "Tickets privados de suporte e denúncia no 🎫 suporte",
        "Sugestões em fórum: um post por ideia, com tags de status",
        "Canais de comunidade, personagens, eventos e voz",
      ], "estrela")),
      divisoria(),
      secao("🛠️", "Em construção", lista([
        "Níveis e aniversários",
        "Sistema de viagem entre as cidades",
        "Canais de voz temporários e logs automáticos",
      ], "fita"), "Cada canal desses já explica como o sistema vai funcionar."),
      rodape("Próximas versões aparecem aqui.", "ok", "versao-1"),
    ]),
};
