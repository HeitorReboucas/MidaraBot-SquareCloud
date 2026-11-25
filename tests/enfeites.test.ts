// Os enfeites não podem quebrar o markdown do Discord nem virar emoji colorido,
// e as linhas precisam caber no celular (skill container-discord).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ARTES, CABECALHOS, CHUVAS, DIVISORIAS, KAOMOJIS, MARCADORES, MOLDURAS, ORNAMENTOS, RODAPES, fancy, moldura } from "../src/ui/enfeites.ts";

const MARKDOWN = /[*_~`|\\<>[\]#]/;
// Caracteres que o Discord pode desenhar como emoji colorido.
const VIRA_EMOJI = /[♥❤☺☁☀❄✨⭐✉☕♨✂✔▪▫]/u;

const todos = [
  ...Object.values(ORNAMENTOS).flat(),
  ...Object.values(DIVISORIAS),
  ...Object.values(MOLDURAS).flatMap((m) => [m.topo, m.base]),
  ...Object.values(MARCADORES),
  ...Object.values(KAOMOJIS).flat(),
  ...CHUVAS,
  ...Object.values(ARTES).flat(),
  ...Object.values(CABECALHOS),
  ...RODAPES,
];

test("nenhum enfeite tem caractere de markdown", () => {
  for (const e of todos) assert.ok(!MARKDOWN.test(e), `markdown em: ${e}`);
});

test("nenhum enfeite vira emoji colorido", () => {
  for (const e of todos) assert.ok(!VIRA_EMOJI.test(e), `vira emoji: ${e}`);
});

test("divisórias e molduras cabem no celular (<= 26 caracteres)", () => {
  const linhas = [...Object.values(DIVISORIAS), ...Object.values(MOLDURAS).flatMap((m) => [m.topo, m.base])];
  for (const l of linhas) assert.ok([...l].length <= 26, `longa (${[...l].length}): ${l}`);
});

test("nenhuma linha de enfeite começa com algo que o markdown transforma em lista ou citação", () => {
  for (const e of todos) for (const l of e.split("\n")) assert.ok(!/^(- |\d+\. |> |-# )/.test(l), `começo perigoso: ${l}`);
});

test("moldura recua com espaço braille e fecha com a base", () => {
  const m = moldura("laco", ["oi"]).split("\n");
  assert.equal(m.length, 3);
  assert.ok(m[1].startsWith("⠀"));
});

test("fancy troca letras pelo negrito matemático", () => {
  assert.equal(fancy("Ab"), "𝐀𝐛");
});
