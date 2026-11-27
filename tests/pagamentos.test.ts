// Pagamentos de Onyra: a equipe confirma uma vez só; a primeira compra vem em dobro; recusar não credita.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const G = await import("../src/sistemas/pagamentos.ts");
const { gemasDe } = await import("../src/sistemas/onyra.ts");

const pedir = (topico: string, u: string, pacote: (typeof G.PACOTES)[number]["id"]) =>
  G.PAGAMENTOS.gravar(topico, { usuario: u, pacote, status: "aberto", abertoEm: Date.now() });

test("primeira compra em dobro, depois o valor do pacote; confirmar duas vezes não credita de novo", () => {
  pedir("t1", "ana", "p650");
  assert.ok(G.ehPrimeiraCompra("ana"));
  const r = G.confirmarPagamento("t1", "staff");
  assert.ok(r.ok);
  assert.equal(gemasDe("ana"), 650 * G.BONUS_DA_PRIMEIRA);
  assert.equal(G.confirmarPagamento("t1", "staff").ok, false, "uma vez só");
  assert.equal(gemasDe("ana"), 650 * G.BONUS_DA_PRIMEIRA);
  pedir("t2", "ana", "p300");
  assert.ok(G.confirmarPagamento("t2", "staff").ok);
  assert.equal(gemasDe("ana"), 650 * G.BONUS_DA_PRIMEIRA + 300, "a segunda já não dobra");
});

test("recusar não credita e fecha o pedido", () => {
  pedir("t3", "bia", "p1400");
  assert.ok(G.recusarPagamento("t3", "staff", "comprovante ilegível").ok);
  assert.equal(gemasDe("bia"), 0);
  assert.equal(G.confirmarPagamento("t3", "staff").ok, false);
  assert.ok(G.ehPrimeiraCompra("bia"), "recusado não conta como compra");
});

test("a tabela dos pacotes cabe no container", async () => {
  const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
  const t = G.telaDosPacotes("ana");
  assert.deepEqual(foraDosLimitesV2(medirV2(t.components)), []);
});
