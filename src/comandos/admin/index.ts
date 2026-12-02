// Os comandos da EQUIPE, divididos por área (pedido do dono, 26/11/2026): o Discord recusa um comando raiz com mais
// de 8000 caracteres (nomes + descrições + opções), e o /admin sozinho já estava no limite. Cada área tem o seu raiz,
// e cada sistema é um GRUPO dentro da área dele (src/comandos/tipos.ts):
//
//   /admin           o personagem: ficha, aparencia, progresso, mochila, aniversario, premium, destino, conta-admin
//   /admin-economia  dinheiro e trabalho: banco, empresas, lojas, estudos
//   /admin-mundo     o mundo do RP e a comunidade: moradia, viagem, celular, relacao, lazer, votacao, combate
//
// Sistema novo ganha um arquivo aqui (admin/<sistema>.ts) e entra na área dele abaixo. Área nova só com pedido do dono.

import type { Comando } from "../tipos.ts";
import { GRUPO_ANIVERSARIO } from "./aniversario.ts";
import { GRUPO_APARENCIA } from "./aparencia.ts";
import { GRUPO_FICHA } from "./ficha.ts";
import { GRUPO_MOCHILA } from "./mochila.ts";
import { GRUPO_PROGRESSO } from "./progresso.ts";
import { GRUPO_PREMIUM } from "./premium.ts";
import { GRUPO_DESTINO } from "./destino.ts";
import { GRUPO_BANCO } from "./banco.ts";
import { GRUPO_EMPRESAS } from "./empresas.ts";
import { GRUPO_LOJAS } from "./lojas.ts";
import { GRUPO_ESTUDOS } from "./estudos.ts";
import { GRUPO_CELULAR } from "./celular.ts";
import { GRUPO_VIAGEM } from "./viagem.ts";
import { GRUPO_MORADIA } from "./moradia.ts";
import { GRUPO_RELACAO } from "./relacao.ts";
import { GRUPO_LAZER } from "./lazer.ts";
import { GRUPO_CONTA_ADMIN } from "./conta-admin.ts";
import { GRUPO_VOTACAO } from "./votacao.ts";
import { GRUPO_COMBATE } from "./combate.ts";

export const ADMIN: Comando = {
  nome: "admin",
  descricao: "Equipe: o personagem (ficha, aparência, progresso, mochila, aniversário)",
  soEquipe: true,
  grupos: [GRUPO_FICHA, GRUPO_MOCHILA, GRUPO_APARENCIA, GRUPO_ANIVERSARIO, GRUPO_PROGRESSO, GRUPO_PREMIUM, GRUPO_DESTINO, GRUPO_CONTA_ADMIN],
};

export const ADMIN_ECONOMIA: Comando = {
  nome: "admin-economia",
  descricao: "Equipe: dinheiro e trabalho (banco, empresas, lojas, estudos)",
  soEquipe: true,
  grupos: [GRUPO_BANCO, GRUPO_EMPRESAS, GRUPO_LOJAS, GRUPO_ESTUDOS],
};

export const ADMIN_MUNDO: Comando = {
  nome: "admin-mundo",
  descricao: "Equipe: o mundo do RP (moradia, viagem, celular, relações, lazer, votações)",
  soEquipe: true,
  grupos: [GRUPO_MORADIA, GRUPO_VIAGEM, GRUPO_CELULAR, GRUPO_RELACAO, GRUPO_LAZER, GRUPO_VOTACAO, GRUPO_COMBATE],
};

/** Os três, na ordem em que aparecem no Discord. */
export const COMANDOS_DA_EQUIPE = [ADMIN, ADMIN_ECONOMIA, ADMIN_MUNDO];
