// Cenas comuns aos trailers de 27/11/2026 (vida-a-dois.ts, personagem.ts, cidade.ts): a tela que entra e sai, a sequência
// de telas no mesmo lugar, a TROCA DE COR (pedido do dono: mostrar que as telas seguem a cor do cargo) e a abertura e o
// encerramento com a mascote.

import sharp from "sharp";
import { A, L, elastico, entre, img, mix, saida, suave, type Camada, type Img } from "./motor.ts";
import { placa } from "./pecas.ts";
import { CORES_DO_TRAILER } from "./telas.ts";

/** A escala que cabe na área (largura e altura máximas). */
export const caber = (i: Img, w = 1560, h = 860) => Math.min(w / i.w, h / i.h);
export interface Onde { cx?: number; cy?: number; w?: number; h?: number }

/** Uma tela que entra (sobe com elástico), fica e sai (desliza para a esquerda). */
export function tela(t: number, i: Img, a: number, b: number, o: Onde & { deDireita?: boolean } = {}): Camada | null {
  if (t < a || t > b) return null;
  const pe = saida(entre(t, a, a + 0.5)), ps = suave(entre(t, b - 0.4, b));
  const cx = (o.cx ?? L / 2) + (o.deDireita ? (1 - pe) * 900 : 0) - ps * 300;
  const cy = (o.cy ?? 600) + (o.deDireita ? 0 : (1 - pe) * 80);
  return { img: i, cx, cy, escala: caber(i, o.w, o.h) * mix(0.92, 1, elastico(entre(t, a, a + 0.5))), opac: Math.min(1, entre(t, a, a + 0.25)) * (1 - ps), sombra: true };
}

/** Várias telas no mesmo lugar, trocando a cada `passo` segundos (troca rápida em fade). */
export function sequencia(t: number, imgs: readonly Img[], a: number, passo: number, b: number, o: Onde = {}): Camada[] {
  if (t < a || t > b) return [];
  const k = Math.min(imgs.length - 1, Math.floor((t - a) / passo));
  const fr = k === 0 ? 1 : saida(entre(t, a + k * passo, a + k * passo + 0.25));
  const pe = saida(entre(t, a, a + 0.5)), ps = suave(entre(t, b - 0.4, b));
  const i = imgs[k]!;
  const base = { cx: (o.cx ?? L / 2) - ps * 300, cy: (o.cy ?? 600) + (1 - pe) * 80, escala: caber(i, o.w, o.h) * mix(0.92, 1, elastico(entre(t, a, a + 0.5))) };
  const out: Camada[] = [];
  if (k > 0 && fr < 1) out.push({ ...base, img: imgs[k - 1]!, opac: 1 - ps, sombra: true });
  out.push({ ...base, img: i, opac: Math.min(1, entre(t, a, a + 0.25)) * fr * (1 - ps), sombra: fr >= 1 });
  return out;
}

/** A mesma tela nas cores de cargo do trailer, com a plaquinha da cor. */
export interface EmCores { imgs: Img[]; chips: Img[] }
export async function emCores(desenhar: (cor: number) => Promise<Buffer>, id: string): Promise<EmCores> {
  const imgs = await Promise.all(CORES_DO_TRAILER.map(async (c, k) => img(await desenhar(c.hex), `${id}-cor${k}`)));
  const chips = await Promise.all(CORES_DO_TRAILER.map((c) => placa(c.emoji, c.nome, null, { tam: 34, cor: `#${c.hex.toString(16).padStart(6, "0")}` })));
  return { imgs, chips };
}
/** A troca de cor: a tela muda de cor a cada `passo`, com a plaquinha da cor embaixo. */
export function trocaDeCor(t: number, c: EmCores, a: number, passo: number, b: number, o: Onde = {}): Camada[] {
  const out = sequencia(t, c.imgs, a, passo, b, o);
  if (t >= a && t <= b) {
    const k = Math.min(c.imgs.length - 1, Math.floor((t - a) / passo));
    const pc = elastico(entre(t, a + k * passo, a + k * passo + 0.35));
    out.push({ img: c.chips[k]!, cx: o.cx ?? L / 2, cy: 1030, escala: pc, opac: 1 - suave(entre(t, b - 0.4, b)), sombra: true });
  }
  return out;
}

/** Junta duas imagens uma em cima da outra (como duas imagens seguidas no Discord). */
export async function empilhar(cima: Buffer, baixo: Buffer, id: string, folga = 16): Promise<Img> {
  const [a, b] = await Promise.all([sharp(cima).metadata(), sharp(baixo).metadata()]);
  const w = Math.max(a.width!, b.width!);
  return img(sharp({ create: { width: w, height: a.height! + folga + b.height!, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: cima, left: Math.round((w - a.width!) / 2), top: 0 }, { input: baixo, left: Math.round((w - b.width!) / 2), top: a.height! + folga }]).png().toBuffer(), id);
}

/** Abertura (0 – 4.5): a mascote, o logo, a placa da parte e a linha em japonês. */
export function abertura(t: number, p: { mascote: Img; logo: Img; sub: Img; jp: Img }): Camada[] {
  if (t >= 4.6) return [];
  const sai = suave(entre(t, 3.9, 4.5));
  const pm = elastico(entre(t, 0.15, 0.85));
  const pl = saida(entre(t, 0.6, 1.2));
  const psb = elastico(entre(t, 1.1, 1.7));
  const pj = saida(entre(t, 1.5, 2.0));
  return [
    { img: p.mascote, cx: L / 2, cy: 330 + Math.sin(t * 3) * 10 - sai * 40, escala: pm * (1 + sai * 0.1), opac: (t > 0.15 ? 1 : 0) * (1 - sai), sombra: true },
    { img: p.logo, cx: L / 2, cy: 640 + (1 - pl) * 50, opac: pl * (1 - sai), escala: 1 + sai * 0.08 },
    { img: p.sub, cx: L / 2, cy: 800, escala: psb, opac: (t > 1.1 ? 1 : 0) * (1 - sai), sombra: true },
    { img: p.jp, cx: L / 2, cy: 910 + (1 - pj) * 30, opac: pj * (1 - sai) },
  ];
}

/** Encerramento a partir de `a` (6 s): a mascote, o logo, a placa final, o japonês e o fade para o branco. */
export function encerramento(t: number, a: number, p: { mascote: Img; logo: Img; fim: Img; jp: Img; branco: Img }): Camada[] {
  if (t < a) return [];
  const u = t - a;
  const out: Camada[] = [
    { img: p.mascote, cx: L / 2, cy: 300 + Math.sin(t * 3) * 10, escala: elastico(entre(u, 0.1, 0.8)) * 0.9, opac: u > 0.1 ? 1 : 0, sombra: true },
    { img: p.logo, cx: L / 2, cy: 590 + (1 - saida(entre(u, 0.4, 1.0))) * 50, opac: saida(entre(u, 0.4, 1.0)) },
    { img: p.fim, cx: L / 2, cy: 760, escala: elastico(entre(u, 0.9, 1.5)), opac: u > 0.9 ? 1 : 0, sombra: true },
    { img: p.jp, cx: L / 2, cy: 880 + (1 - saida(entre(u, 1.4, 2.0))) * 30, opac: saida(entre(u, 1.4, 2.0)) },
  ];
  const fade = entre(u, 4.6, 6);
  if (fade > 0) out.push({ img: p.branco, cx: L / 2, cy: A / 2, opac: fade });
  return out;
}
