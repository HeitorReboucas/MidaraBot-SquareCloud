// ⚔️ O CARTAZ DO DESAFIO (pedido do dono, 02/12/2026: telas do combate melhores). Deitado, 1200 (kit de painel-kit.ts): os dois
// lados lado a lado (🔴 coral, 🔵 azul-bebê), um retrato por pessoa com o nome e a marca do sim do "até a morte", o VS no meio e,
// quando é até a morte, a faixa escura embaixo. Recebe tudo pronto de luta-discord.ts.

import { brilho, tom } from "./banner.ts";
import { linhaQueCabe, porIcone, recorte } from "./celular-kit.ts";
import { PAD, UTIL, cabecalho, cartao, fechar, novaTela } from "./painel-kit.ts";

export interface LutadorNoCartaz { nome: string; foto: string | null; nivel: number; sim?: boolean }
export interface Cartaz {
  lugar: { emoji: string; nome: string };
  cidade: string;
  modo: string;
  lados: readonly [readonly LutadorNoCartaz[], readonly LutadorNoCartaz[]];
  maximo: number;
  morte: boolean;
}

export const CORES_DOS_LADOS = ["#E8737F", "#5E92D6"] as const;

export async function desenharDesafio(corNumero: number, c: Cartaz): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, "⚔️", "Desafio!", `${c.lugar.nome}, ${c.cidade}`, [{ emoji: c.modo.startsWith("Ass") ? "🐢" : "⚡", texto: c.modo }])) + 18;
  const A = 330;
  const meio = PAD + UTIL / 2;
  const l = UTIL / 2 - 70;
  for (const lado of [0, 1] as const) {
    const cor = CORES_DOS_LADOS[lado];
    const x = lado === 0 ? PAD : meio + 70;
    t.svg.push(cartao(t, x, y, l, A, 28, cor), `<rect x="${x + 2}" y="${y + 2}" width="${l - 4}" height="${A - 4}" rx="26" fill="${tom(cor, 0.86)}" opacity="0.7"/>`);
    const gente = c.lados[lado];
    const r = gente.length <= 1 ? 92 : gente.length === 2 ? 74 : 56;
    const passo = (l - 20) / Math.max(1, gente.length);
    for (const [k, p] of gente.entries()) {
      const cx = x + 10 + passo * (k + 0.5);
      const cy = y + 40 + r;
      t.svg.push(`<circle cx="${cx}" cy="${cy}" r="${r + 7}" fill="#FFFFFF"/><circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="${cor}"/>`);
      t.pecas.push({ input: await recorte(p.foto, "👤", cor, r * 2, r * 2, r), left: Math.round(cx - r), top: Math.round(cy - r) });
      const nm = await linhaQueCabe(p.nome.split(" ")[0]!, gente.length > 2 ? 18 : 22, passo - 10, tom(cor, -0.55));
      t.pecas.push({ input: nm.input, left: Math.round(cx - nm.w / 2), top: Math.round(cy + r + 14) });
      const nv = await linhaQueCabe(`nível ${p.nivel}${c.morte ? (p.sim ? " ・ disse sim" : " ・ falta o sim") : ""}`, 14, passo - 6, tom(cor, -0.35));
      t.pecas.push({ input: nv.input, left: Math.round(cx - nv.w / 2), top: Math.round(cy + r + 44) });
    }
    // Lugares livres do lado.
    const livres = c.maximo - gente.length;
    const lv = await linhaQueCabe(livres ? `${livres} ${livres === 1 ? "lugar livre" : "lugares livres"}` : "lado cheio", 15, l - 40, tom(cor, -0.4));
    t.pecas.push({ input: lv.input, left: Math.round(x + l / 2 - lv.w / 2), top: y + A - 32 });
  }
  // O VS.
  t.svg.push(`<circle cx="${meio}" cy="${y + A / 2}" r="56" fill="${c.morte ? "#3B2B33" : t.escuro}" stroke="#FFFFFF" stroke-width="6"/>`,
    brilho(meio + 48, y + A / 2 - 58, 10, "#FFFFFF"), brilho(meio - 52, y + A / 2 + 52, 7, "#FFFFFF"));
  const vs = await linhaQueCabe("VS", 44, 100, "#FFFFFF", 2);
  t.pecas.push({ input: vs.input, left: Math.round(meio - vs.w / 2), top: Math.round(y + A / 2 - vs.h / 2) });
  y += A + 16;
  if (c.morte) {
    t.svg.push(`<rect x="${PAD}" y="${y}" width="${UTIL}" height="62" rx="31" fill="#3B2B33"/>`);
    const m = await linhaQueCabe("ATÉ A MORTE  ・  quem cair vira lembrança na árvore da família", 21, UTIL - 120, "#FFFFFF", 1);
    const mx = Math.round(PAD + UTIL / 2 - (m.w + 44) / 2);
    await porIcone(t, "☠️", 34, mx, y + 14);
    t.pecas.push({ input: m.input, left: mx + 44, top: Math.round(y + 31 - m.h / 2) });
    y += 62 + 16;
  }
  return fechar(t, y + 12);
}
