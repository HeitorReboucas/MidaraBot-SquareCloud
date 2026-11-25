// /trocar usuario oferece quantidade pede quantidade-pedida: comando de MEMBRO, sem grupo
// (pedido do dono, 25/11/2026). Você confirma, o outro jogador aceita (src/sistemas/trocas.ts).

import { MAX_QTD, mochilaDe } from "../sistemas/mochila.ts";
import { coisaDaOpcao, proporOferta, sugerirDaMochila } from "../sistemas/trocas.ts";
import { aviso, cartao } from "../ui/container.ts";
import type { ComandoSimples } from "./tipos.ts";

const MAXIMO = MAX_QTD * 1000; // no dinheiro, a quantidade é em ienes

export const TROCAR: ComandoSimples = {
  nome: "trocar",
  descricao: "Propõe uma troca de itens ou dinheiro com outro jogador (ele precisa aceitar)",
  soEquipe: false,
  opcoes: (b) => b
    .addUserOption((o) => o.setName("usuario").setDescription("Com quem trocar").setRequired(true))
    .addStringOption((o) => o.setName("oferece").setDescription("O que você entrega (da sua mochila)").setRequired(true).setAutocomplete(true))
    .addIntegerOption((o) => o.setName("quantidade").setDescription("Quantos você entrega (no dinheiro: ienes)").setRequired(true).setMinValue(1).setMaxValue(MAXIMO))
    .addStringOption((o) => o.setName("pede").setDescription("O que você quer (da mochila da outra pessoa)").setRequired(true).setAutocomplete(true))
    .addIntegerOption((o) => o.setName("quantidade-pedida").setDescription("Quantos você quer (no dinheiro: ienes)").setRequired(true).setMinValue(1).setMaxValue(MAXIMO)),
  async executar(i) {
    const alvo = i.options.getUser("usuario", true);
    const erro = (frase: string) => i.reply(cartao("erro", [aviso("erro", frase)], { efemera: true }));
    const da = coisaDaOpcao(i.options.getString("oferece", true), i.options.getInteger("quantidade", true), mochilaDe(i.user.id));
    if ("erro" in da) return void (await erro(da.erro));
    const pede = coisaDaOpcao(i.options.getString("pede", true), i.options.getInteger("quantidade-pedida", true), mochilaDe(alvo.id));
    if ("erro" in pede) return void (await erro(pede.erro.replace("nessa mochila", `na mochila de <@${alvo.id}>`)));
    if (da.tipo === "dinheiro" && pede.tipo === "dinheiro") return void (await erro("Trocar dinheiro por dinheiro não muda nada. Use **/dar**."));
    await proporOferta(i, { tipo: "troca", para: alvo.id, da, pede }, alvo);
  },
  async autocompletar(i) {
    // "oferece": a sua mochila; "pede": a do jogador escolhido em "usuario".
    const focada = i.options.getFocused(true).name;
    const alvo = i.options.get("usuario")?.value;
    await sugerirDaMochila(i, focada === "pede" ? (typeof alvo === "string" ? alvo : null) : i.user.id);
  },
};
