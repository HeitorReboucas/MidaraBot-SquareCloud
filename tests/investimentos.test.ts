// Investimentos do MidaraPay: teto pelo celular, 0,1% ao dia pago pela reserva (uma vez por dia), prazo de
// 7 dias, resgate antecipado só total (perde o rendimento, multa de 2%). A auditoria bate em todo passo.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const I = await import("../src/sistemas/investimentos.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS } = await import("../src/sistemas/mochila.ts");

const bate = () => assert.equal(E.auditoria().diferenca, 0, "a auditoria tem que bater");
const DIA = 24 * 60 * 60 * 1000;
const t0 = Date.UTC(2026, 10, 25, 15);
FICHAS.gravar("a", { usuario: "a", nome: "A", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 7, destreza: 7, mental: 7, social: 7 }, aprovadaEm: "x", aprovadaPor: "0" });
E.prepararEconomia();
E.mover("mibank", "banco:a", 20_000, "admin", "teste: dinheiro na conta");

test("teto pelo celular e aplicação da conta", () => {
  assert.match((I.aplicar("a", 100, t0) as { erro: string }).erro, /celular/);
  MOCHILAS.gravar("a", { ...MOCHILAS.pegar("a")!, itens: [{ id: "celular_popular", nome: "Celular popular", emoji: "☎️", qtd: 1 }] });
  assert.match((I.aplicar("a", 100, t0) as { erro: string }).erro, /tier III/, "popular não investe");
  MOCHILAS.gravar("a", { ...MOCHILAS.pegar("a")!, itens: [{ id: "celular_intermediario", nome: "Celular intermediário", emoji: "📲", qtd: 1 }] });
  assert.equal(I.tetoDe("a"), 60_000);
  assert.match((I.aplicar("a", 60_001, t0) as { erro: string }).erro, /teto/);
  const naConta = E.saldoDaConta("a");
  assert.ok(I.aplicar("a", 5_000, t0).ok);
  assert.equal(E.saldoDe("investimento:a"), 5_000);
  assert.equal(E.saldoDaConta("a"), naConta - 5_000);
  bate();
});

test("rende 0,1% ao dia, uma vez por dia, pago pela reserva", () => {
  const reserva = E.saldoDe("mibank");
  assert.equal(I.renderInvestimentos(t0 + DIA), 5);
  assert.equal(I.renderInvestimentos(t0 + DIA + 1000), 0, "uma vez por dia");
  assert.equal(E.saldoDe("investimento:a"), 5_005);
  assert.equal(E.saldoDe("mibank"), reserva - 5);
  bate();
});

test("antes de 7 dias: só tudo, perde o rendimento e paga 2%", () => {
  assert.match((I.resgatar("a", 100, t0 + 2 * DIA) as { erro: string }).erro, /tudo/);
  const conta = E.saldoDaConta("a");
  const r = I.resgatar("a", 5_005, t0 + 2 * DIA);
  assert.ok(r.ok && r.perdeu === 5 && r.multa === 100 && r.recebido === 4_900);
  assert.equal(E.saldoDaConta("a"), conta + 4_900);
  assert.equal(E.saldoDe("investimento:a"), 0);
  bate();
});

test("depois de 7 dias: resgata quanto quiser, sem multa", () => {
  assert.ok(I.aplicar("a", 3_000, t0).ok);
  const conta = E.saldoDaConta("a");
  const r = I.resgatar("a", 1_000, t0 + 8 * DIA);
  assert.ok(r.ok && r.recebido === 1_000 && r.multa === 0);
  assert.equal(E.saldoDaConta("a"), conta + 1_000);
  assert.equal(E.saldoDe("investimento:a"), 2_000);
  bate();
});

test("ficha apagada: o investimento também volta para a reserva", () => {
  E.devolverAoMiBank("a");
  assert.equal(E.saldoDe("investimento:a"), 0);
  bate();
});
