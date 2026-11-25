// Kit de container (Discord Components V2) para TODA mensagem do bot.
//
// Regra do projeto (CLAUDE.md, regra 1): o bot nunca manda `content` solto nem
// embed — toda mensagem sai daqui, num container. O guia de como a tela deve
// ficar (hierarquia, enfeites, cor, limites) é a skill `container-discord`.
//
// Este módulo só monta APARÊNCIA a partir de dados prontos.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from "discord.js";
import { ORNAMENTOS, kaomoji } from "./enfeites.js";
import { emTexto, emojiDoBot } from "../data/emojis.js";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const PASTA_BANNERS = path.join(RAIZ, "assets", "banners");

// ---------------- Cores (barra lateral do container) ----------------
// Uma cor por SISTEMA ou CIDADE, toda dentro da família rosa. Quem chama escolhe
// o contexto, nunca o hex. Banner e container da mesma tela usam a mesma cor.

export const COR = {
  // Categorias gerais
  info: 0xf06ba8, // boas-vindas, regras, guia, anúncios
  comunidade: 0xff8fc7, // chats, apresentações
  central: 0xe58bd8, // sistemas: suporte, cargos, cores, níveis, sugestões, aniversários
  personagens: 0xd9659f, // fichas, aprovação, relações
  eventos: 0xff6f91, // calendário, festivais
  voz: 0xc39bea, // canais de voz
  staff: 0xa8577f, // equipe, moderação, logs
  // Cidades (a identidade de cada uma, ainda rosada)
  tokyo: 0xff4fa3, // neon
  kyoto: 0xe85d7e, // torii rosado
  osaka: 0xff8a7a, // coral de festa
  yokohama: 0xb58cf0, // lavanda da baía
  sapporo: 0xa9b8f5, // lilás de neve
  hanazono: 0xf7a1c4, // sakura da cidade-jardim
  // Escolas (categoria própria)
  colegio: 0xf48fb1, // laço do uniforme
  universidade: 0xc77dba, // orquídea acadêmica
  // Estados
  sucesso: 0x6fd3a8,
  aviso: 0xc9a0b6, // recusa / aviso neutro
  erro: 0xe0475b,
};

// ---------------- Texto ----------------

export function texto(markdown) {
  return new TextDisplayBuilder().setContent(markdown);
}

/**
 * Título do cartão (nível 1): `## ˚₊‧ 🌸 Título ‧₊˚` + `-# contexto` opcional.
 * `##`, nunca `#`: o H1 esmaga o resto. Ornamento: nome de ORNAMENTOS ou null.
 */
export function titulo(emoji, nome, sub, ornamento = "sakura") {
  const par = ornamento ? ORNAMENTOS[ornamento] ?? ORNAMENTOS.sakura : null;
  const miolo = `${emoji} ${nome}`;
  const cab = `## ${par ? `${par[0]} ${miolo} ${par[1]}` : miolo}`;
  return texto(sub ? `${cab}\n-# ${sub}` : cab);
}

/** Cabeçalho de seção (nível 2): `**emoji Nome**` e `-# detalhe` opcional. */
export function cabecalho(emoji, nome, detalhe) {
  const linha = `**${emoji} ${nome}**`;
  return detalhe ? `${linha}\n-# ${detalhe}` : linha;
}

/** Seção inteira num TextDisplay só: cabeçalho + corpo. */
export function secao(emoji, nome, corpo, detalhe) {
  const cab = cabecalho(emoji, nome, detalhe);
  const linhas = Array.isArray(corpo) ? corpo.join("\n") : corpo;
  return texto(linhas ? `${cab}\n${linhas}` : cab);
}

/**
 * Seção com ÍCONE GRANDE à direita (thumbnail). `urlIcone` vem de
 * `iconeAnexo(emoji)` (ui/icone.js) — lembre de mandar o anexo junto — ou de
 * uma URL https. Custa 3 componentes (seção + texto + imagem).
 */
export function secaoComIcone(urlIcone, nome, corpo, detalhe, descricao = nome) {
  const cab = detalhe ? `**${nome}**\n-# ${detalhe}` : `**${nome}**`;
  const linhas = Array.isArray(corpo) ? corpo.join("\n") : corpo;
  return new SectionBuilder()
    .addTextDisplayComponents(texto(linhas ? `${cab}\n${linhas}` : cab))
    .setThumbnailAccessory(new ThumbnailBuilder().setURL(urlIcone).setDescription(descricao));
}

/** Fatos curtos numa linha: `**Cidade:** Tokyo • **Horário:** 24h`. */
export function fatos(lista) {
  return texto(lista.map((f) => `**${f.rotulo}:** ${f.valor}`).join(" • "));
}

/** Rodapé (nível 4) com kaomoji estável: `-# texto (˶ᵔ ᵕ ᵔ˶)`. */
export function rodape(frase, humor = "feliz", chave = frase) {
  return texto(`-# ${frase} ${kaomoji(humor, chave)}`);
}

// ---------------- Avisos ----------------

const AVISO = {
  sucesso: ["✅", "feliz"],
  aviso: ["⚠️", "aviso"],
  erro: ["❌", "triste"],
  bloqueio: ["🔒", "aviso"],
  info: ["💌", "fofo"],
};

/** Faixa de estado: sempre ícone + TEXTO (nunca só cor) + kaomoji do humor. */
export function aviso(tipo, frase) {
  const [ic, humor] = AVISO[tipo] ?? AVISO.info;
  return texto(`${ic} ${frase} ${kaomoji(humor, frase)}`);
}

// ---------------- Divisórias ----------------

/** Linha do Discord entre assuntos diferentes. */
export function divisoria(grande = false) {
  return new SeparatorBuilder()
    .setDivider(true)
    .setSpacing(grande ? SeparatorSpacingSize.Large : SeparatorSpacingSize.Small);
}

/** Respiro sem linha (antes da linha de botões, por exemplo). */
export function respiro(grande = false) {
  return new SeparatorBuilder()
    .setDivider(false)
    .setSpacing(grande ? SeparatorSpacingSize.Large : SeparatorSpacingSize.Small);
}

// ---------------- Barra de progresso ----------------
// `▰▱`, nunca `■□` (alturas diferentes no Discord) nem corações (♥ vira emoji).

export const BARRA_CHEIA = "▰";
export const BARRA_VAZIA = "▱";

export function barra(fracao, largura = 10) {
  const f = Number.isFinite(fracao) ? Math.max(0, Math.min(1, fracao)) : 0;
  let cheio = Math.round(f * largura);
  // Cheia só quando acabou; vazia só quando nada andou.
  if (f < 1 && cheio === largura) cheio = largura - 1;
  if (f > 0 && cheio === 0) cheio = 1;
  return BARRA_CHEIA.repeat(cheio) + BARRA_VAZIA.repeat(largura - cheio);
}

const fmt = (n) => Math.round(n).toLocaleString("pt-BR");

/** `▰▰▰▰▱▱▱▱▱▱ 2/5` */
export function progresso(atual, meta, largura = 10) {
  const fracao = meta > 0 ? atual / meta : 1;
  return `${barra(fracao, largura)} ${fmt(meta > 0 ? Math.min(atual, meta) : atual)}/${fmt(meta)}`;
}

/** `▰▰▰▰▰▰▰▱▱▱ 72%` */
export function progressoPct(fracao, largura = 10) {
  const f = Number.isFinite(fracao) ? Math.max(0, Math.min(1, fracao)) : 0;
  return `${barra(f, largura)} ${Math.floor(f * 100)}%`;
}

// ---------------- Botões e linhas ----------------

export function botao({ id, rotulo, estilo = ButtonStyle.Secondary, emoji, desativado = false }) {
  const b = new ButtonBuilder().setCustomId(id).setLabel(rotulo).setStyle(estilo).setDisabled(desativado);
  if (emoji) b.setEmoji(emojiDoBot(emoji)); // emoji próprio do bot, se já foi enviado
  return b;
}

export function botaoLink(rotulo, url, emoji) {
  const b = new ButtonBuilder().setLabel(rotulo).setStyle(ButtonStyle.Link).setURL(url);
  if (emoji) b.setEmoji(emoji);
  return b;
}

export function linha(...componentes) {
  return new ActionRowBuilder().addComponents(...componentes);
}

// ---------------- Imagem ----------------

/** Imagem solta dentro do container (ex.: a cartela de cores). Mande o anexo junto. */
export function imagem(url, descricao) {
  return new MediaGalleryBuilder().addItems({ media: { url }, description: descricao });
}

/** Imagem de assets/banners/<nome>.webp como anexo + componente. null se não existir. */
export function imagemDeAsset(nome, descricao = nome) {
  const arquivo = path.join(PASTA_BANNERS, `${nome}.webp`);
  if (!existsSync(arquivo)) return null;
  const arq = `${nome}.webp`;
  return { componente: imagem(`attachment://${arq}`, descricao), arquivo: new AttachmentBuilder(readFileSync(arquivo), { name: arq }) };
}

// ---------------- Banner de capa ----------------

/**
 * Banner de capa de `assets/banners/<id>.webp` (gerado por `npm run banners`).
 * Devolve null se o arquivo não existir: a tela continua inteira, só sem capa.
 */
export function bannerDe(id) {
  const arquivo = path.join(PASTA_BANNERS, `${id}.webp`);
  if (!existsSync(arquivo)) return null;
  const nome = `banner-${id}.webp`;
  return {
    componente: new MediaGalleryBuilder().addItems({ media: { url: `attachment://${nome}` }, description: id }),
    arquivo: new AttachmentBuilder(readFileSync(arquivo), { name: nome }),
  };
}

// ---------------- Container e payload ----------------

/** Troca, no texto, o emoji Unicode pelo emoji próprio do bot (src/data/emojis.js). */
function comEmojisProprios(td) {
  const atual = td.data.content ?? "";
  const novo = emTexto(atual);
  return novo === atual ? td : texto(novo);
}

function montarContainer(cor, filhos, unicode = false) {
  const c = new ContainerBuilder().setAccentColor(COR[cor] ?? cor);
  for (const f of filhos.filter(Boolean)) {
    if (f instanceof TextDisplayBuilder) c.addTextDisplayComponents(unicode ? f : comEmojisProprios(f));
    else if (f instanceof SeparatorBuilder) c.addSeparatorComponents(f);
    else if (f instanceof SectionBuilder) c.addSectionComponents(f);
    else if (f instanceof MediaGalleryBuilder) c.addMediaGalleryComponents(f);
    else if (f instanceof ActionRowBuilder) c.addActionRowComponents(f);
    else throw new Error(`filho de container desconhecido: ${f?.constructor?.name}`);
  }
  return c;
}

/**
 * ÚNICO jeito de montar mensagem do bot: um container com a cor do contexto.
 *
 *   canal.send(cartao("tokyo", [titulo("☕", "Cafeteria Sakura"), ...], { banner: "tokyo" }))
 *   interaction.reply(cartao("aviso", [aviso("erro", "Você já tem essa cor.")], { efemera: true }))
 *
 * @param {keyof typeof COR | number} cor
 * @param {Array} filhos  TextDisplay, Separator, Section, MediaGallery, ActionRow (null é ignorado)
 * @param {{ banner?: string, anexos?: AttachmentBuilder[], efemera?: boolean }} [opcoes]
 */
export function cartao(cor, filhos, { banner, anexos = [], efemera = false, unicode = false } = {}) {
  const capa = banner ? bannerDe(banner) : null;
  // unicode: true mantém o emoji Unicode no texto (ex.: a lista de cores, decisão do dono).
  const container = montarContainer(cor, capa ? [capa.componente, ...filhos] : filhos, unicode);
  const files = [...(capa ? [capa.arquivo] : []), ...anexos];
  return {
    components: [container],
    flags: efemera ? MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral : MessageFlags.IsComponentsV2,
    ...(files.length ? { files } : {}),
    allowedMentions: { parse: [] }, // ninguém é marcado sem querer; quem marca passa o próprio
  };
}

/** Edição de mensagem V2 já enviada (a flag Ephemeral não vai na edição). */
export function edicao(payload, { trocarAnexos = true } = {}) {
  const { flags, ...resto } = payload;
  return {
    ...resto,
    flags: flags & ~MessageFlags.Ephemeral,
    // Sem `attachments: []`, o anexo antigo fica pendurado junto do novo.
    ...(trocarAnexos ? { attachments: [] } : {}),
  };
}

// ---------------- Régua dos limites do V2 ----------------
// Estourar qualquer um faz o Discord recusar a mensagem inteira.
// Medido no projeto de Naruto (08/11/2026): 40 componentes contando o container
// e tudo aninhado; NÃO existe teto de 10 filhos por container.

export const LIMITES_V2 = { componentes: 40, caracteres: 4000 };
export const FILHOS_RECOMENDADOS = 10; // meta de LEITURA, não limite

export function medirV2(components) {
  let componentes = 0;
  let caracteres = 0;
  let maiorContainer = 0;
  const visitar = (c) => {
    componentes += 1;
    if (typeof c.content === "string") caracteres += c.content.length;
    if (c.type === 17 && Array.isArray(c.components)) maiorContainer = Math.max(maiorContainer, c.components.length);
    for (const filho of c.components ?? []) visitar(filho);
    if (c.accessory) visitar(c.accessory);
  };
  for (const c of components) visitar(typeof c.toJSON === "function" ? c.toJSON() : c);
  return { componentes, caracteres, maiorContainer };
}

export function foraDosLimitesV2(m) {
  const erros = [];
  if (m.componentes > LIMITES_V2.componentes) erros.push(`${m.componentes} componentes (teto ${LIMITES_V2.componentes})`);
  if (m.caracteres > LIMITES_V2.caracteres) erros.push(`${m.caracteres} caracteres (teto ${LIMITES_V2.caracteres})`);
  return erros;
}
