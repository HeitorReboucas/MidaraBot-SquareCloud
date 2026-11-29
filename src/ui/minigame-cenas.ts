// CENAS dos minigames em imagem (pedido do dono, 27/11/2026: os jogos refeitos "sem imagem ou painel não combinam"). Cada
// jogo desenha o lugar onde a coisa acontece, DEITADO (1200 de largura, como as outras telas), e os botões e menus ficam
// embaixo, no container. O arquivo recebe os dados prontos e não lê sistema (regra de src/ui/).
//   🎳 a pista do boliche (pinos de cima, setas A–G no chão como nas pistas de verdade, a linha reta de cada uma atravessando a
//      pista inteira, e o quadro com o desenho da regra do dominó)
//   ☕ o BALCÃO: o cenário ilustrado da loja, o cliente chibi, o balão da fala e o quadro (cardápio, tabela da casa). Serve ao
//      pedido do jeito do cliente (6 jogos), ao chá, à lavanderia e à patinação (a pista de gelo e a técnica)
//   🛫 a prancheta da inspeção antes do voo
//   🎤 a TV do karaokê, 🕹️ a tela do fliperama, 🎡 a barraca de tiro ao alvo
// Os clientes do balcão são chibis COM rosto (escolha do dono para os minigames; fora daqui, pessoa genérica continua
// silhueta lisa). Emoji cuja arte própria quer dizer outra coisa
// (🛞 é a moto, 🔋 o energético...) usa aqui a arte própria pelo NOME (`ARTE_DA_CENA`, lote 40); "rp:<nome>" pede uma arte
// direto pelo nome (os golpes e o chefão do fliperama, lote 41). Sem o arquivo, o Twemoji (`SO_TWEMOJI`).

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { brilho, escapar, paragrafoMarcado, sakura, semEmoji, tom } from "./banner.ts";
import { escrever, escreverDireita, type Tela } from "./celular-kit.ts";
import { pngDoEmoji, pngPeloNome } from "./icone.ts";

const L = 1200;
const TINTA = "#4A3B47";

/** Emojis com arte própria de OUTRO sentido: aqui saem no desenho comum (Twemoji). */
export const SO_TWEMOJI = new Set(["🌫️", "🛞", "🔋", "🫧", "📏", "📺", "🥛", "🍯", "🥤", "🌡️", "🌀"]);
/** Nas cenas, estes Unicode usam a arte própria feita para eles (lote 40), pelo nome. */
export const ARTE_DA_CENA: Readonly<Record<string, string>> = {
  "🛞": "pneu", "🔋": "bateria", "🌫️": "nevoa", "🫧": "lavagem", "♨️": "ferro_de_passar", "🌡️": "termometro",
  "🥛": "leite", "🍯": "calda", "🥤": "copo_tamanho", "📏": "tamanho_do_bolo", "🌀": "giro",
  // 🍓 e 🍑 são emojis de cargo de cor (ficam Unicode no servidor): a arte deles entra só aqui, na cena (lote 50).
  "🍓": "morango", "🍑": "pessego", "🏛️": "coluna_romana",
  // Lote 53 (lazer-emprego): o Unicode já tinha a arte de outra coisa (lupa de joalheiro, MiCoin, isotônico, energético).
  "🔭": "binoculo", "🪙": "ficha_de_fliperama", "🧊": "gelo", "⚡": "fura_fila",
};
async function porIcone(t: Tela, emoji: string, lado: number, x: number, y: number): Promise<void> {
  const nome = emoji.startsWith("rp:") ? emoji.slice(3) : ARTE_DA_CENA[emoji];
  const ic = (nome ? await pngPeloNome(nome, Math.round(lado)) : null) ?? await pngDoEmoji(emoji, Math.round(lado), SO_TWEMOJI.has(emoji)).catch(() => null);
  if (ic) t.pecas.push({ input: ic, left: Math.round(x), top: Math.round(y) });
}
/** Texto centrado em `cx`. */
async function centrado(t: Tela, s: string, tam: number, cor: string, cx: number, y: number, max?: number) {
  const r = await escrever(t, s, tam, cor, 0, 0, max);
  t.pecas.pop();
  t.pecas.push({ input: r.input, left: Math.round(cx - r.w / 2), top: Math.round(y) });
  return r;
}
const nova = (cor: string): Tela => ({ cor, escuro: tom(cor, -0.62), suave: tom(cor, -0.38), pecas: [], svg: [] });
async function fecharCena(t: Tela, A: number, fundo: string, defs = ""): Promise<Buffer> {
  const svg = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${fundo}${t.svg.join("")}</svg>`;
  return sharp(Buffer.from(svg)).composite(t.pecas).webp({ quality: 90 }).toBuffer();
}
/** Moldura tracejada de dentro (a mesma das outras telas). */
const moldura = (A: number, cor: string, opac = 0.7) =>
  `<rect x="8" y="8" width="${L - 16}" height="${A - 16}" rx="30" fill="none" stroke="${cor}" stroke-width="3" stroke-dasharray="10 7" opacity="${opac}"/>`;
/** "**negrito**" vira o nome na cor de destaque (o resto na tinta), para o balão da fala. */
const marcado = (s: string, destaque: string) =>
  escapar(semEmoji(s)).split("**").map((p, n) => `<span foreground="${n % 2 ? destaque : TINTA}">${p}</span>`).join("");

const PASTA_MINIGAMES = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "assets", "minigames");
const arquivoDe = (pasta: "cenarios" | "clientes" | "sprites", nome: string | undefined, ext: string) => {
  if (!nome) return null;
  const f = path.join(PASTA_MINIGAMES, pasta, `${nome}.${ext}`);
  return existsSync(f) ? f : null;
};

/** Tem o cenário ilustrado? (a cena esconde o enfeite desenhado em código quando tem) */
const temCenario = (nome: string) => !!arquivoDe("cenarios", nome, "webp");
/**
 * Fecha a cena em cima do CENÁRIO ilustrado (assets/minigames/cenarios/<nome>.webp, arte do Codex): o fundo, a camada SVG
 * da cena, os `extras` (o cliente do balcão) e os textos, com os cantos arredondados. Sem o arquivo, o fundo desenhado.
 */
/** `posicao`: que parte do cenário fica quando o corte é mais deitado que a arte ("top" guarda o alto e corta o de baixo). */
async function fecharNoCenario(t: Tela, A: number, nome: string, fundoReserva: string, defs = "", extras: sharp.OverlayOptions[] = [], posicao: "centre" | "top" = "centre", desfoque = 0): Promise<Buffer> {
  const cenario = arquivoDe("cenarios", nome, "webp");
  if (!cenario) return fecharCena(t, A, fundoReserva, defs);
  const camada = Buffer.from(`<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${t.svg.join("")}${moldura(A, "#FFFFFF", 0.75)}</svg>`);
  const corte = sharp(readFileSync(cenario)).resize(L, A, { fit: "cover", position: posicao });
  const fundo = await (desfoque ? corte.blur(desfoque) : corte).png().toBuffer();
  const pronto = await sharp(fundo).composite([{ input: camada }, ...extras, ...t.pecas]).png().toBuffer();
  const cantos = Buffer.from(`<svg width="${L}" height="${A}"><rect width="${L}" height="${A}" rx="36" fill="#fff"/></svg>`);
  return sharp(pronto).composite([{ input: cantos, blend: "dest-in" }]).webp({ quality: 90 }).toBuffer();
}

// ---------------- 🎳 Boliche: a pista ----------------

export interface PistaDoBoliche { emPe: readonly number[]; colunaDoPino: Readonly<Record<number, number>>; miras: readonly number[]; letras: readonly string[] }

export async function desenharPista(d: PistaDoBoliche): Promise<Buffer> {
  const A = 600;
  const t = nova("#B57BE0");
  // A pista em perspectiva: estreita no fundo (y0), larga perto (y1).
  const cx = 430, y0 = 70, y1 = A - 20, l0 = 300, l1 = 640;
  const largura = (y: number) => l0 + ((l1 - l0) * (y - y0)) / (y1 - y0);
  const xDa = (col: number, y: number) => cx + (col * largura(y)) / 7.4;
  const canaleta = 34;
  const borda = (lado: -1 | 1, extra: number) => `${cx + lado * (l0 / 2 + extra)},${y0} ${cx + lado * (l1 / 2 + extra * 1.6)},${y1}`;
  t.svg.push(
    `<polygon points="${borda(-1, canaleta)} ${borda(1, canaleta).split(" ").reverse().join(" ")}" fill="#6E6A7C"/>`,
    `<polygon points="${borda(-1, 0)} ${borda(1, 0).split(" ").reverse().join(" ")}" fill="url(#madeira)"/>`,
    ...Array.from({ length: 13 }, (_, n) => {
      const f = (n + 1) / 14 - 0.5;
      return `<line x1="${cx + f * l0}" y1="${y0}" x2="${cx + f * l1}" y2="${y1}" stroke="#C48E55" stroke-width="1.5" opacity="0.5"/>`;
    }),
    `<polygon points="${cx - l0 / 2},${y0} ${cx + l0 / 2},${y0} ${cx + largura(250) / 2},250 ${cx - largura(250) / 2},250" fill="#FFF4E2" opacity="0.35"/>`,
  );
  // As setas no chão e a LINHA RETA de cada uma até o fundo da pista (por onde a bola passa, por baixo dos pinos).
  const ySeta = 450;
  for (const [n, m] of d.miras.entries()) {
    const x = xDa(m, ySeta);
    t.svg.push(
      `<line x1="${x}" y1="${ySeta - 10}" x2="${xDa(m, y0 + 6)}" y2="${y0 + 6}" stroke="#FF5FA2" stroke-width="3" stroke-dasharray="4 9" opacity="0.6"/>`,
      `<polygon points="${x},${ySeta - 22} ${x - 14},${ySeta + 6} ${x + 14},${ySeta + 6}" fill="#FF5FA2" stroke="#FFFFFF" stroke-width="3"/>`,
      `<circle cx="${x}" cy="${ySeta + 44}" r="21" fill="#FFFFFF" stroke="#FF5FA2" stroke-width="4"/>`,
    );
    const r = await centrado(t, d.letras[n]!, 26, "#C2336F", x, 0);
    t.pecas.at(-1)!.top = Math.round(ySeta + 44 - r.h / 2);
  }
  // Os pinos, do fundo para a frente. Em pé = branco com listras (ou o sprite do Codex); caído = só a marca no chão.
  const arquivoDoPino = arquivoDe("sprites", "pino", "png");
  const pinoArte = arquivoDoPino ? readFileSync(arquivoDoPino) : null;
  const sprites: sharp.OverlayOptions[] = [];
  const FILEIRAS = [[7, 8, 9, 10], [4, 5, 6], [2, 3], [1]];
  const yDaFileira = [110, 150, 190, 230];
  for (const [f, fileira] of FILEIRAS.entries()) {
    const y = yDaFileira[f]!;
    const e = largura(y) / 300;
    for (const p of fileira) {
      const x = xDa(d.colunaDoPino[p]!, y);
      if (d.emPe.includes(p) && pinoArte) {
        // O pino em arte (sprite do Codex), com a base na linha da fileira.
        const alto = Math.round(78 * e);
        const img = await sharp(pinoArte).resize(alto, alto).png().toBuffer();
        t.svg.push(`<ellipse cx="${x}" cy="${y + 26 * e}" rx="${15 * e}" ry="${5 * e}" fill="#000000" opacity="0.22"/>`);
        sprites.push({ input: img, left: Math.round(x - alto / 2), top: Math.round(y + 28 * e - alto) });
      } else if (d.emPe.includes(p)) {
        t.svg.push(
          `<ellipse cx="${x}" cy="${y + 26 * e}" rx="${15 * e}" ry="${5 * e}" fill="#000000" opacity="0.18"/>`,
          `<path d="M${x - 6 * e},${y - 30 * e} C${x - 9 * e},${y - 16 * e} ${x - 16 * e},${y} ${x - 13 * e},${y + 22 * e} L${x + 13 * e},${y + 22 * e} C${x + 16 * e},${y} ${x + 9 * e},${y - 16 * e} ${x + 6 * e},${y - 30 * e} Z" fill="#FFFFFF" stroke="#8A7F96" stroke-width="2"/>`,
          `<circle cx="${x}" cy="${y - 36 * e}" r="${8 * e}" fill="#FFFFFF" stroke="#8A7F96" stroke-width="2"/>`,
          `<rect x="${x - 7.5 * e}" y="${y - 24 * e}" width="${15 * e}" height="${3.5 * e}" fill="#E0475B"/>`,
          `<rect x="${x - 8.5 * e}" y="${y - 18 * e}" width="${17 * e}" height="${3.5 * e}" fill="#E0475B"/>`,
        );
      } else {
        t.svg.push(`<circle cx="${x}" cy="${y + 14 * e}" r="${11 * e}" fill="none" stroke="#B98A5A" stroke-width="2.5" stroke-dasharray="4 4" opacity="0.8"/>`);
      }
    }
  }
  // O quadro à direita: quantos em pé e a regra.
  const qx = 830, qy = 70, ql = 340, qa = 460;
  t.svg.push(
    `<rect x="${qx}" y="${qy + 6}" width="${ql}" height="${qa}" rx="28" fill="#1B1030" opacity="0.35"/>`,
    `<rect x="${qx}" y="${qy}" width="${ql}" height="${qa}" rx="28" fill="#FFFFFF" opacity="0.95"/>`,
  );
  await porIcone(t, "🎳", 64, qx + 24, qy + 22);
  await escrever(t, "O spare", 36, "#5B2A86", qx + 100, qy + 26, ql - 120);
  await escrever(t, "sobraram pinos", 20, "#9A6BC0", qx + 102, qy + 70, ql - 120);
  await centrado(t, String(d.emPe.length), 80, "#C2336F", qx + ql / 2, qy + 120);
  await centrado(t, d.emPe.length === 1 ? "pino em pé" : "pinos em pé", 24, "#5B2A86", qx + ql / 2, qy + 236);
  // A regra do dominó em desenho: a linha passa no pino da frente, ele cai e derruba os dois de trás (setas).
  const mx = qx + 66, my = qy + 380;
  const pino = (x: number, y: number, caiu: boolean) =>
    `<circle cx="${x}" cy="${y}" r="13" fill="${caiu ? "#FFD3E4" : "#FFFFFF"}" stroke="${caiu ? "#C2336F" : "#8A7F96"}" stroke-width="3"/>`;
  const seta = (x1: number, y1: number, x2: number, y2: number) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#C2336F" stroke-width="3" marker-end="url(#ponta)"/>`;
  t.svg.push(
    `<line x1="${mx}" y1="${my + 62}" x2="${mx}" y2="${my - 70}" stroke="#FF5FA2" stroke-width="3" stroke-dasharray="4 7"/>`,
    `<circle cx="${mx}" cy="${my + 54}" r="11" fill="#FF5FA2"/>`,
    seta(mx - 8, my - 12, mx - 30, my - 38), seta(mx + 8, my - 12, mx + 30, my - 38),
    pino(mx, my, true), pino(mx - 38, my - 50, true), pino(mx + 38, my - 50, true),
  );
  const regra = await paragrafoMarcado(
    `<span foreground="${TINTA}">A bola derruba os pinos </span><span foreground="#C2336F">na linha</span><span foreground="${TINTA}">. Cada pino que cai derruba os </span><span foreground="#C2336F">dois logo atrás</span><span foreground="${TINTA}">.</span>`,
    20, ql - 150,
  );
  t.pecas.push({ input: regra.input, left: qx + 120, top: qy + 300 });
  t.svg.push(sakura(qx + ql - 30, qy + qa - 30, 16, 20, "#F7B6D8", "#FFFFFF", 0.9), brilho(qx + ql - 64, qy + qa - 52, 7, "#E7C8FF"));
  const defs = `<marker id="ponta" markerWidth="8" markerHeight="8" refX="5" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#C2336F"/></marker>` +
    `<linearGradient id="noite" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A1745"/><stop offset="1" stop-color="#4A2A6E"/></linearGradient>` +
    `<linearGradient id="madeira" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4D3A1"/><stop offset="1" stop-color="#E2AF72"/></linearGradient>`;
  const fundo = `<rect width="${L}" height="${A}" rx="36" fill="url(#noite)"/>` +
    Array.from({ length: 14 }, (_, n) => brilho(40 + ((n * 97) % 760), 20 + ((n * 53) % 60), 2 + (n % 3), "#FFD6F0", 0.7)).join("") +
    moldura(A, "#FF8CC6", 0.6);
  if (!temCenario("boliche")) {
    // Sem o salão ilustrado: os sprites entram como peças por cima do fundo desenhado.
    t.pecas.unshift(...sprites);
    return fecharCena(t, A, fundo, defs);
  }
  return fecharNoCenario(t, A, "boliche", fundo, defs, sprites);
}

// ---------------- ☕ O balcão: a pessoa, a fala e o quadro ----------------

export interface BalcaoDoPedido {
  /** O lugar: título do quadro, emoji, a cor da cena e o cenário ilustrado (assets/minigames/cenarios/<cenario>.webp). */
  lugar: { emoji: string; quadro: string; cor: string; cenario?: string };
  cliente: string;
  /** A arte do cliente (assets/minigames/clientes/<pessoa>.png); sem ela, a silhueta. */
  pessoa?: string;
  fala: string;
  /** O que o quadro mostra: por parte, as opções e a nota de cada uma. */
  notas: readonly { titulo: string; emoji: string; itens: readonly { nome: string; nota: string }[] }[];
  /** Largura do quadro (padrão 530; a tabela do chá e da lavanderia pede mais). */
  quadro?: number;
  /** O chão: o balcão de madeira (padrão) ou o gelo da pista. */
  chao?: "balcao" | "gelo";
  /** Linha pequena embaixo do balão (ex.: "Você montou: 7 pontos"). */
  rodape?: string;
  /** false: o balão é uma anotação (a queixa na ficha da triagem), sem as aspas de fala. */
  aspas?: boolean;
  /** Uma peça em cima do balcão, entre quem fala e o quadro (o drinque sendo montado, src/ui/drinque-imagem.ts). */
  objeto?: Buffer;
  /** Com `objeto`: a cena SEM ele fica guardada por esta chave, e a próxima escolha só cola o objeto por cima (rápido). */
  chaveDaBase?: string;
}

/** As cenas do balcão sem o objeto (as últimas 30), para a escolha seguinte só colar o copo. */
const BASES_DO_BALCAO = new Map<string, { img: Buffer; meio: number; pe: number; vao: number }>();
/** Cola o objeto no vão; se ele não cabe (cardápio comprido deixa o vão estreito), encolhe. */
async function colarObjeto(b: { img: Buffer; meio: number; pe: number; vao: number }, objeto: Buffer): Promise<Buffer> {
  let m = await sharp(objeto).metadata();
  if ((m.width ?? 0) > b.vao) {
    objeto = await sharp(objeto).resize({ width: Math.round(b.vao) }).png().toBuffer();
    m = await sharp(objeto).metadata();
  }
  return sharp(b.img).composite([{ input: objeto, left: Math.max(0, b.meio - Math.round((m.width ?? 0) / 2)), top: Math.max(0, b.pe - (m.height ?? 0)) }]).webp({ quality: 90 }).toBuffer();
}

// O BALCÃO ILUSTRADO (pedido do dono, 27/11/2026: "tá meio feio as telas"): o cenário da loja (arte do Codex, lote 43, em
// assets/minigames/cenarios/), o cliente CHIBI com rosto atrás do balcão (lote 42, assets/minigames/clientes/; o dono escolheu
// chibi com rosto para os clientes dos minigames), o balão da fala com a plaquinha do nome e o quadro num cartão com a cor da
// loja. Sem o cenário, o balcão desenhado em código (`desenharBalcaoSimples`).
export async function desenharBalcao(d: BalcaoDoPedido): Promise<Buffer> {
  const guardada = d.objeto && d.chaveDaBase ? BASES_DO_BALCAO.get(d.chaveDaBase) : undefined;
  if (guardada) return colarObjeto(guardada, d.objeto!);
  const cenario = arquivoDe("cenarios", d.lugar.cenario, "webp");
  if (!cenario) return desenharBalcaoSimples(d);
  const t = nova(d.lugar.cor);
  const forte = tom(d.lugar.cor, -0.25);
  const escuro = tom(d.lugar.cor, -0.55);
  // O quadro (direita): cartão claro com a faixa da cor da loja; a altura sai das notas.
  const ql = d.quadro ?? 480, qx = L - 28 - ql, linhaA = 32, tituloA = 42;
  let qa = 92;
  for (const s of d.notas) qa += tituloA + s.itens.length * linhaA + 8;
  const A = Math.max(675, qa + 56);
  const qy = Math.round((A - qa) / 2);
  t.svg.push(
    `<rect x="${qx}" y="${qy + 8}" width="${ql}" height="${qa}" rx="26" fill="#000000" opacity="0.22"/>`,
    `<rect x="${qx}" y="${qy}" width="${ql}" height="${qa}" rx="26" fill="#FFFCF8" opacity="0.96"/>`,
    `<path d="M${qx},${qy + 66} V${qy + 26} Q${qx},${qy} ${qx + 26},${qy} H${qx + ql - 26} Q${qx + ql},${qy} ${qx + ql},${qy + 26} V${qy + 66} Z" fill="${forte}"/>`,
    `<rect x="${qx + 10}" y="${qy + 76}" width="${ql - 20}" height="${qa - 86}" rx="18" fill="none" stroke="${tom(d.lugar.cor, 0.35)}" stroke-width="2" stroke-dasharray="6 6"/>`,
  );
  await porIcone(t, d.lugar.emoji, 44, qx + 20, qy + 11);
  await escrever(t, d.lugar.quadro, 28, "#FFFFFF", qx + 74, qy + 16, ql - 100);
  let y = qy + 88;
  for (const s of d.notas) {
    await porIcone(t, s.emoji, 28, qx + 24, y + 2);
    await escrever(t, s.titulo.toUpperCase(), 18, escuro, qx + 60, y + 6, ql - 90, 1);
    y += tituloA;
    for (const it of s.itens) {
      const nome = await escrever(t, it.nome, 21, TINTA, qx + 40, y, 210);
      if (it.nota) await escrever(t, `· ${it.nota}`, 19, tom(d.lugar.cor, -0.45), qx + 48 + nome.w, y + 2, ql - 80 - nome.w);
      y += linhaA;
    }
    y += 8;
  }
  // O cliente: o chibi atrás do balcão (a cintura na linha do balcão do cenário).
  const lado = Math.round(A * 0.6);
  const balcao = Math.round(A * 0.86);
  const cx = 24, cy = balcao - Math.round(lado * 0.94);
  const retrato = arquivoDe("clientes", d.pessoa, "png");
  const cliente = retrato ? await sharp(readFileSync(retrato)).resize(lado, lado).png().toBuffer() : null;
  if (!cliente) {
    // Sem a arte: a silhueta de antes, no mesmo lugar.
    t.svg.push(`<ellipse cx="${cx + lado / 2}" cy="${balcao + 10}" rx="${lado * 0.3}" ry="${lado * 0.22}" fill="${forte}"/>`,
      `<circle cx="${cx + lado / 2}" cy="${balcao - lado * 0.36}" r="${lado * 0.16}" fill="${forte}"/>`);
  }
  // O balão: em cima, do canto até o quadro, com a ponta descendo para a cabeça. A letra encolhe até caber.
  const bx = 28, by = 44, bl = qx - 56;
  const topoDaCabeca = cy + Math.round(lado * 0.1);
  const maxA = Math.max(120, topoDaCabeca - 36 - by);
  let tam = 27;
  const dito = d.aspas === false ? d.fala : `"${d.fala}"`;
  let fala = await paragrafoMarcado(marcado(dito, escuro), tam, bl - 56);
  while (fala.h + 48 > maxA && tam > 18) {
    tam -= 2;
    fala = await paragrafoMarcado(marcado(dito, escuro), tam, bl - 56);
  }
  const ba = Math.min(fala.h + 48, maxA);
  const pontaX = cx + Math.round(lado * 0.52);
  t.svg.push(
    `<rect x="${bx}" y="${by + 6}" width="${bl}" height="${ba}" rx="28" fill="#000000" opacity="0.16"/>`,
    `<rect x="${bx}" y="${by}" width="${bl}" height="${ba}" rx="28" fill="#FFFFFF" stroke="${forte}" stroke-width="4"/>`,
    `<polygon points="${pontaX - 26},${by + ba - 2} ${pontaX + 22},${by + ba - 2} ${pontaX - 6},${by + ba + 30}" fill="#FFFFFF" stroke="${forte}" stroke-width="4" stroke-linejoin="round"/>`,
    `<rect x="${pontaX - 24}" y="${by + ba - 8}" width="44" height="10" fill="#FFFFFF"/>`,
  );
  const corte = fala.h > ba - 48 ? await sharp(fala.input).extract({ left: 0, top: 0, width: fala.w, height: ba - 48 }).png().toBuffer() : fala.input;
  t.pecas.push({ input: corte, left: bx + 28, top: by + 26 });
  // A plaquinha do nome em cima do balão.
  const nome = await escrever(t, d.cliente, 21, "#FFFFFF", 0, 0, 260);
  t.pecas.pop();
  t.svg.push(`<rect x="${bx + 22}" y="${by - 18}" width="${nome.w + 36}" height="36" rx="18" fill="${forte}" stroke="#FFFFFF" stroke-width="3"/>`);
  t.pecas.push({ input: nome.input, left: bx + 40, top: Math.round(by - nome.h / 2) });
  if (d.rodape) {
    t.svg.push(`<rect x="${bx}" y="${by + ba + 44}" width="${Math.min(bl, 420)}" height="40" rx="20" fill="#FFFFFF" opacity="0.92"/>`);
    await escrever(t, d.rodape, 21, escuro, bx + 20, by + ba + 52, Math.min(bl, 420) - 40);
  }
  // Monta: o cenário, a camada SVG (quadro, balão), o cliente e os textos.
  const img = await fecharNoCenario(t, A, d.lugar.cenario!, "", "", cliente ? [{ input: cliente, left: cx, top: cy }] : []);
  if (!d.objeto) return img;
  // O objeto no balcão: centrado no vão entre o cliente e o quadro, com o pé na linha do balcão.
  const esquerda = cx + lado * 0.8, direita = qx - 14;
  const base = { img, meio: Math.round((esquerda + direita) / 2), pe: balcao + 34, vao: Math.max(160, direita - esquerda) };
  if (d.chaveDaBase) {
    BASES_DO_BALCAO.set(d.chaveDaBase, base);
    if (BASES_DO_BALCAO.size > 30) BASES_DO_BALCAO.delete(BASES_DO_BALCAO.keys().next().value!);
  }
  return colarObjeto(base, d.objeto);
}

/** O balcão desenhado em código (sem o cenário ilustrado). */
async function desenharBalcaoSimples(d: BalcaoDoPedido): Promise<Buffer> {
  const t = nova(d.lugar.cor);
  const claro = tom(d.lugar.cor, 0.85);
  // O quadro (direita): a altura sai das notas.
  const ql = d.quadro ?? 530, qx = L - 30 - ql, linhaA = 34, tituloA = 46;
  let qa = 96;
  for (const s of d.notas) qa += tituloA + s.itens.length * linhaA + 10;
  const A = Math.max(560, qa + 60);
  const qy = Math.round((A - qa) / 2);
  t.svg.push(
    `<rect x="${qx}" y="${qy + 8}" width="${ql}" height="${qa}" rx="22" fill="#000000" opacity="0.18"/>`,
    `<rect x="${qx}" y="${qy}" width="${ql}" height="${qa}" rx="22" fill="#6B4A33"/>`,
    `<rect x="${qx + 14}" y="${qy + 14}" width="${ql - 28}" height="${qa - 28}" rx="14" fill="#2F4A3E"/>`,
  );
  await porIcone(t, d.lugar.emoji, 44, qx + 34, qy + 30);
  await escrever(t, d.lugar.quadro, 30, "#FFF7E8", qx + 88, qy + 34, ql - 120);
  let y = qy + 92;
  for (const s of d.notas) {
    await porIcone(t, s.emoji, 30, qx + 34, y + 4);
    await escrever(t, s.titulo.toUpperCase(), 20, "#FFD9A8", qx + 74, y + 8, ql - 110, 1);
    y += tituloA;
    for (const it of s.itens) {
      const nome = await escrever(t, it.nome, 22, "#FFFFFF", qx + 48, y, 200);
      if (it.nota) await escrever(t, `· ${it.nota}`, 20, "#CFE8DA", qx + 56 + nome.w, y + 2, ql - 110 - nome.w);
      y += linhaA;
    }
    y += 10;
  }
  // A pessoa (esquerda): silhueta lisa (pessoa genérica não tem rosto), o crachá com o nome e o balão da fala.
  const px = 150, py = A - 70;
  const sombra = tom(d.lugar.cor, -0.25);
  t.svg.push(
    `<ellipse cx="${px}" cy="${py}" rx="110" ry="80" fill="${sombra}"/>`,
    `<circle cx="${px}" cy="${py - 124}" r="58" fill="${sombra}"/>`,
  );
  // O crachá cresce com o nome (até 260).
  const nome = await centrado(t, d.cliente, 22, t.escuro, px, 0, 220);
  const cracha = Math.max(140, nome.w + 40);
  t.svg.push(`<rect x="${px - cracha / 2}" y="${py - 34}" width="${cracha}" height="40" rx="20" fill="#FFFFFF"/>`);
  t.pecas.at(-1)!.top = Math.round(py - 14 - nome.h / 2);
  // O balão: do lado do rosto, até o quadro.
  const bx = 40, by = 40, bl = qx - 70;
  const fala = await paragrafoMarcado(marcado(`"${d.fala}"`, tom(d.lugar.cor, -0.45)), 27, bl - 56);
  const ba = Math.min(fala.h + 52, py - 236 - by - (d.rodape ? 52 : 0));
  const contorno = tom(d.lugar.cor, -0.1);
  t.svg.push(
    `<rect x="${bx}" y="${by + 6}" width="${bl}" height="${ba}" rx="30" fill="#000000" opacity="0.10"/>`,
    `<rect x="${bx}" y="${by}" width="${bl}" height="${ba}" rx="30" fill="#FFFFFF" stroke="${contorno}" stroke-width="4"/>`,
    `<polygon points="${px + 20},${by + ba - 2} ${px + 70},${by + ba - 2} ${px + 30},${by + ba + 40}" fill="#FFFFFF" stroke="${contorno}" stroke-width="4" stroke-linejoin="round"/>`,
    `<rect x="${px + 22}" y="${by + ba - 8}" width="46" height="10" fill="#FFFFFF"/>`,
  );
  const corte = fala.h > ba - 52 ? await sharp(fala.input).extract({ left: 0, top: 0, width: fala.w, height: ba - 52 }).png().toBuffer() : fala.input;
  t.pecas.push({ input: corte, left: bx + 28, top: by + 26 });
  if (d.rodape) {
    const rx = px + 90, rl = bl - (rx - bx);
    t.svg.push(`<rect x="${rx}" y="${by + ba + 10}" width="${rl}" height="40" rx="20" fill="#FFFFFF" opacity="0.92"/>`);
    await escrever(t, d.rodape, 21, t.escuro, rx + 20, by + ba + 18, rl - 40);
  }
  // O chão: o balcão de madeira, ou o gelo da pista.
  const chao = d.chao === "gelo"
    ? `<rect x="0" y="${A - 60}" width="${L}" height="60" fill="#E4F4FF"/><path d="M0 ${A - 40} Q300 ${A - 55} 600 ${A - 38} T1200 ${A - 42}" stroke="#B5DDF5" stroke-width="3" fill="none"/>`
    : `<rect x="0" y="${A - 60}" width="${L}" height="60" fill="#C89B72"/><rect x="0" y="${A - 60}" width="${L}" height="10" fill="#B3855C"/>`;
  const fundo = `<rect width="${L}" height="${A}" rx="36" fill="${claro}"/><rect width="${L}" height="${A}" rx="36" fill="url(#po)"/>` + chao +
    sakura(L - 40, 40, 18, 15, tom(d.lugar.cor, 0.3), "#FFFFFF", 0.8) + brilho(qx - 20, 36, 8, "#FFFFFF", 0.9) + moldura(A, tom(d.lugar.cor, 0.1));
  const defs = `<pattern id="po" width="36" height="36" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="3" fill="#FFFFFF" opacity="0.6"/><circle cx="24" cy="24" r="3" fill="#FFFFFF" opacity="0.6"/></pattern>`;
  return fecharCena(t, A, fundo, defs);
}

// ---------------- 🛫 A prancheta da inspeção ----------------

export interface PranchetaDeVoo { aeronave: string; emoji: string; itens: readonly { emoji: string; nome: string; valor: string; limite: string }[] }

export async function desenharPrancheta(d: PranchetaDeVoo): Promise<Buffer> {
  const t = nova("#7FB3E6");
  const linhaA = 66;
  const px = 360, pl = 800, pa = 130 + d.itens.length * linhaA + 30;
  const A = pa + 80;
  const py = 50;
  // A aeronave (esquerda): no cenário ilustrado ela já está no hangar; senão, a pista e o ícone. O prefixo vai numa plaquinha.
  const ilustrado = temCenario("hangar");
  if (!ilustrado) {
    t.svg.push(
      `<rect x="0" y="${A - 150}" width="${px - 30}" height="150" fill="#8C94A6"/>`,
      ...[0, 1, 2].map((n) => `<rect x="${40 + n * 100}" y="${A - 82}" width="60" height="10" rx="5" fill="#F4F1E8"/>`),
    );
    await porIcone(t, d.emoji, 220, 60, A - 330);
  }
  const prefixo = await escrever(t, d.aeronave, 24, "#1F3B5C", 0, 0, px - 80);
  t.pecas.pop();
  t.svg.push(`<rect x="28" y="${A - 96}" width="${prefixo.w + 36}" height="44" rx="22" fill="#FFFFFF" opacity="0.92"/>`);
  t.pecas.push({ input: prefixo.input, left: 46, top: Math.round(A - 74 - prefixo.h / 2) });
  // A prancheta.
  t.svg.push(
    `<rect x="${px}" y="${py + 8}" width="${pl}" height="${pa}" rx="26" fill="#0E2238" opacity="0.25"/>`,
    `<rect x="${px}" y="${py}" width="${pl}" height="${pa}" rx="26" fill="#A87A4E"/>`,
    `<rect x="${px + 22}" y="${py + 40}" width="${pl - 44}" height="${pa - 62}" rx="10" fill="#FFFDF8"/>`,
    `<rect x="${px + pl / 2 - 90}" y="${py - 14}" width="180" height="58" rx="16" fill="#B9C2CF" stroke="#7E8796" stroke-width="4"/>`,
    `<rect x="${px + pl / 2 - 50}" y="${py + 6}" width="100" height="14" rx="7" fill="#7E8796"/>`,
  );
  await escrever(t, "INSPEÇÃO ANTES DO VOO", 30, "#1F3B5C", px + 50, py + 64, 520, 1);
  await escreverDireita(t, "confira com o limite", 19, "#6C88A8", px + pl - 50, py + 74, 260);
  let y = py + 120;
  for (const it of d.itens) {
    t.svg.push(`<line x1="${px + 46}" y1="${y + linhaA - 8}" x2="${px + pl - 46}" y2="${y + linhaA - 8}" stroke="#E4DCCF" stroke-width="2"/>`);
    await porIcone(t, it.emoji, 40, px + 48, y + 6);
    await escrever(t, it.nome, 24, TINTA, px + 104, y + 12, 250);
    await escrever(t, it.valor, 30, "#1F3B5C", px + 370, y + 6, 220);
    await escreverDireita(t, it.limite, 19, "#7A8AA0", px + pl - 50, y + 16, 170);
    y += linhaA;
  }
  const defs = `<linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#BFE0FF"/><stop offset="1" stop-color="#EAF5FF"/></linearGradient>`;
  const fundo = `<rect width="${L}" height="${A}" rx="36" fill="url(#ceu)"/>` +
    `<ellipse cx="140" cy="90" rx="90" ry="26" fill="#FFFFFF" opacity="0.9"/><ellipse cx="200" cy="74" rx="60" ry="24" fill="#FFFFFF" opacity="0.9"/>` +
    moldura(A, "#8FB8E0", 0.8);
  return fecharNoCenario(t, A, "hangar", fundo, defs);
}

// ---------------- 🎤 Karaokê: a TV ----------------

/** `decorar`: a hora de decorar (o verso inteiro em branco); senão, cantando de memória (o que falta vira "♪ ♪ ♪"). */
export interface TelaDoKaraoke { trechos: readonly string[]; feitos: number; decorar?: boolean }

export async function desenharKaraoke(d: TelaDoKaraoke): Promise<Buffer> {
  const A = 560;
  const t = nova("#FF7AC0");
  const tx = 170, ty = 60, tl = 880, ta = 380;
  t.svg.push(
    `<rect x="${tx - 18}" y="${ty - 18}" width="${tl + 36}" height="${ta + 36}" rx="34" fill="#2A2233"/>`,
    `<rect x="${tx}" y="${ty}" width="${tl}" height="${ta}" rx="20" fill="url(#tela)"/>`,
    `<rect x="${tx + tl / 2 - 120}" y="${ty + ta + 18}" width="240" height="22" rx="8" fill="#2A2233"/>`,
  );
  await centrado(t, d.decorar ? "♪ DECORE O VERSO ♪" : "♪ CANTE DE MEMÓRIA ♪", 24, "#FFC2E2", tx + tl / 2, ty + 22);
  // A letra: decorando, o verso inteiro; cantando, só o que já foi cantado (rosa) e "♪ ♪ ♪" no que falta.
  const partes = d.trechos.map((p, n) => d.decorar
    ? `<span foreground="#FFFFFF">${escapar(p)}</span>`
    : n < d.feitos ? `<span foreground="#FF7AC0">${escapar(p)}</span>` : `<span foreground="#8F7FB8">♪ ♪ ♪</span>`);
  const barra = `<span foreground="#B8A6D9"> / </span>`;
  const letra = await paragrafoMarcado(`${partes.slice(0, 2).join(barra)}\n${partes.slice(2).join(barra)}`, 36, tl - 100);
  t.pecas.push({ input: letra.input, left: Math.round(tx + (tl - letra.w) / 2), top: Math.round(ty + ta / 2 - letra.h / 2) });
  const fr = d.feitos / Math.max(1, d.trechos.length);
  t.svg.push(
    `<rect x="${tx + 80}" y="${ty + ta - 50}" width="${tl - 160}" height="12" rx="6" fill="#FFFFFF" opacity="0.25"/>`,
    `<rect x="${tx + 80}" y="${ty + ta - 50}" width="${Math.max(12, (tl - 160) * fr)}" height="12" rx="6" fill="#FF7AC0"/>`,
  );
  if (!temCenario("karaoke")) {
    await porIcone(t, "🎤", 120, 26, A - 190);
    t.svg.push(brilho(1110, 90, 9, "#FFD6F0", 0.9), brilho(1120, 260, 7, "#FFD6F0", 0.9), brilho(70, 90, 8, "#FFD6F0", 0.9));
  }
  const defs = `<linearGradient id="tela" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2B1F5C"/><stop offset="1" stop-color="#5B2A86"/></linearGradient>`;
  return fecharNoCenario(t, A, "karaoke", `<rect width="${L}" height="${A}" rx="36" fill="#3A2350"/>` + moldura(A, "#FF8CC6", 0.6), defs);
}

// ---------------- 🕹️ Fliperama: a tela do chefão ----------------

/** `tema`: a mesma tela de "decore e repita" em outro lugar (a mesa do DJ do clube): cenário, ícone de cima, títulos e cores. */
export interface TemaDaSequencia { cenario: string; icone: string; vendo: string; vez: string; cor: string; fundo: string; tela: string }
export interface TelaDoFliperama { combo: readonly string[]; vendo: boolean; feitos: number; rodada: number; tema?: TemaDaSequencia; unidade?: string }

const TEMA_DO_FLIPERAMA: TemaDaSequencia = { cenario: "fliperama", icone: "rp:chefao", vendo: "O CHEFÃO FEZ O COMBO!", vez: "SUA VEZ: REPITA O COMBO", cor: "#7CE0C3", fundo: "#4A2F6E", tela: "#0F1030" };

export async function desenharFliperama(d: TelaDoFliperama): Promise<Buffer> {
  const A = 520;
  const tema = d.tema ?? TEMA_DO_FLIPERAMA;
  const t = nova(tema.cor);
  // Com o game center ilustrado, a tela fica menor para ele aparecer em volta.
  const [tx, tl] = temCenario(tema.cenario) ? [170, 860] : [90, 1020];
  const ty = 50, ta = 420;
  t.svg.push(
    `<rect x="${tx - 20}" y="${ty - 20}" width="${tl + 40}" height="${ta + 40}" rx="30" fill="#2B2B48"/>`,
    `<rect x="${tx}" y="${ty}" width="${tl}" height="${ta}" rx="16" fill="${tema.tela}"/>`,
    ...Array.from({ length: Math.floor(ta / 6) }, (_, n) => `<rect x="${tx}" y="${ty + n * 6}" width="${tl}" height="2" fill="#FFFFFF" opacity="0.035"/>`),
  );
  await porIcone(t, tema.icone, 96, tx + tl / 2 - 48, ty + 22);
  await centrado(t, d.vendo ? tema.vendo : tema.vez, 30, d.vendo ? "#FF7AC0" : tema.cor, tx + tl / 2, ty + 130, tl - 80);
  // As casas do combo: na hora de ver, os golpes; depois, o que já acertou e "?" no resto.
  const n = d.combo.length, lado = Math.min(110, Math.floor((tl - 80 - (n - 1) * 16) / n));
  const x0 = tx + (tl - (n * lado + (n - 1) * 16)) / 2, y0 = ty + 200;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * (lado + 16);
    const feito = !d.vendo && i < d.feitos;
    t.svg.push(`<rect x="${x}" y="${y0}" width="${lado}" height="${lado}" rx="18" fill="${feito ? "#1F5A4D" : "#1E1F4D"}" stroke="${d.vendo ? "#FF7AC0" : feito ? "#7CE0C3" : "#4B4C8A"}" stroke-width="4"/>`);
    if (d.vendo || feito) await porIcone(t, d.combo[i]!, lado * 0.66, x + lado * 0.17, y0 + lado * 0.17);
    else await centrado(t, "?", Math.round(lado * 0.5), "#6E70B8", x + lado / 2, y0 + lado * 0.2);
  }
  await centrado(t, `RODADA ${d.rodada + 1} ・ ${n} ${d.unidade ?? "GOLPES"}`, 22, "#B8B9E6", tx + tl / 2, ty + ta - 50);
  return fecharNoCenario(t, A, tema.cenario, `<rect width="${L}" height="${A}" rx="36" fill="${tema.fundo}"/>` + moldura(A, tema.cor, 0.6));
}

// ---------------- 🎡 Yumeland: a barraca de tiro ao alvo ----------------

export interface BarracaDeTiro { alvo: string; nome: string; acertos: number; total: number }

export async function desenharBarraca(d: BarracaDeTiro): Promise<Buffer> {
  const A = 480;
  const t = nova("#FF9EC4");
  const ilustrada = temCenario("yumeland");
  // O toldo listrado com a barra de babado (a barraca ilustrada já tem o dela).
  if (!ilustrada) t.svg.push(
    `<rect x="0" y="20" width="${L}" height="90" fill="#FFFFFF"/>`,
    ...Array.from({ length: 12 }, (_, n) => `<rect x="${n * 100}" y="20" width="50" height="90" fill="#FF7AA8"/>`),
    ...Array.from({ length: 24 }, (_, n) => `<circle cx="${25 + n * 50}" cy="110" r="25" fill="${n % 2 ? "#FFFFFF" : "#FF7AA8"}"/>`),
  );
  // A placa do alvo e as casas dos acertos.
  const px = 300, py = 160, pl = 600, pa = 230;
  t.svg.push(
    `<rect x="${px}" y="${py + 8}" width="${pl}" height="${pa}" rx="26" fill="#000000" opacity="0.15"/>`,
    `<rect x="${px}" y="${py}" width="${pl}" height="${pa}" rx="26" fill="#FFF6E6" stroke="#E7B97A" stroke-width="6"/>`,
  );
  await centrado(t, "ACERTE SÓ ESTE:", 26, "#B3557A", px + pl / 2, py + 22);
  await porIcone(t, d.alvo, 110, px + 60, py + 66);
  await escrever(t, d.nome, 32, "#7A3556", px + 190, py + 100, pl - 230);
  for (let i = 0; i < d.total; i++) {
    const cx = px + pl / 2 - (d.total - 1) * 45 + i * 90;
    t.svg.push(`<circle cx="${cx}" cy="${py + pa - 2}" r="32" fill="${i < d.acertos ? "#FFE08A" : "#FFFFFF"}" stroke="#E7B97A" stroke-width="5"/>`);
    if (i < d.acertos) await porIcone(t, "💥", 44, cx - 22, py + pa - 24);
  }
  // Os prêmios nos lados (a barraca ilustrada já tem os dela).
  if (!ilustrada) for (const [n, e] of ["🎁", "🎀", "🍬", "🎁"].entries()) await porIcone(t, e, 80, n < 2 ? 50 + n * 110 : 940 + (n - 2) * 110, 300);
  const fundo = `<rect width="${L}" height="${A}" rx="36" fill="#FFE3EE"/>` +
    `<rect x="0" y="${A - 70}" width="${L}" height="70" fill="#C89B72"/><rect x="0" y="${A - 70}" width="${L}" height="10" fill="#B3855C"/>` + moldura(A, "#FF9EC4");
  // "top": guarda o toldo e os prêmios e corta o balcão de baixo (a arte trouxe espingardinhas de rolha; a identidade do
  // servidor não tem arma).
  return fecharNoCenario(t, A, "yumeland", fundo, "", [], "top");
}

// ---------------- 🏆 O placar do fim (lazer) ----------------

export interface PlacarDoJogo {
  jogo: string;
  emoji: string;
  /** A nota (Excelente, Bom...) e o emoji dela. */
  nota: string;
  emojiDaNota: string;
  /** Como foi cada rodada (true = acertou). */
  rodadas: readonly boolean[];
  /** O prêmio grande ("+80 XP") e a linha de baixo. */
  premio: string;
  sub: string;
  /** Em dupla: os dois nomes. */
  dupla?: readonly [string, string];
  /** O cenário do jogo (assets/minigames/cenarios/), desfocado atrás do cartão; sem ele, o rosa liso. */
  cenario?: string;
}

/** O placar do fim de um jogo de lazer: a nota, as 3 rodadas (✓/✗) e o XP. */
export async function desenharPlacar(d: PlacarDoJogo): Promise<Buffer> {
  const A = 340;
  const t = nova("#FF8CC6");
  const cx = L / 2;
  t.svg.push(
    `<rect x="${cx - 470}" y="44" width="940" height="${A - 88}" rx="34" fill="#000000" opacity="0.12"/>`,
    `<rect x="${cx - 470}" y="36" width="940" height="${A - 88}" rx="34" fill="#FFFFFF"/>`,
  );
  await porIcone(t, d.emoji, 84, cx - 440, 60);
  await escrever(t, d.jogo, 34, "#7A2E5A", cx - 340, 66, 560);
  await escrever(t, d.dupla ? `${d.dupla[0]} e ${d.dupla[1]}` : "Fim de jogo", 22, "#B0628E", cx - 338, 112, 560);
  // A nota grande à direita do título.
  await porIcone(t, d.emojiDaNota, 70, cx + 200, 56);
  await escrever(t, d.nota, 34, "#C2336F", cx + 280, 70, 170);
  // As rodadas: três bolinhas com ✓ ou ✗.
  const y = 200;
  for (const [n, ok] of d.rodadas.entries()) {
    const x = cx - 330 + n * 120;
    // O ícone do bot (sucesso / erro) no lugar do ✓/✗ de fonte, que ficava fino (pedido do dono).
    t.svg.push(`<circle cx="${x}" cy="${y}" r="44" fill="${ok ? "#DFF7EA" : "#FBE0E6"}" stroke="${ok ? "#3F9A62" : "#C2415B"}" stroke-width="5"/>`);
    await porIcone(t, ok ? "✅" : "❌", 62, x - 31, y - 31);
    await centrado(t, `rodada ${n + 1}`, 18, "#9A7A8E", x, y + 52);
  }
  // O prêmio.
  t.svg.push(`<rect x="${cx + 40}" y="${y - 60}" width="400" height="140" rx="28" fill="#FFF1F7" stroke="#FFB3D6" stroke-width="4"/>`);
  await centrado(t, d.premio, 52, "#C2336F", cx + 240, y - 42, 360);
  await centrado(t, d.sub, 20, "#9A7A8E", cx + 240, y + 30, 370);
  t.svg.push(sakura(cx + 440, 60, 18, 15, "#F7B6D8", "#FFFFFF", 0.9), brilho(cx - 450, A - 70, 8, "#FFD6F0"));
  const fundo = `<rect width="${L}" height="${A}" rx="36" fill="#FFE3EE"/>` + moldura(A, "#FF9EC4");
  return d.cenario ? fecharNoCenario(t, A, d.cenario, fundo, "", [], "centre", 6) : fecharCena(t, A, fundo);
}

// ---------------- 🏪 Konbini: a prateleira da validade ----------------

export interface PrateleiraDaValidade { hoje: string; cenario?: string; itens: readonly { emoji: string; nome: string; data: string }[] }

/** A prateleira do konbini: cada produto num cartãozinho com a etiqueta da validade, e o "hoje" em destaque. */
export async function desenharPrateleira(d: PrateleiraDaValidade): Promise<Buffer> {
  const t = nova("#7FC4A8");
  const porLinha = 5, cl = 176, ca = 196, gap = 16;
  const linhas = Math.ceil(d.itens.length / porLinha);
  const pl = porLinha * cl + (porLinha - 1) * gap + 48, pa = linhas * ca + (linhas - 1) * gap + 104;
  const A = Math.max(560, pa + 80);
  const px = L - 30 - pl, py = Math.round((A - pa) / 2);
  t.svg.push(
    `<rect x="${px}" y="${py + 8}" width="${pl}" height="${pa}" rx="26" fill="#000000" opacity="0.2"/>`,
    `<rect x="${px}" y="${py}" width="${pl}" height="${pa}" rx="26" fill="#F7FFFB" opacity="0.96"/>`,
    `<path d="M${px},${py + 66} V${py + 26} Q${px},${py} ${px + 26},${py} H${px + pl - 26} Q${px + pl},${py} ${px + pl},${py + 26} V${py + 66} Z" fill="#5FAF8E"/>`,
  );
  await porIcone(t, "🏪", 44, px + 20, py + 11);
  await escrever(t, "Prateleira: confira a validade", 26, "#FFFFFF", px + 74, py + 18, pl - 330);
  // O "hoje" numa pílula amarela no cabeçalho.
  const hoje = await escrever(t, `Hoje: ${d.hoje}`, 24, "#5A4A12", 0, 0);
  t.pecas.pop();
  t.svg.push(`<rect x="${px + pl - hoje.w - 60}" y="${py + 13}" width="${hoje.w + 40}" height="40" rx="20" fill="#FFE9A6"/>`);
  t.pecas.push({ input: hoje.input, left: px + pl - hoje.w - 40, top: Math.round(py + 33 - hoje.h / 2) });
  for (const [i, it] of d.itens.entries()) {
    const x = px + 24 + (i % porLinha) * (cl + gap), y = py + 84 + Math.floor(i / porLinha) * (ca + gap);
    t.svg.push(
      `<rect x="${x}" y="${y}" width="${cl}" height="${ca}" rx="18" fill="#FFFFFF" stroke="#CDE8DC" stroke-width="3"/>`,
      `<rect x="${x + 18}" y="${y + ca - 46}" width="${cl - 36}" height="32" rx="10" fill="#EAF6FF" stroke="#A9CDE8" stroke-width="2"/>`,
    );
    await porIcone(t, it.emoji, 78, x + (cl - 78) / 2, y + 12);
    await centrado(t, it.nome, 19, TINTA, x + cl / 2, y + 98, cl - 16);
    await centrado(t, `val. ${it.data}`, 18, "#3E6E8E", x + cl / 2, y + ca - 42, cl - 40);
  }
  const fundo = `<rect width="${L}" height="${A}" rx="36" fill="#E8F6EF"/>` + moldura(A, "#7FC4A8");
  return fecharNoCenario(t, A, d.cenario ?? "konbini", fundo);
}

// ---------------- 🗒️ O cartão central (os jogos sem cliente: prova, jornal, banca, livros, sushi, forno, suspeitos) ----------------

export interface CartazDoJogo {
  cenario?: string;
  /** A cor da faixa do cartão (pastel do lugar). */
  cor: string;
  emoji: string;
  titulo: string;
  /** À direita da faixa (ex.: "livro 2 de 4"). */
  sub?: string;
  /** Um texto grande no meio (a pergunta da banca, o título do livro). */
  grande?: string;
  /** Uma fileira de ícones grandes (os cortes do sushi, o doce no forno). */
  icones?: readonly string[];
  /** Linhas de texto (as contas da prova, as manchetes, os suspeitos). */
  linhas?: readonly string[];
}

/** Um cartão claro no meio do cenário, com a faixa colorida e o conteúdo do jogo. */
export async function desenharCartaz(d: CartazDoJogo): Promise<Buffer> {
  const t = nova(d.cor);
  const cl = 820, cx = (L - cl) / 2;
  const linhaA = 46;
  const grande = d.grande ? await paragrafoMarcado(marcado(d.grande, tom(d.cor, -0.5)), 34, cl - 100) : null;
  const iconeLado = d.icones?.length ? Math.min(96, Math.floor((cl - 80 - (d.icones.length - 1) * 14) / d.icones.length)) : 0;
  const corpo = (grande ? grande.h + 30 : 0) + (iconeLado ? iconeLado + 36 : 0) + (d.linhas?.length ?? 0) * linhaA + 30;
  const ca = 86 + corpo;
  const A = Math.max(520, ca + 90);
  const cy = Math.round((A - ca) / 2);
  const faixa = tom(d.cor, -0.15);
  t.svg.push(
    `<rect x="${cx}" y="${cy + 8}" width="${cl}" height="${ca}" rx="28" fill="#000000" opacity="0.2"/>`,
    `<rect x="${cx}" y="${cy}" width="${cl}" height="${ca}" rx="28" fill="#FFFDF8" opacity="0.97"/>`,
    `<path d="M${cx},${cy + 70} V${cy + 28} Q${cx},${cy} ${cx + 28},${cy} H${cx + cl - 28} Q${cx + cl},${cy} ${cx + cl},${cy + 28} V${cy + 70} Z" fill="${faixa}"/>`,
  );
  await porIcone(t, d.emoji, 46, cx + 22, cy + 12);
  await escrever(t, d.titulo, 28, "#FFFFFF", cx + 80, cy + 18, cl - 120 - (d.sub ? 220 : 0));
  if (d.sub) await escreverDireita(t, d.sub, 20, "#FFFFFF", cx + cl - 26, cy + 26, 220);
  let y = cy + 96;
  if (grande) {
    t.pecas.push({ input: grande.input, left: Math.round(cx + (cl - grande.w) / 2), top: y });
    y += grande.h + 30;
  }
  if (iconeLado) {
    const total = d.icones!.length * iconeLado + (d.icones!.length - 1) * 14;
    let x = cx + (cl - total) / 2;
    for (const e of d.icones!) {
      t.svg.push(`<rect x="${x - 6}" y="${y - 6}" width="${iconeLado + 12}" height="${iconeLado + 12}" rx="18" fill="${tom(d.cor, 0.82)}"/>`);
      await porIcone(t, e, iconeLado, x, y);
      x += iconeLado + 14;
    }
    y += iconeLado + 36;
  }
  for (const [n, l] of (d.linhas ?? []).entries()) {
    if (n % 2 === 0) t.svg.push(`<rect x="${cx + 24}" y="${y - 6}" width="${cl - 48}" height="${linhaA - 4}" rx="12" fill="${tom(d.cor, 0.86)}"/>`);
    await escrever(t, l, 24, TINTA, cx + 44, y + 2, cl - 90);
    y += linhaA;
  }
  const fundo = `<rect width="${L}" height="${A}" rx="36" fill="${tom(d.cor, 0.8)}"/>` + moldura(A, tom(d.cor, 0.2));
  return d.cenario ? fecharNoCenario(t, A, d.cenario, fundo) : fecharCena(t, A, fundo);
}

// ---------------- 📄 Um papel em cima do cenário (o requerimento da prefeitura, a foto de referência do salão) ----------------

/** Põe uma imagem pronta (o documento do jogo) no meio do cenário, com uma plaquinha em cima. */
export async function desenharNoCenario(d: { cenario: string; cor: string; imagem: Buffer; largura: number; placa?: string }): Promise<Buffer> {
  const t = nova(d.cor);
  const meta = await sharp(d.imagem).metadata();
  const l = d.largura, a = Math.round((l * (meta.height ?? 1)) / (meta.width ?? 1));
  const A = Math.max(520, a + (d.placa ? 150 : 100));
  const x = Math.round((L - l) / 2), y = Math.round((A - a) / 2) + (d.placa ? 26 : 0);
  const doc = await sharp(d.imagem).resize(l, a).png().toBuffer();
  t.svg.push(`<rect x="${x}" y="${y + 10}" width="${l}" height="${a}" rx="26" fill="#000000" opacity="0.22"/>`);
  if (d.placa) {
    const p = await escrever(t, d.placa, 22, "#FFFFFF", 0, 0, l - 40);
    t.pecas.pop();
    // A plaquinha fica toda ACIMA do papel (a camada SVG vai por baixo do documento).
    t.svg.push(`<rect x="${x + 24}" y="${y - 52}" width="${p.w + 40}" height="40" rx="20" fill="${tom(d.cor, -0.2)}" stroke="#FFFFFF" stroke-width="3"/>`);
    t.pecas.push({ input: p.input, left: x + 44, top: Math.round(y - 32 - p.h / 2) });
  }
  // O documento entra antes dos textos (a plaquinha fica por cima dele).
  t.pecas.unshift({ input: doc, left: x, top: y });
  const fundo = `<rect width="${L}" height="${A}" rx="36" fill="${tom(d.cor, 0.8)}"/>` + moldura(A, tom(d.cor, 0.2));
  return fecharNoCenario(t, A, d.cenario, fundo);
}

// ---------------- 💇🚓 Retratos com o cabelo na cor-chave (o "picrew" do salão e da delegacia) ----------------
// O Codex desenha o cabelo em MAGENTA (#FF00FF, sombra #B000B0, brilho #FF80FF) e nada mais na imagem é magenta (lotes 51 e
// 52): aqui o magenta vira a cor pedida, mantendo a sombra e o brilho. Um retrato serve para todas as cores de cabelo.

const PASTA_RETRATOS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "assets", "minigames");
/** O retrato (salao/rosto_a_pixie, suspeitos/suspeito_0_1...) ou null se não existe. */
export const retratoDoJogo = (pasta: "salao" | "suspeitos", nome: string) => {
  const f = path.join(PASTA_RETRATOS, pasta, `${nome}.png`);
  return existsSync(f) ? f : null;
};

/** Troca o magenta (o cabelo) pela cor `hex`, guardando a luz de cada pixel (sombra mais escura, brilho puxando ao branco). */
export async function repintarCabelo(arquivo: string, hex: string, lado: number): Promise<Buffer> {
  const { data, info } = await sharp(readFileSync(arquivo)).resize(lado, lado).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alvo = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
  const base = 0.299 * 255 + 0.114 * 255; // a luz do magenta puro
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 10) continue;
    const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    // Magenta: vermelho e azul altos e parecidos, verde bem abaixo (o contorno escuro e a pele não entram).
    if (mx < 60 || (mx - mn) / mx < 0.35 || Math.abs(r - b) > 70 || g > Math.min(r, b) * 0.75) continue;
    const luz = (0.299 * r + 0.587 * g + 0.114 * b) / base;
    for (let k = 0; k < 3; k++) {
      const c = alvo[k]!;
      data[i + k] = Math.round(luz <= 1 ? c * luz : c + (255 - c) * Math.min(1, (luz - 1) / 1.3));
    }
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

/** A foto de referência do salão: o retrato num porta-retrato (polaroide). */
export async function fotoDeReferencia(arquivo: string, cabelo: string): Promise<Buffer> {
  const lado = 420;
  const rosto = await repintarCabelo(arquivo, cabelo, lado);
  const l = lado + 48, a = lado + 110;
  const moldura = Buffer.from(`<svg width="${l}" height="${a}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${l}" height="${a}" rx="18" fill="#FFFDF8"/>
    <rect x="24" y="24" width="${lado}" height="${lado}" rx="10" fill="#EAF2F6"/></svg>`);
  return sharp(moldura).composite([{ input: rosto, left: 24, top: 24 }]).png().toBuffer();
}

export interface FilaDeSuspeitos { suspeitos: readonly { arquivo: string | null; cabelo: string }[]; letras: readonly string[] }

/** A fila da delegacia: cada suspeito num cartão com a letra e a régua de altura atrás, no cenário da delegacia. */
export async function desenharFila(d: FilaDeSuspeitos): Promise<Buffer> {
  const t = nova("#6F8FC2");
  const n = d.suspeitos.length, gap = 14;
  const cl = Math.min(200, Math.floor((L - 80 - (n - 1) * gap) / n)), ca = cl + 64;
  const A = ca + 150;
  const x0 = Math.round((L - (n * cl + (n - 1) * gap)) / 2), y0 = 70;
  const extras: sharp.OverlayOptions[] = [];
  // A régua de altura atrás da fila (faixas claras).
  t.svg.push(`<rect x="${x0 - 20}" y="${y0 - 20}" width="${n * cl + (n - 1) * gap + 40}" height="${ca + 40}" rx="24" fill="#F4F7FC" opacity="0.9"/>`);
  for (let k = 0; k < 6; k++) t.svg.push(`<rect x="${x0 - 20}" y="${y0 + k * (ca / 6)}" width="${n * cl + (n - 1) * gap + 40}" height="2" fill="#B9C7DD" opacity="0.8"/>`);
  for (const [i, s] of d.suspeitos.entries()) {
    const x = x0 + i * (cl + gap);
    t.svg.push(`<rect x="${x}" y="${y0}" width="${cl}" height="${ca}" rx="18" fill="#FFFFFF" stroke="#C9D5EA" stroke-width="3"/>`);
    if (s.arquivo) extras.push({ input: await repintarCabelo(s.arquivo, s.cabelo, cl - 12), left: x + 6, top: y0 + 6 });
    t.svg.push(`<circle cx="${x + cl / 2}" cy="${y0 + ca - 30}" r="22" fill="#5F7FB8" stroke="#FFFFFF" stroke-width="3"/>`);
    const r = await centrado(t, d.letras[i]!, 26, "#FFFFFF", x + cl / 2, 0);
    t.pecas.at(-1)!.top = Math.round(y0 + ca - 30 - r.h / 2);
  }
  await escrever(t, "Fila de suspeitos ・ leia o depoimento e aponte quem é", 22, "#2F4A73", x0, y0 + ca + 36, n * cl + (n - 1) * gap);
  const fundo = `<rect width="${L}" height="${A}" rx="36" fill="#DDE7F4"/>` + moldura(A, "#8FA9D2");
  return fecharNoCenario(t, A, "delegacia", fundo, "", extras);
}
