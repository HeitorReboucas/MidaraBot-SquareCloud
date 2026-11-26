// Envia os PNGs de assets/emojis/rp_*.png como emojis do APLICATIVO (do bot,
// não do servidor) e grava os ids em src/data/emojis-ids.json. Skill pedir-emoji.
// Idempotente: o que já existe no Discord só tem o id gravado; só envia o que falta.
//
//   npm run emojis               # só mostra o plano
//   npm run emojis -- executar   # envia (um a cada 6 s) e grava os ids
//   npm run emojis -- executar rp_cozinheiro rp_outro   # só esses (os outros que faltam ficam para depois)
//
// Banners e ícones grandes NÃO precisam disto: eles leem o PNG do disco.
// Isto é só para usar o emoji próprio em texto e botões.

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { ARQUIVO_IDS, PASTA_EMOJIS, type IdsDeEmoji } from "../src/data/emojis.ts";

/** Emoji como a API do Discord devolve (só o que usamos). */
interface EmojiDaApi {
  id: string;
  name: string;
}

const token = process.env.DISCORD_TOKEN;
const appId = process.env.DISCORD_CLIENT_ID;
if (!token || !appId) throw new Error("DISCORD_TOKEN e DISCORD_CLIENT_ID precisam estar no .env");

const executar = process.argv.includes("executar");
/** Nomes pedidos na linha de comando (rp_...): só eles entram no envio. Nenhum = todos os que faltam. */
const so = new Set(process.argv.slice(2).filter((a) => a.startsWith("rp_")).map((a) => a.replace(/\.png$/, "")));
const api = `https://discord.com/api/v10/applications/${appId}/emojis`;
const headers = { Authorization: `Bot ${token}`, "Content-Type": "application/json" };
const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

async function chamar<T>(url: string, init: RequestInit = {}): Promise<T> {
  for (;;) {
    const r = await fetch(url, { ...init, headers });
    if (r.status === 429) {
      const { retry_after } = (await r.json()) as { retry_after: number };
      await espera((retry_after + 0.5) * 1000);
      continue;
    }
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
    return (await r.json()) as T;
  }
}

const existentes = (await chamar<{ items: EmojiDaApi[] }>(api)).items;
const ids: IdsDeEmoji = {};
for (const e of existentes) if (e.name.startsWith("rp_")) ids[e.name] = { id: e.id };

const arquivos = readdirSync(PASTA_EMOJIS).filter((f) => /^rp_[a-z0-9_]+\.png$/.test(f));
const faltam = arquivos.filter((f) => !ids[path.basename(f, ".png")] && (!so.size || so.has(path.basename(f, ".png"))));
console.log(`${arquivos.length} imagens, ${arquivos.length - faltam.length} já no Discord, ${faltam.length} a enviar.`);
for (const f of faltam) console.log("  a enviar:", f);

if (executar) {
  for (const [i, f] of faltam.entries()) {
    if (i > 0) await espera(6_000);
    const nome = path.basename(f, ".png");
    const png = await sharp(readFileSync(path.join(PASTA_EMOJIS, f))).resize(128, 128).png().toBuffer();
    const criado = await chamar<EmojiDaApi>(api, {
      method: "POST",
      body: JSON.stringify({ name: nome, image: `data:image/png;base64,${png.toString("base64")}` }),
    });
    ids[nome] = { id: criado.id };
    console.log("enviado", nome);
  }
  writeFileSync(ARQUIVO_IDS, JSON.stringify(ids, null, 2) + "\n");
  console.log("ids gravados em", ARQUIVO_IDS);
}
