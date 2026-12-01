// 🚀 BOOSTS (pedido do dono, 30/11/2026: "cria um chat pra boost pra mandar os boost que vão tendo"). Cada boost do servidor vira
// um cartão no 🚀・boosts (categoria 💎 LOJA) e entra na CONTAGEM de quem impulsionou (base das recompensas por 1, 2 e 3+ boosts,
// ainda descritas no 🚀・recompensas-booster).
//
// Como o bot sabe: o Discord só avisa CADA boost (o 2º e o 3º da mesma pessoa também) pela mensagem de sistema do "canal de
// sistema" do servidor. Por isso, ao ligar, se o servidor não tem canal de sistema, o bot aponta para o 🚀・boosts deixando só os
// avisos de boost (`garantirCanalDeBoosts`); quando a mensagem do Discord chega, o bot posta o cartão e apaga a do Discord. Se
// alguém tirar o canal de sistema, o bot ainda pega o PRIMEIRO boost (o membro ganha o "impulsionando desde") e o fim de todos.
// Limite do Discord: ele não avisa quando a pessoa tira SÓ um de vários boosts; a contagem zera quando ela deixa de impulsionar.
// Bot desligado (pedido do dono, 01/12/2026): ao ligar, `recuperarBoostsPerdidos` relê os últimos avisos do canal de sistema e
// conta (com cartão) os que chegaram enquanto ele estava fora; `vistoAte` impede contar o mesmo aviso duas vezes.

import { GuildSystemChannelFlags, MessageFlags, MessageType, type Guild, type GuildMember, type Interaction, type Message, type PartialGuildMember } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { PREMIUM } from "./onyra.ts";
import { lerEstado } from "../data/estado.ts";
import { aviso, cartao, secaoComIcone, texto } from "../ui/container.ts";
import { kaomoji } from "../ui/enfeites.ts";

export interface Booster {
  /** Boosts ativos que o bot contou (cada aviso soma; zera quando a pessoa deixa de impulsionar). */
  ativos: number;
  /** Total de boosts contados desde sempre. */
  total: number;
  /** Desde quando impulsiona sem parar (ms), ou null. */
  desde: number | null;
  /** Último cartão postado (ms): evita o cartão em dobro quando o aviso do Discord e a mudança do membro chegam juntos. */
  ultimoCartao?: number;
  /** Hora (ms) do último aviso de boost já contado: aviso com hora até aqui não conta de novo (recuperação ao ligar). */
  vistoAte?: number;
  /** O dia (Brasília, AAAA-MM-DD) do último resgate da Onyra de booster, e quanto já resgatou no total. */
  resgate?: string;
  resgatado?: number;
}
/** id = o usuário. Em PROTEGIDAS (reset.ts): é da PESSOA, não do personagem. */
export const BOOSTERS = colecao<Booster>("boosters");
export const boosterDe = (u: string): Booster => BOOSTERS.pegar(u) ?? { ativos: 0, total: 0, desde: null };

const TIPOS_DE_BOOST = new Set<MessageType>([MessageType.GuildBoost, MessageType.GuildBoostTier1, MessageType.GuildBoostTier2, MessageType.GuildBoostTier3]);

/** Soma um boost na conta da pessoa (função pura de dados, para o teste). `quando` = a hora do aviso do Discord. */
export function contarBoost(u: string, agora = Date.now(), quando = agora): Booster {
  const b = boosterDe(u);
  return BOOSTERS.gravar(u, { ...b, ativos: b.ativos + 1, total: b.total + 1, desde: b.desde ?? quando, ultimoCartao: agora, vistoAte: Math.max(b.vistoAte ?? 0, quando) });
}

/** Folga entre o "impulsionando desde" do Discord e a hora do aviso dele (chegam quase juntos). */
const FOLGA_DO_AVISO = 60_000;
/**
 * Um aviso de boost (hora `quando`) de quem impulsiona desde `desde` ainda não foi contado? Não conta o que é de antes da
 * sequência de agora nem o que o bot já viu (`vistoAte`; contagem antiga sem ele: até o último cartão ou o começo, com folga).
 */
export function avisoNovo(b: Booster, quando: number, desde: number): boolean {
  if (quando < desde - FOLGA_DO_AVISO) return false;
  const visto = b.vistoAte ?? (b.ativos > 0 ? Math.max(b.ultimoCartao ?? 0, b.desde ?? 0) + FOLGA_DO_AVISO : 0);
  return quando > visto;
}
/** A pessoa deixou de impulsionar: os ativos zeram (o total fica). */
export function pararDeImpulsionar(u: string): Booster {
  const b = boosterDe(u);
  return BOOSTERS.gravar(u, { ...b, ativos: 0, desde: null });
}

const NIVEL = ["sem nível", "nível 1", "nível 2", "nível 3"] as const;

async function postarCartao(guild: Guild, membro: GuildMember, b: Booster) {
  const id = lerEstado().canais.boosts;
  const canal = id ? await guild.channels.fetch(id).catch(() => null) : null;
  if (!canal?.isSendable()) return;
  const total = guild.premiumSubscriptionCount ?? 0;
  const quantos = b.ativos === 1 ? "o **primeiro** boost" : `o **${b.ativos}º** boost`;
  await canal.send({
    ...cartao(0xe4a3e8, [
      secaoComIcone(membro.displayAvatarURL({ size: 256, extension: "png" }), `🚀 ${membro.displayName} impulsionou o Midara!`, [
        `<@${membro.id}>, obrigado! ${kaomoji("animado", membro.id)} Este é ${quantos} dela(e) agora.`,
        `O servidor tem **${total}** boost${total === 1 ? "" : "s"} ・ ${NIVEL[guild.premiumTier] ?? `nível ${guild.premiumTier}`}`,
      ], null, membro.displayName),
      texto(`-# As recompensas de quem impulsiona ficam no ${lerEstado().canais.recompensas_boost ? `<#${lerEstado().canais.recompensas_boost}>` : "🚀 recompensas-booster"} ♡`),
    ]),
    allowedMentions: { users: [membro.id] },
  });
}

/** Mensagem do canal de sistema: se é aviso de boost, conta, posta o cartão e apaga a do Discord. */
export async function aoAvisoDeBoost(m: Message): Promise<boolean> {
  if (!m.guild || !TIPOS_DE_BOOST.has(m.type)) return false;
  const membro = m.member ?? (await m.guild.members.fetch(m.author.id).catch(() => null));
  if (!membro) return true;
  const visto = boosterDe(membro.id).vistoAte;
  if (visto === undefined || m.createdTimestamp > visto) await postarCartao(m.guild, membro, contarBoost(membro.id, Date.now(), m.createdTimestamp));
  if (m.channelId === lerEstado().canais.boosts) await m.delete().catch(() => {});
  return true;
}

/**
 * Ao ligar, ANTES de `contarBoostersAtuais`: os avisos de boost que chegaram com o bot desligado (os últimos 100 do canal de
 * sistema; no 🚀・boosts, os que o bot ainda não trocou pelo cartão) são contados e ganham o cartão, do mais antigo ao mais novo.
 * Só de quem ainda impulsiona, e só os da sequência de agora.
 */
export async function recuperarBoostsPerdidos(guild: Guild): Promise<number> {
  const canal = guild.systemChannelId ? await guild.channels.fetch(guild.systemChannelId).catch(() => null) : null;
  if (!canal?.isTextBased()) return 0;
  const mensagens = await canal.messages.fetch({ limit: 100 }).catch(() => null);
  if (!mensagens) return 0;
  const avisos = [...mensagens.values()].filter((m) => TIPOS_DE_BOOST.has(m.type)).sort((a, b) => a.createdTimestamp - b.createdTimestamp);
  let contados = 0;
  for (const m of avisos) {
    const membro = await guild.members.fetch({ user: m.author.id, force: true }).catch(() => null);
    if (!membro?.premiumSinceTimestamp || !avisoNovo(boosterDe(membro.id), m.createdTimestamp, membro.premiumSinceTimestamp)) continue;
    await postarCartao(guild, membro, contarBoost(membro.id, Date.now(), m.createdTimestamp));
    if (m.channelId === lerEstado().canais.boosts) await m.delete().catch(() => {});
    contados++;
  }
  if (contados) console.log(`Boosts: ${contados} aviso(s) de quando o bot estava desligado contado(s).`);
  return contados;
}

/** Mudança do membro: começou a impulsionar (sem aviso do Discord em 20 s, conta o 1º) ou parou de vez (zera). */
export async function aoMudarBooster(antes: GuildMember | PartialGuildMember, depois: GuildMember): Promise<void> {
  const era = antes.partial ? null : antes.premiumSinceTimestamp;
  const agora = depois.premiumSinceTimestamp;
  if (era && !agora) return void pararDeImpulsionar(depois.id);
  if (!era && agora && !antes.partial) {
    await new Promise((r) => setTimeout(r, 20_000));
    const b = boosterDe(depois.id);
    if (b.ultimoCartao && Date.now() - b.ultimoCartao < 2 * 60_000) return; // o aviso do Discord já contou
    await postarCartao(depois.guild, depois, contarBoost(depois.id));
  }
}

/**
 * Ao ligar: servidor SEM canal de sistema → o 🚀・boosts vira o canal de sistema, só com os avisos de boost (entrada de membro,
 * dicas, figurinhas e assinaturas de cargo desligadas: a recepção tem os cartões dela). Se a equipe já escolheu outro, não mexe.
 */
export async function garantirCanalDeBoosts(guild: Guild): Promise<void> {
  const id = lerEstado().canais.boosts;
  if (!id || guild.systemChannelId) return;
  await guild.edit({
    systemChannel: id,
    systemChannelFlags: GuildSystemChannelFlags.SuppressJoinNotifications | GuildSystemChannelFlags.SuppressGuildReminderNotifications
      | GuildSystemChannelFlags.SuppressJoinNotificationReplies | GuildSystemChannelFlags.SuppressRoleSubscriptionPurchaseNotifications
      | GuildSystemChannelFlags.SuppressRoleSubscriptionPurchaseNotificationReplies,
  });
  console.log("Boosts: o 🚀・boosts virou o canal de sistema (só os avisos de boost).");
}

/** Quem tem o cargo de booster agora e o bot ainda não contou: conta 1 (sem cartão), para a base das recompensas. */
export async function contarBoostersAtuais(guild: Guild): Promise<void> {
  const membros = await guild.members.fetch().catch(() => null);
  if (!membros) return;
  for (const m of membros.values()) {
    const b = boosterDe(m.id);
    if (m.premiumSinceTimestamp && b.ativos === 0) BOOSTERS.gravar(m.id, { ...b, ativos: 1, total: b.total + 1, desde: m.premiumSinceTimestamp, vistoAte: m.premiumSinceTimestamp + FOLGA_DO_AVISO });
    else if (!m.premiumSinceTimestamp && b.ativos > 0) pararDeImpulsionar(m.id);
  }
}

// ---------------- 🎁 Recompensas (pedido do dono, 30/11/2026) ----------------
// Por boost ativo: 💎 10 por dia, resgatável no 🎁・recompensas-booster, e 5% de desconto nos pacotes (no valor do Pix).
// Acumula até 2 boosts (💎 20 por dia e 10%). Dia que não resgata não acumula.

export const ONYRA_POR_BOOST_POR_DIA = 10;
export const DESCONTO_POR_BOOST = 5;
export const BOOSTS_QUE_CONTAM = 2;

/** Está impulsionando AGORA? Pergunta ao Discord (força a busca: o cache pode estar velho). */
export async function estaImpulsionando(guild: Guild, u: string): Promise<boolean> {
  const membro = await guild.members.fetch({ user: u, force: true }).catch(() => null);
  return Boolean(membro?.premiumSinceTimestamp);
}

/** Quantos boosts valem para as recompensas: só quem está impulsionando agora; a contagem do bot, de 1 até 2. */
export function boostsQueContam(u: string, impulsionando: boolean): number {
  if (!impulsionando) return 0;
  return Math.min(BOOSTS_QUE_CONTAM, Math.max(1, boosterDe(u).ativos));
}
export const descontoDosBoosts = (boosts: number) => Math.min(BOOSTS_QUE_CONTAM, boosts) * DESCONTO_POR_BOOST;
/** O dia em Brasília (o resgate vira à meia-noite de lá). */
export const diaDeBrasilia = (agora = Date.now()) => new Date(agora - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
export const jaResgatouHoje = (u: string, agora = Date.now()) => BOOSTERS.pegar(u)?.resgate === diaDeBrasilia(agora);

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };

/** Resgata a Onyra do dia (uma vez por dia de Brasília). */
export function resgatarDoBoost(u: string, boosts: number, agora = Date.now()): Resultado<{ onyra: number }> {
  if (boosts <= 0) return { ok: false, erro: "As recompensas são de quem está impulsionando o servidor agora." };
  return transacao(() => {
    const b = boosterDe(u);
    const hoje = diaDeBrasilia(agora);
    if (b.resgate === hoje) return { ok: false as const, erro: "Você já resgatou hoje. Volta à meia-noite (horário de Brasília)." };
    const onyra = boosts * ONYRA_POR_BOOST_POR_DIA;
    const p = PREMIUM.pegar(u) ?? { gemas: 0 };
    PREMIUM.gravar(u, { ...p, gemas: p.gemas + onyra, ganhas: (p.ganhas ?? 0) + onyra });
    BOOSTERS.gravar(u, { ...b, resgate: hoje, resgatado: (b.resgatado ?? 0) + onyra });
    return { ok: true as const, onyra };
  });
}

/** Trata `boost:*` (o painel do 🎁・recompensas-booster): resgatar e ver como está. Sempre só para quem clicou. */
export async function tratarBoost(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("boost:") || !i.isButton() || !i.inGuild() || !i.guild) return false;
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const boosts = boostsQueContam(i.user.id, await estaImpulsionando(i.guild, i.user.id));
  const recado = id === "boost:resgatar" ? resgatarDoBoost(i.user.id, boosts) : null;
  const n = (x: number) => x.toLocaleString("pt-BR");
  const amanha = Math.floor((Date.parse(`${diaDeBrasilia()}T03:00:00Z`) + 24 * 60 * 60 * 1000) / 1000);
  const estado = boosts
    ? [
      `🚀 Boosts que contam: **${boosts}**${boosts < BOOSTS_QUE_CONTAM ? ` (com ${BOOSTS_QUE_CONTAM} boosts: 💎 ${n(BOOSTS_QUE_CONTAM * ONYRA_POR_BOOST_POR_DIA)} por dia e ${descontoDosBoosts(BOOSTS_QUE_CONTAM)}% de desconto)` : " (o máximo)"}`,
      `💎 **${n(boosts * ONYRA_POR_BOOST_POR_DIA)} Onyra por dia** ・ ${jaResgatouHoje(i.user.id) ? `próximo resgate <t:${amanha}:R>` : "o de hoje está esperando"}`,
      `🏷️ **${descontoDosBoosts(boosts)}% de desconto** nos pacotes da 💎 loja (já sai no valor do Pix)`,
      `💜 Total resgatado: 💎 ${n(boosterDe(i.user.id).resgatado ?? 0)}`,
    ].join("\n")
    : `O Discord diz que você não está impulsionando o servidor agora (se acabou de impulsionar, tente de novo em 1 minuto; se o boost venceu ou foi para outro servidor, confira em Configurações → Nitro). Com 1 boost: 💎 ${ONYRA_POR_BOOST_POR_DIA} por dia e ${DESCONTO_POR_BOOST}% de desconto nos pacotes; com ${BOOSTS_QUE_CONTAM}: 💎 ${BOOSTS_QUE_CONTAM * ONYRA_POR_BOOST_POR_DIA} e ${descontoDosBoosts(BOOSTS_QUE_CONTAM)}%.`;
  await i.editReply(cartao(recado?.ok ? "sucesso" : 0xe4a3e8, [
    recado ? aviso(recado.ok ? "sucesso" : "erro", recado.ok ? `+💎 ${n(recado.onyra)} Onyra! Obrigado por impulsionar ♡` : recado.erro) : null,
    texto(estado),
  ], { efemera: true, modulo: "premium" }));
  return true;
}
