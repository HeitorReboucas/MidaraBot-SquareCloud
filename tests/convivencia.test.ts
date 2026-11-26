// Convivência na moradia (cargos e permissões, pedidos de convidados), contas semanais de toda moradia (sem luz
// quando não passam) e cancelar obra. A auditoria da economia tem que bater em todo passo.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const M = await import("../src/sistemas/moradia.ts");
const C = await import("../src/sistemas/casa.ts");
const V = await import("../src/sistemas/convivencia.ts");
const F = await import("../src/sistemas/casa-efeitos.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS } = await import("../src/sistemas/mochila.ts");

const bate = () => assert.equal(E.auditoria().diferenca, 0, "a auditoria tem que bater");
const ficha = (u: string) => FICHAS.gravar(u, {
  usuario: u, nome: u.toUpperCase(), origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 7, destreza: 7, mental: 7, social: 7 }, aprovadaEm: "x", aprovadaPor: "0",
});
const HORA = 60 * 60 * 1000;
const t0 = Date.UTC(2026, 10, 26, 15);
E.ligarEconomia();
// d = dono, r = responsável, m = morador, c = convidado
for (const u of ["d", "r", "m", "c", "x"]) ficha(u);
E.mover("mibank", "banco:d", 500_000, "admin", "teste");
E.mover("mibank", "banco:r", 100_000, "admin", "teste");
const casa = () => M.moradiaDe("d", "casa")!;

test("cargos: o dono escolhe moradores e responsáveis; o padrão de cada cargo", () => {
  assert.ok(M.comprar("d", "casa", "tokyo", t0).ok);
  assert.ok(M.adicionarMorador("d", "d", "casa", "r").ok);
  assert.ok(M.adicionarMorador("d", "d", "casa", "m").ok);
  assert.ok(M.convidar("d", "d", "casa", "c").ok);
  assert.equal(V.definirResponsavel("r", "d", "casa", "m", true).ok, false, "só o dono nomeia");
  assert.equal(V.definirResponsavel("d", "d", "casa", "c", true).ok, false, "convidado não vira responsável");
  assert.ok(V.definirResponsavel("d", "d", "casa", "r", true).ok);
  assert.equal(V.cargoNaCasa("r", casa()), "responsavel");
  assert.equal(V.cargoNaCasa("m", casa()), "morador");
  assert.equal(V.cargoNaCasa("c", casa()), "convidado");
  assert.ok(V.pode("r", casa(), "convidar") && V.pode("r", casa(), "obras"));
  assert.ok(V.pode("m", casa(), "comodos") && V.pode("m", casa(), "bau_pegar"));
  assert.ok(!V.pode("m", casa(), "convidar") && !V.pode("c", casa(), "comodos"));
  // Responsável convida e põe morador; morador não.
  assert.ok(M.convidar("r", "d", "casa", "x").ok);
  assert.equal(M.convidar("m", "d", "casa", "x").ok, false);
});

test("o dono muda as permissões: morador sem 'pegar do baú' não tira nada", () => {
  MOCHILAS.gravar("m", { itens: [{ id: "agua", nome: "Água", emoji: "💧", qtd: 2 }] });
  assert.ok(M.guardar("m", "d", "casa", "Água", 1).ok);
  assert.equal(V.definirPermissoes("r", "d", "casa", "morador", ["comodos"]).ok, false, "só o dono");
  assert.ok(V.definirPermissoes("d", "d", "casa", "morador", ["comodos", "bau_guardar"]).ok);
  assert.equal(M.retirar("m", "d", "casa", "Água", 1).ok, false, "não pega mais");
  assert.ok(M.guardar("m", "d", "casa", "Água", 1).ok, "mas ainda guarda");
  assert.ok(M.retirar("d", "d", "casa", "Água", 2).ok, "o dono pode tudo");
});

test("quem tira quem: ninguém tira o dono; responsável não tira responsável; todo mundo sai sozinho", () => {
  assert.ok(V.definirResponsavel("d", "d", "casa", "m", true).ok);
  assert.equal(M.tirarPessoa("r", "d", "casa", "m").ok, false, "responsável não tira responsável");
  assert.equal(M.tirarPessoa("r", "d", "casa", "d").ok, false, "ninguém tira o dono");
  assert.ok(V.definirResponsavel("d", "d", "casa", "m", false).ok);
  assert.ok(M.tirarPessoa("r", "d", "casa", "x").ok, "responsável tira convidado");
  assert.ok(M.tirarPessoa("m", "d", "casa", "m").ok, "o morador sai sozinho");
  assert.equal(V.cargoNaCasa("m", casa()), null);
  assert.ok(M.adicionarMorador("r", "d", "casa", "m").ok, "responsável põe morador de volta");
});

test("convidado pede para usar um cômodo; liberado por 24 h; o dono corta; sair limpa tudo", () => {
  assert.equal(C.tomarBanho("c", "d", "casa", t0).ok, false, "convidado não usa o banheiro sem permissão");
  assert.equal(V.pedirParaUsar("c", "d", "casa", "armazem", t0).ok, false, "armazém nunca");
  assert.ok(V.pedirParaUsar("c", "d", "casa", "banheiro", t0).ok);
  assert.equal(V.pedirParaUsar("c", "d", "casa", "banheiro", t0).ok, false, "um pedido por vez");
  assert.deepEqual(V.quemResponde(casa()).sort(), ["d", "r"].sort(), "o dono e quem pode convidar respondem");
  assert.equal(V.responderPedido("m", "d", "casa", "c", "banheiro", true, t0).ok, false, "morador não responde");
  assert.ok(V.responderPedido("r", "d", "casa", "c", "banheiro", true, t0).ok);
  assert.ok(V.podeUsarComodo("c", casa(), "banheiro", t0 + HORA));
  assert.ok(!V.podeUsarComodo("c", casa(), "banheiro", t0 + 25 * HORA), "acaba em 24 h");
  assert.ok(!V.podeUsarComodo("c", casa(), "quarto", t0 + HORA), "só o que foi liberado");
  assert.ok(V.revogar("d", "d", "casa", "c", "banheiro").ok);
  assert.ok(!V.podeUsarComodo("c", casa(), "banheiro", t0 + HORA), "cortado");
  assert.ok(V.pedirParaUsar("c", "d", "casa", "cozinha", t0).ok);
  assert.ok(M.tirarPessoa("d", "d", "casa", "c").ok, "o dono tira o convidado quando quiser");
  assert.equal(V.pedidosDe(casa()).length, 0, "os pedidos dele somem");
  assert.ok(M.convidar("d", "d", "casa", "c").ok);
});

test("obra do responsável sai do bolso dele; quem pagou (ou o dono) cancela e recebe a parte do tempo que falta", () => {
  const antes = E.saldoDaConta("r");
  const r = C.evoluir("r", "d", "casa", "sala", t0);
  assert.ok(r.ok, r.ok ? "" : r.erro);
  const custo = casa().obra!.custo;
  assert.equal(E.saldoDaConta("r"), antes - custo, "pagou o responsável");
  assert.equal(C.cancelarObra("m", "d", "casa", t0).ok, false, "morador não cancela");
  const meio = t0 + (casa().obra!.ate - t0) / 2;
  assert.equal(C.reembolsoDaObra(casa(), meio), Math.floor(custo / 2));
  assert.ok(C.cancelarObra("r", "d", "casa", meio).ok);
  assert.equal(E.saldoDaConta("r"), antes - custo + Math.floor(custo / 2), "volta metade (metade do tempo passou)");
  assert.equal(casa().obra, undefined);
  V.definirPermissoes("d", "d", "casa", "responsavel", ["comodos"]);
  assert.equal(C.evoluir("r", "d", "casa", "sala", t0).ok, false, "o dono tirou a permissão de obras");
  bate();
});

test("contas: toda moradia paga por semana; sem saldo fica sem luz (cômodos param); qualquer morador paga", () => {
  ficha("p");
  E.mover("mibank", "banco:p", 30_000, "admin", "teste");
  assert.ok(M.comprar("p", "apartamento", "tokyo", t0).ok);
  const apto = () => M.moradiaDe("p", "apartamento")!;
  const valor = M.semanalDe(apto());
  assert.equal(valor, F.contasDe(apto()), "apartamento: só as contas (sem IPTU)");
  assert.ok(valor > 0);
  const antes = E.saldoDaConta("p");
  M.cobrarMoradias(t0 + M.SEMANA);
  assert.equal(E.saldoDaConta("p"), antes - valor);
  // Zera a conta: a próxima não passa.
  E.mover("banco:p", "mibank", E.saldoDaConta("p"), "admin", "teste");
  const r = M.cobrarMoradias(t0 + 2 * M.SEMANA);
  assert.equal(apto().devendo, valor);
  assert.match(r.avisos[0]!.frase, /sem luz/);
  assert.equal(C.dormir("p", "p", "apartamento", t0 + 2 * M.SEMANA).ok, false, "sem luz não dorme");
  assert.equal(F.segundosDoEscritorio("p"), 0);
  // Apartamento não é perdido por atraso.
  M.cobrarMoradias(t0 + 2 * M.SEMANA + 5 * M.DIA);
  assert.ok(apto(), "apartamento continua");
  // Um morador paga com a própria conta.
  ficha("q");
  E.mover("mibank", "banco:q", 5_000, "admin", "teste");
  assert.ok(M.adicionarMorador("p", "p", "apartamento", "q").ok);
  assert.ok(M.pagarContas("q", "p", "apartamento").ok);
  assert.equal(apto().devendo, undefined, "a luz voltou");
  assert.ok(C.dormir("p", "p", "apartamento", t0 + 2 * M.SEMANA + 6 * M.DIA).ok);
  bate();
});

test("contas: a rotina quita a dívida sozinha quando entra saldo; moradia antiga sem cobrança começa em uma semana", () => {
  E.mover("banco:q", "mibank", E.saldoDaConta("q"), "admin", "teste");
  M.cobrarMoradias(t0 + 3 * M.SEMANA);
  M.cobrarMoradias(t0 + 4 * M.SEMANA);
  const devendo = M.moradiaDe("p", "apartamento")!.devendo!;
  assert.ok(devendo > 0, "duas semanas acumuladas");
  E.mover("mibank", "banco:p", devendo, "admin", "teste: salário caiu");
  const r = M.cobrarMoradias(t0 + 4 * M.SEMANA + HORA);
  assert.equal(M.moradiaDe("p", "apartamento")!.devendo, undefined);
  assert.match(r.avisos[0]!.frase, /foram pagas/);
  // Antiga, sem `vence`: só marca a primeira cobrança.
  ficha("o");
  M.MORADIAS_.gravar("o:casa", { dono: "o", tipo: "casa", qualidade: "simples", cidade: "tokyo", privada: true, moradores: [], convidados: [], bau: [], canal: null, vence: 0, desde: t0 });
  M.cobrarMoradias(t0);
  assert.equal(M.moradiaDe("o", "casa")!.vence, t0 + M.SEMANA, "primeira semana de graça");
  bate();
});

test("tela da convivência cabe no Discord (dono, com pedidos e liberações)", async () => {
  const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
  const T = await import("../src/sistemas/convivencia-telas.ts");
  for (const t of ["quarto", "banheiro", "cozinha", "horta"] as const) V.pedirParaUsar("c", "d", "casa", t, Date.now());
  V.responderPedido("d", "d", "casa", "c", "horta", true, Date.now());
  for (const u of ["d", "r", "c"]) {
    const tela = await T.telaConvivencia(u, 0xffaacc, "d", "casa");
    assert.deepEqual(foraDosLimitesV2(medirV2(tela.components)), [], u);
  }
  const H = await import("../src/sistemas/moradia-telas.ts");
  assert.deepEqual(foraDosLimitesV2(medirV2((await H.telaPainel("d", 0xffaacc, null, "d", "casa")).components)), []);
});
