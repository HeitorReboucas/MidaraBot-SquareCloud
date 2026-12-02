// KIT dos PAINÉIS DEITADOS do /perfil (pedido do dono, 27/11/2026: "interface" para 🎀 Acessórios, 💞 Relações e 📅 Hoje,
// irmãos da mochila e do patrimônio em imagem): papel quadriculado na cor pessoal, cabeçalho num cartão branco com
// ícone, título, uma linha e "chips" à direita, cartões brancos, barras, corações e pílulas. Largura fixa 960
// 1200, DEITADO como a imagem do /perfil (pedido do dono, 27/11/2026: imagem alta o Discord encolhe; mire em 16:9 a 16:10);
// a altura sai do conteúdo.

import sharp from "sharp";
import { brilho, coracao, sakura, tom } from "./banner.ts";
import { corDaTela, escrever, escreverDireita, icone, linhaQueCabe, porIcone, type Tela } from "./celular-kit.ts";

export const LARGURA = 1200;
export const PAD = 32;
/** Largura útil (entre as margens). */
export const UTIL = LARGURA - 2 * PAD;
export const VERDE = "#3F9A62";
export const AMARELO = "#D9962B";
export const VERMELHO = "#C2415B";

export function novaTela(corNumero: number): Tela {
  const cor = corDaTela(corNumero);
  return { cor, escuro: tom(cor, -0.62), suave: tom(cor, -0.38), pecas: [], svg: [] };
}

/** Separa o emoji do começo de uma linha ("🕐 Em turno" → 🕐 + "Em turno"). */
export function separarEmoji(s: string): { emoji: string | null; resto: string } {
  // Também o ícone pelo nome (`rp:<nome>`, src/data/emojis.ts).
  const m = s.match(/^(rp:[a-z0-9_]+|(?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:\u{FE0F}|\u{200D}\p{Extended_Pictographic})*)\s*/u);
  return m ? { emoji: m[1]!, resto: s.slice(m[0].length) } : { emoji: null, resto: s };
}

/** Cartão branco com sombra suave. */
export const cartao = (t: Tela, x: number, y: number, l: number, a: number, r = 26, borda?: string) =>
  `<rect x="${x}" y="${y + 5}" width="${l}" height="${a}" rx="${r}" fill="${t.escuro}" opacity="0.10"/>` +
  `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="${r}" fill="#FFFFFF" opacity="0.95"${borda ? ` stroke="${borda}" stroke-width="4"` : ""}/>`;

/** Barra de progresso (fundo claro e o cheio na cor). */
export const barraSvg = (x: number, y: number, l: number, a: number, fracao: number, cor: string, fundo: string) =>
  `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="${a / 2}" fill="${fundo}"/>` +
  (fracao > 0 ? `<rect x="${x}" y="${y}" width="${Math.max(a, l * Math.min(1, fracao))}" height="${a}" rx="${a / 2}" fill="${cor}"/>` : "");

/** Fileira de corações (cheios até `cheios`, o resto vazado claro). Devolve a largura. */
export function coracoes(t: Tela, x: number, y: number, cheios: number, total: number, r: number, passo = r * 2.3): number {
  for (let n = 0; n < total; n++) {
    const cx = x + r + n * passo;
    t.svg.push(n < cheios ? coracao(cx, y, r * 2, 0, t.cor) : coracao(cx, y, r * 2, 0, tom(t.cor, 0.72)));
  }
  return total * passo;
}

/** Pílula com ícone e texto; `x` é a borda esquerda. Devolve a largura. */
export async function pilula(t: Tela, emoji: string | null, s: string, x: number, y: number, o: { tam?: number; fundo?: string; cor?: string; altura?: number; max?: number } = {}): Promise<number> {
  const tam = o.tam ?? 18;
  const a = o.altura ?? Math.round(tam * 1.9);
  const lado = Math.round(a * 0.68);
  const r = await linhaQueCabe(s, tam, o.max ?? 400, o.cor ?? t.escuro);
  const l = (emoji ? lado + 8 : 0) + r.w + 28;
  t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="${a / 2}" fill="${o.fundo ?? tom(t.cor, 0.82)}"/>`);
  let cx = x + 14;
  if (emoji) {
    const ic = await icone(emoji, lado);
    if (ic) t.pecas.push({ input: ic, left: Math.round(cx), top: Math.round(y + (a - lado) / 2) });
    cx += lado + 8;
  }
  t.pecas.push({ input: r.input, left: Math.round(cx), top: Math.round(y + a / 2 - r.h / 2) });
  return l;
}

/** Mede uma pílula sem desenhar (para alinhar à direita). */
export async function larguraDaPilula(emoji: string | null, s: string, tam = 18, altura = Math.round(tam * 1.9), max = 400): Promise<number> {
  const r = await linhaQueCabe(s, tam, max, "#000000");
  return (emoji ? Math.round(altura * 0.68) + 8 : 0) + r.w + 28;
}

/**
 * Cabeçalho: cartão branco com o ícone grande, o título, a linha de baixo e as pílulas à direita.
 * Devolve o y de baixo do cabeçalho.
 */
export async function cabecalho(t: Tela, emoji: string, titulo: string, sub: string, chips: readonly { emoji: string | null; texto: string }[] = [], y = 24): Promise<number> {
  const a = 100;
  t.svg.push(cartao(t, PAD, y, UTIL, a, 50));
  await porIcone(t, emoji, 70, PAD + 20, y + 15);
  let direita = PAD + UTIL - 18;
  for (const c of [...chips].reverse()) {
    const l = await larguraDaPilula(c.emoji, c.texto, 20, 42);
    direita -= l;
    await pilula(t, c.emoji, c.texto, direita, y + a / 2 - 21, { tam: 20, altura: 42 });
    direita -= 8;
  }
  const max = direita - (PAD + 104) - 12;
  await escrever(t, titulo, 34, t.escuro, PAD + 104, y + 12, max);
  if (sub.trim()) await escrever(t, sub, 19, t.suave, PAD + 105, y + 62, max);
  return y + a;
}

/** Título de seção dentro de um cartão (ícone + texto). Devolve a altura usada. */
export async function tituloDaSecao(t: Tela, emoji: string, s: string, x: number, y: number, max = 600, direita?: { texto: string; x: number }): Promise<number> {
  await porIcone(t, emoji, 38, x, y);
  await escrever(t, s, 26, t.escuro, x + 48, y + 2, max);
  if (direita) await escreverDireita(t, direita.texto, 19, t.suave, direita.x, y + 8, 300);
  return 48;
}

/** Fundo: papel quadriculado na cor pessoal, com a margem de caderno e umas sakuras nos cantos. */
function papel(t: Tela, A: number): { defs: string; base: string } {
  const claro = tom(t.cor, 0.86);
  const linha = tom(t.cor, 0.62);
  return {
    defs: `<pattern id="quad" width="28" height="28" patternUnits="userSpaceOnUse"><rect width="28" height="28" fill="${claro}"/><path d="M28 0 V28 M0 28 H28" stroke="${linha}" stroke-width="1.4" opacity="0.55"/></pattern>`,
    base: `<rect width="${LARGURA}" height="${A}" rx="40" fill="url(#quad)"/>` +
      `<rect x="8" y="8" width="${LARGURA - 16}" height="${A - 16}" rx="34" fill="none" stroke="${tom(t.cor, 0.2)}" stroke-width="3" stroke-dasharray="10 7" opacity="0.7"/>` +
      sakura(LARGURA - 26, A - 26, 22, 18, tom(t.cor, 0.35), "#FFFFFF", 0.75) + sakura(24, A - 30, 15, 50, tom(t.cor, 0.45), "#FFFFFF", 0.65) +
      brilho(LARGURA - 60, A - 58, 8, "#FFFFFF", 0.9),
  };
}

/** Junta tudo num WebP. */
export async function fechar(t: Tela, A: number): Promise<Buffer> {
  const p = papel(t, A);
  const svg = `<svg width="${LARGURA}" height="${A}" xmlns="http://www.w3.org/2000/svg"><defs>${p.defs}</defs>${p.base}${t.svg.join("")}</svg>`;
  return sharp(Buffer.from(svg)).composite(t.pecas).webp({ quality: 90 }).toBuffer();
}
