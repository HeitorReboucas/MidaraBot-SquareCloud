// Uma cópia do bot no ar: a trava é uma batida de ponto no banco que vence sozinha (nada de bot.pid para apagar à mão).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const { outraCopia, pegarTrava, TRAVA, VENCE_MS } = await import("../src/sistemas/instancia.ts");

test("batida recente de outro processo segura; vencida, do próprio processo ou sem trava, não", () => {
  const agora = 1_000_000;
  assert.ok(outraCopia({ pid: 7, batida: agora - 5_000 }, 20, agora), "outra cópia viva");
  assert.equal(outraCopia({ pid: 7, batida: agora - VENCE_MS }, 20, agora), null, "morreu sem soltar: vence");
  assert.equal(outraCopia({ pid: 20, batida: agora }, 20, agora), null, "é este processo");
  assert.equal(outraCopia(undefined, 20, agora), null, "ninguém no ar");
});

test("pegarTrava liga na hora com a trava vencida e grava o processo", async () => {
  TRAVA.gravar("bot", { pid: 7, batida: Date.now() - VENCE_MS - 1 });
  await pegarTrava(42);
  assert.equal(TRAVA.pegar("bot")?.pid, 42);
});

test("pegarTrava nunca espera para sempre: passado o limite, liga mesmo com outra cópia batendo ponto", async () => {
  TRAVA.gravar("bot", { pid: 7, batida: Date.now() });
  await pegarTrava(43, 0);
  assert.equal(TRAVA.pegar("bot")?.pid, 43);
});
