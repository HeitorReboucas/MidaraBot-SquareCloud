// Tela 📅 Hoje: missões (contam, sorteiam entre as possíveis, resgate paga uma vez da reserva), conquistas, comer
// rápido e os conjuntos de acessórios. A tela cabe no container.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const M = await import("../src/sistemas/missoes.ts");
const H = await import("../src/sistemas/hoje.ts");
const A = await import("../src/sistemas/acessorios.ts");
const D = await import("../src/sistemas/acessorios-dados.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS, mochilaDe, darDoCatalogo } = await import("../src/sistemas/mochila.ts");
const { NECESSIDADES } = await import("../src/sistemas/necessidades.ts");
const { progressoDe } = await import("../src/sistemas/progresso.ts");
const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");

FICHAS.gravar("h", { usuario: "h", nome: "H", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0" });
E.ligarEconomia();
E.creditarPersonagem("h");
const dar = (id: string, qtd = 1) => {
  const r = darDoCatalogo(mochilaDe("h"), id, qtd);
  assert.ok(r.ok);
  MOCHILAS.gravar("h", r.mochila);
};
const sem: import("../src/sistemas/missoes.ts").Pode = { emprego: false, estudo: false, cozinha: false, celular: false };

test("missões: só as possíveis, contam e o resgate paga uma vez (XP, reserva e Onyra)", async () => {
  const ms = M.missoesDe("h", sem);
  assert.equal(ms.filter((m) => m.periodo === "d").length, M.POR_DIA + 1, "as sorteadas + a fixa do limite de RP");
  assert.ok(ms.some((m) => m.id === M.MISSAO_DO_TETO.id), "a missão do limite de RP é de todos, todo dia");
  assert.equal(ms.filter((m) => m.periodo === "s").length, M.POR_SEMANA);
  assert.ok(ms.every((m) => !["turno", "aula", "cozinhar", "post", "s_turnos", "s_aulas", "s_capricho"].includes(m.id)), "sem emprego/estudo/casa/celular");
  const alvo = ms.find((m) => m.periodo === "d" && m.id !== M.MISSAO_DO_TETO.id)!;
  M.registrarAcao("h", alvo.acao, alvo.meta);
  const pronta = M.missoesDe("h", sem).find((m) => m.id === alvo.id)!;
  assert.ok(pronta.pronta && !pronta.resgatada);
  const xp = progressoDe("h").xp;
  const conta = E.saldoDaConta("h");
  const { gemasDe } = await import("../src/sistemas/onyra.ts");
  const onyra = gemasDe("h");
  assert.equal(H.resgatar("h", "d", pronta.id, sem).tipo, "sucesso");
  assert.equal(H.resgatar("h", "d", pronta.id, sem).tipo, "erro", "uma vez");
  assert.equal(gemasDe("h"), onyra + M.ONYRA_DA_MISSAO.d, "a missão do dia dá a Onyra dela, uma vez");
  assert.equal(progressoDe("h").xp, xp + pronta.xp);
  assert.equal(E.saldoDaConta("h"), conta + pronta.ienes, "da reserva");
  assert.equal(E.auditoria().diferenca, 0);
});

test("conquistas: ligam pela contagem e pelo nível", () => {
  M.registrarAcao("h", "compra", 50);
  const novas = M.conferirConquistas("h", 10);
  assert.ok(novas.some((c) => c.id === "compra50") && novas.some((c) => c.id === "nivel10"));
  assert.equal(M.conferirConquistas("h", 10).length, 0, "não liga duas vezes");
});

test("consumo rápido: pega o que mais mata a necessidade mais baixa", () => {
  dar("onigiri", 2);
  dar("agua", 2);
  NECESSIDADES.gravar("h", { fome: 90, sede: 10, energia: 100, higiene: 100, em: Date.now() });
  const r = H.comerRapido("h");
  assert.equal(r.tipo, "sucesso");
  assert.equal(mochilaDe("h").itens.find((x) => x.id === "agua")?.qtd, 1, "bebeu a água");
});

test("conjuntos de acessórios: salva e troca com um clique", () => {
  dar("gravata_de_seda");
  dar("bone_esportivo");
  assert.ok(A.equipar("h", "Gravata de seda").ok);
  assert.ok(A.salvarConjunto("h", 0).ok);
  assert.ok(A.tirar("h", 0).ok);
  assert.ok(A.equipar("h", "Boné esportivo").ok);
  assert.ok(A.salvarConjunto("h", 1).ok);
  assert.ok(A.usarConjunto("h", 0).ok);
  assert.deepEqual(D.equipados("h"), ["gravata_de_seda"]);
  assert.ok(mochilaDe("h").itens.some((x) => x.id === "bone_esportivo"), "o boné voltou para a mochila");
});

test("tela Hoje cabe no container", async () => {
  const t = await H.telaHoje("h", 0xd9659f);
  assert.deepEqual(foraDosLimitesV2(medirV2(t.components)), []);
});

test("conquistas: 50+, ids únicos, cada uma num grupo, e a tela cabe com todas ganhas", async () => {
  assert.ok(M.CONQUISTAS_LISTA.length >= 50);
  assert.equal(new Set(M.CONQUISTAS_LISTA.map((c) => c.id)).size, M.CONQUISTAS_LISTA.length);
  for (const c of M.CONQUISTAS_LISTA) assert.equal(M.GRUPOS_DE_CONQUISTA.filter((g) => g.de(c)).length, 1, c.id);
  for (const a of ["rp", "turno", "turno_bom", "aula", "presente", "cozinhar", "capricho", "compra", "viagem", "post", "luta", "vitoria"] as const) M.registrarAcao("todas", a, 10_000);
  assert.equal(M.conferirConquistas("todas", 50).length, M.CONQUISTAS_LISTA.filter((c) => !c.marco).length);
  M.ganharConquistas("todas", M.CONQUISTAS_LISTA.filter((c) => c.marco).map((c) => c.id));
  assert.equal(M.conquistasDe("todas").length, M.CONQUISTAS_LISTA.length);
  const t = await H.telaConquistas("todas", 0xd9659f);
  assert.deepEqual(foraDosLimitesV2(medirV2(t.components)), []);
  // Cada grupo abre a página com como ganhar cada uma (imagem), dentro dos limites.
  for (let n = 0; n < M.GRUPOS_DE_CONQUISTA.length; n++) {
    const g = await H.telaGrupoDeConquistas("h", 0xd9659f, n, "c");
    assert.deepEqual(foraDosLimitesV2(medirV2(g.components)), [], M.GRUPOS_DE_CONQUISTA[n]!.nome);
  }
});

test("marcos: 25+, todo marco tem regra (menos os de momento) e ligam pelo estado", async () => {
  const MC = await import("../src/sistemas/marcos.ts");
  const R = await import("../src/sistemas/relacionamentos.ts");
  const J = await import("../src/sistemas/empregos.ts");
  const marcos = M.CONQUISTAS_LISTA.filter((c) => c.marco);
  assert.ok(marcos.length >= 25);
  for (const c of marcos) if (!["m_troca", "m_quitou"].includes(c.id) && c.marco !== "colecao" && !(c.marco === "luta" && !["m_faixa_preta", "m_arquimago"].includes(c.id))) assert.ok(MC.REGRAS_DOS_MARCOS[c.id], `${c.id} sem regra`);
  R.RELACOES.gravar(["h", "outro"].sort().join(":"), { status: "casamento", desde: 0 });
  J.contratar("h", "konbini", { forcar: true });
  const novos = MC.conferirMarcos("h").map((c) => c.id);
  for (const id of ["m_amizade", "m_namoro", "m_noivado", "m_casamento", "m_emprego"]) assert.ok(novos.includes(id), id);
  assert.ok(!novos.includes("m_ceo"), "não é CEO");
  assert.equal(MC.conferirMarcos("h").length, 0, "não liga duas vezes");
});

test("missão fixa do limite de RP: conta as mensagens do dia e paga só Onyra", async () => {
  const { gemasDe } = await import("../src/sistemas/onyra.ts");
  const fixa = () => M.missoesDe("t", sem).find((m) => m.id === M.MISSAO_DO_TETO.id)!;
  assert.ok(!fixa().pronta);
  M.registrarAcao("t", "rp", M.TETO_DE_RP_POR_DIA);
  assert.ok(fixa().pronta);
  const [xp, onyra] = [progressoDe("t").xp, gemasDe("t")];
  assert.equal(H.resgatar("t", "d", M.MISSAO_DO_TETO.id, sem).tipo, "sucesso");
  assert.equal(progressoDe("t").xp, xp, "sem XP");
  assert.equal(gemasDe("t"), onyra + M.MISSAO_DO_TETO.onyra!);
});
