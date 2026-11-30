// Destino e Dotes no motor dos minigames (30/11/2026): alvos e família de cada jogo, a 1ª rodada, o momento, o Sangue Frio,
// o fio do destino, depois do Mal, salvamento único por partida, o improviso e a opção riscada.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const M = await import("../src/sistemas/minigames/motor.ts");
const DD = await import("../src/sistemas/minigames/destino-e-dotes.ts");
const { JOGOS } = await import("../src/sistemas/minigames/jogos.ts");
const { JOGOS_DE_ATENDIMENTO, opcaoRiscada, CAMPOS_DO_PEDIDO } = await import("../src/sistemas/minigames/jogos-atendimento.ts");
const { JOGOS_DE_ENTRETENIMENTO } = await import("../src/sistemas/minigames/jogos-entretenimento.ts");
const { JOGOS_DE_ESTUDO } = await import("../src/sistemas/minigames/jogos-estudo.ts");
const { JOGOS_DE_LAZER } = await import("../src/sistemas/minigames/jogos-lazer.ts");
const { JOGOS_DA_COZINHA } = await import("../src/sistemas/minigames/jogos-cozinha.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { DESTINOS_DOS_PERSONAGENS } = await import("../src/sistemas/destino.ts");
const { DOTES_DOS_PERSONAGENS } = await import("../src/sistemas/dotes.ts");
const { SINTONIA_MS } = await import("../src/data/dotes.ts");

const ficha = (u: string, mental = 3) => FICHAS.gravar(u, {
  usuario: u, nome: u, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 20,
  atributos: { corpo: 3, destreza: 3, mental, social: 3 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0",
});
const comDotes = (u: string, ...chaves: string[]) => DOTES_DOS_PERSONAGENS.gravar(u, {
  colecao: chaves, equipados: chaves.map((chave) => ({ chave, desde: -SINTONIA_MS - 1 })), // fora da sintonia em qualquer `agora` do teste
});
const comDestino = (u: string, chave: string, extra: Record<string, unknown> = {}) => DESTINOS_DOS_PERSONAGENS.gravar(u, { chave, desde: Date.now(), ...extra });
const errada = { tipo: "form" as const, campos: { resposta: "nada disso" } };
const TODOS = { ...JOGOS, ...JOGOS_DE_ATENDIMENTO, ...JOGOS_DE_ENTRETENIMENTO, ...JOGOS_DE_ESTUDO, ...JOGOS_DE_LAZER, ...JOGOS_DA_COZINHA };

test("todo jogo tem família, e os apelidos dos Dotes apontam para jogos que existem", () => {
  for (const id of Object.keys(TODOS)) assert.ok(DD.familiaDoJogo(id), `sem família: ${id}`);
  for (const id of Object.keys(DD.APELIDOS_DO_JOGO)) assert.ok(id in TODOS, `apelido de jogo que não existe: ${id}`);
  const apelidos = new Set(Object.values(DD.APELIDOS_DO_JOGO).flat());
  for (const a of ["jogo:patinacao", "jogo:boliche", "jogo:spare", "jogo:tiro", "jogo:karaoke", "jogo:fliperama", "jogo:games", "jogo:bancada", "jogo:diagnostico"]) {
    assert.ok(apelidos.has(a as `jogo:${string}`), `nenhum jogo é ${a}`);
  }
});

test("alvos: atributo, família, prova, entrevista, 🔥, o jogo e a cozinha", () => {
  assert.deepEqual(new Set(DD.alvosDoJogo("curso:exatas", "prova", "mental")), new Set(["mental", "jogo:curso:exatas", "analise", "prova"]));
  assert.ok(DD.alvosDoJogo("osaka_parque-yumeland", "lazer", "destreza").includes("jogo:tiro"));
  assert.ok(DD.alvosDoJogo("konbini", "entrevista", "social").includes("entrevista"));
  assert.ok(DD.alvosDoJogo("cafeteria", "turno", "social", 2).includes("dificil"));
  assert.ok(DD.alvosDoJogo("cafeteria", "turno", "social").includes("atendimento"));
  assert.ok(DD.alvosDoJogo("cozinha_tamagoyaki", "cozinha", "destreza").includes("jogo:cozinha"));
});

test("família e 1ª rodada: a Memória Fotográfica vale no combo e não na banca; o Raciocínio Rápido só na rodada 1", () => {
  const t = 1_000_000;
  ficha("base");
  ficha("foto");
  comDotes("foto", "memoria_fotografica");
  const combo = "osaka_fliperama-game-center";
  const sem = M.iniciarPartida("base", combo, "lazer", t)!;
  const com = M.iniciarPartida("foto", combo, "lazer", t)!;
  assert.equal(com.segundos, sem.segundos + 5);
  assert.equal(M.iniciarPartida("foto", "universidade", "turno", t)!.segundos, M.iniciarPartida("base", "universidade", "turno", t)!.segundos);

  ficha("rapido");
  comDotes("rapido", "raciocinio_rapido");
  const b = M.iniciarPartida("base", "universidade", "turno", t)!;
  const r = M.iniciarPartida("rapido", "universidade", "turno", t)!;
  assert.equal(r.prazo - t, b.prazo - t + 4_000, "+4 s na rodada 1");
  const r2 = M.responder("rapido", errada, t + 1000);
  assert.ok(r2.estado === "continua" && r2.partida.rodada === 1);
  assert.equal(r2.partida.prazo - (t + 1000), b.prazo - t, "na rodada 2, o tempo de sempre");
});

test("momento de protagonista: +4 s; Sangue Frio: a 🔥 tira a metade", () => {
  const t = 2_000_000;
  ficha("m0");
  ficha("m1");
  comDestino("m1", "sorte_de_principiante", { momentoAte: t + 60_000 });
  assert.equal(M.iniciarPartida("m1", "banco", "turno", t)!.segundos, M.iniciarPartida("m0", "banco", "turno", t)!.segundos + 4);

  ficha("frio");
  comDotes("frio", "sangue_frio");
  assert.equal(M.iniciarPartida("frio", "cafeteria", "turno", t, Math.random, 0, 2)!.segundos,
    M.iniciarPartida("m0", "cafeteria", "turno", t, Math.random, 0, 2)!.segundos + 2, "🔥🔥 tira 4: o Sangue Frio devolve 2");
});

test("fio do destino: +1 perdão (fora do teto) numa partida só", () => {
  ficha("fio");
  comDestino("fio", "abencoado_pela_fortuna", { fio: true });
  assert.equal(M.iniciarPartida("fio", "universidade", "turno")!.perdoes, 1);
  assert.equal(M.iniciarPartida("fio", "universidade", "turno")!.perdoes, 0, "gastou");
  // No teste da equipe, não gasta.
  comDestino("fio", "abencoado_pela_fortuna", { fio: true });
  assert.equal(M.iniciarPartida("fio", "universidade", "teste")!.perdoes, 0);
  assert.equal(DESTINOS_DOS_PERSONAGENS.pegar("fio")?.fio, true);
});

test("depois do Mal: o próximo tem +1 perdão e +4 s, uma vez", () => {
  const t = 3_000_000;
  ficha("alma");
  comDestino("alma", "alma_indomavel");
  const antes = M.iniciarPartida("alma", "universidade", "turno", t)!;
  assert.equal(antes.perdoes, 0);
  let a = M.responder("alma", errada, t + 1);
  a = M.responder("alma", errada, t + 2);
  a = M.responder("alma", errada, t + 3);
  assert.ok(a.estado === "fim" && a.nivel === "mal");
  const depois = M.iniciarPartida("alma", "universidade", "turno", t + 10)!;
  assert.equal(depois.perdoes, 1);
  assert.equal(depois.segundos, antes.segundos + 4);
  assert.equal(M.iniciarPartida("alma", "universidade", "turno", t + 20)!.perdoes, 0, "não acumula: já foi usado");
});

test("azarado: depois de 2 Mal seguidos, +1 perdão", () => {
  ficha("azar");
  comDotes("azar", "azarado");
  for (let n = 0; n < 2; n++) {
    M.iniciarPartida("azar", "universidade", "turno", n * 10);
    for (let k = 1; k <= 3; k++) M.responder("azar", errada, n * 10 + k);
  }
  assert.equal(M.iniciarPartida("azar", "universidade", "turno", 100)!.perdoes, 1);
  assert.equal(M.iniciarPartida("azar", "universidade", "turno", 200)!.perdoes, 0);
});

test("salvamento: refazer a rodada uma vez por partida, só depois dos perdões", () => {
  const t = 4_000_000;
  ficha("abenc");
  comDestino("abenc", "abencoado_pelo_destino");
  M.iniciarPartida("abenc", "universidade", "turno", t);
  const r1 = M.responder("abenc", errada, t + 1);
  assert.ok(r1.estado === "continua" && r1.partida.rodada === 0 && r1.partida.salvou, "refez a rodada");
  const r2 = M.responder("abenc", errada, t + 2);
  assert.ok(r2.estado === "continua" && r2.partida.rodada === 1 && r2.partida.acertos === 0, "o segundo erro conta");
  const r3 = M.responder("abenc", errada, t + 3);
  assert.ok(r3.estado === "continua" && r3.partida.rodada === 2, "nada de outro salvamento");
});

test("golpe de sorte: 40% de virar acerto, uma vez; não vale no teste", () => {
  const t = 5_000_000;
  ficha("sorte");
  comDestino("sorte", "filho_da_fortuna");
  const sorte = () => 0.1;
  M.iniciarPartida("sorte", "universidade", "turno", t);
  const r1 = M.responder("sorte", errada, t + 1, sorte);
  assert.ok(r1.estado === "continua" && r1.partida.acertos === 1 && r1.partida.salvou, "virou acerto");
  const r2 = M.responder("sorte", errada, t + 2, sorte);
  assert.ok(r2.estado === "continua" && r2.partida.acertos === 1);

  M.iniciarPartida("sorte", "universidade", "turno", t);
  const falhou = M.responder("sorte", errada, t + 1, () => 0.9);
  assert.ok(falhou.estado === "continua" && falhou.partida.acertos === 0 && falhou.partida.salvou, "não saiu, mas gastou");

  M.iniciarPartida("sorte", "universidade", "teste", t);
  const teste = M.responder("sorte", errada, t + 1, sorte);
  assert.ok(teste.estado === "continua" && teste.partida.acertos === 0);
});

test("improvisador: 1 vez por dia, o tempo que acabou ganha +8 s", () => {
  const t = Date.now();
  ficha("impro");
  comDotes("impro", "improvisador");
  const p = M.iniciarPartida("impro", "universidade", "turno", t)!;
  const r = M.responder("impro", errada, p.prazo + 20_000);
  assert.ok(r.estado === "continua" && r.partida.rodada === 0 && r.partida.prazo === p.prazo + 20_000 + 8_000, "+8 s a partir de agora");
  const p2 = M.iniciarPartida("impro", "universidade", "turno", t)!;
  const r2 = M.responder("impro", errada, p2.prazo + 1000);
  assert.ok(r2.estado === "continua" && r2.partida.rodada === 1, "o do dia já foi");
});

test("intuição: na 1ª rodada do molde, uma opção errada riscada (sempre a mesma)", () => {
  ficha("intu");
  comDotes("intu", "intuicao_extraordinaria");
  const p = M.iniciarPartida("intu", "cafeteria", "turno")!;
  assert.equal(M.contexto(p).riscar, true);
  assert.equal(M.contexto({ ...p, rodada: 1 }).riscar, undefined);
  const campos = CAMPOS_DO_PEDIDO.get(JOGOS_DE_ATENDIMENTO.cafeteria!)!;
  const d = p.dados as Parameters<typeof opcaoRiscada>[1];
  const r = opcaoRiscada(campos, d)!;
  assert.notEqual(r.nome, d.alvo[r.campo], "é uma errada");
  assert.deepEqual(opcaoRiscada(campos, d), r);
  ficha("nada");
  assert.equal(M.contexto(M.iniciarPartida("nada", "cafeteria", "turno")!).riscar, undefined);
});
