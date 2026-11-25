// /dar usuario: comando de MEMBRO, sem grupo (pedido do dono, 25/11/2026). Só a pessoa vem no
// comando; o resto (item ou Mi-Yens, quantidade, confirmar) se escolhe no container (src/sistemas/montagem.ts).

import { abrirMontagem } from "../sistemas/montagem.ts";
import type { ComandoSimples } from "./tipos.ts";

export const DAR: ComandoSimples = {
  nome: "dar",
  descricao: "Dá um item ou Mi-Yens (M¥) da sua mochila para outro jogador (ele precisa aceitar)",
  soEquipe: false,
  opcoes: (b) => b.addUserOption((o) => o.setName("usuario").setDescription("Quem recebe").setRequired(true)),
  async executar(i) {
    await i.reply(await abrirMontagem(i.user.id, "dar", i.options.getUser("usuario", true)));
  },
};
