// 🚀 BOOSTS (pedido do dono, 30/11/2026: "cria um chat pra boost pra mandar os boost que vão tendo"). Cada boost do servidor vira
// um cartão no 🚀・boosts (categoria 💎 LOJA) e entra na CONTAGEM de quem impulsionou (base das recompensas por 1, 2 e 3+ boosts,
// ainda descritas no 🚀・recompensas-booster).
//
// Como o bot sabe: o Discord só avisa CADA boost (o 2º e o 3º da mesma pessoa também) pela mensagem de sistema do "canal de
// sistema" do servidor. Por isso, ao ligar, se o servidor não tem canal de sistema, o bot aponta para o 🚀・boosts deixando só os
// avisos de boost (`garantirCanalDeBoosts`); quando a mensagem do Discord chega, o bot posta o cartão e apaga a do Discord. Se
// alguém tirar o canal de sistema, o bot ainda pega o PRIMEIRO boost (o membro ganha o "impulsionando desde") e o fim de todos.
// Limite do Discord: ele não avisa quando a pessoa tira SÓ um de vários boosts; a contagem zera quando ela deixa de impulsionar.

import { GuildSystemChannelFlags, MessageType, type Guild, type GuildMember, type Message, type PartialGuildMember } from "discord.js";
import { colecao } from "../data/banco.ts";
import { lerEstado } from "../data/estado.ts";
import { cartao, secaoComIcone, texto } from "../ui/container.ts";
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
}
/** id = o usuário. Em PROTEGIDAS (reset.ts): é da PESSOA, não do personagem. */
export const BOOSTERS = colecao<Booster>("boosters");
export const boosterDe = (u: string): Booster => BOOSTERS.pegar(u) ?? { ativos: 0, total: 0, desde: null };

const TIPOS_DE_BOOST = new Set<MessageType>([MessageType.GuildBoost, MessageType.GuildBoostTier1, MessageType.GuildBoostTier2, MessageType.GuildBoostTier3]);

/** Soma um boost na conta da pessoa (função pura de dados, para o teste). */
export function contarBoost(u: string, agora = Date.now()): Booster {
  const b = boosterDe(u);
  return BOOSTERS.gravar(u, { ...b, ativos: b.ativos + 1, total: b.total + 1, desde: b.desde ?? agora, ultimoCartao: agora });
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
  const b = contarBoost(membro.id);
  await postarCartao(m.guild, membro, b);
  if (m.channelId === lerEstado().canais.boosts) await m.delete().catch(() => {});
  return true;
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
    if (m.premiumSinceTimestamp && b.ativos === 0) BOOSTERS.gravar(m.id, { ...b, ativos: 1, total: b.total + 1, desde: m.premiumSinceTimestamp });
    else if (!m.premiumSinceTimestamp && b.ativos > 0) pararDeImpulsionar(m.id);
  }
}
