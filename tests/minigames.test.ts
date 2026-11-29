// Minigames do trabalho: motor (rodadas, tempo, margem do atributo, placar, abandono) e os 16 jogos
// (todos desenham a tela, os formulários montam, e as respostas certas/erradas são julgadas certo).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const M = await import("../src/sistemas/minigames/motor.ts");
const JOGOS_MOD = await import("../src/sistemas/minigames/jogos.ts");
const { JOGOS, respostaDe, mesmoConjunto, normalizar, FOLGA_DO_FORNO_MS } = JOGOS_MOD;
const { JOGOS_DE_ATENDIMENTO } = await import("../src/sistemas/minigames/jogos-atendimento.ts");
const { JOGOS_DE_ENTRETENIMENTO } = await import("../src/sistemas/minigames/jogos-entretenimento.ts");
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
  assert.deepEqual(Object.keys({ ...JOGOS, ...JOGOS_DE_ATENDIMENTO, ...JOGOS_DE_ENTRETENIMENTO }).sort(), EMPRESAS.map((e) => e.id).sort());
  assert.equal(Object.keys(JOGOS).filter((k) => k in JOGOS_DE_ATENDIMENTO || k in JOGOS_DE_ENTRETENIMENTO).length, 0, "nenhum jogo em dois lugares");
  for (const e of EMPRESAS) {
    ficha(`t-${e.id}`, 5);
    for (const dificuldade of e.id in JOGOS_DE_ATENDIMENTO || e.id in JOGOS_DE_ENTRETENIMENTO ? [0, 1, 2] : [0]) {
      const p = M.iniciarPartida(`t-${e.id}`, e.id, "turno", Date.now(), Math.random, 0, dificuldade)!;
      const tela = await telaDoMinigame(p, 0xd9659f);
      assert.deepEqual(foraDosLimitesV2(medirV2(tela.components)), [], `${e.id} (dificuldade ${dificuldade})`);
    }
    const p = M.iniciarPartida(`t-${e.id}`, e.id, "turno")!;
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

test("jogos de sequência: sushi", () => {
  const s = JOGOS.sushi!.sortear(Math.random);
  assert.deepEqual(JOGOS.sushi!.julgar(s, botao(String((s.seq[0] + 1) % 4)), 0, ctx()), { fim: true, certo: false });
});

test("jogos de resposta: banco, escola, hotel, academia, delegacia, padaria", () => {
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

test("cozinha de casa: um jogo por receita, as 6 etapas julgadas (com o motivo) e as telas nos limites", async () => {
  const K = await import("../src/sistemas/minigames/jogos-cozinha.ts");
  const { RECEITAS } = await import("../src/data/comodos.ts");
  assert.deepEqual(Object.keys(K.JOGOS_DA_COZINHA).sort(), RECEITAS.map((r) => K.idDoJogo(r.item)).sort());
  const jogo = K.JOGOS_DA_COZINHA[K.idDoJogo("marmita_caseira")]!;
  const pedidos = K.NA_RECEITA.marmita_caseira!.ingredientes;
  const r0 = (rodada: number, inicio = 0) => ({ rodada, inicio, prazo: inicio + 30_000, escolhas: {} });
  const com = (...etapas: string[]) => ({ ...jogo.sortear(Math.random), etapas });
  const andar = (d: any, valor: string, ctx = r0(0), agora = 0) => { const v: any = jogo.julgar(d, botao(valor), agora, ctx); return v.fim ? v : v.dados; };
  /** Errou, com um motivo escrito. */
  const errou = (v: any, msg: string) => { assert.equal(v.fim, true, msg); assert.equal(v.certo, false, msg); assert.ok(v.motivo?.length > 5, `${msg}: tem motivo`); };
  const certo = (v: any, msg = "") => assert.deepEqual(v, { fim: true, certo: true }, msg);
  let v: any;

  // As etapas valem a partida toda: o sorteio da próxima rodada mantém as 3.
  const primeira = jogo.sortear(Math.random);
  assert.deepEqual(jogo.sortear(Math.random, primeira).etapas, primeira.etapas);
  assert.ok(typeof jogo.instrucao === "function" && jogo.instrucao(primeira, { ...r0(0), resultados: [] }).length > 10);

  // 🧺 Cesta: um errado estraga (e diz qual); os certos enchem.
  let d: any = com("cesta");
  assert.equal(d.mesa.length, K.PRATINHOS);
  const errado = d.mesa.findIndex((id: string) => !pedidos.includes(id));
  v = andar(d, `p${errado}`); errou(v, "cesta errada");
  assert.match(v.motivo, new RegExp(K.INGREDIENTES_DA_MESA[d.mesa[errado]]!.nome, "i"));
  for (const k of d.mesa.map((id: string, k: number) => (pedidos.includes(id) ? k : -1)).filter((k: number) => k >= 0)) { v = andar(d, `p${k}`); if (!v.fim) d = v; }
  certo(v);

  // 🔪 Cortar: pedaços certos e Pronto; um corte a mais ou Pronto cedo estraga.
  d = com("cortar");
  assert.ok(d.cortes.length >= 1);
  errou(andar(d, "pronto"), "pronto sem cortar");
  for (let c = 0; c < d.cortes.length; c++) {
    for (let k = 0; k < d.cortes[c].pedacos - 1; k++) d = andar(d, "cortar");
    if (c === 0) errou(andar(d, "cortar"), "corte a mais");
    v = andar(d, "pronto"); if (!v.fim) d = v;
  }
  certo(v);

  // 🥄 Panela: na ordem, mexer até o ponto (nem uma a mais), tampar.
  d = com("cesta", "panela");
  const c1 = r0(1);
  errou(andar(d, "o1", c1), "fora da ordem");
  errou(andar(d, "tampar", c1), "tampar vazia");
  for (let k = 0; k < d.ordem.length; k++) d = andar(d, `o${k}`, c1);
  for (let k = 0; k < d.precisa; k++) d = andar(d, "mexer", c1);
  errou(andar(d, "mexer", c1), "mexeu demais");
  certo(andar(d, "tampar", c1));

  // 🧂 Temperar: as pitadas certas; pote errado ou uma a mais estraga.
  d = com("cesta", "temperar");
  errou(andar(d, `t${d.pede.findIndex((x: number) => x === 0)}`, c1), "pote que a receita não leva");
  errou(andar(d, "provar", c1), "provar sem tempero");
  d.pede.forEach((x: number, k: number) => { for (let j = 0; j < x; j++) d = andar(d, `t${k}`, c1); });
  errou(andar(d, `t${d.pede.findIndex((x: number) => x > 0)}`, c1), "uma pitada a mais");
  certo(andar(d, "provar", c1));

  // 🔥 Fogo: no ponto, com a folga do forno; cedo é cru, tarde passou.
  d = com("cesta", "panela", "fogo");
  const c2 = r0(2, 1000);
  const alvo = 1000 + d.espera * 1000;
  certo(andar(d, "tirar", c2, alvo + FOLGA_DO_FORNO_MS - 1));
  v = andar(d, "tirar", c2, alvo - FOLGA_DO_FORNO_MS - 1); errou(v, "cedo"); assert.match(v.motivo, /cru/);
  v = andar(d, "tirar", c2, alvo + FOLGA_DO_FORNO_MS + 1); errou(v, "tarde"); assert.match(v.motivo, /ponto/);

  // 🍳 Frigideira: virar na hora, depois tirar na hora.
  d = com("cesta", "panela", "frigideira");
  errou(andar(d, "virar", c2, 1000), "virou cru");
  const virou = 1000 + d.virar * 1000;
  d = andar(d, "virar", c2, virou);
  assert.equal(d.virouEm, virou);
  certo(andar(d, "sair", c2, virou + d.tirar * 1000 + 500));
  errou(andar(d, "sair", c2, virou + d.tirar * 1000 + FOLGA_DO_FORNO_MS + 1), "tirou tarde");

  // O motor usa o motivo no recado, guarda o resultado de cada rodada e mantém as etapas.
  ficha("cozinheira", 5);
  const p0 = M.iniciarPartida("cozinheira", K.idDoJogo("marmita_caseira"), "cozinha", 0)!;
  M.PARTIDAS.gravar("cozinheira", { ...p0, perdoes: 0, dados: { ...(p0.dados as object), etapas: ["cesta", "cesta", "cesta"] } });
  const errado2 = (M.PARTIDAS.pegar("cozinheira")!.dados as any).mesa.findIndex((id: string) => !pedidos.includes(id));
  const a: any = M.responder("cozinheira", botao(`p${errado2}`), 10);
  assert.equal(a.estado, "continua");
  assert.match(a.recado, /não vai nessa receita/);
  assert.deepEqual(a.partida.resultados, [false]);
  assert.deepEqual((a.partida.dados as any).etapas, ["cesta", "cesta", "cesta"], "a próxima rodada mantém as etapas");

  // As telas de toda etapa (as do relógio em GIF) cabem no Discord.
  for (const e of ["cesta", "cortar", "panela", "temperar", "fogo", "frigideira"]) {
    const p = M.iniciarPartida("cozinheira", K.idDoJogo("marmita_caseira"), "cozinha")!;
    const tela = await telaDoMinigame({ ...p, rodada: 1, resultados: [true], dados: { ...(p.dados as object), etapas: ["cesta", e, e] } }, 0xd9659f);
    assert.deepEqual(foraDosLimitesV2(medirV2(tela.components)), [], e);
    assert.equal(tela.files?.[0]?.name, ["fogo", "frigideira"].includes(e) ? "mesa.gif" : "mesa.png", e);
  }
});

test("dificuldade em todos os jogos: as 3 telas cabem no Discord e o que cresce cresce", async () => {
  for (const e of EMPRESAS) {
    ficha(`dif-${e.id}`, 5);
    for (const dificuldade of [0, 1, 2]) {
      const p = M.iniciarPartida(`dif-${e.id}`, e.id, "turno", Date.now(), Math.random, 0, dificuldade)!;
      const tela = await telaDoMinigame(p, 0xd9659f);
      assert.deepEqual(foraDosLimitesV2(medirV2(tela.components)), [], `${e.id} (dificuldade ${dificuldade})`);
    }
  }
  const tam = (id: string, campo: string, dificuldade: number) => ((JOGOS[id]!.sortear(Math.random, undefined, dificuldade) as Record<string, unknown[]>)[campo]!).length;
  assert.deepEqual([0, 1, 2].map((d) => tam("delegacia", "suspeitos", d)), [4, 5, 6]);
  assert.deepEqual([0, 1, 2].map((d) => tam("banco", "itens", d)), [2, 3, 4]);
  assert.deepEqual([0, 1, 2].map((d) => tam("sushi", "seq", d)), [6, 7, 8]);
  assert.deepEqual([0, 1, 2].map((d) => tam("livraria", "livros", d)), [3, 4, 5]);
  assert.deepEqual([0, 1, 2].map((d) => tam("hotel", "reservas", d)), [4, 5, 6]);
  assert.deepEqual([0, 1, 2].map((d) => tam("jornal", "linhas", d)), [5, 6, 7]);
  // Delegacia: só um suspeito bate com o depoimento, mesmo com 6.
  for (let n = 0; n < 30; n++) {
    const d = JOGOS.delegacia!.sortear(Math.random, undefined, 2) as { suspeitos: number[][]; culpado: number };
    assert.equal(new Set(d.suspeitos.map(String)).size, d.suspeitos.length, "nenhum suspeito repetido");
  }
  // Hospital: o caso difícil é julgado pela lista dele.
  for (let n = 0; n < 40; n++) {
    const d = JOGOS.hospital!.sortear(Math.random, undefined, 2) as { caso: number; dificil?: boolean };
    const certas = ["vermelha", "amarela", "verde"].filter((cor) => (JOGOS.hospital!.julgar(d, { tipo: "menu", valores: { s: [cor] } }, 0, ctx()) as { certo: boolean }).certo);
    assert.equal(certas.length, 1);
  }
  // No ponto: a folga encolhe (1,5 s vale no nível 0 e não no 2).
  const pao = JOGOS.padaria!.sortear(Math.random) as { espera: number };
  const naHora = pao.espera * 1000 + 1500;
  assert.ok((JOGOS.padaria!.julgar(pao, botao("tirar"), naHora, { ...ctx(), dificuldade: 0 }) as { certo: boolean }).certo);
  assert.ok(!(JOGOS.padaria!.julgar(pao, botao("tirar"), naHora, { ...ctx(), dificuldade: 2 }) as { certo: boolean }).certo);
});

test("estudos: os 5 jogos (vestibular e provas) saem com a cena do cartão e cabem no Discord", async () => {
  const { JOGOS_DE_ESTUDO } = await import("../src/sistemas/minigames/jogos-estudo.ts");
  ficha("estudante", 6);
  for (const id of Object.keys(JOGOS_DE_ESTUDO)) {
    const p = M.iniciarPartida("estudante", id, "vestibular")!;
    const tela = await telaDoMinigame(p, 0xd9659f);
    assert.deepEqual(foraDosLimitesV2(medirV2(tela.components)), [], id);
    assert.equal(tela.files?.length, 1, `${id}: com a cena`);
  }
});

test("clique numa tela velha (clique duplo, ou a tela nova ainda subindo) é ignorado: o id leva o lance", async () => {
  const { tirarLance } = await import("../src/sistemas/minigames/tela.ts");
  const e = EMPRESAS[0]!;
  ficha("lance", 3);
  const p = M.iniciarPartida("lance", e.id, "turno", Date.now())!;
  const ids = JSON.stringify((await telaDoMinigame(p, 0xd9659f)).components.map((c) => c.toJSON())).match(/"custom_id":"mg:[^"]*"/g) ?? [];
  assert.ok(ids.length && ids.every((id) => /~0"$/.test(id)), "todo id do jogo sai com o lance da tela");
  assert.deepEqual(tirarLance("mg:b:3~5"), ["mg:b:3", 5]);
  assert.deepEqual(tirarLance("mg:b:3"), ["mg:b:3", undefined]);
  const r1 = M.responder("lance", { ...botao("resposta-errada"), lance: 0 });
  assert.equal(r1.estado, "continua");
  const depois = M.PARTIDAS.pegar("lance")!;
  assert.equal(depois.lance, 1);
  // O mesmo clique de novo (a tela de antes): nada muda.
  const r2 = M.responder("lance", { ...botao("resposta-errada"), lance: 0 });
  assert.equal(r2.estado, "continua");
  assert.deepEqual(M.PARTIDAS.pegar("lance"), depois);
  M.PARTIDAS.apagar("lance");
});

test("dentro da rodada o lance não muda: clicar rápido (+100 g várias vezes) conta todas", () => {
  ficha("balanca", 3);
  assert.ok(M.iniciarPartida("balanca", "mercado", "turno", Date.now()));
  for (let n = 0; n < 3; n++) assert.equal(M.responder("balanca", { ...botao("100"), lance: 0 }).estado, "continua");
  const d = M.PARTIDAS.pegar("balanca")!;
  assert.equal(d.lance ?? 0, 0);
  assert.equal((d.dados as { peso: number }).peso, 300);
  M.PARTIDAS.apagar("balanca");
});
