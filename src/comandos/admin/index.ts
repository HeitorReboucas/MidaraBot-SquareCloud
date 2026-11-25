// /admin: o comando da equipe. Cada sistema é um GRUPO (src/comandos/tipos.ts).
// Sistema novo ganha um arquivo aqui (admin/<sistema>.ts) e entra na lista abaixo.

import type { Comando } from "../tipos.ts";
import { GRUPO_ANIVERSARIO } from "./aniversario.ts";
import { GRUPO_APARENCIA } from "./aparencia.ts";
import { GRUPO_FICHA } from "./ficha.ts";

export const ADMIN: Comando = {
  nome: "admin",
  descricao: "Ferramentas da equipe",
  soEquipe: true,
  grupos: [GRUPO_FICHA, GRUPO_APARENCIA, GRUPO_ANIVERSARIO],
};
