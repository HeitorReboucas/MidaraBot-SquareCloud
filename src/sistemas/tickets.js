// Sistema de TICKETS (suporte e denúncias em sigilo), no molde do Umamusume:
// cada caso vira um TÓPICO PRIVADO no canal 🎫・suporte, que só a pessoa e a
// equipe (quem gerencia tópicos) veem. A equipe é avisada no 🚨・denúncias
// (staff) com marcação do Moderator; "Encerrar (staff)" tranca e arquiva.
//
// Estado em dados/tickets.json: { [threadId]: { usuario, tipo, status, alerta, abertoEm, encerradoPor? } }.
// Toda mensagem sai em container (CLAUDE.md, regra 1).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ButtonStyle, ChannelType, MessageFlags, PermissionFlagsBits, ThreadAutoArchiveDuration } from "discord.js";
import { aviso, botao, cartao, divisoria, linha, respiro, rodape, secao, texto, titulo } from "../ui/container.js";
import { galhos, kaomoji, lista } from "../ui/enfeites.js";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ARQUIVO = path.join(RAIZ, "dados", "tickets.json");
const ARQUIVO_ESTADO = path.join(RAIZ, "dados", "estado.json");

export const TIPOS_DE_TICKET = {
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

const ler = () => (existsSync(ARQUIVO) ? JSON.parse(readFileSync(ARQUIVO, "utf8")) : {});
const gravar = (d) => {
  mkdirSync(path.dirname(ARQUIVO), { recursive: true });
  writeFileSync(ARQUIVO, JSON.stringify(d, null, 2) + "\n");
};
const ids = () => JSON.parse(readFileSync(ARQUIVO_ESTADO, "utf8"));

// ---------------- Cartões ----------------

/** Painel fixo do 🎫・suporte, com um botão por tipo de ticket. */
export function painelDeTickets(ctx) {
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

function cartaoDeAbertura(tipo, usuario) {
  const t = TIPOS_DE_TICKET[tipo];
  return cartao("central", [
    titulo(t.emoji, t.nome, "Tópico privado: só você e a equipe veem", "fita"),
    texto(`Olá, <@${usuario}>! ${kaomoji("fofo", usuario)}`),
    secao("📝", "Para agilizar, envie aqui", lista(t.instrucoes, "coracao")),
    texto("-# Quando o caso for resolvido, a equipe encerra o tópico."),
    linha(botao({ id: "ticket:encerrar", rotulo: "Encerrar (equipe)", emoji: "🔒" })),
  ]);
}

function cartaoDeAlerta(tipo, usuario, threadId, encerradoPor) {
  const t = TIPOS_DE_TICKET[tipo];
  if (encerradoPor) {
    return cartao("sucesso", [
      titulo("🔒", `Encerrado: ${t.nome}`, null, null),
      texto(`Aberto por <@${usuario}> em <#${threadId}>.\nEncerrado por <@${encerradoPor}>.`),
    ]);
  }
  return cartao("staff", [
    titulo(t.emoji, `Novo ticket: ${t.nome}`, null, null),
    texto(`<@&${ids().cargos.moderator}>, novo caso para atender.\nAberto por <@${usuario}> em <#${threadId}>.`),
  ]);
}

// ---------------- Botões ----------------

const efemera = (tipo, frase) => cartao("aviso", [aviso(tipo, frase)], { efemera: true });

/** Trata os botões `ticket:*`. Devolve true se o clique era deste sistema. */
export async function tratarBotaoDeTicket(interaction) {
  if (!interaction.customId.startsWith("ticket:")) return false;
  const [, acao, tipo] = interaction.customId.split(":");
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
    caso.encerradoEm = new Date().toISOString();
    gravar(tickets);
    const staff = await interaction.guild.channels.fetch(estado.canais.staff_denuncias).catch(() => null);
    if (caso.alerta && staff?.isTextBased()) {
      const p = cartaoDeAlerta(caso.tipo, caso.usuario, topico.id, interaction.user.id);
      await staff.messages.edit(caso.alerta, { components: p.components, allowedMentions: { parse: [] } }).catch(() => {});
    }
    await interaction.reply(cartao("sucesso", [aviso("sucesso", `Ticket encerrado por <@${interaction.user.id}>. Obrigado por avisar!`)]));
    await topico.setLocked(true).catch(() => {});
    await topico.setArchived(true).catch(() => {});
    return true;
  }

  const t = TIPOS_DE_TICKET[tipo];
  if (acao !== "abrir" || !t) return true;
  const aberto = Object.entries(tickets).find(([, c]) => c.usuario === interaction.user.id && c.status === "aberto");
  if (aberto) {
    await interaction.reply(efemera("aviso", `Você já tem um ticket aberto: <#${aberto[0]}>. Continue por lá.`));
    return true;
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const canal = await interaction.guild.channels.fetch(estado.canais[t.canal]).catch(() => null);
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
  await topico.send({ ...cartaoDeAbertura(tipo, interaction.user.id), allowedMentions: { users: [interaction.user.id] } });

  tickets[topico.id] = { usuario: interaction.user.id, tipo, status: "aberto", abertoEm: new Date().toISOString() };
  const staff = await interaction.guild.channels.fetch(estado.canais.staff_denuncias).catch(() => null);
  if (staff?.isSendable()) {
    const alerta = await staff.send({ ...cartaoDeAlerta(tipo, interaction.user.id, topico.id), allowedMentions: { roles: [estado.cargos.moderator] } });
    tickets[topico.id].alerta = alerta.id;
  }
  gravar(tickets);
  await interaction.editReply(cartao("sucesso", [aviso("sucesso", `Seu ticket foi aberto **em sigilo**: <#${topico.id}>. Conte tudo por lá.`)]));
  return true;
}
