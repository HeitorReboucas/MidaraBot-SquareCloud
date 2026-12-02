// /admin-mundo combate ver|encerrar: a luta aberta de alguém (src/sistemas/luta-discord.ts). Encerrar acaba sem vencedor; o corpo
// paga o que já levou. Com motivo e registro.

import { MessageFlags } from "discord.js";
import { registrar } from "../../sistemas/registro.ts";
import { encerrarPelaEquipe, lutaDe } from "../../sistemas/luta-discord.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder } from "./comum.ts";

export const GRUPO_COMBATE: Grupo = {
  nome: "combate",
  descricao: "Lutas",
  subcomandos: [
    {
      nome: "ver",
      descricao: "A luta aberta de alguém",
      opcoes: (s) => comUsuario(s),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const l = lutaDe(u);
        if (!l) return void (await responder(i, "info", `<@${u}> não está em luta.`));
        await responder(i, "info", `Rodada ${l.rodada} em <#${l.canal}>: ${l.lutadores.map((x) => `${x.nome} ❤️ ${Math.ceil(x.vida)}/${x.vidaMax}`).join(" × ")}.`);
      },
    },
    {
      nome: "encerrar",
      descricao: "Encerra a luta de alguém, sem vencedor",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        await i.deferReply({ flags: MessageFlags.Ephemeral }); // redesenhar a arena leva um instante
        const l = await encerrarPelaEquipe(i.guild, u);
        if (!l) return void (await responder(i, "info", `<@${u}> não está em luta.`));
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Combate", acao: "Encerrar luta", antes: `rodada ${l.rodada}`, depois: "encerrada", motivo: motivoDoComando(i) });
        await feito(i, `A luta de <@${u}> foi encerrada.`, `rodada ${l.rodada}`, "encerrada");
      },
    },
  ],
};
