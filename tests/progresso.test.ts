// Progressão: XP só de RP, tempo de escrita, curva de níveis, títulos, pontos de atributo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MessageFlags } from "discord.js";

process.env.MIDARA_BANCO = ":memory:";
const {
  textoUtil, xpPorCaracteres, ganhoDaMensagem, nivelDe, xpParaSubir, pontosLivres, tituloDe, cargosDoNivel, NIVEL_MAX, PROGRESSO,
} = await import("../src/sistemas/progresso.ts");
const { porPonto, telaPontos } = await import("../src/sistemas/pontos.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { foraDosLimitesV2, medirV2 } = await import("../src/ui/container.ts");

test("OFF, links, menções e emojis não contam", () => {
  const msg = "*Hana ajeita a franja.* — Bom dia! ((volto já)) [[off]] // isso é off\nhttps://x.com <@123> <:rp_x:999> 🌸";
  assert.equal(textoUtil(msg), "*Hana ajeita a franja.* — Bom dia!");
});

test("XP pelo tamanho tem retorno decrescente e teto de 60", () => {
  assert.equal(xpPorCaracteres(50), 10);
  assert.equal(xpPorCaracteres(300), 24);
  assert.equal(xpPorCaracteres(1000), 44);
  assert.equal(xpPorCaracteres(5000), 60);
});

test("tempo de escrita: abaixo de 50 não vale; colado rápido vale só a parte", () => {
  const t0 = 1_000_000;
  assert.equal(ganhoDaMensagem(49, t0).xp, 0, "curta demais");
  assert.equal(ganhoDaMensagem(1000, t0).xp, 44, "primeira mensagem vale inteira");
  // 1.000 caracteres pedem 4 min a 250/min; passou 2 min: vale o XP de 500.
  const metade = ganhoDaMensagem(1000, t0 + 2 * 60000, t0);
  assert.equal(metade.contados, 500);
  assert.equal(metade.xp, xpPorCaracteres(500));
  assert.equal(ganhoDaMensagem(1000, t0 + 4 * 60000, t0).xp, 44, "deu tempo: vale inteira");
  assert.equal(ganhoDaMensagem(300, t0 + 1000, t0).xp, xpPorCaracteres(4), "segundos depois quase nada");
});

test("níveis: 100 × n por nível, até o 50", () => {
  assert.deepEqual(nivelDe(0), { nivel: 1, noNivel: 0, precisa: 100 });
  assert.equal(nivelDe(99).nivel, 1);
  assert.equal(nivelDe(100).nivel, 2);
  assert.equal(nivelDe(300).nivel, 3);
  const ate50 = Array.from({ length: NIVEL_MAX - 1 }, (_, i) => xpParaSubir(i + 1)).reduce((a, b) => a + b, 0);
  assert.equal(ate50, 122_500);
  assert.equal(nivelDe(ate50 - 1).nivel, 49);
  assert.deepEqual(nivelDe(ate50 * 3), { nivel: 50, noNivel: 0, precisa: 0 });
});

test("títulos e cargos de nível", () => {
  assert.equal(tituloDe(1).nome, "Recém-chegado(a)");
  assert.equal(tituloDe(9).nome, "Morador(a)");
  assert.equal(tituloDe(50).nome, "Patrimônio de Midara");
  assert.deepEqual(cargosDoNivel(4), { novato: true, veterano: false });
  assert.deepEqual(cargosDoNivel(5), { novato: false, veterano: false });
  assert.deepEqual(cargosDoNivel(20), { novato: false, veterano: true });
});

test("pontos: 1 a cada 3 níveis, nunca acima do potencial, dois cliques não gastam dois", async () => {
  FICHAS.gravar("p1", {
    usuario: "p1", nome: "Hana", sexo: "feminino", genero: "mulher", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "elfo", idade: 120,
    atributos: { corpo: 2, destreza: 4, mental: 4, social: 3 }, potencial: { corpo: 3, destreza: 9, mental: 10, social: 5 },
    aprovadaEm: "2026-11-25", aprovadaPor: "0",
  });
  // Nível 10 (4.500 XP): 3 pontos.
  PROGRESSO.gravar("p1", { xp: 4500, pontosGastos: 0 });
  assert.equal(pontosLivres(PROGRESSO.pegar("p1")!), 3);
  assert.ok(porPonto("p1", "corpo").ok);
  assert.equal(porPonto("p1", "corpo").ok, false, "corpo chegou no potencial 3");
  assert.ok(porPonto("p1", "mental").ok);
  assert.ok(porPonto("p1", "mental").ok);
  assert.equal(porPonto("p1", "social").ok, false, "acabaram os pontos");
  const f = FICHAS.pegar("p1")!;
  assert.deepEqual(f.atributos, { corpo: 3, destreza: 4, mental: 6, social: 3 });
  assert.equal(PROGRESSO.pegar("p1")!.pontosGastos, 3);

  const tela = await telaPontos(f);
  assert.ok(tela.flags & MessageFlags.IsComponentsV2);
  assert.deepEqual(foraDosLimitesV2(medirV2(tela.components)), []);
  assert.ok(tela.files?.some((a) => a.name === "pontos.webp"), "a tela dos pontos é imagem (src/ui/pontos-imagem.ts)");
});
