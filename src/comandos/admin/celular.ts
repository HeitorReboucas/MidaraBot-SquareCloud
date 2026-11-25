// /admin celular painel: a equipe no celular (regra do dono: todo sistema tem o seu /admin). Publicar e
// apagar notícia do MidaraNews, apagar post do MidaraGram (some do canal também) e tirar alguém do
// MidaraMatch, encerrar anúncio do MidaraMarket. Toda ação pede MOTIVO e vai para o 📋・logs. As conversas do MidaraChat são privadas: a
// equipe não lê (denúncia vai pelo 🎫・suporte).
//
// IDs: admcel:<noticia|match> | admcel:apagarnoticia (menu) | admcel:apagarpost (menu) | admcel:fimanuncio (menu)
//      formulários admcelform:<noticia|apagarnoticia:<id>|apagarpost:<id>|fimanuncio:<id>|match>

import { LabelBuilder, UserSelectMenuBuilder, type Interaction, type ModalSubmitInteraction } from "discord.js";
import { ANUNCIOS, MATCH, NOTICIAS, POSTS, anunciosAtivos, nomeDe, noticiasRecentes, postsRecentes, publicarNoticia } from "../../sistemas/celular/dados.ts";
import { encerrarAnuncio, postarNoticiasPendentes } from "../../sistemas/celular/telas.ts";
import { ehEquipe } from "../../sistemas/equipe.ts";
import { campoDeTexto, formularioDeAdmin, motivoDe, registrar } from "../../sistemas/registro.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, menu, texto, tituloComIcone, type Payload, type TipoAviso } from "../../ui/container.ts";
import { anexos } from "../../ui/icone.ts";
import type { Grupo } from "../tipos.ts";

type Recado = { tipo: TipoAviso; frase: string };

async function painel(recado?: Recado): Promise<Payload> {
  const a = anexos();
  const noticias = noticiasRecentes().slice(0, 25);
  const posts = postsRecentes().slice(0, 25);
  return cartao("staff", [
    tituloComIcone(await a.icone("📱"), "📱", "Celular", "Painel da equipe", "brilho",
      `-# 📰 ${NOTICIAS.todos().length} notícia(s) ・ 📸 ${POSTS.todos().length} post(s) ・ 💘 ${MATCH.todos().length} perfil(is) no Match`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto("-# As conversas do MidaraChat são privadas: a equipe não lê. Denúncia de conversa vai pelo 🎫・suporte."),
    linha(
      botao({ id: "admcel:noticia", rotulo: "Publicar notícia", emoji: "📰" }),
      botao({ id: "admcel:match", rotulo: "Tirar alguém do Match", emoji: "💘" }),
    ),
    noticias.length ? menu("admcel:apagarnoticia", "🗑️ Apagar uma notícia", noticias.map(([id, n]) => ({ valor: id, rotulo: n.titulo.slice(0, 100), descricao: n.texto.slice(0, 100) }))) : null,
    anunciosAtivos().length ? menu("admcel:fimanuncio", "🛍️ Encerrar um anúncio do Market", anunciosAtivos().slice(0, 25).map(([id, x]) => ({ valor: id, rotulo: `${nomeDe(x.autor)}: ${x.titulo}`.slice(0, 100) }))) : null,
    posts.length ? menu("admcel:apagarpost", "📸 Apagar um post do Gram", posts.map(([id, p]) => ({ valor: id, rotulo: `${nomeDe(p.autor)}: ${p.legenda || "(sem legenda)"}`.slice(0, 100), descricao: `❤️ ${p.curtidas.length} ・ 💬 ${p.comentarios.length}` }))) : null,
  ], { anexos: a.lista, efemera: true });
}

/** Trata `admcel:*` e `admcelform:*`. Só a equipe. Devolve true se era nosso. */
export async function tratarAdminCelular(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("admcel:") && !id.startsWith("admcelform:")) return false;
  if (!i.isRepliable() || !i.inCachedGuild()) return true;
  if (!ehEquipe(i.member)) {
    await i.reply(cartao("aviso", [aviso("bloqueio", "Só a equipe mexe no celular dos outros.")], { efemera: true }));
    return true;
  }
  const [prefixo, acao = "", alvo = ""] = id.split(":");
  if (prefixo === "admcelform" && i.isModalSubmit()) return void (await formulario(i, acao, alvo)), true;
  if (!i.isButton() && !i.isStringSelectMenu()) return true;
  if (acao === "noticia") {
    await i.showModal(formularioDeAdmin("admcelform:noticia", "Publicar no MidaraNews", [
      campoDeTexto("titulo", "Título", { max: 100 }),
      campoDeTexto("texto", "Notícia", { max: 1000, longo: true }),
    ]));
  } else if (acao === "match") {
    await i.showModal(formularioDeAdmin("admcelform:match", "Tirar do MidaraMatch", [
      new LabelBuilder().setLabel("Quem").setUserSelectMenuComponent(new UserSelectMenuBuilder().setCustomId("quem").setMinValues(1).setMaxValues(1)),
    ]));
  } else if (i.isStringSelectMenu() && (acao === "apagarnoticia" || acao === "apagarpost" || acao === "fimanuncio")) {
    const titulos: Record<string, string> = { apagarpost: "Apagar post do Gram", apagarnoticia: "Apagar notícia", fimanuncio: "Encerrar anúncio" };
    await i.showModal(formularioDeAdmin(`admcelform:${acao}:${i.values[0]}`, titulos[acao]!));
  }
  return true;
}

async function formulario(i: ModalSubmitInteraction<"cached">, acao: string, alvo: string) {
  const tela = async (p: Payload) => (i.isFromMessage() ? i.update(edicao(p)) : i.reply(p));
  const log = (oque: string, quem: string, antes: string, depois: string) =>
    registrar(i.guild, { quem: i.user.id, alvo: quem, sistema: "Celular", acao: oque, antes, depois, motivo: motivoDe(i) });
  if (acao === "noticia") {
    const titulo = i.fields.getTextInputValue("titulo").trim();
    publicarNoticia({ titulo, texto: i.fields.getTextInputValue("texto").trim(), tipo: "equipe", autor: i.user.id });
    await postarNoticiasPendentes(i.guild).catch(() => 0);
    await log("Publicar notícia", "-", "-", titulo);
    return void (await tela(await painel({ tipo: "sucesso", frase: `Publicada no MidaraNews: **${titulo}**.` })));
  }
  if (acao === "apagarnoticia") {
    const n = NOTICIAS.pegar(alvo);
    if (n) NOTICIAS.apagar(alvo);
    const canal = n?.canal ? await i.guild.channels.fetch(n.canal).catch(() => null) : null;
    if (n?.mensagem && canal?.isTextBased()) await canal.messages.delete(n.mensagem).catch(() => {});
    if (n) await log("Apagar notícia", "-", n.titulo, "apagada");
    return void (await tela(await painel(n ? { tipo: "sucesso", frase: "Notícia apagada." } : { tipo: "erro", frase: "Essa notícia já não existe." })));
  }
  if (acao === "apagarpost") {
    const p = POSTS.pegar(alvo);
    if (!p) return void (await tela(await painel({ tipo: "erro", frase: "Esse post já não existe." })));
    const canal = await i.guild.channels.fetch(p.canal).catch(() => null);
    if (canal?.isTextBased()) await canal.messages.delete(p.mensagem).catch(() => {});
    POSTS.apagar(alvo);
    await log("Apagar post do MidaraGram", p.autor, p.legenda || "(sem legenda)", "apagado");
    return void (await tela(await painel({ tipo: "sucesso", frase: `Post de ${nomeDe(p.autor)} apagado (e tirado do canal).` })));
  }
  if (acao === "fimanuncio") {
    const a = ANUNCIOS.pegar(alvo);
    const fim = await encerrarAnuncio(i.guild, alvo);
    if (fim && a) await log("Encerrar anúncio do MidaraMarket", a.autor, a.titulo, "encerrado");
    return void (await tela(await painel(fim ? { tipo: "sucesso", frase: "Anúncio encerrado (o cartão do canal mostra)." } : { tipo: "erro", frase: "Esse anúncio já acabou." })));
  }
  if (acao === "match") {
    const quem = i.fields.getSelectedUsers("quem")?.first();
    const tinha = quem && MATCH.pegar(quem.id);
    if (!quem || !tinha) return void (await tela(await painel({ tipo: "erro", frase: "Essa pessoa não tem perfil no MidaraMatch." })));
    MATCH.apagar(quem.id);
    await log("Tirar do MidaraMatch", quem.id, `bio: ${tinha.bio.slice(0, 80)}`, "perfil apagado");
    return void (await tela(await painel({ tipo: "sucesso", frase: `${nomeDe(quem.id)} saiu do MidaraMatch.` })));
  }
}

export const GRUPO_CELULAR: Grupo = {
  nome: "celular",
  descricao: "Celular: notícias do MidaraNews, posts do Gram e perfis do Match",
  subcomandos: [
    {
      nome: "painel",
      descricao: "Publicar ou apagar notícia, apagar post do Gram, tirar alguém do Match",
      async executar(i) {
        await i.reply(await painel());
      },
    },
  ],
};
