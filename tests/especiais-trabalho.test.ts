// Destino e Dotes no TRABALHO, nos ESTUDOS, nas MISSÕES e nos INVESTIMENTOS (decisões do dono em 30/11/2026): salário com o
// teto, placar, achado, sequência, XP profissional, requisitos (nível, turnos, Mental), caracteres, entrevista e tentativas,
// a Anomalia do Mundo, aulas, CDB sem multa e as missões (dois sorteios, troca, +10%). A auditoria da economia bate sempre.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const J = await import("../src/sistemas/empregos.ts");
const S = await import("../src/sistemas/estudos.ts");
const M = await import("../src/sistemas/missoes.ts");
const H = await import("../src/sistemas/hoje.ts");
const I = await import("../src/sistemas/investimentos.ts");
const { empresaPorId, indiceDoCeo } = await import("../src/data/empresas.ts");
const { cursoPorId } = await import("../src/data/estudos.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS } = await import("../src/sistemas/mochila.ts");
const { PROGRESSO, xpNoComecoDo } = await import("../src/sistemas/progresso.ts");
const { DESTINOS_DOS_PERSONAGENS } = await import("../src/sistemas/destino.ts");
const { DOTES_DOS_PERSONAGENS } = await import("../src/sistemas/dotes.ts");
const { atributoDe } = await import("../src/sistemas/acessorios-dados.ts");
const { TETOS_DE_DESTINO_E_DOTES } = await import("../src/sistemas/tracos.ts");

const bate = () => assert.equal(E.auditoria().diferenca, 0, "a auditoria tem que bater");
const ficha = (u: string) => FICHAS.gravar(u, {
  usuario: u, nome: u.toUpperCase(), origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "hanazono", raca: "humano", idade: 20,
  atributos: { corpo: 5, destreza: 5, mental: 5, social: 5 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0",
});
/** Uma pessoa com ficha, celular, o Destino e os Dotes (já fora da sintonia). */
function pessoa(u: string, destino?: string, dotes: string[] = []) {
  ficha(u);
  PROGRESSO.gravar(u, { xp: xpNoComecoDo(5), pontosGastos: 0 });
  MOCHILAS.gravar(u, { itens: [{ id: "celular_basico", nome: "Celular Hoshi", emoji: "📱", qtd: 1 }] });
  if (destino) DESTINOS_DOS_PERSONAGENS.gravar(u, { chave: destino, desde: 0 });
  if (dotes.length) DOTES_DOS_PERSONAGENS.gravar(u, { colecao: dotes, equipados: dotes.map((chave) => ({ chave, desde: 0 })) });
}
const prefeitura = empresaPorId("prefeitura")!;
const base = prefeitura.cargos[0]!.salario;
const DIA = 24 * 60 * 60 * 1000;
/** 9h de Brasília (12h UTC) de um dia qualquer. */
const NOVE_DA_MANHA = Date.UTC(2026, 11, 2, 12, 0);
/** Emprego na prefeitura (gravado direto: o teste escolhe o `desde`). */
const empregar = (u: string, desde: number, cargo = 0) => J.EMPREGOS.gravar(u, { empresa: "prefeitura", cargo, desde, turnos: 0 });
/** Bate o ponto, escreve o RP e encerra. */
function turno(u: string, agora: number, nivel: "excelente" | "bom" | "raspando" | "mal", sorte = () => 0.99) {
  const p = J.baterPonto(u, agora, "principal", sorte);
  assert.ok(p.ok, p.ok ? "" : p.erro);
  J.resultadoDoPonto(u, nivel);
  const emp = J.empregoDe(u)!;
  J.EMPREGOS.gravar(u, { ...emp, turno: { ...emp.turno!, caracteres: 400 } });
  const r = J.encerrarTurno(u, agora + 60_000);
  assert.ok(r.ok && r.valido);
  return { ponto: p, fim: r as Extract<typeof r, { valido: true }> };
}

test("abre a economia e as empresas", () => {
  E.ligarEconomia();
  J.abrirEmpresas();
  bate();
});

test("requisitos: nível dos cargos (−2, candidatura −3, Livre das Amarras), turnos da promoção e o Mental do Intelectual", () => {
  pessoa("n0");
  pessoa("n1", "destinado_a_grandeza");
  pessoa("n2", "desafiante_do_destino");
  pessoa("n3", "livre_das_amarras");
  pessoa("n4", undefined, ["intelectual"]);
  assert.equal(J.nivelPedido("n0", 10), 10);
  assert.equal(J.nivelPedido("n1", 10), 8, "Destinado à Grandeza: −2");
  assert.equal(J.nivelPedido("n2", 10), 10, "o Desafiante só vale para se candidatar");
  assert.equal(J.nivelPedido("n2", 10, true), 7, "candidatura: até 3 abaixo");
  assert.equal(J.nivelPedido("n3", 10), 0, "Livre das Amarras ignora o nível");
  assert.equal(J.turnosPedidos("n0", 45), 45);
  assert.equal(J.turnosPedidos("n1", 20), 15, "25% menos");
  assert.equal(J.turnosPedidos("n1", 45), 34, "arredonda para cima");
  assert.equal(J.atributoNoRequisito("n4", "mental"), atributoDe("n4", "mental") + 1, "Intelectual: +1 no Mental dos requisitos");
  assert.equal(J.atributoNoRequisito("n4", "social"), atributoDe("n4", "social"));
  // No cartaz: o nível pedido já vem ajustado; o atributo e o resto continuam obrigatórios.
  const nivelDoCartaz = (u: string, candidatura = false) => J.requisitos(u, prefeitura, 1, 0, candidatura).find((r) => r.texto.startsWith("🌟"))!.texto;
  assert.equal(nivelDoCartaz("n1"), `🌟 Nível ${Math.max(1, prefeitura.cargos[1]!.reqNivel - 2)}`);
  assert.match(nivelDoCartaz("n3"), /livre/);
  const turnosDoCartaz = J.requisitos("n1", prefeitura, 1, 0).find((r) => r.texto.startsWith("⏳"))!.texto;
  assert.match(turnosDoCartaz, new RegExp(`${Math.ceil(prefeitura.cargos[1]!.reqTurnos * 0.75)} turnos`));
});

test("caracteres: Aprendizado Acelerado faz o turno valer com 250 (meio período 125) e a aula com 250", () => {
  pessoa("c1", undefined, ["aprendizado_acelerado"]);
  assert.equal(J.minimoDoTurno("principal", "c1"), 250);
  assert.equal(J.minimoDoTurno("meio", "c1"), 125);
  assert.equal(J.minimoDoTurno("principal", "n0"), J.MINIMO_DO_TURNO);
  assert.equal(J.minimoDoTurno("principal"), J.MINIMO_DO_TURNO, "sem pessoa, o padrão");
  assert.equal(S.minimoDaAula("c1"), 250);
  assert.equal(S.minimoDaAula("n0"), 300);
});

test("placar: Predestinado à Vitória (+40%/+15%) e Espírito Competitivo (+5% no Excelente)", () => {
  pessoa("p1", "predestinado_a_vitoria");
  pessoa("p2", undefined, ["espirito_competitivo"]);
  pessoa("p3", "predestinado_a_vitoria", ["espirito_competitivo"]);
  assert.equal(J.bonusDoPlacar("n0", "excelente"), 0.3);
  assert.equal(J.bonusDoPlacar("p1", "excelente"), 0.4);
  assert.equal(J.bonusDoPlacar("p1", "bom"), 0.15);
  assert.equal(J.bonusDoPlacar("p1", "mal"), -0.2, "o Mal não muda");
  assert.equal(J.bonusDoPlacar("p2", "excelente"), 0.35);
  assert.equal(J.bonusDoPlacar("p2", "bom"), 0.1);
  assert.ok(Math.abs(J.bonusDoPlacar("p3", "excelente") - 0.45) < 1e-9);
  // No turno: o bônus do placar sai do caixa da empresa (o Predestinado não tem % de salário).
  empregar("p3", Date.now() - 30 * DIA);
  const caixa = E.saldoDe("empresa:prefeitura");
  const { fim } = turno("p3", Date.now(), "excelente");
  assert.equal(fim.salario, Math.round(base * 1.45));
  assert.equal(fim.destino, 0);
  assert.equal(E.saldoDe("empresa:prefeitura"), caixa - Math.round(base * 1.45));
  assert.equal(E.saldoDe("banco:p3"), Math.round(base * 1.45));
  bate();
});

test("salário: o % do Destino e os condicionais (manhã, emprego novo) saem da reserva, com o teto", () => {
  pessoa("s1", "destinado_a_grandeza", ["madrugador", "facilidade_de_adaptacao"]);
  empregar("s1", NOVE_DA_MANHA - DIA);
  const emp = J.empregoDe("s1")!;
  assert.equal(J.bonusDeSalario("s1", emp, prefeitura, NOVE_DA_MANHA), 5 + 4 + 5, "Destinado 5 + Madrugador 4 + emprego novo 5");
  assert.equal(J.bonusDeSalario("s1", emp, prefeitura, NOVE_DA_MANHA + 10 * 60 * 60 * 1000), 5 + 5, "às 19h, sem o Madrugador");
  assert.equal(J.bonusDeSalario("s1", { ...emp, desde: NOVE_DA_MANHA - 8 * DIA }, prefeitura, NOVE_DA_MANHA), 5 + 4, "depois de 7 dias, sem o emprego novo");
  assert.equal(J.bonusDeSalario("n0", J.EMPREGOS.pegar("p3")!, prefeitura, NOVE_DA_MANHA), 0, "sem Destino nem Dotes: nada");

  const reserva = E.saldoDe("mibank");
  const caixa = E.saldoDe("empresa:prefeitura");
  const { fim } = turno("s1", NOVE_DA_MANHA, "bom");
  const daEmpresa = Math.round(base * 1.1);
  const extra = Math.round(daEmpresa * 14 / 100);
  assert.equal(fim.destino, extra);
  assert.equal(fim.salario, daEmpresa + extra);
  assert.equal(E.saldoDe("empresa:prefeitura"), caixa - daEmpresa, "a empresa paga só o salário com o placar");
  assert.equal(E.saldoDe("mibank"), reserva - extra, "o extra do Destino sai da reserva");
  assert.equal(E.saldoDe("banco:s1"), daEmpresa + extra);
  bate();

  // Teto: Coroa (10) + Líder Nato no topo (8) + Madrugador (4) + emprego novo (5) = 27 → 20. Alma de um Rei: +10 como CEO.
  pessoa("s2", "coroa_do_destino", ["lider_nato", "madrugador", "facilidade_de_adaptacao"]);
  const topo = { empresa: "prefeitura", cargo: indiceDoCeo(prefeitura), desde: NOVE_DA_MANHA - DIA, turnos: 0 };
  assert.equal(J.bonusDeSalario("s2", topo, prefeitura, NOVE_DA_MANHA), TETOS_DE_DESTINO_E_DOTES.salario);
  pessoa("s3", "alma_de_um_rei");
  assert.equal(J.bonusDeSalario("s3", topo, prefeitura, NOVE_DA_MANHA), 10, "CEO: +10");
  assert.equal(J.bonusDeSalario("s3", { ...topo, cargo: 0 }, prefeitura, NOVE_DA_MANHA), 0, "fora do CEO, nada");
  pessoa("s4", undefined, ["lider_nato"]);
  assert.equal(J.bonusDeSalario("s4", { ...topo, cargo: indiceDoCeo(prefeitura) - 1 }, prefeitura, NOVE_DA_MANHA), 8, "o cargo antes do CEO também é topo");
  assert.equal(J.bonusDeSalario("s4", { ...topo, cargo: 0 }, prefeitura, NOVE_DA_MANHA), 0);
  pessoa("s5", undefined, ["noturno"]);
  assert.equal(J.bonusDeSalario("s5", topo, prefeitura, Date.UTC(2026, 11, 2, 23, 30)), 4, "20h30 de Brasília");
  assert.equal(J.bonusDeSalario("s5", topo, prefeitura, NOVE_DA_MANHA), 0);
});

test("XP profissional: % do Destino e Dotes e o Prodígio (×1,5)", () => {
  pessoa("x1", "prodigio_inigualavel");
  pessoa("x2", "genio_entre_genios", ["aprendizado_acelerado"]);
  assert.equal(J.xpProfissionalDoTurno("n0"), J.XP_PROFISSIONAL_POR_TURNO);
  assert.equal(J.xpProfissionalDoTurno("x1"), Math.round(J.XP_PROFISSIONAL_POR_TURNO * 1.5));
  assert.equal(J.xpProfissionalDoTurno("x2"), Math.round(J.XP_PROFISSIONAL_POR_TURNO * 1.5), "30% do Gênio + 20% do Aprendizado");
});

test("achado (Abençoado pela Fortuna): 1 vez por dia, 20% de chance, da reserva para a carteira", () => {
  pessoa("a1", "abencoado_pela_fortuna");
  empregar("a1", Date.now() - 30 * DIA);
  const reserva = E.saldoDe("mibank");
  const carteira = E.saldoDe("carteira:a1");
  const sorte = [0.1, 0.5];
  const { ponto } = turno("a1", Date.now(), "bom", () => sorte.shift() ?? 0.99);
  const achado = 50 + Math.floor(0.5 * 151);
  assert.ok(ponto.ok && ponto.achado === achado);
  assert.equal(E.saldoDe("carteira:a1"), carteira + achado);
  assert.ok(E.saldoDe("mibank") < reserva);
  bate();
  // Sem o Destino, nada (a sorte nem é consultada).
  empregar("a2", Date.now() - 30 * DIA);
  pessoa("a2");
  const p = J.baterPonto("a2", Date.now(), "principal", () => 0);
  assert.ok(p.ok && !p.achado);
});

test("sequência (Persistência Extraordinária): o turno válido marca o dia", () => {
  pessoa("q1", "persistencia_extraordinaria");
  empregar("q1", Date.now() - 30 * DIA);
  turno("q1", Date.now(), "raspando");
  assert.equal(DESTINOS_DOS_PERSONAGENS.pegar("q1")!.sequencia?.dias, 1);
});

test("entrevista: Raspando passa com a Alma de um Rei; 2 tentativas; Alma Indomável e Anomalia liberam mais uma por semana", () => {
  assert.equal(J.passaNaEntrevista("n0", "raspando"), false);
  assert.equal(J.passaNaEntrevista("s3", "raspando"), true);
  assert.equal(J.passaNaEntrevista("s3", "mal"), false);

  pessoa("e1", "abencoado_pelo_destino");
  J.marcarEntrevista("e1", "prefeitura");
  assert.equal(J.entrevistouHoje("e1", "prefeitura"), false, "ainda tem a 2ª tentativa");
  J.marcarEntrevista("e1", "prefeitura");
  assert.equal(J.entrevistouHoje("e1", "prefeitura"), true);
  assert.equal(J.podeTentarDeNovo("e1"), false);

  pessoa("e2", "alma_indomavel");
  J.marcarEntrevista("e2", "prefeitura");
  assert.equal(J.entrevistouHoje("e2", "prefeitura"), true);
  assert.equal(J.podeTentarDeNovo("e2"), true);
  assert.equal(J.liberarOutraEntrevista("e2"), true, "a entrevista recusada, de novo");
  assert.equal(J.liberarOutraEntrevista("e2"), false, "só 1 vez por semana");

  pessoa("e3", "anomalia_do_mundo");
  assert.equal(J.liberarOutraEntrevista("e3"), true, "a Anomalia quebra a regra");
  assert.equal(J.liberarOutraEntrevista("e3"), false);
  J.marcarEntrevista("n0", "prefeitura");
  assert.equal(J.liberarOutraEntrevista("n0"), false, "sem Destino, nada");
});

test("Anomalia do Mundo: um turno a mais no dia pagando 50%, 1 vez por semana", () => {
  pessoa("t1", "anomalia_do_mundo");
  empregar("t1", Date.now() - 30 * DIA);
  const agora = Date.now();
  turno("t1", agora, "raspando");
  const { ponto, fim } = turno("t1", agora + 120_000, "raspando");
  assert.ok(ponto.ok && ponto.extra);
  assert.equal(fim.base, Math.round(base * 0.5));
  assert.equal(fim.extra, true);
  const outra = J.baterPonto("t1", agora + 240_000);
  assert.equal(outra.ok, false, "a semana já foi");
  // Sem a Anomalia, o segundo turno do dia continua barrado.
  const n = J.baterPonto("p3", agora + 240_000);
  assert.equal(n.ok, false);
  bate();
});

test("estudos: Gênio entre Gênios (25% menos aulas), Livre das Amarras (sem nível) e 2 provas por dia", () => {
  pessoa("g1", "genio_entre_genios");
  const tec = cursoPorId("tecnico1")!;
  const exatas = cursoPorId("exatas")!;
  assert.equal(S.aulasPorPeriodoDe("n0", exatas), exatas.aulasPorPeriodo);
  assert.equal(S.aulasPorPeriodoDe("g1", exatas), Math.ceil(exatas.aulasPorPeriodo * 0.75));
  assert.equal(S.aulasPorPeriodoDe("g1", tec), Math.ceil(tec.aulasPorPeriodo * 0.75));
  assert.equal(Math.ceil(8 * 0.75), 6);
  assert.equal(Math.ceil(10 * 0.75), 8);
  assert.equal(S.nivelDoCurso("n3", exatas), 0);
  assert.equal(S.nivelDoCurso("n0", exatas), exatas.nivelMinimo);
  assert.ok(S.requisitosDoCurso("n3", exatas)[0]!.ok, "o nível não pesa");

  const hoje = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const m = { curso: "exatas" as const, desde: 0, periodo: 0, aulas: 8, pago: true, diaDaProva: hoje, provasNoDia: 1 };
  assert.equal(S.fezProvaHoje(m, Date.now(), "e1"), false, "Abençoado pelo Destino: a 2ª prova");
  assert.equal(S.fezProvaHoje({ ...m, provasNoDia: 2 }, Date.now(), "e1"), true);
  assert.equal(S.fezProvaHoje(m, Date.now(), "n0"), true);
  assert.equal(S.tentativasDeEstudo("e1"), 2);
});

test("CDB: o Pensamento Estratégico resgata antes do prazo sem a multa (perde só o rendimento)", () => {
  pessoa("i1", undefined, ["pensamento_estrategico"]);
  const cdb = { id: "x", valor: 1_100, principal: 1_000, desde: Date.now(), dias: 30 as const };
  const com = I.cotarResgateDoCdb(cdb);
  const sem = I.cotarResgateDoCdb(cdb, Date.now(), I.cdbSemMulta("i1"));
  assert.ok(com.multa > 0);
  assert.equal(sem.multa, 0);
  assert.equal(sem.perde, 100);
  assert.equal(sem.recebe, 1_000);
  assert.equal(I.cdbSemMulta("n0"), false);
});

test("missões: Filho da Fortuna fica com o melhor dos 2 sorteios e pode trocar; Planejador troca 1 por dia; +10% nos Mi-Yens", () => {
  const sem: import("../src/sistemas/missoes.ts").Pode = { emprego: false, estudo: false, cozinha: false, celular: false };
  const valor = (l: { xp: number; ienes: number }[]) => l.reduce((s, m) => s + m.xp + m.ienes, 0);
  const doDia = (u: string) => M.missoesDe(u, sem).filter((m) => m.periodo === "d" && m.id !== M.MISSAO_DO_TETO.id);

  pessoa("m1");
  const antes = doDia("m1");
  DESTINOS_DOS_PERSONAGENS.gravar("m1", { chave: "filho_da_fortuna", desde: 0 });
  const melhor = doDia("m1");
  assert.ok(valor(melhor) >= valor(antes), "fica o sorteio que paga mais");
  const s = M.sorteioDasMissoes("m1", sem)!;
  assert.ok(s.podeTrocar);
  assert.ok(M.trocarSorteio("m1", sem).ok);
  assert.equal(M.sorteioDasMissoes("m1", sem)!.atual, s.atual === 1 ? 2 : 1);
  assert.equal(M.sorteioDasMissoes("n0", sem), null, "sem o Destino, um sorteio só");

  pessoa("m2", undefined, ["planejador"]);
  const lista = doDia("m2");
  assert.equal(M.trocarMissao("m2", sem, M.MISSAO_DO_TETO.id).ok, false, "a do teto não se troca");
  const r = M.trocarMissao("m2", sem, lista[0]!.id, Date.now(), () => 0);
  assert.ok(r.ok);
  const depois = doDia("m2");
  assert.ok(r.ok && depois.some((m) => m.id === r.nova.id) && !lista.some((m) => m.id === r.nova.id));
  assert.ok(!depois.some((m) => m.id === lista[0]!.id));
  assert.equal(M.trocarMissao("m2", sem, depois[1]!.id).ok, false, "1 por dia");
  assert.equal(M.trocarMissao("n0", sem, doDia("n0")[0]!.id).ok, false, "só o Planejador");

  pessoa("m3", "abencoado_pela_fortuna");
  const alvo = doDia("m3")[0]!;
  assert.equal(M.ienesDaMissao("m3", alvo), Math.round(alvo.ienes * 1.1));
  assert.equal(M.ienesDaMissao("n0", alvo), alvo.ienes);
  M.registrarAcao("m3", alvo.acao, alvo.meta);
  const conta = E.saldoDe("banco:m3");
  const rec = H.resgatar("m3", "d", alvo.id, sem);
  assert.equal(rec.tipo, "sucesso");
  assert.equal(E.saldoDe("banco:m3"), conta + Math.round(alvo.ienes * 1.1));
  bate();
});
