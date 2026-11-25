// /trocar usuario: comando de MEMBRO, sem grupo (pedido do dono, 25/11/2026). Só a pessoa vem no
// comando; o resto (item ou Mi-Yens, quantidade, confirmar) se escolhe no container (src/sistemas/montagem.ts).

import { abrirMontagem } from "../sistemas/montagem.ts";
import type { ComandoSimples } from "./tipos.ts";

export const TROCAR: ComandoSimples = {
  nome: "trocar",
  descricao: "Propõe uma troca de itens ou Mi-Yens (M¥) com outro jogador (ele precisa aceitar)",
  soEquipe: false,
  opcoes: (b) => b.addUserOption((o) => o.setName("usuario").setDescription("Com quem trocar").setRequired(true)),
  async executar(i) {
    await i.reply(await abrirMontagem(i.user.id, "troca", i.options.getUser("usuario", true)));
  },
};
