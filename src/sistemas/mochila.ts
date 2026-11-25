// Mochila do personagem (25/11/2026, pedido do dono): os itens que ele carrega.
// Por enquanto só a EQUIPE dá e tira (/admin mochila); o membro vê pelo botão 🎒 do /perfil.
// Quando vier a loja/economia, ela grava nesta mesma coleção.

import { colecao } from "../data/banco.ts";
import { aviso, cartao, divisoria, rodape, texto, type Payload } from "../ui/container.ts";
import { kaomoji, ornar } from "../ui/enfeites.ts";
import type { Ficha } from "./ficha/regras.ts";

export interface Item {
  nome: string;
  emoji: string;
  qtd: number;
}

/** Coleção "mochilas", id = id do usuário (a mesma pessoa da ficha). */
export interface Mochila {
  itens: Item[];
}

export const MOCHILAS = colecao<Mochila>("mochilas");

export const EMOJI_PADRAO = "📦";
/** Tipos de item diferentes por mochila (a lista cabe num container com folga). */
export const MAX_TIPOS = 40;
export const MAX_QTD = 9999;
export const NOME_MAX = 40;

const normal = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, " ");

/** Item com esse nome (sem caixa nem acento). */
export const acharItem = (m: Mochila, nome: string) => m.itens.find((x) => normal(x.nome) === normal(nome));

export type Resultado = { ok: true; mochila: Mochila; item: Item } | { ok: false; erro: string };

/** Põe `qtd` do item (junta com o que já tem o mesmo nome). Não muda a mochila recebida. */
export function adicionar(m: Mochila, nomeBruto: string, qtd: number, emoji?: string | null): Resultado {
  const nome = nomeBruto.trim().replace(/\s+/g, " ");
  if (nome.length < 1 || nome.length > NOME_MAX) return { ok: false, erro: `O nome do item precisa ter de 1 a **${NOME_MAX}** caracteres.` };
  if (!Number.isInteger(qtd) || qtd < 1) return { ok: false, erro: "A quantidade precisa ser um número inteiro a partir de 1." };
  const ja = acharItem(m, nome);
  if (!ja && m.itens.length >= MAX_TIPOS) return { ok: false, erro: `A mochila já tem **${MAX_TIPOS}** tipos de item. Tire algum antes.` };
  const total = (ja?.qtd ?? 0) + qtd;
  if (total > MAX_QTD) return { ok: false, erro: `Passaria de **${MAX_QTD}** unidades de ${ja?.nome ?? nome}.` };
  const item: Item = { nome: ja?.nome ?? nome, emoji: emoji?.trim() || ja?.emoji || EMOJI_PADRAO, qtd: total };
  const itens = ja ? m.itens.map((x) => (x === ja ? item : x)) : [...m.itens, item];
  return { ok: true, mochila: { itens }, item };
}

/** Tira `qtd` do item (sem qtd: tira tudo). O item some quando chega a zero. */
export function remover(m: Mochila, nome: string, qtd?: number | null): Resultado {
  const ja = acharItem(m, nome);
  if (!ja) return { ok: false, erro: `Não tem **${nome.trim()}** na mochila.` };
  const tirar = qtd ?? ja.qtd;
  if (!Number.isInteger(tirar) || tirar < 1) return { ok: false, erro: "A quantidade precisa ser um número inteiro a partir de 1." };
  if (tirar > ja.qtd) return { ok: false, erro: `Só tem **${ja.qtd}** de ${ja.nome}.` };
  const item = { ...ja, qtd: ja.qtd - tirar };
  const itens = item.qtd === 0 ? m.itens.filter((x) => x !== ja) : m.itens.map((x) => (x === ja ? item : x));
  return { ok: true, mochila: { itens }, item };
}

export const mochilaDe = (usuario: string): Mochila => MOCHILAS.pegar(usuario) ?? { itens: [] };

/** Tela da mochila (efêmera): um item por linha, em ordem de nome. */
export function telaMochila(f: Ficha, m: Mochila): Payload {
  const itens = [...m.itens].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const total = itens.reduce((s, x) => s + x.qtd, 0);
  return cartao("personagens", [
    texto(`## ${ornar(`🎒 Mochila de ${f.nome}`, "fita")}\n-# ${itens.length ? `${itens.length} tipo(s) de item ・ ${total} no total` : "vazia por enquanto"}`),
    divisoria(),
    itens.length
      ? texto(itens.map((x) => `${x.emoji} **${x.nome}** × ${x.qtd}`).join("\n"))
      : aviso("info", `Nada aqui ainda ${kaomoji("timido", f.usuario)} Itens chegam por eventos e cenas, entregues pela equipe.`),
    rodape(`Jogado por <@${f.usuario}>`, "fofo", `mochila-${f.usuario}`),
  ], { efemera: true });
}
