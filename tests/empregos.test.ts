// Empregos: caixas, contratação com requisitos, turno (ponto + RP), salário, pendência, promoção,
// inatividade e repasse. A auditoria da economia tem que bater em todo passo.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const J = await import("../src/sistemas/empregos.ts");
const { EMPRESAS, NIVEIS_DE_CARGO, empresaPorId } = await import("../src/data/empresas.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS } = await import("../src/sistemas/mochila.ts");
const { PROGRESSO, xpNoComecoDo } = await import("../src/sistemas/progresso.ts");
const { lerEstado } = await import("../src/data/estado.ts");
const { desenharCracha, desenharCartaz } = await import("../src/ui/trabalho-imagem.ts");
const sharp = (await import("sharp")).default;

const bate = () => assert.equal(E.auditoria().diferenca, 0, "a auditoria tem que bater");
const ficha = (u: string, social = prefeitura.cargos[0].reqAtributo) => FICHAS.gravar(u, {
  usuario: u, nome: u.toUpperCase(), origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "hanazono", raca: "humano", idade: 20,
  atributos: { corpo: 3, destreza: 3, mental: 3, social }, potencial: { corpo: 7, destreza: 7, mental: 7, social: 7 }, aprovadaEm: "x", aprovadaPor: "0",
});
const nivel = (u: string, n: number) => PROGRESSO.gravar(u, { xp: xpNoComecoDo(n), pontosGastos: 0 });
const celular = (u: string) => MOCHILAS.gravar(u, { itens: [{ id: "celular_basico", nome: "Celular básico", emoji: "📱", qtd: 1 }] });
const prefeitura = empresaPorId("prefeitura")!;
const canal = lerEstado().canais[prefeitura.canal]!;
// Os cargos são sorteados por empresa: o teste lê os números de verdade da prefeitura.
const [inicial, efetivo] = prefeitura.cargos;
const base = inicial.salario;
const DIA = 24 * 60 * 60 * 1000;

test("empresas abrem com caixa da reserva, uma vez; nada nasce", () => {
  E.ligarEconomia();
  const antes = E.saldoDe("mibank");
  assert.equal(J.abrirEmpresas(), EMPRESAS.length);
  assert.equal(J.abrirEmpresas(), 0, "abrir de novo não tira mais nada");
  // 3 turnos de até 3 vagas de cada cargo.
  assert.equal(E.saldoDe("empresa:prefeitura"), 3 * prefeitura.cargos.reduce((s, c) => s + Math.min(c.vagas, 3) * c.salario, 0));
  assert.ok(EMPRESAS.every((e) => E.saldoDe(`empresa:${e.id}`) > 0), "a reserva dá para abrir todas");
  assert.ok(E.saldoDe("mibank") < antes);
  bate();
});

test("cargos sorteados: vagas nas faixas, requisitos derivados do salário, alguns acima do teto do humano", () => {
  const humano = 7;
  for (const e of EMPRESAS) {
    e.cargos.forEach((c, n) => {
      const nv = NIVEIS_DE_CARGO[n]!;
      assert.ok(c.vagas >= nv.vagas[0] && c.vagas <= nv.vagas[1], `${e.id} ${c.nome}: vagas`);
      assert.ok(c.salario >= nv.salario[e.tipo][0] - 5 && c.salario <= nv.salario[e.tipo][1] + 5, `${e.id} ${c.nome}: salário`);
      if (n) assert.ok(c.reqAtributo >= e.cargos[n - 1]!.reqAtributo, `${e.id}: cargo acima não pede menos`);
    });
  }
  for (const n of [0, 1, 2]) {
    const lista = EMPRESAS.filter((e) => e.tipo === "comercio").map((e) => e.cargos[n]!).sort((a, b) => a.salario - b.salario);
    for (let i = 1; i < lista.length; i++) assert.ok(lista[i]!.reqNivel >= lista[i - 1]!.reqNivel, "quem paga mais pede mais nível");
  }
  assert.ok(EMPRESAS.some((e) => e.cargos[2].reqAtributo > humano), "algum cargo fica fora do alcance do humano");
  assert.ok(new Set(EMPRESAS.map((e) => e.cargos[0].salario)).size > 5, "salários variados");
  assert.deepEqual(empresaPorId("prefeitura")!.cargos, prefeitura.cargos, "sempre os mesmos números para a mesma empresa");
});

test("contratar: celular, requisitos obrigatórios, vaga e um emprego por vez", () => {
  ficha("a", inicial.reqAtributo - 1);
  assert.match((J.podeContratar("a", prefeitura) as { erro: string }).erro, /celular/);
  celular("a");
  const erro = (J.podeContratar("a", prefeitura) as { erro: string }).erro;
  assert.match(erro, new RegExp(`Social ${inicial.reqAtributo}`), "atributo abaixo do requisito");
  assert.match(erro, new RegExp(`Nível ${inicial.reqNivel}`), "nível abaixo do requisito");
  ficha("a");
  nivel("a", inicial.reqNivel);
  assert.ok(J.podeContratar("a", prefeitura).ok);
  assert.ok(J.contratar("a", "prefeitura").ok);
  assert.equal(J.contratar("a", "hospital").ok, false, "um emprego por vez");
  assert.equal(J.vagasLivres(prefeitura, 0), inicial.vagas - 1);
});

test("turno: ponto + RP no canal da empresa; sem o mínimo não vale nem gasta o dia", () => {
  const agora = Date.UTC(2026, 10, 25, 15);
  assert.ok(J.baterPonto("a", agora).ok);
  assert.equal(J.baterPonto("a", agora).ok, false, "turno já aberto");
  J.contarNoTurno("a", "outro-canal", 500);
  J.contarNoTurno("a", canal, 200);
  const fraco = J.encerrarTurno("a", agora + 1000);
  assert.ok(fraco.ok && !fraco.valido && fraco.caracteres === 200);
  assert.ok(J.baterPonto("a", agora + 2000).ok, "o turno que não valeu não gastou o dia");
  assert.equal(J.EMPREGOS.pegar("a")!.turno!.nivel, "mal", "o turno abre como Mal até o minigame terminar");
  assert.ok(J.resultadoDoPonto("a", "excelente"));
  J.contarNoTurno("a", canal, 350);
  const r = J.encerrarTurno("a", agora + 3000);
  assert.ok(r.ok && r.valido && r.pago && r.base === base && r.salario === Math.round(base * 1.3), "Excelente: +30%");
  assert.equal(E.saldoDaConta("a"), Math.round(base * 1.3));
  assert.equal(J.CARREIRAS.pegar("a")!.xp, J.XP_PROFISSIONAL_POR_TURNO);
  assert.equal(J.baterPonto("a", agora + 4000).ok, false, "um turno válido por dia");
  bate();
});

test("caixa vazio deixa o salário pendente; quando entra dinheiro, paga", () => {
  const amanha = Date.UTC(2026, 10, 26, 15);
  const caixa = E.saldoDe("empresa:prefeitura");
  E.mover("empresa:prefeitura", "mibank", caixa, "caixa", "teste: esvaziar");
  J.baterPonto("a", amanha);
  J.contarNoTurno("a", canal, 400);
  const r = J.encerrarTurno("a", amanha + 1000);
  assert.ok(r.ok && r.valido && !r.pago && r.salario === Math.round(base * 0.8), "minigame largado: Mal, −20%");
  assert.equal(J.PENDENTES.todos().length, 1);
  assert.equal(J.pagarPendentes(), 0, "sem caixa, continua pendente");
  E.mover("mibank", "empresa:prefeitura", 1000, "caixa", "teste: reforço");
  assert.equal(J.pagarPendentes(), 1);
  assert.equal(E.saldoDaConta("a"), Math.round(base * 1.3) + Math.round(base * 0.8));
  bate();
});

test("promoção automática com turnos, requisitos e vaga", () => {
  ficha("a", efetivo.reqAtributo);
  nivel("a", efetivo.reqNivel);
  const emp = J.EMPREGOS.pegar("a")!;
  J.EMPREGOS.gravar("a", { ...emp, turnos: efetivo.reqTurnos - 1 });
  const dia = Date.UTC(2026, 10, 27, 15);
  J.baterPonto("a", dia);
  J.contarNoTurno("a", canal, 300);
  const r = J.encerrarTurno("a", dia + 1000);
  assert.ok(r.ok && r.valido && r.promovidoPara === "Servidor(a)");
  assert.equal(J.EMPREGOS.pegar("a")!.cargo, 1);
});

test("rotina: turno de 3 h fecha sozinho; 14 dias sem turno desliga", async () => {
  ficha("b");
  nivel("b", inicial.reqNivel);
  celular("b");
  assert.ok(J.contratar("b", "prefeitura").ok);
  const t0 = Date.UTC(2026, 10, 28, 10);
  J.baterPonto("b", t0);
  J.contarNoTurno("b", canal, 300);
  await J.rotinaDosEmpregos(t0 + J.TURNO_MAXIMO_MS);
  assert.equal(J.EMPREGOS.pegar("b")!.turno, undefined, "fechou sozinho");
  assert.equal(J.EMPREGOS.pegar("b")!.turnos, 1);
  await J.rotinaDosEmpregos(t0 + 15 * DIA);
  assert.equal(J.EMPREGOS.pegar("b"), null, "desligado por inatividade");
  bate();
});

test("entrevista: uma tentativa por empresa por dia", () => {
  const t = Date.UTC(2026, 10, 29, 15);
  assert.equal(J.entrevistouHoje("c", "banco", t), false);
  J.marcarEntrevista("c", "banco", t);
  assert.ok(J.entrevistouHoje("c", "banco", t + 1000));
  assert.equal(J.entrevistouHoje("c", "hospital", t), false, "outra empresa pode");
  assert.equal(J.entrevistouHoje("c", "banco", t + DIA), false, "no dia seguinte pode de novo");
});

test("repasse do dia 1: cada empresa recebe o que pagou no mês anterior, uma vez", () => {
  const antes = E.saldoDe("empresa:prefeitura");
  const pagoEmNovembro = J.pagoNoMes("prefeitura", Date.UTC(2026, 10, 28, 15));
  assert.ok(pagoEmNovembro > 0);
  const dia1 = Date.UTC(2026, 11, 1, 15);
  assert.ok(J.repasseDoMes(dia1) >= pagoEmNovembro);
  assert.equal(E.saldoDe("empresa:prefeitura"), antes + pagoEmNovembro);
  assert.equal(J.repasseDoMes(dia1 + 1000), 0, "uma vez por mês");
  assert.equal(J.repasseDoMes(Date.UTC(2026, 11, 2, 15)), 0, "só no dia 1");
  bate();
});

test("crachá e cartaz saem como PNG 1200x560", async () => {
  const cracha = await desenharCracha({ nome: "A", foto: null, emojiSemFoto: "🧑", empresa: "Prefeitura", emojiDaEmpresa: "🏢", cargo: "Servidor(a)", desde: "25/11/2026", turnos: 3, salario: 250, hoje: "Pode bater o ponto hoje", proximo: null, xpProfissional: 30, cor: 0xffffff });
  const cartaz = await desenharCartaz({ empresa: "Prefeitura", emoji: "🏢", tipo: "Pública", resumo: "x", cor: 0xd9659f, cargos: [0, 1, 2].map(() => ({ nome: "C", salario: 1, vagasLivres: 0, vagas: 1, requisitos: [{ texto: "🌟 Nível 1", ok: true }] })) });
  for (const png of [cracha, cartaz]) {
    const m = await sharp(png).metadata();
    assert.deepEqual([m.format, m.width, m.height], ["png", 1200, 560]);
  }
});

test("menus de empresas cabem no Discord: até 25 opções por menu (públicas e comércios separados)", async () => {
  const { menu } = await import("../src/ui/container.ts");
  const opcoes = (n: number) => Array.from({ length: n }, (_, k) => ({ valor: `v${k}`, rotulo: `Opção ${k}` }));
  assert.throws(() => menu("x", "x", opcoes(26)), "menu com 26 opções nem chega a ser montado (a tela quebra)");
  const { gruposDeEmpresas } = await import("../src/data/empresas.ts");
  const grupos = gruposDeEmpresas();
  assert.ok(grupos.every((g) => g.lista.length <= 25), "todo grupo cabe num menu");
  assert.equal(grupos.reduce((s, g) => s + g.lista.length, 0), EMPRESAS.length, "nenhuma empresa fica de fora");
  assert.ok(grupos.length + 2 <= 5, "o formulário de contratar cabe (5 campos: grupos + cargo + motivo)");
});
