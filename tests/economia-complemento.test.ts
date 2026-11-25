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
  assert.equal(E.saldoDe("mibank"), 10_000_000);
  assert.equal(E.auditoria().emitido, 10_000_000);
  assert.equal(E.auditoria().diferenca, 0);
  assert.equal(E.ligarEconomia(), false, "não emite de novo");
  assert.equal(E.saldoDe("mibank"), 10_000_000);
});

test("economia ligada com 500.000 (campo inicial) recebe os 9.500.000 que faltam", () => {
  const economia = colecao<{ saldo?: number; emitido?: number; ligada?: boolean; inicial?: number }>("economia");
  economia.gravar("estado", { ligada: true, emitido: 500_000, inicial: 500_000 });
  economia.gravar("reserva", { saldo: 500_000 });
  assert.equal(E.ligarEconomia(), true);
  assert.equal(E.saldoDe("mibank"), 10_000_000);
  assert.equal(E.auditoria().diferenca, 0);
});
