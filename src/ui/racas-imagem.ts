// 🧬 AS RAÇAS em imagem (pedido do dono, 27/11/2026: "carta de cada raça", para o trailer e para o jogo). Deitadas, 1200 de
// largura, no kit de painel-kit.ts. Os dados chegam prontos de src/sistemas/carta-da-raca.ts (este arquivo não lê sistema).
//   - desenharCartaDaRaca: a CARTA (moldura pela raridade: comum na cor pessoal, rara em lilás, raríssima dourada com raios;
//     a arte grande, as estrelas, a chance e a idade) e ao lado a ficha da raça: de onde vem, no Japão de hoje, aparência,
//     as 2 vantagens e a desvantagem, os atributos iniciais (→ o teto do potencial), os pontos de combate e as ideias de RP.
//   - desenharVitrineDasRacas: as 6 raças do sorteio em cartinhas (chance, raridade, atributos e traços), para antes do 🎲.

import { brilho, sakura, tom } from "./banner.ts";
import { escrever, escreverDireita, escreverParagrafo, linhaQueCabe, porIcone, type Tela } from "./celular-kit.ts";
import { LARGURA, PAD, UTIL, VERDE, VERMELHO, cabecalho, cartao, fechar, novaTela, pilula } from "./painel-kit.ts";

export type RaridadeDaCarta = "comum" | "rara" | "rarissima";
export interface TracoNaCarta { emoji: string; nome: string; texto: string }
export interface AtributoNaCarta { emoji: string; nome: string; inicial: number; teto: number }
export interface CartaDaRaca {
  emoji: string;
  nome: string;
  raridade: RaridadeDaCarta;
  /** "80%", ou "por linhagem" no híbrido. */
  chance: string;
  idade: string;
  /** "vive até 750 anos" / "não envelhece". */
  vida: string;
  /** Uma linha do que a raça é ("Ágil e inteligente, mas frágil"). */
  destaque: string;
  origem: string;
  noJapao: string;
  aparencia: string;
  vantagens: readonly TracoNaCarta[];
  desvantagem: TracoNaCarta;
  atributos: readonly AtributoNaCarta[];
  /** "🎯 Precisão +2" etc. */
  combate: readonly { emoji: string; texto: string }[];
  ganchos: readonly string[];
  /** Selo no topo da carta ("A SUA RAÇA", "HÍBRIDO"...). */
  selo: string;
}

const ESTRELAS: Record<RaridadeDaCarta, number> = { comum: 1, rara: 2, rarissima: 3 };
const NOME: Record<RaridadeDaCarta, string> = { comum: "COMUM", rara: "RARA", rarissima: "RARÍSSIMA" };
const OURO = "#E0A526";
const LILAS = "#8C7BE8";
const corDa = (t: Tela, r: RaridadeDaCarta) => (r === "rarissima" ? OURO : r === "rara" ? LILAS : t.cor);
/** O tom escuro da raridade, para texto em cima do claro. */
const tintaDa = (t: Tela, r: RaridadeDaCarta) => (r === "comum" ? t.escuro : tom(corDa(t, r), -0.45));

function estrela(x: number, y: number, r: number, cor: string): string {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`;
  }).join(" ");
  return `<polygon points="${pts}" fill="${cor}" stroke="#FFFFFF" stroke-width="1.5" stroke-linejoin="round"/>`;
}
function estrelas(t: Tela, r: RaridadeDaCarta, cx: number, y: number, raio: number): void {
  const passo = raio * 2.3;
  for (let n = 0; n < 3; n++) t.svg.push(estrela(cx + (n - 1) * passo, y, raio, n < ESTRELAS[r] ? corDa(t, r) : "#E6DCE2"));
}
async function centro(t: Tela, s: string, tam: number, cor: string, cx: number, y: number, max: number): Promise<number> {
  const r = await linhaQueCabe(s, tam, max, cor);
  t.pecas.push({ input: r.input, left: Math.round(cx - r.w / 2), top: Math.round(y) });
  return r.h;
}

/** Moldura de carta de gacha pela raridade (gradientes com id próprio). */
function moldura(t: Tela, r: RaridadeDaCarta, id: string, x: number, y: number, l: number, a: number, raio = 30): void {
  const cor = corDa(t, r);
  const borda = r === "rarissima"
    ? `<linearGradient id="${id}-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3B0"/><stop offset="0.45" stop-color="${OURO}"/><stop offset="0.7" stop-color="#FFE07A"/><stop offset="1" stop-color="#B9801A"/></linearGradient>`
    : r === "rara"
      ? `<linearGradient id="${id}-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#D9D0FF"/><stop offset="0.5" stop-color="${LILAS}"/><stop offset="1" stop-color="#7FD3FF"/></linearGradient>`
      : `<linearGradient id="${id}-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tom(t.cor, 0.3)}"/><stop offset="1" stop-color="${t.cor}"/></linearGradient>`;
  const miolo = `<linearGradient id="${id}-m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tom(cor, r === "comum" ? 0.8 : 0.72)}"/><stop offset="0.65" stop-color="#FFFFFF"/></linearGradient>`;
  t.svg.push(`<defs>${borda}${miolo}</defs>`);
  if (r !== "comum") t.svg.push(`<rect x="${x - 10}" y="${y - 10}" width="${l + 20}" height="${a + 20}" rx="${raio + 8}" fill="${tom(cor, 0.55)}" opacity="${r === "rarissima" ? 0.55 : 0.35}"/>`);
  t.svg.push(`<rect x="${x}" y="${y + 6}" width="${l}" height="${a}" rx="${raio}" fill="${t.escuro}" opacity="0.14"/>`,
    `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="${raio}" fill="url(#${id}-b)"/>`,
    `<rect x="${x + 10}" y="${y + 10}" width="${l - 20}" height="${a - 20}" rx="${raio - 8}" fill="url(#${id}-m)"/>`,
    `<rect x="${x + 17}" y="${y + 17}" width="${l - 34}" height="${a - 34}" rx="${raio - 12}" fill="none" stroke="${tom(cor, 0.3)}" stroke-width="2" stroke-dasharray="6 6"/>`);
}
/** Raios atrás da arte (rara e raríssima). */
function raios(t: Tela, r: RaridadeDaCarta, cx: number, cy: number, R: number): void {
  if (r === "comum") return;
  const cor = corDa(t, r);
  const n = r === "rarissima" ? 16 : 10;
  t.svg.push(Array.from({ length: n }, (_, i) => {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = a0 + Math.PI / n;
    return `<path d="M${cx} ${cy} L${(cx + Math.cos(a0) * R).toFixed(1)} ${(cy + Math.sin(a0) * R).toFixed(1)} L${(cx + Math.cos(a1) * R).toFixed(1)} ${(cy + Math.sin(a1) * R).toFixed(1)} Z" fill="${tom(cor, 0.4)}" opacity="0.35"/>`;
  }).join(""));
}

// ---------------- A carta de uma raça ----------------

export async function desenharCartaDaRaca(corNumero: number, c: CartaDaRaca): Promise<Buffer> {
  const t = novaTela(corNumero);
  const cor = corDa(t, c.raridade);
  const tinta = tintaDa(t, c.raridade);
  const A = 770;

  // A carta (esquerda).
  const cx0 = PAD + 6;
  const cy0 = 40;
  const cl = 372;
  const ca = A - cy0 - 40;
  const mx = cx0 + cl / 2;
  moldura(t, c.raridade, "carta", cx0, cy0, cl, ca);
  const ey = cy0 + 190;
  raios(t, c.raridade, mx, ey, cl / 2 - 26);
  t.svg.push(`<circle cx="${mx}" cy="${ey}" r="${cl / 2 - 50}" fill="${tom(cor, 0.55)}" opacity="0.55"/>`);
  for (const [bx, by] of [[0.16, 0.1], [0.84, 0.16], [0.13, 0.44], [0.87, 0.42], [0.22, 0.27], [0.8, 0.06]].slice(0, ESTRELAS[c.raridade] * 2)) {
    t.svg.push(brilho(cx0 + cl * bx!, cy0 + ca * by!, c.raridade === "rarissima" ? 13 : 10, "#FFFFFF", 0.95));
  }
  // O selo no topo.
  const selo = await linhaQueCabe(c.selo, 17, cl - 90, "#FFFFFF", 2);
  const ls = selo.w + 40;
  t.svg.push(`<rect x="${mx - ls / 2}" y="${cy0 - 16}" width="${ls}" height="36" rx="18" fill="${c.raridade === "comum" ? t.escuro : tom(cor, -0.25)}" stroke="#FFFFFF" stroke-width="3"/>`);
  t.pecas.push({ input: selo.input, left: Math.round(mx - selo.w / 2), top: Math.round(cy0 + 2 - selo.h / 2) });
  await porIcone(t, c.emoji, 200, mx - 100, ey - 100);
  estrelas(t, c.raridade, mx, cy0 + 338, 15);
  await centro(t, c.nome, 40, t.escuro, mx, cy0 + 362, cl - 50);
  const nr = await linhaQueCabe(NOME[c.raridade], 16, 200, "#FFFFFF", 3);
  t.svg.push(`<rect x="${mx - nr.w / 2 - 16}" y="${cy0 + 420}" width="${nr.w + 32}" height="${nr.h + 10}" rx="${(nr.h + 10) / 2}" fill="${c.raridade === "comum" ? t.cor : cor}"/>`);
  t.pecas.push({ input: nr.input, left: Math.round(mx - nr.w / 2), top: cy0 + 425 });
  // O destaque, entre o nome e as caixinhas.
  const dq = await linhaQueCabe(c.destaque, 16, cl - 60, t.suave);
  if (dq.w < cl - 60) t.pecas.push({ input: dq.input, left: Math.round(mx - dq.w / 2), top: cy0 + 470 });
  else await escreverParagrafo(t, c.destaque, 16, t.suave, cx0 + 36, cy0 + 466, cl - 72, 64);
  // Chance, idade e vida embaixo, em três caixinhas.
  const caixas: [string, string, string][] = [["🎲", "CHANCE", c.chance], ["🎂", "IDADE", c.idade], ["⏳", "VIDA", c.vida]];
  const bw = (cl - 48 - 12) / 3;
  for (const [k, [e, rot, val]] of caixas.entries()) {
    const bx = cx0 + 24 + k * (bw + 6);
    const by = cy0 + ca - 100;
    t.svg.push(`<rect x="${bx}" y="${by}" width="${bw}" height="74" rx="16" fill="#FFFFFF" opacity="0.92" stroke="${tom(cor, 0.5)}" stroke-width="2"/>`);
    await porIcone(t, e, 22, bx + bw / 2 - 11, by + 6);
    await centro(t, rot, 11, t.suave, bx + bw / 2, by + 30, bw - 10);
    await centro(t, val, 15, tinta, bx + bw / 2, by + 46, bw - 12);
  }

  // A ficha da raça (direita).
  const rx = cx0 + cl + 26;
  const rl = LARGURA - PAD - rx;
  let y = 32;
  // História: de onde vem, hoje, aparência.
  const hA = 262;
  t.svg.push(cartao(t, rx, y, rl, hA, 24));
  let hy = y + 16;
  for (const [e, rot, s] of [["📜", "De onde vem", c.origem], ["🏙️", "No Japão de hoje", c.noJapao], ["👀", "Aparência", c.aparencia]] as const) {
    await porIcone(t, e, 26, rx + 18, hy);
    await escrever(t, rot, 15, t.suave, rx + 54, hy + 4, 220);
    hy += 26;
    hy += (await escreverParagrafo(t, s, 17, t.escuro, rx + 54, hy, rl - 76, 46)) + 8;
  }
  y += hA + 14;

  // Traços: 2 vantagens e a desvantagem.
  const tA = 132;
  const tw = (rl - 2 * 12) / 3;
  const tracos = [...c.vantagens.map((v) => ({ ...v, bom: true })), { ...c.desvantagem, bom: false }];
  for (const [k, tr] of tracos.entries()) {
    const tx = rx + k * (tw + 12);
    const corT = tr.bom ? VERDE : VERMELHO;
    t.svg.push(cartao(t, tx, y, tw, tA, 22, tom(corT, 0.55)));
    await pilula(t, null, tr.bom ? "VANTAGEM" : "DESVANTAGEM", tx + 14, y + 12, { tam: 12, altura: 24, fundo: tom(corT, 0.82), cor: corT });
    await porIcone(t, tr.emoji, 40, tx + 14, y + 44);
    await escrever(t, tr.nome, 19, t.escuro, tx + 62, y + 52, tw - 76);
    await escreverParagrafo(t, tr.texto, 15, t.suave, tx + 14, y + 90, tw - 28, 38);
  }
  y += tA + 14;

  // Atributos iniciais (→ teto do potencial) e o combate.
  const aA = 122;
  const al = 428;
  t.svg.push(cartao(t, rx, y, al, aA, 22));
  await escrever(t, "Atributos: começa com → pode chegar a", 15, t.suave, rx + 18, y + 12, al - 36);
  const aw = (al - 36 - 3 * 8) / 4;
  for (const [k, at] of c.atributos.entries()) {
    const ax = rx + 18 + k * (aw + 8);
    const ay = y + 40;
    t.svg.push(`<rect x="${ax}" y="${ay}" width="${aw}" height="68" rx="16" fill="${tom(t.cor, 0.86)}"/>`);
    await porIcone(t, at.emoji, 24, ax + 8, ay + 6);
    await escrever(t, at.nome, 13, t.suave, ax + 36, ay + 10, aw - 40);
    const ini = await linhaQueCabe(String(at.inicial), 26, 40, t.escuro);
    t.pecas.push({ input: ini.input, left: Math.round(ax + 12), top: ay + 34 });
    await escreverDireita(t, `→ ${at.teto}`, 16, t.suave, ax + aw - 10, ay + 42);
  }
  const kx = rx + al + 12;
  const kl = rl - al - 12;
  t.svg.push(cartao(t, kx, y, kl, aA, 22));
  await porIcone(t, "⚔️", 22, kx + 16, y + 10);
  await escrever(t, "Combate", 15, t.suave, kx + 44, y + 12, kl - 60);
  // Em grade de 2 colunas (até 4 status).
  const gw = (kl - 32 - 6) / 2;
  for (const [n, k] of c.combate.slice(0, 4).entries()) {
    const gx = kx + 16 + (n % 2) * (gw + 6);
    const gy = y + 40 + Math.floor(n / 2) * 38;
    t.svg.push(`<rect x="${gx}" y="${gy}" width="${gw}" height="32" rx="16" fill="${tom(t.cor, 0.82)}"/>`);
    await porIcone(t, k.emoji, 22, gx + 8, gy + 5);
    await escrever(t, k.texto, 14, t.escuro, gx + 34, gy + 8, gw - 42);
  }
  y += aA + 14;

  // Ideias de RP.
  const gA = A - 32 - y;
  t.svg.push(cartao(t, rx, y, rl, gA, 22));
  await porIcone(t, "💡", 24, rx + 18, y + 12);
  await escrever(t, "Ideias de RP", 15, t.suave, rx + 50, y + 16, 200);
  for (const [k, g] of c.ganchos.slice(0, 3).entries()) {
    t.svg.push(`<circle cx="${rx + 30}" cy="${y + 56 + k * 30}" r="5" fill="${cor}"/>`);
    await escrever(t, g, 16, t.escuro, rx + 44, y + 46 + k * 30, rl - 64);
  }
  t.svg.push(sakura(rx + rl - 28, y + 22, 12, 20, tom(t.cor, 0.35), "#FFFFFF"));
  return fechar(t, A);
}

// ---------------- A vitrine das raças (todas, em linhas de 3) ----------------

export interface RacaNaVitrine {
  emoji: string;
  nome: string;
  raridade: RaridadeDaCarta;
  chance: string;
  atributos: readonly { emoji: string; valor: number }[];
  vantagens: readonly { emoji: string; nome: string; texto?: string }[];
  desvantagem: { emoji: string; nome: string; texto?: string };
  /** Loja premium: a chance no Roll premium ("12,5%"), ao lado da comum. */
  chancePremium?: string;
}

export async function desenharVitrineDasRacas(corNumero: number, titulo: string, sub: string, racas: readonly RacaNaVitrine[]): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, "🧬", titulo, sub)) + 24;
  const colunas = 3;
  const gap = 18;
  const l = (UTIL - gap * (colunas - 1)) / colunas;
  // Com o texto dos traços (loja premium), a cartinha cresce e cada traço ganha a linha do efeito.
  const detalhe = racas.some((r) => r.vantagens.some((v) => v.texto));
  const a = detalhe ? 372 : 262;
  const linhasDeCartas = Math.ceil(racas.length / colunas);
  for (const [k, r] of racas.entries()) {
    // A última linha incompleta fica no meio (com a Slime são 7: a 7ª sai centralizada).
    const linha = Math.floor(k / colunas);
    const naLinha = linha === linhasDeCartas - 1 ? racas.length - linha * colunas : colunas;
    const x = PAD + (UTIL - (naLinha * l + (naLinha - 1) * gap)) / 2 + (k % colunas) * (l + gap);
    const yy = y + linha * (a + gap + 8);
    moldura(t, r.raridade, `v${k}`, x, yy, l, a, 26);
    raios(t, r.raridade, x + 76, yy + 84, 66);
    await porIcone(t, r.emoji, 104, x + 24, yy + 32);
    await escrever(t, r.nome, 26, t.escuro, x + 142, yy + 34, l - 160);
    estrelas(t, r.raridade, x + 142 + 18, yy + 84, 10);
    if (r.chancePremium) {
      // comum → premium
      await escrever(t, `comum ${r.chance}`, 14, t.suave, x + 142, yy + 102, l - 250);
      const ch = await linhaQueCabe(r.chancePremium, 28, 110, tintaDa(t, r.raridade));
      t.pecas.push({ input: ch.input, left: Math.round(x + l - 26 - ch.w), top: yy + 66 });
      await escreverDireita(t, "no premium", 12, t.suave, x + l - 26, yy + 100);
    } else {
      const ch = await linhaQueCabe(r.chance, 30, 120, tintaDa(t, r.raridade));
      t.pecas.push({ input: ch.input, left: Math.round(x + l - 26 - ch.w), top: yy + 70 });
    }
    // Atributos iniciais.
    const aw = (l - 48 - 3 * 6) / 4;
    for (const [n, at] of r.atributos.entries()) {
      const ax = x + 24 + n * (aw + 6);
      t.svg.push(`<rect x="${ax}" y="${yy + 140}" width="${aw}" height="36" rx="12" fill="#FFFFFF" opacity="0.9"/>`);
      await porIcone(t, at.emoji, 22, ax + 8, yy + 147);
      await escreverDireita(t, String(at.valor), 20, t.escuro, ax + aw - 10, yy + 145);
    }
    // Traços em uma linha cada.
    const linhas = [...r.vantagens.map((v) => ({ ...v, bom: true })), { ...r.desvantagem, bom: false }];
    for (const [n, tr] of linhas.entries()) {
      const ly = yy + 186 + n * (detalhe ? 58 : 22);
      await porIcone(t, tr.emoji, 18, x + 26, ly);
      await escrever(t, `${tr.bom ? "+" : "−"} ${tr.nome}`, 14, tr.bom ? VERDE : VERMELHO, x + 50, ly + 1, l - 76);
      if (detalhe && tr.texto) await escreverParagrafo(t, tr.texto, 13, t.escuro, x + 50, ly + 20, Math.floor(l - 76), 34);
    }
    if (r.raridade === "rarissima") t.svg.push(brilho(x + l - 26, yy + 26, 11, "#FFFFFF"));
  }
  y += linhasDeCartas * (a + gap + 8) - 8;
  return fechar(t, y + 16);
}
