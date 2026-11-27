// Anúncio da atualização de 26/11/2026 no 🆕・atualizações, em duas mensagens: a parte 1 com os dois trailers
// (npm run trailer / npm run trailer:cozinha) na galeria de mídia; a parte 2 com o resto do que chegou desde o anúncio
// anterior (25/11, 22:27): cômodos e obras, convivência e contas, corpo, estudos, guias e detalhes.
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
  telas: { arquivo: path.join(RAIZ, "dados/trailer/26-11 (telas e cozinha)/telas-discord.mp4"), nome: "trailer-telas.mp4" },
  cozinha: { arquivo: path.join(RAIZ, "dados/trailer/26-11 (telas e cozinha)/cozinha-discord.mp4"), nome: "trailer-cozinha.mp4" },
};

for (const v of Object.values(VIDEOS)) {
  if (!existsSync(v.arquivo)) throw new Error(`Falta ${v.arquivo}: rode npm run trailer e npm run trailer:cozinha`);
  if (statSync(v.arquivo).size > LIMITE) throw new Error(`${v.arquivo} passa de 10 MB (limite do bot sem boost nível 2)`);
}

/** `--marcar`: o cargo 🆕 Atualizações vai no topo da parte 1 (marcação só avisa quando a mensagem é ENVIADA, não editada). */
const CARGO_DO_AVISO = process.argv.includes("--marcar") ? lerEstado().cargos["ping_atualizacoes"] ?? null : null;

function parte1() {
  const p = cartao("info", [
    titulo("🆕", "Telas novas e cozinha", "26 de novembro ・ parte 1 de 2 ・ os trailers"),
    CARGO_DO_AVISO ? texto(`-# 🔔 <@&${CARGO_DO_AVISO}>`) : null,
    divisoria(),
    secao("🎬", "Trailer 1: as telas novas", null, "perfil, celular, mochila e patrimônio"),
    imagem(`attachment://${VIDEOS.telas.nome}`, "Trailer: as telas novas"),
    texto(lista([
      "**/perfil** virou um diário: polaroid, nível, atributos e como você está",
      "Tudo na **cor do seu cargo**: troque a cor e o perfil e o celular acompanham",
      "**/celular** em imagem, nos **4 tiers**: quanto melhor o aparelho, mais apps abrem",
      "**Papel de parede**: 10 artes grátis ou uma foto sua do MiGram",
      "**MiGram**: poste, curta, comente e siga quem você gosta",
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
    texto(`${enfeite("coracao", "atualizacao")}\n-# Abra o /perfil e o /celular para ver o seu ・ continua na parte 2 ${kaomoji("animado", "atualizacao")}`),
  ], {
    banner: "atualizacao",
    anexos: Object.values(VIDEOS).map((v) => new AttachmentBuilder(v.arquivo, { name: v.nome })),
  });
  // cartao() não deixa marcar ninguém por padrão: aqui só o cargo do aviso.
  return CARGO_DO_AVISO ? { ...p, allowedMentions: { roles: [CARGO_DO_AVISO] } } : p;
}

/** O resto do que chegou, sem trailer: só anotado. */
function parte2() {
  return cartao("info", [
    titulo("✨", "E mais nesta atualização", "26 de novembro ・ parte 2 de 2 ・ casa, corpo, estudos e guias"),
    divisoria(),
    secao("🏠", "Moradia: cômodos e obras", lista([
      "Toda moradia virou uma **planta**: vem com Quarto, Banheiro, Cozinha, Sala e Armazém, e tem **espaços livres** (apartamento 1, casa 3, mansão 7)",
      "Cada cômodo sobe de nível por **obra** (de 6 h a 4 dias), e cada nível faz algo: dormir, banho, cozinhar, XP na Sala, baú maior",
      "Extras: 💻 Escritório (mais tempo nos minigames), 🅿️ Garagem (combustível mais barato) e 🌱 Horta; na mansão, 🧖 Spa, 🏋️ Academia, 🍷 Adega e 🛬 Heliponto",
      "A qualidade (simples, confortável, luxo) virou nível de cômodo: as moradias antigas mudaram **sem perder nada**",
    ], "coracao")),
    divisoria(),
    secao("🫂", "Convivência e contas da casa", lista([
      "👑 Dono, 🔑 Responsável, 🫂 Morador e 💌 Convidado, cada um com as suas permissões (o dono liga e desliga)",
      "O convidado **pede** para usar Quarto, Banheiro, Cozinha, Horta ou Academia, e quem pode libera por **24 h**",
      "**Contas da casa** toda semana (luz, água e gás); sem pagar, a casa fica **sem luz e água** até quitar",
    ], "coracao")),
    divisoria(),
    secao("❤️", "Corpo do personagem", lista([
      "Barras novas: **Vida** e **Higiene**, junto de fome, sede e energia",
      "Elas caem com **atividade** (RP, turno e estudo), não com o tempo parado",
      "Higiene baixa: **Mal cheiroso** (−1 em Social); zerada: **Imundo(a)**, que não trabalha",
      "Lenço umedecido, Desodorante e Kit de higiene na Farmácia e no Mercado; Curativo e Kit de primeiros socorros devolvem a vida",
    ], "flor")),
    divisoria(),
    secao("🎓", "Estudos", lista([
      "**Técnico Geral 1, 2 e 3** na Escola Técnica Hanazono e **Faculdade** (Exatas, Humanas, Saúde ou Geral) na Universidade Seiran, com **vestibular**",
      "Aula é RP nos canais da escola; **prova** no fim de cada período; no fim, **diploma** e notícia de formatura",
      "Quem estuda tem só o emprego de **meio período** (estudante é a profissão principal)",
      "Cargos com 🛠️ ou 🎓 agora **pedem o diploma** (quem já estava no cargo continua)",
    ], "flor")),
    divisoria(),
    secao("📖", "Guias", lista([
      "**/guia**: todos os sistemas explicados, com os números de verdade e os **seus** (o que falta para a promoção, matrícula, corpo...)",
      "Botão **❓ Como funciona** nos apps do celular, na mochila e na bilheteria",
      "No MiMap, cada cidade tem o **mapa visto de cima** e um **Guia** (pontos turísticos, onde comer, compras, serviços)",
    ], "fita")),
    divisoria(),
    secao("🌸", "Detalhes", lista([
      "MiChat **ao vivo**: ✓✓ visualizada e a conversa se atualiza sozinha",
      "Posts dos canais em imagem: o Gram parece rede social, o News um portal e o Market um app de classificados",
      "MiMarket com **compra direta**: anuncie um item da mochila; quem compra paga pela conta e o item muda de mão na hora",
      "Ficha com **sexo** e **gênero** separados ・ quem posta no Gram pode apagar o próprio post",
      "🎫 Passe de trem na bilheteria ・ o balcão das lojas abre a lista só para quem clica",
    ], "fita")),
    divisoria(),
    texto(`${enfeite("coracao", "atualizacao-2")}\n-# Boas histórias na cidade! ${kaomoji("amor", "atualizacao")}`),
  ]);
}

const mensagens = [parte1(), parte2()];
let problemas = 0;
for (const [i, m] of mensagens.entries()) {
  const medida = medirV2(m.components);
  const fora = foraDosLimitesV2(medida);
  problemas += fora.length;
  console.log(`Parte ${i + 1}: ${medida.componentes} componentes ・ ${medida.caracteres} caracteres${fora.length ? ` ・ PROBLEMAS: ${fora.join("; ")}` : " ・ dentro dos limites"}`);
}
for (const v of Object.values(VIDEOS)) console.log(`${v.nome}: ${(statSync(v.arquivo).size / 1048576).toFixed(1)} MB`);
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
  for (const m of mensagens) {
    const msg = await destino.send(m);
    console.log(`Enviado (${modo}): ${msg.url}`);
  }
} finally {
  await client.destroy();
}
