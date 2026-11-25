// /perfil [usuario]: comando de MEMBRO, sem grupo (pedido do dono, 25/11/2026). Sem usuário, abre o
// SEU perfil (ficha em imagem, com o botão da mochila). Tudo efêmero: só quem usou vê.

import { MessageFlags } from "discord.js";
import { corDoMembro } from "../sistemas/cor-pessoal.ts";
import { perfilDe } from "../sistemas/perfil.ts";
import { edicao } from "../ui/container.ts";
import type { ComandoSimples } from "./tipos.ts";

export const PERFIL: ComandoSimples = {
  nome: "perfil",
  descricao: "Mostra a ficha do seu personagem (e a de outros), com atributos e mochila",
  soEquipe: false,
  opcoes: (b) => b.addUserOption((o) => o.setName("usuario").setDescription("De quem (sem nada: o seu)")),
  async executar(i) {
    const u = i.options.getUser("usuario") ?? i.user;
    await i.deferReply({ flags: MessageFlags.Ephemeral }); // desenhar a imagem leva um instante
    // A imagem sai na cor do cargo de cor do DONO da ficha.
    const membro = await i.guild.members.fetch(u.id).catch(() => null);
    await i.editReply(edicao(await perfilDe(u.id, i.user.id, corDoMembro(membro)))); // a edição não leva a flag de efêmera (já vem do defer)
  },
};
