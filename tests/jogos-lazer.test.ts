// Minigames do LAZER (refeitos em 27/11/2026: cada um é o que se faz no lugar e cada rodada é uma situação nova) e a
// diversão EM DUPLA (coop no canal: a partida no nome de quem convidou, ids lazj:mg:…, a vez se alterna, XP dobrado aos dois).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const M = await import("../src/sistemas/minigames/motor.ts");
const JL = await import("../src/sistemas/minigames/jogos-lazer.ts");
const L = await import("../src/sistemas/lazer.ts");
const E = await import("../src/sistemas/economia.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { LOCAIS } = await import("../src/sistemas/viagem.ts");
const { progressoDe } = await import("../src/sistemas/progresso.ts");
const { telaDoMinigame, vezDe } = await import("../src/sistemas/minigames/tela.ts");
const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");

const ficha = (u: string, destreza = 3) => FICHAS.gravar(u, {
  usuario: u, nome: u.toUpperCase(), origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "osaka", raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza, mental: 3, social: 3 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0",
});
const ctx = (rodada = 0, escolhas: Record<string, string> = {}) => ({ rodada, inicio: 0, prazo: 30_000, escolhas });
const botao = (valor: string | number) => ({ tipo: "botao" as const, valor: String(valor) });
const semente = (n: number) => { let s = n; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const jogo = (chave: string) => M.jogoDa(chave)!;
/** Toca o jogo com as respostas até o fim da rodada. */
function jogar(chave: string, dados: unknown, respostas: { tipo: "botao"; valor: string }[], rodada = 0) {
  let d = dados;
  for (const r of respostas) {
    const v = jogo(chave).julgar(d, r, 0, ctx(rodada));
    if (v.fim) return v;
    d = v.dados;
  }
  return { fim: false as const, dados: d };
}

test("toda diversão tem jogo próprio e toda tela cabe nos limites do Discord", async () => {
  ficha("t");
  for (const [chave, l] of Object.entries(L.LAZERES)) {
    if (l.tipo !== "diversao") continue;
    assert.ok(JL.JOGOS_DE_LAZER[chave], chave);
    const p = M.iniciarPartida("t", chave, "lazer")!;
    const tela = await telaDoMinigame(p, 0xd9659f);
    assert.deepEqual(foraDosLimitesV2(medirV2(tela.components)), [], chave);
    assert.ok(!JSON.stringify(tela.components.map((c) => c.toJSON())).includes("=>"), `${chave}: a instrução não pode sair como código`);
  }
});

test("🎤 karaokê de memória: decora, o verso some, canta os trechos na ordem; o de outra música e a ordem errada perdem", async () => {
  const k = "tokyo_karaokê-utahime";
  for (let n = 1; n <= 30; n++) {
    const inicio = jogo(k).sortear(semente(n)) as { verso: number; botoes: string[]; vendo: boolean };
    assert.equal(inicio.vendo, true, "começa decorando");
    const passou = jogo(k).julgar(inicio, botao("pronto"), 0, ctx());
    assert.ok(!passou.fim);
    const d = passou.dados as typeof inicio;
    assert.equal(d.vendo, false, "depois do Decorei, a letra some");
    const verso = JL.VERSOS[d.verso]!;
    assert.equal(d.botoes.length, 5);
    assert.equal(d.botoes.filter((b) => !verso.includes(b as never)).length, 1, "um trecho é de outra música");
    const certo = verso.map((t) => botao(d.botoes.indexOf(t)));
    assert.deepEqual(jogar(k, d, certo), { fim: true, certo: true });
    const intruso = d.botoes.findIndex((b) => !verso.includes(b as never));
    const v = jogar(k, d, [botao(intruso)]);
    assert.ok(v.fim && !v.certo && /outra música/.test(v.motivo ?? ""));
    const v2 = jogar(k, d, [botao(d.botoes.indexOf(verso[1]!))]);
    assert.ok(v2.fim && !v2.certo && /Atravessou/.test(v2.motivo ?? ""));
    const outra = jogo(k).sortear(semente(n + 100), d) as { verso: number };
    assert.notEqual(outra.verso, d.verso, "a rodada seguinte é outra música");
  }
  // Cantando, o texto da tela não mostra o que falta cantar.
  const d = { ...(jogo(k).sortear(semente(9)) as { verso: number }), vendo: false, feitos: 1 } as { verso: number; vendo: boolean; feitos: number };
  const c = await jogo(k).corpo(d, ctx());
  // Só a TV (a imagem; os botões mostram os trechos embaralhados, de propósito).
  const alt = JSON.stringify((c.filhos[0] as { toJSON?: () => unknown })?.toJSON?.() ?? null);
  assert.ok(!alt.includes(JL.VERSOS[d.verso]![3]!), "o último trecho não aparece enquanto canta");
});

test("🎳 boliche (dominó): sempre há UMA seta melhor, e só ela acerta", () => {
  const k = "osaka_boliche-strike";
  for (let n = 1; n <= 200; n++) {
    const d = jogo(k).sortear(semente(n)) as { emPe: number[] };
    const m = JL.melhorMira(d.emPe);
    assert.notEqual(m, null, `empate no topo: ${d.emPe}`);
    for (let x = 0; x < JL.MIRAS.length; x++) {
      const v = jogo(k).julgar(d, botao(x), 0, ctx());
      assert.equal(v.fim && v.certo, x === m);
    }
  }
  // A linha derruba os pinos em cima dela; cada um que cai derruba os dois de trás, em cadeia.
  assert.equal(JL.MIRAS.length, 7, "uma seta por coluna");
  assert.deepEqual(JL.quedas(0, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], "no 1 com tudo em pé: strike");
  assert.deepEqual(JL.quedas(-1, [2, 4, 7, 8]), [2, 4, 7, 8], "linha no 2 e no 8; o 2 leva o 4, o 4 leva o 7");
  assert.deepEqual(JL.quedas(-2, [2, 4, 7, 8]), [4, 7, 8], "linha no 4; ele leva o 7 e o 8 (o 2 está na frente, não cai)");
  assert.deepEqual(JL.quedas(3, [6, 10]), [10], "o 10 sozinho não derruba ninguém (é do fundo)");
  assert.deepEqual(JL.quedas(1, [3, 5, 9]), [3, 5, 9], "o 3 leva o 5, que leva o 9 (que também está na linha)");
});

test("🕹️ fliperama: decora, repete; o combo cresce a cada rodada (4, 5, 6)", () => {
  const k = "osaka_fliperama-game-center";
  const d = jogo(k).sortear(semente(7)) as { combo: number[] };
  for (const rodada of [0, 1, 2]) {
    const tam = JL.tamanhoDoCombo(rodada);
    assert.equal(tam, 4 + rodada);
    const certo = [botao("pronto"), ...d.combo.slice(0, tam).map((g) => botao(g))];
    assert.deepEqual(jogar(k, d, certo, rodada), { fim: true, certo: true });
  }
  for (let n = 0; n + 1 < d.combo.length; n++) assert.notEqual(d.combo[n], d.combo[n + 1], "sem o mesmo golpe duas vezes seguidas");
  const errado = jogar(k, d, [botao("pronto"), botao((d.combo[0]! + 1) % JL.GOLPES.length)]);
  assert.ok(errado.fim && !errado.certo && /golpe 1/.test(errado.motivo ?? ""));
});

test("⛸️ patinação: a pista da técnica deixa um programa só, e só ele vale", () => {
  const k = "sapporo_pista-de-patinação";
  for (let n = 1; n <= 100; n++) {
    const d = jogo(k).sortear(semente(n)) as { alvo: { salto: number; giro: number; passo: number }; pista: number };
    assert.equal(JL.programasPossiveis(d.alvo, d.pista).length, 1);
    const menu = (p: { salto: number; giro: number; passo: number }) => ({ tipo: "menu" as const, valores: { salto: [String(p.salto)], giro: [String(p.giro)], passo: [String(p.passo)] } });
    assert.deepEqual(jogo(k).julgar(d, menu(d.alvo), 0, ctx()), { fim: true, certo: true, motivo: undefined });
    const outro = { ...d.alvo, passo: d.alvo.passo === 1 ? 2 : 1 };
    const v = jogo(k).julgar(d, menu(outro), 0, ctx());
    assert.ok(v.fim && !v.certo && v.motivo);
  }
});

test("🎡 Yumeland: todo alvo tem arte própria do bot (nada genérico no botão)", async () => {
  const { arteDoEmoji } = await import("../src/data/emojis.ts");
  for (const f of JL.FAMILIAS_DE_ALVO) for (const [e, nome] of f) assert.ok(arteDoEmoji(e), `${e} ${nome} sem arte própria`);
});

test("🎡 Yumeland: 3 alvos no meio dos parecidos; a cada acerto a barraca gira; acertar os 3 vence, errar um perde", () => {
  const k = "osaka_parque-yumeland";
  for (let n = 1; n <= 30; n++) {
    let d = jogo(k).sortear(semente(n)) as { alvo: number; grade: number[]; acertos: number };
    assert.equal(d.grade.length, 12);
    assert.equal(d.grade.filter((g) => g === d.alvo).length, JL.ALVOS_POR_RODADA);
    const errado = jogo(k).julgar(d, botao(d.grade.findIndex((g) => g !== d.alvo)), 0, ctx());
    assert.ok(errado.fim && !errado.certo && errado.motivo);
    // Acerta um de cada vez, achando o alvo de novo depois de cada giro.
    for (let a = 1; a <= JL.ALVOS_POR_RODADA; a++) {
      const v = jogo(k).julgar(d, botao(d.grade.indexOf(d.alvo)), 0, ctx());
      if (a === JL.ALVOS_POR_RODADA) { assert.deepEqual(v, { fim: true, certo: true }); break; }
      assert.ok(!v.fim);
      const prox = v.dados as typeof d;
      assert.equal(prox.acertos, a);
      assert.equal(prox.grade.filter((g) => g === d.alvo).length, JL.ALVOS_POR_RODADA - a, "o acertado sai da barraca");
      d = prox;
    }
  }
});

test("🎡 Yumeland: clique num botão de antes do giro não conta (a tela nova ainda subia)", () => {
  const k = "osaka_parque-yumeland";
  for (let n = 1; n <= 20; n++) {
    const d = jogo(k).sortear(semente(n)) as { alvo: number; grade: number[]; acertos: number };
    const v = jogo(k).julgar(d, botao(`0-${d.grade.indexOf(d.alvo)}`), 0, ctx());
    assert.ok(!v.fim);
    const girou = v.dados as typeof d;
    assert.equal(girou.acertos, 1);
    // O clique seguinte ainda vem da barraca antiga (giro 0), num lugar que agora pode ser outro prêmio: nada muda.
    const atrasado = jogo(k).julgar(girou, botao(`0-${d.grade.findIndex((g) => g !== d.alvo)}`), 0, ctx());
    assert.ok(!atrasado.fim);
    assert.deepEqual(atrasado.dados, girou);
    // O erro diz o que acertou e qual era o alvo, com o artigo certo.
    const errado = jogo(k).julgar(girou, botao(`1-${girou.grade.findIndex((g) => g !== girou.alvo)}`), 0, ctx());
    assert.ok(errado.fim && !errado.certo && /^Acertou (um|uma) .+, e o alvo era (o|a) /.test(errado.motivo ?? ""), JSON.stringify(errado));
  }
});

test("dupla na diversão: a partida fica com quem convidou, a vez alterna (1 e 3 dele, 2 de quem aceitou) e o XP dobra para os dois", async () => {
  E.ligarEconomia();
  const t0 = Date.UTC(2026, 10, 28, 15);
  for (const u of ["ana", "bia"]) { ficha(u, u === "bia" ? 9 : 3); E.creditarPersonagem(u); LOCAIS.gravar(u, { cidade: "osaka" }); }
  E.mover("mibank", "banco:ana", 5_000, "admin", "teste");
  const k = "osaka_fliperama-game-center";
  assert.ok(L.convidarDupla("ana", "bia", k, t0).ok);
  const r = L.responderDupla("ana", "bia", k, true, "canal-fliperama", t0 + 100);
  assert.ok(r.ok && r.jogo);
  assert.equal(L.duplaDaDiversao("ana"), "bia", "o jogo é de quem convidou, com quem aceitou");
  const p = L.comecarJogoEmDupla("ana", "bia", k, t0 + 200)!;
  // O fliperama é de Destreza: vale o melhor tempo e a melhor margem dos dois (Bia, 9).
  assert.equal(p.segundos, M.segundosPorRodada(9) + (M.jogoDa(k)!.segundosExtra ?? 0));
  assert.equal(p.perdoes, M.margemDeErro(9));
  assert.deepEqual([0, 1, 2].map((r) => vezDe(r, "ana", "bia")), ["ana", "bia", "ana"]);
  const tela = await L.telaDaDupla(p, "ana", "bia", 0xd9659f);
  const json = JSON.stringify(tela.components.map((c) => c.toJSON()));
  assert.ok(json.includes("lazj:mg:ana:b:"), "os botões dizem de quem é a partida");
  assert.ok(!json.includes('"mg:'), "nenhum botão cai no jogo de uma pessoa só");
  assert.equal(tela.flags & 64, 0, "a mensagem do jogo é pública (os dois veem)");
  assert.deepEqual(foraDosLimitesV2(medirV2(tela.components)), []);
  const [xa, xb] = [progressoDe("ana").xp, progressoDe("bia").xp];
  L.premioDaDiversao("ana", "excelente");
  assert.equal(progressoDe("ana").xp, xa + 2 * L.XP_DA_DIVERSAO.excelente);
  assert.equal(progressoDe("bia").xp, xb + 2 * L.XP_DA_DIVERSAO.excelente);
  assert.equal(E.auditoria().diferenca, 0);
});

test("🕹️ fliperama: os botões dos golpes usam a arte em pixel art pelo nome (lote 41), sem mexer no ⬆️ das outras telas", async () => {
  const { emojiDoBot } = await import("../src/data/emojis.ts");
  const k = "osaka_fliperama-game-center";
  const d = { ...(jogo(k).sortear(semente(5)) as object), vendo: false, feitos: 0 };
  const c = await jogo(k).corpo(d, ctx(0));
  const json = JSON.stringify(c.filhos.map((f) => (f as { toJSON?: () => unknown })?.toJSON?.() ?? null));
  for (const [, , arte] of JL.GOLPES) assert.ok(json.includes(`rp_${arte}`), `${arte} no botão`);
  assert.equal(emojiDoBot("⬆️"), "⬆️", "o ⬆️ continua o Unicode nas outras telas");
});
