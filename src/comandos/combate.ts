// /combate [usuario] (pedido do dono, 01/12/2026: exceção aprovada, comando de membro): sem ninguém, a sua ficha de luta;
// com alguém, desafia essa pessoa no lugar de RP onde foi usado. A luta fica em src/sistemas/luta-discord.ts.

import { abrirCombate } from "../sistemas/luta-discord.ts";
import type { ComandoSimples } from "./tipos.ts";

export const COMBATE: ComandoSimples = {
  nome: "combate",
  descricao: "Sua ficha de luta, ou desafie alguém para uma luta aqui",
  soEquipe: false,
  opcoes: (b) => b.addUserOption((o) => o.setName("usuario").setDescription("Quem desafiar (sem nada: a sua ficha de luta)")),
  async executar(i) {
    await abrirCombate(i);
  },
};
