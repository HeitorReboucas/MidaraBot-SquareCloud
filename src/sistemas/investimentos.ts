// INVESTIMENTOS no MidaraPay (pedido do dono, 25/11/2026: renda passiva MUITO baixa, pelo celular).
//
//   - O dinheiro aplicado sai da conta e vai para a conta `investimento:<usuário>` do livro-razão (a
//     auditoria conta ele): nada nasce nem some.
//   - Rende 0,1% ao dia, uma vez por dia (Brasília). O rendimento SAI DA RESERVA do MiBank; reserva sem
//     dinheiro, não rende naquele dia.
//   - Prazo de 7 dias desde a última aplicação. Antes dele, só dá para resgatar TUDO, perdendo o rendimento
//     e pagando 2% de multa sobre o que foi aplicado (os dois voltam para a reserva).
//   - Teto pelo celular: só o intermediário (III, M¥ 60.000) e o top de linha (IV, M¥ 150.000) investem.

import { transacao } from "../data/banco.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { tierDe } from "./celular/dados.ts";
import { INVESTIMENTOS, SemSaldo, investimentoDe, mover, saldoDe } from "./economia.ts";

export const TAXA_POR_DIA = 0.001;
export const PRAZO_MS = 7 * 24 * 60 * 60 * 1000;
export const MULTA = 0.02;
/** Teto aplicado por tier (pedido do dono, 25/11/2026): só o intermediário (III) e o top (IV) investem. */
export const TETO_POR_TIER = [0, 0, 0, 60_000, 150_000] as const;

export const tetoDe = (u: string) => TETO_POR_TIER[tierDe(u)] ?? 0;
export const liberado = (u: string, agora = Date.now()) => agora - investimentoDe(u).desde >= PRAZO_MS;
/** Rendimento de amanhã com o saldo de hoje (para mostrar). */
export const rendimentoDoDia = (saldo: number) => Math.floor(saldo * TAXA_POR_DIA);

export type Resultado = { ok: true } | { ok: false; erro: string };

/** Aplica `valor` da conta. Recomeça o prazo de 7 dias. */
export function aplicar(u: string, valor: number, agora = Date.now()): Resultado {
  const teto = tetoDe(u);
  if (!teto) return { ok: false, erro: "Investir pede um celular intermediário (tier III) ou melhor." };
  if (!Number.isInteger(valor) || valor < 1) return { ok: false, erro: "Digite um valor inteiro a partir de M¥ 1." };
  const inv = investimentoDe(u);
  if (inv.saldo + valor > teto) return { ok: false, erro: `O teto do seu celular é M¥ ${teto.toLocaleString("pt-BR")} aplicados (você já tem M¥ ${inv.saldo.toLocaleString("pt-BR")}).` };
  try {
    transacao(() => {
      mover(`banco:${u}`, `investimento:${u}`, valor, "aplicacao", "Aplicação no MidaraPay");
      const depois = investimentoDe(u);
      INVESTIMENTOS.gravar(u, { ...depois, principal: depois.principal + valor, desde: agora });
    });
    return { ok: true };
  } catch (e) {
    if (e instanceof SemSaldo) return { ok: false, erro: e.message };
    throw e;
  }
}

/** O que um resgate antecipado (antes de 7 dias) custa: o rendimento e a multa sobre o aplicado. */
export function custoAntecipado(u: string) {
  const inv = investimentoDe(u);
  const perde = Math.max(0, inv.saldo - inv.principal);
  const multa = Math.ceil(Math.min(inv.principal, inv.saldo) * MULTA);
  return { perde, multa, recebe: Math.max(0, inv.saldo - perde - multa) };
}

export type Resgate = { ok: true; recebido: number; perdeu: number; multa: number } | { ok: false; erro: string };

/** Resgata para a conta. Antes do prazo, só tudo (com a perda do rendimento e a multa). */
export function resgatar(u: string, valor: number, agora = Date.now()): Resgate {
  const inv = investimentoDe(u);
  if (!inv.saldo) return { ok: false, erro: "Você não tem nada investido." };
  if (!Number.isInteger(valor) || valor < 1 || valor > inv.saldo) return { ok: false, erro: `Digite um valor de 1 a ${inv.saldo.toLocaleString("pt-BR")}.` };
  const antes = !liberado(u, agora);
  if (antes && valor !== inv.saldo) return { ok: false, erro: "Antes dos 7 dias só dá para resgatar tudo (com multa)." };
  return transacao(() => {
    if (antes) {
      const { perde, multa, recebe } = custoAntecipado(u);
      if (perde) mover(`investimento:${u}`, "mibank", perde, "multa", "Resgate antecipado: o rendimento volta para a reserva");
      if (multa) mover(`investimento:${u}`, "mibank", multa, "multa", "Resgate antecipado: multa de 2%");
      if (recebe) mover(`investimento:${u}`, `banco:${u}`, recebe, "resgate", "Resgate do investimento (antecipado)");
      INVESTIMENTOS.gravar(u, { ...investimentoDe(u), principal: 0 });
      return { ok: true as const, recebido: recebe, perdeu: perde, multa };
    }
    mover(`investimento:${u}`, `banco:${u}`, valor, "resgate", "Resgate do investimento");
    const depois = investimentoDe(u);
    INVESTIMENTOS.gravar(u, { ...depois, principal: Math.min(depois.principal, depois.saldo) });
    return { ok: true as const, recebido: valor, perdeu: 0, multa: 0 };
  });
}

/** Uma vez por dia (Brasília): cada investimento rende 0,1%, pago pela reserva. Devolve o total pago. */
export function renderInvestimentos(agora = Date.now()): number {
  const dia = hojeEmBrasilia(new Date(agora)).chave;
  let total = 0;
  for (const [u, inv] of INVESTIMENTOS.todos()) {
    if (!inv.saldo || inv.ultimoDia === dia) continue;
    const juros = rendimentoDoDia(inv.saldo);
    transacao(() => {
      const paga = juros > 0 && saldoDe("mibank") >= juros;
      if (paga) mover("mibank", `investimento:${u}`, juros, "rendimento", "Rendimento do dia (0,1%)");
      const depois = investimentoDe(u);
      INVESTIMENTOS.gravar(u, { ...depois, ultimoDia: dia, rendido: depois.rendido + (paga ? juros : 0) });
      if (paga) total += juros;
    });
  }
  return total;
}
