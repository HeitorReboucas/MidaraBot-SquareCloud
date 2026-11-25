// Minigames do trabalho: motor (rodadas, tempo, margem do atributo, placar, abandono) e os 16 jogos
// (todos desenham a tela, os formulários montam, e as respostas certas/erradas são julgadas certo).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const M = await import("../src/sistemas/minigames/motor.ts");
const { JOGOS, respostaDe, mesmoConjunto, normalizar, FOLGA_DO_FORNO_MS } = await import("../src/sistemas/minigames/jogos.ts");
const { EMPRESAS } = await import("../src/data/empresas.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { telaDoMinigame } = await import("../src/sistemas/minigames/tela.ts");
const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");

const ficha = (u: string, mental: number) => FICHAS.gravar(u, {
  usuario: u, nome: u, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "hanazono", raca: "humano", idade: 20,
  atributos: { corpo: 3, destreza: 3, mental, social: 3 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0",
});
const ctx = (inicio = 0) => ({ rodada: 0, inicio, prazo: inicio + 30_000, escolhas: {} });
const botao = (valor: string) => ({ tipo: "botao" as const, valor });

test("todas as 16 empresas têm jogo, e toda tela cabe nos limites do Discord", async () => {
  assert.deepEqual(Object.keys(JOGOS).sort(), EMPRESAS.map((e) => e.id).sort());
  for (const e of EMPRESAS) {
    ficha(`t-${e.id}`, 5);
    const p = M.iniciarPartida(`t-${e.id}`, e.id, "turno")!;
    const tela = await telaDoMinigame(p, 0xd9659f);
    assert.deepEqual(foraDosLimitesV2(medirV2(tela.components)), [], e.id);
    const f = M.jogoDa(e.id)!.formulario?.(p.dados);
    if (f) assert.equal(f.toJSON().custom_id, "mgform");
  }
});

test("atributo-chave: mais tempo e margem de erro", () => {
  assert.equal(M.segundosPorRodada(1), 17);
  assert.equal(M.segundosPorRodada(7), 29);
  assert.deepEqual([5, 6, 8, 9].map(M.margemDeErro), [0, 1, 1, 2]);
});

test("placar: 3 Excelente, 2 Bom, 1 Raspando, 0 Mal; entrevista pede Bom", () => {
  assert.deepEqual([3, 2, 1, 0].map(M.nivelPelosAcertos), ["excelente", "bom", "raspando", "mal"]);
  assert.deepEqual([M.RESULTADOS.excelente.bonus, M.RESULTADOS.mal.bonus], [0.3, -0.2]);
  assert.ok(M.passouNaEntrevista("bom") && !M.passouNaEntrevista("raspando"));
});

test("motor: 3 rodadas, a margem dá outra chance, o tempo estourado conta como erro", () => {
  ficha("u", 6); // Mental 6: 27 s e 1 chance extra
  const t = 1_000_000;
  const p = M.iniciarPartida("u", "universidade", "turno", t)!;
  assert.equal(p.perdoes, 1);
  assert.equal(p.prazo, t + 27_000);
  const errada = { tipo: "form" as const, campos: { resposta: "nada disso" } };
  const r1 = M.responder("u", errada, t + 1000);
  assert.ok(r1.estado === "continua" && r1.partida.rodada === 0 && r1.partida.perdoes === 0, "errou com margem: mesma rodada");
  const r2 = M.responder("u", errada, t + 2000);
  assert.ok(r2.estado === "continua" && r2.partida.rodada === 1 && r2.partida.acertos === 0);
  const certa = (u: string) => {
    const d = M.PARTIDAS.pegar(u)!.dados as { p: number; opcoes: string[] };
    const respostas = d.opcoes.map((o) => ({ tipo: "form" as const, campos: { resposta: o } }));
    return respostas.find((r) => {
      const v = JOGOS.universidade!.julgar(d, r, 0, ctx());
      return v.fim && v.certo;
    })!;
  };
  const r3 = M.responder("u", certa("u"), t + 3000);
  assert.ok(r3.estado === "continua" && r3.partida.acertos === 1);
  const atrasada = M.responder("u", certa("u"), t + 3000 + 28_000);
  assert.ok(atrasada.estado === "fim" && atrasada.nivel === "raspando", "a resposta certa, mas fora do tempo, não vale");
  assert.equal(M.PARTIDAS.pegar("u"), null);
});

test("abandono: a partida parada some na rotina", () => {
  ficha("v", 3);
  const p = M.iniciarPartida("v", "konbini", "entrevista", 0)!;
  assert.deepEqual(M.abandonadas(p.prazo), [], "dentro da tolerância, continua");
  assert.equal(M.abandonadas(p.prazo + M.TOLERANCIA_MS + 1).length, 1);
  assert.equal(M.PARTIDAS.pegar("v"), null);
});

test("ajudas: conjuntos, nomes e respostas", () => {
  assert.ok(mesmoConjunto(["a", "b"], ["b", "a"]) && !mesmoConjunto(["a"], ["a", "b"]));
  assert.equal(normalizar("  Itô   HIROSHI "), "ito hiroshi");
  assert.deepEqual(respostaDe({ tipo: "menu", valores: { s: ["x", "y"] } }, "s"), ["x", "y"]);
  assert.deepEqual(respostaDe({ tipo: "form", campos: { nome: "z" } }, "nome"), ["z"]);
});

test("jogos de sequência: konbini, chá, livraria e sushi", () => {
  const k = JOGOS.konbini!.sortear(Math.random);
  let v = JOGOS.konbini!.julgar(k, botao("pronto"), 0, ctx());
  for (const n of k.ordem) {
    assert.equal(v.fim, false);
    v = JOGOS.konbini!.julgar((v as { dados: unknown }).dados, botao(String(n)), 0, ctx());
  }
  assert.deepEqual(v, { fim: true, certo: true });
  const s = JOGOS.sushi!.sortear(Math.random);
  assert.deepEqual(JOGOS.sushi!.julgar(s, botao(String((s.seq[0] + 1) % 4)), 0, ctx()), { fim: true, certo: false });
  const c = JOGOS.casa_de_cha!.sortear(Math.random);
  assert.equal(c.passos.length, 4);
  assert.ok(c.passos.every((x: number, n: number) => n === 0 || x > c.passos[n - 1]), "os passos ficam na ordem da cerimônia");
});

test("jogos de resposta: banco, escola, hotel, academia, cafeteria, delegacia, padaria", () => {
  const b = JOGOS.banco!.sortear(Math.random);
  const troco = b.pago - b.itens.reduce((s: number, [, v]: [string, number]) => s + v, 0);
  assert.ok(troco > 0);
  assert.deepEqual(JOGOS.banco!.julgar(b, { tipo: "form", campos: { troco: `M¥ ${troco.toLocaleString("pt-BR")}` } }, 0, ctx()), { fim: true, certo: true });

  const e = JOGOS.escola!.sortear(Math.random);
  const certas = e.contas.flatMap((c: { certa: boolean }, n: number) => (c.certa ? [String(n)] : []));
  assert.ok(certas.length >= 1 && certas.length < 5);
  assert.deepEqual(JOGOS.escola!.julgar(e, { tipo: "form", campos: { certas } }, 0, ctx()), { fim: true, certo: true });

  const h = JOGOS.hotel!.sortear(Math.random);
  const [nome, quarto] = h.reservas[h.hospede];
  assert.deepEqual(JOGOS.hotel!.julgar(h, { tipo: "form", campos: { nome: nome.toUpperCase(), quarto: [quarto] } }, 0, ctx()), { fim: true, certo: true });
  const [sobrenome, primeiro] = nome.split(" ");
  assert.deepEqual(JOGOS.hotel!.julgar(h, { tipo: "form", campos: { nome: `${primeiro} ${sobrenome}`, quarto: [quarto] } }, 0, ctx()), { fim: true, certo: false }, "nome na ordem errada");

  const a = JOGOS.academia!.sortear(Math.random);
  assert.deepEqual(JOGOS.academia!.julgar(a, { tipo: "menu", valores: { s: a.certos } }, 0, ctx()), { fim: true, certo: true });
  assert.deepEqual(JOGOS.academia!.julgar(a, { tipo: "menu", valores: { s: a.opcoes } }, 0, ctx()), { fim: true, certo: false });

  const c = JOGOS.cafeteria!.sortear(Math.random);
  assert.deepEqual(JOGOS.cafeteria!.julgar(c, { tipo: "menu", valores: { base: [c.base], calda: [c.calda], tamanho: [c.tamanho] } }, 0, ctx()), { fim: true, certo: true });

  const d = JOGOS.delegacia!.sortear(Math.random);
  assert.equal(new Set(d.suspeitos.map(String)).size, 4, "4 suspeitos diferentes");
  assert.deepEqual(JOGOS.delegacia!.julgar(d, botao(String(d.culpado)), 0, ctx()), { fim: true, certo: true });

  const p = JOGOS.padaria!.sortear(Math.random);
  const alvo = p.espera * 1000;
  assert.deepEqual(JOGOS.padaria!.julgar(p, botao("tirar"), alvo + FOLGA_DO_FORNO_MS - 1, ctx()), { fim: true, certo: true });
  assert.deepEqual(JOGOS.padaria!.julgar(p, botao("tirar"), alvo - FOLGA_DO_FORNO_MS - 1, ctx()), { fim: true, certo: false }, "cedo demais");
});
