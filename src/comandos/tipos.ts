// Molde dos comandos de barra (CLAUDE.md, "Comandos").
//
// Regra do projeto: POUCOS comandos raiz, e TUDO é subcomando dentro de um grupo:
//   /admin <sistema> <ação>      ex.: /admin ficha ver, /admin aparencia liberar
// A equipe tem três raízes por ÁREA (limite de 8000 caracteres por raiz; src/comandos/admin/index.ts): /admin,
// /admin-economia e /admin-mundo. Sistema novo = GRUPO novo na área dele, nunca comando raiz novo.
// Membro comum usa botões; comando de barra é para a equipe (ou quando o dono pedir).
//
// Exceção pedida pelo dono (25/11/2026): /perfil, comando de MEMBRO sem grupo (`ComandoSimples`).
// Fora ele, comando novo é sempre grupo de um raiz que já existe.

import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  SlashCommandBuilder,
  SlashCommandSubcommandBuilder,
} from "discord.js";

export interface Subcomando {
  /** Minúsculo, sem acento nem espaço (regra do Discord): "ver", "apagar-rolagem". */
  nome: string;
  descricao: string;
  /** Opções do subcomando (usuário, texto...). */
  opcoes?: (s: SlashCommandSubcommandBuilder) => SlashCommandSubcommandBuilder;
  executar(i: ChatInputCommandInteraction<"cached">): Promise<void>;
  /** Sugestões enquanto a pessoa digita uma opção com `setAutocomplete(true)`. */
  autocompletar?(i: AutocompleteInteraction<"cached">): Promise<void>;
}

/** Um sistema dentro do comando (ficha, aparencia, economia...). */
export interface Grupo {
  nome: string;
  descricao: string;
  subcomandos: Subcomando[];
}

interface ComandoBase {
  nome: string;
  descricao: string;
  /** Só a equipe (cargos de STAFF): some para os outros e é conferido de novo ao usar. */
  soEquipe: boolean;
}

/** /raiz <grupo> <ação>: o normal. */
export interface ComandoComGrupos extends ComandoBase {
  grupos: Grupo[];
}

/** /raiz [opções], sem grupo: só com pedido do dono (hoje só /perfil). */
export interface ComandoSimples extends ComandoBase {
  /** As opções entram direto no comando (o builder muda no lugar). */
  opcoes?: (b: SlashCommandBuilder) => unknown;
  executar(i: ChatInputCommandInteraction<"cached">): Promise<void>;
  autocompletar?(i: AutocompleteInteraction<"cached">): Promise<void>;
}

export type Comando = ComandoComGrupos | ComandoSimples;
