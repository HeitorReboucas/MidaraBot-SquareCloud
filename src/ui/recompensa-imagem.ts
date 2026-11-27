// 🎁 RECOMPENSA em imagem (pedido do dono, 27/11/2026): o 🎁 Resgatar de uma missão (tela 📅 Hoje) mostra um BAÚ abrindo,
// com a luz saindo, e o que veio dentro em cartões: ✨ XP, 💴 Mi-Yens e 💎 Onyra (os valores do resgate de verdade).
// Faixa deitada de 1200, no papel quadriculado do kit (painel-kit.ts), para ir EM CIMA da imagem do Hoje.
// Só desenha: os números chegam prontos de src/sistemas/hoje.ts.

import { brilho, caber, coracao, sakura, sorteador, texto, tom } from "./banner.ts";
import { escrever, icone, linhaQueCabe, porIcone, type Tela } from "./celular-kit.ts";
import { LARGURA, PAD, cartao, fechar, larguraDaPilula, novaTela, pilula } from "./painel-kit.ts";

export interface PremioNaTela {
  emoji: string;
  /** "+50", "+M¥ 100". */
  valor: string;
  /** "XP", "Mi-Yens na conta", "Onyra". */
  rotulo: string;
}
export interface Recompensa {
  /** "Missão do dia cumprida!" */
  titulo: string;
  missao: { emoji: string; texto: string };
  premios: readonly PremioNaTela[];
  /** Subiu de nível com o XP: o nível novo. */
  nivel?: number;
  /** Linha pequena embaixo da missão ("a reserva do MiBank estava vazia: sem Mi-Yens desta vez"). */
  nota?: string;
}

export const ALTURA_DA_RECOMPENSA = 340;
const OURO = "#F2C14E";
const OURO_ESCURO = "#B9852A";

/** A tampa do baú aberta, vista por dentro (vai ATRÁS da luz). */
function tampa(t: Tela, cx: number, base: number): string {
  const l = 210;
  const x = cx - l / 2;
  const y = base - 112;
  const linha = tom(t.cor, -0.6);
  return [
    // Sombra no chão.
    `<ellipse cx="${cx}" cy="${base + 8}" rx="${l * 0.62}" ry="16" fill="${tom(t.cor, -0.5)}" opacity="0.16"/>`,
    // O lado de dentro da tampa, inclinada para trás (mais estreita em cima: perspectiva), com o aro de ouro.
    `<path d="M${x + 2} ${y - 6} L${x + 26} ${y - 92} Q${cx} ${y - 104} ${x + l - 26} ${y - 92} L${x + l - 2} ${y - 6} Z" fill="${tom(t.cor, -0.45)}" stroke="${linha}" stroke-width="4" stroke-linejoin="round"/>`,
    `<path d="M${x + 22} ${y - 14} L${x + 40} ${y - 80} Q${cx} ${y - 90} ${x + l - 40} ${y - 80} L${x + l - 22} ${y - 14} Z" fill="${tom(t.cor, -0.3)}"/>`,
    `<path d="M${x + 26} ${y - 92} Q${cx} ${y - 104} ${x + l - 26} ${y - 92}" fill="none" stroke="${OURO}" stroke-width="9" stroke-linecap="round"/>`,
    `<rect x="${x + 36}" y="${y - 84}" width="14" height="76" fill="${OURO}" opacity="0.9" transform="skewX(-12)" transform-origin="${x + 43} ${y - 46}"/>`,
    `<rect x="${x + l - 50}" y="${y - 84}" width="14" height="76" fill="${OURO}" opacity="0.9" transform="skewX(12)" transform-origin="${x + l - 43} ${y - 46}"/>`,
  ].join("");
}

/** O corpo do baú com a boca acesa (vai NA FRENTE da luz), com a base em (cx, base). */
function bau(t: Tela, cx: number, base: number): string {
  const l = 210;
  const a = 112;
  const x = cx - l / 2;
  const y = base - a;
  const corpo = t.cor;
  const linha = tom(t.cor, -0.6);
  return [
    // A boca do baú com a luz.
    `<ellipse cx="${cx}" cy="${y}" rx="${l / 2 - 2}" ry="22" fill="#FFF6C9" stroke="${linha}" stroke-width="4"/>`,
    `<ellipse cx="${cx}" cy="${y - 2}" rx="${l / 2 - 28}" ry="12" fill="#FFFFFF"/>`,
    // O corpo, as faixas e a fechadura.
    `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="18" fill="${corpo}" stroke="${linha}" stroke-width="4"/>`,
    `<rect x="${x + 4}" y="${y + 38}" width="${l - 8}" height="14" fill="${OURO}"/>`,
    `<rect x="${x + 28}" y="${y + 2}" width="18" height="${a - 4}" fill="${OURO}"/><rect x="${x + l - 46}" y="${y + 2}" width="18" height="${a - 4}" fill="${OURO}"/>`,
    `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="18" fill="none" stroke="${linha}" stroke-width="4"/>`,
    `<rect x="${cx - 20}" y="${y + 26}" width="40" height="44" rx="10" fill="${OURO}" stroke="${OURO_ESCURO}" stroke-width="3"/>`,
    coracao(cx, y + 48, 22, 0, tom(t.cor, -0.2)),
    `<rect x="${x + 14}" y="${y + 12}" width="${l - 28}" height="8" rx="4" fill="#FFFFFF" opacity="0.35"/>`,
  ].join("");
}

export async function desenharRecompensa(corNumero: number, r: Recompensa): Promise<Buffer> {
  const t = novaTela(corNumero);
  const A = ALTURA_DA_RECOMPENSA;
  const sorte = sorteador(r.missao.texto);
  const cx = PAD + 200;
  const base = A - 52;
  const boca = base - 112;

  // A luz: raios saindo do baú e um halo (a tampa fica atrás dela).
  t.svg.push(`<defs><radialGradient id="halo" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFF3B0" stop-opacity="0.95"/><stop offset="1" stop-color="#FFF3B0" stop-opacity="0"/></radialGradient></defs>`);
  t.svg.push(`<rect x="${PAD - 8}" y="20" width="400" height="${A - 40}" rx="30" fill="#FFFFFF" opacity="0.55"/>`);
  t.svg.push(tampa(t, cx, base));
  for (let k = 0; k < 11; k++) {
    const ang = (-160 + k * 14) * (Math.PI / 180);
    const ang2 = ang + 0.09;
    const R = 230;
    t.svg.push(`<path d="M${cx} ${boca} L${cx + Math.cos(ang) * R} ${boca + Math.sin(ang) * R} L${cx + Math.cos(ang2) * R} ${boca + Math.sin(ang2) * R} Z" fill="#FFE9A0" opacity="${k % 2 ? 0.35 : 0.6}"/>`);
  }
  t.svg.push(`<circle cx="${cx}" cy="${boca - 10}" r="120" fill="url(#halo)"/>`);
  t.svg.push(bau(t, cx, base));
  // Brilhos, corações e moedinhas pulando para fora.
  for (let n = 0; n < 9; n++) {
    const ang = (-150 + sorte() * 120) * (Math.PI / 180);
    const d = 70 + sorte() * 70;
    const x = cx + Math.cos(ang) * d;
    const y = boca - 10 + Math.sin(ang) * d;
    t.svg.push(n % 3 === 0 ? brilho(x, y, 7 + sorte() * 6, "#FFFFFF") : n % 3 === 1 ? `<circle cx="${x}" cy="${y}" r="7" fill="${OURO}" stroke="${OURO_ESCURO}" stroke-width="2"/>` : coracao(x, y, 16, Math.round(sorte() * 40 - 20), t.cor));
  }
  // Os ícones dos prêmios saindo do baú, em leque.
  const leque = r.premios.slice(0, 3);
  for (const [k, p] of leque.entries()) {
    const ang = (-90 + (k - (leque.length - 1) / 2) * 42) * (Math.PI / 180);
    const x = cx + Math.cos(ang) * 92;
    const y = boca - 8 + Math.sin(ang) * 92;
    await porIcone(t, p.emoji, 56, x - 28, y - 28);
  }

  // À direita: o título, a missão e os cartões dos prêmios.
  const xr = PAD + 420;
  const lr = LARGURA - PAD - xr;
  await escrever(t, r.titulo, 36, t.escuro, xr, 34, lr - 10);
  // Nível novo: pílula dourada embaixo dos cartões, à direita (a nota fica à esquerda).
  if (r.nivel) {
    const s = `Subiu para o nível ${r.nivel}!`;
    const lp = await larguraDaPilula("🌟", s, 18, 36);
    await pilula(t, "🌟", s, LARGURA - PAD - lp - 4, 140 + 126 + 10, { tam: 18, altura: 36, fundo: "#FFF1C2", cor: "#7A5A1E" });
  }
  await porIcone(t, r.missao.emoji, 28, xr, 88);
  await escrever(t, r.missao.texto, 21, t.suave, xr + 36, 90, lr - 40);
  const yc = 140;
  const gap = 16;
  const n = Math.max(1, r.premios.length);
  const cl = Math.floor((lr - gap * (n - 1)) / n);
  const ca = 126;
  for (const [k, p] of r.premios.entries()) {
    const x = xr + k * (cl + gap);
    t.svg.push(cartao(t, x, yc, cl, ca, 26, tom(t.cor, 0.55)));
    t.svg.push(`<circle cx="${x + 50}" cy="${yc + ca / 2}" r="36" fill="${tom(t.cor, 0.86)}"/>`);
    const ic = await icone(p.emoji, 52);
    if (ic) t.pecas.push({ input: ic, left: x + 24, top: Math.round(yc + ca / 2 - 26) });
    const v = await caber(p.valor, 32, cl - 112, t.escuro);
    t.pecas.push({ input: v.input, left: x + 96, top: Math.round(yc + ca / 2 - v.h + 4) });
    await escrever(t, p.rotulo, 17, t.suave, x + 97, Math.round(yc + ca / 2 + 8), cl - 112);
  }
  if (r.nota) {
    const nt = await linhaQueCabe(r.nota, 15, lr - (r.nivel ? 280 : 0), t.suave);
    t.pecas.push({ input: nt.input, left: xr + 2, top: yc + ca + 19 });
  }
  t.svg.push(sakura(LARGURA - 60, 44, 16, 15, tom(t.cor, 0.4), "#FFFFFF", 0.8), brilho(LARGURA - 96, 72, 7, tom(t.cor, 0.3)));
  return fechar(t, A);
}
