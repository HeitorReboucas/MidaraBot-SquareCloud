// Ativa a COMUNIDADE do servidor e configura a entrada (pedido do dono, 24/11/2026):
//   1. Comunidade (verificação de e-mail, filtro de conteúdo, canal de regras e de avisos da equipe)
//   2. Triagem de regras (aceitar as regras antes de falar)
//   3. Integração: perguntas que dão cargos + canais padrão
//   4. Guia do servidor (boas-vindas, tarefas, recursos)
//   5. Tela de boas-vindas (legado)
// Dados em src/data/comunidade.ts; ids em dados/estado.json (rode `npm run montar` antes).
//
//   npm run comunidade
//
// Cada passo é independente: se um falhar, os outros seguem e o erro é mostrado.

import { readFileSync } from "node:fs";
import {
  Client, GatewayIntentBits, GuildExplicitContentFilter, GuildOnboardingMode, GuildOnboardingPromptType,
  GuildVerificationLevel, GuildFeature, Locale,
} from "discord.js";
import { DESCRICAO_DO_SERVIDOR, GUIA, PERGUNTAS, TELA_DE_BOAS_VINDAS, TRIAGEM } from "../src/data/comunidade.ts";
import { ARQUIVO_ESTADO, type Estado } from "../src/data/estado.ts";
import { CATEGORIAS } from "../src/data/estrutura.ts";

const estado: Estado = JSON.parse(readFileSync(ARQUIVO_ESTADO, "utf8"));
const canal = (k: string) => {
  const id = estado.canais[k];
  if (!id) throw new Error(`canal sem id no estado: ${k} (rode npm run montar)`);
  return id;
};
const cargo = (k: string) => {
  const id = estado.cargos[k];
  if (!id) throw new Error(`cargo sem id no estado: ${k} (rode npm run montar)`);
  return id;
};

const idDoServidor = process.env.DISCORD_GUILD_ID;
if (!idDoServidor) throw new Error("DISCORD_GUILD_ID precisa estar no .env");

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
await client.login(process.env.DISCORD_TOKEN);
await new Promise<void>((ok) => (client.isReady() ? ok() : client.once("clientReady", () => ok())));
const guild = await client.guilds.fetch(idDoServidor);
const resultado: string[] = [];

/** Erro da API do Discord (só os campos que mostramos). */
interface ErroDaApi {
  code?: string | number;
  message?: string;
  rawError?: { errors?: unknown };
}

const passo = async (nome: string, fn: () => Promise<unknown>) => {
  try {
    await fn();
    resultado.push(`✔ ${nome}`);
  } catch (e) {
    const err = e as ErroDaApi;
    resultado.push(`✖ ${nome}: ${err.code ?? ""} ${err.message}${err.rawError?.errors ? " " + JSON.stringify(err.rawError.errors) : ""}`);
  }
};

try {
  // 1. Comunidade
  await passo("Comunidade ativada", async () => {
    await guild.edit({
      features: [...new Set([...guild.features, GuildFeature.Community])],
      verificationLevel: Math.max(guild.verificationLevel, GuildVerificationLevel.Low),
      explicitContentFilter: GuildExplicitContentFilter.AllMembers,
      rulesChannel: canal("regras"),
      publicUpdatesChannel: canal("staff_chat"),
      preferredLocale: Locale.PortugueseBR,
      description: DESCRICAO_DO_SERVIDOR,
      reason: "Ativar Comunidade",
    });
  });

  // 2. Triagem de regras (rota usada pelo app do Discord; não é documentada para bots)
  await passo("Triagem de regras", async () => {
    await client.rest.patch(`/guilds/${guild.id}/member-verification`, {
      body: {
        enabled: true,
        description: TRIAGEM.descricao,
        form_fields: [{ field_type: "TERMS", label: "Li e concordo com as regras do servidor", required: true, values: TRIAGEM.regras }],
      },
    });
  });

  // 3. Integração
  await passo("Integração (perguntas e canais padrão)", async () => {
    // Canal padrão precisa ser visível ao @everyone: fora os ocultos dentro de categoria aberta (ex.: 📥・análise-de-fichas).
    const padrao = CATEGORIAS.filter((c) => !["oculto", "rp", "celular", "moradia"].includes(c.perfil))
      .flatMap((c) => c.canais.filter((x) => !["oculto", "celular", "moradia"].includes(x.perfil ?? c.perfil)).map((x) => canal(x.chave)));
    await guild.editOnboarding({
      enabled: true,
      mode: GuildOnboardingMode.OnboardingDefault,
      defaultChannels: padrao,
      prompts: PERGUNTAS.map((p) => ({
        title: p.titulo,
        singleSelect: Boolean(p.unica),
        required: Boolean(p.obrigatoria),
        inOnboarding: !p.soDepois,
        type: p.tipo === "lista" ? GuildOnboardingPromptType.Dropdown : GuildOnboardingPromptType.MultipleChoice,
        options: p.opcoes.map((o) => ({
          title: o.titulo,
          description: o.descricao ?? null,
          emoji: o.emoji,
          roles: o.cargos.map(cargo),
          channels: [],
        })),
      })),
      reason: "Perguntas de entrada",
    });
  });

  // 4. Guia do servidor (rota usada pelo app do Discord; não é documentada para bots).
  // Em 24/11/2026 ela respondeu GET, mas recusou PUT, PATCH e POST (405) para bot:
  // o dono configura no app (Configurações → Integração → Guia do servidor) com o texto de GUIA.
  // Só roda com --guia, para testar de novo se o Discord liberar.
  if (process.argv.includes("--guia")) await passo("Guia do servidor", async () => {
    const corpo = {
      enabled: true,
      welcome_message: { author_ids: [guild.ownerId], message: GUIA.boasVindas },
      new_member_actions: GUIA.tarefas.map((t) => ({
        channel_id: canal(t.canal), action_type: t.acao === "falar" ? 1 : 0, title: t.titulo, description: t.descricao,
        emoji: { name: t.emoji }, icon: null,
      })),
      resource_channels: GUIA.recursos.map((r) => ({
        channel_id: canal(r.canal), title: r.titulo, description: r.descricao, emoji: null, icon: null,
      })),
    };
    // PUT e PATCH voltam 405 nesta rota (testado em 24/11/2026): o app usa POST.
    await client.rest.post(`/guilds/${guild.id}/new-member-welcome`, { body: corpo });
  });

  // 5. Tela de boas-vindas
  await passo("Tela de boas-vindas", async () => {
    await guild.editWelcomeScreen({
      enabled: true,
      description: TELA_DE_BOAS_VINDAS.descricao,
      welcomeChannels: TELA_DE_BOAS_VINDAS.canais.map((c) => ({ channel: canal(c.canal), description: c.descricao, emoji: c.emoji })),
    });
  });
} finally {
  console.log(resultado.join("\n"));
  await client.destroy();
}
