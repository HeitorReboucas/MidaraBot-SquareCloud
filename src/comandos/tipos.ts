// Molde dos comandos de barra (CLAUDE.md, "Comandos").
//
// Regra do projeto: POUCOS comandos raiz, e TUDO é subcomando dentro de um grupo:
//   /admin <sistema> <ação>      ex.: /admin ficha ver, /admin aparencia liberar
// Sistema novo = GRUPO novo dentro do comando que já existe, nunca comando raiz novo.
// Membro comum usa botões; comando de barra é para a equipe (ou quando o dono pedir).
//
// O tipo não deixa escrever comando sem grupo: `Comando` só tem `grupos`.

import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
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

export interface Comando {
  nome: string;
  descricao: string;
  /** Só a equipe (cargos de STAFF): some para os outros e é conferido de novo ao usar. */
  soEquipe: boolean;
  grupos: Grupo[];
}
