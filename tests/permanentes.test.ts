// 💎 Pago com Onyra é permanente (pedido do dono, 30/11/2026): na troca de personagem e no reset, o que foi pago vai para o
// cofre da conta e o personagem novo recebe de volta (bilhetes, Dotes comprados, Escolhas pagas, Destinos pagos, e pode
// manter a raça e o potencial pagos). O 🗄️ Slot de Destino e a Onyra já são da conta.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const R = await import("../src/sistemas/reset.ts");
const { FICHAS, RASCUNHOS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS, mochilaDe, darDoCatalogo } = await import("../src/sistemas/mochila.ts");
const { PREMIUM } = await import("../src/sistemas/onyra.ts");
const { PRECO_DO_ROLL, PRECO_DO_SLOT } = await import("../src/data/destinos.ts");
const D = await import("../src/sistemas/destino.ts");
const X = await import("../src/sistemas/dotes.ts");
const P = await import("../src/sistemas/permanentes.ts");
const N = await import("../src/sistemas/ficha/nascimento.ts");
const { colecao } = await import("../src/data/banco.ts");
const IMPULSOS = colecao<Record<string, number>>("impulsos");

const A = "333333333333333333";
const ficha = (u: string, extra: object = {}) => FICHAS.gravar(u, {
  usuario: u, nome: "Antigo", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "elfo", idade: 30,
  atributos: { corpo: 2, destreza: 3, mental: 4, social: 3 }, potencial: { corpo: 6, destreza: 9, mental: 12, social: 9 }, aprovadaEm: "x", aprovadaPor: "0",
  ...extra,
});

test("troca/reset: o pago vai para o cofre e o personagem novo recebe de volta", () => {
  E.ligarEconomia();
  ficha(A, { pago: true });
  E.creditarPersonagem(A);
  PREMIUM.gravar(A, { gemas: PRECO_DO_SLOT + PRECO_DO_ROLL });
  // 🌠 Destino de roll pago, ativo; o de nascimento vai para o slot.
  D.definirDestino(A, "lider_nato");
  assert.ok(D.comprarSlot(A).ok);
  assert.ok(D.rolarDestinos(A, "onyra", () => 0.99).ok);
  const pago = D.contaDoDestino(A).pendente!.opcoes[0]!;
  assert.ok(D.decidirDestino(A, "s0").ok);
  assert.deepEqual(D.estadoDoDestino(A)!.pagos, [pago]);
  // 🎟️ bilhete na mochila, bilhete ATIVO, 🧩 Dote da caixa e Escolha paga.
  const b = darDoCatalogo(mochilaDe(A), "impulso_xp", 2);
  assert.ok(b.ok);
  MOCHILAS.gravar(A, b.mochila);
  IMPULSOS.gravar(A, { xp: Date.now() + 3_600_000 });
  X.nascerComDotes(A, ["carismatico", "organizado"]);
  X.desbloquear(A, ["sortudo"]);
  X.marcarComprado(A, "sortudo");
  X.darEscolha(A, "livre", "Essência", undefined, undefined, true);
  X.darEscolha(A, "nivel", "nível 5");

  R.resetarDados(A);
  assert.ok(!FICHAS.pegar(A));
  const c = P.permanentesDe(A);
  assert.deepEqual(c.bilhetes, { impulso_xp: 2 });
  assert.deepEqual(c.destinos, [pago], "só o Destino pago (o de nascimento no slot não)");
  assert.equal(c.escolhas?.length, 1, "só a Escolha paga");
  assert.equal(c.antigo?.raca, "elfo");
  assert.ok(IMPULSOS.pegar(A)?.xp, "o bilhete ativo continua");
  assert.equal(D.contaDoDestino(A).slot, true, "o slot é da conta");

  // A ficha nova pode manter a raça e o potencial pagos.
  const r0 = RASCUNHOS.gravar(A, { usuario: A, tipo: "criacao", status: "preenchendo", criadoEm: "x" });
  assert.equal(N.racaParaManter(r0)?.raca, "elfo");
  const r1 = N.manterRacaPaga(r0)!;
  assert.equal(r1.raca, "elfo");
  assert.equal(r1.potencial?.mental, 12);
  assert.ok(r1.manteve);
  assert.equal(N.racaParaManter(r1), null, "escolheu, não volta");

  // Aprovada: nasce com um Destino qualquer e recebe o resto de volta.
  ficha(A, { nome: "Novo", pago: true });
  N.nascerPersonagem(A, { ...r1, destino: "lider_nato", dotes: ["carismatico", "organizado"] });
  assert.equal(mochilaDe(A).itens.find((x) => x.id === "impulso_xp")?.qtd, 2);
  assert.ok(X.dotesDe(A).colecao.includes("sortudo"), "Dote comprado volta");
  assert.equal(X.dotesDe(A).escolhas?.filter((e) => e.paga).length, 1, "Escolha paga volta");
  assert.deepEqual(P.permanentesDe(A).destinos, [pago], "o Destino pago espera o resgate");
  assert.equal(P.permanentesDe(A).bilhetes, undefined);
  assert.equal(P.permanentesDe(A).antigo, undefined);

  // Resgate: o pago fica ativo, sem custo; o de nascimento (não pago) vai para o slot vazio.
  const g = D.resgatarDoCofre(A, pago);
  assert.ok(g.ok && g.foiPara === "slot");
  assert.equal(D.destinoDe(A)!.chave, pago);
  assert.equal(D.estadoDoDestino(A)!.guardado, "lider_nato");
  assert.deepEqual(D.estadoDoDestino(A)!.pagos, [pago]);
  assert.equal(P.permanentesDe(A).destinos, undefined);
  assert.equal(D.resgatarDoCofre(A, pago).ok, false);
});

test("herdar na ficha um Destino que está no cofre tira ele de lá e continua pago", () => {
  const u = "444444444444444444";
  P.PERMANENTES.gravar(u, { destinos: ["lider_nato"] });
  ficha(u);
  N.nascerPersonagem(u, { usuario: u, tipo: "criacao", status: "pendente", criadoEm: "x", destino: "lider_nato" });
  assert.equal(P.permanentesDe(u).destinos, undefined);
  assert.deepEqual(D.estadoDoDestino(u)!.pagos, ["lider_nato"]);
});

test("sem nada pago, o cofre fica vazio e a ficha nova não oferece manter", () => {
  const u = "555555555555555555";
  ficha(u);
  R.resetarDados(u);
  assert.ok(!P.PERMANENTES.pegar(u));
  assert.equal(N.racaParaManter({ usuario: u, tipo: "criacao", status: "preenchendo", criadoEm: "x" }), null);
});
