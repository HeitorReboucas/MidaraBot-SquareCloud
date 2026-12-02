// O que os grupos do /admin têm em comum. Comando de admin é DIRETO (pedido do dono, 25/11/2026: "não
// precisa ser em painel; rápido e prático de aplicar"): tudo vem nas opções do comando, a ação acontece
// na hora e a resposta é um cartão curto com o antes → depois. O MOTIVO é uma opção obrigatória e vai
// para o 📋・logs (src/sistemas/registro.ts).

import type { AutocompleteInteraction, ChatInputCommandInteraction, SlashCommandSubcommandBuilder } from "discord.js";
import { semIcones } from "../../data/emojis.ts";
import { MOTIVO } from "../../sistemas/registro.ts";
import { aviso, cartao, type TipoAviso } from "../../ui/container.ts";

/** A pessoa (obrigatória). */
export const comUsuario = (s: SlashCommandSubcommandBuilder, descricao = "Quem") =>
  s.addUserOption((o) => o.setName("usuario").setDescription(descricao).setRequired(true));

/**
 * O motivo (obrigatório). O Discord exige as obrigatórias ANTES das opcionais: ponha o motivo depois
 * das outras obrigatórias e antes das opcionais.
 */
export const comMotivo = (s: SlashCommandSubcommandBuilder) =>
  s.addStringOption((o) => o.setName("motivo").setDescription("Vai para o 📋 logs").setRequired(true).setMinLength(MOTIVO.min).setMaxLength(MOTIVO.max));

export const motivoDoComando = (i: ChatInputCommandInteraction) => i.options.getString("motivo", true).trim();

/** Resposta curta (efêmera), já respondida ou não. */
export async function responder(i: ChatInputCommandInteraction, tipo: TipoAviso, frase: string): Promise<void> {
  const cor = tipo === "sucesso" ? "sucesso" : tipo === "erro" ? "erro" : "staff";
  if (i.deferred || i.replied) await i.editReply(cartao(cor, [aviso(tipo, frase)]));
  else await i.reply(cartao(cor, [aviso(tipo, frase)], { efemera: true }));
}

/** "Feito" com o antes → depois (o mesmo que vai para o registro). */
export const feito = (i: ChatInputCommandInteraction, frase: string, antes: string, depois: string) =>
  responder(i, "sucesso", `${frase}\n-# ${antes} → ${depois}`);

const normal = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Autocompletar: filtra as opções pelo que a equipe está digitando (nome ou valor). */
export async function sugerir(i: AutocompleteInteraction, opcoes: { name: string; value: string | number }[]): Promise<void> {
  const busca = normal(String(i.options.getFocused()));
  await i.respond(opcoes
    .filter((o) => !busca || normal(o.name).includes(busca) || normal(String(o.value)).includes(busca))
    .slice(0, 25)
    .map((o) => ({ name: semIcones(o.name).slice(0, 100), value: o.value })));
}

/** O usuário já escolhido na opção `nome` (no autocompletar ele ainda vem só como id). */
export const usuarioDigitado = (i: AutocompleteInteraction, nome = "usuario") => String(i.options.get(nome)?.value ?? "");
