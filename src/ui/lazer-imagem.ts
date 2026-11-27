// 🎟️ LAZER em imagem (pedido do dono, 27/11/2026): a ENTRADA comprada vira um INGRESSO de destacar, primo do bilhete
// da viagem (src/ui/viagem-imagem.ts): papel branco com a faixa colorida do tipo (Relaxar, Diversão, Noite), o lugar com
// o nome em japonês e a cidade, o que a entrada dá em caixinhas (energia, higiene, XP...), quem entrou (o retrato; em
// dupla, os dois), a data e o preço; à direita o canhoto picotado com o ícone grande do lugar, "ADMITE 1/2", o número
// e o código de barras.
// Só desenha: os números chegam prontos de src/sistemas/lazer.ts.

import sharp from "sharp";
import { brilho, sakura, texto, tom } from "./banner.ts";
import { pngDoEmoji } from "./icone.ts";
import { corDaTela, escrever, escreverDireita, icone, linhaQueCabe, recorte, type Tela } from "./celular-kit.ts";

export interface EfeitoNoIngresso {
  emoji: string;
  /** "+50", "+20%", "até 160". */
  valor: string;
  /** "de energia", "XP de RP até 19:30". */
  rotulo: string;
}
export interface Ingresso {
  lugar: string;
  jp: string;
  emoji: string;
  cidade: string;
  tipo: { nome: string; emoji: string };
  efeitos: readonly EfeitoNoIngresso[];
  /** Quem entrou: um, ou os dois em dupla (o comprador primeiro). */
  pessoas: readonly { nome: string; foto: string | null }[];
  /** "27/11/2026". */
  data: string;
  /** "M¥ 1.000". */
  preco: string;
  /** "da carteira", "da conta". */
  pago: string;
  /** Número do ingresso (com zeros). */
  numero: string;
  /** Linha pequena embaixo ("Em dupla: efeito em dobro e conta como encontro"). */
  nota?: string;
}

/** A cor da faixa por tipo (dentro da paleta: a cor da pessoa puxada para o clima). */
const CLIMA: Record<string, (cor: string) => string> = {
  Relaxar: (c) => tom(c, -0.05),
  "Diversão": (c) => tom(c, -0.12),
  Noite: (c) => tom(c, -0.42),
};

/**
 * Emojis cuja arte própria é OUTRA coisa (♨️ e 🌌 viram a árvore da natureza, 🌙 a rua): no ingresso sai o Twemoji.
 * Quando chegar arte própria do onsen, do mirante e da noite, tire daqui.
 */
const SO_TWEMOJI = new Set(["♨️", "🌌", "🌙"]);
const arte = (emoji: string, lado: number) => (SO_TWEMOJI.has(emoji) ? pngDoEmoji(emoji, lado, true).catch(() => null) : icone(emoji, lado));

export const LARGURA_DO_INGRESSO = 1000;
export const ALTURA_DO_INGRESSO = 380;

const novaTela = (corNumero: number): Tela => {
  const cor = corDaTela(corNumero);
  return { cor, escuro: tom(cor, -0.62), suave: tom(cor, -0.38), pecas: [], svg: [] };
};

export async function desenharIngresso(corNumero: number, g: Ingresso): Promise<Buffer> {
  const t = novaTela(corNumero);
  const L = LARGURA_DO_INGRESSO;
  const A = ALTURA_DO_INGRESSO;
  const faixa = (CLIMA[g.tipo.nome] ?? ((c: string) => c))(t.cor);
  // Fundo: o mesmo tecido do bilhete (degradê, poá e costura).
  const base = `<defs><pattern id="poa" width="34" height="34" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="3.2" fill="#FFFFFF" opacity="0.5"/><circle cx="25" cy="25" r="3.2" fill="#FFFFFF" opacity="0.5"/></pattern>
  <linearGradient id="ceu" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tom(t.cor, 0.78)}"/><stop offset="1" stop-color="${tom(t.cor, 0.55)}"/></linearGradient></defs>
  <rect width="${L}" height="${A}" rx="34" fill="url(#ceu)"/><rect width="${L}" height="${A}" rx="34" fill="url(#poa)"/>
  <rect x="10" y="10" width="${L - 20}" height="${A - 20}" rx="28" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-dasharray="9 7" opacity="0.8"/>`;

  const x0 = 28;
  const y0 = 30;
  const lt = L - 56;
  const at = A - 60;
  const corte = x0 + lt - 220; // o picote do canhoto
  const direita = x0 + lt;
  // Os dentes da borda do canhoto (o lado que se destaca) e os dois furos do picote.
  const dentes = Array.from({ length: 11 }, (_, k) => `<circle cx="${direita}" cy="${y0 + 22 + k * ((at - 44) / 10)}" r="7" fill="#000"/>`).join("");
  t.svg.push(
    `<defs><mask id="furos"><rect width="${L}" height="${A}" fill="#fff"/><circle cx="${corte}" cy="${y0}" r="17" fill="#000"/><circle cx="${corte}" cy="${y0 + at}" r="17" fill="#000"/>${dentes}</mask>
      <clipPath id="papel"><rect x="${x0}" y="${y0}" width="${lt}" height="${at}" rx="22"/></clipPath></defs>`,
    `<rect x="${x0 + 4}" y="${y0 + 8}" width="${lt}" height="${at}" rx="22" fill="${tom(t.cor, -0.4)}" opacity="0.16" mask="url(#furos)"/>`,
    `<g mask="url(#furos)"><rect x="${x0}" y="${y0}" width="${lt}" height="${at}" rx="22" fill="#FFFDFE"/>
      <g clip-path="url(#papel)"><rect x="${x0}" y="${y0}" width="${corte - x0}" height="56" fill="${faixa}"/>
      <rect x="${corte}" y="${y0}" width="${direita - corte}" height="${at}" fill="${tom(t.cor, 0.84)}"/>
      <rect x="${corte}" y="${y0}" width="${direita - corte}" height="${at}" fill="url(#poa)" opacity="0.6"/></g></g>`,
    `<path d="M${corte} ${y0 + 24} V${y0 + at - 24}" stroke="${tom(t.cor, 0.2)}" stroke-width="3" stroke-dasharray="6 7"/>`,
  );

  // A faixa: o tipo à esquerda, MIDARA e a data à direita.
  const tipoIc = await arte(g.tipo.emoji, 30);
  if (tipoIc) t.pecas.push({ input: tipoIc, left: x0 + 22, top: y0 + 13 });
  await escrever(t, `ENTRADA ・ ${g.tipo.nome.toUpperCase()}`, 19, "#FFFFFF", x0 + 60, y0 + 16, 320, 2);
  await escreverDireita(t, `MIDARA ・ ${g.data}`, 17, "#FFFFFF", corte - 26, y0 + 18, 300);

  // O lugar: ícone, nome grande, japonês e cidade.
  const yl = y0 + 74;
  t.svg.push(`<circle cx="${x0 + 62}" cy="${yl + 40}" r="40" fill="${tom(t.cor, 0.86)}"/>`, `<circle cx="${x0 + 62}" cy="${yl + 40}" r="40" fill="none" stroke="${tom(t.cor, 0.45)}" stroke-width="2.5" stroke-dasharray="6 5"/>`);
  const lugarIc = await arte(g.emoji, 56);
  if (lugarIc) t.pecas.push({ input: lugarIc, left: x0 + 34, top: yl + 12 });
  const tx = x0 + 118;
  const larg = corte - tx - 26;
  const nome = await linhaQueCabe(g.lugar, 34, larg, t.escuro);
  t.pecas.push({ input: nome.input, left: tx, top: yl + 2 });
  await escrever(t, `${g.jp} ・ ${g.cidade}`, 17, t.suave, tx + 2, yl + nome.h + 10, larg);

  // O que a entrada dá: caixinhas lado a lado.
  const ye = y0 + 176;
  const gap = 10;
  const n = Math.max(1, g.efeitos.length);
  const cl = Math.floor((corte - x0 - 52 - gap * (n - 1)) / n);
  for (const [k, e] of g.efeitos.entries()) {
    const cx = x0 + 26 + k * (cl + gap);
    t.svg.push(`<rect x="${cx}" y="${ye}" width="${cl}" height="70" rx="18" fill="${tom(t.cor, 0.88)}"/>`);
    const ic = await icone(e.emoji, 38);
    if (ic) t.pecas.push({ input: ic, left: cx + 12, top: ye + 16 });
    const v = await linhaQueCabe(e.valor, 26, cl - 70, t.escuro);
    t.pecas.push({ input: v.input, left: cx + 60, top: ye + 8 });
    await escrever(t, e.rotulo, 15, t.suave, cx + 61, ye + 8 + v.h + 2, cl - 70);
  }

  // Embaixo: quem entrou (retratos) e o preço.
  const yp = ye + 86;
  const raio = 20;
  for (const [k, p] of [...g.pessoas.entries()].reverse()) {
    const cx = x0 + 26 + raio + k * (raio * 1.45);
    t.svg.push(`<circle cx="${cx}" cy="${yp + raio}" r="${raio + 3}" fill="${k ? "#FFFFFF" : t.cor}"/>`);
    t.pecas.push({ input: await recorte(p.foto, "👤", t.cor, raio * 2, raio * 2, raio), left: Math.round(cx - raio), top: yp });
  }
  const px = x0 + 26 + raio * 2 + (g.pessoas.length - 1) * raio * 1.45 + 14;
  const quem = g.pessoas.length > 1 ? `${g.pessoas[0]!.nome} em dupla com ${g.pessoas[1]!.nome}` : g.pessoas[0]?.nome ?? "";
  const precoTxt = await texto(g.preco, 22, t.escuro);
  const precoX = corte - 26 - precoTxt.w;
  await escrever(t, quem, 18, t.escuro, px, yp - 1, precoX - px - 120);
  await escrever(t, g.nota ?? (g.pessoas.length > 1 ? "duas entradas" : "uma entrada"), 14, t.suave, px, yp + 23, precoX - px - 120);
  t.pecas.push({ input: precoTxt.input, left: precoX, top: yp - 2 });
  await escreverDireita(t, `pago ${g.pago}`, 14, t.suave, corte - 26, yp + 24, 200);

  // O canhoto: o lugar grande, ADMITE, número e código de barras.
  const sx = corte + (direita - corte) / 2 - 4;
  t.svg.push(`<circle cx="${sx}" cy="${y0 + 74}" r="54" fill="#FFFFFF" opacity="0.9"/>`);
  const grande = await arte(g.emoji, 82);
  if (grande) t.pecas.push({ input: grande, left: Math.round(sx - 41), top: y0 + 33 });
  const adm = await texto(`ADMITE ${g.pessoas.length || 1}`, 22, t.escuro, 2);
  t.pecas.push({ input: adm.input, left: Math.round(sx - adm.w / 2), top: y0 + 142 });
  const num = await texto(`Nº ${g.numero}`, 15, t.suave, 1);
  t.pecas.push({ input: num.input, left: Math.round(sx - num.w / 2), top: y0 + 174 });
  const barras = Array.from({ length: 24 }, (_, k) => {
    const w = [2, 4, 3, 2, 5, 2, 3][(k * 7 + g.numero.charCodeAt(k % g.numero.length)) % 7]!;
    return `<rect x="${sx - 72 + k * 6}" y="${y0 + 206}" width="${w}" height="58" fill="${t.escuro}" opacity="0.85"/>`;
  }).join("");
  t.svg.push(barras, sakura(sx + 66, y0 + 30, 13, 25, tom(t.cor, 0.3), "#FFFFFF"), brilho(sx - 66, y0 + 116, 8, t.cor, 0.8),
    sakura(x0 + lt - 250, y0 + 110, 12, 10, tom(t.cor, 0.55), "#FFFFFF", 0.8));

  const svg = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">${base}${t.svg.join("")}</svg>`;
  return sharp(Buffer.from(svg)).composite(t.pecas).webp({ quality: 90 }).toBuffer();
}
