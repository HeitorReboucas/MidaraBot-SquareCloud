// /admin aniversario <ação>: a equipe cuida dos aniversários marcados.

import { aviso, cartao } from "../../ui/container.ts";
import { dataEmTexto, removerAniversario } from "../../sistemas/aniversarios.ts";
import type { Grupo } from "../tipos.ts";

export const GRUPO_ANIVERSARIO: Grupo = {
  nome: "aniversario",
  descricao: "Aniversários marcados",
  subcomandos: [
    {
      nome: "remover",
      descricao: "Tira o aniversário de alguém (ex.: data falsa para ganhar parabéns)",
      opcoes: (s) => s.addUserOption((o) => o.setName("usuario").setDescription("De quem").setRequired(true)),
      async executar(i) {
        const u = i.options.getUser("usuario", true);
        const a = removerAniversario(u.id);
        await i.reply(cartao(a ? "sucesso" : "staff", [
          aviso(a ? "sucesso" : "info", a ? `Tirei o aniversário de <@${u.id}> (era **${dataEmTexto(a)}**). Agora a pessoa pode marcar de novo (uma vez), mas não ganha outra comemoração neste ano.` : `<@${u.id}> não tem aniversário marcado.`),
        ], { efemera: true }));
      },
    },
  ],
};
