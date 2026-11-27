// 🛎️ RECEPÇÃO em imagem (pedido do dono, 27/11/2026: "melhor que a do Umamusume"). Duas telas deitadas, 1200 de largura:
//   - desenharChegada: a PLATAFORMA DA ESTAÇÃO de dia. O trem parado ao fundo, a polaroide da pessoa (avatar; na volta
//     de quem tem personagem, o retrato dele com o avatar num selinho) presa com fita washi, e a PLACA DA ESTAÇÃO (o
//     駅名標 das estações japonesas): "ようこそ" na faixa, o nome grande e a linha com as "próximas estações"
//     (Regras ← você está aqui → Personagem). Embaixo, as pílulas: morador nº, data e, na volta, quantas vezes voltou e
//     quanto tempo ficou fora. Número redondo (10, 50, 100, 250, 500, 1.000...) ganha o selo dourado de MARCO.
//   - desenharPartida: a plataforma ao pôr do sol, o trem saindo com as linhas de velocidade, a polaroide desbotada
//     e o BILHETE usado: "さようなら", o nome, quanto tempo ficou e o canhoto com o carimbo PARTIU.
// Só desenha: os dados chegam prontos de src/sistemas/entradas.ts.

import sharp from "sharp";
import { brilho, coracao, sakura, semEmoji, sorteador, texto, tom } from "./banner.ts";
import { linhaQueCabe, recorte, type Tela } from "./celular-kit.ts";
import { novaTela, pilula, larguraDaPilula } from "./painel-kit.ts";

/** Foto: o caminho do retrato do personagem, os bytes do avatar baixado ou nada (👤). */
export type Foto = string | Buffer | null;

export interface Chegada {
  /** Nome no servidor (apelido). */
  nome: string;
  foto: Foto;
  /** Legenda da polaroide (o nome do personagem na volta; senão o nome). */
  legenda: string;
  /** Na volta de quem tem personagem: o avatar no selinho do canto da polaroide. */
  selo?: Foto;
  /** Morador nº (quantas pessoas o servidor tem agora). */
  numero: number;
  /** "27 de novembro". */
  data: string;
  /** Voltou ao servidor (já esteve aqui antes). */
  volta?: { vezes: number; fora: string | null } | null;
}

export interface Partida {
  nome: string;
  foto: Foto;
  /** Quanto tempo ficou ("3 meses e 2 dias"); null se não se sabe. */
  ficou: string | null;
  /** Quantas pessoas ficaram. */
  total: number;
  /** Nome do personagem que fica guardado (a ficha não se apaga por sair). */
  personagem: string | null;
  data: string;
}

const L = 1200;
const A_CHEGADA = 600;
const A_PARTIDA = 600;
/** Linha do chão da plataforma. */
const CHAO = 440;

/** Números de MARCO: ganham o selo dourado. */
export function ehMarco(n: number): boolean {
  return [10, 25, 50].includes(n) || (n >= 100 && n <= 1000 && n % 100 === 0) || (n > 1000 && n % 250 === 0);
}

// ---------------- Peças ----------------

/** Foto recortada; aceita bytes (avatar baixado), caminho ou nada. `desbotar`: menos cor (a partida). */
async function fotoBuf(f: Foto, cor: string, l: number, a: number, r: number, desbotar = false): Promise<Buffer> {
  let base: Buffer;
  if (Buffer.isBuffer(f)) {
    try {
      const mascara = Buffer.from(`<svg width="${l}" height="${a}"><rect width="${l}" height="${a}" rx="${r}" fill="#fff"/></svg>`);
      const foto = await sharp(f, { animated: false }).resize(l, a, { fit: "cover", position: "top" }).flatten({ background: tom(cor, 0.85) }).png().toBuffer();
      base = await sharp(foto).composite([{ input: mascara, blend: "dest-in" }]).png().toBuffer();
    } catch {
      base = await recorte(null, "👤", cor, l, a, r);
    }
  } else {
    base = await recorte(f, "👤", cor, l, a, r);
  }
  return desbotar ? sharp(base).modulate({ saturation: 0.45, brightness: 1.04 }).png().toBuffer() : base;
}

/**
 * A polaroide inclinada: moldura branca, a foto, a legenda e a fita washi por cima (e o selinho redondo no canto, se
 * houver). Devolve a peça já girada.
 */
async function polaroide(cor: string, f: Foto, legenda: string, giro: number, o: { selo?: Foto; desbotar?: boolean } = {}): Promise<{ input: Buffer; w: number; h: number }> {
  const W = 360;
  const H = 430;
  const px = 30;
  const py = 34;
  const pl = 300;
  const pa = 366;
  const lado = 264;
  const escuro = tom(cor, -0.62);
  const fundo = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <rect x="${px + 6}" y="${py + 10}" width="${pl}" height="${pa}" rx="10" fill="${escuro}" opacity="0.18"/>
    <rect x="${px}" y="${py}" width="${pl}" height="${pa}" rx="10" fill="${o.desbotar ? "#FBF7F2" : "#FFFFFF"}"/>
    <rect x="${px + 18}" y="${py + 18}" width="${lado}" height="${lado}" rx="6" fill="${tom(cor, 0.85)}"/></svg>`;
  const pecas: sharp.OverlayOptions[] = [{ input: await fotoBuf(f, cor, lado, lado, 6, o.desbotar), left: px + 18, top: py + 18 }];
  const leg = await linhaQueCabe(legenda, 30, pl - 36, escuro);
  pecas.push({ input: leg.input, left: Math.round(px + pl / 2 - leg.w / 2), top: Math.round(py + 18 + lado + (pa - 18 - lado) / 2 - leg.h / 2) });
  // A fita washi (listrada, meio transparente) no alto, por cima da foto.
  const fita = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs><pattern id="listra" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="14" fill="#FFFFFF" opacity="0.55"/></pattern></defs>
    <g transform="rotate(-7 ${W / 2} ${py})">
      <rect x="${W / 2 - 70}" y="${py - 20}" width="140" height="40" fill="${tom(cor, 0.25)}" opacity="0.78"/>
      <rect x="${W / 2 - 70}" y="${py - 20}" width="140" height="40" fill="url(#listra)"/>
    </g>
    ${o.selo !== undefined ? `<circle cx="${px + pl - 30}" cy="${py + lado - 2}" r="48" fill="#FFFFFF"/><circle cx="${px + pl - 30}" cy="${py + lado - 2}" r="44" fill="none" stroke="${cor}" stroke-width="3" stroke-dasharray="6 5"/>` : ""}
  </svg>`;
  pecas.push({ input: Buffer.from(fita), left: 0, top: 0 });
  if (o.selo !== undefined) pecas.push({ input: await fotoBuf(o.selo, cor, 80, 80, 40), left: px + pl - 30 - 40, top: py + lado - 2 - 40 });
  const plana = await sharp(Buffer.from(fundo)).composite(pecas).png().toBuffer();
  const girada = await sharp(plana).rotate(giro, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true });
  return { input: girada.data, w: girada.info.width, h: girada.info.height };
}

/** O vagão (lateral), com as janelas, as faixas e a porta. `x`: borda esquerda. */
function vagao(cor: string, x: number, y: number, l: number, o: { noite?: boolean } = {}): string {
  const a = CHAO - y - 6;
  const vidro = o.noite ? tom(cor, -0.35) : tom(cor, -0.5);
  const luzDentro = o.noite ? "#FFE7A8" : "#FFFFFF";
  const partes = [
    `<rect x="${x}" y="${y + 10}" width="${l}" height="${a}" rx="44" fill="${tom(cor, -0.6)}" opacity="0.14"/>`,
    `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="44" fill="#FFFFFF" stroke="${tom(cor, -0.25)}" stroke-width="4"/>`,
    // As faixas da linha (a cor da cidade).
    `<rect x="${x + 2}" y="${y + a - 92}" width="${l - 4}" height="22" fill="${cor}"/>`,
    `<rect x="${x + 2}" y="${y + a - 64}" width="${l - 4}" height="7" fill="${tom(cor, -0.2)}"/>`,
    `<rect x="${x + 16}" y="${y + a - 26}" width="${l - 32}" height="14" rx="7" fill="${tom(cor, -0.5)}" opacity="0.7"/>`,
  ];
  // Janelas, com o reflexo em diagonal.
  const jl = 104;
  const gap = 28;
  for (let jx = x + 40; jx + jl < x + l - 30; jx += jl + gap) {
    partes.push(`<rect x="${jx}" y="${y + 34}" width="${jl}" height="84" rx="14" fill="${vidro}" opacity="0.85"/>`,
      `<rect x="${jx + 8}" y="${y + 42}" width="${jl - 16}" height="68" rx="9" fill="${luzDentro}" opacity="${o.noite ? 0.55 : 0.16}"/>`,
      `<path d="M${jx + 22} ${y + 116} L${jx + 58} ${y + 36} L${jx + 74} ${y + 36} L${jx + 38} ${y + 116} Z" fill="#FFFFFF" opacity="0.3"/>`);
  }
  return partes.join("");
}

/** O chão da plataforma: piso, a linha branca e o piso tátil amarelo com os pontinhos. */
function plataforma(cor: string, A: number, noite = false): string {
  const piso = noite ? tom(cor, 0.42) : tom(cor, 0.8);
  return [
    `<defs><pattern id="tatil" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#F4D35E"/><circle cx="9" cy="9" r="3.6" fill="#E2BB3A"/></pattern>
      <pattern id="lajota" width="120" height="${A - CHAO}" patternUnits="userSpaceOnUse"><rect width="120" height="${A - CHAO}" fill="${piso}"/><path d="M120 0 V${A - CHAO}" stroke="${tom(cor, noite ? 0.25 : 0.62)}" stroke-width="2"/></pattern></defs>`,
    `<rect x="0" y="${CHAO}" width="${L}" height="${A - CHAO}" fill="url(#lajota)"/>`,
    `<rect x="0" y="${CHAO}" width="${L}" height="7" fill="#FFFFFF" opacity="0.9"/>`,
    `<rect x="0" y="${CHAO + 18}" width="${L}" height="26" fill="url(#tatil)"/>`,
  ].join("");
}

/** O fundo inteiro (céu com poá ou o pôr do sol, a costura), com as sakuras caindo. */
function ceu(cor: string, A: number, sorte: () => number, tarde = false): string {
  const topo = tarde ? tom(cor, 0.15) : tom(cor, 0.78);
  const baixo = tarde ? "#FFD3B5" : tom(cor, 0.55);
  const partes = [
    `<defs><linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${topo}"/><stop offset="1" stop-color="${baixo}"/></linearGradient>
      <pattern id="poa" width="40" height="40" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="3.2" fill="#FFFFFF" opacity="${tarde ? 0.18 : 0.45}"/><circle cx="30" cy="30" r="3.2" fill="#FFFFFF" opacity="${tarde ? 0.18 : 0.45}"/></pattern>
      <radialGradient id="sol" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFF4D6" stop-opacity="0.95"/><stop offset="1" stop-color="#FFF4D6" stop-opacity="0"/></radialGradient></defs>`,
    `<rect width="${L}" height="${A}" fill="url(#ceu)"/><rect width="${L}" height="${A}" fill="url(#poa)"/>`,
  ];
  if (tarde) partes.push(`<circle cx="${L - 230}" cy="${CHAO - 30}" r="190" fill="url(#sol)"/>`, `<circle cx="${L - 230}" cy="${CHAO - 30}" r="62" fill="#FFE9C4" opacity="0.9"/>`);
  else partes.push(`<circle cx="120" cy="80" r="150" fill="url(#sol)"/>`);
  for (let n = 0; n < 16; n++) {
    const x = 20 + sorte() * (L - 40);
    const y = 18 + sorte() * (CHAO - 60);
    partes.push(sakura(x, y, 7 + sorte() * 8, sorte() * 360, "#FFFFFF", tom(cor, 0.3), 0.45 + sorte() * 0.35));
  }
  return partes.join("");
}

/** Nome que dá para escrever (só emoji, ou vazio, vira "alguém"). */
const legivel = (s: string) => semEmoji(s).trim() || "alguém";

/** Centraliza um texto em `meio` (cabe em `max`). */
async function centro(t: Tela, s: string, tam: number, cor: string, meio: number, y: number, max: number, espacamento = 0) {
  const r = await linhaQueCabe(s, tam, max, cor, espacamento);
  t.pecas.push({ input: r.input, left: Math.round(meio - r.w / 2), top: Math.round(y) });
  return r;
}

/** O nome grande: numa linha; comprido, menor ou em duas (quebra no espaço mais perto do meio). Devolve o y de baixo. */
async function nomeGrande(t: Tela, nome: string, meio: number, y: number, max: number, grande = 58): Promise<{ y: number; largura: number }> {
  let linhas = [nome];
  let tam = grande;
  if ((await texto(nome, grande, "#000")).w > max) {
    tam = Math.round(grande * 0.8);
    if ((await texto(nome, tam, "#000")).w > max) {
      const espacos = [...nome.matchAll(/ /g)].map((m) => m.index!);
      const corte = espacos.sort((a, b) => Math.abs(a - nome.length / 2) - Math.abs(b - nome.length / 2))[0];
      if (corte !== undefined) { linhas = [nome.slice(0, corte), nome.slice(corte + 1)]; tam = Math.round(grande * 0.66); }
    }
  }
  let yy = linhas.length > 1 ? y - 6 : y + (grande - tam) / 2;
  let largura = 0;
  for (const s of linhas) {
    const r = await centro(t, s, tam, t.escuro, meio, yy, max);
    largura = Math.max(largura, r.w);
    yy += r.h;
  }
  return { y: yy, largura: Math.min(largura, max) };
}

/** Fileira de pílulas centrada em `meio`; não cabe entre `min` e a borda, centra na tela inteira. */
async function pilulas(t: Tela, itens: readonly { emoji: string | null; texto: string }[], meio: number, y: number, min = 40) {
  const larguras = await Promise.all(itens.map((c) => larguraDaPilula(c.emoji, c.texto, 21, 46)));
  const total = larguras.reduce((s, l) => s + l, 0) + 12 * (itens.length - 1);
  let x = meio - total / 2;
  if (x < min || x + total > L - 40) x = Math.max(40, L / 2 - total / 2);
  for (const [k, c] of itens.entries()) {
    await pilula(t, c.emoji, c.texto, x, y, { tam: 21, altura: 46, fundo: "#FFFFFF" });
    x += larguras[k]! + 12;
  }
}

/** Selo dourado de MARCO (roseta com fitas), centrado em (cx, cy). */
async function seloDeMarco(t: Tela, numero: number, cx: number, cy: number) {
  const ouro = "#F2C14E";
  const raios = Array.from({ length: 16 }, (_, k) => {
    const a = (k * Math.PI) / 8;
    return `${cx + Math.cos(a) * 66},${cy + Math.sin(a) * 66} ${cx + Math.cos(a + Math.PI / 16) * 56},${cy + Math.sin(a + Math.PI / 16) * 56}`;
  }).join(" ");
  t.svg.push(`<path d="M${cx - 34} ${cy + 40} L${cx - 52} ${cy + 104} L${cx - 30} ${cy + 92} L${cx - 18} ${cy + 112} L${cx - 4} ${cy + 46} Z" fill="${tom(t.cor, -0.15)}"/>`,
    `<path d="M${cx + 34} ${cy + 40} L${cx + 52} ${cy + 104} L${cx + 30} ${cy + 92} L${cx + 18} ${cy + 112} L${cx + 4} ${cy + 46} Z" fill="${tom(t.cor, -0.15)}"/>`,
    `<polygon points="${raios}" fill="${ouro}" stroke="#C9952A" stroke-width="3" stroke-linejoin="round"/>`,
    `<circle cx="${cx}" cy="${cy}" r="48" fill="#FFF3CF" stroke="#C9952A" stroke-width="3"/>`,
    `<circle cx="${cx}" cy="${cy}" r="41" fill="none" stroke="${ouro}" stroke-width="2.5" stroke-dasharray="5 4"/>`);
  await centro(t, "MARCO", 14, "#9A6A12", cx, cy - 30, 80, 2);
  await centro(t, `${numero.toLocaleString("pt-BR")}º`, numero >= 1000 ? 24 : 30, "#7A4F06", cx, cy - 12, 84);
}

async function fechar(t: Tela, A: number, base: string): Promise<Buffer> {
  const svg = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg"><clipPath id="borda"><rect width="${L}" height="${A}" rx="36"/></clipPath><g clip-path="url(#borda)">${base}${t.svg.join("")}</g>
    <rect x="10" y="10" width="${L - 20}" height="${A - 20}" rx="30" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-dasharray="9 7" opacity="0.85"/></svg>`;
  return sharp(Buffer.from(svg)).composite(t.pecas).webp({ quality: 90 }).toBuffer();
}

// ---------------- 🛬 Chegada ----------------

export async function desenharChegada(corNumero: number, chegada: Chegada): Promise<Buffer> {
  const c = { ...chegada, nome: legivel(chegada.nome), legenda: legivel(chegada.legenda) };
  const t = novaTela(corNumero);
  const sorte = sorteador(`${c.nome}:${c.numero}`);
  const base = ceu(t.cor, A_CHEGADA, sorte) + vagao(t.cor, -60, 150, 1320) + plataforma(t.cor, A_CHEGADA);

  // A polaroide à esquerda, inclinada, com corações e brilhos em volta.
  const pol = await polaroide(t.cor, c.foto, c.legenda, -5, c.selo !== undefined ? { selo: c.selo } : {});
  t.pecas.push({ input: pol.input, left: Math.round(250 - pol.w / 2), top: Math.round(300 - pol.h / 2) });
  t.svg.push(coracao(70, 470, 40, -16, "#FFFFFF"), coracao(104, 520, 24, 14, t.cor), brilho(430, 92, 12, "#FFFFFF"), brilho(64, 120, 9, "#FFFFFF"));

  // A placa da estação (駅名標): postes, o quadro branco, a faixa com o japonês, o nome e a linha das estações.
  const bx = 500;
  const by = 54;
  const bl = 650;
  const ba = 330;
  const meio = bx + bl / 2;
  t.svg.push(`<rect x="${bx + 90}" y="${by + ba - 10}" width="18" height="${CHAO - by - ba + 20}" fill="${tom(t.cor, -0.45)}"/>`,
    `<rect x="${bx + bl - 108}" y="${by + ba - 10}" width="18" height="${CHAO - by - ba + 20}" fill="${tom(t.cor, -0.45)}"/>`,
    `<rect x="${bx}" y="${by + 10}" width="${bl}" height="${ba}" rx="24" fill="${tom(t.cor, -0.6)}" opacity="0.16"/>`,
    `<rect x="${bx}" y="${by}" width="${bl}" height="${ba}" rx="24" fill="#FFFFFF" stroke="${tom(t.cor, -0.3)}" stroke-width="4"/>`,
    `<path d="M${bx + 2} ${by + 60} V${by + 24} Q${bx + 2} ${by + 2} ${bx + 24} ${by + 2} H${bx + bl - 24} Q${bx + bl - 2} ${by + 2} ${bx + bl - 2} ${by + 24} V${by + 60} Z" fill="${t.cor}"/>`);
  await centro(t, c.volta ? "おかえりなさい ・ DE VOLTA" : "ようこそ ・ BEM-VINDO(A)", 26, "#FFFFFF", meio, by + 14, bl - 60, 2);
  await centro(t, c.volta ? "Que bom te ver de novo," : "Chegou à cidade:", 26, t.suave, meio, by + 78, bl - 60);
  const n = await nomeGrande(t, c.nome, meio, by + 114, bl - 70);
  const sub = n.largura / 2;
  t.svg.push(`<path d="M${meio - sub} ${n.y + 10} q${sub / 2} 10 ${sub} 0 t${sub} 0" fill="none" stroke="${tom(t.cor, 0.3)}" stroke-width="4" stroke-linecap="round"/>`);

  // A linha com as "estações" vizinhas: os primeiros passos.
  const ly = by + ba - 68;
  const x0 = bx + 40;
  const x1 = bx + bl - 40;
  t.svg.push(`<rect x="${x0}" y="${ly}" width="${x1 - x0}" height="14" rx="7" fill="${t.cor}"/>`,
    `<path d="M${x0 - 4} ${ly + 7} l22 -16 v32 Z" fill="${t.cor}"/>`, `<path d="M${x1 + 4} ${ly + 7} l-22 -16 v32 Z" fill="${t.cor}"/>`,
    `<circle cx="${meio}" cy="${ly + 7}" r="20" fill="#FFFFFF" stroke="${t.cor}" stroke-width="7"/>`,
    `<circle cx="${meio}" cy="${ly + 7}" r="7" fill="${tom(t.cor, -0.3)}"/>`);
  const esquerda = await linhaQueCabe(c.volta ? "Regras" : "1. Regras", 22, 200, t.escuro);
  t.pecas.push({ input: esquerda.input, left: x0 + 26, top: ly + 24 });
  const direita = await linhaQueCabe(c.volta ? "Seu personagem" : "2. Personagem", 22, 220, t.escuro);
  t.pecas.push({ input: direita.input, left: x1 - 26 - direita.w, top: ly + 24 });
  await centro(t, "você está aqui", 17, t.suave, meio, ly - 34, 200);

  if (ehMarco(c.numero)) await seloDeMarco(t, c.numero, bx + bl - 30, by + 20);

  // As pílulas no chão da plataforma.
  const itens: { emoji: string | null; texto: string }[] = [
    { emoji: "🏠", texto: `Morador(a) nº ${c.numero.toLocaleString("pt-BR")}` },
    { emoji: "📅", texto: c.data },
  ];
  if (c.volta) {
    itens.push({ emoji: "🔁", texto: c.volta.vezes > 1 ? `${c.volta.vezes}ª volta` : "Voltou" });
    if (c.volta.fora) itens.push({ emoji: "🧳", texto: `Fora por ${c.volta.fora}` });
  }
  await pilulas(t, itens, bx + bl / 2, CHAO + 70, 440);
  return fechar(t, A_CHEGADA, base);
}

// ---------------- 🛫 Partida ----------------

export async function desenharPartida(corNumero: number, partida: Partida): Promise<Buffer> {
  const p = { ...partida, nome: legivel(partida.nome), personagem: partida.personagem && legivel(partida.personagem) };
  const t = novaTela(corNumero);
  const sorte = sorteador(`${p.nome}:${p.total}:saida`);
  // O trem saindo pela direita (meio fora da tela), com as linhas de velocidade atrás.
  const linhas = Array.from({ length: 7 }, (_, k) => {
    const y = 200 + k * 34;
    const x = 380 + sorte() * 120;
    return `<rect x="${x}" y="${y}" width="${150 + sorte() * 160}" height="5" rx="2.5" fill="#FFFFFF" opacity="${0.45 + sorte() * 0.35}"/>`;
  }).join("");
  const base = ceu(t.cor, A_PARTIDA, sorte, true) + linhas + vagao(t.cor, 760, 170, 700, { noite: true }) + plataforma(t.cor, A_PARTIDA, true);

  const pol = await polaroide(t.cor, p.foto, p.nome, 6, { desbotar: true });
  t.pecas.push({ input: pol.input, left: Math.round(240 - pol.w / 2), top: Math.round(296 - pol.h / 2) });
  t.svg.push(brilho(420, 80, 10, "#FFFFFF", 0.8), brilho(56, 110, 8, "#FFFFFF", 0.7));

  // O bilhete (papel creme), com o canhoto separado pelo picote.
  const bx = 470;
  const by = 70;
  const bl = 680;
  const ba = 320;
  const corte = bx + bl - 170;
  const papel = "#FFF8EE";
  t.svg.push(`<rect x="${bx}" y="${by + 10}" width="${bl}" height="${ba}" rx="22" fill="${tom(t.cor, -0.6)}" opacity="0.18"/>`,
    `<rect x="${bx}" y="${by}" width="${bl}" height="${ba}" rx="22" fill="${papel}" stroke="${tom(t.cor, -0.2)}" stroke-width="3"/>`,
    `<rect x="${bx + 12}" y="${by + 12}" width="${corte - bx - 24}" height="${ba - 24}" rx="14" fill="none" stroke="${tom(t.cor, 0.35)}" stroke-width="2" stroke-dasharray="7 5"/>`,
    `<path d="M${corte} ${by + 16} V${by + ba - 16}" stroke="${tom(t.cor, -0.2)}" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/>`,
    `<circle cx="${corte}" cy="${by}" r="16" fill="${tom(t.cor, 0.3)}"/><circle cx="${corte}" cy="${by + ba}" r="16" fill="#FFD9BE"/>`);
  const meio = bx + (corte - bx) / 2;
  await centro(t, "さようなら ・ ATÉ LOGO", 22, tom(t.cor, -0.25), meio, by + 30, corte - bx - 60, 3);
  await centro(t, "Pegou o último trem:", 24, t.suave, meio, by + 72, corte - bx - 60);
  const n = await nomeGrande(t, p.nome, meio, by + 106, corte - bx - 70, 54);
  const sub = n.largura / 2;
  t.svg.push(`<path d="M${meio - sub} ${n.y + 8} q${sub / 2} 9 ${sub} 0 t${sub} 0" fill="none" stroke="${tom(t.cor, 0.3)}" stroke-width="4" stroke-linecap="round"/>`);
  await centro(t, p.ficou ? `Ficou ${p.ficou} na cidade` : "Boa viagem, e volte quando quiser", 22, t.escuro, meio, n.y + 30, corte - bx - 60);
  if (p.personagem) await centro(t, `A ficha de ${p.personagem} fica guardada`, 19, t.suave, meio, n.y + 64, corte - bx - 60);

  // O canhoto: a data, o furo do picotador e o carimbo PARTIU.
  const cm = corte + (bx + bl - corte) / 2;
  await centro(t, "BILHETE", 15, t.suave, cm, by + 30, 140, 3);
  await centro(t, p.data, 18, t.escuro, cm, by + 54, 150);
  t.svg.push(`<circle cx="${cm}" cy="${by + ba - 46}" r="13" fill="#FFD9BE" stroke="${tom(t.cor, -0.2)}" stroke-width="2"/>`);
  const carimbo = await (async () => {
    const vermelho = "#C2415B";
    const r = await texto("PARTIU", 30, vermelho, 3);
    const W = 170;
    const H = 110;
    const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="16" fill="none" stroke="${vermelho}" stroke-width="5"/><rect x="14" y="14" width="${W - 28}" height="${H - 28}" rx="10" fill="none" stroke="${vermelho}" stroke-width="2"/></svg>`;
    const plano = await sharp(Buffer.from(svg)).composite([{ input: r.input, left: Math.round(W / 2 - r.w / 2), top: Math.round(H / 2 - r.h / 2) }]).png().toBuffer();
    const g = await sharp(plano).rotate(-14, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true });
    return { input: g.data, w: g.info.width, h: g.info.height };
  })();
  t.pecas.push({ input: carimbo.input, left: Math.round(cm - carimbo.w / 2), top: Math.round(by + ba / 2 - carimbo.h / 2 + 8) });

  await pilulas(t, [{ emoji: "👥", texto: `Agora somos ${p.total.toLocaleString("pt-BR")}` }, { emoji: "🚪", texto: "As portas continuam abertas" }], bx + bl / 2, CHAO + 70);
  return fechar(t, A_PARTIDA, base);
}
