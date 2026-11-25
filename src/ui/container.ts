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
  StringSelectMenuBuilder,
  UserSelectMenuBuilder,
  ThumbnailBuilder,
  type APIMessageTopLevelComponent,
  type BaseMessageOptions,
  type ComponentEmojiResolvable,
} from "discord.js";
import { ORNAMENTOS, kaomoji, pegar, type Humor, type Ornamento } from "./enfeites.ts";
import { emTexto, emojiDoBot } from "../data/emojis.ts";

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

/** Nome de contexto (sistema, cidade, estado) ou um hex direto. */
export type CorNome = keyof typeof COR;
export type Cor = CorNome | number;

/** O que pode ir dentro de um container (null/false/undefined são ignorados). */
export type Filho =
  | TextDisplayBuilder
  | SeparatorBuilder
  | SectionBuilder
  | MediaGalleryBuilder
  | ActionRowBuilder<ButtonBuilder>
  | ActionRowBuilder<StringSelectMenuBuilder>
  | ActionRowBuilder<UserSelectMenuBuilder>
  | null
  | undefined
  | false;

/** Corpo de seção: texto pronto ou uma linha por item. */
export type Corpo = string | readonly string[];

/** Imagem pronta para o container: o componente e o anexo que precisa ir junto. */
export interface ImagemAnexada {
  componente: MediaGalleryBuilder;
  arquivo: AttachmentBuilder;
}

// ---------------- Texto ----------------

export function texto(markdown: string): TextDisplayBuilder {
  return new TextDisplayBuilder().setContent(markdown);
}

/**
 * Título do cartão (nível 1): `## ˚₊‧ 🌸 Título ‧₊˚` + `-# contexto` opcional.
 * `##`, nunca `#`: o H1 esmaga o resto. Ornamento: nome de ORNAMENTOS ou null.
 */
export function titulo(emoji: string, nome: string, sub?: string | null, ornamento: Ornamento | null = "sakura"): TextDisplayBuilder {
  const par = ornamento ? pegar(ORNAMENTOS, ornamento) ?? ORNAMENTOS.sakura : null;
  const miolo = `${emoji} ${nome}`;
  const cab = `## ${par ? `${par[0]} ${miolo} ${par[1]}` : miolo}`;
  return texto(sub ? `${cab}\n-# ${sub}` : cab);
}

/** Cabeçalho de seção (nível 2): `**emoji Nome**` e `-# detalhe` opcional. */
export function cabecalho(emoji: string, nome: string, detalhe?: string | null): string {
  const linha = `**${emoji} ${nome}**`;
  return detalhe ? `${linha}\n-# ${detalhe}` : linha;
}

/** Seção inteira num TextDisplay só: cabeçalho + corpo. */
export function secao(emoji: string, nome: string, corpo?: Corpo | null, detalhe?: string | null): TextDisplayBuilder {
  const cab = cabecalho(emoji, nome, detalhe);
  const linhas = Array.isArray(corpo) ? corpo.join("\n") : corpo;
  return texto(linhas ? `${cab}\n${linhas}` : cab);
}

/**
 * Seção com ÍCONE GRANDE à direita (thumbnail). `urlIcone` vem de
 * `iconeAnexo(emoji)` (ui/icone.ts) — lembre de mandar o anexo junto — ou de
 * uma URL https. Custa 3 componentes (seção + texto + imagem).
 */
export function secaoComIcone(
  urlIcone: string,
  nome: string,
  corpo?: Corpo | null,
  detalhe?: string | null,
  descricao: string = nome,
): SectionBuilder {
  const cab = detalhe ? `**${nome}**\n-# ${detalhe}` : `**${nome}**`;
  const linhas = Array.isArray(corpo) ? corpo.join("\n") : corpo;
  return new SectionBuilder()
    .addTextDisplayComponents(texto(emTexto(linhas ? `${cab}\n${linhas}` : cab)))
    .setThumbnailAccessory(new ThumbnailBuilder().setURL(urlIcone).setDescription(descricao));
}

/**
 * TÍTULO (nível 1) com IMAGEM GRANDE à direita: o cabeçalho padrão de tela e de cartão
 * (molde do Umamusume). A imagem é o assunto da tela: o retrato do personagem, o ícone
 * da raça, da cidade ou do sistema. O emoji NÃO vai no título (a imagem já é o ícone).
 * `extra`: linhas logo abaixo do título (progresso, uma frase curta). Custa 3 componentes.
 * Sem imagem (url null), cai no `titulo` comum com o emoji.
 */
export function tituloComIcone(
  url: string | null,
  emoji: string,
  nome: string,
  sub?: string | null,
  ornamento: Ornamento | null = "sakura",
  extra?: string | null,
): TextDisplayBuilder | SectionBuilder {
  if (!url) {
    const t = titulo(emoji, nome, sub, ornamento);
    return extra ? texto(`${t.data.content}\n${extra}`) : t;
  }
  const par = ornamento ? pegar(ORNAMENTOS, ornamento) ?? ORNAMENTOS.sakura : null;
  const cab = `## ${par ? `${par[0]} ${nome} ${par[1]}` : nome}`;
  const corpo = [cab, sub && `-# ${sub}`, extra].filter(Boolean).join("\n");
  return new SectionBuilder()
    .addTextDisplayComponents(texto(emTexto(corpo)))
    .setThumbnailAccessory(new ThumbnailBuilder().setURL(url).setDescription(nome));
}

/** Fatos curtos numa linha: `**Cidade:** Tokyo • **Horário:** 24h`. */
export function fatos(lista: readonly { rotulo: string; valor: string | number }[]): TextDisplayBuilder {
  return texto(lista.map((f) => `**${f.rotulo}:** ${f.valor}`).join(" • "));
}

/** Rodapé (nível 4) com kaomoji estável: `-# texto (˶ᵔ ᵕ ᵔ˶)`. */
export function rodape(frase: string, humor: Humor = "feliz", chave: unknown = frase): TextDisplayBuilder {
  return texto(`-# ${frase} ${kaomoji(humor, chave)}`);
}

// ---------------- Avisos ----------------

export type TipoAviso = "sucesso" | "aviso" | "erro" | "bloqueio" | "info";

const AVISO: Record<TipoAviso, [icone: string, humor: Humor]> = {
  sucesso: ["✅", "feliz"],
  aviso: ["⚠️", "aviso"],
  erro: ["❌", "triste"],
  bloqueio: ["🔒", "aviso"],
  info: ["💌", "fofo"],
};

/** Faixa de estado: sempre ícone + TEXTO (nunca só cor) + kaomoji do humor. */
export function aviso(tipo: TipoAviso, frase: string): TextDisplayBuilder {
  const [ic, humor] = AVISO[tipo] ?? AVISO.info;
  return texto(`${ic} ${frase} ${kaomoji(humor, frase)}`);
}

// ---------------- Divisórias ----------------

/** Linha do Discord entre assuntos diferentes. */
export function divisoria(grande = false): SeparatorBuilder {
  return new SeparatorBuilder()
    .setDivider(true)
    .setSpacing(grande ? SeparatorSpacingSize.Large : SeparatorSpacingSize.Small);
}

/** Respiro sem linha (antes da linha de botões, por exemplo). */
export function respiro(grande = false): SeparatorBuilder {
  return new SeparatorBuilder()
    .setDivider(false)
    .setSpacing(grande ? SeparatorSpacingSize.Large : SeparatorSpacingSize.Small);
}

// ---------------- Barra de progresso ----------------
// `▰▱`, nunca `■□` (alturas diferentes no Discord) nem corações (♥ vira emoji).

export const BARRA_CHEIA = "▰";
export const BARRA_VAZIA = "▱";

export function barra(fracao: number, largura = 10): string {
  const f = Number.isFinite(fracao) ? Math.max(0, Math.min(1, fracao)) : 0;
  let cheio = Math.round(f * largura);
  // Cheia só quando acabou; vazia só quando nada andou.
  if (f < 1 && cheio === largura) cheio = largura - 1;
  if (f > 0 && cheio === 0) cheio = 1;
  return BARRA_CHEIA.repeat(cheio) + BARRA_VAZIA.repeat(largura - cheio);
}

const fmt = (n: number) => Math.round(n).toLocaleString("pt-BR");

/** `▰▰▰▰▱▱▱▱▱▱ 2/5` */
export function progresso(atual: number, meta: number, largura = 10): string {
  const fracao = meta > 0 ? atual / meta : 1;
  return `${barra(fracao, largura)} ${fmt(meta > 0 ? Math.min(atual, meta) : atual)}/${fmt(meta)}`;
}

/** `▰▰▰▰▰▰▰▱▱▱ 72%` */
export function progressoPct(fracao: number, largura = 10): string {
  const f = Number.isFinite(fracao) ? Math.max(0, Math.min(1, fracao)) : 0;
  return `${barra(f, largura)} ${Math.floor(f * 100)}%`;
}

// ---------------- Botões e linhas ----------------

export interface OpcoesBotao {
  id: string;
  rotulo: string;
  estilo?: ButtonStyle.Primary | ButtonStyle.Secondary | ButtonStyle.Success | ButtonStyle.Danger;
  emoji?: string;
  desativado?: boolean;
}

export function botao({ id, rotulo, estilo = ButtonStyle.Secondary, emoji, desativado = false }: OpcoesBotao): ButtonBuilder {
  const b = new ButtonBuilder().setCustomId(id).setLabel(rotulo).setStyle(estilo).setDisabled(desativado);
  if (emoji) b.setEmoji(emojiDoBot(emoji)); // emoji próprio do bot, se já foi enviado
  return b;
}

export function botaoLink(rotulo: string, url: string, emoji?: ComponentEmojiResolvable): ButtonBuilder {
  const b = new ButtonBuilder().setLabel(rotulo).setStyle(ButtonStyle.Link).setURL(url);
  if (emoji) b.setEmoji(emoji);
  return b;
}

export function linha(...componentes: ButtonBuilder[]): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(...componentes);
}

export interface OpcaoMenu {
  valor: string;
  rotulo: string;
  descricao?: string;
  emoji?: string;
  padrao?: boolean;
}

/** Opções do menu no formato do discord.js (serve no container e no formulário). */
export function opcoesDeMenu(opcoes: readonly OpcaoMenu[]) {
  return opcoes.map((o) => ({
    value: o.valor,
    label: o.rotulo,
    ...(o.descricao ? { description: o.descricao } : {}),
    ...(o.emoji ? { emoji: emojiDoBot(o.emoji) } : {}),
    ...(o.padrao ? { default: true } : {}),
  }));
}

/** Menu de seleção numa linha própria (vai no fim do container, como os botões). */
export function menu(
  id: string,
  espera: string,
  opcoes: readonly OpcaoMenu[],
  { min = 1, max = 1, desativado = false } = {},
): ActionRowBuilder<StringSelectMenuBuilder> {
  const m = new StringSelectMenuBuilder()
    .setCustomId(id)
    .setPlaceholder(espera)
    .setMinValues(min)
    .setMaxValues(Math.min(max, opcoes.length))
    .setDisabled(desativado)
    .addOptions(opcoesDeMenu(opcoes));
  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(m);
}

/** Menu de escolher UMA pessoa do servidor (o Discord já traz a busca). `padrao`: id já escolhido. */
export function menuDePessoa(id: string, espera: string, padrao?: string | null): ActionRowBuilder<UserSelectMenuBuilder> {
  const m = new UserSelectMenuBuilder().setCustomId(id).setPlaceholder(espera).setMinValues(1).setMaxValues(1);
  if (padrao) m.setDefaultUsers(padrao);
  return new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(m);
}

// ---------------- Imagem ----------------

/** Imagem solta dentro do container (ex.: a cartela de cores). Mande o anexo junto. */
export function imagem(url: string, descricao?: string): MediaGalleryBuilder {
  return new MediaGalleryBuilder().addItems({ media: { url }, description: descricao });
}

/** Imagem de assets/banners/<nome>.webp como anexo + componente. null se não existir. */
export function imagemDeAsset(nome: string, descricao: string = nome): ImagemAnexada | null {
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
export function bannerDe(id: string): ImagemAnexada | null {
  const arquivo = path.join(PASTA_BANNERS, `${id}.webp`);
  if (!existsSync(arquivo)) return null;
  const nome = `banner-${id}.webp`;
  return {
    componente: new MediaGalleryBuilder().addItems({ media: { url: `attachment://${nome}` }, description: id }),
    arquivo: new AttachmentBuilder(readFileSync(arquivo), { name: nome }),
  };
}

// ---------------- Container e payload ----------------

// Textos marcados com `cru()`: o emoji Unicode fica como está.
const CRUS = new WeakSet<TextDisplayBuilder>();

/**
 * Mantém o emoji Unicode DESTE texto, sem trocar pelo emoji próprio do bot. Ex.: a
 * lista de cores (🎀 🌸 de cor ficam Unicode, decisão do dono); o resto do cartão troca.
 */
export function cru(td: TextDisplayBuilder): TextDisplayBuilder {
  CRUS.add(td);
  return td;
}

/** Troca, no texto, o emoji Unicode pelo emoji próprio do bot (src/data/emojis.ts). */
function comEmojisProprios(td: TextDisplayBuilder): TextDisplayBuilder {
  if (CRUS.has(td)) return td;
  const atual = td.data.content ?? "";
  const novo = emTexto(atual);
  return novo === atual ? td : texto(novo);
}

function montarContainer(cor: Cor, filhos: readonly Filho[]): ContainerBuilder {
  const c = new ContainerBuilder().setAccentColor(typeof cor === "number" ? cor : COR[cor]);
  for (const f of filhos) {
    if (!f) continue;
    if (f instanceof TextDisplayBuilder) c.addTextDisplayComponents(comEmojisProprios(f));
    else if (f instanceof SeparatorBuilder) c.addSeparatorComponents(f);
    else if (f instanceof SectionBuilder) c.addSectionComponents(f);
    else if (f instanceof MediaGalleryBuilder) c.addMediaGalleryComponents(f);
    else if (f instanceof ActionRowBuilder) c.addActionRowComponents(f.toJSON());
    else throw new Error(`filho de container desconhecido: ${(f as object)?.constructor?.name}`);
  }
  return c;
}

/**
 * ÚNICO jeito de montar mensagem do bot: um container com a cor do contexto.
 *
 *   canal.send(cartao("tokyo", [titulo("☕", "Cafeteria Sakura"), ...], { banner: "tokyo" }))
 *   interaction.reply(cartao("aviso", [aviso("erro", "Você já tem essa cor.")], { efemera: true }))
 *
 * `filhos`: TextDisplay, Separator, Section, MediaGallery, ActionRow (null é ignorado).
 */
export function cartao(
  cor: Cor,
  filhos: readonly Filho[],
  { banner, anexos = [], efemera = false }: OpcoesCartao = {},
): Payload {
  const capa = banner ? bannerDe(banner) : null;
  // Para manter o Unicode num texto só (ex.: a lista de cores), use `cru(texto(...))`.
  const container = montarContainer(cor, capa ? [capa.componente, ...filhos] : filhos);
  const files = [...(capa ? [capa.arquivo] : []), ...anexos];
  return {
    components: [container],
    flags: efemera ? MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral : MessageFlags.IsComponentsV2,
    ...(files.length ? { files } : {}),
    allowedMentions: { parse: [] }, // ninguém é marcado sem querer; quem marca passa o próprio
  };
}

export interface OpcoesCartao {
  /** id do banner em assets/banners/ (capa no topo). */
  banner?: string | null;
  anexos?: AttachmentBuilder[];
  efemera?: boolean;
}

/** Mensagem pronta para `send`, `reply`, `followUp`... */
export interface Payload {
  components: ContainerBuilder[];
  flags: number;
  files?: AttachmentBuilder[];
  allowedMentions: NonNullable<BaseMessageOptions["allowedMentions"]>;
}

/** Edição de mensagem V2 já enviada (a flag Ephemeral não vai na edição). */
export function edicao(payload: Payload, { trocarAnexos = true } = {}) {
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

export interface MedidaV2 {
  componentes: number;
  caracteres: number;
  maiorContainer: number;
}

/** Componente já em JSON (só os campos que a régua olha). */
interface NoV2 {
  type?: number;
  content?: unknown;
  components?: NoV2[];
  accessory?: NoV2;
}

export function medirV2(components: readonly (NoV2 | { toJSON(): unknown } | APIMessageTopLevelComponent)[]): MedidaV2 {
  let componentes = 0;
  let caracteres = 0;
  let maiorContainer = 0;
  const visitar = (c: NoV2) => {
    componentes += 1;
    if (typeof c.content === "string") caracteres += c.content.length;
    if (c.type === 17 && Array.isArray(c.components)) maiorContainer = Math.max(maiorContainer, c.components.length);
    for (const filho of c.components ?? []) visitar(filho);
    if (c.accessory) visitar(c.accessory);
  };
  for (const c of components) visitar(("toJSON" in c && typeof c.toJSON === "function" ? c.toJSON() : c) as NoV2);
  return { componentes, caracteres, maiorContainer };
}

export function foraDosLimitesV2(m: MedidaV2): string[] {
  const erros: string[] = [];
  if (m.componentes > LIMITES_V2.componentes) erros.push(`${m.componentes} componentes (teto ${LIMITES_V2.componentes})`);
  if (m.caracteres > LIMITES_V2.caracteres) erros.push(`${m.caracteres} caracteres (teto ${LIMITES_V2.caracteres})`);
  return erros;
}
