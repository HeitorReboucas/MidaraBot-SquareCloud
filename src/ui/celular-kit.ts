// KIT das telas do celular em imagem (26/11/2026, pedido do dono: "telas do celular com imagem, na proporção
// 1:2; o que dá para ver na tela não fica em texto no chat"). Tudo que é de celular em pé usa este kit:
//   - telaDeApp(): a moldura (aparelho, barra de status e a barra do app com ícone, nome e uma linha);
//   - lista(): a lista padrão (cartõezinhos com ícone, título, linha de baixo, valor à direita, selo de
//     notificação), com a BARRA DE ROLAGEM quando a lista tem mais do que cabe;
//   - resumo(): caixinhas lado a lado (saldo, vagas...); vazio(): o desenho de "nada por aqui";
//   - fecharTela(): junta tudo num PNG 600 × 1200.
// A tela inicial (celular-imagem.ts) e a conversa deitada (chat-imagem.ts) têm desenho próprio.

import { readFileSync } from "node:fs";
import sharp from "sharp";
import { HEX_PESSOAL_PADRAO, brilho, caber, hex, paragrafo, sakura, semEmoji, texto, tom, type TextoDesenhado } from "./banner.ts";
import { pngDoEmoji } from "./icone.ts";

export const L = 600;
export const A = 1200;
/** Área de conteúdo (abaixo da barra do app, acima do traço de "home"). */
export const AREA = { x: 76, y: 196, l: 448, a: 924 } as const;
export const FIM = AREA.y + AREA.a;
/** Cor do texto corrido (marrom-berry, lê em cima de branco e de pastel). */
export const TINTA = "#4A3B47";
export const VERDE = "#3F8F5A";
export const VERMELHO = "#C2415B";

export type Peca = sharp.OverlayOptions;
export interface Tela { cor: string; escuro: string; suave: string; pecas: Peca[]; svg: string[] }

export function luz(cor: string): number {
  const n = parseInt(cor.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
/** A cor da tela: neutra demais (branco/preto) fica no rosa. */
export function corDaTela(cor: number): string {
  const base = hex(cor);
  return luz(base) > 0.78 || luz(base) < 0.12 ? HEX_PESSOAL_PADRAO : base;
}

/** Escapa texto que vai dentro de SVG. */
export const xml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Uma linha que cabe em `max`: encolhe a fonte até 80%; se ainda não couber, corta com reticências. */
export async function linhaQueCabe(s: string, tam: number, max: number, cor: string, espacamento = 0): Promise<TextoDesenhado> {
  const limpo = (semEmoji(s) || " ").replace(/\s*\n\s*/g, " ");
  const r = await texto(limpo, tam, cor, espacamento);
  if (r.w <= max) return r;
  if ((tam * max) / r.w >= tam * 0.8) return caber(limpo, tam, max, cor, espacamento);
  const menor = Math.round(tam * 0.85);
  const cheio = await texto(limpo, menor, cor, espacamento);
  let n = Math.max(1, Math.floor((limpo.length * max) / cheio.w) - 1);
  for (;;) {
    const c = await texto(`${limpo.slice(0, n).trimEnd()}…`, menor, cor, espacamento);
    if (c.w <= max || n <= 1) return c;
    n -= Math.max(1, Math.ceil(n * 0.06));
  }
}
/** Desenha um texto e põe na tela. `max`: largura máxima (encolhe ou corta). Devolve o tamanho. */
export async function escrever(t: Tela, s: string, tam: number, cor: string, x: number, y: number, max?: number, espacamento = 0): Promise<TextoDesenhado> {
  const r = max ? await linhaQueCabe(s, tam, max, cor, espacamento) : await texto(semEmoji(s) || " ", tam, cor, espacamento);
  t.pecas.push({ input: r.input, left: Math.round(x), top: Math.round(y) });
  return r;
}
/** Texto alinhado à direita, terminando em `xDireita`. */
export async function escreverDireita(t: Tela, s: string, tam: number, cor: string, xDireita: number, y: number, max?: number): Promise<TextoDesenhado> {
  const r = max ? await linhaQueCabe(s, tam, max, cor) : await texto(semEmoji(s) || " ", tam, cor);
  t.pecas.push({ input: r.input, left: Math.round(xDireita - r.w), top: Math.round(y) });
  return r;
}
/** Parágrafo com quebra; corta na altura máxima (com reticências) se passar. Devolve a altura usada. */
export async function escreverParagrafo(t: Tela, s: string, tam: number, cor: string, x: number, y: number, largura: number, alturaMax: number): Promise<number> {
  let tamanho = tam;
  let p = await paragrafo(semEmoji(s) || " ", tamanho, cor, largura);
  // Encolhe um pouco antes de cortar.
  while (p.h > alturaMax && tamanho > Math.max(15, tam - 6)) {
    tamanho -= 2;
    p = await paragrafo(semEmoji(s) || " ", tamanho, cor, largura);
  }
  const h = Math.min(p.h, alturaMax);
  const input = p.h > alturaMax ? await sharp(p.input).extract({ left: 0, top: 0, width: p.w, height: h }).png().toBuffer() : p.input;
  t.pecas.push({ input, left: Math.round(x), top: Math.round(y) });
  return h;
}

/** O emoji em arte (própria do projeto ou Twemoji); null se não tiver. */
export async function icone(emoji: string, lado: number, cinza = false): Promise<Buffer | null> {
  const ic = await pngDoEmoji(emoji, Math.round(lado)).catch(() => null);
  return ic && cinza ? sharp(ic).grayscale().png().toBuffer() : ic;
}
export async function porIcone(t: Tela, emoji: string, lado: number, x: number, y: number, cinza = false): Promise<void> {
  const ic = await icone(emoji, lado, cinza);
  if (ic) t.pecas.push({ input: ic, left: Math.round(x), top: Math.round(y) });
}

/** Foto recortada (cantos redondos; r = metade = círculo). Sem foto: o emoji num fundo da cor. */
export async function recorte(caminho: string | null, emoji: string, cor: string, l: number, a: number, r: number, fit: "cover" | "contain" = "cover"): Promise<Buffer> {
  const mascara = Buffer.from(`<svg width="${l}" height="${a}"><rect width="${l}" height="${a}" rx="${r}" fill="#fff"/></svg>`);
  let base: Buffer;
  try {
    if (!caminho) throw new Error("sem foto");
    base = await sharp(readFileSync(caminho), { animated: false })
      .resize(l, a, { fit, position: "top", background: tom(cor, 0.85) }).flatten({ background: tom(cor, 0.85) }).png().toBuffer();
  } catch {
    const ic = await icone(emoji, Math.min(l, a) * 0.55);
    base = await sharp({ create: { width: l, height: a, channels: 4, background: tom(cor, 0.7) } })
      .composite(ic ? [{ input: ic, gravity: "center" }] : []).png().toBuffer();
  }
  return sharp(base).composite([{ input: mascara, blend: "dest-in" }]).png().toBuffer();
}

// ---------------- Moldura ----------------

/** Começa uma tela de app: moldura, papel de parede claro, barra de status e a barra do app. */
export async function telaDeApp(corNumero: number, hora: string, app: { nome: string; emoji: string }, sub: string): Promise<Tela> {
  const cor = corDaTela(corNumero);
  const escuro = tom(cor, -0.62);
  const suave = tom(cor, -0.38);
  const t: Tela = { cor, escuro, suave, pecas: [], svg: [] };
  await escrever(t, hora, 22, escuro, 92, 54);
  await porIcone(t, app.emoji, 58, 84, 107);
  await escrever(t, app.nome, 32, escuro, 156, 104, 300);
  await escrever(t, sub, 20, suave, 158, 146, 330);
  t.svg.push(
    `<rect x="36" y="16" width="528" height="1168" rx="64" fill="${tom(cor, -0.7)}"/>`,
    `<rect x="42" y="22" width="516" height="1156" rx="60" fill="${tom(cor, -0.55)}"/>`,
    `<g clip-path="url(#tela)">`,
    `<rect x="56" y="36" width="488" height="1128" fill="url(#g)"/><rect x="56" y="36" width="488" height="1128" fill="url(#po)"/>`,
    `<rect x="236" y="48" width="128" height="30" rx="15" fill="#1E1820"/>`,
    sinal(410, 58, escuro), bateria(452, 58, escuro),
    `<rect x="68" y="92" width="464" height="92" rx="28" fill="#FFFFFF" opacity="0.92"/>`,
    sakura(500, 138, 16, 20, tom(cor, 0.55), "#FFFFFF"),
  );
  return t;
}

export function bateria(x: number, y: number, cor: string): string {
  return `<rect x="${x}" y="${y}" width="34" height="16" rx="4" fill="none" stroke="${cor}" stroke-width="2.5"/>` +
    `<rect x="${x + 34}" y="${y + 4}" width="4" height="8" rx="1.5" fill="${cor}"/><rect x="${x + 3}" y="${y + 3}" width="24" height="10" rx="2" fill="${cor}"/>`;
}
export function sinal(x: number, y: number, cor: string): string {
  return [0, 1, 2, 3].map((n) => `<rect x="${x + n * 8}" y="${y + 12 - n * 4}" width="5" height="${6 + n * 4}" rx="1.5" fill="${cor}"/>`).join("");
}

/** Fecha a tela: junta o fundo (com o que o app desenhou) e as peças. */
export async function fecharTela(t: Tela): Promise<Buffer> {
  const fundo = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="${tom(t.cor, 0.8)}"/><stop offset="1" stop-color="${tom(t.cor, 0.92)}"/></linearGradient>
      <pattern id="po" width="30" height="30" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2.4" fill="#FFFFFF" opacity="0.5"/></pattern>
      <clipPath id="tela"><rect x="56" y="36" width="488" height="1128" rx="46"/></clipPath>
    </defs>
    ${t.svg.join("")}
    ${brilho(522, 1150, 7, "#FFFFFF")}<rect x="230" y="1146" width="140" height="6" rx="3" fill="${t.escuro}" opacity="0.6"/>
    </g>
  </svg>`;
  return recortarCelular(await sharp(Buffer.from(fundo)).composite(t.pecas).png().toBuffer());
}

/**
 * Corta a margem vazia em volta do aparelho (pedido do dono, 26/11/2026: "a tela do celular está meio pequena"):
 * o Discord encaixa a imagem pelo tamanho dela, então margem vazia é tela menor. Em pé: 528 × 1168
 * (proporção de celular de hoje); deitado: 1168 × 648.
 */
export const recortarCelular = (png: Buffer) => sharp(png).extract({ left: 36, top: 16, width: 528, height: 1168 }).png().toBuffer();
export const recortarDeitado = (png: Buffer) => sharp(png).extract({ left: 16, top: 16, width: 1168, height: 648 }).png().toBuffer();

// ---------------- Peças prontas ----------------

/** Cartão branco (o "card" dos apps). */
export const cartaoBranco = (x: number, y: number, l: number, a: number, r = 22, opac = 0.93) =>
  `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="${r}" fill="#FFFFFF" opacity="${opac}"/>`;

/** Rótulo pequeno e espaçado (ex.: "ÚLTIMAS MOVIMENTAÇÕES"). Devolve a altura. */
export async function rotulo(t: Tela, s: string, x: number, y: number): Promise<number> {
  const r = await escrever(t, s.toUpperCase(), 16, t.suave, x, y, AREA.l - (x - AREA.x), 2);
  return r.h;
}

/** Caixinhas lado a lado (rótulo em cima, valor grande). Devolve o y de baixo. */
export async function resumo(t: Tela, y: number, itens: readonly { rotulo: string; valor: string; cor?: string }[], altura = 92): Promise<number> {
  const gap = 12;
  const l = (AREA.l - gap * (itens.length - 1)) / itens.length;
  for (const [n, it] of itens.entries()) {
    const x = AREA.x + n * (l + gap);
    t.svg.push(cartaoBranco(x, y, l, altura, 20));
    await escrever(t, it.rotulo.toUpperCase(), 14, t.suave, x + 16, y + 14, l - 28, 1);
    await escrever(t, it.valor, itens.length > 2 ? 22 : 27, it.cor ?? t.escuro, x + 16, y + 42, l - 28);
  }
  return y + altura;
}

/** "Nada por aqui": o desenho grande e a frase, no meio da área. */
export async function vazio(t: Tela, emoji: string, frase: string, y = AREA.y + 160): Promise<void> {
  t.svg.push(`<circle cx="${L / 2}" cy="${y + 90}" r="118" fill="#FFFFFF" opacity="0.7"/>`, sakura(L / 2 + 96, y + 10, 22, 15, tom(t.cor, 0.4), "#FFFFFF", 0.8));
  await porIcone(t, emoji, 170, L / 2 - 85, y + 5);
  const p = await paragrafo(semEmoji(frase), 24, t.escuro, AREA.l - 40);
  t.pecas.push({ input: p.input, left: Math.round(L / 2 - p.w / 2), top: y + 240 });
}

// ---------------- Lista ----------------

export interface LinhaDaLista {
  emoji?: string;
  /** Foto (retrato, miniatura): no lugar do emoji, redonda. */
  foto?: string | null;
  titulo: string;
  sub?: string;
  /** Valor à direita (preço, saldo, hora). */
  direita?: string;
  corDireita?: string;
  /** Selo vermelho de "novo" no ícone. */
  selo?: number;
  /** Apagada (esgotado, bloqueado, encerrado). */
  apagada?: boolean;
  /** Contorno na cor do app (você, o selecionado). */
  destaque?: boolean;
  /** Número no canto (para achar no menu). */
  numero?: number;
}
export interface OpcoesDaLista {
  linhas: readonly LinhaDaLista[];
  /** De onde a lista começa (y); o padrão é o topo da área. */
  y?: number;
  /** Altura de cada linha (cartão + espaço). */
  altura?: number;
  /** Rolagem: a primeira linha mostrada e o total (desenha a barra de rolagem). */
  posicao?: { inicio: number; total: number };
  vazio?: { emoji: string; frase: string };
}

/** Altura padrão de uma linha da lista (cartão + espaço). Letras maiores (pedido do dono, 26/11/2026: "tela meio pequena"). */
export const ALTURA_DA_LINHA = 106;
/** Quantas linhas cabem do y até o fim da área. */
export const cabem = (y: number = AREA.y, altura = ALTURA_DA_LINHA) => Math.max(1, Math.floor((FIM - y + 8) / altura));

/** A lista padrão dos apps. Desenha até onde couber; devolve quantas linhas desenhou. */
export async function lista(t: Tela, o: OpcoesDaLista): Promise<number> {
  const y0 = o.y ?? AREA.y;
  const alt = o.altura ?? ALTURA_DA_LINHA;
  const cartao = alt - 10;
  if (!o.linhas.length) {
    if (o.vazio) await vazio(t, o.vazio.emoji, o.vazio.frase, Math.min(y0 + 60, FIM - 420));
    return 0;
  }
  const rolar = !!o.posicao && o.posicao.total > o.linhas.length;
  const largura = AREA.l - (rolar ? 16 : 0);
  const max = cabem(y0, alt);
  const lado = Math.min(64, cartao - 20);
  let n = 0;
  for (const ln of o.linhas.slice(0, max)) {
    const y = y0 + n * alt;
    const x = AREA.x;
    t.svg.push(`<rect x="${x}" y="${y}" width="${largura}" height="${cartao}" rx="22" fill="#FFFFFF" opacity="${ln.apagada ? 0.6 : 0.93}"${ln.destaque ? ` stroke="${t.cor}" stroke-width="4"` : ""}/>`);
    const ix = x + 12;
    const iy = y + (cartao - lado) / 2;
    if (ln.foto !== undefined) {
      const f = await recorte(ln.foto, ln.emoji ?? "🌸", t.cor, lado, lado, lado / 2);
      t.pecas.push({ input: ln.apagada ? await sharp(f).grayscale().png().toBuffer() : f, left: Math.round(ix), top: Math.round(iy) });
    } else if (ln.emoji) {
      t.svg.push(`<rect x="${ix}" y="${iy}" width="${lado}" height="${lado}" rx="${lado * 0.28}" fill="${tom(t.cor, 0.78)}"/>`);
      await porIcone(t, ln.emoji, lado * 0.78, ix + lado * 0.11, iy + lado * 0.11, ln.apagada);
    }
    if (ln.selo) {
      t.svg.push(`<circle cx="${ix + lado - 2}" cy="${iy + 4}" r="15" fill="#E0475B" stroke="#FFFFFF" stroke-width="3"/>`);
      const s = await texto(ln.selo > 9 ? "9+" : String(ln.selo), 16, "#FFFFFF");
      t.pecas.push({ input: s.input, left: Math.round(ix + lado - 2 - s.w / 2), top: Math.round(iy + 4 - s.h / 2) });
    }
    const tx = ix + (ln.emoji || ln.foto !== undefined ? lado + 14 : 8);
    let dir = 0;
    if (ln.direita) {
      const d = await escreverDireita(t, ln.direita, 25, ln.corDireita ?? t.escuro, x + largura - 16, y + (ln.sub ? 14 : cartao / 2 - 16), 160);
      dir = d.w + 14;
    }
    const corTit = ln.apagada ? "#8A7A86" : t.escuro;
    if (ln.sub) {
      await escrever(t, ln.titulo, 26, corTit, tx, y + cartao / 2 - 36, x + largura - tx - 14 - dir);
      await escrever(t, ln.sub, 20, ln.apagada ? "#9A8C96" : t.suave, tx, y + cartao / 2 + 4, x + largura - tx - 16);
    } else {
      await escrever(t, ln.titulo, 26, corTit, tx, y + cartao / 2 - 17, x + largura - tx - 14 - dir);
    }
    if (ln.numero !== undefined) {
      const nn = await texto(String(ln.numero), 14, "#FFFFFF");
      t.svg.push(`<circle cx="${x + 6}" cy="${y + 6}" r="13" fill="${t.escuro}"/>`);
      t.pecas.push({ input: nn.input, left: Math.round(x + 6 - nn.w / 2), top: Math.round(y + 6 - nn.h / 2) });
    }
    n++;
  }
  if (rolar && o.posicao) barraDeRolagem(t, y0, Math.min(n * alt - 10, FIM - y0), o.posicao.inicio, n, o.posicao.total);
  return n;
}

/** Barra de rolagem à direita: onde você está numa lista de `total`. */
export function barraDeRolagem(t: Tela, y: number, altura: number, inicio: number, vistos: number, total: number): void {
  const x = AREA.x + AREA.l - 8;
  const polegar = Math.max(40, (altura * vistos) / Math.max(1, total));
  const topo = y + ((altura - polegar) * inicio) / Math.max(1, total - vistos);
  t.svg.push(
    `<rect x="${x}" y="${y}" width="8" height="${altura}" rx="4" fill="${t.escuro}" opacity="0.12"/>`,
    `<rect x="${x}" y="${Math.round(topo)}" width="8" height="${Math.round(polegar)}" rx="4" fill="${t.escuro}" opacity="0.55"/>`,
  );
}
