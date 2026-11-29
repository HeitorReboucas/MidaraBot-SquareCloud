// Lazer: cada lugar existe e a diversão tem jogo; entrar paga para a reserva e aplica o efeito pelo tipo; uma vez por dia;
// precisa estar na cidade; 20+ na noite; em dupla dobra e conta como encontro; a diversão dá XP pelo placar.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const L = await import("../src/sistemas/lazer.ts");
const { CIDADES } = await import("../src/data/cidades.ts");
const { jogoDa } = await import("../src/sistemas/minigames/motor.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { LOCAIS } = await import("../src/sistemas/viagem.ts");
const { NECESSIDADES, necessidadesDe, bonusDeXp } = await import("../src/sistemas/necessidades.ts");
const { afinidadeEntre } = await import("../src/sistemas/afinidade.ts");
const { progressoDe } = await import("../src/sistemas/progresso.ts");

const ficha = (u: string, idade = 25) => FICHAS.gravar(u, {
  usuario: u, nome: u.toUpperCase(), origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "sapporo", raca: "humano", idade,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0",
});
const t0 = Date.UTC(2026, 10, 27, 15);
E.ligarEconomia();
for (const u of ["a", "b", "jovem"]) { ficha(u, u === "jovem" ? 18 : 25); E.creditarPersonagem(u); E.mover("mibank", `banco:${u}`, 5_000, "admin", "teste"); }
const bate = () => assert.equal(E.auditoria().diferenca, 0);

test("todo lugar de lazer existe numa cidade e toda diversão tem minigame", () => {
  for (const [chave, l] of Object.entries(L.LAZERES)) {
    const [c, slug] = chave.split("_") as [string, string];
    assert.ok(CIDADES.find((x) => x.chave === c)?.lugares.some((x) => x.slug === slug), `${chave} não é um lugar`);
    if (l.tipo === "diversao") assert.ok(jogoDa(chave), `${chave} sem jogo`);
  }
});

test("relaxar: paga ao caixa do lugar (70%) e à reserva, recupera energia e higiene, uma vez por dia, só na cidade", () => {
  LOCAIS.gravar("a", { cidade: "tokyo" });
  assert.match((L.entrar("a", "sapporo_onsen-jōzankei", undefined, t0) as { erro: string }).erro, /cidade/);
  LOCAIS.gravar("a", { cidade: "sapporo" });
  NECESSIDADES.gravar("a", { fome: 100, sede: 100, energia: 10, higiene: 10, em: t0 });
  const reserva = E.saldoDe("mibank"), caixa = E.saldoDe("empresa:onsen");
  assert.ok(L.entrar("a", "sapporo_onsen-jōzankei", undefined, t0).ok);
  const preco = L.LAZERES["sapporo_onsen-jōzankei"]!.preco, parte = Math.round(preco * 0.7);
  assert.equal(E.saldoDe("empresa:onsen"), caixa + parte, "70% para o caixa do onsen");
  assert.equal(E.saldoDe("mibank"), reserva + preco - parte, "o resto para a reserva");
  const n = necessidadesDe("a", t0);
  assert.equal(n.energia, 60);
  assert.equal(n.higiene, 70);
  assert.match((L.entrar("a", "sapporo_onsen-jōzankei", undefined, t0 + 1000) as { erro: string }).erro, /hoje/);
  bate();
});

test("noite: só 20+, dá XP por horas; em dupla é convite que o outro aceita, dobra, e só vira encontro com a troca de RP", async () => {
  for (const u of ["a", "b", "jovem"]) LOCAIS.gravar(u, { cidade: "tokyo" });
  assert.match((L.entrar("jovem", "tokyo_bar-midnight-rose", undefined, t0) as { erro: string }).erro, /20/);
  const R = await import("../src/sistemas/relacionamentos.ts");
  const antes = afinidadeEntre("a", "b");
  assert.ok(L.convidarDupla("a", "b", "tokyo_cinema-starlight", t0).ok);
  assert.equal(L.responderDupla("a", "a", "tokyo_cinema-starlight", true, "canal-cine", t0).ok, false, "só quem foi convidado aceita");
  assert.ok(L.responderDupla("a", "b", "tokyo_cinema-starlight", true, "canal-cine", t0 + 500).ok);
  assert.equal(bonusDeXp("a", t0 + 1000), 20, "10% em dobro");
  assert.equal(bonusDeXp("b", t0 + 1000), 20);
  assert.equal(afinidadeEntre("a", "b"), antes, "aceitar ainda não é encontro");
  for (const [k, u] of ["a", "b", "a", "b"].entries()) R.rpNoCanal(u, "canal-cine", t0 + 2000 + k * 1000);
  assert.ok(afinidadeEntre("a", "b") > antes, "trocaram RP no lugar: conta como encontro");
  bate();
});

test("diversão: o placar dá XP (o dobro em dupla, para os dois)", () => {
  for (const u of ["a", "b"]) LOCAIS.gravar(u, { cidade: "osaka" });
  assert.ok(L.convidarDupla("a", "b", "osaka_boliche-strike", t0).ok);
  const r = L.responderDupla("a", "b", "osaka_boliche-strike", true, "canal-bol", t0);
  assert.ok(r.ok && r.jogo, "abre o jogo da dupla");
  assert.equal(L.duplaDaDiversao("a"), "b", "a partida coop fica no nome de quem convidou");
  const [xa, xb] = [progressoDe("a").xp, progressoDe("b").xp];
  L.premioDaDiversao("a", "excelente");
  assert.equal(progressoDe("a").xp, xa + 2 * L.XP_DA_DIVERSAO.excelente);
  assert.equal(progressoDe("b").xp, xb + 2 * L.XP_DA_DIVERSAO.excelente);
  bate();
});

test("dupla com encontro já marcado em outro lugar: não troca e diz onde a troca de RP conta", async () => {
  const R = await import("../src/sistemas/relacionamentos.ts");
  const t = t0 + 3 * 24 * 60 * 60 * 1000;
  for (const u of ["a", "b"]) LOCAIS.gravar(u, { cidade: "tokyo" });
  R.marcarEncontro("a", "b", "canal-aquario", "Aquário", t);
  assert.ok(L.convidarDupla("a", "b", "tokyo_karaokê-utahime", t).ok);
  const r = L.responderDupla("a", "b", "tokyo_karaokê-utahime", true, "canal-karaoke", t + 100);
  assert.ok(r.ok);
  assert.match(r.ok ? r.frase : "", /Aquário/);
  assert.equal(R.ENCONTROS.pegar(["a", "b"].sort().join(":"))!.canal, "canal-aquario");
  assert.equal(L.responderDupla("a", "b", "tokyo_karaokê-utahime", true, "canal-karaoke", t + 200).ok, false, "convite usado não vale de novo");
});

test("convite em dupla: um aberto por vez; o texto público do fim não expõe o motivo e não pisa no 'aceitou'", () => {
  const t = t0 + 5 * 24 * 60 * 60 * 1000;
  for (const u of ["a", "b"]) LOCAIS.gravar(u, { cidade: "tokyo" });
  assert.ok(L.convidarDupla("a", "b", "tokyo_bar-midnight-rose", t).ok);
  assert.equal(L.convidarDupla("a", "b", "tokyo_bar-midnight-rose", t + 1000).ok, false, "sem convite repetido (cada um mencionava a pessoa)");
  assert.ok(L.convidarDupla("a", "b", "tokyo_bar-midnight-rose", t + L.CONVITE_VALE_MS + 1).ok, "vencido, pode convidar de novo");
  const ok = { ok: true as const, frase: "x" };
  assert.match(L.fimDoConvite(ok, false, true, "B", "A")!, /aceitou/);
  assert.equal(L.fimDoConvite({ ok: false, erro: L.CONVITE_ACABOU }, false, true, "B", "A"), null, "2º clique rápido não mexe");
  assert.match(L.fimDoConvite({ ok: false, erro: L.CONVITE_ACABOU }, true, true, "B", "A")!, /expirado/);
  assert.equal(L.fimDoConvite({ ok: false, erro: "Sem dinheiro: a entrada custa M¥ 1.000" }, false, true, "B", "A"), "Convite encerrado.", "o motivo fica no privado");
});

test("diversão: uma partida aberta não é apagada por outra entrada", () => {
  const t = t0 + 6 * 24 * 60 * 60 * 1000;
  for (const u of ["a"]) LOCAIS.gravar(u, { cidade: "osaka" });
  assert.ok(L.entrar("a", "osaka_fliperama-game-center", undefined, t).ok);
  assert.match((L.entrar("a", "osaka_boliche-strike", undefined, t + 1000) as { erro: string }).erro, /jogo de diversão aberto/);
  L.premioDaDiversao("a", "bom");
  assert.ok(L.entrar("a", "osaka_boliche-strike", undefined, t + 2000).ok, "terminou: pode outra");
});

test("todo lugar de lazer é uma empresa (emprego e caixa), com jogo de turno próprio", async () => {
  const { empresaDoCanal } = await import("../src/data/empresas.ts");
  await import("../src/sistemas/minigames/jogos-entretenimento.ts");
  for (const chave of Object.keys(L.LAZERES)) {
    const e = empresaDoCanal(chave);
    assert.ok(e, `${chave} não é empresa`);
    assert.ok(jogoDa(e.id), `${e.id} sem jogo de turno`);
    assert.notEqual(jogoDa(e.id), jogoDa(chave), `${e.id}: o jogo do turno não é o de quem visita`);
  }
});

test("opcional da noite: só depois de entrar, uma vez por dia, e o placar soma ao +% de XP", async () => {
  const M = await import("../src/sistemas/minigames/motor.ts");
  ficha("noite", 25); E.creditarPersonagem("noite"); E.mover("mibank", "banco:noite", 5_000, "admin", "teste");
  LOCAIS.gravar("noite", { cidade: "tokyo" });
  NECESSIDADES.gravar("noite", { fome: 100, sede: 100, energia: 100, higiene: 100, em: t0 });
  const bar = "tokyo_bar-midnight-rose";
  assert.match(L.podeJogarOpcional("noite", bar, t0)!, /entrada/, "sem entrada, sem jogo");
  assert.match(L.podeJogarOpcional("noite", "tokyo_cinema-starlight", t0)!, /opcional/, "o cinema não tem opcional");
  assert.ok(L.entrar("noite", bar, undefined, t0).ok);
  const antes = necessidadesDe("noite", t0).buffXp!.valor;
  const p = L.comecarOpcional("noite", bar, t0);
  assert.ok(!("erro" in p) && p.empresa === `${bar}:drinque`);
  assert.match(L.podeJogarOpcional("noite", bar, t0 + 1000)!, /aberto|hoje/);
  M.PARTIDAS.apagar("noite");
  const premio = L.premioDaDiversao("noite", "excelente", t0 + 2000);
  assert.equal(necessidadesDe("noite", t0 + 2000).buffXp!.valor, antes + L.BONUS_DO_OPCIONAL.excelente);
  assert.equal(premio.xp, 0, "o opcional não dá XP direto");
  assert.match(L.podeJogarOpcional("noite", bar, t0 + 3000)!, /hoje/, "uma vez por dia");
  bate();
});
