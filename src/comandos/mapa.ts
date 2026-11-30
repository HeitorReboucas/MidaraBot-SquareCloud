// /mapa: o mapa do lugar de RP onde foi usado, com os botões do cartão fixado (pedido do dono, 30/11/2026). Comando de
// membro sem opção nenhuma (o lugar é o canal); a tela fica em src/sistemas/mapa.ts.

import { abrirMapa } from "../sistemas/mapa.ts";
import type { ComandoSimples } from "./tipos.ts";

export const MAPA: ComandoSimples = {
  nome: "mapa",
  descricao: "Mostra o mapa deste lugar, com quem está aqui e os botões do lugar",
  soEquipe: false,
  async executar(i) {
    await abrirMapa(i);
  },
};
