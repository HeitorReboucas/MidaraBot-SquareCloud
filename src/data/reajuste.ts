// REAJUSTE DE PREÇOS (pedido do dono, 26/11/2026: "todos os preços aumentam em 25%, arredondados para um número não muito
// quebrado"). Só PREÇOS: itens e lojas, celulares, veículos, moradias, obras, contas da casa, IPTU, hotel, passagens,
// combustível, manutenção, passe, mensalidades e lavanderia. Salários, investimentos, reserva e dinheiro inicial NÃO mudam.
// As tabelas guardam o valor de antes e passam por `reajustado`; para um reajuste novo, mude só o REAJUSTE.

export const REAJUSTE = 1.25;

/** Arredonda para um número "redondo" pelo tamanho: 1, 5, 10, 50, 500 ou 5.000. */
export function redondo(x: number): number {
  const passo = x < 20 ? 1 : x < 100 ? 5 : x < 1_000 ? 10 : x < 10_000 ? 50 : x < 100_000 ? 500 : 5_000;
  return Math.round(x / passo) * passo;
}

/** O preço de antes com o reajuste (0 continua 0). */
export const reajustado = (x: number) => (x > 0 ? redondo(x * REAJUSTE) : x);
/** O mesmo para uma tabela por distância/nível (null continua null). */
export const reajustarTabela = <T extends Record<string, number | null>>(t: T): T =>
  Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v === null ? null : reajustado(v)])) as T;
