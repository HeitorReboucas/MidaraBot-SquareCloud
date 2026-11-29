// O DRINQUE sendo montado, peça por peça (pedido do dono, 29/11/2026: "montar o drink vendo o visual, tipo Picrew"). Vai no
// balcão do bar (src/ui/minigame-cenas.ts, `objeto`), no meio entre quem fala e a carta, e é redesenhado a cada escolha:
//   - o SERVIÇO escolhe o copo: pedra grande = copo baixo com a esfera de gelo; gelo picado = copo alto com gelo picado;
//     sem gelo = copo reto; taça gelada = taça de haste, embaçada; nada escolhido = o copo reto vazio, tracejado;
//   - a BASE e a MISTURA pintam o líquido (as duas cores misturadas; só uma, a cor dela); tônica e soda têm bolhinhas;
//   - a MISTURA põe a guarnição na borda (arte em assets/minigames/sprites/guarnicao_*.png; sem ela, o emoji).
// O copo e o líquido são desenhados aqui (as peças encaixam sempre no mesmo lugar); o arquivo recebe só os nomes escolhidos.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { pngDoEmoji } from "./icone.ts";

const W = 300, H = 320;
const TRACO = "#6E1D47";
const PASTA = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "assets", "minigames", "sprites");

/** A cor de cada base e de cada mistura (os nomes de CAMPOS_DO_BAR). */
export const COR_DA_BASE: Readonly<Record<string, string>> = {
  "Gim": "#E4F1F4", "Uísque japonês": "#D9893A", "Saquê": "#F3EAD2", "Shochu": "#EBDDC4", "Sem álcool": "#F6D7E2",
};
export const COR_DA_MISTURA: Readonly<Record<string, string>> = {
  "Tônica": "#DDF0FA", "Soda de yuzu": "#F7DC5E", "Xarope de pêssego": "#FFB48A", "Chá verde": "#A9D28A",
};
const COM_BOLHAS = new Set(["Tônica", "Soda de yuzu"]);
/** A guarnição de cada mistura: o arquivo e o emoji de reserva. */
const GUARNICAO: Readonly<Record<string, [string, string]>> = {
  "Tônica": ["guarnicao_limao", "🍋"], "Soda de yuzu": ["guarnicao_yuzu", "🍋"], "Xarope de pêssego": ["guarnicao_pessego", "🍑"], "Chá verde": ["guarnicao_folha", "🌿"],
};

interface Copo { contorno: string; topoDoLiquido: number; borda: [number, number]; brilho: string }
const COPOS: Readonly<Record<string, Copo>> = {
  // Copo baixo e largo (on the rocks).
  "Pedra grande": { contorno: "M58,160 L67,290 Q69,300 80,300 L200,300 Q211,300 213,290 L222,160 Z", topoDoLiquido: 214, borda: [218, 160], brilho: "M80,180 L86,276" },
  // Copo alto (highball).
  "Gelo picado": { contorno: "M92,46 L99,290 Q100,300 111,300 L169,300 Q180,300 181,290 L188,46 Z", topoDoLiquido: 104, borda: [186, 46], brilho: "M108,70 L113,276" },
  // Copo reto médio.
  "Sem gelo": { contorno: "M72,112 L80,290 Q82,300 93,300 L187,300 Q198,300 200,290 L208,112 Z", topoDoLiquido: 158, borda: [204, 112], brilho: "M92,134 L98,276" },
  // Taça de haste: o bojo (o líquido fica nele), a haste e o pé à parte.
  "Taça gelada": { contorno: "M44,100 Q140,108 236,100 Q226,186 140,190 Q54,186 44,100 Z", topoDoLiquido: 118, borda: [232, 100], brilho: "M66,114 Q74,150 98,170" },
};

/** Mistura duas cores (#RRGGBB) na proporção `t` da segunda. */
export function misturar(a: string, b: string, t: number): string {
  const p = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2].map((i) => Math.round(p(a, i) * (1 - t) + p(b, i) * t).toString(16).padStart(2, "0")).join("");
}

export interface DrinqueMontado { base?: string; mistura?: string; servico?: string }

/** O copo como está agora (PNG transparente, 300 × 320). */
export async function desenharDrinque(d: DrinqueMontado): Promise<Buffer> {
  const copo = (d.servico && COPOS[d.servico]) || COPOS["Sem gelo"]!;
  const vazio = !d.servico;
  const taca = d.servico === "Taça gelada";
  const cor = d.base && d.mistura ? misturar(COR_DA_BASE[d.base] ?? "#EEE", COR_DA_MISTURA[d.mistura] ?? "#EEE", 0.6)
    : d.base ? COR_DA_BASE[d.base] : d.mistura ? COR_DA_MISTURA[d.mistura] : null;
  const svg: string[] = [];
  // Sombra no balcão.
  svg.push(`<ellipse cx="140" cy="${taca ? 306 : 302}" rx="${taca ? 70 : 92}" ry="10" fill="#000000" opacity="0.22"/>`);
  if (taca) {
    svg.push(
      `<rect x="133" y="186" width="14" height="104" rx="6" fill="none" stroke="#FFFFFF" stroke-width="15"/>`,
      `<ellipse cx="140" cy="298" rx="62" ry="11" fill="none" stroke="#FFFFFF" stroke-width="15"/>`,
      `<rect x="133" y="186" width="14" height="104" rx="6" fill="#FFFFFF" fill-opacity="0.45" stroke="${TRACO}" stroke-width="5"/>`,
      `<ellipse cx="140" cy="298" rx="62" ry="11" fill="#FFFFFF" fill-opacity="0.5" stroke="${TRACO}" stroke-width="5"/>`,
    );
  }
  // A borda branca de adesivo, por baixo de tudo (como os ícones e os clientes).
  svg.push(`<path d="${copo.contorno}" fill="none" stroke="#FFFFFF" stroke-width="15" stroke-linejoin="round" mask="url(#fora)"/>`);
  // O vidro (fundo), o líquido recortado pelo copo, o gelo e o contorno por cima.
  svg.push(`<path d="${copo.contorno}" fill="#FFFFFF" fill-opacity="${vazio ? 0.3 : 0.38}"/>`);
  if (cor) {
    svg.push(
      `<g clip-path="url(#copo)">`,
      `<rect x="0" y="${copo.topoDoLiquido}" width="${W}" height="${H}" fill="${cor}" fill-opacity="0.92"/>`,
      `<rect x="0" y="${copo.topoDoLiquido}" width="${W}" height="10" fill="#FFFFFF" fill-opacity="0.35"/>`,
      ...(d.mistura && COM_BOLHAS.has(d.mistura)
        ? [[112, 270, 5], [150, 246, 4], [178, 262, 6], [128, 226, 3], [166, 214, 4], [100, 240, 4], [190, 230, 3]].map(([x, y, r]) =>
          `<circle cx="${x}" cy="${Math.max(copo.topoDoLiquido + 12, y!)}" r="${r}" fill="#FFFFFF" fill-opacity="0.7"/>`)
        : []),
      `</g>`,
    );
  }
  if (d.servico === "Pedra grande") {
    svg.push(
      `<circle cx="140" cy="226" r="46" fill="#DDF1FB" fill-opacity="0.85" stroke="${TRACO}" stroke-width="4"/>`,
      `<path d="M112,206 Q122,190 140,188" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity="0.9"/>`,
    );
  } else if (d.servico === "Gelo picado") {
    for (const [x, y, r] of [[118, 92, 16], [158, 86, 15], [138, 118, 17], [116, 150, 15], [160, 156, 16], [136, 186, 15], [118, 222, 14], [160, 218, 15], [140, 254, 14]]) {
      svg.push(`<rect x="${x! - r!}" y="${y! - r!}" width="${r! * 2}" height="${r! * 2}" rx="6" transform="rotate(${(x! * 7 + y!) % 40 - 20} ${x} ${y})" fill="#E7F6FD" fill-opacity="0.85" stroke="${TRACO}" stroke-width="3"/>`);
    }
  }
  // Brilho do vidro e o contorno.
  svg.push(
    `<path d="${copo.brilho}" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" opacity="0.75"/>`,
    `<path d="${copo.contorno}" fill="none" stroke="${TRACO}" stroke-width="5" stroke-linejoin="round" ${vazio ? 'stroke-dasharray="14 10"' : ""}/>`,
  );
  if (taca) {
    // Taça gelada: o vidro embaçado (pontinhos claros).
    for (const [x, y] of [[70, 128], [92, 150], [190, 132], [206, 118], [168, 160], [116, 172]]) svg.push(`<circle cx="${x}" cy="${y}" r="3.5" fill="#FFFFFF" opacity="0.9"/>`);
  }
  const base = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="copo"><path d="${copo.contorno}"/></clipPath><mask id="fora"><rect width="${W}" height="${H}" fill="#FFFFFF"/><path d="${copo.contorno}" fill="#000000"/></mask></defs>${svg.join("")}</svg>`;
  const pecas: sharp.OverlayOptions[] = [];
  // A guarnição na borda do copo.
  const g = d.mistura ? GUARNICAO[d.mistura] : undefined;
  if (g) {
    const arquivo = path.join(PASTA, `${g[0]}.png`);
    const lado = 84;
    const png = existsSync(arquivo)
      ? await sharp(readFileSync(arquivo)).resize(lado, lado, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
      : await pngDoEmoji(g[1], lado).catch(() => null);
    if (png) pecas.push({ input: png, left: Math.min(W - lado, Math.round(copo.borda[0] - lado * 0.45)), top: Math.max(0, Math.round(copo.borda[1] - lado * 0.6)) });
  }
  return sharp(Buffer.from(base)).composite(pecas).png().toBuffer();
}
