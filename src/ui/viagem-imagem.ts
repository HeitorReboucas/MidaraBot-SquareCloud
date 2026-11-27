// A VIAGEM em imagem (pedido do dono, 27/11/2026: "viajar seria legal se tivesse tela também"). Duas telas deitadas:
//   - ROTAS (o menu de destino da bilheteria e do 🚗 veículo próprio): à esquerda o mapa ilustrado do Japão (a arte do
//     MiMap, lote 22) com o pino "você está aqui" e uma linha tracejada até cada cidade; à direita um cartão por destino
//     com a distância e, por transporte, o tempo e o custo ("não vai" em cinza). Embaixo, os passes ou os veículos.
//   - BILHETE (confirmar a viagem): um bilhete com origem → destino, o transporte no meio do trajeto, tempo, custo,
//     lugares e distância, e o canhoto picotado com o ícone grande.
// Só desenha: os números chegam prontos de src/sistemas/viagem-telas.ts.

import { existsSync } from "node:fs";
import sharp from "sharp";
import { ARTE_DO_MAPA, PINOS } from "./apps-imagem.ts";
import { brilho, sakura, texto, tom } from "./banner.ts";
import { corDaTela, escrever, escreverDireita, icone, linhaQueCabe, type Tela } from "./celular-kit.ts";

export type DistanciaNaTela = "perto" | "longe" | "muito";
/** Uma casa da tabela: o transporte da coluna para esse destino. */
export interface OpcaoNaRota { emoji: string; tempo: string; custo: string; vai: boolean }
export interface DestinoNaTela { chave: string; nome: string; distancia: DistanciaNaTela; opcoes: OpcaoNaRota[] }
export interface Rotas {
  /** "Bilheteria" ou "Meu veículo". */
  titulo: string;
  emoji: string;
  sub: string;
  aqui: { chave: string; nome: string };
  /** As colunas (até 3): os transportes, na ordem das `opcoes` de cada destino. */
  colunas: { emoji: string; nome: string }[];
  destinos: DestinoNaTela[];
  /** Os chips de baixo: passes de trem, ou os veículos da pessoa. */
  rodape: { emoji: string; texto: string }[];
}

const DISTANCIA: Record<DistanciaNaTela, { nome: string; cor: string }> = {
  perto: { nome: "perto", cor: "#3F8F5A" },
  longe: { nome: "longe", cor: "#C98A1E" },
  muito: { nome: "muito longe", cor: "#C2415B" },
};

const novaTela = (corNumero: number): Tela => {
  const cor = corDaTela(corNumero);
  return { cor, escuro: tom(cor, -0.62), suave: tom(cor, -0.38), pecas: [], svg: [] };
};

/** Fundo comum: a cor clara com bolinhas e a costura tracejada (o mesmo tecido das outras telas). */
const fundo = (t: Tela, l: number, a: number) => `<defs><pattern id="poa" width="34" height="34" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="3.2" fill="#FFFFFF" opacity="0.5"/><circle cx="25" cy="25" r="3.2" fill="#FFFFFF" opacity="0.5"/></pattern>
  <linearGradient id="ceu" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tom(t.cor, 0.78)}"/><stop offset="1" stop-color="${tom(t.cor, 0.55)}"/></linearGradient></defs>
  <rect width="${l}" height="${a}" rx="34" fill="url(#ceu)"/><rect width="${l}" height="${a}" rx="34" fill="url(#poa)"/>
  <rect x="10" y="10" width="${l - 20}" height="${a - 20}" rx="28" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-dasharray="9 7" opacity="0.8"/>`;

async function fechar(t: Tela, l: number, a: number, base: string, meio: sharp.OverlayOptions[] = [], cima = ""): Promise<Buffer> {
  const svg = `<svg width="${l}" height="${a}" xmlns="http://www.w3.org/2000/svg">${base}${t.svg.join("")}</svg>`;
  const topo = cima ? [{ input: Buffer.from(`<svg width="${l}" height="${a}" xmlns="http://www.w3.org/2000/svg">${cima}</svg>`), left: 0, top: 0 }] : [];
  return sharp(Buffer.from(svg)).composite([...meio, ...topo, ...t.pecas]).webp({ quality: 88 }).toBuffer();
}

/** Selo pequeno com texto (a distância). Devolve a largura. */
async function selo(t: Tela, s: string, cor: string, x: number, y: number, tam = 15): Promise<number> {
  const r = await texto(s, tam, "#FFFFFF");
  const l = r.w + 20;
  t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="${r.h + 8}" rx="${(r.h + 8) / 2}" fill="${cor}"/>`);
  t.pecas.push({ input: r.input, left: Math.round(x + 10), top: Math.round(y + 4) });
  return l;
}

// ---------------- Rotas ----------------

const L = 1200;
const A = 680;
const M = 24;
/** O pedaço da arte (1024 × 1536) que entra: do Hokkaido a Kyushu, sem o mar em volta. */
const CORTE = { x: 180, y: 170, l: 820, a: 1053 };
const MAPA = { x: M + 4, y: M + 4, l: 492, a: Math.round((1053 * 492) / 820) };

export async function desenharRotas(corNumero: number, r: Rotas): Promise<Buffer> {
  const t = novaTela(corNumero);
  const base = fundo(t, L, A);

  // O mapa: a arte recortada com cantos redondos e uma moldura branca.
  const escala = MAPA.l / CORTE.l;
  const mapa = existsSync(ARTE_DO_MAPA)
    ? await sharp(ARTE_DO_MAPA).extract({ left: CORTE.x, top: CORTE.y, width: CORTE.l, height: CORTE.a }).resize(MAPA.l, MAPA.a).png().toBuffer()
    : await sharp({ create: { width: MAPA.l, height: MAPA.a, channels: 4, background: "#CFE8F5" } }).png().toBuffer();
  const redondo = await sharp(mapa).composite([{ input: Buffer.from(`<svg width="${MAPA.l}" height="${MAPA.a}"><rect width="${MAPA.l}" height="${MAPA.a}" rx="24" fill="#fff"/></svg>`), blend: "dest-in" }]).png().toBuffer();
  t.svg.push(`<rect x="${MAPA.x - 6}" y="${MAPA.y - 6}" width="${MAPA.l + 12}" height="${MAPA.a + 12}" rx="30" fill="#FFFFFF" opacity="0.95"/>`);

  // Linhas e pinos por cima da arte.
  const ponto = (chave: string) => {
    const p = PINOS[chave];
    return p ? { x: MAPA.x + (p.x - CORTE.x) * escala, y: MAPA.y + (p.y - CORTE.y) * escala, lado: p.lado } : null;
  };
  const aqui = ponto(r.aqui.chave);
  const cima: string[] = [];
  const nomes: sharp.OverlayOptions[] = [];
  if (aqui) {
    for (const d of r.destinos) {
      const p = ponto(d.chave);
      if (!p) continue;
      const mx = (aqui.x + p.x) / 2 + (p.y - aqui.y) * 0.18;
      const my = (aqui.y + p.y) / 2 - (p.x - aqui.x) * 0.18 - 10;
      const c = d.opcoes.some((o) => o.vai) ? DISTANCIA[d.distancia].cor : "#B8ADB3";
      cima.push(`<path d="M${aqui.x} ${aqui.y - 14} Q${mx} ${my} ${p.x} ${p.y - 14}" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity="0.85"/>`,
        `<path d="M${aqui.x} ${aqui.y - 14} Q${mx} ${my} ${p.x} ${p.y - 14}" fill="none" stroke="${c}" stroke-width="3.5" stroke-dasharray="9 7" stroke-linecap="round"/>`);
    }
  }
  const pinos = [...r.destinos.map((d) => ({ chave: d.chave, nome: d.nome, voce: false })), { chave: r.aqui.chave, nome: `${r.aqui.nome} (você)`, voce: true }];
  for (const c of pinos) {
    const p = ponto(c.chave);
    if (!p) continue;
    const corPino = c.voce ? t.cor : t.escuro;
    const s = c.voce ? 1.35 : 1;
    if (c.voce) cima.push(`<circle cx="${p.x}" cy="${p.y - 2}" r="20" fill="${t.cor}" opacity="0.28"/>`);
    cima.push(`<g transform="translate(${p.x} ${p.y}) scale(${s})"><path d="M0,0 c-9,-12 -15,-19 -15,-27 a15,15 0 1 1 30,0 c0,8 -6,15 -15,27 z" fill="${corPino}" stroke="#FFFFFF" stroke-width="3.5"/><circle cx="0" cy="-27" r="5.5" fill="#FFFFFF"/></g>`);
    const rt = await texto(c.nome, c.voce ? 18 : 16, t.escuro);
    const prender = (x: number) => Math.min(Math.max(x, MAPA.x + 8), MAPA.x + MAPA.l - rt.w - 8);
    let lado = p.lado;
    let lx = prender(lado === "esq" ? p.x - 26 - rt.w : lado === "dir" ? p.x + 26 : p.x - rt.w / 2);
    // Nome comprido na beira do mapa cairia em cima do pino: vai para baixo dele.
    if ((lado === "esq" || lado === "dir") && lx < p.x + 18 && lx + rt.w > p.x - 18) {
      lado = "baixo";
      lx = prender(p.x - rt.w / 2);
    }
    const ly = lado === "baixo" ? p.y + 8 : lado === "cima" ? p.y - 48 * s - rt.h : p.y - 24 - rt.h / 2;
    cima.push(`<rect x="${lx - 8}" y="${ly - 3}" width="${rt.w + 16}" height="${rt.h + 6}" rx="${(rt.h + 6) / 2}" fill="#FFFFFF" opacity="0.94" stroke="${corPino}" stroke-opacity="${c.voce ? 1 : 0}" stroke-width="2.5"/>`);
    nomes.push({ input: rt.input, left: Math.round(lx), top: Math.round(ly) });
  }

  // Painel da direita: o cabeçalho.
  const px = MAPA.x + MAPA.l + 26;
  const pl = L - M - 4 - px;
  t.svg.push(`<rect x="${px}" y="${M + 4}" width="${pl}" height="88" rx="26" fill="#FFFFFF" opacity="0.95"/>`, sakura(px + pl - 34, M + 30, 13, 15, tom(t.cor, 0.35), "#FFFFFF"));
  const ic = await icone(r.emoji, 56);
  if (ic) t.pecas.push({ input: ic, left: px + 18, top: M + 20 });
  await escrever(t, r.titulo, 30, t.escuro, px + 88, M + 18, pl - 150);
  await escrever(t, r.sub, 17, t.suave, px + 90, M + 60, pl - 130);

  // As colunas (o nome de cada transporte) e um cartão por destino.
  const colNome = 178;
  const chipsX = px + colNome + 10;
  const chipsL = pl - colNome - 24;
  const gap = 8;
  const cl = Math.floor((chipsL - gap * 2) / 3);
  const yCol = M + 4 + 88 + 10;
  for (const [k, c] of r.colunas.slice(0, 3).entries()) {
    const cx = chipsX + k * (cl + gap);
    const ico = await icone(c.emoji, 22);
    const nm = await linhaQueCabe(c.nome, 16, cl - 30, t.escuro);
    const w = nm.w + (ico ? 28 : 0);
    const x = Math.round(cx + cl / 2 - w / 2);
    if (ico) t.pecas.push({ input: ico, left: x, top: yCol + 3 });
    t.pecas.push({ input: nm.input, left: x + (ico ? 28 : 0), top: Math.round(yCol + 14 - nm.h / 2) });
  }
  const yLista = yCol + (r.colunas.length ? 34 : 0);
  const rodapeA = r.rodape.length ? 48 : 0;
  const espaco = A - M - 4 - rodapeA - (rodapeA ? 10 : 0) - yLista;
  const passo = Math.min(100, Math.floor((espaco + 10) / Math.max(1, r.destinos.length)));
  const alto = passo - 10;
  for (const [n, d] of r.destinos.entries()) {
    const y = yLista + n * passo;
    const dc = DISTANCIA[d.distancia];
    t.svg.push(`<rect x="${px}" y="${y}" width="${pl}" height="${alto}" rx="20" fill="#FFFFFF" opacity="0.93"/>`, `<rect x="${px}" y="${y + 14}" width="6" height="${alto - 28}" rx="3" fill="${dc.cor}"/>`);
    const nome = await linhaQueCabe(d.nome, 23, colNome - 20, t.escuro);
    t.pecas.push({ input: nome.input, left: px + 20, top: Math.round(y + alto / 2 - nome.h - 2) });
    await selo(t, dc.nome, dc.cor, px + 20, Math.round(y + alto / 2 + 4), 14);

    const opcoes = d.opcoes.slice(0, 3);
    for (const [k, o] of opcoes.entries()) {
      const cx = chipsX + k * (cl + gap);
      const cy = y + 8;
      const ca = alto - 16;
      t.svg.push(`<rect x="${cx}" y="${cy}" width="${cl}" height="${ca}" rx="16" fill="${o.vai ? tom(t.cor, 0.86) : "#F1EEF0"}" stroke="${o.vai ? tom(t.cor, 0.45) : "#DDD6DA"}" stroke-width="2"/>`);
      const lado = Math.min(34, ca - 18);
      const ico = await icone(o.emoji, lado, !o.vai);
      if (ico) t.pecas.push({ input: ico, left: cx + 9, top: Math.round(cy + ca / 2 - lado / 2) });
      const tx = cx + lado + 16;
      const tl = cl - lado - 22;
      if (o.vai) {
        const a1 = await linhaQueCabe(o.tempo, 17, tl, t.escuro);
        const a2 = await linhaQueCabe(o.custo, 14, tl, t.suave);
        const total = a1.h + a2.h + 2;
        t.pecas.push({ input: a1.input, left: tx, top: Math.round(cy + ca / 2 - total / 2) }, { input: a2.input, left: tx, top: Math.round(cy + ca / 2 - total / 2 + a1.h + 2) });
      } else {
        const a1 = await linhaQueCabe("não vai", 16, tl, "#9A8F95");
        t.pecas.push({ input: a1.input, left: tx, top: Math.round(cy + ca / 2 - a1.h / 2) });
      }
    }
  }

  // Rodapé: os passes ou os veículos.
  if (r.rodape.length) {
    const y = A - M - 4 - rodapeA;
    t.svg.push(`<rect x="${px}" y="${y}" width="${pl}" height="${rodapeA}" rx="${rodapeA / 2}" fill="#FFFFFF" opacity="0.9"/>`);
    let x = px + 16;
    for (const c of r.rodape) {
      if (x > px + pl - 80) break;
      const ico = await icone(c.emoji, 28);
      if (ico) t.pecas.push({ input: ico, left: x, top: y + 10 });
      const w = await escrever(t, c.texto, 17, t.escuro, x + 34, y + 14, px + pl - x - 50);
      x += 34 + w.w + 22;
    }
  }
  t.svg.push(brilho(MAPA.x + MAPA.l - 26, MAPA.y + MAPA.a - 30, 10, "#FFFFFF"));
  t.pecas.push(...nomes);
  return fechar(t, L, A, base, [{ input: redondo, left: MAPA.x, top: MAPA.y }], cima.join(""));
}

// ---------------- Bilhete ----------------

export interface Bilhete {
  /** "BILHETE DE TREM", "VEÍCULO PRÓPRIO"... */
  tipo: string;
  emoji: string;
  meio: string;
  origem: string;
  destino: string;
  distancia: DistanciaNaTela;
  tempo: string;
  custo: string;
  /** "Só você", "Você + 3". */
  lugares: string;
  /** Uma linha curta embaixo (a garagem, a manutenção...). */
  nota?: string;
}

const LB = 1000;
const AB = 340;

export async function desenharBilhete(corNumero: number, b: Bilhete): Promise<Buffer> {
  const t = novaTela(corNumero);
  const base = fundo(t, LB, AB);
  const x0 = 28;
  const y0 = 28;
  const lt = LB - 56;
  const at = AB - 56;
  const corte = x0 + lt - 210; // o picote do canhoto
  // O bilhete: papel branco, os dois furos do picote e a faixa colorida em cima.
  t.svg.push(
    `<defs><mask id="furos"><rect width="${LB}" height="${AB}" fill="#fff"/><circle cx="${corte}" cy="${y0}" r="16" fill="#000"/><circle cx="${corte}" cy="${y0 + at}" r="16" fill="#000"/></mask>
      <clipPath id="papel"><rect x="${x0}" y="${y0}" width="${lt}" height="${at}" rx="22"/></clipPath></defs>`,
    `<g mask="url(#furos)"><rect x="${x0}" y="${y0 + 6}" width="${lt}" height="${at}" rx="22" fill="${tom(t.cor, -0.3)}" opacity="0.18"/>
      <rect x="${x0}" y="${y0}" width="${lt}" height="${at}" rx="22" fill="#FFFDFE"/>
      <g clip-path="url(#papel)"><rect x="${x0}" y="${y0}" width="${lt}" height="54" fill="${t.cor}"/><rect x="${corte}" y="${y0}" width="${x0 + lt - corte}" height="${at}" fill="${tom(t.cor, 0.85)}"/></g></g>`,
    `<path d="M${corte} ${y0 + 22} V${y0 + at - 22}" stroke="${tom(t.cor, 0.2)}" stroke-width="3" stroke-dasharray="6 7"/>`,
  );
  await escrever(t, b.tipo, 20, "#FFFFFF", x0 + 26, y0 + 15, corte - x0 - 60, 2);
  await escreverDireita(t, "MIDARA", 18, "#FFFFFF", corte - 24, y0 + 17, undefined);

  // Origem → destino, com o trajeto tracejado e o transporte no meio.
  const yc = y0 + 96;
  const de = await linhaQueCabe(b.origem, 34, 230, t.escuro);
  const para = await linhaQueCabe(b.destino, 34, 230, t.escuro);
  t.pecas.push({ input: de.input, left: x0 + 30, top: yc });
  t.pecas.push({ input: para.input, left: Math.round(corte - 30 - para.w), top: yc });
  await escrever(t, "SAÍDA", 13, t.suave, x0 + 32, yc - 20, undefined, 1);
  await escreverDireita(t, "CHEGADA", 13, t.suave, corte - 30, yc - 20);
  const a1 = x0 + 30 + de.w + 22;
  const a2 = corte - 30 - para.w - 22;
  const ym = yc + de.h / 2;
  const meio = (a1 + a2) / 2;
  t.svg.push(`<path d="M${a1} ${ym} Q${meio} ${ym - 46} ${a2} ${ym}" fill="none" stroke="${t.cor}" stroke-width="3.5" stroke-dasharray="8 7" stroke-linecap="round"/>`,
    `<circle cx="${a1}" cy="${ym}" r="6" fill="${t.cor}"/><circle cx="${a2}" cy="${ym}" r="6" fill="${t.cor}"/>`,
    `<circle cx="${meio}" cy="${ym - 24}" r="30" fill="#FFFFFF" stroke="${tom(t.cor, 0.3)}" stroke-width="3"/>`);
  const im = await icone(b.emoji, 42);
  if (im) t.pecas.push({ input: im, left: Math.round(meio - 21), top: Math.round(ym - 45) });

  // Os quatro dados em caixinhas.
  const dc = DISTANCIA[b.distancia];
  const caixas: [string, string, string][] = [["⏱️", "TEMPO", b.tempo], ["💴", "CUSTO", b.custo], ["👥", "LUGARES", b.lugares], ["🧭", "DISTÂNCIA", dc.nome]];
  const yb = y0 + 170;
  const gap = 10;
  const cl = Math.floor((corte - x0 - 52 - gap * 3) / 4);
  for (const [n, [e, rot, val]] of caixas.entries()) {
    const cx = x0 + 26 + n * (cl + gap);
    t.svg.push(`<rect x="${cx}" y="${yb}" width="${cl}" height="66" rx="16" fill="${tom(t.cor, 0.88)}"/>`);
    const ic = await icone(e, 26);
    if (ic) t.pecas.push({ input: ic, left: cx + 10, top: yb + 10 });
    await escrever(t, rot, 12, t.suave, cx + 42, yb + 15, cl - 50, 1);
    await escrever(t, val, 19, n === 3 ? dc.cor : t.escuro, cx + 12, yb + 38, cl - 22);
  }
  if (b.nota) await escrever(t, b.nota, 15, t.suave, x0 + 28, yb + 76, corte - x0 - 56);

  // O canhoto: o transporte grande, o nome e um código de barras.
  const sx = corte + (x0 + lt - corte) / 2;
  const ig = await icone(b.emoji, 92);
  if (ig) t.pecas.push({ input: ig, left: Math.round(sx - 46), top: y0 + 30 });
  const nm = await linhaQueCabe(b.meio, 19, x0 + lt - corte - 30, t.escuro);
  t.pecas.push({ input: nm.input, left: Math.round(sx - nm.w / 2), top: y0 + 134 });
  const barras = Array.from({ length: 26 }, (_, k) => {
    const w = [2, 4, 3, 2, 5, 2, 3][(k * 7 + b.destino.length) % 7]!;
    return `<rect x="${sx - 78 + k * 6}" y="${y0 + 178}" width="${w}" height="54" fill="${t.escuro}" opacity="0.85"/>`;
  }).join("");
  t.svg.push(barras, sakura(sx + 70, y0 + 36, 12, 25, tom(t.cor, 0.3), "#FFFFFF"), brilho(sx - 74, y0 + 120, 8, t.cor, 0.8));
  return fechar(t, LB, AB, base);
}
