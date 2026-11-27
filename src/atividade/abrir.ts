// ABRIR A ACTIVITY a partir de um botão ou comando do Discord (o 👩‍🍳 Com capricho da receita e o teste da equipe).
// O Discord só aceita abrir como a PRIMEIRA resposta da interação (nada de adiar antes), e sem as Activities ligadas no
// app ele "aceita" e só mostra "Esta interação falhou": por isso conferimos a flag Embedded antes.

import { ApplicationFlags, type ChatInputCommandInteraction, type MessageComponentInteraction } from "discord.js";

type QueAbre = ChatInputCommandInteraction | MessageComponentInteraction;

/** O app tem as Activities ligadas (a flag Embedded)? Guardado por 1 min, para o portal valer logo depois de ligar. */
let embutido: { sim: boolean; ate: number } | null = null;
export async function atividadesLigadas(i: QueAbre): Promise<boolean> {
  if (embutido && embutido.ate > Date.now()) return embutido.sim;
  const app = await i.client.application.fetch().catch(() => null);
  if (!app) return true; // na dúvida, tenta abrir
  embutido = { sim: app.flags.has(ApplicationFlags.Embedded), ate: Date.now() + 60_000 };
  return embutido.sim;
}

/** Abre a Activity como resposta da interação. false: o Discord recusou (quem chamou desfaz o que preparou). */
export async function abrirAtividade(i: QueAbre): Promise<boolean> {
  return i.launchActivity().then(() => true, (e: unknown) => {
    console.error("Abrir a Activity:", e);
    return false;
  });
}
