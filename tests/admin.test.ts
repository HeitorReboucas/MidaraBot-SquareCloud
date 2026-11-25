// Ferramentas da equipe: registro com motivo, edição da progressão e do aniversário.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MessageFlags } from "discord.js";

process.env.MIDARA_BANCO = ":memory:";
const { REGISTROS, registrar, cartaoDoRegistro } = await import("../src/sistemas/registro.ts");
const { comXp, desfazerPontos, xpNoComecoDo, nivelDe, PROGRESSO } = await import("../src/sistemas/progresso.ts");
const { porPonto } = await import("../src/sistemas/pontos.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { definirAniversario, removerAniversario } = await import("../src/sistemas/aniversarios.ts");
const { foraDosLimitesV2, medirV2 } = await import("../src/ui/container.ts");

test("registro guarda quem, de quem, antes/depois e motivo; o cartão cabe no Discord", async () => {
  await registrar(null, { quem: "staff1", alvo: "u1", sistema: "Progressão", acao: "Definir XP", antes: "Nível 3", depois: "Nível 5", motivo: "m".repeat(300) });
  const [, r] = REGISTROS.todos()[0]!;
  assert.equal(r.quem, "staff1");
  assert.equal(r.motivo.length, 300);
  assert.ok(Date.parse(r.em));
  const c = cartaoDoRegistro(r);
  assert.ok(c.flags & MessageFlags.IsComponentsV2);
  assert.deepEqual(foraDosLimitesV2(medirV2(c.components)), []);
});

const base = { corpo: 2, destreza: 4, mental: 4, social: 3 };

test("desfazer pontos devolve exatamente o que foi distribuído", async () => {
  FICHAS.gravar("a1", {
    usuario: "a1", nome: "Hana", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "elfo", idade: 120,
    atributos: { ...base }, potencial: { corpo: 4, destreza: 9, mental: 10, social: 5 }, aprovadaEm: "x", aprovadaPor: "0",
  });
  PROGRESSO.gravar("a1", { xp: xpNoComecoDo(10), pontosGastos: 0 });
  assert.ok(porPonto("a1", "corpo").ok);
  assert.ok(porPonto("a1", "mental").ok);
  const p = PROGRESSO.pegar("a1")!;
  assert.deepEqual(p.distribuidos, { corpo: 1, mental: 1 });
  const d = desfazerPontos(FICHAS.pegar("a1")!.atributos, p);
  assert.deepEqual(d.atributos, base);
  assert.equal(d.progresso.pontosGastos, 0);
  assert.deepEqual(d.progresso.distribuidos, {});
});

test("baixar o XP abaixo dos pontos usados devolve os pontos; subir não", () => {
  const p = { xp: xpNoComecoDo(10), pontosGastos: 2, distribuidos: { corpo: 1, mental: 1 } };
  const atrib = { corpo: 3, destreza: 4, mental: 5, social: 3 };
  const sobe = comXp(atrib, p, xpNoComecoDo(20));
  assert.equal(sobe.devolveu, false);
  assert.equal(nivelDe(sobe.progresso.xp).nivel, 20);
  const desce = comXp(atrib, p, xpNoComecoDo(7)); // nível 7 dá 1 ponto, foram usados 2
  assert.equal(desce.devolveu, true);
  assert.deepEqual(desce.atributos, base);
  assert.equal(desce.progresso.pontosGastos, 0);
  assert.equal(comXp(atrib, p, -50).progresso.xp, 0, "XP nunca negativo");
  assert.equal(nivelDe(xpNoComecoDo(50)).nivel, 50);
  assert.equal(xpNoComecoDo(1), 0);
});

test("aniversário pela equipe: definir troca a data sem liberar outra comemoração no ano", async () => {
  const { colecao } = await import("../src/data/banco.ts");
  const ANIV = colecao<{ dia: number; mes: number; marcadoEm: string; comemoradoEm?: number }>("aniversarios");
  // Já comemorou em 2026 e a equipe corrige a data: a marca do ano vem junto.
  ANIV.gravar("b1", { dia: 5, mes: 2, marcadoEm: "x", comemoradoEm: 2026 });
  const r = definirAniversario("b1", 10, 3);
  assert.equal(r.antes?.dia, 5);
  assert.deepEqual([r.depois.dia, r.depois.mes, r.depois.comemoradoEm], [10, 3, 2026]);
  // Removida e definida de novo: o ano guardado na remoção continua valendo.
  removerAniversario("b1");
  assert.equal(definirAniversario("b1", 1, 1).depois.comemoradoEm, 2026);
  // Quem nunca comemorou não ganha marca.
  assert.equal(definirAniversario("b2", 1, 1).depois.comemoradoEm, undefined);
});
