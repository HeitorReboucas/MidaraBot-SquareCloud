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
  TextInputBuilder,
  ThumbnailBuilder,
  type APIMessageTopLevelComponent,
  type BaseMessageOptions,
  type ComponentEmojiResolvable,
} from "discord.js";
import { CABECALHOS, DIVISORIAS_MIDARA, MOLDURAS_MIDARA, ORNAMENTOS, escolher, kaomoji, pegar, type Humor, type Ornamento } from "./enfeites.ts";
import { emTexto, emojiDoBot, semIcones } from "../data/emojis.ts";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const PASTA_BANNERS = path.join(RAIZ, "assets", "banners");

// ---------------- Cores (barra lateral do container) ----------------
// Uma cor por SISTEMA ou CIDADE. O rosa é a MARCA (a porta de entrada: boas-vindas, regras, guia, anúncios;
// Hanazono, presentes, romance); cada sistema tem o seu pastel (pedido do dono, 29/11/2026: unissex, sem ser tudo
// rosa). Quem chama escolhe o contexto, nunca o hex. Banner e container da mesma tela usam a mesma cor.

export const COR = {
  // Categorias gerais
  info: 0xf06ba8, // boas-vindas, regras, guia, anúncios
  comunidade: 0xff8fc7, // chats, apresentações
  central: 0x5fbf9a, // menta: sistemas: suporte, cargos, cores, níveis, sugestões, aniversários
  personagens: 0xa98bd9, // lilás: fichas, aprovação, raças
  eventos: 0xff6f91, // calendário, festivais
  voz: 0xc39bea, // canais de voz
  staff: 0x7c8da6, // azul-acinzentado: equipe, moderação, logs
  banco: 0x5fa8a0, // verde-água: MiBank
  economia: 0x8fb07a, // sálvia: trabalho, lojas, pontos
  veiculos: 0xf0a27a, // pêssego: motos, carros, aeronaves
  combate: 0x8fa3d9, // azul-lavanda: lutas, arena
  // Cidades (a identidade de cada uma)
  tokyo: 0x9b7fe0, // neon lilás
  kyoto: 0xe0704f, // vermelho do torii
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

const AVISO: Record<TipoAviso, [icone: string, humor: Humor, rotulo: string]> = {
  sucesso: ["✅", "feliz", "♡ SUCESSO ♡"],
  aviso: ["⚠️", "aviso", "୨୧ ATENÇÃO ୨୧"],
  erro: ["❌", "triste", "✧ ERRO ✧"],
  bloqueio: ["🔒", "aviso", "꒰ა BLOQUEADO ໒꒱"],
  info: ["💌", "fofo", "✦ AVISO ✦"],
};

/** Mensagem de estado (identidade MIDARA): ícone + RÓTULO + frase + kaomoji do humor (nunca só cor). */
export function aviso(tipo: TipoAviso, frase: string): TextDisplayBuilder {
  const [ic, humor, rotulo] = AVISO[tipo] ?? AVISO.info;
  return texto(`${ic} **${rotulo}**\n${frase} ${kaomoji(humor, frase)}`);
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
  // Rótulo vazio = só o emoji (o Discord aceita botão sem texto quando tem emoji; o tiro ao alvo do Yumeland usa).
  const b = new ButtonBuilder().setCustomId(id).setStyle(estilo).setDisabled(desativado);
  if (rotulo && semIcones(rotulo)) b.setLabel(semIcones(rotulo)); // rótulo não mostra emoji próprio: o `rp:<nome>` sai
  if (emoji) b.setEmoji(emojiDoBot(emoji)); // emoji próprio do bot, se já foi enviado
  return b;
}

export function botaoLink(rotulo: string, url: string, emoji?: ComponentEmojiResolvable): ButtonBuilder {
  const b = new ButtonBuilder().setLabel(rotulo).setStyle(ButtonStyle.Link).setURL(url);
  // Igual ao `botao`: o Unicode vira o emoji próprio do bot, se já foi enviado (antes o link saía com o genérico).
  if (emoji) b.setEmoji(typeof emoji === "string" ? emojiDoBot(emoji) : emoji);
  return b;
}

/**
 * Põe o texto inicial no campo do formulário só se ele couber no mínimo/máximo do campo: o Discord RECUSA o formulário
 * inteiro (50035, BASE_TYPE_MIN_LENGTH) se o valor inicial for menor que o mínimo, inclusive vazio.
 */
export function comValorInicial(t: TextInputBuilder, valor: string | null | undefined): TextInputBuilder {
  const { min_length: min = 0, max_length: max = 4000 } = t.toJSON() as { min_length?: number; max_length?: number };
  if (valor && valor.length >= Math.max(1, min)) t.setValue(valor.slice(0, max));
  return t;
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
    label: semIcones(o.rotulo), // rótulo e descrição não mostram emoji próprio: o `rp:<nome>` sai
    ...(o.descricao ? { description: semIcones(o.descricao) } : {}),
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
    .setPlaceholder(semIcones(espera))
    .setMinValues(min)
    .setMaxValues(Math.min(max, opcoes.length))
    .setDisabled(desativado)
    .addOptions(opcoesDeMenu(opcoes));
  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(m);
}

// ---------------- Imagem ----------------

/** Imagem solta dentro do container (ex.: a cartela de cores). Mande o anexo junto. */
/** Imagem num container. `spoiler`: sai borrada até a pessoa clicar (o MiFans usa). */
export function imagem(url: string, descricao?: string, spoiler = false): MediaGalleryBuilder {
  return new MediaGalleryBuilder().addItems({ media: { url }, description: descricao, ...(spoiler ? { spoiler: true } : {}) });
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

/** Texto novo com o mesmo "cru" do original (o Unicode do texto cru não vira emoji próprio). */
function comConteudo(td: TextDisplayBuilder, conteudo: string): TextDisplayBuilder {
  const novo = texto(conteudo);
  if (CRUS.has(td)) CRUS.add(novo);
  return novo;
}

/**
 * Identidade MIDARA (CLAUDE.md, seção 7), em TODA mensagem: a linha do Discord vira divisória ornamental, a
 * moldura abre depois do banner (com o cabeçalho do módulo) e fecha antes dos botões. Tudo junto do texto
 * vizinho quando dá, para não gastar componente. A escolha é estável pela cor (mesmo sistema = mesmo enfeite).
 */
function identidade(cor: Cor, filhos: readonly Filho[], modulo?: Modulo | null): Filho[] {
  const chave = String(cor);
  const div = escolher(DIVISORIAS_MIDARA, `div:${chave}`);
  const m = escolher(MOLDURAS_MIDARA, `mol:${chave}`);
  // Cabeçalho alinhado à esquerda, como a moldura e o título: recuo com espaço não centraliza (a fonte não é monoespaçada).
  const topo = modulo ? `${m.topo}\n**${CABECALHOS[modulo]}**` : m.topo;
  // Os enfeites não podem estourar o teto de caracteres: perto dele, a linha do Discord fica e, se
  // ainda assim não couber, a moldura também sai (tela cheia continua funcionando).
  const vivos = filhos.filter(Boolean);
  const linhas = vivos.filter((f) => f instanceof SeparatorBuilder && f.data.divider !== false).length;
  const base_ = medirV2([montarContainer(0, vivos)]).caracteres;
  const cabeMoldura = base_ + topo.length + m.base.length + 2 <= LIMITES_V2.caracteres;
  const cabeDivisoria = cabeMoldura && base_ + topo.length + m.base.length + 2 + linhas * div.length <= LIMITES_V2.caracteres;
  // Sem texto nenhum (só imagem e botões), a moldura viraria uma caixinha vazia: não põe.
  const temTexto = vivos.some((f) => f instanceof TextDisplayBuilder || f instanceof SectionBuilder);
  if (!cabeMoldura || !temTexto) return vivos;
  const lista: Filho[] = vivos.map((f) =>
    cabeDivisoria && f instanceof SeparatorBuilder && f.data.divider !== false ? texto(div) : f);
  // Topo: depois das imagens do começo (banner).
  let i = 0;
  while (lista[i] instanceof MediaGalleryBuilder) i++;
  const primeiro = lista[i];
  // A mensagem já abre com moldura própria (ex.: boas-vindas): só complementa com o cabeçalho, sem moldura dupla.
  if (primeiro instanceof TextDisplayBuilder && /^[╭╔┏︵]/.test(primeiro.data.content ?? "")) {
    if (modulo) lista[i] = comConteudo(primeiro, `**${CABECALHOS[modulo]}**\n${primeiro.data.content ?? ""}`);
    return lista;
  }
  if (primeiro instanceof TextDisplayBuilder) lista[i] = comConteudo(primeiro, `${topo}\n${primeiro.data.content ?? ""}`);
  else if (primeiro instanceof SectionBuilder && primeiro.components[0] instanceof TextDisplayBuilder) {
    const t = primeiro.components[0];
    t.setContent(`${topo}\n${t.data.content ?? ""}`);
  } else lista.splice(i, 0, texto(topo));
  // Base: antes dos botões e menus do fim.
  let j = lista.length;
  while (j > 0 && lista[j - 1] instanceof ActionRowBuilder) j--;
  const antes = lista[j - 1];
  if (antes instanceof TextDisplayBuilder && antes.data.content === div) lista[j - 1] = texto(m.base); // divisória + base: fica só a base
  else if (antes instanceof TextDisplayBuilder) lista[j - 1] = comConteudo(antes, `${antes.data.content ?? ""}\n${m.base}`);
  else lista.splice(j, 0, texto(m.base));
  return lista;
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
  { banner, anexos = [], efemera = false, modulo }: OpcoesCartao = {},
): Payload {
  const capa = banner ? bannerDe(banner) : null;
  // Para manter o Unicode num texto só (ex.: a lista de cores), use `cru(texto(...))`.
  const container = montarContainer(cor, identidade(cor, capa ? [capa.componente, ...filhos] : filhos, modulo ?? (banner ? MODULO_DO_BANNER[banner] : null)));
  const files = [...(capa ? [capa.arquivo] : []), ...anexos];
  return {
    components: [container],
    flags: efemera ? MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral : MessageFlags.IsComponentsV2,
    ...(files.length ? { files } : {}),
    allowedMentions: { parse: [] }, // ninguém é marcado sem querer; quem marca passa o próprio
  };
}

/** Módulo da tela: dá o cabeçalho da identidade (CABECALHOS em enfeites.ts). */
export type Modulo = keyof typeof CABECALHOS;
/** Cabeçalho que cada banner já indica (quem usa banner não precisa passar o módulo). */
const MODULO_DO_BANNER: Record<string, Modulo> = {
  banco: "banco", trabalho: "sistema", lojas: "colecao", dar: "social", trocar: "social", pontos: "perfil",
  fichas: "ficha", ficha_resumo: "ficha", ficha_edicao: "ficha", ficha_enviada: "ficha", ficha_aprovada: "ficha", aparencias: "ficha",
  suporte: "sistema", aniversarios: "social", niveis: "perfil", cargos: "menu", cores: "menu", sugestoes: "social",
  boas_vindas: "midara", regras: "midara", guia: "menu", anuncios: "midara",
};

export interface OpcoesCartao {
  /** id do banner em assets/banners/ (capa no topo). */
  banner?: string | null;
  /** Módulo da tela (cabeçalho da identidade); sem ele, vale o do banner. */
  modulo?: Modulo | null;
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
