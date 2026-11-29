// Mapas dos canais (protótipo, 29/11/2026): toda planta tem 20 × 12 casas com letras conhecidas, o canal existe e o desenho sai.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COLUNAS, LINHAS, MAPAS, letraConhecida } from "../src/data/mapas.ts";
import { CIDADES, ESCOLAS } from "../src/data/cidades.ts";
import { desenharMapa } from "../src/ui/mapa-imagem.ts";

const canais = new Set([...CIDADES, ...ESCOLAS].flatMap((c) => c.lugares.map((l) => l.slug)));

test("planta: 12 linhas de 20 letras conhecidas, num canal que existe", () => {
  for (const m of Object.values(MAPAS)) {
    assert.ok(canais.has(m.canal), `${m.canal}: não é um lugar de cidades.ts`);
    assert.equal(m.planta.length, LINHAS, m.canal);
    m.planta.forEach((l, i) => {
      assert.equal([...l].length, COLUNAS, `${m.canal} linha ${i + 1}`);
      for (const c of l) assert.ok(letraConhecida(c), `${m.canal} linha ${i + 1}: letra "${c}"`);
    });
  }
});

test("o mapa desenha de dia, à noite e na visão da luta", async () => {
  const m = Object.values(MAPAS)[0]!;
  for (const v of [{ periodo: "dia" as const }, { periodo: "noite" as const, quebrados: ["A1"] }, { periodo: "tarde" as const, tatico: true }]) {
    const img = await desenharMapa({ mapa: m, cidade: "X", hora: "12:00", corNumero: 0x9ccfb8, tokens: [{ col: 1, lin: 1, nome: "Teste", foto: null, cor: "#8FC7E8" }], ...v });
    assert.ok(img.length > 1000);
  }
});

test("luz marcada na arte só em casa de objeto com luz, e todo objeto com luz da cena pintada tem a sua", async () => {
  const { OBJETOS, casasDo, nomeDaCasa } = await import("../src/data/mapas.ts");
  for (const m of Object.values(MAPAS)) {
    const comLuz = casasDo(m).filter((c) => c.objeto && "luz" in OBJETOS[c.objeto]).map((c) => nomeDaCasa(c.col, c.lin));
    for (const casa of Object.keys(m.luzes ?? {})) assert.ok(comLuz.includes(casa), `${m.canal}: luz em ${casa}, que não tem objeto com luz`);
    if (m.pintado) for (const casa of comLuz) assert.ok(m.luzes?.[casa], `${m.canal}: falta marcar a lâmpada de ${casa} na arte`);
  }
});
