// Comandos de barra montam sem erro e seguem a regra: tudo é subcomando de um grupo
// (a única exceção é o /perfil dos membros, pedido do dono).
// O banco guarda e lê documentos (em memória).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";

test("todo comando é /raiz grupo subcomando e monta sem erro", async () => {
  const { COMANDOS, comandosEmJson } = await import("../src/comandos/index.ts");
  const json = comandosEmJson();
  assert.equal(json.length, COMANDOS.length);
  for (const c of json) {
    if (c.name === "perfil") continue; // exceção: comando simples de membro
    assert.ok(c.options?.length, `/${c.name} sem grupos`);
    for (const g of c.options ?? []) {
      assert.equal(g.type, 2, `/${c.name} ${g.name}: opção solta na raiz (tem que ser grupo)`);
      assert.ok("options" in g && g.options?.length, `/${c.name} ${g.name} sem subcomandos`);
    }
  }
  assert.deepEqual(json.map((c) => c.name), ["admin", "perfil"]);
  const perfil = json.find((c) => c.name === "perfil")!;
  assert.equal(perfil.default_member_permissions, undefined, "/perfil é para todo membro");
  assert.deepEqual(perfil.options?.map((o) => o.name), ["usuario"]);
});

test("banco guarda, lista e apaga documentos", async () => {
  const { colecao } = await import("../src/data/banco.ts");
  const c = colecao<{ n: number }>("teste");
  c.gravar("a", { n: 1 });
  c.gravar("b", { n: 2 });
  c.gravar("a", { n: 3 });
  assert.deepEqual(c.pegar("a"), { n: 3 });
  assert.equal(c.todos().length, 2);
  // A data da última gravação (é ela que decide o tópico "parado há 2 h").
  const [, , quando] = c.todosComData().find(([id]) => id === "a")!;
  assert.ok(Math.abs(Date.now() - quando) < 5000);
  c.apagar("a");
  assert.equal(c.pegar("a"), null);
});
