// Minigames do trabalho: motor (rodadas, tempo, margem do atributo, placar, abandono) e os 16 jogos
// (todos desenham a tela, os formulários montam, e as respostas certas/erradas são julgadas certo).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const M = await import("../src/sistemas/minigames/motor.ts");
const JOGOS_MOD = await import("../src/sistemas/minigames/jogos.ts");
const { JOGOS, respostaDe, mesmoConjunto, normalizar, FOLGA_DO_FORNO_MS } = JOGOS_MOD;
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

test("toda empresa (as 16 e as lojas) tem jogo, e toda tela cabe nos limites do Discord", async () => {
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
  const pedido = Object.fromEntries(Object.entries(c.pedido as Record<string, string>).map(([k, v]) => [k, [v]]));
  assert.deepEqual(JOGOS.cafeteria!.julgar(c, { tipo: "menu", valores: pedido }, 0, ctx()), { fim: true, certo: true });
  assert.deepEqual(JOGOS.cafeteria!.julgar(c, { tipo: "menu", valores: { ...pedido, tamanho: ["Gigante"] } }, 0, ctx()), { fim: true, certo: false });

  const d = JOGOS.delegacia!.sortear(Math.random);
  assert.equal(new Set(d.suspeitos.map(String)).size, 4, "4 suspeitos diferentes");
  assert.deepEqual(JOGOS.delegacia!.julgar(d, botao(String(d.culpado)), 0, ctx()), { fim: true, certo: true });

  const p = JOGOS.padaria!.sortear(Math.random);
  const alvo = p.espera * 1000;
  assert.deepEqual(JOGOS.padaria!.julgar(p, botao("tirar"), alvo + FOLGA_DO_FORNO_MS - 1, ctx()), { fim: true, certo: true });
  assert.deepEqual(JOGOS.padaria!.julgar(p, botao("tirar"), alvo - FOLGA_DO_FORNO_MS - 1, ctx()), { fim: true, certo: false }, "cedo demais");
});

test("jogos das lojas: farmácia, vitrine, balança e bilheteria", () => {
  const { comprimidosDa } = JOGOS_MOD;
  assert.equal(comprimidosDa({ dose: 2, intervalo: 8, dias: 3 }), 18);
  const f = JOGOS.farmacia!.sortear(Math.random);
  assert.deepEqual(JOGOS.farmacia!.julgar(f, { tipo: "form", campos: { remedio: [f.remedio], total: String(comprimidosDa(f)) } }, 0, ctx()), { fim: true, certo: true });
  assert.deepEqual(JOGOS.farmacia!.julgar(f, { tipo: "form", campos: { remedio: [f.remedio], total: String(comprimidosDa(f) + 1) } }, 0, ctx()), { fim: true, certo: false });

  for (let n = 0; n < 50; n++) {
    const v = JOGOS.shopping!.sortear(Math.random);
    const cabem = v.aparelhos.filter((a: { preco: number }) => a.preco <= v.orcamento);
    assert.equal(cabem.length, 2, "dois cabem no orçamento, um não");
    const certo = v.aparelhos[v.certo];
    assert.ok(certo.preco <= v.orcamento && cabem.every((a: Record<string, number>) => a === certo || a[v.precisa] < certo[v.precisa]), "só um é o melhor");
  }

  const b = JOGOS.mercado!.sortear(Math.random);
  let d = b;
  for (const passo of [500, 500, 500, 100, 50, -50]) d = (JOGOS.mercado!.julgar(d, botao(String(passo)), 0, ctx()) as { dados: typeof b }).dados;
  assert.equal(d.peso, 1600);
  assert.deepEqual(JOGOS.mercado!.julgar({ ...d, alvo: 1600 }, botao("fechar"), 0, ctx()), { fim: true, certo: true });
  assert.deepEqual(JOGOS.mercado!.julgar({ ...d, alvo: 1650 }, botao("fechar"), 0, ctx()), { fim: true, certo: false });

  const e = JOGOS.estacao!.sortear(Math.random);
  assert.equal(new Set(e.trilhos.flat(2)).size, 16, "estações sem repetir");
  assert.ok(e.trilhos[e.linha][e.plataforma].includes(e.destino));
  const certa = { tipo: "menu" as const, valores: { linha: [String(e.linha)], plataforma: [String(e.plataforma)] } };
  assert.deepEqual(JOGOS.estacao!.julgar(e, certa, 0, ctx()), { fim: true, certo: true });
  assert.deepEqual(JOGOS.estacao!.julgar(e, { ...certa, valores: { ...certa.valores, plataforma: [String(1 - e.plataforma)] } }, 0, ctx()), { fim: true, certo: false });
});

test("📰 Revisão do jornal: o erro sempre muda a manchete; marcar só as erradas vale", () => {
  const { comErro } = JOGOS_MOD;
  for (let n = 0; n < 200; n++) {
    const f = "Festival de verão reúne milhares em Hanazono";
    const e = comErro(f, Math.random);
    assert.notEqual(e, f);
    assert.equal(e.length, f.length, "só troca letras de lugar");
  }
  const d = JOGOS.jornal!.sortear(Math.random);
  const erradas = d.linhas.flatMap((l: { erro: boolean }, n: number) => (l.erro ? [String(n)] : []));
  assert.ok(erradas.length >= 1 && erradas.length <= 3);
  assert.deepEqual(JOGOS.jornal!.julgar(d, { tipo: "form", campos: { erradas } }, 0, ctx()), { fim: true, certo: true });
  assert.deepEqual(JOGOS.jornal!.julgar(d, { tipo: "form", campos: { erradas: ["0", "1", "2", "3", "4"] } }, 0, ctx()), { fim: true, certo: false });
});

test("cozinha de casa: um jogo por receita, as 3 etapas julgadas e as telas nos limites", async () => {
  const K = await import("../src/sistemas/minigames/jogos-cozinha.ts");
  const { RECEITAS } = await import("../src/data/comodos.ts");
  assert.deepEqual(Object.keys(K.JOGOS_DA_COZINHA).sort(), RECEITAS.map((r) => K.idDoJogo(r.item)).sort());
  const jogo = K.JOGOS_DA_COZINHA[K.idDoJogo("curry_caseiro")]!;
  const pedidos = K.NA_RECEITA.curry_caseiro!;
  const r0 = (rodada: number, inicio = 0) => ({ rodada, inicio, prazo: inicio + 30_000, escolhas: {} });
  let d = jogo.sortear(Math.random);
  assert.equal(d.mesa.length, K.PRATINHOS);
  // 1. Cesta: um errado estraga; os certos enchem.
  const errado = d.mesa.findIndex((id: string) => !pedidos.includes(id));
  assert.deepEqual(jogo.julgar(d, botao(`p${errado}`), 0, r0(0)), { fim: true, certo: false });
  const certos = d.mesa.map((id: string, k: number) => (pedidos.includes(id) ? k : -1)).filter((k: number) => k >= 0);
  let v: any;
  for (const k of certos) { v = jogo.julgar(d, botao(`p${k}`), 0, r0(0)); if (!v.fim) d = v.dados; }
  assert.deepEqual(v, { fim: true, certo: true });
  // 2. Preparo: na ordem, mexer até o ponto (nem uma a mais), tampar.
  d = jogo.sortear(Math.random);
  assert.deepEqual(jogo.julgar(d, botao("o1"), 0, r0(1)), { fim: true, certo: false }, "fora da ordem");
  assert.deepEqual(jogo.julgar(d, botao("tampar"), 0, r0(1)), { fim: true, certo: false }, "tampar vazia");
  for (let k = 0; k < d.ordem.length; k++) d = (jogo.julgar(d, botao(`o${k}`), 0, r0(1)) as any).dados;
  for (let k = 0; k < d.precisa; k++) d = (jogo.julgar(d, botao("mexer"), 0, r0(1)) as any).dados;
  assert.deepEqual(jogo.julgar(d, botao("mexer"), 0, r0(1)), { fim: true, certo: false }, "mexeu demais");
  assert.deepEqual(jogo.julgar(d, botao("tampar"), 0, r0(1)), { fim: true, certo: true });
  // 3. Fogo: no ponto, com a folga do forno.
  const alvo = 1000 + d.espera * 1000;
  assert.deepEqual(jogo.julgar(d, botao("tirar"), alvo + FOLGA_DO_FORNO_MS - 1, r0(2, 1000)), { fim: true, certo: true });
  assert.deepEqual(jogo.julgar(d, botao("tirar"), alvo - FOLGA_DO_FORNO_MS - 1, r0(2, 1000)), { fim: true, certo: false });
  // As telas das 3 etapas cabem no Discord.
  ficha("cozinheira", 5);
  for (const rodada of [0, 1, 2]) {
    const p = { ...M.iniciarPartida("cozinheira", K.idDoJogo("nabe"), "cozinha")!, rodada };
    assert.deepEqual(foraDosLimitesV2(medirV2((await telaDoMinigame(p, 0xd9659f)).components)), [], `etapa ${rodada + 1}`);
  }
});
