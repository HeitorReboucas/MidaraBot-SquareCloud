// /perfil: comando de MEMBRO, sem grupo e SEM opções (pedido do dono, 25/11/2026). Abre o SEU
// perfil (ficha em imagem); o de outra pessoa se escolhe no menu da própria tela. Tudo efêmero.

import { MessageFlags } from "discord.js";
import { perfilDe } from "../sistemas/perfil.ts";
import { edicao } from "../ui/container.ts";
import type { ComandoSimples } from "./tipos.ts";

export const PERFIL: ComandoSimples = {
  nome: "perfil",
  descricao: "Mostra a ficha do seu personagem (e a de outros), com atributos e mochila",
  soEquipe: false,
  async executar(i) {
    await i.deferReply({ flags: MessageFlags.Ephemeral }); // desenhar a imagem leva um instante
    await i.editReply(edicao(await perfilDe(i.user.id, i.user.id))); // a edição não leva a flag de efêmera (já vem do defer)
  },
};
