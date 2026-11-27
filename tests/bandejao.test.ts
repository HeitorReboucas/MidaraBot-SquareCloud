// Bandejão: só quem estuda, em Tokyo, até 2 por dia; paga a universidade (auditoria bate) e enche fome e sede na hora.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const B = await import("../src/sistemas/bandejao.ts");
const D = await import("../src/sistemas/estudos-dados.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { LOCAIS } = await import("../src/sistemas/viagem.ts");
const { NECESSIDADES, necessidadesDe } = await import("../src/sistemas/necessidades.ts");

const t0 = Date.UTC(2026, 10, 27, 15);
FICHAS.gravar("al", { usuario: "al", nome: "Al", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 20,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0" });
E.prepararEconomia();
E.creditarPersonagem("al");
LOCAIS.gravar("al", { cidade: "tokyo" });

test("só quem estuda; enche fome e sede, paga a universidade e vale 2 por dia", () => {
  assert.match((B.comerNoBandejao("al", t0) as { erro: string }).erro, /estuda/);
  D.MATRICULAS.gravar("al", { curso: "exatas", desde: t0, periodo: 0 } as never);
  NECESSIDADES.gravar("al", { ...necessidadesDe("al", t0), fome: 10, sede: 10 });
  const caixa = E.saldoDe("empresa:universidade");
  assert.ok(B.comerNoBandejao("al", t0).ok);
  assert.equal(necessidadesDe("al", t0).fome, 10 + B.REFEICAO_DO_BANDEJAO.fome);
  assert.equal(E.saldoDe("empresa:universidade"), caixa + B.PRECO_DO_BANDEJAO);
  assert.ok(B.comerNoBandejao("al", t0 + 1000).ok);
  assert.match((B.comerNoBandejao("al", t0 + 2000) as { erro: string }).erro, /amanhã/);
  assert.ok(B.comerNoBandejao("al", t0 + 24 * 60 * 60 * 1000).ok, "outro dia, de novo");
  LOCAIS.gravar("al", { cidade: "osaka" });
  assert.match((B.comerNoBandejao("al", t0 + 2 * 24 * 60 * 60 * 1000) as { erro: string }).erro, /Tokyo/);
  assert.equal(E.auditoria().diferenca, 0);
});
