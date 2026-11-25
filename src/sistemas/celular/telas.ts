// Telas do CELULAR (/celular) e dos apps. Regras e dados em dados.ts.
//
// IDs: cel:inicio | cel:app (menu dos apps) | cel:map (menu de cidades) | cel:news:<página>
//      cel:gram:<feed:<página>|publicar|curtir:<post>|comentar:<post>|ver:<post>>
//      cel:chat | cel:chat:abrir (menu) | cel:chat:c:<conversa> | cel:chat:nova | cel:chat:resp:<conversa> | cel:chat:bloq:<conversa>
//      cel:match | cel:match:<ver|bio|pausa> | cel:match:<sim|nao>:<pessoa> | cel:match:abrir (menu dos matches)
//      formulários celform:<gram|comentar:<post>|nova|resp:<conversa>|bio>
// A conversa "a:b" vai nos IDs como "a-b" (o ":" separa as partes do ID).

import {
  AttachmentBuilder, ButtonStyle, FileUploadBuilder, LabelBuilder, MessageFlags, ModalBuilder, TextInputBuilder, TextInputStyle, UserSelectMenuBuilder,
  type ContainerBuilder, type Guild, type Interaction, type MessageComponentInteraction, type ModalSubmitInteraction,
} from "discord.js";
import { CIDADES, ESCOLAS } from "../../data/cidades.ts";
import { EMPRESAS } from "../../data/empresas.ts";
import { lerEstado } from "../../data/estado.ts";
import { lojaDa } from "../../data/lojas.ts";
import { racaPorChave } from "../../data/racas.ts";
import { aviso, botao, cartao, divisoria, edicao, imagem, linha, menu, texto, tituloComIcone, type Payload, type TipoAviso } from "../../ui/container.ts";
import { desenharTelaInicial } from "../../ui/celular-imagem.ts";
import { anexos } from "../../ui/icone.ts";
import { telaBanco } from "../banco.ts";
import { telaApp as telaMarket } from "../compras.ts";
import { corDoUsuario } from "../cor-pessoal.ts";
import { FICHAS } from "../ficha/dados.ts";
import { retratoDe } from "../mochila.ts";
import { telaDoTrabalho } from "../trabalho.ts";
import {
  APPS, CONVERSAS, MATCH, MAX_BIO, MAX_COMENTARIO, MAX_LEGENDA, MAX_MENSAGEM, POSTS, TIERS, alternarBloqueio, alternarCurtida, appPorId, comentar,
  conversasDe, decidir, lerConversa, mandarMensagem, marcarNewsLido, matchesDe, nomeDe, noticiasRecentes, notificacoes, outroDa, podeUsar,
  postsRecentes, proximoPerfil, salvarBio, tierDe, zerarAvisos, idDaConversa, type App, type Post,
} from "./dados.ts";

type Recado = { tipo: TipoAviso; frase: string };
const para = (id: string) => id.replace(":", "-");
const de = (id: string) => id.replace("-", ":");
const inicio = () => botao({ id: "cel:inicio", rotulo: "Início", emoji: "🏠" });
const fmtData = (agora = new Date()) => ({
  hora: agora.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }),
  data: agora.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" }),
});

// ---------------- Tela inicial ----------------

export async function telaInicial(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const tier = tierDe(u);
  if (!tier) {
    return cartao("aviso", [
      aviso("info", "Você não tem celular. Compre um no balcão do 🛍️ Shopping Hoshizora (o básico custa M¥ 450)."),
    ], { efemera: true, modulo: "celular" });
  }
  const notif = notificacoes(u);
  const { hora, data } = fmtData();
  const png = await desenharTelaInicial({
    nome: nomeDe(u), cor, hora, data, modelo: TIERS[tier],
    apps: APPS.map((a) => ({ emoji: a.emoji, nome: a.nome, contador: notif[a.id] ?? 0, bloqueado: !podeUsar(u, a) })),
  });
  return cartao(cor, [
    imagem("attachment://celular.png", `Celular de ${nomeDe(u)}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    menu("cel:app", "📲 Abrir um app", APPS.map((a) => ({
      valor: a.id, rotulo: a.nome, emoji: a.emoji,
      descricao: (podeUsar(u, a) ? `${a.resumo}${notif[a.id] ? ` ・ ${notif[a.id]} nova(s)` : ""}` : `🔒 Precisa de ${TIERS[a.tier].toLowerCase()} ou melhor`).slice(0, 100),
    }))),
  ], { anexos: [new AttachmentBuilder(png, { name: "celular.png" })], efemera: true });
}

/** Cabeçalho comum dos apps: ícone grande, nome do app e uma linha. */
async function cabecaDoApp(a: ReturnType<typeof anexos>, app: App, sub: string, extra?: string) {
  return tituloComIcone(await a.icone(app.emoji), app.emoji, app.nome, sub, "brilho", extra);
}

/** Tela de um app que já existia (banco, trabalho, lojas) com o botão 🏠 Início no fim. */
function comInicio(p: Payload): Payload {
  (p.components[0] as ContainerBuilder).addActionRowComponents(linha(inicio()));
  return p;
}

// ---------------- MidaraMap ----------------

const REGIOES = [...CIDADES, ...ESCOLAS];
const nomeDaCidade = (chave: string | undefined) => REGIOES.find((x) => x.chave === chave)?.nome ?? chave ?? "";

async function telaMapa(u: string, cor: number, chave?: string): Promise<Payload> {
  const a = anexos();
  const app = appPorId("map")!;
  const r = REGIOES.find((x) => x.chave === chave);
  const canais = lerEstado().canais;
  const linhas = r?.lugares.map((l) => {
    const k = `${r.chave}_${l.slug}`;
    const e = EMPRESAS.find((x) => x.canal === k);
    const marca = e ? ` ・ ${lojaDa(e.id) ? "🛒" : "🏢"} ${e.nome}` : "";
    return `${l.emoji} ${canais[k] ? `<#${canais[k]}>` : l.titulo}${marca}`;
  }) ?? [];
  return cartao(cor, [
    await cabecaDoApp(a, app, r ? `${r.nome} ・ ${r.jp}` : "Para onde vamos?", "-# 🛒 tem loja (balcão no canal) ・ 🏢 empresa (emprego no MidaraJobs)"),
    divisoria(),
    texto(r ? linhas.join("\n") : "Escolha uma cidade ou escola para ver os lugares, as lojas e as empresas de cada uma."),
    divisoria(),
    menu("cel:map", "🗺️ Escolha a cidade", REGIOES.map((x) => ({ valor: x.chave, rotulo: x.nome, padrao: x.chave === chave }))),
    linha(inicio()),
  ], { anexos: a.lista, efemera: true, modulo: "celular" });
}

// ---------------- MidaraNews ----------------

const NEWS_POR_PAGINA = 4;
async function telaNews(u: string, cor: number, pagina: number): Promise<Payload> {
  const a = anexos();
  const app = appPorId("news")!;
  const todas = noticiasRecentes();
  const paginas = Math.max(1, Math.ceil(todas.length / NEWS_POR_PAGINA));
  const p = Math.min(Math.max(0, pagina), paginas - 1);
  marcarNewsLido(u);
  const itens = todas.slice(p * NEWS_POR_PAGINA, (p + 1) * NEWS_POR_PAGINA)
    .map(([, n]) => `### ${n.titulo}\n${n.texto.slice(0, 600)}\n-# <t:${Math.floor(n.em / 1000)}:R> ・ ${n.tipo === "equipe" ? "📣 Equipe" : "🤖 Automática"}`);
  return cartao(cor, [
    await cabecaDoApp(a, app, "As notícias da cidade", `-# Página ${p + 1} de ${paginas}`),
    divisoria(),
    texto(itens.length ? itens.join("\n\n") : "-# Nenhuma notícia ainda."),
    divisoria(),
    linha(
      botao({ id: `cel:news:${p - 1}`, rotulo: "Mais novas", emoji: "◀️", desativado: p === 0 }),
      botao({ id: `cel:news:${p + 1}`, rotulo: "Mais antigas", emoji: "▶️", desativado: p >= paginas - 1 }),
      inicio(),
    ),
  ], { anexos: a.lista, efemera: true, modulo: "celular" });
}

// ---------------- MidaraGram ----------------

export const linkDaMensagem = (guild: string, canal: string, msg: string) => `https://discord.com/channels/${guild}/${canal}/${msg}`;
const GRAM_POR_PAGINA = 5;

async function telaGram(u: string, cor: number, pagina: number, guild: string, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const app = appPorId("gram")!;
  zerarAvisos(u, "gram");
  const todos = postsRecentes();
  const meus = todos.filter(([, p]) => p.autor === u);
  const curtidas = meus.reduce((s, [, p]) => s + p.curtidas.length, 0);
  const paginas = Math.max(1, Math.ceil(todos.length / GRAM_POR_PAGINA));
  const pg = Math.min(Math.max(0, pagina), paginas - 1);
  const feed = todos.slice(pg * GRAM_POR_PAGINA, (pg + 1) * GRAM_POR_PAGINA).map(([, p]) =>
    `📸 **${nomeDe(p.autor)}** ・ ❤️ ${p.curtidas.length} ・ 💬 ${p.comentarios.length} ・ [ver](${linkDaMensagem(guild, p.canal, p.mensagem)})\n-# ${p.legenda.slice(0, 90) || "(sem legenda)"}`);
  return cartao(cor, [
    await cabecaDoApp(a, app, "O que a cidade está postando", `-# Você: **${meus.length}** post(s) ・ **${curtidas}** curtida(s)`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(feed.length ? feed.join("\n") : "-# Ninguém postou ainda. Seja o primeiro!"),
    divisoria(),
    linha(
      botao({ id: "cel:gram:publicar", rotulo: "Publicar", emoji: "📸", estilo: ButtonStyle.Primary }),
      botao({ id: `cel:gram:feed:${pg - 1}`, rotulo: "Mais novos", emoji: "◀️", desativado: pg === 0 }),
      botao({ id: `cel:gram:feed:${pg + 1}`, rotulo: "Mais antigos", emoji: "▶️", desativado: pg >= paginas - 1 }),
      inicio(),
    ),
  ], { anexos: a.lista, efemera: true, modulo: "celular" });
}

/** O post no canal 📸・midaragram. Ao atualizar (curtidas/comentários), mande só `components`. */
export async function cartaoDoPost(id: string, p: Post, cor: number): Promise<Payload> {
  const a = anexos();
  const f = FICHAS.pegar(p.autor);
  const raca = racaPorChave(f?.raca);
  return cartao(cor, [
    tituloComIcone(await retratoDe(a, p.autor, "📸", "autor"), "📸", nomeDe(p.autor), `${raca?.emoji ?? ""} ${nomeDaCidade(f?.cidade)} ・ <t:${Math.floor(p.em / 1000)}:R>`.trim(), "coracao"),
    p.foto ? imagem(`attachment://${p.foto}`, `Foto de ${nomeDe(p.autor)}`) : null,
    p.legenda ? texto(p.legenda) : null,
    texto(`-# ❤️ ${p.curtidas.length} curtida(s) ・ 💬 ${p.comentarios.length} comentário(s)`),
    linha(
      botao({ id: `cel:gram:curtir:${id}`, rotulo: "Curtir", emoji: "❤️" }),
      botao({ id: `cel:gram:comentar:${id}`, rotulo: "Comentar", emoji: "💬" }),
      botao({ id: `cel:gram:ver:${id}`, rotulo: "Ver comentários", emoji: "👀", desativado: !p.comentarios.length }),
    ),
  ], { anexos: a.lista });
}

function formularioDoGram(): ModalBuilder {
  return new ModalBuilder().setCustomId("celform:gram").setTitle("Publicar no MidaraGram").addLabelComponents(
    new LabelBuilder().setLabel("Foto").setDescription("Uma imagem do seu personagem (até 8 MB)")
      .setFileUploadComponent(new FileUploadBuilder().setCustomId("foto").setRequired(true).setMinValues(1).setMaxValues(1)),
    new LabelBuilder().setLabel("Legenda").setTextInputComponent(new TextInputBuilder().setCustomId("legenda").setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(MAX_LEGENDA)),
  );
}

async function publicarNoGram(i: ModalSubmitInteraction, cor: number): Promise<Recado> {
  if (!i.guild) return { tipo: "erro", frase: "Só dentro do servidor." };
  const canalId = lerEstado().canais.midaragram;
  const canal = canalId ? await i.guild.channels.fetch(canalId).catch(() => null) : null;
  if (!canal?.isTextBased()) return { tipo: "erro", frase: "O canal do MidaraGram ainda não existe. Avise a equipe." };
  const arquivo = i.fields.getUploadedFiles("foto")?.first();
  if (!arquivo || !arquivo.contentType?.startsWith("image/")) return { tipo: "erro", frase: "Mande uma imagem (PNG, JPG, GIF ou WEBP)." };
  if (arquivo.size > 8 * 1024 * 1024) return { tipo: "erro", frase: "A imagem passa de 8 MB." };
  const resp = await fetch(arquivo.url).catch(() => null);
  if (!resp?.ok) return { tipo: "erro", frase: "Não consegui baixar a imagem. Tente de novo." };
  const ext = (arquivo.name.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
  const nomeDaFoto = `foto.${ext}`;
  const id = `${Date.now().toString(36)}${i.user.id.slice(-4)}`;
  const post: Post = { autor: i.user.id, legenda: i.fields.getTextInputValue("legenda").trim().slice(0, MAX_LEGENDA), foto: nomeDaFoto, canal: canal.id, mensagem: "", curtidas: [], comentarios: [], em: Date.now() };
  const payload = await cartaoDoPost(id, post, cor);
  const msg = await canal.send({ ...payload, files: [...(payload.files ?? []), new AttachmentBuilder(Buffer.from(await resp.arrayBuffer()), { name: nomeDaFoto })] });
  POSTS.gravar(id, { ...post, mensagem: msg.id });
  return { tipo: "sucesso", frase: `Publicado! [Ver no canal](${linkDaMensagem(i.guild.id, canal.id, msg.id)})` };
}

/** Atualiza as contagens do post no canal (sem mexer nos anexos). */
async function atualizarPost(i: MessageComponentInteraction | ModalSubmitInteraction, id: string, p: Post): Promise<void> {
  const { components, allowedMentions } = await cartaoDoPost(id, p, await corDoUsuario(i.guild, p.autor));
  if (i.isModalSubmit() && !i.isFromMessage()) return;
  // Sem `files` e sem `attachments`: a foto e o retrato que já estão no post continuam.
  await (i as MessageComponentInteraction).update({ components, allowedMentions, flags: MessageFlags.IsComponentsV2 });
}

async function telaComentarios(id: string, p: Post): Promise<Payload> {
  const linhas = p.comentarios.slice(-15).map((c) => `**${nomeDe(c.de)}:** ${c.texto}\n-# <t:${Math.floor(c.em / 1000)}:R>`);
  return cartao("personagens", [
    texto(`## 💬 Comentários\n-# Post de ${nomeDe(p.autor)} ・ ${p.comentarios.length} no total`),
    divisoria(),
    texto(linhas.join("\n") || "-# Nenhum comentário ainda."),
  ], { efemera: true, modulo: "celular" });
}

// ---------------- MidaraChat ----------------

async function telaChat(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const app = appPorId("chat")!;
  const lista = conversasDe(u).slice(0, 15);
  const linhas = lista.map(([, c]) => {
    const n = c.total - (c.lida[u] ?? 0);
    const ultima = c.msgs.at(-1);
    return `${n > 0 ? `🔴 **${n}**` : "⚪"} **${nomeDe(outroDa(c, u))}** ・ ${ultima ? ultima.texto.slice(0, 45) : ""}${ultima ? ` ・ <t:${Math.floor(ultima.em / 1000)}:R>` : ""}`;
  });
  return cartao(cor, [
    await cabecaDoApp(a, app, "Suas conversas", "-# Só vocês dois veem a conversa. Ninguém é marcado."),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(linhas.join("\n") || "-# Nenhuma conversa ainda: comece uma!"),
    divisoria(),
    lista.length ? menu("cel:chat:abrir", "💬 Abrir conversa", lista.map(([id, c]) => ({ valor: para(id), rotulo: nomeDe(outroDa(c, u)), emoji: c.total - (c.lida[u] ?? 0) > 0 ? "🔴" : "💬" }))) : null,
    linha(botao({ id: "cel:chat:nova", rotulo: "Nova conversa", emoji: "✉️", estilo: ButtonStyle.Primary }), inicio()),
  ], { anexos: a.lista, efemera: true, modulo: "celular" });
}

async function telaConversa(u: string, cor: number, id: string, recado?: Recado): Promise<Payload> {
  const c = lerConversa(id, u);
  if (!c) return telaChat(u, cor, { tipo: "erro", frase: "Conversa não encontrada." });
  const a = anexos();
  const outro = outroDa(c, u);
  const msgs = c.msgs.slice(-12).map((m) => m.de === "midara"
    ? `-# ✨ ${m.texto}`
    : `${m.de === u ? "🩷" : "🤍"} **${m.de === u ? "Você" : nomeDe(m.de)}:** ${m.texto}\n-# <t:${Math.floor(m.em / 1000)}:t>`);
  const eu = c.bloqueou.includes(u);
  return cartao(cor, [
    tituloComIcone(await retratoDe(a, outro, "💬"), "💬", nomeDe(outro), "MidaraChat", "brilho", eu ? "-# 🚫 Você bloqueou esta conversa" : c.bloqueou.length ? "-# 🚫 Não dá para mandar mensagem aqui" : null),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(msgs.join("\n") || "-# Nenhuma mensagem."),
    divisoria(),
    linha(
      botao({ id: `cel:chat:resp:${para(id)}`, rotulo: "Responder", emoji: "✏️", estilo: ButtonStyle.Primary, desativado: c.bloqueou.length > 0 }),
      botao({ id: `cel:chat:c:${para(id)}`, rotulo: "Atualizar", emoji: "🔄" }),
      botao({ id: `cel:chat:bloq:${para(id)}`, rotulo: eu ? "Desbloquear" : "Bloquear", emoji: "🚫", estilo: eu ? ButtonStyle.Secondary : ButtonStyle.Danger, desativado: !eu && c.bloqueou.length > 0 }),
      botao({ id: "cel:chat", rotulo: "Conversas", emoji: "↩️" }),
      inicio(),
    ),
  ], { anexos: a.lista, efemera: true, modulo: "celular" });
}

const campoDaMensagem = () => new LabelBuilder().setLabel("Mensagem")
  .setTextInputComponent(new TextInputBuilder().setCustomId("texto").setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(MAX_MENSAGEM));

/** Um envio a cada 2 s por pessoa (anti-spam). */
const ultimoEnvio = new Map<string, number>();
function rapidoDemais(u: string): boolean {
  const agora = Date.now();
  if (agora - (ultimoEnvio.get(u) ?? 0) < 2000) return true;
  ultimoEnvio.set(u, agora);
  return false;
}

// ---------------- MidaraMatch ----------------

async function telaMatch(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const app = appPorId("match")!;
  zerarAvisos(u, "match");
  const p = MATCH.pegar(u);
  if (!p) {
    return cartao(cor, [
      await cabecaDoApp(a, app, "Conhecer gente nova, com calma"),
      recado ? aviso(recado.tipo, recado.frase) : null,
      divisoria(),
      texto([
        "💘 Crie um perfil com uma bio do seu personagem e veja o perfil de quem também entrou.",
        "💗 **Curtir** ou ✖️ **passar**: ninguém fica sabendo de quem passou.",
        "💞 Só vira **match** quando os **dois** curtem: aí abre uma conversa no MidaraChat.",
        "-# Um app de RP: tudo com o consentimento dos dois jogadores.",
      ].join("\n")),
      linha(botao({ id: "cel:match:bio", rotulo: "Criar meu perfil", emoji: "✏️", estilo: ButtonStyle.Primary }), inicio()),
    ], { anexos: a.lista, efemera: true, modulo: "celular" });
  }
  const matches = matchesDe(u);
  return cartao(cor, [
    await cabecaDoApp(a, app, p.ativo ? "Seu perfil está aparecendo" : "Seu perfil está pausado", `-# 💞 **${matches.length}** match(es)`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(`**Sua bio**\n${p.bio || "-# (vazia)"}`),
    divisoria(),
    matches.length ? menu("cel:match:abrir", "💞 Conversar com um match", matches.slice(0, 25).map((x) => ({ valor: x, rotulo: nomeDe(x), emoji: "💞" }))) : null,
    linha(
      botao({ id: "cel:match:ver", rotulo: "Ver perfis", emoji: "💘", estilo: ButtonStyle.Primary, desativado: !p.ativo }),
      botao({ id: "cel:match:bio", rotulo: "Editar bio", emoji: "✏️" }),
      botao({ id: "cel:match:pausa", rotulo: p.ativo ? "Pausar perfil" : "Voltar a aparecer", emoji: p.ativo ? "⏸️" : "▶️" }),
      inicio(),
    ),
  ], { anexos: a.lista, efemera: true, modulo: "celular" });
}

async function telaPerfilDoMatch(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const outro = proximoPerfil(u);
  if (!outro) return telaMatch(u, cor, recado ?? { tipo: "info", frase: "Ninguém novo por aqui agora. Volte mais tarde!" });
  const a = anexos();
  const f = FICHAS.pegar(outro)!;
  const raca = racaPorChave(f.raca);
  return cartao(cor, [
    tituloComIcone(await retratoDe(a, outro, "💘"), "💘", f.nome, `${f.idade} anos ・ ${raca?.emoji ?? ""} ${raca?.nome ?? ""} ・ ${nomeDaCidade(f.cidade)}`, "coracao"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(MATCH.pegar(outro)?.bio || "-# (sem bio)"),
    divisoria(),
    linha(
      botao({ id: `cel:match:sim:${outro}`, rotulo: "Curtir", emoji: "💗", estilo: ButtonStyle.Success }),
      botao({ id: `cel:match:nao:${outro}`, rotulo: "Passar", emoji: "✖️" }),
      botao({ id: "cel:match", rotulo: "Voltar", emoji: "↩️" }),
    ),
  ], { anexos: a.lista, efemera: true, modulo: "celular" });
}

// ---------------- Abrir um app ----------------

async function abrirApp(u: string, cor: number, app: App, guild: Guild | null): Promise<Payload> {
  switch (app.id) {
    case "pay": return comInicio(await telaBanco(u));
    case "jobs": return comInicio(await telaDoTrabalho(u, cor));
    case "market": return comInicio(await telaMarket(u));
    case "map": return telaMapa(u, cor);
    case "news": return telaNews(u, cor, 0);
    case "gram": return telaGram(u, cor, 0, guild?.id ?? "");
    case "chat": return telaChat(u, cor);
    case "match": return telaMatch(u, cor);
  }
}

// ---------------- Cliques ----------------

/** Trata `cel:*` e `celform:*`. Devolve true se era nosso. */
export async function tratarCelular(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("cel:") && !id.startsWith("celform:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu() || i.isModalSubmit())) return false;
  const u = i.user.id;
  const erro = (frase: string) => i.reply(cartao("aviso", [aviso("info", frase)], { efemera: true, modulo: "celular" }));
  if (!FICHAS.pegar(u)) return void (await erro("Você ainda não tem ficha aprovada.")), true;
  if (!tierDe(u)) return void (await erro("Você não tem celular. Compre um no balcão do 🛍️ Shopping Hoshizora.")), true;
  const partes = id.split(":");
  const [prefixo, a1 = "", a2 = "", a3 = ""] = partes;

  // Formulários abrem sem adiar a resposta.
  if (prefixo === "cel" && i.isButton()) {
    if (a1 === "gram" && a2 === "publicar") return void (await i.showModal(formularioDoGram())), true;
    if (a1 === "gram" && a2 === "comentar") {
      return void (await i.showModal(new ModalBuilder().setCustomId(`celform:comentar:${a3}`).setTitle("Comentar").addLabelComponents(
        new LabelBuilder().setLabel("Comentário").setTextInputComponent(new TextInputBuilder().setCustomId("texto").setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(MAX_COMENTARIO)),
      ))), true;
    }
    if (a1 === "chat" && a2 === "nova") {
      return void (await i.showModal(new ModalBuilder().setCustomId("celform:nova").setTitle("Nova conversa").addLabelComponents(
        new LabelBuilder().setLabel("Para quem").setUserSelectMenuComponent(new UserSelectMenuBuilder().setCustomId("para").setMinValues(1).setMaxValues(1)),
        campoDaMensagem(),
      ))), true;
    }
    if (a1 === "chat" && a2 === "resp") return void (await i.showModal(new ModalBuilder().setCustomId(`celform:resp:${a3}`).setTitle("Responder").addLabelComponents(campoDaMensagem()))), true;
    if (a1 === "match" && a2 === "bio") {
      return void (await i.showModal(new ModalBuilder().setCustomId("celform:bio").setTitle("Bio do MidaraMatch").addLabelComponents(
        new LabelBuilder().setLabel("Sua bio").setDescription("Como seu personagem se apresenta (sem dados reais)").setTextInputComponent(
          new TextInputBuilder().setCustomId("bio").setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(MAX_BIO).setValue(MATCH.pegar(u)?.bio ?? "").setMinLength(10)),
      ))), true;
    }
    if (a1 === "gram" && a2 === "ver") {
      const p = POSTS.pegar(a3);
      return void (await (p ? i.reply(await telaComentarios(a3, p)) : erro("Esse post não existe mais."))), true;
    }
    // Curtir: no próprio post do canal (público), atualiza a contagem.
    if (a1 === "gram" && a2 === "curtir") {
      const curtiu = alternarCurtida(a3, u);
      const p = POSTS.pegar(a3);
      if (curtiu === null || !p) return void (await erro("Esse post não existe mais.")), true;
      return void (await atualizarPost(i, a3, p)), true;
    }
  }
  if (prefixo === "celform" && a1 === "comentar" && i.isModalSubmit()) {
    const p = comentar(a2, u, i.fields.getTextInputValue("texto"));
    if (!p) return void (await erro("Esse post não existe mais.")), true;
    return void (await atualizarPost(i, a2, p)), true;
  }

  // O resto é dentro do celular (mensagem efêmera): edita a tela.
  await (i as MessageComponentInteraction | ModalSubmitInteraction).deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const mostrar = async (p: Payload) => void (await i.editReply(edicao(p)));
  const app = (x: string) => appPorId(x)!;
  const bloqueado = (x: string) => !podeUsar(u, app(x));
  if (prefixo === "celform") {
    if (!i.isModalSubmit()) return true;
    if (a1 === "gram") return void (await mostrar(await telaGram(u, cor, 0, i.guildId ?? "", await publicarNoGram(i, cor)))), true;
    if (a1 === "nova") {
      const alvo = i.fields.getSelectedUsers("para")?.first();
      if (rapidoDemais(u)) return void (await mostrar(await telaChat(u, cor, { tipo: "aviso", frase: "Calma! Espere um instante entre as mensagens." }))), true;
      const r = alvo ? mandarMensagem(u, alvo.id, i.fields.getTextInputValue("texto")) : ({ ok: false, erro: "Escolha alguém." } as const);
      return void (await mostrar(r.ok ? await telaConversa(u, cor, r.conversa) : await telaChat(u, cor, { tipo: "erro", frase: r.erro }))), true;
    }
    if (a1 === "resp") {
      const conv = de(a2);
      const c = CONVERSAS.pegar(conv);
      if (!c || !c.membros.includes(u)) return void (await mostrar(await telaChat(u, cor))), true;
      if (rapidoDemais(u)) return void (await mostrar(await telaConversa(u, cor, conv, { tipo: "aviso", frase: "Calma! Espere um instante entre as mensagens." }))), true;
      const r = mandarMensagem(u, outroDa(c, u), i.fields.getTextInputValue("texto"));
      return void (await mostrar(await telaConversa(u, cor, conv, r.ok ? undefined : { tipo: "erro", frase: r.erro }))), true;
    }
    if (a1 === "bio") {
      salvarBio(u, i.fields.getTextInputValue("bio"));
      return void (await mostrar(await telaMatch(u, cor, { tipo: "sucesso", frase: "Bio salva!" }))), true;
    }
    return true;
  }

  if (a1 === "inicio") return void (await mostrar(await telaInicial(u, cor))), true;
  if (a1 === "app" && i.isStringSelectMenu()) {
    const escolhido = appPorId(i.values[0]);
    if (!escolhido) return true;
    if (!podeUsar(u, escolhido)) return void (await mostrar(await telaInicial(u, cor, { tipo: "bloqueio", frase: `O ${escolhido.nome} pede ${TIERS[escolhido.tier].toLowerCase()} ou melhor.` }))), true;
    return void (await mostrar(await abrirApp(u, cor, escolhido, i.guild))), true;
  }
  if (a1 === "map") return void (await mostrar(await telaMapa(u, cor, i.isStringSelectMenu() ? i.values[0] : undefined))), true;
  if (a1 === "news") return void (await mostrar(await telaNews(u, cor, Number(a2) || 0))), true;
  if (a1 === "gram") return void (await mostrar(await telaGram(u, cor, Number(a3) || 0, i.guildId ?? ""))), true;
  if (a1 === "chat") {
    if (a2 === "abrir" && i.isStringSelectMenu()) return void (await mostrar(await telaConversa(u, cor, de(i.values[0] ?? "")))), true;
    if (a2 === "c") return void (await mostrar(await telaConversa(u, cor, de(a3)))), true;
    if (a2 === "bloq") {
      const ficou = alternarBloqueio(de(a3), u);
      return void (await mostrar(await telaConversa(u, cor, de(a3), { tipo: "info", frase: ficou ? "Conversa bloqueada: ninguém manda mensagem nela." : "Conversa desbloqueada." }))), true;
    }
    return void (await mostrar(await telaChat(u, cor))), true;
  }
  if (a1 === "match") {
    if (bloqueado("match")) return void (await mostrar(await telaInicial(u, cor))), true;
    if (a2 === "abrir" && i.isStringSelectMenu()) return void (await mostrar(await telaConversa(u, cor, idDaConversa(u, i.values[0] ?? "")))), true;
    if (a2 === "ver") return void (await mostrar(await telaPerfilDoMatch(u, cor))), true;
    if (a2 === "pausa") {
      const p = MATCH.pegar(u);
      if (p) MATCH.gravar(u, { ...p, ativo: !p.ativo });
      return void (await mostrar(await telaMatch(u, cor))), true;
    }
    if (a2 === "sim" || a2 === "nao") {
      const r = decidir(u, a3, a2 === "sim");
      return void (await mostrar(await telaPerfilDoMatch(u, cor, r.match ? { tipo: "sucesso", frase: `💞 É um match com **${nomeDe(a3)}**! A conversa já está no MidaraChat.` } : undefined))), true;
    }
    return void (await mostrar(await telaMatch(u, cor))), true;
  }
  return true;
}

