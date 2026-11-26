// Potencial 3× (pedido do dono, 26/11/2026): a faixa nova e a reescala de quem sorteou no 2,5× (a sorte se mantém).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const { RACAS, faixaDoPotencial, reescalarPotencial } = await import("../src/data/racas.ts");
const { pontosDoNivel, NIVEL_MAX } = await import("../src/sistemas/progresso.ts");

test("faixa do potencial vai até 3× o inicial; 1 ponto a cada 3 níveis", () => {
  assert.deepEqual(faixaDoPotencial(3), [3, 9]);
  assert.deepEqual(faixaDoPotencial(1), [1, 3]);
  assert.equal(pontosDoNivel(NIVEL_MAX), 16);
});

test("reescala: mínimo fica no inicial, máximo vai ao novo máximo, o meio fica no meio", () => {
  const humano = RACAS.find((r) => r.chave === "humano")!; // inicial 3 em tudo: antes 3..7, agora 3..9
  assert.deepEqual(reescalarPotencial(humano, { corpo: 3, destreza: 7, mental: 5, social: 12 }), { corpo: 3, destreza: 9, mental: 6, social: 12 });
  for (const r of RACAS) {
    const max = reescalarPotencial(r, {
      corpo: Math.floor(r.inicial.corpo * 2.5), destreza: Math.floor(r.inicial.destreza * 2.5),
      mental: Math.floor(r.inicial.mental * 2.5), social: Math.floor(r.inicial.social * 2.5),
    });
    for (const k of ["corpo", "destreza", "mental", "social"] as const) assert.equal(max[k], faixaDoPotencial(r.inicial[k])[1], `${r.nome} ${k}`);
  }
});

test("migração: reescala a ficha uma vez só", async () => {
  const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
  const { migrarPotencial3x } = await import("../src/sistemas/pontos.ts");
  FICHAS.gravar("m1", {
    usuario: "m1", nome: "M", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 25,
    atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 7, destreza: 3, mental: 5, social: 7 }, aprovadaEm: "x", aprovadaPor: "0",
  });
  assert.ok(migrarPotencial3x() > 0);
  assert.deepEqual(FICHAS.pegar("m1")!.potencial, { corpo: 9, destreza: 3, mental: 6, social: 9 });
  assert.equal(FICHAS.pegar("m1")!.nome, "M", "o resto da ficha fica");
  assert.equal(migrarPotencial3x(), 0, "não roda duas vezes");
  assert.equal(FICHAS.pegar("m1")!.potencial.corpo, 9);
});
