// A reserva inicial subiu de 200.000 para 500.000 e depois para 10.000.000 (pedido do dono, 25/11/2026): uma economia já
// ligada com o valor antigo recebe a diferença, uma vez, como emissão (a auditoria continua batendo).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const { colecao } = await import("../src/data/banco.ts");
const E = await import("../src/sistemas/economia.ts");

test("economia ligada com 200.000 recebe a diferença, uma vez", () => {
  // Como estava o banco do servidor antes: ligada, 200.000 emitidos, tudo na reserva.
  const economia = colecao<{ saldo?: number; emitido?: number; ligada?: boolean }>("economia");
  economia.gravar("estado", { ligada: true, emitido: 200_000 });
  economia.gravar("reserva", { saldo: 200_000 });
  assert.equal(E.auditoria().diferenca, 0);
  assert.equal(E.ligarEconomia(), true);
  assert.equal(E.saldoDe("mibank"), E.EMISSAO_INICIAL);
  assert.equal(E.auditoria().emitido, E.EMISSAO_INICIAL);
  assert.equal(E.auditoria().diferenca, 0);
  assert.equal(E.ligarEconomia(), false, "não emite de novo");
  assert.equal(E.saldoDe("mibank"), E.EMISSAO_INICIAL);
});

test("economia ligada com 10 milhões (campo inicial) recebe o que falta para 100 milhões", () => {
  const economia = colecao<{ saldo?: number; emitido?: number; ligada?: boolean; inicial?: number }>("economia");
  economia.gravar("estado", { ligada: true, emitido: 10_000_000, inicial: 10_000_000 });
  economia.gravar("reserva", { saldo: 10_000_000 });
  assert.equal(E.ligarEconomia(), true);
  assert.equal(E.saldoDe("mibank"), 100_000_000);
  assert.equal(E.auditoria().diferenca, 0);
});
