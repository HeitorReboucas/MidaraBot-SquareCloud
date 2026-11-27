// Investimentos: poupança (tier II), CDB com prazo e multa, ações das empresas do servidor e MiCoin com cotação diária,
// teto do celular na soma, ganho saindo da reserva e perda voltando a ela. A auditoria bate em todo passo.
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
E.mover("mibank", "banco:a", 100_000, "admin", "teste: dinheiro na conta");
const celular = (id: string, nome: string) => MOCHILAS.gravar("a", { ...MOCHILAS.pegar("a")!, itens: [{ id, nome, emoji: "📱", qtd: 1 }] });
const ok = (r: { ok: boolean; erro?: string }) => assert.ok(r.ok, r.erro);

test("poupança no tier II, o resto no III; teto na soma", () => {
  assert.equal(I.guardarNaPoupanca("a", 100).ok, false, "sem celular");
  celular("celular_popular", "Celular Tsuki");
  ok(I.guardarNaPoupanca("a", 4_000));
  assert.equal(I.abrirCdb("a", 1_000, 7, t0).ok, false, "CDB pede tier III");
  assert.match((I.guardarNaPoupanca("a", 7_000) as { erro: string }).erro, /teto/);
  celular("celular_intermediario", "Celular Taiyo");
  assert.equal(I.espacoNoTeto("a"), 56_000);
  ok(I.tirarDaPoupanca("a", 1_000));
  assert.equal(I.carteiraDe("a").poupanca, 3_000);
  bate();
});

test("CDB: rende pelo prazo, antecipado perde o rendimento e paga 2%, vencido volta sozinho", () => {
  ok(I.abrirCdb("a", 10_000, 7, t0));
  ok(I.abrirCdb("a", 10_000, 90, t0));
  assert.equal(I.abrirCdb("a", 100, 30, t0).ok, false, "mínimo");
  const pago = I.renderInvestimentos(t0 + DIA);
  assert.equal(pago, Math.floor(3_000 * I.POUPANCA_POR_DIA) + 10 + 16);
  assert.equal(I.renderInvestimentos(t0 + DIA + 1000), 0, "uma vez por dia");
  const longo = I.carteiraDe("a").cdbs.find((x) => x.dias === 90)!;
  const conta = E.saldoDaConta("a");
  ok(I.resgatarCdb("a", longo.id, t0 + 2 * DIA));
  assert.equal(E.saldoDaConta("a"), conta + 10_000 - 200, "perde os 16 e paga 200");
  bate();
  const antes = E.saldoDaConta("a");
  I.renderInvestimentos(t0 + 8 * DIA);
  assert.equal(I.carteiraDe("a").cdbs.length, 0, "o de 7 dias venceu");
  assert.ok(E.saldoDaConta("a") > antes + 10_000, `${E.saldoDaConta("a") - antes}`);
  bate();
});

test("ações: comprar com taxa, a cotação muda uma vez por dia, venda com lucro paga a reserva e com prejuízo devolve", () => {
  const e = I.EMPRESAS_DA_BOLSA()[0]!;
  const ativo = I.ativoDaAcao(e.id);
  const preco = I.cotacaoDe(ativo).preco;
  const conta = E.saldoDaConta("a");
  ok(I.comprar("a", ativo, 10));
  const custo = Math.ceil(10 * preco);
  assert.equal(E.saldoDaConta("a"), conta - custo - Math.max(1, Math.ceil(custo * I.TAXA_ACOES)));
  bate();
  // Sobe 20% (de mentira): vender metade dá lucro, pago pela reserva.
  I.COTACOES.gravar(ativo, { ...I.cotacaoDe(ativo), preco: preco * 1.2 });
  const reserva = E.saldoDe("mibank");
  ok(I.vender("a", ativo, 5));
  assert.ok(E.saldoDe("mibank") < reserva, "a reserva pagou o lucro (menos a taxa)");
  bate();
  // Cai pela metade: vender o resto devolve a perda à reserva.
  I.COTACOES.gravar(ativo, { ...I.cotacaoDe(ativo), preco: preco * 0.5 });
  ok(I.vender("a", ativo, Infinity));
  assert.equal(I.carteiraDe("a").acoes[e.id], undefined);
  bate();
});

test("MiCoin: compra por valor (fração), oscila mais; cotações limitadas por dia", () => {
  ok(I.comprar("a", I.ATIVO_MICOIN, 2_500));
  assert.ok(I.carteiraDe("a").micoin.qtd > 0 && I.carteiraDe("a").micoin.qtd < 3);
  bate();
  const c = I.cotacaoDe(I.ATIVO_MICOIN);
  for (let d = 0; d < 50; d++) {
    assert.ok(Math.abs(I.retornoDaMicoin(c, `x${d}`)) <= I.LIMITE_MICOIN);
    assert.ok(Math.abs(I.retornoDaAcao(c, { dia: 1e9, media: 0 }, `y${d}`)) <= I.LIMITE_ACAO);
  }
  assert.ok(I.atualizarCotacoes(t0 + 20 * DIA));
  assert.equal(I.atualizarCotacoes(t0 + 20 * DIA + 1000), false);
  ok(I.vender("a", I.ATIVO_MICOIN, Infinity));
  bate();
});

test("investimento antigo vira CDB de 7 dias; ficha apagada zera a carteira", () => {
  FICHAS.gravar("b", { ...FICHAS.pegar("a")!, usuario: "b" });
  E.mover("mibank", "investimento:b", 2_000, "admin", "teste: investimento antigo");
  E.INVESTIMENTOS.gravar("b", { ...E.investimentoDe("b"), principal: 2_000, desde: t0 });
  assert.equal(I.carteiraDe("b").cdbs[0]?.valor, 2_000);
  E.devolverAoMiBank("b");
  assert.equal(I.carteiraDe("b").cdbs.length, 0);
  bate();
});

test("ações: quem tem a ação (ou trabalha lá) não mexe no preço gastando na loja; salário e reposição não contam", () => {
  celular("celular_intermediario", "Celular Taiyo");
  const e = I.EMPRESAS_DA_BOLSA()[1]!;
  const agora = Date.now();
  const mov = () => I.movimentoDasEmpresas(agora + 1000).get(e.id)?.dia ?? 0;
  const antes = mov();
  ok(I.comprar("a", I.ativoDaAcao(e.id), 5));
  E.mover("banco:a", `empresa:${e.id}`, 10_000, "compra", "teste: bombear a ação");
  E.mover(`empresa:${e.id}`, "mibank", 5_000, "fornecedor", "teste: repor estoque");
  E.mover("mibank", `empresa:${e.id}`, 5_000, "caixa", "teste: caixa");
  assert.equal(mov(), antes, "a compra de quem tem a ação não conta");
  // Quem não tem a ação compra: conta.
  E.mover("mibank", "banco:b", 1_000, "admin", "teste");
  E.mover("banco:b", `empresa:${e.id}`, 1_000, "compra", "teste: cliente de verdade");
  assert.equal(mov(), antes + 1_000);
  ok(I.vender("a", I.ativoDaAcao(e.id), Infinity));
  bate();
});
