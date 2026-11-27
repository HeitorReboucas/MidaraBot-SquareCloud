// Motor do trailer: cada quadro (1920x1080) é montado com sharp a partir de CAMADAS (imagem, centro, escala, giro,
// opacidade, sombra) e vai cru para o ffmpeg pelo stdin. Sem editor de vídeo: rodar de novo refaz tudo.

import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";

export const L = 1920;
export const A = 1080;
export const FPS = 30;

export interface Img { id: string; buf: Buffer; w: number; h: number }
export interface Camada {
  img: Img;
  /** Centro da camada no quadro. */
  cx: number;
  cy: number;
  escala?: number;
  opac?: number;
  giro?: number;
  sombra?: boolean;
  /** Camadas que mudam a cada quadro mas têm o mesmo contorno (a mesa da cozinha) dividem a sombra por este id. */
  sombraId?: string;
}

let contador = 0;
/** Embrulha um PNG (ou qualquer imagem que o sharp leia) como camada reutilizável. */
export async function img(buf: Buffer | Promise<Buffer>, id = `img${contador++}`): Promise<Img> {
  const png = await sharp(await buf).ensureAlpha().png().toBuffer();
  const m = await sharp(png).metadata();
  return { id, buf: png, w: m.width!, h: m.height! };
}

// ---------------- Curvas ----------------

export const limitar = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Progresso 0..1 de `t` entre `a` e `b`. */
export const entre = (t: number, a: number, b: number) => limitar((t - a) / (b - a));
export const suave = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
export const saida = (p: number) => 1 - Math.pow(1 - p, 3);
export const elastico = (p: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };
export const mix = (a: number, b: number, p: number) => a + (b - a) * p;

// ---------------- Transformações (com cache) ----------------

interface Pronta { buf: Buffer; w: number; h: number }
const cache = new Map<string, Pronta>();
const MAX_CACHE = 400;

async function preparar(c: Camada): Promise<{ img: Pronta; sombra: Pronta | null }> {
  const escala = c.escala ?? 1;
  const w = Math.max(2, Math.round(c.img.w * escala));
  const h = Math.max(2, Math.round(c.img.h * escala));
  const giro = Math.round((c.giro ?? 0) * 4) / 4;
  const opac = Math.round(limitar(c.opac ?? 1) * 40) / 40;
  const chave = `${c.img.id}|${w}|${h}|${giro}|${opac}`;
  let pronta = cache.get(chave);
  if (!pronta) {
    let s = sharp(c.img.buf).resize(w, h, { fit: "fill" });
    if (giro) s = sharp(await s.png().toBuffer()).rotate(giro, { background: { r: 0, g: 0, b: 0, alpha: 0 } });
    if (opac < 1) s = sharp(await s.png().toBuffer()).ensureAlpha().linear([1, 1, 1, opac], [0, 0, 0, 0]);
    const { data, info } = await s.png().toBuffer({ resolveWithObject: true });
    pronta = { buf: data, w: info.width, h: info.height };
    guardar(chave, pronta);
  }
  let sombra: Pronta | null = null;
  if (c.sombra) {
    const ch = c.sombraId ? `${c.sombraId}|${w}|${h}|${giro}|${opac}|sombra` : `${chave}|sombra`;
    sombra = cache.get(ch) ?? null;
    if (!sombra) {
      const pad = 40;
      const { data, info } = await sharp(pronta.buf)
        .ensureAlpha().linear([0, 0, 0, 0.32], [40, 10, 30, 0])
        .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .blur(18).png().toBuffer({ resolveWithObject: true });
      sombra = { buf: data, w: info.width, h: info.height };
      guardar(ch, sombra);
    }
  }
  return { img: pronta, sombra };
}

function guardar(chave: string, p: Pronta) {
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value!);
  cache.set(chave, p);
}

/** Posiciona (cortando o que sai do quadro, que o sharp não aceita). */
async function posicionar(p: Pronta, left: number, top: number): Promise<sharp.OverlayOptions | null> {
  const x0 = Math.max(0, left), y0 = Math.max(0, top);
  const x1 = Math.min(L, left + p.w), y1 = Math.min(A, top + p.h);
  if (x1 - x0 < 1 || y1 - y0 < 1) return null;
  if (x0 === left && y0 === top && x1 === left + p.w && y1 === top + p.h) return { input: p.buf, left, top };
  const input = await sharp(p.buf).extract({ left: x0 - left, top: y0 - top, width: x1 - x0, height: y1 - y0 }).png().toBuffer();
  return { input, left: x0, top: y0 };
}

export async function quadro(fundo: Buffer, camadas: readonly Camada[]): Promise<Buffer> {
  const sobre: sharp.OverlayOptions[] = [];
  for (const c of camadas) {
    if ((c.opac ?? 1) <= 0.01 || (c.escala ?? 1) <= 0.01) continue;
    const { img: p, sombra } = await preparar(c);
    const left = Math.round(c.cx - p.w / 2), top = Math.round(c.cy - p.h / 2);
    if (sombra) {
      const s = await posicionar(sombra, Math.round(c.cx - sombra.w / 2), Math.round(c.cy - sombra.h / 2 + 16));
      if (s) sobre.push(s);
    }
    const o = await posicionar(p, left, top);
    if (o) sobre.push(o);
  }
  return sharp(fundo, { raw: { width: L, height: A, channels: 4 } }).composite(sobre).raw().toBuffer();
}

// ---------------- Saída ----------------

export interface Saida { escrever(q: Buffer): Promise<void>; fechar(): Promise<void> }

/** ffmpeg lendo quadros RGBA crus; junta a música (corta na duração, entra e sai em fade). */
export function abrirFfmpeg(arquivo: string, duracao: number, musica: string | null): Saida {
  const audio = musica
    ? ["-i", musica, "-filter_complex", `[1:a]atrim=0:${duracao},asetpts=PTS-STARTPTS,afade=t=in:d=0.8,afade=t=out:st=${Math.max(0, duracao - 3)}:d=3,volume=0.9[a]`, "-map", "0:v", "-map", "[a]", "-c:a", "aac", "-b:a", "192k"]
    : [];
  const ff = spawn("ffmpeg", [
    "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${L}x${A}`, "-r", String(FPS), "-i", "-",
    ...audio,
    "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-t", String(duracao), arquivo,
  ], { stdio: ["pipe", "inherit", "inherit"] });
  const fim = new Promise<void>((ok, erro) => ff.on("close", (c) => (c === 0 ? ok() : erro(new Error(`ffmpeg saiu com ${c}`)))));
  return {
    escrever: (q) => new Promise((ok, erro) => { ff.stdin.write(q, (e) => (e ? erro(e) : ok())); }),
    fechar: async () => { ff.stdin.end(); await fim; },
  };
}

/** Versão para o Discord: mesma imagem em Full HD, com a taxa calculada para caber no limite (2 passadas). */
export async function versaoLeve(entrada: string, saida: string, duracao: number, limiteMB: number): Promise<void> {
  // Áudio enxuto e x264 no modo animação (telas desenhadas: cores lisas e contornos): sobra mais para a imagem.
  const audioK = 96;
  const videoK = Math.floor(((limiteMB * 8 * 1024 * 0.96) / duracao) - audioK);
  const rodar = (args: string[]) => new Promise<void>((ok, erro) => {
    const p = spawn("ffmpeg", args, { stdio: ["ignore", "inherit", "inherit"] });
    p.on("close", (c) => (c === 0 ? ok() : erro(new Error(`ffmpeg saiu com ${c}`))));
  });
  const base = ["-y", "-loglevel", "error", "-i", entrada, "-c:v", "libx264", "-preset", "veryslow", "-tune", "animation", "-b:v", `${videoK}k`, "-pix_fmt", "yuv420p"];
  // O log das 2 passadas vai para a pasta temporária do sistema (não suja a pasta dos trailers).
  const log = path.join(tmpdir(), `${path.basename(saida, ".mp4")}-2pass`);
  await rodar([...base, "-pass:v", "1", "-passlogfile:v", log, "-an", "-f", "mp4", process.platform === "win32" ? "NUL" : "/dev/null"]);
  await rodar([...base, "-pass:v", "2", "-passlogfile:v", log, "-c:a", "aac", "-b:a", `${audioK}k`, "-movflags", "+faststart", saida]);
}
