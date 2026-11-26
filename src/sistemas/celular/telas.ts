// Telas do CELULAR (/celular) e dos apps. Regras e dados em dados.ts.
//
// Visual (pedido do dono, 25/11/2026, "misto"): Gram, Map, Match e News são TELAS DE CELULAR em imagem
// (src/ui/apps-imagem.ts); Chat, Pay, Jobs e Market seguem em container com o esqueleto padrão (barra do
// app no topo e 🏠 Início embaixo).
//
// IDs: cel:inicio | cel:app (menu dos apps) | cel:map (menu de cidades) | cel:news:<página> | cel:news:escrever (jornalista)
//      cel:anuncio (classificados) | cel:anuncio:novo | cel:anuncio:fim (menu) | cel:anuncio:quero:<anúncio> (no canal)
//      cel:gram:<feed:<página>|publicar|curtir:<post>|comentar:<post>|ver:<post>|apagar:<post>|apagarok:<post>> | cel:gram:apagarmenu (menu)
//      cel:chat | cel:chat:abrir (menu) | cel:chat:c:<conversa> | cel:chat:nova | cel:chat:resp:<conversa> | cel:chat:bloq:<conversa>
//      cel:chat:agenda | cel:chat:add | cel:chat:tirar (menu)
//      cel:match | cel:match:<ver|bio|pausa> | cel:match:<sim|nao>:<pessoa> | cel:match:abrir (menu dos matches)
//      formulários celform:<gram|comentar:<post>|nova|resp:<conversa>|bio|noticia|anuncio>
// A conversa "a:b" vai nos IDs como "a-b" (o ":" separa as partes do ID).

import {
  AttachmentBuilder, ButtonStyle, PermissionFlagsBits, FileUploadBuilder, LabelBuilder, MessageFlags, ModalBuilder, TextInputBuilder, TextInputStyle, StringSelectMenuBuilder,
  type ContainerBuilder, type Guild, type GuildMember, type Interaction, type MessageComponentInteraction, type ModalSubmitInteraction,
} from "discord.js";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { CIDADES, ESCOLAS } from "../../data/cidades.ts";
import { EMPRESAS } from "../../data/empresas.ts";
import { lerEstado } from "../../data/estado.ts";
import { lojaDa } from "../../data/lojas.ts";
import { racaPorChave } from "../../data/racas.ts";
import { aviso, botao, cartao, divisoria, edicao, imagem, linha, menu, texto, tituloComIcone, type Payload, type TipoAviso } from "../../ui/container.ts";
import { desenharTelaInicial } from "../../ui/celular-imagem.ts";
import { desenharGram, desenharMapa, desenharMatch, desenharNews } from "../../ui/apps-imagem.ts";
import { anexos } from "../../ui/icone.ts";
import { telaBanco } from "../banco.ts";
import { telaHome } from "../moradia-telas.ts";
import { telaApp as telaMarket } from "../compras.ts";
import { corDoUsuario } from "../cor-pessoal.ts";
import { ehEquipe } from "../equipe.ts";
import { FICHAS, caminhoDaImagem } from "../ficha/dados.ts";
import { ienes, retratoDe } from "../mochila.ts";
import { telaDoTrabalho } from "../trabalho.ts";
import { MINIMO_DO_TURNO, empregoDe, trabalhaEm } from "../empregos.ts";
import { localDe, ondeEsta, veiculosDe } from "../viagem.ts";
import { botaoDoVeiculo } from "../viagem-telas.ts";
import { hojeEmBrasilia } from "../aniversarios.ts";
import { necessidadesDe, textoDasNecessidades } from "../necessidades.ts";
import { saldoDe } from "../economia.ts";
import {
  ANUNCIOS, APPS, CONVERSAS, MATCH, MAX_ANUNCIOS_ATIVOS, MAX_BIO, MAX_COMENTARIO, MAX_LEGENDA, MAX_MENSAGEM, NOTICIAS, POSTS, TIERS, alternarBloqueio,
  alternarCurtida, anunciosAtivos, anunciosDe, appPorId, comentar, conversasDe, decidir, lerConversa, mandarMensagem, marcarNewsLido, matchesDe, nomeDe,
  noticiasRecentes, noticiasSemPost, notificacoes, MAX_CONTATOS, TIER_DA_FOTO_NO_JORNAL, maxAnuncios, maxContatos, maxLegenda, adicionarPorNumero, contatosDe, numeroDe, salvarContato, temContato, tirarContato, outroDa, podeUsar, postsRecentes, proximoPerfil, publicarNoticia, salvarBio, tierDe, zerarAvisos,
  idDaConversa, type Anuncio, type App, type Noticia, type Post,
} from "./dados.ts";

/** Miniaturas das fotos do Gram (para a grade do app): dados/gram/<post>.png. */
const PASTA_GRAM = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "dados", "gram");
const miniatura = (post: string) => {
  const f = path.join(PASTA_GRAM, `${post}.png`);
  return existsSync(f) ? f : null;
};
const telaPng = (png: Buffer) => [new AttachmentBuilder(png, { name: "app.png" })];

/** Fotos das matérias do MidaraNews: dados/news/<notícia>.<ext>. */
const PASTA_NEWS = path.resolve(PASTA_GRAM, "..", "news");
/** A foto da matéria como anexo + componente (null se não tem ou o arquivo sumiu). */
function fotoDaNoticia(n: Noticia) {
  const f = n.foto && path.join(PASTA_NEWS, n.foto);
  if (!f || !existsSync(f)) return null;
  const nome = `materia${path.extname(f)}`;
  return { arquivo: new AttachmentBuilder(f, { name: nome }), componente: imagem(`attachment://${nome}`, n.titulo) };
}

/** Baixa a imagem de um formulário (até 8 MB). */
async function baixarImagem(arquivo: { url: string; size: number; name: string; contentType: string | null } | undefined): Promise<{ erro: string } | { dados: Buffer; ext: string }> {
  if (!arquivo || !arquivo.contentType?.startsWith("image/")) return { erro: "Mande uma imagem (PNG, JPG, GIF ou WEBP)." };
  if (arquivo.size > 8 * 1024 * 1024) return { erro: "A imagem passa de 8 MB." };
  const resp = await fetch(arquivo.url).catch(() => null);
  if (!resp?.ok) return { erro: "Não consegui baixar a imagem. Tente de novo." };
  const ext = (arquivo.name.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
  return { dados: Buffer.from(await resp.arrayBuffer()), ext };
}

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
  const carteira = saldoDe(`carteira:${u}`);
  const conta = saldoDe(`banco:${u}`);
  const turno = textoDoTurno(u);
  const avisos = ([["chat", "💬", "mensagem(ns)"], ["news", "📰", "notícia(s)"], ["gram", "📸", "no Gram"], ["match", "💘", "match(es)"]] as const)
    .filter(([id]) => notif[id]).map(([id, e, t]) => `${e} ${notif[id]} ${t}`);
  const total = Object.values(notif).reduce((s2, n) => s2 + (n ?? 0), 0);
  const png = await desenharTelaInicial({
    nome: nomeDe(u), cor, hora, data, modelo: TIERS[tier], tier: tier as 1 | 2 | 3 | 4,
    widget: [`Carteira ${ienes(carteira)} ・ Conta ${ienes(conta)}`, turno.replace(/^\S+ /, "").replace(/\*\*/g, ""), total ? `${total} notificação(ões) nova(s)` : "Nada novo por aqui"],
    apps: APPS.map((a) => ({ emoji: a.emoji, nome: a.nome, contador: notif[a.id] ?? 0, bloqueado: !podeUsar(u, a) })),
  });
  // Os widgets mudam com o celular (pedido do dono): o básico mostra o essencial, o top mostra tudo.
  const rede = ["", "📶 MidaraNet 3G", "📶 MidaraNet 4G", "📶 MidaraNet 4G+", "📶 MidaraNet 5G"][tier];
  const widgets = [
    `${["", "📱", "☎️", "📲", "📳"][tier]} **${TIERS[tier]}** ・ ${rede} ・ 🕐 ${hora}`,
    ondeEsta(u),
    `🔔 ${avisos.length ? avisos.join(" ・ ") : "Nada novo por aqui"}`,
    tier >= 3 ? `💴 Carteira **${ienes(carteira)}** ・ 🏦 Conta **${ienes(conta)}**` : `💴 Carteira **${ienes(carteira)}**`,
    tier >= 2 ? turno : null,
  ].filter(Boolean).join("\n");
  return cartao(cor, [
    imagem("attachment://celular.png", `Celular de ${nomeDe(u)}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto(widgets),
    tier >= 4 ? texto(textoDasNecessidades(necessidadesDe(u))) : null,
    tier < 3 ? texto(`-# ${tier === 1 ? "📵 O Market e o Match pedem um celular melhor (Shopping Hoshizora)." : "📵 O Match é do celular top de linha (Shopping Hoshizora)."}`) : null,
    menu("cel:app", "📲 Abrir um app", APPS.map((a) => ({
      valor: a.id, rotulo: a.nome, emoji: a.emoji,
      descricao: (podeUsar(u, a) ? `${a.resumo}${notif[a.id] ? ` ・ ${notif[a.id]} nova(s)` : ""}` : `🔒 Precisa de ${TIERS[a.tier].toLowerCase()} ou melhor`).slice(0, 100),
    }))),
  ], { anexos: [new AttachmentBuilder(png, { name: "celular.png" })], efemera: true });
}

/** Como está o trabalho hoje (o widget da tela inicial). */
function textoDoTurno(u: string): string {
  const emp = empregoDe(u);
  if (!emp) return "💼 Sem emprego ・ vagas no MidaraJobs";
  if (emp.turno) return `💼 Turno aberto: **${emp.turno.caracteres}/${MINIMO_DO_TURNO}** caracteres de RP`;
  return emp.diaDoTurno === hojeEmBrasilia().chave ? "💼 Turno de hoje feito ✓" : "💼 Pode bater o ponto hoje";
}

/** Cabeçalho comum dos apps: ícone grande, nome do app e uma linha. */
async function cabecaDoApp(a: ReturnType<typeof anexos>, app: App, sub: string, extra?: string) {
  return tituloComIcone(await a.icone(app.emoji), app.emoji, app.nome, sub, "brilho", extra);
}

/** Barra do app (esqueleto padrão dos apps em container): o app, a hora e as notificações. */
function barraDoApp(u: string, app: App) {
  const total = Object.values(notificacoes(u)).reduce((s, n) => s + (n ?? 0), 0);
  return texto(`📱 **${app.nome}** ・ 🕐 ${fmtData().hora} ・ 🔔 ${total ? `${total} nova(s)` : "nada novo"}`);
}

/** Tela de um sistema que já existia (banco, trabalho, lojas) dentro do celular: barra do app em cima e 🏠 embaixo. */
function noCelular(p: Payload, u: string, app: App): Payload {
  const c = p.components[0] as ContainerBuilder;
  c.components.unshift(barraDoApp(u, app));
  c.addActionRowComponents(linha(inicio()));
  return p;
}

// ---------------- MidaraMap (imagem) ----------------

const REGIOES = [...CIDADES, ...ESCOLAS];
const nomeDaCidade = (chave: string | undefined) => REGIOES.find((x) => x.chave === chave)?.nome ?? chave ?? "";

async function telaMapa(u: string, cor: number, membro: GuildMember | null, chave?: string): Promise<Payload> {
  const r = REGIOES.find((x) => x.chave === chave);
  const canais = lerEstado().canais;
  // Só marca (#canal) o lugar que a pessoa enxerga; o resto vai pelo nome, para não aparecer "canal trancado".
  const ve = (id: string | undefined) => !!id && !!membro?.guild.channels.cache.get(id)?.permissionsFor(membro)?.has(PermissionFlagsBits.ViewChannel);
  const linhas = r?.lugares.map((l) => {
    const k = `${r.chave}_${l.slug}`;
    const e = EMPRESAS.find((x) => x.canal === k);
    const marca = e ? ` ・ ${lojaDa(e.id) ? "🛒" : "🏢"} ${e.nome}` : "";
    return `${l.emoji} ${ve(canais[k]) ? `<#${canais[k]}>` : `**${l.titulo}**`}${marca}`;
  }) ?? [];
  // Escola aparece no mapa pela cidade onde fica.
  // Sem cidade escolhida, o mapa marca onde o personagem está.
  const pino = r && "local" in r ? CIDADES.find((c) => c.nome === r.local)?.chave ?? null : (r?.chave ?? (localDe(u).viagem ? null : localDe(u).cidade));
  const png = await desenharMapa(cor, fmtData().hora, CIDADES.map((c) => ({ chave: c.chave, nome: c.nome })), pino,
    r ? `${r.nome} ・ ${r.lugares.length} lugares` : `${CIDADES.length} cidades e ${ESCOLAS.length} escolas`);
  return cartao(cor, [
    imagem("attachment://app.png", "MidaraMap"),
    texto(r ? `**${r.nome}** ・ ${r.jp}\n${linhas.join("\n")}` : `${ondeEsta(u)}\nEscolha uma cidade ou escola: aparecem os lugares, as 🛒 lojas e as 🏢 empresas de cada uma.\n-# Viajar: 🎫 bilheteria das estações, ou 🚗 com o seu veículo.`),
    menu("cel:map", "🗺️ Escolha a cidade", REGIOES.map((x) => ({ valor: x.chave, rotulo: x.nome, padrao: x.chave === chave }))),
    linha(...(veiculosDe(u).length ? [botaoDoVeiculo()] : []), inicio()),
  ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
}

// ---------------- MidaraNews (imagem) ----------------

/** Quem pode escrever no jornal: quem trabalha no 📰 Midara Shimbun (jornalista é emprego, pedido do dono) ou a equipe. */
export const podeEscrever = (u: string, m: GuildMember | null) => trabalhaEm(u, "jornal") || (!!m && ehEquipe(m));
const SO_JORNALISTA = "Só quem trabalha no 📰 Midara Shimbun escreve no jornal: as vagas estão no 💼 MidaraJobs.";
const assinatura = (n: Noticia) => (n.tipo === "jornal" ? `Por ${nomeDe(n.autor ?? "")} (Jornal)` : n.tipo === "equipe" ? "Equipe Midara" : "Automática");
const quando = (ms: number) => new Date(ms).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

async function telaNews(u: string, cor: number, pagina: number, escreve: boolean, recado?: Recado): Promise<Payload> {
  const todas = noticiasRecentes();
  const p = Math.min(Math.max(0, pagina), Math.max(0, todas.length - 1));
  marcarNewsLido(u);
  const n = todas[p]?.[1] ?? null;
  const foto = n && fotoDaNoticia(n);
  const png = await desenharNews(cor, fmtData().hora, n && { titulo: n.titulo, texto: n.texto, assinatura: assinatura(n), quando: quando(n.em) },
    todas.slice(p + 1, p + 4).map(([, x]) => x.titulo), todas.length ? `${p + 1}/${todas.length}` : "vazio");
  return cartao(cor, [
    imagem("attachment://app.png", "MidaraNews"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    n ? texto(`### ${n.titulo}\n${n.texto}\n-# ${assinatura(n)} ・ <t:${Math.floor(n.em / 1000)}:R>`) : texto("-# Nenhuma notícia ainda."),
    foto?.componente ?? null,
    linha(
      botao({ id: `cel:news:${p - 1}`, rotulo: "Mais nova", emoji: "◀️", desativado: p === 0 }),
      botao({ id: `cel:news:${p + 1}`, rotulo: "Mais antiga", emoji: "▶️", desativado: p >= todas.length - 1 }),
      ...(escreve ? [botao({ id: "cel:news:escrever", rotulo: "Escrever matéria", emoji: "🖋️", estilo: ButtonStyle.Primary })] : []),
      inicio(),
    ),
  ], { anexos: [...telaPng(png), ...(foto ? [foto.arquivo] : [])], efemera: true, modulo: "celular" });
}

/** A notícia no canal 📰・midaranews. */
export async function cartaoDaNoticia(n: Noticia): Promise<Payload> {
  const a = anexos();
  const url = n.tipo === "jornal" && n.autor ? await retratoDe(a, n.autor, "🖋️", "autor") : await a.icone(n.tipo === "equipe" ? "📣" : "📰");
  return cartao("personagens", [
    tituloComIcone(url, "📰", n.titulo, `${assinatura(n)} ・ <t:${Math.floor(n.em / 1000)}:f>`, "brilho"),
    texto(n.texto),
    fotoDaNoticia(n)?.componente ?? null,
  ], { anexos: [...a.lista, ...(fotoDaNoticia(n) ? [fotoDaNoticia(n)!.arquivo] : [])], modulo: "social" });
}

/** Posta no canal as notícias que ainda não foram (as do jornal, da equipe e as automáticas). */
export async function postarNoticiasPendentes(guild: Guild): Promise<number> {
  const canalId = lerEstado().canais.midaranews;
  const canal = canalId ? await guild.channels.fetch(canalId).catch(() => null) : null;
  if (!canal?.isTextBased()) return 0;
  let n = 0;
  for (const [id, noticia] of noticiasSemPost()) {
    const msg = await canal.send(await cartaoDaNoticia(noticia));
    NOTICIAS.gravar(id, { ...noticia, canal: canal.id, mensagem: msg.id });
    n++;
  }
  return n;
}

// ---------------- MidaraGram (imagem) ----------------

export const linkDaMensagem = (guild: string, canal: string, msg: string) => `https://discord.com/channels/${guild}/${canal}/${msg}`;
const GRAM_POR_PAGINA = 5;

async function telaGram(u: string, cor: number, pagina: number, guild: string, recado?: Recado): Promise<Payload> {
  zerarAvisos(u, "gram");
  const todos = postsRecentes();
  const meus = todos.filter(([, p]) => p.autor === u);
  const curtidas = meus.reduce((s, [, p]) => s + p.curtidas.length, 0);
  const paginas = Math.max(1, Math.ceil(todos.length / GRAM_POR_PAGINA));
  const pg = Math.min(Math.max(0, pagina), paginas - 1);
  const f = FICHAS.pegar(u);
  const png = await desenharGram(cor, fmtData().hora,
    { nome: nomeDe(u), foto: caminhoDaImagem(f?.aparencia), emoji: racaPorChave(f?.raca)?.emoji ?? "📸", posts: meus.length, curtidas },
    todos.slice(0, 12).map(([id, p]) => ({ arquivo: miniatura(id), curtidas: p.curtidas.length })));
  const feed = todos.slice(pg * GRAM_POR_PAGINA, (pg + 1) * GRAM_POR_PAGINA).map(([, p]) =>
    `📸 **${nomeDe(p.autor)}** ・ ❤️ ${p.curtidas.length} ・ 💬 ${p.comentarios.length} ・ [ver](${linkDaMensagem(guild, p.canal, p.mensagem)})\n-# ${p.legenda.slice(0, 90) || "(sem legenda)"}`);
  return cartao(cor, [
    imagem("attachment://app.png", "MidaraGram"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto(feed.length ? feed.join("\n") : "-# Ninguém postou ainda. Seja o primeiro!"),
    meus.length ? menu("cel:gram:apagarmenu", "🗑️ Apagar uma postagem sua", meus.slice(0, 25).map(([id, p]) => ({
      valor: id, rotulo: (p.legenda || "(sem legenda)").slice(0, 80), emoji: "📸",
      descricao: `❤️ ${p.curtidas.length} ・ 💬 ${p.comentarios.length} ・ ${new Date(p.em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}`,
    }))) : null,
    linha(
      botao({ id: "cel:gram:publicar", rotulo: "Publicar", emoji: "📸", estilo: ButtonStyle.Primary }),
      botao({ id: `cel:gram:feed:${pg - 1}`, rotulo: "Mais novos", emoji: "◀️", desativado: pg === 0 }),
      botao({ id: `cel:gram:feed:${pg + 1}`, rotulo: "Mais antigos", emoji: "▶️", desativado: pg >= paginas - 1 }),
      inicio(),
    ),
  ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
}

/** Apaga um post do MidaraGram: a mensagem do canal, o registro e a miniatura do app. Devolve o post (ou null). */
export async function apagarPostDoGram(guild: Guild | null, id: string): Promise<Post | null> {
  const p = POSTS.pegar(id);
  if (!p) return null;
  const canal = guild ? await guild.channels.fetch(p.canal).catch(() => null) : null;
  if (canal?.isTextBased()) await canal.messages.delete(p.mensagem).catch(() => {});
  POSTS.apagar(id);
  rmSync(path.join(PASTA_GRAM, `${id}.png`), { force: true });
  return p;
}

async function telaApagarPost(id: string, p: Post, cor: number): Promise<Payload> {
  return cartao(cor, [
    texto(`## 🗑️ Apagar esta postagem?\n-# ❤️ ${p.curtidas.length} curtida(s) ・ 💬 ${p.comentarios.length} comentário(s)`),
    texto(`> ${(p.legenda || "(sem legenda)").slice(0, 300).split("\n").join("\n> ")}`),
    aviso("aviso", "Some do canal e do app, com as curtidas e os comentários. Não dá para desfazer."),
    linha(
      botao({ id: `cel:gram:apagarok:${id}`, rotulo: "Apagar", emoji: "🗑️", estilo: ButtonStyle.Danger }),
      botao({ id: "cel:gram:feed:0", rotulo: "Cancelar", emoji: "↩️" }),
    ),
  ], { efemera: true, modulo: "celular" });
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
      botao({ id: `cel:gram:apagar:${id}`, rotulo: "Apagar", emoji: "🗑️", estilo: ButtonStyle.Danger }),
    ),
  ], { anexos: a.lista });
}

function formularioDoGram(max: number): ModalBuilder {
  return new ModalBuilder().setCustomId("celform:gram").setTitle("Publicar no MidaraGram").addLabelComponents(
    new LabelBuilder().setLabel("Foto").setDescription("Uma imagem do seu personagem (até 8 MB)")
      .setFileUploadComponent(new FileUploadBuilder().setCustomId("foto").setRequired(true).setMinValues(1).setMaxValues(1)),
    new LabelBuilder().setLabel("Legenda").setDescription(`Até ${max} caracteres (o celular manda)`).setTextInputComponent(new TextInputBuilder().setCustomId("legenda").setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(max)),
  );
}

async function publicarNoGram(i: ModalSubmitInteraction, cor: number): Promise<Recado> {
  if (!i.guild) return { tipo: "erro", frase: "Só dentro do servidor." };
  const canalId = lerEstado().canais.midaragram;
  const canal = canalId ? await i.guild.channels.fetch(canalId).catch(() => null) : null;
  if (!canal?.isTextBased()) return { tipo: "erro", frase: "O canal do MidaraGram ainda não existe. Avise a equipe." };
  const baixada = await baixarImagem(i.fields.getUploadedFiles("foto")?.first());
  if ("erro" in baixada) return { tipo: "erro", frase: baixada.erro };
  const nomeDaFoto = `foto.${baixada.ext}`;
  const id = `${Date.now().toString(36)}${i.user.id.slice(-4)}`;
  const post: Post = { autor: i.user.id, legenda: i.fields.getTextInputValue("legenda").trim().slice(0, maxLegenda(i.user.id) || MAX_LEGENDA), foto: nomeDaFoto, canal: canal.id, mensagem: "", curtidas: [], comentarios: [], em: Date.now() };
  const payload = await cartaoDoPost(id, post, cor);
  const foto = baixada.dados;
  const msg = await canal.send({ ...payload, files: [...(payload.files ?? []), new AttachmentBuilder(foto, { name: nomeDaFoto })] });
  POSTS.gravar(id, { ...post, mensagem: msg.id });
  // Miniatura para a grade do app (falhar aqui não desfaz o post).
  await sharp(foto, { animated: false }).resize(300, 300, { fit: "cover" }).png().toBuffer()
    .then((b) => { mkdirSync(PASTA_GRAM, { recursive: true }); writeFileSync(path.join(PASTA_GRAM, `${id}.png`), b); })
    .catch((e) => console.error("Miniatura do Gram:", e));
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
    barraDoApp(u, app),
    await cabecaDoApp(a, app, "Suas conversas", `📞 Seu número: **${numeroDe(u)}**\n-# Só vocês dois veem a conversa. Para falar com alguém pela primeira vez, salve o número dela nos 📇 Contatos.`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(linhas.join("\n") || "-# Nenhuma conversa ainda: comece uma!"),
    divisoria(),
    lista.length ? menu("cel:chat:abrir", "💬 Abrir conversa", lista.map(([id, c]) => ({ valor: para(id), rotulo: nomeDe(outroDa(c, u)), emoji: c.total - (c.lida[u] ?? 0) > 0 ? "🔴" : "💬" }))) : null,
    linha(
      botao({ id: "cel:chat:nova", rotulo: "Nova conversa", emoji: "✉️", estilo: ButtonStyle.Primary, desativado: !contatosDe(u).length }),
      botao({ id: "cel:chat:agenda", rotulo: `Contatos (${contatosDe(u).length})`, emoji: "📇" }),
      inicio(),
    ),
  ], { anexos: a.lista, efemera: true, modulo: "celular" });
}

/** A agenda: nome e número de cada contato; salvar pelo número, tirar pelo menu. */
async function telaContatos(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const app = appPorId("chat")!;
  const lista = contatosDe(u);
  return cartao(cor, [
    barraDoApp(u, app),
    await cabecaDoApp(a, app, "📇 Contatos", `📞 Seu número: **${numeroDe(u)}**\n-# Passe o seu número em RP para quem quiser falar com você.`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(lista.map((c) => `📇 **${nomeDe(c)}** ・ ${numeroDe(c)}`).join("\n") || "-# Nenhum contato ainda: salve um número."),
    texto(`-# ${lista.length}/${maxContatos(u)} contatos (a agenda cresce com o celular: 5 / 15 / 25 / 50)`),
    divisoria(),
    lista.length ? menu("cel:chat:tirar", "🗑️ Tirar dos contatos", lista.map((c) => ({ valor: c, rotulo: nomeDe(c), descricao: numeroDe(c), emoji: "📇" }))) : null,
    linha(
      botao({ id: "cel:chat:add", rotulo: "Salvar número", emoji: "➕", estilo: ButtonStyle.Primary, desativado: lista.length >= maxContatos(u) }),
      botao({ id: "cel:chat", rotulo: "Conversas", emoji: "↩️" }),
      inicio(),
    ),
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
    barraDoApp(u, appPorId("chat")!),
    tituloComIcone(await retratoDe(a, outro, "💬"), "💬", nomeDe(outro), `MidaraChat ・ ${temContato(u, outro) ? "📇" : "📞"} ${numeroDe(outro)}`, "brilho", eu ? "-# 🚫 Você bloqueou esta conversa" : c.bloqueou.length ? "-# 🚫 Não dá para mandar mensagem aqui" : null),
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

// ---------------- MidaraMatch (imagem) ----------------

/** O perfil de alguém como cartão de imagem. */
function perfilNaTela(x: string) {
  const f = FICHAS.pegar(x)!;
  const raca = racaPorChave(f.raca);
  return { nome: f.nome, idade: f.idade, raca: raca?.nome ?? "", cidade: nomeDaCidade(f.cidade), bio: MATCH.pegar(x)?.bio ?? "", foto: caminhoDaImagem(f.aparencia), emoji: raca?.emoji ?? "💘" };
}

async function telaMatch(u: string, cor: number, recado?: Recado): Promise<Payload> {
  zerarAvisos(u, "match");
  const p = MATCH.pegar(u);
  if (!p) {
    const png = await desenharMatch(cor, fmtData().hora, null, "Crie seu perfil para conhecer gente nova, com calma");
    return cartao(cor, [
      imagem("attachment://app.png", "MidaraMatch"),
      recado ? aviso(recado.tipo, recado.frase) : null,
      texto([
        "💘 Crie um perfil com uma bio do seu personagem e veja o perfil de quem também entrou.",
        "💗 **Curtir** ou ✖️ **passar**: ninguém fica sabendo de quem passou.",
        "💞 Só vira **match** quando os **dois** curtem: aí abre uma conversa no MidaraChat.",
        "-# Um app de RP: tudo com o consentimento dos dois jogadores.",
      ].join("\n")),
      linha(botao({ id: "cel:match:bio", rotulo: "Criar meu perfil", emoji: "✏️", estilo: ButtonStyle.Primary }), inicio()),
    ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
  }
  const matches = matchesDe(u);
  const png = await desenharMatch(cor, fmtData().hora, perfilNaTela(u), `Seu perfil ・ ${p.ativo ? "aparecendo" : "pausado"} ・ ${matches.length} match(es)`);
  return cartao(cor, [
    imagem("attachment://app.png", "Seu perfil no MidaraMatch"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    matches.length ? menu("cel:match:abrir", "💞 Conversar com um match", matches.slice(0, 25).map((x) => ({ valor: x, rotulo: nomeDe(x), emoji: "💞" }))) : null,
    linha(
      botao({ id: "cel:match:ver", rotulo: "Ver perfis", emoji: "💘", estilo: ButtonStyle.Primary, desativado: !p.ativo }),
      botao({ id: "cel:match:bio", rotulo: "Editar bio", emoji: "✏️" }),
      botao({ id: "cel:match:pausa", rotulo: p.ativo ? "Pausar perfil" : "Voltar a aparecer", emoji: p.ativo ? "⏸️" : "▶️" }),
      inicio(),
    ),
  ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
}

async function telaPerfilDoMatch(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const outro = proximoPerfil(u);
  if (!outro) return telaMatch(u, cor, recado ?? { tipo: "info", frase: "Ninguém novo por aqui agora. Volte mais tarde!" });
  const png = await desenharMatch(cor, fmtData().hora, perfilNaTela(outro), "Curta ou passe");
  return cartao(cor, [
    imagem("attachment://app.png", `Perfil de ${nomeDe(outro)}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    linha(
      botao({ id: `cel:match:nao:${outro}`, rotulo: "Passar", emoji: "✖️" }),
      botao({ id: `cel:match:sim:${outro}`, rotulo: "Curtir", emoji: "💗", estilo: ButtonStyle.Success }),
      botao({ id: "cel:match", rotulo: "Meu perfil", emoji: "↩️" }),
    ),
  ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
}

// ---------------- MidaraMarket: classificados ----------------

/** O anúncio no canal 🛍️・midaramarket. */
export async function cartaoDoAnuncio(id: string, a: Anuncio): Promise<Payload> {
  const an = anexos();
  return cartao("personagens", [
    tituloComIcone(await retratoDe(an, a.autor, "🛍️", "autor"), "🛍️", a.titulo, `Por ${nomeDe(a.autor)} ・ <t:${Math.floor(a.em / 1000)}:R>`, "brilho"),
    texto(a.texto),
    texto(a.preco ? `💴 **${ienes(a.preco)}**` : "-# 💴 Preço a combinar"),
    a.ativo ? null : aviso("info", "Anúncio encerrado."),
    linha(botao({ id: `cel:anuncio:quero:${id}`, rotulo: "Tenho interesse", emoji: "💬", estilo: ButtonStyle.Primary, desativado: !a.ativo })),
  ], { anexos: an.lista, modulo: "colecao" });
}

async function telaAnuncios(u: string, cor: number, guild: string, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const app = appPorId("market")!;
  const meus = anunciosDe(u);
  const lista = anunciosAtivos().slice(0, 8).map(([, x]) =>
    `🛍️ **${x.titulo}** ・ ${nomeDe(x.autor)} ・ ${x.preco ? ienes(x.preco) : "a combinar"} ・ [ver](${linkDaMensagem(guild, x.canal, x.mensagem)})`);
  return cartao(cor, [
    barraDoApp(u, app),
    await cabecaDoApp(a, app, "Classificados da cidade", `-# Seus anúncios: **${meus.length}/${MAX_ANUNCIOS_ATIVOS}** ・ a troca é pelo /dar ou /trocar`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(lista.join("\n") || "-# Nenhum anúncio agora."),
    meus.length ? menu("cel:anuncio:fim", "🗑️ Encerrar um anúncio seu", meus.map(([id, x]) => ({ valor: id, rotulo: x.titulo.slice(0, 100), emoji: "🛍️" }))) : null,
    linha(
      botao({ id: "cel:anuncio:novo", rotulo: "Anunciar", emoji: "📢", estilo: ButtonStyle.Primary, desativado: meus.length >= maxAnuncios(u) }),
      botao({ id: "loja:app", rotulo: "Lojas", emoji: "🛒" }),
      inicio(),
    ),
  ], { anexos: a.lista, efemera: true, modulo: "celular" });
}

async function publicarAnuncio(i: ModalSubmitInteraction, u: string): Promise<Recado> {
  if (!i.guild) return { tipo: "erro", frase: "Só dentro do servidor." };
  if (anunciosDe(u).length >= maxAnuncios(u)) return { tipo: "erro", frase: `Seu celular deixa ${maxAnuncios(u)} anúncio(s) ao mesmo tempo (o top de linha, 3).` };
  const canalId = lerEstado().canais.midaramarket;
  const canal = canalId ? await i.guild.channels.fetch(canalId).catch(() => null) : null;
  if (!canal?.isTextBased()) return { tipo: "erro", frase: "O canal do MidaraMarket ainda não existe. Avise a equipe." };
  const precoTexto = i.fields.getTextInputValue("preco").replace(/\D/g, "");
  const preco = precoTexto ? Number(precoTexto) : null;
  const id = `${Date.now().toString(36)}${u.slice(-4)}`;
  const anuncio: Anuncio = { autor: u, titulo: i.fields.getTextInputValue("titulo").trim().slice(0, 80), texto: i.fields.getTextInputValue("texto").trim().slice(0, 500), preco: preco || null, ativo: true, canal: canal.id, mensagem: "", em: Date.now() };
  const msg = await canal.send(await cartaoDoAnuncio(id, anuncio));
  ANUNCIOS.gravar(id, { ...anuncio, mensagem: msg.id });
  return { tipo: "sucesso", frase: `Anúncio publicado! [Ver no canal](${linkDaMensagem(i.guild.id, canal.id, msg.id)})` };
}

/** Encerra o anúncio e atualiza o cartão no canal. */
export async function encerrarAnuncio(guild: Guild, id: string): Promise<Anuncio | null> {
  const a = ANUNCIOS.pegar(id);
  if (!a?.ativo) return null;
  const novo = ANUNCIOS.gravar(id, { ...a, ativo: false });
  const canal = await guild.channels.fetch(a.canal).catch(() => null);
  const msg = canal?.isTextBased() ? await canal.messages.fetch(a.mensagem).catch(() => null) : null;
  await msg?.edit(edicao(await cartaoDoAnuncio(id, novo))).catch(() => {});
  return novo;
}

// ---------------- Abrir um app ----------------

async function abrirApp(u: string, cor: number, app: App, guild: Guild | null, escreve: boolean): Promise<Payload> {
  switch (app.id) {
    case "pay": return telaBanco(u, undefined, cor);
    case "home": return telaHome(u, cor, guild);
    case "jobs": return noCelular(await telaDoTrabalho(u, cor), u, app);
    case "market": return noCelular(await telaMarket(u), u, app);
    case "map": return telaMapa(u, cor, guild?.members.cache.get(u) ?? null);
    case "news": return telaNews(u, cor, 0, escreve);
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
  if (id.startsWith("cel:gram:apagar:") && i.isButton()) {
    const post = id.slice("cel:gram:apagar:".length);
    const p = POSTS.pegar(post);
    if (!p) return void (await erro("Esse post não existe mais.")), true;
    if (p.autor !== u) return void (await erro("Só quem publicou apaga a postagem.")), true;
    return void (await i.reply(await telaApagarPost(post, p, await corDoUsuario(i.guild, u)))), true;
  }
  // Confirmação (do canal ou do app): vale mesmo sem celular agora; quem tem, volta para o MidaraGram.
  if (id.startsWith("cel:gram:apagarok:") && i.isButton()) {
    await i.deferUpdate();
    const post = id.slice("cel:gram:apagarok:".length);
    const ok = POSTS.pegar(post)?.autor === u ? await apagarPostDoGram(i.guild, post) : null;
    const recado: Recado = ok ? { tipo: "sucesso", frase: "Postagem apagada do canal e do app." } : { tipo: "erro", frase: "Essa postagem não é sua ou já foi apagada." };
    const tela = tierDe(u) >= (appPorId("gram")?.tier ?? 1) ? await telaGram(u, await corDoUsuario(i.guild, u), 0, i.guildId ?? "", recado) : cartao("aviso", [aviso(recado.tipo, recado.frase)], { efemera: true, modulo: "celular" });
    return void (await i.editReply(edicao(tela))), true;
  }
  if (!tierDe(u)) return void (await erro("Você não tem celular. Compre um no balcão do 🛍️ Shopping Hoshizora.")), true;
  const partes = id.split(":");
  const [prefixo, a1 = "", a2 = "", a3 = ""] = partes;

  // Formulários abrem sem adiar a resposta.
  if (prefixo === "cel" && i.isButton()) {
    if (a1 === "gram" && a2 === "publicar") return void (await i.showModal(formularioDoGram(maxLegenda(u) || MAX_LEGENDA))), true;
    if (a1 === "gram" && a2 === "comentar") {
      return void (await i.showModal(new ModalBuilder().setCustomId(`celform:comentar:${a3}`).setTitle("Comentar").addLabelComponents(
        new LabelBuilder().setLabel("Comentário").setTextInputComponent(new TextInputBuilder().setCustomId("texto").setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(MAX_COMENTARIO)),
      ))), true;
    }
    if (a1 === "chat" && a2 === "nova") {
      const lista = contatosDe(u);
      if (!lista.length) return void (await erro("Salve um número nos 📇 Contatos primeiro.")), true;
      return void (await i.showModal(new ModalBuilder().setCustomId("celform:nova").setTitle("Nova conversa").addLabelComponents(
        new LabelBuilder().setLabel("Para quem").setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId("para").setMinValues(1).setMaxValues(1)
          .addOptions(lista.map((c) => ({ label: nomeDe(c).slice(0, 100), value: c, description: numeroDe(c), emoji: "📇" })))),
        campoDaMensagem(),
      ))), true;
    }
    if (a1 === "chat" && a2 === "add") {
      return void (await i.showModal(new ModalBuilder().setCustomId("celform:contato").setTitle("Salvar contato").addLabelComponents(
        new LabelBuilder().setLabel("Número").setDescription("Ex.: 090-1234-5678").setTextInputComponent(
          new TextInputBuilder().setCustomId("numero").setStyle(TextInputStyle.Short).setRequired(true).setMinLength(11).setMaxLength(16).setPlaceholder("090-0000-0000")),
      ))), true;
    }
    if (a1 === "chat" && a2 === "resp") return void (await i.showModal(new ModalBuilder().setCustomId(`celform:resp:${a3}`).setTitle("Responder").addLabelComponents(campoDaMensagem()))), true;
    if (a1 === "match" && a2 === "bio") {
      return void (await i.showModal(new ModalBuilder().setCustomId("celform:bio").setTitle("Bio do MidaraMatch").addLabelComponents(
        new LabelBuilder().setLabel("Sua bio").setDescription("Como seu personagem se apresenta (sem dados reais)").setTextInputComponent(
          new TextInputBuilder().setCustomId("bio").setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(MAX_BIO).setValue(MATCH.pegar(u)?.bio ?? "").setMinLength(10)),
      ))), true;
    }
    if (a1 === "news" && a2 === "escrever") {
      if (!podeEscrever(u, i.inCachedGuild() ? i.member : null)) return void (await erro(SO_JORNALISTA)), true;
      return void (await i.showModal(new ModalBuilder().setCustomId("celform:noticia").setTitle("Matéria do MidaraNews").addLabelComponents(
        new LabelBuilder().setLabel("Manchete").setTextInputComponent(new TextInputBuilder().setCustomId("titulo").setStyle(TextInputStyle.Short).setRequired(true).setMinLength(5).setMaxLength(100)),
        new LabelBuilder().setLabel("Texto").setTextInputComponent(new TextInputBuilder().setCustomId("texto").setStyle(TextInputStyle.Paragraph).setRequired(true).setMinLength(20).setMaxLength(1000)),
        ...(tierDe(u) >= TIER_DA_FOTO_NO_JORNAL ? [new LabelBuilder().setLabel("Imagem (opcional)").setDescription("A foto da matéria (até 8 MB)")
          .setFileUploadComponent(new FileUploadBuilder().setCustomId("foto").setRequired(false).setMinValues(0).setMaxValues(1))] : []),
      ))), true;
    }
    if (a1 === "anuncio" && a2 === "novo") {
      return void (await i.showModal(new ModalBuilder().setCustomId("celform:anuncio").setTitle("Anunciar no MidaraMarket").addLabelComponents(
        new LabelBuilder().setLabel("Título").setTextInputComponent(new TextInputBuilder().setCustomId("titulo").setStyle(TextInputStyle.Short).setRequired(true).setMinLength(3).setMaxLength(80)),
        new LabelBuilder().setLabel("Descrição").setDescription("O que vende, compra ou oferece").setTextInputComponent(new TextInputBuilder().setCustomId("texto").setStyle(TextInputStyle.Paragraph).setRequired(true).setMinLength(10).setMaxLength(500)),
        new LabelBuilder().setLabel("Preço (M¥, opcional)").setTextInputComponent(new TextInputBuilder().setCustomId("preco").setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(12)),
      ))), true;
    }
    // "Tenho interesse": no anúncio do canal (público); abre a conversa com quem anunciou.
    if (a1 === "anuncio" && a2 === "quero") {
      const an = ANUNCIOS.pegar(a3);
      if (!an?.ativo) return void (await erro("Esse anúncio já foi encerrado.")), true;
      if (an.autor === u) return void (await erro("Esse anúncio é seu.")), true;
      salvarContato(u, an.autor);
      const r = mandarMensagem(u, an.autor, `Oi! Tenho interesse no seu anúncio "${an.titulo}" (MidaraMarket).`);
      return void (await i.reply(cartao("aviso", [aviso(r.ok ? "sucesso" : "erro", r.ok ? `Mensagem enviada para **${nomeDe(an.autor)}** no MidaraChat: /celular → 💬.` : r.erro)], { efemera: true, modulo: "celular" }))), true;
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
  const escreve = podeEscrever(u, i.inCachedGuild() ? i.member : null);
  if (prefixo === "celform") {
    if (!i.isModalSubmit()) return true;
    if (a1 === "gram") return void (await mostrar(await telaGram(u, cor, 0, i.guildId ?? "", await publicarNoGram(i, cor)))), true;
    if (a1 === "nova") {
      const alvo = i.fields.getStringSelectValues("para")[0];
      if (rapidoDemais(u)) return void (await mostrar(await telaChat(u, cor, { tipo: "aviso", frase: "Calma! Espere um instante entre as mensagens." }))), true;
      const r = alvo ? mandarMensagem(u, alvo, i.fields.getTextInputValue("texto")) : ({ ok: false, erro: "Escolha alguém." } as const);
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
    if (a1 === "contato") {
      const r = adicionarPorNumero(u, i.fields.getTextInputValue("numero"));
      return void (await mostrar(await telaContatos(u, cor, r.ok ? { tipo: "sucesso", frase: `**${nomeDe(r.contato)}** salvo(a) nos contatos!` } : { tipo: "erro", frase: r.erro }))), true;
    }
    if (a1 === "noticia") {
      if (!escreve) return void (await mostrar(await telaNews(u, cor, 0, false, { tipo: "bloqueio", frase: SO_JORNALISTA }))), true;
      const enviado = tierDe(u) >= TIER_DA_FOTO_NO_JORNAL ? i.fields.getUploadedFiles("foto", false)?.first() : undefined;
      const baixada = enviado ? await baixarImagem(enviado) : null;
      if (baixada && "erro" in baixada) return void (await mostrar(await telaNews(u, cor, 0, true, { tipo: "erro", frase: `${baixada.erro} A matéria não foi publicada.` }))), true;
      const nova = publicarNoticia({ titulo: i.fields.getTextInputValue("titulo").trim(), texto: i.fields.getTextInputValue("texto").trim(), tipo: "jornal", autor: u });
      if (baixada) {
        mkdirSync(PASTA_NEWS, { recursive: true });
        writeFileSync(path.join(PASTA_NEWS, `${nova}.${baixada.ext}`), baixada.dados);
        NOTICIAS.gravar(nova, { ...NOTICIAS.pegar(nova)!, foto: `${nova}.${baixada.ext}` });
      }
      if (i.guild) await postarNoticiasPendentes(i.guild).catch((e) => console.error("MidaraNews:", e));
      return void (await mostrar(await telaNews(u, cor, 0, true, { tipo: "sucesso", frase: "Matéria publicada no jornal e no canal 📰・midaranews!" }))), true;
    }
    if (a1 === "anuncio") {
      if (bloqueado("market")) return void (await mostrar(await telaInicial(u, cor))), true;
      return void (await mostrar(await telaAnuncios(u, cor, i.guildId ?? "", await publicarAnuncio(i, u)))), true;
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
    return void (await mostrar(await abrirApp(u, cor, escolhido, i.guild, escreve))), true;
  }
  if (a1 === "map") return void (await mostrar(await telaMapa(u, cor, i.inCachedGuild() ? i.member : null, i.isStringSelectMenu() ? i.values[0] : undefined))), true;
  if (a1 === "news") return void (await mostrar(await telaNews(u, cor, Number(a2) || 0, escreve))), true;
  if (a1 === "anuncio") {
    if (bloqueado("market")) return void (await mostrar(await telaInicial(u, cor, { tipo: "bloqueio", frase: "Os classificados são do MidaraMarket: celular tier III ou melhor." }))), true;
    if (a2 === "fim" && i.isStringSelectMenu()) {
      const id = i.values[0] ?? "";
      const ok = ANUNCIOS.pegar(id)?.autor === u && i.guild ? await encerrarAnuncio(i.guild, id) : null;
      return void (await mostrar(await telaAnuncios(u, cor, i.guildId ?? "", ok ? { tipo: "sucesso", frase: "Anúncio encerrado." } : { tipo: "erro", frase: "Esse anúncio não é seu ou já acabou." }))), true;
    }
    return void (await mostrar(await telaAnuncios(u, cor, i.guildId ?? ""))), true;
  }
  if (a1 === "gram" && a2 === "apagarmenu" && i.isStringSelectMenu()) {
    const post = i.values[0] ?? "";
    const p = POSTS.pegar(post);
    if (!p || p.autor !== u) return void (await mostrar(await telaGram(u, cor, 0, i.guildId ?? "", { tipo: "erro", frase: "Essa postagem não é sua ou já foi apagada." }))), true;
    return void (await mostrar(await telaApagarPost(post, p, cor))), true;
  }
  if (a1 === "gram") return void (await mostrar(await telaGram(u, cor, Number(a3) || 0, i.guildId ?? ""))), true;
  if (a1 === "chat") {
    if (a2 === "abrir" && i.isStringSelectMenu()) return void (await mostrar(await telaConversa(u, cor, de(i.values[0] ?? "")))), true;
    if (a2 === "c") return void (await mostrar(await telaConversa(u, cor, de(a3)))), true;
    if (a2 === "agenda") return void (await mostrar(await telaContatos(u, cor))), true;
    if (a2 === "tirar" && i.isStringSelectMenu()) {
      tirarContato(u, i.values[0] ?? "");
      return void (await mostrar(await telaContatos(u, cor, { tipo: "info", frase: `**${nomeDe(i.values[0] ?? "")}** saiu dos contatos (a conversa continua).` }))), true;
    }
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

