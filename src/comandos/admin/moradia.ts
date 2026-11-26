// /admin moradia <ação>: a equipe na moradia (regra do dono: todo sistema tem o seu /admin), por comandos
// DIRETOS (sem painel, pedido do dono 25/11/2026):
//   ver usuario                          — moradias, hospedagem e matrícula
//   estudante usuario matriculado motivo — marca/desmarca estudante (o dormitório)
//   tirar usuario tipo motivo            — tira uma moradia (o canal some e o baú volta para a mochila; nada de dinheiro volta)
//   refazer-canal usuario tipo motivo    — refaz permissões e membros do canal
//   encerrar-hotel usuario motivo        — encerra a hospedagem do hotel e tranca o quarto
// Toda ação pede MOTIVO e vai para o 📋・logs.

import { MessageFlags, type SlashCommandSubcommandBuilder } from "discord.js";
import { MORADIAS, QUALIDADES, QUARTOS, ehTipo } from "../../data/moradias.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import { retratoDe } from "../../sistemas/mochila.ts";
import {
  ESTUDANTES, HOSPEDAGENS, cidadeDe, desocupar, ehEstudante, espacoDoBau, hospedagemDe, idDaMoradia, moradiaDe, moradiasDe, nomeDaMoradia, ocupadoNoBau,
} from "../../sistemas/moradia.ts";
import { apagarCanal, fecharQuarto, garantirCanal, sincronizarMatricula } from "../../sistemas/moradia-canais.ts";
import { registrar } from "../../sistemas/registro.ts";
import { cartao, divisoria, texto, tituloComIcone, type Payload } from "../../ui/container.ts";
import { anexos } from "../../ui/icone.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder } from "./comum.ts";

const nome = (u: string) => FICHAS.pegar(u)?.nome ?? `<@${u}>`;

async function telaDaMoradia(u: string): Promise<Payload> {
  const a = anexos();
  const minhas = moradiasDe(u).map(([, m]) => m);
  const h = hospedagemDe(u);
  const ativo = !!h && h.ate > Date.now();
  return cartao("staff", [
    tituloComIcone(await retratoDe(a, u, "🏠"), "🏠", `Moradia de ${nome(u)}`, `Vista da equipe ・ <@${u}>`, "brilho",
      `-# 🎓 ${ehEstudante(u) ? "Matriculado(a): usa o dormitório" : "Não é estudante matriculado(a)"}`),
    divisoria(),
    texto(minhas.length
      ? minhas.map((m) => `${MORADIAS[m.tipo].emoji} **${MORADIAS[m.tipo].nome}** ${QUALIDADES[m.qualidade].nome} ・ ${cidadeDe(m)} ・ ${m.privada ? "privada" : "aberta"} ・ baú ${ocupadoNoBau(m)}/${espacoDoBau(m)} ・ ${m.moradores.length} morador(es)${m.canal ? ` ・ <#${m.canal}>` : " ・ sem canal"}${m.atrasada ? " ・ ⚠️ atrasada" : ""}`).join("\n")
      : "-# Nenhuma moradia."),
    texto(h ? `🛎️ Hotel: ${QUARTOS[h.tipo].nome} ${ativo ? `até <t:${Math.floor(h.ate / 1000)}:f>` : "(vencido)"}` : "-# Sem hospedagem."),
    texto("-# Mudar: /admin moradia estudante, tirar, refazer-canal ou encerrar-hotel."),
  ], { anexos: a.lista, efemera: true });
}

/** Usuário + o tipo de moradia (os três tipos: apartamento, casa, mansão). */
const comTipo = (s: SlashCommandSubcommandBuilder) => comUsuario(s, "Dono da moradia")
  .addStringOption((o) => o.setName("tipo").setDescription("Qual moradia").setRequired(true)
    .addChoices(...Object.entries(MORADIAS).map(([valor, m]) => ({ name: `${m.emoji} ${m.nome}`, value: valor }))));

export const GRUPO_MORADIA: Grupo = {
  nome: "moradia",
  descricao: "Moradia: casas, hotel e estudantes (dormitório)",
  subcomandos: [
    {
      nome: "ver",
      descricao: "As moradias, a hospedagem e a matrícula de alguém",
      opcoes: (s) => comUsuario(s),
      async executar(i) {
        await i.reply(await telaDaMoradia(i.options.getUser("usuario", true).id));
      },
    },
    {
      nome: "estudante",
      descricao: "Marca ou desmarca alguém como estudante matriculado (usa o dormitório)",
      opcoes: (s) => comMotivo(comUsuario(s)
        .addBooleanOption((o) => o.setName("matriculado").setDescription("Sim: estudante; não: deixa de ser").setRequired(true))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const quer = i.options.getBoolean("matriculado", true);
        const era = ehEstudante(u);
        if (era === quer) return responder(i, "info", `${nome(u)} ${era ? "já é" : "já não é"} estudante.`);
        if (quer) ESTUDANTES.gravar(u, { desde: Date.now(), por: i.user.id });
        else ESTUDANTES.apagar(u);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        await sincronizarMatricula(i.guild, u, quer);
        const [antes, depois] = era ? ["estudante", "-"] : ["-", "estudante"];
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Moradia", acao: quer ? "Marcar estudante" : "Desmarcar estudante", antes, depois, motivo: motivoDoComando(i) });
        await feito(i, quer ? `${nome(u)} agora é estudante: usa o dormitório.` : `${nome(u)} não é mais estudante.`, antes, depois);
      },
    },
    {
      nome: "tirar",
      descricao: "Tira uma moradia (o canal some e o baú volta para a mochila; o dinheiro não volta)",
      opcoes: (s) => comMotivo(comTipo(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const tipo = i.options.getString("tipo", true);
        if (!ehTipo(tipo) || !moradiaDe(u, tipo)) return responder(i, "erro", `${nome(u)} não tem essa moradia.`);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const m = desocupar(idDaMoradia(u, tipo));
        if (m) await apagarCanal(i.guild, m);
        const antes = m ? `${nomeDaMoradia(m)} (${cidadeDe(m)})` : "-";
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Moradia", acao: "Tirar moradia", antes, depois: "sem a moradia; baú na mochila", motivo: motivoDoComando(i) });
        await feito(i, "Moradia tirada; o baú voltou para a mochila.", antes, "sem a moradia");
      },
    },
    {
      nome: "refazer-canal",
      descricao: "Refaz o canal de uma moradia (permissões e membros)",
      opcoes: (s) => comMotivo(comTipo(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const tipo = i.options.getString("tipo", true);
        if (!ehTipo(tipo) || !moradiaDe(u, tipo)) return responder(i, "erro", `${nome(u)} não tem essa moradia.`);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        await garantirCanal(i.guild, u, tipo).catch((e) => console.error("Moradia:", e));
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Moradia", acao: `Refazer canal (${MORADIAS[tipo].nome})`, antes: "-", depois: "permissões e membros refeitos", motivo: motivoDoComando(i) });
        await responder(i, "sucesso", `Canal da ${MORADIAS[tipo].nome.toLowerCase()} de ${nome(u)} refeito.`);
      },
    },
    {
      nome: "encerrar-hotel",
      descricao: "Encerra a hospedagem do hotel e tranca o quarto",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const h = hospedagemDe(u);
        if (!h || h.ate <= Date.now()) return responder(i, "info", `${nome(u)} não está hospedado(a).`);
        HOSPEDAGENS.gravar(u, { ...h, ate: Date.now(), fechado: true });
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        if (h.topico) await fecharQuarto(i.guild, h.topico);
        const antes = `${QUARTOS[h.tipo].nome} até ${new Date(h.ate).toISOString()}`;
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Moradia", acao: "Encerrar hospedagem", antes, depois: "encerrada", motivo: motivoDoComando(i) });
        await feito(i, "Hospedagem encerrada e quarto trancado.", antes, "encerrada");
      },
    },
  ],
};
