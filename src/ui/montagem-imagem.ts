// O PEDIDO sendo montado no balcão, peça por peça (pedido do dono, 29/11/2026: o drinque "tipo Picrew" ficou bom, "da pra
// colocar isso no trabalho também"). Cinco empregos do molde `pedidoDoJeitoDele` ganham a peça que muda a cada escolha:
//   🧋 Bubble tea   o chá e o sabor pintam o copo, as pérolas caem no fundo; completo, o copo é selado e ganha o canudo;
//   ☕ Cafeteria    o tamanho escolhe a xícara (xícara com pires, caneca, copo alto de vidro), a bebida dá a cor, o leite
//                   faz a espuma (a do cappuccino sobe), a calda escorre por cima;
//   🍰 Confeitaria  o tamanho dá os andares, a massa pinta o bolo (com o recheio em faixas), a cobertura cobre e escorre;
//                   morango e frutas vermelhas põem as frutas no topo;
//   🍜 Ramen        o caldo enche a tigela, a massa entra (macia mais grossa, firme mais fina), a cobertura vai por cima;
//   💐 Floricultura a flor forma o buquê, o embrulho envolve (kraft, celofane, caixa, laço de cetim ou papel branco).
// Recipientes desenhados aqui (as peças encaixam sempre no mesmo lugar); as peças com forma própria (flores, coberturas) são
// arte do Codex em assets/minigames/sprites/ (lote 56), com o emoji de reserva. Mesmo tamanho do drinque (300 × 320), que o
// balcão (src/ui/minigame-cenas.ts, `objeto`) cola no vão entre quem fala e o quadro.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { pngDoEmoji } from "./icone.ts";
import { misturar } from "./drinque-imagem.ts";

const W = 300, H = 320;
const TRACO = "#6E1D47";
const PASTA = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "assets", "minigames", "sprites");
type Escolhas = Readonly<Record<string, string | undefined>>;

/** A peça de arte (o emoji de reserva sem ela), no quadrado `lado`. */
async function peca(nome: string, emoji: string, lado: number): Promise<Buffer | null> {
  const arquivo = path.join(PASTA, `${nome}.png`);
  return existsSync(arquivo)
    ? sharp(readFileSync(arquivo)).resize(lado, lado, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
    : pngDoEmoji(emoji, lado, true).catch(() => null);
}

/** Uma forma de adesivo: a borda branca por fora, o preenchimento e o contorno. */
const forma = (d: string, cor: string, extra = "") =>
  `<path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="15" stroke-linejoin="round"/><path d="${d}" fill="${cor}" stroke="${TRACO}" stroke-width="5" stroke-linejoin="round" ${extra}/>`;
/** Uma alça grossa com contorno (um traço largo da cor por cima de um traço do contorno). */
const alca = (d: string, cor: string) =>
  `<path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="34" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${TRACO}" stroke-width="22" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${cor}" stroke-width="12" stroke-linecap="round"/>`;
const sombra = (rx: number, cy = 303) => `<ellipse cx="150" cy="${cy}" rx="${rx}" ry="10" fill="#000000" opacity="0.22"/>`;
const svg = (corpo: string, defs = "") =>
  Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${corpo}</svg>`);
/** Vidro/plástico transparente: borda branca só por FORA (a máscara), o vidro claro e, depois, o contorno. */
const defsDoVidro = (d: string) =>
  `<clipPath id="dentro"><path d="${d}"/></clipPath><mask id="fora"><rect width="${W}" height="${H}" fill="#FFFFFF"/><path d="${d}" fill="#000000"/></mask>`;
const bordaDoVidro = (d: string) => `<path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="15" stroke-linejoin="round" mask="url(#fora)"/>`;
const contorno = (d: string, tracejado = false) =>
  `<path d="${d}" fill="none" stroke="${TRACO}" stroke-width="5" stroke-linejoin="round" ${tracejado ? 'stroke-dasharray="14 10"' : ""}/>`;

async function juntar(fundo: Buffer, pecas: sharp.OverlayOptions[]): Promise<Buffer> {
  return pecas.length ? sharp(fundo).composite(pecas).png().toBuffer() : sharp(fundo).png().toBuffer();
}

// ---------------- 🧋 Bubble tea ----------------

export const COR_DO_CHA: Readonly<Record<string, string>> = {
  "Preto": "#B57A4E", "Verde": "#CFE39A", "Oolong": "#DDA866", "Jasmim": "#F3E7AE", "Só leite": "#FBF3E6",
};
export const COR_DO_SABOR: Readonly<Record<string, string>> = {
  "Taro": "#C3A3E0", "Morango": "#F7A8BE", "Manga": "#FFD166", "Maracujá": "#F9C04F", "Caramelo": "#D9A066",
};
const COPO_DO_BUBBLE = "M80,74 L100,288 Q101,298 112,298 L188,298 Q199,298 200,288 L220,74 Z";

export async function desenharBubbleTea(e: Escolhas): Promise<Buffer> {
  const { cha, sabor, perolas } = e;
  const cor = cha && sabor ? misturar(COR_DO_CHA[cha] ?? "#EEE", COR_DO_SABOR[sabor] ?? "#EEE", 0.55)
    : cha ? COR_DO_CHA[cha] : sabor ? COR_DO_SABOR[sabor] : null;
  const pronto = !!(cha && sabor && perolas);
  const s: string[] = [sombra(70), bordaDoVidro(COPO_DO_BUBBLE), `<path d="${COPO_DO_BUBBLE}" fill="#FFFFFF" fill-opacity="0.35"/>`];
  s.push(`<g clip-path="url(#dentro)">`);
  if (cor) s.push(`<rect x="0" y="104" width="${W}" height="${H}" fill="${cor}" fill-opacity="0.94"/>`, `<rect x="0" y="104" width="${W}" height="9" fill="#FFFFFF" fill-opacity="0.4"/>`);
  // As pérolas no fundo, três fileiras.
  const lugares: [number, number][] = [];
  for (const [y, x0] of [[284, 112], [264, 104], [244, 112]] as const) for (let x = x0; x <= 196; x += 20) lugares.push([x, y]);
  if (perolas === "Tapioca") {
    for (const [x, y] of lugares) s.push(`<circle cx="${x}" cy="${y}" r="10" fill="#3B2230" stroke="${TRACO}" stroke-width="2"/><circle cx="${x - 3}" cy="${y - 4}" r="3" fill="#FFFFFF" opacity="0.7"/>`);
  } else if (perolas === "Popping de morango") {
    for (const [x, y] of lugares) s.push(`<circle cx="${x}" cy="${y}" r="10" fill="#F46A86" fill-opacity="0.88" stroke="${TRACO}" stroke-width="2"/><circle cx="${x - 3}" cy="${y - 4}" r="3.5" fill="#FFFFFF" opacity="0.85"/>`);
  } else if (perolas === "Gelatina de coco") {
    for (const [x, y] of lugares) s.push(`<rect x="${x - 8}" y="${y - 8}" width="16" height="16" rx="4" transform="rotate(${(x * 3 + y) % 50 - 25} ${x} ${y})" fill="#FFF8EC" fill-opacity="0.92" stroke="${TRACO}" stroke-width="2"/>`);
  }
  s.push(`</g>`);
  // Pronto: o canudo grosso (a parte de dentro aparece pelo copo) e o selo por cima.
  if (pronto) {
    s.push(`<g transform="rotate(10 160 74)"><rect x="150" y="74" width="22" height="190" fill="#98E5C1" fill-opacity="0.5"/></g>`);
  }
  s.push(`<path d="M100,96 L114,276" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" opacity="0.7"/>`, contorno(COPO_DO_BUBBLE, !cor && !perolas));
  if (pronto) {
    s.push(
      `<g transform="rotate(10 160 74)">${forma("M150,6 H172 V74 H150 Z", "#98E5C1")}</g>`,
      forma("M72,62 Q150,54 228,62 L224,80 Q150,74 76,80 Z", "#C39BEA"),
      ...[[104, 68], [132, 65], [168, 65], [196, 68]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#FFF8EC"/>`),
    );
  }
  return juntar(svg(s.join(""), defsDoVidro(COPO_DO_BUBBLE)), []);
}

// ---------------- ☕ Cafeteria ----------------

export const COR_DO_CAFE: Readonly<Record<string, string>> = {
  "Latte": "#C99A6E", "Cappuccino": "#A8714A", "Mocha": "#734630", "Matcha latte": "#9CC77A",
};
export const COR_DO_LEITE: Readonly<Record<string, string>> = { "Integral": "#FFFDF6", "Desnatado": "#F2EFE8", "Aveia": "#EADCC0" };
export const COR_DA_CALDA: Readonly<Record<string, string>> = { "Caramelo": "#D98A2B", "Baunilha": "#F3DE8E", "Avelã": "#8B5A3C" };
const LOUCA = "#FFF8EC", FAIXA = "#A9CFF0";

/** A superfície da bebida (vista de cima, dentro da boca do recipiente): a cor, a espuma, o desenho do leite e a calda. */
function superficie(cx: number, cy: number, rx: number, ry: number, e: Escolhas, fundo: string): string {
  const { base, leite, calda } = e;
  const s: string[] = [`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${base ? COR_DO_CAFE[base] : fundo}" stroke="${TRACO}" stroke-width="4"/>`];
  if (leite) {
    const espuma = COR_DO_LEITE[leite]!;
    const k = leite === "Desnatado" ? 0.55 : 0.8;
    if (base === "Cappuccino") {
      // A espuma alta passa da borda.
      s.push(`<path d="M${cx - rx * 0.92},${cy} Q${cx - rx * 0.9},${cy - ry * 3.2} ${cx},${cy - ry * 3.1} Q${cx + rx * 0.9},${cy - ry * 3.2} ${cx + rx * 0.92},${cy} Z" fill="${espuma}" stroke="${TRACO}" stroke-width="4"/>`);
    } else {
      s.push(`<ellipse cx="${cx}" cy="${cy}" rx="${rx * k}" ry="${ry * k}" fill="${espuma}"/>`);
      // O desenho do leite (uma folhinha) na cor da bebida.
      if (base) s.push(`<path d="M${cx - rx * 0.4},${cy} Q${cx},${cy - ry * 0.75} ${cx + rx * 0.4},${cy} Q${cx},${cy + ry * 0.75} ${cx - rx * 0.4},${cy} Z" fill="none" stroke="${COR_DO_CAFE[base]}" stroke-width="4"/><path d="M${cx - rx * 0.4},${cy} H${cx + rx * 0.45}" stroke="${COR_DO_CAFE[base]}" stroke-width="3"/>`);
    }
  }
  if (calda && calda !== "Sem calda") {
    const topo = base === "Cappuccino" && leite ? cy - ry * 2.2 : cy;
    const pts: string[] = [];
    for (let i = 0; i <= 6; i++) pts.push(`${cx - rx * 0.62 + (i * rx * 1.24) / 6},${topo + (i % 2 ? ry * 0.35 : -ry * 0.35)}`);
    s.push(`<polyline points="${pts.join(" ")}" fill="none" stroke="${TRACO}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${pts.join(" ")}" fill="none" stroke="${COR_DA_CALDA[calda]}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  return s.join("");
}

export async function desenharCafe(e: Escolhas): Promise<Buffer> {
  const vazio = !e.base && !e.leite && !e.calda && !e.tamanho;
  if (e.tamanho === "Grande") {
    // O copo alto de vidro: dá para ver o leite embaixo e o café em cima.
    const copo = "M92,74 L100,288 Q101,298 112,298 L188,298 Q199,298 200,288 L208,74 Z";
    const s: string[] = [sombra(70), bordaDoVidro(copo), `<path d="${copo}" fill="#FFFFFF" fill-opacity="0.38"/>`, `<g clip-path="url(#dentro)">`];
    if (e.base || e.leite) {
      const cafe = e.base ? COR_DO_CAFE[e.base]! : COR_DO_LEITE[e.leite!]!;
      s.push(`<rect x="0" y="100" width="${W}" height="${H}" fill="${cafe}"/>`);
      if (e.leite && e.base) s.push(`<rect x="0" y="190" width="${W}" height="${H}" fill="${misturar(cafe, COR_DO_LEITE[e.leite]!, 0.7)}"/>`, `<rect x="0" y="182" width="${W}" height="10" fill="${misturar(cafe, COR_DO_LEITE[e.leite]!, 0.4)}"/>`);
      if (e.leite) s.push(`<rect x="0" y="100" width="${W}" height="${e.base === "Cappuccino" ? 34 : e.leite === "Desnatado" ? 10 : 20}" fill="${COR_DO_LEITE[e.leite]}"/>`);
      if (e.calda && e.calda !== "Sem calda") s.push(...[116, 140, 172, 192].map((x, i) => `<path d="M${x},100 Q${x + 4},${130 + i * 12} ${x},${150 + i * 16}" fill="none" stroke="${COR_DA_CALDA[e.calda!]}" stroke-width="6" stroke-linecap="round" opacity="0.9"/>`));
    }
    s.push(`</g>`);
    if (e.base || e.leite) s.push(superficie(150, 100, 53, 9, e, "#EEE"));
    s.push(`<path d="M106,96 L114,276" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" opacity="0.7"/>`, contorno(copo));
    return juntar(svg(s.join(""), defsDoVidro(copo)), []);
  }
  if (e.tamanho === "Pequeno") {
    // A xícara com o pires.
    const corpo = "M90,196 Q90,282 150,284 Q210,282 210,196 Z";
    const s = [
      sombra(96, 300),
      forma("M54,288 Q54,276 150,276 Q246,276 246,288 Q246,300 150,300 Q54,300 54,288 Z", LOUCA),
      alca("M206,214 Q240,210 236,236 Q232,258 198,254", LOUCA),
      forma(corpo, LOUCA),
      `<path d="M96,230 Q150,250 204,230" fill="none" stroke="${FAIXA}" stroke-width="10" stroke-linecap="round"/>`,
      superficie(150, 196, 60, 14, e, "#EFE3D3"),
    ];
    return juntar(svg(s.join("")), []);
  }
  // A caneca (médio; sem tamanho escolhido, a caneca tracejada).
  const corpo = "M84,150 L88,284 Q90,296 102,296 L198,296 Q210,296 212,284 L216,150 Z";
  const s = [
    sombra(80),
    vazio ? "" : alca("M214,186 Q252,186 250,220 Q248,254 212,252", LOUCA),
    vazio ? `<path d="${corpo}" fill="#FFFFFF" fill-opacity="0.3"/>${contorno(corpo, true)}` : forma(corpo, LOUCA),
    vazio ? "" : `<rect x="88" y="214" width="124" height="14" fill="${FAIXA}"/>`,
    vazio ? `<ellipse cx="150" cy="150" rx="66" ry="16" fill="none" stroke="${TRACO}" stroke-width="4" stroke-dasharray="14 10"/>` : superficie(150, 150, 66, 16, e, "#EFE3D3"),
  ];
  return juntar(svg(s.join("")), []);
}

// ---------------- 🍰 Confeitaria ----------------

export const COR_DA_MASSA: Readonly<Record<string, string>> = {
  "Pão de ló": "#F6D77E", "Chocolate": "#8A5638", "Baunilha": "#FBEBC4", "Red velvet": "#C8495B", "Massa de arroz": "#FFF4E4",
};
/** A cor da cobertura (o topo e o que escorre). */
export const COR_DA_COBERTURA: Readonly<Record<string, string>> = {
  "Chantilly": "#FFFDF8", "Ganache": "#5B3324", "Morango": "#F6A5B8", "Glacê": "#FFFDF8", "Frutas vermelhas": "#FFFDF8",
};
const ANDARES: Readonly<Record<string, readonly [number, number][]>> = {
  "Pequeno": [[176, 88]], "Médio": [[196, 72], [136, 62]], "Grande": [[206, 60], [154, 54], [104, 48]],
};

function andar(cx: number, fundo: number, w: number, h: number, e: Escolhas): string {
  const x1 = cx - w / 2, x2 = cx + w / 2, topo = fundo - h, ry = 12;
  const lado = `M${x1},${topo} L${x1},${fundo} A${w / 2},${ry} 0 0 0 ${x2},${fundo} L${x2},${topo} Z`;
  const glace = e.cobertura === "Glacê";
  const massa = glace ? COR_DA_COBERTURA["Glacê"]! : e.massa ? COR_DA_MASSA[e.massa]! : "#FFFFFF";
  const s: string[] = [
    `<path d="${lado}" fill="none" stroke="#FFFFFF" stroke-width="15"/><ellipse cx="${cx}" cy="${topo}" rx="${w / 2}" ry="${ry}" fill="none" stroke="#FFFFFF" stroke-width="15"/>`,
    `<path d="${lado}" fill="${massa}" ${e.massa || glace ? "" : 'fill-opacity="0.3"'}/>`,
  ];
  // O recheio em faixas (bolo "pelado" mostra as camadas; o glacê cobre tudo).
  if (e.massa && !glace) {
    const recheio = e.massa === "Massa de arroz" ? "#F7D9E6" : "#FFF8EC";
    for (const k of [0.36, 0.7]) s.push(`<path d="M${x1 + 3},${topo + h * k} A${w / 2},${ry} 0 0 0 ${x2 - 3},${topo + h * k}" fill="none" stroke="${recheio}" stroke-width="7"/>`);
  }
  if (glace) s.push(`<path d="M${x1 + 14},${topo + 16} L${x1 + 14},${fundo - 4}" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity="0.9"/>`);
  // A cobertura escorrendo (menos o chantilly, que fica em cima, e o glacê, que já cobre).
  const cob = e.cobertura;
  if (cob && cob !== "Chantilly" && !glace) {
    const cor = cob === "Frutas vermelhas" ? "#FFFDF8" : COR_DA_COBERTURA[cob]!;
    // A borda da cobertura segue a curva da frente do bolo, com gotas redondas penduradas.
    const curva = (x: number) => topo + ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / (w / 2)) ** 2)) + 6;
    const n = Math.max(4, Math.round(w / 34));
    const passo = w / n, larg = Math.min(16, passo * 0.5);
    let d = `M${x1},${topo} L${x1},${curva(x1).toFixed(1)}`;
    for (let i = 0; i < n; i++) {
      const xc = x1 + passo * (i + 0.5);
      const comp = h * (0.22 + ((i * 5) % 3) * 0.1);
      const a = xc - larg / 2, b = xc + larg / 2;
      d += ` L${a.toFixed(1)},${curva(a).toFixed(1)} L${a.toFixed(1)},${(curva(a) + comp).toFixed(1)} A${larg / 2},${larg / 2} 0 0 0 ${b.toFixed(1)},${(curva(b) + comp).toFixed(1)} L${b.toFixed(1)},${curva(b).toFixed(1)}`;
    }
    d += ` L${x2},${curva(x2).toFixed(1)}`;
    d += ` L${x2},${topo} Z`;
    s.push(`<path d="${d}" fill="${cor}" stroke="${TRACO}" stroke-width="3" stroke-linejoin="round"/>`);
  }
  s.push(`<path d="${lado}" fill="none" stroke="${TRACO}" stroke-width="5" stroke-linejoin="round" ${e.massa || glace ? "" : 'stroke-dasharray="14 10"'}/>`);
  const topoCor = cob ? (cob === "Frutas vermelhas" ? "#FFFDF8" : COR_DA_COBERTURA[cob]!) : massa;
  s.push(`<ellipse cx="${cx}" cy="${topo}" rx="${w / 2}" ry="${ry}" fill="${topoCor}" ${e.massa || cob ? "" : 'fill-opacity="0.3"'} stroke="${TRACO}" stroke-width="5" ${e.massa || cob ? "" : 'stroke-dasharray="14 10"'}/>`);
  // O chantilly em bolinhas na beirada da frente.
  if (cob === "Chantilly") {
    const n = Math.round(w / 22);
    for (let i = 0; i <= n; i++) {
      const x = x1 + 8 + (i * (w - 16)) / n;
      const y = topo + ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / (w / 2)) ** 2));
      s.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="#FFFDF8" stroke="${TRACO}" stroke-width="3"/><circle cx="${(x - 2).toFixed(1)}" cy="${(y - 3).toFixed(1)}" r="2.5" fill="#FFFFFF"/>`);
    }
  }
  return s.join("");
}

export async function desenharBolo(e: Escolhas): Promise<Buffer> {
  const andares = ANDARES[e.tamanho ?? ""] ?? ANDARES["Pequeno"]!;
  const s: string[] = [
    sombra(70),
    // O prato de bolo com o pé.
    forma("M126,276 L114,298 H186 L174,276 Z", "#DDF1E8"),
    forma("M26,272 Q26,258 150,258 Q274,258 274,272 Q274,286 150,286 Q26,286 26,272 Z", "#DDF1E8"),
  ];
  let fundo = 268;
  let topo = fundo;
  let largura = 0;
  for (const [w, h] of andares) {
    s.push(andar(150, fundo, w, h, e));
    topo = fundo - h;
    largura = w;
    fundo = topo + 4;
  }
  const pecas: sharp.OverlayOptions[] = [];
  const fruta = e.cobertura === "Morango" ? await peca("bolo_morangos", "🍓", Math.round(largura * 0.86))
    : e.cobertura === "Frutas vermelhas" ? await peca("bolo_frutas_vermelhas", "🫐", Math.round(largura * 0.8)) : null;
  if (fruta) {
    const m = await sharp(fruta).metadata();
    pecas.push({ input: fruta, left: Math.round(150 - (m.width ?? 0) / 2), top: Math.max(0, Math.round(topo + 10 - (m.height ?? 0) * 0.8)) });
  }
  return juntar(svg(s.join("")), pecas);
}

// ---------------- 🍜 Ramen ----------------

export const COR_DO_CALDO: Readonly<Record<string, string>> = {
  "Shoyu": "#B9733E", "Miso": "#D69A55", "Tonkotsu": "#F2E3C6", "Shio": "#F3DB97", "Vegetariano": "#C9D98E",
};
/** A massa: a cor, a grossura e o quanto ondula. */
const MASSA_DO_RAMEN: Readonly<Record<string, { cor: string; grossura: number; onda: number }>> = {
  "Macia": { cor: "#FAEAB4", grossura: 10, onda: 5 }, "Normal": { cor: "#F5D985", grossura: 7, onda: 7 }, "Firme": { cor: "#EEC95C", grossura: 5, onda: 9 },
};
/** A cobertura: a peça, o emoji de reserva, o tamanho e o centro na tigela. */
const COBERTURA_DO_RAMEN: Readonly<Record<string, { arte: string; emoji: string; lado: number; x: number; y: number }>> = {
  "Ovo marinado": { arte: "ramen_ovo", emoji: "🥚", lado: 104, x: 206, y: 146 },
  "Milho e manteiga": { arte: "ramen_milho", emoji: "🌽", lado: 100, x: 150, y: 146 },
  "Nori": { arte: "ramen_nori", emoji: "🍙", lado: 122, x: 96, y: 112 },
  "Cebolinha extra": { arte: "ramen_cebolinha", emoji: "🌿", lado: 104, x: 150, y: 148 },
};

export async function desenharRamen(e: Escolhas): Promise<Buffer> {
  const { caldo, massa, cobertura } = e;
  const corpo = "M18,150 Q24,262 150,268 Q276,262 282,150 Z";
  const sopa = `<ellipse cx="150" cy="156" rx="118" ry="32"/>`;
  const s: string[] = [
    sombra(90),
    forma("M108,262 L104,292 Q104,298 112,298 H188 Q196,298 196,292 L192,262 Z", LOUCA),
    forma(corpo, LOUCA),
    // A faixa de ondas azul na tigela.
    `<g clip-path="url(#tigela)"><rect x="0" y="196" width="${W}" height="20" fill="${FAIXA}"/>${[40, 80, 120, 160, 200, 240].map((x) => `<path d="M${x},212 Q${x + 10},198 ${x + 20},212" fill="none" stroke="#FFFFFF" stroke-width="4"/>`).join("")}</g>`,
    contorno(corpo),
    `<ellipse cx="150" cy="150" rx="132" ry="40" fill="#F1E4D2" stroke="${TRACO}" stroke-width="5"/>`,
  ];
  if (caldo) {
    s.push(`<ellipse cx="150" cy="156" rx="118" ry="32" fill="${COR_DO_CALDO[caldo]}"/>`,
      ...[[96, 150, 6], [118, 166, 4], [188, 160, 5], [214, 150, 3], [170, 170, 4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFFFFF" opacity="0.4"/>`));
  }
  if (massa) {
    const m = MASSA_DO_RAMEN[massa]!;
    s.push(`<g clip-path="url(#sopa)">`);
    for (const [y, x0, x1] of [[140, 70, 230], [150, 54, 246], [160, 50, 250], [170, 60, 240], [180, 84, 216]] as const) {
      let d = `M${x0},${y}`;
      for (let x = x0; x < x1; x += 20) d += ` Q${x + 10},${y + (((x / 20) % 2) ? m.onda : -m.onda)} ${x + 20},${y}`;
      s.push(`<path d="${d}" fill="none" stroke="${TRACO}" stroke-width="${m.grossura + 4}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${m.cor}" stroke-width="${m.grossura}" stroke-linecap="round"/>`);
    }
    s.push(`</g>`);
  }
  if (caldo || massa) s.push(`<ellipse cx="150" cy="156" rx="118" ry="32" fill="none" stroke="${TRACO}" stroke-width="3" opacity="0.6"/>`);
  // Pronto: o vapor.
  if (caldo && massa && cobertura) {
    s.push(...[[118, 0], [182, 14]].map(([x, dy]) => `<path d="M${x},${96 + dy} Q${x - 16},${76 + dy} ${x},${58 + dy} Q${x + 16},${40 + dy} ${x},${20 + dy}" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" opacity="0.85"/>`));
  }
  const pecas: sharp.OverlayOptions[] = [];
  const c = cobertura ? COBERTURA_DO_RAMEN[cobertura] : undefined;
  if (c) {
    const png = await peca(c.arte, c.emoji, c.lado);
    if (png) pecas.push({ input: png, left: Math.round(c.x - c.lado / 2), top: Math.round(c.y - c.lado / 2) });
  }
  return juntar(svg(s.join(""), `<clipPath id="tigela"><path d="${corpo}"/></clipPath><clipPath id="sopa">${sopa}</clipPath>`), pecas);
}

// ---------------- 💐 Floricultura ----------------

/** A flor: a peça (o buquê sem embrulho) e o emoji de reserva. */
const FLOR_DO_BUQUE: Readonly<Record<string, [string, string]>> = {
  "Rosas vermelhas": ["flor_rosas", "🌹"], "Jacintos roxos": ["flor_jacintos", "🪻"], "Crisântemos brancos": ["flor_crisantemos", "🏵️"],
  "Campânulas": ["flor_campanulas", "🪻"], "Girassóis": ["flor_girassois", "🌻"], "Cravos": ["flor_cravos", "🌸"], "Margaridas": ["flor_margaridas", "🌼"],
};
/** O papel do cone: [atrás, na frente, opacidade]. */
const PAPEL: Readonly<Record<string, [string, string, number]>> = {
  "Papel kraft": ["#C99A6A", "#DDB284", 1], "Papel branco sem laço": ["#EDE6DA", "#FFFDF8", 1], "Celofane": ["#DCEBFA", "#E6F1FC", 0.5],
};

export async function desenharBuque(e: Escolhas): Promise<Buffer> {
  const { flor, embrulho } = e;
  const caixa = embrulho === "Caixa";
  const papel = embrulho ? PAPEL[embrulho] : undefined;
  const hastes = [[112, 176], [134, 168], [150, 164], [166, 168], [188, 176]].map(([x, y]) =>
    `<path d="M150,${caixa ? 250 : 292} L${x},${y}" stroke="${TRACO}" stroke-width="11" stroke-linecap="round"/><path d="M150,${caixa ? 250 : 292} L${x},${y}" stroke="#7DB86C" stroke-width="6" stroke-linecap="round"/>`).join("");
  // Atrás: a aba de trás do papel (ou o fundo da caixa) e as hastes.
  const atras: string[] = [sombra(caixa ? 86 : 50)];
  if (papel) atras.push(`<path d="M34,92 L150,300 L266,92 L230,108 L196,78 L150,100 L104,78 L70,108 Z" fill="none" stroke="#FFFFFF" stroke-width="15" stroke-linejoin="round"/><path d="M34,92 L150,300 L266,92 L230,108 L196,78 L150,100 L104,78 L70,108 Z" fill="${papel[0]}" fill-opacity="${papel[2]}" stroke="${TRACO}" stroke-width="5" stroke-linejoin="round"/>`);
  if (caixa) atras.push(`<ellipse cx="150" cy="196" rx="80" ry="18" fill="none" stroke="#FFFFFF" stroke-width="15"/><ellipse cx="150" cy="196" rx="80" ry="18" fill="#9C7BC4" stroke="${TRACO}" stroke-width="5"/>`);
  if (flor && (!papel || papel[2] < 1) && !caixa) atras.push(hastes);
  // Na frente: o papel da frente, o corpo da caixa ou o laço.
  const frente: string[] = [];
  if (papel) {
    const d = "M56,150 Q150,196 244,150 L150,302 Z";
    frente.push(`<path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="15" stroke-linejoin="round"/><path d="${d}" fill="${papel[1]}" fill-opacity="${papel[2] < 1 ? 0.55 : 1}" stroke="${TRACO}" stroke-width="5" stroke-linejoin="round"/>`);
    if (embrulho === "Celofane") frente.push(`<path d="M92,176 L140,262" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round" opacity="0.9"/><path d="M206,170 L180,214" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" opacity="0.8"/>`);
    if (embrulho === "Papel kraft") frente.push(`<path d="M122,250 L178,236 M122,236 L178,250" stroke="${TRACO}" stroke-width="7" stroke-linecap="round"/><path d="M122,250 L178,236 M122,236 L178,250" stroke="#F3E3C0" stroke-width="3" stroke-linecap="round"/>`);
  } else if (caixa) {
    const d = "M70,196 L70,282 A80,16 0 0 0 230,282 L230,196 A80,18 0 0 1 70,196 Z";
    frente.push(forma(d, "#C39BEA"), `<path d="M70,226 A80,16 0 0 0 230,226" fill="none" stroke="#FFF8EC" stroke-width="12"/><path d="M84,206 L84,272" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity="0.8"/>`);
  } else if (embrulho === "Laço de cetim") {
    if (!flor) frente.push(hastes);
    const laco = "M150,236 Q104,200 96,232 Q92,262 150,240 Q208,262 204,232 Q196,200 150,236 Z";
    frente.push(
      forma("M144,240 L120,290 L136,284 L148,296 Z M156,240 L180,290 L164,284 L152,296 Z", "#F4A98B"),
      forma(laco, "#FFC8A8"),
      forma("M140,228 H160 V250 H140 Z", "#F4A98B", 'rx="6"'),
    );
  } else if (!flor) {
    frente.push(`<path d="M56,150 Q150,196 244,150 L150,302 Z" fill="#FFFFFF" fill-opacity="0.3" stroke="${TRACO}" stroke-width="5" stroke-dasharray="14 10" stroke-linejoin="round"/>`);
  }
  const pecas: sharp.OverlayOptions[] = [];
  if (flor) {
    const f = FLOR_DO_BUQUE[flor];
    const lado = caixa ? 196 : 208;
    const png = f ? await peca(f[0], f[1], lado) : null;
    if (png) pecas.push({ input: png, left: Math.round(150 - lado / 2), top: caixa ? 30 : 0 });
  }
  pecas.push({ input: svg(frente.join("")), left: 0, top: 0 });
  return juntar(svg(atras.join("")), pecas);
}

// ---------------- Para o molde ----------------

/** As peças de arte que a montagem usa (o teste confere que estão no disco). */
export const ARTES_DA_MONTAGEM: readonly string[] = [
  ...Object.values(FLOR_DO_BUQUE).map(([a]) => a), ...Object.values(COBERTURA_DO_RAMEN).map((c) => c.arte), "bolo_morangos", "bolo_frutas_vermelhas",
];

/** O `objeto` de cada emprego que monta o pedido na tela (a chave é o id da empresa). */
export const MONTAGEM_DO_PEDIDO: Readonly<Record<string, (e: Escolhas) => Promise<Buffer>>> = {
  bubble_tea: desenharBubbleTea, cafeteria: desenharCafe, confeitaria: desenharBolo, ramen: desenharRamen, floricultura: desenharBuque,
};
