// 🃏 GRADE DE CARTAS em imagem (pedido do dono, 02/12/2026: "as interfaces e botões do combate estão abaixo do esperado").
// Uma tela deitada (1200, kit de painel-kit.ts) com o cabeçalho e cartões em colunas: ícone, título, linha de baixo, uma faixa
// colorida em cima (grau, tier, QUEBRADA), linhas com ícone, pílulas (PA, mana, alcance) e uma barra (prática, durabilidade).
// Serve ao 🗡️ Equipamento, ao 📖 Grimório, às 🥋 Artes marciais e às escolas do 🔮 Aprender magia. Recebe tudo pronto.

import { brilho, tom } from "./banner.ts";
import { escrever, escreverDireita, linhaQueCabe, porIcone } from "./celular-kit.ts";
import { PAD, UTIL, VERDE, barraSvg, cabecalho, cartao, fechar, larguraDaPilula, novaTela, pilula, separarEmoji } from "./painel-kit.ts";

export interface CartaNaGrade {
  emoji: string;
  titulo: string;
  sub?: string;
  /** Faixa colorida em cima ("DOMINADA", "♛ LUXO", "QUEBRADA"). */
  faixa?: { texto: string; cor: string };
  /** Linhas de texto; a que começa com emoji ganha o ícone. */
  linhas?: readonly string[];
  /** Pílulas embaixo ("⚡ 2 PA"). */
  pilulas?: readonly string[];
  barra?: { rotulo: string; valor: string; fracao: number; cor?: string };
  /** Espaço vazio (tracejado, cinza). */
  apagada?: boolean;
  /** Borda na cor (a carta "em uso"). */
  destaque?: boolean;
}
export interface GradeDeCartas {
  emoji: string;
  titulo: string;
  sub: string;
  chips?: readonly { emoji: string | null; texto: string }[];
  colunas?: 2 | 3 | 4;
  cartas: readonly CartaNaGrade[];
  /** Sem cartas: a frase do meio. */
  vazio?: string;
  /** Linhas embaixo (com ícone quando começam com emoji). */
  rodape?: readonly string[];
}

const GAP = 16;
const LINHA = 27;

export async function desenharCartas(corNumero: number, g: GradeDeCartas): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, g.emoji, g.titulo, g.sub, g.chips ?? [])) + 18;
  const cols = g.colunas ?? 3;
  const l = (UTIL - GAP * (cols - 1)) / cols;

  if (!g.cartas.length) {
    t.svg.push(cartao(t, PAD, y, UTIL, 170, 26), brilho(PAD + UTIL - 60, y + 40, 9, t.cor));
    await porIcone(t, g.emoji, 64, PAD + UTIL / 2 - 32, y + 22, true);
    const v = await linhaQueCabe(g.vazio ?? "Nada aqui ainda.", 20, UTIL - 80, t.suave);
    t.pecas.push({ input: v.input, left: Math.round(PAD + UTIL / 2 - v.w / 2), top: y + 104 });
    y += 170 + 16;
  }

  // Todas da mesma altura (a fileira fica alinhada): a maior pede.
  const temFaixa = g.cartas.some((c) => c.faixa);
  const alturaDe = (c: CartaNaGrade) => (temFaixa ? 40 : 0) + 92 + (c.linhas?.length ?? 0) * LINHA + (c.pilulas?.length ? 46 : 0) + (c.barra ? 44 : 0) + 8;
  const A = Math.max(0, ...g.cartas.map(alturaDe));
  for (let n = 0; n < g.cartas.length; n++) {
    const c = g.cartas[n]!;
    const x = PAD + (n % cols) * (l + GAP);
    const cy = y + Math.floor(n / cols) * (A + GAP);
    if (c.apagada) {
      t.svg.push(`<rect x="${x + 2}" y="${cy + 2}" width="${l - 4}" height="${A - 4}" rx="24" fill="#FFFFFF" opacity="0.55" stroke="${tom(t.cor, -0.1)}" stroke-width="3" stroke-dasharray="11 9"/>`);
    } else {
      t.svg.push(cartao(t, x, cy, l, A, 24, c.destaque ? t.cor : c.faixa?.cor));
    }
    let yy = cy + 14;
    if (temFaixa && c.faixa && !c.apagada) {
      t.svg.push(`<path d="M${x + 2} ${cy + 38} V${cy + 24} Q${x + 2} ${cy + 2} ${x + 24} ${cy + 2} H${x + l - 24} Q${x + l - 2} ${cy + 2} ${x + l - 2} ${cy + 24} V${cy + 38} Z" fill="${c.faixa.cor}"/>`);
      const f = await linhaQueCabe(c.faixa.texto.toUpperCase(), 16, l - 40, "#FFFFFF", 2);
      t.pecas.push({ input: f.input, left: Math.round(x + l / 2 - f.w / 2), top: Math.round(cy + 20 - f.h / 2) });
    }
    if (temFaixa) yy += 40;
    // Ícone num círculo, título e a linha de baixo.
    t.svg.push(`<circle cx="${x + 50}" cy="${yy + 34}" r="34" fill="${c.apagada ? "#F1ECEF" : tom(c.faixa?.cor ?? t.cor, 0.82)}"/>`);
    await porIcone(t, c.emoji, 46, x + 27, yy + 11, !!c.apagada);
    await escrever(t, c.titulo, 22, c.apagada ? "#A898A2" : t.escuro, x + 96, yy + 8, l - 110);
    if (c.sub) await escrever(t, c.sub, 15, t.suave, x + 97, yy + 40, l - 112);
    yy += 84;
    for (const s of c.linhas ?? []) {
      const { emoji, resto } = separarEmoji(s);
      if (emoji) await porIcone(t, emoji, 20, x + 20, yy + 2, !!c.apagada);
      await escrever(t, emoji ? resto : s, 16, c.apagada ? "#A898A2" : t.escuro, x + (emoji ? 48 : 22), yy + 1, l - (emoji ? 66 : 40));
      yy += LINHA;
    }
    if (c.pilulas?.length) {
      let px = x + 18;
      for (const p of c.pilulas) {
        const { emoji, resto } = separarEmoji(p);
        const lp = await larguraDaPilula(emoji, resto, 15, 32);
        if (px + lp > x + l - 14) break;
        await pilula(t, emoji, resto, px, yy + 6, { tam: 15, altura: 32 });
        px += lp + 6;
      }
      yy += 46;
    }
    if (c.barra) {
      await escrever(t, c.barra.rotulo, 14, t.suave, x + 20, yy + 2, l / 2);
      await escreverDireita(t, c.barra.valor, 14, t.suave, x + l - 20, yy + 2, l / 2);
      t.svg.push(barraSvg(x + 20, yy + 24, l - 40, 11, c.barra.fracao, c.barra.cor ?? VERDE, tom(t.cor, 0.84)));
    }
  }
  if (g.cartas.length) y += Math.ceil(g.cartas.length / cols) * (A + GAP);

  for (const s of g.rodape ?? []) {
    const { emoji, resto } = separarEmoji(s);
    if (emoji) await porIcone(t, emoji, 26, PAD + 8, y);
    await escrever(t, emoji ? resto : s, 17, t.escuro, PAD + (emoji ? 44 : 10), y + 3, UTIL - 50);
    y += 34;
  }
  return fechar(t, y + 18);
}
