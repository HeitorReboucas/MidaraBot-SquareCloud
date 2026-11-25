// Mochila: juntar, tirar e os limites. E a imagem do /perfil sai como PNG (com e sem foto).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const { adicionar, remover, MAX_TIPOS, EMOJI_PADRAO } = await import("../src/sistemas/mochila.ts");

test("dar junta pelo nome (sem caixa nem acento) e guarda o emoji", () => {
  let r = adicionar({ itens: [] }, "  Poção  de cura ", 2, "🧪");
  assert.ok(r.ok);
  r = adicionar(r.mochila, "pocao de CURA", 3);
  assert.ok(r.ok);
  assert.deepEqual(r.mochila.itens, [{ nome: "Poção de cura", emoji: "🧪", qtd: 5 }]);
  const outro = adicionar(r.mochila, "Celular", 1);
  assert.ok(outro.ok && outro.item.emoji === EMOJI_PADRAO && outro.mochila.itens.length === 2);
});

test("tirar diminui, some no zero e recusa mais do que tem", () => {
  const base = { itens: [{ nome: "Bolinho", emoji: "🍡", qtd: 3 }] };
  const r1 = remover(base, "bolinho", 1);
  assert.ok(r1.ok && r1.item.qtd === 2 && r1.mochila.itens.length === 1);
  assert.equal(base.itens[0]!.qtd, 3, "não muda a mochila recebida");
  const tudo = remover(base, "Bolinho");
  assert.ok(tudo.ok && tudo.mochila.itens.length === 0);
  assert.equal(remover(base, "Bolinho", 4).ok, false);
  assert.equal(remover(base, "Chave", 1).ok, false);
});

test("limites: nome, quantidade e tipos de item", () => {
  assert.equal(adicionar({ itens: [] }, "   ", 1).ok, false);
  assert.equal(adicionar({ itens: [] }, "x".repeat(41), 1).ok, false);
  assert.equal(adicionar({ itens: [] }, "Livro", 0).ok, false);
  assert.equal(adicionar({ itens: [] }, "Livro", 1.5).ok, false);
  const cheia = { itens: Array.from({ length: MAX_TIPOS }, (_, i) => ({ nome: `Item ${i}`, emoji: "📦", qtd: 1 })) };
  assert.equal(adicionar(cheia, "Novo", 1).ok, false);
  assert.ok(adicionar(cheia, "Item 3", 1).ok, "item que já existe ainda soma");
});

test("imagem da ficha sai como PNG 1200x560, com ou sem foto", async () => {
  const sharp = (await import("sharp")).default;
  const { desenharFicha } = await import("../src/ui/ficha-imagem.ts");
  const atributos = [
    { nome: "Corpo", emoji: "💪", atual: 3, maximo: 7 },
    { nome: "Destreza", emoji: "🏃", atual: 5, maximo: 5 },
    { nome: "Mental", emoji: "🧠", atual: 1, maximo: 6 },
    { nome: "Social", emoji: "💬", atual: 4, maximo: 9 },
  ];
  for (const foto of [null, "nao-existe.png"]) {
    const png = await desenharFicha({ nome: "Sakura Haruno", sub: "Elfo ・ 120 anos ・ Kyoto", foto, emojiSemFoto: "🧝", atributos, cor: 0xd9659f });
    const meta = await sharp(png).metadata();
    assert.equal(meta.format, "png");
    assert.equal(meta.width, 1200);
    assert.equal(meta.height, 560);
  }
});

// ---------------- Dinheiro: impossível criar ou sumir (regra do dono) ----------------

const { transferir, trocar, dinheiroDe, pareceDinheiro } = await import("../src/sistemas/mochila.ts");
const total = (...ms: { itens: unknown[]; dinheiro?: number }[]) => ms.reduce((s, m) => s + (m.dinheiro ?? 0), 0);

test("nenhum item pode ter nome de dinheiro (a equipe não cria dinheiro sem querer)", () => {
  for (const nome of ["Dinheiro", "Mi-Yens", "miyen", "Mi Yens", "M¥ 500", "10 ienes", "Yen", "moedas de ouro", "¥500", "$ 20", "Grana", "dólares"]) {
    assert.equal(adicionar({ itens: [] }, nome, 1).ok, false, nome);
    assert.ok(pareceDinheiro(nome), nome);
  }
  for (const nome of ["Mochila escolar", "Bolinho", "Chave de casa", "Celular"]) assert.equal(pareceDinheiro(nome), false, nome);
});

test("mexer em item nunca muda o dinheiro", () => {
  const m = { itens: [{ nome: "Bolinho", emoji: "🍡", qtd: 2 }], dinheiro: 500 };
  const a = adicionar(m, "Livro", 1);
  const r = remover(m, "Bolinho", 2);
  assert.ok(a.ok && r.ok);
  assert.equal(dinheiroDe(a.mochila), 500);
  assert.equal(dinheiroDe(r.mochila), 500);
});

test("dar dinheiro só muda de mão: o total se conserva, e não dá para dar o que não tem", () => {
  const a = { itens: [], dinheiro: 1000 };
  const b = { itens: [] };
  const r = transferir(a, b, { tipo: "dinheiro", valor: 300 });
  assert.ok(r.ok);
  assert.equal(dinheiroDe(r.de), 700);
  assert.equal(dinheiroDe(r.para), 300);
  assert.equal(total(r.de, r.para), total(a, b));
  for (const valor of [1001, 0, -5, 1.5, NaN]) assert.equal(transferir(a, b, { tipo: "dinheiro", valor }).ok, false, String(valor));
  assert.equal(transferir({ itens: [] }, b, { tipo: "dinheiro", valor: 1 }).ok, false, "quem tem 0 não dá nada");
});

test("troca é tudo ou nada e conserva dinheiro e itens", () => {
  const a = { itens: [{ nome: "Guarda-chuva", emoji: "☂️", qtd: 1 }], dinheiro: 50 };
  const b = { itens: [{ nome: "Bolinho", emoji: "🍡", qtd: 4 }], dinheiro: 900 };
  const ok = trocar(a, b, { tipo: "item", nome: "guarda-chuva", qtd: 1 }, { tipo: "dinheiro", valor: 400 });
  assert.ok(ok.ok);
  assert.equal(dinheiroDe(ok.a), 450);
  assert.equal(dinheiroDe(ok.b), 500);
  assert.equal(total(ok.a, ok.b), total(a, b));
  assert.deepEqual(ok.b.itens.find((x) => x.nome === "Guarda-chuva"), { nome: "Guarda-chuva", emoji: "☂️", qtd: 1 }, "o emoji vai junto");
  // Volta falha (b não tem 5 bolinhos): nada muda, nem a ida.
  const falha = trocar(a, b, { tipo: "item", nome: "Guarda-chuva", qtd: 1 }, { tipo: "item", nome: "Bolinho", qtd: 5 });
  assert.equal(falha.ok, false);
  assert.equal(a.itens.length, 1, "as mochilas recebidas não mudam");
});

test("transação do banco desfaz tudo se der erro no meio", async () => {
  const { MOCHILAS } = await import("../src/sistemas/mochila.ts");
  const { transacao } = await import("../src/data/banco.ts");
  MOCHILAS.gravar("a", { itens: [], dinheiro: 100 });
  MOCHILAS.gravar("b", { itens: [], dinheiro: 0 });
  assert.throws(() => transacao(() => {
    MOCHILAS.gravar("a", { itens: [], dinheiro: 0 });
    throw new Error("caiu no meio");
  }));
  assert.equal(MOCHILAS.pegar("a")!.dinheiro, 100, "o dinheiro não sumiu");
  assert.equal(total(MOCHILAS.pegar("a")!, MOCHILAS.pegar("b")!), 100);
});

test("aceitar duas vezes a mesma proposta só passa uma vez", async () => {
  const { MOCHILAS } = await import("../src/sistemas/mochila.ts");
  const { OFERTAS, concluirOferta } = await import("../src/sistemas/trocas.ts");
  MOCHILAS.gravar("x", { itens: [{ nome: "Bolinho", emoji: "🍡", qtd: 3 }], dinheiro: 1000 });
  MOCHILAS.gravar("y", { itens: [], dinheiro: 10 });
  OFERTAS.gravar("p1", { tipo: "troca", de: "x", para: "y", da: { tipo: "dinheiro", valor: 600 }, pede: { tipo: "dinheiro", valor: 0 + 10 }, estado: "aberta", criada: Date.now() });
  assert.ok(concluirOferta("p1").ok);
  assert.equal(concluirOferta("p1").ok, false, "o segundo clique não acha mais a proposta");
  assert.equal(MOCHILAS.pegar("x")!.dinheiro, 410);
  assert.equal(MOCHILAS.pegar("y")!.dinheiro, 600);
  assert.equal(total(MOCHILAS.pegar("x")!, MOCHILAS.pegar("y")!), 1010);
  // Proposta que não fecha (y não tem 4 bolinhos para devolver): falha, some e nada muda.
  OFERTAS.gravar("p2", { tipo: "troca", de: "x", para: "y", da: { tipo: "item", nome: "Bolinho", qtd: 1 }, pede: { tipo: "item", nome: "Bolinho", qtd: 4 }, estado: "aberta", criada: Date.now() });
  assert.equal(concluirOferta("p2").ok, false);
  assert.equal(OFERTAS.pegar("p2"), null);
  assert.equal(MOCHILAS.pegar("x")!.itens[0]!.qtd, 3);
  // Rascunho (quem propôs ainda não confirmou) não pode ser aceito.
  OFERTAS.gravar("p3", { tipo: "dar", de: "x", para: "y", da: { tipo: "dinheiro", valor: 1 }, estado: "rascunho", criada: Date.now() });
  assert.equal(concluirOferta("p3").ok, false);
  assert.equal(MOCHILAS.pegar("x")!.dinheiro, 410);
});
