// CLASSIFICADOS do 🛒 MiMarket com COMPRA DIRETA (pedido do dono, 26/11/2026: "em vez de a troca ser pelo /dar
// e pelo /trocar, comprar direto pelo app"). As regras; as telas ficam em market.ts.
//
//   - Quem anuncia escolhe um ITEM da mochila (do catálogo), a quantidade e o PREÇO do lote. O item continua na
//     mochila até alguém comprar (não fica preso): se, na hora da compra, o vendedor não tiver mais, a compra não
//     acontece e o anúncio é encerrado.
//   - Quem compra paga pela CONTA do MiBank (o app só usa a conta, como as lojas) e o dinheiro vai para a CONTA de
//     quem anunciou. Tudo numa transação: o dinheiro e o item mudam de mão juntos, ou nada muda.
//   - Respeita o espaço da mochila de quem compra e a idade do álcool. Comprar e anunciar pedem o app (tier III+).
//   - O vendedor é avisado no MiChat (notificação só no celular).
//   - Anúncio antigo, sem item (texto livre), continua só com "Tenho interesse".

import { transacao } from "../../data/banco.ts";
import { itemPorId } from "../../data/itens.ts";
import { SemSaldo, mover, saldoDe } from "../economia.ts";
import { FICHAS } from "../ficha/dados.ts";
import { IDADE_PARA_ALCOOL } from "../lojas.ts";
import { MOCHILAS, ienes, mochilaDe, semEspaco, transferir } from "../mochila.ts";
import { gastoQueNaoPassa } from "../equipamento.ts";
import { ANUNCIOS, anunciosAtivos, anunciosDe, avisoNaConversa, maxAnuncios, nomeDe, tierDe, type Anuncio } from "./dados.ts";
import { ehContaAdmin } from "../conta-admin.ts";

/** O MiMarket é do celular tier III. */
export const TIER_DO_MARKET = 3;
export const PRECO_MAXIMO = 10_000_000;

/** Quanto do item já está em anúncios ativos da pessoa. */
const anunciado = (u: string, item: string, menos?: string) =>
  anunciosDe(u).filter(([id, a]) => a.item === item && id !== menos).reduce((s, [, a]) => s + (a.qtd ?? 0), 0);

/** O que dá para anunciar: itens do catálogo na mochila, com quanto ainda está livre (fora de outros anúncios). */
export function vendaveis(u: string): { id: string; nome: string; emoji: string; livre: number }[] {
  return mochilaDe(u).itens.flatMap((x) => {
    const c = x.id ? itemPorId(x.id) : null;
    const livre = c ? x.qtd - anunciado(u, c.id) : 0;
    return c && livre > 0 ? [{ id: c.id, nome: c.nome, emoji: c.emoji, livre }] : [];
  });
}

export type Validacao = { ok: true; anuncio: Omit<Anuncio, "canal" | "mensagem"> } | { ok: false; erro: string };

/** Confere um anúncio novo (não grava). */
export function validarAnuncio(u: string, d: { item: string; qtd: number; preco: number; texto: string }, agora = Date.now()): Validacao {
  if (tierDe(u) < TIER_DO_MARKET) return { ok: false, erro: "Anunciar pede o MiMarket: celular tier III ou melhor." };
  if (anunciosDe(u).length >= maxAnuncios(u)) return { ok: false, erro: `Seu celular deixa ${maxAnuncios(u)} anúncio(s) ao mesmo tempo (o Ginga, 3).` };
  const c = itemPorId(d.item);
  const v = vendaveis(u).find((x) => x.id === d.item);
  if (!c || !v) return { ok: false, erro: "Esse item não está livre na sua mochila." };
  if (!Number.isInteger(d.qtd) || d.qtd < 1) return { ok: false, erro: "A quantidade é um número inteiro a partir de 1." };
  if (d.qtd > v.livre) return { ok: false, erro: `Você tem ${v.livre} ${c.nome} livre(s) para anunciar.` };
  const gasto = gastoQueNaoPassa(u, [c.nome]);
  if (gasto) return { ok: false, erro: gasto };
  if (!Number.isInteger(d.preco) || d.preco < 1 || d.preco > PRECO_MAXIMO) return { ok: false, erro: `O preço é um número inteiro de M¥ 1 a ${ienes(PRECO_MAXIMO)}.` };
  return {
    ok: true,
    anuncio: { autor: u, titulo: `${d.qtd}× ${c.nome}`, texto: d.texto.trim().slice(0, 500), preco: d.preco, ativo: true, em: agora, item: c.id, qtd: d.qtd },
  };
}

class Recusa extends Error {}
export type Compra = { ok: true; anuncio: Anuncio } | { ok: false; erro: string; encerrou?: boolean };

/** Compra o anúncio: conta → conta, item da mochila do vendedor para a de quem compra. Tudo ou nada. */
export function comprarAnuncio(comprador: string, id: string, agora = Date.now()): Compra {
  const a = ANUNCIOS.pegar(id);
  if (!a?.ativo) return { ok: false, erro: "Esse anúncio já foi encerrado." };
  if (!a.item || !a.qtd || !a.preco) return { ok: false, erro: "Esse anúncio é só de conversa: use 💬 Tenho interesse." };
  if (a.autor === comprador) return { ok: false, erro: "Esse anúncio é seu." };
  const f = FICHAS.pegar(comprador);
  if (!f) return { ok: false, erro: "Você ainda não tem ficha aprovada." };
  if (tierDe(comprador) < TIER_DO_MARKET) return { ok: false, erro: "Comprar pelo MiMarket pede um celular tier III ou melhor." };
  const c = itemPorId(a.item);
  if (!c) return { ok: false, erro: "Esse item não existe mais." };
  if (c.alcool && f.idade < IDADE_PARA_ALCOOL && !ehContaAdmin(comprador)) return { ok: false, erro: `Bebida alcoólica: só para quem tem ${IDADE_PARA_ALCOOL} anos ou mais.` };
  const preco = a.preco;
  const qtd = a.qtd;
  try {
    return transacao(() => {
      const atual = ANUNCIOS.pegar(id);
      if (!atual?.ativo) throw new Recusa("Esse anúncio já foi encerrado.");
      if (saldoDe(`banco:${comprador}`) < preco) throw new Recusa(`Saldo insuficiente na conta: precisa de ${ienes(preco)}.`);
      const vendedor = mochilaDe(a.autor);
      const antes = mochilaDe(comprador);
      const tem = vendedor.itens.find((x) => x.id === a.item)?.qtd ?? 0;
      if (tem < qtd) {
        ANUNCIOS.gravar(id, { ...atual, ativo: false });
        return { ok: false as const, erro: `${nomeDe(a.autor)} não tem mais esse item: o anúncio foi encerrado.`, encerrou: true };
      }
      const gasto = gastoQueNaoPassa(a.autor, [c.nome]);
      if (gasto) throw new Recusa(`${nomeDe(a.autor)} precisa consertar o item antes de vender: ${gasto}`);
      const r = transferir(vendedor, antes, { tipo: "item", nome: c.nome, qtd });
      if (!r.ok) throw new Recusa(r.erro);
      const cheia = semEspaco(comprador, antes, r.para);
      if (cheia) throw new Recusa(cheia);
      mover(`banco:${comprador}`, `banco:${a.autor}`, preco, "compra", `MiMarket: ${qtd}× ${c.nome} (${nomeDe(a.autor)} → ${nomeDe(comprador)})`);
      // A compra é pela conta (não mexe na carteira, que mora na mochila): as mochilas só mudam de itens.
      MOCHILAS.gravar(a.autor, r.de);
      MOCHILAS.gravar(comprador, r.para);
      const vendido = ANUNCIOS.gravar(id, { ...atual, ativo: false, comprador, vendidoEm: agora });
      avisoNaConversa(comprador, a.autor, `🛍️ ${nomeDe(comprador)} comprou o seu anúncio "${a.titulo}" por ${ienes(preco)} no MiMarket. O dinheiro já está na sua conta.`, agora);
      return { ok: true as const, anuncio: vendido };
    });
  } catch (e) {
    if (e instanceof Recusa || e instanceof SemSaldo) return { ok: false, erro: e.message };
    throw e;
  }
}

/** Anúncios à venda agora (os mais novos primeiro). */
export const aVenda = () => anunciosAtivos();
