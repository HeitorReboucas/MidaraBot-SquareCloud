// Imagens do TRABALHO (MidaraJobs, 25/11/2026: o dono pediu imagens "bem customizadas e feitas com
// carinho", como a do /perfil). Mesmo tamanho (1200x560), fonte e enfeites do cartão da ficha, na
// cor do cargo de cor do jogador:
//   - CRACHÁ do emprego: faixa da empresa, furo do cordão, foto, cargo numa etiqueta, turnos, salário,
//     a barra até a próxima promoção, XP profissional e um código de barras de enfeite;
//   - CARTAZ da vaga: a empresa no topo e os 3 cargos lado a lado (salário, vagas livres e cada
//     requisito marcado ✓ ou ✗ para quem está vendo).

import { readFileSync } from "node:fs";
import sharp from "sharp";
import { brilho, caber, coracao, hex, sakura, texto, tom } from "./banner.ts";
import { pngDoEmoji } from "./icone.ts";

const L = 1200;
const A = 560;
const VERDE = "#3FA37A";
const VERMELHO = "#D9485F";

function luz(cor: string): number {
  const n = parseInt(cor.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

/** A cor do cartão (clara demais escurece) e os tons de texto. */
function paleta(corNumero: number) {
  const base = hex(corNumero);
  const cor = luz(base) > 0.78 ? tom(base, -0.38) : base;
  return { cor, escuro: tom(cor, -0.62), suave: tom(cor, -0.4), claro: tom(cor, 0.82) };
}

/** Fundo pastel com poá, o cartão branco e os enfeites (igual ao do perfil). */
function fundo(cor: string, extra = ""): string {
  return `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${tom(cor, 0.86)}"/><stop offset="0.55" stop-color="${tom(cor, 0.95)}"/><stop offset="1" stop-color="${tom(cor, 0.8)}"/>
    </linearGradient>
    <pattern id="po" width="34" height="34" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="3" fill="${tom(cor, 0.55)}" opacity="0.6"/></pattern></defs>
    <rect width="${L}" height="${A}" rx="34" fill="url(#g)"/>
    <rect width="${L}" height="${A}" rx="34" fill="url(#po)"/>
    <rect x="36" y="36" width="${L - 72}" height="${A - 72}" rx="28" fill="#FFFFFF" opacity="0.9"/>
    ${extra}
    ${sakura(1150, 70, 22, 12, tom(cor, 0.55), "#FFFFFF")}${brilho(1110, 110, 10, "#FFFFFF")}
    ${coracao(1150, 510, 20, -12, tom(cor, 0.6))}${sakura(54, 520, 16, 20, tom(cor, 0.65), "#FFFFFF")}
  </svg>`;
}

/** Foto recortada com cantos redondos; sem foto, o emoji grande num fundo da cor. */
async function foto(caminho: string | null, emoji: string, cor: string, l: number, a: number, r: number): Promise<Buffer> {
  const mascara = Buffer.from(`<svg width="${l}" height="${a}"><rect width="${l}" height="${a}" rx="${r}" fill="#fff"/></svg>`);
  let base: Buffer;
  try {
    if (!caminho) throw new Error("sem foto");
    base = await sharp(readFileSync(caminho)).resize(l, a, { fit: "cover", position: "top" }).png().toBuffer();
  } catch {
    const icone = await pngDoEmoji(emoji, Math.round(l * 0.6)).catch(() => null);
    base = await sharp({ create: { width: l, height: a, channels: 4, background: tom(cor, 0.75) } })
      .composite(icone ? [{ input: icone, gravity: "center" }] : []).png().toBuffer();
  }
  return sharp(base).composite([{ input: mascara, blend: "dest-in" }]).png().toBuffer();
}

/** Código de barras de enfeite (sempre igual para a mesma semente). */
function codigoDeBarras(x: number, y: number, semente: string, cor: string): string {
  let h = 7;
  for (const c of semente) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  const barras: string[] = [];
  let cx = x;
  for (let i = 0; i < 38; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    const w = 2 + (h % 4);
    if (i % 2 === 0) barras.push(`<rect x="${cx}" y="${y}" width="${w}" height="46" fill="${cor}"/>`);
    cx += w + 2;
  }
  return barras.join("");
}

// ---------------- Crachá ----------------

export interface DadosDoCracha {
  nome: string;
  foto: string | null;
  emojiSemFoto: string;
  empresa: string;
  emojiDaEmpresa: string;
  cargo: string;
  desde: string;
  turnos: number;
  salario: number;
  /** "Turno aberto: 120/300", "Turno de hoje feito", "Pode bater o ponto". */
  hoje: string;
  /** Próximo cargo e quantos turnos ele pede (null: já é o último). */
  proximo: { nome: string; turnos: number } | null;
  xpProfissional: number;
  cor: number;
}

export async function desenharCracha(d: DadosDoCracha): Promise<Buffer> {
  const { cor, escuro, suave, claro } = paleta(d.cor);
  const FOTO = { x: 96, y: 150, l: 280, a: 340, r: 26 };
  const DIR = 430;
  const BARRA = { x: DIR, y: 430, l: 560, a: 26 };
  const frac = d.proximo ? Math.min(1, d.turnos / Math.max(1, d.proximo.turnos)) : 1;
  const cheio = Math.max(BARRA.a, Math.round(BARRA.l * frac));
  const extra = `
    <rect x="36" y="36" width="${L - 72}" height="92" rx="28" fill="${cor}"/>
    <rect x="36" y="100" width="${L - 72}" height="28" fill="${cor}"/>
    <rect x="${L / 2 - 60}" y="50" width="120" height="22" rx="11" fill="#FFFFFF" opacity="0.9"/>
    <rect x="${FOTO.x - 8}" y="${FOTO.y - 8}" width="${FOTO.l + 16}" height="${FOTO.a + 16}" rx="${FOTO.r + 6}" fill="#FFFFFF" stroke="${tom(cor, 0.35)}" stroke-width="3"/>
    <rect x="${BARRA.x}" y="${BARRA.y}" width="${BARRA.l}" height="${BARRA.a}" rx="${BARRA.a / 2}" fill="${claro}"/>
    <rect x="${BARRA.x}" y="${BARRA.y}" width="${cheio}" height="${BARRA.a}" rx="${BARRA.a / 2}" fill="${cor}"/>
    <rect x="${BARRA.x + 6}" y="${BARRA.y + 5}" width="${Math.max(0, cheio - 12)}" height="6" rx="3" fill="#FFFFFF" opacity="0.45"/>
    ${codigoDeBarras(1010, 442, d.nome + d.empresa, tom(cor, -0.5))}`;
  const larg = 1100 - DIR;
  const [topo, rotulo, nome, cargo] = await Promise.all([
    caber(d.empresa, 40, 760, "#FFFFFF"),
    texto("CRACHÁ ・ MIDARAJOBS", 18, tom(cor, 0.85), 4),
    caber(d.nome, 54, larg, escuro),
    caber(d.cargo, 28, 420, "#FFFFFF"),
  ]);
  const linhas = await Promise.all([
    texto(`Desde ${d.desde}`, 26, suave),
    texto(`${d.turnos} turno(s) ・ M¥ ${d.salario.toLocaleString("pt-BR")} por turno`, 26, suave),
    texto(d.hoje, 26, escuro),
    texto(d.proximo ? `Próximo: ${d.proximo.nome} (${d.turnos}/${d.proximo.turnos} turnos)` : "Topo da carreira nesta empresa!", 22, suave),
    texto(`XP profissional ${d.xpProfissional.toLocaleString("pt-BR")}`, 22, suave),
  ]);
  const icone = await pngDoEmoji(d.emojiDaEmpresa, 64).catch(() => null);
  const pilula = Buffer.from(`<svg width="${cargo.w + 40}" height="${cargo.h + 16}"><rect width="${cargo.w + 40}" height="${cargo.h + 16}" rx="${(cargo.h + 16) / 2}" fill="${cor}"/></svg>`);
  const camadas: sharp.OverlayOptions[] = [
    ...(icone ? [{ input: icone, left: 70, top: 50 }] : []),
    { input: topo.input, left: 150, top: 56 },
    { input: rotulo.input, left: L - 70 - rotulo.w, top: 104 - rotulo.h },
    { input: await foto(d.foto, d.emojiSemFoto, cor, FOTO.l, FOTO.a, FOTO.r), left: FOTO.x, top: FOTO.y },
    { input: nome.input, left: DIR, top: 150 },
    { input: pilula, left: DIR, top: 160 + nome.h },
    { input: cargo.input, left: DIR + 20, top: 168 + nome.h },
    { input: linhas[0]!.input, left: DIR, top: 236 + nome.h },
    { input: linhas[1]!.input, left: DIR, top: 272 + nome.h },
    { input: linhas[2]!.input, left: DIR, top: 308 + nome.h },
    { input: linhas[3]!.input, left: BARRA.x, top: BARRA.y - 32 },
    { input: linhas[4]!.input, left: BARRA.x, top: BARRA.y + 34 },
  ];
  return sharp(Buffer.from(fundo(cor, extra))).composite(camadas).png().toBuffer();
}

// ---------------- Cartaz da vaga ----------------

export interface CargoNoCartaz {
  nome: string;
  salario: number;
  vagasLivres: number;
  vagas: number;
  requisitos: { texto: string; ok: boolean }[];
}

export interface DadosDoCartaz {
  empresa: string;
  emoji: string;
  /** "Pública" ou "Comércio". */
  tipo: string;
  resumo: string;
  cargos: CargoNoCartaz[];
  cor: number;
}

export async function desenharCartaz(d: DadosDoCartaz): Promise<Buffer> {
  const { cor, escuro, suave, claro } = paleta(d.cor);
  const COL = { y: 200, l: 340, a: 300, gap: 24 };
  const x0 = (L - (3 * COL.l + 2 * COL.gap)) / 2;
  const caixas = d.cargos.map((_, i) => {
    const x = x0 + i * (COL.l + COL.gap);
    return `<rect x="${x}" y="${COL.y}" width="${COL.l}" height="${COL.a}" rx="22" fill="${claro}"/>
      <rect x="${x}" y="${COL.y}" width="${COL.l}" height="58" rx="22" fill="${cor}"/><rect x="${x}" y="${COL.y + 36}" width="${COL.l}" height="22" fill="${cor}"/>`;
  }).join("");
  const icone = await pngDoEmoji(d.emoji, 96).catch(() => null);
  const [titulo, tipo, resumo] = await Promise.all([
    caber(d.empresa, 50, 820, escuro),
    texto(`${d.tipo.toUpperCase()} ・ VAGAS ABERTAS`, 18, cor, 4),
    caber(d.resumo, 24, 820, suave),
  ]);
  const camadas: sharp.OverlayOptions[] = [
    ...(icone ? [{ input: icone, left: 84, top: 62 }] : []),
    { input: tipo.input, left: 200, top: 66 },
    { input: titulo.input, left: 200, top: 92 },
    { input: resumo.input, left: 200, top: 100 + titulo.h },
  ];
  for (const [i, c] of d.cargos.entries()) {
    const x = x0 + i * (COL.l + COL.gap);
    const [nome, salario, vagas] = await Promise.all([
      caber(c.nome, 26, COL.l - 40, "#FFFFFF"),
      texto(`M¥ ${c.salario.toLocaleString("pt-BR")} / turno`, 26, escuro),
      texto(c.vagasLivres ? `${c.vagasLivres} de ${c.vagas} vaga(s) livre(s)` : "Sem vaga agora", 20, c.vagasLivres ? suave : VERMELHO),
    ]);
    camadas.push({ input: nome.input, left: x + 20, top: COL.y + 14 });
    camadas.push({ input: salario.input, left: x + 20, top: COL.y + 76 });
    camadas.push({ input: vagas.input, left: x + 20, top: COL.y + 114 });
    for (const [j, r] of c.requisitos.entries()) {
      // Emoji no texto sai monocromático (fonte do sistema): o ✓/✗ colorido já diz tudo.
      const semEmoji = r.texto.replace(/\p{Extended_Pictographic}️?/gu, "").trim();
      const linha = await caber(`${r.ok ? "✓" : "✗"} ${semEmoji}`, 22, COL.l - 40, r.ok ? VERDE : VERMELHO);
      camadas.push({ input: linha.input, left: x + 20, top: COL.y + 156 + j * 34 });
    }
  }
  return sharp(Buffer.from(fundo(cor, caixas))).composite(camadas).png().toBuffer();
}
