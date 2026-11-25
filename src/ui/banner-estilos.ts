// Estilos de banner além do bordado (decisão do dono, 25/11/2026): cada GRUPO
// de porta tem a cara do que ela é. Guia: skill banner-discord.
//
//   placa        cidades: placa de estação, kanji grande e as cidades vizinhas
//   livro        ficha: livro aberto, ilustração numa página e progresso na outra
//   scrapbook    sistemas pessoais: papel pontilhado, polaroid, fita washi
//   cartao       suporte: cartão de transporte claro com o ícone
//   minimalista  leitura séria (regras, guia, anúncios, staff): kanji gigante ao fundo
//   cartaz       eventos: fim de tarde de festival, varal de lanternas, pôster e carimbo (selo)
//   bordado      o original (src/ui/banner.ts), até o cenário ilustrado existir
//
// Todos: 1200x300, cantos arredondados transparentes, ícone = arte própria do
// emoji (src/ui/icone.ts), fonte M PLUS Rounded 1c, cor = a do container embaixo.

import sharp from "sharp";
import { caber, desenharBanner, hex, sorteador, texto, tom, type DadosBanner, type TextoDesenhado } from "./banner.ts";
import { pngDoEmoji } from "./icone.ts";

const L = 1200;
const A = 300;
const RAIO = 26;

type Camada = sharp.OverlayOptions;
const svg = (corpo: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}">${corpo}</svg>`);
const meio = (t: TextoDesenhado, cx: number) => Math.round(cx - t.w / 2);

async function girar(buf: Buffer, graus: number): Promise<{ input: Buffer; w: number; h: number }> {
  const { data, info } = await sharp(buf).rotate(graus, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true });
  return { input: data, w: info.width, h: info.height };
}

/** Fundo + camadas, recortado com cantos arredondados, em webp. */
async function montar(fundo: string, camadas: Camada[]): Promise<Buffer> {
  const molde = svg(`<rect width="${L}" height="${A}" rx="${RAIO}" fill="#fff"/>`);
  const png = await sharp(svg(fundo)).composite(camadas).png().toBuffer();
  return sharp(png).composite([{ input: molde, blend: "dest-in" }]).webp({ quality: 92 }).toBuffer();
}

/** Quebra em linhas de até `n` caracteres (no máximo 2; a segunda encolhe se precisar). */
function quebrar(t: string, n: number): string[] {
  const linhas: string[] = [];
  let atual = "";
  for (const p of t.split(" ")) {
    if ((atual + " " + p).trim().length > n && atual) {
      linhas.push(atual);
      atual = p;
    } else atual = (atual + " " + p).trim();
  }
  linhas.push(atual);
  return linhas.length <= 2 ? linhas : [linhas[0]!, linhas.slice(1).join(" ")];
}

const icone = (d: DadosBanner, tam: number) => (d.emoji ? pngDoEmoji(d.emoji, tam) : null);

// ---------------- Placa de estação (cidades) ----------------

async function placa(d: DadosBanner): Promise<Buffer> {
  const cor = hex(d.cor);
  const [esq, dir] = d.vizinhos ?? [null, null];
  // Ponta para fora (para a cidade vizinha): `x` é a ponta, a base fica 28 px para dentro.
  const seta = (x: number, lado: 1 | -1) => `<polygon points="${x},213 ${x - 28 * lado},198 ${x - 28 * lado},228" fill="#FFFFFF"/>`;
  const fundo = `
    <rect width="${L}" height="${A}" fill="#F4F1EC"/>
    <rect x="16" y="16" width="${L - 32}" height="${A - 32}" rx="12" fill="#FFFFFF" stroke="#DAD4CB" stroke-width="3"/>
    <rect x="16" y="196" width="${L - 32}" height="34" fill="${cor}"/>
    <rect x="16" y="230" width="${L - 32}" height="6" fill="#3A3A44"/>
    ${esq ? seta(70, -1) : ""}${dir ? seta(L - 70, 1) : ""}
    <rect x="66" y="58" width="112" height="112" rx="20" fill="#FFFFFF" stroke="${cor}" stroke-width="7"/>`;
  const cx = L / 2;
  const cinza = "#6B6B75";
  const [kanji, kana, roma, resumo] = await Promise.all([
    caber(d.jp ?? d.titulo, 92, 520, "#2B2B33"),
    d.kana ? texto(d.kana, 22, cinza, 6) : null,
    caber(d.titulo, 30, 520, "#2B2B33", 4),
    caber(d.resumo, 17, 760, cinza),
  ]);
  const camadas: Camada[] = [
    { input: kanji.input, left: meio(kanji, cx), top: 54 },
    { input: roma.input, left: meio(roma, cx), top: 152 },
    { input: resumo.input, left: meio(resumo, cx), top: 248 },
  ];
  if (kana) camadas.push({ input: kana.input, left: meio(kana, cx), top: 30 });
  const ic = icone(d, 86);
  if (ic) camadas.push({ input: await ic, left: 79, top: 71 });
  for (const [v, lado] of [[esq, -1], [dir, 1]] as const) {
    if (!v) continue;
    const [nome, jp] = await Promise.all([texto(v[0], 22, "#FFFFFF"), texto(v[1], 18, cinza)]);
    const x = (w: number) => (lado < 0 ? 110 : L - 110 - w);
    camadas.push({ input: nome.input, left: x(nome.w), top: 200 }, { input: jp.input, left: x(jp.w), top: 244 });
  }
  return montar(fundo, camadas);
}

// ---------------- Livro (ficha) ----------------

async function livro(d: DadosBanner): Promise<Buffer> {
  const cor = hex(d.cor);
  const ouro = "#A07B52";
  const x0 = L / 2 + 70;
  const [atual, total] = d.pagina ?? [0, 0];
  const bolinhas = Array.from({ length: total }, (_, i) =>
    `<circle cx="${x0 + 6 + i * 22}" cy="262" r="${i < atual ? 6 : 4}" fill="${cor}" opacity="${i < atual ? 0.9 : 0.3}"/>`).join("");
  const fundo = `
    <defs><linearGradient id="dobra" x1="0" x2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="0.5" stop-color="#000" stop-opacity="0.12"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
    </linearGradient></defs>
    <rect width="${L}" height="${A}" fill="#E9DCCB"/>
    <rect x="28" y="16" width="${L - 56}" height="${A - 32}" rx="8" fill="#FFF8EC"/>
    <rect x="${L / 2 - 40}" y="16" width="80" height="${A - 32}" fill="url(#dobra)"/>
    <rect x="160" y="44" width="280" height="212" fill="none" stroke="#C9A77C" stroke-width="2"/>
    <rect x="168" y="52" width="264" height="196" fill="none" stroke="#C9A77C" stroke-width="1"/>
    <line x1="${x0}" y1="92" x2="${L - 90}" y2="92" stroke="#C9A77C" stroke-width="1.5"/>
    ${bolinhas}`;
  const max = L - 90 - x0;
  const [cap, titulo, jp, ...linhas] = await Promise.all([
    caber(d.rotulo.toUpperCase(), 18, max, ouro, 5),
    caber(d.titulo, 66, max - (d.jp ? 110 : 0), "#4A3A2C"),
    d.jp ? caber(d.jp, 28, 120, ouro) : null,
    ...quebrar(d.resumo, 34).map((l) => caber(l, 21, max, "#6F5B47")),
  ]);
  const camadas: Camada[] = [
    { input: cap!.input, left: x0, top: 60 },
    { input: titulo!.input, left: x0 - 4, top: 104 + Math.round((70 - titulo!.h) / 2) },
    ...linhas.map((l, i) => ({ input: l!.input, left: x0, top: (total ? 188 : 196) + i * 26 })),
  ];
  if (jp) camadas.push({ input: jp.input, left: x0 + titulo!.w + 10, top: 134 });
  if (total) {
    const pag = await texto(`— ${atual} —`, 15, ouro);
    camadas.push({ input: pag.input, left: meio(pag, 300), top: 262 });
  }
  const ic = icone(d, 170);
  if (ic) camadas.push({ input: await ic, left: 215, top: 65 });
  return montar(fundo, camadas);
}

// ---------------- Scrapbook (sistemas pessoais) ----------------

async function scrapbook(d: DadosBanner): Promise<Buffer> {
  const cor = hex(d.cor);
  const sorte = sorteador(d.titulo);
  let pontos = "";
  for (let x = 0; x < L; x += 24) for (let y = 0; y < A; y += 24) pontos += `<circle cx="${x}" cy="${y}" r="1.2" fill="#E7D9C8"/>`;
  const canto = d.amostras?.length
    ? d.amostras.slice(0, 9).map((c, i) => {
      const x = 980 + (i % 3) * 62, y = 70 + Math.floor(i / 3) * 74, g = Math.round(sorte() * 16 - 8);
      return `<g transform="rotate(${g} ${x + 24} ${y + 30})"><rect x="${x}" y="${y}" width="48" height="60" rx="4" fill="#FFFFFF" stroke="#EADFD2" stroke-width="2"/><rect x="${x + 5}" y="${y + 5}" width="38" height="36" rx="3" fill="${c}"/></g>`;
    }).join("")
    : `<path d="M0,-1 l0.29,0.6 0.66,0.1 -0.48,0.46 0.11,0.66 -0.58,-0.31 -0.58,0.31 0.11,-0.66 -0.48,-0.46 0.66,-0.1z" transform="translate(1060 220) scale(34) rotate(${Math.round(sorte() * 30 - 15)})" fill="#F2B544"/>
       <path d="M0,0.38 C-0.55,0 -0.6,-0.5 -0.27,-0.55 C-0.1,-0.57 0,-0.44 0,-0.33 C0,-0.44 0.1,-0.57 0.27,-0.55 C0.6,-0.5 0.55,0 0,0.38Z" transform="translate(1110 120) scale(70) rotate(12)" fill="${tom(cor, 0.15)}"/>
       <rect x="${L - 210}" y="26" width="150" height="28" fill="${tom(cor, 0.5)}" opacity="0.85" transform="rotate(8 ${L - 135} 40)"/>`;
  const fundo = `
    <rect width="${L}" height="${A}" fill="#FBF4EA"/>${pontos}
    <g transform="rotate(-6 190 150)">
      <rect x="85" y="38" width="210" height="236" rx="4" fill="#FFFFFF" stroke="#EADFD2" stroke-width="2"/>
      <rect x="100" y="53" width="180" height="170" fill="${cor}" opacity="0.18"/>
    </g>
    <rect x="140" y="22" width="120" height="30" fill="#9AD9C6" opacity="0.85" transform="rotate(-14 200 37)"/>
    <path d="M370 200 h520 l-10 12 l10 12 l-10 12 l10 12 h-520 z" fill="#FFFFFF" stroke="#EADFD2" stroke-width="2"/>
    ${canto}`;
  const escuro = tom(cor, -0.3);
  const [rotulo, jp, titulo, resumo] = await Promise.all([
    caber(d.rotulo.toUpperCase(), 20, 300, escuro, 6),
    d.jp ? caber(d.jp, 22, 200, escuro, 3) : null,
    caber(d.titulo, 70, 580, "#3B2F35"),
    caber(d.resumo, 20, 490, "#6E5D63"),
  ]);
  const camadas: Camada[] = [
    { input: rotulo.input, left: 372, top: 58 },
    { input: titulo.input, left: 370, top: 84 + Math.round((78 - titulo.h) / 2) },
    { input: resumo.input, left: 392, top: 214 },
  ];
  if (jp) camadas.push({ input: jp.input, left: 392 + rotulo.w, top: 56 });
  const ic = icone(d, 150);
  if (ic) {
    const g = await girar(await ic, -6);
    camadas.push({ input: g.input, left: 190 - Math.round(g.w / 2), top: 138 - Math.round(g.h / 2) });
  }
  return montar(fundo, camadas);
}

// ---------------- Cartão de transporte (suporte, calendário) ----------------

async function cartao(d: DadosBanner): Promise<Buffer> {
  const cor = hex(d.cor);
  const fundo = `
    <defs>
      <linearGradient id="bg" x1="0" x2="1"><stop offset="0" stop-color="#FFF6FA"/><stop offset="1" stop-color="#F4EEFF"/></linearGradient>
      <linearGradient id="card" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${cor}"/><stop offset="1" stop-color="#B9A6FF"/></linearGradient>
    </defs>
    <rect width="${L}" height="${A}" fill="url(#bg)"/>
    <path d="M0 255 C300 205 500 295 1200 225" stroke="${cor}" stroke-width="2" fill="none" stroke-dasharray="2 10" stroke-linecap="round" opacity="0.5"/>
    <g transform="rotate(-5 260 150)">
      <rect x="86" y="46" width="360" height="226" rx="22" fill="#000" opacity="0.08"/>
      <rect x="80" y="40" width="360" height="226" rx="22" fill="url(#card)"/>
      <rect x="112" y="96" width="62" height="48" rx="8" fill="#F5D67A" stroke="#C9A646" stroke-width="2"/>
      <path d="M112 112 h62 M112 128 h62 M143 96 v48" stroke="#C9A646" stroke-width="2"/>
      <rect x="112" y="210" width="150" height="10" rx="5" fill="#FFFFFF" opacity="0.8"/>
      <rect x="112" y="228" width="100" height="10" rx="5" fill="#FFFFFF" opacity="0.6"/>
      <circle cx="440" cy="153" r="16" fill="#FAF2FC"/>
    </g>`;
  const [rotulo, titulo, jp, resumo] = await Promise.all([
    caber(d.rotulo.toUpperCase(), 20, 600, cor, 8),
    caber(d.titulo, 80, 640 - (d.jp ? 180 : 0), "#2E2A33"),
    d.jp ? caber(d.jp, 32, 200, cor) : null,
    caber(d.resumo, 21, 650, "#76707D"),
  ]);
  const camadas: Camada[] = [
    { input: rotulo.input, left: 500, top: 64 },
    { input: titulo.input, left: 496, top: 88 + Math.round((90 - titulo.h) / 2) },
    { input: resumo.input, left: 500, top: 206 },
  ];
  if (jp) camadas.push({ input: jp.input, left: 512 + titulo.w, top: 124 });
  const ic = icone(d, 150);
  if (ic) {
    const g = await girar(await ic, -5);
    camadas.push({ input: g.input, left: 330 - Math.round(g.w / 2), top: 150 - Math.round(g.h / 2) });
  }
  return montar(fundo, camadas);
}

// ---------------- Minimalista (regras, guia, anúncios, staff) ----------------

async function minimalista(d: DadosBanner): Promise<Buffer> {
  const cor = hex(d.cor);
  const fundo = `
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFF1F6"/><stop offset="1" stop-color="#F1ECFF"/>
    </linearGradient></defs>
    <rect width="${L}" height="${A}" fill="url(#g)"/>
    <rect x="300" y="186" width="56" height="5" rx="2.5" fill="${cor}"/>`;
  const [rotulo, titulo, resumo, marca] = await Promise.all([
    caber(d.rotulo.toUpperCase(), 18, 600, cor, 8),
    caber(d.titulo, 84, 620, "#2E2A33"),
    caber(d.resumo, 21, 780, "#76707D"),
    d.jp ? caber(d.jp, 230, 620, cor) : null,
  ]);
  const camadas: Camada[] = [];
  if (marca) {
    const clara = await sharp(marca.input).ensureAlpha().linear([1, 1, 1, 0.09], [0, 0, 0, 0]).png().toBuffer();
    camadas.push({ input: clara, left: L - marca.w + 30, top: Math.round((A - marca.h) / 2) });
  }
  camadas.push(
    { input: rotulo.input, left: 300, top: 66 },
    { input: titulo.input, left: 296, top: 88 + Math.round((96 - titulo.h) / 2) },
    { input: resumo.input, left: 300, top: 206 },
  );
  const ic = icone(d, 170);
  if (ic) camadas.push({ input: await ic, left: 90, top: 65 });
  return montar(fundo, camadas);
}

// ---------------- Cartaz de festival (eventos) ----------------

async function cartaz(d: DadosBanner): Promise<Buffer> {
  const cor = hex(d.cor);
  const sorte = sorteador(d.titulo);
  // Varal de lanternas (chōchin) pendurado numa curva no alto.
  // Caída do varal: 8 px nas pontas, 34 px no meio (parábola).
  const curva = (x: number) => 8 + 26 * (1 - ((x - 600) / 600) ** 2);
  const tons = ["#F0614F", "#F7A1C4", "#FFB347", "#F0614F", "#F27BA5"];
  const lanternas = Array.from({ length: 11 }, (_, i) => {
    const x = 70 + i * 106, y = curva(x);
    const c = tons[i % tons.length]!;
    return `<g transform="translate(${x} ${y + 5}) scale(0.72)">
      <line x1="0" y1="-8" x2="0" y2="2" stroke="#6E4A3A" stroke-width="2"/>
      <rect x="-9" y="2" width="18" height="5" rx="2" fill="#3A3A44"/>
      <ellipse cx="0" cy="24" rx="17" ry="20" fill="${c}"/>
      <path d="M-15 16 h30 M-17 24 h34 M-15 32 h30" stroke="${tom(c, -0.2)}" stroke-width="1.5" opacity="0.6"/>
      <ellipse cx="-6" cy="16" rx="4" ry="7" fill="#FFFFFF" opacity="0.35"/>
      <rect x="-9" y="42" width="18" height="5" rx="2" fill="#3A3A44"/>
      <line x1="0" y1="47" x2="0" y2="56" stroke="${tom(c, -0.2)}" stroke-width="3"/>
    </g>`;
  }).join("");
  const varal = `<path d="M0 ${curva(0)} Q600 ${2 * curva(600) - curva(0)} 1200 ${curva(1200)}" stroke="#6E4A3A" stroke-width="2" fill="none"/>`;
  // Fogos ao fundo, à direita.
  const fogo = (x: number, y: number, r: number, c: string) =>
    `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="3" stroke-linecap="round" opacity="0.55">${
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return `<line x1="${Math.cos(a) * r * 0.35}" y1="${Math.sin(a) * r * 0.35}" x2="${Math.cos(a) * r}" y2="${Math.sin(a) * r}"/>`;
      }).join("")}</g>`;
  const fundo = `
    <defs><linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFE3D3"/><stop offset="0.6" stop-color="#FFD3E2"/><stop offset="1" stop-color="#F6DDF5"/>
    </linearGradient></defs>
    <rect width="${L}" height="${A}" fill="url(#ceu)"/>
    ${fogo(1020, 175, 60 + sorte() * 15, "#F27BA5")}${fogo(1130, 225, 38, "#FFB347")}${fogo(905, 245, 30, "#C39BEA")}
    ${varal}${lanternas}
    <g transform="rotate(-3 190 175)">
      <rect x="96" y="82" width="196" height="206" rx="6" fill="#000" opacity="0.08"/>
      <rect x="90" y="76" width="196" height="206" rx="6" fill="#FFF6EA" stroke="#E9D6BF" stroke-width="2"/>
      <rect x="90" y="76" width="196" height="26" rx="6" fill="${cor}"/>
      <rect x="90" y="96" width="196" height="6" fill="${cor}"/>
      <rect x="104" y="256" width="168" height="4" rx="2" fill="${cor}" opacity="0.5"/>
    </g>`;
  const [rotulo, titulo, jp, resumo] = await Promise.all([
    caber(d.rotulo.toUpperCase(), 20, 500, tom(cor, -0.3), 8),
    caber(d.titulo, 76, 560 - (d.jp ? 0 : 0), "#3B2430"),
    d.jp ? caber(d.jp, 30, 300, tom(cor, -0.2)) : null,
    caber(d.resumo, 21, 560, "#6E4F5C"),
  ]);
  const x = 340;
  const camadas: Camada[] = [
    { input: rotulo.input, left: x, top: 100 },
    { input: titulo.input, left: x - 4, top: 124 + Math.round((86 - titulo.h) / 2) },
    { input: resumo.input, left: x, top: 252 },
  ];
  if (jp) camadas.push({ input: jp.input, left: x, top: 214 });
  const ic = icone(d, 140);
  if (ic) {
    const g = await girar(await ic, -3);
    camadas.push({ input: g.input, left: 188 - Math.round(g.w / 2), top: 180 - Math.round(g.h / 2) });
  }
  if (d.selo) {
    const s = await caber(d.selo, d.selo.length > 2 ? 22 : 34, 64, "#FFFFFF");
    const carimbo = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96">
      <circle cx="48" cy="48" r="42" fill="#D9363E" opacity="0.92"/>
      <circle cx="48" cy="48" r="36" fill="none" stroke="#FFFFFF" stroke-width="2.5" opacity="0.85"/>
    </svg>`);
    const selo = await sharp(carimbo).composite([{ input: s.input, left: Math.round(48 - s.w / 2), top: Math.round(48 - s.h / 2) }]).png().toBuffer();
    const g = await girar(selo, 12);
    camadas.push({ input: g.input, left: 262 - Math.round(g.w / 2), top: 250 - Math.round(g.h / 2) });
  }
  return montar(fundo, camadas);
}

// ---------------- Entrada ----------------

/** Desenha o banner no estilo dele (sem estilo: o bordado original). */
export function desenharCapa(d: DadosBanner): Promise<Buffer> {
  switch (d.estilo) {
    case "placa": return placa(d);
    case "livro": return livro(d);
    case "scrapbook": return scrapbook(d);
    case "cartao": return cartao(d);
    case "minimalista": return minimalista(d);
    case "cartaz": return cartaz(d);
    default: return desenharBanner(d);
  }
}
