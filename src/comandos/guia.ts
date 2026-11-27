// /guia: os guias dos sistemas (molde do /guias do Umamusume). Comando de MEMBRO sem grupo e sem opções:
// exceção pedida pelo dono em 26/11/2026, como /perfil, /celular e /ping. Resposta efêmera: só quem usou vê.
// Os guias se montam dos dados dos sistemas na hora (src/guias/): mudou o número no código, mudou o guia.

import { MessageFlags } from "discord.js";
import { edicao } from "../ui/container.ts";
import type { ComandoSimples } from "./tipos.ts";

export const GUIA: ComandoSimples = {
  nome: "guia",
  descricao: "Como funcionam os sistemas: ficha, XP, corpo, empregos, lojas, viagem, moradia e celular",
  soEquipe: false,
  async executar(i) {
    await i.deferReply({ flags: MessageFlags.Ephemeral }); // os ícones grandes levam um instante
    // Importado aqui, não no topo: os guias importam a lista de comandos (ciclo que quebrava o bot ao ligar, dependendo da ordem).
    const { telaDoMenu } = await import("../guias/telas.ts");
    await i.editReply(edicao(await telaDoMenu()));
  },
};
