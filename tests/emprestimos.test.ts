// Empréstimos: limite pelo salário, parcelas semanais debitadas da conta, atraso com multa e juros e nome sujo, salário
// indo para a dívida, quitar. A auditoria da economia bate em todo passo.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const J = await import("../src/sistemas/empregos.ts");
const L = await import("../src/sistemas/emprestimos.ts");
const I = await import("../src/sistemas/investimentos.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS } = await import("../src/sistemas/mochila.ts");

const bate = () => assert.equal(E.auditoria().diferenca, 0, "a auditoria tem que bater");
const t0 = Date.UTC(2026, 10, 26, 15);
const DIA = 24 * 60 * 60 * 1000;
FICHAS.gravar("a", { usuario: "a", nome: "A", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "hanazono", raca: "humano", idade: 25,
  atributos: { corpo: 9, destreza: 9, mental: 9, social: 9 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0" });
E.ligarEconomia();
E.creditarPersonagem("a");
const zerarConta = () => E.saldoDaConta("a") && E.mover("banco:a", "mibank", E.saldoDaConta("a"), "admin", "teste: conta vazia");

test("sem emprego não pega; com emprego, até 10 salários", () => {
  assert.match((L.pegar("a", 1_000, 4, t0) as { erro: string }).erro, /emprego/);
  MOCHILAS.gravar("a", { ...MOCHILAS.pegar("a")!, itens: [{ id: "celular_basico", nome: "Celular Hoshi", emoji: "📱", qtd: 1 }] });
  J.contratar("a", "konbini", { forcar: true });
  const limite = L.limiteDe("a");
  assert.ok(limite > 0);
  assert.equal(L.pegar("a", limite + 1, 4, t0).ok, false, "acima do limite");
  zerarConta();
  assert.ok(L.pegar("a", 4_000, 4, t0).ok);
  assert.equal(E.saldoDaConta("a"), 4_000);
  const e = L.emprestimoDe("a")!;
  assert.equal(e.restante, Math.ceil(4_000 * 1.12));
  assert.equal(e.parcela, Math.ceil(e.restante / 4));
  assert.equal(L.pegar("a", 1_000, 2, t0).ok, false, "um por vez");
  bate();
});

test("parcela vence e sai da conta; sem saldo: multa, juros por dia, nome sujo e sem investir", () => {
  const e = L.emprestimoDe("a")!;
  L.cobrar("a", t0 + 7 * DIA);
  assert.equal(E.saldoDaConta("a"), 4_000 - e.parcela, "primeira parcela paga");
  assert.equal(L.nomeSujo("a"), false);
  zerarConta();
  L.cobrar("a", t0 + 14 * DIA);
  const atrasado = L.emprestimoDe("a")!;
  assert.ok(L.nomeSujo("a"));
  assert.equal(atrasado.vencido, e.parcela + Math.ceil(e.parcela * L.MULTA_DE_ATRASO), "multa de 2%");
  L.cobrar("a", t0 + 15 * DIA);
  assert.equal(L.emprestimoDe("a")!.vencido, atrasado.vencido + Math.ceil(atrasado.vencido * L.JUROS_POR_DIA_DE_ATRASO), "juros de 1% no dia seguinte");
  L.cobrar("a", t0 + 15 * DIA + 1000);
  assert.equal(L.emprestimoDe("a")!.vencido, atrasado.vencido + Math.ceil(atrasado.vencido * L.JUROS_POR_DIA_DE_ATRASO), "uma vez por dia");
  assert.match((I.guardarNaPoupanca("a", 100) as { erro: string }).erro, /Nome sujo/);
  assert.equal(L.pegar("a", 500, 2, t0).ok, false);
  bate();
});

test("dinheiro que entra paga o vencido e limpa o nome; quitar paga o resto", () => {
  E.mover("mibank", "banco:a", 50_000, "admin", "teste: salário");
  L.cobrar("a", t0 + 15 * DIA + 2000);
  assert.equal(L.nomeSujo("a"), false);
  assert.equal(L.emprestimoDe("a")!.vencido, 0);
  const resto = L.emprestimoDe("a")!.restante;
  const conta = E.saldoDaConta("a");
  assert.ok(L.quitar("a", t0 + 16 * DIA).ok);
  assert.equal(L.emprestimoDe("a"), null);
  assert.equal(E.saldoDaConta("a"), conta - resto);
  bate();
});
