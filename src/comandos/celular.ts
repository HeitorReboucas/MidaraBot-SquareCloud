// /celular: abre o celular do personagem (tela inicial e os apps do MidaraHub). Comando de MEMBRO sem
// grupo e sem opções: exceção pedida pelo dono em 25/11/2026 (como /perfil, /dar, /trocar e /ping).
// Resposta efêmera: só quem usou vê. As telas ficam em src/sistemas/celular/telas.ts.

import { MessageFlags } from "discord.js";
import { aviso, cartao, edicao } from "../ui/container.ts";
import { corDoUsuario } from "../sistemas/cor-pessoal.ts";
import { FICHAS } from "../sistemas/ficha/dados.ts";
import { telaInicial } from "../sistemas/celular/telas.ts";
import { sincronizarCelulares } from "../sistemas/celular/cargo.ts";
import type { ComandoSimples } from "./tipos.ts";

export const CELULAR: ComandoSimples = {
  nome: "celular",
  soEquipe: false,
  descricao: "Abre o seu celular: MidaraGram, Chat, News, Map, Pay, Jobs, Market e Match",
  async executar(i) {
    if (!FICHAS.pegar(i.user.id)) {
      await i.reply(cartao("aviso", [aviso("info", "Você ainda não tem ficha aprovada: o celular é do personagem.")], { efemera: true }));
      return;
    }
    // A tela inicial é uma imagem: confirma antes (limite de 3 s).
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    await sincronizarCelulares(i.guild, i.user.id).catch(() => 0); // o cargo 📱 que libera a MIDARAHUB
    await i.editReply(edicao(await telaInicial(i.user.id, await corDoUsuario(i.guild, i.user.id))));
  },
};
