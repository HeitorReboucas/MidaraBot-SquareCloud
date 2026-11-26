// A MESA DE PREPARO do minigame da 🍳 Cozinha de casa (pedido do dono, 26/11/2026): uma cena deitada (1000 × 600),
// redesenhada a cada clique. À esquerda, a FICHA DA RECEITA presa na mesa; à direita, a etapa da vez:
//   - cesta:      os ingredientes em pratinhos numerados; o que já foi pego aparece dentro da cesta de vime.
//   - cortar:     a tábua com o ingrediente da vez, que se divide em pedaços a cada corte (a faca mostra o próximo).
//   - panela:     a panela vista de cima; os ingredientes caem nela na ordem e, mexendo, a colher GIRA (GIF).
//   - temperar:   a tigela com as pitadas de cada tempero e a prateleira dos potes com a contagem.
//   - fogo:       a panela tampada no fogão (GIF que segue o relógio: as bolhas e o vapor crescem até o ponto, brilha
//                 no ponto e depois sai fumaça escura).
//   - frigideira: a frigideira vista de cima (GIF que segue o relógio: chiado crescendo, brilho na hora de virar/tirar).
// E o PRATO PRONTO no fim (desenharPrato, GIF): o prato fumegando (ou queimado) e a MASCOTE do servidor julgando.
// Ingredientes e temperos saem do Twemoji "cru" (soTwemoji): a arte própria do 🥕 é o cesto de Ingredientes.
// As panelas são de inox, com cor de panela de verdade (pedido do dono: "normal em vez de rosa, atrai mais público").
//
// GIF com sharp 0.34 (join animated). As cenas com relógio recebem `desde`: quantos segundos do relógio já terão
// passado quando a imagem aparecer no Discord, para a animação começar no ponto certo.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { PASTA_EMOJIS } from "../data/emojis.ts";
import { brilho, coracao, sakura, semEmoji, texto } from "./banner.ts";
import { pngDoEmoji } from "./icone.ts";

const L = 1000;
const A = 600;
const TINTA = "#4A3B47";
const SUAVE = "#8A6F80";
const ROSA = "#E57FA5";
const VERDE = "#3F8F5A";
const DESTAQUE = "#B0577A";

type Peca = sharp.OverlayOptions;
/** `fundo`: o tampo da mesa em arte (assets/cozinha/mesa.png), quando existe; `svg` vem por cima dele e as `pecas` por cima de tudo. */
interface Cena { fundo?: Buffer; svg: string[]; pecas: Peca[] }

export interface IngredienteNaMesa { emoji: string; nome: string }
export interface Desenho {
  imagem: Buffer;
  gif: boolean;
  /** Só com `soltos` (Animacao): os quadros em PNG e quanto cada um dura (ms). */
  quadros?: { png: Buffer; ms: number }[];
}
/**
 * Como animar. O padrão é o do Discord: poucos quadros, GIF leve (relógio de meio em meio segundo, colher e prato em
 * 8 quadros). O trailer (scripts/trailer/) pede `fps: 30` e `soltos: true`: o mesmo desenho, liso, sem montar o GIF.
 * As animações são contínuas no tempo (vapor, chamas, bolhas, brilhos), então nos quadros do padrão saem como antes.
 */
export interface Animacao { fps?: number; soltos?: boolean }

/** A faixa das 3 etapas, no pé da ficha: ✓ acertou, ✗ errou, a da vez em destaque. */
export interface Faixa { emojis: readonly string[]; atual: number; resultados: readonly boolean[] }

export type CenaDaCozinha = { faixa?: Faixa } & (
  | { etapa: "cesta"; pedidos: readonly IngredienteNaMesa[]; mesa: readonly IngredienteNaMesa[]; pegos: readonly number[] }
  | { etapa: "cortar"; cortes: readonly { ing: IngredienteNaMesa; pedacos: number }[]; atual: number; feitos: number }
  | { etapa: "panela"; ordem: readonly IngredienteNaMesa[]; naPanela: number; mexidas: number; precisa: number }
  | {
      etapa: "temperar"; base: readonly IngredienteNaMesa[]; prateleira: readonly IngredienteNaMesa[];
      /** Quanto a receita pede de cada pote da prateleira (0 = não leva) e quanto já foi. */
      pede: readonly number[]; postos: readonly number[];
    }
  | { etapa: "fogo"; ingredientes: readonly IngredienteNaMesa[]; espera: number; desde: number }
  | { etapa: "frigideira"; ing: IngredienteNaMesa; virou: boolean; espera: number; desde: number }
);

// ---------------- Ajudas de desenho ----------------

const ARTE = new Map<string, Buffer | null>();
/** Arte do ingrediente ou do tempero: a própria (rp_ing_<id>.png), se já existe; senão, o Twemoji "cru". */
async function ic(emoji: string, lado: number): Promise<Buffer | null> {
  const id = ID_DO_EMOJI.get(emoji);
  const chave = `${emoji}@${Math.round(lado)}`;
  if (ARTE.has(chave)) return ARTE.get(chave)!;
  const arq = id ? path.join(PASTA_EMOJIS, `rp_ing_${id}.png`) : null;
  const b = arq && existsSync(arq)
    ? await sharp(readFileSync(arq)).resize(Math.round(lado), Math.round(lado), { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
    : await pngDoEmoji(emoji, Math.round(lado), true).catch(() => null);
  ARTE.set(chave, b);
  return b;
}
/** emoji → id do ingrediente (jogos-cozinha.ts registra a lista ao carregar). */
const ID_DO_EMOJI = new Map<string, string>();
export const registrarArtesDosIngredientes = (lista: readonly { id: string; emoji: string }[]) => { for (const x of lista) ID_DO_EMOJI.set(x.emoji, x.id); };

async function icone(emoji: string, lado: number, giro = 0, virar = false): Promise<Buffer | null> {
  let b = await ic(emoji, lado);
  if (!b) return null;
  if (virar) b = await sharp(b).flop().modulate({ brightness: 0.88, saturation: 1.15 }).tint("#E8A65A").png().toBuffer();
  if (giro) b = await sharp(b).rotate(giro, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  return b;
}
async function pecaDoIcone(emoji: string, lado: number, cx: number, cy: number, giro = 0, virar = false): Promise<Peca | null> {
  const b = await icone(emoji, lado, giro, virar);
  if (!b) return null;
  const m = await sharp(b).metadata();
  return { input: b, left: Math.round(cx - (m.width ?? lado) / 2), top: Math.round(cy - (m.height ?? lado) / 2) };
}
async function porIcone(c: Cena, emoji: string, lado: number, cx: number, cy: number, giro = 0, virar = false): Promise<void> {
  const p = await pecaDoIcone(emoji, lado, cx, cy, giro, virar);
  if (p) c.pecas.push(p);
}
async function escrever(c: Cena, s: string, tam: number, cor: string, x: number, y: number, max?: number, centro = false): Promise<number> {
  let tamanho = tam;
  let t = await texto(semEmoji(s) || " ", tamanho, cor);
  while (max && t.w > max && tamanho > 12) t = await texto(semEmoji(s) || " ", --tamanho, cor);
  c.pecas.push({ input: t.input, left: Math.round(centro ? x - t.w / 2 : x), top: Math.round(y) });
  return t.h;
}
const svgInteiro = (corpo: string, l = L, a = A) => `<svg width="${l}" height="${a}" xmlns="http://www.w3.org/2000/svg">${corpo}</svg>`;
const camada = (corpo: string, l = L, a = A): Peca => ({ input: Buffer.from(svgInteiro(corpo, l, a)), left: 0, top: 0 });
async function fechar(c: Cena, l = L, a = A): Promise<Buffer> {
  const desenho = { input: Buffer.from(svgInteiro(c.svg.join(""), l, a)), left: 0, top: 0 };
  const base = c.fundo ?? (await sharp({ create: { width: l, height: a, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer());
  return sharp(base).composite([desenho, ...c.pecas]).png().toBuffer();
}

// ---------------- Arte dos utensílios (lote 31c) ----------------

const PASTA_DA_COZINHA = path.join(PASTA_EMOJIS, "..", "cozinha");
const UTENSILIOS = new Map<string, Buffer | null>();
/** A arte de um utensílio (assets/cozinha/<nome>.png) no tamanho pedido, ou null se ainda não existe. */
export async function utensilio(nome: string, l: number, a: number, fit: "contain" | "cover" | "fill" = "contain"): Promise<Buffer | null> {
  const chave = `${nome}@${l}x${a}:${fit}`;
  if (UTENSILIOS.has(chave)) return UTENSILIOS.get(chave)!;
  const arq = path.join(PASTA_DA_COZINHA, `${nome}.png`);
  const b = existsSync(arq)
    // "contain" sem sobra em volta (inside): a peça fica do tamanho dela, e centrar é centrar o desenho.
    ? await sharp(readFileSync(arq)).resize(Math.round(l), Math.round(a), { fit: fit === "contain" ? "inside" : fit, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
    : null;
  UTENSILIOS.set(chave, b);
  return b;
}
/** Põe o utensílio centrado em (cx, cy). Devolve false se não há arte (aí o desenho de código entra). */
async function porUtensilio(c: Cena, nome: string, cx: number, cy: number, l: number, a: number, giro = 0): Promise<boolean> {
  let b = await utensilio(nome, l, a);
  if (!b) return false;
  if (giro) b = await sharp(b).rotate(giro, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const m = await sharp(b).metadata();
  c.pecas.push({ input: b, left: Math.round(cx - (m.width ?? l) / 2), top: Math.round(cy - (m.height ?? a) / 2) });
  return true;
}
/** O ícone de uma etapa (faixa e página da receita): o utensílio dela, quando tem arte; senão, o emoji. */
const ARTE_DA_ETAPA: Record<string, [string, number]> = { "🧺": ["cesta", 0], "🔪": ["faca", 40], "🥄": ["colher", -40], "🍳": ["frigideira", -35] };
async function iconeDaEtapa(emoji: string, lado: number): Promise<Buffer | null> {
  const arte = ARTE_DA_ETAPA[emoji];
  if (arte) {
    let b = await utensilio(arte[0], arte[1] ? lado * 1.25 : lado, arte[1] ? lado * 1.25 : lado);
    if (b && arte[1]) b = await sharp(b).rotate(arte[1], { background: { r: 0, g: 0, b: 0, alpha: 0 } }).resize(Math.round(lado), Math.round(lado), { fit: "inside" }).png().toBuffer();
    if (b) return b;
  }
  return ic(emoji, lado);
}
async function porIconeDaEtapa(c: Cena, emoji: string, lado: number, cx: number, cy: number, apagado = false): Promise<void> {
  let b = await iconeDaEtapa(emoji, lado);
  if (!b) return;
  if (apagado) b = await sharp(b).modulate({ saturation: 0.4 }).png().toBuffer();
  const m = await sharp(b).metadata();
  c.pecas.push({ input: b, left: Math.round(cx - (m.width ?? lado) / 2), top: Math.round(cy - (m.height ?? lado) / 2) });
}

/** O tampo da mesa: a arte, se existe; senão, as tábuas desenhadas. */
async function fundoDaMesa(c: Cena, l = L, a = A): Promise<void> {
  const arte = await utensilio("mesa", l, a, "cover");
  // Cantos arredondados, como o resto das imagens.
  if (arte) c.fundo = await sharp(arte).composite([{ input: Buffer.from(svgInteiro(`<rect width="${l}" height="${a}" rx="26" fill="#FFFFFF"/>`, l, a)), blend: "dest-in" }]).png().toBuffer();
  else c.svg.unshift(mesaDeMadeira(l, a));
}
/** O prato de servir (arte ou desenho), centrado. */
async function pratoDeServir(c: Cena, cx: number, cy: number, lado: number): Promise<void> {
  c.svg.push(`<ellipse cx="${cx + 6}" cy="${cy + 14}" rx="${lado / 2}" ry="${lado / 2 - 4}" fill="#000000" opacity="0.12"/>`);
  if (await porUtensilio(c, "prato", cx, cy, lado, lado)) return;
  c.svg.push(`<circle cx="${cx}" cy="${cy}" r="${lado / 2}" fill="#FFFFFF"/><circle cx="${cx}" cy="${cy}" r="${lado / 2 - 30}" fill="none" stroke="#F2D6E0" stroke-width="5"/>`);
}

/** Junta quadros (o fundo pronto + as camadas de cada quadro) num GIF. `loop` 0 = sem fim; 1 = uma vez. Com `o.soltos`, devolve os quadros. */
async function animar(fundo: Buffer, quadros: Peca[][], delay: number | number[], loop = 0, o: Animacao = {}): Promise<Desenho> {
  const imagens = await Promise.all(quadros.map((q) => (q.length ? sharp(fundo).composite(q).png().toBuffer() : fundo)));
  if (o.soltos) return { imagem: imagens[0]!, gif: true, quadros: imagens.map((png, k) => ({ png, ms: Array.isArray(delay) ? delay[k]! : delay })) };
  return { imagem: await sharp(imagens, { join: { animated: true } }).gif({ delay, loop, effort: 7, dither: 0 }).toBuffer(), gif: true };
}
/** Vai e volta: 0 nos quadros pares do padrão e 1 nos ímpares; entre eles, liso. */
const vaivem = (fase: number) => (1 - Math.cos(Math.PI * fase)) / 2;

/** Sorteio repetível (posição das bolhas, pitadas...). */
function semente(n: number): () => number {
  let s = (n * 2654435761) >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// ---------------- Peças desenhadas ----------------

/** O tampo de madeira (tábuas com veio). */
function mesaDeMadeira(l = L, a = A): string {
  const tabuas = Array.from({ length: Math.ceil(a / 100) }, (_, k) => {
    const y = k * 100;
    const cor = k % 2 ? "#E8C79C" : "#E2BE90";
    const veio = [0.3, 0.62].map((f, j) => `<path d="M0 ${y + 100 * f} C${l * 0.25} ${y + 100 * f - 8 + j * 10} ${l * 0.6} ${y + 100 * f + 9} ${l} ${y + 100 * f - 4}" stroke="#C99D6C" stroke-width="2" fill="none" opacity="0.45"/>`).join("");
    return `<rect y="${y}" width="${l}" height="100" fill="${cor}"/>${veio}<rect y="${y + 98}" width="${l}" height="3" fill="#C2935F" opacity="0.6"/>`;
  }).join("");
  return `<defs><clipPath id="borda"><rect width="${l}" height="${a}" rx="26"/></clipPath></defs>
    <rect width="${l}" height="${a}" rx="26" fill="#E2BE90"/><g clip-path="url(#borda)">${tabuas}</g>
    <rect x="3" y="3" width="${l - 6}" height="${a - 6}" rx="24" fill="none" stroke="#B9875A" stroke-width="6" opacity="0.5"/>`;
}

/** A ficha da receita, presa com um alfinete de coração. Devolve onde a lista começa. */
async function ficha(c: Cena, prato: { nome: string; emoji: string }, rotulo: string): Promise<number> {
  const x = 26, y = 26, l = 304, a = A - 52;
  c.svg.push(`<g transform="rotate(-1.5 ${x + l / 2} ${y + a / 2})">
    <rect x="${x + 6}" y="${y + 8}" width="${l}" height="${a}" rx="18" fill="#000000" opacity="0.12"/>
    <rect x="${x}" y="${y}" width="${l}" height="${a}" rx="18" fill="#FFFDF8"/>
    <rect x="${x}" y="${y}" width="${l}" height="96" rx="18" fill="#F7C9D8"/><rect x="${x}" y="${y + 78}" width="${l}" height="18" fill="#F7C9D8"/>
    ${Array.from({ length: 12 }, (_, k) => `<line x1="${x + 22}" y1="${y + 150 + k * 36}" x2="${x + l - 22}" y2="${y + 150 + k * 36}" stroke="#F0E3D6" stroke-width="2"/>`).join("")}
    <rect x="${x + 10}" y="${y + 10}" width="${l - 20}" height="${a - 20}" rx="12" fill="none" stroke="#F2B8CB" stroke-width="2" stroke-dasharray="7 6"/>
  </g>
  ${coracao(x + l / 2, y + 8, 30, 0, ROSA)}${sakura(x + l - 26, y + a - 26, 13, 12, "#F7B6C8", "#FFFFFF")}${brilho(x + 28, y + a - 30, 6, "#F2B8CB")}`);
  // O prato com a arte dele (a do catálogo), não a do ingrediente de mesmo emoji (🍚 é também o arroz cru).
  const arteDoPrato = await pngDoEmoji(prato.emoji, 56).catch(() => null);
  if (arteDoPrato) c.pecas.push({ input: arteDoPrato, left: x + 22, top: y + 22 });
  await escrever(c, "RECEITA", 14, DESTAQUE, x + 88, y + 24);
  await escrever(c, prato.nome, 25, TINTA, x + 88, y + 44, l - 104);
  await escrever(c, rotulo.toUpperCase(), 15, SUAVE, x + 24, y + 112, l - 48);
  return y + 140;
}

/** Uma linha da ficha: caixinha (✓ quando feita), número opcional, emoji opcional e o texto. `atual` = em destaque. */
async function linhaDaFicha(c: Cena, y: number, s: string, feito: boolean, o: { numero?: number; emoji?: string; atual?: boolean; direita?: string } = {}): Promise<void> {
  const x = 50;
  c.svg.push(feito
    ? `<rect x="${x}" y="${y + 3}" width="24" height="24" rx="7" fill="${VERDE}"/><path d="M${x + 6} ${y + 15} l5 5 l9 -11" stroke="#FFFFFF" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<rect x="${x}" y="${y + 3}" width="24" height="24" rx="7" fill="${o.atual ? "#FBE3EC" : "#FFFFFF"}" stroke="${o.atual ? ROSA : "#D9A9BB"}" stroke-width="2.5"/>`);
  if (o.atual) c.svg.push(`<path d="M${x - 18} ${y + 8} l10 7 l-10 7 Z" fill="${ROSA}"/>`);
  let xx = x + 36;
  if (o.numero) { await escrever(c, `${o.numero}º`, 20, feito ? SUAVE : DESTAQUE, xx, y + 2); xx += 34; }
  if (o.emoji) { await porIcone(c, o.emoji, 26, xx + 13, y + 15); xx += 34; }
  const fim = o.direita ? 250 : 300;
  await escrever(c, s, 21, feito ? SUAVE : o.atual ? DESTAQUE : TINTA, xx, y + 2, fim - xx);
  if (o.direita) await escrever(c, o.direita, 19, feito ? VERDE : SUAVE, 256, y + 4, 50);
  if (feito && !o.direita) c.svg.push(`<line x1="${xx - 2}" y1="${y + 16}" x2="${Math.min(300, xx + s.length * 11)}" y2="${y + 16}" stroke="${SUAVE}" stroke-width="2" opacity="0.7"/>`);
}

/** A faixa das etapas no pé da ficha (camada por cima dela). */
async function faixa(c: Cena, f: Faixa): Promise<void> {
  const y = 512, xs = [100, 178, 256];
  const partes: string[] = [`<path d="M${xs[0]} ${y} H${xs[2]}" stroke="#E6C3D1" stroke-width="4" stroke-dasharray="6 6"/>`];
  for (let k = 0; k < f.emojis.length; k++) {
    const feito = k < f.atual, atual = k === f.atual, certo = f.resultados[k];
    partes.push(`<circle cx="${xs[k]}" cy="${y}" r="${atual ? 31 : 27}" fill="${atual ? "#FBE3EC" : "#FFFFFF"}" stroke="${atual ? ROSA : feito ? (certo ? VERDE : "#C2415B") : "#E6C3D1"}" stroke-width="${atual ? 5 : 3}" ${!feito && !atual ? 'opacity="0.75"' : ""}/>`);
    if (feito) {
      partes.push(`<circle cx="${xs[k]! + 21}" cy="${y - 21}" r="12" fill="${certo ? VERDE : "#C2415B"}" stroke="#FFFFFF" stroke-width="2.5"/>` + (certo
        ? `<path d="M${xs[k]! + 15} ${y - 21} l4 4 l7 -8" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
        : `<path d="M${xs[k]! + 16} ${y - 26} l10 10 m0 -10 l-10 10" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>`));
    }
  }
  c.pecas.push(camada(partes.join("")));
  await escrever(c, "ETAPAS", 14, SUAVE, 50, y - 48);
  for (let k = 0; k < f.emojis.length; k++) await porIconeDaEtapa(c, f.emojis[k]!, k === f.atual ? 40 : 34, xs[k]!, y, k > f.atual);
}

/** A barra de progresso da ficha (mistura, pedaços...). */
async function barra(c: Cena, y: number, rotulo: string, f: number, partes: number, legenda: string): Promise<void> {
  await escrever(c, rotulo.toUpperCase(), 15, SUAVE, 50, y);
  c.svg.push(`<rect x="50" y="${y + 26}" width="250" height="26" rx="13" fill="#F3E6EC" stroke="#E6C3D1" stroke-width="2"/>
    ${f > 0 ? `<rect x="50" y="${y + 26}" width="${Math.max(26, 250 * Math.min(1, f))}" height="26" rx="13" fill="${f >= 1 ? VERDE : ROSA}"/>` : ""}
    ${Array.from({ length: Math.max(0, partes - 1) }, (_, k) => `<line x1="${50 + (250 * (k + 1)) / partes}" y1="${y + 28}" x2="${50 + (250 * (k + 1)) / partes}" y2="${y + 50}" stroke="#FFFFFF" stroke-width="3"/>`).join("")}`);
  await escrever(c, legenda, 18, f >= 1 ? VERDE : TINTA, 50, y + 62, 260);
}

/** A cesta de vime (com alça) e o que já foi pego dentro dela. */
async function cesta(c: Cena, cx: number, cy: number, dentro: readonly IngredienteNaMesa[]): Promise<void> {
  const l = 330, a = 130;
  const x = cx - l / 2, y = cy - a / 2;
  c.svg.push(`<path d="M${x + 40} ${y + 6} C${x + 40} ${y - 120} ${x + l - 40} ${y - 120} ${x + l - 40} ${y + 6}" stroke="#A56B3A" stroke-width="14" fill="none" stroke-linecap="round"/>
    <path d="M${x + 40} ${y + 6} C${x + 40} ${y - 120} ${x + l - 40} ${y - 120} ${x + l - 40} ${y + 6}" stroke="#D89A5E" stroke-width="6" fill="none" stroke-linecap="round"/>`);
  const n = dentro.length;
  for (let k = 0; k < n; k++) {
    const px = cx + (k - (n - 1) / 2) * Math.min(66, 250 / Math.max(1, n));
    await porIcone(c, dentro[k]!.emoji, 80, px, y - 22 - (k % 2) * 16, (k % 2 ? 1 : -1) * 12);
  }
  const ondas = Array.from({ length: 4 }, (_, k) => `<path d="M${x + 14} ${y + 26 + k * 26} ${Array.from({ length: 11 }, (_, j) => `Q${x + 14 + j * 28 + 14} ${y + 26 + k * 26 + (j % 2 ? -9 : 9)} ${x + 14 + (j + 1) * 28} ${y + 26 + k * 26}`).join(" ")}" stroke="#B97C45" stroke-width="5" fill="none" opacity="0.85"/>`).join("");
  // A frente é uma camada própria, POR CIMA dos ingredientes.
  c.pecas.push(camada(`<path d="M${x} ${y} H${x + l} L${x + l - 26} ${y + a} H${x + 26} Z" fill="#D89A5E"/>
    ${ondas}<rect x="${x - 8}" y="${y - 8}" width="${l + 16}" height="22" rx="11" fill="#A56B3A"/>
    <rect x="${x + 4}" y="${y - 2}" width="${l - 8}" height="8" rx="4" fill="#E9B57F" opacity="0.7"/>`));
}

/** A cor do caldo pela mistura: água → o tom do prato. */
function caldo(f: number): string {
  const de = [0xcf, 0xe8, 0xf2], para = [0xd9, 0x9a, 0x4a];
  return `#${de.map((v, k) => Math.round(v + (para[k]! - v) * f).toString(16).padStart(2, "0")).join("")}`;
}

/** O fogão visto de cima (a chapa escura onde ficam panela e frigideira). */
const chapaDoFogao = (cx: number, cy: number) => `<rect x="${cx - 230}" y="${cy - 230}" width="460" height="460" rx="40" fill="#4E4A54"/>
  <rect x="${cx - 222}" y="${cy - 222}" width="444" height="444" rx="34" fill="#615C68"/>
  ${[[-180, -180], [180, -180], [-180, 180], [180, 180]].map(([dx, dy]) => `<circle cx="${cx + dx!}" cy="${cy + dy!}" r="14" fill="#3E3A44"/>`).join("")}`;

/** Panela de inox vista de cima (aro, fundo e o cabo). */
const panelaDeCima = (cx: number, cy: number, r: number, fundo: string) => `<defs><radialGradient id="inox" cx="0.4" cy="0.35" r="0.8">
    <stop offset="0" stop-color="#F2F4F7"/><stop offset="0.6" stop-color="#C5CBD3"/><stop offset="1" stop-color="#9AA2AD"/></radialGradient></defs>
  <rect x="${cx + r - 6}" y="${cy - 22}" width="150" height="44" rx="22" fill="#2F2C33"/><rect x="${cx + r + 4}" y="${cy - 14}" width="130" height="10" rx="5" fill="#4A4650"/>
  <circle cx="${cx}" cy="${cy}" r="${r + 16}" fill="url(#inox)"/><circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="#8E96A1"/>
  <circle cx="${cx}" cy="${cy}" r="${r - 6}" fill="${fundo}"/>`;

/** Fiapos de vapor (fase = quadro da animação; força 0..1). */
function vapor(cx: number, y: number, forca: number, fase: number, cor = "#FFFFFF", larg = 90): string {
  if (forca <= 0) return "";
  const n = forca > 0.66 ? 3 : forca > 0.33 ? 2 : 1;
  const alto = 60 + 90 * forca;
  return Array.from({ length: n }, (_, k) => {
    const dx = (k - (n - 1) / 2) * larg;
    const ond = -14 * Math.cos(Math.PI * (fase + k));
    return `<path d="M${cx + dx} ${y} C${cx + dx - ond} ${y - alto * 0.3} ${cx + dx + ond} ${y - alto * 0.6} ${cx + dx} ${y - alto} " stroke="${cor}" stroke-width="10" fill="none" stroke-linecap="round" opacity="${0.35 + 0.4 * forca}"/>`;
  }).join("");
}

/** Brilhinhos em volta (no ponto). */
const brilhos = (cx: number, cy: number, raio: number, fase: number) =>
  [0, 1, 2, 3, 4, 5].map((k) => {
    const ang = ((k * 60 + fase * 20) * Math.PI) / 180;
    return brilho(cx + Math.cos(ang) * raio, cy + Math.sin(ang) * raio * 0.8, 9 + 5 * vaivem(k + fase), "#FFF3A6");
  }).join("");

// ---------------- As cenas ----------------

/**
 * Quadros do relógio: de `desde` até um pouco depois do ponto (de meio em meio segundo no padrão); o último fica parado.
 * `fase`: o quadro na contagem do padrão (2 por segundo), contínua com mais fps.
 */
function relogio(espera: number, desde: number, fps = 2): { t: number[]; fase: number[]; delay: number[] } {
  const t: number[] = [];
  const inicio = Math.max(0, desde);
  for (let i = 0; inicio + i / fps <= espera + 4; i++) t.push(inicio + i / fps);
  return { t, fase: t.map((s) => (s - inicio) * 2), delay: t.map((_, k) => (k === t.length - 1 ? 20_000 : Math.round(1000 / fps))) };
}
/** Onde o relógio está: antes do ponto, no ponto (com a folga) ou passou. */
const fase = (s: number, espera: number) => (s < espera - 1.5 ? "antes" : s <= espera + 1.5 ? "ponto" : "passou");

/** Medidas tiradas da arte (assets/cozinha): o fundo liso da panela de cima (raio, em fração da altura da arte), onde a
 *  panela pousa na grelha do fogão e onde fica o queimador (em fração da altura do fogão, de cima para baixo). */
const FUNDO_DA_PANELA = 0.36;
const GRELHA = 0.04;
const QUEIMADOR = 0.3;

/** A peça do utensílio pronta para compor (centrada em cx, cy), sem empurrar na cena: para as camadas dos quadros. */
async function pecaDoUtensilio(nome: string, cx: number, cy: number, l: number, a: number, giro = 0): Promise<Peca | null> {
  let b = await utensilio(nome, l, a);
  if (!b) return null;
  if (giro) b = await sharp(b).rotate(giro, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const m = await sharp(b).metadata();
  return { input: b, left: Math.round(cx - (m.width ?? l) / 2), top: Math.round(cy - (m.height ?? a) / 2) };
}
/** Tamanho real (depois do contain) de um utensílio numa caixa. */
async function medida(nome: string, l: number, a: number): Promise<{ l: number; a: number } | null> {
  const b = await utensilio(nome, l, a);
  if (!b) return null;
  const m = await sharp(b).trim({ threshold: 1 }).metadata();
  return { l: m.width ?? l, a: m.height ?? a };
}
/** A colher de pau girada em volta da concha (que fica no centro da panela). */
async function colherGirada(cx: number, cy: number, giro: number): Promise<Peca | null> {
  const b = await utensilio("colher", 290, 82);
  if (!b) return null;
  const m = await sharp(b).trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = m.info;
  // A concha fica na ponta esquerda; girando a imagem em volta do centro dela, a concha vai junto: calcula para onde.
  const dx = h / 2 + 6 - w / 2;
  const ang = (giro * Math.PI) / 180;
  const rx = dx * Math.cos(ang), ry = dx * Math.sin(ang);
  const girado = await sharp(m.data).rotate(giro, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const g = await sharp(girado).metadata();
  return { input: girado, left: Math.round(cx - rx - (g.width ?? w) / 2), top: Math.round(cy - ry - (g.height ?? h) / 2) };
}

export async function desenharMesa(prato: { nome: string; emoji: string }, e: CenaDaCozinha, o: Animacao = {}): Promise<Desenho> {
  const c: Cena = { svg: [], pecas: [] };
  await fundoDaMesa(c);
  if (e.faixa) await faixa(c, e.faixa);
  const png = async (): Promise<Desenho> => ({ imagem: await fechar(c), gif: false });
  const sombra = (cx: number, cy: number, rx: number, ry = rx) => `<ellipse cx="${cx + 6}" cy="${cy + 12}" rx="${rx}" ry="${ry}" fill="#000000" opacity="0.13"/>`;

  if (e.etapa === "cesta") {
    let y = await ficha(c, prato, "Pegue para a cesta");
    for (const p of e.pedidos) {
      const k = e.mesa.findIndex((m) => m.emoji === p.emoji);
      await linhaDaFicha(c, y, p.nome, e.pegos.includes(k));
      y += 44;
    }
    const temPratinho = !!(await utensilio("pratinho", 136, 136));
    const selos: string[] = [];
    for (let k = 0; k < e.mesa.length; k++) {
      const cx = 440 + (k % 4) * 152, cy = 100 + Math.floor(k / 4) * 170;
      const pego = e.pegos.includes(k);
      if (temPratinho) {
        c.svg.push(sombra(cx, cy, 64, 60));
        const b = (await utensilio("pratinho", 136, 136))!;
        const p = pego ? await sharp(b).ensureAlpha().linear([1, 1, 1, 0.4], [0, 0, 0, 0]).png().toBuffer() : b;
        c.pecas.push({ input: p, left: cx - 68, top: cy - 68 });
      } else {
        c.svg.push(`${sombra(cx, cy, 66, 60)}
          <circle cx="${cx}" cy="${cy}" r="64" fill="#FFFFFF" ${pego ? 'opacity="0.55" stroke="#C9A98A" stroke-width="3" stroke-dasharray="9 7"' : 'stroke="#F2C6D4" stroke-width="5"'}/>
          ${pego ? "" : `<circle cx="${cx}" cy="${cy}" r="48" fill="none" stroke="#F7E1E9" stroke-width="3"/>`}`);
      }
      if (!pego) await porIcone(c, e.mesa[k]!.emoji, 84, cx, cy + 2);
      selos.push(`<circle cx="${cx - 48}" cy="${cy - 48}" r="19" fill="${pego ? "#C9A98A" : ROSA}" stroke="#FFFFFF" stroke-width="3"/>`);
    }
    c.pecas.push(camada(selos.join("")));
    for (let k = 0; k < e.mesa.length; k++) await escrever(c, String(k + 1), 19, "#FFFFFF", 440 + (k % 4) * 152 - 48, 100 + Math.floor(k / 4) * 170 - 60, undefined, true);
    // A cesta: a arte, com o que já foi pego por cima da boca dela.
    const dentro = e.pegos.map((k) => e.mesa[k]!);
    if (await porUtensilio(c, "cesta", 664, 470, 320, 250)) {
      for (let k = 0; k < dentro.length; k++) {
        const px = 664 + (k - (dentro.length - 1) / 2) * Math.min(62, 230 / Math.max(1, dentro.length));
        await porIcone(c, dentro[k]!.emoji, 78, px, 452 - (k % 2) * 14, (k % 2 ? 1 : -1) * 12);
      }
    } else await cesta(c, 664, 500, dentro);
    return png();
  }

  if (e.etapa === "cortar") {
    let y = await ficha(c, prato, "Corte em pedaços");
    for (let k = 0; k < e.cortes.length; k++) {
      const x = e.cortes[k]!;
      await linhaDaFicha(c, y, `${x.ing.nome} em ${x.pedacos}`, k < e.atual, { emoji: x.ing.emoji, atual: k === e.atual });
      y += 44;
    }
    const atual = e.cortes[e.atual];
    if (atual) await barra(c, y + 18, "Pedaços", (e.feitos + 1) / atual.pedacos, atual.pedacos, `${e.feitos + 1} de ${atual.pedacos} pedaços`);
    // A tábua.
    const bx = 392, by = 70, bl = 580, ba = 400;
    c.svg.push(sombra(bx + bl / 2, by + ba / 2, bl / 2 - 10, ba / 2 - 30));
    if (!(await porUtensilio(c, "tabua", bx + bl / 2, by + ba / 2, bl + 20, ba))) {
      c.svg.push(`<rect x="${bx}" y="${by}" width="${bl}" height="${ba}" rx="44" fill="#F1D3A6"/>
        ${[0.22, 0.45, 0.7].map((f) => `<path d="M${bx + 30} ${by + ba * f} C${bx + bl * 0.4} ${by + ba * f - 12} ${bx + bl * 0.7} ${by + ba * f + 12} ${bx + bl - 30} ${by + ba * f}" stroke="#DDB47E" stroke-width="3" fill="none"/>`).join("")}
        <rect x="${bx + 8}" y="${by + 8}" width="${bl - 16}" height="${ba - 16}" rx="38" fill="none" stroke="#D9AE76" stroke-width="4"/>
        <circle cx="${bx + bl - 46}" cy="${by + 46}" r="16" fill="#E2BE90" stroke="#C99D6C" stroke-width="4"/>`);
    }
    if (atual) {
      // O ingrediente dividido em fatias, separadas um pouco a cada corte.
      const lado = 230, n = e.feitos + 1, gap = 18;
      const cx = bx + bl / 2 - 20, cy = by + ba / 2 + 20;
      const b = await ic(atual.ing.emoji, lado);
      const total = lado + gap * (n - 1);
      const esq = cx - total / 2;
      if (b) {
        // Cortes nos pontos do pedido (pedaços iguais), da esquerda para a direita.
        const corte = (k: number) => Math.round((lado * k) / atual.pedacos);
        for (let k = 0; k < n; k++) {
          const de = corte(k), ate = k === n - 1 ? lado : corte(k + 1);
          if (ate - de < 2) continue;
          const fatia = await sharp(b).extract({ left: de, top: 0, width: ate - de, height: lado }).png().toBuffer();
          c.pecas.push({ input: fatia, left: Math.round(esq + de + k * gap), top: Math.round(cy - lado / 2) });
        }
        // A faca em cima do próximo corte, com a linha de onde cortar.
        if (e.feitos < atual.pedacos - 1) {
          const kx = esq + corte(n) + (n - 1) * gap + gap / 2;
          c.pecas.push(camada(`<path d="M${kx} ${cy - lado / 2 + 50} v${lado - 60}" stroke="${ROSA}" stroke-width="3" stroke-dasharray="8 8" opacity="0.85"/>`));
          const ponta = cy - lado / 2 + 66;
          const faca = await pecaDoUtensilio("faca", kx + 4, ponta - 120, 70, 240, 4);
          if (faca) c.pecas.push(faca);
          else c.pecas.push(camada(`<g transform="translate(${kx - 9} ${cy - lado / 2 - 60}) rotate(4)">
            <path d="M0 0 H28 L26 150 Q14 176 2 150 Z" fill="#E4E8EE" stroke="#9AA2AD" stroke-width="3"/>
            <path d="M6 10 H22 L21 140 Q14 156 7 140 Z" fill="#FFFFFF" opacity="0.5"/>
            <rect x="-4" y="-86" width="36" height="90" rx="12" fill="#3E3A44"/><circle cx="14" cy="-60" r="4" fill="#C5CBD3"/><circle cx="14" cy="-30" r="4" fill="#C5CBD3"/>
          </g>`));
        } else {
          c.pecas.push(camada(brilhos(cx, cy, 150, 0)));
        }
      }
    }
    // Os já cortados, em pratinhos embaixo da tábua.
    for (let k = 0; k < e.atual; k++) {
      const tx = 470 + k * 124, ty = A - 64;
      if (!(await porUtensilio(c, "pratinho", tx, ty, 104, 104))) c.svg.push(`<ellipse cx="${tx}" cy="${ty + 2}" rx="52" ry="36" fill="#FFFFFF" stroke="#F2C6D4" stroke-width="4"/>`);
      for (let j = 0; j < 3; j++) await porIcone(c, e.cortes[k]!.ing.emoji, 36, tx - 20 + j * 20, ty - 4 + (j % 2) * 8, -20 + j * 20);
    }
    return png();
  }

  if (e.etapa === "panela") {
    const todos = e.naPanela >= e.ordem.length;
    let y = await ficha(c, prato, todos ? "Mexa até o ponto" : "Ordem na panela");
    for (let k = 0; k < e.ordem.length; k++) {
      await linhaDaFicha(c, y, e.ordem[k]!.nome, k < e.naPanela, { numero: k + 1, emoji: e.ordem[k]!.emoji, atual: k === e.naPanela });
      y += 44;
    }
    const f = Math.min(1, e.mexidas / e.precisa);
    await barra(c, y + 18, "Ponto da mistura", f, e.precisa, f >= 1 ? "No ponto! Tampe a panela." : todos ? `${e.mexidas} de ${e.precisa} mexidas` : "Primeiro, tudo na panela.");
    const cx = 630, cy = 300, r = 182;
    const cor = caldo(e.naPanela ? 0.15 + 0.85 * f : 0);
    const temBoca = await porUtensilio(c, "boca_cima", cx, cy, 470, 470);
    const panela = await medida("panela_cima", 560, 420);
    if (panela && (await porUtensilio(c, "panela_cima", cx, cy, 560, 420))) {
      // O caldo por cima do fundo liso da panela (só depois que algo entra nela).
      const ri = panela.a * FUNDO_DA_PANELA;
      if (e.naPanela) c.pecas.push(camada(`<circle cx="${cx}" cy="${cy}" r="${ri}" fill="${cor}" opacity="0.92"/><circle cx="${cx - ri * 0.3}" cy="${cy - ri * 0.35}" r="${ri * 0.45}" fill="#FFFFFF" opacity="0.12"/>`));
    } else {
      if (!temBoca) c.svg.push(chapaDoFogao(cx, cy));
      c.svg.push(panelaDeCima(cx, cy, r, cor) + `<circle cx="${cx - 50}" cy="${cy - 60}" r="${r - 70}" fill="#FFFFFF" opacity="0.12"/>`);
    }
    // O que falta pôr: ao lado da panela.
    const fora = e.ordem.slice(e.naPanela);
    for (let k = 0; k < fora.length; k++) {
      const yy = 120 + k * 112;
      if (!(await porUtensilio(c, "pratinho", 935, yy, 96, 96))) c.svg.push(`<circle cx="935" cy="${yy}" r="46" fill="#FFFFFF" stroke="#F2C6D4" stroke-width="4"/>`);
      await porIcone(c, fora[k]!.emoji, 62, 935, yy + 2);
    }
    const dentro = e.ordem.slice(0, e.naPanela);
    // Um quadro da panela: os ingredientes em volta e a colher, girados de `giro` graus.
    const quadro = async (giro: number, rastro: boolean): Promise<Peca[]> => {
      const pecas: Peca[] = [];
      if (rastro) pecas.push(camada(`<path d="M${cx} ${cy} m-30 0 a30 30 0 1 1 60 0 a60 60 0 1 1 -120 0 a95 95 0 1 1 190 0" fill="none" stroke="#FFFFFF" stroke-width="5" opacity="0.35" transform="rotate(${giro} ${cx} ${cy})"/>`));
      for (let k = 0; k < dentro.length; k++) {
        const ang = ((giro + (k * 360) / Math.max(1, dentro.length)) * Math.PI) / 180;
        const raio = dentro.length === 1 ? 50 : 92;
        const p = await pecaDoIcone(dentro[k]!.emoji, 82, cx + Math.cos(ang) * raio, cy + Math.sin(ang) * raio, (k * 50) % 360 - 180);
        if (p) pecas.push(p);
      }
      const colher = await colherGirada(cx, cy, giro - 40);
      pecas.push(colher ?? camada(`<g transform="rotate(${giro - 40} ${cx} ${cy})">
        <rect x="${cx + 30}" y="${cy - 9}" width="230" height="18" rx="9" fill="#B97C45"/><rect x="${cx + 30}" y="${cy - 9}" width="230" height="7" rx="3.5" fill="#D89A5E"/>
        <ellipse cx="${cx + 18}" cy="${cy}" rx="42" ry="28" fill="#C98A50"/><ellipse cx="${cx + 14}" cy="${cy - 4}" rx="26" ry="15" fill="#DFA76C"/>
      </g>`));
      return pecas;
    };
    const giro = e.mexidas * 47;
    // Mexendo: GIF com a colher dando a volta na panela. Antes disso, imagem parada.
    if (e.mexidas > 0 && todos) {
      const fundo = await fechar(c);
      // Uma volta em 0,88 s: 8 quadros no padrão, mais com fps.
      const n = o.fps ? Math.max(8, Math.round(0.88 * o.fps)) : 8;
      const quadros = await Promise.all(Array.from({ length: n }, (_, k) => quadro(giro + (k * 360) / n, true)));
      return animar(fundo, quadros, o.fps ? Math.round(1000 / o.fps) : 110, 0, o);
    }
    c.pecas.push(...(await quadro(giro, false)));
    return png();
  }

  if (e.etapa === "temperar") {
    let y = await ficha(c, prato, "Tempere na medida");
    for (let k = 0; k < e.prateleira.length; k++) {
      if (!e.pede[k]) continue;
      await linhaDaFicha(c, y, e.prateleira[k]!.nome, e.postos[k] === e.pede[k], { emoji: e.prateleira[k]!.emoji, direita: `${e.postos[k]}/${e.pede[k]}` });
      y += 44;
    }
    await escrever(c, "Prove quando estiver tudo.", 18, SUAVE, 50, y + 14, 260);
    // A tigela, as pitadas (por cima dela) e a base por cima das pitadas.
    const cx = 590, cy = 300, r = 200;
    c.svg.push(sombra(cx, cy, r + 14, r + 10));
    if (!(await porUtensilio(c, "tigela", cx, cy, 2 * r + 40, 2 * r + 40))) {
      c.svg.push(`<circle cx="${cx}" cy="${cy}" r="${r + 16}" fill="#FFFFFF" stroke="#E9DCE2" stroke-width="4"/>
        <circle cx="${cx}" cy="${cy}" r="${r - 8}" fill="#F7EFE4"/><circle cx="${cx}" cy="${cy}" r="${r + 6}" fill="none" stroke="#7FA7D9" stroke-width="5" stroke-dasharray="2 14" opacity="0.6"/>`);
    }
    const CORES = ["#FFFFFF", "#D9412B", "#F3E9C6", "#E8B04A", "#F2A93B", "#F7DC6F"];
    const pitadas: string[] = [];
    for (let k = 0; k < e.prateleira.length; k++) {
      const sorte = semente(k + 7);
      for (let p = 0; p < e.postos[k]! * 9; p++) {
        const ang = sorte() * 2 * Math.PI, dist = 20 + sorte() * (r - 60);
        pitadas.push(`<circle cx="${cx + Math.cos(ang) * dist}" cy="${cy + Math.sin(ang) * dist}" r="${3 + sorte() * 3}" fill="${CORES[k % CORES.length]}" stroke="#7A6A60" stroke-width="0.8" opacity="0.95"/>`);
      }
    }
    if (pitadas.length) c.pecas.push(camada(pitadas.join("")));
    for (let k = 0; k < e.base.length; k++) {
      const ang = (k * 2 * Math.PI) / e.base.length;
      await porIcone(c, e.base[k]!.emoji, 92, cx + Math.cos(ang) * 88, cy + Math.sin(ang) * 88, k * 40 - 40);
    }
    // A prateleira dos potes.
    c.svg.push(`<rect x="836" y="24" width="140" height="552" rx="22" fill="#B98A5A"/><rect x="846" y="34" width="120" height="532" rx="16" fill="#E2BE90"/>`);
    for (let k = 0; k < e.prateleira.length; k++) {
      const py = 76 + k * 88;
      c.svg.push(`<circle cx="906" cy="${py}" r="38" fill="#FFFDF8" stroke="${e.postos[k] ? ROSA : "#D9C2A6"}" stroke-width="4"/>`);
      await porIcone(c, e.prateleira[k]!.emoji, 54, 906, py);
    }
    const contagem = e.prateleira.map((_, k) => (e.postos[k] ? `<circle cx="938" cy="${76 + k * 88 - 28}" r="16" fill="${ROSA}" stroke="#FFFFFF" stroke-width="3"/>` : "")).join("");
    if (contagem) c.pecas.push(camada(contagem));
    for (let k = 0; k < e.prateleira.length; k++) if (e.postos[k]) await escrever(c, String(e.postos[k]), 17, "#FFFFFF", 938, 76 + k * 88 - 39, undefined, true);
    return png();
  }

  if (e.etapa === "fogo") {
    let y = await ficha(c, prato, "No fogo");
    for (const ing of e.ingredientes) { await linhaDaFicha(c, y, ing.nome, true, { emoji: ing.emoji }); y += 44; }
    await escrever(c, "Tire do fogo no ponto!", 20, DESTAQUE, 50, y + 16, 260);
    await escrever(c, "Quando brilhar, é a hora.", 17, SUAVE, 50, y + 46, 260);
    const cx = 660;
    // Com arte: fogão parado; chamas, panela (na frente das chamas), tampa pulando e vapor em cada quadro.
    const fogao = await medida("fogao_lado", 620, 190);
    const corpo = await medida("panela_lado", 400, 240);
    const tampa = await medida("tampa", 340, 120);
    const comArte = fogao && corpo && tampa;
    let base = 468, topo = 262;
    if (comArte) {
      await porUtensilio(c, "fogao_lado", cx, A - 24 - fogao.a / 2, 620, 190);
      const topoDoFogao = A - 24 - fogao.a;
      base = topoDoFogao + QUEIMADOR * fogao.a;
      topo = topoDoFogao + GRELHA * fogao.a - corpo.a;
    } else {
      c.svg.push(`<rect x="370" y="452" width="604" height="122" rx="18" fill="#4E4A54"/><rect x="370" y="452" width="604" height="16" rx="8" fill="#6E6977"/>
        <ellipse cx="${cx}" cy="470" rx="150" ry="16" fill="#2F2C33"/>
        <defs><linearGradient id="corpo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9AA2AD"/><stop offset="0.25" stop-color="#EEF1F5"/><stop offset="0.55" stop-color="#C5CBD3"/><stop offset="1" stop-color="#8E96A1"/></linearGradient></defs>
        <rect x="${cx - 175}" y="262" width="350" height="178" rx="30" fill="url(#corpo)"/>
        <rect x="${cx - 175}" y="262" width="350" height="22" rx="11" fill="#B4BBC4"/>
        <rect x="${cx - 225}" y="300" width="60" height="26" rx="13" fill="#2F2C33"/><rect x="${cx + 165}" y="300" width="60" height="26" rx="13" fill="#2F2C33"/>`);
    }
    const fundo = await fechar(c);
    const pecaCorpo = comArte ? await pecaDoUtensilio("panela_lado", cx, topo + corpo.a / 2, 400, 240) : null;
    const { t, fase: fases, delay } = relogio(e.espera, e.desde, o.fps);
    const quadros = await Promise.all(t.map(async (s, i): Promise<Peca[]> => {
      const k = fases[i]!;
      const f = fase(s, e.espera);
      const nivel = Math.min(1, s / e.espera);
      const pulo = f === "ponto" ? -10 * vaivem(k) : nivel > 0.6 ? -3 * vaivem(k) : 0;
      const chamas = [-110, -66, -22, 22, 66, 110].map((dx, j) => {
        const h = 30 + 8 * (1 - Math.cos((2 * Math.PI * (j + k)) / 3)) + (f === "passou" ? 14 : 0);
        return `<path d="M${cx + dx - 16} ${base} Q${cx + dx - 18} ${base - h * 0.6} ${cx + dx} ${base - h} Q${cx + dx + 18} ${base - h * 0.6} ${cx + dx + 16} ${base} Z" fill="#FF8A3D"/>
          <path d="M${cx + dx - 8} ${base} Q${cx + dx - 8} ${base - h * 0.35} ${cx + dx} ${base - h * 0.6} Q${cx + dx + 8} ${base - h * 0.35} ${cx + dx + 8} ${base} Z" fill="#FFD45E"/>`;
      }).join("");
      // Bolhas escapando pela beirada da tampa e subindo: mais bolhas quanto mais perto do ponto.
      const bolhas = Array.from({ length: Math.round(2 + 9 * nivel) }, (_, j) => {
        const sorte = semente(j + 1);
        const x = cx - 170 + sorte() * 340, r = 4 + sorte() * 7, sobe = (sorte() * 30 + s * (14 + sorte() * 10)) % 34;
        return `<circle cx="${x}" cy="${topo - 6 - sobe + pulo}" r="${r}" fill="#FFFFFF" opacity="${(0.85 * (1 - sobe / 40)).toFixed(2)}"/>`;
      }).join("");
      const fumaca = f === "passou" ? vapor(cx, topo - 80 + pulo, 1, k, "#4A4650", 110) : vapor(cx, topo - 80 + pulo, nivel, k);
      const brilho_ = f === "ponto" ? brilhos(cx, topo + 40, 230, k) : "";
      if (comArte) {
        const lid = await pecaDoUtensilio("tampa", cx, topo - tampa.a / 2 + 12 + pulo, 340, 120);
        return [camada(chamas), pecaCorpo!, ...(lid ? [lid] : []), camada(bolhas + fumaca + brilho_)];
      }
      const tampaSvg = `<g transform="translate(0 ${pulo})"><path d="M${cx - 190} 266 Q${cx} 184 ${cx + 190} 266 Z" fill="#C5CBD3"/>
        <path d="M${cx - 150} 252 Q${cx - 60} 214 ${cx + 20} 210" stroke="#FFFFFF" stroke-width="8" fill="none" opacity="0.6" stroke-linecap="round"/>
        <rect x="${cx - 196}" y="258" width="392" height="16" rx="8" fill="#9AA2AD"/><rect x="${cx - 26}" y="192" width="52" height="26" rx="13" fill="#2F2C33"/></g>`;
      return [camada(chamas + bolhas + tampaSvg + fumaca + brilho_)];
    }));
    return animar(fundo, quadros, delay, 1, o);
  }

  // Frigideira: vista de cima; o lado de baixo doura até a hora de virar, depois o outro até a hora de tirar.
  let y = await ficha(c, prato, "Na frigideira");
  await linhaDaFicha(c, y, `Virar o ${e.ing.nome.toLowerCase()}`, e.virou, { emoji: e.ing.emoji, atual: !e.virou });
  await linhaDaFicha(c, y + 44, "Tirar da frigideira", false, { emoji: "🍽️", atual: e.virou });
  await escrever(c, "Quando brilhar, é a hora.", 18, SUAVE, 50, y + 104, 260);
  const cx = 620, cy = 300;
  let raio = 150;
  const temBoca = await porUtensilio(c, "boca_cima", cx, cy, 470, 470);
  const pan = await medida("frigideira", 640, 420);
  const panArte = pan ? await utensilio("frigideira", 640, 420) : null;
  if (pan && panArte) {
    // O círculo da frigideira fica à esquerda da arte (o cabo vai para a direita): centra o círculo no fogo.
    const m = await sharp(panArte).trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
    c.pecas.push({ input: m.data, left: Math.round(cx - m.info.height / 2), top: Math.round(cy - m.info.height / 2) });
    raio = m.info.height * 0.4;
  } else {
    if (!temBoca) c.svg.push(chapaDoFogao(cx, cy));
    c.svg.push(`<rect x="${cx + 150}" y="${cy - 20}" width="170" height="40" rx="20" fill="#2F2C33"/>
      <circle cx="${cx}" cy="${cy}" r="185" fill="#3A3640"/><circle cx="${cx}" cy="${cy}" r="168" fill="#2C2930"/>
      <circle cx="${cx}" cy="${cy}" r="150" fill="#E9C46A" opacity="0.25"/><circle cx="${cx - 60}" cy="${cy - 60}" r="40" fill="#FFFFFF" opacity="0.08"/>`);
  }
  c.pecas.push(camada(`<circle cx="${cx}" cy="${cy}" r="${raio * 0.95}" fill="#E9C46A" opacity="0.18"/>`));
  await porIcone(c, e.ing.emoji, 250, cx, cy, 0, e.virou);
  const fundo = await fechar(c);
  const { t, fase: fases, delay } = relogio(e.espera, e.desde, o.fps);
  const quadros = t.map((s, i): Peca[] => {
    const k = fases[i]!;
    const f = fase(s, e.espera);
    const nivel = Math.min(1, s / e.espera);
    // O chiado: bolhinhas de óleo em volta, cada uma no seu lugar, crescendo e sumindo.
    const chiado = Array.from({ length: Math.round(4 + 14 * nivel) }, (_, j) => {
      const sorte = semente(j + 11);
      const ang = sorte() * 2 * Math.PI, dist = raio * 0.7 + sorte() * raio * 0.3;
      const pulsa = 0.55 + 0.45 * Math.sin(Math.PI * (k * 0.9 + sorte() * 2));
      return `<circle cx="${cx + Math.cos(ang) * dist}" cy="${cy + Math.sin(ang) * dist}" r="${((2 + sorte() * 5) * pulsa).toFixed(1)}" fill="#FFF6D6" opacity="0.85"/>`;
    }).join("");
    const fumaca = f === "passou" ? vapor(cx, cy - 90, 1, k, "#3E3A44", 100) : vapor(cx, cy - 90, nivel * 0.8, k);
    return [camada(chiado + fumaca + (f === "ponto" ? brilhos(cx, cy, raio + 40, k) : ""))];
  });
  return animar(fundo, quadros, delay, 1, o);
}

// ---------------- O prato pronto, com a mascote julgando ----------------

export type NotaDoPrato = "excelente" | "bom" | "raspando" | "mal";

/** Estrela de 5 pontas (cheia ou só o contorno). */
function estrela(cx: number, cy: number, r: number, cheia: boolean): string {
  const pts = Array.from({ length: 10 }, (_, k) => {
    const ang = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    return `${(cx + Math.cos(ang) * rr).toFixed(1)},${(cy + Math.sin(ang) * rr).toFixed(1)}`;
  }).join(" ");
  return cheia
    ? `<polygon points="${pts}" fill="#FFC83D" stroke="#C98A12" stroke-width="3" stroke-linejoin="round"/><circle cx="${cx - r * 0.25}" cy="${cy - r * 0.3}" r="${r * 0.14}" fill="#FFFFFF" opacity="0.8"/>`
    : `<polygon points="${pts}" fill="#F3E6EC" stroke="#D9B8C6" stroke-width="3" stroke-linejoin="round"/>`;
}

/** A cara da mascote por nota (arte em assets/emojis; a que ainda não existe usa a de sempre). */
const CARA: Record<NotaDoPrato, string> = { excelente: "mascote_encantada", bom: "mascote", raspando: "raspando", mal: "mascote_decepcionada" };
function arteDaMascote(nota: NotaDoPrato): Buffer | null {
  for (const nome of [CARA[nota], "mascote"]) {
    const arq = path.join(PASTA_EMOJIS, `rp_${nome}.png`);
    if (existsSync(arq)) return readFileSync(arq);
  }
  return null;
}
/** O que a mascote diz ao provar (uma sorteada; cada uma cabe em duas linhas do balão). */
export const FALAS: Record<NotaDoPrato, readonly string[]> = {
  excelente: ["Perfeito! Até eu quero um pouco!", "Que delícia! Repete amanhã?", "Isso é de restaurante, hein!", "Nota dez! Vou pedir a receita."],
  bom: ["Ficou gostoso! Bom trabalho.", "Hmm, que cheirinho bom!", "Bem temperadinho, gostei.", "Tá aprovado! Pode servir."],
  raspando: ["Dá pra comer... eu acho.", "Faltou um pouquinho de carinho.", "Comível! Da próxima sai melhor.", "Hmm... tá no limite, viu?"],
  mal: ["Hmm... cheiro de queimado.", "Ai, a panela... coitada dela.", "Vamos pedir delivery hoje?", "Não desista! Treino é treino."],
};

export interface Prova {
  porcoes: number;
  nota: NotaDoPrato;
  /** Rodadas certas (as estrelas). */
  acertos: number;
  queimou: boolean;
  /** Embaixo das estrelas: o nível de cozinheiro (e se subiu). */
  cozinheiro?: { nome: string; subiu: boolean };
  /** Cozinhando junto: a linha das porções vira a divisão ("3 para Akemi ・ 2 para Ren"). */
  divisao?: string;
}

const NOME_DA_NOTA: Record<NotaDoPrato, string> = { excelente: "Excelente", bom: "Bom", raspando: "Raspando", mal: "Mal" };

export async function desenharPrato(prato: { nome: string; emoji: string }, p: Prova, sorte: () => number = Math.random, o: Animacao = {}): Promise<Desenho> {
  const l = 1000, a = 460;
  const c: Cena = { svg: [], pecas: [] };
  await fundoDaMesa(c, l, a);
  const cx = 220, cy = 240;
  c.svg.push(`<defs><pattern id="xadrez" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#FFFFFF" opacity="0.45"/><rect x="20" y="20" width="20" height="20" fill="#FFFFFF" opacity="0.45"/></pattern></defs>
    <rect x="${cx - 180}" y="${cy - 170}" width="360" height="340" rx="30" fill="#F7C9D8"/><rect x="${cx - 180}" y="${cy - 170}" width="360" height="340" rx="30" fill="url(#xadrez)"/>`);
  await pratoDeServir(c, cx, cy, 300);
  let arte = await pngDoEmoji(prato.emoji, 200).catch(() => null);
  if (arte && p.queimou) arte = await sharp(arte).modulate({ brightness: 0.45, saturation: 0.2 }).png().toBuffer();
  if (arte) c.pecas.push({ input: arte, left: cx - 100, top: cy - 100 });
  // O cartão do resultado: nome, porções, as 3 estrelas da nota e o nível de cozinheiro.
  const kx = 420, kl = 300, ky = 78, ka = 304;
  c.pecas.push(camada(`<rect x="${kx}" y="${ky}" width="${kl}" height="${ka}" rx="22" fill="#FFFDF8"/><rect x="${kx + 12}" y="${ky + 12}" width="${kl - 24}" height="${ka - 24}" rx="16" fill="none" stroke="#F2B8CB" stroke-width="2" stroke-dasharray="7 6"/>
    ${coracao(kx + kl / 2, ky + 2, 30, 0, ROSA)}${[0, 1, 2].map((k) => estrela(kx + kl / 2 - 70 + k * 70, ky + 190, k === 1 ? 30 : 26, k < p.acertos)).join("")}`, l, a));
  const meio = kx + kl / 2;
  await escrever(c, p.queimou ? "QUEIMOU..." : "PRATO PRONTO", 16, p.queimou ? "#8A5A5A" : DESTAQUE, meio, ky + 34, undefined, true);
  await escrever(c, prato.nome, 30, TINTA, meio, ky + 62, kl - 40, true);
  await escrever(c, p.queimou ? "Nada se salvou" : p.divisao ?? `${p.porcoes} porç${p.porcoes > 1 ? "ões" : "ão"} na mochila`, 21, p.queimou ? "#8A5A5A" : VERDE, meio, ky + 116, kl - 40, true);
  const linha = p.cozinheiro ? (p.cozinheiro.subiu ? `Subiu: ${p.cozinheiro.nome}!` : `${NOME_DA_NOTA[p.nota]} ・ ${p.cozinheiro.nome}`) : NOME_DA_NOTA[p.nota];
  await escrever(c, linha, 18, p.cozinheiro?.subiu ? DESTAQUE : SUAVE, meio, ky + 236, kl - 40, true);
  // O balão da fala da mascote.
  c.pecas.push(camada(`<rect x="742" y="34" width="232" height="104" rx="22" fill="#FFFFFF" stroke="#F2B8CB" stroke-width="3"/>
    <path d="M846 136 l14 22 l10 -22 Z" fill="#FFFFFF" stroke="#F2B8CB" stroke-width="3"/><rect x="842" y="128" width="32" height="10" fill="#FFFFFF"/>`, l, a));
  const falas = FALAS[p.nota];
  const fala = falas[Math.floor(sorte() * falas.length)] ?? falas[0]!;
  const meioDaFala = fala.indexOf(" ", Math.floor(fala.length / 2) - 4);
  await escrever(c, meioDaFala > 0 ? fala.slice(0, meioDaFala) : fala, 18, TINTA, 858, 56, 210, true);
  if (meioDaFala > 0) await escrever(c, fala.slice(meioDaFala + 1), 18, TINTA, 858, 84, 210, true);
  const fundo = await fechar(c, l, a);
  const mascote = arteDaMascote(p.nota);
  const cara = mascote ? await sharp(mascote).resize(270, 270, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer() : null;
  const triste = p.queimou || p.nota === "mal";
  // Um ciclo em 1,04 s: 8 quadros no padrão, mais com fps (k vai de 0 a 8, contínuo).
  const n = o.fps ? Math.max(8, Math.round(1.04 * o.fps)) : 8;
  const quadros = Array.from({ length: n }, (_, q): Peca[] => {
    const k = (q * 8) / n;
    const v = vaivem(k);
    const sobe = Math.round(Math.sin((k / 8) * 2 * Math.PI) * 6);
    const enfeite = triste
      ? vapor(cx, cy - 70, 1, k, "#6E6A70", 70)
      : vapor(cx, cy - 70, 0.7, k) + brilho(cx + 130, cy - 120, 11, "#FFFFFF", v) + brilho(cx - 140, cy + 110, 8, "#FFFFFF", v) + brilho(cx + 140, cy - 100, 7, "#FFFFFF", 1 - v) +
        (p.nota === "excelente" ? brilhos(858, 330, 120, k) + brilho(meio - 122, ky + 176 + v * 10, 7 + 4 * v, "#FFE38A") + brilho(meio + 122, ky + 200 - v * 10, 11 - 4 * v, "#FFE38A") : "");
    return [camada(enfeite + sakura(cx + 150, cy + 140, 14, k * 8, "#F7B6C8", "#FFFFFF"), l, a), ...(cara ? [{ input: cara, left: 724, top: 178 + sobe }] : [])];
  });
  return animar(fundo, quadros, o.fps ? Math.round(1000 / o.fps) : 130, 0, o);
}

// ---------------- A página da receita ----------------

export interface CartaoDaReceita {
  ingredientes: readonly IngredienteNaMesa[];
  /** As etapas possíveis de cada rodada (emojis; mais de um = sorteia). */
  etapas: readonly (readonly string[])[];
  porcoes: { rapido: number; excelente: number; normal: number; mal: number };
  /** Ingredientes do catálogo: quantos tem e quantos a receita gasta. */
  tem: number;
  gasta: number;
  nivelDaCozinha: number;
  cozinheiro: { nome: string; pontos: number; proximo: { nome: string; pontos: number } | null; segundos: number };
}

export async function desenharReceita(prato: { nome: string; emoji: string }, r: CartaoDaReceita): Promise<Buffer> {
  const l = 1000, a = 520;
  const c: Cena = { svg: [], pecas: [] };
  await fundoDaMesa(c, l, a);
  // O prato, à esquerda, num pano xadrez.
  const cx = 180, cy = 230;
  c.svg.push(`<defs><pattern id="xadrez" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#FFFFFF" opacity="0.45"/><rect x="20" y="20" width="20" height="20" fill="#FFFFFF" opacity="0.45"/></pattern></defs>
    <rect x="${cx - 150}" y="${cy - 150}" width="300" height="300" rx="28" fill="#F7C9D8"/><rect x="${cx - 150}" y="${cy - 150}" width="300" height="300" rx="28" fill="url(#xadrez)"/>
    ${brilho(cx + 120, cy - 120, 10, "#FFFFFF")}${sakura(cx + 128, cy + 126, 14, 10, "#F7B6C8", "#FFFFFF")}`);
  await pratoDeServir(c, cx, cy, 252);
  const arte = await pngDoEmoji(prato.emoji, 170).catch(() => null);
  if (arte) c.pecas.push({ input: arte, left: cx - 85, top: cy - 85 });
  c.pecas.push(camada(`<rect x="${cx - 140}" y="398" width="280" height="80" rx="18" fill="#FFFDF8" opacity="0.92"/>`, l, a));
  await escrever(c, prato.nome, 26, TINTA, cx, 408, 260, true);
  await escrever(c, `Cozinha nível ${r.nivelDaCozinha}`, 16, SUAVE, cx, 446, 260, true);

  // A ficha, à direita (camada própria: fica por cima do fundo de arte).
  const fx = 360, fy = 26, fl = 614, fa = a - 52;
  c.pecas.push(camada(`<rect x="${fx + 6}" y="${fy + 8}" width="${fl}" height="${fa}" rx="20" fill="#000000" opacity="0.12"/>
    <rect x="${fx}" y="${fy}" width="${fl}" height="${fa}" rx="20" fill="#FFFDF8"/>
    <rect x="${fx + 10}" y="${fy + 10}" width="${fl - 20}" height="${fa - 20}" rx="14" fill="none" stroke="#F2B8CB" stroke-width="2" stroke-dasharray="7 6"/>
    ${coracao(fx + fl / 2, fy + 4, 28, 0, ROSA)}`, l, a));
  const enfeites: string[] = [];
  const sec = async (t: string, y: number) => escrever(c, t.toUpperCase(), 15, DESTAQUE, fx + 30, y);
  // Leva.
  await sec("Leva", fy + 30);
  for (let k = 0; k < r.ingredientes.length; k++) {
    const x = fx + 70 + k * 92;
    enfeites.push(`<circle cx="${x}" cy="${fy + 92}" r="38" fill="#FFFFFF" stroke="#F2C6D4" stroke-width="4"/>`);
  }
  const falta = r.tem < r.gasta;
  const xt = fx + 30 + Math.max(4, r.ingredientes.length) * 92 + 6;
  // Etapas: uma caixa por rodada, com as opções sorteáveis.
  for (let k = 0; k < r.etapas.length; k++) {
    const x = fx + 40 + k * 190, y = fy + 180;
    enfeites.push(`<rect x="${x}" y="${y}" width="160" height="78" rx="18" fill="#FBEFF4" stroke="#F2C6D4" stroke-width="3"/>
      <circle cx="${x + 2}" cy="${y + 2}" r="15" fill="${ROSA}" stroke="#FFFFFF" stroke-width="3"/>`);
    if (k < r.etapas.length - 1) enfeites.push(`<path d="M${x + 166} ${y + 39} h20 m-8 -7 l8 7 l-8 7" stroke="#D9A9BB" stroke-width="3" fill="none" stroke-linecap="round"/>`);
  }
  // Porções por nota.
  const linhas: [number, string, number][] = [[3, "Excelente", r.porcoes.excelente], [2, "Bom", r.porcoes.normal], [1, "Raspando", r.porcoes.normal], [0, "Mal", r.porcoes.mal]];
  linhas.forEach(([n], k) => {
    const x = fx + 30 + (k % 2) * 296, y = fy + 312 + Math.floor(k / 2) * 44;
    enfeites.push([0, 1, 2].map((j) => estrela(x + 12 + j * 26, y + 14, 11, j < n)).join(""));
  });
  // O nível de cozinheiro, embaixo.
  const ck = r.cozinheiro;
  const f = ck.proximo ? Math.min(1, ck.pontos / ck.proximo.pontos) : 1;
  enfeites.push(`<rect x="${fx + 340}" y="${fy + 436}" width="240" height="18" rx="9" fill="#F3E6EC" stroke="#E6C3D1" stroke-width="2"/>
    <rect x="${fx + 340}" y="${fy + 436}" width="${Math.max(18, 240 * f)}" height="18" rx="9" fill="${ROSA}"/>`);
  c.pecas.push(camada(enfeites.join(""), l, a));
  // Textos e ícones por cima das caixas.
  for (let k = 0; k < r.ingredientes.length; k++) await porIcone(c, r.ingredientes[k]!.emoji, 56, fx + 70 + k * 92, fy + 92);
  await escrever(c, `Gasta ${r.gasta} Ingredientes`, 18, TINTA, xt, fy + 66, 200);
  await escrever(c, `Você tem ${r.tem}`, 18, falta ? "#C2415B" : VERDE, xt, fy + 94, 200);
  await sec("Etapas do capricho", fy + 150);
  for (let k = 0; k < r.etapas.length; k++) {
    const x = fx + 40 + k * 190, y = fy + 180;
    const ops = r.etapas[k]!;
    await escrever(c, String(k + 1), 16, "#FFFFFF", x + 2, y - 8, undefined, true);
    for (let j = 0; j < ops.length; j++) {
      const ix = x + 80 + (j - (ops.length - 1) / 2) * 76;
      await porIconeDaEtapa(c, ops[j]!, 50, ix, y + 39);
      if (j < ops.length - 1) await escrever(c, "ou", 14, SUAVE, ix + 38, y + 30, undefined, true);
    }
  }
  await sec("Porções", fy + 282);
  for (let k = 0; k < linhas.length; k++) {
    const [, nome, qtd] = linhas[k]!;
    const x = fx + 30 + (k % 2) * 296, y = fy + 312 + Math.floor(k / 2) * 44;
    await escrever(c, nome, 18, TINTA, x + 88, y + 2, 96);
    await escrever(c, qtd ? `${qtd} porç${qtd > 1 ? "ões" : "ão"}` : "queima", 18, qtd ? VERDE : "#C2415B", x + 186, y + 2, 92);
  }
  await escrever(c, `Rápido, sem jogo: ${r.porcoes.rapido} porç${r.porcoes.rapido > 1 ? "ões" : "ão"}`, 17, SUAVE, fx + 30, fy + 402, 540);
  await escrever(c, `${ck.nome}${ck.segundos ? ` ・ +${ck.segundos} s por etapa` : ""}`, 17, DESTAQUE, fx + 30, fy + 432, 300);
  await escrever(c, ck.proximo ? `${ck.pontos}/${ck.proximo.pontos}` : "máximo", 13, "#FFFFFF", fx + 460, fy + 437, undefined, true);
  return fechar(c, l, a);
}
