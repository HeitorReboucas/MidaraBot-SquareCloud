// Balcão das lojas e consumo em imagem (pedido do dono, 27/11/2026): a vitrine, o cupom e as barras antes → depois saem
// deitadas (1200 de largura, até 820 de altura) em todo caso, e as telas cabem no container V2.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const sharp = (await import("sharp")).default;
const LI = await import("../src/ui/loja-imagem.ts");
const CI = await import("../src/ui/consumir-imagem.ts");
const E = await import("../src/sistemas/economia.ts");
const J = await import("../src/sistemas/empregos.ts");
const L = await import("../src/sistemas/lojas.ts");
const T = await import("../src/sistemas/compras.ts");
const M = await import("../src/sistemas/mochila.ts");
const { LOJAS } = await import("../src/data/lojas.ts");
const { empresaPorId } = await import("../src/data/empresas.ts");
const { itemPorId } = await import("../src/data/itens.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { NECESSIDADES } = await import("../src/sistemas/necessidades.ts");
const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");

const deitada = async (b: Buffer) => {
  const m = await sharp(b).metadata();
  assert.equal(m.width, 1200);
  assert.ok(m.height! <= 820, `alta demais: ${m.height}`);
};
const cabe = (p: { components: unknown[] }) => assert.deepEqual(foraDosLimitesV2(medirV2(p.components as never)), []);
const ficha = (u: string, idade = 25) => FICHAS.gravar(u, {
  usuario: u, nome: "Akemi", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 7, destreza: 7, mental: 7, social: 7 }, aprovadaEm: "x", aprovadaPor: "0",
});
const U = "111111111111111111";
const MENOR = "222222222222222222";

const produto = (id: string, estoque = 12) => {
  const it = itemPorId(id)!;
  return { emoji: it.emoji, nome: it.nome, preco: `M¥ ${it.preco!.toLocaleString("pt-BR")}`, estoque, raridade: it.raridade, adulto: !!it.alcool };
};
const saldos = [{ emoji: "💴", texto: "M¥ 1.000.000" }, { emoji: "🏦", texto: "M¥ 12.345.678" }];

test("vitrine: vazia, poucos, a loja maior, 24 com nomes compridos, esgotados e 20+", async () => {
  const base = { emoji: "🏪", nome: "Konbini 24h", sub: "No balcão ・ Tokyo", saldos };
  await deitada(await LI.desenharVitrine(0xff4fa3, { ...base, produtos: [] }));
  await deitada(await LI.desenharVitrine(0xff4fa3, { ...base, produtos: [produto("onigiri"), produto("agua", 0)] }));
  const maior = LOJAS.reduce((a, b) => (b.itens.length > a.itens.length ? b : a));
  await deitada(await LI.desenharVitrine(0xff4fa3, { ...base, produtos: maior.itens.map(({ id }, n) => produto(id, n % 3 ? 14 : 0)) }));
  const comprido = { ...produto("cerveja", 2), nome: "Um nome de produto comprido demais para a etiqueta", preco: "M¥ 1.750.000.000", bloqueado: true };
  await deitada(await LI.desenharVitrine(0xff4fa3, { ...base, nome: "Uma loja com um nome comprido demais para a placa da fachada", produtos: Array.from({ length: 30 }, () => comprido) }));
});

test("cupom: orçamento com as duas formas, bloqueio 20+ e confirmação por extenso", async () => {
  const it = itemPorId("katsu_sando")!;
  const item = { emoji: it.emoji, nome: it.nome, efeito: it.efeito, raridade: it.raridade, raridadeNome: "Incomum", estoque: 12 };
  const loja = { emoji: "🏪", nome: "Konbini 24h", sub: "No balcão ・ Tokyo" };
  await deitada(await LI.desenharNota(0xff4fa3, {
    modo: "orcamento", loja, item, total: "M¥ 1.140",
    linhas: [{ rotulo: "Quantidade", valor: "3" }, { rotulo: "Preço de cada", valor: "M¥ 380" }, { rotulo: "Traço da raça", valor: "−M¥ 57" }],
    pagamentos: [
      { emoji: "💴", rotulo: "Carteira", saldo: "M¥ 1.250", depois: "M¥ 110", da: true },
      { emoji: "🏦", rotulo: "Conta do MiBank", saldo: "M¥ 200", depois: "faltam M¥ 940", da: false },
    ],
  }));
  await deitada(await LI.desenharNota(0xff8a7a, {
    modo: "orcamento", loja, item: { ...item, estoque: 0, adulto: true, efeito: "x ".repeat(200) }, total: "M¥ 225",
    linhas: [{ rotulo: "Quantidade", valor: "1" }], pagamentos: [], bloqueio: "Bebida alcoólica: só para quem tem 20 anos ou mais.",
  }));
  await deitada(await LI.desenharNota(0xff4fa3, {
    modo: "confirmar", loja, item, total: "M¥ 1.234.567.890",
    linhas: [{ rotulo: "Katsu sando", valor: "9.999 × M¥ 380" }, { rotulo: "Traço da raça", valor: "+M¥ 38" }],
    extenso: `${M.porExtenso(1_234_567_890)} Mi-Yens`, rodape: "O item vai direto para a sua mochila.",
    pagamentos: [{ emoji: "💴", rotulo: "Carteira", saldo: "M¥ 1.250", depois: "M¥ 110", da: true, escolhida: true }],
  }));
});

test("consumo: sem efeito, com 4+ efeitos e a vida com máximo próprio", async () => {
  const barras = (["vida", "fome", "sede", "energia", "higiene"] as const).map((chave) => ({ chave, emoji: "❤️", nome: chave, antes: 20, depois: chave === "fome" ? 55 : 20, max: chave === "vida" ? 142 : 100 }));
  const c = { item: { emoji: "🥪", nome: "Katsu sando", raridade: "incomum" as const }, titulo: "Você comeu Katsu sando", sub: "Era o último da mochila", chips: [] };
  await deitada(await CI.desenharConsumo(0xff4fa3, { ...c, barras, efeitos: [] }));
  const efeito = { emoji: "🎯", titulo: "+2 s nos minigames com um texto comprido", sub: "por 2 h, até 18:40 e mais um pouco de texto", bom: true };
  await deitada(await CI.desenharConsumo(0xff4fa3, { ...c, barras, efeitos: Array.from({ length: 6 }, (_, n) => ({ ...efeito, bom: n % 2 === 0, sub: n ? efeito.sub : "" })) }));
});

test("o balcão em imagem cabe no container (loja, item, 20+ e confirmação)", async () => {
  E.prepararEconomia();
  J.abrirEmpresas();
  ficha(U);
  ficha(MENOR, 19);
  E.creditarPersonagem(U);
  const maior = LOJAS.reduce((a, b) => (b.itens.length > a.itens.length ? b : a));
  for (const l of [maior, ...LOJAS.filter((x) => ["izakaya", "hangar", "pet_shop"].includes(x.empresa))]) {
    const e = empresaPorId(l.empresa)!;
    const p = await T.telaLoja(U, e, "balcao", { tipo: "sucesso", frase: "Comprou." });
    cabe(p);
    assert.ok(p.files?.some((f) => (f as { name?: string }).name === "vitrine.webp"), `${e.id}: a vitrine vai anexada`);
  }
  const izakaya = empresaPorId("izakaya")!;
  cabe(await T.telaItem(U, izakaya, "balcao", "cerveja", 2));
  const menor = await T.telaItem(MENOR, izakaya, "balcao", "cerveja", 1);
  cabe(menor);
  assert.ok(!JSON.stringify(menor.components).includes("loja:p:"), "menor de 20: sem os botões de pagar");
  const conf = await T.telaConfirmar(U, izakaya, "balcao", "cerveja", 2, "carteira");
  cabe(conf);
  assert.ok(JSON.stringify(conf.components).includes("loja:c:izakaya:b:cerveja:2:c"), "o Confirmar continua com o mesmo id");
  // O app continua como era (sem a nota do balcão).
  const app = await T.telaItem(U, izakaya, "app", "cerveja", 1);
  assert.ok(!app.files?.some((f) => (f as { name?: string }).name === "nota.webp"));
  assert.ok(L.prateleira("izakaya").length > 0);
});

test("consumir devolve antes e depois; o buff e o debuff que saiu viram efeitos; a tela com a imagem cabe", async () => {
  ficha(U);
  NECESSIDADES.gravar(U, { fome: 10, sede: 80, em: Date.now() });
  const m = M.darDoCatalogo(M.mochilaDe(U), "katsu_sando", 2);
  assert.ok(m.ok);
  M.MOCHILAS.gravar(U, m.mochila);
  const r = M.consumirUm(U, "Katsu sando");
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(Math.floor(r.depois.fome - r.antes.fome), itemPorId("katsu_sando")!.fome);
  const efeitos = M.efeitosDoConsumo(r.c, r.antes, r.depois, 100);
  assert.ok(efeitos.some((x) => x.bom && x.titulo.includes("minigames")), "o buff de minigame aparece");
  assert.ok(efeitos.some((x) => x.bom && x.titulo === "Saiu: Fome"), "a fome passou de 25");
  const png = await CI.desenharConsumo(0xff4fa3, {
    item: { emoji: r.c.emoji, nome: r.c.nome, raridade: r.c.raridade }, titulo: "t", sub: "s", chips: [],
    barras: [{ chave: "fome", emoji: "🍙", nome: "Fome", antes: r.antes.fome, depois: r.depois.fome, max: 100 }], efeitos,
  });
  await deitada(png);
  const { AttachmentBuilder } = await import("discord.js");
  const consumo = { url: "attachment://consumo.webp", arquivo: new AttachmentBuilder(png, { name: "consumo.webp" }), alt: r.frase };
  const f = FICHAS.pegar(U)!;
  const geral = await M.telaMochila(f, M.mochilaDe(U), { dono: true, consumo });
  cabe(geral);
  assert.ok(geral.files?.some((x) => (x as { name?: string }).name === "consumo.webp"));
  cabe(await M.telaItem(f, M.mochilaDe(U), "Katsu sando", { dono: true, consumo }));
});
