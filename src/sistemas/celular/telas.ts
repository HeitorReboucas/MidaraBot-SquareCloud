// Telas do CELULAR (/celular) e dos apps. Regras e dados em dados.ts.
//
// Visual (pedido do dono, 26/11/2026): TODA tela de app tem imagem de celular (em pé, 1:2; a conversa do Chat,
// deitada), e o que a imagem mostra não se repete em texto no chat. Navegação padrão (nav.ts): a última linha é
// sempre [↩️ Voltar] [🏠 Início]; lista que não cabe numa tela tem a linha de rolagem ⏫ 🔼 🔽 ⏬.
//
// IDs: cel:inicio | cel:app (menu dos apps) | cel:map (menu de cidades) | cel:map:c:<região> | cel:guia:* (guia.ts) | cel:news:l:<n>:<k> | cel:news:escrever (jornalista)
//      cel:anuncio... (classificados: market.ts) | cel:papel | cel:papel:l:<início>:<k> | cel:papel:x (menu: usar)
//      cel:gram:feed:<início>:<k> | cel:gram:abrir (menu) | cel:gram:p:<post> (a postagem) | cel:gram:pc:<post> (curtir no app)
//      cel:gram:pm:<post> (comentar no app) | cel:gram:cs:<post>:<início>:<k> (comentários no app) | cel:gram:publicar
//      no canal: cel:gram:curtir|comentar|ver|apagar|perfil:<post> | cel:gram:apagarok:<post> | cel:gram:apagarmenu (menu)
//      seguir: cel:gram:seg:<início>:<k> (feed Seguindo) | cel:gram:u:<pessoa>:<início>:<k> (perfil) | cel:gram:pessoa (menu)
//      cel:gram:sg:<pessoa> (seguir no perfil) | cel:gram:sp:<post> (seguir na postagem)
//      cel:chat | cel:chat:l:<início>:<k> | cel:chat:abrir (menu) | cel:chat:c:<conversa> (o fim) | cel:chat:f:<conversa>:<até>:<k>
//      cel:chat:i:<conversa>:<de> (do começo) | cel:chat:nova | cel:chat:resp:<conversa> | cel:chat:bloq:<conversa>
//      cel:chat:agenda | cel:chat:ag:<início>:<k> | cel:chat:add | cel:chat:tirar (menu)
//      cel:match | cel:match:<ver|bio|pausa> | cel:match:<sim|nao>:<pessoa> | cel:match:abrir (menu dos matches)
//      formulários celform:<gram|comentar:<post>|comentapp:<post>|nova|resp:<conversa>|bio|noticia|anuncio|contato>
// A conversa "a:b" vai nos IDs como "a-b" (o ":" separa as partes do ID).

import { telaFans } from "./fans.ts";
import { colecao } from "../../data/banco.ts";
import { afinidadeEntre, textoDeCoracoes } from "../afinidade.ts";
import {
  AttachmentBuilder, ButtonStyle, PermissionFlagsBits, FileUploadBuilder, LabelBuilder, MessageFlags, ModalBuilder, TextInputBuilder, TextInputStyle, StringSelectMenuBuilder,
  type Attachment, type Collection, type Guild, type GuildMember, type Interaction, type MessageComponentInteraction, type ModalSubmitInteraction,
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
import { aviso, botao, botaoLink, cartao, edicao, imagem, linha, menu, texto, tituloComIcone, type Payload, type TipoAviso, comValorInicial } from "../../ui/container.ts";
import { desenharTelaInicial } from "../../ui/celular-imagem.ts";
import { desenharComentarios, desenharGram, desenharLista, desenharMapa, desenharMatch, desenharNews, desenharPapeis, desenharPost, linhasDaLista, GRAM_COLUNAS, GRAM_LINHAS, PAPEL_COLUNAS, PAPEL_LINHAS } from "../../ui/apps-imagem.ts";
import { desenharConversa, type Ancora } from "../../ui/chat-imagem.ts";
import { desenharMateria, desenharPostDoGram } from "../../ui/redes-imagem.ts";
import { desenharMapaDaCidade } from "../../ui/mapa-cidade.ts";
import { anexos } from "../../ui/icone.ts";
import { telaBanco } from "../banco.ts";
import { telaHome } from "../moradia-telas.ts";
import { telaApp as telaMarket } from "../compras.ts";
import { corDoUsuario } from "../cor-pessoal.ts";
import { ehEquipe } from "../equipe.ts";
import { FICHAS, caminhoDaImagem } from "../ficha/dados.ts";
import { ienes, retratoDe } from "../mochila.ts";
import { telaDoTrabalho } from "../trabalho.ts";
import { MINIMO_DA_AULA, cursoPorId } from "../../data/estudos.ts";
import { matriculaAtiva } from "../estudos-dados.ts";
import { empregoDe, minimoDoTurno, trabalhaEm } from "../empregos.ts";
import { localDe, veiculosDe } from "../viagem.ts";
import { botaoDoVeiculo } from "../viagem-telas.ts";
import { hojeEmBrasilia } from "../aniversarios.ts";
import { energiaDe, higieneDe, necessidadesDe, vidaDe, vidaMaximaDe } from "../necessidades.ts";
import { saldoDe } from "../economia.ts";
import {
  ANUNCIOS, APPS, CONVERSAS, MATCH, MAX_BIO, MAX_COMENTARIO, MAX_LEGENDA, MAX_MENSAGEM, NOTICIAS, POSTS, TIERS, alternarBloqueio,
  alternarCurtida, appPorId, comentar, conversasDe, decidir, lerConversa, mandarMensagem, marcarNewsLido, matchesDe, nomeDe, naoLidas,
  noticiasRecentes, noticiasSemPost, notificacoes, alternarSeguir, segue, seguidoresDe, seguindoDe, TIER_DA_FOTO_NO_JORNAL, maxContatos, maxLegenda, xpDoPost, adicionarPorNumero, contatosDe, numeroDe, salvarContato, temContato, tirarContato, outroDa, podeUsar, postsRecentes, proximoPerfil, publicarNoticia, salvarBio, tierDe, zerarAvisos,
  idDaConversa, aoMudarConversa, vistaPor, type App, type Noticia, type Post,
} from "./dados.ts";
import { atualizarCartaoNoCanal, comprarPeloApp, encerrarAnuncio, formularioDeAnuncio, publicarAnuncio, telaAnuncio, telaClassificados, telaConfirmarCompra } from "./market.ts";
import { botaoInicio, horaDeBrasilia, inicioValido, navegacao, rolagem } from "./nav.ts";
import { comAtalhoDoGuia } from "../../guias/atalho.ts";
import { escolherPapel, opcoesDePapel, papelDaTela, papelEscolhido } from "./papel.ts";
import { regiaoPorChave, telaGuia, telaLugar, telaSecao } from "./guia.ts";
import { SECOES, type SecaoDoGuia } from "../../data/guia.ts";
import { registrarAcao } from "../missoes.ts";
import { fotoDoMomento } from "../momentos.ts";
import { ehContaAdmin } from "../conta-admin.ts";

export { cartaoDoAnuncio, encerrarAnuncio } from "./market.ts";

/** Miniaturas das fotos do Gram (para a grade do app): dados/gram/<post>.png; a foto grande, <post>-g.jpg. */
const PASTA_GRAM = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "dados", "gram");
const miniatura = (post: string) => {
  const f = path.join(PASTA_GRAM, `${post}.png`);
  return existsSync(f) ? f : null;
};
const grande = (post: string) => path.join(PASTA_GRAM, `${post}-g.jpg`);
const telaPng = (png: Buffer, nome = "app.png") => [new AttachmentBuilder(png, { name: nome })];

/** Fotos das matérias do MiNews: dados/news/<notícia>.<ext>. */
const PASTA_NEWS = path.resolve(PASTA_GRAM, "..", "news");
const caminhoDaFoto = (n: Noticia) => {
  const f = n.foto && path.join(PASTA_NEWS, n.foto);
  return f && existsSync(f) ? f : null;
};

/** Baixa a imagem de um formulário (até 8 MB). */
export async function baixarImagem(arquivo: { url: string; size: number; name: string; contentType: string | null } | undefined): Promise<{ erro: string } | { dados: Buffer; ext: string }> {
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
const fmtData = (agora = new Date()) => ({
  hora: horaDeBrasilia(agora),
  data: agora.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" }),
});
/** Hora (de hoje) ou dia/mês. */
const quandoCurto = (ms: number) => {
  const d = new Date(ms);
  const dia = (x: Date) => x.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
  return dia(d) === dia(new Date()) ? horaDeBrasilia(d) : dia(d);
};
const ha = (ms: number) => {
  const min = Math.max(1, Math.round((Date.now() - ms) / 60000));
  return min < 60 ? `há ${min} min` : min < 1440 ? `há ${Math.round(min / 60)} h` : `há ${Math.round(min / 1440)} dia(s)`;
};
const retrato = (u: string) => caminhoDaImagem(FICHAS.pegar(u)?.aparencia);
const emojiDe = (u: string) => racaPorChave(FICHAS.pegar(u)?.raca)?.emoji ?? "🌸";

// ---------------- Tela inicial ----------------

const REGIOES = [...CIDADES, ...ESCOLAS];
const nomeDaCidade = (chave: string | undefined) => REGIOES.find((x) => x.chave === chave)?.nome ?? chave ?? "";

/** Onde o personagem está, curto (para a imagem). */
function ondeCurto(u: string): string {
  const l = localDe(u);
  return l.viagem ? `A caminho de ${nomeDaCidade(l.viagem.destino)} (chega ${horaDeBrasilia(new Date(l.viagem.chega))})` : `Em ${nomeDaCidade(l.cidade)}`;
}
/** Como está o trabalho hoje (o widget). */
function textoDoTurno(u: string): string {
  const emp = empregoDe(u);
  const aula = matriculaAtiva(u)?.aula;
  if (aula) return `Aula aberta: ${aula.caracteres}/${MINIMO_DA_AULA} caracteres`;
  if (!emp) return matriculaAtiva(u) ? `Estudando: ${cursoPorId(matriculaAtiva(u)!.curso)!.nome}` : "Sem emprego ・ vagas no MiJobs";
  if (emp.turno) return `Turno aberto: ${emp.turno.caracteres}/${minimoDoTurno("principal")} caracteres`;
  return emp.diaDoTurno === hojeEmBrasilia().chave ? "Turno de hoje feito" : "Pode bater o ponto hoje";
}

export async function telaInicial(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const tier = tierDe(u);
  if (!tier) {
    return cartao("aviso", [
      aviso("info", "Você não tem celular. Compre um no balcão do 🛍️ Shopping Hoshizora (o básico custa M¥ 450)."),
    ], { efemera: true, modulo: "celular" });
  }
  const notif = notificacoes(u);
  const { hora, data } = fmtData();
  const carteira = ienes(saldoDe(`carteira:${u}`));
  const conta = ienes(saldoDe(`banco:${u}`));
  const total = Object.values(notif).reduce((s2, n) => s2 + (n ?? 0), 0);
  // O que cada celular mostra na tela (pedido do dono: o básico mostra o essencial, o top mostra tudo).
  const widget = [
    [ondeCurto(u)],
    [ondeCurto(u), `Carteira ${carteira}`],
    [ondeCurto(u), textoDoTurno(u)],
    [ondeCurto(u), `Carteira ${carteira} ・ Conta ${conta}`, textoDoTurno(u), total ? `${total} notificação(ões) nova(s)` : "Nada novo por aqui"],
  ][tier - 1];
  const n = necessidadesDe(u);
  const vidaMax = vidaMaximaDe(u);
  const png = await desenharTelaInicial({
    nome: nomeDe(u), cor, hora, data, modelo: TIERS[tier], tier: tier as 1 | 2 | 3 | 4, widget,
    barras: tier >= 4 ? [
      { emoji: "❤️", nome: "Vida", valor: vidaDe(n, vidaMax), max: vidaMax }, { emoji: "🍙", nome: "Fome", valor: n.fome },
      { emoji: "💧", nome: "Sede", valor: n.sede }, { emoji: "⚡", nome: "Energia", valor: energiaDe(n) },
      { emoji: "🧼", nome: "Higiene", valor: higieneDe(n) },
    ] : undefined,
    apps: APPS.map((a) => ({ emoji: a.emoji, nome: a.nome, contador: notif[a.id] ?? 0, bloqueado: !podeUsar(u, a) })),
    papel: papelDaTela(u),
  });
  return cartao(cor, [
    imagem("attachment://celular.png", `Celular de ${nomeDe(u)}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    tier < 4 ? texto(`-# 📵 Apps com 🔒 pedem um celular melhor (Shopping Hoshizora).`) : null,
    menu("cel:app", "📲 Abrir um app", APPS.map((a) => ({
      valor: a.id, rotulo: a.nome, emoji: a.emoji,
      descricao: (podeUsar(u, a) ? `${a.resumo}${notif[a.id] ? ` ・ ${notif[a.id]} nova(s)` : ""}` : `🔒 Precisa de ${TIERS[a.tier]} ou melhor`).slice(0, 100),
    }))),
    linha(botao({ id: "hoje:ver:c", rotulo: "Hoje", emoji: "📅", estilo: ButtonStyle.Success }), botao({ id: "cel:papel", rotulo: "Papel de parede", emoji: "🖼️" })),
  ], { anexos: [new AttachmentBuilder(png, { name: "celular.png" })], efemera: true });
}

// ---------------- Papel de parede ----------------

const PAPEL_JANELA = PAPEL_COLUNAS * PAPEL_LINHAS;
/** A escolha do papel de parede: grade de miniaturas (o atual marcado) e o menu com as que aparecem. */
async function telaPapel(u: string, cor: number, inicio: number, recado?: Recado): Promise<Payload> {
  const todas = opcoesDePapel(u);
  const atual = papelEscolhido(u);
  const ultimo = Math.max(0, Math.ceil((todas.length - PAPEL_JANELA) / PAPEL_COLUNAS) * PAPEL_COLUNAS);
  const i = Math.min(Math.max(0, Math.floor((Number.isFinite(inicio) ? inicio : 0) / PAPEL_COLUNAS) * PAPEL_COLUNAS), ultimo);
  const visiveis = todas.slice(i, i + PAPEL_JANELA);
  const png = await desenharPapeis(cor, fmtData().hora,
    visiveis.map((o, n) => ({ arquivo: o.arquivo, emoji: o.emoji, nome: o.nome, atual: o.papel === atual, numero: i + n + 1 })), { inicio: i, total: todas.length });
  return cartao(cor, [
    imagem("attachment://app.png", "Papéis de parede"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto("-# 📸 Suas fotos do MiGram também aparecem aqui (só as que você postou)."),
    menu("cel:papel:x", "🖼️ Usar como papel de parede", visiveis.map((o, n) => ({
      valor: o.papel, rotulo: `${i + n + 1}. ${o.nome}`.slice(0, 100), emoji: o.emoji, padrao: o.papel === atual,
      descricao: o.papel === "cor" ? "O fundo na cor do seu cargo de cor" : o.papel.startsWith("gram:") ? "Uma foto sua do MiGram" : "Do catálogo",
    }))),
    rolagem("cel:papel:l", i, todas.length, PAPEL_JANELA, PAPEL_COLUNAS),
    navegacao(null),
  ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
}

// ---------------- MiMap (imagem) ----------------

async function telaMapaSemAtalho(u: string, cor: number, membro: GuildMember | null, chave?: string): Promise<Payload> {
  const r = REGIOES.find((x) => x.chave === chave);
  const canais = lerEstado().canais;
  // Só marca (#canal) o lugar que a pessoa enxerga; o resto vai pelo nome, para não aparecer "canal trancado".
  const ve = (id: string | undefined) => !!id && !!membro?.guild.channels.cache.get(id)?.permissionsFor(membro)?.has(PermissionFlagsBits.ViewChannel);
  // Escola aparece no mapa pela cidade onde fica. Sem cidade escolhida, o mapa marca onde o personagem está.
  const local = localDe(u);
  const aqui = local.viagem ? null : local.cidade;
  // Uma cidade (ou escola) escolhida: o mapa dela, de cima, com os lugares (celular deitado).
  if (r) {
    const lugares = r.lugares.map((l) => {
      const e = EMPRESAS.find((x) => x.canal === `${r.chave}_${l.slug}`);
      return { slug: l.slug, emoji: l.emoji, nome: l.titulo, marca: e ? (lojaDa(e.id) ? "loja" as const : "empresa" as const) : undefined };
    });
    const cidadeDaRegiao = "local" in r ? CIDADES.find((c) => c.nome === r.local)?.chave : r.chave;
    const png = await desenharMapaDaCidade(cor, { chave: r.chave, nome: r.nome, jp: r.jp, lugares, aqui: !!aqui && aqui === cidadeDaRegiao, hora: fmtData().hora });
    // Os lugares que a pessoa enxerga viram atalho (#canal); o resto só está no mapa.
    const atalhos = r.lugares.flatMap((l) => {
      const id = canais[`${r.chave}_${l.slug}`];
      return ve(id) ? [`<#${id}>`] : [];
    });
    return cartao(cor, [
      imagem("attachment://mapa.png", `Mapa de ${r.nome}`),
      atalhos.length ? texto(`-# 🚪 ${atalhos.join(" ・ ")}`) : texto("-# Você não está aqui: para entrar nesses lugares, viaje até a cidade (🎫 bilheteria das estações ou 🚗 seu veículo)."),
      menu("cel:map", "🗺️ Outra cidade", REGIOES.map((x) => ({ valor: x.chave, rotulo: x.nome, padrao: x.chave === chave }))),
      navegacao({ id: "cel:map:todas", rotulo: "Mapa" },
        botao({ id: `cel:guia:o:${r.chave}`, rotulo: "Guia", emoji: "📖", estilo: ButtonStyle.Primary }), ...(veiculosDe(u).length ? [botaoDoVeiculo("c")] : [])),
    ], { anexos: telaPng(png, "mapa.png"), efemera: true, modulo: "celular" });
  }
  const png = await desenharMapa(cor, fmtData().hora, CIDADES.map((c) => ({ chave: c.chave, nome: c.nome })), null, ondeCurto(u), aqui);
  return cartao(cor, [
    imagem("attachment://app.png", "MiMap"),
    texto("-# Escolha uma cidade ou escola para ver o mapa dela, de cima, com os lugares, as 🛒 lojas e as 🏢 empresas, e o 📖 guia (pontos turísticos, serviços e onde comer). Viajar: 🎫 bilheteria das estações, ou 🚗 com o seu veículo."),
    menu("cel:map", "🗺️ Escolha a cidade", REGIOES.map((x) => ({ valor: x.chave, rotulo: x.nome }))),
    navegacao(null, ...(veiculosDe(u).length ? [botaoDoVeiculo("c")] : [])),
  ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
}

// ---------------- MiNews (imagem) ----------------

/** Quem pode escrever no jornal: quem trabalha no 📰 Midara Shimbun (jornalista é emprego, pedido do dono) ou a equipe. */
export const podeEscrever = (u: string, m: GuildMember | null) => trabalhaEm(u, "jornal") || (!!m && ehEquipe(m));
const SO_JORNALISTA = "Só quem trabalha no 📰 Midara Shimbun escreve no jornal: as vagas estão no 💼 MiJobs.";
const assinatura = (n: Noticia) => (n.tipo === "jornal" ? `Por ${nomeDe(n.autor ?? "")} (Jornal)` : n.tipo === "equipe" ? "Equipe Midara" : "Automática");
const quando = (ms: number) => new Date(ms).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

async function telaNews(u: string, cor: number, pagina: number, escreve: boolean, guild: string, recado?: Recado): Promise<Payload> {
  const todas = noticiasRecentes();
  const p = inicioValido(pagina, todas.length, 1);
  marcarNewsLido(u);
  const n = todas[p]?.[1] ?? null;
  const png = await desenharNews(cor, fmtData().hora, n && { titulo: n.titulo, texto: n.texto, assinatura: assinatura(n), quando: quando(n.em), foto: caminhoDaFoto(n) },
    todas.slice(p + 1, p + 4).map(([, x]) => x.titulo), todas.length ? `${p + 1} de ${todas.length}` : "vazio", { inicio: p, total: todas.length });
  const noCanal = n?.canal && n.mensagem && guild ? `https://discord.com/channels/${guild}/${n.canal}/${n.mensagem}` : null;
  return cartao(cor, [
    imagem("attachment://app.png", n ? n.titulo : "MiNews"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    rolagem("cel:news:l", p, todas.length, 1, 1, { topo: "Mais nova", fim: "Mais antiga" }),
    navegacao(null,
      ...(escreve ? [botao({ id: "cel:news:escrever", rotulo: "Escrever matéria", emoji: "🖋️", estilo: ButtonStyle.Primary })] : []),
      ...(noCanal ? [botaoLink("Ler no canal", noCanal, "🔗")] : [])),
  ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
}

/** A notícia no canal 📰・minews, em imagem (a página de um portal de notícias, pedido do dono 26/11/2026). */
export async function cartaoDaNoticia(n: Noticia, guild: Guild | null = null): Promise<Payload> {
  const jornal = n.tipo === "jornal" && !!n.autor;
  const cor = jornal ? await corDoUsuario(guild, n.autor!) : COR_DO_JORNAL;
  const png = await desenharMateria(cor, {
    titulo: n.titulo, texto: n.texto, assinatura: assinatura(n), quando: quando(n.em), foto: caminhoDaFoto(n),
    secao: n.tipo === "jornal" ? "Reportagem" : n.tipo === "equipe" ? "Comunicado" : "Plantão",
    retrato: jornal ? retrato(n.autor!) : null, emoji: jornal ? emojiDe(n.autor!) : n.tipo === "equipe" ? "📣" : "📰",
  });
  return cartao(cor, [
    imagem("attachment://materia.png", `${n.titulo}: ${n.texto}`.slice(0, 1000)),
  ], { anexos: [new AttachmentBuilder(png, { name: "materia.png" })] });
}
/** A cor das notícias da equipe e das automáticas (lilás do jornal). */
const COR_DO_JORNAL = 0x9b8cf0;

/** Posta no canal as notícias que ainda não foram (as do jornal, da equipe e as automáticas). */
export async function postarNoticiasPendentes(guild: Guild): Promise<number> {
  const canalId = lerEstado().canais.midaranews;
  const canal = canalId ? await guild.channels.fetch(canalId).catch(() => null) : null;
  if (!canal?.isTextBased()) return 0;
  let n = 0;
  for (const [id, sem] of noticiasSemPost()) {
    // Casamento e nascimento: a foto é o cartão do momento (momentos.ts), desenhada agora.
    const noticia = await fotoDoMomento(id, sem);
    const msg = await canal.send(await cartaoDaNoticia(noticia, guild));
    NOTICIAS.gravar(id, { ...noticia, canal: canal.id, mensagem: msg.id });
    n++;
  }
  return n;
}

// ---------------- MiGram (imagem) ----------------

export const linkDaMensagem = (guild: string, canal: string, msg: string) => `https://discord.com/channels/${guild}/${canal}/${msg}`;
const GRAM_JANELA = GRAM_COLUNAS * GRAM_LINHAS;

/** Quem a pessoa segue (só quem ainda tem personagem). */
const seguidosDe = (u: string) => seguindoDe(u).filter((x) => FICHAS.pegar(x));
/** Posts, curtidas, seguidores e seguindo de alguém: o topo da tela do Gram. */
function perfilNoTopo(u: string, posts: [string, Post][]) {
  return {
    nome: nomeDe(u), foto: retrato(u), emoji: emojiDe(u), posts: posts.length, curtidas: posts.reduce((s, [, p]) => s + p.curtidas.length, 0),
    seguidores: seguidoresDe(u).length, seguindo: seguidosDe(u).length,
  };
}
/** A grade de fotos (anda de linha em linha, 3 fotos): o início certo e as fotos que aparecem. */
function janelaDaGrade(todos: [string, Post][], inicio: number) {
  const ultimo = Math.max(0, Math.ceil((todos.length - GRAM_JANELA) / GRAM_COLUNAS) * GRAM_COLUNAS);
  const i = Math.min(Math.max(0, Math.floor((Number.isFinite(inicio) ? inicio : 0) / GRAM_COLUNAS) * GRAM_COLUNAS), ultimo);
  const visiveis = todos.slice(i, i + GRAM_JANELA);
  return { i, visiveis, grade: visiveis.map(([id, p], n) => ({ arquivo: miniatura(id), curtidas: p.curtidas.length, numero: i + n + 1 })) };
}
const menuDeAbrir = (i: number, visiveis: [string, Post][]) => visiveis.length ? menu("cel:gram:abrir", "📸 Abrir uma postagem", visiveis.map(([id, p], n) => ({
  valor: id, rotulo: `${i + n + 1}. ${p.nomeDoAutor ?? nomeDe(p.autor)}`.slice(0, 100), emoji: "📸",
  descricao: `❤️ ${p.curtidas.length} ・ 💬 ${p.comentarios.length} ・ ${(p.legenda || "(sem legenda)").slice(0, 70)}`.slice(0, 100),
}))) : null;
/** Menu com quem a pessoa segue e quem segue ela (abre o perfil). */
function menuDePessoas(dono: string, u: string) {
  const seguidos = seguidosDe(dono);
  const seguidores = new Set(seguidoresDe(dono));
  const todos = [...new Set([...seguidos, ...seguidores])].slice(0, 25);
  if (!todos.length) return null;
  const meu = dono === u;
  return menu("cel:gram:pessoa", meu ? "👥 Seguindo e seguidores" : `👥 Quem ${nomeDe(dono)} segue e quem segue`.slice(0, 150), todos.map((x) => ({
    valor: x, rotulo: nomeDe(x).slice(0, 100), emoji: "👤",
    descricao: seguidos.includes(x) && seguidores.has(x) ? "Seguem um ao outro" : seguidos.includes(x) ? (meu ? "Você segue" : "Segue") : (meu ? "Segue você" : "Seguidor(a)"),
  })));
}
const botaoSeguir = (id: string, seguindo: boolean) =>
  botao({ id, rotulo: seguindo ? "Seguindo" : "Seguir", emoji: seguindo ? "✅" : "➕", estilo: seguindo ? ButtonStyle.Secondary : ButtonStyle.Primary });
const recadoDeSeguir = (r: boolean | null, outro: string): Recado =>
  r === null ? { tipo: "erro", frase: "Não dá para seguir essa pessoa." }
    : r ? { tipo: "sucesso", frase: `Agora você segue **${nomeDe(outro)}**: os posts aparecem na aba 👥 Seguindo.` }
    : { tipo: "info", frase: `Você deixou de seguir **${nomeDe(outro)}**.` };

/** O feed: todos os posts, ou só os de quem você segue (aba Seguindo). */
async function telaGram(u: string, cor: number, inicio: number, recado?: Recado, modo: "todos" | "seguindo" = "todos"): Promise<Payload> {
  zerarAvisos(u, "gram");
  const seguidos = new Set(seguidosDe(u));
  const todos = modo === "seguindo" ? postsRecentes().filter(([, p]) => seguidos.has(p.autor)) : postsRecentes();
  const meus = postsRecentes().filter(([, p]) => p.autor === u);
  const { i, visiveis, grade } = janelaDaGrade(todos, inicio);
  const png = await desenharGram(cor, fmtData().hora, perfilNoTopo(u, meus), grade, { inicio: i, total: todos.length },
    modo === "seguindo" ? {
      subtitulo: "Quem você segue", rotulo: "Seguindo",
      vazio: seguidos.size ? "Quem você segue ainda não postou." : "Abra o perfil de alguém e toque em Seguir.",
    } : {});
  return cartao(cor, [
    imagem("attachment://app.png", modo === "seguindo" ? "MiGram: Seguindo" : "MiGram"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    menuDeAbrir(i, visiveis),
    menuDePessoas(u, u),
    meus.length ? menu("cel:gram:apagarmenu", "🗑️ Apagar uma postagem sua", meus.slice(0, 25).map(([id, p]) => ({
      valor: id, rotulo: (p.legenda || "(sem legenda)").slice(0, 80), emoji: "📸",
      descricao: `❤️ ${p.curtidas.length} ・ 💬 ${p.comentarios.length} ・ ${new Date(p.em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}`,
    }))) : null,
    rolagem(modo === "seguindo" ? "cel:gram:seg" : "cel:gram:feed", i, todos.length, GRAM_JANELA, GRAM_COLUNAS, { topo: "Mais novos", fim: "Mais antigos" }),
    navegacao(null,
      botao({ id: "cel:gram:publicar", rotulo: "Publicar", emoji: "📸", estilo: ButtonStyle.Primary }),
      modo === "seguindo" ? botao({ id: "cel:gram:feed:0:v", rotulo: "Todos", emoji: "🌐" }) : botao({ id: "cel:gram:seg:0:v", rotulo: "Seguindo", emoji: "👥" }),
      botao({ id: `cel:gram:u:${u}:0:v`, rotulo: "Meu perfil", emoji: "👤" })),
  ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
}

/** O perfil de um personagem no Gram: as fotos dele, seguidores e o botão Seguir. */
export async function telaPerfilGram(u: string, cor: number, alvo: string, inicio = 0, recado?: Recado): Promise<Payload> {
  if (!FICHAS.pegar(alvo)) return telaGram(u, cor, 0, { tipo: "erro", frase: "Esse perfil não existe mais." });
  const posts = postsRecentes().filter(([, p]) => p.autor === alvo);
  const { i, visiveis, grade } = janelaDaGrade(posts, inicio);
  const eu = alvo === u;
  const nome = nomeDe(alvo);
  const png = await desenharGram(cor, fmtData().hora, perfilNoTopo(alvo, posts), grade, { inicio: i, total: posts.length }, {
    subtitulo: eu ? "Seu perfil" : segue(alvo, u) ? "Segue você" : "Perfil", rotulo: "Postagens",
    vazio: eu ? "Você ainda não postou nada." : `${nome} ainda não postou nada.`,
  });
  return cartao(cor, [
    imagem("attachment://app.png", `Perfil de ${nome} no MiGram`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    menuDeAbrir(i, visiveis),
    menuDePessoas(alvo, u),
    rolagem(`cel:gram:u:${alvo}`, i, posts.length, GRAM_JANELA, GRAM_COLUNAS, { topo: "Mais novos", fim: "Mais antigos" }),
    navegacao({ id: "cel:gram:feed:0:v", rotulo: "Feed" }, ...(eu ? [] : [botaoSeguir(`cel:gram:sg:${alvo}`, segue(u, alvo))])),
  ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
}

/** A foto grande do post (para abrir no app). Post antigo: baixa a foto do canal uma vez e guarda. */
async function fotoGrande(guild: Guild | null, id: string, p: Post): Promise<string | null> {
  const f = grande(id);
  if (existsSync(f)) return f;
  if (!guild || !p.foto) return miniatura(id);
  try {
    const canal = await guild.channels.fetch(p.canal);
    const msg = canal?.isTextBased() ? await canal.messages.fetch(p.mensagem) : null;
    const anexo = msg?.attachments.find((x) => x.name === p.foto);
    const resp = anexo ? await fetch(anexo.url) : null;
    if (!resp?.ok) return miniatura(id);
    mkdirSync(PASTA_GRAM, { recursive: true });
    await sharp(Buffer.from(await resp.arrayBuffer()), { animated: false }).resize(900, 900, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 86 }).toFile(f);
    return f;
  } catch {
    return miniatura(id);
  }
}

/** Uma postagem aberta no app: foto grande, curtidas, legenda e os últimos comentários. */
async function telaPost(u: string, cor: number, id: string, guild: Guild | null, recado?: Recado): Promise<Payload> {
  const p = POSTS.pegar(id);
  if (!p) return telaGram(u, cor, 0, { tipo: "erro", frase: "Essa postagem não existe mais." });
  const todos = postsRecentes();
  const n = todos.findIndex(([x]) => x === id);
  const nova = n > 0 ? todos[n - 1]![0] : null;
  const antiga = n >= 0 && n < todos.length - 1 ? todos[n + 1]![0] : null;
  const f = FICHAS.pegar(p.autor);
  const png = await desenharPost(cor, fmtData().hora, {
    autor: p.nomeDoAutor ?? nomeDe(p.autor), retrato: retrato(p.autor), emoji: emojiDe(p.autor), onde: `${nomeDaCidade(f?.cidade)} ・ ${ha(p.em)}`.replace(/^ ・ /, ""),
    foto: await fotoGrande(guild, id, p), legenda: p.legenda, curtidas: p.curtidas.length, curtiu: p.curtidas.includes(u),
    comentarios: p.comentarios.slice(-3).map((c) => ({ nome: nomeDe(c.de), texto: c.texto })), totalDeComentarios: p.comentarios.length,
    posicao: n >= 0 ? `${n + 1} de ${todos.length}` : "",
  });
  const curtiu = p.curtidas.includes(u);
  return cartao(cor, [
    imagem("attachment://app.png", `Postagem de ${nomeDe(p.autor)}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    linha(
      botao({ id: `cel:gram:pc:${id}`, rotulo: curtiu ? "Descurtir" : "Curtir", emoji: curtiu ? "💔" : "❤️", estilo: curtiu ? ButtonStyle.Secondary : ButtonStyle.Success }),
      botao({ id: `cel:gram:pm:${id}`, rotulo: "Comentar", emoji: "💬" }),
      botao({ id: `cel:gram:cs:${id}:0:t`, rotulo: `Comentários (${p.comentarios.length})`, emoji: "👀", desativado: !p.comentarios.length }),
      ...(guild && p.mensagem ? [botaoLink("No canal", linkDaMensagem(guild.id, p.canal, p.mensagem), "🔗")] : []),
    ),
    linha(
      botao({ id: `cel:gram:p:${nova ?? "x"}:n`, rotulo: "Mais nova", emoji: "◀️", desativado: !nova }),
      botao({ id: `cel:gram:p:${antiga ?? "y"}:a`, rotulo: "Mais antiga", emoji: "▶️", desativado: !antiga }),
      botao({ id: `cel:gram:u:${p.autor}:0:v`, rotulo: "Perfil", emoji: "👤" }),
      ...(p.autor === u ? [botao({ id: `cel:gram:apagar:${id}`, rotulo: "Apagar", emoji: "🗑️", estilo: ButtonStyle.Danger })]
        : [botaoSeguir(`cel:gram:sp:${id}`, segue(u, p.autor)), botao({ id: `cel:gram:denunciar:${id}`, rotulo: "Denunciar", emoji: "🚩" })]),
    ),
    navegacao({ id: `cel:gram:feed:${Math.max(0, n)}:v`, rotulo: "Feed" }),
  ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
}

/** Os comentários de um post (imagem, do mais antigo para o mais novo, com rolagem). */
async function telaComentarios(u: string, cor: number, id: string, inicio: number): Promise<Payload> {
  const p = POSTS.pegar(id);
  if (!p) return cartao("aviso", [aviso("erro", "Esse post não existe mais.")], { efemera: true, modulo: "celular" });
  const total = p.comentarios.length;
  const i = inicioValido(inicio, total, 1);
  const { png, mostrados } = await desenharComentarios(cor, fmtData().hora, nomeDe(p.autor),
    p.comentarios.slice(i).map((c) => ({ nome: nomeDe(c.de), texto: c.texto, quando: ha(c.em), retrato: retrato(c.de), emoji: emojiDe(c.de) })), { inicio: i, total });
  const janela = Math.max(1, mostrados);
  return cartao(cor, [
    imagem("attachment://app.png", `Comentários do post de ${nomeDe(p.autor)}`),
    rolagem(`cel:gram:cs:${id}`, i, total, janela, Math.max(1, janela - 1), { topo: "Primeiros", fim: "Últimos" }),
    tierDe(u) ? navegacao({ id: `cel:gram:p:${id}:v`, rotulo: "Postagem" }, botao({ id: `cel:gram:pm:${id}`, rotulo: "Comentar", emoji: "💬" })) : null,
  ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
}

/** Uma denúncia por pessoa por post (id "<post>:<quem>"). */
const DENUNCIAS = colecao<{ em: number }>("gram-denuncias");

/** Manda a denúncia de um post para o 🚨・denúncias da equipe. */
export async function denunciarPost(guild: Guild | null, post: string, quem: string, motivo: string): Promise<{ ok: boolean; frase: string }> {
  const p = POSTS.pegar(post);
  if (!p) return { ok: false, frase: "Esse post não existe mais." };
  if (DENUNCIAS.pegar(`${post}:${quem}`)) return { ok: false, frase: "Você já denunciou esse post: a equipe vai olhar." };
  const id = lerEstado().canais.staff_denuncias;
  const canal = guild && id ? await guild.channels.fetch(id).catch(() => null) : null;
  if (!canal?.isSendable()) return { ok: false, frase: "Não consegui avisar a equipe agora. Tente de novo ou abra um ticket." };
  DENUNCIAS.gravar(`${post}:${quem}`, { em: Date.now() });
  const total = DENUNCIAS.todos().filter(([k]) => k.startsWith(`${post}:`)).length;
  await canal.send({
    ...cartao("staff", [
      texto(`## 🚩 Denúncia no MiGram\n-# Post de **${nomeDe(p.autor)}** (<@${p.autor}>) ・ denunciado por **${nomeDe(quem)}** (<@${quem}>) ・ ${total} denúncia(s) neste post`),
      texto(`> ${motivo.split("\n").join("\n> ")}`),
      texto(`-# Legenda: ${p.legenda.slice(0, 200) || "(sem legenda)"}${guild && p.mensagem ? ` ・ [ver o post](${linkDaMensagem(guild.id, p.canal, p.mensagem)})` : ""}\n-# Para tirar: \`/admin-mundo celular apagar-post\` (com motivo).`),
    ]),
    allowedMentions: { parse: [] },
  }).catch((e) => console.error("Denúncia do Gram:", e));
  return { ok: true, frase: "Denúncia enviada para a equipe. Obrigado por ajudar a manter o MiGram seguro." };
}

/** Apaga um post do MiGram: a mensagem do canal, o registro e as fotos do app. Devolve o post (ou null). */
export async function apagarPostDoGram(guild: Guild | null, id: string): Promise<Post | null> {
  const p = POSTS.pegar(id);
  if (!p) return null;
  const canal = guild ? await guild.channels.fetch(p.canal).catch(() => null) : null;
  if (canal?.isTextBased()) await canal.messages.delete(p.mensagem).catch(() => {});
  POSTS.apagar(id);
  rmSync(path.join(PASTA_GRAM, `${id}.png`), { force: true });
  rmSync(grande(id), { force: true });
  return p;
}

async function telaApagarPost(id: string, p: Post, cor: number): Promise<Payload> {
  return cartao(cor, [
    texto(`## 🗑️ Apagar esta postagem?\n-# ❤️ ${p.curtidas.length} curtida(s) ・ 💬 ${p.comentarios.length} comentário(s)`),
    texto(`> ${(p.legenda || "(sem legenda)").slice(0, 300).split("\n").join("\n> ")}`),
    aviso("aviso", "Some do canal e do app, com as curtidas e os comentários. Não dá para desfazer."),
    linha(botao({ id: `cel:gram:apagarok:${id}`, rotulo: "Apagar", emoji: "🗑️", estilo: ButtonStyle.Danger })),
    navegacao({ id: `cel:gram:p:${id}:v`, rotulo: "Cancelar" }),
  ], { efemera: true, modulo: "celular" });
}

/**
 * O post no canal 📸・migram, em imagem como o post do Instagram (pedido do dono, 26/11/2026). Curtida e
 * comentário redesenham a imagem (`post.png`); a foto original fica anexada à mensagem sem aparecer (no V2 só
 * aparece o anexo que um componente usa), de reserva para a foto grande do app.
 */
export async function cartaoDoPost(id: string, p: Post, cor: number, guild: Guild | null = null): Promise<Payload> {
  const f = FICHAS.pegar(p.autor);
  const png = await desenharPostDoGram(cor, {
    autor: p.nomeDoAutor ?? nomeDe(p.autor), retrato: retrato(p.autor), emoji: emojiDe(p.autor), onde: nomeDaCidade(f?.cidade),
    foto: await fotoGrande(guild, id, p), legenda: p.legenda, curtidas: p.curtidas.length,
    comentarios: p.comentarios.slice(-2).map((c) => ({ nome: nomeDe(c.de), texto: c.texto })), totalDeComentarios: p.comentarios.length,
    quando: new Date(p.em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "long" }),
  });
  return cartao(cor, [
    imagem("attachment://post.png", `Post de ${nomeDe(p.autor)}${p.legenda ? `: ${p.legenda}` : ""}`.slice(0, 1000)),
    linha(
      botao({ id: `cel:gram:curtir:${id}`, rotulo: "Curtir", emoji: "❤️" }),
      botao({ id: `cel:gram:comentar:${id}`, rotulo: "Comentar", emoji: "💬" }),
      botao({ id: `cel:gram:ver:${id}`, rotulo: "Ver comentários", emoji: "👀", desativado: !p.comentarios.length }),
      botao({ id: `cel:gram:perfil:${id}`, rotulo: "Perfil", emoji: "👤" }),
      botao({ id: `cel:gram:apagar:${id}`, rotulo: "Apagar", emoji: "🗑️", estilo: ButtonStyle.Danger }),
    ),
    linha(botao({ id: `cel:gram:denunciar:${id}`, rotulo: "Denunciar", emoji: "🚩" })),
  ], { anexos: [new AttachmentBuilder(png, { name: "post.png" })] });
}
/** A edição do post: troca a imagem e mantém só a foto original (escondida) dos anexos que já estão lá. */
function edicaoDoPost(payload: Payload, atuais: Collection<string, Attachment>, p: Post) {
  return { ...edicao(payload, { trocarAnexos: false }), attachments: [...atuais.filter((a) => a.name === p.foto).values()] };
}
/** Redesenha no canal os posts, notícias e anúncios que ainda estão no formato antigo (uma vez por item). */
export async function redesenharCanaisDoHub(guild: Guild): Promise<void> {
  for (const [id, p] of POSTS.todos()) {
    if (p.img || !p.mensagem) continue;
    const canal = await guild.channels.fetch(p.canal).catch(() => null);
    const msg = canal?.isTextBased() ? await canal.messages.fetch(p.mensagem).catch(() => null) : null;
    if (!msg) continue;
    // Sem a foto grande guardada, não troca (a original ainda está no post antigo).
    if (p.foto && (await fotoGrande(guild, id, p)) !== grande(id)) continue;
    const ok = await msg.edit(edicaoDoPost(await cartaoDoPost(id, p, await corDoUsuario(guild, p.autor), guild), msg.attachments, p)).then(() => true, (e) => (console.error("MiGram:", e), false));
    if (ok) POSTS.gravar(id, { ...POSTS.pegar(id)!, img: true });
  }
  for (const [id, n] of NOTICIAS.todos()) {
    if (n.img || !n.canal || !n.mensagem) continue;
    const canal = await guild.channels.fetch(n.canal).catch(() => null);
    const msg = canal?.isTextBased() ? await canal.messages.fetch(n.mensagem).catch(() => null) : null;
    if (!msg) continue;
    const ok = await msg.edit(edicao(await cartaoDaNoticia(n, guild))).then(() => true, (e) => (console.error("MiNews:", e), false));
    if (ok) NOTICIAS.gravar(id, { ...NOTICIAS.pegar(id)!, img: true });
  }
  for (const [id, a] of ANUNCIOS.todos()) {
    if (a.img || !a.mensagem) continue;
    await atualizarCartaoNoCanal(guild, id);
    ANUNCIOS.gravar(id, { ...ANUNCIOS.pegar(id)!, img: true });
  }
}

function formularioDoGram(max: number): ModalBuilder {
  return new ModalBuilder().setCustomId("celform:gram").setTitle("Publicar no MiGram").addLabelComponents(
    new LabelBuilder().setLabel("Foto").setDescription("Uma imagem do seu personagem (até 8 MB)")
      .setFileUploadComponent(new FileUploadBuilder().setCustomId("foto").setRequired(true).setMinValues(1).setMaxValues(1)),
    new LabelBuilder().setLabel("Legenda").setDescription(`Até ${max} caracteres (o celular manda)`).setTextInputComponent(new TextInputBuilder().setCustomId("legenda").setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(max)),
  );
}
const formularioDoComentario = (id: string) => new ModalBuilder().setCustomId(id).setTitle("Comentar").addLabelComponents(
  new LabelBuilder().setLabel("Comentário").setTextInputComponent(new TextInputBuilder().setCustomId("texto").setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(MAX_COMENTARIO)),
);

async function publicarNoGram(i: ModalSubmitInteraction, cor: number): Promise<Recado> {
  if (!i.guild) return { tipo: "erro", frase: "Só dentro do servidor." };
  const canalId = lerEstado().canais.midaragram;
  const canal = canalId ? await i.guild.channels.fetch(canalId).catch(() => null) : null;
  if (!canal?.isTextBased()) return { tipo: "erro", frase: "O canal do MiGram ainda não existe. Avise a equipe." };
  const baixada = await baixarImagem(i.fields.getUploadedFiles("foto")?.first());
  if ("erro" in baixada) return { tipo: "erro", frase: baixada.erro };
  const nomeDaFoto = `foto.${baixada.ext}`;
  const id = `${Date.now().toString(36)}${i.user.id.slice(-4)}`;
  const post: Post = { autor: i.user.id, legenda: i.fields.getTextInputValue("legenda").trim().slice(0, maxLegenda(i.user.id) || MAX_LEGENDA), foto: nomeDaFoto, canal: canal.id, mensagem: "", curtidas: [], comentarios: [], em: Date.now(), img: true };
  const foto = baixada.dados;
  // Miniatura (grade do app) e foto grande (postagem aberta e a imagem do post); falhar aqui não impede o post.
  mkdirSync(PASTA_GRAM, { recursive: true });
  await sharp(foto, { animated: false }).resize(300, 300, { fit: "cover" }).png().toBuffer()
    .then((b) => writeFileSync(path.join(PASTA_GRAM, `${id}.png`), b))
    .catch((e) => console.error("Miniatura do Gram:", e));
  await sharp(foto, { animated: false }).resize(1000, 1000, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toFile(grande(id))
    .catch((e) => console.error("Foto do Gram:", e));
  const payload = await cartaoDoPost(id, post, cor, i.guild);
  // A foto original vai junto, sem aparecer: reserva da foto grande.
  const msg = await canal.send({ ...payload, files: [...(payload.files ?? []), new AttachmentBuilder(foto, { name: nomeDaFoto })] });
  POSTS.gravar(id, { ...post, mensagem: msg.id });
  registrarAcao(i.user.id, "post");
  const xp = xpDoPost(i.user.id); // Talento Artístico (1 vez por dia)
  return { tipo: "sucesso", frase: `Publicado! [Ver no canal](${linkDaMensagem(i.guild.id, canal.id, msg.id)})${xp ? ` 🎨 +${xp} XP pelo Talento Artístico.` : ""}` };
}

/** Redesenha o post no canal (curtida, comentário), de dentro do canal. */
async function atualizarPost(i: MessageComponentInteraction | ModalSubmitInteraction, id: string, p: Post): Promise<void> {
  if (i.isModalSubmit() && !i.isFromMessage()) return;
  const ii = i as MessageComponentInteraction;
  await ii.deferUpdate();
  const payload = await cartaoDoPost(id, p, await corDoUsuario(i.guild, p.autor), i.guild);
  await ii.editReply(edicaoDoPost(payload, ii.message.attachments, p));
  if (!p.img) POSTS.gravar(id, { ...p, img: true });
}
/** O mesmo, de fora do canal (curtida ou comentário feito pelo app). */
async function atualizarPostNoCanal(guild: Guild | null, id: string): Promise<void> {
  const p = POSTS.pegar(id);
  if (!guild || !p) return;
  const canal = await guild.channels.fetch(p.canal).catch(() => null);
  const msg = canal?.isTextBased() ? await canal.messages.fetch(p.mensagem).catch(() => null) : null;
  if (!msg) return;
  const payload = await cartaoDoPost(id, p, await corDoUsuario(guild, p.autor), guild);
  await msg.edit(edicaoDoPost(payload, msg.attachments, p)).then(() => !p.img && POSTS.gravar(id, { ...p, img: true }), (e) => console.error("MiGram:", e));
}

// ---------------- MiChat ----------------

async function telaChat(u: string, cor: number, inicio = 0, recado?: Recado): Promise<Payload> {
  const todas = conversasDe(u);
  const janela = linhasDaLista({ resumo: true, rotulo: true });
  const i = inicioValido(inicio, todas.length, janela);
  const visiveis = todas.slice(i, i + janela);
  const png = await desenharLista(cor, fmtData().hora, { nome: "MiChat", emoji: "🗨️" }, "Suas conversas", {
    resumo: [{ rotulo: "Seu número", valor: numeroDe(u) }, { rotulo: "Contatos", valor: `${contatosDe(u).length}/${maxContatos(u)}` }],
    rotulo: todas.length > janela ? `Conversas ・ ${i + 1}-${i + visiveis.length} de ${todas.length}` : "Conversas",
    linhas: visiveis.map(([, c]) => {
      const outro = outroDa(c, u);
      const ultima = c.msgs.at(-1);
      return {
        foto: retrato(outro), emoji: emojiDe(outro), titulo: nomeDe(outro), selo: naoLidas(c, u),
        sub: ultima ? `${ultima.de === u ? "Você: " : ultima.de === "midara" ? "" : ""}${ultima.texto}` : "(sem mensagens)",
        direita: ultima ? quandoCurto(ultima.em) : undefined, apagada: c.bloqueou.length > 0,
      };
    }),
    posicao: { inicio: i, total: todas.length },
    vazio: { emoji: "💬", frase: "Nenhuma conversa ainda. Salve um número nos Contatos e comece uma!" },
  });
  return cartao(cor, [
    imagem("attachment://app.png", "MiChat"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    todas.length ? menu("cel:chat:abrir", "💬 Abrir conversa", todas.slice(0, 25).map(([id, c]) => ({
      valor: para(id), rotulo: nomeDe(outroDa(c, u)), emoji: naoLidas(c, u) > 0 ? "🔴" : "💬",
      descricao: (c.msgs.at(-1)?.texto ?? "").slice(0, 100) || undefined,
    }))) : null,
    rolagem("cel:chat:l", i, todas.length, janela, Math.max(1, janela - 2)),
    navegacao(null,
      botao({ id: "cel:chat:nova", rotulo: "Nova conversa", emoji: "✉️", estilo: ButtonStyle.Primary, desativado: !contatosDe(u).length }),
      botao({ id: "cel:chat:agenda", rotulo: "Contatos", emoji: "📇" })),
  ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
}

/** A agenda: nome e número de cada contato; salvar pelo número, tirar pelo menu. */
async function telaContatos(u: string, cor: number, inicio = 0, recado?: Recado): Promise<Payload> {
  const lista = contatosDe(u);
  const janela = linhasDaLista({ resumo: true, rotulo: true });
  const i = inicioValido(inicio, lista.length, janela);
  const png = await desenharLista(cor, fmtData().hora, { nome: "MiChat", emoji: "📇" }, "Contatos", {
    resumo: [{ rotulo: "Seu número", valor: numeroDe(u) }, { rotulo: "Na agenda", valor: `${lista.length}/${maxContatos(u)}` }],
    rotulo: "Contatos ・ a agenda cresce com o celular",
    linhas: lista.slice(i, i + janela).map((c) => ({ foto: retrato(c), emoji: emojiDe(c), titulo: nomeDe(c), sub: numeroDe(c) })),
    posicao: { inicio: i, total: lista.length },
    vazio: { emoji: "📇", frase: "Nenhum contato ainda. Passe o seu número em RP e salve o de quem você conhecer." },
  });
  return cartao(cor, [
    imagem("attachment://app.png", "Contatos do MiChat"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    lista.length ? menu("cel:chat:tirar", "🗑️ Tirar dos contatos", lista.slice(0, 25).map((c) => ({ valor: c, rotulo: nomeDe(c), descricao: numeroDe(c), emoji: "📇" }))) : null,
    rolagem("cel:chat:ag", i, lista.length, janela, Math.max(1, janela - 2)),
    navegacao({ id: "cel:chat", rotulo: "Conversas" },
      botao({ id: "cel:chat:add", rotulo: "Salvar número", emoji: "➕", estilo: ButtonStyle.Primary, desativado: lista.length >= maxContatos(u) })),
  ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
}

/** A conversa, com o celular deitado. `ancora`: de onde a janela parte (o padrão: as mais recentes). */
async function telaConversa(u: string, cor: number, id: string, ancora?: Ancora, recado?: Recado, parada = false): Promise<Payload> {
  const c = lerConversa(id, u);
  if (!c) return telaChat(u, cor, 0, { tipo: "erro", frase: "Conversa não encontrada." });
  const outro = outroDa(c, u);
  const eu = c.bloqueou.includes(u);
  const total = c.msgs.length;
  const ultimaMinha = c.msgs.findLastIndex((m) => m.de === u);
  const r = await desenharConversa(cor, {
    nome: nomeDe(outro), numero: numeroDe(outro), retrato: retrato(outro), emoji: emojiDe(outro), hora: fmtData().hora,
    estado: eu ? "você bloqueou" : c.bloqueou.length ? "não dá para mandar mensagem" : temContato(u, outro) ? "nos seus contatos" : undefined,
    msgs: c.msgs.map((m, k) => {
      const minha = m.de === u;
      const vista = minha && vistaPor(c, k, outro);
      return { minha, sistema: m.de === "midara", texto: m.texto, quando: quandoCurto(m.em), vista, rotulo: vista && k === ultimaMinha ? "Visualizada" : undefined };
    }),
  }, ancora ?? { ate: total });
  const conv = para(id);
  const tudo = r.de === 0 && r.ate === total;
  return cartao(cor, [
    imagem("attachment://conversa.png", `Conversa com ${nomeDe(outro)}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    afinidadeEntre(u, outro) ? texto(`-# 💞 Afinidade ${textoDeCoracoes(afinidadeEntre(u, outro))}`) : null,
    tudo ? null : linha(
      botao({ id: `cel:chat:i:${conv}:0`, rotulo: "Começo", emoji: "⏫", desativado: r.de === 0 }),
      botao({ id: `cel:chat:f:${conv}:${Math.max(1, r.ate - 3)}:s`, rotulo: "Subir", emoji: "🔼", desativado: r.de === 0 }),
      botao({ id: `cel:chat:f:${conv}:${Math.min(total, r.ate + 3)}:d`, rotulo: "Descer", emoji: "🔽", desativado: r.ate >= total }),
      botao({ id: `cel:chat:c:${conv}`, rotulo: "Recentes", emoji: "⏬", desativado: r.ate >= total }),
    ),
    // A conversa aberta se atualiza sozinha (mensagem nova, "Visualizada") enquanto o Discord deixa editar a
    // resposta (15 min); depois, o botão retoma.
    parada ? texto("-# 💤 Esta tela parou de se atualizar sozinha: toque em 🔄 para continuar.") : null,
    linha(
      botao({ id: `cel:chat:resp:${conv}`, rotulo: "Responder", emoji: "✏️", estilo: ButtonStyle.Primary, desativado: c.bloqueou.length > 0 }),
      ...(parada ? [botao({ id: `cel:chat:c:${conv}:r`, rotulo: "Continuar", emoji: "🔄" })] : []),
      botao({ id: `cel:chat:bloq:${conv}`, rotulo: eu ? "Desbloquear" : "Bloquear", emoji: "🚫", estilo: eu ? ButtonStyle.Secondary : ButtonStyle.Danger, desativado: !eu && c.bloqueou.length > 0 }),
    ),
    navegacao({ id: "cel:chat", rotulo: "Conversas" }),
  ], { anexos: telaPng(r.png, "conversa.png"), efemera: true, modulo: "celular" });
}

// ---------------- Conversa ao vivo ----------------
// Quem está com uma conversa aberta vê a mensagem nova e o "Visualizada" chegarem sozinhos (pedido do dono,
// 26/11/2026): a tela fica "vigiada" (pela mensagem efêmera) e é redesenhada quando a conversa muda. O Discord
// só deixa editar a resposta por 15 min; antes disso a tela ganha o botão 🔄 Continuar. Clicar na tela troca a vigia.

interface Vigia {
  u: string; conv: string; ancora?: Ancora; cor: number; i: MessageComponentInteraction | ModalSubmitInteraction;
  marca: string; fim: ReturnType<typeof setTimeout>; ocupado: boolean; denovo: boolean;
}
const vigias = new Map<string, Vigia>();
const VIDA_DA_VIGIA = 14 * 60_000;
/** O que muda a tela de `u`: mensagens, o que a outra pessoa já viu e o bloqueio. */
function marcaDa(conv: string, u: string): string {
  const c = CONVERSAS.pegar(conv);
  return c ? `${c.total}|${c.lida[outroDa(c, u)] ?? 0}|${c.bloqueou.join(",")}` : "";
}
function pararDeVigiar(msg: string | undefined): void {
  const v = msg ? vigias.get(msg) : undefined;
  if (!v || !msg) return;
  clearTimeout(v.fim);
  vigias.delete(msg);
}
function vigiar(i: MessageComponentInteraction | ModalSubmitInteraction, u: string, conv: string, cor: number, ancora?: Ancora): void {
  const msg = i.message?.id;
  if (!msg) return;
  pararDeVigiar(msg);
  // Quem está no fim da conversa continua no fim quando chega mensagem nova.
  if (ancora && "ate" in ancora && ancora.ate >= (CONVERSAS.pegar(conv)?.msgs.length ?? 0)) ancora = undefined;
  const v: Vigia = { u, conv, ancora, cor, i, marca: marcaDa(conv, u), ocupado: false, denovo: false, fim: setTimeout(() => void encerrarVigia(msg, v), VIDA_DA_VIGIA) };
  v.fim.unref?.();
  vigias.set(msg, v);
}
async function encerrarVigia(msg: string, v: Vigia): Promise<void> {
  if (vigias.get(msg) !== v) return;
  vigias.delete(msg);
  await v.i.editReply(edicao(await telaConversa(v.u, v.cor, v.conv, v.ancora, undefined, true))).catch(() => {});
}
async function atualizarVigia(msg: string, v: Vigia): Promise<void> {
  if (v.ocupado) return void (v.denovo = true);
  const marca = marcaDa(v.conv, v.u);
  if (marca === v.marca) return;
  v.ocupado = true;
  v.marca = marca;
  try {
    const tela = await telaConversa(v.u, v.cor, v.conv, v.ancora);
    if (vigias.get(msg) === v) await v.i.editReply(edicao(tela));
  } catch (e) {
    console.error("MiChat (ao vivo):", e);
    if (vigias.get(msg) === v) pararDeVigiar(msg);
  } finally {
    v.ocupado = false;
    if (v.denovo) {
      v.denovo = false;
      void atualizarVigia(msg, v);
    }
  }
}
aoMudarConversa((conv) => {
  for (const [msg, v] of vigias) if (v.conv === conv) void atualizarVigia(msg, v);
});

const campoDaMensagem = () => new LabelBuilder().setLabel("Mensagem")
  .setTextInputComponent(new TextInputBuilder().setCustomId("texto").setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(MAX_MENSAGEM));

/** Um envio a cada 2 s por pessoa (anti-spam). */
const ultimoEnvio = new Map<string, number>();
function rapidoDemais(u: string): boolean {
  if (ehContaAdmin(u)) return false;
  const agora = Date.now();
  if (agora - (ultimoEnvio.get(u) ?? 0) < 2000) return true;
  ultimoEnvio.set(u, agora);
  return false;
}

// ---------------- MiMatch (imagem) ----------------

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
      imagem("attachment://app.png", "MiMatch"),
      recado ? aviso(recado.tipo, recado.frase) : null,
      texto([
        "💘 Crie um perfil com uma bio do seu personagem e veja o perfil de quem também entrou.",
        "💗 **Curtir** ou ✖️ **passar**: ninguém fica sabendo de quem passou.",
        "💞 Só vira **match** quando os **dois** curtem: aí abre uma conversa no MiChat.",
        "-# Um app de RP: tudo com o consentimento dos dois jogadores.",
      ].join("\n")),
      navegacao(null, botao({ id: "cel:match:bio", rotulo: "Criar meu perfil", emoji: "✏️", estilo: ButtonStyle.Primary })),
    ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
  }
  const matches = matchesDe(u);
  const png = await desenharMatch(cor, fmtData().hora, perfilNaTela(u), `Seu perfil ・ ${p.ativo ? "aparecendo" : "pausado"} ・ ${matches.length} match(es)`);
  return cartao(cor, [
    imagem("attachment://app.png", "Seu perfil no MiMatch"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    matches.length ? menu("cel:match:abrir", "💞 Conversar com um match", matches.slice(0, 25).map((x) => ({ valor: x, rotulo: nomeDe(x), emoji: "💞" }))) : null,
    linha(
      botao({ id: "cel:match:ver", rotulo: "Ver perfis", emoji: "💘", estilo: ButtonStyle.Primary, desativado: !p.ativo }),
      botao({ id: "cel:match:bio", rotulo: "Editar bio", emoji: "✏️" }),
      botao({ id: "cel:match:pausa", rotulo: p.ativo ? "Pausar perfil" : "Voltar a aparecer", emoji: p.ativo ? "⏸️" : "▶️" }),
    ),
    navegacao(null),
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
    ),
    navegacao({ id: "cel:match", rotulo: "Meu perfil" }),
  ], { anexos: telaPng(png), efemera: true, modulo: "celular" });
}

// ---------------- Abrir um app ----------------

/** O guia de cada app (o "❓ Como funciona" da tela de entrada do app; src/guias/). */
const GUIA_DO_APP: Record<App["id"], string> = {
  pay: "dinheiro", jobs: "empregos", home: "moradia", market: "lojas", map: "viagem", news: "redes", gram: "redes", chat: "redes", match: "redes", fans: "redes",
};

/** A tela de entrada do app, com o "❓ Como funciona" (o Voltar do guia é `cel:app:<app>`, que reabre esta tela). */
async function abrirApp(u: string, cor: number, app: App, guild: Guild | null, escreve: boolean): Promise<Payload> {
  return comAtalhoDoGuia(await telaDeEntrada(u, cor, app, guild, escreve), GUIA_DO_APP[app.id], `cel:app:${app.id}`);
}

async function telaDeEntrada(u: string, cor: number, app: App, guild: Guild | null, escreve: boolean): Promise<Payload> {
  switch (app.id) {
    case "pay": return telaBanco(u, undefined, cor);
    case "home": return telaHome(u, cor, guild);
    case "jobs": return telaDoTrabalho(u, cor);
    case "market": return telaMarket(u, cor);
    case "map": return telaMapa(u, cor, guild?.members.cache.get(u) ?? null);
    case "news": return telaNews(u, cor, 0, escreve, guild?.id ?? "");
    case "gram": return telaGram(u, cor, 0);
    case "chat": return telaChat(u, cor);
    case "match": return telaMatch(u, cor);
    case "fans": return telaFans(u, cor);
  }
}

// ---------------- Cliques ----------------

/** Trata `cel:*` e `celform:*`. Devolve true se era nosso. */
export async function tratarCelular(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("cel:") && !id.startsWith("celform:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu() || i.isModalSubmit())) return false;
  const u = i.user.id;
  // Do canal (mensagem pública) ou do app (efêmera): do canal, a tela abre numa resposta nova, só para quem clicou.
  const doCanal = "message" in i && !!i.message && !i.message.flags.has(MessageFlags.Ephemeral);
  const noApp = "message" in i && !!i.message && !doCanal && (i.isButton() || i.isStringSelectMenu() || (i.isModalSubmit() && i.isFromMessage()));
  // Aviso curto: do canal numa resposta só sua; de dentro do app, NO LUGAR e com o 🏠 Início (pedido do dono, 01/12/2026: navegação
  // no lugar, sem mensagens empilhadas).
  const erro = (frase: string) => (noApp && (i.isButton() || i.isStringSelectMenu() || (i.isModalSubmit() && i.isFromMessage()))
    ? i.update(edicao(cartao("aviso", [aviso("info", frase), linha(botaoInicio())], { efemera: true, modulo: "celular" })))
    : i.reply(cartao("aviso", [aviso("info", frase)], { efemera: true, modulo: "celular" })));
  if (!FICHAS.pegar(u)) return void (await erro("Você ainda não tem ficha aprovada.")), true;
  if (id.startsWith("cel:gram:apagar:") && i.isButton()) {
    const post = id.slice("cel:gram:apagar:".length);
    const p = POSTS.pegar(post);
    if (!p) return void (await erro("Esse post não existe mais.")), true;
    if (p.autor !== u) return void (await erro("Só quem publicou apaga a postagem.")), true;
    const tela = await telaApagarPost(post, p, await corDoUsuario(i.guild, u));
    return void (await (doCanal ? i.reply(tela) : i.update(edicao(tela)))), true;
  }
  // Confirmação (do canal ou do app): vale mesmo sem celular agora; quem tem, volta para o MiGram.
  if (id.startsWith("cel:gram:apagarok:") && i.isButton()) {
    await i.deferUpdate();
    const post = id.slice("cel:gram:apagarok:".length);
    const ok = POSTS.pegar(post)?.autor === u ? await apagarPostDoGram(i.guild, post) : null;
    const recado: Recado = ok ? { tipo: "sucesso", frase: "Postagem apagada do canal e do app." } : { tipo: "erro", frase: "Essa postagem não é sua ou já foi apagada." };
    const tela = tierDe(u) >= (appPorId("gram")?.tier ?? 1) ? await telaGram(u, await corDoUsuario(i.guild, u), 0, recado) : cartao("aviso", [aviso(recado.tipo, recado.frase)], { efemera: true, modulo: "celular" });
    return void (await i.editReply(edicao(tela))), true;
  }
  // 🚩 Denúncia de post do MiGram (pedido do dono, 26/11/2026: sensualidade é proibida no MiGram; o lugar é o MiFans).
  if (id.startsWith("cel:gram:denunciar:") && i.isButton()) {
    const post = id.slice("cel:gram:denunciar:".length);
    if (!POSTS.pegar(post)) return void (await erro("Esse post não existe mais.")), true;
    if (POSTS.pegar(post)!.autor === u) return void (await erro("Esse post é seu: para tirar, use 🗑️ Apagar.")), true;
    return void (await i.showModal(new ModalBuilder().setCustomId(`celform:denuncia:${post}`).setTitle("Denunciar postagem").addLabelComponents(
      new LabelBuilder().setLabel("O que há de errado?").setDescription("Vai para a equipe, que decide. Denúncia falsa também é falta.")
        .setTextInputComponent(new TextInputBuilder().setCustomId("motivo").setStyle(TextInputStyle.Paragraph).setRequired(true).setMinLength(5).setMaxLength(300)
          .setPlaceholder("Ex.: conteúdo sensual (proibido no MiGram), assédio, imagem de pessoa real...")),
    ))), true;
  }
  if (id.startsWith("celform:denuncia:") && i.isModalSubmit()) {
    const post = id.slice("celform:denuncia:".length);
    const r = await denunciarPost(i.guild, post, u, i.fields.getTextInputValue("motivo").trim());
    const recado: Recado = { tipo: r.ok ? "sucesso" : "info", frase: r.frase };
    if (noApp && i.isFromMessage()) {
      await i.deferUpdate();
      return void (await i.editReply(edicao(POSTS.pegar(post) ? await telaPost(u, await corDoUsuario(i.guild, u), post, i.guild, recado) : cartao("aviso", [aviso(recado.tipo, recado.frase), linha(botaoInicio())], { efemera: true, modulo: "celular" })))), true;
    }
    return void (await i.reply(cartao("aviso", [aviso(recado.tipo, recado.frase)], { efemera: true, modulo: "celular" }))), true;
  }
  if (!tierDe(u)) return void (await erro("Você não tem celular. Compre um no balcão do 🛍️ Shopping Hoshizora.")), true;
  const partes = id.split(":");
  const [prefixo, a1 = "", a2 = "", a3 = "", a4 = ""] = partes;

  // Formulários abrem sem adiar a resposta.
  if (prefixo === "cel" && i.isButton()) {
    if (a1 === "gram" && a2 === "publicar") return void (await i.showModal(formularioDoGram(maxLegenda(u) || MAX_LEGENDA))), true;
    if (a1 === "gram" && a2 === "comentar") return void (await i.showModal(formularioDoComentario(`celform:comentar:${a3}`))), true;
    if (a1 === "gram" && a2 === "pm") return void (await i.showModal(formularioDoComentario(`celform:comentapp:${a3}`))), true;
    if (a1 === "chat" && a2 === "nova") {
      const lista = contatosDe(u);
      if (!lista.length) return void (await erro("Salve um número nos 📇 Contatos primeiro.")), true;
      return void (await i.showModal(new ModalBuilder().setCustomId("celform:nova").setTitle("Nova conversa").addLabelComponents(
        new LabelBuilder().setLabel("Para quem").setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId("para").setMinValues(1).setMaxValues(1)
          .addOptions(lista.slice(0, 25).map((c) => ({ label: nomeDe(c).slice(0, 100), value: c, description: numeroDe(c), emoji: "📇" })))),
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
      return void (await i.showModal(new ModalBuilder().setCustomId("celform:bio").setTitle("Bio do MiMatch").addLabelComponents(
        new LabelBuilder().setLabel("Sua bio").setDescription("Como seu personagem se apresenta (sem dados reais)").setTextInputComponent(
          comValorInicial(new TextInputBuilder().setCustomId("bio").setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(MAX_BIO).setMinLength(10), MATCH.pegar(u)?.bio)),
      ))), true;
    }
    if (a1 === "news" && a2 === "escrever") {
      if (!podeEscrever(u, i.inCachedGuild() ? i.member : null)) return void (await erro(SO_JORNALISTA)), true;
      return void (await i.showModal(new ModalBuilder().setCustomId("celform:noticia").setTitle("Matéria do MiNews").addLabelComponents(
        new LabelBuilder().setLabel("Manchete").setTextInputComponent(new TextInputBuilder().setCustomId("titulo").setStyle(TextInputStyle.Short).setRequired(true).setMinLength(5).setMaxLength(100)),
        new LabelBuilder().setLabel("Texto").setTextInputComponent(new TextInputBuilder().setCustomId("texto").setStyle(TextInputStyle.Paragraph).setRequired(true).setMinLength(20).setMaxLength(1000)),
        ...(tierDe(u) >= TIER_DA_FOTO_NO_JORNAL ? [new LabelBuilder().setLabel("Imagem (opcional)").setDescription("A foto da matéria (até 8 MB)")
          .setFileUploadComponent(new FileUploadBuilder().setCustomId("foto").setRequired(false).setMinValues(0).setMaxValues(1))] : []),
      ))), true;
    }
    if (a1 === "anuncio" && a2 === "novo") {
      if (!podeUsar(u, appPorId("market")!)) return void (await erro("Os classificados são do MiMarket: celular tier III ou melhor.")), true;
      const f = formularioDeAnuncio(u);
      if (!f) return void (await erro("Nada para anunciar: só itens da 🎒 mochila (do catálogo) que não estão em outro anúncio.")), true;
      return void (await i.showModal(f)), true;
    }
    // "Tenho interesse": no anúncio do canal ou no app; abre a conversa com quem anunciou.
    if (a1 === "anuncio" && a2 === "quero") {
      const an = ANUNCIOS.pegar(a3);
      if (!an?.ativo) return void (await erro("Esse anúncio já foi encerrado.")), true;
      if (an.autor === u) return void (await erro("Esse anúncio é seu.")), true;
      salvarContato(u, an.autor);
      const r = mandarMensagem(u, an.autor, `Oi! Tenho interesse no seu anúncio "${an.titulo}" (MiMarket).`);
      if (!doCanal && r.ok) return void (await i.update(edicao(await telaConversa(u, await corDoUsuario(i.guild, u), r.conversa)))), true;
      return void (await i.reply(cartao("aviso", [aviso(r.ok ? "sucesso" : "erro", r.ok ? `Mensagem enviada para **${nomeDe(an.autor)}** no MiChat: /celular → 💬.` : r.erro)], { efemera: true, modulo: "celular" }))), true;
    }
    // 🛒 Comprar, no anúncio do canal: abre a confirmação só para quem clicou.
    if (a1 === "anuncio" && a2 === "c") {
      if (!podeUsar(u, appPorId("market")!)) return void (await erro("Comprar pelos classificados pede o 🛒 MiMarket: celular tier III ou melhor.")), true;
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      return void (await i.editReply(edicao(await telaConfirmarCompra(u, await corDoUsuario(i.guild, u), a3)))), true;
    }
    // Ver comentários, no post do canal: a tela de comentários numa resposta nova.
    if (a1 === "gram" && a2 === "ver") {
      if (!POSTS.pegar(a3)) return void (await erro("Esse post não existe mais.")), true;
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      return void (await i.editReply(edicao(await telaComentarios(u, await corDoUsuario(i.guild, u), a3, 0)))), true;
    }
    // Perfil de quem postou (seguir), no post do canal: abre numa resposta nova, só para quem clicou.
    if (a1 === "gram" && a2 === "perfil") {
      const p = POSTS.pegar(a3);
      if (!p) return void (await erro("Esse post não existe mais.")), true;
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      return void (await i.editReply(edicao(await telaPerfilGram(u, await corDoUsuario(i.guild, u), p.autor)))), true;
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

  // O resto é dentro do celular (mensagem efêmera): edita a tela (e a conversa que estava nela deixa de se atualizar).
  const ii = i as MessageComponentInteraction | ModalSubmitInteraction;
  pararDeVigiar(ii.message?.id);
  await ii.deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const mostrar = async (p: Payload) => void (await i.editReply(edicao(p)));
  const app = (x: string) => appPorId(x)!;
  const bloqueado = (x: string) => !podeUsar(u, app(x));
  const escreve = podeEscrever(u, i.inCachedGuild() ? i.member : null);
  const guildId = i.guildId ?? "";
  /** Mostra a conversa e deixa a tela se atualizando sozinha. */
  const conversa = async (conv: string, ancora?: Ancora, recado?: Recado) => {
    await mostrar(await telaConversa(u, cor, conv, ancora, recado));
    vigiar(ii, u, conv, cor, ancora);
  };
  if (prefixo === "celform") {
    if (!i.isModalSubmit()) return true;
    if (a1 === "gram") return void (await mostrar(await telaGram(u, cor, 0, await publicarNoGram(i, cor)))), true;
    if (a1 === "comentapp") {
      const p = comentar(a2, u, i.fields.getTextInputValue("texto"));
      if (p) await atualizarPostNoCanal(i.guild, a2);
      return void (await mostrar(await telaPost(u, cor, a2, i.guild, p ? { tipo: "sucesso", frase: "Comentário enviado!" } : { tipo: "erro", frase: "Esse post não existe mais." }))), true;
    }
    if (a1 === "nova") {
      const alvo = i.fields.getStringSelectValues("para")[0];
      if (rapidoDemais(u)) return void (await mostrar(await telaChat(u, cor, 0, { tipo: "aviso", frase: "Calma! Espere um instante entre as mensagens." }))), true;
      const r = alvo ? mandarMensagem(u, alvo, i.fields.getTextInputValue("texto")) : ({ ok: false, erro: "Escolha alguém." } as const);
      return void (await (r.ok ? conversa(r.conversa) : mostrar(await telaChat(u, cor, 0, { tipo: "erro", frase: r.erro })))), true;
    }
    if (a1 === "resp") {
      const conv = de(a2);
      const c = CONVERSAS.pegar(conv);
      if (!c || !c.membros.includes(u)) return void (await mostrar(await telaChat(u, cor))), true;
      if (rapidoDemais(u)) return void (await conversa(conv, undefined, { tipo: "aviso", frase: "Calma! Espere um instante entre as mensagens." })), true;
      const r = mandarMensagem(u, outroDa(c, u), i.fields.getTextInputValue("texto"));
      return void (await conversa(conv, undefined, r.ok ? undefined : { tipo: "erro", frase: r.erro })), true;
    }
    if (a1 === "contato") {
      const r = adicionarPorNumero(u, i.fields.getTextInputValue("numero"));
      return void (await mostrar(await telaContatos(u, cor, 0, r.ok ? { tipo: "sucesso", frase: `**${nomeDe(r.contato)}** salvo(a) nos contatos!` } : { tipo: "erro", frase: r.erro }))), true;
    }
    if (a1 === "noticia") {
      if (!escreve) return void (await mostrar(await telaNews(u, cor, 0, false, guildId, { tipo: "bloqueio", frase: SO_JORNALISTA }))), true;
      const enviado = tierDe(u) >= TIER_DA_FOTO_NO_JORNAL ? i.fields.getUploadedFiles("foto", false)?.first() : undefined;
      const baixada = enviado ? await baixarImagem(enviado) : null;
      if (baixada && "erro" in baixada) return void (await mostrar(await telaNews(u, cor, 0, true, guildId, { tipo: "erro", frase: `${baixada.erro} A matéria não foi publicada.` }))), true;
      const nova = publicarNoticia({ titulo: i.fields.getTextInputValue("titulo").trim(), texto: i.fields.getTextInputValue("texto").trim(), tipo: "jornal", autor: u });
      if (baixada) {
        mkdirSync(PASTA_NEWS, { recursive: true });
        writeFileSync(path.join(PASTA_NEWS, `${nova}.${baixada.ext}`), baixada.dados);
        NOTICIAS.gravar(nova, { ...NOTICIAS.pegar(nova)!, foto: `${nova}.${baixada.ext}` });
      }
      if (i.guild) await postarNoticiasPendentes(i.guild).catch((e) => console.error("MiNews:", e));
      return void (await mostrar(await telaNews(u, cor, 0, true, guildId, { tipo: "sucesso", frase: "Matéria publicada no jornal e no canal 📰・minews!" }))), true;
    }
    if (a1 === "anuncio") {
      if (bloqueado("market")) return void (await mostrar(await telaInicial(u, cor))), true;
      return void (await mostrar(await telaClassificados(u, cor, 0, await publicarAnuncio(i, u)))), true;
    }
    if (a1 === "bio") {
      salvarBio(u, i.fields.getTextInputValue("bio"));
      return void (await mostrar(await telaMatch(u, cor, { tipo: "sucesso", frase: "Bio salva!" }))), true;
    }
    return true;
  }

  if (a1 === "inicio") return void (await mostrar(await telaInicial(u, cor))), true;
  if (a1 === "papel") {
    if (a2 === "x" && i.isStringSelectMenu()) {
      const r = escolherPapel(u, i.values[0] ?? "");
      return void (await mostrar(r.ok ? await telaInicial(u, cor, { tipo: "sucesso", frase: `Papel de parede: **${r.nome}**.` }) : await telaPapel(u, cor, 0, { tipo: "erro", frase: r.erro }))), true;
    }
    return void (await mostrar(await telaPapel(u, cor, a2 === "l" ? Number(a3) : 0))), true;
  }
  // O menu da tela inicial (valor = o app) ou o botão `cel:app:<app>` (o Voltar do guia).
  if (a1 === "app" && (i.isStringSelectMenu() || i.isButton())) {
    const escolhido = appPorId(i.isStringSelectMenu() ? i.values[0] : a2);
    if (!escolhido) return true;
    if (!podeUsar(u, escolhido)) return void (await mostrar(await telaInicial(u, cor, { tipo: "bloqueio", frase: `O ${escolhido.nome} pede ${TIERS[escolhido.tier]} ou melhor.` }))), true;
    return void (await mostrar(await abrirApp(u, cor, escolhido, i.guild, escreve))), true;
  }
  const membro = i.inCachedGuild() ? i.member : null;
  if (a1 === "map") return void (await mostrar(await telaMapa(u, cor, membro, i.isStringSelectMenu() ? i.values[0] : a2 === "c" ? a3 : undefined))), true;
  if (a1 === "guia") {
    // Menus mandam "<região>|<seção ou lugar>"; botões, "o:<região>" ou "s:<região>:<seção>:<início>".
    const [ra, rb = ""] = i.isStringSelectMenu() ? (i.values[0] ?? "").split("|") : [a3, a4];
    const r = regiaoPorChave(ra);
    if (!r) return void (await mostrar(await telaMapa(u, cor, membro))), true;
    if (a2 === "ver") {
      const l = r.lugares.find((x) => x.slug === rb);
      return void (await mostrar(l ? await telaLugar(cor, membro, r, l) : await telaGuia(u, cor, membro, r))), true;
    }
    if ((a2 === "sec" || a2 === "s") && rb in SECOES) return void (await mostrar(await telaSecao(cor, r, rb as SecaoDoGuia, a2 === "s" ? Number(partes[5]) : 0))), true;
    return void (await mostrar(await telaGuia(u, cor, membro, r))), true;
  }
  if (a1 === "news") return void (await mostrar(await telaNews(u, cor, a2 === "l" ? Number(a3) : 0, escreve, guildId))), true;
  if (a1 === "anuncio") {
    if (bloqueado("market")) return void (await mostrar(await telaInicial(u, cor, { tipo: "bloqueio", frase: "Os classificados são do MiMarket: celular tier III ou melhor." }))), true;
    if (a2 === "fim" && i.isStringSelectMenu()) {
      const x = i.values[0] ?? "";
      const ok = ANUNCIOS.pegar(x)?.autor === u && i.guild ? await encerrarAnuncio(i.guild, x) : null;
      return void (await mostrar(await telaClassificados(u, cor, 0, ok ? { tipo: "sucesso", frase: "Anúncio encerrado." } : { tipo: "erro", frase: "Esse anúncio não é seu ou já acabou." }))), true;
    }
    if (a2 === "ver" && i.isStringSelectMenu()) return void (await mostrar(await telaAnuncio(u, cor, i.values[0] ?? "", guildId))), true;
    if (a2 === "v") return void (await mostrar(await telaAnuncio(u, cor, a3, guildId))), true;
    if (a2 === "comprar") return void (await mostrar(await telaConfirmarCompra(u, cor, a3))), true;
    if (a2 === "ok") return void (await mostrar(await comprarPeloApp(u, cor, a3, i.guild))), true;
    return void (await mostrar(await telaClassificados(u, cor, a2 === "l" ? Number(a3) : 0))), true;
  }
  if (a1 === "gram") {
    if (a2 === "apagarmenu" && i.isStringSelectMenu()) {
      const post = i.values[0] ?? "";
      const p = POSTS.pegar(post);
      if (!p || p.autor !== u) return void (await mostrar(await telaGram(u, cor, 0, { tipo: "erro", frase: "Essa postagem não é sua ou já foi apagada." }))), true;
      return void (await mostrar(await telaApagarPost(post, p, cor))), true;
    }
    if (a2 === "abrir" && i.isStringSelectMenu()) return void (await mostrar(await telaPost(u, cor, i.values[0] ?? "", i.guild))), true;
    if (a2 === "p") return void (await mostrar(await telaPost(u, cor, a3, i.guild))), true;
    if (a2 === "pc") {
      const curtiu = alternarCurtida(a3, u);
      if (curtiu !== null) await atualizarPostNoCanal(i.guild, a3);
      return void (await mostrar(await telaPost(u, cor, a3, i.guild))), true;
    }
    if (a2 === "cs") return void (await mostrar(await telaComentarios(u, cor, a3, Number(a4)))), true;
    if (a2 === "seg") return void (await mostrar(await telaGram(u, cor, Number(a3), undefined, "seguindo"))), true;
    if (a2 === "u") return void (await mostrar(await telaPerfilGram(u, cor, a3, Number(a4)))), true;
    if (a2 === "pessoa" && i.isStringSelectMenu()) return void (await mostrar(await telaPerfilGram(u, cor, i.values[0] ?? ""))), true;
    if (a2 === "sg") return void (await mostrar(await telaPerfilGram(u, cor, a3, 0, recadoDeSeguir(alternarSeguir(u, a3), a3)))), true;
    if (a2 === "sp") {
      const autor = POSTS.pegar(a3)?.autor;
      const r = autor ? alternarSeguir(u, autor) : null;
      return void (await mostrar(await telaPost(u, cor, a3, i.guild, autor ? recadoDeSeguir(r, autor) : undefined))), true;
    }
    return void (await mostrar(await telaGram(u, cor, a2 === "feed" ? Number(a3) : 0))), true;
  }
  if (a1 === "chat") {
    if (a2 === "abrir" && i.isStringSelectMenu()) return void (await conversa(de(i.values[0] ?? ""))), true;
    if (a2 === "c") return void (await conversa(de(a3))), true;
    if (a2 === "f") return void (await conversa(de(a3), { ate: Number(a4) || 1 })), true;
    if (a2 === "i") return void (await conversa(de(a3), { de: Number(a4) || 0 })), true;
    if (a2 === "l") return void (await mostrar(await telaChat(u, cor, Number(a3)))), true;
    if (a2 === "agenda") return void (await mostrar(await telaContatos(u, cor))), true;
    if (a2 === "ag") return void (await mostrar(await telaContatos(u, cor, Number(a3)))), true;
    if (a2 === "tirar" && i.isStringSelectMenu()) {
      tirarContato(u, i.values[0] ?? "");
      return void (await mostrar(await telaContatos(u, cor, 0, { tipo: "info", frase: `**${nomeDe(i.values[0] ?? "")}** saiu dos contatos (a conversa continua).` }))), true;
    }
    if (a2 === "bloq") {
      const ficou = alternarBloqueio(de(a3), u);
      return void (await conversa(de(a3), undefined, { tipo: "info", frase: ficou ? "Conversa bloqueada: ninguém manda mensagem nela." : "Conversa desbloqueada." })), true;
    }
    return void (await mostrar(await telaChat(u, cor))), true;
  }
  if (a1 === "match") {
    if (bloqueado("match")) return void (await mostrar(await telaInicial(u, cor))), true;
    if (a2 === "abrir" && i.isStringSelectMenu()) return void (await conversa(idDaConversa(u, i.values[0] ?? ""))), true;
    if (a2 === "ver") return void (await mostrar(await telaPerfilDoMatch(u, cor))), true;
    if (a2 === "pausa") {
      const p = MATCH.pegar(u);
      if (p) MATCH.gravar(u, { ...p, ativo: !p.ativo });
      return void (await mostrar(await telaMatch(u, cor))), true;
    }
    if (a2 === "sim" || a2 === "nao") {
      const r = decidir(u, a3, a2 === "sim");
      return void (await mostrar(await telaPerfilDoMatch(u, cor, r.match ? { tipo: "sucesso", frase: `💞 É um match com **${nomeDe(a3)}**! A conversa já está no MiChat.` } : undefined))), true;
    }
    return void (await mostrar(await telaMatch(u, cor))), true;
  }
  return true;
}

// A tela inicial do app é UMA só (pedido do dono, 01/12/2026): com o ❓ Como funciona venha de onde vier (menu de apps,
// Voltar, depois de uma ação). O Voltar do guia é `cel:app:<app>`.
async function telaMapa(u: string, cor: number, membro: GuildMember | null, chave?: string): Promise<Payload> {
  const p = await telaMapaSemAtalho(u, cor, membro, chave);
  return chave ? p : comAtalhoDoGuia(p, "viagem", "cel:app:map");
}
