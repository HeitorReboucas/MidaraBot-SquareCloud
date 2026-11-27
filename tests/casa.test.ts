// Cômodos da moradia: migração da qualidade antiga, obras (construir, evoluir, uma por vez, tempo real, cancelar),
// o uso de cada cômodo (dormir, banho, cozinhar, horta, academia, spa) e o que eles fazem pelos outros sistemas
// (XP da Sala, Escritório, Garagem, Heliponto). A auditoria da economia tem que bater em todo passo.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const M = await import("../src/sistemas/moradia.ts");
const C = await import("../src/sistemas/casa.ts");
const F = await import("../src/sistemas/casa-efeitos.ts");
const N = await import("../src/sistemas/necessidades.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS, mochilaDe } = await import("../src/sistemas/mochila.ts");
const { progressoDe } = await import("../src/sistemas/progresso.ts");
const { MORADIAS, iptuSemanal, precoDeCompra } = await import("../src/data/moradias.ts");
const D = await import("../src/data/comodos.ts");

const bate = () => assert.equal(E.auditoria().diferenca, 0, "a auditoria tem que bater");
const ficha = (u: string) => FICHAS.gravar(u, {
  usuario: u, nome: u.toUpperCase(), origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 7, destreza: 7, mental: 7, social: 7 }, aprovadaEm: "x", aprovadaPor: "0",
});
const HORA = 60 * 60 * 1000;
const t0 = Date.UTC(2026, 10, 26, 15);
E.ligarEconomia();
for (const u of ["a", "b", "c", "v"]) ficha(u);
E.mover("mibank", "banco:a", 3_000_000, "admin", "teste");

test("migração: a qualidade vira nível, sem perder baú, moradores, valor nem mudar o IPTU", () => {
  const base = { privada: true, moradores: [], convidados: [], bau: [], canal: null, desde: t0 };
  M.MORADIAS_.gravar("x:mansao", { ...base, dono: "x", tipo: "mansao", qualidade: "luxo", cidade: "kyoto", vence: t0 });
  M.MORADIAS_.gravar("x:casa", { ...base, dono: "x", tipo: "casa", qualidade: "confortavel", cidade: "osaka", vence: 0 });
  M.MORADIAS_.gravar("x:apartamento", { ...base, dono: "x", tipo: "apartamento", qualidade: "simples", cidade: "tokyo", vence: 0 });
  assert.equal(C.migrarParaComodos(), 3);
  assert.equal(C.migrarParaComodos(), 0, "uma vez só");
  for (const [tipo, q, nivel] of [["mansao", "luxo", 3], ["casa", "confortavel", 2], ["apartamento", "simples", 1]] as const) {
    const m = M.moradiaDe("x", tipo)!;
    assert.equal(m.qualidade, undefined);
    assert.ok(m.comodos!.every((c) => c.nivel === nivel), `${tipo}: nível ${nivel}`);
    assert.ok(M.espacoDoBau(m) >= MORADIAS[tipo].bau[q], `${tipo}: baú`);
    assert.ok(M.maxMoradores(m) >= MORADIAS[tipo].moradores[q], `${tipo}: moradores`);
    assert.equal(F.valorDe(m), precoDeCompra(tipo, q), `${tipo}: vale o mesmo`);
    assert.equal(F.iptuDe(m), iptuSemanal(tipo, q), `${tipo}: o mesmo IPTU`);
    assert.ok(F.contasDe(m) > 0, `${tipo}: paga contas da casa`);
  }
});

test("obras: evoluir paga da conta, leva tempo, uma por vez; conclui sozinha", () => {
  assert.ok(M.comprar("a", "casa", "tokyo", t0).ok);
  const conta = E.saldoDaConta("a");
  const r = C.evoluir("a", "a", "casa", "quarto", t0);
  assert.ok(r.ok, r.ok ? "" : r.erro);
  assert.equal(E.saldoDaConta("a"), conta - D.custoDaEvolucao("quarto", 2));
  assert.equal(C.evoluir("a", "a", "casa", "banheiro", t0).ok, false, "uma obra por vez");
  assert.equal(C.construir("a", "a", "casa", "horta", t0).ok, false, "nem construir durante a obra");
  assert.equal(C.evoluir("b", "a", "casa", "quarto", t0).ok, false, "quem não mora não faz obra");
  assert.equal(F.nivelDo(M.moradiaDe("a", "casa")!, "quarto"), 1, "funciona no nível antigo durante a obra");
  assert.equal(C.concluirObras(t0 + HORA).length, 0, "ainda não");
  const prontas = C.concluirObras(t0 + D.horasDaObra(2) * HORA);
  assert.equal(prontas.length, 1);
  const m = M.moradiaDe("a", "casa")!;
  assert.equal(F.nivelDo(m, "quarto"), 2);
  assert.equal(m.obra, undefined);
  assert.equal(F.valorDe(m), MORADIAS.casa.compra + D.custoDaEvolucao("quarto", 2), "a obra soma no valor");
  bate();
});

test("construir: só no espaço livre, só o que o tipo permite, até o máximo; teto de nível do tipo", () => {
  assert.ok(M.comprar("a", "apartamento", "tokyo", t0).ok);
  assert.equal(C.construir("a", "a", "apartamento", "garagem", t0).ok, false, "apartamento não tem garagem");
  assert.ok(C.construir("a", "a", "apartamento", "escritorio", t0).ok);
  C.concluirObras(t0 + 7 * HORA);
  assert.equal(F.espacosLivres(M.moradiaDe("a", "apartamento")!), 0);
  assert.equal(C.construir("a", "a", "apartamento", "quarto", t0 + 8 * HORA).ok, false, "sem espaço livre");
  C.definirNivel("a", "apartamento", "sala", 1, 3);
  const m = M.moradiaDe("a", "apartamento")!;
  assert.ok("erro" in C.proximoNivel(m, C.comodoDe(m, "sala")!), "apartamento vai até o nível 3");
  // Casa: segundo quarto ganha o id quarto-2 e soma moradores.
  const antes = M.maxMoradores(M.moradiaDe("a", "casa")!);
  assert.ok(C.construir("a", "a", "casa", "quarto", t0 + 10 * HORA).ok);
  C.concluirObras(t0 + 20 * HORA);
  const casa = M.moradiaDe("a", "casa")!;
  assert.ok(C.comodoDe(casa, "quarto-2"));
  assert.equal(F.nomeDoComodo(C.comodoDe(casa, "quarto-2")!), "Quarto 2");
  assert.equal(M.maxMoradores(casa), antes + D.QUARTO.moradores[0]);
  bate();
});

test("cancelar a obra devolve o dinheiro (da reserva)", () => {
  const conta = E.saldoDaConta("a");
  assert.ok(C.construir("a", "a", "casa", "horta", t0 + 30 * HORA).ok);
  assert.equal(E.saldoDaConta("a"), conta - D.COMODOS.horta.construir);
  assert.ok(C.cancelarObra("a", "a", "casa", t0 + 30 * HORA).ok, "cancelada logo no começo: volta tudo");
  assert.equal(E.saldoDaConta("a"), conta);
  assert.equal(M.moradiaDe("a", "casa")!.obra, undefined);
  bate();
});

test("quarto: dormir enche a energia sem banho; quarto melhor dá horas sem Cansaço", () => {
  N.NECESSIDADES.gravar("a", { fome: 80, sede: 80, energia: 10, higiene: 30, em: t0 });
  const r = C.dormir("a", "a", "casa", t0 + HORA);
  assert.ok(r.ok, r.ok ? "" : r.erro);
  const n = N.necessidadesDe("a", t0 + HORA);
  assert.equal(N.energiaDe(n), 100);
  assert.equal(N.higieneDe(n), 30, "o banho é no Banheiro");
  assert.equal(n.semCansacoAte, t0 + HORA + D.QUARTO.semCansaco[1] * HORA, "quarto nível 2: 2 h");
  assert.equal(C.dormir("b", "a", "casa", t0).ok, false, "só quem mora");
});

test("banheiro: higiene pelo nível; ofurô dá energia uma vez a cada 8 h", () => {
  N.NECESSIDADES.gravar("a", { fome: 80, sede: 80, energia: 50, higiene: 20, em: t0 });
  assert.ok(C.tomarBanho("a", "a", "casa", t0).ok);
  assert.equal(N.higieneDe(N.necessidadesDe("a", t0)), 90, "nível 1: +70");
  C.definirNivel("a", "casa", "banheiro", 1, 3);
  assert.ok(C.tomarBanho("a", "a", "casa", t0 + HORA).ok);
  const n = N.necessidadesDe("a", t0 + HORA);
  assert.equal(N.higieneDe(n), 100);
  assert.equal(N.energiaDe(n), 50 + D.BANHEIRO.energia[2]);
  assert.equal(C.tomarBanho("a", "a", "casa", t0 + 2 * HORA).ok, false, "limpinho e sem bônus de energia");
});

test("cozinha: Ingredientes viram porções na mochila; receita pede o nível", () => {
  MOCHILAS.gravar("a", { itens: [{ id: "ingredientes", nome: "Ingredientes", emoji: "🥕", qtd: 5 }] });
  assert.ok(C.cozinhar("a", "a", "casa", "refeicao_caseira").ok);
  assert.equal(mochilaDe("a").itens.find((x) => x.id === "ingredientes")!.qtd, 3);
  assert.equal(mochilaDe("a").itens.find((x) => x.id === "refeicao_caseira")!.qtd, 1);
  assert.equal(C.cozinhar("a", "a", "casa", "curry_caseiro").ok, false, "curry pede a cozinha no 3");
  C.definirNivel("a", "casa", "cozinha", 1, 5);
  assert.ok(C.cozinhar("a", "a", "casa", "marmita_caseira").ok);
  assert.equal(mochilaDe("a").itens.find((x) => x.id === "marmita_caseira")!.qtd, 3, "nível 5: +1 porção");
  assert.equal(C.cozinhar("a", "a", "casa", "nabe").ok, false, "faltam ingredientes");
});

test("cozinha com capricho: Ingredientes saem ao começar, porções pelo placar, panela esquecida é Mal", async () => {
  const { PARTIDAS } = await import("../src/sistemas/minigames/motor.ts");
  const qtd = (id: string) => mochilaDe("a").itens.find((x) => x.id === id)?.qtd ?? 0;
  MOCHILAS.gravar("a", { itens: [{ id: "ingredientes", nome: "Ingredientes", emoji: "🥕", qtd: 10 }] });
  C.definirNivel("a", "casa", "cozinha", 1, 3);
  assert.deepEqual([4, 3, 3, 2].map((_, k) => C.porcoesPeloPlacar(3, (["excelente", "bom", "raspando", "mal"] as const)[k]!)), [4, 3, 3, 2]);
  assert.equal(C.porcoesPeloPlacar(1, "mal"), 0, "a receita de 1 porção queima toda");

  const r = C.comecarComCapricho("a", "a", "casa", "curry_caseiro", t0);
  assert.ok(r.ok);
  assert.equal(r.ok && r.partida.modo, "cozinha");
  assert.equal(qtd("ingredientes"), 6, "os 4 Ingredientes já foram para a panela");
  assert.equal(C.comecarComCapricho("a", "a", "casa", "refeicao_caseira", t0).ok, false, "um minigame por vez");
  PARTIDAS.apagar("a");
  assert.equal(C.servirPrato("a", "excelente")!.porcoes, 4, "Excelente: +1 porção");
  assert.equal(qtd("curry_caseiro"), 4);
  assert.equal(C.servirPrato("a", "bom"), null, "a panela já saiu do fogo");

  assert.ok(C.comecarComCapricho("a", "a", "casa", "refeicao_caseira", t0).ok);
  assert.deepEqual(C.pratosEsquecidos(t0 + 10_000), [], "o jogo ainda está valendo");
  const esquecidos = C.pratosEsquecidos(t0 + 10 * 60_000);
  assert.equal(esquecidos.length, 1);
  assert.ok(esquecidos[0]!.prato.queimou, "largou a refeição de 1 porção: queimou");
  assert.equal(PARTIDAS.pegar("a"), null);
  assert.equal(qtd("refeicao_caseira"), 0);
  assert.equal(qtd("ingredientes"), 4);
  assert.equal(C.comecarComCapricho("b", "a", "casa", "curry_caseiro", t0).ok, false, "quem não mora não cozinha");
});

test("prática na cozinha: pontos pela nota, níveis de cozinheiro dão segundos no capricho", async () => {
  const MO = await import("../src/sistemas/minigames/motor.ts");
  C.PRATICA.apagar("a");
  assert.equal(C.cozinheiroDe("a").nome, "Aprendiz");
  MOCHILAS.gravar("a", { itens: [{ id: "ingredientes", nome: "Ingredientes", emoji: "🥕", qtd: 40 }] });
  const cozinhar = (nota: "excelente" | "bom" | "raspando" | "mal") => {
    assert.ok(C.comecarComCapricho("a", "a", "casa", "refeicao_caseira", t0).ok);
    MO.PARTIDAS.apagar("a");
    return C.servirPrato("a", nota)!;
  };
  assert.equal(cozinhar("raspando").pratica.ganhou, 1);
  assert.equal(cozinhar("mal").pratica.ganhou, 0);
  let ultimo = cozinhar("excelente");
  for (let k = 0; k < 4; k++) ultimo = cozinhar("excelente");
  assert.equal(C.PRATICA.pegar("a")!.pontos, 16);
  assert.ok(ultimo.pratica.subiu, "passou de 15: subiu");
  assert.equal(ultimo.pratica.nivel.nome, D.NIVEIS_DE_COZINHEIRO[1]!.nome);
  assert.match(ultimo.frase, /Ajudante/);
  assert.equal(C.PRATICA.pegar("a")!.excelentes, 5);
  const r = C.comecarComCapricho("a", "a", "casa", "refeicao_caseira", t0);
  assert.ok(r.ok);
  assert.equal(r.ok && r.partida.segundos, MO.segundosPorRodada(3) + F.segundosDoEscritorio("a") + 1, "Ajudante: +1 s por etapa");
  MO.PARTIDAS.apagar("a");
  C.servirPrato("a", "bom");
});

test("cozinhar junto: quem pode, divisão das porções (+1), prática para os dois e ninguém em dois jogos", async () => {
  const MO = await import("../src/sistemas/minigames/motor.ts");
  const qtd = (u: string, id: string) => mochilaDe(u).itens.find((x) => x.id === id)?.qtd ?? 0;
  const m = M.moradiaDe("a", "casa")!;
  M.MORADIAS_.gravar("a:casa", { ...m, moradores: [...new Set([...m.moradores, "b"])] });
  MOCHILAS.gravar("a", { itens: [{ id: "ingredientes", nome: "Ingredientes", emoji: "🥕", qtd: 20 }] });
  MOCHILAS.gravar("b", { itens: [] });
  C.definirNivel("a", "casa", "cozinha", 1, 3);
  assert.deepEqual(C.divisaoJunto(3), { quemChamou: 2, quemAjudou: 2 }, "3 + 1 de ajuda");
  assert.deepEqual(C.divisaoJunto(0), { quemChamou: 0, quemAjudou: 0 }, "queimou: não ganha a de ajuda");
  assert.ok(C.parceirosPossiveis("a", "a", "casa", t0).includes("b"), "o morador pode");
  assert.ok(!C.parceirosPossiveis("a", "a", "casa", t0).includes("c"), "quem não mora não pode");
  assert.equal(C.comecarComCapricho("a", "a", "casa", "curry_caseiro", t0, "c").ok, false);

  const pb = C.PRATICA.pegar("b")?.pontos ?? 0;
  const r = C.comecarComCapricho("a", "a", "casa", "curry_caseiro", t0, "b");
  assert.ok(r.ok, r.ok ? "" : r.erro);
  assert.equal(qtd("a", "ingredientes"), 16, "quem chamou paga");
  assert.ok(C.cozinhandoAgora("b"), "quem ajuda está ocupado");
  assert.equal(C.comecarComCapricho("b", "a", "casa", "curry_caseiro", t0).ok, false, "quem ajuda não abre outra panela");
  assert.ok(!C.parceirosPossiveis("c", "a", "casa", t0).includes("b"));
  MO.PARTIDAS.apagar("a");
  const s = C.servirPrato("a", "excelente")!;
  assert.equal(s.porcoes + s.junto!.porcoes, 5, "3 porções + 1 do Excelente + 1 de ajuda");
  assert.equal(qtd("a", "curry_caseiro") >= 3, true);
  assert.equal(qtd("b", "curry_caseiro"), 2);
  assert.equal(C.PRATICA.pegar("b")!.pontos, pb + 3, "quem ajudou também pratica");
  assert.ok(!C.cozinhandoAgora("b"));
});

test("capricho na Activity: a panela espera a tela inicial, desfazer devolve os Ingredientes, e a ajuda é chamada lá", async () => {
  const MO = await import("../src/sistemas/minigames/motor.ts");
  const qtd = (u: string, id: string) => mochilaDe(u).itens.find((x) => x.id === id)?.qtd ?? 0;
  MOCHILAS.gravar("a", { itens: [{ id: "ingredientes", nome: "Ingredientes", emoji: "🥕", qtd: 20 }] });
  MOCHILAS.gravar("b", { itens: [] });
  // O Discord não abriu a Activity: tudo volta como estava.
  const r = C.comecarNaAtividade("a", "a", "casa", "curry_caseiro", t0);
  assert.ok(r.ok, r.ok ? "" : r.erro);
  assert.equal(MO.PARTIDAS.pegar("a")?.esperando, true, "a panela espera a tela inicial");
  assert.equal(qtd("a", "ingredientes"), 16);
  if (r.ok) r.desfazer();
  assert.equal(qtd("a", "ingredientes"), 20, "os Ingredientes voltam");
  assert.ok(!MO.PARTIDAS.pegar("a") && !C.COZINHANDO.pegar("a"));
  // Abriu: na tela inicial, chama alguém da sala.
  assert.ok(C.comecarNaAtividade("a", "a", "casa", "curry_caseiro", t0).ok);
  const antes = MO.PARTIDAS.pegar("a")!;
  assert.equal(C.chamarAjuda("a", "c", t0).ok, false, "quem não mora não ajuda");
  const ok = C.chamarAjuda("a", "b", t0);
  assert.ok(ok.ok, ok.ok ? "" : ok.erro);
  assert.equal(C.COZINHANDO.pegar("a")!.junto, "b");
  assert.ok(MO.PARTIDAS.pegar("a")!.segundos >= antes.segundos, "vale o melhor tempo dos dois");
  assert.equal(C.chamarAjuda("a", "b", t0).ok, false, "uma ajuda só");
  MO.PARTIDAS.apagar("a");
  C.servirPrato("a", "bom");
});

test("receitas novas: cada uma no nível certo, com cena na mesa e jogo", async () => {
  const K = await import("../src/sistemas/minigames/jogos-cozinha.ts");
  for (const id of ["tamagoyaki", "missoshiro", "gyudon", "legumes_salteados", "gyoza", "tempura"]) {
    const r = D.RECEITAS.find((x) => x.item === id);
    assert.ok(r, id);
    assert.ok(K.NA_RECEITA[id], `${id}: cena`);
    assert.ok(K.JOGOS_DA_COZINHA[K.idDoJogo(id)], `${id}: jogo`);
  }
  assert.ok(C.receitasDa(1).length >= 3, "o nível 1 já tem 3 receitas");
  assert.match(D.efeitoDoNivel("cozinha", 1), /Tamagoyaki/);
});

test("horta: uma vez por dia por moradia; colhe pelo nível", () => {
  MOCHILAS.gravar("a", { itens: [] });
  C.definirNivel("a", "casa", "horta", 1, 4);
  assert.ok(C.regar("a", "a", "casa", t0).ok);
  assert.equal(mochilaDe("a").itens.find((x) => x.id === "ingredientes")!.qtd, D.HORTA.ingredientes[3]);
  assert.equal(mochilaDe("a").itens.find((x) => x.id === "rosa")!.qtd, 1);
  assert.equal(C.regar("a", "a", "casa", t0 + HORA).ok, false, "já regada hoje");
  assert.ok(C.regar("a", "a", "casa", t0 + 24 * HORA).ok, "amanhã pode");
});

test("mansão: academia dá XP uma vez por dia e gasta o corpo; spa serve aos convidados", () => {
  assert.ok(M.comprar("a", "mansao", "tokyo", t0).ok);
  assert.equal(C.construir("a", "a", "casa", "academia", t0).ok, false, "academia é só na mansão");
  C.definirNivel("a", "mansao", "academia", 1, 2);
  C.definirNivel("a", "mansao", "spa", 1, 1);
  N.NECESSIDADES.gravar("a", { fome: 100, sede: 100, energia: 100, higiene: 100, em: t0 });
  const xp = progressoDe("a").xp;
  const r = C.treinar("a", "a", "mansao", t0);
  assert.ok(r.ok, r.ok ? "" : r.erro);
  assert.equal(progressoDe("a").xp, xp + D.ACADEMIA.xp[1]);
  assert.ok(N.energiaDe(N.necessidadesDe("a", t0)) < 100, "treinar cansa");
  assert.equal(C.treinar("a", "a", "mansao", t0 + HORA).ok, false, "uma vez por dia");
  assert.ok(M.convidar("a", "a", "mansao", "v").ok);
  N.NECESSIDADES.gravar("v", { fome: 100, sede: 100, energia: 20, higiene: 10, em: t0 });
  assert.ok(C.relaxar("v", "a", "mansao", t0).ok, "convidado usa o spa");
  assert.equal(N.energiaDe(N.necessidadesDe("v", t0)), 20 + D.SPA.energia[0]);
  assert.equal(C.dormir("v", "a", "mansao", t0).ok, false, "mas não dorme (só quem mora)");
  bate();
});

test("adega: bebidas ocupam a adega primeiro", () => {
  C.definirNivel("a", "mansao", "adega", 1, 1);
  const m = M.moradiaDe("a", "mansao")!;
  const cheio = { ...m, bau: [{ id: "onigiri", nome: "Onigiri", emoji: "🍙", qtd: F.espacoDoBau(m) }] };
  assert.equal(F.cabeNoBau(cheio, { id: "onigiri" }, 1), false, "comida não cabe");
  assert.ok(F.cabeNoBau(cheio, { id: "agua" }, D.ADEGA[0]), "bebida vai para a adega");
  assert.equal(F.cabeNoBau(cheio, { id: "agua" }, D.ADEGA[0] + 1), false);
});

test("efeitos: Sala (XP no canal), Escritório (segundos), Garagem (combustível), Heliponto (manutenção)", async () => {
  const V = await import("../src/sistemas/viagem.ts");
  M.gravarCanal("a", "casa", "canal-da-casa");
  M.gravarCanal("a", "mansao", "forum-da-mansao");
  assert.equal(F.fatorDeXpNoCanal("canal-da-casa", null), D.SALA[0]);
  assert.equal(F.fatorDeXpNoCanal("post-1", "forum-da-mansao"), D.SALA[0], "post do fórum da mansão");
  assert.equal(F.fatorDeXpNoCanal("outro", null), 0);
  assert.equal(F.segundosDoEscritorio("a"), D.ESCRITORIO[0], "escritório do apartamento");
  assert.equal(F.segundosDoEscritorio("c"), 0);
  C.definirNivel("a", "casa", "garagem", 1, 2);
  const normal = V.cotar("tokyo", "osaka", "carro_compacto");
  const minha = V.cotarPara("a", "tokyo", "osaka", "carro_compacto");
  assert.ok(normal.ok && minha.ok);
  if (normal.ok && minha.ok) assert.equal(minha.custo, Math.round(normal.custo * (1 - D.GARAGEM[1])));
  const deOsaka = V.cotarPara("a", "osaka", "tokyo", "carro_compacto");
  if (deOsaka.ok && normal.ok) assert.equal(deOsaka.custo, normal.custo, "a garagem fica em Tokyo");
  C.definirNivel("a", "mansao", "heliponto", 1, 1);
  assert.equal(V.manutencaoDe("a", V.MODELOS.helicoptero!), Math.round(V.MODELOS.helicoptero!.manutencao! * (1 - D.HELIPONTO[0])));
});

test("telas dos cômodos cabem no Discord (planta, cômodo, cozinha, post da mansão)", async () => {
  const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
  const T = await import("../src/sistemas/casa-telas.ts");
  assert.ok(C.construir("a", "a", "mansao", "quarto", t0 + 100 * HORA).ok);
  const m = M.moradiaDe("a", "mansao")!;
  const telas = [
    await T.telaPlanta("a", 0xffaacc, "a", "mansao"), await T.telaPlanta("a", 0xffaacc, "a", "apartamento", undefined, false),
    await T.telaComodo("a", 0xffaacc, "a", "casa", "cozinha"), await T.telaComodo("a", 0xffaacc, "a", "mansao", "quarto"),
    T.cartaoDoComodo(m, C.comodoDe(m, "spa")!),
    await T.telaReceita("a", 0xffaacc, "a", "casa", "curry_caseiro"), await T.telaReceita("a", 0xffaacc, "a", "casa", "nabe", undefined, false),
    await T.telaDoPratoPronto(0xffaacc, { dono: "a", tipo: "casa", item: "nabe", porcoes: 6, queimou: false, frase: "Ficou perfeito!", pratica: { ganhou: 3, nivel: C.cozinheiroDe("a"), subiu: false } }, "excelente", 3),
    await T.telaDoPratoPronto(0xffaacc, null, "mal", 0),
  ];
  for (const t of telas) assert.deepEqual(foraDosLimitesV2(medirV2(t.components)), []);
});

test("catálogo: todo cômodo tem efeito em cada nível; receitas são itens do catálogo; planta inicial existe", async () => {
  const { itemPorId } = await import("../src/data/itens.ts");
  for (const t of D.TIPOS_DE_COMODO) for (let n = 1; n <= 5; n++) assert.ok(D.efeitoDoNivel(t, n).length > 5, `${t} ${n}`);
  for (const r of D.RECEITAS) assert.ok(itemPorId(r.item)?.fome, r.item);
  for (const tipo of ["apartamento", "casa", "mansao"] as const) {
    assert.equal(D.PLANTAS[tipo].iniciais.length, 5);
    assert.equal(F.iptuDe({ tipo, comodos: F.comodosIniciais(tipo) } as never), MORADIAS[tipo].iptu, `${tipo}: IPTU inicial`);
  }
});
