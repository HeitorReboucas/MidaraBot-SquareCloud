// /guia: todo guia monta, toda página cabe no container do Discord, e o texto sai dos dados (mudou o número no
// código, mudou o guia).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";

const { GUIAS, guiaPorId } = await import("../src/guias/index.ts");
const { paginas, LIMITE_DE_TEXTO } = await import("../src/guias/guia.ts");
const { telaDoGuia, telaDoMenu } = await import("../src/guias/telas.ts");
const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
const { lembrarComandos, mencionarComandos } = await import("../src/comandos/mencoes.ts");

type No = { custom_id?: string; components?: No[]; accessory?: No };
const json = (p: { components: { toJSON(): unknown }[] }) => p.components.map((c) => c.toJSON());
const textoDoGuia = (id: string) => paginas(guiaPorId(id)!).flat().map((b) => `${b.titulo ?? ""}\n${b.texto}`).join("\n");
const ids = (n: No): string[] => [...(n.custom_id ? [n.custom_id] : []), ...(n.components ?? []).flatMap(ids), ...(n.accessory ? ids(n.accessory) : [])];

test("todo guia tem id único e toda página cabe num container, com ícone grande no título e nas seções", async () => {
  assert.equal(new Set(GUIAS.map((g) => g.id)).size, GUIAS.length);
  for (const g of GUIAS) {
    assert.ok(!g.id.includes(":"), `${g.id}: o id vai no customId`);
    assert.ok(g.resumo.length <= 100, `${g.id}: resumo maior que a descrição do menu`);
    const lista = paginas(g);
    assert.ok(lista.length > 0, g.id);
    for (const [i, pagina] of lista.entries()) {
      const tela = await telaDoGuia(g, i);
      const j = json(tela) as No[];
      const erros = foraDosLimitesV2(medirV2(j));
      assert.deepEqual(erros, [], `${g.id} p${i + 1}: ${erros.join(", ")}`);
      const cids = j.flatMap(ids);
      assert.equal(new Set(cids).size, cids.length, `${g.id} p${i + 1}: customId repetido`);
      for (const c of cids) assert.ok(c.length <= 100, c);
      // Hierarquia: o título e cada seção com título levam a arte grande à direita (seção = tipo 9 com thumbnail).
      const secoes = (j[0] as { components: { type: number; accessory?: { type: number } }[] }).components.filter((c) => c.type === 9 && c.accessory?.type === 11);
      assert.equal(secoes.length, 1 + pagina.filter((b) => b.titulo).length, `${g.id} p${i + 1}: falta ícone à direita`);
      assert.ok((tela.files?.length ?? 0) >= 1, `${g.id} p${i + 1}: os ícones vão anexados`);
    }
  }
});

test("o menu tem uma opção para cada guia e cabe no container", async () => {
  const tela = await telaDoMenu();
  const t = JSON.stringify(json(tela));
  assert.ok(t.includes('"custom_id":"guia:abrir"'));
  for (const g of GUIAS) assert.ok(t.includes(`"value":"${g.id}"`), g.id);
  assert.deepEqual(foraDosLimitesV2(medirV2(json(tela) as No[])), []);
  assert.ok(GUIAS.length <= 25, "o menu do Discord aceita 25 opções");
});

test("os guias leem os números dos sistemas (mudou no código, mudou no guia)", async () => {
  const { MORADIAS } = await import("../src/data/moradias.ts");
  const { MEIOS } = await import("../src/sistemas/viagem.ts");
  const antes = [MORADIAS.apartamento.compra, MEIOS.trem!.custo.longe] as const;
  MORADIAS.apartamento.compra = 12_345;
  MEIOS.trem!.custo.longe = 777;
  try {
    assert.ok(textoDoGuia("moradia").includes("M¥ 12.345"));
    assert.ok(textoDoGuia("viagem").includes("M¥ 777"));
  } finally {
    MORADIAS.apartamento.compra = antes[0];
    MEIOS.trem!.custo.longe = antes[1];
  }
  const { RACAS } = await import("../src/data/racas.ts");
  const t = textoDoGuia("ficha");
  for (const r of RACAS) assert.ok(t.includes(r.nome), r.nome);
});

test("o guia de comandos lista os de membro (com o /guia) e esconde os da equipe", () => {
  const t = textoDoGuia("comandos");
  for (const c of ["/perfil", "/celular", "/guia", "/dar", "/trocar"]) assert.ok(t.includes(`\`${c}\``), c);
  assert.ok(!t.includes("/admin"));
});

test("guia longo vira várias páginas, com setas e o menu Ir para", async () => {
  const longo = {
    id: "longo", titulo: "Longo", emoji: "📜", resumo: "teste", grupo: "comeco" as const,
    secoes: () => Array.from({ length: 12 }, (_, i) => ({ emoji: "📜", titulo: `Parte ${i + 1}`, texto: "x".repeat(900) })),
  };
  const lista = paginas(longo);
  assert.ok(lista.length >= 3);
  const t = JSON.stringify(json(await telaDoGuia(longo, 0)));
  assert.ok(t.includes("guia:ver:longo:1"));
  assert.ok(t.includes('"custom_id":"guia:ir:longo"'));
  assert.ok(t.includes("guia:menu"));
  // Seção maior que uma página é cortada nas quebras de linha; só o primeiro pedaço leva o título.
  const gigante = { ...longo, secoes: () => [{ emoji: "📜", titulo: "Lista", texto: Array.from({ length: 200 }, (_, i) => `linha ${i} ${"y".repeat(40)}`).join("\n") }] };
  const partes = paginas(gigante);
  assert.ok(partes.length > 1);
  for (const p of partes) for (const b of p) assert.ok(b.texto.length <= LIMITE_DE_TEXTO);
  assert.equal(partes[0]![0]!.titulo, "Lista");
  assert.equal(partes[1]![0]!.titulo, undefined);
});

test("menção de comando: só com o id registrado e só entre crases", () => {
  lembrarComandos([{ id: "1", name: "perfil" }, { id: "2", name: "admin" }]);
  try {
    assert.equal(mencionarComandos("Abra o `/perfil` e veja."), "Abra o </perfil:1> e veja.");
    assert.equal(mencionarComandos("`/admin ficha ver`"), "</admin ficha ver:2>");
    assert.equal(mencionarComandos("`/loja` 3/6 /perfil"), "`/loja` 3/6 /perfil");
  } finally {
    lembrarComandos([]);
  }
});
