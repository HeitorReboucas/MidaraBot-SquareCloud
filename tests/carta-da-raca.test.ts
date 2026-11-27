// 🧬 Cartas das raças (src/sistemas/carta-da-raca.ts + src/ui/racas-imagem.ts): toda raça e todo híbrido desenham, os números
// saem dos dados (atributo inicial → teto do potencial, combate, chance) e a raridade segue a régua do 💎 Premium.
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";

process.env.MIDARA_BANCO = ":memory:";
const C = await import("../src/sistemas/carta-da-raca.ts");
const R = await import("../src/data/racas.ts");
const { raridadeDaRaca } = await import("../src/sistemas/premium.ts");

test("a raridade da carta é a mesma do Premium", () => {
  for (const r of R.RACAS) assert.equal(C.raridadeDaCarta(r), raridadeDaRaca(r), r.nome);
  assert.equal(C.raridadeDaCarta(R.racaPorChave("hibrido:anjo+demonio")!), "rara");
});

test("os números da carta saem dos dados da raça", () => {
  const elfo = R.racaPorChave("elfo")!;
  const c = C.cartaDa(elfo);
  assert.equal(c.chance, R.chanceEmTexto(elfo));
  for (const at of R.ATRIBUTOS) {
    const linha = c.atributos.find((x) => x.nome === at.nome)!;
    assert.equal(linha.inicial, elfo.inicial[at.chave]);
    assert.equal(linha.teto, R.faixaDoPotencial(elfo.inicial[at.chave])[1]);
  }
  assert.equal(c.combate.length, Object.values(elfo.combate).filter(Boolean).length);
  assert.equal(C.cartaDa(R.racaPorChave("hibrido:elfo+humano")!).chance, "linhagem");
});

test("toda raça (e um híbrido) desenha a carta, e a vitrine sai deitada", async () => {
  for (const r of [...R.RACAS, R.racaPorChave("hibrido:anjo+demonio")!]) {
    const m = await sharp(await C.imagemDaCarta(0xd9659f, r, "VOCÊ É")).metadata();
    assert.equal(m.width, 1200, r.nome);
  }
  const v = await sharp(await C.imagemDaVitrine(0xd9659f)).metadata();
  assert.ok(v.width! > v.height!, "a vitrine tem que ser deitada");
});
