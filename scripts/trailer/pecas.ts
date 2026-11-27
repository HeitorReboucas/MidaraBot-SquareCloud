// Peças comuns aos trailers (parte 1: telas; parte 2: cozinha): letreiros, placas, cartões, o fundo rosa com renda,
// as sakuras caindo, a legenda do topo, quadros de GIF e o laço de render (prévia em PNG ou vídeo completo).

import { mkdirSync, renameSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { A, FPS, L, abrirFfmpeg, entre, img, quadro, saida, suave, versaoLeve, type Camada, type Img } from "./motor.ts";
import { brilho, caber, sakura, texto, tom } from "../../src/ui/banner.ts";
import { pngDoEmoji } from "../../src/ui/icone.ts";

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const PASTA = path.join(RAIZ, "dados", "trailer");
export const MUSICA = path.join(RAIZ, "assets", "trailer", "musica.ogg");
mkdirSync(PASTA, { recursive: true });

export const ROSA = "#F06AA8";
export const ESCURO = "#7A2450";
export const SUAVE = "#B0487D";

// ---------------- Peças desenhadas ----------------

/** Texto com contorno branco borrado (para ler sobre o fundo). */
export async function letreiro(s: string, tam: number, cor: string, esp = 0): Promise<Img> {
  const t = await texto(s, tam, cor, esp);
  const branco = await texto(s, tam, "#FFFFFF", esp);
  const pad = 24;
  const halo = await sharp(branco.input).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).blur(7).png().toBuffer();
  const halo2 = await sharp(halo).linear([1, 1, 1, 3], [0, 0, 0, 0]).png().toBuffer();
  return img(sharp(halo2).composite([{ input: t.input, left: pad, top: pad }]).png().toBuffer());
}

/** Placa branca com ícone, título e uma linha embaixo (legenda do topo e etiquetas). */
export async function placa(emoji: string | null, titulo: string, sub: string | null, o: { tam?: number; largura?: number; cor?: string } = {}): Promise<Img> {
  const tam = o.tam ?? 46;
  const cor = o.cor ?? ROSA;
  const tt = await texto(titulo, tam, tom(cor, -0.6), 2);
  const ts = sub ? await texto(sub, Math.round(tam * 0.58), tom(cor, -0.35)) : null;
  const ic = emoji ? await pngDoEmoji(emoji, Math.round(tam * 1.45)).catch(() => null) : null;
  const lado = ic ? Math.round(tam * 1.45) : 0;
  const padX = Math.round(tam * 0.7), padY = Math.round(tam * 0.42);
  const textoL = Math.max(tt.w, ts?.w ?? 0);
  const w = Math.max(o.largura ?? 0, padX * 2 + (ic ? lado + Math.round(tam * 0.45) : 0) + textoL);
  const h = padY * 2 + Math.max(lado, tt.h + (ts ? ts.h + 2 : 0));
  const svg = `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="${Math.min(h / 2, 40)}" fill="#FFFFFF" opacity="0.96"/>
    <rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="${Math.min(h / 2, 40) - 6}" fill="none" stroke="${cor}" stroke-width="3" stroke-dasharray="10 7"/></svg>`;
  const x = padX + (ic ? lado + Math.round(tam * 0.45) : 0);
  const yt = Math.round((h - (tt.h + (ts ? ts.h + 2 : 0))) / 2);
  const camadas: sharp.OverlayOptions[] = [{ input: tt.input, left: x, top: yt }];
  if (ts) camadas.push({ input: ts.input, left: x, top: yt + tt.h + 2 });
  if (ic) camadas.push({ input: ic, left: padX, top: Math.round((h - lado) / 2) });
  return img(sharp(Buffer.from(svg)).composite(camadas).png().toBuffer());
}

/** Cartão grande: ícone em cima, nome e linhas de explicação. */
export async function cartaoGrande(emoji: string, nome: string, linhas: string[]): Promise<Img> {
  const w = 760;
  const ic = await pngDoEmoji(emoji, 150);
  const tn = await caber(nome, 64, w - 80, ESCURO, 1);
  const tl = await Promise.all(linhas.map((l) => caber(l, 32, w - 90, SUAVE)));
  const h = 60 + 150 + 20 + tn.h + 26 + tl.reduce((s, x) => s + x.h + 12, 0) + 40;
  const svg = `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="44" fill="#FFFFFF" opacity="0.95"/>
    <rect x="12" y="12" width="${w - 24}" height="${h - 24}" rx="36" fill="none" stroke="${ROSA}" stroke-width="3.5" stroke-dasharray="11 8"/>
    ${sakura(w - 60, 64, 26, 15, tom(ROSA, 0.4), "#FFFFFF")}${brilho(w - 110, 110, 10, ROSA)}</svg>`;
  const camadas: sharp.OverlayOptions[] = [{ input: ic, left: 50, top: 50 }, { input: tn.input, left: 54, top: 60 + 150 + 20 }];
  let y = 60 + 150 + 20 + tn.h + 26;
  for (const l of tl) { camadas.push({ input: l.input, left: 56, top: y }); y += l.h + 12; }
  return img(sharp(Buffer.from(svg)).composite(camadas).png().toBuffer());
}

/** A mascote do servidor (arte própria), quadrada. */
export const mascote = (lado = 380, arte = "rp_mascote") =>
  img(sharp(path.join(RAIZ, `assets/emojis/${arte}.png`)).resize(lado, lado, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(), `${arte}@${lado}`);

/** Tela inteira de uma cor (o fade do fim). */
export const telaLisa = (cor = "#FFF6FA") => img(sharp({ create: { width: L, height: A, channels: 4, background: cor } }).png().toBuffer(), `lisa${cor}`);

/** Fundo: degradê rosa, poá, renda em cima e embaixo (RGBA cru, do tamanho do quadro). */
export async function fundoRaw(): Promise<Buffer> {
  const renda = (y: number) => Array.from({ length: 50 }, (_, i) => `<circle cx="${i * 40}" cy="${y}" r="20" fill="#FFFFFF" opacity="0.9"/><circle cx="${i * 40}" cy="${y + (y ? -6 : 6)}" r="5" fill="${tom(ROSA, 0.55)}"/>`).join("");
  const svg = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg"><defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tom(ROSA, 0.84)}"/><stop offset="0.5" stop-color="${tom(ROSA, 0.93)}"/><stop offset="1" stop-color="${tom(ROSA, 0.78)}"/></linearGradient>
    <pattern id="po" width="44" height="44" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="3.4" fill="#FFFFFF" opacity="0.6"/><circle cx="30" cy="30" r="3.4" fill="#FFFFFF" opacity="0.6"/></pattern></defs>
    <rect width="${L}" height="${A}" fill="url(#g)"/><rect width="${L}" height="${A}" fill="url(#po)"/>${renda(0)}${renda(A)}</svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
}

// ---------------- Pétalas ----------------

export interface Petala { x: number; y: number; vel: number; balanco: number; fase: number; giro: number; vgiro: number; img: Img }
export async function petalas(n: number): Promise<Petala[]> {
  let semente = 7;
  const r = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
  const lista: Petala[] = [];
  for (let i = 0; i < n; i++) {
    const tam = 12 + r() * 20;
    const cor = [tom(ROSA, 0.45), tom(ROSA, 0.6), "#FFFFFF", tom(ROSA, 0.3)][i % 4]!;
    const lado = Math.ceil(tam * 2.4);
    const svg = `<svg width="${lado}" height="${lado}" xmlns="http://www.w3.org/2000/svg">${i % 5 === 4 ? brilho(lado / 2, lado / 2, tam * 0.8, "#FFFFFF") : sakura(lado / 2, lado / 2, tam, 0, cor, "#FFFFFF", 0.9)}</svg>`;
    lista.push({ x: r() * L, y: r() * (A + 200), vel: 45 + r() * 70, balanco: 20 + r() * 50, fase: r() * 6.28, giro: r() * 360, vgiro: (r() - 0.5) * 120, img: await img(Buffer.from(svg), `petala${i}`) });
  }
  return lista;
}
export const camadasDasPetalas = (ps: Petala[], t: number): Camada[] => ps.map((p) => ({
  img: p.img,
  cx: p.x + Math.sin(t * 0.9 + p.fase) * p.balanco,
  cy: ((p.y + p.vel * t) % (A + 200)) - 100,
  giro: Math.round((p.giro + p.vgiro * t) / 15) * 15,
  opac: 0.85,
}));

// ---------------- Legenda do topo ----------------

export const TOPO = 100;
/** Legenda do topo visível entre a e b (entra descendo, sai subindo). */
export function topo(c: Img, t: number, a: number, b: number): Camada | null {
  if (t < a || t > b) return null;
  const pe = entre(t, a, a + 0.45), ps = entre(t, b - 0.4, b);
  return { img: c, cx: L / 2, cy: TOPO - (1 - saida(pe)) * 40 - suave(ps) * 30, opac: pe * (1 - ps), sombra: true };
}

// ---------------- GIF ----------------

export interface Gif { quadros: Img[]; /** Quando cada quadro começa (s) e a duração total. */ inicios: number[]; total: number }
/** Os quadros de um GIF (ou uma imagem parada, como um quadro só). */
export async function quadrosDoGif(buf: Buffer, id: string): Promise<Gif> {
  const m = await sharp(buf, { animated: true }).metadata();
  const n = m.pages ?? 1;
  if (n <= 1) { const q = await img(buf, id); return { quadros: [q], inicios: [0], total: 1 }; }
  const quadros: Img[] = [];
  const inicios: number[] = [];
  let tempo = 0;
  // Atraso 0 num quadro = o mesmo do último quadro com atraso (é assim que o navegador e o Discord tocam).
  let ultimo = 100;
  for (let i = 0; i < n; i++) {
    quadros.push(await img(sharp(buf, { page: i }).png().toBuffer(), `${id}#${i}`));
    inicios.push(tempo);
    const d = m.delay?.[i] ?? 0;
    if (d > 0) ultimo = d;
    tempo += Math.max(20, d > 0 ? d : ultimo) / 1000;
  }
  return { quadros, inicios, total: tempo };
}
/** Os quadros de um desenho da cozinha: os soltos (pedidos com `soltos`), o GIF ou a imagem parada. */
export async function quadrosDoDesenho(d: { imagem: Buffer; quadros?: { png: Buffer; ms: number }[] }, id: string): Promise<Gif> {
  if (!d.quadros?.length) return quadrosDoGif(d.imagem, id);
  const quadros = await Promise.all(d.quadros.map((q, i) => img(q.png, `${id}#${i}`)));
  const inicios: number[] = [];
  let tempo = 0;
  for (const q of d.quadros) { inicios.push(tempo); tempo += q.ms / 1000; }
  return { quadros, inicios, total: tempo };
}
/** O quadro do GIF `s` segundos depois de aparecer (sem repetir: para no último, como o relógio da panela). */
export function quadroDoGif(g: Gif, s: number, repetir = false): Img {
  const tt = repetir ? ((s % g.total) + g.total) % g.total : Math.max(0, s);
  let k = 0;
  while (k + 1 < g.inicios.length && g.inicios[k + 1]! <= tt) k++;
  return g.quadros[k]!;
}

// ---------------- Render ----------------

/**
 * Prévia (`--previa 5,20`: PNGs desses segundos) ou o vídeo completo (`<nome>.mp4` e `<nome>-discord.mp4`).
 * `cena(t)` devolve as camadas do segundo t (as sakuras vão por baixo sozinhas).
 */
/** A pasta de cada atualização (`26-11 (telas e cozinha)`) e as prévias à parte: a pasta dos trailers não vira bagunça. */
export async function renderizar(nome: string, duracao: number, cena: (t: number) => Camada[], lote = "avulsos"): Promise<void> {
  const fundo = await fundoRaw();
  const ps = await petalas(18);
  const camadas = (t: number) => [...camadasDasPetalas(ps, t), ...cena(t)];
  const args = process.argv.slice(2);
  const iPrevia = args.indexOf("--previa");
  if (iPrevia >= 0) {
    for (const t of (args[iPrevia + 1] ?? "5").split(",").map(Number)) {
      const raw = await quadro(fundo, camadas(t));
      mkdirSync(path.join(PASTA, "previas"), { recursive: true });
      const arq = path.join(PASTA, "previas", `${nome}-${String(t).replace(".", "_")}.png`);
      await sharp(raw, { raw: { width: L, height: A, channels: 4 } }).png().toFile(arq);
      console.log(arq);
    }
    return;
  }
  mkdirSync(path.join(PASTA, lote), { recursive: true });
  const master = path.join(PASTA, lote, `${nome}.mp4`);
  const leve = path.join(PASTA, lote, `${nome}-discord.mp4`);
  const total = Math.round(duracao * FPS);
  const ff = abrirFfmpeg(master, duracao, MUSICA);
  const inicio = Date.now();
  for (let f = 0; f < total; f++) {
    await ff.escrever(await quadro(fundo, camadas(f / FPS)));
    if (f % 90 === 0) console.log(`quadro ${f}/${total} (${Math.round((Date.now() - inicio) / 1000)} s)`);
  }
  await ff.fechar();
  // O bot manda até ~20 MB por mensagem (testado em 27/11/2026): o HD passa de 19 MB, recomprime (continua Full HD).
  if (statSync(master).size > 19 * 1048576) {
    const menor = master.replace(/\.mp4$/, "-19mb.mp4");
    await versaoLeve(master, menor, duracao, 18.5);
    renameSync(menor, master);
  }
  console.log(`Vídeo: ${master} (${(statSync(master).size / 1048576).toFixed(1)} MB)`);
  await versaoLeve(master, leve, duracao, 9.5);
  console.log(`Até 10 MB: ${leve} (${(statSync(leve).size / 1048576).toFixed(1)} MB)`);
}
