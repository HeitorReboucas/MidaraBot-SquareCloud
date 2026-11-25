// Cartão da ficha em IMAGEM (1200x560) para o /perfil: a aparência à esquerda e, à direita,
// nome, raça/idade/cidade e as barras dos atributos (atual / potencial). Mesmo fundo pastel,
// fonte (M PLUS Rounded 1c) e enfeites dos banners (src/ui/banner.ts). Só sharp.

import { readFileSync } from "node:fs";
import sharp from "sharp";
import { TEMAS, brilho, caber, coracao, hex, sakura, texto, tom } from "./banner.ts";
import { pngDoEmoji } from "./icone.ts";

export interface LinhaDeAtributo {
  nome: string;
  emoji: string;
  atual: number;
  maximo: number;
}

export interface DadosDaImagem {
  nome: string;
  /** "Elfo ・ 120 anos ・ Kyoto" (sem emoji: a fonte não desenha emoji). */
  sub: string;
  /** Caminho da aparência; null usa o emoji grande. */
  foto: string | null;
  emojiSemFoto: string;
  atributos: readonly LinhaDeAtributo[];
  /** Cor do cartão: a do cargo de cor da pessoa (o fundo, a moldura e as barras saem dela). */
  cor: number;
}

const L = 1200;
const A = 560;
const M = 36; // margem do painel
const FOTO = { x: 72, y: 72, l: 340, a: 416, r: 30 };
const DIR = 470; // onde começa a coluna de texto
const BARRA = { l: 430, a: 26 };

const t = TEMAS.sakura;

function fundo(cor: string): string {
  const enfeites = [
    sakura(1120, 70, 26, 12, tom(cor, 0.55), "#FFFFFF"),
    sakura(1150, 140, 14, 40, tom(cor, 0.7), "#FFFFFF"),
    brilho(1080, 120, 12, "#FFFFFF"),
    coracao(1135, 500, 24, -12, tom(cor, 0.6)),
    brilho(1090, 470, 9, "#FFFFFF"),
    sakura(60, 520, 18, 20, tom(cor, 0.65), "#FFFFFF"),
  ].join("");
  return `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${tom(cor, 0.86)}"/><stop offset="0.55" stop-color="${tom(cor, 0.95)}"/><stop offset="1" stop-color="${tom(cor, 0.8)}"/>
    </linearGradient>
    <pattern id="po" width="34" height="34" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="3" fill="${tom(cor, 0.55)}" opacity="${t.poOpac}"/></pattern></defs>
    <rect width="${L}" height="${A}" rx="34" fill="url(#g)"/>
    <rect width="${L}" height="${A}" rx="34" fill="url(#po)"/>
    <rect x="${M}" y="${M}" width="${L - 2 * M}" height="${A - 2 * M}" rx="28" fill="#FFFFFF" opacity="0.72"/>
    <rect x="${M + 8}" y="${M + 8}" width="${L - 2 * M - 16}" height="${A - 2 * M - 16}" rx="22" fill="none" stroke="${cor}" stroke-width="3" stroke-dasharray="10 8" opacity="0.8"/>
    <rect x="${FOTO.x - 8}" y="${FOTO.y - 8}" width="${FOTO.l + 16}" height="${FOTO.a + 16}" rx="${FOTO.r + 6}" fill="#FFFFFF"/>
    <rect x="${FOTO.x - 8}" y="${FOTO.y - 8}" width="${FOTO.l + 16}" height="${FOTO.a + 16}" rx="${FOTO.r + 6}" fill="none" stroke="${tom(cor, 0.35)}" stroke-width="3"/>
    ${enfeites}
  </svg>`;
}

/** A aparência recortada (cobre o quadro, foco no rosto: topo) com cantos redondos. */
async function retrato(caminho: string | null, emoji: string, cor: string): Promise<Buffer> {
  const mascara = Buffer.from(`<svg width="${FOTO.l}" height="${FOTO.a}"><rect width="${FOTO.l}" height="${FOTO.a}" rx="${FOTO.r}" fill="#fff"/></svg>`);
  let base: Buffer;
  try {
    if (!caminho) throw new Error("sem foto");
    base = await sharp(readFileSync(caminho)).resize(FOTO.l, FOTO.a, { fit: "cover", position: "top" }).png().toBuffer();
  } catch {
    // Sem foto (ou foto quebrada): o emoji da raça grande num fundo da cor do cartão.
    const icone = await pngDoEmoji(emoji, 220).catch(() => null);
    base = await sharp({ create: { width: FOTO.l, height: FOTO.a, channels: 4, background: tom(cor, 0.75) } })
      .composite(icone ? [{ input: icone, gravity: "center" }] : []).png().toBuffer();
  }
  // Um composite por vez no sharp: a máscara vai numa segunda passada.
  return sharp(base).composite([{ input: mascara, blend: "dest-in" }]).png().toBuffer();
}

function barras(cor: string, linhas: readonly LinhaDeAtributo[], y0: number, passo: number): string {
  return linhas.map((at, i) => {
    const y = y0 + i * passo + 46;
    const f = at.maximo > 0 ? Math.max(0, Math.min(1, at.atual / at.maximo)) : 0;
    const cheio = Math.max(BARRA.a, Math.round(BARRA.l * f));
    return `<rect x="${DIR + 56}" y="${y}" width="${BARRA.l}" height="${BARRA.a}" rx="${BARRA.a / 2}" fill="${tom(cor, 0.82)}"/>
      <rect x="${DIR + 56}" y="${y}" width="${cheio}" height="${BARRA.a}" rx="${BARRA.a / 2}" fill="${cor}"/>
      <rect x="${DIR + 62}" y="${y + 5}" width="${Math.max(0, cheio - 12)}" height="6" rx="3" fill="#FFFFFF" opacity="0.45"/>`;
  }).join("");
}

/** Brilho percebido de 0 (preto) a 1 (branco). */
function luz(cor: string): number {
  const n = parseInt(cor.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

export async function desenharFicha(d: DadosDaImagem): Promise<Buffer> {
  // Cor clara demais (branco, amarelo manteiga) some no fundo claro: escurece para as barras.
  const base = hex(d.cor);
  const cor = luz(base) > 0.78 ? tom(base, -0.38) : base;
  // Texto num tom bem escuro da própria cor (unissex: não fica vinho em toda cor).
  const escuro = tom(cor, -0.62);
  const suave = tom(cor, -0.4);
  const largura = 1070 - DIR; // até antes da sakura do canto
  const [nome, sub] = await Promise.all([caber(d.nome, 60, largura, escuro), caber(d.sub, 28, largura, suave)]);
  const y0 = 92 + nome.h + sub.h; // primeira linha de atributo
  const passo = Math.min(88, Math.floor((A - M - 40 - y0) / Math.max(1, d.atributos.length)));

  const camadas: sharp.OverlayOptions[] = [
    { input: await retrato(d.foto, d.emojiSemFoto, cor), left: FOTO.x, top: FOTO.y },
    { input: nome.input, left: DIR, top: 70 },
    { input: sub.input, left: DIR + 2, top: 78 + nome.h },
    { input: Buffer.from(`<svg width="${L}" height="${A}">${barras(cor, d.atributos, y0, passo)}</svg>`), left: 0, top: 0 },
  ];
  for (const [i, at] of d.atributos.entries()) {
    const y = y0 + i * passo;
    const [rotulo, valor, icone] = await Promise.all([
      texto(at.nome, 30, escuro),
      texto(`${at.atual} / ${at.maximo}`, 26, suave),
      pngDoEmoji(at.emoji, 44).catch(() => null),
    ]);
    if (icone) camadas.push({ input: icone, left: DIR, top: y + 18 }); // no meio do rótulo + barra
    camadas.push({ input: rotulo.input, left: DIR + 56, top: y + 4 });
    camadas.push({ input: valor.input, left: DIR + 56 + BARRA.l - valor.w, top: y + 8 });
  }
  return sharp(Buffer.from(fundo(cor))).composite(camadas).png().toBuffer();
}
