// O corpo do personagem: vida, fome, sede, energia e higiene; queda por atividade (e a do tempo, desligada), debuffs e Doença.
import { test } from "node:test";
import assert from "node:assert/strict";
import { itemPorId } from "../src/data/itens.ts";
import {
  ESFORCO, GASTO_POR_ESFORCO, atualizar, consumir, danoDe, debuffsDe, descansar, energiaDe, gastar, higieneDe, novas, penalidade,
  QUEDA_LIGADA, QUEDA_POR_HORA, vidaDe, vidaMaxima,
} from "../src/sistemas/necessidades.ts";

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
  assert.equal(energiaDe(descansar(cansado, t0 + 33 * H, 100).depois), 100);
  assert.equal(energiaDe({ fome: 50, sede: 50, em: t0 }), 100, "conta antiga, sem o campo, começa cheia");
});

// ---------------- Vida, higiene e queda por atividade (pedido do dono, 26/11/2026) ----------------

test("vida máxima cresce com o Corpo e o nível", () => {
  assert.equal(vidaMaxima(3, 1), 95);
  assert.ok(vidaMaxima(4, 1) > vidaMaxima(3, 1));
  assert.ok(vidaMaxima(3, 10) > vidaMaxima(3, 1));
  // Guardamos o dano: subir de nível aumenta a vida atual junto.
  const n = { ...novas(t0), dano: 20 };
  assert.equal(vidaDe(n, vidaMaxima(3, 1)), 75);
  assert.equal(vidaDe(n, vidaMaxima(3, 2)), 77);
});

test("atividade gasta fome, sede, energia e higiene na proporção do esforço", () => {
  const n = gastar(novas(t0), 100, t0);
  assert.equal(n.fome, 100 - GASTO_POR_ESFORCO.fome * 100);
  assert.equal(n.sede, 100 - GASTO_POR_ESFORCO.sede * 100);
  assert.equal(energiaDe(n), 100 - GASTO_POR_ESFORCO.energia * 100);
  assert.equal(higieneDe(n), 100 - GASTO_POR_ESFORCO.higiene * 100);
  assert.equal(danoDe(n), 0, "com comida e água, a vida não cai");
  assert.ok(ESFORCO.meioPeriodo < ESFORCO.turno);
  assert.deepEqual(gastar(novas(t0), 0, t0).fome, 100, "sem esforço, nada muda");
});

test("com fome ou sede em 0, a atividade tira vida (e não passa do máximo)", () => {
  const faminto = { ...novas(t0), fome: 1 };
  const n = gastar(faminto, 50, t0); // fome perderia 5, só tinha 1: 4 saem da vida
  assert.equal(n.fome, 0);
  assert.equal(danoDe(n), 4);
  assert.ok(n.zeroDesde !== undefined, "o relógio da Doença ligou");
  const morto = gastar({ ...novas(t0), fome: 0, sede: 0 }, 5000, t0, 95);
  assert.equal(vidaDe(morto, 95), 0);
  assert.equal(danoDe(morto), 95, "o dano não passa da vida máxima");
  assert.ok(debuffsDe(morto, 95).includes("inconsciente"));
});

test("doente, a atividade tira vida", () => {
  const n = gastar({ ...novas(t0), doente: true }, 100, t0);
  assert.equal(danoDe(n), 5);
});

test("higiene: Mal cheiroso abaixo de 25 e Imundo(a) em 0, só em Social; 24 h em 0 dá Doença", () => {
  const sujo = { ...novas(t0), higiene: 10 };
  assert.deepEqual(debuffsDe(sujo), ["mal_cheiroso"]);
  assert.equal(penalidade(sujo), 0, "não tira das rolagens gerais");
  assert.equal(penalidade(sujo, undefined, "social"), 1);
  const imundo = gastar({ ...novas(t0), higiene: 1 }, 100, t0);
  assert.equal(higieneDe(imundo), 0);
  assert.ok(debuffsDe(imundo).includes("imundo"));
  assert.equal(penalidade(imundo, undefined, "social"), 3);
  assert.ok(atualizar(imundo, t0 + 25 * H).doente, "24 h imundo(a) dá Doença");
  const limpo = consumir(imundo, item("kit_de_higiene"), t0 + H);
  assert.ok(limpo.ok && higieneDe(limpo.depois) === 60 && limpo.depois.zeroDesde === undefined, "limpar desliga o relógio");
  assert.equal(consumir(novas(t0), item("desodorante"), t0).ok, false, "já limpinho(a): guarda o item");
});

test("ferido(a) abaixo de 25% da vida; curativo e kit recuperam", () => {
  const ferido = { ...novas(t0), dano: 80 };
  assert.ok(debuffsDe(ferido, 100).includes("ferido"));
  assert.ok(!debuffsDe(ferido).includes("ferido"), "sem a vida máxima, a vida não entra");
  const curativo = consumir(ferido, item("curativo"), t0);
  assert.ok(curativo.ok && danoDe(curativo.depois) === 65);
  const kit = consumir(ferido, item("kit_primeiros_socorros"), t0);
  assert.ok(kit.ok && danoDe(kit.depois) === 30);
  assert.equal(consumir(novas(t0), item("curativo"), t0).ok, false, "sem ferimento, guarda o curativo");
});

test("descansar: energia e higiene cheias e 30% da vida, uma vez a cada 8 h", () => {
  const n = { ...novas(t0), energia: 10, higiene: 5, dano: 60 };
  const r = descansar(n, t0, 100);
  assert.equal(energiaDe(r.depois), 100);
  assert.equal(higieneDe(r.depois), 100);
  assert.equal(r.curou, 30);
  assert.equal(descansar(r.depois, t0 + H, 100).curou, 0, "logo depois não cura de novo");
  assert.equal(descansar(r.depois, t0 + 8 * H, 100).curou, 30);
});

test("buffs de comida: +% de XP e +s nos minigames com prazo; não acumulam, vale o mais forte", () => {
  const t = Date.UTC(2026, 10, 26, 12);
  const r1 = consumir(novas(t), itemPorId("pessego_branco")!, t);
  assert.ok(r1.ok && r1.depois.buffXp?.valor === 5 && r1.depois.buffXp.ate === t + 2 * H);
  const r2 = consumir(r1.ok ? r1.depois : novas(t), itemPorId("melao_premium")!, t + H);
  assert.ok(r2.ok && r2.depois.buffXp?.valor === 10, "o mais forte substitui");
  const r3 = consumir(r2.ok ? r2.depois : novas(t), itemPorId("pessego_branco")!, t + 2 * H);
  assert.ok(r3.ok && r3.depois.buffXp?.valor === 10, "o mais fraco não derruba o ativo");
  assert.equal(atualizar(r3.ok ? r3.depois : novas(t), t + 5 * H).buffXp, undefined, "acabou o prazo, some");
  const r4 = consumir(novas(t), itemPorId("unaju")!, t);
  assert.ok(r4.ok && r4.depois.buffMinigame?.valor === 3);
});
