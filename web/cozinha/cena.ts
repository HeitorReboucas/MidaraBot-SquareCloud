// A MESA DE PREPARO da Activity: a mesma cozinha do Discord (src/ui/cozinha-imagem.ts), mas desenhada ao vivo num
// canvas, a 60 quadros por segundo: chamas, vapor, bolhas, pitadas caindo, a faca descendo, a colher girando com o
// dedo, o peixe virando no ar. A cena só ANIMA: o que vale é o que o bot responde (main.ts manda os cliques).
//
// Coordenadas fixas de 1280 × 720 (main.ts escala o palco para caber na tela). A ficha fica à esquerda (HTML, em
// main.ts) e a cena ocupa a direita, em volta de (CX, CY).

import type { IngNaTela, VistaDoJogo } from "../../src/atividade/tipos.ts";
import * as arte from "./arte.ts";
import { chiar } from "./som.ts";

export const L = 1280;
export const A = 720;
const CX = 820;
const CY = 350;

type Ctx = CanvasRenderingContext2D;
type Etapa = VistaDoJogo["dados"]["etapas"][number];
export const etapaDe = (v: VistaDoJogo): Etapa => v.dados.etapas[v.rodada] ?? "cesta";
const ing = (v: VistaDoJogo, id: string): IngNaTela => v.ingredientes[id] ?? { id, nome: id, emoji: "❓" };
const icone = (x: IngNaTela) => arte.ingrediente(x.id, x.emoji);

// ---------------- O que só a página lembra (animações) ----------------

/** `fica`: continua voando mesmo se a rodada passar (o peixe saindo da frigideira na última jogada da etapa). `baixo`:
 *  voo curto, sem o arco (o que o dedo já levou até perto e só cai no lugar). */
interface Voo { id: string; emoji: string; x0: number; y0: number; x1: number; y1: number; inicio: number; dur: number; lado: number; fica?: boolean; baixo?: boolean }

/** O que o dedo está segurando (modo gestos, estilo Cooking Mama). Cada gesto, ao se completar, vira o MESMO valor
 *  dos botões (p3, cortar, o1, t2, tampar, provar, tirar, virar, sair): quem julga continua sendo o bot. */
type Pegada =
  | { tipo: "ingrediente"; k: number; id: string; emoji: string; x: number; y: number }
  | { tipo: "tampa" | "colher" | "peixe"; x: number; y: number }
  | { tipo: "pote"; k: number; x: number; y: number; ultimoY: number; ext: number; extSobre: boolean; dir: number; pitadaEm: number }
  | { tipo: "faca"; x0: number; y0: number; minY: number; maxY: number; feito: boolean; rastro: { x: number; y: number; t: number }[] }
  | { tipo: "mexer"; ultimo: number; soma: number }
  | { tipo: "panela"; x0: number; y0: number; dx: number; dy: number; feito: boolean }
  | { tipo: "frigideira"; y0: number; dy: number; feito: boolean };
interface Particula { x: number; y: number; vx: number; vy: number; g: number; vida: number; max: number; cor: string; r: number; tipo: "ponto" | "vapor" | "brilho" }
const local = {
  voos: [] as Voo[],
  parts: [] as Particula[],
  corteEm: -10,
  ponteiro: { x: CX, y: CY },
  colher: 0,
  giroDoBotao: { de: 0, inicio: -10 },
  mexendo: null as null | { ultimo: number; soma: number },
  viradaEm: -10,
  /** Quando saiu da frigideira (a panela fica vazia: o que fritava já voou para o prato). */
  saiuEm: -10,
  tremerEm: -10,
  poteEm: [-10, -10, -10, -10, -10, -10],
  tampaEm: -10,
  ultimoT: 0,
  pegada: null as Pegada | null,
  /** Os pedaços cortados escorregando para o lado (o gesto do "pronto"). */
  deslizeEm: -10,
  /** Onde a frigideira e a panela do fogo voltam depois de soltas (deslocamento que vai sumindo). */
  solta: { dx: 0, dy: 0, em: -10 },
};

/** Modo gestos (padrão) ou botões (a reserva): no de gestos a cena mostra a fila de ingredientes, a tampa, a colher de
 *  provar e o prato, que o dedo leva até o lugar. */
let comGestos = true;
export const usarGestos = (sim: boolean) => void ((comGestos = sim), (local.pegada = null));

/** Rodada nova (ou outra chance): limpa o que era da anterior. */
export function novaRodada(): void {
  local.voos = local.voos.filter((w) => w.fica);
  local.saiuEm = -10;
  local.mexendo = null;
  local.viradaEm = -10;
  local.pegada = null;
  local.deslizeEm = -10;
}

// ---------------- Geometria (a mesma para desenhar e para saber onde o dedo tocou) ----------------

const PRATO = (k: number) => ({ x: 530 + (k % 4) * 193, y: 172 + Math.floor(k / 4) * 148 });
const CESTA = { x: 820, y: 520, l: 200 };
const TABUA = { x: 820, y: 400, l: 600, a: 331 };
const PANELA = { x: 820, y: 330, l: 440, r: 132 };
const POTE = (k: number) => ({ x: 525 + k * 118, y: 158 });
const TIGELA = { x: 820, y: 455, l: 300 };
const FOGAO = { x: 820, y: 548, l: 600 };
const FRIGIDEIRA = { x: 760, y: 370, r: 128 };
/** Modo gestos: os ingredientes da panela numa fila no balcão, a tampa ao lado da panela, a colher de provar ao lado da
 *  tigela e o prato ao lado da frigideira. */
const FILA = (i: number, n: number) => ({ x: CX + (i - (n - 1) / 2) * 150, y: 600 });
const TAMPA_AO_LADO = { x: 1120, y: 330 };
const COLHER_DE_PROVAR = { x: 1085, y: 470 };
const PRATO_FINAL = { x: 1120, y: 585 };
/** O ingrediente na tábua (cortar): largura e onde fica. */
const NA_TABUA = { l: 230, topo: 275, base: 505 };
/** A cor das pitadas de cada pote da prateleira (sal, pimenta, alho, gengibre, mel, manteiga). */
const COR_DO_TEMPERO = ["#FFFFFF", "#E0402F", "#F4ECD2", "#D9A35B", "#F2A922", "#FBE38A"];

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const limitar = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const suave = (p: number) => p * p * (3 - 2 * p);

// ---------------- Ajudas de desenho ----------------

function figura(c: Ctx, im: HTMLImageElement | null, x: number, y: number, l: number, giro = 0, alfa = 1): number {
  const a = im ? (l * im.naturalHeight) / im.naturalWidth : l;
  if (!im) return a;
  c.save();
  c.globalAlpha *= alfa;
  c.translate(x, y);
  if (giro) c.rotate(giro);
  c.drawImage(im, -l / 2, -a / 2, l, a);
  c.restore();
  return a;
}
function bolinha(c: Ctx, x: number, y: number, r: number, cor: string, alfa = 1): void {
  c.save();
  c.globalAlpha *= alfa;
  c.fillStyle = cor;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.restore();
}
function brilhoEm(c: Ctx, x: number, y: number, r: number, cor: string, forca: number): void {
  const g = c.createRadialGradient(x, y, r * 0.2, x, y, r);
  g.addColorStop(0, cor);
  g.addColorStop(1, "rgba(255,255,255,0)");
  c.save();
  c.globalAlpha = forca;
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.restore();
}
function estrelinha(c: Ctx, x: number, y: number, r: number, cor: string, alfa: number): void {
  c.save();
  c.globalAlpha = alfa;
  c.fillStyle = cor;
  c.beginPath();
  for (let k = 0; k < 8; k++) {
    const ang = (k * Math.PI) / 4;
    const rr = k % 2 ? r * 0.28 : r;
    c.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
  }
  c.closePath();
  c.fill();
  c.restore();
}
function rotulo(c: Ctx, s: string, x: number, y: number, tam = 20, cor = "#4A3B47", fundo: string | null = "rgba(255,253,248,0.92)"): void {
  c.save();
  c.font = `700 ${tam}px "Nunito", "Segoe UI", system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  if (fundo) {
    const l = c.measureText(s).width + tam * 1.1;
    const a = tam * 1.6;
    c.fillStyle = fundo;
    c.strokeStyle = "#F2B8CB";
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(x - l / 2, y - a / 2, l, a, a / 2);
    c.fill();
    c.stroke();
  }
  c.fillStyle = cor;
  c.fillText(s, x, y + 1);
  c.restore();
}
function barra(c: Ctx, x: number, y: number, l: number, partes: number, cheias: number): void {
  const a = 18;
  c.save();
  c.fillStyle = "rgba(255,253,248,0.95)";
  c.strokeStyle = "#B0577A";
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(x - l / 2, y - a / 2, l, a, a / 2);
  c.fill();
  c.stroke();
  const passo = (l - 8) / partes;
  for (let k = 0; k < partes; k++) {
    c.fillStyle = k < cheias ? "#E57FA5" : "rgba(229,127,165,0.15)";
    c.beginPath();
    c.roundRect(x - l / 2 + 4 + k * passo + 2, y - a / 2 + 4, passo - 4, a - 8, 5);
    c.fill();
  }
  c.restore();
}

/** O relógio do ponto (fogo e frigideira): o arco enche até a hora; a faixa verde é a folga. */
function relogio(c: Ctx, x: number, y: number, passou: number, alvo: number, folga: number): void {
  const total = alvo + folga * 2.2;
  const ang = (s: number) => -Math.PI / 2 + (limitar(s, 0, total) / total) * Math.PI * 2;
  c.save();
  bolinha(c, x, y, 52, "rgba(255,253,248,0.95)");
  c.lineWidth = 12;
  c.strokeStyle = "rgba(176,87,122,0.15)";
  c.beginPath();
  c.arc(x, y, 38, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = "#5BC27A";
  c.beginPath();
  c.arc(x, y, 38, ang(alvo - folga), ang(alvo + folga));
  c.stroke();
  c.lineWidth = 6;
  c.strokeStyle = passou > alvo + folga ? "#6E6A70" : "#E57FA5";
  c.beginPath();
  c.arc(x, y, 38, -Math.PI / 2, ang(passou));
  c.stroke();
  const p = ang(passou);
  bolinha(c, x + Math.cos(p) * 38, y + Math.sin(p) * 38, 8, "#B0577A");
  c.restore();
}

// ---------------- Partículas ----------------

function soltar(p: Omit<Particula, "vida"> & { vida?: number }): void {
  if (local.parts.length < 400) local.parts.push({ vida: p.max, ...p });
}
function vaporDe(x: number, y: number, forca: number, escuro = false): void {
  if (Math.random() > forca) return;
  soltar({ x: x + (Math.random() - 0.5) * 60, y, vx: (Math.random() - 0.5) * 14, vy: -40 - Math.random() * 30, g: 0, max: 1.6 + Math.random(), cor: escuro ? "#5E5A60" : "#FFFFFF", r: 14 + Math.random() * 10, tipo: "vapor" });
}
function festa(x: number, y: number, n = 18, cores = ["#FFE38A", "#FFFFFF", "#F7B6C8"]): void {
  for (let k = 0; k < n; k++) {
    const ang = Math.random() * Math.PI * 2;
    const v = 120 + Math.random() * 220;
    soltar({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 80, g: 260, max: 0.8 + Math.random() * 0.5, cor: cores[k % cores.length]!, r: 6 + Math.random() * 6, tipo: "brilho" });
  }
}
function andarParticulas(c: Ctx, dt: number): void {
  for (const p of local.parts) {
    p.vida -= dt;
    p.vy += p.g * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  local.parts = local.parts.filter((p) => p.vida > 0);
  for (const p of local.parts) {
    const vida = p.vida / p.max;
    if (p.tipo === "vapor") bolinha(c, p.x, p.y, p.r * (1.8 - vida), p.cor, 0.35 * vida);
    else if (p.tipo === "brilho") estrelinha(c, p.x, p.y, p.r, p.cor, vida);
    else bolinha(c, p.x, p.y, p.r, p.cor, Math.min(1, vida * 2));
  }
}

// ---------------- Efeitos pedidos pelo main.ts ----------------

/** Acertou a rodada: chuva de brilhos. */
export const comemorar = () => festa(CX, CY, 28);
/** Errou: a cena treme. */
export const tremer = (t: number) => void (local.tremerEm = t);

/** O clique (do canvas ou de um botão) começa a animação dele na hora, sem esperar o bot. */
export function animarValor(valor: string, v: VistaDoJogo, t: number): void {
  const e = etapaDe(v);
  const d = v.dados;
  if (e === "cesta" && valor.startsWith("p")) {
    const k = Number(valor.slice(1));
    const de = PRATO(k);
    const x = ing(v, d.mesa[k] ?? "");
    const n = d.pegos.length + local.voos.length;
    local.voos.push({ id: x.id, emoji: x.emoji, x0: de.x, y0: de.y, x1: CESTA.x - 50 + (n % 4) * 34, y1: CESTA.y - 30 - Math.floor(n / 4) * 14, inicio: t, dur: 0.45, lado: 80 });
  } else if (valor === "cortar") {
    local.corteEm = t;
    for (let k = 0; k < 6; k++) soltar({ x: local.ponteiro.x, y: 430, vx: (Math.random() - 0.5) * 160, vy: -80 - Math.random() * 80, g: 500, max: 0.5, cor: "#FFF4D6", r: 3, tipo: "ponto" });
  } else if (e === "panela" && valor.startsWith("o")) {
    const k = Number(valor.slice(1));
    const x = ing(v, d.ordem[k] ?? "");
    const vaga = (d.botoes.indexOf(k) - (d.botoes.length - 1) / 2) * 150;
    local.voos.push({ id: x.id, emoji: x.emoji, x0: CX + vaga, y0: 640, x1: PANELA.x, y1: PANELA.y, inicio: t, dur: 0.5, lado: 74 });
  } else if (valor === "mexer" && !local.mexendo) {
    local.giroDoBotao = { de: local.colher, inicio: t };
  } else if (valor.startsWith("t")) {
    const k = Number(valor.slice(1));
    local.poteEm[k] = t;
    const p = POTE(k);
    for (let j = 0; j < 12; j++) {
      soltar({ x: p.x + (Math.random() - 0.5) * 20, y: p.y + 50, vx: (TIGELA.x - p.x) * (0.9 + Math.random() * 0.3), vy: -60 - Math.random() * 60, g: 900, max: 0.62, cor: COR_DO_TEMPERO[k] ?? "#FFF", r: 3 + Math.random() * 3, tipo: "ponto" });
    }
  } else if (valor === "tampar") local.tampaEm = t;
  else if (valor === "virar") local.viradaEm = t;
  else if (valor === "sair" || valor === "tirar") {
    festa(e === "fogo" ? FOGAO.x : FRIGIDEIRA.x, e === "fogo" ? 320 : FRIGIDEIRA.y, 10, ["#FFFFFF", "#FFE9B0"]);
    // Da frigideira para o prato: o que fritava salta para fora da tela, e a panela fica vazia.
    if (e === "frigideira") {
      const x = ing(v, v.frigideira);
      local.saiuEm = t;
      local.voos.push({ id: x.id, emoji: x.emoji, x0: FRIGIDEIRA.x, y0: FRIGIDEIRA.y, x1: 1210, y1: 640, inicio: t, dur: 0.6, lado: 160, fica: true });
    }
  }
}

// ---------------- Toque, arrasto ----------------

/** Onde o dedo tocou vira um valor do jogo (ou null: lugar sem nada). */
export function tocar(x: number, y: number, v: VistaDoJogo): string | null {
  const d = v.dados;
  const ponto = { x, y };
  switch (etapaDe(v)) {
    case "cesta": {
      const k = d.mesa.findIndex((_, j) => !d.pegos.includes(j) && dist(ponto, PRATO(j)) < 66 && !local.voos.some((w) => w.x0 === PRATO(j).x && w.y0 === PRATO(j).y));
      return k >= 0 ? `p${k}` : null;
    }
    case "cortar":
      return Math.abs(x - TABUA.x) < TABUA.l / 2 && Math.abs(y - TABUA.y) < TABUA.a / 2 + 60 ? "cortar" : null;
    case "temperar": {
      const k = d.pede.findIndex((_, j) => Math.abs(x - POTE(j).x) < 52 && Math.abs(y - POTE(j).y) < 62);
      return k >= 0 ? `t${k}` : null;
    }
    case "fogo":
      return Math.abs(x - FOGAO.x) < 260 && y > 220 && y < 620 ? "tirar" : null;
    case "frigideira":
      // Na panela ou no cabo (à direita): pegar pelo cabo é o natural para virar e tirar.
      return dist(ponto, FRIGIDEIRA) < FRIGIDEIRA.r + 30 || (x > FRIGIDEIRA.x && x < FRIGIDEIRA.x + 470 && Math.abs(y - FRIGIDEIRA.y) < 70)
        ? (d.virouEm === null ? "virar" : "sair")
        : null;
    default:
      return null;
  }
}

/** Mexer com o dedo: apertar dentro da panela (com tudo dentro) e girar. */
export function pressionar(x: number, y: number, v: VistaDoJogo): boolean {
  local.ponteiro = { x, y };
  if (etapaDe(v) !== "panela" || v.dados.naPanela < v.dados.ordem.length) return false;
  if (dist({ x, y }, PANELA) > PANELA.r + 20) return false;
  local.mexendo = { ultimo: Math.atan2(y - PANELA.y, x - PANELA.x), soma: 0 };
  return true;
}
/** Devolve "mexer" a cada volta completa. */
export function mover(x: number, y: number): string | null {
  local.ponteiro = { x, y };
  const m = local.mexendo;
  if (!m) return null;
  const ang = Math.atan2(y - PANELA.y, x - PANELA.x);
  let delta = ang - m.ultimo;
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  m.ultimo = ang;
  m.soma += delta;
  local.colher += delta;
  if (Math.abs(m.soma) >= Math.PI * 2) {
    m.soma -= Math.sign(m.soma) * Math.PI * 2;
    return "mexer";
  }
  return null;
}
export const soltarDedo = () => void (local.mexendo = null);

// ---------------- Gestos (estilo Cooking Mama, pedido do dono em 27/11/2026) ----------------
// apertar → arrastar → largar. Cada gesto completo devolve o valor do jogo (o mesmo do botão); main.ts manda ao bot.
// Errar o alvo (soltar fora da cesta, da panela...) só devolve a coisa ao lugar: não manda nada.

/** Toque cancelado pelo sistema: larga o que segurava sem completar nada. */
export const largarSemFazer = () => void (local.pegada = null);

/** O dedo encostou: pega o que estiver ali. true = começou um gesto (o main.ts prende o ponteiro). */
export function apertar(x: number, y: number, v: VistaDoJogo, t: number): boolean {
  local.ponteiro = { x, y };
  const d = v.dados;
  const ponto = { x, y };
  const pegar = (p: Pegada) => ((local.pegada = p), true);
  switch (etapaDe(v)) {
    case "cesta": {
      const k = d.mesa.findIndex((_, j) => !d.pegos.includes(j) && dist(ponto, PRATO(j)) < 66);
      if (k < 0) return false;
      const x0 = ing(v, d.mesa[k]!);
      return pegar({ tipo: "ingrediente", k, id: x0.id, emoji: x0.emoji, x, y });
    }
    case "cortar":
      if (Math.abs(x - TABUA.x) > TABUA.l / 2 || Math.abs(y - TABUA.y) > TABUA.a / 2 + 80) return false;
      return pegar({ tipo: "faca", x0: x, y0: y, minY: y, maxY: y, feito: false, rastro: [{ x, y, t }] });
    case "panela": {
      if (d.naPanela < d.ordem.length) {
        const fila = d.botoes.filter((k) => k >= d.naPanela);
        const i = fila.findIndex((_, j) => dist(ponto, FILA(j, fila.length)) < 62);
        if (i < 0) return false;
        const k = fila[i]!;
        const x0 = ing(v, d.ordem[k]!);
        return pegar({ tipo: "ingrediente", k, id: x0.id, emoji: x0.emoji, x, y });
      }
      if (dist(ponto, TAMPA_AO_LADO) < 110) return pegar({ tipo: "tampa", x, y });
      if (dist(ponto, PANELA) > PANELA.r + 20) return false;
      return pegar({ tipo: "mexer", ultimo: Math.atan2(y - PANELA.y, x - PANELA.x), soma: 0 });
    }
    case "temperar": {
      if (dist(ponto, COLHER_DE_PROVAR) < 90) return pegar({ tipo: "colher", x, y });
      const k = d.pede.findIndex((_, j) => Math.abs(x - POTE(j).x) < 52 && Math.abs(y - POTE(j).y) < 62);
      if (k < 0) return false;
      return pegar({ tipo: "pote", k, x, y, ultimoY: y, ext: y, extSobre: false, dir: 0, pitadaEm: -10 });
    }
    case "fogo":
      if (Math.abs(x - FOGAO.x) > 230 || y < 200 || y > 600) return false;
      return pegar({ tipo: "panela", x0: x, y0: y, dx: 0, dy: 0, feito: false });
    case "frigideira": {
      const naPanela = dist(ponto, FRIGIDEIRA) < FRIGIDEIRA.r + 30;
      const noCabo = x > FRIGIDEIRA.x && x < FRIGIDEIRA.x + 470 && Math.abs(y - FRIGIDEIRA.y) < 70;
      if (d.virouEm === null) return naPanela || noCabo ? pegar({ tipo: "frigideira", y0: y, dy: 0, feito: false }) : false;
      if (t - local.saiuEm < 5) return false;
      return naPanela ? pegar({ tipo: "peixe", x, y }) : false;
    }
  }
}

/** O dedo andou segurando algo. Pode completar um gesto no meio (mexer, cortar, uma pitada, virar, tirar do fogo). */
export function arrastar(x: number, y: number, v: VistaDoJogo, t: number): string | null {
  local.ponteiro = { x, y };
  const p = local.pegada;
  if (!p) return null;
  switch (p.tipo) {
    case "ingrediente": case "tampa": case "colher": case "peixe":
      p.x = x;
      p.y = y;
      return null;
    case "mexer": {
      const ang = Math.atan2(y - PANELA.y, x - PANELA.x);
      let delta = ang - p.ultimo;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      p.ultimo = ang;
      p.soma += delta;
      local.colher += delta;
      if (Math.abs(p.soma) < Math.PI * 2) return null;
      p.soma -= Math.sign(p.soma) * Math.PI * 2;
      return "mexer";
    }
    case "faca": {
      // Um risco de cima a baixo atravessando o ingrediente = um corte; um risco para o lado = empurrar os pedaços
      // ("pronto"). Um gesto por vez: para o próximo corte, levanta o dedo e risca de novo.
      p.minY = Math.min(p.minY, y);
      p.maxY = Math.max(p.maxY, y);
      p.rastro.push({ x, y, t });
      if (p.feito) return null;
      if (p.minY < NA_TABUA.topo + 40 && p.maxY > NA_TABUA.base - 40 && Math.abs(x - p.x0) < 130) {
        p.feito = true;
        local.corteEm = t;
        for (let k = 0; k < 8; k++) soltar({ x, y: (NA_TABUA.topo + NA_TABUA.base) / 2, vx: (Math.random() - 0.5) * 200, vy: -100 - Math.random() * 80, g: 500, max: 0.5, cor: "#FFF4D6", r: 3, tipo: "ponto" });
        return "cortar";
      }
      if (Math.abs(x - p.x0) > 230 && p.maxY - p.minY < 120) {
        p.feito = true;
        local.deslizeEm = t;
        return "pronto";
      }
      return null;
    }
    case "pote": {
      p.x = x;
      p.y = y;
      // Sacudir: cada vez que o pote desce e volta a subir (uma chacoalhada de verdade, não um tremido) sai uma pitada.
      // Só conta a descida que COMEÇOU em cima da tigela: trazer o pote da prateleira até ela não é uma pitada.
      const dir = Math.sign(y - p.ultimoY);
      let pitada = false;
      if (dir !== 0) {
        if (p.dir !== 0 && dir !== p.dir) {
          const sobreATigela = Math.abs(x - TIGELA.x) < 220 && y > 230 && y < 560;
          const altura = Math.abs(p.ultimoY - p.ext);
          if (p.dir === 1 && p.extSobre && altura >= 28 && altura <= 200 && sobreATigela && t - p.pitadaEm > 0.16) {
            p.pitadaEm = t;
            pitada = true;
            local.poteEm[p.k] = t;
            for (let j = 0; j < 12; j++) {
              soltar({ x: x + (Math.random() - 0.5) * 24, y: p.ultimoY + 40, vx: (TIGELA.x - x) * 0.6 + (Math.random() - 0.5) * 60, vy: 40 + Math.random() * 60, g: 900, max: 0.55, cor: COR_DO_TEMPERO[p.k] ?? "#FFF", r: 3 + Math.random() * 3, tipo: "ponto" });
            }
          }
          p.ext = p.ultimoY;
          p.extSobre = sobreATigela;
        }
        p.dir = dir;
      }
      p.ultimoY = y;
      return pitada ? `t${p.k}` : null;
    }
    case "panela": {
      p.dx = limitar(x - p.x0, -90, 90);
      p.dy = limitar(y - p.y0, -230, 20);
      if (p.feito || p.dy > -110) return null;
      p.feito = true;
      return "tirar";
    }
    case "frigideira": {
      p.dy = limitar(y - p.y0, -90, 20);
      if (p.feito || p.dy > -60) return null;
      p.feito = true;
      local.viradaEm = t;
      return "virar";
    }
  }
}

/** O dedo soltou. Completa o gesto de levar (cesta, panela, tampa, colher, prato) ou devolve a coisa ao lugar. */
export function largar(v: VistaDoJogo, t: number): string | null {
  const p = local.pegada;
  local.pegada = null;
  if (!p) return null;
  const d = v.dados;
  const aqui = { x: "x" in p ? p.x : 0, y: "y" in p ? p.y : 0 };
  const voltar = (id: string, emoji: string, para: { x: number; y: number }, lado: number) =>
    local.voos.push({ id, emoji, x0: aqui.x, y0: aqui.y, x1: para.x, y1: para.y, inicio: t, dur: 0.3, lado, baixo: true });
  switch (p.tipo) {
    case "ingrediente": {
      const e = etapaDe(v);
      if (e === "cesta") {
        if (dist(aqui, CESTA) < 150) {
          const n = d.pegos.length;
          voltar(p.id, p.emoji, { x: CESTA.x - 50 + (n % 4) * 34, y: CESTA.y - 30 - Math.floor(n / 4) * 14 }, 62);
          return `p${p.k}`;
        }
        voltar(p.id, p.emoji, PRATO(p.k), 80);
        return null;
      }
      if (dist(aqui, PANELA) < PANELA.r + 40) {
        voltar(p.id, p.emoji, PANELA, 74);
        return `o${p.k}`;
      }
      const fila = d.botoes.filter((k) => k >= d.naPanela);
      voltar(p.id, p.emoji, FILA(fila.indexOf(p.k), fila.length), 90);
      return null;
    }
    case "tampa":
      if (dist(aqui, PANELA) < 130) {
        local.tampaEm = t - 0.3; // já está em cima: só assenta
        return "tampar";
      }
      return null;
    case "colher":
      return dist(aqui, TIGELA) < 130 ? "provar" : null;
    case "peixe":
      if (dist(aqui, PRATO_FINAL) < 120) {
        const x0 = ing(v, v.frigideira);
        local.saiuEm = t;
        local.voos.push({ id: x0.id, emoji: x0.emoji, x0: aqui.x, y0: aqui.y, x1: PRATO_FINAL.x, y1: PRATO_FINAL.y - 10, inicio: t, dur: 0.25, lado: 150, fica: true, baixo: true });
        return "sair";
      }
      return null;
    case "panela":
      local.solta = { dx: p.dx, dy: p.dy, em: t };
      return null;
    case "frigideira":
      local.solta = { dx: 0, dy: p.dy, em: t };
      return null;
    default:
      return null;
  }
}

/** O deslocamento que sobra da panela/frigideira soltas, voltando ao lugar em 0,25 s. */
function deslocamento(t: number): { dx: number; dy: number } {
  const p = local.pegada;
  if (p?.tipo === "panela") return { dx: p.dx, dy: p.dy };
  if (p?.tipo === "frigideira") return { dx: 0, dy: p.dy };
  const f = 1 - limitar((t - local.solta.em) / 0.25, 0, 1);
  return { dx: local.solta.dx * f, dy: local.solta.dy * f };
}

/** O que o dedo segura, desenhado por cima de tudo. */
function desenharPegada(c: Ctx, v: VistaDoJogo, t: number): void {
  const p = local.pegada;
  if (!p) return;
  const sombra = (x: number, y: number, r: number) => bolinha(c, x + 8, y + 26, r, "#4A3B47", 0.18);
  switch (p.tipo) {
    case "ingrediente":
      sombra(p.x, p.y, 34);
      figura(c, arte.ingrediente(p.id, p.emoji), p.x, p.y - 6, 96, Math.sin(t * 8) * 0.08);
      break;
    case "tampa":
      figura(c, arte.utensilio("tampa"), p.x, p.y, 300, -0.08);
      break;
    case "colher":
      figura(c, arte.utensilio("colher"), p.x + 70, p.y, 220, -0.5);
      break;
    case "peixe": {
      const x = ing(v, v.frigideira);
      c.save();
      c.filter = "sepia(0.55) saturate(1.5) brightness(0.9)";
      figura(c, icone(x), p.x, p.y, 160, Math.sin(t * 6) * 0.06);
      c.restore();
      break;
    }
    case "pote": {
      const sobre = Math.abs(p.x - TIGELA.x) < 220 && p.y > 230 && p.y < 560;
      // Na mão: o pote pende um pouco acima do dedo; em cima da tigela, de cabeça para baixo (a tampa para a tigela).
      desenharPote(c, v, p.k, p.x, p.y - 40, sobre ? Math.PI * 0.85 + Math.sin(t * 9) * 0.05 : 0.25, "meio");
      break;
    }
    case "faca": {
      const rastro = p.rastro.filter((r) => t - r.t < 0.25);
      p.rastro = rastro;
      if (rastro.length > 1) {
        c.save();
        c.strokeStyle = "rgba(255,255,255,0.85)";
        c.lineCap = "round";
        c.lineJoin = "round";
        c.lineWidth = 10;
        c.beginPath();
        rastro.forEach((r, k) => (k ? c.lineTo(r.x, r.y) : c.moveTo(r.x, r.y)));
        c.stroke();
        c.restore();
      }
      break;
    }
  }
}

// ---------------- As etapas ----------------

function cenaCesta(c: Ctx, v: VistaDoJogo, t: number): void {
  const d = v.dados;
  d.mesa.forEach((id, k) => {
    const p = PRATO(k);
    figura(c, arte.utensilio("pratinho"), p.x, p.y + 6, 128);
    const voando = local.voos.some((w) => (w.x0 === p.x && w.y0 === p.y) || (w.baixo && w.x1 === p.x && w.y1 === p.y));
    const naMao = local.pegada?.tipo === "ingrediente" && local.pegada.k === k;
    if (!d.pegos.includes(k) && !voando && !naMao) {
      const quica = dist(local.ponteiro, p) < 66 ? Math.sin(t * 10) * 4 - 6 : 0;
      figura(c, icone(ing(v, id)), p.x, p.y + quica, 80);
    }
    rotulo(c, String(k + 1), p.x - 52, p.y - 46, 16);
  });
  const ca = figura(c, arte.utensilio("cesta"), CESTA.x, CESTA.y, CESTA.l);
  d.pegos.forEach((k, n) => {
    if (local.voos.some((w) => (w.x0 === PRATO(k).x && w.y0 === PRATO(k).y) || (w.baixo && w.id === d.mesa[k]))) return;
    figura(c, icone(ing(v, d.mesa[k] ?? "")), CESTA.x - 50 + (n % 4) * 34, CESTA.y - 30 - Math.floor(n / 4) * 14, 62, (n % 2 ? 1 : -1) * 0.2);
  });
  if (!ca) bolinha(c, CESTA.x, CESTA.y, 90, "#D9A35B");
}

function cenaCortar(c: Ctx, v: VistaDoJogo, t: number): void {
  const d = v.dados;
  figura(c, arte.utensilio("tabua"), TABUA.x, TABUA.y, TABUA.l);
  const atual = d.cortes[d.atual];
  if (!atual) return;
  const im = icone(ing(v, atual.id));
  const pedacos = d.feitos + 1;
  const lado = NA_TABUA.l;
  const esq = TABUA.x - lado / 2;
  // Escorregando para o lado (o gesto do "pronto"): os pedaços saem da tábua para a direita, sumindo.
  const ds = (t - local.deslizeEm) / 0.35;
  const desliza = ds >= 0 && ds < 1 ? suave(ds) : 0;
  if (im) {
    c.save();
    c.globalAlpha = 1 - desliza;
    if (comGestos) {
      // Os cortes seguem as linhas da ficha, da esquerda para a direita: o último pedaço é o resto do ingrediente.
      const alvo = Math.max(atual.pedacos, pedacos);
      const corte = (j: number) => (j * lado) / alvo;
      for (let k = 0; k < pedacos; k++) {
        const de = corte(k);
        const ate = k === pedacos - 1 ? lado : corte(k + 1);
        const desloca = (k - (pedacos - 1) / 2) * 12 + desliza * 260;
        c.drawImage(im, (de / lado) * im.naturalWidth, 0, ((ate - de) / lado) * im.naturalWidth, im.naturalHeight, esq + de + desloca, TABUA.y - 10 - lado / 2, ate - de, lado);
      }
    } else {
      const sl = im.naturalWidth / pedacos;
      for (let k = 0; k < pedacos; k++) {
        const desloca = (k - (pedacos - 1) / 2) * 16;
        c.drawImage(im, k * sl, 0, sl, im.naturalHeight, esq + (k * lado) / pedacos + desloca, TABUA.y - 10 - lado / 2, lado / pedacos, lado);
      }
    }
    c.restore();
  }
  // As linhas pontilhadas de onde ainda falta cortar.
  if (comGestos && !desliza) {
    c.save();
    c.strokeStyle = "rgba(176,87,122,0.75)";
    c.lineWidth = 4;
    c.setLineDash([12, 10]);
    for (let j = d.feitos + 1; j < atual.pedacos; j++) {
      // No pedaço que sobra (o último), que está deslocado como os outros na hora de desenhar.
      const x = esq + (j * lado) / atual.pedacos + ((pedacos - 1) / 2) * 12;
      c.beginPath();
      c.moveTo(x, NA_TABUA.topo - 18);
      c.lineTo(x, NA_TABUA.base + 8);
      c.stroke();
    }
    c.restore();
    if (d.feitos >= atual.pedacos - 1) rotulo(c, "Arraste para o lado ➜", TABUA.x, TABUA.y + 150, 20, "#3F8F5A");
    else rotulo(c, `${pedacos} pedaço${pedacos > 1 ? "s" : ""}`, TABUA.x, TABUA.y + 150, 20);
  } else rotulo(c, `${pedacos} pedaço${pedacos > 1 ? "s" : ""}`, TABUA.x, TABUA.y + 150, 20);
  // Os próximos da tábua, pequenos, no canto.
  const depois = d.cortes.slice(d.atual + 1);
  if (depois.length) {
    rotulo(c, "Depois:", 1150, 120, 16);
    depois.forEach((x, k) => figura(c, icone(ing(v, x.id)), 1150, 180 + k * 70, 60));
  }
  const faca = arte.utensilio("faca");
  // Riscando (gestos): a faca vai com o dedo, de ponta para baixo.
  if (local.pegada?.tipo === "faca") {
    figura(c, faca, local.ponteiro.x + 14, local.ponteiro.y - 70, 240 * (161 / 900), -0.12);
    return;
  }
  // A faca segue o dedo e desce no corte.
  const desce = t - local.corteEm < 0.16 ? Math.sin(((t - local.corteEm) / 0.16) * Math.PI) : 0;
  const fx = limitar(local.ponteiro.x, TABUA.x - lado / 2 - 20, TABUA.x + lado / 2 + 20);
  // 240 de altura: a ponta fica logo acima do ingrediente (y ≈ 290) e desce até o meio dele.
  figura(c, faca, fx + 14, 175 + desce * 115, 240 * (161 / 900), -0.12);
}

function cenaPanela(c: Ctx, v: VistaDoJogo, t: number): void {
  const d = v.dados;
  const todos = d.naPanela >= d.ordem.length;
  figura(c, arte.utensilio("panela_cima"), PANELA.x, PANELA.y, PANELA.l);
  if (d.naPanela > 0) {
    bolinha(c, PANELA.x, PANELA.y + 4, PANELA.r - 8, "#F1D29A", 0.55);
    for (let k = 0; k < 4; k++) {
      const a = t * 1.3 + k * 1.7;
      bolinha(c, PANELA.x + Math.cos(a) * 70, PANELA.y + Math.sin(a * 1.3) * 60, 6 + 3 * Math.sin(t * 4 + k), "#FFFFFF", 0.35);
    }
  }
  // O giro do botão "Mexer": uma volta em meio segundo.
  const g = t - local.giroDoBotao.inicio;
  if (g >= 0 && g < 0.5) local.colher = local.giroDoBotao.de + suave(g / 0.5) * Math.PI * 2;
  d.ordem.slice(0, d.naPanela).forEach((id, k) => {
    const voando = local.voos.some((w) => w.id === id);
    if (voando) return;
    const a = local.colher * 0.6 + (k * Math.PI * 2) / Math.max(1, d.naPanela);
    figura(c, icone(ing(v, id)), PANELA.x + Math.cos(a) * 62, PANELA.y + 4 + Math.sin(a) * 52, 76, a * 0.3);
  });
  // A colher: a concha no ponto de mexer, o cabo para fora.
  const a = local.colher;
  const px = PANELA.x + Math.cos(a) * 72;
  const py = PANELA.y + Math.sin(a) * 60;
  const colher = arte.utensilio("colher");
  if (colher) {
    const l = 300;
    const h = (l * colher.naturalHeight) / colher.naturalWidth;
    c.save();
    c.translate(px, py);
    c.rotate(a);
    c.drawImage(colher, -36, -h / 2, l, h);
    c.restore();
  }
  if (todos) {
    barra(c, PANELA.x, 545, 320, d.precisa, d.mexidas);
    const girando = local.mexendo || local.pegada?.tipo === "mexer";
    rotulo(c, girando ? "Girando..." : comGestos && d.mexidas >= d.precisa ? "Agora arraste a tampa até a panela" : "Gire o dedo dentro da panela", PANELA.x, 580, 16, "#8A6F80", null);
  }
  if (comGestos && !todos) {
    // A fila do balcão: o que falta pôr, na ordem embaralhada dos botões; o dedo leva até a panela.
    const fila = d.botoes.filter((k) => k >= d.naPanela);
    fila.forEach((k, i) => {
      const id = d.ordem[k]!;
      const p = FILA(i, fila.length);
      const naMao = local.pegada?.tipo === "ingrediente" && local.pegada.k === k;
      const voando = local.voos.some((w) => w.id === id);
      bolinha(c, p.x, p.y + 30, 44, "#4A3B47", 0.12);
      if (naMao || voando) return;
      const quica = dist(local.ponteiro, p) < 62 ? Math.sin(t * 10) * 4 - 6 : 0;
      figura(c, icone(ing(v, id)), p.x, p.y + quica, 90);
    });
  }
  if (comGestos && todos && local.pegada?.tipo !== "tampa" && t - local.tampaEm > 1.6) {
    figura(c, arte.utensilio("tampa"), TAMPA_AO_LADO.x, TAMPA_AO_LADO.y, 220, 0.12);
  }
  // Tampando: a tampa desce sobre a panela.
  const tp = (t - local.tampaEm) / 0.35;
  if (tp >= 0 && tp < 1.6) figura(c, arte.utensilio("tampa"), PANELA.x, PANELA.y - 220 * (1 - suave(Math.min(1, tp))), 400, 0, Math.min(1, tp * 2));
}

function cenaTemperar(c: Ctx, v: VistaDoJogo, t: number): void {
  const d = v.dados;
  // A prateleira.
  c.save();
  c.fillStyle = "#C98A52";
  c.strokeStyle = "#7A4A2A";
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(465, 210, 710, 20, 8);
  c.fill();
  c.stroke();
  c.restore();
  figura(c, arte.utensilio("tigela"), TIGELA.x, TIGELA.y, TIGELA.l);
  v.receita.forEach((id, k) => {
    const a = (k * Math.PI * 2) / v.receita.length;
    figura(c, icone(ing(v, id)), TIGELA.x + Math.cos(a) * 52, TIGELA.y + Math.sin(a) * 40, 64);
  });
  // As pitadas que já caíram, em montinhos da cor do tempero.
  d.postos.forEach((n, k) => {
    for (let j = 0; j < n * 7; j++) {
      const s = Math.sin((k + 1) * 97.13 + j * 13.7);
      const a = s * Math.PI * 2 + k;
      const r = 25 + ((s * 1000) % 1 + 1) % 1 * 60;
      bolinha(c, TIGELA.x + Math.cos(a) * r, TIGELA.y + Math.sin(a) * r * 0.75, 3.2, COR_DO_TEMPERO[k] ?? "#FFF", 0.95);
    }
  });
  v.temperos.forEach((_, k) => {
    const p = POTE(k);
    const n = d.postos[k] ?? 0;
    if (local.pegada?.tipo === "pote" && local.pegada.k === k) {
      // Na mão: fica a marca dele na prateleira.
      bolinha(c, p.x, p.y + 44, 34, "#4A3B47", 0.12);
    } else {
      const balanca = t - (local.poteEm[k] ?? -10) < 0.35 ? Math.sin((t - local.poteEm[k]!) * 40) * 0.25 : 0;
      const perto = Math.abs(local.ponteiro.x - p.x) < 52 && Math.abs(local.ponteiro.y - p.y) < 62;
      desenharPote(c, v, k, p.x, p.y - (perto ? 4 : 0), balanca);
    }
    if (n) rotulo(c, `×${n}`, p.x + 34, p.y - 40, 15, "#FFFFFF", "#B0577A");
  });
  // A colher de provar, deitada ao lado da tigela (gestos: arraste até a tigela).
  if (comGestos && local.pegada?.tipo !== "colher") {
    const balanca = Math.sin(t * 3) * 0.04;
    figura(c, arte.utensilio("colher"), COLHER_DE_PROVAR.x + 40, COLHER_DE_PROVAR.y, 200, -0.35 + balanca);
    rotulo(c, "Provar", COLHER_DE_PROVAR.x + 10, COLHER_DE_PROVAR.y + 62, 14, "#8A6F80");
  }
}

/** O pote de vidro com a tampa colorida (na prateleira ou na mão, girado para sacudir). */
function desenharPote(c: Ctx, v: VistaDoJogo, k: number, x: number, y: number, giro: number, pivo: "base" | "meio" = "base"): void {
  const py = pivo === "base" ? y + 50 : y + 8;
  c.save();
  c.translate(x, py);
  c.rotate(giro);
  c.translate(-x, -py);
  c.fillStyle = "rgba(255,255,255,0.55)";
  c.strokeStyle = "#8A6F80";
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(x - 40, y - 34, 80, 84, 16);
  c.fill();
  c.stroke();
  c.fillStyle = COR_DO_TEMPERO[k] ?? "#FFF";
  c.beginPath();
  c.roundRect(x - 44, y - 50, 88, 20, 8);
  c.fill();
  c.stroke();
  figura(c, icone(ing(v, v.temperos[k] ?? "")), x, y + 10, 58);
  c.restore();
}

function cenaFogo(c: Ctx, v: VistaDoJogo, t: number, agora: number): void {
  const d = v.dados;
  const passou = (agora - v.inicio) / 1000;
  const folga = v.folgaMs / 1000;
  const progresso = limitar(passou / d.espera, 0, 1);
  const noPonto = Math.abs(passou - d.espera) <= folga;
  const queimando = passou > d.espera + folga;
  const fa = figura(c, arte.utensilio("fogao_lado"), FOGAO.x, FOGAO.y, FOGAO.l);
  const topo = FOGAO.y - fa / 2;
  if (noPonto) brilhoEm(c, FOGAO.x, 380, 300, "rgba(255,227,138,0.9)", 0.55 + 0.25 * Math.sin(t * 10));
  // Gestos: a panela vai com o dedo (puxar para cima tira do fogo); solta, volta ao lugar.
  const { dx, dy } = deslocamento(t);
  const pa = figura(c, arte.utensilio("panela_lado"), FOGAO.x + dx, topo + 12 - 177 / 2 + dy, 400);
  const borda = topo + 12 - pa + dy;
  // As chamas lambendo o fundo da panela (na frente dela: atrás, a panela esconderia tudo).
  const base = topo + 22;
  for (let k = 0; k < 11; k++) {
    const x = FOGAO.x - 140 + k * 28;
    const lado = Math.abs(k - 5) / 5;
    const h = (30 + 16 * Math.sin(t * 13 + k * 1.9) + 9 * Math.sin(t * 7.1 + k)) * (0.75 + 0.5 * lado) * (0.8 + 0.4 * progresso);
    const g = c.createLinearGradient(x, base, x, base - h);
    g.addColorStop(0, "rgba(61,123,255,0.95)");
    g.addColorStop(0.3, "rgba(255,178,56,0.9)");
    g.addColorStop(1, "rgba(255,90,40,0)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x - 11, base);
    c.quadraticCurveTo(x - 9, base - h * 0.6, x + Math.sin(t * 9 + k) * 5, base - h);
    c.quadraticCurveTo(x + 9, base - h * 0.6, x + 11, base);
    c.fill();
  }
  // A tampa pula quando está perto do ponto.
  const pulo = progresso > 0.65 && !queimando ? Math.abs(Math.sin(t * (10 + progresso * 14))) * 7 * progresso : 0;
  figura(c, arte.utensilio("tampa"), FOGAO.x + dx, borda + 8 - pulo, 330, Math.sin(t * 23) * 0.02 * progresso);
  vaporDe(FOGAO.x + dx, borda - 20, queimando ? 0.5 : 0.08 + progresso * 0.45, queimando);
  if (noPonto && Math.random() < 0.25) soltar({ x: FOGAO.x + (Math.random() - 0.5) * 300, y: borda + Math.random() * 120, vx: 0, vy: -30, g: 0, max: 0.6, cor: "#FFE38A", r: 9, tipo: "brilho" });
  relogio(c, 1165, 160, passou, d.espera, folga);
  rotulo(c, queimando ? "Passou do ponto!" : noPonto ? "No ponto! Tire agora" : "Esquentando...", 1165, 236, 15, noPonto ? "#3F8F5A" : "#4A3B47");
  chiar(queimando ? 0.5 : progresso * 0.7);
}

function cenaFrigideira(c: Ctx, v: VistaDoJogo, t: number, agora: number): void {
  const d = v.dados;
  const virou = d.virouEm !== null;
  const base = d.virouEm ?? v.inicio;
  const alvo = virou ? d.tirar : d.virar;
  const passou = (agora - base) / 1000;
  const folga = v.folgaMs / 1000;
  const noPonto = Math.abs(passou - alvo) <= folga;
  const queimando = passou > alvo + folga;
  figura(c, arte.utensilio("boca_cima"), FRIGIDEIRA.x, FRIGIDEIRA.y, 330);
  // O prato do lado (gestos: o que fritou vai para ele). Depois de tirar, fica servido nele.
  if (comGestos) {
    figura(c, arte.utensilio("prato"), PRATO_FINAL.x, PRATO_FINAL.y, 210);
    const voando = local.voos.some((w) => w.fica && w.x1 === PRATO_FINAL.x);
    if (t - local.saiuEm < 5 && !voando) figura(c, icone(ing(v, v.frigideira)), PRATO_FINAL.x, PRATO_FINAL.y - 10, 150);
    else if (d.virouEm !== null && local.pegada?.tipo !== "peixe" && t - local.saiuEm >= 5) rotulo(c, "Prato", PRATO_FINAL.x, PRATO_FINAL.y + 78, 14, "#8A6F80");
  }
  // Frigideira: a arte tem o cabo à direita e o centro da panela a ~25% da largura. Gestos: o puxão para cima a levanta.
  const { dy } = deslocamento(t);
  const fy = FRIGIDEIRA.y + dy;
  const l = 620;
  figura(c, arte.utensilio("frigideira"), FRIGIDEIRA.x + l / 2 - l * 0.255, fy, l);
  bolinha(c, FRIGIDEIRA.x, fy, FRIGIDEIRA.r - 18, "#F2C14E", 0.18);
  if (noPonto) brilhoEm(c, FRIGIDEIRA.x, fy, 230, "rgba(255,227,138,0.95)", 0.5 + 0.3 * Math.sin(t * 10));
  // O que está fritando: vira no ar (meio segundo) e fica douradinho do outro lado.
  const vp = (t - local.viradaEm) / 0.5;
  const voando = vp >= 0 && vp < 1;
  const sobe = voando ? Math.sin(vp * Math.PI) * 110 : 0;
  const escala = voando ? Math.cos(vp * Math.PI * 2) : 1;
  const x = ing(v, v.frigideira);
  const im = t - local.saiuEm < 5 || local.pegada?.tipo === "peixe" ? null : icone(x);
  if (im) {
    c.save();
    c.translate(FRIGIDEIRA.x, fy - sobe);
    c.scale(1, Math.abs(escala) < 0.08 ? 0.08 : escala);
    if (virou || (voando && vp > 0.5)) c.filter = queimando ? "sepia(1) brightness(0.45)" : "sepia(0.55) saturate(1.5) brightness(0.9)";
    else if (queimando) c.filter = "sepia(0.9) brightness(0.55)";
    c.drawImage(im, -85, -85, 170, 170);
    c.restore();
  }
  // O chiado: bolhinhas de óleo em volta.
  if (Math.random() < 0.5) {
    const a = Math.random() * Math.PI * 2;
    const r = 70 + Math.random() * 45;
    soltar({ x: FRIGIDEIRA.x + Math.cos(a) * r, y: FRIGIDEIRA.y + Math.sin(a) * r, vx: 0, vy: -8, g: 0, max: 0.35, cor: "#FFF6D8", r: 2 + Math.random() * 3, tipo: "ponto" });
  }
  vaporDe(FRIGIDEIRA.x, FRIGIDEIRA.y - 60, queimando ? 0.45 : 0.12, queimando);
  relogio(c, 1165, 160, passou, alvo, folga);
  rotulo(c, queimando ? "Queimando!" : noPonto ? (virou ? "Tire agora!" : "Vire agora!") : virou ? "Dourando o outro lado..." : "Fritando...", 1165, 236, 15, noPonto ? "#3F8F5A" : "#4A3B47");
  chiar(queimando ? 0.9 : 0.45 + (noPonto ? 0.3 : 0));
}

// ---------------- O quadro ----------------

function fundo(c: Ctx): void {
  const mesa = arte.utensilio("mesa");
  if (mesa) {
    const esc = Math.max(L / mesa.naturalWidth, A / mesa.naturalHeight);
    c.drawImage(mesa, (L - mesa.naturalWidth * esc) / 2, (A - mesa.naturalHeight * esc) / 2, mesa.naturalWidth * esc, mesa.naturalHeight * esc);
  } else {
    c.fillStyle = "#E8B98A";
    c.fillRect(0, 0, L, A);
  }
  // Um véu rosado por cima, para combinar com o resto do servidor.
  c.fillStyle = "rgba(255,228,238,0.18)";
  c.fillRect(0, 0, L, A);
}

/** Desenha um quadro. `agora` é o relógio do bot (com o atraso da rede já descontado). */
export function desenhar(c: Ctx, v: VistaDoJogo | null, t: number, agora: number): void {
  const dt = Math.min(0.05, local.ultimoT ? t - local.ultimoT : 0);
  local.ultimoT = t;
  c.save();
  c.clearRect(0, 0, L, A);
  fundo(c);
  const treme = t - local.tremerEm < 0.4 ? Math.sin((t - local.tremerEm) * 60) * 10 * (1 - (t - local.tremerEm) / 0.4) : 0;
  c.translate(treme, 0);
  const e = v ? etapaDe(v) : null;
  if (e !== "fogo" && e !== "frigideira") chiar(0);
  if (v) {
    if (e === "cesta") cenaCesta(c, v, t);
    else if (e === "cortar") cenaCortar(c, v, t);
    else if (e === "panela") cenaPanela(c, v, t);
    else if (e === "temperar") cenaTemperar(c, v, t);
    else if (e === "fogo") cenaFogo(c, v, t, agora);
    else cenaFrigideira(c, v, t, agora);
  }
  // Os ingredientes voando (para a cesta ou para a panela).
  local.voos = local.voos.filter((w) => t - w.inicio < w.dur);
  for (const w of local.voos) {
    const p = suave((t - w.inicio) / w.dur);
    const x = w.x0 + (w.x1 - w.x0) * p;
    const y = w.y0 + (w.y1 - w.y0) * p - (w.baixo ? 0 : Math.sin(p * Math.PI) * 120);
    figura(c, arte.ingrediente(w.id, w.emoji), x, y, w.lado * (1 - (w.baixo ? 0 : 0.25) * p), w.baixo ? 0 : p * Math.PI * 1.5);
  }
  andarParticulas(c, dt);
  if (v) desenharPegada(c, v, t);
  c.restore();
}
