// Empregos: caixas, contratação com requisitos, turno (ponto + RP), salário, pendência, promoção,
// inatividade e repasse. A auditoria da economia tem que bater em todo passo.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const J = await import("../src/sistemas/empregos.ts");
const { EMPRESAS, nivelDoCargo, empresaPorId, indiceDoCeo } = await import("../src/data/empresas.ts");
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
const [inicial, efetivo] = prefeitura.cargos as [typeof prefeitura.cargos[0], typeof prefeitura.cargos[0]];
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

test("cargos sorteados: de 4 a 6 por empresa, CEO único no fim, nada pede ou paga menos que o de baixo", () => {
  const humano = 7;
  for (const e of EMPRESAS) {
    assert.ok(e.cargos.length >= 4 && e.cargos.length <= 6, `${e.id}: ${e.cargos.length} cargos`);
    assert.equal(e.cargos.at(-1)!.vagas, 1, `${e.id}: o CEO é uma vaga só`);
    e.cargos.forEach((c, n) => {
      const nv = nivelDoCargo(n, e.cargos.length);
      assert.ok(c.vagas >= nv.vagas[0] && c.vagas <= nv.vagas[1], `${e.id} ${c.nome}: vagas`);
      assert.ok(c.salario >= nv.salario[e.tipo][0] - 5, `${e.id} ${c.nome}: salário`);
      if (n) {
        const de = e.cargos[n - 1]!;
        assert.ok(c.reqAtributo >= de.reqAtributo && c.reqNivel >= de.reqNivel && c.reqTurnos >= de.reqTurnos && c.salario > de.salario, `${e.id}: ${c.nome} acima de ${de.nome}`);
      }
    });
  }
  assert.ok(new Set(EMPRESAS.map((e) => e.cargos.length)).size === 3, "o tamanho da carreira varia");
  assert.ok(EMPRESAS.some((e) => e.cargos.some((c) => c.estudo?.tipo === "faculdade")) && EMPRESAS.some((e) => e.cargos.some((c) => c.estudo?.tipo === "tecnico")));
  assert.ok(EMPRESAS.some((e) => e.cargos.at(-1)!.reqAtributo > humano), "algum cargo fica fora do alcance do humano");
  assert.ok(new Set(EMPRESAS.map((e) => e.cargos[0]!.salario)).size > 5, "salários variados");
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
  E.mover("mibank", "empresa:prefeitura", 100_000, "caixa", "teste: reforço");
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

test("crachá 1200x560; cartaz da carreira cresce com os cargos e cabe na largura", async () => {
  const cracha = await desenharCracha({ nome: "A", foto: null, emojiSemFoto: "🧑", empresa: "Prefeitura", emojiDaEmpresa: "🏢", cargo: "Servidor(a)", desde: "25/11/2026", turnos: 3, salario: 250, hoje: "Pode bater o ponto hoje", proximo: null, xpProfissional: 30, degrau: { n: 2, total: 6 }, cor: 0xffffff });
  assert.deepEqual(await sharp(cracha).metadata().then((m) => [m.format, m.width, m.height]), ["png", 1200, 560]);
  const cartaz = (n: number) => desenharCartaz({ empresa: "Prefeitura", emoji: "🏢", tipo: "Pública", resumo: "x", cor: 0xd9659f,
    cargos: Array.from({ length: n }, () => ({ nome: "Um nome de cargo bem comprido mesmo", salario: 1, vagasLivres: 0, vagas: 1,
      requisitos: [{ texto: "🧠 Mental 10", ok: false }, { texto: "🌟 Nível 50", ok: true }, { texto: "🕐 180 turnos na empresa", ok: false }, { texto: "🎓 Faculdade (em breve)", ok: true }] })) });
  const [quatro, seis] = await Promise.all([cartaz(4), cartaz(6)].map((p) => p.then((b) => sharp(b).metadata())));
  assert.equal(quatro.width, 1200);
  assert.equal(seis.width, 1200);
  assert.ok(seis.height! > quatro.height!, "6 cargos: cartaz mais alto");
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

test("CEO: promove (não a CEO), rebaixa e demite só na própria empresa; o cargo com faculdade pede o diploma", async () => {
  const C = await import("../src/sistemas/ceo.ts");
  const ceo = indiceDoCeo(prefeitura);
  for (const u of ["chefe", "func", "outro"]) { ficha(u, 9); nivel(u, 50); }
  J.EMPREGOS.gravar("chefe", { empresa: "prefeitura", cargo: ceo, desde: 0, turnos: 500 });
  J.EMPREGOS.gravar("func", { empresa: "prefeitura", cargo: 0, desde: 0, turnos: 500 });
  J.EMPREGOS.gravar("outro", { empresa: "konbini", cargo: 0, desde: 0, turnos: 0 });
  assert.equal(C.promover("func", "chefe").ok, false, "só o CEO administra");
  assert.equal(C.promover("chefe", "outro").ok, false, "outra empresa");
  assert.ok(C.promover("chefe", "func").ok);
  assert.equal(J.EMPREGOS.pegar("func")!.cargo, 1);
  J.EMPREGOS.gravar("func", { ...J.EMPREGOS.pegar("func")!, cargo: ceo - 1 });
  assert.match((C.promover("chefe", "func") as { erro: string }).erro, /CEO/);
  assert.ok(C.rebaixar("chefe", "func").ok);
  assert.equal(J.EMPREGOS.pegar("func")!.cargo, ceo - 2);
  const faculdade = () => J.requisitos("func", prefeitura, ceo).find((r) => /Faculdade de Humanas/.test(r.texto));
  assert.equal(faculdade()?.ok, false, "sem diploma, a faculdade bloqueia (src/sistemas/estudos.ts)");
  const { DIPLOMAS } = await import("../src/sistemas/estudos-dados.ts");
  DIPLOMAS.gravar("func", { tecnico: 0, faculdades: ["humanas"], datas: {} });
  assert.equal(faculdade()?.ok, true);
  assert.ok(C.demitir("chefe", "func").ok);
  assert.equal(J.EMPREGOS.pegar("func"), null);
  assert.equal(C.demitir("chefe", "chefe").ok, false);
});

test("CEO: preço só dentro de 70% a 150% e nunca no item tabelado", async () => {
  const C = await import("../src/sistemas/ceo.ts");
  const { prateleira } = await import("../src/sistemas/lojas.ts");
  const shopping = empresaPorId("shopping")!;
  J.EMPREGOS.gravar("chefe", { empresa: "shopping", cargo: indiceDoCeo(shopping), desde: 0, turnos: 0 });
  assert.equal(C.faixaDePreco("shopping", "celular_basico"), null, "celular básico é tabelado");
  const item = prateleira("shopping").find((p) => C.faixaDePreco("shopping", p.id))!;
  const [min, max] = C.faixaDePreco("shopping", item.id)!;
  assert.equal(C.mudarPreco("chefe", item.id, max + 1).ok, false);
  assert.ok(C.mudarPreco("chefe", item.id, min).ok);
  assert.equal(prateleira("shopping").find((p) => p.id === item.id)!.preco, min);
});

test("CEO 7 dias sem turno volta um cargo; quem era chefe (3 cargos) vai para antes do CEO", async () => {
  const agora = Date.UTC(2027, 0, 10, 15);
  J.EMPREGOS.gravar("chefe", { empresa: "prefeitura", cargo: indiceDoCeo(prefeitura), desde: agora - 8 * DIA, turnos: 0 });
  await J.rotinaDosEmpregos(agora);
  assert.equal(J.EMPREGOS.pegar("chefe")!.cargo, indiceDoCeo(prefeitura) - 1);
  J.EMPREGOS.gravar("velho", { empresa: "hospital", cargo: 2, desde: agora, turnos: 0 });
  assert.equal(J.migrarCargosAntigos(), 1);
  assert.equal(J.EMPREGOS.pegar("velho")!.cargo, indiceDoCeo(empresaPorId("hospital")!) - 1);
  assert.equal(J.migrarCargosAntigos(), 0, "só uma vez");
});

test("meio período: segundo emprego em outra empresa, metade do salário, 150 caracteres, até o 2º cargo, um turno por vez", () => {
  ficha("mp", 9);
  nivel("mp", 50);
  celular("mp");
  const konbini = empresaPorId("salao")!; // atributo Social, como o da ficha de teste
  E.mover("mibank", "empresa:salao", 1_000_000, "caixa", "teste");
  E.mover("mibank", "empresa:prefeitura", 1_000_000, "caixa", "teste");
  assert.match((J.podeContratar("mp", konbini, "meio") as { erro: string }).erro, /principal antes/);
  assert.ok(J.contratar("mp", "prefeitura").ok);
  assert.match((J.podeContratar("mp", prefeitura, "meio") as { erro: string }).erro, /OUTRA empresa/);
  assert.ok(J.contratar("mp", "salao", { vaga: "meio" }).ok);
  assert.equal(J.podeContratar("mp", empresaPorId("cafeteria")!, "meio").ok, false, "no máximo dois");
  const dia = Date.UTC(2026, 11, 2, 15);
  assert.ok(J.baterPonto("mp", dia, "meio").ok);
  assert.equal(J.baterPonto("mp", dia).ok, false, "um turno aberto por vez");
  J.contarNoTurno("mp", lerEstado().canais[konbini.canal]!, J.MINIMO_MEIO_PERIODO);
  const antes = E.saldoDaConta("mp");
  const r = J.encerrarTurno("mp", dia + 1000);
  assert.ok(r.ok && r.valido);
  assert.equal(r.base, Math.round(konbini.cargos[0]!.salario * J.FATOR_MEIO_PERIODO), "metade do salário");
  assert.equal(E.saldoDaConta("mp") - antes, r.salario);
  J.MEIO_PERIODO.gravar("mp", { ...J.empregoDe("mp", "meio")!, cargo: J.CARGO_MAXIMO_MEIO, turnos: 999 });
  assert.ok(J.baterPonto("mp", dia + 24 * 60 * 60 * 1000, "meio").ok);
  J.contarNoTurno("mp", lerEstado().canais[konbini.canal]!, 200);
  const r2 = J.encerrarTurno("mp", dia + 24 * 60 * 60 * 1000 + 1000);
  assert.ok(r2.ok && r2.valido && !r2.promovidoPara, "meio período não passa do 2º cargo");
  bate();
});
