// Anúncio da atualização de 27/11/2026 no 🆕・atualizações, em 4 mensagens: os três trailers em HD (um por mensagem; o bot
// consegue mandar o HD, testado em 27/11) e a parte final com o resto e o que mudou. O anúncio de 26/11 está no histórico do Git.
//
//   npm run anuncio                       -> só monta e mede (limites do Components V2); não manda nada
//   npm run anuncio -- dm teceemi         -> manda a PRÉVIA na DM dessa pessoa (nome de usuário ou id)
//   npm run anuncio -- canal [--marcar]   -> posta no 🆕・atualizações (só com o ok do dono); --marcar avisa o cargo 🆕 Atualizações
//   ... --partes 3,4                      -> só essas partes (completar um envio que parou no meio)
// Limite do bot por mensagem: ~20 MB (o HD de 20,5 MB foi recusado, o de 19,6 MB passou): vídeo acima disso, recomprima.
//
// Os vídeos saem de `npm run trailer:vida|personagem|cidade` (dados/trailer/27-11 (vida, personagem, cidade)/).

import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AttachmentBuilder, Client, GatewayIntentBits, type SendableChannels } from "discord.js";
import { cartao, divisoria, imagem, medirV2, foraDosLimitesV2, secao, texto, titulo, type Payload } from "../src/ui/container.ts";
import { divisoria as enfeite, kaomoji, lista } from "../src/ui/enfeites.ts";
import { lerEstado } from "../src/data/estado.ts";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PASTA = path.join(RAIZ, "dados", "trailer", "27-11 (vida, personagem, cidade)");
const VIDEOS = {
  vida: { arquivo: path.join(PASTA, "vida-a-dois.mp4"), nome: "trailer-vida-a-dois.mp4" },
  personagem: { arquivo: path.join(PASTA, "personagem.mp4"), nome: "trailer-seu-personagem.mp4" },
  cidade: { arquivo: path.join(PASTA, "cidade.mp4"), nome: "trailer-uma-cidade-viva.mp4" },
};
for (const v of Object.values(VIDEOS)) if (!existsSync(v.arquivo)) throw new Error(`Falta ${v.arquivo}: rode npm run trailer:vida, trailer:personagem e trailer:cidade`);

/** `--marcar`: o cargo 🆕 Atualizações vai no topo da parte 1 (marcação só avisa quando a mensagem é ENVIADA, não editada). */
const CARGO_DO_AVISO = process.argv.includes("--marcar") ? lerEstado().cargos["ping_atualizacoes"] ?? null : null;
const DATA = "27 de novembro";

/** Uma parte com trailer: título, o vídeo e o que tem nele. */
function parteComTrailer(n: number, emoji: string, nome: string, sub: string, video: { arquivo: string; nome: string }, itens: string[], fim: string, marcador: "coracao" | "flor" | "fita"): Payload {
  const p = cartao("info", [
    titulo(emoji, nome, `${DATA} ・ parte ${n} de 4 ・ ${sub}`),
    n === 1 && CARGO_DO_AVISO ? texto(`-# 🔔 <@&${CARGO_DO_AVISO}>`) : null,
    divisoria(),
    imagem(`attachment://${video.nome}`, `Trailer: ${nome}`),
    texto(lista(itens, marcador)),
    divisoria(),
    texto(`-# ${fim}`),
  ], { banner: n === 1 ? "atualizacao" : undefined, anexos: [new AttachmentBuilder(video.arquivo, { name: video.nome })] });
  // cartao() não deixa marcar ninguém por padrão: aqui só o cargo do aviso.
  return n === 1 && CARGO_DO_AVISO ? { ...p, allowedMentions: { roles: [CARGO_DO_AVISO] } } : p;
}

const parte1 = () => parteComTrailer(1, "💞", "Vida a dois", "relações, encontros e família", VIDEOS.vida, [
  "**Relações** em escada: 🤝 Amizade → 💓 Interesse → 💑 Namoro → 💟 Noivado → 💒 Casamento, cada passo um **pedido aceito** (poliamor só com o sim de todos)",
  "A **afinidade** (10 corações) sobe com presentes pelo `/dar`, RP juntos, encontros e conversas no MiChat",
  "🌸 **Encontros**: convide para um lugar da cidade e troquem RP lá, um respondendo ao outro: afinidade e XP para os dois",
  "💒 O casamento sai no **MiNews**, e os casados escolhem o **sobrenome** da família",
  "👶 **Filhos**: 7 dias de gestação; de raças diferentes nasce um **híbrido** (anjo com demônio = Nefilim)",
  "🔄 **Assumir um filho** é trocar de personagem com herança, e **os pais decidem** quem assume",
  "🌳 A **árvore** da família e o 🏆 ranking de **ships**",
], "Abra o `/perfil` → 💞 Relações para começar ・ continua na parte 2", "coracao");

const parte2 = () => parteComTrailer(2, "🧬", "Seu personagem", "raças, níveis, combate e o seu dia", VIDEOS.personagem, [
  "🧬 **Raças em carta**: lore, 2 vantagens e 1 desvantagem com efeito de verdade; **quanto mais rara, mais forte**",
  "🌟 O aviso de **subiu de nível** chega só para você, e há 1 ponto de atributo a cada 3 níveis",
  "⚔️ **Combate**: o hexágono dos 6 status (Ataque, Defesa, Precisão, Esquiva, Foco e Iniciativa) no `/perfil`",
  "🎀 **Acessórios**: 3 espaços, do comum ao luxo; o bônus passa do potencial, mas eles **sujam** (lave na lavanderia ou em casa)",
  "📅 **Hoje**: missões do dia e da semana, **55 conquistas** e 26 marcos, que dão 💎 Onyra",
  "💎 **Premium**: rolls de raça e de potencial, com as chances à vista e a escolha entre o novo e o atual",
  "🎨 Todas as telas novas seguem a **cor do seu cargo**",
], "Abra o `/perfil` e veja o seu ・ continua na parte 3", "flor");

const parte3 = () => parteComTrailer(3, "🏙️", "Uma cidade viva", "viagens, lazer e lojas", VIDEOS.cidade, [
  "🛬 Quem chega e quem parte ganha um cartão na 🛎️ **Recepção**",
  "🪟 **A janela da viagem**: a paisagem muda com o caminho, o transporte e a hora do dia",
  "🚆 **Chat da viagem**: um tópico só de quem viaja junto, com o RP valendo XP; fecha na chegada",
  "👥 **Trem e ônibus em grupo**: chame os amigos, cada um paga a sua passagem e vocês partem juntos",
  "🎟️ **Lazer** em 12 lugares: relaxar, diversão com minigames (karaokê, boliche, tiro ao alvo...) e noite, sozinho ou em dupla",
  "🛒 Balcão das lojas, consumir, mesa de troca e aniversários, tudo em imagem",
  "📈 **MiBank**: poupança, CDB, ações das empresas do servidor e MiCoin, com gráfico; e empréstimos",
], "Abra a bilheteria de uma estação e viaje ・ continua na parte 4", "fita");

function parte4(): Payload {
  return cartao("info", [
    titulo("✨", "E mais nesta atualização", `${DATA} ・ parte 4 de 4 ・ o resto e o que mudou`),
    divisoria(),
    secao("🌸", "E mais", lista([
      "🔞 **MiFans** (assinatura semanal, no canal restrito) e 🚩 **denúncia** de post no MiGram",
      "🍰 **63 itens novos**, comidas com efeito (XP ou tempo nos minigames) e presentes que sobem a afinidade",
      "💼 **Minigames de emprego** que combinam com o lugar e ficam mais difíceis conforme o cargo",
      "📥 Ficha aprovada e 🎫 tickets em imagem",
      "🗺️ Canais com **divisórias**, organizados por seção",
    ], "coracao")),
    divisoria(),
    secao("⚠️", "O que mudou", lista([
      "**Preços +25%** (salários e dinheiro inicial continuam iguais)",
      "**Teto de 25 mensagens de RP com XP por dia**; chegar nele é a missão diária fixa (💎 30 Onyra)",
      "**Raças rebalanceadas**: as fichas foram ajustadas sozinhas, sem perder nada",
      "**Potencial até 3×** e **1 ponto de atributo a cada 3 níveis**: quem já tinha nível ganhou os pontos",
      "**Requisitos dos empregos ×1,2**, e \"turnos\" agora se chama **Tempo de experiência** (quem estava no cargo continua)",
      "**MiFans**: a assinatura passou a ser de **7 dias** (era 30)",
      "O canal 🌟・níveis saiu: o aviso de nível chega **só para você**",
    ], "flor")),
    divisoria(),
    texto(`${enfeite("coracao", "atualizacao-27")}\n-# Boas histórias na cidade! ${kaomoji("amor", "atualizacao-27")}`),
  ]);
}

const mensagens = [parte1(), parte2(), parte3(), parte4()];
let problemas = 0;
for (const [i, m] of mensagens.entries()) {
  const medida = medirV2(m.components);
  const fora = foraDosLimitesV2(medida);
  problemas += fora.length;
  const mb = ((m.files ?? []) as { attachment: unknown }[]).reduce((s, f) => s + (typeof f.attachment === "string" ? statSync(f.attachment).size : 0), 0) / 1048576;
  console.log(`Parte ${i + 1}: ${medida.componentes} componentes ・ ${medida.caracteres} caracteres ・ ${mb.toFixed(1)} MB${fora.length ? ` ・ PROBLEMAS: ${fora.join("; ")}` : " ・ dentro dos limites"}`);
}
if (problemas) process.exit(1);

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
  // `--partes 3,4`: manda só essas (para completar um envio que parou no meio).
  const iPartes = process.argv.indexOf("--partes");
  const so = iPartes >= 0 ? new Set((process.argv[iPartes + 1] ?? "").split(",").map(Number)) : null;
  for (const [k, m] of mensagens.entries()) {
    if (so && !so.has(k + 1)) continue;
    const msg = await destino.send(m);
    console.log(`Enviado (${modo}): ${msg.url}`);
  }
} finally {
  await client.destroy();
}
