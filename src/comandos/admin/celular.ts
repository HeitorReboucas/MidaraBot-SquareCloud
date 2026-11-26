// /admin celular <ação>: a equipe no celular (regra do dono: todo sistema tem o seu /admin), por comandos
// DIRETOS (sem painel, pedido do dono 25/11/2026):
//   noticia titulo texto motivo         — publica no MiNews (vira post no 📰・minews)
//   apagar-noticia noticia motivo       — apaga a notícia (e o post do canal)
//   apagar-post post motivo             — apaga um post do MiGram (some do canal também)
//   encerrar-anuncio anuncio motivo     — encerra um anúncio do MiMarket
//   tirar-match usuario motivo          — apaga o perfil de alguém no MiMatch
// notícia, post e anúncio vêm pelo autocompletar. Toda ação pede MOTIVO e vai para o 📋・logs. As conversas
// do MiChat são privadas: a equipe não lê (denúncia vai pelo 🎫・suporte).

import { encerrarCriador, sincronizarTopico } from "../../sistemas/celular/fans.ts";
import { ienes } from "../../sistemas/mochila.ts";
import { MessageFlags, type ChatInputCommandInteraction } from "discord.js";
import { ANUNCIOS, MATCH, NOTICIAS, anunciosAtivos, nomeDe, noticiasRecentes, postsRecentes, publicarNoticia } from "../../sistemas/celular/dados.ts";
import { apagarPostDoGram, encerrarAnuncio, postarNoticiasPendentes } from "../../sistemas/celular/telas.ts";
import { registrar } from "../../sistemas/registro.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder, sugerir } from "./comum.ts";

const log = (i: ChatInputCommandInteraction, acao: string, alvo: string, antes: string, depois: string) =>
  registrar(i.guild, { quem: i.user.id, alvo, sistema: "Celular", acao, antes, depois, motivo: motivoDoComando(i) });

export const GRUPO_CELULAR: Grupo = {
  nome: "celular",
  descricao: "Celular: notícias do MiNews, posts do Gram, anúncios do Market e perfis do Match",
  subcomandos: [
    {
      nome: "noticia",
      descricao: "Publica uma notícia no MiNews",
      opcoes: (s) => comMotivo(s
        .addStringOption((o) => o.setName("titulo").setDescription("Título").setRequired(true).setMaxLength(100))
        .addStringOption((o) => o.setName("texto").setDescription("A notícia").setRequired(true).setMaxLength(1000))),
      async executar(i) {
        const titulo = i.options.getString("titulo", true).trim();
        publicarNoticia({ titulo, texto: i.options.getString("texto", true).trim(), tipo: "equipe", autor: i.user.id });
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        await postarNoticiasPendentes(i.guild).catch(() => 0);
        await log(i, "Publicar notícia", "-", "-", titulo);
        await responder(i, "sucesso", `Publicada no MiNews: **${titulo}**.`);
      },
    },
    {
      nome: "apagar-noticia",
      descricao: "Apaga uma notícia do MiNews (e o post do canal)",
      opcoes: (s) => comMotivo(s.addStringOption((o) => o.setName("noticia").setDescription("Qual (digite para buscar)").setRequired(true).setAutocomplete(true))),
      async autocompletar(i) {
        await sugerir(i, noticiasRecentes().map(([id, n]) => ({ name: n.titulo, value: id })));
      },
      async executar(i) {
        const id = i.options.getString("noticia", true);
        const n = NOTICIAS.pegar(id);
        if (!n) return responder(i, "erro", "Essa notícia já não existe.");
        NOTICIAS.apagar(id);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const canal = n.canal ? await i.guild.channels.fetch(n.canal).catch(() => null) : null;
        if (n.mensagem && canal?.isTextBased()) await canal.messages.delete(n.mensagem).catch(() => {});
        await log(i, "Apagar notícia", "-", n.titulo, "apagada");
        await feito(i, "Notícia apagada.", n.titulo, "apagada");
      },
    },
    {
      nome: "apagar-post",
      descricao: "Apaga um post do MiGram (some do canal também)",
      opcoes: (s) => comMotivo(s.addStringOption((o) => o.setName("post").setDescription("Qual (digite o nome ou a legenda)").setRequired(true).setAutocomplete(true))),
      async autocompletar(i) {
        await sugerir(i, postsRecentes().map(([id, p]) => ({ name: `${nomeDe(p.autor)}: ${p.legenda || "(sem legenda)"} ・ ❤️ ${p.curtidas.length}`, value: id })));
      },
      async executar(i) {
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const p = await apagarPostDoGram(i.guild, i.options.getString("post", true));
        if (!p) return responder(i, "erro", "Esse post já não existe.");
        await log(i, "Apagar post do MiGram", p.autor, p.legenda || "(sem legenda)", "apagado");
        await feito(i, `Post de ${nomeDe(p.autor)} apagado (e tirado do canal).`, p.legenda || "(sem legenda)", "apagado");
      },
    },
    {
      nome: "encerrar-anuncio",
      descricao: "Encerra um anúncio do MiMarket",
      opcoes: (s) => comMotivo(s.addStringOption((o) => o.setName("anuncio").setDescription("Qual (digite o nome ou o título)").setRequired(true).setAutocomplete(true))),
      async autocompletar(i) {
        await sugerir(i, anunciosAtivos().map(([id, x]) => ({ name: `${nomeDe(x.autor)}: ${x.titulo}`, value: id })));
      },
      async executar(i) {
        const id = i.options.getString("anuncio", true);
        const a = ANUNCIOS.pegar(id);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const fim = await encerrarAnuncio(i.guild, id);
        if (!fim || !a) return responder(i, "erro", "Esse anúncio já acabou.");
        await log(i, "Encerrar anúncio do MiMarket", a.autor, a.titulo, "encerrado");
        await feito(i, "Anúncio encerrado (o cartão do canal mostra).", a.titulo, "encerrado");
      },
    },
    {
      nome: "encerrar-fans",
      descricao: "Encerra o perfil de alguém no MiFans (tranca o tópico, corta as renovações)",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const c = encerrarCriador(u);
        if (!c) return responder(i, "erro", `<@${u}> não tem perfil ativo no MiFans.`);
        if (i.guild) await sincronizarTopico(i.guild, u).catch(() => null);
        await log(i, "Encerrar perfil do MiFans", u, `${ienes(c.preco)}/mês`, "encerrado");
        await feito(i, `Perfil de ${nomeDe(u)} no MiFans encerrado.`, `${ienes(c.preco)}/mês`, "encerrado");
      },
    },
    {
      nome: "tirar-match",
      descricao: "Apaga o perfil de alguém no MiMatch",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const tinha = MATCH.pegar(u);
        if (!tinha) return responder(i, "erro", `<@${u}> não tem perfil no MiMatch.`);
        MATCH.apagar(u);
        await log(i, "Tirar do MiMatch", u, `bio: ${tinha.bio.slice(0, 80)}`, "perfil apagado");
        await feito(i, `${nomeDe(u)} saiu do MiMatch.`, "com perfil", "perfil apagado");
      },
    },
  ],
};
