// Anúncio da atualização de 01/12/2026 no 🆕・atualizações, em 4 mensagens: os dois trailers em HD (um por mensagem),
// Destinos e Dotes (sem trailer) e a parte final com o resto e o que mudou. Os anúncios de 26/11 e 27/11 estão no histórico do Git.
//
//   npm run anuncio                       -> só monta e mede (limites do Components V2); não manda nada
//   npm run anuncio -- dm teceemi         -> manda a PRÉVIA na DM dessa pessoa (nome de usuário ou id)
//   npm run anuncio -- canal [--marcar]   -> posta no 🆕・atualizações (só com o ok do dono); --marcar avisa o cargo 🆕 Atualizações
//   ... --partes 3,4                      -> só essas partes (completar um envio que parou no meio)
// Limite do bot por mensagem: ~20 MB (o HD de 20,5 MB foi recusado, o de 19,6 MB passou): vídeo acima disso, recomprima.
//
// Os vídeos saem de `npm run trailer:trabalho|mapas` (dados/trailer/01-12 (trabalho e mapas)/).

import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AttachmentBuilder, Client, GatewayIntentBits, type SendableChannels } from "discord.js";
import { cartao, divisoria, imagem, medirV2, foraDosLimitesV2, secao, texto, titulo, type Payload } from "../src/ui/container.ts";
import { divisoria as enfeite, kaomoji, lista } from "../src/ui/enfeites.ts";
import { lerEstado } from "../src/data/estado.ts";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PASTA = path.join(RAIZ, "dados", "trailer", "01-12 (trabalho e mapas)");
const VIDEOS = {
  trabalho: { arquivo: path.join(PASTA, "trabalho.mp4"), nome: "trailer-maos-a-obra.mp4" },
  mapas: { arquivo: path.join(PASTA, "mapas.mp4"), nome: "trailer-cada-lugar-tem-um-mapa.mp4" },
};
for (const v of Object.values(VIDEOS)) if (!existsSync(v.arquivo)) throw new Error(`Falta ${v.arquivo}: rode npm run trailer:trabalho e trailer:mapas`);

/** `--marcar`: o cargo 🆕 Atualizações vai no topo da parte 1 (marcação só avisa quando a mensagem é ENVIADA, não editada). */
const CARGO_DO_AVISO = process.argv.includes("--marcar") ? lerEstado().cargos["ping_atualizacoes"] ?? null : null;
const DATA = "1º de dezembro";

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

const parte1 = () => parteComTrailer(1, "💼", "Mãos à obra", "trabalhos e lazer", VIDEOS.trabalho, [
  "🧋 **O pedido se monta na tela**: no bubble tea, na cafeteria, na confeitaria, no ramen e na floricultura, o copo, a xícara, o bolo ou o buquê muda a cada escolha",
  "🗣️ **O cliente pede do jeito dele** (\"sou intolerante a lactose\") e você descobre o que servir",
  "🔥 **O CEO não joga o mesmo que o estagiário**: quanto mais alto o cargo, menos tempo e mais exigência",
  "🎟️ **O lazer virou emprego**: os 12 lugares de lazer contratam pelo MiJobs, cada um com o seu turno ilustrado",
  "🪩 **A porta do clube**: confira a idade, a roupa e a lista VIP",
  "🍸 **O seu drinque** com o Bartender Yoru e 🎵 **Siga a batida** no clube: opcionais da noite que aumentam o bônus de XP",
  "💼 O **MiJobs** mostra primeiro as vagas que você já pode pegar, e nas outras diz o que falta",
], "Abra o `/celular` → 💼 MiJobs e procure a sua vaga ・ continua na parte 2", "flor");

const parte2 = () => parteComTrailer(2, "🗺️", "Cada lugar tem um mapa", "dia, noite e objetos que quebram", VIDEOS.mapas, [
  "🗺️ **Os 106 lugares de RP têm mapa pintado**, em todas as cidades e nas duas escolas",
  "**`/mapa`** no canal mostra o lugar na hora de Brasília: dia, pôr do sol e noite, com as lâmpadas acesas",
  "👥 Aparece quem escreveu RP ali nos últimos 30 minutos",
  "🚶 **Ande com as setas** em 8 direções: a sua posição fica guardada e os outros veem onde você está",
  "💥 **Os objetos têm vida** (barracas, vitrines, bicicletas...) e quebram; a ⚔️ **visão da luta** mostra o que bloqueia e o que protege",
  "⚔️ **O combate vem aí**: os mapas já estão prontos para ele",
], "Use `/mapa` num canal de RP ・ continua na parte 3", "fita");

function parte3(): Payload {
  return cartao("info", [
    titulo("🌠", "Destinos e Dotes", `${DATA} ・ parte 3 de 4 ・ o que torna o seu personagem único`),
    divisoria(),
    secao("🌠", "Destinos", lista([
      "**29 cartas em 5 raridades**, cada uma com um efeito próprio que vale no jogo todo; a revelação é animada, maior quanto mais rara",
      "Rolls de 💎 160 (10 por 1.440) com **garantia** (pity), e rolls **grátis** nos níveis 10 a 50, nos marcos (casamento, CEO, mansão, primeiro milhão) e a cada 4 semanas de missões",
      "🔹 **Fragmentos** viram rolls, e o 📚 **Arquivo** guarda os Destinos que você já teve",
      "🗄️ **Slot de Destino** (💎 800): guarda um segundo Destino e troca com o ativo uma vez por dia",
    ], "coracao")),
    divisoria(),
    secao("🧩", "Dotes", lista([
      "**70 talentos** com custo em pontos, até 6 por personagem, escolhidos por nível e por marco",
      "Personagem novo escolhe o Destino e os Dotes na ficha; **quem já tem ficha revela os seus pelo `/perfil`**",
    ], "flor")),
    divisoria(),
    texto("-# Abra o `/perfil` → 🌠 Destino ・ continua na parte 4"),
  ]);
}

function parte4(): Payload {
  return cartao("info", [
    titulo("✨", "E mais nesta atualização", `${DATA} ・ parte 4 de 4 ・ o resto e o que mudou`),
    divisoria(),
    secao("🌸", "E mais", lista([
      "💳 **Onyra por Pix na hora**: 5 pacotes de R$ 5,90 a R$ 89,90, a Onyra cai sozinha e a primeira compra vem com **+50%**",
      "🎁 **Pacote Inicial** (R$ 14,99, uma vez por pessoa): 1 Roll premium, 2 rolls de potencial e os dois bilhetes 2×",
      "🚀 **Recompensas de booster**: 💎 10 por dia no 🎁・recompensas-booster e 5% de desconto nos pacotes, por boost (até 2)",
      "🎰 Toda roleta do `/premium` tem revelação animada e o 🔁 **Girar de novo**",
      "🗳️ **Votações** com tela, e quem impulsiona o servidor vota com **peso 2**",
      "💋 **MiFans**: posts pelo app (📸 Postar), em imagem e em spoiler",
      "🪟 **Janela da viagem** com sol, lua, nuvens e postes, janelas que acendem à noite e **neve no inverno**",
      "🎨 Telas com uma cor por assunto; sem cargo de cor, azul-acinzentado em vez de rosa",
    ], "coracao")),
    divisoria(),
    secao("⚠️", "O que mudou", lista([
      "🎟️ Os **bilhetes 2× duram 6 h** (era 24 h); outro igual soma mais 6 h",
      "🎯 O roll de potencial de **um atributo** custa **💎 400**, mais que o geral, porque você escolhe qual",
      "✨ **Tudo o que foi pago com Onyra é permanente**: não se perde na troca de personagem nem no reset",
      "🎒 Na mochila, os celulares ficam em 🔮 Especiais, e as barras do corpo aparecem só no `/perfil`",
      "🧭 Os botões trocam a tela no lugar, e toda tela do `/perfil` tem ↩️ Perfil para voltar",
    ], "flor")),
    divisoria(),
    texto(`${enfeite("coracao", "atualizacao-01-12")}\n-# Bom trabalho e boas histórias na cidade! ${kaomoji("amor", "atualizacao-01-12")}`),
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
