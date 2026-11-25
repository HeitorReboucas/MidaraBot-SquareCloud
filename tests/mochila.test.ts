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

// ---------------- Catálogo e mochila com categorias (25/11/2026) ----------------

test("catálogo: IDs únicos e válidos, toda categoria com itens", async () => {
  const { ITENS, CATEGORIAS_DE_ITEM } = await import("../src/data/itens.ts");
  const ids = ITENS.map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length, "ID repetido no catálogo");
  for (const x of ITENS) {
    assert.match(x.id, /^[a-z0-9_]+$/, `ID inválido: ${x.id}`);
    assert.ok(x.nome.length <= 40, `nome longo: ${x.nome}`);
    assert.ok(!(await import("../src/sistemas/mochila.ts")).pareceDinheiro(x.nome), `item com nome de dinheiro: ${x.nome}`);
  }
  for (const c of CATEGORIAS_DE_ITEM) assert.ok(ITENS.some((x) => x.categoria === c.chave), `categoria vazia: ${c.nome}`);
  // Celulares: um de cada tier.
  assert.deepEqual(ITENS.filter((x) => x.tier).map((x) => x.tier).sort(), [1, 2, 3]);
});

test("a equipe só dá item que existe no catálogo, pelo ID", async () => {
  const { darDoCatalogo, categoriaDoItem } = await import("../src/sistemas/mochila.ts");
  const r = darDoCatalogo({ itens: [] }, "onigiri", 3);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.deepEqual(r.item, { id: "onigiri", nome: "Onigiri", emoji: "🍙", qtd: 3 });
  assert.equal(categoriaDoItem(r.item), "comida");
  assert.equal(darDoCatalogo({ itens: [] }, "espada_lendaria_inventada", 1).ok, false, "ID que não existe não cria item");
  // Item antigo (sem ID) fica em "Outros".
  assert.equal(categoriaDoItem({ nome: "Poção", emoji: "🧪", qtd: 1 }), "outros");
});

test("passar item para outro jogador mantém o ID do catálogo", async () => {
  const { darDoCatalogo, transferir } = await import("../src/sistemas/mochila.ts");
  const de = darDoCatalogo({ itens: [] }, "celular_basico", 1);
  assert.ok(de.ok);
  if (!de.ok) return;
  const t = transferir(de.mochila, { itens: [] }, { tipo: "item", nome: "Celular básico", qtd: 1 });
  assert.ok(t.ok);
  if (t.ok) assert.equal(t.para.itens[0]?.id, "celular_basico");
});

test("tela da mochila: categorias, páginas e limites do Discord", async () => {
  const { MessageFlags } = await import("discord.js");
  const { foraDosLimitesV2, medirV2 } = await import("../src/ui/container.ts");
  const { ITENS } = await import("../src/data/itens.ts");
  const { telaMochila, POR_PAGINA } = await import("../src/sistemas/mochila.ts");
  const ficha = { usuario: "1", nome: "Hana" } as Parameters<typeof telaMochila>[0];
  const cheia = { itens: [...ITENS.map((x) => ({ id: x.id, nome: x.nome, emoji: x.emoji, qtd: 99 })), { nome: "Poção antiga", emoji: "🧪", qtd: 1 }], dinheiro: 1500 };
  const json = (p: { components: { toJSON(): unknown }[] }) => JSON.stringify(p.components[0]!.toJSON());
  for (const vista of ["todas", "comida", "bebidas", "celulares", "outros"] as const) {
    for (const pagina of [0, 1, 99]) {
      const p = await telaMochila(ficha, cheia, { dono: true, vista, pagina });
      assert.ok(p.flags & MessageFlags.IsComponentsV2);
      assert.deepEqual(foraDosLimitesV2(medirV2(p.components)), [], `${vista}/${pagina}`);
    }
  }
  const geral = json(await telaMochila(ficha, cheia, { dono: true }));
  assert.ok(geral.includes("mochila:nav:1"), "menu de bolsos");
  assert.ok(geral.includes("Outros (1)"), "item antigo aparece em Outros");
  assert.ok(geral.includes("Bolsos") && geral.includes("Mais raros"), "visão geral com bolsos e os mais raros");
  const todas = json(await telaMochila(ficha, cheia, { dono: true, vista: "todas" }));
  assert.ok(ITENS.length > POR_PAGINA && todas.includes(`1/${Math.ceil((ITENS.length + 1) / POR_PAGINA)}`), "paginação");
  assert.ok(todas.includes("mochila:nav:1:ver:todas:0"), "menu para abrir um item");
  const vazia = json(await telaMochila(ficha, { itens: [] }, { dono: true }));
  assert.ok(!vazia.includes("mochila:consumir"), "sem itens, sem botão de consumir");
});

test("emoji de categoria não é o de nenhum item (senão o item vira a arte da categoria)", async () => {
  const { ITENS, CATEGORIAS_DE_ITEM } = await import("../src/data/itens.ts");
  const { arteDoEmoji } = await import("../src/data/emojis.ts");
  const deItem = new Set(ITENS.map((x) => x.emoji.replace(/️/g, "")));
  for (const c of CATEGORIAS_DE_ITEM) {
    assert.ok(!deItem.has(c.emoji.replace(/️/g, "")), `${c.nome} usa o emoji de um item`);
    assert.ok(arteDoEmoji(c.emoji), `${c.nome} sem arte própria`);
  }
  assert.ok(arteDoEmoji("🎒"), "inventário sem arte própria");
});

test("todo item do catálogo tem arte própria (nada de emoji genérico na mochila)", async () => {
  const { ITENS } = await import("../src/data/itens.ts");
  const { arteDoEmoji } = await import("../src/data/emojis.ts");
  const sem = ITENS.filter((x) => !arteDoEmoji(x.emoji)).map((x) => `${x.emoji} ${x.nome}`);
  assert.deepEqual(sem, [], "itens sem arte própria");
  for (const e of ["🍽️", "↩️", "◀️", "▶️", "💴", "📦", "🎒"]) assert.ok(arteDoEmoji(e), `${e} sem arte própria`);
});
