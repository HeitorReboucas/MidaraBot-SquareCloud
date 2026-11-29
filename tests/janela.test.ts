// A janela da viagem (src/ui/janela-imagem.ts): todo transporte tem janela, o trecho segue o progresso (origem, caminho,
// túnel do trem a Sapporo, destino), a hora escolhe o céu e o GIF sai leve (vai numa resposta efêmera).
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";

process.env.MIDARA_BANCO = ":memory:";
const J = await import("../src/ui/janela-imagem.ts");
const { MEIOS } = await import("../src/sistemas/viagem.ts");

test("todo transporte tem uma janela própria (modelo novo cai pela classe)", () => {
  for (const [meio, t] of Object.entries(MEIOS)) {
    const j = J.janelaDoMeio(meio, t.classe);
    assert.ok(J.ARTE_DA_JANELA[j], `${meio} sem janela`);
  }
  assert.equal(J.janelaDoMeio("trem"), "trem");
  assert.equal(J.janelaDoMeio("esportivo_luxo"), "luxo");
  assert.equal(J.janelaDoMeio("carro_novo_qualquer", "carro"), "carro");
  assert.equal(J.janelaDoMeio("aviao_novo", "aeronave"), "jato");
});

test("a paisagem segue o ponto da viagem", () => {
  const v = { janela: "trem" as const, distancia: "longe" as const };
  assert.equal(J.trechoDa({ ...v, progresso: 0.1 }), "origem");
  assert.equal(J.trechoDa({ ...v, progresso: 0.5 }), "caminho");
  assert.equal(J.trechoDa({ ...v, progresso: 0.9 }), "destino");
  // O túnel só no trem que vai muito longe, no meio.
  assert.equal(J.trechoDa({ ...v, distancia: "muito", progresso: 0.5 }), "tunel");
  assert.equal(J.trechoDa({ janela: "carro", distancia: "muito", progresso: 0.5 }), "caminho");
  // Aeronave chega na hora: já é o destino.
  assert.equal(J.trechoDa({ janela: "jato", distancia: "muito", progresso: 0 }), "destino");
});

test("a paisagem passa para trás do veículo (a frente pela arte da janela)", () => {
  // Retrovisor/painel à esquerda nos carros, banco da frente à esquerda no táxi, poltrona virada para a esquerda no trem.
  for (const j of ["trem", "taxi", "compacto", "carro", "luxo"] as const) assert.equal(J.sentidoDaJanela(j), "esquerda", j);
  for (const j of ["onibus", "minivan", "bicicleta", "moto", "jato"] as const) assert.equal(J.sentidoDaJanela(j), "direita", j);
});

test("o céu pela hora de Brasília", () => {
  assert.equal(J.periodoDa(12), "dia");
  assert.equal(J.periodoDa(18), "tarde");
  assert.equal(J.periodoDa(23), "noite");
  assert.equal(J.periodoDa(3), "noite");
});

test("o GIF sai no tamanho da tela, animado e leve", async () => {
  const d = await J.desenharJanela(0xe58fb5, {
    janela: "taxi", origem: { chave: "tokyo", nome: "Tokyo" }, destino: { chave: "sapporo", nome: "Sapporo" }, distancia: "muito",
    progresso: 0.8, hora: 21, emoji: "🚕", titulo: "Indo para Sapporo", linha: "Táxi ・ chega em 3 min", taximetro: "M¥ 5.000",
  });
  const m = await sharp(d.imagem, { animated: true }).metadata();
  assert.equal(m.format, "gif");
  assert.equal(m.width, J.LARGURA_DA_JANELA);
  assert.equal(m.pageHeight, J.ALTURA_DA_JANELA);
  assert.ok((m.pages ?? 1) > 1, "tem que ser animado");
  assert.ok(d.imagem.length < 3 * 1024 * 1024, `GIF de ${(d.imagem.length / 1048576).toFixed(1)} MB`);
});

test("a cena da paisagem (arte do lote 44): a cidade nas pontas, o caminho pela distância", () => {
  assert.equal(J.cenaDa("origem", { distancia: "longe" }, "tokyo", false), "tokyo");
  assert.equal(J.cenaDa("caminho", { distancia: "perto" }, "kyoto", false), "bairro");
  assert.equal(J.cenaDa("caminho", { distancia: "longe" }, "kyoto", false), "campo");
  assert.equal(J.cenaDa("caminho", { distancia: "muito" }, "sapporo", false), "mar");
  assert.equal(J.cenaDa("caminho", { distancia: "muito" }, "sapporo", true), "neve");
  assert.equal(J.cenaDa("tunel", { distancia: "muito" }, "sapporo", false), "tunel");
});

test("a estação pelo mês do Japão: inverno de dezembro a fevereiro", () => {
  assert.equal(J.estacaoDa(new Date("2026-12-10T12:00:00Z")), "inverno");
  assert.equal(J.estacaoDa(new Date("2027-02-27T12:00:00Z")), "inverno");
  assert.equal(J.estacaoDa(new Date("2026-11-30T16:00:00Z")), "inverno"); // já é 1º de dezembro no Japão
  assert.equal(J.estacaoDa(new Date("2026-11-29T12:00:00Z")), "resto");
  assert.equal(J.estacaoDa(new Date("2027-03-01T12:00:00Z")), "resto");
});
