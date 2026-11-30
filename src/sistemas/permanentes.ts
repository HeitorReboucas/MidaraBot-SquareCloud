// 💎 O que foi PAGO com Onyra é PERMANENTE (pedido do dono, 30/11/2026: "quando a pessoa trocar de personagem ela não pode
// perder nada que pegou pagando"; "tudo que ela ganhou por meio de Onyra mantém permanente").
//
// O que já é da CONTA (em PROTEGIDAS do reset.ts) não precisa daqui: a Onyra e os vales ("premium"), pity, Fragmentos,
// Arquivo e o 🗄️ Slot de Destino ("destino-conta"), Essência e os Dotes comprados ("dotes-conta"), e o bilhete 2× ATIVO
// ("impulsos"). Este cofre ("permanentes", também protegido) guarda o que estava no PERSONAGEM quando ele saiu (troca de
// personagem ou reset), e o personagem novo recebe de volta (ficha/nascimento.ts, `devolverPermanentes`):
//   - 🎟️ os bilhetes 2× ainda não ativados da mochila;
//   - 🧩 as Escolhas de Dote pagas ainda não usadas (Caixa dupla, Essência);
//   - 🌠 os Destinos tirados em roll PAGO que ele tinha (ativo ou no slot): voltam pelo 🌠 Destinos, sem custo;
//   - 🧬 raça e potencial vindos de roll pago (Premium): a ficha nova pode MANTER os do antigo ou ficar com os novos.
// Rolls já usados não voltam (foram usados): o que volta é o que eles DERAM.
//
// Só coleções cruas aqui (sem importar sistemas): o reset.ts chama `guardarPermanentes` e não pode criar ciclo de import.

import { colecao, transacao } from "../data/banco.ts";
import { itemPorId } from "../data/itens.ts";
import type { Atributos, ChaveRaca } from "../data/racas.ts";
import { FICHAS } from "./ficha/dados.ts";

export interface Permanentes {
  /** Bilhetes 2× (id do item → quantidade). */
  bilhetes?: Record<string, number>;
  /** Destinos de roll pago esperando o resgate. */
  destinos?: string[];
  /** Escolhas de Dote pagas (o objeto inteiro da Escolha). */
  escolhas?: { id: string; tipo: string; de: string; categoria?: string; opcoes?: string[]; paga?: true }[];
  /** Raça e potencial pagos do personagem que saiu (a ficha nova pode manter). */
  antigo?: { nome: string; raca: ChaveRaca; potencial: Atributos };
}
export const PERMANENTES = colecao<Permanentes>("permanentes");
export const permanentesDe = (u: string): Permanentes => PERMANENTES.pegar(u) ?? {};

// Coleções do personagem, lidas cruas (os tipos de verdade estão em mochila.ts, destino.ts e dotes.ts).
const MOCHILAS = colecao<{ itens: { id?: string; qtd: number }[] }>("mochilas");
const DESTINOS = colecao<{ chave: string; guardado?: string; pagos?: string[] }>("destinos");
const DOTES = colecao<{ escolhas?: NonNullable<Permanentes["escolhas"]> }>("dotes");

/** Item que é bilhete 2× (comprado com Onyra na loja premium). */
export const ehBilhete = (id?: string) => !!itemPorId(id ?? "")?.impulso;

/**
 * Guarda no cofre o que o personagem tem de pago, ANTES do reset apagar (reset.ts → `resetarDados`, que a troca de
 * personagem também usa). Soma ao que já estava no cofre (dois resets seguidos não perdem nada).
 */
export function guardarPermanentes(u: string): Permanentes {
  return transacao(() => {
    const c = permanentesDe(u);
    const bilhetes = { ...(c.bilhetes ?? {}) };
    for (const x of MOCHILAS.pegar(u)?.itens ?? []) if (x.id && ehBilhete(x.id)) bilhetes[x.id] = (bilhetes[x.id] ?? 0) + x.qtd;
    const d = DESTINOS.pegar(u);
    const pagos = new Set(d?.pagos ?? []);
    const destinos = [...new Set([...(c.destinos ?? []), ...[d?.chave, d?.guardado].filter((k): k is string => !!k && pagos.has(k))])];
    const escolhas = [...(c.escolhas ?? []), ...(DOTES.pegar(u)?.escolhas ?? []).filter((e) => e.paga || e.tipo === "caixa")];
    const f = FICHAS.pegar(u);
    const antigo = f?.pago ? { nome: f.nome, raca: f.raca, potencial: { ...f.potencial } } : c.antigo;
    const novo: Permanentes = {
      ...(Object.keys(bilhetes).length ? { bilhetes } : {}),
      ...(destinos.length ? { destinos } : {}),
      ...(escolhas.length ? { escolhas } : {}),
      ...(antigo ? { antigo } : {}),
    };
    return Object.keys(novo).length ? PERMANENTES.gravar(u, novo) : c;
  });
}

/** Tira do cofre (o que o personagem novo já recebeu). */
export function tirarDoCofre(u: string, o: { bilhetes?: boolean; escolhas?: boolean; antigo?: boolean; destino?: string }): void {
  const c = permanentesDe(u);
  const novo: Permanentes = { ...c };
  if (o.bilhetes) delete novo.bilhetes;
  if (o.escolhas) delete novo.escolhas;
  if (o.antigo) delete novo.antigo;
  if (o.destino) {
    const resto = (c.destinos ?? []).filter((k) => k !== o.destino);
    if (resto.length) novo.destinos = resto;
    else delete novo.destinos;
  }
  if (Object.keys(novo).length) PERMANENTES.gravar(u, novo);
  else PERMANENTES.apagar(u);
}

/** Põe um Destino pago de volta no cofre (resgatar outro tira o ativo pago do lugar, e ele não pode virar Fragmento). */
export function devolverDestinoAoCofre(u: string, chave: string): void {
  const c = permanentesDe(u);
  PERMANENTES.gravar(u, { ...c, destinos: [...new Set([...(c.destinos ?? []), chave])] });
}

/**
 * A raça e o potencial pagos que a ficha nova pode MANTER: na troca de personagem, os da ficha de agora (o antigo ainda
 * existe enquanto a ficha do filho é feita); depois de um reset, os do cofre.
 */
export function racaPagaParaManter(u: string): Permanentes["antigo"] | null {
  const f = FICHAS.pegar(u);
  if (f) return f.pago ? { nome: f.nome, raca: f.raca, potencial: { ...f.potencial } } : null;
  return permanentesDe(u).antigo ?? null;
}
