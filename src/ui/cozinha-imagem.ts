// A MESA DE PREPARO do minigame da 🍳 Cozinha de casa (pedido do dono, 26/11/2026): uma cena deitada (1000 × 600),
// redesenhada a cada clique. À esquerda, a FICHA DA RECEITA presa na mesa; à direita, a etapa da vez:
//   - cesta:   os ingredientes em pratinhos numerados na mesa; o que já foi pego aparece dentro da cesta de vime.
//   - preparo: a panela vista de cima; cada ingrediente cai nela na ordem, e a colher gira a cada mexida enquanto o
//              caldo muda de cor (a barra "ponto da mistura" fica na ficha).
//   - fogo:    a panela tampada no fogão, borbulhando (a contagem do ponto fica no texto da mensagem: imagem não
//              desenha <t:R>).
// E o PRATO PRONTO no fim (desenharPrato): a arte do prato num prato de verdade, queimado se deu Mal.
// Os ingredientes saem do Twemoji "cru" (soTwemoji): a arte própria do 🥕 é o cesto de Ingredientes do catálogo.

import sharp from "sharp";
import { brilho, coracao, sakura, semEmoji, texto } from "./banner.ts";
import { pngDoEmoji } from "./icone.ts";

const L = 1000;
const A = 600;
const TINTA = "#4A3B47";
const SUAVE = "#8A6F80";
const ROSA = "#E57FA5";
const VERDE = "#3F8F5A";

type Peca = sharp.OverlayOptions;
interface Cena { svg: string[]; pecas: Peca[] }

export interface IngredienteNaMesa { emoji: string; nome: string }

export type EtapaDaCozinha =
  | {
      etapa: "cesta";
      /** O que a receita pede (a ficha marca ✓ no que já está na cesta). */
      pedidos: readonly IngredienteNaMesa[];
      /** Os pratinhos da mesa, na ordem dos botões (numerados). */
      mesa: readonly IngredienteNaMesa[];
      /** Índices da mesa que já foram para a cesta. */
      pegos: readonly number[];
    }
  | {
      etapa: "preparo";
      /** A ordem em que vão para a panela. */
      ordem: readonly IngredienteNaMesa[];
      /** Quantos da ordem já estão na panela. */
      naPanela: number;
      mexidas: number;
      precisa: number;
    }
  | { etapa: "fogo"; ingredientes: readonly IngredienteNaMesa[] };

const ic = (emoji: string, lado: number, cinza = false) =>
  pngDoEmoji(emoji, Math.round(lado), true).then((b) => (cinza ? sharp(b).grayscale().png().toBuffer() : b)).catch(() => null);

async function porIcone(c: Cena, emoji: string, lado: number, cx: number, cy: number, giro = 0): Promise<void> {
  let b = await ic(emoji, lado);
  if (!b) return;
  if (giro) b = await sharp(b).rotate(giro, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const m = await sharp(b).metadata();
  c.pecas.push({ input: b, left: Math.round(cx - (m.width ?? lado) / 2), top: Math.round(cy - (m.height ?? lado) / 2) });
}
async function escrever(c: Cena, s: string, tam: number, cor: string, x: number, y: number, max?: number, centro = false): Promise<number> {
  let t = await texto(semEmoji(s) || " ", tam, cor);
  let tamanho = tam;
  while (max && t.w > max && tamanho > 12) t = await texto(semEmoji(s) || " ", --tamanho, cor);
  c.pecas.push({ input: t.input, left: Math.round(centro ? x - t.w / 2 : x), top: Math.round(y) });
  return t.h;
}
const fechar = async (c: Cena, l = L, a = A) =>
  sharp(Buffer.from(`<svg width="${l}" height="${a}" xmlns="http://www.w3.org/2000/svg">${c.svg.join("")}</svg>`)).composite(c.pecas).png().toBuffer();

// ---------------- Peças desenhadas ----------------

/** O tampo de madeira (tábuas com veio) e uns enfeites. */
function mesaDeMadeira(l = L, a = A): string {
  const tabuas = Array.from({ length: Math.ceil(a / 100) }, (_, k) => {
    const y = k * 100;
    const cor = k % 2 ? "#E8C79C" : "#E2BE90";
    const veio = [0.3, 0.62].map((f, j) => `<path d="M0 ${y + 100 * f} C${l * 0.25} ${y + 100 * f - 8 + j * 10} ${l * 0.6} ${y + 100 * f + 9} ${l} ${y + 100 * f - 4}" stroke="#C99D6C" stroke-width="2" fill="none" opacity="0.45"/>`).join("");
    return `<rect y="${y}" width="${l}" height="100" fill="${cor}"/>${veio}<rect y="${y + 98}" width="${l}" height="3" fill="#C2935F" opacity="0.6"/>`;
  }).join("");
  return `<rect width="${l}" height="${a}" rx="26" fill="#E2BE90"/><g clip-path="url(#borda)">${tabuas}</g>
    <defs><clipPath id="borda"><rect width="${l}" height="${a}" rx="26"/></clipPath></defs>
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
  await escrever(c, "RECEITA", 14, "#B0577A", x + 88, y + 24);
  await escrever(c, prato.nome, 25, TINTA, x + 88, y + 44, l - 104);
  await escrever(c, rotulo.toUpperCase(), 15, SUAVE, x + 24, y + 112, l - 48);
  return y + 140;
}

/** Uma linha da ficha: caixinha (✓ quando feita), número opcional e o nome. */
async function linhaDaFicha(c: Cena, y: number, s: string, feito: boolean, numero?: number, emoji?: string): Promise<void> {
  const x = 50;
  c.svg.push(feito
    ? `<rect x="${x}" y="${y + 3}" width="24" height="24" rx="7" fill="${VERDE}"/><path d="M${x + 6} ${y + 15} l5 5 l9 -11" stroke="#FFFFFF" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<rect x="${x}" y="${y + 3}" width="24" height="24" rx="7" fill="#FFFFFF" stroke="#D9A9BB" stroke-width="2.5"/>`);
  let xx = x + 36;
  if (numero) { await escrever(c, `${numero}º`, 20, feito ? SUAVE : "#B0577A", xx, y + 2); xx += 34; }
  if (emoji) { await porIcone(c, emoji, 26, xx + 13, y + 15); xx += 34; }
  await escrever(c, s, 21, feito ? SUAVE : TINTA, xx, y + 2, 300 - xx);
  if (feito) c.svg.push(`<line x1="${xx - 2}" y1="${y + 16}" x2="${Math.min(300, xx + s.length * 11)}" y2="${y + 16}" stroke="${SUAVE}" stroke-width="2" opacity="0.7"/>`);
}

/** A cesta de vime (com alça) e o que já foi pego dentro dela. */
async function cesta(c: Cena, cx: number, cy: number, dentro: readonly IngredienteNaMesa[]): Promise<void> {
  const l = 330, a = 130;
  const x = cx - l / 2, y = cy - a / 2;
  c.svg.push(`<path d="M${x + 40} ${y + 6} C${x + 40} ${y - 120} ${x + l - 40} ${y - 120} ${x + l - 40} ${y + 6}" stroke="#A56B3A" stroke-width="14" fill="none" stroke-linecap="round"/>
    <path d="M${x + 40} ${y + 6} C${x + 40} ${y - 120} ${x + l - 40} ${y - 120} ${x + l - 40} ${y + 6}" stroke="#D89A5E" stroke-width="6" fill="none" stroke-linecap="round"/>`);
  // O que está dentro aparece "saindo" da boca da cesta (desenhado antes da frente da cesta).
  const n = dentro.length;
  for (let k = 0; k < n; k++) {
    const px = cx + (k - (n - 1) / 2) * Math.min(66, 250 / Math.max(1, n));
    await porIcone(c, dentro[k]!.emoji, 80, px, y - 22 - (k % 2) * 16, (k % 2 ? 1 : -1) * 12);
  }
  const ondas = Array.from({ length: 4 }, (_, k) => `<path d="M${x + 14} ${y + 26 + k * 26} ${Array.from({ length: 11 }, (_, j) => `Q${x + 14 + j * 28 + 14} ${y + 26 + k * 26 + (j % 2 ? -9 : 9)} ${x + 14 + (j + 1) * 28} ${y + 26 + k * 26}`).join(" ")}" stroke="#B97C45" stroke-width="5" fill="none" opacity="0.85"/>`).join("");
  const frente = `<path d="M${x} ${y} H${x + l} L${x + l - 26} ${y + a} H${x + 26} Z" fill="#D89A5E"/>
    ${ondas}<rect x="${x - 8}" y="${y - 8}" width="${l + 16}" height="22" rx="11" fill="#A56B3A"/>
    <rect x="${x + 4}" y="${y - 2}" width="${l - 8}" height="8" rx="4" fill="#E9B57F" opacity="0.7"/>
    <path d="M${x + l / 2 - 30} ${y + 18} q15 -18 30 0 q15 -18 30 0 q-15 22 -30 32 q-15 -10 -30 -32 Z" fill="${ROSA}" opacity="0.95"/>`;
  // A frente vira imagem própria para ficar POR CIMA dos ingredientes.
  const svg = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">${frente}</svg>`;
  c.pecas.push({ input: await sharp(Buffer.from(svg)).png().toBuffer(), left: 0, top: 0 });
}

/** A cor do caldo pela mistura: água → o tom do prato. */
function caldo(f: number): string {
  const de = [0xcf, 0xe8, 0xf2], para = [0xd9, 0x9a, 0x4a];
  return `#${de.map((v, k) => Math.round(v + (para[k]! - v) * f).toString(16).padStart(2, "0")).join("")}`;
}

// ---------------- A cena ----------------

export async function desenharMesa(prato: { nome: string; emoji: string }, e: EtapaDaCozinha): Promise<Buffer> {
  const c: Cena = { svg: [mesaDeMadeira()], pecas: [] };

  if (e.etapa === "cesta") {
    let y = await ficha(c, prato, "Pegue para a cesta");
    for (const p of e.pedidos) {
      const k = e.mesa.findIndex((m) => m.emoji === p.emoji);
      await linhaDaFicha(c, y, p.nome, e.pegos.includes(k));
      y += 44;
    }
    // Pratinhos numerados: 2 fileiras de 4.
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
    return fechar(c);
  }

  if (e.etapa === "preparo") {
    const todos = e.naPanela >= e.ordem.length;
    let y = await ficha(c, prato, todos ? "Mexa até o ponto" : "Ordem na panela");
    for (let k = 0; k < e.ordem.length; k++) {
      await linhaDaFicha(c, y, e.ordem[k]!.nome, k < e.naPanela, k + 1, e.ordem[k]!.emoji);
      y += 44;
    }
    // A barra do ponto da mistura.
    const f = Math.min(1, e.mexidas / e.precisa);
    y += 18;
    await escrever(c, "PONTO DA MISTURA", 15, SUAVE, 50, y);
    c.svg.push(`<rect x="50" y="${y + 26}" width="250" height="26" rx="13" fill="#F3E6EC" stroke="#E6C3D1" stroke-width="2"/>
      ${f > 0 ? `<rect x="50" y="${y + 26}" width="${Math.max(26, 250 * f)}" height="26" rx="13" fill="${f >= 1 ? VERDE : ROSA}"/>` : ""}
      ${Array.from({ length: e.precisa - 1 }, (_, k) => `<line x1="${50 + (250 * (k + 1)) / e.precisa}" y1="${y + 28}" x2="${50 + (250 * (k + 1)) / e.precisa}" y2="${y + 50}" stroke="#FFFFFF" stroke-width="3"/>`).join("")}`);
    await escrever(c, f >= 1 ? "No ponto! Tampe a panela." : todos ? `${e.mexidas} de ${e.precisa} mexidas` : "Primeiro, tudo na panela.", 18, f >= 1 ? VERDE : TINTA, 50, y + 62, 260);

    // A panela vista de cima, no fogão.
    const cx = 640, cy = 300, r = 182;
    c.svg.push(`<rect x="${cx - 230}" y="${cy - 230}" width="460" height="460" rx="40" fill="#5A5560"/>
      <rect x="${cx - 222}" y="${cy - 222}" width="444" height="444" rx="34" fill="#6C6672"/>
      <rect x="${cx + r - 6}" y="${cy - 22}" width="150" height="44" rx="22" fill="#3E3A44"/>
      <circle cx="${cx}" cy="${cy}" r="${r + 16}" fill="#C9CED6"/><circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="#9AA1AC"/>
      <circle cx="${cx}" cy="${cy}" r="${r - 6}" fill="${caldo(e.naPanela ? 0.15 + 0.85 * f : 0)}"/>
      <circle cx="${cx - 50}" cy="${cy - 60}" r="${r - 70}" fill="#FFFFFF" opacity="0.12"/>`);
    // Os ingredientes giram com a colher a cada mexida.
    const dentro = e.ordem.slice(0, e.naPanela);
    const giro = e.mexidas * 47;
    for (let k = 0; k < dentro.length; k++) {
      const ang = ((giro + (k * 360) / Math.max(1, dentro.length)) * Math.PI) / 180;
      const raio = dentro.length === 1 ? 50 : 92;
      await porIcone(c, dentro[k]!.emoji, 82, cx + Math.cos(ang) * raio, cy + Math.sin(ang) * raio, (giro + k * 50) % 360 - 180);
    }
    if (e.mexidas > 0) {
      // Rastro da mexida (espiral) e bolhinhas.
      c.svg.push(`<path d="M${cx} ${cy} m-30 0 a30 30 0 1 1 60 0 a60 60 0 1 1 -120 0 a95 95 0 1 1 190 0" fill="none" stroke="#FFFFFF" stroke-width="5" opacity="0.35" transform="rotate(${giro} ${cx} ${cy})"/>`);
    }
    // A colher de pau, do centro para a borda, girando.
    c.pecas.push({
      input: await sharp(Buffer.from(`<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg"><g transform="rotate(${giro - 40} ${cx} ${cy})">
        <rect x="${cx + 30}" y="${cy - 9}" width="230" height="18" rx="9" fill="#B97C45"/><rect x="${cx + 30}" y="${cy - 9}" width="230" height="7" rx="3.5" fill="#D89A5E"/>
        <ellipse cx="${cx + 18}" cy="${cy}" rx="42" ry="28" fill="#C98A50"/><ellipse cx="${cx + 14}" cy="${cy - 4}" rx="26" ry="15" fill="#DFA76C"/>
      </g></svg>`)).png().toBuffer(), left: 0, top: 0,
    });
    // O que falta pôr: ao lado da panela.
    const fora = e.ordem.slice(e.naPanela);
    for (let k = 0; k < fora.length; k++) {
      const yy = 120 + k * 112;
      c.svg.push(`<circle cx="935" cy="${yy}" r="46" fill="#FFFFFF" stroke="#F2C6D4" stroke-width="4"/>`);
      await porIcone(c, fora[k]!.emoji, 62, 935, yy + 2);
    }
    return fechar(c);
  }

  // Fogo: a panela tampada, de lado, no fogão.
  let y = await ficha(c, prato, "No fogo");
  for (const ing of e.ingredientes) { await linhaDaFicha(c, y, ing.nome, true, undefined, ing.emoji); y += 44; }
  await escrever(c, "Tire do fogo no ponto!", 20, "#B0577A", 50, y + 16, 260);
  await escrever(c, "Nem antes, nem depois.", 17, SUAVE, 50, y + 46, 260);
  const cx = 660;
  c.svg.push(`<rect x="370" y="452" width="604" height="122" rx="18" fill="#5A5560"/><rect x="370" y="452" width="604" height="16" rx="8" fill="#77717E"/>
    <ellipse cx="${cx}" cy="470" rx="150" ry="16" fill="#3E3A44"/>
    ${[-110, -66, -22, 22, 66, 110].map((dx, k) => `<path d="M${cx + dx - 16} 468 Q${cx + dx - 18} ${440 - (k % 2) * 14} ${cx + dx} ${420 - (k % 3) * 10} Q${cx + dx + 18} ${440 - (k % 2) * 14} ${cx + dx + 16} 468 Z" fill="#FF8A3D"/>
      <path d="M${cx + dx - 8} 468 Q${cx + dx - 8} 450 ${cx + dx} ${440 - (k % 3) * 6} Q${cx + dx + 8} 450 ${cx + dx + 8} 468 Z" fill="#FFD45E"/>`).join("")}
    <rect x="${cx - 175}" y="250" width="350" height="190" rx="34" fill="#F28BA8"/>
    <rect x="${cx - 175}" y="250" width="350" height="40" rx="20" fill="#F7A9C0"/>
    <rect x="${cx - 160}" y="300" width="18" height="120" rx="9" fill="#FFFFFF" opacity="0.25"/>
    <rect x="${cx - 225}" y="300" width="60" height="26" rx="13" fill="#3E3A44"/><rect x="${cx + 165}" y="300" width="60" height="26" rx="13" fill="#3E3A44"/>
    <path d="M${cx - 190} 254 Q${cx} 170 ${cx + 190} 254 Z" fill="#E87397"/><rect x="${cx - 196}" y="246" width="392" height="16" rx="8" fill="#D9628A"/>
    <rect x="${cx - 26}" y="180" width="52" height="26" rx="13" fill="#4A3B47"/>
    ${coracao(cx, 352, 70, 0, "#FFFFFF", 0.8)}
    ${[-90, 0, 90].map((dx, k) => `<path d="M${cx + dx} 170 C${cx + dx - 26} 140 ${cx + dx + 26} 120 ${cx + dx} ${88 - k * 6} S${cx + dx + 24} 50 ${cx + dx} 30" stroke="#FFFFFF" stroke-width="9" fill="none" stroke-linecap="round" opacity="0.7"/>`).join("")}
    ${brilho(cx + 210, 150, 9, "#FFFFFF")}${brilho(cx - 220, 200, 6, "#FFFFFF", 0.8)}`);
  return fechar(c);
}

// ---------------- O prato pronto ----------------

export async function desenharPrato(prato: { nome: string; emoji: string }, porcoes: number, placar: string, queimou: boolean): Promise<Buffer> {
  const l = 1000, a = 420;
  const c: Cena = { svg: [mesaDeMadeira(l, a)], pecas: [] };
  const cx = 300, cy = 210;
  c.svg.push(`<rect x="${cx - 190}" y="${cy - 170}" width="380" height="340" rx="30" fill="#F7C9D8"/>
    <rect x="${cx - 190}" y="${cy - 170}" width="380" height="340" rx="30" fill="url(#xadrez)"/>
    <defs><pattern id="xadrez" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#FFFFFF" opacity="0.45"/><rect x="20" y="20" width="20" height="20" fill="#FFFFFF" opacity="0.45"/></pattern></defs>
    <ellipse cx="${cx + 6}" cy="${cy + 14}" rx="150" ry="146" fill="#000000" opacity="0.12"/>
    <circle cx="${cx}" cy="${cy}" r="150" fill="#FFFFFF"/><circle cx="${cx}" cy="${cy}" r="118" fill="none" stroke="#F2D6E0" stroke-width="5"/>`);
  let arte = await pngDoEmoji(prato.emoji, 210).catch(() => null);
  if (arte && queimou) arte = await sharp(arte).modulate({ brightness: 0.45, saturation: 0.2 }).png().toBuffer();
  if (arte) c.pecas.push({ input: arte, left: cx - 105, top: cy - 105 });
  if (queimou) {
    c.svg.push(`<g opacity="0.75">${[-60, 0, 60].map((dx) => `<path d="M${cx + dx} ${cy - 60} C${cx + dx - 30} ${cy - 100} ${cx + dx + 30} ${cy - 130} ${cx + dx} ${cy - 170}" stroke="#6E6A70" stroke-width="16" fill="none" stroke-linecap="round"/>`).join("")}</g>`);
  } else {
    c.svg.push(`${brilho(cx + 140, cy - 130, 10, "#FFFFFF")}${brilho(cx - 150, cy + 110, 7, "#FFFFFF")}${sakura(cx + 150, cy + 130, 14, 10, "#F7B6C8", "#FFFFFF")}`);
  }
  // O cartãozinho do resultado.
  c.svg.push(`<rect x="540" y="96" width="420" height="228" rx="22" fill="#FFFDF8"/><rect x="552" y="108" width="396" height="204" rx="16" fill="none" stroke="#F2B8CB" stroke-width="2" stroke-dasharray="7 6"/>
    ${coracao(750, 98, 30, 0, ROSA)}`);
  await escrever(c, queimou ? "QUEIMOU..." : "PRATO PRONTO", 16, queimou ? "#8A5A5A" : "#B0577A", 750, 130, undefined, true);
  await escrever(c, prato.nome, 34, TINTA, 750, 158, 380, true);
  await escrever(c, queimou ? "Nada se salvou da panela" : `${porcoes} porç${porcoes > 1 ? "ões" : "ão"} na mochila`, 22, queimou ? "#8A5A5A" : VERDE, 750, 214, 380, true);
  await escrever(c, placar, 22, SUAVE, 750, 258, 380, true);
  return fechar(c, l, a);
}

