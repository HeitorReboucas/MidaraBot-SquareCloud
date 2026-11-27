// "Quanto mais rara, mais forte" (regra do dono, 27/11/2026): atributos e combate nunca ficam abaixo de uma raça mais comum,
// e a migração leva as fichas antigas para os iniciais novos mantendo a sorte do potencial.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const R = await import("../src/data/racas.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { migrarRacasPorRaridade } = await import("../src/sistemas/pontos.ts");

const somaIni = (r: (typeof R.RACAS)[number]) => Object.values(r.inicial).reduce((a, b) => a + b, 0);
const somaCmb = (r: (typeof R.RACAS)[number]) => Object.values(r.combate).reduce((a, b) => a + b, 0);

test("mais rara: atributos e combate maiores (mesma chance: iguais)", () => {
  for (const r of R.RACAS) for (const x of R.RACAS) {
    if (r.chance < x.chance) {
      assert.ok(somaIni(r) > somaIni(x), `${r.nome} (atributos) > ${x.nome}`);
      assert.ok(somaCmb(r) > somaCmb(x), `${r.nome} (combate) > ${x.nome}`);
    }
    if (r.chance === x.chance) assert.equal(somaIni(r), somaIni(x), `${r.nome} = ${x.nome}`);
  }
});

test("migração: atributos ganham a diferença do inicial e o potencial fica no mesmo lugar da faixa; roda uma vez", () => {
  const velho = R.INICIAL_ANTES_DA_RARIDADE.feerico; // corpo 1 → 2, mental 3 → 4
  FICHAS.gravar("z", { usuario: "z", nome: "Z", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "feerico", idade: 30,
    atributos: { ...velho, corpo: velho.corpo + 1 }, potencial: { corpo: 3, destreza: 12, mental: 3, social: 8 }, aprovadaEm: "x", aprovadaPor: "0" });
  assert.ok(migrarRacasPorRaridade() >= 1);
  const f = FICHAS.pegar("z")!;
  assert.equal(f.atributos.corpo, 3, "1 → 2 no inicial, mais o ponto que já tinha");
  assert.equal(f.potencial.corpo, 6, "estava no topo da faixa antiga (3), vai ao topo da nova (6)");
  assert.equal(f.potencial.mental, 4, "estava no piso (3), vai ao piso novo (4)");
  assert.equal(f.potencial.destreza, 12, "inicial igual: não muda");
  assert.equal(migrarRacasPorRaridade(), 0, "uma vez só");
});
