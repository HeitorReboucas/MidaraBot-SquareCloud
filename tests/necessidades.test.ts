// Fome e sede: caem com o tempo, comer e beber enchem, debuffs e Doença.
import { test } from "node:test";
import assert from "node:assert/strict";
import { itemPorId } from "../src/data/itens.ts";
import { atualizar, consumir, debuffsDe, descansar, energiaDe, novas, penalidade, QUEDA_LIGADA, QUEDA_POR_HORA } from "../src/sistemas/necessidades.ts";

// A conta da queda é testada com a taxa de verdade, mesmo com a queda desligada no servidor.
// Fome e sede sozinhas (a energia tem o teste dela).
const Q = { fome: QUEDA_POR_HORA.fome, sede: QUEDA_POR_HORA.sede };

const H = 60 * 60 * 1000;
const t0 = Date.UTC(2026, 10, 25, 12);
const item = (id: string) => itemPorId(id)!;

test("começa cheio e cai com o tempo (a sede mais rápido)", () => {
  const n = atualizar(novas(t0), t0 + 10 * H, Q);
  assert.equal(n.fome, 100 - QUEDA_POR_HORA.fome * 10);
  assert.equal(n.sede, 100 - QUEDA_POR_HORA.sede * 10);
  assert.ok(n.sede < n.fome);
  assert.deepEqual(debuffsDe(n), []);
});

test("debuffs: Fome/Sede abaixo de 25, Inanição/Desidratação em 0, Doença depois de 24 h em 0", () => {
  const sede20 = atualizar(novas(t0), t0 + 27 * H, Q); // sede 19, fome 46
  assert.deepEqual(debuffsDe(sede20), ["sede"]);
  const zerada = atualizar(novas(t0), t0 + 40 * H, Q); // sede zerou com ~33,3 h
  assert.deepEqual(debuffsDe(zerada), ["fome", "desidratacao"]);
  assert.equal(zerada.doente, undefined, "ainda não fez 24 h em 0");
  const doente = atualizar(novas(t0), t0 + 58 * H, Q); // 24 h depois de a sede zerar
  assert.ok(doente.doente);
  assert.deepEqual(debuffsDe(doente), ["inanicao", "desidratacao", "doenca"]);
  assert.equal(penalidade(doente), 8);
});

test("a conta não depende de quantas vezes alguém olha", () => {
  let n = novas(t0);
  for (let h = 1; h <= 30; h++) n = atualizar(n, t0 + h * H, Q);
  const deUmaVez = atualizar(novas(t0), t0 + 30 * H, Q);
  assert.equal(n.fome, deUmaVez.fome);
  assert.equal(n.sede, deUmaVez.sede);
});

test("comer e beber enchem (sem passar de 100) e o ramen dá sede", () => {
  const n = atualizar(novas(t0), t0 + 20 * H, Q); // fome 60, sede 40
  const onigiri = consumir(n, item("onigiri"), t0 + 20 * H);
  assert.ok(onigiri.ok && onigiri.depois.fome === 80);
  const ramen = consumir(n, item("ramen_instantaneo"), t0 + 20 * H);
  assert.ok(ramen.ok && ramen.depois.fome === 95 && ramen.depois.sede === 30);
  const agua = consumir(novas(t0), item("agua"), t0);
  assert.ok(agua.ok && agua.depois.sede === 100, "não passa de 100");
});

test("Doença só sai com Remédio; remédio sem estar doente é recusado", () => {
  assert.equal(consumir(novas(t0), item("remedio"), t0).ok, false);
  const doente = atualizar(novas(t0), t0 + 58 * H, Q);
  const comeu = consumir(doente, item("bento"), t0 + 58 * H);
  assert.ok(comeu.ok && comeu.depois.doente, "comer não cura a doença");
  const curou = consumir(doente, item("remedio"), t0 + 58 * H);
  assert.ok(curou.ok && !curou.depois.doente);
});

test("item que não é de comer nem beber não se consome", () => {
  assert.equal(consumir(novas(t0), item("celular_basico"), t0).ok, false);
  assert.equal(consumir(novas(t0), item("chocolate"), t0).ok, false, "chocolate é presente");
});

test("queda desligada (pedido do dono): nada cai com o tempo, nem vira Doença", () => {
  assert.equal(QUEDA_LIGADA, false);
  const depois = atualizar(novas(t0), t0 + 500 * H); // sem passar a taxa: a do servidor
  assert.equal(depois.fome, 100);
  assert.equal(depois.sede, 100);
  assert.deepEqual(debuffsDe(depois), []);
});

test("energia: zera em 40 h, Cansaço abaixo de 25 (o café tira), Exaustão em 0, descansar enche", () => {
  const cansado = atualizar(novas(t0), t0 + 32 * H, QUEDA_POR_HORA);
  assert.equal(energiaDe(cansado), 20);
  assert.ok(debuffsDe(cansado).includes("cansaco"));
  assert.ok(!debuffsDe({ ...cansado, semCansacoAte: t0 + 40 * H }).includes("cansaco"), "café segura o Cansaço");
  assert.ok(debuffsDe(atualizar(novas(t0), t0 + 41 * H, QUEDA_POR_HORA)).includes("exaustao"));
  assert.equal(energiaDe(descansar(cansado, t0 + 33 * H)), 100);
  assert.equal(energiaDe({ fome: 50, sede: 50, em: t0 }), 100, "conta antiga, sem o campo, começa cheia");
});
