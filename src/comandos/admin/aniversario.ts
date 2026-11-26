// /admin aniversario <ação>: a equipe cuida dos aniversários marcados, por comandos diretos (sem
// formulário nem painel, pedido do dono 25/11/2026). Definir (corrigir a data) e remover pedem motivo e
// vão para o 📋・logs (src/sistemas/registro.ts).

import { aviso, cartao } from "../../ui/container.ts";
import { MESES, dataEmTexto, definirAniversario, removerAniversario, validarData } from "../../sistemas/aniversarios.ts";
import { registrar } from "../../sistemas/registro.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder } from "./comum.ts";

export const GRUPO_ANIVERSARIO: Grupo = {
  nome: "aniversario",
  descricao: "Aniversários marcados",
  subcomandos: [
    {
      nome: "definir",
      descricao: "Define ou corrige a data de alguém",
      opcoes: (s) => comMotivo(comUsuario(s, "De quem")
        .addIntegerOption((o) => o.setName("dia").setDescription("Dia").setRequired(true).setMinValue(1).setMaxValue(31))
        .addIntegerOption((o) => o.setName("mes").setDescription("Mês").setRequired(true)
          .addChoices(...MESES.map((m, n) => ({ name: m[0]!.toUpperCase() + m.slice(1), value: n + 1 }))))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const v = validarData(String(i.options.getInteger("dia", true)), i.options.getInteger("mes", true));
        if (!v.ok) return responder(i, "erro", v.erro);
        const { antes, depois } = definirAniversario(u, v.valor.dia, v.valor.mes);
        const [de, para] = [antes ? dataEmTexto(antes) : "sem data", dataEmTexto(depois)];
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Aniversários", acao: "Definir data", antes: de, depois: para, motivo: motivoDoComando(i) });
        await feito(i, `Aniversário de <@${u}>: **${para}**.`, de, para);
      },
    },
    {
      nome: "remover",
      descricao: "Tira o aniversário de alguém (ex.: data falsa para ganhar parabéns)",
      opcoes: (s) => s
        .addUserOption((o) => o.setName("usuario").setDescription("De quem").setRequired(true))
        .addStringOption((o) => o.setName("motivo").setDescription("Vai para o 📋 logs").setRequired(true).setMinLength(5).setMaxLength(300)),
      async executar(i) {
        const u = i.options.getUser("usuario", true);
        const a = removerAniversario(u.id);
        if (a) await registrar(i.guild, { quem: i.user.id, alvo: u.id, sistema: "Aniversários", acao: "Remover", antes: dataEmTexto(a), depois: "sem data", motivo: i.options.getString("motivo", true) });
        await i.reply(cartao(a ? "sucesso" : "staff", [
          aviso(a ? "sucesso" : "info", a ? `Tirei o aniversário de <@${u.id}> (era **${dataEmTexto(a)}**). Agora a pessoa pode marcar de novo (uma vez), mas não ganha outra comemoração neste ano.` : `<@${u.id}> não tem aniversário marcado.`),
        ], { efemera: true }));
      },
    },
  ],
};
