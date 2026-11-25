// /dar: comando de MEMBRO, sem grupo e SEM opções (pedido do dono, 25/11/2026). Abre o container
// de montar o presente: pessoa, item ou Mi-Yens e quantidade por menus (src/sistemas/montagem.ts).

import { abrirMontagem } from "../sistemas/montagem.ts";
import type { ComandoSimples } from "./tipos.ts";

export const DAR: ComandoSimples = {
  nome: "dar",
  descricao: "Dá um item ou Mi-Yens (M¥) da sua mochila para outro jogador (ele precisa aceitar)",
  soEquipe: false,
  async executar(i) {
    await i.reply(abrirMontagem(i.user.id, "dar"));
  },
};
