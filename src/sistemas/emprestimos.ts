// EMPRÉSTIMOS do MiBank (economia, etapa final; decidido com o dono em 26/11/2026). O dinheiro sai da RESERVA do MiBank e
// os juros voltam para ela (um sumidouro). Um empréstimo por vez.
//
//   - LIMITE pelo salário (como o consignado): até 10 salários do cargo atual (principal + meio período, que paga metade).
//     Sem emprego, sem empréstimo.
//   - PRAZOS fixos: 2, 4 ou 8 semanas, com juros TOTAIS de 5%, 12% e 25%. Parcela semanal igual, debitada sozinha da conta.
//   - ATRASO (conta sem saldo no vencimento): multa de 2% sobre a parcela, juros de 1% ao dia sobre o que está vencido, o
//     salário que cair vai direto para a dívida (a cobrança roda logo depois do salário e na rotina) e "nome sujo": sem
//     empréstimo novo nem investimento novo enquanto houver parcela vencida.
//   - QUITAR: paga o que falta de uma vez (o total com juros, sem desconto).

import { colecao, transacao } from "../data/banco.ts";
import { empresaPorId } from "../data/empresas.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { SemSaldo, mover, saldoDaConta, saldoDe } from "./economia.ts";
import { FATOR_MEIO_PERIODO, cargosDe, empregoDe } from "./empregos.ts";
import { FICHAS } from "./ficha/dados.ts";
import { ganharConquistas } from "./missoes.ts";

export const SEMANA = 7 * 24 * 60 * 60 * 1000;
export const SALARIOS_DE_LIMITE = 10;
export const PRAZOS = { 2: 0.05, 4: 0.12, 8: 0.25 } as const;
export type Prazo = keyof typeof PRAZOS;
export const MULTA_DE_ATRASO = 0.02;
export const JUROS_POR_DIA_DE_ATRASO = 0.01;
export const MINIMO = 500;

export interface Emprestimo {
  valor: number;
  semanas: Prazo;
  /** O que falta pagar (com juros, multa e juros de atraso). */
  restante: number;
  parcela: number;
  /** Vencimento da próxima parcela (ms). */
  proxima: number;
  /** Parcelas já vencidas e não pagas (com multa e juros de atraso). */
  vencido: number;
  /** Desde quando há parcela vencida (nome sujo). */
  atrasoDesde?: number;
  /** Último dia (Brasília) em que o juro de atraso entrou. */
  ultimoJuro?: string;
  desde: number;
}
export const EMPRESTIMOS = colecao<Emprestimo>("emprestimos");
export const emprestimoDe = (u: string) => EMPRESTIMOS.pegar(u);
export const nomeSujo = (u: string) => !!emprestimoDe(u)?.atrasoDesde;

/** Salário de um turno somando as duas vagas (o meio período paga metade). */
export function salarioDe(u: string): number {
  let total = 0;
  for (const v of ["principal", "meio"] as const) {
    const emp = empregoDe(u, v);
    const e = empresaPorId(emp?.empresa);
    const c = e && emp ? cargosDe(e)[emp.cargo] : null;
    if (c) total += Math.round(c.salario * (v === "meio" ? FATOR_MEIO_PERIODO : 1));
  }
  return total;
}
export const limiteDe = (u: string) => salarioDe(u) * SALARIOS_DE_LIMITE;

export type Resultado = { ok: true; frase: string } | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });
const m = (n: number) => `M¥ ${n.toLocaleString("pt-BR")}`;

/** Quanto se paga no total e por semana. */
export function simular(valor: number, semanas: Prazo) {
  const total = Math.ceil(valor * (1 + PRAZOS[semanas]));
  return { total, parcela: Math.ceil(total / semanas) };
}

export function pegar(u: string, valor: number, semanas: Prazo, agora = Date.now()): Resultado {
  if (!FICHAS.pegar(u)) return erro("Você ainda não tem ficha aprovada.");
  if (!(semanas in PRAZOS)) return erro("Prazo inválido.");
  if (emprestimoDe(u)) return erro("Você já tem um empréstimo: quite ele antes de pegar outro.");
  const limite = limiteDe(u);
  if (!limite) return erro("O empréstimo é pelo salário: precisa de um emprego.");
  if (!Number.isInteger(valor) || valor < MINIMO || valor > limite) return erro(`Digite um valor inteiro de ${m(MINIMO)} a ${m(limite)} (10 salários).`);
  if (saldoDe("mibank") < valor) return erro("O MiBank está sem dinheiro para emprestar agora.");
  const { total, parcela } = simular(valor, semanas);
  return transacao(() => {
    mover("mibank", `banco:${u}`, valor, "emprestimo", `Empréstimo de ${semanas} semanas`);
    EMPRESTIMOS.gravar(u, { valor, semanas, restante: total, parcela, proxima: agora + SEMANA, vencido: 0, desde: agora });
    return { ok: true as const, frase: `${m(valor)} na sua conta. Você paga ${semanas}× ${m(parcela)} (total ${m(total)}), uma por semana.` };
  });
}

/**
 * Vence as parcelas que chegaram, põe multa e juros de atraso e cobra o que der da conta. Roda na rotina e logo depois de
 * cada salário (assim o salário vai direto para a dívida). Devolve quanto cobrou.
 */
export function cobrar(u: string, agora = Date.now()): number {
  const e = emprestimoDe(u);
  if (!e) return 0;
  return transacao(() => {
    const x = { ...e };
    // Parcelas que venceram.
    while (agora >= x.proxima && x.vencido < x.restante) {
      x.vencido = Math.min(x.restante, x.vencido + x.parcela);
      x.proxima += SEMANA;
    }
    const pagar = (valor: number) => {
      if (valor <= 0) return 0;
      mover(`banco:${u}`, "mibank", valor, "emprestimo", "Parcela do empréstimo");
      x.restante -= valor;
      x.vencido -= valor;
      return valor;
    };
    let pago = pagar(Math.min(x.vencido, saldoDaConta(u)));
    if (x.vencido > 0) {
      // Atrasou agora: multa uma vez. Já atrasado: juros uma vez por dia.
      const dia = hojeEmBrasilia(new Date(agora)).chave;
      if (!x.atrasoDesde) {
        const multa = Math.ceil(x.vencido * MULTA_DE_ATRASO);
        x.atrasoDesde = agora;
        x.ultimoJuro = dia;
        x.vencido += multa;
        x.restante += multa;
      } else if (x.ultimoJuro !== dia) {
        const juros = Math.ceil(x.vencido * JUROS_POR_DIA_DE_ATRASO);
        x.ultimoJuro = dia;
        x.vencido += juros;
        x.restante += juros;
      }
    } else {
      delete x.atrasoDesde;
      delete x.ultimoJuro;
    }
    if (x.restante <= 0) {
      EMPRESTIMOS.apagar(u);
      ganharConquistas(u, ["m_quitou"], agora); // marco: quitou um empréstimo
    }
    else EMPRESTIMOS.gravar(u, x);
    return pago;
  });
}

/** Paga tudo o que falta, da conta. */
export function quitar(u: string, agora = Date.now()): Resultado {
  cobrar(u, agora);
  const e = emprestimoDe(u);
  if (!e) return { ok: true, frase: "Você não deve nada ao MiBank." };
  try {
    transacao(() => {
      mover(`banco:${u}`, "mibank", e.restante, "emprestimo", "Empréstimo quitado");
      EMPRESTIMOS.apagar(u);
      ganharConquistas(u, ["m_quitou"], agora);
    });
  } catch (x) {
    if (x instanceof SemSaldo) return erro(`Para quitar, precisa de ${m(e.restante)} na conta.`);
    throw x;
  }
  return { ok: true, frase: `Empréstimo quitado: ${m(e.restante)}. Seu nome está limpo.` };
}

/** Rotina: cobra todo mundo que deve. */
export function rotinaDosEmprestimos(agora = Date.now()): number {
  let n = 0;
  for (const [u] of EMPRESTIMOS.todos()) n += cobrar(u, agora);
  return n;
}
