// Banner de capa (1200x300) rosa/kawaii, estética Amino. Só depende de sharp:
// SVG para o fundo e os enfeites, texto desenhado pelo sharp com fonte própria
// (M PLUS Rounded 1c, que tem japonês), e composite das camadas.
//
// Guia: skill banner-discord (.claude/skills/banner-discord/SKILL.md).
//
// Camadas, de baixo para cima:
//   1. Fundo: degradê pastel do tema, bolinhas (poá), duas manchas de luz.
//   2. Renda: meias-luas brancas no topo e na base, costura tracejada na cor
//      do banner e borda branca de "adesivo".
//   3. Enfeites espalhados à direita (sakura, brilhos, corações), em posições
//      sorteadas com semente = título: cada banner é diferente, mas o mesmo
//      banner sai sempre igual.
//   4. Medalhão: disco recortado em flor, anel tracejado, o emoji (Twemoji) e
//      um laço em cima.
//   5. Texto: rótulo espaçado, título com brilho branco por trás, japonês ao
//      lado do título e resumo.

import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { pngDoEmoji } from "./icone.ts";

/** Cor pessoal de quem NÃO tem cargo de cor, ou tem uma que não dá para desenhar (White, Black): azul-acinzentado, unissex
 *  (pedido do dono, 28/11/2026; antes caía no rosa e as telas pessoais saíam todas rosa). */
export const COR_PESSOAL_PADRAO = 0x7c9cc0;
export const HEX_PESSOAL_PADRAO = "#7C9CC0";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const FONTE = {
  arquivo: path.join(RAIZ, "assets", "fontes", "MPLUSRounded1c-ExtraBold.ttf"),
  nome: "Rounded Mplus 1c ExtraBold", // nome INTERNO da família (tabela "name" do .ttf), não o comercial
};

/**
 * Temas. `sakura` é o padrão (pastel); `noite` para vida noturna; `neve` para
 * o inverno (Sapporo, eventos de fim de ano). A cor de cada banner (costura,
 * laço, pétalas, rótulo) vem de fora e é a mesma do container embaixo.
 */
interface Tema {
  gradiente: [string, string, string];
  po: string;
  poOpac: number;
  luz: string;
  renda: string;
  rendaOpac: number;
  borda: string;
  titulo: string;
  brilhoTitulo: string;
  suave: string;
  disco: string;
  enfeiteClaro: string;
}

export type NomeTema = "sakura" | "noite" | "neve";

export const TEMAS: Record<NomeTema, Tema> = {
  sakura: {
    gradiente: ["#FFF3F8", "#FFD9EA", "#F4DDFF"],
    po: "#FFFFFF", poOpac: 0.6,
    luz: "#FFFFFF",
    renda: "#FFFFFF", rendaOpac: 0.95,
    borda: "#FFFFFF",
    titulo: "#6E1D47", brilhoTitulo: "#FFFFFF",
    suave: "#94557A",
    disco: "#FFFFFF",
    enfeiteClaro: "#FFFFFF",
  },
  noite: {
    gradiente: ["#2A0E2C", "#4A1546", "#21102E"],
    po: "#FF8FC7", poOpac: 0.13,
    luz: "#FF4FA3",
    renda: "#FF8FC7", rendaOpac: 0.35,
    borda: "#FFB3D9",
    titulo: "#FFF2F9", brilhoTitulo: "#FF3D9A",
    suave: "#F5BEDC",
    disco: "#3B1239",
    enfeiteClaro: "#FFE3F1",
  },
  neve: {
    gradiente: ["#F8FBFF", "#E2ECFF", "#FCE4F2"],
    po: "#FFFFFF", poOpac: 0.75,
    luz: "#FFFFFF",
    renda: "#FFFFFF", rendaOpac: 0.95,
    borda: "#FFFFFF",
    titulo: "#3A2768", brilhoTitulo: "#FFFFFF",
    suave: "#6C6797",
    disco: "#FFFFFF",
    enfeiteClaro: "#FFFFFF",
  },
};

const L = 1200;
const A = 300;
const RAIO = 34; // canto do banner
const MEDALHAO = 196;
const MARGEM = 64;

export const hex = (n: number | string) => (typeof n === "number" ? `#${n.toString(16).padStart(6, "0")}` : n);
export const escapar = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Mistura a cor com branco (f>0) ou preto (f<0). */
export function tom(cor: string, f: number): string {
  const n = parseInt(cor.slice(1), 16);
  const alvo = f >= 0 ? 255 : 0;
  const k = Math.abs(f);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (alvo - v) * k));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** PRNG pequeno com semente (mulberry32). */
export function sorteador(semente: string): () => number {
  let h = 1779033703;
  for (const c of semente) h = Math.imul(h ^ c.codePointAt(0)!, 3432918353);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------- Formas (unidade = 1, escala no transform) ----------------

const PETALA = "M0,0 C-0.42,-0.3 -0.44,-0.86 -0.15,-1 L0,-0.86 L0.15,-1 C0.44,-0.86 0.42,-0.3 0,0Z";
const BRILHO = "M0,-1 C0.1,-0.1 0.1,-0.1 1,0 C0.1,0.1 0.1,0.1 0,1 C-0.1,0.1 -0.1,0.1 -1,0 C-0.1,-0.1 -0.1,-0.1 0,-1Z";
const CORACAO = "M0,0.38 C-0.55,0 -0.6,-0.5 -0.27,-0.55 C-0.1,-0.57 0,-0.44 0,-0.33 C0,-0.44 0.1,-0.57 0.27,-0.55 C0.6,-0.5 0.55,0 0,0.38Z";

export function sakura(x: number, y: number, r: number, giro: number, cor: string, centro: string, opac = 0.95): string {
  const petalas = [0, 72, 144, 216, 288].map((g) => `<path d="${PETALA}" transform="rotate(${g})"/>`).join("");
  return `<g transform="translate(${x} ${y}) rotate(${giro}) scale(${r})" fill="${cor}" opacity="${opac}">${petalas}<circle r="0.2" fill="${centro}"/></g>`;
}
export const brilho = (x: number, y: number, r: number, cor: string, opac = 1) =>
  `<path d="${BRILHO}" transform="translate(${x} ${y}) scale(${r})" fill="${cor}" opacity="${opac}"/>`;
export const coracao = (x: number, y: number, r: number, giro: number, cor: string, opac = 1) =>
  `<path d="${CORACAO}" transform="translate(${x} ${y}) rotate(${giro}) scale(${r})" fill="${cor}" opacity="${opac}"/>`;

/** Laço (୨୧) centrado em (x, y), largura ~ 2*t. */
function laco(x: number, y: number, t: number, cor: string): string {
  const escuro = tom(cor, -0.25);
  return `<g transform="translate(${x} ${y}) scale(${t / 50})">
    <path d="M-4,6 L-20,44 L-9,39 L-3,49 L3,8Z" fill="${escuro}"/>
    <path d="M4,6 L20,44 L9,39 L3,49 L-3,8Z" fill="${escuro}"/>
    <path d="M0,0 C-18,-30 -54,-28 -48,0 C-54,28 -18,30 0,0Z" fill="${cor}"/>
    <path d="M0,0 C18,-30 54,-28 48,0 C54,28 18,30 0,0Z" fill="${cor}"/>
    <path d="M-10,-5 C-20,-17 -38,-17 -40,-4" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M10,-5 C20,-17 38,-17 40,-4" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle r="10" fill="${escuro}"/><circle r="5" cx="-2" cy="-2" fill="#FFFFFF" opacity="0.35"/>
  </g>`;
}

// ---------------- Fundo ----------------

function fundo(cor: string, tema: NomeTema, semente: string): Buffer {
  const T = TEMAS[tema];
  const [g0, g1, g2] = T.gradiente;
  const sorte = sorteador(semente);
  const petala = tema === "noite" ? tom(cor, 0.15) : tom(cor, 0.55);
  const petalaCentro = tom(cor, -0.1);

  // Enfeites espalhados: zona da direita (onde não há texto) e algumas
  // migalhas nas bordas de cima/baixo do lado do texto.
  const enfeites: string[] = [];
  for (let i = 0; i < 9; i++) {
    const x = 880 + sorte() * 270;
    const y = 40 + sorte() * (A - 80);
    const tipo = i % 3;
    if (tipo === 0) enfeites.push(sakura(x, y, 18 + sorte() * 20, sorte() * 72, petala, petalaCentro));
    else if (tipo === 1) enfeites.push(brilho(x, y, 9 + sorte() * 12, T.enfeiteClaro, 0.95));
    else enfeites.push(coracao(x, y, 16 + sorte() * 14, -20 + sorte() * 40, tom(cor, tema === "noite" ? 0.1 : 0.35), 0.9));
  }
  for (let i = 0; i < 5; i++) {
    const x = 300 + sorte() * 560;
    const y = sorte() < 0.5 ? 34 + sorte() * 10 : A - 44 - sorte() * 10;
    enfeites.push(i % 2 ? brilho(x, y, 5 + sorte() * 5, T.enfeiteClaro, 0.9) : sakura(x, y, 7 + sorte() * 5, sorte() * 72, petala, petalaCentro, 0.8));
  }

  // Renda: meias-luas no topo e na base.
  const renda: string[] = [];
  for (let x = 0; x <= L; x += 26) {
    renda.push(`<circle cx="${x}" cy="6" r="12"/>`, `<circle cx="${x + 13}" cy="${A - 6}" r="12"/>`);
  }

  return Buffer.from(`<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${g0}"/><stop offset="0.5" stop-color="${g1}"/><stop offset="1" stop-color="${g2}"/>
    </linearGradient>
    <radialGradient id="luz1" cx="0.17" cy="0.5" r="0.32">
      <stop offset="0" stop-color="${T.luz}" stop-opacity="${tema === "noite" ? 0.35 : 0.75}"/><stop offset="1" stop-color="${T.luz}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="luz2" cx="0.88" cy="0.2" r="0.3">
      <stop offset="0" stop-color="${tema === "noite" ? cor : "#FFFFFF"}" stop-opacity="${tema === "noite" ? 0.3 : 0.6}"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <pattern id="po" width="30" height="30" patternUnits="userSpaceOnUse" patternTransform="rotate(12)">
      <circle cx="7" cy="7" r="2.6" fill="${T.po}" opacity="${T.poOpac}"/>
      <circle cx="22" cy="22" r="2.6" fill="${T.po}" opacity="${T.poOpac}"/>
    </pattern>
    <clipPath id="c"><rect x="5" y="5" width="${L - 10}" height="${A - 10}" rx="${RAIO}"/></clipPath>
  </defs>
  <rect x="5" y="5" width="${L - 10}" height="${A - 10}" rx="${RAIO}" fill="url(#g)"/>
  <g clip-path="url(#c)">
    <rect width="${L}" height="${A}" fill="url(#po)"/>
    <rect width="${L}" height="${A}" fill="url(#luz1)"/>
    <rect width="${L}" height="${A}" fill="url(#luz2)"/>
    <g fill="${T.renda}" opacity="${T.rendaOpac}">${renda.join("")}</g>
    ${enfeites.join("\n    ")}
  </g>
  <rect x="26" y="26" width="${L - 52}" height="${A - 52}" rx="${RAIO - 12}" fill="none" stroke="${cor}" stroke-width="3" stroke-dasharray="12 9" stroke-linecap="round" opacity="0.8"/>
  <rect x="5" y="5" width="${L - 10}" height="${A - 10}" rx="${RAIO}" fill="none" stroke="${T.borda}" stroke-width="8"/>
</svg>`);
}

// ---------------- Medalhão ----------------

async function medalhao(emoji: string, cor: string, tema: NomeTema): Promise<Buffer> {
  const T = TEMAS[tema];
  const D = MEDALHAO;
  const c = D / 2;
  const R = c - 22; // raio do disco; sobra espaço para os "babados" e o laço
  const babados = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return `<circle cx="${c + Math.cos(a) * R}" cy="${c + 8 + Math.sin(a) * R}" r="${R * 0.2}"/>`;
  }).join("");
  const base = Buffer.from(`<svg width="${D}" height="${D}" xmlns="http://www.w3.org/2000/svg">
    <g fill="${tom(cor, tema === "noite" ? -0.2 : 0.35)}">${babados}</g>
    <circle cx="${c}" cy="${c + 8}" r="${R}" fill="${T.disco}"/>
    <circle cx="${c}" cy="${c + 8}" r="${R - 10}" fill="none" stroke="${cor}" stroke-width="3" stroke-dasharray="7 6" stroke-linecap="round"/>
    ${laco(c, 26, 46, cor)}
  </svg>`);
  const lado = Math.round(R * 1.45); // a arte própria tem margem de 6%: maior que o Twemoji para encher o disco
  const arte = await pngDoEmoji(emoji, lado);
  return sharp(base)
    .composite([{ input: arte, left: Math.round(c - lado / 2), top: Math.round(c + 8 - lado / 2) }])
    .png()
    .toBuffer();
}

// ---------------- Texto ----------------

export interface TextoDesenhado {
  input: Buffer;
  w: number;
  h: number;
  tam: number;
}

export async function texto(t: string, tam: number, cor: string, espacamento = 0): Promise<TextoDesenhado> {
  const markup = espacamento
    ? `<span foreground="${cor}" letter_spacing="${espacamento * 1024}">${escapar(t)}</span>`
    : `<span foreground="${cor}">${escapar(t)}</span>`;
  const { data, info } = await sharp({
    text: { text: markup, font: `${FONTE.nome} ${tam}`, fontfile: FONTE.arquivo, rgba: true, dpi: 72 },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { input: data, w: info.width, h: info.height, tam };
}

/** Parágrafo com quebra de linha na largura (apps do celular). */
export async function paragrafo(t: string, tam: number, cor: string, largura: number): Promise<TextoDesenhado> {
  const { data, info } = await sharp({
    text: { text: `<span foreground="${cor}">${escapar(t)}</span>`, font: `${FONTE.nome} ${tam}`, fontfile: FONTE.arquivo, rgba: true, dpi: 72, width: largura, wrap: "word" },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { input: data, w: info.width, h: info.height, tam };
}

/** Linhas já quebradas (com "\n"), centralizadas umas sob as outras, numa imagem só (nome embaixo do item). */
export async function linhasCentradas(linhas: readonly string[], tam: number, cor: string): Promise<TextoDesenhado> {
  const { data, info } = await sharp({
    text: { text: `<span foreground="${cor}">${escapar(linhas.join("\n"))}</span>`, font: `${FONTE.nome} ${tam}`, fontfile: FONTE.arquivo, rgba: true, dpi: 72, align: "centre", spacing: -2 },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { input: data, w: info.width, h: info.height, tam };
}

/** Parágrafo com marcação Pango já pronta (cores diferentes na mesma linha; escape o texto com `escapar`). */
export async function paragrafoMarcado(markup: string, tam: number, largura: number): Promise<TextoDesenhado> {
  const { data, info } = await sharp({
    text: { text: markup, font: `${FONTE.nome} ${tam}`, fontfile: FONTE.arquivo, rgba: true, dpi: 72, width: largura, wrap: "word" },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { input: data, w: info.width, h: info.height, tam };
}

/** Tira emoji do texto desenhado (na imagem ele sairia monocromático). */
export const semEmoji = (t: string) => t.replace(/rp:[a-z0-9_]+/g, "").replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\s{2,}/g, " ").trim();

/** Se passar da largura, redesenha numa fonte proporcionalmente menor. */
export async function caber(t: string, tam: number, max: number, cor: string, espacamento = 0): Promise<TextoDesenhado> {
  const r = await texto(t, tam, cor, espacamento);
  return r.w <= max ? r : texto(t, Math.max(10, Math.floor((tam * max) / r.w)), cor, espacamento);
}

/** Brilho borrado por trás do texto (efeito "adesivo"/neon). */
async function halo(t: string, tam: number, cor: string, raio = 6): Promise<{ input: Buffer; pad: number }> {
  const r = await texto(t, tam, cor);
  const pad = raio * 3;
  const input = await sharp(r.input)
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .blur(raio)
    .png()
    .toBuffer();
  return { input, pad };
}

// ---------------- Banner ----------------

export interface DadosBanner {
  rotulo: string;
  titulo: string;
  resumo: string;
  /** Mesma cor do container embaixo: número (0xff4fa3) ou "#ff4fa3". */
  cor: number | string;
  /** Emoji Unicode do medalhão (arte própria ou Twemoji). */
  emoji?: string;
  /** Texto japonês ao lado do título. */
  jp?: string;
  tema?: NomeTema;
  /** Estilo do desenho (src/ui/banner-estilos.ts). Sem estilo: o bordado deste arquivo. */
  estilo?: EstiloBanner;
  /** placa: leitura do nome em kana (acima do kanji). */
  kana?: string;
  /** placa: estações vizinhas [nome, japonês], à esquerda e à direita (null: fim da linha). */
  vizinhos?: [[string, string] | null, [string, string] | null];
  /** livro: página atual e total (bolinhas de progresso). */
  pagina?: [atual: number, total: number];
  /** scrapbook: cores das "polaroids" do canto direito (sem: adesivos de coração e estrela). */
  amostras?: string[];
  /** cartaz: texto do carimbo vermelho (hanko): um kanji na porta, a data num anúncio ("7/7"). */
  selo?: string;
}

/**
 * Estilos de banner (decisão do dono, 25/11/2026: um estilo por grupo, para cada
 * porta ter a cara do que ela é). `bordado` é o original (renda, babado, costura).
 */
export type EstiloBanner = "bordado" | "placa" | "livro" | "scrapbook" | "cartao" | "minimalista" | "cartaz";

/** webp 1200x300 com cantos transparentes. */
export async function desenharBanner(d: DadosBanner): Promise<Buffer> {
  const tema: NomeTema = d.tema && TEMAS[d.tema] ? d.tema : "sakura";
  const T = TEMAS[tema];
  const cor = hex(d.cor);
  const icone = d.emoji ? await medalhao(d.emoji, cor, tema).catch(() => null) : null;

  const x = icone ? MARGEM + MEDALHAO + 36 : MARGEM + 30;
  const max = 880 - x; // a direita é dos enfeites
  const maxResumo = 1000 - x; // o resumo é baixo e fino: pode invadir um pouco a zona dos enfeites

  const corRotulo = tema === "noite" ? tom(cor, 0.35) : tom(cor, -0.3);
  const [rotulo, titulo, resumo, jp] = await Promise.all([
    caber(`✦ ${d.rotulo.toUpperCase()} ✦`, 22, max, corRotulo, 3),
    caber(d.titulo, 66, max - (d.jp ? 130 : 0), T.titulo),
    caber(d.resumo, 26, maxResumo, T.suave),
    d.jp ? caber(d.jp, 30, 200, tema === "noite" ? tom(cor, 0.3) : tom(cor, -0.15)) : null,
  ]);
  // O título pode ter encolhido para caber: o halo usa o mesmo tamanho.
  const brilhoTitulo = await halo(d.titulo, titulo.tam, T.brilhoTitulo).catch(() => null);

  const altura = rotulo.h + 6 + titulo.h + 10 + resumo.h;
  const y = Math.round((A - altura) / 2);
  const yTitulo = y + rotulo.h + 6;
  const camadas: sharp.OverlayOptions[] = [];
  if (icone) camadas.push({ input: icone, left: MARGEM, top: Math.round((A - MEDALHAO) / 2) - 4 });
  camadas.push({ input: rotulo.input, left: x, top: y });
  if (brilhoTitulo && brilhoTitulo.pad <= x) {
    camadas.push({ input: brilhoTitulo.input, left: x - brilhoTitulo.pad, top: Math.max(0, yTitulo - brilhoTitulo.pad) });
    if (tema !== "noite") camadas.push({ input: brilhoTitulo.input, left: x - brilhoTitulo.pad, top: Math.max(0, yTitulo - brilhoTitulo.pad) });
  }
  camadas.push({ input: titulo.input, left: x, top: yTitulo });
  if (jp) camadas.push({ input: jp.input, left: x + titulo.w + 18, top: yTitulo + Math.round((titulo.h - jp.h) / 2) + 4 });
  camadas.push({ input: resumo.input, left: x, top: yTitulo + titulo.h + 10 });

  return sharp(fundo(cor, tema, d.titulo)).composite(camadas).webp({ quality: 92 }).toBuffer();
}
