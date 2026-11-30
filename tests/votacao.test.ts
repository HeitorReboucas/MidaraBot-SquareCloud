// 🗳️ Votações (src/sistemas/votacao.ts): opções lidas do texto, booster vota com peso 2, trocar e tirar o voto, apuração e
// vencedora, e a tela em imagem desenha (aberta e encerrada).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const { lerOpcoes, novaVotacao, votar, apurar, encerrada, PESO_DO_BOOSTER, OPCOES_DA_VOTACAO } = await import("../src/sistemas/votacao.ts");

const base = (agora = 1_000) => novaVotacao({ pergunta: "Qual o próximo evento?", opcoes: ["Festival", "Praia", "Karaokê"], horas: 24, criadaPor: "eq", canal: "c" }, agora);

test("lerOpcoes: separa por ; | e quebra de linha, recusa poucas, muitas, longas e repetidas", () => {
  assert.deepEqual(lerOpcoes(" Sim ;Não|  Talvez  ").ok && (lerOpcoes(" Sim ;Não|  Talvez  ") as { opcoes: string[] }).opcoes, ["Sim", "Não", "Talvez"]);
  assert.equal(lerOpcoes("Só uma").ok, false);
  assert.equal(lerOpcoes(Array.from({ length: OPCOES_DA_VOTACAO.max + 1 }, (_, i) => `o${i}`).join(";")).ok, false);
  assert.equal(lerOpcoes(`a;${"x".repeat(OPCOES_DA_VOTACAO.tamanho + 1)}`).ok, false);
  assert.equal(lerOpcoes("Sim; sim").ok, false);
});

test("booster vota com peso 2; clicar em outra troca, na mesma tira", () => {
  let v = base();
  const a = votar(v, "ana", 0, false, 2_000);
  assert.ok(a.ok && a.acao === "votou" && a.peso === 1);
  v = (a as { votacao: typeof v }).votacao;
  const b = votar(v, "bia", 1, true, 2_000);
  assert.ok(b.ok && b.peso === PESO_DO_BOOSTER);
  v = (b as { votacao: typeof v }).votacao;
  let r = apurar(v);
  assert.equal(r.total, 1 + PESO_DO_BOOSTER);
  assert.equal(r.pessoas, 2);
  assert.equal(r.boosters, 1);
  assert.deepEqual(r.vencedoras, [1]);
  // Ana troca para a mesma da Bia.
  const c = votar(v, "ana", 1, false, 3_000);
  assert.ok(c.ok && c.acao === "trocou");
  v = (c as { votacao: typeof v }).votacao;
  r = apurar(v);
  assert.equal(r.opcoes[0]!.votos, 0);
  assert.equal(r.opcoes[1]!.votos, 1 + PESO_DO_BOOSTER);
  assert.equal(r.opcoes[1]!.fracao, 1);
  // Bia clica de novo na mesma: tira.
  const d = votar(v, "bia", 1, true, 4_000);
  assert.ok(d.ok && d.acao === "tirou");
  v = (d as { votacao: typeof v }).votacao;
  assert.equal(apurar(v).total, 1);
  // Opção que não existe.
  assert.equal(votar(v, "caio", 9, false, 4_000).ok, false);
});

test("empate tem duas vencedoras; sem voto, nenhuma; encerrada ou vencida não aceita voto", () => {
  let v = base();
  v = (votar(v, "a", 0, false, 2_000) as { votacao: typeof v }).votacao;
  v = (votar(v, "b", 2, false, 2_000) as { votacao: typeof v }).votacao;
  assert.deepEqual(apurar(v).vencedoras, [0, 2]);
  assert.deepEqual(apurar(base()).vencedoras, []);
  assert.equal(votar(encerrada(v, "eq"), "c", 1, false, 2_000).ok, false);
  assert.equal(votar(v, "c", 1, false, v.fimEm).ok, false);
});

test("a tela da votação desenha aberta e encerrada", async () => {
  const { desenharVotacao } = await import("../src/ui/votacao-imagem.ts");
  const dados = {
    pergunta: "Qual evento vocês querem no fim de semana?", numero: "AB12", aberta: true, quando: "Encerra em 01/12 às 18:00 (Brasília)",
    pessoas: 3, boosters: 1, total: 4, peso: 2,
    opcoes: [
      { numero: "1️⃣", texto: "Festival", votos: 3, pessoas: 2, boosters: 1, fracao: 0.75, vencedora: false },
      { numero: "2️⃣", texto: "Praia", votos: 1, pessoas: 1, boosters: 0, fracao: 0.25, vencedora: false },
    ],
  };
  for (const d of [dados, { ...dados, aberta: false, opcoes: dados.opcoes.map((o, i) => ({ ...o, vencedora: i === 0 })) }]) {
    const buf = await desenharVotacao(d);
    assert.ok(buf.length > 1000);
  }
});
