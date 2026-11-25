// Desenha os banners de src/data/banners.ts em assets/banners/<id>.webp, e a
// cartela de cores em assets/banners/paleta.webp.
//
//   npm run banners                 # todos
//   npm run banners -- tokyo regras # só esses (use "paleta" para a cartela)
//
// Depois de gerar: ABRA as imagens e confira (skill banner-discord).

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BANNERS } from "../src/data/banners.ts";
import { CORES } from "../src/data/cargos.ts";
import { desenharCapa } from "../src/ui/banner-estilos.ts";
import { COR } from "../src/ui/container.ts";
import { desenharPaleta } from "../src/ui/paleta.ts";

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
  const img = await desenharCapa({ ...d, cor: COR[d.cor] });
  writeFileSync(path.join(PASTA, `${id}.webp`), img);
  console.log(`${id}: ok (${Math.round(img.length / 1024)} KB)`);
}
