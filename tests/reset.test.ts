// Reset total: a pessoa some de tudo, o dinheiro volta para a reserva (auditoria bate), os outros não perdem nada
// e o livro-razão continua com o histórico.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const R = await import("../src/sistemas/reset.ts");
const { FICHAS, ROLAGENS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS, mochilaDe, darDoCatalogo } = await import("../src/sistemas/mochila.ts");
const { MORADIAS_ } = await import("../src/sistemas/moradia.ts");
const { colecao } = await import("../src/data/banco.ts");
const AFINIDADES = colecao<{ pontos: number }>("afinidades");

const A = "111111111111111111";
const B = "222222222222222222";
const ficha = (u: string) => FICHAS.gravar(u, {
  usuario: u, nome: u, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 7, destreza: 7, mental: 7, social: 7 }, aprovadaEm: "x", aprovadaPor: "0",
});

test("reset total: some de tudo, dinheiro na reserva, os outros intactos", () => {
  E.ligarEconomia();
  for (const u of [A, B]) { ficha(u); E.creditarPersonagem(u); }
  ROLAGENS.gravar(A, { raca: "humano" } as never);
  E.mover("mibank", `banco:${A}`, 5_000, "admin", "teste");
  const r = darDoCatalogo(mochilaDe(A), "onigiri", 3);
  assert.ok(r.ok);
  MOCHILAS.gravar(A, r.mochila);
  AFINIDADES.gravar(`${A}:${B}`, { pontos: 300 });
  // A é morador(a) na casa de B: B continua com a casa, A sai da lista.
  MORADIAS_.gravar(`${B}:casa`, { dono: B, tipo: "casa", moradores: [A], convidados: [], canal: null } as never);
  // B foi aprovado(a) por A (equipe): resetar A não pode apagar a ficha de B.
  FICHAS.gravar(B, { ...FICHAS.pegar(B)!, aprovadaPor: A });
  const ofertas = colecao<{ de: string; para: string }>("ofertas");
  ofertas.gravar("x1", { de: B, para: A });
  const pendentes = colecao<{ usuario: string; empresa: string; valor: number; em: number }>("salarios-pendentes");
  pendentes.gravar("p1", { usuario: A, empresa: "konbini", valor: 1_200, em: 0 });
  const lancamentosAntes = E.LANCAMENTOS.todos().length;
  const reservaAntes = E.saldoDe("mibank");
  const carteira = E.saldoDe(`carteira:${A}`) + E.saldoDaConta(A);

  const res = R.resetarDados(A);
  assert.equal(res.devolvido, carteira);
  assert.equal(E.saldoDe("mibank"), reservaAntes + carteira, "o dinheiro voltou para a reserva");
  assert.equal(E.auditoria().diferenca, 0);
  assert.equal(FICHAS.pegar(A), null);
  assert.equal(ROLAGENS.pegar(A), null, "rola raça de novo");
  assert.equal(MOCHILAS.pegar(A), null);
  assert.equal(AFINIDADES.pegar(`${A}:${B}`), null);
  assert.equal(ofertas.pegar("x1"), null, "oferta para a pessoa sai");
  assert.equal(pendentes.pegar("p1"), null, "salário pendente do personagem antigo sai");
  assert.deepEqual(MORADIAS_.pegar(`${B}:casa`)?.moradores, [], "saiu da casa do outro, a casa ficou");
  assert.equal(FICHAS.pegar(B)?.aprovadaPor, A, "a ficha que A aprovou continua");
  assert.ok(E.LANCAMENTOS.todos().length > lancamentosAntes, "o livro-razão guarda o histórico (e a devolução)");
});
