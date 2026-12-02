// Premium: Onyra da equipe, rolls pagos com resultado pendente e a escolha da pessoa.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const P = await import("../src/sistemas/premium.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { PROGRESSO, progressoDe, xpNoComecoDo } = await import("../src/sistemas/progresso.ts");
const { racaPorChave } = await import("../src/data/racas.ts");

const humano = racaPorChave("humano")!;
const ficha = (u: string) => FICHAS.gravar(u, { usuario: u, nome: "A", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 25,
  atributos: { ...humano.inicial, corpo: humano.inicial.corpo + 2 }, potencial: { corpo: humano.inicial.corpo + 2, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0" });

test("sem Onyra não rola; a equipe dá e tira, nunca negativo", () => {
  ficha("a");
  assert.equal(P.rolarPremium("a", "potencial").ok, false);
  assert.ok(P.mudarGemas("a", 1000).ok);
  assert.equal(P.mudarGemas("a", -1001).ok, false);
  assert.equal(P.gemasDe("a"), 1000);
});

test("roll de atributo: paga, fica pendente, só um por vez; manter não muda a ficha", () => {
  const r = P.rolarPremium("a", "atributo", "mental", () => 0.99);
  assert.ok(r.ok);
  assert.equal(P.gemasDe("a"), 1000 - P.PRODUTOS.atributo.preco);
  assert.equal(P.rolarPremium("a", "potencial").ok, false, "decida antes");
  const antes = FICHAS.pegar("a")!.potencial;
  assert.ok(P.decidir("a", false).ok);
  assert.deepEqual(FICHAS.pegar("a")!.potencial, antes);
});

test("potencial novo menor que o atributo: desce e o ponto volta livre", () => {
  PROGRESSO.gravar("a", { ...progressoDe("a"), xp: xpNoComecoDo(9), pontosGastos: 2, distribuidos: { corpo: 2 } });
  assert.ok(P.rolarPremium("a", "atributo", "corpo", () => 0).ok); // sorte 0 = potencial no inicial
  const r = P.decidir("a", true);
  assert.ok(r.ok && r.ficha);
  assert.equal(FICHAS.pegar("a")!.atributos.corpo, humano.inicial.corpo);
  assert.equal(progressoDe("a").pontosGastos, 0);
});

test("raça: só até o nível 10; ficar com a nova devolve os pontos e põe a idade na faixa", () => {
  ficha("b");
  P.mudarGemas("b", 2000);
  PROGRESSO.gravar("b", { ...progressoDe("b"), xp: xpNoComecoDo(11) });
  assert.equal(P.rolarPremium("b", "raca").ok, false);
  PROGRESSO.gravar("b", { ...progressoDe("b"), xp: xpNoComecoDo(5), pontosGastos: 1, distribuidos: { corpo: 1 } });
  const r = P.rolarPremium("b", "raca", undefined, () => 0.999);
  assert.ok(r.ok);
  assert.ok(P.decidir("b", true).ok);
  const f = FICHAS.pegar("b")!;
  const nova = racaPorChave(f.raca)!;
  assert.equal(f.raca, r.ok ? r.pendente.raca : "");
  assert.deepEqual(f.atributos, nova.inicial);
  assert.ok(f.idade >= nova.idade[0] && f.idade <= nova.idade[1]);
  assert.equal(progressoDe("b").pontosGastos, 0);
});

test("Roll premium: Humano em 50%, o resto na proporção do comum, soma 100, raridade mantida e dá para sair raça rara", () => {
  const ch = P.chancesDoPremium();
  const soma = Object.values(ch).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(soma - 100) < 1e-9);
  assert.equal(ch.humano, P.HUMANO_NO_PREMIUM);
  assert.equal(ch.elfo, 10);
  assert.equal(ch.slime, 10);
  assert.equal(ch.anjo, 5);
  assert.ok(ch.anjo! < ch.elfo! && ch.elfo! < ch.humano!);
  ficha("c");
  P.mudarGemas("c", P.PRODUTOS.raca_premium.preco);
  const r = P.rolarPremium("c", "raca_premium", undefined, () => 0.999);
  assert.ok(r.ok && r.pendente.raca === "demonio");
  assert.equal(P.gemasDe("c"), 0);
});

test("conquistas pagam Onyra uma vez por pessoa, para sempre (nem reset nem troca pagam de novo)", async () => {
  const M = await import("../src/sistemas/missoes.ts");
  for (const c of M.CONQUISTAS_LISTA) assert.ok(c.onyra > 0, `${c.id} sem Onyra`);
  const antes = P.gemasDe("d");
  M.ganharConquistas("d", ["m_ceo"]);
  assert.equal(P.gemasDe("d"), antes + M.ONYRA_DAS_CONQUISTAS.m_ceo!);
  // Reset apaga as conquistas; ganhar de novo não paga de novo.
  const { colecao } = await import("../src/data/banco.ts");
  colecao("conquistas").apagar("d");
  M.ganharConquistas("d", ["m_ceo"]);
  assert.equal(P.gemasDe("d"), antes + M.ONYRA_DAS_CONQUISTAS.m_ceo!);
  assert.equal(M.pagarConquistasAntigas(), 0, "as antigas já estão pagas");
});

test("roll pendente: de outro personagem ou raça depois do nível 10 não se aplica e a Onyra volta", () => {
  ficha("g");
  P.mudarGemas("g", 1000);
  assert.ok(P.rolarPremium("g", "potencial").ok);
  // Troca de personagem / reset: a ficha nova é outra (aprovadaEm diferente).
  FICHAS.gravar("g", { ...FICHAS.pegar("g")!, aprovadaEm: "outra" });
  const antes = FICHAS.pegar("g")!.potencial;
  const r = P.decidir("g", true);
  assert.ok(r.ok && r.devolvido);
  assert.deepEqual(FICHAS.pegar("g")!.potencial, antes);
  assert.equal(P.gemasDe("g"), 1000);
  // Raça rolada no nível 10 e escolhida depois do 10.
  PROGRESSO.gravar("g", { ...progressoDe("g"), xp: xpNoComecoDo(10) });
  assert.ok(P.rolarPremium("g", "raca").ok);
  PROGRESSO.gravar("g", { ...progressoDe("g"), xp: xpNoComecoDo(15) });
  const r2 = P.decidir("g", true);
  assert.ok(r2.ok && r2.devolvido);
  assert.equal(FICHAS.pegar("g")!.raca, "humano");
  assert.equal(P.gemasDe("g"), 1000);
});

test("bilhetes 2×: compra com Onyra, vão para a mochila, ativam por 24 h e somam mais 24 h", async () => {
  const I = await import("../src/sistemas/impulsos.ts");
  const { mochilaDe, acharItem } = await import("../src/sistemas/mochila.ts");
  ficha("k");
  assert.equal(P.comprarItemPremium("k", "impulso_xp").ok, false, "sem Onyra");
  P.mudarGemas("k", 1000);
  assert.ok(P.comprarItemPremium("k", "impulso_xp").ok);
  assert.ok(P.comprarItemPremium("k", "impulso_xp").ok);
  assert.equal(P.gemasDe("k"), 1000 - 2 * P.ITENS_DA_LOJA.impulso_xp!);
  assert.equal(acharItem(mochilaDe("k"), "Bilhete 2× XP")?.qtd, 2, "guardado na mochila, não ativa sozinho");
  const t = Date.UTC(2026, 10, 28, 12);
  assert.equal(I.fatorDoImpulso("k", "xp", t), 1);
  const r = I.ativarImpulso("k", "Bilhete 2× XP", t);
  assert.ok(r.ok);
  assert.equal(I.fatorDoImpulso("k", "xp", t + 1000), 2);
  assert.equal(I.fatorDoImpulso("k", "ienes", t + 1000), 1, "só o tipo do bilhete");
  assert.ok(I.ativarImpulso("k", "Bilhete 2× XP", t + 1000).ok);
  assert.equal(I.impulsoAte("k", "xp", t + 1000), t + 2 * I.DURACAO_DO_IMPULSO, "o segundo soma mais 24 h");
  assert.equal(I.fatorDoImpulso("k", "xp", t + 2 * I.DURACAO_DO_IMPULSO + 1), 1, "acabou");
  assert.equal(I.ativarImpulso("k", "Bilhete 2× XP", t).ok, false, "acabaram os bilhetes");
});
