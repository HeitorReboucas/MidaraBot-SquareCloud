// 🎁 O PRESENTE (/dar) em imagem (pedido do dono, 27/11/2026), no kit dos painéis deitados (painel-kit.ts):
//   - montando (a tela de quem dá): a CAIXA ABERTA vista de cima, com o papel de seda e os itens dentro em quadradinhos
//     (arte, ×quantidade, nome, borda da raridade, como a grade da mochila); os Mi-Yens num ENVELOPE com selo de coração e
//     o bilhete num cartãozinho com fita washi, à direita.
//   - fechado (o presente no canal, para quem recebe): a TAMPA com o laço e a etiqueta "De / Para" ao lado da caixa aberta,
//     para ver o que tem dentro; item que sobe a afinidade ganha o selinho 💗 +N.
//   - entregue: igual ao fechado, com o carimbo ENTREGUE na tampa.
// Recebe os dados prontos (não lê sistema nenhum). As peças da grade (casaDoItem, carimbo, retratoRedondo) servem
// também à mesa de troca (mesa-imagem.ts).

import sharp from "sharp";
import { brilho, coracao, linhasCentradas, sakura, semEmoji, texto, tom } from "./banner.ts";
import { escrever, escreverDireita, escreverParagrafo, icone, linhaQueCabe, porIcone, recorte, type Tela } from "./celular-kit.ts";
import { RARIDADE, type RaridadeNaGrade } from "./mochila-imagem.ts";
import { LARGURA, PAD, UTIL, VERDE, cartao, fechar, larguraDaPilula, novaTela, pilula } from "./painel-kit.ts";

export interface Retrato { nome: string; foto: string | null }
export interface CoisaNaCaixa {
  emoji: string;
  nome: string;
  qtd: number;
  raridade: RaridadeNaGrade;
  /** Afinidade que o item dá de presente (por unidade); 0/ausente = não dá. */
  afinidade?: number;
}
export interface Chip { emoji: string | null; texto: string }

export interface Presente {
  modo: "montando" | "fechado" | "entregue";
  titulo: string;
  sub: string;
  chips: readonly Chip[];
  de: Retrato;
  para: Retrato;
  itens: readonly CoisaNaCaixa[];
  /** "M¥ 1.000" ou null (sem Mi-Yens). */
  dinheiro: string | null;
  bilhete: string | null;
  /** Frase da caixa vazia (só na montagem). */
  vazio: string;
}

// ---------------- Peças (também da mesa de troca) ----------------

/** Retrato redondo com aro na cor. */
export async function retratoRedondo(t: Tela, r: Retrato, cx: number, cy: number, raio: number, aro: string): Promise<void> {
  t.svg.push(`<circle cx="${cx}" cy="${cy}" r="${raio + 5}" fill="${aro}"/>`);
  const img = await recorte(r.foto, "👤", t.cor, raio * 2, raio * 2, raio);
  t.pecas.push({ input: img, left: Math.round(cx - raio), top: Math.round(cy - raio) });
}

/** Nome centrado embaixo da casa: uma linha; se não couber, duas (a segunda corta com reticências). */
async function nomeCentrado(t: Tela, nome: string, tam: number, cor: string, cx: number, y: number, max: number): Promise<void> {
  const limpo = semEmoji(nome) || " ";
  if ((await texto(limpo, tam, cor)).w <= max) {
    const r = await linhaQueCabe(limpo, tam, max, cor);
    return void t.pecas.push({ input: r.input, left: Math.round(cx - r.w / 2), top: Math.round(y + 6) });
  }
  const palavras = limpo.split(" ");
  let primeira = palavras[0]!;
  let n = 1;
  while (n < palavras.length && (await texto(`${primeira} ${palavras[n]}`, tam, cor)).w <= max) primeira = `${primeira} ${palavras[n++]}`;
  let segunda = palavras.slice(n).join(" ");
  // Palavra única comprida demais: corta a primeira linha também.
  if ((await texto(primeira, tam, cor)).w > max) {
    while (primeira.length > 1 && (await texto(primeira, tam, cor)).w > max) primeira = primeira.slice(0, -1);
    segunda = "";
  }
  if (segunda && (await texto(segunda, tam, cor)).w > max) {
    while (segunda.length > 1 && (await texto(`${segunda}…`, tam, cor)).w > max) segunda = segunda.slice(0, -1).trimEnd();
    segunda = `${segunda}…`;
  }
  const r = await linhasCentradas(segunda ? [primeira, segunda] : [primeira], tam, cor);
  t.pecas.push({ input: r.input, left: Math.round(cx - r.w / 2), top: Math.round(y + 2) });
}

/**
 * Uma casa da grade (lado × lado) com o nome embaixo: borda da raridade, arte, selo ×quantidade e o 💗 da afinidade.
 * Sem item: casa vazia tracejada com uma sakura.
 */
export async function casaDoItem(t: Tela, it: CoisaNaCaixa | undefined, x: number, y: number, lado: number, k = 0): Promise<void> {
  const r = Math.round(lado * 0.17);
  if (!it) {
    t.svg.push(`<rect x="${x + 2}" y="${y + 2}" width="${lado - 4}" height="${lado - 4}" rx="${r}" fill="#FFFFFF" fill-opacity="0.55" stroke="${tom(t.cor, 0.25)}" stroke-width="2.5" stroke-dasharray="8 7"/>`,
      sakura(x + lado / 2, y + lado / 2, lado * 0.11, k * 17, tom(t.cor, 0.5), "#FFFFFF", 0.45));
    return;
  }
  const c = RARIDADE[it.raridade];
  t.svg.push(
    `<rect x="${x}" y="${y + 4}" width="${lado}" height="${lado}" rx="${r}" fill="${tom(c.borda, -0.25)}" opacity="0.25"/>`,
    `<rect x="${x}" y="${y}" width="${lado}" height="${lado}" rx="${r}" fill="${c.fundo}" stroke="${c.borda}" stroke-width="${lado > 100 ? 4.5 : 3.5}"/>`,
    `<path d="M${x + lado * 0.13} ${y + lado * 0.18} Q${x + lado * 0.14} ${y + lado * 0.08} ${x + lado * 0.27} ${y + lado * 0.07}" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.9"/>`,
  );
  if (it.raridade === "lendario") t.svg.push(brilho(x + lado * 0.18, y + lado * 0.8, lado * 0.07, c.borda), brilho(x + lado * 0.84, y + lado * 0.7, lado * 0.045, c.borda));
  if (it.raridade === "raro") t.svg.push(brilho(x + lado * 0.18, y + lado * 0.8, lado * 0.055, c.borda, 0.8));
  const arte = Math.round(lado * 0.64);
  const ic = (await icone(it.emoji, arte)) ?? (await icone("📦", arte));
  if (ic) t.pecas.push({ input: ic, left: Math.round(x + (lado - arte) / 2), top: Math.round(y + (lado - arte) / 2 - 2) });
  // ×quantidade no canto de cima à direita.
  const tq = lado > 100 ? 16 : 14;
  const q = await texto(`×${it.qtd.toLocaleString("pt-BR")}`, tq, "#FFFFFF");
  const aq = tq + 10;
  const lq = Math.min(lado + 6, q.w + 16);
  const xq = x + lado + 6 - lq;
  t.svg.push(`<rect x="${xq}" y="${y - 9}" width="${lq}" height="${aq}" rx="${aq / 2}" fill="${t.escuro}" stroke="#FFFFFF" stroke-width="2.5"/>`);
  const qq = q.w <= lq - 12 ? q : await linhaQueCabe(`×${it.qtd.toLocaleString("pt-BR")}`, tq, lq - 12, "#FFFFFF");
  t.pecas.push({ input: qq.input, left: Math.round(xq + lq / 2 - qq.w / 2), top: Math.round(y - 9 + aq / 2 - qq.h / 2) });
  // 💗 +N: o item sobe a afinidade de presente.
  if (it.afinidade && it.afinidade > 0) {
    const a = await texto(`+${it.afinidade}`, 13, "#FFFFFF");
    const la = a.w + 30;
    const xa = x + 5;
    const ya = y + lado - 27;
    t.svg.push(`<rect x="${xa}" y="${ya}" width="${la}" height="22" rx="11" fill="${tom(t.cor, -0.15)}" stroke="#FFFFFF" stroke-width="2"/>`,
      coracao(xa + 12, ya + 11, 15, 0, "#FFFFFF"));
    t.pecas.push({ input: a.input, left: Math.round(xa + 21), top: Math.round(ya + 11 - a.h / 2) });
  }
  await nomeCentrado(t, it.nome, lado > 100 ? 16 : 14, t.escuro, x + lado / 2, y + lado + 2, lado + 6);
}

/** Carimbo de borracha (texto em caixa dupla, girado), centrado em (cx, cy). */
export async function carimbo(t: Tela, s: string, cor: string, cx: number, cy: number, giro = -10, tam = 30): Promise<void> {
  const r = await texto(s, tam, cor, 2);
  const l = r.w + 44;
  const a = r.h + 24;
  const borda = Buffer.from(`<svg width="${l}" height="${a}" xmlns="http://www.w3.org/2000/svg">` +
    `<rect x="4" y="4" width="${l - 8}" height="${a - 8}" rx="14" fill="#FFFFFF" fill-opacity="0.86" stroke="${cor}" stroke-width="5"/>` +
    `<rect x="11" y="11" width="${l - 22}" height="${a - 22}" rx="9" fill="none" stroke="${cor}" stroke-width="1.8" opacity="0.75"/></svg>`);
  const base = await sharp(borda).composite([{ input: r.input, left: 22, top: Math.round((a - r.h) / 2) }]).png().toBuffer();
  const g = await sharp(base).rotate(giro, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true });
  t.pecas.push({ input: g.data, left: Math.round(cx - g.info.width / 2), top: Math.round(cy - g.info.height / 2) });
}

// ---------------- O presente ----------------

const ALTURA_CAB = 100;
const Y_CORPO = 24 + ALTURA_CAB + 22;
const COLUNA = 300; // envelope e bilhete
const ZONA = UTIL - COLUNA - 20; // a caixa (e a tampa)
const X_COLUNA = PAD + ZONA + 20;
const TAMPA = 236;
const MOLDURA = 40; // borda da caixa até a grade
const GAP = 16;
const NOME = 48; // altura do nome embaixo da casa

/** Cabeçalho: os dois retratos (de quem dá e de quem recebe) com o 🎁 entre eles, título, linha e pílulas. */
async function cabecalho(t: Tela, p: Presente): Promise<void> {
  const y = 24;
  t.svg.push(cartao(t, PAD, y, UTIL, ALTURA_CAB, 50));
  const raio = 34;
  const cy = y + ALTURA_CAB / 2;
  await retratoRedondo(t, p.de, PAD + 20 + raio, cy, raio, tom(t.cor, 0.45));
  await retratoRedondo(t, p.para, PAD + 20 + raio * 3 - 10, cy, raio, t.cor);
  t.svg.push(`<circle cx="${PAD + 20 + raio * 2 - 5}" cy="${cy + raio - 4}" r="17" fill="#FFFFFF"/>`);
  await porIcone(t, "🎁", 26, PAD + 20 + raio * 2 - 18, cy + raio - 17);
  let direita = PAD + UTIL - 18;
  for (const c of [...p.chips].reverse()) {
    const l = await larguraDaPilula(c.emoji, c.texto, 19, 40, 300);
    direita -= l;
    await pilula(t, c.emoji, c.texto, direita, cy - 20, { tam: 19, altura: 40, max: 300 });
    direita -= 8;
  }
  const x = PAD + 20 + raio * 4 + 8;
  const max = direita - x - 12;
  await escrever(t, p.titulo, 32, t.escuro, x, y + 14, max);
  if (p.sub.trim()) await escrever(t, p.sub, 19, t.suave, x + 1, y + 62, max);
}

/** Caixa ABERTA vista de cima: aro com poá, paredes de dentro, papel de seda e a grade dos itens. Devolve a altura. */
async function caixaAberta(t: Tela, p: Presente, x: number, y: number, l: number, colunas: number, linhas: number): Promise<number> {
  const lado = Math.floor((l - 2 * MOLDURA - (colunas - 1) * GAP) / colunas);
  const passo = lado + NOME + 10;
  const a = MOLDURA + 10 + linhas * passo;
  const aro = t.cor;
  const parede = tom(t.cor, -0.22);
  const seda = tom(t.cor, 0.9);
  t.svg.push(
    `<defs><pattern id="poa" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="3.6" fill="#FFFFFF" opacity="0.55"/><circle cx="19" cy="19" r="3.6" fill="#FFFFFF" opacity="0.55"/></pattern></defs>`,
    `<rect x="${x}" y="${y + 8}" width="${l}" height="${a}" rx="30" fill="${t.escuro}" opacity="0.14"/>`,
    `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="30" fill="${aro}"/><rect x="${x}" y="${y}" width="${l}" height="${a}" rx="30" fill="url(#poa)"/>`,
    // As paredes de dentro (mais escuras em cima e à esquerda: a luz vem de baixo).
    `<rect x="${x + 16}" y="${y + 16}" width="${l - 32}" height="${a - 32}" rx="18" fill="${parede}"/>`,
    `<rect x="${x + 26}" y="${y + 28}" width="${l - 46}" height="${a - 48}" rx="14" fill="${seda}"/>`,
    // Papel de seda: dobras saindo pelos cantos e vincos claros.
    `<path d="M${x + 10} ${y + 46} L${x + 54} ${y + 12} L${x + 70} ${y + 40} Z" fill="#FFFFFF" opacity="0.85"/>`,
    `<path d="M${x + l - 12} ${y + a - 50} L${x + l - 60} ${y + a - 12} L${x + l - 74} ${y + a - 42} Z" fill="#FFFFFF" opacity="0.85"/>`,
    `<path d="M${x + l - 70} ${y + 14} L${x + l - 14} ${y + 30} L${x + l - 52} ${y + 46} Z" fill="#FFFFFF" opacity="0.6"/>`,
    `<path d="M${x + 40} ${y + a * 0.55} Q${x + l * 0.3} ${y + a * 0.45} ${x + l * 0.55} ${y + a * 0.62} T${x + l - 36} ${y + a * 0.5}" stroke="#FFFFFF" stroke-width="3" fill="none" opacity="0.7"/>`,
  );
  const x0 = x + MOLDURA;
  const y0 = y + MOLDURA + 4;
  for (let k = 0; k < colunas * linhas; k++) {
    await casaDoItem(t, p.itens[k], x0 + (k % colunas) * (lado + GAP), y0 + Math.floor(k / colunas) * passo, lado, k);
  }
  if (!p.itens.length) {
    const frase = p.dinheiro ? "Só Mi-Yens: estão no envelope" : p.vazio;
    const f = await linhaQueCabe(frase, 22, l - 160, t.escuro);
    const cy = y + a / 2;
    t.svg.push(`<rect x="${x + l / 2 - f.w / 2 - 34}" y="${cy - 34}" width="${f.w + 68}" height="68" rx="34" fill="#FFFFFF" stroke="${tom(t.cor, 0.3)}" stroke-width="3"/>`,
      sakura(x + l / 2 - f.w / 2 - 34, cy - 28, 15, 20, t.cor, "#FFFFFF"));
    t.pecas.push({ input: f.input, left: Math.round(x + l / 2 - f.w / 2), top: Math.round(cy - f.h / 2) });
  }
  return a;
}

/** A tampa com o laço (fechado e entregue) e a etiqueta "De / Para" embaixo. */
async function tampa(t: Tela, p: Presente, x: number, y: number, a: number): Promise<void> {
  const l = TAMPA - 16;
  const tl = 184;
  const ta = 150;
  const cx = x + l / 2;
  const cy = y + 20 + ta / 2;
  const fita = "#FFFFFF";
  const sombraFita = tom(t.cor, -0.3);
  t.svg.push(
    `<g transform="rotate(-7 ${cx} ${cy})">` +
    `<rect x="${cx - tl / 2}" y="${cy - ta / 2 + 8}" width="${tl}" height="${ta}" rx="20" fill="${t.escuro}" opacity="0.16"/>` +
    `<rect x="${cx - tl / 2}" y="${cy - ta / 2}" width="${tl}" height="${ta}" rx="20" fill="${t.cor}"/>` +
    `<rect x="${cx - tl / 2}" y="${cy - ta / 2}" width="${tl}" height="${ta}" rx="20" fill="url(#poa)"/>` +
    `<rect x="${cx - tl / 2 + 8}" y="${cy - ta / 2 + 8}" width="${tl - 16}" height="${ta - 16}" rx="14" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-dasharray="7 6" opacity="0.7"/>` +
    `<rect x="${cx - 13}" y="${cy - ta / 2}" width="26" height="${ta}" fill="${fita}" stroke="${sombraFita}" stroke-width="1.5" opacity="0.95"/>` +
    `<rect x="${cx - tl / 2}" y="${cy - 13}" width="${tl}" height="26" fill="${fita}" stroke="${sombraFita}" stroke-width="1.5" opacity="0.95"/>` +
    // O laço: duas alças, as pontas e o nó.
    `<path d="M${cx} ${cy} C${cx - 20} ${cy + 26} ${cx - 34} ${cy + 46} ${cx - 26} ${cy + 58} L${cx - 12} ${cy + 50} Z" fill="${fita}" stroke="${sombraFita}" stroke-width="2.5"/>` +
    `<path d="M${cx} ${cy} C${cx + 20} ${cy + 26} ${cx + 34} ${cy + 46} ${cx + 26} ${cy + 58} L${cx + 12} ${cy + 50} Z" fill="${fita}" stroke="${sombraFita}" stroke-width="2.5"/>` +
    `<path d="M${cx} ${cy} C${cx - 30} ${cy - 44} ${cx - 72} ${cy - 30} ${cx - 58} ${cy - 4} C${cx - 48} ${cy + 14} ${cx - 20} ${cy + 8} ${cx} ${cy} Z" fill="${fita}" stroke="${sombraFita}" stroke-width="2.5"/>` +
    `<path d="M${cx} ${cy} C${cx + 30} ${cy - 44} ${cx + 72} ${cy - 30} ${cx + 58} ${cy - 4} C${cx + 48} ${cy + 14} ${cx + 20} ${cy + 8} ${cx} ${cy} Z" fill="${fita}" stroke="${sombraFita}" stroke-width="2.5"/>` +
    `<path d="M${cx - 44} ${cy - 10} Q${cx - 28} ${cy - 20} ${cx - 12} ${cy - 4}" stroke="${sombraFita}" stroke-width="2" fill="none" opacity="0.6"/>` +
    `<path d="M${cx + 44} ${cy - 10} Q${cx + 28} ${cy - 20} ${cx + 12} ${cy - 4}" stroke="${sombraFita}" stroke-width="2" fill="none" opacity="0.6"/>` +
    `<circle cx="${cx}" cy="${cy}" r="13" fill="${fita}" stroke="${sombraFita}" stroke-width="2.5"/>` +
    `</g>`,
    brilho(cx + tl / 2 - 6, cy - ta / 2 + 4, 10, "#FFFFFF"), brilho(cx - tl / 2 + 10, cy + ta / 2 - 6, 7, "#FFFFFF", 0.85),
  );
  if (p.modo === "entregue") await carimbo(t, "ENTREGUE", VERDE, cx, cy + 6, -12, 28);
  // A etiqueta, presa por um barbante.
  const ey = y + 20 + ta + 40;
  const ea = Math.min(150, a - (ey - y));
  t.svg.push(`<path d="M${cx + 30} ${cy + ta / 2 - 6} Q${cx + 50} ${ey - 20} ${cx} ${ey + 6}" stroke="${t.suave}" stroke-width="2.5" fill="none" stroke-dasharray="1 0"/>`,
    cartao(t, x + 6, ey, l - 12, ea, 18, tom(t.cor, 0.5)),
    `<circle cx="${cx}" cy="${ey + 12}" r="5" fill="none" stroke="${t.suave}" stroke-width="2.5"/>`);
  const linha = async (rotulo: string, nome: string, yy: number) => {
    await escrever(t, rotulo, 15, t.suave, x + 24, yy);
    await escrever(t, nome, 20, t.escuro, x + 24, yy + 20, l - 48);
  };
  await linha("De", p.de.nome, ey + 26);
  await linha("Para", p.para.nome, ey + 26 + Math.max(52, (ea - 30) / 2));
}

/** O envelope dos Mi-Yens (fechado com o selo de coração). */
async function envelope(t: Tela, dinheiro: string | null, x: number, y: number, l: number, a: number): Promise<void> {
  const papel = dinheiro ? tom(t.cor, 0.78) : "#F1ECEF";
  const aba = dinheiro ? tom(t.cor, 0.6) : "#E4DBE0";
  const linhaCor = dinheiro ? tom(t.cor, 0.35) : "#D2C6CD";
  t.svg.push(
    `<rect x="${x}" y="${y + 6}" width="${l}" height="${a}" rx="18" fill="${t.escuro}" opacity="0.12"/>`,
    `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="18" fill="${papel}"/>`,
    `<path d="M${x + 6} ${y + a - 6} L${x + l / 2} ${y + a * 0.5} L${x + l - 6} ${y + a - 6}" stroke="${linhaCor}" stroke-width="2.5" fill="none"/>`,
    `<path d="M${x + 4} ${y + 10} Q${x + 4} ${y + 2} ${x + 16} ${y + 2} H${x + l - 16} Q${x + l - 4} ${y + 2} ${x + l - 4} ${y + 10} L${x + l / 2 + 14} ${y + a * 0.5 - 6} Q${x + l / 2} ${y + a * 0.5 + 6} ${x + l / 2 - 14} ${y + a * 0.5 - 6} Z" fill="${aba}"/>`,
  );
  if (dinheiro) t.svg.push(coracao(x + l / 2, y + a * 0.5 - 4, 46, 0, t.cor), coracao(x + l / 2 - 7, y + a * 0.5 - 12, 12, -20, "#FFFFFF", 0.5));
  // A etiqueta do valor.
  const ly = y + a - 50;
  t.svg.push(`<rect x="${x + 18}" y="${ly}" width="${l - 36}" height="38" rx="19" fill="#FFFFFF" opacity="${dinheiro ? 0.96 : 0.8}"/>`);
  await porIcone(t, "💴", 26, x + 30, ly + 6, !dinheiro);
  await escrever(t, dinheiro ?? "sem Mi-Yens", dinheiro ? 20 : 17, dinheiro ? t.escuro : "#8F8089", x + 64, ly + (dinheiro ? 7 : 9), l - 36 - 60);
}

/** O bilhete: cartãozinho com margem de caderno e fita washi, assinado. */
async function bilhete(t: Tela, p: Presente, x: number, y: number, l: number, a: number): Promise<void> {
  if (!p.bilhete) {
    t.svg.push(`<rect x="${x + 2}" y="${y + 2}" width="${l - 4}" height="${a - 4}" rx="20" fill="#FFFFFF" fill-opacity="0.5" stroke="${tom(t.cor, 0.25)}" stroke-width="2.5" stroke-dasharray="8 7"/>`);
    await porIcone(t, "💌", 44, x + l / 2 - 22, y + a / 2 - 46, true);
    const f = await linhaQueCabe(p.modo === "montando" ? "Bilhete: opcional" : "Sem bilhete", 18, l - 40, "#8F8089");
    t.pecas.push({ input: f.input, left: Math.round(x + l / 2 - f.w / 2), top: Math.round(y + a / 2 + 8) });
    return;
  }
  t.svg.push(
    cartao(t, x, y, l, a, 20),
    `<path d="M${x + 34} ${y + 8} V${y + a - 8}" stroke="${tom(t.cor, 0.45)}" stroke-width="2" opacity="0.7"/>`,
    `<rect x="${x + l / 2 - 50}" y="${y - 12}" width="100" height="26" rx="4" fill="${tom(t.cor, 0.45)}" opacity="0.75" transform="rotate(-4 ${x + l / 2} ${y})"/>`,
    sakura(x + l - 24, y + a - 24, 12, 30, tom(t.cor, 0.45), "#FFFFFF", 0.8),
  );
  await porIcone(t, "💌", 30, x + 46, y + 16);
  await escrever(t, "Bilhete", 17, t.suave, x + 84, y + 21);
  // Palavra sem espaço maior que a linha ("kkkkkkkk..."): ganha pontos de quebra invisíveis, senão vaza do cartão.
  const quebravel = p.bilhete.replace(/\S{16}/g, (s) => `${s}​`);
  await escreverParagrafo(t, quebravel, 18, t.escuro, x + 46, y + 56, l - 66, a - 56 - 44);
  await escreverDireita(t, `— ${p.de.nome}`, 16, t.suave, x + l - 44, y + a - 34, l - 90);
}

export async function desenharPresente(corNumero: number, p: Presente): Promise<Buffer> {
  const t = novaTela(corNumero);
  await cabecalho(t, p);
  const comTampa = p.modo !== "montando";
  const colunas = comTampa ? 4 : 5;
  const linhas = Math.max(2, Math.min(3, Math.ceil(p.itens.length / colunas)));
  const xCaixa = PAD + (comTampa ? TAMPA : 0);
  const a = await caixaAberta(t, p, xCaixa, Y_CORPO, ZONA - (comTampa ? TAMPA : 0), colunas, linhas);
  // A tampa e a etiqueta (~370 de altura) no meio da altura da caixa.
  if (comTampa) await tampa(t, p, PAD, Y_CORPO + Math.max(0, Math.floor((a - 370) / 2)), Math.min(a, 370));
  const aEnvelope = 150;
  await envelope(t, p.dinheiro, X_COLUNA, Y_CORPO, COLUNA, aEnvelope);
  await bilhete(t, p, X_COLUNA, Y_CORPO + aEnvelope + 18, COLUNA, a - aEnvelope - 18);
  return fechar(t, Math.min(820, Y_CORPO + a + 34));
}
