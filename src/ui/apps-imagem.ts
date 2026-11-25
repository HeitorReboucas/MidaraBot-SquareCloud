// Telas dos APPS VISUAIS do celular em imagem (pedido do dono, 25/11/2026: "misto" — Gram, Map, Match e News
// são telas de celular desenhadas; Chat, Pay, Jobs e Market seguem em container). Mesma moldura, papel de
// parede e barra de status da tela inicial (src/ui/celular-imagem.ts), com a barra do app no topo.

import { readFileSync } from "node:fs";
import sharp from "sharp";
import { brilho, caber, hex, paragrafo, sakura, semEmoji, texto, tom } from "./banner.ts";
import { pngDoEmoji } from "./icone.ts";

const L = 600;
const A = 1000;
/** Área de conteúdo (abaixo da barra do app). */
export const AREA = { x: 76, y: 196, l: 448, a: 730 };

function luz(cor: string): number {
  const n = parseInt(cor.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
/** A cor da tela: neutra demais (branco/preto) fica no rosa. */
export function corDaTela(cor: number): string {
  const base = hex(cor);
  return luz(base) > 0.78 || luz(base) < 0.12 ? "#E58FB5" : base;
}

type Peca = sharp.OverlayOptions;
export interface MolduraDoApp { cor: string; escuro: string; pecas: Peca[]; svg: string[] }

/** Começa uma tela de app: moldura, papel de parede claro, barra de status e a barra do app. */
export async function telaDeApp(corNumero: number, hora: string, app: { nome: string; emoji: string }, sub: string): Promise<MolduraDoApp> {
  const cor = corDaTela(corNumero);
  const escuro = tom(cor, -0.62);
  const pecas: Peca[] = [];
  const h = await texto(hora, 22, escuro);
  pecas.push({ input: h.input, left: 92, top: 56 });
  const ic = await pngDoEmoji(app.emoji, 58).catch(() => null);
  if (ic) pecas.push({ input: ic, left: 84, top: 104 });
  const nome = await caber(app.nome, 32, 300, escuro);
  pecas.push({ input: nome.input, left: 156, top: 104 });
  const s = await caber(sub, 20, 340, tom(cor, -0.4));
  pecas.push({ input: s.input, left: 158, top: 146 });
  const svg = [
    `<rect x="36" y="16" width="528" height="968" rx="64" fill="${tom(cor, -0.7)}"/>`,
    `<rect x="42" y="22" width="516" height="956" rx="60" fill="${tom(cor, -0.55)}"/>`,
    `<g clip-path="url(#tela)">`,
    `<rect x="56" y="36" width="488" height="928" fill="url(#g)"/><rect x="56" y="36" width="488" height="928" fill="url(#po)"/>`,
    `<rect x="236" y="48" width="128" height="30" rx="15" fill="#1E1820"/>`,
    `<rect x="452" y="58" width="34" height="16" rx="4" fill="none" stroke="${escuro}" stroke-width="2.5"/><rect x="455" y="61" width="24" height="10" rx="2" fill="${escuro}"/>`,
    `<rect x="68" y="92" width="464" height="88" rx="26" fill="#FFFFFF" opacity="0.9"/>`,
    `${sakura(500, 136, 16, 20, tom(cor, 0.55), "#FFFFFF")}`,
  ];
  return { cor, escuro, pecas, svg };
}

/** Fecha a tela: junta o fundo (com o que o app desenhou) e as peças. */
export async function fecharTela(m: MolduraDoApp, extraSvg = ""): Promise<Buffer> {
  const fundo = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="${tom(m.cor, 0.82)}"/><stop offset="1" stop-color="${tom(m.cor, 0.92)}"/></linearGradient>
      <pattern id="po" width="30" height="30" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2.4" fill="#FFFFFF" opacity="0.5"/></pattern>
      <clipPath id="tela"><rect x="56" y="36" width="488" height="928" rx="46"/></clipPath>
    </defs>
    ${m.svg.join("")}${extraSvg}
    ${brilho(520, 950, 7, "#FFFFFF")}<rect x="230" y="946" width="140" height="6" rx="3" fill="${m.escuro}" opacity="0.6"/>
    </g>
  </svg>`;
  return sharp(Buffer.from(fundo)).composite(m.pecas).png().toBuffer();
}

/** Foto recortada em retângulo (ou círculo, r = metade) com cantos redondos; sem foto, o emoji num fundo. */
async function recorte(caminho: string | null, emoji: string, cor: string, l: number, a: number, r: number): Promise<Buffer> {
  const mascara = Buffer.from(`<svg width="${l}" height="${a}"><rect width="${l}" height="${a}" rx="${r}" fill="#fff"/></svg>`);
  let base: Buffer;
  try {
    if (!caminho) throw new Error("sem foto");
    base = await sharp(readFileSync(caminho)).resize(l, a, { fit: "cover", position: "top" }).png().toBuffer();
  } catch {
    const ic = await pngDoEmoji(emoji, Math.round(Math.min(l, a) * 0.55)).catch(() => null);
    base = await sharp({ create: { width: l, height: a, channels: 4, background: tom(cor, 0.7) } }).composite(ic ? [{ input: ic, gravity: "center" }] : []).png().toBuffer();
  }
  return sharp(base).composite([{ input: mascara, blend: "dest-in" }]).png().toBuffer();
}

// ---------------- 📰 MidaraNews: a página do jornal ----------------

export interface NoticiaNaTela { titulo: string; texto: string; assinatura: string; quando: string }
export async function desenharNews(cor: number, hora: string, principal: NoticiaNaTela | null, outras: string[], pagina: string): Promise<Buffer> {
  const m = await telaDeApp(cor, hora, { nome: "MidaraNews", emoji: "📰" }, `O jornal da cidade ・ ${pagina}`);
  const { x, l } = AREA;
  let y = AREA.y;
  const cab = await texto("MIDARA SHIMBUN 新聞", 30, m.escuro, 2);
  m.pecas.push({ input: cab.input, left: Math.round(x + (l - cab.w) / 2), top: y });
  y += cab.h + 10;
  const extra = [`<rect x="${x}" y="${y}" width="${l}" height="4" fill="${m.escuro}"/><rect x="${x}" y="${y + 8}" width="${l}" height="1.5" fill="${m.escuro}"/>`];
  y += 26;
  if (!principal) {
    const vazio = await texto("Nenhuma notícia ainda.", 26, m.escuro);
    m.pecas.push({ input: vazio.input, left: x, top: y + 40 });
    return fecharTela(m, extra.join(""));
  }
  const tit = await paragrafo(semEmoji(principal.titulo), 34, m.escuro, l);
  m.pecas.push({ input: tit.input, left: x, top: y });
  y += tit.h + 10;
  const ass = await caber(`${principal.assinatura} ・ ${principal.quando}`, 19, l, tom(m.cor, -0.35));
  m.pecas.push({ input: ass.input, left: x, top: y });
  y += ass.h + 16;
  const corpo = await paragrafo(semEmoji(principal.texto).slice(0, 420), 22, "#4A3B47", l);
  const altura = Math.min(corpo.h, 300);
  m.pecas.push({ input: await sharp(corpo.input).extract({ left: 0, top: 0, width: corpo.w, height: altura }).png().toBuffer(), left: x, top: y });
  y += altura + 24;
  if (outras.length) {
    extra.push(`<rect x="${x}" y="${y}" width="${l}" height="2" fill="${m.escuro}" opacity="0.5"/>`);
    y += 14;
    const mais = await texto("MAIS NOTÍCIAS", 18, tom(m.cor, -0.35), 2);
    m.pecas.push({ input: mais.input, left: x, top: y });
    y += mais.h + 10;
    for (const t of outras.slice(0, 3)) {
      if (y > AREA.y + AREA.a - 40) break;
      const linha = await caber(`・ ${semEmoji(t)}`, 22, l, m.escuro);
      m.pecas.push({ input: linha.input, left: x, top: y });
      y += linha.h + 10;
    }
  }
  return fecharTela(m, extra.join(""));
}

// ---------------- 📸 MidaraGram: perfil e grade de fotos ----------------

export interface FotoNaGrade { arquivo: string | null; curtidas: number }
export async function desenharGram(cor: number, hora: string, eu: { nome: string; foto: string | null; emoji: string; posts: number; curtidas: number }, grade: FotoNaGrade[]): Promise<Buffer> {
  const m = await telaDeApp(cor, hora, { nome: "MidaraGram", emoji: "📸" }, "O que a cidade está postando");
  const { x, l } = AREA;
  let y = AREA.y;
  m.pecas.push({ input: await recorte(eu.foto, eu.emoji, m.cor, 104, 104, 52), left: x, top: y });
  const nome = await caber(eu.nome, 30, l - 130, m.escuro);
  m.pecas.push({ input: nome.input, left: x + 124, top: y + 14 });
  const stats = await caber(`${eu.posts} post(s) ・ ${eu.curtidas} curtida(s)`, 21, l - 130, tom(m.cor, -0.35));
  m.pecas.push({ input: stats.input, left: x + 124, top: y + 58 });
  y += 130;
  const extra = [`<rect x="${x}" y="${y}" width="${l}" height="2" fill="${m.escuro}" opacity="0.35"/>`];
  y += 18;
  const lado = 144;
  const gap = Math.floor((l - lado * 3) / 2);
  for (const [n, f] of grade.slice(0, 12).entries()) {
    const cx = x + (n % 3) * (lado + gap);
    const cy = y + Math.floor(n / 3) * (lado + gap);
    if (cy + lado > AREA.y + AREA.a) break;
    m.pecas.push({ input: await recorte(f.arquivo, "📸", m.cor, lado, lado, 18), left: cx, top: cy });
    if (f.curtidas) {
      extra.push(`<rect x="${cx + 8}" y="${cy + lado - 34}" width="${18 + String(f.curtidas).length * 12 + 20}" height="26" rx="13" fill="#FFFFFF" opacity="0.88"/>`);
      const c = await texto(`♡ ${f.curtidas}`, 17, "#D9485F");
      m.pecas.push({ input: c.input, left: cx + 16, top: cy + lado - 31 });
    }
  }
  if (!grade.length) {
    const v = await texto("Ninguém postou ainda.", 24, m.escuro);
    m.pecas.push({ input: v.input, left: x, top: y + 20 });
  }
  return fecharTela(m, extra.join(""));
}

// ---------------- 💘 MidaraMatch: o cartão do perfil ----------------

export interface PerfilNaTela { nome: string; idade: number; raca: string; cidade: string; bio: string; foto: string | null; emoji: string }
export async function desenharMatch(cor: number, hora: string, p: PerfilNaTela | null, aviso: string): Promise<Buffer> {
  const m = await telaDeApp(cor, hora, { nome: "MidaraMatch", emoji: "💘" }, aviso);
  const { x, l } = AREA;
  let y = AREA.y;
  if (!p) {
    const ic = await pngDoEmoji("💘", 160).catch(() => null);
    if (ic) m.pecas.push({ input: ic, left: Math.round(x + (l - 160) / 2), top: y + 120 });
    const t = await paragrafo(semEmoji(aviso), 26, m.escuro, l);
    m.pecas.push({ input: t.input, left: x, top: y + 320 });
    return fecharTela(m);
  }
  m.pecas.push({ input: await recorte(p.foto, p.emoji, m.cor, l, 360, 28), left: x, top: y });
  const extra: string[] = [];
  y += 372;
  const nome = await caber(`${p.nome}, ${p.idade}`, 34, l, m.escuro);
  m.pecas.push({ input: nome.input, left: x, top: y });
  y += nome.h + 4;
  const info = await caber(`${p.raca} ・ ${p.cidade}`, 21, l, tom(m.cor, -0.35));
  m.pecas.push({ input: info.input, left: x, top: y });
  y += info.h + 14;
  const bio = await paragrafo(semEmoji(p.bio) || "(sem bio)", 22, "#4A3B47", l);
  const altura = Math.min(bio.h, 160);
  m.pecas.push({ input: await sharp(bio.input).extract({ left: 0, top: 0, width: bio.w, height: altura }).png().toBuffer(), left: x, top: y });
  const botoes = [["✖️", x + 110], ["💗", x + l - 190]] as const;
  for (const [e, bx] of botoes) {
    extra.push(`<circle cx="${bx + 40}" cy="${AREA.y + AREA.a - 52}" r="44" fill="#FFFFFF" opacity="0.95"/>`);
    const ic = await pngDoEmoji(e, 50).catch(() => null);
    if (ic) m.pecas.push({ input: ic, left: bx + 15, top: AREA.y + AREA.a - 77 });
  }
  return fecharTela(m, extra.join(""));
}

// ---------------- 🗺️ MidaraMap: o mapa das cidades ----------------

/** Posição de cada cidade no mapa (estilizado, não em escala). */
const PINOS: Record<string, [number, number]> = {
  sapporo: [404, 300], hanazono: [326, 600], tokyo: [372, 640], yokohama: [352, 690], kyoto: [236, 668], osaka: [196, 712],
};
export interface CidadeNoMapa { chave: string; nome: string }
export async function desenharMapa(cor: number, hora: string, cidades: CidadeNoMapa[], escolhida: string | null, resumo: string): Promise<Buffer> {
  const m = await telaDeApp(cor, hora, { nome: "MidaraMap", emoji: "🗺️" }, resumo);
  const { x, y, l, a } = AREA;
  const terra = tom(m.cor, 0.55);
  const extra = [
    `<rect x="${x}" y="${y}" width="${l}" height="${a - 70}" rx="26" fill="#CFE8F5"/>`,
    // Ilhas estilizadas: a grande em diagonal e uma ao norte.
    `<path d="M150,790 C140,740 200,720 250,700 C300,680 330,640 360,600 C390,560 400,520 430,500 C455,485 470,520 450,560 C430,610 420,660 390,700 C350,750 290,760 240,780 C200,800 160,820 150,790 Z" fill="${terra}" stroke="${tom(m.cor, 0.2)}" stroke-width="3"/>`,
    `<path d="M360,300 C370,250 420,230 460,250 C490,265 480,310 455,335 C425,365 385,360 368,340 C358,328 356,315 360,300 Z" fill="${terra}" stroke="${tom(m.cor, 0.2)}" stroke-width="3"/>`,
    `${sakura(140, 300, 18, 10, "#FFFFFF", tom(m.cor, 0.3), 0.7)}${brilho(470, 420, 8, "#FFFFFF")}`,
  ];
  for (const c of cidades) {
    const pos = PINOS[c.chave];
    if (!pos) continue;
    const [px, py] = pos;
    const sel = c.chave === escolhida;
    extra.push(`<circle cx="${px}" cy="${py}" r="${sel ? 15 : 9}" fill="${sel ? "#D9485F" : m.escuro}" stroke="#FFFFFF" stroke-width="4"/>`);
    const rot = await texto(c.nome, sel ? 22 : 18, sel ? "#D9485F" : m.escuro);
    const lx = px + (px > 330 ? 20 : -20 - rot.w);
    extra.push(`<rect x="${lx - 8}" y="${py - rot.h / 2 - 4}" width="${rot.w + 16}" height="${rot.h + 8}" rx="${(rot.h + 8) / 2}" fill="#FFFFFF" opacity="0.85"/>`);
    m.pecas.push({ input: rot.input, left: Math.round(lx), top: Math.round(py - rot.h / 2) });
  }
  const leg = await caber(escolhida ? `Lugares de ${cidades.find((c) => c.chave === escolhida)?.nome ?? ""} logo abaixo` : "Escolha uma cidade no menu", 22, l, m.escuro);
  m.pecas.push({ input: leg.input, left: x + 6, top: y + a - 50 });
  return fecharTela(m, extra.join(""));
}

// ---------------- 💳 MidaraPay: o cartão do MiBank ----------------

export interface MovimentoNaTela { descricao: string; valor: string; entrou: boolean }
export interface PayNaTela { nome: string; conta: string; carteira: string; investido: string; chave: string | null; movimentos: MovimentoNaTela[] }
export async function desenharPay(cor: number, hora: string, p: PayNaTela): Promise<Buffer> {
  const m = await telaDeApp(cor, hora, { nome: "MidaraPay", emoji: "💳" }, "MiBank ・ o banco da cidade");
  const { x, l } = AREA;
  let y = AREA.y;
  const claro = "#FFFFFF";
  // O cartão.
  const extra = [
    `<defs><linearGradient id="cartao" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tom(m.cor, -0.15)}"/><stop offset="1" stop-color="${tom(m.cor, -0.5)}"/></linearGradient></defs>`,
    `<rect x="${x}" y="${y}" width="${l}" height="250" rx="28" fill="url(#cartao)"/>`,
    `<circle cx="${x + l - 40}" cy="${y + 30}" r="90" fill="#FFFFFF" opacity="0.08"/>`,
    `<rect x="${x + 28}" y="${y + 74}" width="54" height="40" rx="8" fill="#F4D58D"/><rect x="${x + 28}" y="${y + 92}" width="54" height="3" fill="#C9A24E"/>`,
    sakura(x + l - 44, y + 44, 18, 0, tom(m.cor, 0.6), "#FFFFFF"),
  ];
  const marca = await texto("MiBank", 30, claro, 1);
  m.pecas.push({ input: marca.input, left: x + 28, top: y + 22 });
  const rot = await texto("SALDO NA CONTA", 16, tom(m.cor, 0.7), 2);
  m.pecas.push({ input: rot.input, left: x + 28, top: y + 130 });
  const saldo = await caber(p.conta, 44, l - 56, claro);
  m.pecas.push({ input: saldo.input, left: x + 28, top: y + 152 });
  const dono = await caber(`${semEmoji(p.nome).toUpperCase()}  ・  ${p.chave ? `CHAVE ${p.chave}` : "SEM CHAVE"}`, 18, l - 56, tom(m.cor, 0.8), 1);
  m.pecas.push({ input: dono.input, left: x + 28, top: y + 214 });
  y += 270;
  // Carteira e investido.
  const meia = (l - 16) / 2;
  for (const [i, [nome, valor]] of [["CARTEIRA", p.carteira], ["INVESTIDO", p.investido]].entries()) {
    const bx = x + i * (meia + 16);
    extra.push(`<rect x="${bx}" y="${y}" width="${meia}" height="96" rx="20" fill="#FFFFFF" opacity="0.92"/>`);
    const t = await texto(nome, 15, tom(m.cor, -0.35), 2);
    m.pecas.push({ input: t.input, left: Math.round(bx + 18), top: y + 16 });
    const v = await caber(valor, 28, meia - 36, m.escuro);
    m.pecas.push({ input: v.input, left: Math.round(bx + 18), top: y + 44 });
  }
  y += 116;
  // Últimas movimentações.
  extra.push(`<rect x="${x}" y="${y}" width="${l}" height="${AREA.y + AREA.a - y}" rx="20" fill="#FFFFFF" opacity="0.92"/>`);
  const tit = await texto("ÚLTIMAS MOVIMENTAÇÕES", 16, tom(m.cor, -0.35), 2);
  m.pecas.push({ input: tit.input, left: x + 18, top: y + 16 });
  y += 50;
  if (!p.movimentos.length) {
    const nada = await texto("Nada por aqui ainda.", 20, "#8A7A86");
    m.pecas.push({ input: nada.input, left: x + 18, top: y });
  }
  for (const mv of p.movimentos.slice(0, 8)) {
    const v = await texto(`${mv.entrou ? "+" : "−"} ${mv.valor}`, 20, mv.entrou ? "#3F8F5A" : "#B5475F");
    const d = await caber(semEmoji(mv.descricao), 19, l - 52 - v.w, "#4A3B47");
    m.pecas.push({ input: d.input, left: x + 18, top: y }, { input: v.input, left: x + l - 18 - v.w, top: y });
    y += 40;
    extra.push(`<rect x="${x + 18}" y="${y - 10}" width="${l - 36}" height="1" fill="${m.escuro}" opacity="0.12"/>`);
  }
  return fecharTela(m, extra.join(""));
}
