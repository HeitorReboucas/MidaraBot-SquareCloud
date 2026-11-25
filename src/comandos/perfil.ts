// /perfil [usuario]: comando de MEMBRO, sem grupo (exceção pedida pelo dono, 25/11/2026).
// Mostra a ficha aprovada em imagem, com o botão 🎒 Mochila.

import { FICHAS } from "../sistemas/ficha/dados.ts";
import { semFicha, telaPerfil } from "../sistemas/perfil.ts";
import type { ComandoSimples } from "./tipos.ts";

export const PERFIL: ComandoSimples = {
  nome: "perfil",
  descricao: "Mostra a ficha de um personagem, com atributos e mochila",
  soEquipe: false,
  opcoes: (b) => b.addUserOption((o) => o.setName("usuario").setDescription("De quem (sem nada: o seu)")),
  async executar(i) {
    const u = i.options.getUser("usuario") ?? i.user;
    const f = FICHAS.pegar(u.id);
    if (!f) return void (await i.reply(semFicha(u.id, u.id === i.user.id)));
    await i.deferReply(); // desenhar a imagem leva um instante
    await i.editReply(await telaPerfil(f));
  },
};
