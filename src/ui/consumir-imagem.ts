// 🍙 CONSUMIR um item da mochila em imagem (pedido do dono, 27/11/2026: as telas de texto viram imagem, deitadas como a do
// /perfil). Os dados chegam prontos de src/sistemas/mochila.ts (este arquivo não lê sistema nenhum):
//   - o cabeçalho (o item, o que sobrou na mochila);
//   - as barras do corpo ANTES (à esquerda) e DEPOIS (à direita), com o item no meio e a seta; a barra que mudou ganha o
//     pedaço novo em destaque e a diferença numa pílula; a que não mudou fica apagadinha;
//   - os efeitos embaixo (buff de XP ou de minigame com o prazo, Sem Cansaço, Doença curada, debuff que saiu ou que ficou).

import { brilho, sakura, tom } from "./banner.ts";
import { escrever, escreverDireita, linhaQueCabe, porIcone, type Tela } from "./celular-kit.ts";
import { RARIDADE, type RaridadeNaGrade } from "./mochila-imagem.ts";
import { LARGURA, PAD, UTIL, VERDE, VERMELHO, barraSvg, cabecalho, cartao, fechar, larguraDaPilula, novaTela, pilula, tituloDaSecao } from "./painel-kit.ts";

export type ChaveDaBarra = "vida" | "fome" | "sede" | "energia" | "higiene";

export interface BarraDoCorpo {
  chave: ChaveDaBarra;
  emoji: string;
  nome: string;
  antes: number;
  depois: number;
  /** 100, ou a vida máxima. */
  max: number;
}

export interface EfeitoDoConsumo {
  emoji: string;
  titulo: string;
  sub: string;
  /** false: algo que continua (debuff que ficou, efeito mais forte que já estava valendo). */
  bom: boolean;
}

export interface Consumo {
  item: { emoji: string; nome: string; raridade: RaridadeNaGrade };
  titulo: string;
  sub: string;
  chips: readonly { emoji: string | null; texto: string }[];
  barras: readonly BarraDoCorpo[];
  efeitos: readonly EfeitoDoConsumo[];
}

/** A cor de cada barra (a mesma ideia do /perfil: vida vermelha, fome laranja, sede azul...). */
export const COR_DA_BARRA: Record<ChaveDaBarra, string> = {
  vida: "#E2557A", fome: "#E89A3A", sede: "#4F9FE0", energia: "#E3BE2E", higiene: "#4DB8A8",
};

const MAX_EFEITOS = 4;
const ALTURA_DA_LINHA = 62;

const num = (n: number) => Math.floor(n).toLocaleString("pt-BR");

/** Uma coluna de barras (antes ou depois). */
async function coluna(t: Tela, barras: readonly BarraDoCorpo[], lado: "antes" | "depois", x: number, y: number, l: number): Promise<void> {
  for (const [k, b] of barras.entries()) {
    const yl = y + k * ALTURA_DA_LINHA;
    const mudou = Math.floor(b.depois) !== Math.floor(b.antes);
    const v = lado === "antes" ? b.antes : b.depois;
    const cor = COR_DA_BARRA[b.chave];
    const apagada = lado === "depois" && !mudou;
    await porIcone(t, b.emoji, 30, x, yl + 2);
    await escrever(t, b.nome, 19, apagada ? "#9C8F97" : t.escuro, x + 40, yl + 4, 150);
    const valor = b.max !== 100 ? `${num(v)}/${num(b.max)}` : num(v);
    const vw = await escreverDireita(t, valor, 20, apagada ? "#9C8F97" : t.escuro, x + l, yl + 3, 120);
    if (lado === "depois" && mudou) {
      const d = Math.floor(b.depois) - Math.floor(b.antes);
      const s = d > 0 ? `+${num(d)}` : `−${num(-d)}`;
      const lp = await larguraDaPilula(null, s, 15, 26);
      await pilula(t, null, s, x + l - vw.w - lp - 10, yl + 2, { tam: 15, altura: 26, fundo: d > 0 ? "#DDF3E4" : "#F8D9DF", cor: d > 0 ? VERDE : VERMELHO });
    }
    const yb = yl + 38;
    const fundo = tom(cor, 0.82);
    if (lado === "depois" && mudou && b.depois > b.antes) {
      // O que já tinha na cor da barra e o que entrou agora mais claro, com brilho na ponta.
      t.svg.push(barraSvg(x, yb, l, 14, b.depois / b.max, tom(cor, 0.35), fundo), barraSvg(x, yb, l, 14, b.antes / b.max, cor, "none"));
      if (b.depois / b.max > 0.03) t.svg.push(brilho(x + Math.min(l, (l * b.depois) / b.max) - 2, yb + 7, 8, "#FFFFFF", 0.95));
    } else {
      t.svg.push(barraSvg(x, yb, l, 14, v / b.max, apagada ? tom(cor, 0.4) : cor, fundo));
    }
  }
}

export async function desenharConsumo(corNumero: number, c: Consumo): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, c.item.emoji, c.titulo, c.sub, c.chips)) + 22;

  // ---- Antes | o item | Depois ----
  const meio = 210;
  const lc = (UTIL - meio - 2 * 18) / 2;
  const ac = 70 + c.barras.length * ALTURA_DA_LINHA + 6;
  const xa = PAD;
  const xd = PAD + UTIL - lc;
  t.svg.push(cartao(t, xa, y, lc, ac, 26), cartao(t, xd, y, lc, ac, 26, tom(t.cor, 0.3)));
  await tituloDaSecao(t, "⏳", "Antes", xa + 24, y + 18, lc - 80);
  await tituloDaSecao(t, "✨", "Depois", xd + 24, y + 18, lc - 80);
  await coluna(t, c.barras, "antes", xa + 26, y + 72, lc - 52);
  await coluna(t, c.barras, "depois", xd + 26, y + 72, lc - 52);
  // O item no meio, num disco da raridade, com a seta embaixo.
  const r = RARIDADE[c.item.raridade];
  const cx = LARGURA / 2;
  const cy = y + ac / 2 - 26;
  const raio = 84;
  t.svg.push(
    `<circle cx="${cx}" cy="${cy + 5}" r="${raio}" fill="${t.escuro}" opacity="0.10"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${raio}" fill="${r.fundo}" stroke="${r.borda}" stroke-width="5"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${raio - 12}" fill="none" stroke="${r.borda}" stroke-width="2" stroke-dasharray="6 6" opacity="0.7"/>`,
    brilho(cx - raio + 8, cy - raio + 18, 10, r.borda), brilho(cx + raio - 6, cy + raio - 30, 7, r.borda, 0.8),
    sakura(cx + raio - 14, cy - raio + 12, 13, 15, tom(t.cor, 0.3), "#FFFFFF", 0.9),
  );
  const lado = 112;
  await porIcone(t, c.item.emoji, lado, cx - lado / 2, cy - lado / 2);
  const ys = cy + raio + 26;
  t.svg.push(
    `<path d="M${cx - 70} ${ys} H${cx + 46}" stroke="${t.cor}" stroke-width="10" stroke-linecap="round"/>`,
    `<path d="M${cx + 34} ${ys - 22} L${cx + 72} ${ys} L${cx + 34} ${ys + 22} Z" fill="${t.cor}" stroke="${t.cor}" stroke-width="6" stroke-linejoin="round"/>`,
  );
  const nome = await linhaQueCabe(c.item.nome, 20, meio, t.escuro);
  t.pecas.push({ input: nome.input, left: Math.round(cx - nome.w / 2), top: Math.round(ys + 36) });
  y += ac + 20;

  // ---- Os efeitos ----
  const efeitos = c.efeitos.slice(0, MAX_EFEITOS);
  if (efeitos.length) {
    const gap = 16;
    const l = (UTIL - gap * (efeitos.length - 1)) / efeitos.length;
    const a = 84;
    for (const [k, e] of efeitos.entries()) {
      const x = PAD + k * (l + gap);
      t.svg.push(cartao(t, x, y, l, a, 22, e.bom ? tom(VERDE, 0.45) : tom(VERMELHO, 0.5)));
      await porIcone(t, e.emoji, 44, x + 18, y + a / 2 - 22);
      await escrever(t, e.titulo, 20, e.bom ? t.escuro : VERMELHO, x + 74, e.sub.trim() ? y + 14 : y + a / 2 - 13, l - 92);
      if (e.sub.trim()) await escrever(t, e.sub, 16, t.suave, x + 75, y + 48, l - 92);
    }
    y += a + 20;
  }
  return fechar(t, y + 12);
}
