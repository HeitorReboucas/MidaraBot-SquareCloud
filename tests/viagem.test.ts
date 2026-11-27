// Viagem: distância, tabela aprovada, passagem → caixa da Estação, passe, combustível → reserva, bicicleta só
// perto, passageiros, chegada e cargos de localização (escola segue a cidade). A auditoria bate sempre.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const J = await import("../src/sistemas/empregos.ts");
const V = await import("../src/sistemas/viagem.ts");
const { reajustado } = await import("../src/data/reajuste.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS, ocupado } = await import("../src/sistemas/mochila.ts");

const bate = () => assert.equal(E.auditoria().diferenca, 0, "a auditoria tem que bater");
const ficha = (u: string) => FICHAS.gravar(u, { usuario: u, nome: u, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "hanazono", raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 7, destreza: 7, mental: 7, social: 7 }, aprovadaEm: "x", aprovadaPor: "0" });
const dar = (u: string, ...ids: string[]) => MOCHILAS.gravar(u, { ...MOCHILAS.pegar(u)!, itens: ids.map((id) => ({ id, nome: id, emoji: "📦", qtd: 1 })) });
for (const u of ["a", "b", "c"]) ficha(u);
E.prepararEconomia();
J.abrirEmpresas();
const t0 = Date.UTC(2026, 10, 25, 15);

test("distância por região e a tabela aprovada", () => {
  assert.equal(V.distancia("tokyo", "yokohama"), "perto");
  assert.equal(V.distancia("tokyo", "osaka"), "longe");
  assert.equal(V.distancia("kyoto", "sapporo"), "muito");
  assert.equal(V.distancia("tokyo", "tokyo"), null);
  assert.deepEqual(V.cotar("hanazono", "tokyo", "trem"), { ok: true, distancia: "perto", minutos: 10, custo: V.MEIOS.trem!.custo.perto });
  assert.equal(V.cotar("tokyo", "sapporo", "taxi").ok, false, "táxi não vai a Sapporo");
  assert.equal(V.cotar("tokyo", "osaka", "bicicleta").ok, false, "bicicleta só perto");
});

test("trem: começa em Hanazono, passagem vai para a Estação, em trânsito não tem cargo, chega e muda de cidade", () => {
  assert.equal(V.localDe("a").cidade, "hanazono");
  assert.deepEqual(V.cargosDeLocal("a"), ["loc_hanazono", "loc_colegio"], "Hanazono mostra a Escola Técnica");
  const caixa = E.saldoDe("empresa:estacao");
  const r = V.partir("a", "tokyo", "trem", "carteira", [], t0);
  assert.ok(r.ok);
  assert.equal(E.saldoDe("empresa:estacao"), caixa + V.MEIOS.trem!.custo.perto!);
  assert.deepEqual(V.cargosDeLocal("a"), ["em_viagem"], "em trânsito, nenhuma cidade: só o 🚆 Em viagem (o chat da viagem)");
  assert.equal(V.partir("a", "kyoto", "trem", "carteira", [], t0).ok, false, "já viajando");
  assert.deepEqual(V.chegadas(t0 + 9 * 60_000), []);
  assert.deepEqual(V.chegadas(t0 + 10 * 60_000), ["a"]);
  assert.equal(V.localDe("a").cidade, "tokyo");
  assert.deepEqual(V.cargosDeLocal("a"), ["loc_tokyo", "loc_universidade"], "Tokyo mostra a Universidade");
  bate();
});

test("passe de trem: vale qualquer trecho de trem e gasta 1; não vale no ônibus", () => {
  dar("b", "passe_de_trem");
  assert.equal(V.partir("b", "sapporo", "onibus", "passe", [], t0).ok, false);
  const carteira = E.saldoDe("carteira:b");
  assert.ok(V.partir("b", "sapporo", "trem", "passe", [], t0).ok);
  assert.equal(E.saldoDe("carteira:b"), carteira, "não pagou nada");
  assert.equal(V.temPasse("b"), false);
  V.chegadas(t0 + 35 * 60_000);
  assert.equal(V.localDe("b").cidade, "sapporo");
  bate();
});

test("passe de trem: comprado na bilheteria (não há mais loja na estação), vai para o caixa da Estação", async () => {
  const { lojaDa } = await import("../src/data/lojas.ts");
  assert.equal(lojaDa("estacao"), null, "a estação não é mais loja");
  ficha("p");
  const caixa = E.saldoDe("empresa:estacao");
  assert.equal(V.comprarPasse("p", "carteira").ok, false, "sem dinheiro, não compra");
  E.mover("mibank", "carteira:p", V.PRECO_DO_PASSE, "admin", "teste");
  assert.ok(V.comprarPasse("p", "carteira").ok);
  assert.equal(V.passesDe("p"), 1);
  assert.equal(E.saldoDe("carteira:p"), 0);
  assert.equal(E.saldoDe("empresa:estacao"), caixa + V.PRECO_DO_PASSE);
  bate();
});

test("carro: combustível vai para a reserva, leva passageiros da mesma cidade; veículo não ocupa a mochila", () => {
  V.definirCidade("c", "tokyo");
  dar("c", "carro");
  assert.equal(ocupado(MOCHILAS.pegar("c")!), 0, "veículo fica no patrimônio");
  assert.deepEqual(V.veiculosDe("c"), ["carro"]);
  assert.equal(V.partir("c", "osaka", "carro", "carteira", ["b"], t0).ok, false, "b está em Sapporo");
  const reserva = E.saldoDe("mibank");
  const r = V.partir("c", "osaka", "carro", "carteira", ["a"], t0);
  assert.ok(r.ok && r.viajantes.length === 2);
  assert.equal(E.saldoDe("mibank"), reserva + (V.cotar("tokyo", "osaka", "carro") as { custo: number }).custo);
  V.chegadas(t0 + 22 * 60_000);
  assert.equal(V.localDe("a").cidade, "osaka");
  assert.equal(V.partir("a", "kyoto", "moto", "carteira", [], t0 + 23 * 60_000).ok, false, "a não tem moto");
  bate();
});

test("modelos: velocidade, consumo, lugares e alcance mudam a viagem", () => {
  const q = (m: string) => V.cotar("tokyo", "osaka", m) as { ok: true; minutos: number; custo: number };
  assert.deepEqual([q("carro").minutos, q("carro").custo], [22, reajustado(150)], "Sedã: a base");
  assert.ok(q("esportivo_luxo").minutos < q("carro").minutos && q("esportivo_luxo").custo > q("carro").custo, "esportivo: mais rápido, gasta mais");
  assert.ok(q("carro_compacto").custo < q("carro").custo, "compacto gasta menos");
  assert.equal(V.MEIOS.minivan!.passageiros, 6);
  assert.equal(V.cotar("tokyo", "sapporo", "scooter").ok, false, "scooter não vai a Sapporo");
  assert.ok(q("moto_esportiva").minutos < q("moto").minutos);
});

test("aeronave: chega na hora, leva passageiros, e a manutenção semanal deixa parada sem saldo", () => {
  ficha("rico");
  dar("rico", "helicoptero");
  E.creditarPersonagem("rico");
  if (E.saldoDaConta("rico")) E.mover("banco:rico", "mibank", E.saldoDaConta("rico"), "admin", "teste: conta vazia");
  V.definirCidade("rico", "tokyo");
  const r = V.partir("rico", "sapporo", "helicoptero", "carteira", [], t0);
  assert.ok(r.ok);
  assert.equal(V.localDe("rico").cidade, "sapporo", "chegou na hora");
  assert.equal(V.localDe("rico").viagem, undefined);
  // Semana da compra é de graça; na seguinte cobra da conta (sem saldo: parado).
  assert.equal(V.cobrarManutencoes(t0), 0);
  assert.equal(V.cobrarManutencoes(t0 + 8 * 24 * 60 * 60_000), 1);
  assert.ok(V.parado("rico", "helicoptero"));
  assert.match((V.partir("rico", "tokyo", "helicoptero", "carteira", [], t0 + 8 * 24 * 60 * 60_000) as { erro: string }).erro, /parado/);
  E.mover("mibank", "banco:rico", V.MODELOS.helicoptero!.manutencao!, "admin", "teste");
  assert.ok(V.pagarManutencao("rico", "helicoptero").ok);
  assert.equal(V.parado("rico", "helicoptero"), false);
  bate();
});

test("enxergaCanal: só a cidade onde está e a escola dela (o resto não vira #canal trancado)", () => {
  ficha("vis");
  assert.ok(V.enxergaCanal("vis", "hanazono_estacao"));
  assert.ok(V.enxergaCanal("vis", "colegio_patio"), "a Escola Técnica segue Hanazono");
  assert.equal(V.enxergaCanal("vis", "tokyo_shibuya"), false);
  assert.equal(V.enxergaCanal("vis", "universidade_campus"), false);
});

test("grupo no trem: cada um paga a sua (carteira ou conta), quem não pode fica e o resto parte junto", () => {
  for (const u of ["g1", "g2", "g3"]) { ficha(u); V.definirCidade(u, "tokyo"); }
  E.mover("mibank", "carteira:g1", 5000, "admin", "teste");
  E.mover("mibank", "banco:g2", 5000, "admin", "teste");
  const custo = (V.cotarPara("g1", "tokyo", "kyoto", "trem") as { custo: number }).custo;
  const estacao = E.saldoDe("empresa:estacao");
  const r = V.partirEmGrupo("g1", "kyoto", "trem", "carteira", [{ u: "g2", pagamento: "banco" }, { u: "g3", pagamento: "carteira" }]);
  assert.ok(r.ok, r.ok ? "" : r.erro);
  assert.deepEqual(r.ok && r.viajantes, ["g1", "g2"]);
  assert.deepEqual((r as { ficaram?: string[] }).ficaram, ["g3"], "sem saldo, fica");
  assert.equal(E.saldoDe("empresa:estacao") - estacao, custo * 2, "as duas passagens vão para a Estação");
  assert.equal(V.localDe("g2").viagem?.destino, "kyoto");
  assert.equal(V.localDe("g3").viagem, undefined);
  assert.equal(V.aceitaGrupo("taxi"), false, "o táxi é carona (quem chama paga)");
  bate();
});
