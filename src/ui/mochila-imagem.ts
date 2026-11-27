// O INVENTÁRIO em imagem, como em jogo (pedido do dono, 26/11/2026): em cima as ABAS (Todos e as categorias, a
// selecionada "levantada" e ligada ao painel), embaixo a GRADE de quadradinhos: a arte do item dentro, a quantidade
// num selo no canto e o nome embaixo. A borda do quadradinho tem a cor da raridade; casa vazia fica tracejada.
// O FUNDO é a bolsa que o personagem carrega (a maior, a única que conta no espaço): bolsos de tecido na cor do cargo
// (sem bolsa), couro bege matelassê (👜 Bolsa), lona azul-marinho com tampa creme (👝 Mochila escolar) ou casco
// verde-menta (🧳 Mala de viagem): cada bolsa na cor da arte dela. A cor do cargo fica nas abas, selos e grade.
// Peças de texto e ícone do kit do celular (celular-kit.ts).

import sharp from "sharp";
import { brilho, linhasCentradas, sakura, texto, tom, semEmoji } from "./banner.ts";
import { corDaTela, escrever, escreverDireita, icone, linhaQueCabe, type Tela } from "./celular-kit.ts";

export type FundoDaBolsa = "bolsos" | "bolsa" | "mochila_escolar" | "mala_de_viagem";
export type RaridadeNaGrade = "comum" | "incomum" | "raro" | "lendario" | "antigo";

export interface AbaDoInventario {
  emoji: string;
  nome: string;
  qtd: number;
  selecionada: boolean;
}
export interface ItemNaGrade {
  emoji: string;
  nome: string;
  qtd: number;
  raridade: RaridadeNaGrade;
}
export interface Inventario {
  /** "Mochila de Hana Sato". */
  titulo: string;
  fundo: FundoDaBolsa;
  dinheiro: string;
  espaco: { usado: number; total: number };
  abas: readonly AbaDoInventario[];
  itens: readonly ItemNaGrade[];
  pagina: number;
  paginas: number;
  /** Uma linha sobre a aba (rodapé do painel). */
  dica: string;
  /** Frase quando a aba está vazia. */
  vazio: string;
}

export const COLUNAS = 5;
export const LINHAS = 4;
export const POR_TELA = COLUNAS * LINHAS;

const L = 960;
const PAD = 30;
const TOPO_ABAS = 132;
const ALTURA_ABA = 86;
const TOPO_PAINEL = TOPO_ABAS + ALTURA_ABA;
const PAD_PAINEL = 24;
const GAP = 16;
const CAIXA = Math.floor((L - 2 * PAD - 2 * PAD_PAINEL - GAP * (COLUNAS - 1)) / COLUNAS);
const ALTURA_CAIXA = 138;
const ALTURA_NOME = 54;
const PASSO = ALTURA_CAIXA + ALTURA_NOME + 12;
const ALTURA_PAINEL = PAD_PAINEL + LINHAS * PASSO + 54;
const A = TOPO_PAINEL + ALTURA_PAINEL + PAD;

export const RARIDADE: Record<RaridadeNaGrade, { borda: string; fundo: string; nome: string }> = {
  antigo: { borda: "#B7A9B3", fundo: "#F4EFF3", nome: "antigo" },
  comum: { borda: "#C9B7C3", fundo: "#FBF6F9", nome: "comum" },
  incomum: { borda: "#5DB97C", fundo: "#EEF9F1", nome: "incomum" },
  raro: { borda: "#5A97E0", fundo: "#EDF4FD", nome: "raro" },
  lendario: { borda: "#E2A93B", fundo: "#FFF6E2", nome: "lendário" },
};

/** Nome da bolsa para o título ("Bolsa de Hana"). */
export const NOME_DO_FUNDO: Record<FundoDaBolsa, string> = {
  bolsos: "Bolsos", bolsa: "Bolsa", mochila_escolar: "Mochila", mala_de_viagem: "Mala",
};

// ---------------- Fundos (o material da bolsa) ----------------

interface Material { defs: string; base: string; enfeites: string }

// As TRÊS bolsas têm a cor da arte do item (a bolsa parece a 👜, a mochila a 👝, a mala a 🧳), para cada uma ser
// bem diferente; só os bolsos (sem bolsa: a roupa do personagem) ficam na cor do cargo.
const BOLSA = { couro: "#E6CBA4", sombra: "#C9A276", costura: "#A87F55", aba: "#B88A5E", ouro: "#E6BE62", ouroEscuro: "#B88A2E" };
const MOCHILA = { lona: "#34437F", trama: "#28336A", tampa: "#F1DFC0", tampaSombra: "#D9C29C", ouro: "#E6BE62", ouroEscuro: "#A87A22" };
const MALA = { casco: "#A6DFBD", sombra: "#7EC79D", canto: "#3E7D5A", alca: "#5B6470" };

/** Adesivo de viagem (mala): círculo com borda branca e um desenho. */
const adesivo = (x: number, y: number, r: number, cor: string, dentro: string, giro = 0) =>
  `<g transform="rotate(${giro} ${x} ${y})"><circle cx="${x}" cy="${y}" r="${r + 5}" fill="#FFFFFF"/><circle cx="${x}" cy="${y}" r="${r}" fill="${cor}"/>${dentro}</g>`;

/** Fivela dourada numa alça (mochila escolar). */
const fivela = (x: number, y: number) =>
  `<rect x="${x - 16}" y="${y - 40}" width="32" height="60" rx="8" fill="${MOCHILA.lona}"/><rect x="${x - 20}" y="${y}" width="40" height="30" rx="7" fill="none" stroke="${MOCHILA.ouro}" stroke-width="7"/><rect x="${x - 3}" y="${y + 2}" width="6" height="26" rx="3" fill="${MOCHILA.ouroEscuro}"/>`;

/** Nuvem branca (adesivo da mala, como na arte). */
const nuvem = (x: number, y: number) =>
  `<g fill="#FFFFFF"><circle cx="${x - 9}" cy="${y + 3}" r="9"/><circle cx="${x + 3}" cy="${y - 4}" r="12"/><circle cx="${x + 13}" cy="${y + 4}" r="8"/><rect x="${x - 18}" y="${y + 2}" width="38" height="10" rx="5"/></g>`;

/** Flor laranja (o outro adesivo da mala). */
const florzinha = (x: number, y: number) =>
  `${[0, 60, 120, 180, 240, 300].map((g) => `<ellipse cx="${x}" cy="${y - 10}" rx="6" ry="9" fill="#F39A3D" transform="rotate(${g} ${x} ${y})"/>`).join("")}<circle cx="${x}" cy="${y}" r="7" fill="#FFD95E"/>`;

function material(fundo: FundoDaBolsa, cor: string): Material {
  if (fundo === "bolsa") {
    // Couro bege matelassê: losangos costurados, pespontos dourados e o fecho na aba de couro.
    const b = BOLSA;
    return {
      defs: `<linearGradient id="couro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tom(b.couro, 0.12)}"/><stop offset="0.6" stop-color="${b.couro}"/><stop offset="1" stop-color="${b.sombra}"/></linearGradient>
        <pattern id="mat" width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0 H60 M0 0 V60" stroke="${b.costura}" stroke-width="2.5" stroke-dasharray="6 4" opacity="0.7"/>
          <rect x="4" y="4" width="52" height="52" rx="12" fill="#FFFFFF" opacity="0.12"/><circle cx="0" cy="0" r="3.5" fill="${b.ouro}"/></pattern>`,
      base: `<rect x="4" y="4" width="${L - 8}" height="${A - 8}" rx="44" fill="url(#couro)"/><rect x="4" y="4" width="${L - 8}" height="${A - 8}" rx="44" fill="url(#mat)"/>
        <rect x="16" y="16" width="${L - 32}" height="${A - 32}" rx="36" fill="none" stroke="#FFF4E0" stroke-width="3" stroke-dasharray="10 7" opacity="0.9"/>`,
      enfeites: `<path d="M${L / 2 - 70} 4 H${L / 2 + 70} V40 Q${L / 2 + 70} 52 ${L / 2 + 58} 52 H${L / 2 - 58} Q${L / 2 - 70} 52 ${L / 2 - 70} 40 Z" fill="${b.aba}"/>
        <rect x="${L / 2 - 30}" y="20" width="60" height="38" rx="9" fill="${b.ouro}" stroke="${b.ouroEscuro}" stroke-width="4"/><rect x="${L / 2 - 14}" y="31" width="28" height="16" rx="5" fill="#FFF3CF" stroke="${b.ouroEscuro}" stroke-width="3"/>
        ${brilho(66, 80, 13, "#FFFFFF", 0.9)}${brilho(L - 66, 80, 13, "#FFFFFF", 0.9)}`,
    };
  }
  if (fundo === "mochila_escolar") {
    // Lona azul-marinho, a tampa creme costurada em cima e as duas fivelas douradas.
    const m = MOCHILA;
    return {
      defs: `<pattern id="mat" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="${m.lona}"/><path d="M0 5 H10 M5 0 V10" stroke="${m.trama}" stroke-width="1.8" opacity="0.8"/><circle cx="2.5" cy="2.5" r="1" fill="#FFFFFF" opacity="0.12"/></pattern>`,
      base: `<rect x="4" y="4" width="${L - 8}" height="${A - 8}" rx="44" fill="url(#mat)"/>
        <rect x="16" y="16" width="${L - 32}" height="${A - 32}" rx="36" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-dasharray="9 7" opacity="0.35"/>
        <path d="M4 48 Q4 4 48 4 H${L - 48} Q${L - 4} 4 ${L - 4} 48 V112 Q${L - 4} 128 ${L - 24} 128 H24 Q4 128 4 112 Z" fill="${m.tampa}"/>
        <path d="M4 112 Q4 128 24 128 H${L - 24} Q${L - 4} 128 ${L - 4} 112" fill="none" stroke="${m.tampaSombra}" stroke-width="6"/>
        <path d="M22 60 Q22 22 60 22 H${L - 60} Q${L - 22} 22 ${L - 22} 60 V106 Q${L - 22} 112 ${L - 30} 112 H30 Q22 112 22 106 Z" fill="none" stroke="${m.tampaSombra}" stroke-width="3" stroke-dasharray="9 6"/>`,
      enfeites: fivela(66, 92) + fivela(L - 66, 92),
    };
  }
  if (fundo === "mala_de_viagem") {
    // Casco verde-menta: frisos, cantoneiras, a alça puxável e os adesivos (nuvem e flor, como na arte).
    const m = MALA;
    return {
      defs: `<linearGradient id="casco" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tom(m.casco, 0.15)}"/><stop offset="1" stop-color="${m.sombra}"/></linearGradient>
        <pattern id="mat" width="64" height="20" patternUnits="userSpaceOnUse"><rect x="0" width="12" height="20" fill="#FFFFFF" opacity="0.22"/><rect x="12" width="4" height="20" fill="${m.canto}" opacity="0.25"/></pattern>`,
      base: `<rect x="4" y="4" width="${L - 8}" height="${A - 8}" rx="40" fill="url(#casco)"/><rect x="4" y="4" width="${L - 8}" height="${A - 8}" rx="40" fill="url(#mat)"/>
        <rect x="${L / 2 - 90}" y="4" width="180" height="34" rx="12" fill="${m.alca}"/><rect x="${L / 2 - 60}" y="12" width="120" height="16" rx="8" fill="${tom(m.alca, -0.35)}"/>
        ${[[4, 4, 1, 1], [L - 4, 4, -1, 1], [4, A - 4, 1, -1], [L - 4, A - 4, -1, -1]].map(([x, y, sx, sy]) =>
          `<path d="M${x} ${y! + sy! * 90} V${y! + sy! * 40} Q${x} ${y} ${x! + sx! * 40} ${y} H${x! + sx! * 90} V${y! + sy! * 22} H${x! + sx! * 44} Q${x! + sx! * 22} ${y! + sy! * 22} ${x! + sx! * 22} ${y! + sy! * 44} V${y! + sy! * 90} Z" fill="${m.canto}"/>`).join("")}`,
      enfeites: adesivo(66, 82, 28, "#8FD0F2", nuvem(66, 80), -12) + adesivo(L - 66, 82, 28, "#FFE38A", florzinha(L - 66, 82), 10),
    };
  }
  // Sem bolsa: o bolso da roupa (tecido macio, costura dupla), na cor do cargo.
  const claro = tom(cor, 0.35);
  return {
    defs: `<pattern id="mat" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><rect width="14" height="14" fill="${claro}"/><path d="M0 7 H14" stroke="${tom(cor, 0.1)}" stroke-width="3" opacity="0.45"/></pattern>`,
    base: `<rect x="4" y="4" width="${L - 8}" height="${A - 8}" rx="44" fill="url(#mat)"/>
      <rect x="16" y="16" width="${L - 32}" height="${A - 32}" rx="36" fill="none" stroke="${tom(cor, -0.2)}" stroke-width="3" stroke-dasharray="10 7" opacity="0.6"/>
      <rect x="24" y="24" width="${L - 48}" height="${A - 48}" rx="30" fill="none" stroke="${tom(cor, -0.2)}" stroke-width="3" stroke-dasharray="10 7" opacity="0.4"/>`,
    enfeites: "", // sem flores (pedido do dono)
  };
}

// ---------------- Peças ----------------

/** Nome centrado embaixo da caixa: uma linha; se não couber, duas (a segunda corta com reticências). */
async function nomeCentrado(t: Tela, nome: string, tam: number, cor: string, cx: number, y: number, max: number): Promise<void> {
  const limpo = semEmoji(nome) || " ";
  const inteiro = await texto(limpo, tam, cor);
  const por = async (s: string, yy: number) => {
    const r = await linhaQueCabe(s, tam, max, cor);
    t.pecas.push({ input: r.input, left: Math.round(cx - r.w / 2), top: Math.round(yy) });
    return r;
  };
  if (inteiro.w <= max) return void (await por(limpo, y + 13));
  const palavras = limpo.split(" ");
  let primeira = palavras[0]!;
  let n = 1;
  while (n < palavras.length) {
    const tentativa = `${primeira} ${palavras[n]}`;
    if ((await texto(tentativa, tam, cor)).w > max) break;
    primeira = tentativa;
    n++;
  }
  // Duas linhas numa imagem só (cada linha separada sairia desalinhada: a altura da imagem varia com as letras).
  let segunda = palavras.slice(n).join(" ");
  let tamanho = tam;
  while ((await texto(primeira, tamanho, cor)).w > max && tamanho > tam * 0.8) tamanho--;
  if ((await texto(segunda, tamanho, cor)).w > max) {
    while (segunda.length > 1 && (await texto(`${segunda}…`, tamanho, cor)).w > max) segunda = segunda.slice(0, -1).trimEnd();
    segunda = `${segunda}…`;
  }
  const r = await linhasCentradas([primeira, segunda], tamanho, cor);
  t.pecas.push({ input: r.input, left: Math.round(cx - r.w / 2), top: Math.round(y + 6) });
}

/** Selo de quantidade ("×12") no canto de cima à direita da caixa. */
async function selo(t: Tela, qtd: number, xDireita: number, y: number): Promise<void> {
  const r = await texto(`×${qtd.toLocaleString("pt-BR")}`, 17, "#FFFFFF");
  const l = r.w + 18;
  const x = xDireita - l;
  t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="28" rx="14" fill="${t.escuro}" stroke="#FFFFFF" stroke-width="3"/>`);
  t.pecas.push({ input: r.input, left: Math.round(x + 9), top: Math.round(y + 14 - r.h / 2) });
}

// ---------------- A tela ----------------

export async function desenharInventario(corNumero: number, inv: Inventario): Promise<Buffer> {
  const cor = corDaTela(corNumero);
  const t: Tela = { cor, escuro: tom(cor, -0.62), suave: tom(cor, -0.38), pecas: [], svg: [] };
  const mat = material(inv.fundo, cor);

  // Cabeçalho: título num cartão e, à direita, Mi-Yens e espaço.
  const cab = { x: PAD + 76, y: 46, a: 66 };
  t.svg.push(`<rect x="${cab.x}" y="${cab.y}" width="${L - 2 * cab.x}" height="${cab.a}" rx="33" fill="#FFFFFF" opacity="0.94"/>`);
  const dir = L - cab.x - 24;
  const esp = await escreverDireita(t, `${inv.espaco.usado}/${inv.espaco.total}`, 22, inv.espaco.usado > inv.espaco.total ? "#C2415B" : t.escuro, dir, cab.y + 10);
  const bl = 110;
  const bx = dir - bl;
  const fr = Math.min(1, inv.espaco.usado / Math.max(1, inv.espaco.total));
  t.svg.push(`<rect x="${bx}" y="${cab.y + 42}" width="${bl}" height="10" rx="5" fill="${tom(cor, 0.7)}"/><rect x="${bx}" y="${cab.y + 42}" width="${Math.max(10, bl * fr)}" height="10" rx="5" fill="${fr >= 1 ? "#C2415B" : cor}"/>`);
  await escreverDireita(t, "ESPAÇO", 13, t.suave, dir - esp.w - 10, cab.y + 16);
  const din = await escreverDireita(t, inv.dinheiro, 22, t.escuro, bx - 26, cab.y + 21);
  const ic = await icone("💴", 30);
  if (ic) t.pecas.push({ input: ic, left: Math.round(bx - 26 - din.w - 38), top: cab.y + 18 });
  await escrever(t, inv.titulo, 28, t.escuro, cab.x + 26, cab.y + 15, Math.max(120, bx - 26 - din.w - 60 - cab.x - 26));

  // Abas.
  const larguraAbas = L - 2 * PAD;
  const la = larguraAbas / inv.abas.length;
  for (const [n, aba] of inv.abas.entries()) {
    const x = PAD + n * la + 3;
    const l = la - 6;
    const y = aba.selecionada ? TOPO_ABAS - 8 : TOPO_ABAS;
    const a = TOPO_PAINEL - y + (aba.selecionada ? 22 : 0);
    t.svg.push(aba.selecionada
      ? `<path d="M${x} ${y + a} V${y + 18} Q${x} ${y} ${x + 18} ${y} H${x + l - 18} Q${x + l} ${y} ${x + l} ${y + 18} V${y + a} Z" fill="#FFFFFF"/>`
      : `<path d="M${x} ${y + a} V${y + 16} Q${x} ${y} ${x + 16} ${y} H${x + l - 16} Q${x + l} ${y} ${x + l} ${y + 16} V${y + a} Z" fill="#FFFFFF" opacity="0.62"/>`);
    const lado = aba.selecionada ? 38 : 32;
    const icA = await icone(aba.emoji, lado, false);
    if (icA) t.pecas.push({ input: icA, left: Math.round(x + l / 2 - lado / 2), top: Math.round(y + (aba.selecionada ? 16 : 12)) });
    const nome = await linhaQueCabe(aba.nome, aba.selecionada ? 17 : 15, l - 10, aba.selecionada ? t.escuro : t.suave);
    t.pecas.push({ input: nome.input, left: Math.round(x + l / 2 - nome.w / 2), top: Math.round(y + (aba.selecionada ? 58 : 50)) });
    if (aba.qtd > 0) {
      const q = await texto(aba.qtd > 999 ? "999+" : String(aba.qtd), 13, "#FFFFFF");
      const ql = Math.max(24, q.w + 12);
      t.svg.push(`<rect x="${x + l - ql - 6}" y="${y + 6}" width="${ql}" height="22" rx="11" fill="${aba.selecionada ? cor : t.suave}"/>`);
      t.pecas.push({ input: q.input, left: Math.round(x + l - 6 - ql / 2 - q.w / 2), top: Math.round(y + 17 - q.h / 2) });
    }
  }

  // Painel (o forro da bolsa) e a grade.
  t.svg.push(`<rect x="${PAD}" y="${TOPO_PAINEL}" width="${larguraAbas}" height="${ALTURA_PAINEL}" rx="28" fill="#FFFFFF" opacity="0.9"/>`);
  const x0 = PAD + PAD_PAINEL;
  const y0 = TOPO_PAINEL + PAD_PAINEL;
  for (let k = 0; k < POR_TELA; k++) {
    const x = x0 + (k % COLUNAS) * (CAIXA + GAP);
    const y = y0 + Math.floor(k / COLUNAS) * PASSO;
    const it = inv.itens[k];
    if (!it) {
      t.svg.push(`<rect x="${x + 2}" y="${y + 2}" width="${CAIXA - 4}" height="${ALTURA_CAIXA - 4}" rx="20" fill="${tom(cor, 0.88)}" stroke="${tom(cor, -0.1)}" stroke-width="2.5" stroke-dasharray="9 8" opacity="0.7"/>`);
      t.svg.push(sakura(x + CAIXA / 2, y + ALTURA_CAIXA / 2, 14, k * 17, tom(cor, 0.5), "#FFFFFF", 0.45));
      continue;
    }
    const r = RARIDADE[it.raridade];
    t.svg.push(
      `<rect x="${x}" y="${y + 5}" width="${CAIXA}" height="${ALTURA_CAIXA}" rx="22" fill="${tom(r.borda, -0.25)}" opacity="0.25"/>`,
      `<rect x="${x}" y="${y}" width="${CAIXA}" height="${ALTURA_CAIXA}" rx="22" fill="${r.fundo}" stroke="${r.borda}" stroke-width="4.5"/>`,
      `<ellipse cx="${x + CAIXA / 2}" cy="${y + ALTURA_CAIXA - 24}" rx="${CAIXA * 0.3}" ry="8" fill="${r.borda}" opacity="0.18"/>`,
      `<path d="M${x + 16} ${y + 22} Q${x + 18} ${y + 10} ${x + 34} ${y + 9}" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.9"/>`,
    );
    if (it.raridade === "lendario") t.svg.push(brilho(x + 24, y + ALTURA_CAIXA - 26, 9, r.borda), brilho(x + CAIXA - 22, y + ALTURA_CAIXA - 40, 6, r.borda));
    if (it.raridade === "raro") t.svg.push(brilho(x + 24, y + ALTURA_CAIXA - 26, 7, r.borda, 0.8));
    const lado = 92;
    const arte = (await icone(it.emoji, lado)) ?? (await icone("📦", lado));
    if (arte) t.pecas.push({ input: arte, left: Math.round(x + (CAIXA - lado) / 2), top: Math.round(y + (ALTURA_CAIXA - lado) / 2 - 2) });
    await selo(t, it.qtd, x + CAIXA + 6, y - 10);
    await nomeCentrado(t, it.nome, 18, t.escuro, x + CAIXA / 2, y + ALTURA_CAIXA + 5, CAIXA + 10);
  }
  if (!inv.itens.length) {
    const p = await linhaQueCabe(inv.vazio, 24, larguraAbas - 160, t.escuro);
    const cy = y0 + PASSO + ALTURA_CAIXA / 2;
    t.svg.push(`<rect x="${L / 2 - p.w / 2 - 40}" y="${cy - 40}" width="${p.w + 80}" height="80" rx="40" fill="#FFFFFF" stroke="${tom(cor, 0.3)}" stroke-width="3"/>`,
      sakura(L / 2 - p.w / 2 - 40, cy - 34, 16, 20, cor, "#FFFFFF"));
    t.pecas.push({ input: p.input, left: Math.round(L / 2 - p.w / 2), top: Math.round(cy - p.h / 2) });
  }

  // Rodapé do painel: a dica da aba e a página.
  const yr = TOPO_PAINEL + ALTURA_PAINEL - 44;
  t.svg.push(`<path d="M${x0} ${yr - 8} H${L - x0}" stroke="${tom(cor, 0.4)}" stroke-width="2" stroke-dasharray="4 6"/>`);
  const pag = inv.paginas > 1 ? await escreverDireita(t, `página ${inv.pagina + 1}/${inv.paginas}`, 17, t.escuro, L - x0, yr + 6) : null;
  await escrever(t, inv.dica, 17, t.suave, x0, yr + 6, larguraAbas - 2 * PAD_PAINEL - (pag ? pag.w + 24 : 0));

  const svg = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg"><defs>${mat.defs}</defs>${mat.base}${mat.enfeites}${t.svg.join("")}</svg>`;
  return sharp(Buffer.from(svg)).composite(t.pecas).webp({ quality: 90 }).toBuffer();
}
