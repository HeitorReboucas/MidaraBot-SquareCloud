// /admin-mundo lazer liberar usuario motivo: tira a marca de "já veio hoje" de todos os lugares de lazer da pessoa
// (src/sistemas/lazer.ts), com motivo e registro.

import { colecao } from "../../data/banco.ts";
import { registrar } from "../../sistemas/registro.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando } from "./comum.ts";

const USOS = colecao<{ dia: string }>("lazer-usos");

export const GRUPO_LAZER: Grupo = {
  nome: "lazer",
  descricao: "Lugares de lazer (entradas)",
  subcomandos: [
    {
      nome: "liberar",
      descricao: "Libera alguém para entrar de novo hoje nos lugares de lazer",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const deles = USOS.todos().filter(([id]) => id.startsWith(`${u}:`));
        for (const [id] of deles) USOS.apagar(id);
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Lazer", acao: "Liberar entradas", antes: `${deles.length} lugar(es) usado(s)`, depois: "liberado", motivo: motivoDoComando(i) });
        await feito(i, `<@${u}> pode entrar de novo hoje nos lugares de lazer.`, `${deles.length} lugar(es)`, "liberado");
      },
    },
  ],
};
