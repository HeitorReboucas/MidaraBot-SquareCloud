// /admin viagem <ação>: a equipe na viagem (regra do dono: todo sistema tem o seu /admin), por comandos
// DIRETOS (sem painel, pedido do dono 25/11/2026):
//   ver usuario                    — onde a pessoa está (ou para onde está indo)
//   levar usuario cidade motivo    — leva para outra cidade (chega na hora)
//   cancelar usuario motivo        — cancela a viagem em andamento (fica na origem)
// Toda ação pede MOTIVO e vai para o 📋・logs.

import { MessageFlags, type ChatInputCommandInteraction } from "discord.js";
import { CIDADES, type ChaveCidade } from "../../data/cidades.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import { registrar } from "../../sistemas/registro.ts";
import { definirCidade, localDe, nomeDaCidade, ondeEsta, sincronizarLocalizacao } from "../../sistemas/viagem.ts";
import { sincronizarMoradiasDe } from "../../sistemas/moradia-canais.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder } from "./comum.ts";

const nome = (u: string) => FICHAS.pegar(u)?.nome ?? `<@${u}>`;
const semMarcacao = (t: string) => t.replace(/<t:\d+:R>/, "").replace(/\*\*/g, "").trim();

async function mudar(i: ChatInputCommandInteraction<"cached">, u: string, destino: ChaveCidade, acao: string) {
  const antes = semMarcacao(ondeEsta(u));
  definirCidade(u, destino);
  await i.deferReply({ flags: MessageFlags.Ephemeral }); // trocar os cargos de cidade pode levar um instante
  await sincronizarLocalizacao(i.guild, [u]).catch(() => 0);
  await sincronizarMoradiasDe(i.guild, [u]).catch(() => {});
  await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Viagem", acao, antes, depois: `em ${nomeDaCidade(destino)}`, motivo: motivoDoComando(i) });
  await feito(i, `${nome(u)} agora está em **${nomeDaCidade(destino)}**.`, antes, `em ${nomeDaCidade(destino)}`);
}

export const GRUPO_VIAGEM: Grupo = {
  nome: "viagem",
  descricao: "Viagem: onde cada personagem está, levar para outra cidade, cancelar viagem",
  subcomandos: [
    {
      nome: "ver",
      descricao: "Onde a pessoa está (ou para onde está indo)",
      opcoes: (s) => comUsuario(s),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const l = localDe(u);
        await responder(i, "info", `**${nome(u)}:** ${ondeEsta(u)}${l.viagem ? `\n-# Saiu de ${nomeDaCidade(l.cidade)}` : ""}`);
      },
    },
    {
      nome: "levar",
      descricao: "Leva alguém para outra cidade (chega na hora)",
      opcoes: (s) => comMotivo(comUsuario(s)
        .addStringOption((o) => o.setName("cidade").setDescription("Para onde").setRequired(true)
          .addChoices(...CIDADES.map((c) => ({ name: c.nome, value: c.chave }))))),
      async executar(i) {
        await mudar(i, i.options.getUser("usuario", true).id, i.options.getString("cidade", true) as ChaveCidade, "Levar para outra cidade");
      },
    },
    {
      nome: "cancelar",
      descricao: "Cancela a viagem em andamento (a pessoa fica na cidade de onde saiu)",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const l = localDe(u);
        if (!l.viagem) return responder(i, "info", `${nome(u)} não está viajando.`);
        await mudar(i, u, l.cidade, "Cancelar viagem");
      },
    },
  ],
};
