// O que o /dar (presente) e o /trocar (mesa de troca) têm em comum: a LISTA do que alguém oferece.
// Item e Mi-Yens entram numa lista (o mesmo item junta), nunca mais do que a mochila tem, e saem dela.
// Puro: não grava nada (quem chama grava e confere de novo na hora de passar de mão).
// As duas telas são imagem (27/11/2026): `coisasNaImagem` prepara a lista para o desenho.

import { itemPorId } from "../data/itens.ts";
import type { OpcaoMenu } from "../ui/container.ts";
import type { CoisaNaCaixa } from "../ui/presente-imagem.ts";
import {
  EMOJI_DINHEIRO, MOEDA, acharItem, dinheiroDe, ienes, mochilaDe,
  type Coisa, type Mochila,
} from "./mochila.ts";

/** Valor de menu que quer dizer "Mi-Yens" (nenhum item pode ter esse nome: tem ¥). */
export const VALOR_DINHEIRO = "¥dinheiro";
/** Coisas diferentes numa oferta (cabe com folga no container e no menu). */
export const MAX_NA_LISTA = 10;

const normal = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Chave da coisa na lista: o nome do item (sem caixa nem acento) ou VALOR_DINHEIRO. */
export const chaveDe = (c: Coisa) => (c.tipo === "dinheiro" ? VALOR_DINHEIRO : normal(c.nome));
const quantoDe = (c: Coisa) => (c.tipo === "dinheiro" ? c.valor : c.qtd);

/** Quanto daquele valor (item ou VALOR_DINHEIRO) já está na lista. */
export function naLista(listaAtual: readonly Coisa[], valor: string): number {
  const chave = valor === VALOR_DINHEIRO ? VALOR_DINHEIRO : normal(valor);
  return listaAtual.filter((c) => chaveDe(c) === chave).reduce((s, c) => s + quantoDe(c), 0);
}

/** Quanto ainda dá para pôr: o que a mochila tem menos o que já está na lista. */
export function disponivel(m: Mochila, listaAtual: readonly Coisa[], valor: string): number {
  const tem = valor === VALOR_DINHEIRO ? dinheiroDe(m) : (acharItem(m, valor)?.qtd ?? 0);
  return Math.max(0, tem - naLista(listaAtual, valor));
}

export type Ajuste = { ok: true; lista: Coisa[] } | { ok: false; erro: string };

/** Põe `qtd` de um valor (item ou VALOR_DINHEIRO) na lista, juntando com o que já tem. */
export function porNaLista(m: Mochila, listaAtual: readonly Coisa[], valor: string, qtd: number): Ajuste {
  if (!Number.isInteger(qtd) || qtd < 1) return { ok: false, erro: "A quantidade precisa ser um número inteiro a partir de 1." };
  const livre = disponivel(m, listaAtual, valor);
  if (qtd > livre) return { ok: false, erro: livre ? `Só dá para pôr mais **${livre}**.` : "Não tem mais disso na mochila." };
  const item = valor === VALOR_DINHEIRO ? null : acharItem(m, valor);
  if (valor !== VALOR_DINHEIRO && !item) return { ok: false, erro: "Isso não está na mochila." };
  const nova: Coisa = item ? { tipo: "item", nome: item.nome, qtd } : { tipo: "dinheiro", valor: qtd };
  const chave = chaveDe(nova);
  const existe = listaAtual.some((c) => chaveDe(c) === chave);
  if (!existe && listaAtual.length >= MAX_NA_LISTA) return { ok: false, erro: `Cabem até **${MAX_NA_LISTA}** coisas diferentes.` };
  const somada = listaAtual.map((c): Coisa => {
    if (chaveDe(c) !== chave) return c;
    return c.tipo === "dinheiro" ? { ...c, valor: c.valor + qtd } : { ...c, qtd: c.qtd + qtd };
  });
  return { ok: true, lista: existe ? somada : [...listaAtual, nova] };
}

/** Tira um valor inteiro da lista. */
export function tirarDaLista(listaAtual: readonly Coisa[], valor: string): Coisa[] {
  const chave = valor === VALOR_DINHEIRO ? VALOR_DINHEIRO : normal(valor);
  return listaAtual.filter((c) => chaveDe(c) !== chave);
}

/** Menu "pôr": o que ainda dá para oferecer, com quanto tem livre. shortcut: até 25 (limite do menu); paginar se a mochila passar disso. */
export function opcoesParaPor(m: Mochila, listaAtual: readonly Coisa[]): OpcaoMenu[] {
  const opcoes: OpcaoMenu[] = [];
  const livreDinheiro = disponivel(m, listaAtual, VALOR_DINHEIRO);
  if (livreDinheiro > 0) opcoes.push({ valor: VALOR_DINHEIRO, rotulo: `${MOEDA} (livre: ${ienes(livreDinheiro)})`, emoji: EMOJI_DINHEIRO });
  for (const x of [...m.itens].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))) {
    const livre = disponivel(m, listaAtual, x.nome);
    if (livre > 0) opcoes.push({ valor: x.nome, rotulo: `${x.nome} (livre: ${livre})`.slice(0, 100), emoji: x.emoji });
  }
  return opcoes.slice(0, 25);
}

/** Menu "tirar": o que está na lista. */
export function opcoesParaTirar(dono: string, listaAtual: readonly Coisa[]): OpcaoMenu[] {
  const m = mochilaDe(dono);
  return listaAtual.map((c) => c.tipo === "dinheiro"
    ? { valor: VALOR_DINHEIRO, rotulo: `${MOEDA}: ${ienes(c.valor)}`, emoji: EMOJI_DINHEIRO }
    : { valor: c.nome, rotulo: `${c.nome} × ${c.qtd}`.slice(0, 100), emoji: acharItem(m, c.nome)?.emoji ?? "📦" });
}

/**
 * A lista para as IMAGENS do presente e da mesa (src/ui/presente-imagem.ts, mesa-imagem.ts): os itens com a arte, a
 * raridade e a afinidade (do catálogo, pela mochila do dono) e os Mi-Yens à parte (vão no envelope).
 */
export function coisasNaImagem(dono: string, listaAtual: readonly Coisa[]): { itens: CoisaNaCaixa[]; dinheiro: number } {
  const m = mochilaDe(dono);
  const itens: CoisaNaCaixa[] = [];
  let dinheiro = 0;
  for (const c of listaAtual) {
    if (c.tipo === "dinheiro") {
      dinheiro += c.valor;
      continue;
    }
    const x = acharItem(m, c.nome);
    const cat = itemPorId(x?.id);
    itens.push({ emoji: x?.emoji ?? "📦", nome: c.nome, qtd: c.qtd, raridade: cat?.raridade ?? "antigo", ...(cat?.afinidade ? { afinidade: cat.afinidade } : {}) });
  }
  return { itens, dinheiro };
}
