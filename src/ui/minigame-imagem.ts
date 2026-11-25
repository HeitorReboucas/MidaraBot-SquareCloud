// Imagens dos MINIGAMES do trabalho (25/11/2026): o REQUERIMENTO da Prefeitura (carimbo certo) e a
// REFERÊNCIA do corte do Salão Bijou. Mesmo traço pastel das outras imagens (fonte e enfeites do banner).

import sharp from "sharp";
import { brilho, sakura, texto, tom } from "./banner.ts";

const TINTA = "#4A3B47";
const CARIMBO = "#D9485F";

// ---------------- Requerimento (Prefeitura) ----------------

export interface DadosDoRequerimento {
  numero: number;
  nome: string;
  pedido: string;
  validade: string;
  assinado: boolean;
  carimbo: boolean;
}

export async function desenharRequerimento(d: DadosDoRequerimento): Promise<Buffer> {
  const L = 900, A = 560;
  const linhas = [140, 220, 300];
  const assinatura = d.assinado
    ? `<path d="M560,452 C580,410 600,470 620,430 S660,470 690,425 S730,460 760,440" fill="none" stroke="#2B4C9B" stroke-width="4" stroke-linecap="round"/>`
    : "";
  const carimbo = d.carimbo
    ? `<g transform="rotate(-14 210 455)" opacity="0.85"><circle cx="210" cy="455" r="58" fill="none" stroke="${CARIMBO}" stroke-width="6"/>
       <circle cx="210" cy="455" r="46" fill="none" stroke="${CARIMBO}" stroke-width="2"/></g>`
    : `<circle cx="210" cy="455" r="58" fill="none" stroke="#C9B8C3" stroke-width="3" stroke-dasharray="8 8"/>`;
  const base = Buffer.from(`<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${L}" height="${A}" rx="28" fill="#F6EDE2"/>
    <rect x="28" y="24" width="${L - 56}" height="${A - 48}" rx="14" fill="#FFFDF8" stroke="#E5D6C6" stroke-width="3"/>
    <rect x="28" y="24" width="${L - 56}" height="74" rx="14" fill="#F3D5DE"/>
    ${linhas.map((y) => `<line x1="70" y1="${y + 44}" x2="${L - 70}" y2="${y + 44}" stroke="#E8DCCF" stroke-width="2"/>`).join("")}
    <line x1="540" y1="470" x2="${L - 90}" y2="470" stroke="${TINTA}" stroke-width="2"/>
    ${assinatura}${carimbo}
    ${sakura(840, 60, 16, 10, "#F7B6C8", "#FFFFFF")}${brilho(800, 50, 7, "#FFFFFF")}
  </svg>`);
  const peca = async (t: string, tam: number, cor: string, left: number, top: number) => ({ ...(await texto(t, tam, cor)), left, top });
  const textos = await Promise.all([
    peca(`REQUERIMENTO Nº ${String(d.numero).padStart(4, "0")}`, 30, TINTA, 64, 44),
    peca("Prefeitura de Hanazono", 18, "#8A6F80", 600, 52),
    peca(`Nome: ${d.nome}`, 26, TINTA, 70, 150),
    peca(`Pedido: ${d.pedido}`, 26, TINTA, 70, 230),
    peca(`Válido até: ${d.validade}`, 26, TINTA, 70, 310),
    peca("Carimbo do setor", 16, "#8A6F80", 140, 520),
    peca("Assinatura do requerente", 16, "#8A6F80", 560, 480),
  ]);
  if (d.carimbo) {
    const selo = await texto("APROVADO", 14, CARIMBO);
    textos.push({ ...selo, left: Math.round(210 - selo.w / 2), top: Math.round(455 - selo.h / 2) });
  }
  return sharp(base).composite(textos.map((t) => ({ input: t.input, left: t.left, top: t.top }))).png().toBuffer();
}

// ---------------- Referência de corte (Salão) ----------------

export type Corte = "pixie" | "chanel" | "longo" | "franja" | "rabo" | "coque";

const CAPA = "M222,200 Q222,108 300,108 Q378,108 378,200 Q352,150 300,150 Q248,150 222,200 Z";
const LONGO = "M200,190 Q200,95 300,95 Q400,95 400,190 L418,400 Q300,425 182,400 Z";
const CABELO: Record<Corte, { atras: string; frente: string }> = {
  pixie: { atras: `<ellipse cx="300" cy="185" rx="90" ry="88"/>`, frente: `<path d="${CAPA}"/>` },
  chanel: { atras: `<path d="M204,190 Q204,100 300,100 Q396,100 396,190 L398,292 Q300,300 202,292 Z"/>`, frente: `<path d="${CAPA}"/>` },
  longo: { atras: `<path d="${LONGO}"/>`, frente: `<path d="${CAPA}"/>` },
  franja: { atras: `<path d="${LONGO}"/>`, frente: `<path d="M220,178 Q220,104 300,104 Q380,104 380,178 L380,172 L220,172 Z"/>` },
  rabo: {
    atras: `<ellipse cx="300" cy="185" rx="88" ry="86"/><path d="M362,138 Q480,160 446,340 Q428,252 360,172 Z"/>`,
    frente: `<path d="${CAPA}"/><circle cx="368" cy="146" r="10" fill="#F7B6C8"/>`,
  },
  coque: { atras: `<ellipse cx="300" cy="185" rx="88" ry="86"/><circle cx="300" cy="90" r="44"/>`, frente: `<path d="${CAPA}"/>` },
};

export async function desenharReferencia(corte: Corte, cabelo: string, pele: string, roupa: string): Promise<Buffer> {
  const L = 600, A = 460;
  const { atras, frente } = CABELO[corte];
  const svg = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${L}" height="${A}" rx="28" fill="${tom(roupa, 0.85)}"/>
    <rect x="22" y="22" width="${L - 44}" height="${A - 44}" rx="20" fill="#FFFFFF" opacity="0.92"/>
    <g fill="${cabelo}">${atras}</g>
    <path d="M150,460 Q160,350 300,345 Q440,350 450,460 Z" fill="${roupa}"/>
    <rect x="276" y="270" width="48" height="60" rx="18" fill="${tom(pele, -0.08)}"/>
    <ellipse cx="300" cy="205" rx="76" ry="86" fill="${pele}"/>
    <g fill="${cabelo}">${frente}</g>
    <circle cx="272" cy="214" r="7" fill="${TINTA}"/><circle cx="328" cy="214" r="7" fill="${TINTA}"/>
    <ellipse cx="256" cy="238" rx="12" ry="6" fill="#F7A9B8" opacity="0.7"/><ellipse cx="344" cy="238" rx="12" ry="6" fill="#F7A9B8" opacity="0.7"/>
    <path d="M288,250 Q300,260 312,250" fill="none" stroke="${TINTA}" stroke-width="3" stroke-linecap="round"/>
    ${sakura(70, 70, 18, 12, "#F7B6C8", "#FFFFFF")}${brilho(530, 80, 9, "#F7B6C8")}${brilho(90, 390, 7, "#F7B6C8")}
  </svg>`;
  const rotulo = await texto("Referência do cliente", 22, TINTA);
  return sharp(Buffer.from(svg)).composite([{ input: rotulo.input, left: 40, top: 34 }]).png().toBuffer();
}
