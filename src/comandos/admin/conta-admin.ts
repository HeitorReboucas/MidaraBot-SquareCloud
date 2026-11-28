// /admin conta-admin <ação> (pedido do dono, 28/11/2026): marca uma conta da equipe como CONTA DE ADMIN
// (src/sistemas/conta-admin.ts): presente em toda cidade, dinheiro infinito sem mexer na economia, fora dos rankings,
// sem limites nem requisitos, corpo sempre cheio, ficha fora do ✅・aprovação-de-fichas e aparência livre.

import { MessageFlags } from "discord.js";
import { CONTAS_ADMIN, contasAdmin, ehContaAdmin } from "../../sistemas/conta-admin.ts";
import { creditarPersonagem, devolverAoMiBank } from "../../sistemas/economia.ts";
import { ajustarFichaDaContaAdmin } from "../../sistemas/ficha/analise.ts";
import { registrar } from "../../sistemas/registro.ts";
import { sincronizarLocalizacao } from "../../sistemas/viagem.ts";
import { ienes } from "../../sistemas/mochila.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder } from "./comum.ts";

export const GRUPO_CONTA_ADMIN: Grupo = {
  nome: "conta-admin",
  descricao: "Contas de admin (todo lugar, dinheiro infinito, fora dos rankings)",
  subcomandos: [
    {
      nome: "ligar",
      descricao: "Torna a conta de alguém uma conta de admin",
      opcoes: (s) => comMotivo(comUsuario(s, "Quem")),
      async executar(i) {
        if (!i.inCachedGuild()) return;
        const u = i.options.getUser("usuario", true).id;
        if (ehContaAdmin(u)) return responder(i, "info", `<@${u}> já é conta de admin.`);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        // O dinheiro que a pessoa tinha volta à reserva ANTES da marca (depois dela, o saldo vira "infinito").
        const devolvido = devolverAoMiBank(u);
        CONTAS_ADMIN.gravar(u, { desde: new Date().toISOString(), por: i.user.id });
        await sincronizarLocalizacao(i.guild, [u]).catch(() => 0);
        const aparencia = await ajustarFichaDaContaAdmin(i.guild, u).catch((e) => (console.error("Conta de admin (ficha):", e), null));
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Conta de admin", acao: "Ligar", antes: "conta normal", depois: "conta de admin", motivo: motivoDoComando(i) });
        await feito(i, [
          `<@${u}> agora é **conta de admin**: está presente em toda cidade, gasta sem pagar, fica fora dos rankings e sem limites.`,
          devolvido ? `O dinheiro que tinha (${ienes(devolvido)}) voltou para a reserva.` : null,
          aparencia ? `Aparência: ${aparencia}.` : null,
        ].filter(Boolean).join("\n"), "conta normal", "conta de admin");
      },
    },
    {
      nome: "desligar",
      descricao: "Volta a conta de admin a ser uma conta normal",
      opcoes: (s) => comMotivo(comUsuario(s, "Quem")),
      async executar(i) {
        if (!i.inCachedGuild()) return;
        const u = i.options.getUser("usuario", true).id;
        if (!ehContaAdmin(u)) return responder(i, "info", `<@${u}> não é conta de admin.`);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        CONTAS_ADMIN.apagar(u);
        const inicial = creditarPersonagem(u); // começa como um personagem novo: o dinheiro inicial
        await sincronizarLocalizacao(i.guild, [u]).catch(() => 0);
        const aparencia = await ajustarFichaDaContaAdmin(i.guild, u).catch((e) => (console.error("Conta de admin (ficha):", e), null));
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Conta de admin", acao: "Desligar", antes: "conta de admin", depois: "conta normal", motivo: motivoDoComando(i) });
        await feito(i, [
          `<@${u}> voltou a ser **conta normal**: só a cidade onde está, paga tudo e entra nos rankings. A ficha voltou ao arquivo.`,
          inicial ? "Recebeu o dinheiro inicial de personagem novo." : null,
          aparencia ? `Aparência: ${aparencia}.` : null,
        ].filter(Boolean).join("\n"), "conta de admin", "conta normal");
      },
    },
    {
      nome: "ver",
      descricao: "Lista as contas de admin",
      async executar(i) {
        const lista = contasAdmin().map((u) => `・<@${u}> (desde <t:${Math.floor(Date.parse(CONTAS_ADMIN.pegar(u)!.desde) / 1000)}:d>)`);
        await responder(i, "info", lista.length ? `**Contas de admin**\n${lista.join("\n")}` : "Nenhuma conta de admin.");
      },
    },
  ],
};
