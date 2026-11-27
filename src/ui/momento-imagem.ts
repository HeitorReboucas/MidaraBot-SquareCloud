// 💞 OS MOMENTOS do casal em imagem (pedido do dono, 27/11/2026: "encontro, pedido, casamento e nascimento" para o trailer e o
// jogo). Deitada, 1200 de largura, no kit de painel-kit.ts: os dois retratos nas pontas, um emblema grande no meio (o envelope
// do pedido, o status aceito, o arco de flores do casamento, a flor do encontro com os 3 corações das respostas, o bebê com a
// raça), o título, a linha de baixo e as pílulas.
// Os dados chegam prontos de src/sistemas/momentos.ts (este arquivo não lê sistema).

import { brilho, coracao, sakura, sorteador, tom } from "./banner.ts";
import { escreverParagrafo, linhaQueCabe, porIcone, recorte, type Tela } from "./celular-kit.ts";
import { LARGURA, PAD, UTIL, cartao, coracoes, fechar, larguraDaPilula, novaTela, pilula } from "./painel-kit.ts";

export type TipoDeMomento = "pedido" | "status" | "casamento" | "encontro" | "nascimento";
export interface PessoaNoMomento { nome: string; foto: string | null; emoji?: string }
export interface Momento {
  tipo: TipoDeMomento;
  /** O emoji grande do meio. */
  emoji: string;
  /** "PEDIDO DE NAMORO", "ENCONTRO MARCADO"... (o selo em cima do emblema). */
  selo: string;
  titulo: string;
  sub: string;
  esquerda: PessoaNoMomento;
  direita: PessoaNoMomento;
  pilulas: readonly { emoji: string | null; texto: string }[];
  /** Encontro: quantas respostas já trocaram, de quantas. */
  trocas?: { feitas: number; total: number };
  /** Nascimento: o bebê (raça) no lugar do emblema simples. */
  bebe?: { emoji: string; raca: string };
}

const A = 570;

async function retrato(t: Tela, p: PessoaNoMomento, cx: number, cy: number, r: number, aro: string): Promise<void> {
  t.svg.push(`<circle cx="${cx}" cy="${cy + 6}" r="${r + 10}" fill="${t.escuro}" opacity="0.12"/><circle cx="${cx}" cy="${cy}" r="${r + 10}" fill="#FFFFFF"/><circle cx="${cx}" cy="${cy}" r="${r + 5}" fill="${aro}"/>`);
  t.pecas.push({ input: await recorte(p.foto, p.emoji ?? "👤", t.cor, r * 2, r * 2, r), left: Math.round(cx - r), top: Math.round(cy - r) });
  const n = await linhaQueCabe(p.nome, 24, 300, t.escuro);
  const w = n.w + 34;
  t.svg.push(`<rect x="${cx - w / 2}" y="${cy + r + 18}" width="${w}" height="${n.h + 14}" rx="${(n.h + 14) / 2}" fill="#FFFFFF" stroke="${tom(t.cor, 0.5)}" stroke-width="2.5"/>`);
  t.pecas.push({ input: n.input, left: Math.round(cx - n.w / 2), top: Math.round(cy + r + 25) });
}

/** O arco de flores do casamento: um meio-arco por cima do emblema, de sakuras e corações. */
function arco(t: Tela, cx: number, cy: number, r: number): string {
  const s: string[] = [`<path d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="${tom(t.cor, 0.6)}" stroke-width="8" stroke-linecap="round"/>`];
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI + (k / 10) * Math.PI;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    s.push(k % 2 ? coracao(x, y, 22, k * 12 - 60, t.cor) : sakura(x, y, 17, k * 23, k % 4 ? "#FFFFFF" : tom(t.cor, 0.25), "#F6D36B"));
  }
  return s.join("");
}

/** Confete (casamento e nascimento). */
function confete(t: Tela, semente: string): string {
  const r = sorteador(semente);
  const cores = [t.cor, tom(t.cor, 0.4), "#F6D36B", "#9FD8F0", "#B9E4C3"];
  return Array.from({ length: 46 }, () => {
    const x = PAD + 20 + r() * (UTIL - 40);
    const y = 40 + r() * (A - 120);
    const c = cores[Math.floor(r() * cores.length)]!;
    return r() < 0.5
      ? `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="9" height="15" rx="2" fill="${c}" opacity="0.8" transform="rotate(${Math.floor(r() * 180)} ${x.toFixed(0)} ${y.toFixed(0)})"/>`
      : `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="4.5" fill="${c}" opacity="0.8"/>`;
  }).join("");
}

export async function desenharMomento(corNumero: number, m: Momento): Promise<Buffer> {
  const t = novaTela(corNumero);
  const y0 = 24;
  const ca = A - 48;
  t.svg.push(cartao(t, PAD, y0, UTIL, ca, 34));
  const festa = m.tipo === "casamento" || m.tipo === "nascimento";
  if (festa) t.svg.push(confete(t, `${m.tipo}:${m.titulo}`));

  // Os dois retratos nas pontas, ligados ao emblema por um tracejado com corações.
  const ry = y0 + 170;
  const rr = m.tipo === "nascimento" ? 82 : 96;
  const xe = PAD + 190;
  const xd = LARGURA - PAD - 190;
  const cx = LARGURA / 2;
  const cy = y0 + 160;
  for (const [x0, x1] of [[xe + rr + 18, cx - 140], [cx + 140, xd - rr - 18]] as const) {
    t.svg.push(`<path d="M${x0} ${ry} Q${(x0 + x1) / 2} ${ry - 40} ${x1} ${cy}" fill="none" stroke="${tom(t.cor, 0.35)}" stroke-width="3.5" stroke-dasharray="3 10" stroke-linecap="round"/>`,
      coracao((x0 + x1) / 2, ry - 24, 22, 0, tom(t.cor, 0.2)));
  }
  const aro = m.tipo === "casamento" ? "#E0A526" : t.cor;
  await retrato(t, m.esquerda, xe, ry, rr, aro);
  await retrato(t, m.direita, xd, ry, rr, aro);

  // O emblema.
  const R = 112;
  t.svg.push(`<circle cx="${cx}" cy="${cy}" r="${R + 22}" fill="${tom(t.cor, 0.86)}"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="#FFFFFF" stroke="${tom(t.cor, 0.45)}" stroke-width="4" stroke-dasharray="${m.tipo === "pedido" ? "10 8" : "none"}"/>`);
  if (m.tipo === "encontro") for (let k = 0; k < 8; k++) t.svg.push(sakura(cx + Math.cos((k * Math.PI) / 4) * (R + 22), cy + Math.sin((k * Math.PI) / 4) * (R + 22), 15, k * 30, k % 2 ? tom(t.cor, 0.3) : "#FFFFFF", "#F6D36B"));
  if (m.tipo === "status" || m.tipo === "pedido") for (let k = 0; k < 6; k++) t.svg.push(coracao(cx + Math.cos(-Math.PI / 2 + (k * Math.PI) / 3) * (R + 22), cy + Math.sin(-Math.PI / 2 + (k * Math.PI) / 3) * (R + 22), 26, k * 20, k % 2 ? tom(t.cor, 0.3) : t.cor));
  if (m.bebe) {
    await porIcone(t, "👶", 130, cx - 65, cy - 80);
    const p = await larguraDaPilula(m.bebe.emoji, m.bebe.raca, 19, 38);
    await pilula(t, m.bebe.emoji, m.bebe.raca, cx - p / 2, cy + 56, { tam: 19, altura: 38, fundo: "#FFFFFF" });
  } else {
    await porIcone(t, m.emoji, 150, cx - 75, cy - 75);
  }
  if (m.tipo === "casamento") t.svg.push(arco(t, cx, cy, R + 30));
  t.svg.push(brilho(cx + R + 8, cy - R + 4, 13, "#FFFFFF"), brilho(cx - R - 4, cy + R - 18, 9, tom(t.cor, 0.2), 0.8));
  // O selo em cima.
  const selo = await linhaQueCabe(m.selo, 16, 360, "#FFFFFF", 2);
  const ls = selo.w + 40;
  t.svg.push(`<rect x="${cx - ls / 2}" y="${y0 - 2}" width="${ls}" height="34" rx="17" fill="${m.tipo === "casamento" ? "#C9921E" : t.escuro}" stroke="#FFFFFF" stroke-width="3"/>`);
  t.pecas.push({ input: selo.input, left: Math.round(cx - selo.w / 2), top: Math.round(y0 + 15 - selo.h / 2) });

  // Título, linha de baixo, corações das respostas (encontro) e as pílulas.
  let y = y0 + 352;
  const ti = await linhaQueCabe(m.titulo, 38, UTIL - 120, t.escuro);
  t.pecas.push({ input: ti.input, left: Math.round(cx - ti.w / 2), top: y });
  y += ti.h + 8;
  const sub = await linhaQueCabe(m.sub, 20, UTIL - 160, t.suave);
  if (sub.w <= UTIL - 160) t.pecas.push({ input: sub.input, left: Math.round(cx - sub.w / 2), top: y });
  else await escreverParagrafo(t, m.sub, 20, t.suave, PAD + 80, y, UTIL - 160, 54);
  y += sub.h + 14;
  if (m.trocas) {
    const r = 15;
    const w = m.trocas.total * r * 2.6;
    coracoes(t, cx - w / 2, y + r, Math.min(m.trocas.feitas, m.trocas.total), m.trocas.total, r, r * 2.6);
    y += r * 2 + 12;
  }
  const larguras = await Promise.all(m.pilulas.map((p) => larguraDaPilula(p.emoji, p.texto, 18, 38, 360)));
  const total = larguras.reduce((s, l) => s + l, 0) + 10 * Math.max(0, larguras.length - 1);
  let px = cx - total / 2;
  for (const [k, p] of m.pilulas.entries()) {
    await pilula(t, p.emoji, p.texto, px, Math.min(y, y0 + ca - 54), { tam: 18, altura: 38, max: 360 });
    px += larguras[k]! + 10;
  }
  t.svg.push(sakura(PAD + 36, y0 + 36, 16, 10, tom(t.cor, 0.4), "#FFFFFF"), sakura(LARGURA - PAD - 36, y0 + ca - 36, 14, 40, tom(t.cor, 0.4), "#FFFFFF"));
  return fechar(t, A);
}
