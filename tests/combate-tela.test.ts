// ⚔️ A tela do combate (src/sistemas/combate-tela.ts): a conta de cada status fecha (base + raça + acessórios − corpo = total, o
// mesmo total de combate.ts), a raça aparece separada e a imagem sai deitada.
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";

process.env.MIDARA_BANCO = ":memory:";
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const T = await import("../src/sistemas/combate-tela.ts");
const { statusDeCombate } = await import("../src/sistemas/combate.ts");
const { racaPorChave } = await import("../src/data/racas.ts");
const { desenharCombate } = await import("../src/ui/combate-imagem.ts");

const f = FICHAS.gravar("c1", {
  usuario: "c1", nome: "Teste", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "elfo", idade: 120,
  atributos: { corpo: 2, destreza: 4, mental: 5, social: 3 }, potencial: { corpo: 6, destreza: 12, mental: 15, social: 9 }, aprovadaEm: "x", aprovadaPor: "0",
} as never);

test("a conta de cada status fecha e bate com combate.ts", () => {
  const d = T.dadosDoCombate(f);
  const reais = statusDeCombate("c1");
  const elfo = racaPorChave("elfo")!;
  for (const [k, s] of d.status.entries()) {
    assert.equal(s.total, reais[k]!.total, s.nome);
    assert.equal(Math.max(0, s.base + s.raca + s.acessorios - s.corpo), s.total, s.nome);
    assert.equal(s.raca, elfo.combate[reais[k]!.chave] ?? 0, `${s.nome}: a parte da raça`);
  }
});

test("a imagem sai deitada", async () => {
  const m = await sharp(await desenharCombate(0xd9659f, T.dadosDoCombate(f))).metadata();
  assert.equal(m.width, 1200);
  assert.ok(m.width! > m.height!);
});
