// ENTRADA E SAÍDA (pedido do dono, 27/11/2026): toda vez que alguém entra no servidor, um cartão de boas-vindas
// no 🛬・chegadas marcando a pessoa; quando alguém sai, um cartão de despedida no 🛫・partidas (sem marcar). Os dois
// canais ficam na categoria 🛎️ RECEPÇÃO.
// Bots não ganham cartão. Precisa da intent GuildMembers (Server Members Intent, ligada no Developer Portal) e do
// partial GuildMember (quem saiu sem estar no cache chega incompleto, mas com o usuário).

import { escapeMarkdown, type GuildMember, type PartialGuildMember } from "discord.js";
import { lerEstado } from "../data/estado.ts";
import { MARCA } from "../data/marca.ts";
import { cartao, divisoria, rodape, secao, texto, tituloComIcone, type Payload } from "../ui/container.ts";
import { DIVISORIAS, galhos, kaomoji } from "../ui/enfeites.ts";

const canal = (chave: string) => {
  const id = lerEstado().canais[chave];
  return id ? `<#${id}>` : `#${chave}`;
};

/** Nome com o markdown escapado (asterisco, sublinhado... no apelido não quebram o cartão). */
const limpo = (s: string) => escapeMarkdown(s.trim()) || "alguém";

export function cartaoDeEntrada(m: { id: string; nome: string; usuario: string; avatar: string; total: number }): Payload {
  const p = cartao("info", [
    tituloComIcone(m.avatar, "🌸", `Bem-vindo(a), ${limpo(m.nome)}!`, `Morador(a) nº ${m.total.toLocaleString("pt-BR")} de ${MARCA.nome}`),
    divisoria(),
    texto(`<@${m.id}> acabou de descer do trem e chegou à cidade ${kaomoji("animado", m.id)}\nQue bom ter você aqui: a sua história começa agora ♡`),
    secao("🗺️", "Primeiros passos", galhos([
      `Leia as ${canal("regras")}`,
      `Passeie pelo ${canal("guia")}`,
      `Diga oi em ${canal("apresentacoes")}`,
      `Crie seu personagem em ${canal("fichas")}`,
    ])),
    texto(`${DIVISORIAS.coracao}\n-# Dúvidas? Abra um ticket em ${canal("suporte")} ${kaomoji("fofo", m.usuario)}`),
  ], { modulo: "midara" });
  // Só a pessoa que entrou é marcada (o cartão bloqueia todas as menções por padrão).
  return { ...p, allowedMentions: { users: [m.id] } };
}

export function cartaoDeSaida(m: { id: string; nome: string; usuario: string; avatar: string; total: number }): Payload {
  return cartao("info", [
    tituloComIcone(m.avatar, "🍂", `Até logo, ${limpo(m.nome)}`, `\`@${m.usuario}\` ・ agora somos ${m.total.toLocaleString("pt-BR")}`),
    divisoria(),
    texto(`**${limpo(m.nome)}** pegou o último trem e saiu da cidade ${kaomoji("triste", m.id)}\nAs portas de ${MARCA.nome} continuam abertas: se voltar, a sua história espera por você.`),
    rodape("Boa viagem", "tchau", m.usuario),
  ], { modulo: "midara" });
}

const dados = (m: GuildMember | PartialGuildMember) => ({
  id: m.id,
  nome: m.displayName ?? m.user.displayName ?? m.user.username,
  usuario: m.user.username,
  avatar: m.displayAvatarURL({ extension: "png", size: 256 }),
  total: m.guild.memberCount,
});

async function postar(m: GuildMember | PartialGuildMember, chave: "chegadas" | "partidas", payload: Payload) {
  const id = lerEstado().canais[chave];
  if (!id) return;
  const ch = await m.guild.channels.fetch(id).catch(() => null);
  if (ch?.isSendable()) await ch.send(payload);
}

export async function aoEntrar(m: GuildMember) {
  if (m.user.bot) return;
  await postar(m, "chegadas", cartaoDeEntrada(dados(m)));
}

export async function aoSair(m: GuildMember | PartialGuildMember) {
  if (m.user.bot) return;
  await postar(m, "partidas", cartaoDeSaida(dados(m)));
}
