// Moradia: alugar/comprar (uma de cada tipo), cobrança semanal com atraso e despejo, venda, baú, moradores,
// qualidade e hotel. A auditoria da economia tem que bater em todo passo.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const M = await import("../src/sistemas/moradia.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS, mochilaDe } = await import("../src/sistemas/mochila.ts");
const { precoDeCompra, iptuSemanal } = await import("../src/data/moradias.ts");

const bate = () => assert.equal(E.auditoria().diferenca, 0, "a auditoria tem que bater");
const ficha = (u: string) => FICHAS.gravar(u, {
  usuario: u, nome: u.toUpperCase(), origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 7, destreza: 7, mental: 7, social: 7 }, aprovadaEm: "x", aprovadaPor: "0",
});
const t0 = Date.UTC(2026, 10, 25, 15);
E.ligarEconomia();
for (const u of ["a", "b", "c"]) ficha(u);
E.mover("mibank", "banco:a", 200_000, "admin", "teste");

test("só compra: paga da conta, uma de cada tipo, sem saldo não compra", () => {
  assert.ok(M.comprar("a", "apartamento", "simples", "tokyo", t0).ok);
  assert.equal(E.saldoDaConta("a"), 200_000 - precoDeCompra("apartamento", "simples"));
  assert.equal(M.comprar("a", "apartamento", "luxo", "tokyo", t0).ok, false, "um de cada tipo");
  assert.equal(M.comprar("a", "mansao", "simples", "tokyo", t0).ok, false, "sem saldo para 1,5 milhão");
  assert.ok(M.comprar("a", "casa", "simples", "osaka", t0).ok);
  assert.equal(M.moradiaDe("a", "casa")!.vence, 0, "casa não paga nada por semana");
  assert.ok(M.moradiaDe("a", "casa")!.privada, "começa privada");
  bate();
});

test("mansão: IPTU semanal; sem saldo, 3 dias de atraso e perde (o baú volta para a mochila)", () => {
  ficha("m");
  E.mover("mibank", "banco:m", 1_600_000, "admin", "teste");
  assert.ok(M.comprar("m", "mansao", "simples", "tokyo", t0).ok);
  const antes = E.saldoDaConta("m");
  M.cobrarMoradias(t0 + M.SEMANA);
  assert.equal(E.saldoDaConta("m"), antes - iptuSemanal("mansao", "simples"));
  assert.equal(M.moradiaDe("m", "mansao")!.vence, t0 + 2 * M.SEMANA);
  MOCHILAS.gravar("m", { itens: [{ id: "agua", nome: "Água", emoji: "💧", qtd: 3 }] });
  assert.ok(M.guardar("m", "m", "mansao", "Água", 2).ok);
  assert.equal(mochilaDe("m").itens[0]!.qtd, 1);
  E.mover("banco:m", "mibank", E.saldoDaConta("m"), "admin", "teste: zera a conta");
  const r1 = M.cobrarMoradias(t0 + 2 * M.SEMANA);
  assert.equal(r1.perdidas.length, 0);
  assert.match(r1.avisos[0]!.frase, /não passou/);
  const r2 = M.cobrarMoradias(t0 + 2 * M.SEMANA + 3 * M.DIA);
  assert.equal(r2.perdidas.length, 1);
  assert.equal(M.moradiaDe("m", "mansao"), null);
  assert.equal(mochilaDe("m").itens.find((x) => x.nome === "Água")!.qtd, 3, "o baú voltou");
  bate();
});

test("vender a comprada devolve 50%; moradores, convidados e baú", () => {
  const antes = E.saldoDaConta("a");
  assert.ok(M.adicionarMorador("a", "casa", "b").ok);
  assert.ok(M.convidar("a", "casa", "c").ok);
  const casa = M.moradiaDe("a", "casa")!;
  assert.ok(M.moraEm("b", casa) && M.entraEm("c", casa) && !M.moraEm("c", casa));
  assert.equal(M.guardar("c", "a", "casa", "Água", 1).ok, false, "convidado não usa o baú");
  assert.equal(M.convidar("b", "casa", "c").ok, false, "só o dono convida");
  assert.ok(M.tirarPessoa("c", "a", "casa", "c").ok, "o convidado pode sair sozinho");
  assert.ok(M.sair("a", "casa").ok);
  assert.equal(E.saldoDaConta("a"), antes + precoDeCompra("casa", "simples") / 2);
  bate();
});

test("qualidade: comprada paga a diferença; baú maior; só melhora", () => {
  E.mover("mibank", "banco:b", 4_000_000, "admin", "teste");
  assert.ok(M.comprar("b", "mansao", "simples", "yokohama", t0).ok);
  const antes = E.saldoDaConta("b");
  assert.ok(M.melhorar("b", "mansao", "confortavel").ok);
  assert.equal(E.saldoDaConta("b"), antes - (precoDeCompra("mansao", "confortavel") - precoDeCompra("mansao", "simples")));
  assert.equal(M.espacoDoBau(M.moradiaDe("b", "mansao")!), 200);
  assert.equal(M.melhorar("b", "mansao", "simples").ok, false);
  assert.equal(M.semanalDe(M.moradiaDe("b", "mansao")!), iptuSemanal("mansao", "confortavel"), "mansão paga IPTU");
  bate();
});

test("hotel: paga ao caixa do hotel; renovar soma as noites e guarda o tópico", () => {
  E.mover("mibank", "carteira:c", 5_000, "admin", "teste");
  assert.equal(M.alugarQuarto("c", "standard", 8, "carteira", t0).ok, false, "até 7 noites");
  assert.ok(M.alugarQuarto("c", "standard", 2, "carteira", t0).ok);
  assert.equal(E.saldoDe("empresa:hotel"), 300);
  assert.ok(M.hospedado("c", t0 + M.DIA));
  M.HOSPEDAGENS.gravar("c", { ...M.hospedagemDe("c")!, topico: "123" });
  assert.equal(M.hospedagensVencidas(t0 + 2 * M.DIA).length, 1);
  assert.ok(M.alugarQuarto("c", "luxo", 1, "carteira", t0 + 3 * M.DIA).ok);
  assert.equal(M.hospedagemDe("c")!.topico, "123", "volta para o mesmo quarto");
  assert.equal(M.hospedagemDe("c")!.ate, t0 + 4 * M.DIA);
  bate();
});

test("telas da moradia cabem no Discord (painel cheio, vitrine e hotel)", async () => {
  const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
  const T = await import("../src/sistemas/moradia-telas.ts");
  const { telaHome } = T;
  for (const u of ["d", "e", "f", "g"]) ficha(u);
  E.mover("mibank", "banco:d", 1_000_000, "admin", "teste");
  assert.ok(M.comprar("d", "casa", "luxo", "kyoto", t0).ok);
  M.adicionarMorador("d", "casa", "e");
  M.convidar("d", "casa", "f");
  const telas = [await telaHome("d", 0xffaacc, null), T.cartaoDaMoradia(M.moradiaDe("d", "casa")!), await T.telaPainel("d", 0xffaacc, null, "d", "casa"),
    await T.telaLoja("d", 0xffaacc, "mansao", "luxo", "sapporo"), await T.telaHotel("d", "suite", 7)];
  for (const t of telas) assert.deepEqual(foraDosLimitesV2(medirV2(t.components)), []);
});

test("cidade: começa na cidade da ficha; apartamento é sempre em Tokyo; longe da casa não usa o baú", async () => {
  const V = await import("../src/sistemas/viagem.ts");
  ficha("n");
  FICHAS.gravar("n", { ...FICHAS.pegar("n")!, cidade: "osaka" });
  assert.equal(V.localDe("n").cidade, "osaka", "sem ter viajado, está na cidade da ficha");
  E.mover("mibank", "banco:n", 200_000, "admin", "teste");
  assert.ok(M.comprar("n", "apartamento", "simples", "sapporo", t0).ok);
  assert.equal(M.moradiaDe("n", "apartamento")!.cidade, "tokyo", "apartamento fica em Tokyo");
  assert.ok(M.comprar("n", "casa", "simples", "osaka", t0).ok);
  MOCHILAS.gravar("n", { itens: [{ id: "agua", nome: "Água", emoji: "💧", qtd: 2 }] });
  assert.ok(M.guardar("n", "n", "casa", "Água", 1).ok, "em Osaka, usa a casa de Osaka");
  assert.equal(M.guardar("n", "n", "apartamento", "Água", 1).ok, false, "o apê é em Tokyo");
  V.definirCidade("n", "kyoto");
  assert.equal(M.retirar("n", "n", "casa", "Água", 1).ok, false, "longe da casa");
  bate();
});
