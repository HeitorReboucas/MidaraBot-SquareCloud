// Acessórios: tier dá o bônus (até +3 por atributo, passando do potencial), conta em tudo pelo atributoDe, o tier muda a
// sujeira, sujo perde o bônus, equipar/tirar mexem na mochila, e a lavanderia cobra pelo livro-razão (auditoria bate).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const D = await import("../src/sistemas/acessorios-dados.ts");
const A = await import("../src/sistemas/acessorios.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS, mochilaDe, darDoCatalogo, capacidade } = await import("../src/sistemas/mochila.ts");
const { ITENS, TIERS_DE_ACESSORIO } = await import("../src/data/itens.ts");
const { LOJAS } = await import("../src/data/lojas.ts");

FICHAS.gravar("ana", {
  usuario: "ana", nome: "ANA", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 5 }, potencial: { corpo: 5, destreza: 5, mental: 5, social: 5 }, aprovadaEm: "x", aprovadaPor: "0",
});
E.ligarEconomia();
const dar = (id: string, qtd = 1) => {
  const r = darDoCatalogo(mochilaDe("ana"), id, qtd);
  assert.ok(r.ok);
  MOCHILAS.gravar("ana", r.mochila);
};
const nome = (id: string) => ITENS.find((x) => x.id === id)!.nome;

test("todo acessório é vendido em alguma loja; o luxo só com estoque 1", () => {
  const vendidos = new Set(LOJAS.flatMap((l) => l.itens.map((x) => x.id)));
  for (const x of ITENS.filter((i) => i.acessorio)) {
    assert.ok(vendidos.has(x.id), `${x.nome} não é vendido`);
    if (x.acessorio!.tier === 4) assert.equal(x.raridade, "lendario");
  }
});

test("equipar: sai da mochila, soma no atributo e passa do potencial; teto +3", () => {
  dar("gravata_de_seda");
  dar("anel_de_prata");
  dar("colar_de_perolas");
  assert.ok(A.equipar("ana", nome("gravata_de_seda")).ok);
  assert.equal(mochilaDe("ana").itens.some((x) => x.id === "gravata_de_seda"), false);
  assert.equal(D.atributoDe("ana", "social"), 6, "5 + 1, acima do potencial 5");
  assert.ok(A.equipar("ana", nome("anel_de_prata")).ok);
  assert.ok(A.equipar("ana", nome("colar_de_perolas")).ok);
  assert.equal(D.bonusDeAcessorios("ana", "social"), 3, "1 + 2 + 3, mas o teto é 3");
  dar("bone_esportivo");
  assert.equal(A.equipar("ana", nome("bone_esportivo")).ok, false, "3 espaços cheios");
});

test("tirar devolve à mochila; Corpo de acessório aumenta o espaço", () => {
  const antes = capacidade("ana", mochilaDe("ana"));
  assert.ok(A.tirar("ana", 0).ok);
  assert.ok(mochilaDe("ana").itens.some((x) => x.id === "gravata_de_seda"));
  assert.ok(A.equipar("ana", nome("bone_esportivo")).ok);
  assert.equal(capacidade("ana", mochilaDe("ana")), antes + 2, "+1 Corpo = +2 de espaço");
});

test("sujeira pelo tier: o luxo suja menos; sujo perde o bônus; lavanderia cobra e a auditoria bate", () => {
  D.sujarAcessorios("ana", 1_000);
  const a = D.acessoriosDe("ana");
  assert.ok(D.sujeiraDe(a, "colar_de_perolas") < D.sujeiraDe(a, "anel_de_prata"));
  assert.equal(D.sujeiraDe(a, "bone_esportivo"), Math.min(100, 1_000 * D.SUJEIRA_POR_ESFORCO * TIERS_DE_ACESSORIO[1].suja));
  assert.equal(D.bonusDeAcessorios("ana", "corpo"), 0, "boné sujo: sem bônus");
  assert.equal(A.limparNaLavanderia("ana", "carteira").ok, false, "sem dinheiro");
  E.mover("mibank", "carteira:ana", 1_000, "admin", "teste");
  const r = A.limparNaLavanderia("ana", "carteira");
  assert.ok(r.ok);
  assert.equal(E.saldoDe("carteira:ana"), 1_000 - 3 * A.PRECO_DA_LIMPEZA);
  assert.equal(E.saldoDe(`empresa:${A.EMPRESA_DA_LAVANDERIA}`) >= 3 * A.PRECO_DA_LIMPEZA, true);
  assert.equal(D.bonusDeAcessorios("ana", "corpo"), 1);
  assert.equal(E.auditoria().diferenca, 0);
});

test("tirar acessório de Corpo com a mochila cheia: não passa do espaço", () => {
  const a = D.acessoriosDe("ana");
  const n = a.espacos.findIndex((id) => id === "bone_esportivo");
  assert.ok(n >= 0, "o teste de cima equipou o boné");
  D.ACESSORIOS.gravar("ana", { ...a, sujeira: {} }); // limpo: o boné dá +1 Corpo
  const m = mochilaDe("ana");
  const livre = capacidade("ana", m) - m.itens.reduce((s, x) => s + x.qtd, 0);
  if (livre > 0) dar("agua", livre);
  assert.equal(A.tirar("ana", n).ok, false, "sem o boné o espaço cai 2 e a mochila não cabe");
  assert.equal(D.acessoriosDe("ana").espacos[n], "bone_esportivo", "o boné continua equipado");
});
