// O bot em funcionamento: responde aos sistemas que já existem.
// Hoje: tickets (`ticket:*`), ficha (`ficha:*`, painel do 📝・criação-de-fichas) e o
// comando da equipe /admin. Toda resposta sai em container (CLAUDE.md, regra 1).
//
//   npm start            (e `npm run comandos` quando um comando mudar)
//
// Precisa ficar LIGADO para os botões responderem.

import { Client, Events, GatewayIntentBits } from "discord.js";
import { tratarComando } from "./comandos/index.ts";
import { atualizarListaDeAparencias, registrarMensagem, verificarInatividade } from "./sistemas/ficha/aparencias.ts";
import { tratarFicha } from "./sistemas/ficha/fluxo.ts";
import { tratarBotaoDeTicket } from "./sistemas/tickets.ts";
import { aviso, cartao } from "./ui/container.ts";

// GuildMessages (sem MessageContent): só para saber QUANDO alguém falou (inatividade da aparência).
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages] });

const UMA_HORA = 60 * 60 * 1000;

client.once(Events.ClientReady, async (c) => {
  console.log(`Bot online como ${c.user.tag}`);
  const rodarInatividade = () => verificarInatividade(c).catch((e) => console.error("Inatividade:", e));
  await rodarInatividade();
  setInterval(rodarInatividade, UMA_HORA);
  const guild = process.env.DISCORD_GUILD_ID ? await c.guilds.fetch(process.env.DISCORD_GUILD_ID).catch(() => null) : null;
  if (guild) await atualizarListaDeAparencias(guild).catch((e) => console.error("Lista de aparências:", e));
});

client.on(Events.MessageCreate, (m) => {
  registrarMensagem(m).catch((e) => console.error("Atividade:", e));
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (await tratarComando(interaction)) return;
    if (await tratarFicha(interaction)) return;
    if (interaction.isButton() && (await tratarBotaoDeTicket(interaction))) return;
  } catch (err) {
    console.error("Erro ao tratar interação:", err);
    if (!interaction.isRepliable()) return;
    const p = cartao("erro", [aviso("erro", "Algo deu errado. Tente de novo ou fale com a equipe.")], { efemera: true });
    if (interaction.deferred || interaction.replied) await interaction.followUp(p).catch(() => {});
    else await interaction.reply(p).catch(() => {});
  }
});

await client.login(process.env.DISCORD_TOKEN);
