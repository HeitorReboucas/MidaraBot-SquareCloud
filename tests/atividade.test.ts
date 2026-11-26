// A 🍳 cozinha na Activity do Discord (src/atividade/): o relógio espera a página abrir, os cliques passam pelo
// MESMO motor dos minigames, o site só serve o que deve (e pede sessão), e a página montada está em dia com o código.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

process.env.MIDARA_BANCO = ":memory:";
process.env.ATIVIDADE_DEMO = "1";
const { comecarTesteNaAtividade, estadoDaCozinha, jogarNaCozinha, abreNaAtividade } = await import("../src/atividade/cozinha.ts");
const { atender, abrirSessao, usuarioDaSessao, USUARIO_DEMO } = await import("../src/atividade/servidor.ts");
const M = await import("../src/sistemas/minigames/motor.ts");
const { RECEITAS } = await import("../src/data/comodos.ts");
import type { Vista, VistaDoJogo } from "../src/atividade/tipos.ts";

const comoJogo = (v: Vista): VistaDoJogo => {
  assert.equal(v.tipo, "jogo", JSON.stringify(v));
  return v as VistaDoJogo;
};

/** Os cliques certos da etapa de agora (fogo e frigideira dependem do relógio: o teste passa o `agora`). */
function certos(v: VistaDoJogo): string[] {
  const d = v.dados;
  switch (d.etapas[v.rodada]) {
    case "cesta": return v.receita.map((id) => `p${d.mesa.indexOf(id)}`);
    case "cortar": return d.cortes.flatMap((c) => [...Array<string>(c.pedacos - 1).fill("cortar"), "pronto"]);
    case "panela": return [...d.ordem.map((_, k) => `o${k}`), ...Array<string>(d.precisa).fill("mexer"), "tampar"];
    case "temperar": return [...d.pede.flatMap((n, k) => Array<string>(n).fill(`t${k}`)), "provar"];
    default: return [];
  }
}

test("só as receitas da cozinha abrem na Activity", () => {
  for (const r of RECEITAS) assert.ok(abreNaAtividade(`cozinha_${r.item}`), r.item);
  assert.equal(abreNaAtividade("farmacia"), false);
  assert.equal(comecarTesteNaAtividade("x", "farmacia"), null);
});

test("o relógio só começa quando a página abre (e só na primeira vez)", () => {
  const u = "relogio";
  const p = comecarTesteNaAtividade(u, "cozinha_gyudon", 1_000)!;
  assert.equal(p.esperando, true);
  // Só olhar não arma; e a partida esperando não é dada como largada.
  assert.equal(estadoDaCozinha(u, 200_000, false).tipo, "jogo");
  assert.equal(M.PARTIDAS.pegar(u)!.esperando, true);
  const v = comoJogo(estadoDaCozinha(u, 200_000));
  assert.equal(v.inicio, 200_000);
  assert.equal(v.prazo, 200_000 + p.segundos * 1000);
  assert.equal(M.PARTIDAS.pegar(u)!.esperando, undefined);
  // Recarregar a página não reinicia o relógio.
  assert.equal(comoJogo(estadoDaCozinha(u, 205_000)).inicio, 200_000);
});

test("a rotina dá 2 min a mais para a página carregar", () => {
  const u = "carregando";
  const p = comecarTesteNaAtividade(u, "cozinha_curry_caseiro", 0)!;
  assert.deepEqual(M.abandonadas(p.prazo + M.TOLERANCIA_MS + 60_000).filter((x) => x.usuario === u), []);
  assert.equal(M.abandonadas(p.prazo + M.TOLERANCIA_MS + 3 * 60_000).filter((x) => x.usuario === u).length, 1);
});

test("os cliques passam pelo motor: rodada certa, erro com motivo, clique inválido não muda nada, fim com placar", async () => {
  const u = "jogando";
  comecarTesteNaAtividade(u, "cozinha_curry_caseiro", 0);
  let v = comoJogo(estadoDaCozinha(u, 1_000));
  // Clique que não existe: a mesma tela.
  assert.equal(comoJogo(await jogarNaCozinha(u, "../x", 1_100)).rodada, 0);
  // Rodada 1 certinha (cesta ou cortar).
  for (const x of certos(v)) v = comoJogo(await jogarNaCozinha(u, x, 1_200));
  assert.equal(v.rodada, 1);
  assert.equal(v.acertos, 1);
  assert.equal(v.acertou, true);
  // Rodada 2: erra de propósito (provar/tampar sem nada).
  const errado = v.dados.etapas[1] === "temperar" ? "provar" : "tampar";
  v = comoJogo(await jogarNaCozinha(u, errado, v.inicio + 500));
  assert.equal(v.rodada, 2);
  assert.equal(v.recado?.tipo, "erro");
  assert.ok(v.recado!.frase.length > 3);
  // Rodada 3, o fogo: tira no ponto.
  assert.equal(v.dados.etapas[2], "fogo");
  const fim = await jogarNaCozinha(u, "tirar", v.inicio + v.dados.espera * 1000);
  assert.equal(fim.tipo, "fim");
  if (fim.tipo !== "fim") return;
  assert.equal(fim.nota, "bom");
  assert.equal(fim.acertos, 2);
  assert.equal(fim.modo, "teste");
  assert.match(fim.imagem ?? "", /^api\/imagem\/[\w-]+$/);
  // Acabou: nada para jogar.
  assert.equal(estadoDaCozinha(u).tipo, "nada");
});

test("o tempo acaba pelo relógio do bot: 'tempo' antes do prazo não faz nada", async () => {
  const u = "atrasado";
  comecarTesteNaAtividade(u, "cozinha_nabe", 0);
  const v = comoJogo(estadoDaCozinha(u, 0));
  assert.equal(comoJogo(await jogarNaCozinha(u, "tempo", v.prazo - 10)).rodada, 0);
  const depois = comoJogo(await jogarNaCozinha(u, "tempo", v.prazo + 10));
  assert.equal(depois.rodada, 1);
  assert.match(depois.recado?.frase ?? "", /tempo/i);
});

test("sessões: abrem, valem só com Bearer e expiram", () => {
  const s = abrirSessao("fulano", 0);
  assert.equal(usuarioDaSessao(`Bearer ${s}`, 1_000), "fulano");
  assert.equal(usuarioDaSessao(s, 1_000), null);
  assert.equal(usuarioDaSessao("Bearer outra", 1_000), null);
  assert.equal(usuarioDaSessao(`Bearer ${s}`, 7 * 60 * 60_000), null);
});

test("o site: página, arte, API com sessão, e nada de caminho solto", async () => {
  const servidor = createServer((req, res) => void atender(req, res));
  await new Promise<void>((ok) => servidor.listen(0, "127.0.0.1", ok));
  const base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  try {
    const status = async (c: string, init?: RequestInit) => (await fetch(base + c, init)).status;
    assert.equal(await status("/"), 200);
    assert.equal(await status("/cozinha.js"), 200);
    assert.equal(await status("/estilo.css"), 200);
    assert.equal(await status("/arte/cozinha/panela_cima.webp"), 200);
    assert.equal(await status("/arte/ing/ovo.webp"), 200);
    assert.equal(await status("/arte/cozinha/..%2F..%2Fpackage.webp"), 404);
    assert.equal(await status("/arte/rp/qualquer.webp"), 404);
    assert.equal(await status("/package.json"), 404);
    assert.equal(await status("/api/estado"), 401);
    // O login de demonstração (só com ATIVIDADE_DEMO=1) e uma partida pela API.
    const r = await fetch(`${base}/api/token`, { method: "POST", body: JSON.stringify({ code: "demo" }) });
    const { sessao } = (await r.json()) as { sessao: string };
    comecarTesteNaAtividade(USUARIO_DEMO, "cozinha_tamagoyaki");
    const v = (await (await fetch(`${base}/api/estado`, { headers: { Authorization: `Bearer ${sessao}` } })).json()) as Vista;
    assert.equal(v.tipo, "jogo");
    assert.equal(await status("/api/jogar", { method: "POST", headers: { Authorization: `Bearer ${sessao}` }, body: "x".repeat(10_000) }), 200);
  } finally {
    servidor.close();
  }
});

test("a página montada (web/publico/cozinha.js) está em dia com web/cozinha/: rode `npm run atividade`", async () => {
  const esbuild = await import("esbuild");
  const { OPCOES_DA_ATIVIDADE, SAIDA_DA_ATIVIDADE } = await import("../scripts/montar-atividade.ts");
  const r = await esbuild.build({ ...OPCOES_DA_ATIVIDADE, write: false, logLevel: "silent" });
  // O Git do Windows pode trocar a quebra de linha ao baixar: compara sem ela.
  const semCr = (s: string) => s.replace(/\r\n/g, "\n");
  assert.equal(semCr(r.outputFiles[0]!.text), semCr(readFileSync(SAIDA_DA_ATIVIDADE, "utf8")));
});
