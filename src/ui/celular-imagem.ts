// A TELA INICIAL do celular (/celular): o aparelho em pé, na proporção 1:2 (600 × 1200, pedido do dono 26/11/2026),
// com relógio de Brasília, saudação e os 9 apps numa grade 3 × 3 (contador de notificação; cadeado no que o tier
// não libera). UM VISUAL POR TIER (pedido do dono):
//   - I  Básico:        aparelho antigo, cinza, bordas grossas, botão físico; papel de parede liso; ícones pixelados.
//   - II Popular:       plástico colorido na cor do jogador, listras e adesivos de estrela e raio no papel de parede
//                        (eram corações até 28/11/2026; o dono pediu o visual unissex).
//   - III Intermediário: moderno, na cor do jogador, poá e sakuras; um WIDGET pequeno (onde está e o trabalho).
//   - IV Top de linha:  borda dourada, ilha dinâmica, papel de parede escuro com brilhos, WIDGET completo, barras de
//                        fome/sede/energia e uma DOCA com os apps principais.
// O que a tela mostra não se repete em texto no chat (pedido do dono).
// PAPEL DE PAREDE (pedido do dono, 26/11/2026): com `papel` (arte do catálogo ou foto do Gram do próprio jogador), a
// imagem toma o lugar do fundo, com um véu para o texto continuar legível; no básico, ela sai pixelada (tela antiga).

import sharp from "sharp";
import { brilho, caber, sakura, semEmoji, texto, tom } from "./banner.ts";
import { pngDoEmoji } from "./icone.ts";
import { bateria, corDaTela, recortarCelular, sinal } from "./celular-kit.ts";

const L = 600;
const A = 1200;

export interface AppNaTela { emoji: string; nome: string; contador: number; bloqueado: boolean }
export interface BarraNaTela { emoji: string; nome: string; valor: number; /** Máximo da barra (a vida varia; o resto é 100). */ max?: number }
export interface DadosDaTelaInicial {
  nome: string; cor: number; hora: string; data: string; modelo: string; apps: AppNaTela[];
  tier: 1 | 2 | 3 | 4;
  /** Linhas do widget (básico: 1, popular: 2, sem cartão; intermediário: 2; top de linha: até 4). */
  widget?: string[];
  /** Vida, fome, sede, energia e higiene (top de linha). */
  barras?: BarraNaTela[];
  /** Arquivo do papel de parede (null: o fundo na cor pessoal). */
  papel?: string | null;
}

/** O papel de parede como <image> do SVG (embutido), cobrindo a tela. Pixelado no básico. */
async function imagemDoPapel(arquivo: string, x: number, y: number, l: number, a: number, pixel = false): Promise<string> {
  try {
    let img = sharp(arquivo, { animated: false }).resize(l, a, { fit: "cover", position: "centre" });
    if (pixel) img = sharp(await img.resize(Math.round(l / 6), Math.round(a / 6), { fit: "cover" }).png().toBuffer()).resize(l, a, { kernel: "nearest" });
    const b = await img.jpeg({ quality: 84 }).toBuffer();
    return `<image x="${x}" y="${y}" width="${l}" height="${a}" preserveAspectRatio="xMidYMid slice" href="data:image/jpeg;base64,${b.toString("base64")}"/>`;
  } catch {
    return "";
  }
}
/** Véu escuro (em cima e embaixo) para o texto branco ler sobre qualquer foto. */
const veuEscuro = (x: number, y: number, l: number, a: number) =>
  `<defs><linearGradient id="veu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.5"/><stop offset="0.38" stop-color="#000" stop-opacity="0.18"/><stop offset="0.7" stop-color="#000" stop-opacity="0.12"/><stop offset="1" stop-color="#000" stop-opacity="0.42"/></linearGradient></defs>` +
  `<rect x="${x}" y="${y}" width="${l}" height="${a}" fill="url(#veu)"/>`;

type Peca = sharp.OverlayOptions;
interface Celula { x: number; y: number; lado: number }

/** Desenha um app (quadrado, ícone, contador ou cadeado, rótulo). Devolve o SVG do quadrado; as peças vão em `pecas`. */
async function app(a: AppNaTela, c: Celula, pecas: Peca[], corRotulo: string | null, fundo: string, opac: number, pixel = false): Promise<string> {
  let ic = await pngDoEmoji(a.emoji, Math.round(c.lado * 0.7)).catch(() => null);
  // Básico: o ícone sai em "pixel art" (tela antiga).
  if (ic && pixel) ic = await sharp(await sharp(ic).resize(18, 18, { kernel: "nearest" }).png().toBuffer()).resize(Math.round(c.lado * 0.7), Math.round(c.lado * 0.7), { kernel: "nearest" }).png().toBuffer();
  if (ic) pecas.push({ input: a.bloqueado ? await sharp(ic).grayscale().png().toBuffer() : ic, left: c.x + Math.round(c.lado * 0.15), top: c.y + Math.round(c.lado * 0.15) });
  let svg = `<rect x="${c.x}" y="${c.y}" width="${c.lado}" height="${c.lado}" rx="${Math.round(c.lado * (pixel ? 0.12 : 0.27))}" fill="${fundo}" opacity="${a.bloqueado ? opac * 0.5 : opac}"/>`;
  if (a.bloqueado) {
    const cad = await pngDoEmoji("🔒", 32).catch(() => null);
    if (cad) pecas.push({ input: cad, left: c.x + c.lado - 24, top: c.y - 8 });
  } else if (a.contador) {
    svg += `<circle cx="${c.x + c.lado - 4}" cy="${c.y + 4}" r="18" fill="#E0475B" stroke="#FFFFFF" stroke-width="3"/>`;
    const num = await texto(a.contador > 9 ? "9+" : String(a.contador), 19, "#FFFFFF");
    pecas.push({ input: num.input, left: Math.round(c.x + c.lado - 4 - num.w / 2), top: Math.round(c.y + 4 - num.h / 2) });
  }
  if (corRotulo) {
    const rot = await caber(a.nome.replace("Midara", ""), 19, c.lado + 30, corRotulo);
    pecas.push({ input: rot.input, left: Math.round(c.x + c.lado / 2 - rot.w / 2), top: c.y + c.lado + 8 });
  }
  return svg;
}

/** Grade 3 × N centralizada na largura da tela. Com `total` e `yMax`, as linhas se aproximam para a última (ícone + nome)
 *  terminar antes de `yMax` (28/11/2026: o MiFans, 10º app, abria uma 4ª linha e saía cortado no Hoshi, no Tsuki e no Taiyo). */
const grade = (x0: number, largura: number, y0: number, lado: number, passoY: number, total = 9, yMax = Infinity) => {
  const linhas = Math.ceil(total / 3);
  const passo = linhas > 1 ? Math.min(passoY, Math.floor((yMax - y0 - lado - ROTULO) / (linhas - 1))) : passoY;
  return (n: number): Celula => {
    const gap = (largura - lado * 3) / 4;
    return { x: Math.round(x0 + gap + (n % 3) * (lado + gap)), y: y0 + Math.floor(n / 3) * passo, lado };
  };
};
/** Altura do nome embaixo do ícone (8 de folga + a linha). */
const ROTULO = 36;

async function centro(t: string, tam: number, cor: string, y: number, pecas: Peca[], max = 440): Promise<void> {
  const r = await caber(semEmoji(t) || " ", tam, max, cor);
  pecas.push({ input: r.input, left: Math.round((L - r.w) / 2), top: y });
}

/** Linhas de um widget (cartão translúcido). Devolve o SVG; o texto vai em `pecas`. */
async function widget(linhas: string[], x: number, y: number, l: number, cor: string, fundo: string, opac: number, pecas: Peca[]): Promise<string> {
  for (const [n, t] of linhas.entries()) {
    const r = await caber(semEmoji(t) || " ", 22, l - 40, cor);
    pecas.push({ input: r.input, left: x + 22, top: y + 18 + n * 40 });
  }
  return `<rect x="${x}" y="${y}" width="${l}" height="${linhas.length * 40 + 30}" rx="26" fill="${fundo}" opacity="${opac}" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="2"/>`;
}

export async function desenharTelaInicial(d: DadosDaTelaInicial): Promise<Buffer> {
  const cor = corDaTela(d.cor);
  const png = d.tier === 1 ? await basico(d, cor) : d.tier === 2 ? await popular(d, cor) : d.tier === 4 ? await topDeLinha(d, cor) : await intermediario(d, cor);
  return recortarCelular(png);
}

// ---------------- I · Básico: aparelho antigo ----------------

async function basico(d: DadosDaTelaInicial, cor: string): Promise<Buffer> {
  const corpo = "#6B7080";
  const escuro = "#3A3D45";
  const pecas: Peca[] = [];
  const cel = grade(82, 436, 404, 100, 196, d.apps.length, 1050);
  const quadros: string[] = [];
  for (const [n, a] of d.apps.entries()) quadros.push(await app(a, cel(n), pecas, escuro, "#FFFFFF", 0.85, true));
  const papel = d.papel ? await imagemDoPapel(d.papel, 82, 110, 436, 948, true) : "";
  pecas.push({ input: (await texto("MidaraNet 3G", 18, escuro)).input, left: 94, top: 122 });
  await centro(d.hora, 80, escuro, 172, pecas);
  await centro(d.data, 22, escuro, 272, pecas);
  await centro(`Oi, ${d.nome}!`, 24, escuro, 310, pecas);
  for (const [n, l] of (d.widget ?? []).slice(0, 1).entries()) await centro(l, 19, escuro, 348 + n * 28, pecas);
  const mod = await texto(d.modelo, 20, "#E8E9ED");
  pecas.push({ input: mod.input, left: Math.round((L - mod.w) / 2), top: 46 - Math.round(mod.h / 2) });
  const svg = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
    <defs><pattern id="po" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.8" fill="#FFFFFF" opacity="0.4"/></pattern></defs>
    <rect x="40" y="16" width="520" height="1168" rx="48" fill="${corpo}"/>
    <rect x="48" y="24" width="504" height="1152" rx="42" fill="#7B8091"/>
    <rect x="250" y="70" width="100" height="10" rx="5" fill="#2E3138"/><circle cx="214" cy="75" r="7" fill="#2E3138"/>
    <rect x="76" y="104" width="448" height="960" rx="12" fill="#2E3138"/>
    <rect x="82" y="110" width="436" height="948" rx="8" fill="${tom(cor, 0.72)}"/>
    ${papel ? `${papel}<rect x="82" y="110" width="436" height="948" fill="#FFFFFF" opacity="0.42"/>` : `<rect x="82" y="110" width="436" height="948" rx="8" fill="url(#po)"/>`}
    ${bateria(470, 124, escuro)}${sinal(432, 122, escuro)}
    ${quadros.join("")}
    <circle cx="300" cy="1120" r="34" fill="#5B606C" stroke="#3E424B" stroke-width="3"/>
    <rect x="286" y="1106" width="28" height="28" rx="7" fill="none" stroke="#9EA3AF" stroke-width="3"/>
  </svg>`;
  return sharp(Buffer.from(svg)).composite(pecas).png().toBuffer();
}

// ---------------- II · Popular: plástico colorido, listras e adesivos ----------------

/** Adesivo de estrela gordinha (5 pontas arredondadas pelo traço), com borda branca de adesivo. */
function estrela(x: number, y: number, r: number, cor: string, giro = 0): string {
  const pts = Array.from({ length: 10 }, (_, n) => {
    const a = (Math.PI / 5) * n - Math.PI / 2;
    const raio = n % 2 ? 0.48 : 1;
    return `${(Math.cos(a) * raio * 10).toFixed(2)},${(Math.sin(a) * raio * 10).toFixed(2)}`;
  }).join(" ");
  return `<g transform="translate(${x} ${y}) rotate(${giro}) scale(${r / 10})"><polygon points="${pts}" fill="${cor}" stroke="#FFFFFF" stroke-width="2.4" stroke-linejoin="round"/></g>`;
}

/** Adesivo de raio, com borda branca de adesivo. */
function raio(x: number, y: number, r: number, cor: string, giro = 0): string {
  return `<g transform="translate(${x} ${y}) rotate(${giro}) scale(${r / 10})"><path d="M2 -11 L-7 2 L-1 2 L-3 11 L7 -2 L1 -2 Z" fill="${cor}" stroke="#FFFFFF" stroke-width="2.2" stroke-linejoin="round"/></g>`;
}

async function popular(d: DadosDaTelaInicial, cor: string): Promise<Buffer> {
  const escuro = tom(cor, -0.65);
  const papel = d.papel ? await imagemDoPapel(d.papel, 72, 66, 456, 1024) : "";
  // Sobre foto, o texto fica branco (com o véu escuro por baixo).
  const tinta = papel ? "#FFFFFF" : escuro;
  const pecas: Peca[] = [];
  const cel = grade(72, 456, 416, 100, 196, d.apps.length, 1080);
  const quadros: string[] = [];
  for (const [n, a] of d.apps.entries()) quadros.push(await app(a, cel(n), pecas, tinta, "#FFFFFF", 0.9));
  pecas.push({ input: (await texto("MidaraNet 4G", 18, tinta)).input, left: 92, top: 82 });
  await centro(d.hora, 90, "#FFFFFF", 140, pecas);
  await centro(d.data, 23, tinta, 252, pecas);
  await centro(`Oi, ${d.nome}!`, 25, tinta, 294, pecas);
  for (const [n, l] of (d.widget ?? []).slice(0, 2).entries()) await centro(l, 19, tinta, 334 + n * 28, pecas);
  const mod = await texto(d.modelo, 19, "#FFFFFF");
  pecas.push({ input: mod.input, left: Math.round((L - mod.w) / 2), top: 1131 - Math.round(mod.h / 2) });
  const listras = Array.from({ length: 16 }, (_, n) => `<rect x="${-300 + n * 70}" y="-100" width="30" height="1600" fill="#FFFFFF" opacity="0.13" transform="rotate(25 300 600)"/>`).join("");
  const svg = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
    <defs><clipPath id="tela"><rect x="72" y="66" width="456" height="1024" rx="26"/></clipPath></defs>
    <rect x="38" y="16" width="524" height="1168" rx="70" fill="${tom(cor, -0.25)}"/>
    <rect x="46" y="24" width="508" height="1152" rx="64" fill="${tom(cor, 0.15)}"/>
    <circle cx="300" cy="44" r="7" fill="${escuro}"/>
    <rect x="66" y="60" width="468" height="1036" rx="30" fill="${escuro}"/>
    <g clip-path="url(#tela)">
      ${papel ? `${papel}${veuEscuro(72, 66, 456, 1024)}` : `<rect x="72" y="66" width="456" height="1024" fill="${tom(cor, 0.5)}"/>${listras}
      ${estrela(468, 344, 26, "#F6D77A", 15)}${raio(112, 168, 22, tom(cor, -0.15), -12)}${estrela(140, 350, 13, "#FFFFFF", -20)}
      ${sakura(480, 1040, 22, 10, "#FFFFFF", tom(cor, 0.2), 0.8)}${brilho(420, 120, 9, "#FFFFFF")}`}
      ${bateria(470, 82, tinta)}${sinal(432, 80, tinta)}
      ${quadros.join("")}
    </g>
    <rect x="200" y="1114" width="200" height="34" rx="17" fill="${tom(cor, -0.35)}"/>
  </svg>`;
  return sharp(Buffer.from(svg)).composite(pecas).png().toBuffer();
}

// ---------------- III · Intermediário: moderno, na cor do jogador ----------------

async function intermediario(d: DadosDaTelaInicial, cor: string): Promise<Buffer> {
  const escuro = tom(cor, -0.62);
  const papel = d.papel ? await imagemDoPapel(d.papel, 56, 36, 488, 1128) : "";
  const tinta = papel ? "#FFFFFF" : escuro;
  const pecas: Peca[] = [];
  const linhas = (d.widget ?? []).slice(0, 2);
  const y0 = linhas.length ? 470 : 400;
  const cel = grade(56, 488, y0, 100, 184, d.apps.length, 1042);
  const quadros: string[] = [];
  for (const [n, a] of d.apps.entries()) quadros.push(await app(a, cel(n), pecas, tinta, "#FFFFFF", 0.92));
  pecas.push({ input: (await texto(d.hora, 22, tinta)).input, left: 92, top: 56 });
  await centro(d.hora, 104, "#FFFFFF", 104, pecas);
  await centro(d.data, 26, tinta, 240, pecas);
  await centro(`Oi, ${d.nome}!`, 28, tinta, 288, pecas);
  const w = linhas.length ? await widget(linhas, 84, 346, 432, escuro, "#FFFFFF", 0.6, pecas) : "";
  const mod = await texto(d.modelo, 22, escuro);
  pecas.push({ input: mod.input, left: Math.round((L - mod.w) / 2), top: 1086 - Math.round(mod.h / 2) });
  const svg = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0" stop-color="${tom(cor, 0.55)}"/><stop offset="0.6" stop-color="${tom(cor, 0.8)}"/><stop offset="1" stop-color="${tom(cor, 0.45)}"/>
      </linearGradient>
      <pattern id="po" width="30" height="30" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2.6" fill="#FFFFFF" opacity="0.45"/></pattern>
      <clipPath id="tela"><rect x="56" y="36" width="488" height="1128" rx="46"/></clipPath>
    </defs>
    <rect x="36" y="16" width="528" height="1168" rx="64" fill="${tom(cor, -0.7)}"/>
    <rect x="42" y="22" width="516" height="1156" rx="60" fill="${tom(cor, -0.55)}"/>
    <g clip-path="url(#tela)">
      ${papel ? `${papel}${veuEscuro(56, 36, 488, 1128)}` : `<rect x="56" y="36" width="488" height="1128" fill="url(#g)"/><rect x="56" y="36" width="488" height="1128" fill="url(#po)"/>
      ${sakura(500, 300, 34, 15, "#FFFFFF", tom(cor, 0.3), 0.8)}${sakura(100, 330, 22, -10, "#FFFFFF", tom(cor, 0.3), 0.7)}
      ${sakura(470, 1030, 26, 30, "#FFFFFF", tom(cor, 0.3), 0.7)}${brilho(130, 170, 10, "#FFFFFF")}${brilho(470, 200, 8, "#FFFFFF")}`}
      <rect x="236" y="48" width="128" height="30" rx="15" fill="#1E1820"/>
      <rect x="96" y="1050" width="408" height="72" rx="36" fill="#FFFFFF" opacity="0.55"/>
      ${bateria(452, 58, tinta)}${sinal(412, 58, tinta)}
      ${w}${quadros.join("")}
      <rect x="230" y="1146" width="140" height="6" rx="3" fill="${escuro}" opacity="0.6"/>
    </g>
  </svg>`;
  return sharp(Buffer.from(svg)).composite(pecas).png().toBuffer();
}

// ---------------- IV · Top de linha: dourado, widget e doca ----------------

const DOCA = ["MiChat", "MiGram", "MiBank", "MiMatch"];

async function topDeLinha(d: DadosDaTelaInicial, cor: string): Promise<Buffer> {
  const pecas: Peca[] = [];
  const branco = "#FFFFFF";
  const papel = d.papel ? await imagemDoPapel(d.papel, 52, 30, 496, 1140) : "";
  const grade_ = d.apps.filter((a) => !DOCA.includes(a.nome));
  const doca = d.apps.filter((a) => DOCA.includes(a.nome));
  const linhas = (d.widget ?? []).slice(0, 4);
  const yGrade = 300 + linhas.length * 40 + 60;
  const cel = grade(52, 496, yGrade, 96, 172);
  const quadros: string[] = [];
  for (const [n, a] of grade_.entries()) quadros.push(await app(a, cel(n), pecas, branco, "#FFFFFF", 0.22));
  // Na doca, o rótulo some (é a barra de favoritos).
  for (const [n, a] of doca.entries()) quadros.push(await app(a, { x: 94 + n * 108, y: 1032, lado: 80 }, pecas, null, "#FFFFFF", 0.28));
  pecas.push({ input: (await texto(d.hora, 22, branco)).input, left: 92, top: 50 });
  await centro(d.hora, 110, branco, 96, pecas);
  await centro(`${d.data} ・ Oi, ${d.nome}!`, 22, branco, 232, pecas);
  const w = linhas.length ? await widget(linhas, 80, 282, 440, branco, "#FFFFFF", 0.18, pecas) : "";
  // O corpo (vida, fome, sede, energia, higiene): barras em duas colunas num cartão acima da doca.
  let barras = "";
  const bs = (d.barras ?? []).slice(0, 6);
  if (bs.length) {
    const yb = yGrade + Math.ceil(grade_.length / 3) * 172 + 8;
    const linhasDeBarra = Math.ceil(bs.length / 2);
    barras += `<rect x="80" y="${yb}" width="440" height="${linhasDeBarra * 38 + 26}" rx="26" fill="#FFFFFF" opacity="0.16" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="2"/>`;
    for (const [n, b] of bs.entries()) {
      const x = n % 2 ? 308 : 98;
      const y = yb + 16 + Math.floor(n / 2) * 38;
      const ic = await pngDoEmoji(b.emoji, 26).catch(() => null);
      if (ic) pecas.push({ input: ic, left: x, top: y });
      const max = b.max ?? 100;
      const v = Math.max(0, Math.min(max, b.valor));
      const parte = v / max;
      barras += `<rect x="${x + 34}" y="${y + 6}" width="120" height="16" rx="8" fill="#FFFFFF" opacity="0.25"/><rect x="${x + 34}" y="${y + 6}" width="${Math.max(16, parte * 120)}" height="16" rx="8" fill="${parte < 0.25 ? "#FF8FA3" : "#FFFFFF"}" opacity="0.9"/>`;
      const num = await texto(String(Math.floor(v)), 18, branco);
      pecas.push({ input: num.input, left: x + 162, top: y + 3 });
    }
  }
  const svg = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6DE9C"/><stop offset="0.5" stop-color="#C9994A"/><stop offset="1" stop-color="#F1D188"/></linearGradient>
      <linearGradient id="g" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="${tom(cor, -0.45)}"/><stop offset="0.55" stop-color="${tom(cor, -0.15)}"/><stop offset="1" stop-color="${tom(cor, 0.15)}"/></linearGradient>
      <radialGradient id="luz" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.45"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
      <clipPath id="tela"><rect x="52" y="30" width="496" height="1140" rx="58"/></clipPath>
    </defs>
    <rect x="34" y="12" width="532" height="1176" rx="72" fill="url(#ouro)"/>
    <rect x="44" y="22" width="512" height="1156" rx="64" fill="#141116"/>
    <g clip-path="url(#tela)">
      ${papel ? `${papel}${veuEscuro(52, 30, 496, 1140)}` : `<rect x="52" y="30" width="496" height="1140" fill="url(#g)"/>
      <circle cx="140" cy="200" r="170" fill="url(#luz)"/><circle cx="480" cy="800" r="220" fill="url(#luz)"/>
      ${sakura(480, 470, 30, 15, tom(cor, 0.6), "#FFFFFF", 0.5)}${sakura(110, 900, 22, -10, tom(cor, 0.6), "#FFFFFF", 0.45)}
      ${brilho(150, 150, 10, branco)}${brilho(470, 120, 7, branco)}${brilho(440, 740, 8, branco)}`}
      <rect x="240" y="44" width="120" height="34" rx="17" fill="#000000"/>
      ${sinal(410, 54, branco)}${bateria(452, 54, branco)}
      ${w}${barras}
      <rect x="76" y="1018" width="448" height="112" rx="36" fill="#FFFFFF" opacity="0.16" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="2"/>
      ${quadros.join("")}
      <rect x="230" y="1150" width="140" height="6" rx="3" fill="#FFFFFF" opacity="0.7"/>
    </g>
  </svg>`;
  return sharp(Buffer.from(svg)).composite(pecas).png().toBuffer();
}
