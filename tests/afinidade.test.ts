// Afinidade: presentes pelo /dar sobem a afinidade do PAR; 2 por semana de quem dá para quem recebe; aniversário vale o dobro.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const A = await import("../src/sistemas/afinidade.ts");
const { definirAniversario } = await import("../src/sistemas/aniversarios.ts");

const seg = Date.UTC(2026, 10, 23, 15); // segunda-feira (Brasília: 12h)
const DIA = 24 * 60 * 60 * 1000;

test("presentes somam no par, com teto de 2 por semana; a semana vira no domingo", () => {
  const g = A.registrarPresente("a", "b", ["rosa", "chocolate", "pelucia", "agua"], seg);
  assert.equal(g.contados, 2, "só 2 da semana");
  assert.equal(g.pontos, 20 + 10, "os mais valiosos primeiro (pelúcia e chocolate)");
  assert.equal(A.afinidadeEntre("b", "a"), 30, "é do par");
  assert.equal(A.registrarPresente("a", "b", ["rosa"], seg + DIA).pontos, 0, "a semana já encheu");
  assert.equal(A.registrarPresente("b", "a", ["rosa"], seg + DIA).pontos, 6, "o outro lado tem o teto dele");
  assert.equal(A.registrarPresente("a", "b", ["rosa"], seg + 6 * DIA).pontos, 6, "domingo começa outra semana");
});

test("aniversário de quem recebe: o dobro e fora do teto; teto de 1.000", () => {
  definirAniversario("c", 23, 11);
  const g = A.registrarPresente("a", "c", ["rosa", "rosa", "rosa"], seg);
  assert.ok(g.aniversario && g.contados === 3 && g.pontos === 36);
  for (let k = 0; k < 40; k++) A.registrarPresente("a", "c", ["relogio", "relogio"], seg);
  assert.equal(A.afinidadeEntre("a", "c"), A.MAX_AFINIDADE);
  assert.equal(A.textoDeCoracoes(A.MAX_AFINIDADE), "💗".repeat(10));
  assert.equal(A.registrarPresente("a", "a", ["rosa"], seg).pontos, 0, "para si mesmo não conta");
});
