// Anúncio da atualização "telas novas e cozinha com capricho" (26/11/2026) no 🆕・atualizações, com os dois
// trailers (npm run trailer / npm run trailer:cozinha) dentro do container, na galeria de mídia.
//
//   npm run anuncio            -> só monta e mede (limites do Components V2); não manda nada
//   npm run anuncio -- dm teceemi   -> manda a PRÉVIA na DM dessa pessoa (nome de usuário ou id)
//   npm run anuncio -- canal   -> posta no 🆕・atualizações (só com o ok do dono)
//
// Os vídeos vão nas versões de até 10 MB (`*-discord.mp4`): o bot só envia arquivo maior com boost nível 2 (50 MB).

import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AttachmentBuilder, Client, GatewayIntentBits, type SendableChannels } from "discord.js";
import { cartao, divisoria, imagem, medirV2, foraDosLimitesV2, secao, texto, titulo } from "../src/ui/container.ts";
import { divisoria as enfeite, kaomoji, lista } from "../src/ui/enfeites.ts";
import { lerEstado } from "../src/data/estado.ts";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LIMITE = 10 * 1024 * 1024;
const VIDEOS = {
  telas: { arquivo: path.join(RAIZ, "dados/trailer/trailer-discord.mp4"), nome: "trailer-telas.mp4" },
  cozinha: { arquivo: path.join(RAIZ, "dados/trailer/trailer-cozinha-discord.mp4"), nome: "trailer-cozinha.mp4" },
};

for (const v of Object.values(VIDEOS)) {
  if (!existsSync(v.arquivo)) throw new Error(`Falta ${v.arquivo}: rode npm run trailer e npm run trailer:cozinha`);
  if (statSync(v.arquivo).size > LIMITE) throw new Error(`${v.arquivo} passa de 10 MB (limite do bot sem boost nível 2)`);
}

function anuncio() {
  return cartao("info", [
    titulo("🆕", "Telas novas e cozinha", "26 de novembro ・ a cidade ficou mais bonita"),
    divisoria(),
    secao("🎬", "Trailer 1: as telas novas", null, "perfil, celular, mochila e patrimônio"),
    imagem(`attachment://${VIDEOS.telas.nome}`, "Trailer: as telas novas"),
    texto(lista([
      "**/perfil** virou um diário: polaroid, nível, atributos e como você está",
      "Tudo na **cor do seu cargo**: troque a cor e o perfil e o celular acompanham",
      "**/celular** em imagem, nos **4 tiers**: quanto melhor o aparelho, mais apps abrem",
      "**Papel de parede**: 10 artes grátis ou uma foto sua do MidaraGram",
      "**MidaraGram**: poste, curta, comente e siga quem você gosta",
      "**Mochila** em grade de jogo: a maior bolsa muda o fundo e o espaço",
      "**Patrimônio** em vitrine: dinheiro, imóveis, garagem e experiência",
    ], "coracao")),
    divisoria(),
    secao("🍳", "Trailer 2: cozinhar com capricho", null, "o minigame da cozinha da sua casa"),
    imagem(`attachment://${VIDEOS.cozinha.nome}`, "Trailer: cozinhar com capricho"),
    texto(lista([
      "**10 receitas**, do Tamagoyaki ao Tempurá: o nível da cozinha libera mais",
      "⚡ **Rápido** ou 👩‍🍳 **Com capricho**: 3 etapas sorteadas (cesta, cortar, panela, temperar, fogo ou frigideira)",
      "A **mascote prova**: Excelente rende **+1 porção**; queimou, perde uma",
      "**Nível de cozinheiro**: de Aprendiz a Mestre-cuca, cada nível dá **+1 s** por etapa",
      "**Cozinhar junto**: chame alguém e sai **+1 porção**, dividida entre os dois",
    ], "flor")),
    divisoria(),
    texto(`${enfeite("coracao", "atualizacao")}\n-# Abra o /perfil e o /celular para ver o seu ${kaomoji("animado", "atualizacao")}`),
  ], {
    banner: "atualizacao",
    anexos: Object.values(VIDEOS).map((v) => new AttachmentBuilder(v.arquivo, { name: v.nome })),
  });
}

const payload = anuncio();
const medida = medirV2(payload.components);
const problemas = foraDosLimitesV2(medida);
console.log(`Componentes: ${medida.componentes} ・ caracteres: ${medida.caracteres}${problemas.length ? ` ・ PROBLEMAS: ${problemas.join("; ")}` : " ・ dentro dos limites"}`);
for (const v of Object.values(VIDEOS)) console.log(`${v.nome}: ${(statSync(v.arquivo).size / 1048576).toFixed(1)} MB`);
if (problemas.length) process.exit(1);

const modo = process.argv[2];
if (modo !== "dm" && modo !== "canal") {
  console.log("Nada enviado. Use `-- dm <usuário>` para a prévia na DM de alguém ou `-- canal` para postar.");
  process.exit(0);
}

const { DISCORD_TOKEN, DISCORD_GUILD_ID } = process.env;
if (!DISCORD_TOKEN || !DISCORD_GUILD_ID) throw new Error("DISCORD_TOKEN e DISCORD_GUILD_ID precisam estar no .env");
const client = new Client({ intents: [GatewayIntentBits.Guilds] });
await client.login(DISCORD_TOKEN);
try {
  const guild = await client.guilds.fetch(DISCORD_GUILD_ID);
  let destino: SendableChannels;
  if (modo === "dm") {
    // Quem recebe a prévia é dito na linha de comando (o dono do servidor no Discord não é, necessariamente, quem pediu).
    const quem = process.argv[3];
    if (!quem) throw new Error("Diga quem recebe a prévia: npm run anuncio -- dm <usuário ou id>");
    const membro = /^\d{15,}$/.test(quem) ? await guild.members.fetch(quem) : (await guild.members.search({ query: quem, limit: 10 })).find((m) => m.user.username === quem);
    if (!membro) throw new Error(`Ninguém com o usuário "${quem}" no servidor`);
    destino = await membro.user.createDM();
  } else {
    const id = lerEstado().canais["atualizacoes"];
    const canal = id ? await client.channels.fetch(id) : null;
    if (!canal?.isSendable()) throw new Error("Canal 🆕・atualizações não encontrado (estado.json)");
    destino = canal;
  }
  const msg = await destino.send(payload);
  console.log(`Enviado (${modo}): ${msg.url}`);
} finally {
  await client.destroy();
}
