// O /perfil em IMAGEM (1200x675), estilo DIÁRIO SCRAPBOOK (pedido do dono, 26/11/2026: o fundo de diário do
// rascunho C com a barra de XP do rascunho A):
//   - caderno quadriculado com furos e a borda na cor pessoal;
//   - a aparência numa POLAROID com fita washi, nome e "raça ・ gênero ・ idade" embaixo, e o adesivo da raça;
//   - adesivo ondulado do NÍVEL, o título e a barra de XP;
//   - post-it ✦ atributos ✦: bolinhas cheias = atual, vazadas = até o potencial;
//   - post-it ✦ como estou ✦: vida, fome, sede, energia e higiene (vermelho abaixo de 25%) e os efeitos;
//   - etiquetas tracejadas embaixo: onde está, emprego(s) e estudos.
// Tudo na cor do cargo de cor do dono da ficha (src/sistemas/cor-pessoal.ts). Só sharp.

import { readFileSync } from "node:fs";
import sharp from "sharp";
import { brilho, caber, coracao, hex, sakura, semEmoji, texto, tom } from "./banner.ts";
import { pngDoEmoji } from "./icone.ts";

export interface LinhaDeAtributo {
  nome: string;
  emoji: string;
  atual: number;
  maximo: number;
}

export interface BarraDoCorpo {
  emoji: string;
  nome: string;
  valor: number;
  max: number;
}

export interface DadosDaImagem {
  nome: string;
  /** "Elfo ・ Mulher ・ 120 anos" (sem emoji: a fonte não desenha emoji). */
  sub: string;
  /** Caminho da aparência; null usa o emoji grande. */
  foto: string | null;
  /** Emoji da raça: o adesivo da polaroid e, sem foto, o retrato. */
  emojiSemFoto: string;
  atributos: readonly LinhaDeAtributo[];
  /** Cor do cartão: a do cargo de cor da pessoa (borda, post-its, barras e adesivos saem dela). */
  cor: number;
  nivel: { nivel: number; titulo: string; emoji: string; noNivel: number; precisa: number; maximo: boolean };
  corpo: readonly BarraDoCorpo[];
  /** Debuffs ativos (Ferido, Mal cheiroso...). Vazio = "tudo em dia". */
  efeitos: readonly { emoji: string; nome: string }[];
  /** Etiquetas de baixo (📍 onde está, 💼 emprego, 🎓 estudos). Texto sem emoji. */
  etiquetas: readonly { emoji: string; texto: string }[];
}

export const LARGURA = 1200;
export const ALTURA = 675;
const L = LARGURA;
const A = ALTURA;

type Camada = sharp.OverlayOptions;
interface Tela { svg: string[]; pecas: Camada[] }
const R = Math.round;

/** Brilho percebido de 0 (preto) a 1 (branco). */
function luz(cor: string): number {
  const n = parseInt(cor.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

async function escrever(t: Tela, s: string, tam: number, cor: string, x: number, y: number, o: { alinhar?: "esq" | "dir" | "meio"; max?: number; esp?: number } = {}) {
  const r = o.max ? await caber(s, tam, o.max, cor, o.esp ?? 0) : await texto(s, tam, cor, o.esp ?? 0);
  const left = o.alinhar === "dir" ? x - r.w : o.alinhar === "meio" ? x - r.w / 2 : x;
  t.pecas.push({ input: r.input, left: R(left), top: R(y) });
  return r;
}

async function icone(t: Tela, emoji: string, lado: number, x: number, y: number): Promise<void> {
  const b = await pngDoEmoji(emoji, lado).catch(() => null);
  if (b) t.pecas.push({ input: b, left: R(x), top: R(y) });
}

/** A aparência recortada (cobre o quadro, foco no rosto: topo). Sem foto: o emoji da raça num fundo da cor. */
async function retrato(caminho: string | null, emoji: string, cor: string, l: number, a: number): Promise<Buffer> {
  try {
    if (!caminho) throw new Error("sem foto");
    return await sharp(readFileSync(caminho)).resize(l, a, { fit: "cover", position: "top" }).png().toBuffer();
  } catch {
    const ic = await pngDoEmoji(emoji, 200).catch(() => null);
    return sharp({ create: { width: l, height: a, channels: 4, background: tom(cor, 0.75) } })
      .composite(ic ? [{ input: ic, gravity: "center" }] : []).png().toBuffer();
  }
}

/** SVG solto (fita, sombra) como camada por cima das fotos. */
const camadaSvg = (l: number, a: number, corpo: string, defs = ""): Buffer =>
  Buffer.from(`<svg width="${l}" height="${a}" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${corpo}</svg>`);

export async function desenharFicha(d: DadosDaImagem): Promise<Buffer> {
  // Cor clara demais (branco, amarelo manteiga) some no papel claro: escurece para a borda e as barras.
  const base = hex(d.cor);
  const cor = luz(base) > 0.78 ? tom(base, -0.38) : base;
  const escuro = tom(cor, -0.65);
  const suave = tom(cor, -0.42);
  const vermelho = "#C2415B";
  const t: Tela = { svg: [], pecas: [] };

  const defs = `<pattern id="grade" width="28" height="28" patternUnits="userSpaceOnUse"><rect width="28" height="28" fill="#FFFBF5"/><path d="M28 0 V28 M0 28 H28" stroke="${tom(cor, 0.7)}" stroke-width="1.2"/></pattern>
    <filter id="sombra" x="-10%" y="-10%" width="130%" height="130%"><feDropShadow dx="4" dy="8" stdDeviation="6" flood-color="#000" flood-opacity="0.18"/></filter>
    <linearGradient id="xp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${tom(cor, 0.15)}"/><stop offset="1" stop-color="${cor}"/></linearGradient>`;
  const furos = Array.from({ length: 11 }, (_, i) => `<circle cx="34" cy="${50 + i * 58}" r="9" fill="${tom(cor, 0.5)}"/>`).join("");
  const fundo = `<rect width="${L}" height="${A}" fill="url(#grade)"/><rect width="${L}" height="${A}" fill="none" stroke="${cor}" stroke-width="16"/>${furos}`;

  // ---- Polaroid ----
  const PX = 90, PY = 56, PL = 360, PA = 470, GIRO = -4;
  t.svg.push(`<g transform="rotate(${GIRO} ${PX + PL / 2} ${PY + PA / 2})" filter="url(#sombra)"><rect x="${PX}" y="${PY}" width="${PL}" height="${PA}" rx="6" fill="#FFFFFF"/></g>`);
  const foto = await sharp(await retrato(d.foto, d.emojiSemFoto, cor, 320, 360)).rotate(GIRO, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  t.pecas.push({ input: foto, left: PX + 6, top: PY + 8 });
  const washi = `<pattern id="w" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="16" height="16" fill="${tom(cor, 0.45)}"/><rect width="7" height="16" fill="${tom(cor, 0.7)}"/></pattern>`;
  t.pecas.push({ input: camadaSvg(200, 60, `<g transform="rotate(8 100 30)"><path d="M18 14 L182 14 L178 22 L184 30 L178 38 L182 46 L18 46 L22 38 L16 30 L22 22 Z" fill="url(#w)" opacity="0.88"/></g>`, washi), left: PX + 80, top: PY - 30 });
  await escrever(t, semEmoji(d.nome), 30, escuro, PX + PL / 2 - 8, PY + PA - 84, { alinhar: "meio", max: PL - 50 });
  await escrever(t, d.sub, 17, suave, PX + PL / 2 - 10, PY + PA - 44, { alinhar: "meio", max: PL - 50 });
  t.svg.push(coracao(PX + 10, PY + 420, 40, -15, tom(cor, 0.2)), brilho(PX + PL + 20, PY + 90, 14, cor));
  t.pecas.push({ input: camadaSvg(80, 80, sakura(40, 40, 26, 20, cor, "#FFFFFF")), left: PX + PL - 50, top: PY + PA - 50 });
  await icone(t, d.emojiSemFoto, 64, PX + PL - 50, PY + 10);

  // ---- Nível, título e XP ----
  const sx = 560, sy = 120;
  const onda = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; const r = i % 2 ? 62 : 70; return `${sx + Math.cos(a) * r},${sy + Math.sin(a) * r}`; }).join(" ");
  t.svg.push(`<polygon points="${onda}" fill="${cor}" filter="url(#sombra)"/><circle cx="${sx}" cy="${sy}" r="52" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="5 5"/>`);
  await escrever(t, "NÍVEL", 14, "#FFFFFF", sx, sy - 36, { alinhar: "meio", esp: 2 });
  await escrever(t, String(d.nivel.nivel), d.nivel.nivel >= 10 ? 44 : 50, "#FFFFFF", sx, sy - 18, { alinhar: "meio" });
  const tx = 650, fimX = 1150;
  await escrever(t, "♡ meu diário ♡", 18, suave, tx, 62, { esp: 2 });
  await icone(t, d.nivel.emoji, 36, tx, 92);
  await escrever(t, d.nivel.titulo, 30, escuro, tx + 44, 92, { max: fimX - tx - 44 });
  const fr = d.nivel.maximo ? 1 : Math.max(0, Math.min(1, d.nivel.noNivel / Math.max(1, d.nivel.precisa)));
  const bl = fimX - tx, by = 150;
  t.svg.push(`<rect x="${tx}" y="${by}" width="${bl}" height="26" rx="13" fill="#FFFFFF" stroke="${tom(cor, 0.45)}" stroke-width="2.5"/>`,
    `<rect x="${tx + 4}" y="${by + 4}" width="${Math.max(18, (bl - 8) * fr)}" height="18" rx="9" fill="url(#xp)"/>`,
    `<rect x="${tx + 10}" y="${by + 7}" width="${Math.max(0, (bl - 8) * fr - 14)}" height="4" rx="2" fill="#FFFFFF" opacity="0.5"/>`);
  const legendaXp = d.nivel.maximo ? "Nível máximo!" : `XP ${d.nivel.noNivel.toLocaleString("pt-BR")} / ${d.nivel.precisa.toLocaleString("pt-BR")}`;
  await escrever(t, legendaXp, 15, escuro, fimX, by + 30, { alinhar: "dir" });

  // ---- Post-it: atributos ----
  const nx = 500, ny = 222, nl = 330, na = 330;
  t.svg.push(`<g transform="rotate(2 ${nx + nl / 2} ${ny + na / 2})" filter="url(#sombra)"><rect x="${nx}" y="${ny}" width="${nl}" height="${na}" rx="6" fill="${tom(cor, 0.82)}"/><rect x="${nx}" y="${ny}" width="${nl}" height="40" rx="6" fill="${tom(cor, 0.65)}"/></g>`);
  await escrever(t, "✦ atributos ✦", 20, escuro, nx + nl / 2, ny + 10, { alinhar: "meio" });
  const passoAt = Math.min(66, Math.floor((na - 64) / Math.max(1, d.atributos.length)));
  // Bolinhas: cabem até 14 com passo 17; potencial maior aperta o passo.
  const maiorMax = Math.max(1, ...d.atributos.map((a) => a.maximo));
  const passoBola = Math.min(17, Math.floor((nl - 92) / maiorMax));
  const raio = Math.min(7, Math.floor(passoBola / 2) - 1);
  for (const [i, at] of d.atributos.entries()) {
    const y = ny + 58 + i * passoAt;
    await icone(t, at.emoji, 36, nx + 18, y);
    await escrever(t, at.nome, 19, escuro, nx + 62, y);
    for (let k = 0; k < at.maximo; k++) {
      const x = nx + 70 + k * passoBola, yy = y + 38;
      const cheia = k < at.atual;
      t.svg.push(`<circle cx="${x}" cy="${yy}" r="${raio}" fill="${cheia ? cor : "#FFFFFF"}" stroke="${cheia ? tom(cor, -0.25) : tom(cor, 0.35)}" stroke-width="2"/>`);
    }
    await escrever(t, `${at.atual}/${at.maximo}`, 18, escuro, nx + nl - 18, y + 2, { alinhar: "dir" });
  }

  // ---- Post-it: como estou ----
  const kx = 860, ky = 222, kl = 290, ka = 330;
  const tinta = "#5E4A1A";
  t.svg.push(`<g transform="rotate(-2 ${kx + kl / 2} ${ky + ka / 2})" filter="url(#sombra)"><rect x="${kx}" y="${ky}" width="${kl}" height="${ka}" rx="6" fill="#FFF6C9"/></g>`);
  t.pecas.push({ input: camadaSvg(120, 40, `<rect x="6" y="8" width="108" height="24" fill="${tom(cor, 0.5)}" opacity="0.8" transform="rotate(-6 60 20)"/>`), left: kx + 85, top: ky - 18 });
  await escrever(t, "✦ como estou ✦", 20, "#7A6420", kx + kl / 2, ky + 18, { alinhar: "meio" });
  // Visita sem o Dote Observador: o corpo é da pessoa (o post-it fica fechado).
  if (!d.corpo.length) {
    await icone(t, "🔒", 64, kx + kl / 2 - 32, ky + 100);
    await escrever(t, "só quem é dono(a)", 17, tinta, kx + kl / 2, ky + 182, { alinhar: "meio" });
    await escrever(t, "vê como está ♡", 17, tinta, kx + kl / 2, ky + 206, { alinhar: "meio" });
    await escrever(t, "(o Dote Observador repara)", 13, "#7A6420", kx + kl / 2, ky + 244, { alinhar: "meio" });
  }
  for (const [i, c] of d.corpo.entries()) {
    const y = ky + 58 + i * 44;
    const f = c.max > 0 ? Math.max(0, Math.min(1, c.valor / c.max)) : 0;
    await icone(t, c.emoji, 28, kx + 16, y);
    await escrever(t, c.nome, 16, tinta, kx + 52, y + 4);
    t.svg.push(`<rect x="${kx + 138}" y="${y + 8}" width="92" height="14" rx="7" fill="#FFFFFF" stroke="#E8D79A" stroke-width="2"/>`,
      `<rect x="${kx + 138}" y="${y + 8}" width="${Math.max(f > 0 ? 14 : 0, 92 * f)}" height="14" rx="7" fill="${f < 0.25 ? vermelho : cor}"/>`);
    await escrever(t, String(Math.floor(c.valor)), 15, f < 0.25 ? vermelho : tinta, kx + kl - 14, y + 5, { alinhar: "dir" });
  }
  const ye = ky + 58 + d.corpo.length * 44 + 4;
  if (d.corpo.length) t.svg.push(`<line x1="${kx + 18}" y1="${ye - 4}" x2="${kx + kl - 18}" y2="${ye - 4}" stroke="#E8D79A" stroke-width="2" stroke-dasharray="5 5"/>`);
  if (!d.corpo.length) {
    // (fechado: sem barras nem efeitos)
  } else if (d.efeitos.length) {
    let ex = kx + 16;
    const mostrados = d.efeitos.slice(0, 2);
    const largura = (kl - 32 - (mostrados.length - 1) * 6) / mostrados.length;
    for (const ef of mostrados) {
      await icone(t, ef.emoji, 22, ex, ye + 6);
      await escrever(t, ef.nome, 14, vermelho, ex + 26, ye + 9, { max: largura - 30 });
      ex += largura + 6;
    }
    if (d.efeitos.length > mostrados.length) await escrever(t, `+${d.efeitos.length - mostrados.length}`, 13, vermelho, kx + kl - 14, ye + 28, { alinhar: "dir" });
  } else {
    await escrever(t, "tudo em dia ♡", 15, "#7A6420", kx + kl / 2, ye + 9, { alinhar: "meio" });
  }

  // ---- Etiquetas de baixo ----
  const ry = 590, fimEt = 1160;
  const etq = d.etiquetas.slice(0, 3);
  if (etq.length) {
    const gap = 12;
    // Cada etiqueta do tamanho do texto; se não couberem todas, as curtas ficam inteiras e as longas
    // dividem o que sobra (e só elas encolhem a letra).
    const naturais = await Promise.all(etq.map(async (e) => (await texto(e.texto, 17, escuro)).w + 62));
    const larguras = naturais.slice();
    let livre = fimEt - 500 - gap * (etq.length - 1);
    const ordem = naturais.map((w, i) => ({ w, i })).sort((a, b) => a.w - b.w);
    for (const [n, { w, i }] of ordem.entries()) {
      const parte = livre / (ordem.length - n);
      larguras[i] = Math.min(w, parte);
      livre -= larguras[i]!;
    }
    const medidas = await Promise.all(etq.map((e, i) => caber(e.texto, 17, larguras[i]! - 62, escuro)));
    let x = 500;
    for (const [i, e] of etq.entries()) {
      const r = medidas[i]!;
      const l = larguras[i]!;
      t.svg.push(`<rect x="${x}" y="${ry}" width="${l}" height="44" rx="22" fill="#FFFFFF" stroke="${cor}" stroke-width="3" stroke-dasharray="7 5"/>`);
      await icone(t, e.emoji, 26, x + 14, ry + 9);
      t.pecas.push({ input: r.input, left: R(x + 46), top: R(ry + 22 - r.h / 2) });
      x += l + gap;
    }
  }

  const svg = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${fundo}${t.svg.join("")}</svg>`;
  return sharp(Buffer.from(svg)).composite(t.pecas).png().toBuffer();
}
