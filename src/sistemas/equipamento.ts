// 🗡️ Equipamento de luta (fase 5, docs/combate/regras-do-combate.md §6): equipar o que está na mochila, desgaste e conserto,
// 🪪 licença de arma (prova na Delegacia de Namba), a compra na Delegacia, o 🕶️ mercado ilegal do Shinsekai e o que a luta deixa
// (desgaste, balas, apreensão). Os números ficam em src/data/equipamento.ts; o uso na luta, no motor (luta.ts).

import { colecao, transacao } from "../data/banco.ts";
import {
  APREENSAO, BALAS_POR_CAIXA, CONSERTO_POR_PONTO, DA_DELEGACIA, EQUIPAMENTOS, ESPACOS, LICENCA, MERCADO_ILEGAL, MUNICAO,
  durabilidadeDe, type EspacoDeEquipamento,
} from "../data/equipamento.ts";
import { itemPorId } from "../data/itens.ts";
import { LOJAS } from "../data/lojas.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { ehContaAdmin } from "./conta-admin.ts";
import { SemSaldo, mover } from "./economia.ts";
import { PARTE_DA_LOJA } from "./lojas.ts";
import { MOCHILAS, darDoCatalogo, mochilaDe, remover, semEspaco } from "./mochila.ts";
import { estaNaCidade } from "./viagem.ts";

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };
const DIA = 86_400_000;
class Recusa extends Error {}

export interface Equipado {
  arma?: string;
  secundaria?: string;
  armadura?: string;
  /** Pontos de durabilidade gastos, por item. */
  desgaste: Record<string, number>;
  /** Balas soltas (de caixa já aberta). */
  balas: number;
}
export const EQUIPADOS = colecao<Equipado>("equipamentos");
/** 🪪 Licença de arma: até quando vale e até quando está proibida (apreensão). */
export const LICENCAS = colecao<{ ate?: number; apreendidoAte?: number }>("licencas");
/** 🕶️ Quem achou o mercado ilegal; e as vendas do dia (`dia:<chave>`: id → vendidos). */
export const MERCADO = colecao<{ desde?: number; vendidos?: Record<string, number> }>("mercado-ilegal");

const qtdNaMochila = (u: string, id: string) => mochilaDe(u).itens.find((x) => x.id === id)?.qtd ?? 0;
export const restante = (e: Equipado, id: string) => Math.max(0, durabilidadeDe(id) - (e.desgaste[id] ?? 0));

/**
 * O desgaste é de quem usou: item GASTO não passa adiante (/dar, mesa, MiMarket, baú) sem conserto, senão chegaria novo do outro
 * lado. Devolve a recusa (o primeiro gasto entre `nomes`), ou null.
 */
export function gastoQueNaoPassa(u: string, nomes: readonly string[]): string | null {
  const desgaste = EQUIPADOS.pegar(u)?.desgaste ?? {};
  const itens = mochilaDe(u).itens;
  for (const nome of nomes) {
    const id = itens.find((x) => x.nome === nome)?.id;
    if (id && (desgaste[id] ?? 0) > 0) return `🔧 ${nome} está gasto(a): conserte antes de passar adiante (🗡️ Equipamento).`;
  }
  return null;
}

/** O equipado de agora: o que saiu da mochila deixa o espaço vazio. */
export function equipadoDe(u: string): Equipado {
  const e = EQUIPADOS.pegar(u) ?? { desgaste: {}, balas: 0 };
  // O desgaste de um item que saiu da mochila (descartado, apreendido) vai junto: o próximo que entrar chega novo.
  const desgaste = Object.fromEntries(Object.entries(e.desgaste ?? {}).filter(([id]) => qtdNaMochila(u, id) > 0));
  const r: Equipado = { desgaste, balas: e.balas ?? 0 };
  for (const k of Object.keys(ESPACOS) as EspacoDeEquipamento[]) if (e[k] && qtdNaMochila(u, e[k]!) > 0) r[k] = e[k];
  return r;
}

/** Item que saiu da mochila (descartado, tirado pela equipe) leva o desgaste junto: o próximo igual que entrar chega novo. */
export function esquecerDesgaste(u: string): void {
  const e = EQUIPADOS.pegar(u);
  if (e && Object.keys(e.desgaste ?? {}).some((id) => qtdNaMochila(u, id) < 1)) EQUIPADOS.gravar(u, { ...e, desgaste: equipadoDe(u).desgaste });
}

export function equipar(u: string, id: string): Resultado<{ espaco: EspacoDeEquipamento }> {
  const eq = EQUIPAMENTOS[id];
  if (!eq) return { ok: false, erro: "Isso não é equipamento de luta." };
  if (qtdNaMochila(u, id) < 1) return { ok: false, erro: "Esse item não está na sua mochila." };
  const e = equipadoDe(u);
  EQUIPADOS.gravar(u, { ...e, [eq.espaco]: id });
  return { ok: true, espaco: eq.espaco };
}

export function desequipar(u: string, espaco: EspacoDeEquipamento): void {
  const e = equipadoDe(u);
  delete e[espaco];
  EQUIPADOS.gravar(u, e);
}

/** Quem vende o item (o caixa que recebe 70% do conserto), ou null (só o mercado ilegal: tudo à reserva). */
const lojaQueVende = (id: string) => LOJAS.find((l) => l.itens.some((x) => x.id === id))?.empresa ?? null;
export const precoDoConserto = (e: Equipado, id: string) => Math.ceil((itemPorId(id)?.preco ?? 0) * CONSERTO_POR_PONTO * (e.desgaste[id] ?? 0));

/** 🔧 Conserta tudo o que gastou do item (pela conta). */
export function consertar(u: string, id: string): Resultado<{ pago: number }> {
  const e = equipadoDe(u);
  if (!(e.desgaste[id] ?? 0)) return { ok: false, erro: "Esse item não precisa de conserto." };
  const preco = precoDoConserto(e, id);
  try {
    transacao(() => {
      const loja = lojaQueVende(id);
      const parte = loja ? Math.round(preco * PARTE_DA_LOJA) : 0;
      const desc = `Conserto: ${itemPorId(id)?.nome ?? id}`;
      if (parte) mover(`banco:${u}`, `empresa:${loja}`, parte, "compra", desc);
      if (preco - parte) mover(`banco:${u}`, "mibank", preco - parte, "compra", desc);
      const { [id]: _, ...resto } = e.desgaste;
      EQUIPADOS.gravar(u, { ...e, desgaste: resto });
    });
  } catch (err) {
    if (err instanceof SemSaldo) return { ok: false, erro: `O conserto custa M¥ ${preco} e falta saldo na conta.` };
    throw err;
  }
  return { ok: true, pago: preco };
}

// ---------------- 🪪 Licença ----------------

export const temLicenca = (u: string, agora = Date.now()) => ehContaAdmin(u) || (LICENCAS.pegar(u)?.ate ?? 0) > agora;
export const apreendidoAte = (u: string, agora = Date.now()) => { const a = LICENCAS.pegar(u)?.apreendidoAte ?? 0; return a > agora ? a : 0; };

/** Pode fazer a prova? (na cidade da Delegacia, sem apreensão recente, sem licença valendo.) */
export function podeTirarLicenca(u: string, agora = Date.now()): string | null {
  if (!estaNaCidade(u, LICENCA.cidade)) return "A prova é na 🚓 Delegacia de Namba: precisa estar em Osaka.";
  if (apreendidoAte(u, agora)) return `Ficha suja: arma apreendida. Só depois de <t:${Math.floor(apreendidoAte(u, agora) / 1000)}:d>.`;
  if (temLicenca(u, agora)) return "Sua licença ainda vale.";
  return null;
}

/** Fim da prova (minigame da delegacia, modo "licenca"): Bom+ paga a taxa pela conta e ganha 30 dias. */
export function resultadoDaLicenca(u: string, nivel: string, agora = Date.now()): Resultado<{ ate: number }> {
  if (nivel !== "bom" && nivel !== "excelente") return { ok: false, erro: "Reprovado(a) na prova: precisa de **Bom** ou mais." };
  try {
    return transacao(() => {
      mover(`banco:${u}`, `empresa:${LICENCA.empresa}`, LICENCA.preco, "compra", "🪪 Licença de arma");
      const ate = agora + LICENCA.dias * DIA;
      LICENCAS.gravar(u, { ...LICENCAS.pegar(u), ate });
      return { ok: true as const, ate };
    });
  } catch (err) {
    if (err instanceof SemSaldo) return { ok: false, erro: `Aprovado(a), mas a taxa é M¥ ${LICENCA.preco} e falta saldo na conta.` };
    throw err;
  }
}

// ---------------- Comprar: Delegacia e mercado ilegal ----------------

function entregar(u: string, id: string, qtd: number, pagar: () => void): Resultado {
  try {
    return transacao(() => {
      pagar();
      const antes = mochilaDe(u);
      const r = darDoCatalogo(antes, id, qtd);
      if (!r.ok) throw new Recusa(r.erro);
      const cheia = semEspaco(u, antes, r.mochila);
      if (cheia) throw new Recusa(cheia);
      MOCHILAS.gravar(u, r.mochila);
      return { ok: true as const };
    });
  } catch (err) {
    if (err instanceof Recusa) return { ok: false, erro: err.message };
    if (err instanceof SemSaldo) return { ok: false, erro: "Falta saldo." };
    throw err;
  }
}

/** 🚓 A Delegacia vende pistola, colete e munição a quem tem licença (pela conta; 70% ao caixa, 30% à reserva). */
export function comprarNaDelegacia(u: string, id: string, agora = Date.now()): Resultado<{ preco: number }> {
  if (!(DA_DELEGACIA as readonly string[]).includes(id)) return { ok: false, erro: "A Delegacia não vende isso." };
  if (!temLicenca(u, agora)) return { ok: false, erro: "Só com 🪪 licença de arma valendo." };
  if (!estaNaCidade(u, LICENCA.cidade)) return { ok: false, erro: "Precisa estar em Osaka." };
  const preco = itemPorId(id)!.preco ?? 0;
  const parte = Math.round(preco * PARTE_DA_LOJA);
  const r = entregar(u, id, 1, () => {
    mover(`banco:${u}`, `empresa:${LICENCA.empresa}`, parte, "compra", `Delegacia: ${itemPorId(id)!.nome}`);
    mover(`banco:${u}`, "mibank", preco - parte, "compra", `Delegacia (parte do MiBank): ${itemPorId(id)!.nome}`);
  });
  return r.ok ? { ok: true, preco } : r;
}

export const achouOMercado = (u: string) => ehContaAdmin(u) || !!MERCADO.pegar(u)?.desde;
/** RP no Shinsekai: a primeira vez acha o mercado. Devolve true quando acabou de achar. */
export function rpNoShinsekai(u: string, lugar: string | null, agora = Date.now()): boolean {
  if (lugar !== MERCADO_ILEGAL.canal || achouOMercado(u)) return false;
  MERCADO.gravar(u, { desde: agora });
  return true;
}

export const precoIlegal = (id: string) => Math.ceil((itemPorId(id)?.preco ?? 0) * MERCADO_ILEGAL.fator);
/** Estoque do dia (1 a 2 de cada, fixo pela data). */
export function estoqueIlegal(agora = Date.now()): Record<string, number> {
  const dia = hojeEmBrasilia(new Date(agora)).chave;
  const vendidos = MERCADO.pegar(`dia:${dia}`)?.vendidos ?? {};
  const [min, max] = MERCADO_ILEGAL.estoque;
  return Object.fromEntries(MERCADO_ILEGAL.itens.map((id) => {
    let h = 0;
    for (const c of `${dia}:${id}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return [id, Math.max(0, min + (h % (max - min + 1)) - (vendidos[id] ?? 0))];
  }));
}

/** 🕶️ Compra no mercado ilegal: só em dinheiro vivo (carteira), tudo à reserva, no Shinsekai. */
export function comprarIlegal(u: string, id: string, agora = Date.now()): Resultado<{ preco: number }> {
  if (!achouOMercado(u)) return { ok: false, erro: "Você não conhece esse lugar." };
  if (!estaNaCidade(u, MERCADO_ILEGAL.cidade)) return { ok: false, erro: "Precisa estar em Osaka." };
  if ((estoqueIlegal(agora)[id] ?? 0) < 1) return { ok: false, erro: "Acabou por hoje." };
  const preco = precoIlegal(id);
  const r = entregar(u, id, 1, () => {
    mover(`carteira:${u}`, "mibank", preco, "compra", "Compra em dinheiro vivo");
    const chave = `dia:${hojeEmBrasilia(new Date(agora)).chave}`;
    const v = MERCADO.pegar(chave)?.vendidos ?? {};
    MERCADO.gravar(chave, { vendidos: { ...v, [id]: (v[id] ?? 0) + 1 } });
  });
  return r.ok ? { ok: true, preco } : r;
}

// ---------------- Na luta ----------------

/** O que entra na luta: só peça inteira (durabilidade > 0) e as balas (soltas + caixas na mochila). */
export function equipamentoNaLuta(u: string): { arma?: string; secundaria?: string; armadura?: string; balas: number } {
  const e = equipadoDe(u);
  const ok = (id?: string) => (id && restante(e, id) > 0 ? id : undefined);
  const r = { arma: ok(e.arma), secundaria: ok(e.secundaria), armadura: ok(e.armadura), balas: e.balas + qtdNaMochila(u, MUNICAO) * BALAS_POR_CAIXA };
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)) as typeof r;
}

/** Depois da luta: desgaste (arma por golpe dado, armadura por golpe recebido), balas gastas e a 🚨 apreensão. */
export function depoisDaLuta(u: string, uso: { golpesArma?: number; golpesRecebidos?: number; tiros?: number }, sorte = Math.random, agora = Date.now()): string[] {
  const e = equipadoDe(u);
  const linhas: string[] = [];
  const gastar = (id: string | undefined, n = 0) => { if (id && n) e.desgaste[id] = Math.min(durabilidadeDe(id), (e.desgaste[id] ?? 0) + n); };
  gastar(e.arma, uso.golpesArma);
  gastar(e.armadura, uso.golpesRecebidos);
  for (const id of [e.arma, e.armadura]) if (id && restante(e, id) === 0) linhas.push(`🔧 **${itemPorId(id)?.nome}** quebrou: conserte antes da próxima luta.`);
  let m = mochilaDe(u);
  // Balas: primeiro as soltas, depois abre caixas.
  let falta = uso.tiros ?? 0;
  const soltas = Math.min(e.balas, falta);
  e.balas -= soltas; falta -= soltas;
  while (falta > 0) {
    const r = remover(m, itemPorId(MUNICAO)!.nome, 1);
    if (!r.ok) break;
    m = r.mochila; e.balas += BALAS_POR_CAIXA;
    const tira = Math.min(e.balas, falta);
    e.balas -= tira; falta -= tira;
  }
  // 🚨 Arma de fogo sem licença: 30% de apreensão (a arma some, sem licença por 30 dias).
  if (uso.tiros && e.arma && EQUIPAMENTOS[e.arma]?.licenca && !temLicenca(u, agora) && sorte() < APREENSAO.chance) {
    const r = remover(m, itemPorId(e.arma)!.nome, 1);
    if (r.ok) m = r.mochila;
    linhas.push(`🚨 A polícia apareceu: **${itemPorId(e.arma)?.nome}** apreendida, e nada de licença por ${APREENSAO.dias} dias.`);
    delete e.desgaste[e.arma]; delete e.arma;
    LICENCAS.gravar(u, { ...LICENCAS.pegar(u), apreendidoAte: agora + APREENSAO.dias * DIA });
  }
  transacao(() => { MOCHILAS.gravar(u, m); EQUIPADOS.gravar(u, e); });
  return linhas;
}
