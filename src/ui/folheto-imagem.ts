// 📰 FOLHETO: tela de "ver mais informações" em imagem (pedido do dono, 30/11/2026: "no geral fazer tela pra tudo que tu clicar pra
// ver mais informações na loja premium"). Deitada, 1200 de largura (painel-kit.ts): o cabeçalho e caixas coloridas em colunas,
// cada uma com título, linhas com ícone (e um destaque à direita, como o preço) e uma nota. Recebe tudo pronto (não lê sistema).

import { tom } from "./banner.ts";
import { paragrafo, semEmoji } from "./banner.ts";
import { escrever, escreverDireita, linhaQueCabe, porIcone } from "./celular-kit.ts";
import { PAD, UTIL, cabecalho, fechar, novaTela } from "./painel-kit.ts";

export interface LinhaDoFolheto {
  emoji?: string;
  texto: string;
  /** À direita, em negrito na cor da caixa (preço, chance...). */
  destaque?: string;
}
export interface CaixaDoFolheto {
  emoji: string;
  titulo: string;
  /** Ao lado do título, à direita ("💎 160"). */
  direita?: string;
  /** Cor da caixa (hex); sem ela, a cor da tela. */
  cor?: string;
  linhas: readonly LinhaDoFolheto[];
  /** Linha pequena no fim. */
  nota?: string;
  /** Quantas colunas ocupa (padrão 1). */
  largura?: number;
}
export interface Folheto {
  emoji: string;
  titulo: string;
  sub: string;
  chips?: readonly { emoji: string | null; texto: string }[];
  caixas: readonly CaixaDoFolheto[];
  colunas?: number;
}

const GAP = 18;
const DENTRO = 22;
const TOPO = 64;
const TAM = 17;

type Medido = { caixa: CaixaDoFolheto; x: number; l: number; linhas: { input: Buffer; h: number; d?: { input: Buffer; w: number; h: number } }[]; nota?: { input: Buffer; h: number }; a: number };

export async function desenharFolheto(corNumero: number, f: Folheto): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, f.emoji, f.titulo, f.sub, f.chips ?? [])) + 22;
  const colunas = f.colunas ?? 3;
  const col = (UTIL - GAP * (colunas - 1)) / colunas;

  // Mede cada caixa (os parágrafos já desenhados, para saber a altura) e arruma em fileiras.
  const fileiras: Medido[][] = [[]];
  let usadas = 0;
  for (const caixa of f.caixas) {
    const span = Math.min(colunas, Math.max(1, caixa.largura ?? 1));
    if (usadas + span > colunas) { fileiras.push([]); usadas = 0; }
    const l = Math.floor(col * span + GAP * (span - 1));
    const x = Math.round(PAD + usadas * (col + GAP));
    usadas += span;
    const cor = caixa.cor ?? t.cor;
    const linhas: Medido["linhas"] = [];
    for (const ln of caixa.linhas) {
      const d = ln.destaque ? await linhaQueCabe(ln.destaque, TAM + 1, Math.floor(l * 0.4), tom(cor, -0.45)) : undefined;
      const largura = Math.max(60, Math.floor(l - 2 * DENTRO - (ln.emoji ? 30 : 0) - (d ? d.w + 12 : 0)));
      const p = await paragrafo(semEmoji(ln.texto) || " ", TAM, t.escuro, largura);
      linhas.push({ input: p.input, h: Math.max(p.h, 24), ...(d ? { d: { input: d.input, w: d.w, h: d.h } } : {}) });
    }
    const nota = caixa.nota ? await paragrafo(semEmoji(caixa.nota) || " ", 14, t.suave, Math.floor(l - 2 * DENTRO)) : undefined;
    const a = TOPO + linhas.reduce((s, x) => s + x.h + 8, 0) + (nota ? nota.h + 8 : 0) + 14;
    fileiras[fileiras.length - 1]!.push({ caixa, x, l, linhas, ...(nota ? { nota: { input: nota.input, h: nota.h } } : {}), a });
  }

  for (const fileira of fileiras) {
    const alto = Math.max(...fileira.map((m) => m.a));
    for (const m of fileira) {
      const cor = m.caixa.cor ?? t.cor;
      const { x, l } = m;
      t.svg.push(`<rect x="${x}" y="${y + 5}" width="${l}" height="${alto}" rx="24" fill="${t.escuro}" opacity="0.10"/>`,
        `<rect x="${x}" y="${y}" width="${l}" height="${alto}" rx="24" fill="#FFFFFF" opacity="0.96"/>`,
        `<path d="M${x} ${y + 24} a24 24 0 0 1 24 -24 h${l - 48} a24 24 0 0 1 24 24 v26 h-${l} z" fill="${tom(cor, 0.78)}"/>`,
        `<rect x="${x}" y="${y}" width="${l}" height="${alto}" rx="24" fill="none" stroke="${tom(cor, 0.45)}" stroke-width="2"/>`);
      await porIcone(t, m.caixa.emoji, 34, x + 16, y + 8);
      const dir = m.caixa.direita ? await escreverDireita(t, m.caixa.direita, 20, tom(cor, -0.5), x + l - 18, y + 14, Math.floor(l * 0.45)) : null;
      await escrever(t, m.caixa.titulo, 22, tom(cor, -0.55), x + 58, y + 13, Math.floor(l - 76 - (dir ? dir.w + 12 : 0)));
      let ly = y + TOPO;
      for (const [k, ln] of m.linhas.entries()) {
        const fonte = m.caixa.linhas[k]!;
        let tx = x + DENTRO;
        if (fonte.emoji) {
          await porIcone(t, fonte.emoji, 22, tx, ly + 1);
          tx += 30;
        }
        t.pecas.push({ input: ln.input, left: Math.round(tx), top: Math.round(ly) });
        if (ln.d) t.pecas.push({ input: ln.d.input, left: Math.round(x + l - DENTRO - ln.d.w), top: Math.round(ly) });
        ly += ln.h + 8;
      }
      if (m.nota) t.pecas.push({ input: m.nota.input, left: Math.round(x + DENTRO), top: Math.round(ly + 2) });
    }
    y += alto + GAP + 4;
  }
  return fechar(t, y + 14);
}
