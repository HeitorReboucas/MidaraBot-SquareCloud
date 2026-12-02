import assert from "node:assert/strict";
import { test } from "node:test";

process.env.MIDARA_BANCO = ":memory:";
const { quemUsou } = await import("../src/sistemas/convites.ts");

const m = (l: [string, number, number, string][]) => new Map(l.map(([c, usos, maximo, por]) => [c, { usos, maximo, por }]));

test("quem convidou: o uso que subiu, o de uso único que sumiu; vencido ou ambíguo não conta", () => {
  const antes = m([["a", 2, 0, "ana"], ["b", 0, 1, "beto"], ["c", 5, 10, "caio"]]);
  // O convite da Ana subiu de 2 para 3.
  assert.equal(quemUsou(antes, m([["a", 3, 0, "ana"], ["b", 0, 1, "beto"], ["c", 5, 10, "caio"]])), "ana");
  // O de uso único do Beto sumiu (era o último uso).
  assert.equal(quemUsou(antes, m([["a", 2, 0, "ana"], ["c", 5, 10, "caio"]])), "beto");
  // O do Caio sumiu longe do limite: venceu pelo tempo; a entrada foi por outro caminho (link do servidor).
  assert.equal(quemUsou(antes, m([["a", 2, 0, "ana"], ["b", 0, 1, "beto"]])), null);
  // Dois subiram (duas entradas juntas): não dá para saber.
  assert.equal(quemUsou(antes, m([["a", 3, 0, "ana"], ["b", 0, 1, "beto"], ["c", 6, 10, "caio"]])), null);
  // Convite novo que o bot não tinha visto e já foi usado uma vez.
  assert.equal(quemUsou(antes, m([...antes].map(([c, v]) => [c, v.usos, v.maximo, v.por!] as [string, number, number, string]).concat([["d", 1, 0, "duda"]]))), "duda");
});
