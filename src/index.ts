// O bot em funcionamento: responde aos sistemas que já existem.
// Hoje: tickets (botões `ticket:*`). Toda resposta sai em container (CLAUDE.md, regra 1).
//
//   npm start
//
// Precisa ficar LIGADO para os botões responderem.

import { Client, Events, GatewayIntentBits } from "discord.js";
import { tratarBotaoDeTicket } from "./sistemas/tickets.ts";
import { aviso, cartao } from "./ui/container.ts";

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, (c) => console.log(`Bot online como ${c.user.tag}`));

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isButton()) {
      if (await tratarBotaoDeTicket(interaction)) return;
    }
  } catch (err) {
    console.error("Erro ao tratar interação:", err);
    const p = cartao("erro", [aviso("erro", "Algo deu errado. Tente de novo ou fale com a equipe.")], { efemera: true });
    if (interaction.isRepliable()) {
      if (interaction.deferred || interaction.replied) await interaction.editReply({ components: p.components, flags: p.flags & ~64 }).catch(() => {});
      else await interaction.reply(p).catch(() => {});
    }
  }
});

await client.login(process.env.DISCORD_TOKEN);
