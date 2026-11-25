// /dar usuario item [quantidade]: comando de MEMBRO, sem grupo (pedido do dono, 25/11/2026).
// Item ou dinheiro da sua mochila para outro jogador, que precisa aceitar (src/sistemas/trocas.ts).

import { MAX_QTD, mochilaDe } from "../sistemas/mochila.ts";
import { coisaDaOpcao, proporOferta, sugerirDaMochila } from "../sistemas/trocas.ts";
import { aviso, cartao } from "../ui/container.ts";
import type { ComandoSimples } from "./tipos.ts";

export const DAR: ComandoSimples = {
  nome: "dar",
  descricao: "Dá um item ou dinheiro da sua mochila para outro jogador (ele precisa aceitar)",
  soEquipe: false,
  opcoes: (b) => b
    .addUserOption((o) => o.setName("usuario").setDescription("Quem recebe").setRequired(true))
    .addStringOption((o) => o.setName("item").setDescription("O que dar (item ou dinheiro da sua mochila)").setRequired(true).setAutocomplete(true))
    .addIntegerOption((o) => o.setName("quantidade").setDescription("Quantos (no dinheiro: quantos ienes). Padrão: 1").setMinValue(1).setMaxValue(MAX_QTD * 1000)),
  async executar(i) {
    const alvo = i.options.getUser("usuario", true);
    const c = coisaDaOpcao(i.options.getString("item", true), i.options.getInteger("quantidade") ?? 1, mochilaDe(i.user.id));
    if ("erro" in c) return void (await i.reply(cartao("erro", [aviso("erro", c.erro)], { efemera: true })));
    await proporOferta(i, { tipo: "dar", para: alvo.id, da: c }, alvo);
  },
  autocompletar: (i) => sugerirDaMochila(i, i.user.id),
};
