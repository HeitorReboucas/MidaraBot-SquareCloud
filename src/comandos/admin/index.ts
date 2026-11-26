// /admin: o comando da equipe. Cada sistema é um GRUPO (src/comandos/tipos.ts).
// Sistema novo ganha um arquivo aqui (admin/<sistema>.ts) e entra na lista abaixo.

import type { Comando } from "../tipos.ts";
import { GRUPO_ANIVERSARIO } from "./aniversario.ts";
import { GRUPO_APARENCIA } from "./aparencia.ts";
import { GRUPO_FICHA } from "./ficha.ts";
import { GRUPO_MOCHILA } from "./mochila.ts";
import { GRUPO_PROGRESSO } from "./progresso.ts";
import { GRUPO_BANCO } from "./banco.ts";
import { GRUPO_EMPRESAS } from "./empresas.ts";
import { GRUPO_LOJAS } from "./lojas.ts";
import { GRUPO_CELULAR } from "./celular.ts";
import { GRUPO_VIAGEM } from "./viagem.ts";
import { GRUPO_MORADIA } from "./moradia.ts";

export const ADMIN: Comando = {
  nome: "admin",
  descricao: "Ferramentas da equipe",
  soEquipe: true,
  grupos: [GRUPO_FICHA, GRUPO_MOCHILA, GRUPO_APARENCIA, GRUPO_ANIVERSARIO, GRUPO_PROGRESSO, GRUPO_BANCO, GRUPO_EMPRESAS, GRUPO_LOJAS, GRUPO_CELULAR, GRUPO_VIAGEM, GRUPO_MORADIA],
};
