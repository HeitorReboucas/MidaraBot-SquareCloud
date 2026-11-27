// Relacionamentos: pedidos com afinidade mínima, noivado gasta a Aliança, casamento pede 3 dias de noivado, poliamor
// com consentimento dos parceiros, terminar, ships e torcida, RP juntos com teto por dia e o encontro.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const R = await import("../src/sistemas/relacionamentos.ts");
const F = await import("../src/sistemas/afinidade.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS, mochilaDe, darDoCatalogo } = await import("../src/sistemas/mochila.ts");
const { colecao } = await import("../src/data/banco.ts");
const { bonusDeXp } = await import("../src/sistemas/necessidades.ts");

const AF = colecao<{ pontos: number }>("afinidades");
const par = (a: string, b: string) => [a, b].sort().join(":");
const ficha = (u: string, nome: string) => FICHAS.gravar(u, { usuario: u, nome, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0" });
ficha("a", "Akemi");
ficha("b", "Haru");
ficha("c", "Mei");
const t0 = Date.UTC(2026, 10, 26, 15);
const DIA = 24 * 60 * 60 * 1000;
const aceitaTudo = (a: string, b: string, agora = t0) => {
  for (const [id, p] of R.PEDIDOS.todos()) if ([p.de, p.para].sort().join(":") === par(a, b)) for (const x of p.precisa) R.responder(x, id, true, agora);
};

test("passo a passo com afinidade mínima; noivado gasta a Aliança; casamento pede 3 dias", () => {
  assert.ok(R.pedir("a", "b", "amizade", t0).ok);
  aceitaTudo("a", "b");
  assert.equal(R.relacaoEntre("a", "b")?.status, "amizade");
  assert.equal(R.pedir("a", "b", "interesse", t0).ok, false, "afinidade baixa");
  AF.gravar(par("a", "b"), { pontos: 950 });
  for (const s of ["interesse", "namoro"] as const) { assert.ok(R.pedir("a", "b", s, t0).ok); aceitaTudo("a", "b"); }
  assert.equal(R.relacaoEntre("a", "b")?.status, "namoro");
  assert.match((R.pedir("a", "b", "noivado", t0) as { erro: string }).erro, /Aliança/);
  const r = darDoCatalogo(mochilaDe("a"), "alianca", 1);
  assert.ok(r.ok);
  MOCHILAS.gravar("a", r.mochila);
  assert.ok(R.pedir("a", "b", "noivado", t0).ok);
  aceitaTudo("a", "b");
  assert.equal(R.relacaoEntre("a", "b")?.status, "noivado");
  assert.equal(mochilaDe("a").itens.some((x) => x.id === "alianca"), false, "a aliança foi usada");
  assert.match((R.pedir("a", "b", "casamento", t0 + DIA) as { erro: string }).erro, /3 dias/);
  assert.ok(R.pedir("a", "b", "casamento", t0 + 4 * DIA).ok);
  aceitaTudo("a", "b", t0 + 4 * DIA);
  assert.equal(R.relacaoEntre("a", "b")?.status, "casamento");
  assert.ok(R.relacaoEntre("a", "b")?.ship, "o casal ganhou nome de ship");
});

test("poliamor: namoro com outra pessoa precisa do sim do cônjuge", () => {
  AF.gravar(par("a", "c"), { pontos: 950 });
  for (const s of ["amizade", "interesse"] as const) { assert.ok(R.pedir("a", "c", s, t0).ok); aceitaTudo("a", "c"); }
  assert.ok(R.pedir("a", "c", "namoro", t0).ok);
  const [id, p] = R.PEDIDOS.todos().find(([, x]) => x.tipo === "namoro")!;
  assert.deepEqual(p.precisa.sort(), ["b", "c"]);
  R.responder("c", id, true, t0);
  assert.equal(R.relacaoEntre("a", "c")?.status, "interesse", "falta o sim de b");
  R.responder("b", id, true, t0);
  assert.equal(R.relacaoEntre("a", "c")?.status, "namoro");
});

test("terminar: romance volta para amizade e a afinidade cai", () => {
  const antes = F.afinidadeEntre("a", "c");
  assert.ok(R.terminar("c", "a", t0).ok);
  assert.equal(R.relacaoEntre("a", "c")?.status, "amizade");
  assert.equal(F.afinidadeEntre("a", "c"), antes - R.QUEDA_AO_TERMINAR);
});

test("ships e torcida: alternar e ranking", () => {
  assert.ok(R.shippar("c", "a", "b").ok);
  assert.equal(R.torcidaDe("a", "b"), 1);
  assert.equal(R.rankingDeShips()[0]?.torcida, 1);
  R.shippar("c", "a", "b");
  assert.equal(R.torcidaDe("a", "b"), 0, "shippar de novo tira");
  assert.ok(R.renomearShip("a", "b", "AkeHaru").ok);
  assert.equal(R.relacaoEntre("a", "b")?.ship, "AkeHaru");
});

test("RP juntos sobe com teto por dia; encontro sobe e dá XP aos dois", () => {
  AF.gravar(par("b", "c"), { pontos: 0 });
  for (let k = 0; k < 30; k++) { R.rpNoCanal("b", "canal-x", t0 + k * 1000); R.rpNoCanal("c", "canal-x", t0 + k * 1000 + 500); }
  assert.equal(F.afinidadeEntre("b", "c"), F.TETO_POR_DIA.rp, "teto do dia");
  assert.ok(R.convidarEncontro("b", "c", "canal-y", "Aquário", "tokyo", t0).ok);
  assert.ok(R.aceitarEncontro("c", "b", t0 + 1000).ok);
  // Interação dos dois: uma mensagem de cada não basta; precisa um responder ao outro (A, B, A, B).
  R.rpNoCanal("b", "canal-y", t0 + 2000);
  assert.equal(R.rpNoCanal("c", "canal-y", t0 + 3000).length, 0, "uma de cada ainda não é encontro");
  assert.equal(R.rpNoCanal("c", "canal-y", t0 + 4000).length, 0, "falar sozinho(a) não conta");
  assert.equal(R.rpNoCanal("b", "canal-y", t0 + 5000).length, 0);
  // Resposta depois de 10 min não conta como troca.
  assert.equal(R.rpNoCanal("c", "canal-y", t0 + 5000 + R.JANELA_DO_RP_JUNTOS + 1).length, 0, "resposta atrasada não conta");
  assert.equal(R.rpNoCanal("b", "canal-y", t0 + 5000 + R.JANELA_DO_RP_JUNTOS + 2000).length, 1, "terceira resposta: encontro concluído");
  assert.equal(F.afinidadeEntre("b", "c"), F.TETO_POR_DIA.rp + R.AFINIDADE_DO_ENCONTRO);
  assert.equal(bonusDeXp("b", t0 + 5000 + R.JANELA_DO_RP_JUNTOS + 3000), R.BUFF_DO_ENCONTRO.valor);
});

test("telas de relações cabem no container", async () => {
  const T = await import("../src/sistemas/relacionamentos-telas.ts");
  const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
  R.pedir("c", "b", "interesse", t0);
  for (const p of [await T.telaRelacoes("a", 0xd9659f), await T.telaRelacoes("b", 0xd9659f), await T.telaPar("a", "b", 0xd9659f)]) {
    assert.deepEqual(foraDosLimitesV2(medirV2(p.components)), []);
  }
});

test("encontro em andamento não é trocado por outro (lazer em dupla) e não perde as respostas", () => {
  const t = t0 + 10 * 24 * 60 * 60 * 1000;
  assert.ok(R.convidarEncontro("b", "c", "canal-z", "Parque", "tokyo", t).ok);
  assert.ok(R.aceitarEncontro("c", "b", t + 1).ok);
  R.rpNoCanal("b", "canal-z", t + 1000);
  R.rpNoCanal("c", "canal-z", t + 2000);
  R.marcarEncontro("b", "c", "canal-outro", "Cinema", t + 3000);
  const e = R.ENCONTROS.pegar(["b", "c"].sort().join(":"))!;
  assert.equal(e.canal, "canal-z");
  assert.equal(e.trocas, 1);
});
