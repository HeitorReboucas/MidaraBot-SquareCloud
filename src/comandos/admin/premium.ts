// /admin premium <ação>: as 💎 Gemas (src/sistemas/premium.ts). A pessoa paga por fora e a equipe credita aqui; toda
// mudança pede motivo e vai para o 📋・logs. `ver` só mostra.

import { gemasDe, mudarGemas, PREMIUM, PRODUTOS } from "../../sistemas/premium.ts";
import { registrar } from "../../sistemas/registro.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder } from "./comum.ts";

const comQuantidade = (s: Parameters<typeof comUsuario>[0]) =>
  s.addIntegerOption((o) => o.setName("quantidade").setDescription("Quantas Gemas").setRequired(true).setMinValue(1).setMaxValue(100_000));

export const GRUPO_PREMIUM: Grupo = {
  nome: "premium",
  descricao: "Gemas do /premium",
  subcomandos: [
    {
      nome: "ver",
      descricao: "Quantas Gemas alguém tem",
      opcoes: (s) => comUsuario(s, "De quem"),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const p = PREMIUM.pegar(u);
        await responder(i, "info", `<@${u}>: 💎 **${gemasDe(u)}** Gema(s) ・ já gastou ${p?.gastas ?? 0}${p?.pendente ? ` ・ esperando escolha: ${PRODUTOS[p.pendente.tipo].nome}` : ""}.`);
      },
    },
    ...(["dar", "tirar"] as const).map((acao) => ({
      nome: acao,
      descricao: acao === "dar" ? "Credita Gemas (depois do pagamento)" : "Tira Gemas (estorno, erro)",
      opcoes: (s: Parameters<typeof comUsuario>[0]) => comMotivo(comQuantidade(comUsuario(s, acao === "dar" ? "Para quem" : "De quem"))),
      async executar(i: Parameters<Grupo["subcomandos"][number]["executar"]>[0]) {
        const u = i.options.getUser("usuario", true).id;
        const n = i.options.getInteger("quantidade", true);
        const r = mudarGemas(u, acao === "dar" ? n : -n);
        if (!r.ok) return responder(i, "erro", r.erro);
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Premium", acao: acao === "dar" ? "Dar Gemas" : "Tirar Gemas", antes: `💎 ${r.antes}`, depois: `💎 ${r.depois}`, motivo: motivoDoComando(i) });
        await feito(i, `Gemas de <@${u}>: 💎 **${r.depois}**.`, `💎 ${r.antes}`, `💎 ${r.depois}`);
      },
    })),
  ],
};
