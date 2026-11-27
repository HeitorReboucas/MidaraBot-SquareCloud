// Lojas (economia, etapa 3): preço por loja, compra no balcão e pelo app, 70/30, estoque,
// reposição paga ao fornecedor, álcool e tudo-ou-nada. A auditoria da economia tem que bater sempre.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const J = await import("../src/sistemas/empregos.ts");
const L = await import("../src/sistemas/lojas.ts");
const { LOJAS, lojaDa, precoPadrao } = await import("../src/data/lojas.ts");
const { EMPRESAS, empresaPorId } = await import("../src/data/empresas.ts");
const { itemPorId } = await import("../src/data/itens.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS, mochilaDe, MAX_TIPOS } = await import("../src/sistemas/mochila.ts");
const { cartaoDoLugar, lugarDoCanal } = await import("../src/mensagens/lugares.ts");
const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");

const bate = () => assert.equal(E.auditoria().diferenca, 0, "a auditoria tem que bater");
const ficha = (u: string, idade = 25) => FICHAS.gravar(u, {
  usuario: u, nome: u, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "hanazono", raca: "humano", idade,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 7, destreza: 7, mental: 7, social: 7 }, aprovadaEm: "x", aprovadaPor: "0",
});
const qtdNaMochila = (u: string, id: string) => mochilaDe(u).itens.find((x) => x.id === id)?.qtd ?? 0;

test("toda loja é uma empresa, vende só item do catálogo com preço, e o preço muda de loja para loja", () => {
  E.prepararEconomia();
  J.abrirEmpresas();
  for (const l of LOJAS) {
    assert.ok(empresaPorId(l.empresa), `${l.empresa} é empresa`);
    for (const { id } of l.itens) assert.ok(itemPorId(id)?.preco, `${id} tem preço`);
  }
  assert.ok(EMPRESAS.every((e) => E.saldoDe(`empresa:${e.id}`) > 0), "todas abriram o caixa");
  assert.notEqual(precoPadrao("konbini", "cafe"), precoPadrao("cafeteria", "cafe"), "café com preço diferente em cada loja");
  assert.equal(precoPadrao("konbini", "cafe"), precoPadrao("konbini", "cafe"), "sempre o mesmo na mesma loja");
  for (const l of LOJAS) for (const { id } of l.itens) {
    const f = precoPadrao(l.empresa, id) / itemPorId(id)!.preco!;
    if (!l.itens.find((x) => x.id === id)?.preco) assert.ok(f >= 0.8 && f <= 1.35, `${l.empresa}/${id}: entre 85% e 130% do base`);
  }
  bate();
});

test("balcão: carteira paga, 70% no caixa da loja e 30% na reserva, item na mochila, estoque baixa", () => {
  ficha("a");
  E.creditarPersonagem("a"); // o dinheiro inicial na carteira
  // O preço que a pessoa paga já tem o traço da raça (humano: −5%), src/sistemas/tracos.ts.
  const total = L.conta("konbini", "onigiri", 2, "balcao", undefined, "a").total;
  const caixa = E.saldoDe("empresa:konbini");
  const reserva = E.saldoDe("mibank");
  const estoque = L.estoqueDe(lojaDa("konbini")!, "onigiri");
  const r = L.comprar("a", "konbini", "onigiri", 2, "balcao", "carteira");
  assert.ok(r.ok && r.pago === total && r.entrega === 0);
  assert.equal(E.saldoDe("carteira:a"), E.POR_PERSONAGEM.carteira - total);
  assert.equal(E.saldoDe("empresa:konbini"), caixa + Math.round(total * 0.7));
  assert.equal(E.saldoDe("mibank"), reserva + (total - Math.round(total * 0.7)));
  assert.equal(qtdNaMochila("a", "onigiri"), 2);
  assert.equal(L.estoqueDe(lojaDa("konbini")!, "onigiri"), estoque - 2);
  assert.equal(L.vendasDoMes("konbini").unidades, 2);
  bate();
});

test("o primeiro celular cabe no dinheiro inicial (sem ele não há emprego)", () => {
  ficha("cel");
  E.creditarPersonagem("cel");
  assert.ok(L.precoDe("shopping", "celular_basico") <= E.POR_PERSONAGEM.carteira);
  assert.ok(L.comprar("cel", "shopping", "celular_basico", 1, "balcao", "carteira").ok);
  assert.ok(J.temCelular("cel"));
  bate();
});

test("app: pede celular tier II, só conta, +10% de entrega para a reserva", () => {
  ficha("b");
  E.creditarPersonagem("b");
  E.mover("carteira:b", "banco:b", 400, "deposito", "teste");
  assert.match((L.comprar("b", "konbini", "agua", 1, "app", "banco") as { erro: string }).erro, /tier II/);
  MOCHILAS.gravar("b", { ...MOCHILAS.pegar("b")!, itens: [{ id: "celular_intermediario", nome: "Celular Taiyo", emoji: "📲", qtd: 1 }] });
  assert.match((L.comprar("b", "konbini", "agua", 1, "app", "carteira") as { erro: string }).erro, /só pela conta/);
  const { total, entrega } = L.conta("konbini", "agua", 3, "app", undefined, "b");
  assert.equal(entrega, Math.ceil(total * 0.1));
  const naConta = E.saldoDaConta("b");
  const r = L.comprar("b", "konbini", "agua", 3, "app", "banco");
  assert.ok(r.ok && r.pago === total + entrega);
  assert.equal(E.saldoDaConta("b"), naConta - total - entrega);
  bate();
});

test("sem estoque, sem saldo ou mochila cheia: nada muda (tudo ou nada)", () => {
  ficha("c");
  E.creditarPersonagem("c");
  const antes = { carteira: E.saldoDe("carteira:c"), caixa: E.saldoDe("empresa:shopping"), estoque: L.estoqueDe(lojaDa("shopping")!, "alianca") };
  assert.match((L.comprar("c", "shopping", "alianca", 1, "balcao", "carteira") as { erro: string }).erro, /insuficiente/);
  assert.match((L.comprar("c", "shopping", "alianca", 2, "balcao", "carteira") as { erro: string }).erro, /Só tem/);
  // Mochila cheia de tipos: a compra é desfeita inteira.
  MOCHILAS.gravar("c", { ...MOCHILAS.pegar("c")!, itens: Array.from({ length: MAX_TIPOS }, (_, n) => ({ id: `x${n}`, nome: `Coisa ${n}`, emoji: "📦", qtd: 1 })) });
  assert.equal(L.comprar("c", "konbini", "agua", 1, "balcao", "carteira").ok, false);
  assert.deepEqual({ carteira: E.saldoDe("carteira:c"), caixa: E.saldoDe("empresa:shopping"), estoque: L.estoqueDe(lojaDa("shopping")!, "alianca") }, antes);
  assert.equal(L.comprar("c", "konbini", "nao_existe", 1, "balcao", "carteira").ok, false);
  bate();
});

test("bebida alcoólica só com 20 anos ou mais", () => {
  ficha("jovem", 18);
  ficha("adulto", 30);
  for (const u of ["jovem", "adulto"]) E.creditarPersonagem(u);
  assert.match((L.comprar("jovem", "izakaya", "sake", 1, "balcao", "carteira") as { erro: string }).erro, /20 anos/);
  assert.ok(L.comprar("adulto", "izakaya", "sake", 1, "balcao", "carteira").ok);
  bate();
});

test("reposição: paga 40% ao fornecedor, limitada ao caixa; o turno repõe; a diária roda uma vez por dia", () => {
  const loja = lojaDa("konbini")!;
  const caixa = E.saldoDe("empresa:konbini");
  const custo = loja.itens.reduce((s, { id }) => s + (L.maximoDe(loja, id) - L.estoqueDe(loja, id)) * L.custoDeRepor("konbini", id), 0);
  assert.ok(custo > 0, "venderam algo antes");
  assert.ok(L.reporPorTurno("konbini") >= 1);
  assert.ok(loja.itens.every(({ id }) => L.estoqueDe(loja, id) === L.maximoDe(loja, id)), "faltava pouco: voltou tudo ao máximo");
  assert.equal(E.saldoDe("empresa:konbini"), caixa - custo, "o caixa pagou 40% de cada unidade reposta");
  // Sem caixa, não repõe.
  E.mover("empresa:konbini", "mibank", E.saldoDe("empresa:konbini"), "caixa", "teste: esvaziar");
  L.ESTOQUES.gravar("konbini", { itens: { onigiri: 0 } });
  assert.equal(L.repor("konbini", 1, "teste"), 0);
  assert.equal(L.estoqueDe(loja, "onigiri"), 0);
  // Caixa para 3 unidades: repõe 3.
  E.mover("mibank", "empresa:konbini", 3 * L.custoDeRepor("konbini", "onigiri"), "caixa", "teste");
  assert.equal(L.repor("konbini", 1, "teste"), 3);
  const dia = Date.UTC(2026, 11, 5, 15);
  L.reposicaoDiaria(dia);
  assert.equal(L.reposicaoDiaria(dia + 1000), 0, "uma vez por dia");
  bate();
});

test("o cartão fixado de todo lugar com loja tem só o botão Abrir loja (sem a lista de itens), dentro dos limites", async () => {
  for (const l of LOJAS) {
    const e = empresaPorId(l.empresa)!;
    const lugar = lugarDoCanal(e.canal);
    assert.ok(lugar, `${e.id}: o canal é um lugar de RP`);
    const p = await cartaoDoLugar(lugar.cidade, lugar.lugar);
    assert.deepEqual(foraDosLimitesV2(medirV2(p.components)), [], l.empresa);
    const json = JSON.stringify(p.components[0]!.toJSON());
    assert.ok(json.includes(`loja:v:${e.id}:b`), `${e.id}: botão Abrir loja`);
    assert.ok(!json.includes(`**${itemPorId(l.itens[0]!.id)!.nome}**`), `${e.id}: a lista de itens fica na tela da loja, não no cartão`);
  }
});

test("espaço da mochila: 10 + 2 por Corpo, só a maior bolsa conta e não ocupa; cheio barra a compra", async () => {
  const { capacidade, ocupado, semEspaco, extraDaBolsa } = await import("../src/sistemas/mochila.ts");
  ficha("forte");
  E.creditarPersonagem("forte");
  assert.equal(capacidade("forte"), 10 + 2 * 3, "Corpo 3");
  const bolsas = { itens: [{ id: "bolsa", nome: "Bolsa", emoji: "👜", qtd: 2 }, { id: "mala_de_viagem", nome: "Mala de viagem", emoji: "🧳", qtd: 1 }, { id: "onigiri", nome: "Onigiri", emoji: "🍙", qtd: 5 }] };
  assert.equal(extraDaBolsa(bolsas), 12, "só a maior (a mala), não soma");
  assert.equal(ocupado(bolsas), 5, "bolsa não ocupa espaço");
  // Cheia: a compra não sai e nada muda.
  MOCHILAS.gravar("forte", { ...MOCHILAS.pegar("forte")!, itens: [{ id: "agua", nome: "Água", emoji: "💧", qtd: 16 }] });
  const carteira = E.saldoDe("carteira:forte");
  assert.match((L.comprar("forte", "konbini", "onigiri", 1, "balcao", "carteira") as { erro: string }).erro, /não tem espaço/);
  assert.equal(E.saldoDe("carteira:forte"), carteira);
  // A bolsa cabe (não ocupa) e abre espaço.
  assert.ok(L.comprar("forte", "shopping", "bolsa", 1, "balcao", "carteira").ok);
  assert.equal(capacidade("forte"), 20);
  assert.ok(L.comprar("forte", "konbini", "onigiri", 1, "balcao", "carteira").ok);
  // Quem passou do limite pode tirar coisas (só não pode pegar mais).
  const cheia = { itens: [{ id: "agua", nome: "Água", emoji: "💧", qtd: 30 }] };
  assert.equal(semEspaco("forte", cheia, { itens: [{ id: "agua", nome: "Água", emoji: "💧", qtd: 25 }] }), null);
  assert.ok(semEspaco("forte", cheia, { itens: [{ id: "agua", nome: "Água", emoji: "💧", qtd: 31 }] }));
  bate();
});
