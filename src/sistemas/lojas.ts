// LOJAS (economia, etapa 3; decidido com o dono em 25/11/2026). As regras; as telas ficam em compras.ts.
//
//   - Compra no BALCÃO (painel fixado no canal da loja): paga com carteira ou conta, à escolha.
//   - Compra pelo APP MiMarket (/celular → 🛒): só com celular tier II ou III, só pela conta, e com
//     +10% de ENTREGA (vai para a reserva do MiBank).
//   - O preço vai 70% para o CAIXA da loja e 30% para a RESERVA do MiBank. Nada nasce nem some.
//   - ESTOQUE limitado por item. Repor custa ao caixa da loja 40% do preço (o fornecedor, pago à
//     reserva): todo dia volta 20% sozinho e cada TURNO válido de funcionário repõe 50%. Sem caixa,
//     repõe só o que dá para pagar.
//   - Bebida alcoólica só para personagem com 20 anos ou mais (lei japonesa).

import { colecao, transacao } from "../data/banco.ts";
import { empresaPorId } from "../data/empresas.ts";
import { itemPorId, type ItemDoCatalogo } from "../data/itens.ts";
import { LOJAS, lojaDa, maximoPadrao, precoPadrao, type Loja } from "../data/lojas.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { SemSaldo, mover, saldoDe } from "./economia.ts";
import { FICHAS } from "./ficha/dados.ts";
import { MOCHILAS, darDoCatalogo, mochilaDe, semEspaco, type Mochila } from "./mochila.ts";
import { reajustado } from "../data/reajuste.ts";
import { registrarAcao } from "./missoes.ts";
import { efeitoDe } from "./tracos.ts";
import { ehContaAdmin } from "./conta-admin.ts";
import { podeUsarHoje, temEspecial, usarHoje } from "./especiais.ts";

export const PARTE_DA_LOJA = 0.7;
export const TAXA_DO_APP = 0.1;
/** Entrega do MiMarket pelo tier: o top de linha (IV) paga metade. */
export const taxaDaEntrega = (tier: number) => (tier >= 4 ? 0.05 : TAXA_DO_APP);
export const CUSTO_DO_FORNECEDOR = 0.4;
export const REPOSICAO_DIARIA = 0.2;
export const REPOSICAO_POR_TURNO = 0.5;
export const IDADE_PARA_ALCOOL = 20;
export const TIER_DO_APP = 3;

/** Estoque atual de cada loja (id = empresa; item → unidades). Loja sem registro começa cheia. */
export const ESTOQUES = colecao<{ itens: Record<string, number> }>("estoques");
/** Mudanças da equipe (id = empresa): preço e estoque máximo por item. */
export const LOJAS_CONFIG = colecao<{ precos?: Record<string, number>; maximos?: Record<string, number> }>("lojas-config");
/** Vendas do mês (id = "<empresa>:AAAA-MM"). */
export const VENDAS = colecao<{ total: number; unidades: number }>("vendas");
/** Último dia em que a reposição diária rodou (id = "diaria"). */
const REPOSICOES = colecao<{ dia: string }>("reposicoes");

export type Via = "balcao" | "app";
export type Pagamento = "carteira" | "banco";

export const precoDe = (empresa: string, id: string) => LOJAS_CONFIG.pegar(empresa)?.precos?.[id] ?? precoPadrao(empresa, id);

/** Reajuste de 25% (26/11/2026): o preço que a equipe ou o CEO fixou numa loja sobe junto, uma vez. */
export function reajustarPrecosDasLojas(): number {
  const MIGRACOES = colecao<{ em: number }>("migracoes");
  if (MIGRACOES.pegar("precos-25")) return 0;
  let mudados = 0;
  transacao(() => {
    for (const [empresa, c] of LOJAS_CONFIG.todos()) {
      if (!c.precos) continue;
      const precos = Object.fromEntries(Object.entries(c.precos).map(([id, v]) => [id, reajustado(v)]));
      mudados += Object.keys(precos).length;
      LOJAS_CONFIG.gravar(empresa, { ...c, precos });
    }
    MIGRACOES.gravar("precos-25", { em: Date.now() });
  });
  return mudados;
}
export const maximoDe = (loja: Loja, id: string) => LOJAS_CONFIG.pegar(loja.empresa)?.maximos?.[id] ?? maximoPadrao(loja, id);
export const estoqueDe = (loja: Loja, id: string) => ESTOQUES.pegar(loja.empresa)?.itens[id] ?? maximoDe(loja, id);

function gravarEstoque(empresa: string, id: string, qtd: number): void {
  const atual = ESTOQUES.pegar(empresa)?.itens ?? {};
  ESTOQUES.gravar(empresa, { itens: { ...atual, [id]: Math.max(0, qtd) } });
}

export interface NaPrateleira { id: string; item: ItemDoCatalogo; preco: number; estoque: number; maximo: number }

/** O que a loja vende agora: item, preço desta loja e estoque. */
export function prateleira(empresa: string): NaPrateleira[] {
  const loja = lojaDa(empresa);
  if (!loja) return [];
  return loja.itens.flatMap(({ id }) => {
    const item = itemPorId(id);
    return item ? [{ id, item, preco: precoDe(empresa, id), estoque: estoqueDe(loja, id), maximo: maximoDe(loja, id) }] : [];
  });
}

/** Maior tier de celular na mochila (0: nenhum). */
export const tierDoCelular = (u: string) => ehContaAdmin(u) ? 4 : Math.max(0, ...mochilaDe(u).itens.map((x) => itemPorId(x.id)?.tier ?? 0));

// ---------------- Destino e Dotes nas lojas (30/11/2026) ----------------

/** Conhecimento Enciclopédico: % a menos na Livraria Kotonoha. */
export const DESCONTO_DA_LIVRARIA = -15;
export const EMPRESA_DA_LIVRARIA = "livraria";
/** Nenhuma soma de descontos passa disso numa conta de loja. */
export const DESCONTO_MAXIMO_DA_LOJA = -50;
/** Sortudo: chance de levar 1 unidade a mais de graça no balcão, e quantas vezes por dia. */
export const CHANCE_DO_BRINDE = 0.08;
export const BRINDES_POR_DIA = 2;
const BRINDE_USOS = Array.from({ length: BRINDES_POR_DIA }, (_, k) => `brinde:${k + 1}`);

/**
 * O % do preço de um item para alguém: o traço da raça (humano −5%, anjo +10%; src/sistemas/tracos.ts), a Livraria do
 * Conhecimento Enciclopédico e, nos veículos (os modelos de viagem.ts), o `precoGrande` das compras grandes. Somam, até −50%.
 */
export function ajusteDoPreco(u: string | undefined, empresa: string, id: string): number {
  if (!u) return 0;
  const e = efeitoDe(u);
  let p = e.preco ?? 0;
  if (itemPorId(id)?.veiculo) p += e.precoGrande ?? 0;
  if (empresa === EMPRESA_DA_LIVRARIA && FICHAS.pegar(u) && temEspecial(u, "livraria")) p += DESCONTO_DA_LIVRARIA;
  return Math.max(DESCONTO_MAXIMO_DA_LOJA, p);
}

/** A taxa de entrega do MiMarket para alguém: pelo tier, e a metade com a Facilidade com Tecnologia. */
export const taxaDaEntregaDe = (tier: number, u?: string) =>
  taxaDaEntrega(tier) * (u && FICHAS.pegar(u) && temEspecial(u, "entrega_metade") ? 0.5 : 1);

/** Quanto sai do bolso: preço × quantidade (+10% de entrega no app, arredondado para cima). */
export function conta(empresa: string, id: string, qtd: number, via: Via, tier = TIER_DO_APP, u?: string) {
  const total = Math.round(precoDe(empresa, id) * qtd * (1 + ajusteDoPreco(u, empresa, id) / 100));
  const entrega = via === "app" ? Math.ceil(total * taxaDaEntregaDe(tier, u)) : 0;
  return { total, entrega, pagar: total + entrega };
}

/** `brinde`: o Sortudo levou 1 unidade a mais de graça. */
export type Compra = { ok: true; pago: number; entrega: number; qtd: number; item: ItemDoCatalogo; brinde?: boolean } | { ok: false; erro: string };
class Recusa extends Error {}

/** Confere tudo, paga (70% caixa / 30% reserva; entrega à reserva), dá o item e baixa o estoque. Tudo ou nada. */
export function comprar(u: string, empresa: string, id: string, qtd: number, via: Via, pagamento: Pagamento, sorte: () => number = Math.random, agora = Date.now()): Compra {
  const loja = lojaDa(empresa);
  const item = itemPorId(id);
  const e = empresaPorId(empresa);
  if (!loja || !item || !e || !loja.itens.some((x) => x.id === id)) return { ok: false, erro: "Essa loja não vende esse item." };
  if (!Number.isInteger(qtd) || qtd < 1) return { ok: false, erro: "Quantidade inválida." };
  const f = FICHAS.pegar(u);
  if (!f) return { ok: false, erro: "Você ainda não tem ficha aprovada." };
  const admin = ehContaAdmin(u); // conta de admin: sem requisito, sem estoque e fora das vendas (não mexe nas ações)
  if (item.alcool && f.idade < IDADE_PARA_ALCOOL && !admin) return { ok: false, erro: `Bebida alcoólica só para quem tem ${IDADE_PARA_ALCOOL} anos ou mais.` };
  if (via === "app" && tierDoCelular(u) < TIER_DO_APP && !admin) return { ok: false, erro: "O MiMarket pede um celular tier III ou IV." };
  if (via === "app" && pagamento !== "banco") return { ok: false, erro: "Pelo app, o pagamento é só pela conta (MiBank)." };
  try {
    return transacao(() => {
      const tem = estoqueDe(loja, id);
      if (tem < qtd && !admin) throw new Recusa(tem ? `Só tem **${tem}** em estoque.` : "Esgotado. Volta quando a loja repuser.");
      const { total, entrega, pagar } = conta(empresa, id, qtd, via, tierDoCelular(u), u);
      const de = `${pagamento}:${u}` as const;
      if (saldoDe(de) < pagar) throw new Recusa(`Saldo insuficiente na ${pagamento === "banco" ? "conta" : "carteira"}.`);
      const parteDaLoja = Math.round(total * PARTE_DA_LOJA);
      const desc = `${qtd}× ${item.nome} (${e.nome})`;
      mover(de, `empresa:${empresa}`, parteDaLoja, "compra", `Compra: ${desc}`);
      if (total - parteDaLoja > 0) mover(de, "mibank", total - parteDaLoja, "compra", `Compra (parte do MiBank): ${desc}`);
      if (entrega) mover(de, "mibank", entrega, "compra", `Entrega do MiMarket: ${desc}`);
      // A mochila é lida DEPOIS de pagar: a carteira mora nela.
      const antes = mochilaDe(u);
      const r = darDoCatalogo(antes, id, qtd);
      if (!r.ok) throw new Recusa(r.erro);
      const cheia = semEspaco(u, antes, r.mochila);
      if (cheia) throw new Recusa(cheia);
      if (admin) {
        MOCHILAS.gravar(u, r.mochila);
        return { ok: true as const, pago: pagar, entrega, qtd, item };
      }
      // Sortudo (balcão): 8% de levar 1 a mais de graça, até 2 por dia (brindeDa). Sem brinde, a compra segue igual.
      const brinde = via === "balcao" ? brindeDa(u, empresa, id, tem - qtd, antes, r.mochila, sorte, agora) : null;
      MOCHILAS.gravar(u, brinde ?? r.mochila);
      gravarEstoque(empresa, id, tem - qtd - (brinde ? 1 : 0));
      const mes = `${empresa}:${hojeEmBrasilia().chave.slice(0, 7)}`;
      const v = VENDAS.pegar(mes) ?? { total: 0, unidades: 0 };
      VENDAS.gravar(mes, { total: v.total + total, unidades: v.unidades + qtd });
      registrarAcao(u, "compra");
      return { ok: true as const, pago: pagar, entrega, qtd, item, ...(brinde ? { brinde: true } : {}) };
    });
  } catch (err) {
    if (err instanceof Recusa || err instanceof SemSaldo) return { ok: false, erro: err.message };
    throw err;
  }
}

/**
 * O brinde do Sortudo (dentro da transação da compra): sorteia e confere estoque, espaço da mochila e reserva; gasta o uso
 * do dia e a reserva paga à loja a parte que ela receberia por essa unidade (nada nasce; lançado como "caixa", não conta
 * como venda nas ações). Devolve a mochila com a unidade a mais, ou null (sem brinde, e nada mudou).
 */
function brindeDa(u: string, empresa: string, id: string, sobra: number, antes: Mochila, depois: Mochila, sorte: () => number, agora: number): Mochila | null {
  if (sobra < 1 || !temEspecial(u, "brinde", agora)) return null;
  const uso = BRINDE_USOS.find((k) => podeUsarHoje(u, k, agora));
  if (!uso || sorte() >= CHANCE_DO_BRINDE) return null;
  const mais = darDoCatalogo(depois, id, 1);
  if (!mais.ok || semEspaco(u, antes, mais.mochila)) return null;
  const valor = Math.round(precoDe(empresa, id) * PARTE_DA_LOJA);
  if (valor > 0 && saldoDe("mibank") < valor) return null;
  if (valor > 0) mover("mibank", `empresa:${empresa}`, valor, "caixa", `Brinde do Sortudo: 1× ${itemPorId(id)?.nome ?? id} (a reserva paga a loja)`);
  usarHoje(u, uso, agora);
  return mais.mochila;
}

// ---------------- Reposição (paga ao fornecedor = reserva do MiBank) ----------------

export const custoDeRepor = (empresa: string, id: string) => Math.max(1, Math.ceil(precoDe(empresa, id) * CUSTO_DO_FORNECEDOR));

/** Repõe até `fracao` do máximo de cada item, pagando o fornecedor com o caixa. Devolve as unidades. */
export function repor(empresa: string, fracao: number, motivo: string): number {
  const loja = lojaDa(empresa);
  if (!loja) return 0;
  let unidades = 0;
  transacao(() => {
    for (const { id } of loja.itens) {
      const max = maximoDe(loja, id);
      const tem = estoqueDe(loja, id);
      const custo = custoDeRepor(empresa, id);
      const qtd = Math.min(max - tem, Math.ceil(max * fracao), Math.floor(saldoDe(`empresa:${empresa}`) / custo));
      if (qtd < 1) continue;
      mover(`empresa:${empresa}`, "mibank", qtd * custo, "fornecedor", `${motivo}: ${qtd}× ${itemPorId(id)?.nome ?? id}`);
      gravarEstoque(empresa, id, tem + qtd);
      unidades += qtd;
    }
  });
  return unidades;
}

/** Turno válido de funcionário: repõe 50% (chamado pelo encerrarTurno). */
export const reporPorTurno = (empresa: string) => (lojaDa(empresa) ? repor(empresa, REPOSICAO_POR_TURNO, "Reposição (turno)") : 0);

/** Uma vez por dia (Brasília): toda loja recebe 20% do fornecedor. Devolve as unidades. */
export function reposicaoDiaria(agora = Date.now()): number {
  const dia = hojeEmBrasilia(new Date(agora)).chave;
  if (REPOSICOES.pegar("diaria")?.dia === dia) return 0;
  REPOSICOES.gravar("diaria", { dia });
  return LOJAS.reduce((s, l) => s + repor(l.empresa, REPOSICAO_DIARIA, "Reposição diária"), 0);
}

/** Vendas do mês (soma dos preços, sem a entrega). */
export const vendasDoMes = (empresa: string, agora = Date.now()) =>
  VENDAS.pegar(`${empresa}:${hojeEmBrasilia(new Date(agora)).chave.slice(0, 7)}`) ?? { total: 0, unidades: 0 };
