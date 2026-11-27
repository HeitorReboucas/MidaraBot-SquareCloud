// 🎉 Aviso de "subiu de nível": uma vez por subida, sem aviso atrasado na primeira vez, e a imagem deitada.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const A = await import("../src/sistemas/aviso-de-nivel.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { PROGRESSO, xpNoComecoDo } = await import("../src/sistemas/progresso.ts");
const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
const sharp = (await import("sharp")).default;

const U = "444444444444444444";
FICHAS.gravar(U, {
  usuario: U, nome: "Akemi Kurogane", sexo: "feminino", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo",
  raca: "humano", idade: 25, atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 },
  aprovadaEm: "x", aprovadaPor: "0",
});

test("primeira vez só marca; depois avisa uma vez por subida", () => {
  PROGRESSO.gravar(U, { xp: xpNoComecoDo(4), pontosGastos: 0 });
  assert.equal(A.subidaPendente(U), null, "sem nivelVisto: marca o nível de agora, sem aviso atrasado");
  assert.equal(PROGRESSO.pegar(U)!.nivelVisto, 4);
  PROGRESSO.gravar(U, { ...PROGRESSO.pegar(U)!, xp: xpNoComecoDo(6) });
  assert.deepEqual(A.subidaPendente(U), { de: 4, para: 6 });
  A.marcarNivelVisto(U, 6);
  assert.equal(A.subidaPendente(U), null, "já avisado");
  PROGRESSO.gravar(U, { ...PROGRESSO.pegar(U)!, xp: xpNoComecoDo(2) });
  assert.equal(A.subidaPendente(U), null, "nível que desceu só acompanha");
  assert.equal(PROGRESSO.pegar(U)!.nivelVisto, 2);
});

test("o aviso: imagem deitada e o botão de distribuir quando há ponto", async () => {
  PROGRESSO.gravar(U, { xp: xpNoComecoDo(6), pontosGastos: 0, nivelVisto: 6 });
  const p = await A.telaSubiuDeNivel(U, 2, 0xd9659f);
  assert.deepEqual(foraDosLimitesV2(medirV2(p.components)), []);
  assert.ok(JSON.stringify(p.components).includes("nivel:abrir"), "tem ponto livre: o botão aparece");
  const m = await sharp((p.files as { attachment: Buffer }[])[0]!.attachment).metadata();
  assert.equal(m.width, 1200);
  assert.ok(m.height! <= 820);
});
