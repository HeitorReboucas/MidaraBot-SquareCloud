// /trocar: comando de MEMBRO, sem grupo e SEM opções (pedido do dono, 25/11/2026). Abre o container
// de montar a troca: pessoa, o que entrega e o que pede por menus (src/sistemas/montagem.ts).

import { abrirMontagem } from "../sistemas/montagem.ts";
import type { ComandoSimples } from "./tipos.ts";

export const TROCAR: ComandoSimples = {
  nome: "trocar",
  descricao: "Propõe uma troca de itens ou Mi-Yens (M¥) com outro jogador (ele precisa aceitar)",
  soEquipe: false,
  async executar(i) {
    await i.reply(abrirMontagem(i.user.id, "troca"));
  },
};
