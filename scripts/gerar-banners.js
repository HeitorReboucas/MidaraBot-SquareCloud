// Desenha os banners de src/data/banners.js em assets/banners/<id>.webp, e a
// cartela de cores em assets/banners/paleta.webp.
//
//   npm run banners                 # todos
//   npm run banners -- tokyo regras # só esses (use "paleta" para a cartela)
//
// Depois de gerar: ABRA as imagens e confira (skill banner-discord).

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BANNERS } from "../src/data/banners.js";
import { CORES } from "../src/data/cargos.js";
import { desenharBanner } from "../src/ui/banner.js";
import { COR } from "../src/ui/container.js";
import { desenharPaleta } from "../src/ui/paleta.js";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PASTA = path.join(RAIZ, "assets", "banners");
mkdirSync(PASTA, { recursive: true });

const pedidos = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const ids = pedidos.length ? pedidos : [...Object.keys(BANNERS), "paleta"];

for (const id of ids) {
  if (id === "paleta") {
    writeFileSync(path.join(PASTA, "paleta.webp"), await desenharPaleta(CORES));
    console.log("paleta: ok");
    continue;
  }
  const d = BANNERS[id];
  if (!d) throw new Error(`banner desconhecido: ${id}`);
  const img = await desenharBanner({ ...d, cor: COR[d.cor] ?? d.cor });
  writeFileSync(path.join(PASTA, `${id}.webp`), img);
  console.log(`${id}: ok (${Math.round(img.length / 1024)} KB)`);
}
