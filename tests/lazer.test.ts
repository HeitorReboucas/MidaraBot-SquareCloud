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

test("relaxar: paga para a reserva, recupera energia e higiene, uma vez por dia, só na cidade", () => {
  LOCAIS.gravar("a", { cidade: "tokyo" });
  assert.match((L.entrar("a", "sapporo_onsen-jōzankei", undefined, t0) as { erro: string }).erro, /cidade/);
  LOCAIS.gravar("a", { cidade: "sapporo" });
  NECESSIDADES.gravar("a", { fome: 100, sede: 100, energia: 10, higiene: 10, em: t0 });
  const reserva = E.saldoDe("mibank");
  assert.ok(L.entrar("a", "sapporo_onsen-jōzankei", undefined, t0).ok);
  assert.equal(E.saldoDe("mibank"), reserva + L.LAZERES["sapporo_onsen-jōzankei"]!.preco);
  const n = necessidadesDe("a", t0);
  assert.equal(n.energia, 60);
  assert.equal(n.higiene, 70);
  assert.match((L.entrar("a", "sapporo_onsen-jōzankei", undefined, t0 + 1000) as { erro: string }).erro, /hoje/);
  bate();
});

test("noite: só 20+, dá XP por horas; em dupla dobra e conta como encontro", () => {
  for (const u of ["a", "b", "jovem"]) LOCAIS.gravar(u, { cidade: "tokyo" });
  assert.match((L.entrar("jovem", "tokyo_bar-midnight-rose", undefined, t0) as { erro: string }).erro, /20/);
  const antes = afinidadeEntre("a", "b");
  assert.ok(L.entrar("a", "tokyo_cinema-starlight", "b", t0).ok);
  assert.equal(bonusDeXp("a", t0 + 1000), 20, "10% em dobro");
  assert.equal(bonusDeXp("b", t0 + 1000), 20);
  assert.ok(afinidadeEntre("a", "b") > antes, "conta como encontro");
  bate();
});

test("diversão: o placar dá XP (o dobro em dupla, para os dois)", () => {
  for (const u of ["a", "b"]) LOCAIS.gravar(u, { cidade: "osaka" });
  const r = L.entrar("a", "osaka_boliche-strike", "b", t0);
  assert.ok(r.ok && r.jogo);
  const [xa, xb] = [progressoDe("a").xp, progressoDe("b").xp];
  L.premioDaDiversao("a", "excelente");
  assert.equal(progressoDe("a").xp, xa + 2 * L.XP_DA_DIVERSAO.excelente);
  assert.equal(progressoDe("b").xp, xb + 2 * L.XP_DA_DIVERSAO.excelente);
  bate();
});
