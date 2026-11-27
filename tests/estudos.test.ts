// Estudos: catálogo, exigência dos cargos, matrícula (estudante é a profissão principal), aula, prova, faculdade com
// vestibular e bolsa, trancamento, e os minigames dos cursos. A auditoria da economia tem que bater em todo passo.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { ChaveCidade } from "../src/data/cidades.ts";
import type { Resposta } from "../src/sistemas/minigames/motor.ts";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const J = await import("../src/sistemas/empregos.ts");
const S = await import("../src/sistemas/estudos.ts");
const D = await import("../src/sistemas/estudos-dados.ts");
const { CURSOS, cursoPorId, nivelTecnico, AREA_DA_EMPRESA } = await import("../src/data/estudos.ts");
const { EMPRESAS, empresaPorId } = await import("../src/data/empresas.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS } = await import("../src/sistemas/mochila.ts");
const { PROGRESSO, xpNoComecoDo } = await import("../src/sistemas/progresso.ts");
const { lerEstado } = await import("../src/data/estado.ts");
const { definirCidade } = await import("../src/sistemas/viagem.ts");
const { NOTICIAS } = await import("../src/sistemas/celular/dados.ts");
const { ehEstudante } = await import("../src/sistemas/moradia.ts");
const M = await import("../src/sistemas/minigames/motor.ts");
const { NECESSIDADES } = await import("../src/sistemas/necessidades.ts");
const { JOGOS_DE_ESTUDO } = await import("../src/sistemas/minigames/jogos-estudo.ts");
const { desenharCarteirinha } = await import("../src/ui/trabalho-imagem.ts");
const sharp = (await import("sharp")).default;

const bate = () => assert.equal(E.auditoria().diferenca, 0, "a auditoria tem que bater");
const DIA = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 10, 26, 15); // meio-dia em Brasília
const pessoa = (u: string, { nivel = 12, cidade = "hanazono" as ChaveCidade, atributo = 5 } = {}) => {
  FICHAS.gravar(u, {
    usuario: u, nome: u.toUpperCase(), origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade, raca: "humano", idade: 20,
    atributos: { corpo: atributo, destreza: atributo, mental: atributo, social: atributo }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0",
  });
  PROGRESSO.gravar(u, { xp: xpNoComecoDo(nivel), pontosGastos: 0 });
  MOCHILAS.gravar(u, { itens: [{ id: "celular_basico", nome: "Celular Hoshi", emoji: "📱", qtd: 1 }] });
  definirCidade(u, cidade);
  E.mover("mibank", `carteira:${u}`, 20_000, "admin", "teste");
};
const sala = lerEstado().canais["colegio_sala-de-aula"]!;
const salaUni = lerEstado().canais["universidade_salas-de-aula"]!;
const outroCanal = lerEstado().canais["tokyo_cafeteria-sakura"]!;
/** Uma aula válida inteira (abre, RP na escola, encerra). */
function aula(u: string, agora: number, canal = sala) {
  NECESSIDADES.apagar(u); // corpo cheio: o teste é das aulas, não da fome
  assert.deepEqual(S.abrirAula(u, agora), { ok: true });
  S.contarNaAula(u, canal, 320);
  const r = S.encerrarAula(u, agora + 60_000);
  assert.ok(r.ok && r.valido, "a aula vale");
  return r;
}

test("catálogo: técnico 8/10/10 aulas, faculdade 4 × 8, e todo cargo @t/@f com a exigência certa", () => {
  assert.deepEqual(["tecnico1", "tecnico2", "tecnico3"].map((id) => cursoPorId(id)!.aulasPorPeriodo), [8, 10, 10]);
  for (const a of ["exatas", "humanas", "saude", "geral"]) assert.deepEqual([cursoPorId(a)!.periodos, cursoPorId(a)!.aulasPorPeriodo], [4, 8]);
  assert.equal(cursoPorId("tecnico2")!.pede, "tecnico1");
  assert.equal(cursoPorId("tecnico3")!.pede, "tecnico2");
  const niveis = new Set<number>();
  for (const e of EMPRESAS) e.cargos.forEach((c, n) => {
    if (c.estudo?.tipo === "tecnico") { niveis.add(c.estudo.nivel); assert.equal(c.estudo.nivel, nivelTecnico(n, e.cargos.length)); }
    if (c.estudo?.tipo === "faculdade") assert.equal(c.estudo.area, AREA_DA_EMPRESA[e.id], `${e.id}: área da faculdade`);
  });
  assert.deepEqual([...niveis].sort(), [1, 2, 3], "os três degraus do técnico são pedidos por algum cargo");
  // O primeiro técnico de uma carreira pede o 1; o "mestre" perto do topo, o 3.
  const padaria = empresaPorId("padaria")!.cargos;
  assert.deepEqual(padaria.filter((c) => c.estudo).map((c) => c.estudo), [{ tipo: "tecnico", nivel: 1 }, { tipo: "tecnico", nivel: 3 }]);
  for (const c of CURSOS) assert.ok(JOGOS_DE_ESTUDO[c.jogo], `${c.id} tem minigame`);
});

test("o cargo que pede estudo só aceita com o diploma", () => {
  E.ligarEconomia();
  J.abrirEmpresas();
  pessoa("req");
  const hosp = empresaPorId("hospital")!;
  const n = hosp.cargos.findIndex((c) => c.estudo?.tipo === "faculdade");
  const antes = J.requisitos("req", hosp, n).find((r) => r.texto.includes("Faculdade de Saúde"))!;
  assert.equal(antes.ok, false);
  S.darDiploma("req", "saude");
  assert.equal(J.requisitos("req", hosp, n).find((r) => r.texto.includes("Faculdade de Saúde"))!.ok, true);
  // Técnico em degraus: o 2 cumpre o 1; tirar o 2 tira só ele.
  S.darDiploma("req", "tecnico2");
  assert.ok(D.cumpreExigencia("req", { tipo: "tecnico", nivel: 1 }) && !D.cumpreExigencia("req", { tipo: "tecnico", nivel: 3 }));
  S.darDiploma("req", "tecnico2", Date.now(), true);
  assert.equal(D.diplomasDe("req").tecnico, 1);
});

test("matrícula no técnico: paga ao caixa da escola, o emprego vira meio período e o estudante não pega emprego principal", () => {
  pessoa("ana");
  J.contratar("ana", "konbini", { forcar: true });
  const caixa = E.saldoDe("empresa:escola");
  const r = S.matricular("ana", "tecnico1", "carteira", { agora: T0 });
  const tecnico = cursoPorId("tecnico1")!.mensalidade;
  assert.ok(r.ok && r.viraMeio && r.valor === tecnico);
  assert.equal(E.saldoDe("empresa:escola"), caixa + tecnico);
  assert.equal(J.empregoDe("ana"), null);
  assert.equal(J.empregoDe("ana", "meio")?.empresa, "konbini", "o emprego foi para o meio período, com os turnos");
  assert.ok(!ehEstudante("ana"), "o técnico (Hanazono) não dá o dormitório da universidade");
  assert.match((J.podeContratar("ana", empresaPorId("cafeteria")!, "principal") as { erro: string }).erro, /estudante/);
  bate();
  // Um curso por vez; o técnico 2 pede o 1.
  assert.match((S.podeMatricular("ana", cursoPorId("tecnico2")!) as { erro: string }).erro, /matriculado/);
  pessoa("bia");
  assert.match((S.podeMatricular("bia", cursoPorId("tecnico2")!) as { erro: string }).erro, /Técnico Geral 1/);
});

test("quem tem cargo alto ou dois empregos não se matricula sem sair antes", () => {
  pessoa("alto");
  J.contratar("alto", "konbini", { cargo: 2, forcar: true });
  assert.match((S.podeMatricular("alto", cursoPorId("tecnico1")!) as { erro: string }).erro, /passa do 2º/);
  pessoa("dois");
  J.contratar("dois", "konbini", { forcar: true });
  J.contratar("dois", "cafeteria", { forcar: true, vaga: "meio" });
  assert.match((S.podeMatricular("dois", cursoPorId("tecnico1")!) as { erro: string }).erro, /dois empregos/);
});

test("aula: na cidade da escola, RP em canal da escola, 300 caracteres, 2 por dia (1 com o meio período)", () => {
  pessoa("cai");
  assert.ok(S.matricular("cai", "tecnico1", "carteira", { agora: T0 }).ok);
  definirCidade("cai", "tokyo");
  assert.match((S.abrirAula("cai", T0) as { erro: string }).erro, /Hanazono/);
  definirCidade("cai", "hanazono");
  assert.deepEqual(S.abrirAula("cai", T0), { ok: true });
  S.contarNaAula("cai", outroCanal, 500);
  S.contarNaAula("cai", sala, 200);
  const curta = S.encerrarAula("cai", T0 + 1000);
  assert.ok(curta.ok && !curta.valido && curta.caracteres === 200, "fora da escola não conta; abaixo de 300 não vale");
  aula("cai", T0 + 2000);
  aula("cai", T0 + 3000);
  assert.match((S.abrirAula("cai", T0 + 4000) as { erro: string }).erro, /2 aulas/);
  aula("cai", T0 + DIA);
  // Com o meio período, 1 por dia.
  assert.ok(J.contratar("cai", "konbini", { forcar: true, vaga: "meio" }).ok);
  assert.match((S.abrirAula("cai", T0 + DIA + 5000) as { erro: string }).erro, /1 aula/);
  assert.equal(D.matriculaAtiva("cai")!.aulas, 3);
  // Aula aberta impede o ponto (e o turno aberto impede a aula).
  assert.deepEqual(S.abrirAula("cai", T0 + 2 * DIA), { ok: true });
  assert.match((J.baterPonto("cai", T0 + 2 * DIA, "meio") as { erro: string }).erro, /aula/);
});

test("prova: depois das aulas, Bom passa e dá o diploma; o meio período volta a ser o principal; sai na MiNews", () => {
  pessoa("dan");
  J.contratar("dan", "konbini", { forcar: true });
  assert.ok(S.matricular("dan", "tecnico1", "banco", { agora: T0 }).ok === false, "sem saldo na conta");
  assert.ok(S.matricular("dan", "tecnico1", "carteira", { agora: T0 }).ok);
  // Com o meio período (o emprego virou meio período), 1 aula por dia.
  for (let d = 0; d < 8; d++) aula("dan", T0 + d * DIA);
  assert.match((S.abrirAula("dan", T0 + 8 * DIA) as { erro: string }).erro, /prova/);
  const p = S.iniciarProva("dan", T0 + 8 * DIA);
  assert.ok(p && p.modo === "prova" && p.empresa === "curso:tecnico");
  assert.equal(S.iniciarProva("dan", T0 + 8 * DIA), null, "uma tentativa por dia");
  assert.deepEqual(S.resultadoDaProva("dan", "raspando", T0 + 8 * DIA), { passou: false });
  const noticias = NOTICIAS.todos().length;
  const fim = S.resultadoDaProva("dan", "bom", T0 + 6 * DIA);
  assert.ok(fim && fim.passou && "concluiu" in fim && fim.concluiu.id === "tecnico1");
  assert.equal(D.diplomasDe("dan").tecnico, 1);
  assert.equal(D.MATRICULAS.pegar("dan"), null);
  assert.equal(J.empregoDe("dan")?.empresa, "konbini", "voltou a ser o emprego principal");
  assert.equal(NOTICIAS.todos().length, noticias + 1);
  assert.ok(S.podeMatricular("dan", cursoPorId("tecnico2")!).ok, "agora pode o técnico 2");
  bate();
});

test("faculdade: vestibular (Excelente dá bolsa), 4 períodos pagos um a um, diploma da área", () => {
  pessoa("eva", { cidade: "tokyo" });
  const saude = cursoPorId("saude")!;
  assert.match((S.podeMatricular("eva", saude) as { erro: string }).erro, /vestibular/);
  const p = S.iniciarVestibular("eva", saude, T0);
  assert.ok(p && p.modo === "vestibular");
  assert.equal(S.iniciarVestibular("eva", saude, T0 + 1000), null, "uma tentativa por dia");
  assert.deepEqual(S.resultadoDoVestibular("eva", saude, "excelente", T0), { passou: true, bolsa: 0.5 });
  const caixa = E.saldoDe("empresa:universidade");
  const r = S.matricular("eva", "saude", "carteira", { agora: T0 });
  assert.ok(r.ok && r.valor === saude.mensalidade / 2 && r.bolsa === 0.5);
  assert.ok(ehEstudante("eva"), "matriculado(a) na faculdade usa o dormitório, sem a equipe");
  assert.equal(E.saldoDe("empresa:universidade"), caixa + saude.mensalidade / 2);
  for (let periodo = 0; periodo < 4; periodo++) {
    const base = T0 + periodo * 10 * DIA;
    for (let d = 0; d < 4; d++) { aula("eva", base + d * DIA, salaUni); aula("eva", base + d * DIA + 1000, salaUni); }
    const fim = S.resultadoDaProva("eva", "bom", base + 5 * DIA);
    if (periodo < 3) {
      assert.deepEqual(fim, { passou: true, proximoPeriodo: periodo + 2, valor: saude.mensalidade / 2 });
      assert.match((S.abrirAula("eva", base + 6 * DIA) as { erro: string }).erro, /mensalidade/);
      assert.ok(S.pagarPeriodo("eva", "carteira", base + 6 * DIA).ok);
    } else assert.ok(fim && "concluiu" in fim);
  }
  assert.deepEqual(D.diplomasDe("eva").faculdades, ["saude"]);
  bate();
});

test("14 dias sem aula trancam (aviso no 12º); voltar segue de onde parou", async () => {
  pessoa("fer");
  J.contratar("fer", "konbini", { forcar: true });
  assert.ok(S.matricular("fer", "tecnico1", "carteira", { agora: T0 }).ok);
  aula("fer", T0);
  const depois = (dias: number) => T0 + dias * DIA + 120_000;
  assert.ok(!(await S.rotinaDosEstudos(depois(12))).includes("fer"));
  assert.equal(D.matriculaAtiva("fer")!.avisado, true);
  assert.ok((await S.rotinaDosEstudos(depois(14))).includes("fer"));
  assert.ok(D.MATRICULAS.pegar("fer")!.trancada && !D.estudando("fer"));
  assert.equal(J.empregoDe("fer")?.empresa, "konbini", "trancou: o emprego volta a ser o principal");
  assert.deepEqual(S.voltarAEstudar("fer", T0 + 15 * DIA), { ok: true });
  assert.equal(D.matriculaAtiva("fer")!.aulas, 1, "o progresso ficou guardado");
  assert.equal(J.empregoDe("fer", "meio")?.empresa, "konbini");
  // Aula esquecida aberta fecha sozinha em 3 h.
  assert.deepEqual(S.abrirAula("fer", T0 + 16 * DIA), { ok: true });
  await S.rotinaDosEstudos(T0 + 16 * DIA + 3 * 60 * 60 * 1000);
  assert.equal(D.matriculaAtiva("fer")!.aula, undefined);
});

test("minigames dos cursos: a resposta certa acerta, a errada erra, e o atributo do curso dá o tempo", () => {
  const sorte = () => 0.37;
  const julgar = (id: string, certa: (d: any) => Resposta, errada: (d: any) => Resposta) => {
    const jogo = JOGOS_DE_ESTUDO[id]!;
    const d = jogo.sortear(sorte);
    const ctx = { rodada: 0, inicio: 0, prazo: 1e15, escolhas: {} };
    assert.deepEqual(jogo.julgar(d, certa(d), 0, ctx), { fim: true, certo: true }, `${id}: certa`);
    assert.deepEqual(jogo.julgar(d, errada(d), 0, ctx), { fim: true, certo: false }, `${id}: errada`);
  };
  const certaTecnico = (d: any) => d.opcoes.find((n: number) => (JOGOS_DE_ESTUDO["curso:tecnico"]!.julgar(d, { tipo: "botao", valor: String(n) }, 0, { rodada: 0, inicio: 0, prazo: 1, escolhas: {} }) as { certo?: boolean }).certo === true);
  julgar("curso:tecnico", (d) => ({ tipo: "botao", valor: String(certaTecnico(d)) }), (d) => ({ tipo: "botao", valor: String(d.opcoes.find((n: number) => n !== certaTecnico(d))) }));
  julgar("curso:exatas", (d) => ({ tipo: "form", campos: { resposta: String(d.resposta) } }), (d) => ({ tipo: "form", campos: { resposta: String(d.resposta + 1) } }));
  const total = (d: any) => d.entradas.reduce((s: number, [, v]: [string, number]) => s + v, 0) - d.saidas.reduce((s: number, [, v]: [string, number]) => s + v, 0);
  julgar("curso:geral", (d) => ({ tipo: "form", campos: { tipo: total(d) > 0 ? "lucro" : "prejuizo", valor: String(Math.abs(total(d))) } }),
    (d) => ({ tipo: "form", campos: { tipo: total(d) > 0 ? "prejuizo" : "lucro", valor: String(Math.abs(total(d))) } }));
  // Linha do tempo: a ordem dos passos sorteados é a resposta, um clique por vez.
  const h = JOGOS_DE_ESTUDO["curso:humanas"]!;
  let d: any = h.sortear(sorte);
  const ctx = { rodada: 0, inicio: 0, prazo: 1e15, escolhas: {} };
  assert.deepEqual(h.julgar(d, { tipo: "botao", valor: String(d.passos[1]) }, 0, ctx), { fim: true, certo: false }, "fora da ordem erra");
  for (let k = 0; k < d.passos.length; k++) {
    const v = h.julgar(d, { tipo: "botao", valor: String(d.passos[k]) }, 0, ctx);
    if (k < d.passos.length - 1) { assert.equal(v.fim, false); d = (v as { dados: unknown }).dados; } else assert.deepEqual(v, { fim: true, certo: true });
  }
  // Atributo do curso: a Saúde usa Mental.
  pessoa("gil", { atributo: 6 });
  const p = M.iniciarPartida("gil", "curso:saude", "teste")!;
  assert.equal(p.segundos, M.segundosPorRodada(6));
  assert.equal(p.perdoes, 1);
  M.PARTIDAS.apagar("gil");
});

test("carteirinha: desenha a imagem", async () => {
  const png = await desenharCarteirinha({
    nome: "Hana Sato", foto: null, emojiSemFoto: "🌸", escola: "Universidade Seiran", emojiDoCurso: "🩺", curso: "Faculdade de Saúde",
    linha1: "Desde 26/11/2026 ・ 2º de 4 períodos", linha2: "Bolsa de 50%", hoje: "Prova liberada!", aulas: 8, totalDeAulas: 8,
    rodape: "Diplomas: Técnico Geral 1", cor: 0xff8fb8,
  });
  const meta = await sharp(png).metadata();
  assert.equal(meta.width, 1200);
});
