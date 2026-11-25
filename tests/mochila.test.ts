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
