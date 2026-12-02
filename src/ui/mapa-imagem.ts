// MAPA DO CANAL em imagem (pedido do dono, 29/11/2026; PROTÓTIPO). Deitado, 1200 de largura, no kit dos painéis.
// Camadas: o chão pintado do canal + os objetos do catálogo (em ordem de linha: o de baixo passa na frente) formam a cena de
// DIA; a hora tinge a cena inteira com o mesmo `tingir` da janela da viagem e, ao anoitecer, as luzes dos objetos abrem poças
// com a cor de dia por baixo (máscara radial). Por cima: a grade fraca, as coordenadas na borda e os tokens dos personagens
// (aparência da ficha num círculo com o aro da cor pessoal). Sem a arte do chão ou de um objeto, um desenho de código entra.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { sorteador, tom } from "./banner.ts";
import { escrever, icone, linhaQueCabe, recorte, type Peca, type Tela } from "./celular-kit.ts";
import { tingir, type PeriodoDoDia } from "./janela-imagem.ts";
import { PAD, cabecalho, fechar, novaTela } from "./painel-kit.ts";
import { COLUNAS, LINHAS, casasDo, objetoDe, objetosDo, quebrou, nomeDaCasa, type CasaDoMapa, type MapaDoCanal } from "../data/mapas.ts";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const PASTA_DOS_MAPAS = path.join(RAIZ, "assets", "mapas");

/** Lado da casa na imagem final. */
export const CASA = 54;
const LARGURA_DO_MAPA = COLUNAS * CASA;
const ALTURA_DO_MAPA = LINHAS * CASA;
/** Espaço das coordenadas (letras em cima, números à esquerda). */
const MARGEM = 34;

export interface TokenNoMapa {
  col: number;
  lin: number;
  nome: string;
  /** A aparência da ficha (caminho), ou null (o emoji entra). */
  foto: string | null;
  /** Cor pessoal (#RRGGBB) para o aro. */
  cor: string;
  /** Na luta: a vida (0 a 1), numa barrinha em cima do token. */
  vida?: number;
  /** Na luta: os selos das condições (ícones rp:cond_..., até 3, na volta do token). */
  selos?: readonly string[];
  /** Na luta: é a vez dele (aro dourado). */
  vez?: boolean;
  /** Na luta: saiu (caiu ou se rendeu): o token fica apagado. */
  fora?: boolean;
}

export interface VistaDoMapa {
  mapa: MapaDoCanal;
  cidade: string;
  periodo: PeriodoDoDia;
  /** "21:40". */
  hora: string;
  corNumero: number;
  /** Casas ("C7") com o objeto quebrado. */
  quebrados?: readonly string[];
  tokens?: readonly TokenNoMapa[];
  /** Pinta o tipo de cada casa (bloqueia, água, difícil, cobertura): a visão da luta. */
  tatico?: boolean;
  /** Troca o cabeçalho (a luta: "Rodada 3 ・ vez da Akemi"). */
  titulo?: { emoji: string; texto: string; sub: string; chips: readonly { emoji: string | null; texto: string }[] };
  /** Desenha mais coisa embaixo do mapa (os cartões da luta); recebe o y e devolve o novo. */
  embaixo?: (t: Tela, y: number) => Promise<number>;
  /** Sem a legenda das cores da visão da luta (quem desenha embaixo põe a sua). */
  semLegenda?: boolean;
}

// ---------------- Cena de dia ----------------

async function chao(m: MapaDoCanal): Promise<Buffer> {
  const arquivo = path.join(PASTA_DOS_MAPAS, m.canal, "chao.webp");
  if (existsSync(arquivo)) return sharp(arquivo).resize(LARGURA_DO_MAPA, ALTURA_DO_MAPA, { fit: "cover" }).ensureAlpha().png().toBuffer();
  // Sem a arte: grama lisa, com o que a planta diz que é fixo.
  const cor: Record<string, string> = { bloqueia: "#9CC59A", agua: "#9FD3E6", dificil: "#EBDDB0", livre: "#CFE8C2" };
  const r = casasDo(m).map((c) => `<rect x="${c.col * CASA}" y="${c.lin * CASA}" width="${CASA}" height="${CASA}" fill="${cor[c.terreno]}"/>`);
  return sharp(Buffer.from(`<svg width="${LARGURA_DO_MAPA}" height="${ALTURA_DO_MAPA}" xmlns="http://www.w3.org/2000/svg">${r.join("")}</svg>`)).png().toBuffer();
}

/** As duas cenas do canal no tamanho do mapa (rgb cru) e, para cada pixel que MUDA entre elas, o objeto mais perto (índice
 *  na lista dos destrutíveis; -1 = não muda). O Codex edita só em volta dos objetos (o resto sai idêntico), então quebrar um
 *  objeto = trazer da versão quebrada os pixels que são dele (o banco com as tábuas caídas, sem levar a lixeira do lado). */
interface CenasPintadas { quebrada: Buffer; dono: Int16Array; objetos: string[] }
const CENAS = new Map<string, CenasPintadas | null>();
async function cenasPintadas(m: MapaDoCanal): Promise<CenasPintadas | null> {
  if (CENAS.has(m.canal)) return CENAS.get(m.canal)!;
  const inteira = path.join(PASTA_DOS_MAPAS, m.canal, "chao.webp");
  const arquivo = path.join(PASTA_DOS_MAPAS, m.canal, "chao_quebrado.webp");
  let r: CenasPintadas | null = null;
  if (existsSync(inteira) && existsSync(arquivo)) {
    const W = LARGURA_DO_MAPA, H = ALTURA_DO_MAPA;
    const ler = (f: string) => sharp(f).resize(W, H, { fit: "cover" }).removeAlpha().raw().toBuffer();
    const [a, quebrada] = await Promise.all([ler(inteira), ler(arquivo)]);
    const alvos = objetosDo(m).filter((o) => objetoDe(o.chave).vida !== undefined);
    const dono = new Int16Array(W * H).fill(-1);
    for (let i = 0; i < W * H; i++) {
      const d = Math.abs(a[i * 3]! - quebrada[i * 3]!) + Math.abs(a[i * 3 + 1]! - quebrada[i * 3 + 1]!) + Math.abs(a[i * 3 + 2]! - quebrada[i * 3 + 2]!);
      if (d < 18) continue;
      const x = (i % W) / CASA, y = Math.floor(i / W) / CASA;
      let melhor = -1, menor = Infinity;
      alvos.forEach((o, k) => {
        for (const c of o.casas) {
          const dist = (x - c.col - 0.5) ** 2 + (y - c.lin - 0.5) ** 2;
          if (dist < menor) { menor = dist; melhor = k; }
        }
      });
      // Longe de todo objeto (mais de 3 casas): ruído da edição, fica a cena de sempre.
      if (menor <= 9) dono[i] = melhor;
    }
    r = { quebrada, dono, objetos: alvos.map((o) => o.nome) };
  }
  CENAS.set(m.canal, r);
  return r;
}

/** Cena PINTADA (`pintado`): os pixels dos objetos quebrados vêm da `chao_quebrado.webp`, com a borda amaciada. */
async function remendosQuebrados(m: MapaDoCanal, quebrados: ReadonlySet<string>): Promise<Peca[]> {
  const c = await cenasPintadas(m);
  if (!c) return [];
  const ligados = new Set(c.objetos.flatMap((nome, k) => (quebrados.has(nome) ? [k] : [])));
  if (!ligados.size) return [];
  const W = LARGURA_DO_MAPA, H = ALTURA_DO_MAPA;
  const marca = Buffer.alloc(W * H);
  for (let i = 0; i < W * H; i++) if (ligados.has(c.dono[i]!)) marca[i] = 255;
  // Fecha os buraquinhos (pixel que quase não mudou no meio do objeto) e amacia a borda.
  const um = { raw: { width: W, height: H, channels: 1 as const } };
  const cheia = await sharp(await sharp(marca, um).blur(2).toColourspace("b-w").raw().toBuffer(), um).threshold(40).toColourspace("b-w").raw().toBuffer();
  const mascara = await sharp(cheia, um).blur(1).toColourspace("b-w").raw().toBuffer();
  const px = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    px[i * 4] = c.quebrada[i * 3]!; px[i * 4 + 1] = c.quebrada[i * 3 + 1]!; px[i * 4 + 2] = c.quebrada[i * 3 + 2]!; px[i * 4 + 3] = mascara[i]!;
  }
  return [{ input: await sharp(px, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer(), left: 0, top: 0 }];
}

/** Onde o objeto da casa fica desenhado (a base perto do pé da casa, com um tremido fixo pela posição). */
function pePorCasa(c: CasaDoMapa): { cx: number; base: number; escala: number } {
  const r = sorteador(`obj:${c.col}:${c.lin}`);
  return { cx: (c.col + 0.5) * CASA + (r() - 0.5) * CASA * 0.14, base: (c.lin + 0.92) * CASA + (r() - 0.5) * CASA * 0.08, escala: 0.95 + r() * 0.1 };
}

async function objetos(m: MapaDoCanal, quebrados: ReadonlySet<string>): Promise<Peca[]> {
  const pecas: Peca[] = [];
  for (const c of casasDo(m).filter((c) => c.objeto)) {
    const o = objetoDe(c.objeto!);
    const quebrou = "vida" in o && quebrados.has(nomeDaCasa(c.col, c.lin));
    const p = pePorCasa(c);
    // Mapa ainda sem a cena pintada: um bloco no lugar do objeto (a figurinha colada o dono recusou, 29/11/2026).
    const a = Math.round(o.altura * CASA * 0.8), l = Math.round((o.largura ?? 1) * CASA * 0.7);
    const img = await sharp(Buffer.from(`<svg width="${l}" height="${a}" xmlns="http://www.w3.org/2000/svg"><rect width="${l}" height="${a}" rx="8" fill="${quebrou ? "#B9A99A" : "#E7C9A0"}" stroke="#6E5A48" stroke-width="3"/></svg>`)).png().toBuffer();
    const { width: w, height: h } = (await sharp(img).metadata()) as { width: number; height: number };
    const left = Math.round(p.cx - w / 2), top = Math.round(p.base - h);
    // O que passa da borda do mapa é cortado (o sharp recusa peça fora da imagem).
    const x0 = Math.max(0, -left), y0 = Math.max(0, -top);
    const wv = Math.min(w - x0, LARGURA_DO_MAPA - left - x0), hv = Math.min(h - y0, ALTURA_DO_MAPA - top - y0);
    if (wv <= 0 || hv <= 0) continue;
    const corte = x0 || y0 || wv < w || hv < h ? await sharp(img).extract({ left: x0, top: y0, width: wv, height: hv }).png().toBuffer() : img;
    pecas.push({ input: corte, left: left + x0, top: top + y0 });
  }
  return pecas;
}

// ---------------- Luz ----------------

interface Luz { x: number; y: number; raio: number; cor: string; topo: { x: number; y: number } }

function luzesDo(m: MapaDoCanal, quebrados: ReadonlySet<string>): Luz[] {
  const luzes: Luz[] = [];
  for (const g of objetosDo(m)) {
    const o = objetoDe(g.chave);
    const luz = o.luz;
    if (!luz || (o.vida !== undefined && quebrou(g, quebrados))) continue;
    const c = g.casas[0]!;
    // Na cena pintada, o ponto marcado na arte (1600 de largura → a do mapa), numa das casas do objeto.
    const marcada = g.casas.map((k) => m.luzes?.[nomeDaCasa(k.col, k.lin)]).find(Boolean);
    if (marcada) {
      const k = LARGURA_DO_MAPA / 1600;
      luzes.push({ x: marcada.pe[0] * k, y: marcada.pe[1] * k - CASA * 0.1, raio: luz.raio * CASA, cor: luz.cor, topo: { x: marcada.cabeca[0] * k, y: marcada.cabeca[1] * k } });
      continue;
    }
    const p = pePorCasa(c);
    // A poça no chão, um pouco à frente da base; o brilho na lâmpada (o alto do desenho).
    luzes.push({ x: p.cx, y: p.base - CASA * 0.1, raio: luz.raio * CASA, cor: luz.cor, topo: { x: p.cx, y: p.base - o.altura * CASA * p.escala * 0.86 } });
  }
  return luzes;
}

/** Contornos do LADO DE FORA de um interior (pedido do dono, 01/12/2026: a grade de casas deixava cantos de dia), em pixels
 *  da arte (1600 × 960): `assets/mapas/<canal>/fora.json` = `{ "poligonos": [[[x, y], ...], ...] }` (calçada, jardim, rua e o
 *  que se vê pelas janelas). Um arquivo por mapa: quem marca não mexe em mapas.ts. */
export interface ForaDoMapa { poligonos: [number, number][][] }
const FORAS = new Map<string, ForaDoMapa | null>();
export function foraDo(canal: string): ForaDoMapa | null {
  if (process.env.MIDARA_MAPA_SEM_CONTORNO) return null; // só para desenhar o "antes" (a grade de casas) nas prévias
  if (!FORAS.has(canal)) {
    const arquivo = path.join(PASTA_DOS_MAPAS, canal, "fora.json");
    FORAS.set(canal, existsSync(arquivo) ? (JSON.parse(readFileSync(arquivo, "utf8")) as ForaDoMapa) : null);
  }
  return FORAS.get(canal)!;
}

/** A cena na hora: de dia como é; à tarde e à noite tingida, com as poças de luz devolvendo a cor (morna) por baixo. */
/** Num interior: a cena da noite só no lado de fora (os contornos de `fora.json`, ou as casas de `fora`), com a borda
 *  esfumada; o salão fica como de dia. Interior sem nenhum dos dois não muda com a hora. */
async function naHoraDoMapa(cena: Buffer, periodo: PeriodoDoDia, luzes: readonly Luz[], m: MapaDoCanal): Promise<Buffer> {
  if (!m.interior) return naHora(cena, periodo, luzes);
  const contornos = foraDo(m.canal);
  if (periodo === "dia" || (!m.fora && !contornos)) return cena;
  const W = LARGURA_DO_MAPA, H = ALTURA_DO_MAPA;
  const k = W / 1600;
  const r = contornos
    ? contornos.poligonos.map((p) => `<polygon points="${p.map(([x, y]) => `${(x * k).toFixed(1)},${(y * k).toFixed(1)}`).join(" ")}" fill="#fff"/>`).join("")
    : m.fora!.flatMap((l, lin) => [...l].map((c, col) => (c === "x" ? `<rect x="${col * CASA}" y="${lin * CASA}" width="${CASA}" height="${CASA}" fill="#fff"/>` : ""))).join("");
  const mascara = await sharp(Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" fill="#000"/>${r}</svg>`))
    .extractChannel(0).blur(contornos ? 2.5 : CASA * 0.18).toColourspace("b-w").raw().toBuffer();
  const noite = await sharp(await naHora(cena, periodo, luzes)).ensureAlpha().raw().toBuffer();
  for (let i = 0; i < W * H; i++) noite[i * 4 + 3] = mascara[i]!;
  return sharp(cena).composite([{ input: await sharp(noite, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer() }]).png().toBuffer();
}

async function naHora(cena: Buffer, periodo: PeriodoDoDia, luzes: readonly Luz[]): Promise<Buffer> {
  if (periodo === "dia") return cena;
  const escura = await tingir(cena, periodo);
  if (!luzes.length) return escura;
  const forca = periodo === "noite" ? 1 : 0.45;
  const W = LARGURA_DO_MAPA, H = ALTURA_DO_MAPA;
  const grad = (id: string, cor: string, a: number) =>
    `<radialGradient id="${id}"><stop offset="0" stop-color="${cor}" stop-opacity="${a}"/><stop offset="0.55" stop-color="${cor}" stop-opacity="${a * 0.55}"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></radialGradient>`;
  // Máscara: onde a luz bate (branco), a cena morna aparece.
  const mascara = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs>${grad("m", "#FFFFFF", 0.95 * forca)}</defs>` +
    luzes.map((l) => `<ellipse cx="${l.x}" cy="${l.y}" rx="${l.raio}" ry="${l.raio * 0.78}" fill="url(#m)"/>`).join("") + `</svg>`;
  // Duas passadas: o sharp só guarda o último composite da cadeia.
  const quente = await sharp(cena).modulate({ brightness: 0.96 })
    .composite([{ input: { create: { width: W, height: H, channels: 4, background: "#FFE9C7" } }, blend: "multiply" }]).png().toBuffer();
  const morna = await sharp(quente).composite([{ input: Buffer.from(mascara), blend: "dest-in" }]).png().toBuffer();
  // A cor da luz por cima (tela) e o brilho das lâmpadas.
  const cores = luzes.map((l, i) => grad(`c${i}`, l.cor, 0.3 * forca) + grad(`t${i}`, "#FFFDF2", 0.95 * forca)).join("");
  const brilhos = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs>${cores}</defs>` +
    luzes.map((l, i) => `<ellipse cx="${l.x}" cy="${l.y}" rx="${l.raio}" ry="${l.raio * 0.78}" fill="url(#c${i})"/>` +
      `<circle cx="${l.topo.x}" cy="${l.topo.y}" r="${CASA * 0.42}" fill="url(#t${i})"/>`).join("") + `</svg>`;
  return sharp(escura).composite([{ input: morna }, { input: Buffer.from(brilhos), blend: "screen" }]).png().toBuffer();
}

// ---------------- Grade, tipos e tokens ----------------

type TipoNaLuta = "bloqueia" | "agua" | "dificil";
const COR_NA_LUTA: Record<TipoNaLuta, string> = { bloqueia: "#C2415B", agua: "#3E86D6", dificil: "#E0A23B" };

/** O tipo de cada casa na luta (objeto quebrado vira entulho: difícil; objeto de pé fica de fora, ganha o aro). */
function tipoNaLuta(c: CasaDoMapa, quebrados: ReadonlySet<string>): TipoNaLuta | "objeto" | null {
  if (c.objeto) return quebrados.has(nomeDaCasa(c.col, c.lin)) ? "dificil" : "objeto";
  return c.terreno === "livre" ? null : c.terreno;
}

/** As casas de um tipo viram UMA mancha de bordas arredondadas (borra e corta de novo: os quadrados se fundem e os cantos
 *  amolecem), para a visão da luta não ser um tabuleiro de quadrados por cima da pintura. */
async function mancha(casas: readonly CasaDoMapa[], tipo: TipoNaLuta): Promise<Buffer | null> {
  if (!casas.length) return null;
  const W = LARGURA_DO_MAPA, H = ALTURA_DO_MAPA;
  // Um pouco para dentro: a mancha não invade a casa vizinha depois de amolecer.
  const r = casas.map((c) => `<rect x="${c.col * CASA + 3}" y="${c.lin * CASA + 3}" width="${CASA - 6}" height="${CASA - 6}" fill="#fff"/>`).join("");
  // Um passo por operação: o sharp guarda só o último blur da cadeia.
  const um = { raw: { width: W, height: H, channels: 1 as const } };
  const borrada = await sharp(Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" fill="#000"/>${r}</svg>`))
    .extractChannel(0).blur(CASA * 0.2).toColourspace("b-w").raw().toBuffer();
  const cortada = await sharp(borrada, um).threshold(118).toColourspace("b-w").raw().toBuffer();
  const forma = await sharp(cortada, um).blur(1.1).toColourspace("b-w").raw().toBuffer();
  const contorno = await sharp(forma, um).blur(2.2).toColourspace("b-w").raw().toBuffer();
  // Preenchimento leve e a borda mais forte (onde a forma borrada difere da forma).
  const cor = COR_NA_LUTA[tipo];
  const n = parseInt(cor.slice(1), 16);
  const px = Buffer.alloc(W * H * 4);
  const listra = tipo === "bloqueia";
  for (let i = 0; i < W * H; i++) {
    const f = forma[i]! / 255;
    if (!f) continue;
    const borda = Math.min(1, Math.abs(forma[i]! - contorno[i]!) / 60);
    const x = i % W, y = (i / W) | 0;
    const corpo = listra ? ((x + y) % 14 < 5 ? 0.5 : 0.12) : tipo === "dificil" ? 0.42 : 0.3;
    px[i * 4] = n >> 16; px[i * 4 + 1] = (n >> 8) & 255; px[i * 4 + 2] = n & 255;
    px[i * 4 + 3] = Math.round(255 * f * Math.max(corpo, borda * 0.9));
  }
  return sharp(px, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
}

async function manchasDaLuta(m: MapaDoCanal, quebrados: ReadonlySet<string>): Promise<Peca[]> {
  const casas = casasDo(m);
  const pecas: Peca[] = [];
  for (const tipo of ["agua", "dificil", "bloqueia"] as const) {
    const img = await mancha(casas.filter((c) => tipoNaLuta(c, quebrados) === tipo), tipo);
    if (img) pecas.push({ input: img, left: 0, top: 0 });
  }
  return pecas;
}

function grade(m: MapaDoCanal, periodo: PeriodoDoDia, tatico: boolean, quebrados: ReadonlySet<string>): string {
  const W = LARGURA_DO_MAPA, H = ALTURA_DO_MAPA;
  const partes: string[] = [];
  if (tatico) {
    // O objeto de pé: um aro em volta da base (laranja quebra, vermelho é fixo).
    for (const g of objetosDo(m)) {
      if (quebrou(g, quebrados)) continue;
      const o = objetoDe(g.chave);
      const c0 = Math.min(...g.casas.map((c) => c.col)), c1 = Math.max(...g.casas.map((c) => c.col)) + 1;
      const l0 = Math.min(...g.casas.map((c) => c.lin)), l1 = Math.max(...g.casas.map((c) => c.lin)) + 1;
      const cor = o.vida !== undefined ? "#F08A3C" : "#C2415B";
      if (g.casas.length === 1) {
        partes.push(`<ellipse cx="${(c0 + 0.5) * CASA}" cy="${(l0 + 0.78) * CASA}" rx="${CASA * 0.44}" ry="${CASA * 0.2}" fill="none" stroke="${cor}" stroke-width="3.5"/>`);
      } else {
        // Objeto de várias casas: um contorno arredondado em volta de todas elas.
        partes.push(`<rect x="${c0 * CASA + 4}" y="${l0 * CASA + 4}" width="${(c1 - c0) * CASA - 8}" height="${(l1 - l0) * CASA - 8}" rx="${CASA * 0.35}" fill="none" stroke="${cor}" stroke-width="3.5" stroke-dasharray="10 6"/>`);
      }
    }
  }
  const linha = periodo === "noite" ? 0.12 : 0.2;
  for (let c = 1; c < COLUNAS; c++) partes.push(`<line x1="${c * CASA}" y1="0" x2="${c * CASA}" y2="${H}" stroke="#FFFFFF" stroke-opacity="${tatico ? 0.45 : linha}" stroke-width="1.2"/>`);
  for (let l = 1; l < LINHAS; l++) partes.push(`<line x1="0" y1="${l * CASA}" x2="${W}" y2="${l * CASA}" stroke="#FFFFFF" stroke-opacity="${tatico ? 0.45 : linha}" stroke-width="1.2"/>`);
  return `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${partes.join("")}</svg>`;
}

async function token(tk: TokenNoMapa): Promise<{ pecas: Peca[]; svg: string }> {
  const raio = Math.round(CASA * 0.42);
  const cx = (tk.col + 0.5) * CASA, cy = (tk.lin + 0.46) * CASA;
  const svg = `<ellipse cx="${cx}" cy="${cy + raio + 1}" rx="${raio * 0.85}" ry="${raio * 0.28}" fill="#000000" opacity="0.28"/>` +
    (tk.vez ? `<circle cx="${cx}" cy="${cy}" r="${raio + 8}" fill="none" stroke="#F2B33D" stroke-width="4"/>` : "") +
    `<circle cx="${cx}" cy="${cy}" r="${raio + 4}" fill="#FFFFFF"/><circle cx="${cx}" cy="${cy}" r="${raio + 2}" fill="${tk.cor}"/>`;
  const foto = await recorte(tk.foto, "👤", tk.cor, raio * 2 - 2, raio * 2 - 2, raio);
  const primeiro = tk.nome.split(" ")[0]!;
  const r = await linhaQueCabe(primeiro, 13, CASA * 1.6, "#FFFFFF");
  const l = r.w + 12;
  const v = tk.vida;
  const barra = v === undefined ? "" : (() => {
    const bl = CASA * 0.86, bx = cx - bl / 2, by = cy - raio - 13;
    const cor = v > 0.5 ? "#4CAF6A" : v > 0.25 ? "#E3A23B" : "#D9485F";
    return `<rect x="${bx - 2}" y="${by - 2}" width="${bl + 4}" height="11" rx="5.5" fill="#FFFFFF"/><rect x="${bx}" y="${by}" width="${bl}" height="7" rx="3.5" fill="#5B4A55" opacity="0.35"/>` +
      (v > 0 ? `<rect x="${bx}" y="${by}" width="${Math.max(7, bl * Math.min(1, v))}" height="7" rx="3.5" fill="${cor}"/>` : "");
  })();
  // Os selos das condições: até 3, pequenos, descendo pela direita do token.
  const selos: Peca[] = [];
  const lado = 20;
  for (const [n, s] of (tk.selos ?? []).slice(0, 3).entries()) {
    const ic = await icone(s, lado);
    if (ic) selos.push({ input: ic, left: Math.round(cx + raio - 4), top: Math.round(cy - raio + n * (lado - 2)) });
  }
  return {
    svg: svg + barra + `<rect x="${cx - l / 2}" y="${cy + raio + 2}" width="${l}" height="${r.h + 4}" rx="${(r.h + 4) / 2}" fill="${tom(tk.cor, -0.45)}" opacity="0.92"/>` +
      (tk.fora ? `<circle cx="${cx}" cy="${cy}" r="${raio}" fill="#3B2B33" opacity="0.45"/>` : ""),
    pecas: [
      { input: foto, left: Math.round(cx - raio + 1), top: Math.round(cy - raio + 1) },
      { input: r.input, left: Math.round(cx - r.w / 2), top: Math.round(cy + raio + 4) },
      ...selos,
    ],
  };
}

// ---------------- A tela ----------------

const DA_HORA: Record<PeriodoDoDia, { emoji: string; nome: string }> = {
  dia: { emoji: "☀️", nome: "Dia" }, tarde: { emoji: "🌇", nome: "Pôr do sol" }, noite: { emoji: "🌙", nome: "Noite" },
};

export async function desenharMapa(v: VistaDoMapa): Promise<Buffer> {
  const t = novaTela(v.corNumero);
  const pedidos = new Set(v.quebrados ?? []);
  const quebrados = new Set(objetosDo(v.mapa).filter((g) => quebrou(g, pedidos)).flatMap((g) => g.casas.map((c) => nomeDaCasa(c.col, c.lin))));
  const tokens = v.tokens ?? [];
  const h = DA_HORA[v.periodo];
  const fim = v.titulo
    ? await cabecalho(t, v.titulo.emoji, v.titulo.texto, v.titulo.sub, v.titulo.chips)
    : await cabecalho(t, v.mapa.emoji, v.mapa.nome,
      `${v.cidade} ・ ${tokens.length ? `${tokens.length} ${tokens.length === 1 ? "personagem" : "personagens"} aqui` : "ninguém por aqui agora"}`,
      [...(v.tatico ? [{ emoji: "⚔️", texto: "Visão da luta" }] : []), { emoji: h.emoji, texto: `${v.hora} ・ ${h.nome}` }]);

  // A cena: chão + objetos, depois a hora.
  const cima = v.mapa.pintado ? await remendosQuebrados(v.mapa, quebrados) : await objetos(v.mapa, quebrados);
  const cena = await sharp(await chao(v.mapa)).composite(cima).png().toBuffer();
  const mapa = await naHoraDoMapa(cena, v.periodo, luzesDo(v.mapa, quebrados), v.mapa);

  // Moldura: o mapa num cartão de cantos redondos com borda branca.
  const x0 = PAD + MARGEM + 6, y0 = fim + 18 + MARGEM;
  const camadas: Peca[] = [
    ...(v.tatico ? await manchasDaLuta(v.mapa, quebrados) : []),
    { input: Buffer.from(grade(v.mapa, v.periodo, !!v.tatico, quebrados)), left: 0, top: 0 },
  ];
  const svgTokens: string[] = [];
  const pecasTokens: Peca[] = [];
  for (const tk of tokens) {
    const r = await token(tk);
    svgTokens.push(r.svg);
    pecasTokens.push(...r.pecas);
  }
  camadas.push({ input: Buffer.from(`<svg width="${LARGURA_DO_MAPA}" height="${ALTURA_DO_MAPA}" xmlns="http://www.w3.org/2000/svg">${svgTokens.join("")}</svg>`), left: 0, top: 0 }, ...pecasTokens);
  const cantos = Buffer.from(`<svg width="${LARGURA_DO_MAPA}" height="${ALTURA_DO_MAPA}"><rect width="${LARGURA_DO_MAPA}" height="${ALTURA_DO_MAPA}" rx="20" fill="#fff"/></svg>`);
  const pronto = await sharp(mapa).composite([...camadas, { input: cantos, blend: "dest-in" }]).png().toBuffer();
  t.svg.push(
    `<rect x="${x0 - 7}" y="${y0 - 2}" width="${LARGURA_DO_MAPA + 14}" height="${ALTURA_DO_MAPA + 14}" rx="26" fill="${t.escuro}" opacity="0.14"/>`,
    `<rect x="${x0 - 7}" y="${y0 - 7}" width="${LARGURA_DO_MAPA + 14}" height="${ALTURA_DO_MAPA + 14}" rx="26" fill="#FFFFFF"/>`,
  );
  t.pecas.push({ input: pronto, left: x0, top: y0 });

  // Coordenadas.
  for (let c = 0; c < COLUNAS; c++) {
    const r = await linhaQueCabe(String.fromCharCode(65 + c), 18, 40, t.escuro);
    t.pecas.push({ input: r.input, left: Math.round(x0 + (c + 0.5) * CASA - r.w / 2), top: Math.round(y0 - MARGEM + 2) });
  }
  for (let l = 0; l < LINHAS; l++) {
    const r = await linhaQueCabe(String(l + 1), 18, 40, t.escuro);
    t.pecas.push({ input: r.input, left: Math.round(x0 - 12 - r.w), top: Math.round(y0 + (l + 0.5) * CASA - r.h / 2) });
  }
  let A = y0 + ALTURA_DO_MAPA + 26;
  if (v.tatico && !v.semLegenda) {
    await escrever(t, "Vermelho listrado: bloqueia ・ Azul: água ・ Amarelo: difícil ・ Aro laranja: quebra ・ Aro vermelho: fixo", 17, t.suave, x0, A - 4, LARGURA_DO_MAPA);
    A += 28;
  }
  if (v.embaixo) A = (await v.embaixo(t, A)) + 16;
  return fechar(t, A + 8);
}
