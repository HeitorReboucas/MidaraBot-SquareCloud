// 🔎 Os detalhes da loja premium são IMAGENS (pedido do dono, 30/11/2026: "fazer tela pra tudo que tu clicar pra ver mais
// informações na loja premium"): cada assunto do menu sai com a imagem anexada e cabe no container.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const L = await import("../src/sistemas/loja-detalhes.ts");
const { foraDosLimitesV2, medirV2 } = await import("../src/ui/container.ts");

test("todo assunto do 🔎 Ver os detalhes de… sai em imagem, dentro dos limites", async () => {
  for (const a of L.ASSUNTOS) {
    const p = await L.telaDo(a.valor) as unknown as { files?: { name?: string }[]; components: unknown[] };
    assert.equal(p.files?.length, 1, `${a.valor}: uma imagem`);
    assert.match(String(p.files![0]!.name), /\.webp$/, a.valor);
    assert.deepEqual(foraDosLimitesV2(medirV2(p.components as never)), [], a.valor);
  }
});
