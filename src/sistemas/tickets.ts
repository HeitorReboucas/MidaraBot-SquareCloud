// Sistema de TICKETS (suporte e denúncias em sigilo), no molde do Umamusume:
// cada caso vira um TÓPICO PRIVADO no canal 🎫・suporte, que só a pessoa e a
// equipe (quem gerencia tópicos) veem. A equipe é avisada no 🚨・denúncias
// (staff) com marcação do Moderator; "Encerrar (staff)" tranca e arquiva.
//
// Estado em dados/tickets.json: { [threadId]: { usuario, tipo, status, alerta, abertoEm, encerradoPor? } }.
// Toda mensagem sai em container (CLAUDE.md, regra 1). O caso abre com uma FAIXA EM IMAGEM (ui/ticket-imagem.ts,
// 27/11/2026): tipo, quem abriu, quando e a situação; a mensagem do tópico e o aviso da equipe são editados
// (com a imagem nova) quando o caso é encerrado. Se a imagem falhar, volta o título em texto.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  AttachmentBuilder,
  ButtonStyle,
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  ThreadAutoArchiveDuration,
  type ButtonInteraction,
} from "discord.js";
import {
  COR, aviso, botao, cartao, divisoria, edicao, imagem, linha, respiro, secao, texto, titulo, type CorNome, type OpcoesBotao, type Payload, type TipoAviso,
} from "../ui/container.ts";
import { descricaoDoTicket, desenharTicket, type DadosDoTicket } from "../ui/ticket-imagem.ts";
import { galhos, kaomoji, lista } from "../ui/enfeites.ts";
import { ARQUIVO_ESTADO, type Estado } from "../data/estado.ts";
import type { Ctx } from "../mensagens/tipos.ts";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ARQUIVO = path.join(RAIZ, "dados", "tickets.json");

export type TipoDeTicket = "denuncia" | "ficha" | "parceria" | "outro";

export interface DefinicaoDeTicket {
  nome: string;
  emoji: string;
  estilo: NonNullable<OpcoesBotao["estilo"]>;
  /** Chave do canal onde o tópico privado é aberto. */
  canal: string;
  resumo: string;
  instrucoes: string[];
}

/** Um caso em dados/tickets.json (a chave é o id do tópico). */
export interface Caso {
  usuario: string;
  tipo: TipoDeTicket;
  status: "aberto" | "encerrado";
  abertoEm: string;
  /** Id da mensagem de aviso no 🚨・denúncias. */
  alerta?: string;
  /** Id da mensagem de abertura dentro do tópico (editada ao encerrar). */
  abertura?: string;
  /** Nome de quem abriu, para a imagem (a menção fica no texto). */
  nome?: string;
  /** Nome de quem encerrou, para a imagem. */
  encerradoPorNome?: string;
  encerradoPor?: string;
  encerradoEm?: string;
}

const ehTipo = (t: string | undefined): t is TipoDeTicket => !!t && Object.hasOwn(TIPOS_DE_TICKET, t);

export const TIPOS_DE_TICKET: Record<TipoDeTicket, DefinicaoDeTicket> = {
  denuncia: {
    nome: "Denúncia", emoji: "🚨", estilo: ButtonStyle.Danger, canal: "suporte",
    resumo: "alguém quebrou as regras do servidor ou do RP",
    instrucoes: ["**Quem:** o nome ou a menção da pessoa", "**O que aconteceu:** com o máximo de detalhes", "**Onde e quando:** o canal e mais ou menos que horas", "**Provas:** anexe prints (mensagens podem ser apagadas)"],
  },
  ficha: {
    nome: "Ficha", emoji: "📜", estilo: ButtonStyle.Secondary, canal: "suporte",
    resumo: "ajuda ou dúvida com o seu personagem",
    instrucoes: ["**Nome do personagem**", "**Link da ficha**, se já postou", "**Sua dúvida** ou o que precisa ajustar"],
  },
  parceria: {
    nome: "Parceria", emoji: "🤝", estilo: ButtonStyle.Secondary, canal: "suporte",
    resumo: "divulgação e parcerias com outros servidores",
    instrucoes: ["**Link do servidor**", "**Tema e quantidade de membros**", "**Sua proposta**"],
  },
  outro: {
    nome: "Dúvida ou outro", emoji: "💌", estilo: ButtonStyle.Secondary, canal: "suporte",
    resumo: "qualquer coisa que precise falar só com a equipe",
    instrucoes: ["**Explique o assunto** com calma; a equipe responde por aqui"],
  },
};

// ---------------- Estado ----------------

const ler = (): Record<string, Caso> => (existsSync(ARQUIVO) ? JSON.parse(readFileSync(ARQUIVO, "utf8")) : {});
const gravar = (d: Record<string, Caso>) => {
  mkdirSync(path.dirname(ARQUIVO), { recursive: true });
  writeFileSync(ARQUIVO, JSON.stringify(d, null, 2) + "\n");
};
const ids = (): Estado => JSON.parse(readFileSync(ARQUIVO_ESTADO, "utf8"));

// ---------------- Cartões ----------------

/** Painel fixo do 🎫・suporte, com um botão por tipo de ticket. */
export function painelDeTickets(ctx: Ctx): Payload {
  const tipos = Object.entries(TIPOS_DE_TICKET).filter(([, t]) => t.canal === "suporte");
  return cartao("central", [
    texto(`Aqui você fala com a equipe **em sigilo**: só você e a equipe veem a conversa ${kaomoji("fofo", "tickets")}`),
    divisoria(),
    secao("🎫", "Como funciona", galhos([
      "Escolha abaixo o **tipo** do seu caso",
      "O bot abre um **tópico privado** só seu com a equipe",
      "Conte tudo com detalhes e **anexe prints**",
      "A equipe responde por lá e **encerra** quando resolver",
    ])),
    divisoria(),
    secao("📂", "Tipos", lista(tipos.map(([, t]) => `${t.emoji} **${t.nome}** — ${t.resumo}`), "fita")),
    texto(`-# Denúncia falsa também quebra as regras. Um caso aberto por vez. Equipe: ${ctx.r("moderator")} ${ctx.r("helper")}`),
    respiro(),
    linha(...tipos.map(([chave, t]) => botao({ id: `ticket:abrir:${chave}`, rotulo: t.nome, emoji: t.emoji, estilo: t.estilo }))),
  ], { banner: "suporte" });
}

/** "27/11/2026 às 14:32" no horário de Brasília. */
const FORMATO_DATA = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
export function dataBR(iso: string | undefined): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return "—";
  const p = Object.fromEntries(FORMATO_DATA.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} às ${p.hour}:${p.minute}`;
}

/** O caso e o id do tópico (o fim do id é o número do caso na imagem). */
export interface InfoDoCaso {
  threadId: string;
  caso: Caso;
}

/** A faixa em imagem do caso (anexo "ticket.webp"); null se o desenho falhar (o cartão volta ao título em texto). */
async function faixaDoCaso(cor: CorNome, info: InfoDoCaso) {
  const { caso, threadId } = info;
  const t = TIPOS_DE_TICKET[caso.tipo];
  const dados: DadosDoTicket = {
    cor: COR[cor],
    tipo: { emoji: t.emoji, nome: t.nome },
    caso: `#${threadId.slice(-5)}`,
    quem: caso.nome ?? "alguém",
    abertoEm: dataBR(caso.abertoEm),
    status: caso.status,
    encerrado: caso.status === "encerrado" ? { por: caso.encerradoPorNome ?? "a equipe", em: dataBR(caso.encerradoEm) } : null,
  };
  try {
    const buf = await desenharTicket(dados);
    return { componente: imagem("attachment://ticket.webp", descricaoDoTicket(dados)), arquivo: new AttachmentBuilder(buf, { name: "ticket.webp" }) };
  } catch (e) {
    console.error("Imagem do ticket:", e);
    return null;
  }
}

/** Mensagem de abertura no tópico privado. Encerrado, o botão fica desligado (o caso não reabre). */
export async function cartaoDeAbertura(info: InfoDoCaso): Promise<Payload> {
  const { caso } = info;
  const t = TIPOS_DE_TICKET[caso.tipo];
  const faixa = await faixaDoCaso("central", info);
  return cartao("central", [
    faixa ? faixa.componente : titulo(t.emoji, t.nome, "Tópico privado: só você e a equipe veem", "fita"),
    texto(`Olá, <@${caso.usuario}>! ${kaomoji("fofo", caso.usuario)}`),
    secao("📝", "Para agilizar, envie aqui", lista(t.instrucoes, "coracao")),
    texto("-# Quando o caso for resolvido, a equipe encerra o tópico."),
    linha(botao({ id: "ticket:encerrar", rotulo: "Encerrar (equipe)", emoji: "🔒", desativado: caso.status === "encerrado" })),
  ], { anexos: faixa ? [faixa.arquivo] : [] });
}

/** Aviso no 🚨・denúncias da equipe (editado quando o caso é encerrado). */
export async function cartaoDeAlerta(info: InfoDoCaso, moderador: string | undefined): Promise<Payload> {
  const { caso, threadId } = info;
  const t = TIPOS_DE_TICKET[caso.tipo];
  if (caso.status === "encerrado") {
    const faixa = await faixaDoCaso("sucesso", info);
    return cartao("sucesso", [
      faixa ? faixa.componente : titulo("🔒", `Encerrado: ${t.nome}`, null, null),
      texto(`Aberto por <@${caso.usuario}> em <#${threadId}>.\nEncerrado por <@${caso.encerradoPor}>.`),
    ], { anexos: faixa ? [faixa.arquivo] : [] });
  }
  const faixa = await faixaDoCaso("staff", info);
  return cartao("staff", [
    faixa ? faixa.componente : titulo(t.emoji, `Novo ticket: ${t.nome}`, null, null),
    texto(`<@&${moderador}>, novo caso para atender.\nAberto por <@${caso.usuario}> em <#${threadId}>.`),
  ], { anexos: faixa ? [faixa.arquivo] : [] });
}

// ---------------- Botões ----------------

const efemera = (tipo: TipoAviso, frase: string) => cartao("aviso", [aviso(tipo, frase)], { efemera: true });

/** Trata os botões `ticket:*`. Devolve true se o clique era deste sistema. */
export async function tratarBotaoDeTicket(interaction: ButtonInteraction): Promise<boolean> {
  if (!interaction.customId.startsWith("ticket:")) return false;
  const [, acao, tipo] = interaction.customId.split(":");
  const guild = interaction.guild;
  if (!guild) return true; // botão fora de servidor: nada a fazer
  const estado = ids();
  const tickets = ler();

  if (acao === "encerrar") {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageThreads)) {
      await interaction.reply(efemera("bloqueio", "Só a equipe pode encerrar um ticket."));
      return true;
    }
    const topico = interaction.channel;
    const caso = topico ? tickets[topico.id] : null;
    if (!topico?.isThread() || !caso || caso.status !== "aberto") {
      await interaction.reply(efemera("aviso", "Este ticket já foi encerrado."));
      return true;
    }
    caso.status = "encerrado";
    caso.encerradoPor = interaction.user.id;
    caso.encerradoPorNome = interaction.user.displayName;
    caso.encerradoEm = new Date().toISOString();
    gravar(tickets);
    // Desenhar leva um instante: responde antes (o Discord dá 3 s) e edita as mensagens depois.
    await interaction.reply(cartao("sucesso", [aviso("sucesso", `Ticket encerrado por <@${interaction.user.id}>. Obrigado por avisar!`)]));
    // Caso antigo (de antes da imagem) não guardou o nome de quem abriu: busca agora.
    if (!caso.nome) {
      caso.nome = (await interaction.client.users.fetch(caso.usuario).catch(() => null))?.displayName;
      if (caso.nome) gravar(tickets);
    }
    const info: InfoDoCaso = { threadId: topico.id, caso };
    const staff = await guild.channels.fetch(estado.canais.staff_denuncias!).catch(() => null);
    if (caso.alerta && staff?.isTextBased()) {
      // edicao(): manda a imagem nova e tira a antiga (attachments: []); a menção não se repete (parse: []).
      await staff.messages.edit(caso.alerta, edicao(await cartaoDeAlerta(info, estado.cargos.moderator))).catch((e) => console.error("Aviso do ticket:", e));
    }
    // A abertura no tópico mostra ENCERRADO (antes de arquivar: tópico arquivado não aceita edição).
    if (caso.abertura) await topico.messages.edit(caso.abertura, edicao(await cartaoDeAbertura(info))).catch((e) => console.error("Abertura do ticket:", e));
    await topico.setLocked(true).catch(() => {});
    await topico.setArchived(true).catch(() => {});
    return true;
  }

  if (acao !== "abrir" || !ehTipo(tipo)) return true;
  const t = TIPOS_DE_TICKET[tipo];
  const aberto = Object.entries(tickets).find(([, c]) => c.usuario === interaction.user.id && c.status === "aberto");
  if (aberto) {
    await interaction.reply(efemera("aviso", `Você já tem um ticket aberto: <#${aberto[0]}>. Continue por lá.`));
    return true;
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const canal = await guild.channels.fetch(estado.canais[t.canal]!).catch(() => null);
  if (!canal || canal.type !== ChannelType.GuildText) {
    await interaction.editReply(cartao("erro", [aviso("erro", "Não encontrei o canal do ticket. Avise a equipe.")]));
    return true;
  }
  const topico = await canal.threads.create({
    name: `${t.emoji} ${t.nome} · ${interaction.user.username}`.slice(0, 100),
    type: ChannelType.PrivateThread,
    invitable: false, // só a equipe chama mais gente
    autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
  });
  await topico.members.add(interaction.user.id);
  const caso: Caso = { usuario: interaction.user.id, tipo, status: "aberto", abertoEm: new Date().toISOString(), nome: interaction.user.displayName };
  const info: InfoDoCaso = { threadId: topico.id, caso };
  const abertura = await topico.send({ ...(await cartaoDeAbertura(info)), allowedMentions: { users: [interaction.user.id] } });
  caso.abertura = abertura.id;

  tickets[topico.id] = caso;
  const staff = await guild.channels.fetch(estado.canais.staff_denuncias!).catch(() => null);
  if (staff?.isSendable()) {
    const moderador = estado.cargos.moderator;
    const alerta = await staff.send({ ...(await cartaoDeAlerta(info, moderador)), allowedMentions: { roles: moderador ? [moderador] : [] } });
    caso.alerta = alerta.id;
  }
  gravar(tickets);
  await interaction.editReply(cartao("sucesso", [aviso("sucesso", `Seu ticket foi aberto **em sigilo**: <#${topico.id}>. Conte tudo por lá.`)]));
  return true;
}
