// Conta de admin (pedido do dono, 28/11/2026): em toda cidade, dinheiro infinito SEM quebrar a economia fechada
// (a auditoria bate sempre), fora do ranking, sem limite de mochila e com o corpo sempre cheio.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const J = await import("../src/sistemas/empregos.ts");
const L = await import("../src/sistemas/lojas.ts");
const { CONTAS_ADMIN, SALDO_DE_ADMIN } = await import("../src/sistemas/conta-admin.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { mochilaDe } = await import("../src/sistemas/mochila.ts");
const { ranking } = await import("../src/sistemas/banco.ts");
const { cargosDeLocal, estaNaCidade } = await import("../src/sistemas/viagem.ts");
const { CIDADES, ESCOLAS } = await import("../src/data/cidades.ts");
const N = await import("../src/sistemas/necessidades.ts");
const { tierDe } = await import("../src/sistemas/celular/dados.ts");

const bate = () => assert.equal(E.auditoria().diferenca, 0, "a auditoria tem que bater");
const ficha = (u: string) => FICHAS.gravar(u, {
  usuario: u, nome: u, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "hanazono", raca: "humano", idade: 18,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 7, destreza: 7, mental: 7, social: 7 }, aprovadaEm: "x", aprovadaPor: "0",
});
const ligar = (u: string) => { E.devolverAoMiBank(u); CONTAS_ADMIN.gravar(u, { desde: new Date().toISOString(), por: "0" }); };

test("dinheiro infinito sem criar Mi-Yen: loja de graça, jogador recebe da reserva e paga à reserva", () => {
  E.prepararEconomia();
  J.abrirEmpresas();
  ficha("adm");
  ficha("jog");
  E.creditarPersonagem("adm");
  E.creditarPersonagem("jog");
  ligar("adm");
  bate();
  assert.equal(E.saldoDe("carteira:adm"), SALDO_DE_ADMIN);
  assert.equal(E.saldoDaConta("adm"), SALDO_DE_ADMIN);

  const loja = "konbini";
  const id = L.prateleira(loja)[0]!.id;
  const [caixa, reserva, estoque] = [E.saldoDe(`empresa:${loja}`), E.saldoDe("mibank"), L.prateleira(loja)[0]!.estoque];
  const r = L.comprar("adm", loja, id, 3, "balcao", "carteira");
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(mochilaDe("adm").itens.find((x) => x.id === id)?.qtd, 3, "o item chega");
  assert.equal(E.saldoDe(`empresa:${loja}`), caixa, "o caixa da loja não muda");
  assert.equal(E.saldoDe("mibank"), reserva, "a reserva não muda");
  assert.equal(L.prateleira(loja)[0]!.estoque, estoque, "o estoque não cai");
  bate();

  const [jog, res2] = [E.saldoDe("carteira:jog"), E.saldoDe("mibank")];
  E.mover("banco:adm", "carteira:jog", 500, "transferencia", "teste");
  assert.equal(E.saldoDe("carteira:jog"), jog + 500, "o jogador recebe");
  assert.equal(E.saldoDe("mibank"), res2 - 500, "da reserva");
  E.mover("carteira:jog", "banco:adm", 200, "transferencia", "teste");
  assert.equal(E.saldoDe("carteira:jog"), jog + 300);
  assert.equal(E.saldoDe("mibank"), res2 - 300, "o que paga à conta de admin vai para a reserva");
  E.mover("mibank", "banco:adm", 1000, "salario", "teste");
  assert.equal(E.saldoDe("mibank"), res2 - 300, "sistema → conta de admin: nada se move");
  bate();
});

test("fora do ranking, em todas as cidades, corpo cheio, mochila sem limite e celular tier IV", () => {
  assert.ok(!ranking().some((x) => x.usuario === "adm"));
  assert.ok(ranking().some((x) => x.usuario === "jog"));
  const locais = cargosDeLocal("adm");
  for (const r of [...CIDADES, ...ESCOLAS]) assert.ok(locais.includes(`loc_${r.chave}`), r.chave);
  assert.ok(CIDADES.every((c) => estaNaCidade("adm", c.chave)));
  assert.ok(!estaNaCidade("jog", "osaka"));
  N.gastarAgora("adm", 100_000);
  const n = N.necessidadesDe("adm");
  assert.deepEqual([n.fome, n.sede, N.energiaDe(n), N.higieneDe(n), N.danoDe(n)], [100, 100, 100, 100, 0]);
  assert.equal(N.impedimento("adm", "trabalhar"), null);
  assert.equal(tierDe("adm"), 4);
  assert.equal(tierDe("jog"), 0);
});
