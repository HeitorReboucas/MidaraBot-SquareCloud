// Imagens do TRABALHO (MiJobs, 25/11/2026: o dono pediu imagens "bem customizadas e feitas com
// carinho", como a do /perfil). Mesmo tamanho (1200x560), fonte e enfeites do cartão da ficha, na
// cor do cargo de cor do jogador:
//   - CRACHÁ do emprego: faixa da empresa, furo do cordão, foto, cargo numa etiqueta, turnos, salário,
//     a barra até a próxima promoção, XP profissional e um código de barras de enfeite;
//   - CARTAZ da vaga: a empresa no topo e a ESCADA da carreira (de 4 a 6 cargos, um por linha, o CEO no topo
//     da escada): salário, vagas livres e cada requisito marcado ✓ ou ✗ para quem está vendo. A altura
//     acompanha o número de cargos.

import { readFileSync } from "node:fs";
import sharp from "sharp";
import { brilho, caber, coracao, hex, sakura, texto, tom } from "./banner.ts";
import { pngDoEmoji } from "./icone.ts";

const L = 1200;
const ALTURA = 560;
const A = ALTURA;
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
function fundo(cor: string, extra = "", A = ALTURA): string {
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
    ${coracao(1150, A - 50, 20, -12, tom(cor, 0.6))}${sakura(54, A - 40, 16, 20, tom(cor, 0.65), "#FFFFFF")}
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
  /** Em que degrau da carreira está (cargo 2 de 6). */
  degrau?: { n: number; total: number };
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
    texto(`Desde ${d.desde}${d.degrau ? ` ・ cargo ${d.degrau.n} de ${d.degrau.total}` : ""}`, 26, suave),
    texto(`Experiência: ${d.turnos} turno(s) ・ M¥ ${d.salario.toLocaleString("pt-BR")} por turno`, 26, suave),
    texto(d.hoje, 26, escuro),
    texto(d.proximo ? `Próximo: ${d.proximo.nome} (experiência ${d.turnos}/${d.proximo.turnos})` : "Topo da carreira: CEO da empresa!", 22, suave),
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

// ---------------- Carteirinha de estudante (estudos, 26/11/2026) ----------------

export interface DadosDaCarteirinha {
  nome: string;
  foto: string | null;
  emojiSemFoto: string;
  /** "Escola Técnica Hanazono" / "Universidade Seiran". */
  escola: string;
  emojiDoCurso: string;
  /** "Técnico Geral 2" / "Faculdade de Saúde". */
  curso: string;
  /** "Matrícula desde 26/11/2026 ・ 2º de 4 períodos". */
  linha1: string;
  /** "Bolsa de 50%" / "Mensalidade M¥ 4.000 por período". */
  linha2: string;
  /** Como está hoje ("Aula aberta: 120 de 300 caracteres", "Prova liberada"...). */
  hoje: string;
  aulas: number;
  totalDeAulas: number;
  /** Linha embaixo da barra (diplomas já tirados). */
  rodape: string;
  /** Trancada: a etiqueta sai cinza. */
  trancada?: boolean;
  cor: number;
}

/** A CARTEIRINHA: igual ao crachá (foto, etiqueta, barra), com o curso no lugar do cargo e as aulas na barra. */
export async function desenharCarteirinha(d: DadosDaCarteirinha): Promise<Buffer> {
  const { cor, escuro, suave, claro } = paleta(d.cor);
  const FOTO = { x: 96, y: 150, l: 280, a: 340, r: 26 };
  const DIR = 430;
  const BARRA = { x: DIR, y: 430, l: 560, a: 26 };
  const frac = Math.min(1, d.aulas / Math.max(1, d.totalDeAulas));
  const cheio = Math.max(BARRA.a, Math.round(BARRA.l * frac));
  const etiqueta = d.trancada ? "#9A9A9A" : cor;
  const extra = `
    <rect x="36" y="36" width="${L - 72}" height="92" rx="28" fill="${cor}"/>
    <rect x="36" y="100" width="${L - 72}" height="28" fill="${cor}"/>
    <rect x="${FOTO.x - 8}" y="${FOTO.y - 8}" width="${FOTO.l + 16}" height="${FOTO.a + 16}" rx="${FOTO.r + 6}" fill="#FFFFFF" stroke="${tom(cor, 0.35)}" stroke-width="3"/>
    <rect x="${BARRA.x}" y="${BARRA.y}" width="${BARRA.l}" height="${BARRA.a}" rx="${BARRA.a / 2}" fill="${claro}"/>
    <rect x="${BARRA.x}" y="${BARRA.y}" width="${cheio}" height="${BARRA.a}" rx="${BARRA.a / 2}" fill="${cor}"/>
    <rect x="${BARRA.x + 6}" y="${BARRA.y + 5}" width="${Math.max(0, cheio - 12)}" height="6" rx="3" fill="#FFFFFF" opacity="0.45"/>
    ${codigoDeBarras(1010, 442, d.nome + d.curso, tom(cor, -0.5))}`;
  const larg = 1100 - DIR;
  const [topo, rotulo, nome, curso] = await Promise.all([
    caber(d.escola, 40, 760, "#FFFFFF"),
    texto("CARTEIRINHA ・ ESTUDANTE", 18, tom(cor, 0.85), 4),
    caber(d.nome, 54, larg, escuro),
    caber(d.trancada ? `${d.curso} ・ trancada` : d.curso, 28, 520, "#FFFFFF"),
  ]);
  const linhas = await Promise.all([
    texto(d.linha1, 26, suave),
    texto(d.linha2, 26, suave),
    texto(d.hoje, 26, escuro),
    texto(`Aulas do período: ${d.aulas}/${d.totalDeAulas}`, 22, suave),
    caber(d.rodape, 22, BARRA.l, suave),
  ]);
  const icone = await pngDoEmoji(d.emojiDoCurso, 64).catch(() => null);
  const pilula = Buffer.from(`<svg width="${curso.w + 40}" height="${curso.h + 16}"><rect width="${curso.w + 40}" height="${curso.h + 16}" rx="${(curso.h + 16) / 2}" fill="${etiqueta}"/></svg>`);
  const camadas: sharp.OverlayOptions[] = [
    ...(icone ? [{ input: icone, left: 70, top: 50 }] : []),
    { input: topo.input, left: 150, top: 56 },
    { input: rotulo.input, left: L - 70 - rotulo.w, top: 104 - rotulo.h },
    { input: await foto(d.foto, d.emojiSemFoto, cor, FOTO.l, FOTO.a, FOTO.r), left: FOTO.x, top: FOTO.y },
    { input: nome.input, left: DIR, top: 150 },
    { input: pilula, left: DIR, top: 160 + nome.h },
    { input: curso.input, left: DIR + 20, top: 168 + nome.h },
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

const semEmoji = (t: string) => t.replace(/\p{Extended_Pictographic}️?/gu, "").trim();

export async function desenharCartaz(d: DadosDoCartaz): Promise<Buffer> {
  const { cor, escuro, suave, claro } = paleta(d.cor);
  const TOPO = 214;
  const LINHA = 82;
  const altura = TOPO + d.cargos.length * LINHA + 50;
  const X = 70;
  const LARG = L - 140;
  const ESQ = 330; // coluna do nome + salário; os requisitos vão à direita
  // A escada: do inicial (em baixo) ao CEO (em cima).
  const ordem = [...d.cargos.entries()].reverse();
  const yDe = (pos: number) => TOPO + pos * LINHA;
  const caixas = ordem.map(([n], pos) => {
    const y = yDe(pos);
    const ceo = n === d.cargos.length - 1;
    return `<rect x="${X}" y="${y}" width="${LARG}" height="${LINHA - 12}" rx="20" fill="${ceo ? tom(cor, 0.62) : claro}"/>
      <circle cx="${X + 38}" cy="${y + (LINHA - 12) / 2}" r="24" fill="${cor}"/>`;
  }).join("");
  const trilho = `<rect x="${X + 36}" y="${yDe(0) + 35}" width="4" height="${(d.cargos.length - 1) * LINHA}" fill="${tom(cor, 0.3)}"/>`;
  const icone = await pngDoEmoji(d.emoji, 96).catch(() => null);
  const [titulo, tipo, resumo, legenda] = await Promise.all([
    caber(d.empresa, 50, 820, escuro),
    texto(`${d.tipo.toUpperCase()} ・ VAGAS ABERTAS`, 18, cor, 4),
    caber(d.resumo, 24, 820, suave),
    texto(`CARREIRA ・ ${d.cargos.length} CARGOS ・ ENTRA-SE PELO PRIMEIRO`, 16, suave, 3),
  ]);
  const camadas: sharp.OverlayOptions[] = [
    ...(icone ? [{ input: icone, left: 84, top: 56 }] : []),
    { input: tipo.input, left: 200, top: 60 },
    { input: titulo.input, left: 200, top: 86 },
    { input: resumo.input, left: 200, top: 94 + titulo.h },
    { input: legenda.input, left: X, top: TOPO - 30 },
  ];
  const coroa = await pngDoEmoji("👑", 30).catch(() => null);
  for (const [pos, [n, c]] of ordem.entries()) {
    const y = yDe(pos);
    const meio = y + (LINHA - 12) / 2;
    const ceo = n === d.cargos.length - 1;
    if (ceo && coroa) camadas.push({ input: coroa, left: X + 23, top: Math.round(meio - 15) });
    else {
      const num = await texto(String(n + 1), 24, "#FFFFFF");
      camadas.push({ input: num.input, left: Math.round(X + 38 - num.w / 2), top: Math.round(meio - num.h / 2) });
    }
    const [nome, info] = await Promise.all([
      caber(ceo ? `${c.nome}` : c.nome, 26, ESQ - 20, escuro),
      caber(`M¥ ${c.salario.toLocaleString("pt-BR")}/turno ・ ${c.vagasLivres ? `${c.vagasLivres} de ${c.vagas} vaga(s)` : "sem vaga"}`, 18, ESQ - 20, c.vagasLivres ? suave : VERMELHO),
    ]);
    camadas.push({ input: nome.input, left: X + 76, top: y + 8 }, { input: info.input, left: X + 76, top: y + 14 + nome.h });
    // Requisitos: em linha, cada um com a sua cor; quebra na segunda linha se não couber.
    let rx = X + 76 + ESQ;
    let ry = y + 10;
    const fim = X + LARG - 20;
    for (const r of c.requisitos) {
      const breve = /em breve/i.test(r.texto);
      const t = await texto(`${breve ? "◇" : r.ok ? "✓" : "✗"} ${semEmoji(r.texto)}`, 19, breve ? suave : r.ok ? VERDE : VERMELHO);
      if (rx + t.w > fim && rx > X + 76 + ESQ) { rx = X + 76 + ESQ; ry += 28; }
      camadas.push({ input: t.input, left: rx, top: ry });
      rx += t.w + 22;
    }
    if (!c.requisitos.length) {
      const t = await texto("Sem requisitos", 19, suave);
      camadas.push({ input: t.input, left: rx, top: ry });
    }
  }
  return sharp(Buffer.from(fundo(cor, trilho + caixas, altura))).composite(camadas).png().toBuffer();
}
