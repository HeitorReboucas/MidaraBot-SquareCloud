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
interface Cena { svg: string[]; pecas: Peca[] }

export interface IngredienteNaMesa { emoji: string; nome: string }
export interface Desenho { imagem: Buffer; gif: boolean }

export type CenaDaCozinha =
  | { etapa: "cesta"; pedidos: readonly IngredienteNaMesa[]; mesa: readonly IngredienteNaMesa[]; pegos: readonly number[] }
  | { etapa: "cortar"; cortes: readonly { ing: IngredienteNaMesa; pedacos: number }[]; atual: number; feitos: number }
  | { etapa: "panela"; ordem: readonly IngredienteNaMesa[]; naPanela: number; mexidas: number; precisa: number }
  | {
      etapa: "temperar"; base: readonly IngredienteNaMesa[]; prateleira: readonly IngredienteNaMesa[];
      /** Quanto a receita pede de cada pote da prateleira (0 = não leva) e quanto já foi. */
      pede: readonly number[]; postos: readonly number[];
    }
  | { etapa: "fogo"; ingredientes: readonly IngredienteNaMesa[]; espera: number; desde: number }
  | { etapa: "frigideira"; ing: IngredienteNaMesa; virou: boolean; espera: number; desde: number };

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
const fechar = (c: Cena, l = L, a = A) => sharp(Buffer.from(svgInteiro(c.svg.join(""), l, a))).composite(c.pecas).png().toBuffer();

/** Junta quadros (o fundo pronto + as camadas de cada quadro) num GIF. `loop` 0 = sem fim; 1 = uma vez. */
async function animar(fundo: Buffer, quadros: Peca[][], delay: number | number[], loop = 0): Promise<Buffer> {
  const imagens = await Promise.all(quadros.map((q) => (q.length ? sharp(fundo).composite(q).png().toBuffer() : fundo)));
  return sharp(imagens, { join: { animated: true } }).gif({ delay, loop, effort: 7, dither: 0 }).toBuffer();
}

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
  await porIcone(c, prato.emoji, 56, x + 50, y + 50);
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
    const ond = (fase + k) % 2 ? 14 : -14;
    return `<path d="M${cx + dx} ${y} C${cx + dx - ond} ${y - alto * 0.3} ${cx + dx + ond} ${y - alto * 0.6} ${cx + dx} ${y - alto} " stroke="${cor}" stroke-width="10" fill="none" stroke-linecap="round" opacity="${0.35 + 0.4 * forca}"/>`;
  }).join("");
}

/** Brilhinhos em volta (no ponto). */
const brilhos = (cx: number, cy: number, raio: number, fase: number) =>
  [0, 1, 2, 3, 4, 5].map((k) => {
    const ang = ((k * 60 + fase * 20) * Math.PI) / 180;
    return brilho(cx + Math.cos(ang) * raio, cy + Math.sin(ang) * raio * 0.8, (k + fase) % 2 ? 14 : 9, "#FFF3A6");
  }).join("");

// ---------------- As cenas ----------------

/** Quadros do relógio: de `desde` até um pouco depois do ponto, de meio em meio segundo; o último fica parado. */
function relogio(espera: number, desde: number): { t: number[]; delay: number[] } {
  const t: number[] = [];
  for (let s = Math.max(0, desde); s <= espera + 4; s += 0.5) t.push(s);
  return { t, delay: t.map((_, k) => (k === t.length - 1 ? 20_000 : 500)) };
}
/** Onde o relógio está: antes do ponto, no ponto (com a folga) ou passou. */
const fase = (s: number, espera: number) => (s < espera - 1.5 ? "antes" : s <= espera + 1.5 ? "ponto" : "passou");

export async function desenharMesa(prato: { nome: string; emoji: string }, e: CenaDaCozinha): Promise<Desenho> {
  const c: Cena = { svg: [mesaDeMadeira()], pecas: [] };
  const png = async (): Promise<Desenho> => ({ imagem: await fechar(c), gif: false });

  if (e.etapa === "cesta") {
    let y = await ficha(c, prato, "Pegue para a cesta");
    for (const p of e.pedidos) {
      const k = e.mesa.findIndex((m) => m.emoji === p.emoji);
      await linhaDaFicha(c, y, p.nome, e.pegos.includes(k));
      y += 44;
    }
    for (let k = 0; k < e.mesa.length; k++) {
      const cx = 440 + (k % 4) * 152, cy = 100 + Math.floor(k / 4) * 170;
      const pego = e.pegos.includes(k);
      c.svg.push(`<ellipse cx="${cx + 4}" cy="${cy + 10}" rx="66" ry="60" fill="#000000" opacity="0.1"/>
        <circle cx="${cx}" cy="${cy}" r="64" fill="#FFFFFF" ${pego ? 'opacity="0.55" stroke="#C9A98A" stroke-width="3" stroke-dasharray="9 7"' : 'stroke="#F2C6D4" stroke-width="5"'}/>
        ${pego ? "" : `<circle cx="${cx}" cy="${cy}" r="48" fill="none" stroke="#F7E1E9" stroke-width="3"/>`}
        <circle cx="${cx - 48}" cy="${cy - 48}" r="19" fill="${pego ? "#C9A98A" : ROSA}" stroke="#FFFFFF" stroke-width="3"/>`);
      if (!pego) await porIcone(c, e.mesa[k]!.emoji, 84, cx, cy + 2);
      await escrever(c, String(k + 1), 19, "#FFFFFF", cx - 48, cy - 60, undefined, true);
    }
    await cesta(c, 664, 500, e.pegos.map((k) => e.mesa[k]!));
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
    c.svg.push(`<rect x="${bx + 8}" y="${by + 12}" width="${bl}" height="${ba}" rx="44" fill="#000000" opacity="0.12"/>
      <rect x="${bx}" y="${by}" width="${bl}" height="${ba}" rx="44" fill="#F1D3A6"/>
      ${[0.22, 0.45, 0.7].map((f) => `<path d="M${bx + 30} ${by + ba * f} C${bx + bl * 0.4} ${by + ba * f - 12} ${bx + bl * 0.7} ${by + ba * f + 12} ${bx + bl - 30} ${by + ba * f}" stroke="#DDB47E" stroke-width="3" fill="none"/>`).join("")}
      <rect x="${bx + 8}" y="${by + 8}" width="${bl - 16}" height="${ba - 16}" rx="38" fill="none" stroke="#D9AE76" stroke-width="4"/>
      <circle cx="${bx + bl - 46}" cy="${by + 46}" r="16" fill="#E2BE90" stroke="#C99D6C" stroke-width="4"/>`);
    if (atual) {
      // O ingrediente dividido em fatias, separadas um pouco a cada corte.
      const lado = 230, n = e.feitos + 1, gap = 18;
      const cx = bx + bl / 2 - 10, cy = by + ba / 2 + 20;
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
        // A faca em cima do próximo corte.
        if (e.feitos < atual.pedacos - 1) {
          const kx = esq + corte(n) + (n - 1) * gap + gap / 2 - 9;
          c.pecas.push(camada(`<g transform="translate(${kx} ${cy - lado / 2 - 60}) rotate(4)">
            <path d="M0 0 H28 L26 150 Q14 176 2 150 Z" fill="#E4E8EE" stroke="#9AA2AD" stroke-width="3"/>
            <path d="M6 10 H22 L21 140 Q14 156 7 140 Z" fill="#FFFFFF" opacity="0.5"/>
            <rect x="-4" y="-86" width="36" height="90" rx="12" fill="#3E3A44"/><circle cx="14" cy="-60" r="4" fill="#C5CBD3"/><circle cx="14" cy="-30" r="4" fill="#C5CBD3"/>
          </g>
          <path d="M${kx + 14} ${cy - lado / 2 + 50} v${lado - 60}" stroke="${ROSA}" stroke-width="3" stroke-dasharray="8 8" opacity="0.8"/>`));
        } else {
          c.svg.push(brilhos(cx, cy, 150, 0));
        }
      }
    }
    // Os já cortados, em tigelinhas embaixo da tábua.
    for (let k = 0; k < e.atual; k++) {
      const tx = 450 + k * 120;
      c.svg.push(`<ellipse cx="${tx}" cy="${A - 62}" rx="52" ry="36" fill="#FFFFFF" stroke="#F2C6D4" stroke-width="4"/>`);
      for (let j = 0; j < 3; j++) await porIcone(c, e.cortes[k]!.ing.emoji, 38, tx - 22 + j * 22, A - 66 + (j % 2) * 6, -20 + j * 20);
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
    const cx = 640, cy = 300, r = 182;
    c.svg.push(chapaDoFogao(cx, cy) + panelaDeCima(cx, cy, r, caldo(e.naPanela ? 0.15 + 0.85 * f : 0)) +
      `<circle cx="${cx - 50}" cy="${cy - 60}" r="${r - 70}" fill="#FFFFFF" opacity="0.12"/>`);
    // O que falta pôr: ao lado da panela.
    const fora = e.ordem.slice(e.naPanela);
    for (let k = 0; k < fora.length; k++) {
      const yy = 120 + k * 112;
      c.svg.push(`<circle cx="935" cy="${yy}" r="46" fill="#FFFFFF" stroke="#F2C6D4" stroke-width="4"/>`);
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
      pecas.push(camada(`<g transform="rotate(${giro - 40} ${cx} ${cy})">
        <rect x="${cx + 30}" y="${cy - 9}" width="230" height="18" rx="9" fill="#B97C45"/><rect x="${cx + 30}" y="${cy - 9}" width="230" height="7" rx="3.5" fill="#D89A5E"/>
        <ellipse cx="${cx + 18}" cy="${cy}" rx="42" ry="28" fill="#C98A50"/><ellipse cx="${cx + 14}" cy="${cy - 4}" rx="26" ry="15" fill="#DFA76C"/>
      </g>`));
      return pecas;
    };
    const giro = e.mexidas * 47;
    // Mexendo: GIF com a colher dando a volta na panela. Antes disso, imagem parada.
    if (e.mexidas > 0 && todos) {
      const fundo = await fechar(c);
      const quadros = await Promise.all(Array.from({ length: 8 }, (_, k) => quadro(giro + k * 45, true)));
      return { imagem: await animar(fundo, quadros, 110), gif: true };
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
    // A tigela com a base e as pitadas.
    const cx = 590, cy = 300, r = 200;
    c.svg.push(`<ellipse cx="${cx + 8}" cy="${cy + 16}" rx="${r + 18}" ry="${r + 14}" fill="#000000" opacity="0.12"/>
      <circle cx="${cx}" cy="${cy}" r="${r + 16}" fill="#FFFFFF" stroke="#E9DCE2" stroke-width="4"/>
      <circle cx="${cx}" cy="${cy}" r="${r - 8}" fill="#F7EFE4"/><circle cx="${cx}" cy="${cy}" r="${r + 6}" fill="none" stroke="#7FA7D9" stroke-width="5" stroke-dasharray="2 14" opacity="0.6"/>`);
    for (let k = 0; k < e.base.length; k++) {
      const ang = (k * 2 * Math.PI) / e.base.length;
      await porIcone(c, e.base[k]!.emoji, 92, cx + Math.cos(ang) * 88, cy + Math.sin(ang) * 88, k * 40 - 40);
    }
    const CORES = ["#FFFFFF", "#D9412B", "#F3E9C6", "#E8B04A", "#F2A93B", "#F7DC6F"];
    for (let k = 0; k < e.prateleira.length; k++) {
      const sorte = semente(k + 7);
      for (let p = 0; p < e.postos[k]! * 9; p++) {
        const ang = sorte() * 2 * Math.PI, dist = 20 + sorte() * (r - 50);
        c.svg.push(`<circle cx="${cx + Math.cos(ang) * dist}" cy="${cy + Math.sin(ang) * dist}" r="${3 + sorte() * 3}" fill="${CORES[k % CORES.length]}" stroke="#7A6A60" stroke-width="0.8" opacity="0.95"/>`);
      }
    }
    // A prateleira dos potes.
    c.svg.push(`<rect x="836" y="24" width="140" height="552" rx="22" fill="#C99D6C" opacity="0.9"/><rect x="846" y="34" width="120" height="532" rx="16" fill="#E8C79C"/>`);
    for (let k = 0; k < e.prateleira.length; k++) {
      const py = 76 + k * 88;
      c.svg.push(`<circle cx="906" cy="${py}" r="38" fill="#FFFFFF" stroke="${e.postos[k] ? ROSA : "#D9C2A6"}" stroke-width="4"/>`);
      await porIcone(c, e.prateleira[k]!.emoji, 52, 906, py);
      if (e.postos[k]) {
        c.svg.push(`<circle cx="938" cy="${py - 28}" r="16" fill="${ROSA}" stroke="#FFFFFF" stroke-width="3"/>`);
        await escrever(c, String(e.postos[k]), 17, "#FFFFFF", 938, py - 39, undefined, true);
      }
    }
    return png();
  }

  if (e.etapa === "fogo") {
    let y = await ficha(c, prato, "No fogo");
    for (const ing of e.ingredientes) { await linhaDaFicha(c, y, ing.nome, true, { emoji: ing.emoji }); y += 44; }
    await escrever(c, "Tire do fogo no ponto!", 20, DESTAQUE, 50, y + 16, 260);
    await escrever(c, "Quando brilhar, é a hora.", 17, SUAVE, 50, y + 46, 260);
    const cx = 660;
    // Fogão e corpo da panela (parados); tampa, chamas, bolhas e vapor mudam a cada quadro.
    c.svg.push(`<rect x="370" y="452" width="604" height="122" rx="18" fill="#4E4A54"/><rect x="370" y="452" width="604" height="16" rx="8" fill="#6E6977"/>
      <ellipse cx="${cx}" cy="470" rx="150" ry="16" fill="#2F2C33"/>
      <defs><linearGradient id="corpo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9AA2AD"/><stop offset="0.25" stop-color="#EEF1F5"/><stop offset="0.55" stop-color="#C5CBD3"/><stop offset="1" stop-color="#8E96A1"/></linearGradient></defs>
      <rect x="${cx - 175}" y="262" width="350" height="178" rx="30" fill="url(#corpo)"/>
      <rect x="${cx - 175}" y="262" width="350" height="22" rx="11" fill="#B4BBC4"/>
      <rect x="${cx - 225}" y="300" width="60" height="26" rx="13" fill="#2F2C33"/><rect x="${cx + 165}" y="300" width="60" height="26" rx="13" fill="#2F2C33"/>`);
    const fundo = await fechar(c);
    const { t, delay } = relogio(e.espera, e.desde);
    const quadros = t.map((s, k): Peca[] => {
      const f = fase(s, e.espera);
      const nivel = Math.min(1, s / e.espera);
      const pulo = f === "ponto" ? (k % 2 ? -10 : 0) : nivel > 0.6 && k % 2 ? -3 : 0;
      const chamas = [-110, -66, -22, 22, 66, 110].map((dx, j) => {
        const h = 30 + ((j + k) % 3) * 8 + (f === "passou" ? 14 : 0);
        return `<path d="M${cx + dx - 16} 468 Q${cx + dx - 18} ${468 - h * 0.6} ${cx + dx} ${468 - h} Q${cx + dx + 18} ${468 - h * 0.6} ${cx + dx + 16} 468 Z" fill="#FF8A3D"/>
          <path d="M${cx + dx - 8} 468 Q${cx + dx - 8} ${468 - h * 0.35} ${cx + dx} ${468 - h * 0.6} Q${cx + dx + 8} ${468 - h * 0.35} ${cx + dx + 8} 468 Z" fill="#FFD45E"/>`;
      }).join("");
      // Bolhas escapando pela beirada da tampa: mais bolhas quanto mais perto do ponto.
      const sorte = semente(k + 1);
      const bolhas = Array.from({ length: Math.round(2 + 9 * nivel) }, () =>
        `<circle cx="${cx - 170 + sorte() * 340}" cy="${250 - sorte() * 30 + pulo}" r="${4 + sorte() * 7}" fill="#FFFFFF" opacity="0.8"/>`).join("");
      const tampa = `<g transform="translate(0 ${pulo})"><path d="M${cx - 190} 266 Q${cx} 184 ${cx + 190} 266 Z" fill="#C5CBD3"/>
        <path d="M${cx - 150} 252 Q${cx - 60} 214 ${cx + 20} 210" stroke="#FFFFFF" stroke-width="8" fill="none" opacity="0.6" stroke-linecap="round"/>
        <rect x="${cx - 196}" y="258" width="392" height="16" rx="8" fill="#9AA2AD"/><rect x="${cx - 26}" y="192" width="52" height="26" rx="13" fill="#2F2C33"/></g>`;
      const fumaca = f === "passou" ? vapor(cx, 180 + pulo, 1, k, "#4A4650", 110) : vapor(cx, 180 + pulo, nivel, k);
      return [camada(chamas + bolhas + tampa + fumaca + (f === "ponto" ? brilhos(cx, 300, 230, k) : ""))];
    });
    return { imagem: await animar(fundo, quadros, delay, 1), gif: true };
  }

  // Frigideira: vista de cima; o lado de baixo doura até a hora de virar, depois o outro até a hora de tirar.
  let y = await ficha(c, prato, "Na frigideira");
  await linhaDaFicha(c, y, `Virar o ${e.ing.nome.toLowerCase()}`, e.virou, { emoji: e.ing.emoji, atual: !e.virou });
  await linhaDaFicha(c, y + 44, "Tirar da frigideira", false, { emoji: "🍽️", atual: e.virou });
  await escrever(c, "Quando brilhar, é a hora.", 18, SUAVE, 50, y + 104, 260);
  const cx = 640, cy = 300;
  c.svg.push(chapaDoFogao(cx, cy) + `<rect x="${cx + 150}" y="${cy - 20}" width="170" height="40" rx="20" fill="#2F2C33"/>
    <circle cx="${cx}" cy="${cy}" r="185" fill="#3A3640"/><circle cx="${cx}" cy="${cy}" r="168" fill="#2C2930"/>
    <circle cx="${cx}" cy="${cy}" r="150" fill="#E9C46A" opacity="0.25"/><circle cx="${cx - 60}" cy="${cy - 60}" r="40" fill="#FFFFFF" opacity="0.08"/>`);
  await porIcone(c, e.ing.emoji, 210, cx, cy, 0, e.virou);
  const fundo = await fechar(c);
  const { t, delay } = relogio(e.espera, e.desde);
  const quadros = t.map((s, k): Peca[] => {
    const f = fase(s, e.espera);
    const nivel = Math.min(1, s / e.espera);
    const sorte = semente(k + 11);
    const chiado = Array.from({ length: Math.round(4 + 14 * nivel) }, () => {
      const ang = sorte() * 2 * Math.PI, dist = 105 + sorte() * 55;
      return `<circle cx="${cx + Math.cos(ang) * dist}" cy="${cy + Math.sin(ang) * dist}" r="${2 + sorte() * 5}" fill="#FFF6D6" opacity="0.85"/>`;
    }).join("");
    const fumaca = f === "passou" ? vapor(cx, cy - 90, 1, k, "#3E3A44", 100) : vapor(cx, cy - 90, nivel * 0.8, k);
    return [camada(chiado + fumaca + (f === "ponto" ? brilhos(cx, cy, 200, k) : ""))];
  });
  return { imagem: await animar(fundo, quadros, delay, 1), gif: true };
}

// ---------------- O prato pronto, com a mascote julgando ----------------

export type NotaDoPrato = "excelente" | "bom" | "raspando" | "mal";

/** A cara da mascote por nota (arte em assets/emojis; a que ainda não existe usa a de sempre). */
const CARA: Record<NotaDoPrato, string> = { excelente: "mascote_encantada", bom: "mascote", raspando: "raspando", mal: "mascote_decepcionada" };
function arteDaMascote(nota: NotaDoPrato): Buffer | null {
  for (const nome of [CARA[nota], "mascote"]) {
    const arq = path.join(PASTA_EMOJIS, `rp_${nome}.png`);
    if (existsSync(arq)) return readFileSync(arq);
  }
  return null;
}
const FALA: Record<NotaDoPrato, string> = {
  excelente: "Perfeito! Até eu quero um pouco!",
  bom: "Ficou gostoso! Bom trabalho.",
  raspando: "Dá pra comer... eu acho.",
  mal: "Hmm... cheiro de queimado.",
};

export async function desenharPrato(prato: { nome: string; emoji: string }, porcoes: number, nota: NotaDoPrato, placar: string, queimou: boolean): Promise<Desenho> {
  const l = 1000, a = 460;
  const c: Cena = { svg: [mesaDeMadeira(l, a)], pecas: [] };
  const cx = 220, cy = 240;
  c.svg.push(`<defs><pattern id="xadrez" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#FFFFFF" opacity="0.45"/><rect x="20" y="20" width="20" height="20" fill="#FFFFFF" opacity="0.45"/></pattern></defs>
    <rect x="${cx - 180}" y="${cy - 170}" width="360" height="340" rx="30" fill="#F7C9D8"/><rect x="${cx - 180}" y="${cy - 170}" width="360" height="340" rx="30" fill="url(#xadrez)"/>
    <ellipse cx="${cx + 6}" cy="${cy + 14}" rx="146" ry="142" fill="#000000" opacity="0.12"/>
    <circle cx="${cx}" cy="${cy}" r="146" fill="#FFFFFF"/><circle cx="${cx}" cy="${cy}" r="116" fill="none" stroke="#F2D6E0" stroke-width="5"/>`);
  let arte = await pngDoEmoji(prato.emoji, 200).catch(() => null);
  if (arte && queimou) arte = await sharp(arte).modulate({ brightness: 0.45, saturation: 0.2 }).png().toBuffer();
  if (arte) c.pecas.push({ input: arte, left: cx - 100, top: cy - 100 });
  // O cartão do resultado.
  const kx = 420, kl = 300;
  c.svg.push(`<rect x="${kx}" y="110" width="${kl}" height="240" rx="22" fill="#FFFDF8"/><rect x="${kx + 12}" y="122" width="${kl - 24}" height="216" rx="16" fill="none" stroke="#F2B8CB" stroke-width="2" stroke-dasharray="7 6"/>
    ${coracao(kx + kl / 2, 112, 30, 0, ROSA)}`);
  const meio = kx + kl / 2;
  await escrever(c, queimou ? "QUEIMOU..." : "PRATO PRONTO", 16, queimou ? "#8A5A5A" : DESTAQUE, meio, 146, undefined, true);
  await escrever(c, prato.nome, 30, TINTA, meio, 174, kl - 40, true);
  await escrever(c, queimou ? "Nada se salvou" : `${porcoes} porç${porcoes > 1 ? "ões" : "ão"} na mochila`, 21, queimou ? "#8A5A5A" : VERDE, meio, 230, kl - 40, true);
  await escrever(c, placar, 21, SUAVE, meio, 272, kl - 40, true);
  // O balão da fala da mascote.
  c.svg.push(`<rect x="742" y="34" width="232" height="104" rx="22" fill="#FFFFFF" stroke="#F2B8CB" stroke-width="3"/>
    <path d="M846 136 l14 22 l10 -22 Z" fill="#FFFFFF" stroke="#F2B8CB" stroke-width="3"/><rect x="842" y="128" width="32" height="10" fill="#FFFFFF"/>`);
  const fala = FALA[nota];
  const meioDaFala = fala.indexOf(" ", Math.floor(fala.length / 2) - 4);
  await escrever(c, meioDaFala > 0 ? fala.slice(0, meioDaFala) : fala, 18, TINTA, 858, 56, 210, true);
  if (meioDaFala > 0) await escrever(c, fala.slice(meioDaFala + 1), 18, TINTA, 858, 84, 210, true);
  const fundo = await fechar(c, l, a);
  const mascote = arteDaMascote(nota);
  const cara = mascote ? await sharp(mascote).resize(270, 270, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer() : null;
  const quadros = Array.from({ length: 8 }, (_, k): Peca[] => {
    const sobe = Math.round(Math.sin((k / 8) * 2 * Math.PI) * 6);
    const enfeite = queimou || nota === "mal"
      ? vapor(cx, cy - 70, 1, k, "#6E6A70", 70)
      : vapor(cx, cy - 70, 0.7, k) + ((k % 2) ? brilho(cx + 130, cy - 120, 11, "#FFFFFF") + brilho(cx - 140, cy + 110, 8, "#FFFFFF") : brilho(cx + 140, cy - 100, 7, "#FFFFFF")) +
        (nota === "excelente" ? brilhos(858, 330, 120, k) : "");
    return [camada(enfeite + sakura(cx + 150, cy + 140, 14, k * 8, "#F7B6C8", "#FFFFFF"), l, a), ...(cara ? [{ input: cara, left: 724, top: 178 + sobe }] : [])];
  });
  return { imagem: await animar(fundo, quadros, 130), gif: true };
}
