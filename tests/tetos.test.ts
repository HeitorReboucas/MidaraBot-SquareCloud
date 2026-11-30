// Tetos do Destino + Dotes (plano de 28/11/2026, decisões do dono em 30/11/2026): todo campo tem teto, o exemplo do Mental do
// documento dá +8 s e +1 perdão, e o `efeitoDe` soma raça + acessórios + Destino e Dotes com o teto (e a sintonia de 1 h).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const R = await import("../src/data/racas.ts");
const { destinoPorChave, efeitoDoDestino } = await import("../src/data/destinos.ts");
const { dotePorChave, efeitoDoDote, SINTONIA_MS } = await import("../src/data/dotes.ts");
const T = await import("../src/sistemas/tracos.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { DESTINOS_DOS_PERSONAGENS } = await import("../src/sistemas/destino.ts");
const { DOTES_DOS_PERSONAGENS } = await import("../src/sistemas/dotes.ts");

test("todo campo do Efeito que o Destino e os Dotes usam tem teto", () => {
  for (const k of R.CAMPOS_SOMADOS) assert.ok(k in T.TETOS_DE_DESTINO_E_DOTES, `sem teto: ${k}`);
  for (const k of ["combate", "gasto", "segundos", "perdao"]) assert.ok(k in T.TETOS_DE_DESTINO_E_DOTES, `sem teto: ${k}`);
});

test("limitar: corta o que passa e deixa o resto", () => {
  const e = T.limitarDestinoEDotes({ xp: 40, salario: 12, preco: -30, precoGrande: -6, afinidade: -10, gasto: { energia: 0.3, fome: 0.85 },
    combate: { foco: 9, ataque: 2 }, segundosEm: { mental: 14 }, perdao: { prova: 2 }, mochila: 9 });
  assert.equal(e.xp, 25);
  assert.equal(e.salario, 12);
  assert.equal(e.preco, -15);
  assert.equal(e.precoGrande, -6);
  assert.equal(e.afinidade, -10, "desvantagem não tem piso");
  assert.deepEqual(e.gasto, { energia: 0.5, fome: 0.85 });
  assert.deepEqual(e.combate, { foco: 5, ataque: 2 });
  assert.deepEqual(e.segundosEm, { mental: 8 });
  assert.deepEqual(e.perdao, { prova: 1 });
  assert.equal(e.mochila, 7);
});

test("o exemplo do Mental: Gênio entre Gênios + Gênio Natural + Mente Analítica na prova de Cálculo dá +8 s e +1 perdão", () => {
  const e = T.limitarDestinoEDotes(R.somarEfeitos(
    efeitoDoDestino(destinoPorChave("genio_entre_genios")!, { nivel: 22 }),
    efeitoDoDote(dotePorChave("genio_natural")!),
    efeitoDoDote(dotePorChave("mente_analitica")!),
  ));
  assert.deepEqual(T.extraDoMinigame(e, ["mental", "analise", "prova"]), { segundos: 8, perdao: 1 });
  assert.deepEqual(T.extraDoMinigame(e, ["corpo"]), { segundos: 0, perdao: 0 }, "num jogo de Corpo, nada");
  const azar = R.somarEfeitos(efeitoDoDote(dotePorChave("azarado")!));
  assert.equal(T.extraDoMinigame(azar, ["primeira"]).segundos, -2, "o Azarado tira");
});

test("efeitoDe: sem Destino e Dotes, igual a antes; com eles, soma com o teto e só depois da sintonia", () => {
  const u = "tetos1";
  FICHAS.gravar(u, { usuario: u, nome: "T", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano",
    idade: 30, atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 6, destreza: 6, mental: 6, social: 6 },
    aprovadaEm: "x", aprovadaPor: "0" });
  const antes = T.efeitoDe(u);
  assert.equal(antes.xp, 10);
  assert.equal(antes.preco, -5);
  assert.equal(antes.salario, undefined);

  const agora = Date.now();
  DESTINOS_DOS_PERSONAGENS.gravar(u, { chave: "coroa_do_destino", desde: agora });
  DOTES_DOS_PERSONAGENS.gravar(u, {
    colecao: ["desenrolado", "carismatico", "bom_negociador"],
    equipados: [{ chave: "desenrolado", desde: agora - SINTONIA_MS - 1 }, { chave: "bom_negociador", desde: agora - SINTONIA_MS - 1 },
      { chave: "carismatico", desde: agora }],
  });
  const depois = T.efeitoDe(u);
  assert.equal(depois.xp, 25, "10 da raça + 15 da Coroa");
  assert.equal(depois.salario, 10);
  assert.equal(depois.preco, -20, "−5 da raça + (−10 −5 → −15 do teto) = −20, o desconto máximo");
  assert.equal(depois.precoGrande, -6);
  assert.equal(depois.afinidade, undefined, "o Carismático ainda está em sintonia");
  assert.equal(depois.combate?.foco, (antes.combate?.foco ?? 0) + 2);
  assert.equal(T.efeitoDeDestinoEDotes(u, agora + SINTONIA_MS).afinidade, 10, "depois de 1 h, vale");

  DESTINOS_DOS_PERSONAGENS.gravar(u, { chave: "sorte_de_principiante", desde: agora });
  assert.equal(T.efeitoDe(u).xp, 25, "nível 1: 10 da raça + 15 da Sorte de Principiante");
});
