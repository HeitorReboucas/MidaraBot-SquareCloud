// Economia fechada: emissão só nos momentos da regra, livro-razão, auditoria sempre batendo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MessageFlags } from "discord.js";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS } = await import("../src/sistemas/mochila.ts");
const { OFERTAS, concluirOferta } = await import("../src/sistemas/trocas.ts");
const { executarOrdem, blocoDoExtrato, telaBanco } = await import("../src/sistemas/banco.ts");
const { foraDosLimitesV2, medirV2 } = await import("../src/ui/container.ts");
const { colecao } = await import("../src/data/banco.ts");

const ficha = (u: string, nome: string) => FICHAS.gravar(u, {
  usuario: u, nome, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "elfo", idade: 120,
  atributos: { corpo: 2, destreza: 4, mental: 4, social: 3 }, potencial: { corpo: 4, destreza: 9, mental: 10, social: 5 }, aprovadaEm: "x", aprovadaPor: "0",
});
const bate = () => assert.equal(E.auditoria().diferenca, 0, "a auditoria tem que bater");

test("emissão: 100 milhões na reserva uma vez, e o inicial por personagem (retroativo uma vez)", () => {
  ficha("u1", "Hana");
  ficha("u2", "Ren");
  const r = E.prepararEconomia();
  assert.deepEqual(r, { ligou: true, creditados: 2 });
  assert.deepEqual(E.prepararEconomia(), { ligou: false, creditados: 0 }, "rodar de novo não emite nada");
  const P = E.POR_PERSONAGEM;
  assert.equal(E.saldoDe("mibank"), 100_000_000 + 2 * P.reserva);
  assert.equal(E.saldoDe("carteira:u1"), P.carteira);
  assert.equal(E.saldoDaConta("u1"), P.banco);
  assert.equal(E.auditoria().emitido, 100_000_000 + 2 * (P.carteira + P.banco + P.reserva));
  assert.equal(E.creditarPersonagem("u1"), false, "o mesmo personagem não recebe duas vezes");
  assert.equal(E.creditarPersonagem("sem-ficha"), false);
  bate();
});

test("mover: nunca negativo, sempre lançado; depósito, saque e transferência", () => {
  // Daqui em diante as contas começam no inicial antigo (carteira 500, conta 0), para os números ficarem redondos.
  for (const u of ["u1", "u2"]) {
    E.mover(`carteira:${u}`, "mibank", E.saldoDe(`carteira:${u}`) - 500, "admin", "teste");
    if (E.saldoDaConta(u)) E.mover(`banco:${u}`, "mibank", E.saldoDaConta(u), "admin", "teste");
  }
  E.mover("carteira:u1", "banco:u1", 300, "deposito", "Depósito");
  assert.equal(E.saldoDaConta("u1"), 300);
  assert.equal(E.saldoDe("carteira:u1"), 200);
  assert.throws(() => E.mover("banco:u1", "banco:u2", 301, "transferencia", "x"), E.SemSaldo);
  assert.throws(() => E.mover("banco:u1", "banco:u2", 0, "transferencia", "x"), E.SemSaldo);
  assert.throws(() => E.mover("banco:u1", "banco:u2", 1.5, "transferencia", "x"), E.SemSaldo);
  assert.throws(() => E.mover("banco:u1", "banco:u1", 10, "transferencia", "x"), E.SemSaldo);
  assert.equal(E.saldoDaConta("u1"), 300, "falha não muda nada");
  E.mover("banco:u1", "carteira:u1", 100, "saque", "Saque");
  assert.equal(E.extratoDe("banco:u1").length, 2, "depósito e saque (o inicial é só na carteira)");
  bate();
});

test("presente com Mi-Yens entra no livro-razão e a auditoria continua batendo", () => {
  OFERTAS.gravar("of1", { de: "u1", para: "u2", itens: [{ tipo: "dinheiro", valor: 50 }], estado: "aberta", criada: Date.now() });
  assert.ok(concluirOferta("of1").ok);
  assert.equal(E.saldoDe("carteira:u2"), 550);
  assert.ok(E.extratoDe("carteira:u2").some((l) => l.tipo === "presente" && l.valor === 50));
  bate();
});

test("chave: regras, única, e não troca nunca", () => {
  assert.equal(E.validarChave("ab", "u1").ok, false);
  assert.equal(E.validarChave("hána", "u1").ok, false, "sem acento");
  assert.equal(E.validarChave("mibank", "u1").ok, false);
  const r = E.escolherChave("u1", "Hana.Sato");
  assert.ok(r.ok && r.chave === "hana.sato");
  assert.equal(E.escolherChave("u1", "outra").ok, false, "não troca");
  assert.equal(E.escolherChave("u2", "HANA.SATO").ok, false, "já é de outra pessoa (sem caixa)");
  assert.equal(E.donoDaChave("HANA.sato"), "u1");
});

test("transferência confirmada sai uma vez só (dois cliques não duplicam)", () => {
  const ORDENS = colecao<{ de: string; para: string; valor: number; criada: number }>("transferencias");
  ORDENS.gravar("o1", { de: "u1", para: "u2", valor: 100, criada: Date.now() });
  assert.ok(executarOrdem("o1", "u1").ok);
  assert.equal(executarOrdem("o1", "u1").ok, false);
  assert.equal(E.saldoDaConta("u2"), 100);
  ORDENS.gravar("o2", { de: "u1", para: "u2", valor: 10, criada: Date.now() });
  assert.equal(executarOrdem("o2", "u2").ok, false, "só quem confirmou executa");
  ORDENS.gravar("o3", { de: "u1", para: "u2", valor: 999_999, criada: Date.now() });
  assert.equal(executarOrdem("o3", "u1").ok, false, "sem saldo não transfere");
  bate();
});

test("extrato mostra o saldo depois de cada movimento", () => {
  const e = blocoDoExtrato("banco:u1", 0);
  // Mais novo primeiro: transferência de 100 (saldo 100), saque de 100 (200), depósito de 300 (300).
  const saldos = [...e.texto.matchAll(/saldo M¥ ([\d.]+)/g)].map((m) => m[1]);
  assert.deepEqual(saldos.slice(0, 3), ["100", "200", "300"]);
});

test("ficha apagada: carteira e conta voltam à reserva; o próximo personagem recebe de novo", () => {
  const antes = E.saldoDe("mibank");
  const tinha = E.saldoDe("carteira:u1") + E.saldoDaConta("u1");
  assert.equal(E.devolverAoMiBank("u1"), tinha);
  assert.equal(E.saldoDe("carteira:u1") + E.saldoDaConta("u1"), 0);
  assert.equal(E.saldoDe("mibank"), antes + tinha);
  bate();
  assert.ok(E.creditarPersonagem("u1"), "personagem novo do mesmo jogador recebe o inicial");
  bate();
});

test("tela do banco (MidaraPay) é um container dentro dos limites, com a tela do celular", async () => {
  MOCHILAS.gravar("u2", { ...(MOCHILAS.pegar("u2") ?? { itens: [] }) });
  const t = await telaBanco("u2");
  assert.ok(t.flags & MessageFlags.IsComponentsV2);
  assert.deepEqual(foraDosLimitesV2(medirV2(t.components)), []);
  assert.ok(t.files?.some((f) => f.name === "app.png"));
});

test("reajuste: quem recebeu o inicial antigo ganha só a diferença, uma vez", () => {
  ficha("u9", "Velho");
  const CONTAS = colecao<{ saldo: number; recebeuInicial?: boolean; versaoInicial?: number }>("contas");
  CONTAS.gravar("u9", { saldo: 0, recebeuInicial: true }); // como estava antes do reajuste
  const antes = E.saldoDe("carteira:u9");
  assert.ok(E.creditarPersonagem("u9"));
  assert.equal(E.saldoDe("carteira:u9") - antes, E.POR_PERSONAGEM.carteira - 500);
  assert.equal(E.saldoDaConta("u9"), E.POR_PERSONAGEM.banco);
  assert.equal(E.creditarPersonagem("u9"), false, "só uma vez");
  bate();
});
