// Status de combate: base pelos atributos, pontos da raça e dos acessórios limpos, debuffs do corpo tirando.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const C = await import("../src/sistemas/combate.ts");
const R = await import("../src/data/racas.ts");
const I = await import("../src/data/itens.ts");
const A = await import("../src/sistemas/acessorios.ts");
const D = await import("../src/sistemas/acessorios-dados.ts");
const { efeitoDe } = await import("../src/sistemas/tracos.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS, mochilaDe, darDoCatalogo } = await import("../src/sistemas/mochila.ts");
const { NECESSIDADES } = await import("../src/sistemas/necessidades.ts");

const ficha = (u: string, raca: string) => FICHAS.gravar(u, { usuario: u, nome: u, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo",
  raca: raca as never, idade: 25, atributos: { corpo: 4, destreza: 4, mental: 4, social: 4 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0" });
const de = (u: string, k: string) => C.statusDeCombate(u).find((v) => v.chave === k)!;
const nome = (id: string) => I.itemPorId(id)!.nome;

test("mais rara, mais forte no combate; os híbridos ficam com a média", () => {
  const soma = (r: (typeof R.RACAS)[number]) => Object.values(r.combate).reduce((a, b) => a + b, 0);
  for (const r of R.RACAS) for (const x of R.RACAS) if (r.chance < x.chance) assert.ok(soma(r) > soma(x), `${r.nome} é mais rara que ${x.nome}: combate maior`);
  const meio = R.racaPorChave("hibrido:elfo+humano")!;
  assert.ok(meio.combate.precisao === 1, "metade do +2 do elfo");
});

test("base pelos atributos + raça; acessório limpo soma, sujo não", () => {
  ficha("e", "elfo");
  assert.equal(de("e", "precisao").base, 8);
  assert.equal(de("e", "precisao").total, 8 + 2);
  assert.equal(de("e", "defesa").total, 8 - 1);
  const r = darDoCatalogo(mochilaDe("e"), "lupa_de_joalheiro", 1); // Trabalho, Grife: +2 Precisão e +2 s nos minigames (e +2 Destreza)
  assert.ok(r.ok);
  MOCHILAS.gravar("e", r.mochila);
  assert.ok(A.equipar("e", nome("lupa_de_joalheiro")).ok);
  assert.equal(de("e", "precisao").total, (4 + 2) * 2 + 2 + 2, "atributo do acessório entra na base e o ponto de combate no bônus");
  assert.equal(efeitoDe("e").minigame?.destreza, 3 + 2, "raça (+3 s Destreza) + acessório (+2 s)");
  D.ACESSORIOS.gravar("e", { ...D.acessoriosDe("e"), sujeira: { lupa_de_joalheiro: 90 } });
  assert.equal(de("e", "precisao").total, 8 + 2, "sujo: nada");
});

test("debuff do corpo tira dos status", () => {
  ficha("f", "humano");
  const antes = de("f", "ataque").total;
  NECESSIDADES.gravar("f", { ...NECESSIDADES.pegar("f") ?? {}, fome: 0, sede: 100, energia: 100, higiene: 100, dano: 0, em: Date.now() } as never);
  assert.ok(de("f", "ataque").total < antes);
});

test("texto do acessório mostra os bônus pequenos", () => {
  assert.match(I.itemPorId("colar_de_perolas")!.efeito, /Iniciativa/);
  assert.match(I.itemPorId("oculos_de_ouro")!.efeito, /XP de RP/);
});
