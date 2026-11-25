// Registra os comandos de barra (src/comandos/) só no servidor do DISCORD_GUILD_ID
// (aparece na hora). Rode de novo sempre que um comando, grupo ou opção mudar.
//
//   npm run comandos

import { REST, Routes } from "discord.js";
import { comandosEmJson } from "../src/comandos/index.ts";

const { DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID } = process.env;
if (!DISCORD_TOKEN || !DISCORD_CLIENT_ID || !DISCORD_GUILD_ID) {
  throw new Error("DISCORD_TOKEN, DISCORD_CLIENT_ID e DISCORD_GUILD_ID precisam estar no .env");
}

const json = comandosEmJson();
await new REST().setToken(DISCORD_TOKEN).put(Routes.applicationGuildCommands(DISCORD_CLIENT_ID, DISCORD_GUILD_ID), { body: json });
for (const c of json) {
  const subs = (c.options ?? []).map((g) => g.type === 2 && "options" in g ? `${g.name} (${(g.options ?? []).map((s) => s.name).join(", ")})` : `[${g.name}]`);
  console.log(`/${c.name}: ${subs.join(" · ")}`);
}
console.log("Comandos registrados.");
