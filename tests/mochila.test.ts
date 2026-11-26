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

test("imagem do perfil (diário) sai como PNG 1200x675, com ou sem foto, com ou sem efeitos", async () => {
  const sharp = (await import("sharp")).default;
  const { desenharFicha } = await import("../src/ui/ficha-imagem.ts");
  const atributos = [
    { nome: "Corpo", emoji: "💪", atual: 3, maximo: 7 },
    { nome: "Destreza", emoji: "🏃", atual: 5, maximo: 5 },
    { nome: "Mental", emoji: "🧠", atual: 1, maximo: 6 },
    { nome: "Social", emoji: "💬", atual: 4, maximo: 9 },
  ];
  const corpo = [
    { emoji: "❤️", nome: "Vida", valor: 12, max: 95 },
    { emoji: "🍙", nome: "Fome", valor: 72, max: 100 },
    { emoji: "💧", nome: "Sede", valor: 0, max: 100 },
    { emoji: "⚡", nome: "Energia", valor: 84, max: 100 },
    { emoji: "🧼", nome: "Higiene", valor: 90, max: 100 },
  ];
  const casos = [
    { foto: null, efeitos: [], etiquetas: [{ emoji: "📍", texto: "Kyoto" }], cor: 0xd9659f },
    {
      foto: "nao-existe.png",
      efeitos: [{ emoji: "🩹", nome: "Ferido(a)" }, { emoji: "🥵", nome: "Desidratação" }, { emoji: "🤢", nome: "Doença" }],
      etiquetas: [{ emoji: "📍", texto: "Kyoto" }, { emoji: "☕", texto: "Barista ・ Café com um nome bem comprido mesmo" }, { emoji: "🎓", texto: "Faculdade de Exatas" }],
      cor: 0xffffff, // cor clara: escurece
    },
  ];
  for (const c of casos) {
    const png = await desenharFicha({
      nome: "Sakura Haruno", sub: "Elfo ・ Mulher ・ 120 anos", emojiSemFoto: "🧝", atributos, corpo,
      nivel: { nivel: 12, titulo: "Rosto Conhecido", emoji: "🌸", noNivel: 640, precisa: 1200, maximo: false }, ...c,
    });
    const meta = await sharp(png).metadata();
    assert.equal(meta.format, "png");
    assert.equal(meta.width, 1200);
    assert.equal(meta.height, 675);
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

test("presente com vários itens: aceitar duas vezes só passa uma vez, e falha não muda nada", async () => {
  const { MOCHILAS } = await import("../src/sistemas/mochila.ts");
  const { OFERTAS, concluirOferta } = await import("../src/sistemas/trocas.ts");
  MOCHILAS.gravar("x", { itens: [{ nome: "Bolinho", emoji: "🍡", qtd: 3 }], dinheiro: 1000 });
  MOCHILAS.gravar("y", { itens: [], dinheiro: 10 });
  OFERTAS.gravar("p1", { de: "x", para: "y", itens: [{ tipo: "dinheiro", valor: 600 }, { tipo: "item", nome: "Bolinho", qtd: 2 }], bilhete: "oi", estado: "aberta", criada: Date.now() });
  assert.ok(concluirOferta("p1").ok);
  assert.equal(concluirOferta("p1").ok, false, "o segundo clique não acha mais a proposta");
  assert.equal(MOCHILAS.pegar("x")!.dinheiro, 400);
  assert.equal(MOCHILAS.pegar("y")!.dinheiro, 610);
  assert.equal(MOCHILAS.pegar("y")!.itens[0]!.qtd, 2);
  assert.equal(total(MOCHILAS.pegar("x")!, MOCHILAS.pegar("y")!), 1010);
  // Um item do presente não existe mais: tudo ou nada (o dinheiro do mesmo presente também não passa).
  OFERTAS.gravar("p2", { de: "x", para: "y", itens: [{ tipo: "dinheiro", valor: 100 }, { tipo: "item", nome: "Bolinho", qtd: 5 }], estado: "aberta", criada: Date.now() });
  assert.equal(concluirOferta("p2").ok, false);
  assert.equal(OFERTAS.pegar("p2"), null);
  assert.equal(MOCHILAS.pegar("x")!.dinheiro, 400);
  assert.equal(MOCHILAS.pegar("x")!.itens[0]!.qtd, 1);
});

test("por extenso: valores da revisão da troca", async () => {
  const { porExtenso, ienesPorExtenso } = await import("../src/sistemas/mochila.ts");
  const casos: [number, string][] = [
    [0, "zero"], [1, "um"], [15, "quinze"], [21, "vinte e um"], [100, "cem"], [101, "cento e um"], [999, "novecentos e noventa e nove"],
    [1000, "mil"], [1001, "mil e um"], [1500, "mil e quinhentos"], [2010, "dois mil e dez"], [10000, "dez mil"],
    [123456, "cento e vinte e três mil, quatrocentos e cinquenta e seis"], [1000000, "um milhão"], [2000100, "dois milhões e cem"],
    [2345678, "dois milhões, trezentos e quarenta e cinco mil, seiscentos e setenta e oito"], [1000000000, "um bilhão"],
  ];
  for (const [n, t] of casos) assert.equal(porExtenso(n), t, String(n));
  assert.equal(ienesPorExtenso(10000), "M¥ 10.000 (dez mil)");
});

test("oferta: junta o mesmo item, nunca passa do que a mochila tem, e tira", async () => {
  const { VALOR_DINHEIRO, disponivel, porNaLista, tirarDaLista, MAX_NA_LISTA } = await import("../src/sistemas/oferecer.ts");
  const m = { itens: [{ nome: "Bolinho", emoji: "🍡", qtd: 3 }, { nome: "Chá", emoji: "🍵", qtd: 1 }], dinheiro: 500 };
  let r = porNaLista(m, [], "bolinho", 2);
  assert.ok(r.ok);
  r = porNaLista(m, r.lista, "Bolinho", 1);
  assert.ok(r.ok);
  assert.deepEqual(r.lista, [{ tipo: "item", nome: "Bolinho", qtd: 3 }], "junta pelo nome");
  assert.equal(porNaLista(m, r.lista, "Bolinho", 1).ok, false, "não passa do que tem");
  assert.equal(disponivel(m, r.lista, "Bolinho"), 0);
  const d = porNaLista(m, r.lista, VALOR_DINHEIRO, 500);
  assert.ok(d.ok);
  assert.equal(porNaLista(m, d.lista, VALOR_DINHEIRO, 1).ok, false, "nem um iene a mais");
  assert.equal(porNaLista(m, [], "Espada", 1).ok, false, "o que não tem");
  assert.equal(porNaLista(m, [], "Chá", 0).ok, false);
  assert.deepEqual(tirarDaLista(d.lista, VALOR_DINHEIRO), [{ tipo: "item", nome: "Bolinho", qtd: 3 }]);
  const muitas = { itens: Array.from({ length: MAX_NA_LISTA + 1 }, (_, i) => ({ nome: `I${i}`, emoji: "📦", qtd: 1 })) };
  let l: import("../src/sistemas/mochila.ts").Coisa[] = [];
  for (let i = 0; i < MAX_NA_LISTA; i++) { const x = porNaLista(muitas, l, `I${i}`, 1); assert.ok(x.ok); l = x.lista; }
  assert.equal(porNaLista(muitas, l, `I${MAX_NA_LISTA}`, 1).ok, false, "limite de coisas diferentes");
});

test("mesa de troca: mudança desmarca, revisão só com os dois prontos, troca sai uma vez e conserva tudo", async () => {
  const { MOCHILAS } = await import("../src/sistemas/mochila.ts");
  const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
  const { MESAS, mudarOferta, alternarPronto, confirmarNaRevisao, mexerNaMesa, executarTroca, mesaDe } = await import("../src/sistemas/mesa.ts");
  for (const u of ["ma", "mb"]) FICHAS.gravar(u, { usuario: u, nome: u.toUpperCase() } as never);
  MOCHILAS.gravar("ma", { itens: [{ nome: "Bolinho", emoji: "🍡", qtd: 3 }], dinheiro: 1000 });
  MOCHILAS.gravar("mb", { itens: [{ nome: "Chá", emoji: "🍵", qtd: 2 }], dinheiro: 50 });
  const id = "mesa1";
  MESAS.gravar(id, { a: "ma", b: "mb", ofertas: {}, prontos: [], fase: "montando", confirmados: [], canal: "c", atualizada: Date.now() });
  assert.equal(mesaDe("ma")?.[0], id);
  // Mesa vazia não fica pronta.
  assert.equal(mexerNaMesa(id, "ma", (m) => alternarPronto(m, "ma")).ok, false);
  mexerNaMesa(id, "ma", (m) => mudarOferta(m, "ma", [{ tipo: "dinheiro", valor: 300 }, { tipo: "item", nome: "Bolinho", qtd: 1 }]));
  mexerNaMesa(id, "mb", (m) => mudarOferta(m, "mb", [{ tipo: "item", nome: "Chá", qtd: 2 }]));
  mexerNaMesa(id, "ma", (m) => alternarPronto(m, "ma"));
  // Anti-golpe: B muda a oferta depois do ✅ de A → os prontos caem e o aviso aparece.
  const mudou = mexerNaMesa(id, "mb", (m) => mudarOferta(m, "mb", [{ tipo: "item", nome: "Chá", qtd: 1 }]));
  assert.ok(mudou.ok && mudou.mesa.prontos.length === 0 && /mudou a oferta/.test(mudou.mesa.aviso ?? ""));
  mexerNaMesa(id, "ma", (m) => alternarPronto(m, "ma"));
  const dois = mexerNaMesa(id, "mb", (m) => alternarPronto(m, "mb"));
  assert.ok(dois.ok && dois.mesa.fase === "revisao");
  // Só um confirmou: a troca não sai.
  mexerNaMesa(id, "ma", (m) => confirmarNaRevisao(m, "ma"));
  assert.equal(executarTroca(id).ok, false);
  assert.equal(MESAS.pegar(id)!.fase, "montando", "falhou: volta a montar");
  // De novo, agora os dois.
  mexerNaMesa(id, "ma", (m) => alternarPronto(m, "ma"));
  mexerNaMesa(id, "mb", (m) => alternarPronto(m, "mb"));
  mexerNaMesa(id, "ma", (m) => confirmarNaRevisao(m, "ma"));
  mexerNaMesa(id, "mb", (m) => confirmarNaRevisao(m, "mb"));
  assert.ok(executarTroca(id).ok);
  assert.equal(executarTroca(id).ok, false, "o segundo clique não troca de novo");
  assert.equal(MESAS.pegar(id), null);
  const a = MOCHILAS.pegar("ma")!;
  const b = MOCHILAS.pegar("mb")!;
  assert.equal(a.dinheiro, 700);
  assert.equal(b.dinheiro, 350);
  assert.equal(total(a, b), 1050, "Mi-Yens não nasceram nem sumiram");
  assert.equal(a.itens.find((x) => x.nome === "Chá")!.qtd, 1);
  assert.equal(b.itens.find((x) => x.nome === "Bolinho")!.qtd, 1);
  // Quem não está na mesa não mexe.
  MESAS.gravar("mesa2", { a: "ma", b: "mb", ofertas: {}, prontos: [], fase: "montando", confirmados: [], canal: "c", atualizada: Date.now() });
  assert.equal(mexerNaMesa("mesa2", "intruso", (m) => m).ok, false);
  // Mesa parada há mais de 15 min fecha.
  MESAS.gravar("mesa3", { a: "ma", b: "mb", ofertas: {}, prontos: [], fase: "montando", confirmados: [], canal: "c", atualizada: Date.now() - 16 * 60 * 1000 });
  assert.equal(mexerNaMesa("mesa3", "ma", (m) => m).ok, false);
});

test("mesa de troca: se alguém gastou o que pôs, nada muda e a mesa volta a montar", async () => {
  const { MOCHILAS } = await import("../src/sistemas/mochila.ts");
  const { MESAS, executarTroca } = await import("../src/sistemas/mesa.ts");
  MOCHILAS.gravar("ga", { itens: [], dinheiro: 100 });
  MOCHILAS.gravar("gb", { itens: [{ nome: "Chá", emoji: "🍵", qtd: 1 }] });
  MESAS.gravar("mesa4", {
    a: "ga", b: "gb", ofertas: { ga: [{ tipo: "dinheiro", valor: 500 }], gb: [{ tipo: "item", nome: "Chá", qtd: 1 }] },
    prontos: ["ga", "gb"], fase: "revisao", confirmados: ["ga", "gb"], canal: "c", atualizada: Date.now(),
  });
  const r = executarTroca("mesa4");
  assert.equal(r.ok, false);
  assert.equal(MOCHILAS.pegar("ga")!.dinheiro, 100);
  assert.equal(MOCHILAS.pegar("gb")!.itens[0]!.qtd, 1);
  assert.equal(MESAS.pegar("mesa4")!.fase, "montando");
  assert.match(MESAS.pegar("mesa4")!.aviso ?? "", /não saiu/);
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
  assert.deepEqual(ITENS.filter((x) => x.tier).map((x) => x.tier).sort(), [1, 2, 3, 4]);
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
  const t = transferir(de.mochila, { itens: [] }, { tipo: "item", nome: "Celular Hoshi", qtd: 1 });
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
  assert.ok(geral.includes("mochila:nav:1:todas:0:a"), "abas em botão");
  assert.ok(geral.includes("mochila:nav:1:outros:0:a"), "item antigo ganha a aba Outros");
  assert.ok(geral.includes("Bolsos") && geral.includes("Mais raros"), "visão geral com bolsos e os mais raros");
  const todas = json(await telaMochila(ficha, cheia, { dono: true, vista: "todas" }));
  const naLista = ITENS.filter((x) => !x.veiculo).length + 1; // veículo é patrimônio: fica fora da lista
  assert.ok(naLista > POR_PAGINA && todas.includes(`1/${Math.ceil(naLista / POR_PAGINA)}`), "paginação");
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
  // Item novo sem arte: ponha o id aqui até o desenho chegar (skill pedir-emoji). Hoje todos têm.

  // Os pedidos estão em docs/pedidos-emoji/lote-28-higiene.md e lote-30-casa.md.
  // Leva de 26/11/2026 (comidas, bebidas e presentes): pedido em docs/pedidos-emoji/lote-34-itens.md.
  const AGUARDANDO_ARTE: string[] = ["taiyaki", "yakisoba", "okonomiyaki", "katsu_sando", "nikuman", "udon", "yakiniku", "edamame", "senbei", "kare_pan", "morangos", "pessego_branco", "melao_premium", "sorvete", "kakigori", "pudim", "cupcake", "donut", "waffle", "pizza", "yaki_imo", "unaju", "caranguejo", "ramune", "calpis", "matcha_latte", "leite_com_mel", "suco_de_laranja", "suco_de_maca", "agua_de_coco", "limonada", "milkshake", "refrigerante", "iogurte_de_beber", "cha_de_jasmim", "sakura_latte", "highball", "champanhe", "chuhai", "isotonico", "energetico_duplo", "sopa_de_milho", "marcador_de_livro", "grou_de_papel", "caixa_de_balas", "chaveiro", "leque", "omamori", "girassois", "ingressos_de_cinema", "perfume", "pelucia_gigante", "relogio",
    // Lote 35: acessórios (tiers e marcas).
    "laco_de_cetim", "broche_de_fita", "gravata_de_seda", "chapeu_de_aba", "anel_de_prata", "relogio_social", "faixa_de_cabeca", "bone_esportivo", "munhequeira", "oculos_esportivos", "relogio_de_corrida", "fones_esportivos", "oculos_de_leitura", "broche_de_coruja", "oculos_de_armacao_fina", "monoculo_de_cristal", "presilha_de_cabelo", "oculos_de_protecao", "luvas_de_precisao", "bandana_de_trabalho"];
  const sem = ITENS.filter((x) => !arteDoEmoji(x.emoji) && !AGUARDANDO_ARTE.includes(x.id)).map((x) => `${x.emoji} ${x.nome}`);
  assert.deepEqual(sem, [], "itens sem arte própria");
  const chegou = AGUARDANDO_ARTE.filter((id) => ITENS.some((x) => x.id === id && arteDoEmoji(x.emoji)));
  assert.deepEqual(chegou, [], "a arte chegou: tire da lista AGUARDANDO_ARTE");
  for (const e of ["🍽️", "↩️", "◀️", "▶️", "💴", "📦", "🎒"]) assert.ok(arteDoEmoji(e), `${e} sem arte própria`);
});
