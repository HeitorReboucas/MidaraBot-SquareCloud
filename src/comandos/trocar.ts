// /trocar usuario: comando de MEMBRO, sem grupo (pedido do dono, 25/11/2026). Só a pessoa vem no
// comando; abre a MESA DE TROCA no canal (src/sistemas/mesa.ts) e a tela "Minha oferta" de quem abriu.

import { abrirMesa } from "../sistemas/mesa.ts";
import type { ComandoSimples } from "./tipos.ts";

export const TROCAR: ComandoSimples = {
  nome: "trocar",
  descricao: "Abre uma mesa de troca com outro jogador: os dois montam, conferem e confirmam",
  soEquipe: false,
  opcoes: (b) => b.addUserOption((o) => o.setName("usuario").setDescription("Com quem trocar").setRequired(true)),
  async executar(i) {
    await i.reply(await abrirMesa(i, i.options.getUser("usuario", true)));
  },
};
