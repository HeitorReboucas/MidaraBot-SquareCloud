// Bot já ligado? Só se o número salvo for MESMO outro bot (Square Cloud reaproveita números ao reiniciar).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ehOutroBot, type Ambiente } from "../src/sistemas/instancia.ts";

const amb = (vivos: Record<number, string | null>): Ambiente => ({
  eu: 20, acima: [12, 5, 1],
  vivo: (pid) => pid in vivos,
  comando: (pid) => vivos[pid] ?? null,
});

test("número salvo reaproveitado por outro programa não trava a ligada", () => {
  // O caso da Square Cloud: "processo 12" é o shell que inicia o bot (o pai).
  assert.equal(ehOutroBot(12, amb({ 12: "sh -c node --env-file-if-exists=.env src/index.ts" })), false);
  assert.equal(ehOutroBot(20, amb({ 20: "node src/index.ts" })), false, "o próprio processo");
  // Supervisor acima do pai (avô), também com "index.ts" no comando.
  assert.equal(ehOutroBot(5, amb({ 5: "squarecloud-runner node --env-file-if-exists=.env src/index.ts" })), false, "avô");
  assert.equal(ehOutroBot(7, amb({ 7: "/usr/bin/tini -- npm start" })), false, "programa que não é o bot");
  assert.equal(ehOutroBot(99, amb({})), false, "processo morto");
  assert.equal(ehOutroBot(Number("lixo"), amb({})), false, "arquivo estragado");
});

test("outro bot de verdade no ar continua bloqueando", () => {
  assert.equal(ehOutroBot(33, amb({ 33: "node --env-file=.env src/index.ts" })), true);
  assert.equal(ehOutroBot(33, amb({ 33: null })), true, "sem /proc (Windows): vivo basta");
});
