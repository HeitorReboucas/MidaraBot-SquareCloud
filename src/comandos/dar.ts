// /dar usuario: comando de MEMBRO, sem grupo (pedido do dono, 25/11/2026). Só a pessoa vem no
// comando; o presente (itens, Mi-Yens, bilhete) se monta no container (src/sistemas/montagem.ts).

import { abrirMontagem } from "../sistemas/montagem.ts";
import type { ComandoSimples } from "./tipos.ts";

export const DAR: ComandoSimples = {
  nome: "dar",
  descricao: "Monta um presente (itens, Mi-Yens e bilhete) para outro jogador, que precisa aceitar",
  soEquipe: false,
  opcoes: (b) => b.addUserOption((o) => o.setName("usuario").setDescription("Quem recebe").setRequired(true)),
  async executar(i) {
    await i.reply(await abrirMontagem(i.user.id, i.options.getUser("usuario", true)));
  },
};
