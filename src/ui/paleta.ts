// Cartela visual das cores de nome (painel de cores): 16 amostras com nome e
// HEX, num fundo NEUTRO (creme e cinza bem claro: pedido do dono, 29/11/2026, para as cores
// frias e as neutras aparecerem como são). Vai como imagem no container do #cores.

import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { hexTexto } from "../data/cargos.ts";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const FONTE = { arquivo: path.join(RAIZ, "assets", "fontes", "MPLUSRounded1c-ExtraBold.ttf"), nome: "Rounded Mplus 1c ExtraBold" };

const L = 1200;
const COLUNAS = 4;
const CARTAO_L = 262;
const CARTAO_A = 96;
const GAP = 18;
const TOPO = 40;

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
const escapar = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function texto(t: string, tam: number, cor: string) {
  const { data, info } = await sharp({
    text: { text: `<span foreground="${cor}">${escapar(t)}</span>`, font: `${FONTE.nome} ${tam}`, fontfile: FONTE.arquivo, rgba: true, dpi: 72 },
  }).png().toBuffer({ resolveWithObject: true });
  return { input: data, w: info.width, h: info.height };
}

export async function desenharPaleta(cores: readonly { nome: string; hex: number }[]): Promise<Buffer> {
  const linhas = Math.ceil(cores.length / COLUNAS);
  const A = TOPO * 2 + linhas * CARTAO_A + (linhas - 1) * GAP;
  const largura = COLUNAS * CARTAO_L + (COLUNAS - 1) * GAP;
  const x0 = Math.round((L - largura) / 2);

  const cartoes = cores.map((c, i) => {
    const x = x0 + (i % COLUNAS) * (CARTAO_L + GAP);
    const y = TOPO + Math.floor(i / COLUNAS) * (CARTAO_A + GAP);
    return `<g>
      <rect x="${x}" y="${y}" width="${CARTAO_L}" height="${CARTAO_A}" rx="24" fill="#FFFFFF" opacity="0.92"/>
      <rect x="${x + 6}" y="${y + 6}" width="${CARTAO_L - 12}" height="${CARTAO_A - 12}" rx="19" fill="none" stroke="#D6D3CC" stroke-width="2" stroke-dasharray="6 5"/>
      <circle cx="${x + 50}" cy="${y + CARTAO_A / 2}" r="29" fill="${hex(c.hex)}" stroke="#3F3F46" stroke-opacity="0.18" stroke-width="3"/>
      <circle cx="${x + 41}" cy="${y + CARTAO_A / 2 - 10}" r="7" fill="#FFFFFF" opacity="0.55"/>
    </g>`;
  });

  const fundo = Buffer.from(`<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FBF8F2"/><stop offset="0.5" stop-color="#F1EFEA"/><stop offset="1" stop-color="#E9EBEE"/>
      </linearGradient>
      <pattern id="po" width="30" height="30" patternUnits="userSpaceOnUse" patternTransform="rotate(12)">
        <circle cx="7" cy="7" r="2.6" fill="#FFFFFF" opacity="0.6"/><circle cx="22" cy="22" r="2.6" fill="#FFFFFF" opacity="0.6"/>
      </pattern>
    </defs>
    <rect x="5" y="5" width="${L - 10}" height="${A - 10}" rx="34" fill="url(#g)"/>
    <rect x="5" y="5" width="${L - 10}" height="${A - 10}" rx="34" fill="url(#po)"/>
    ${cartoes.join("\n")}
    <rect x="5" y="5" width="${L - 10}" height="${A - 10}" rx="34" fill="none" stroke="#FFFFFF" stroke-width="8"/>
  </svg>`);

  const camadas: sharp.OverlayOptions[] = [];
  for (const [i, c] of cores.entries()) {
    const x = x0 + (i % COLUNAS) * (CARTAO_L + GAP);
    const y = TOPO + Math.floor(i / COLUNAS) * (CARTAO_A + GAP);
    let nome = await texto(c.nome, 26, "#3F3F46");
    const livre = CARTAO_L - 94 - 16;
    if (nome.w > livre) nome = await texto(c.nome, Math.floor((26 * livre) / nome.w), "#3F3F46");
    const codigo = await texto(hexTexto(c.hex), 20, "#7A7A85");
    const bloco = nome.h + 4 + codigo.h;
    const ty = y + Math.round((CARTAO_A - bloco) / 2);
    camadas.push({ input: nome.input, left: x + 94, top: ty }, { input: codigo.input, left: x + 94, top: ty + nome.h + 4 });
  }
  return sharp(fundo).composite(camadas).webp({ quality: 92 }).toBuffer();
}
