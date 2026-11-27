// Traços das raças: cada raça tem 2 vantagens e 1 desvantagem; o efeito soma certo; os híbridos herdam; e os sistemas
// leem o efeito (preço nas lojas, vida máxima, gasto do corpo, tempo de viagem).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const { RACAS, efeitoDaRaca, racaPorChave, racaDoFilho } = await import("../src/data/racas.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { conta } = await import("../src/sistemas/lojas.ts");
const { vidaMaximaDe, gastar } = await import("../src/sistemas/necessidades.ts");
const { cotar, cotarPara } = await import("../src/sistemas/viagem.ts");
const { efeitoDe } = await import("../src/sistemas/tracos.ts");

const ficha = (u: string, raca: "humano" | "anjo" | "demonio" | "feerico" | "demi_humano") => FICHAS.gravar(u, {
  usuario: u, nome: u, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca, idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0",
});

test("toda raça tem 2 vantagens, 1 desvantagem e a lore completa", () => {
  for (const r of RACAS) {
    assert.equal(r.vantagens.length, 2, r.nome);
    assert.ok(r.desvantagem.nome && r.lore.origem && r.lore.noJapao && r.lore.aparencia && r.lore.ganchos.length === 3, r.nome);
  }
  assert.equal(efeitoDaRaca(racaPorChave("humano")).xp, 10);
  assert.ok(efeitoDaRaca(racaPorChave("demi_humano")).gasto!.fome! > 1, "fome animal: gasta mais");
});

test("híbrido: a primeira vantagem de cada pai e uma das desvantagens", () => {
  const h = racaPorChave(racaDoFilho("humano", "elfo"))!;
  const [hu, el] = [racaPorChave("humano")!, racaPorChave("elfo")!];
  assert.deepEqual(h.vantagens.map((t) => t.nome).sort(), [hu.vantagens[0]!.nome, el.vantagens[0]!.nome].sort());
  assert.ok([hu.desvantagem.nome, el.desvantagem.nome].includes(h.desvantagem.nome));
});

test("os sistemas leem o traço: preço, vida, gasto e viagem", () => {
  ficha("anjo", "anjo");
  ficha("hum", "humano");
  ficha("dem", "demonio");
  ficha("fae", "feerico");
  const base = conta("konbini", "onigiri", 10, "balcao").total;
  assert.equal(conta("konbini", "onigiri", 10, "balcao", undefined, "anjo").total, Math.round(base * (1 + efeitoDaRaca(racaPorChave("anjo")).preco! / 100)));
  assert.equal(conta("konbini", "onigiri", 10, "balcao", undefined, "hum").total, Math.round(base * (1 + efeitoDaRaca(racaPorChave("humano")).preco! / 100)));
  assert.equal(vidaMaximaDe("dem") - vidaMaximaDe("hum"), efeitoDaRaca(racaPorChave("demonio")).vida! - efeitoDaRaca(racaPorChave("humano")).vida!, "traço de vida dos dois");
  const n = { fome: 100, sede: 100, energia: 100, higiene: 100, em: 0 };
  assert.ok(gastar(n, 100, 0, Infinity, efeitoDe("fae").gasto).energia! < gastar(n, 100, 0).energia!, "feérico cansa mais");
  const normal = cotar("tokyo", "osaka", "trem");
  const asas = cotarPara("fae", "tokyo", "osaka", "trem");
  assert.ok(normal.ok && asas.ok && asas.minutos < normal.minutos);
});
