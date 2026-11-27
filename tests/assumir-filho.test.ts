// O sim dos pais para assumir um filho (pedido do dono, 27/11/2026): quem ainda joga precisa aceitar; recusou, o pedido cai;
// os dois aceitaram, a vaga fica liberada para quem pediu. Separados, só a mãe decide (e só ela assume).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const F = await import("../src/sistemas/familia.ts");
const { RELACOES } = await import("../src/sistemas/relacionamentos.ts");
const { PROGRESSO } = await import("../src/sistemas/progresso.ts");

const ficha = (u: string, sexo: string) => FICHAS.gravar(u, {
  usuario: u, nome: u.toUpperCase(), sexo, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0",
} as never);
ficha("pai", "masculino");
ficha("mae", "feminino");
ficha("cand", "feminino");
PROGRESSO.gravar("cand", { xp: 20000, pontosGastos: 0 } as never);
RELACOES.gravar(["mae", "pai"].sort().join(":"), { status: "casamento", desde: 0 });
F.VAGAS.gravar("v1", { pais: ["pai", "mae"], raca: "humano", criada: 0, mae: "mae" });

test("os dois pais precisam aceitar; aceitos, a vaga fica liberada para quem pediu", () => {
  assert.deepEqual(F.quemAprova(F.VAGAS.pegar("v1")!, "cand"), ["pai", "mae"]);
  assert.equal(F.liberadaPara(F.VAGAS.pegar("v1")!, "cand"), false);
  assert.ok(F.pedirParaAssumir("cand", "v1").ok);
  assert.equal(F.pedidosDeAssumirPara("pai").length, 1);
  assert.ok(F.responderAssumir("pai", "v1", true).ok);
  assert.equal(F.liberadaPara(F.VAGAS.pegar("v1")!, "cand"), false, "falta a mãe");
  assert.ok(F.responderAssumir("mae", "v1", true).ok);
  assert.equal(F.liberadaPara(F.VAGAS.pegar("v1")!, "cand"), true);
  assert.equal(F.pedidosDeAssumirPara("mae").length, 0);
});

test("recusou: o pedido cai e dá para pedir de novo; um pai que quer assumir só precisa do outro", () => {
  F.VAGAS.gravar("v2", { pais: ["pai", "mae"], raca: "humano", criada: 0, mae: "mae" });
  assert.ok(F.pedirParaAssumir("cand", "v2").ok);
  assert.ok(F.responderAssumir("mae", "v2", false).ok);
  assert.equal(F.VAGAS.pegar("v2")!.pedido, undefined);
  assert.deepEqual(F.quemAprova(F.VAGAS.pegar("v2")!, "pai"), ["mae"]);
});

test("separados: só a mãe decide", () => {
  RELACOES.gravar(["mae", "pai"].sort().join(":"), { status: "amizade", desde: 0 });
  assert.deepEqual(F.quemAprova(F.VAGAS.pegar("v1")!, "cand"), ["mae"]);
  assert.deepEqual(F.quemAprova(F.VAGAS.pegar("v1")!, "mae"), [], "a mãe assume sem pedir a ninguém");
});
