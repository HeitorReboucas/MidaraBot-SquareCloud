// A 🍳 cozinha na Activity do Discord (src/atividade/): a tela inicial segura o relógio até o Começar, os cliques passam
// pelo MESMO motor dos minigames, a dupla joga na vez certa e os dois veem o fim, o site só serve o que deve (e pede
// sessão), e a página montada está em dia com o código.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

process.env.MIDARA_BANCO = ":memory:";
process.env.ATIVIDADE_DEMO = "1";
const { comecarTesteNaAtividade, comecarNaCozinha, estadoDaCozinha, jogarNaCozinha, abreNaAtividade, lembrarPessoa, atualizarInstancia, imagemGuardada } = await import("../src/atividade/cozinha.ts");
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

test("tela inicial: o relógio só corre depois do Começar (e só uma vez)", async () => {
  const u = "relogio";
  const p = comecarTesteNaAtividade(u, "cozinha_gyudon", 1_000)!;
  assert.equal(p.esperando, true);
  // Olhar (e recarregar) não arma, e clicar antes de começar não joga.
  const inicial = comoJogo(estadoDaCozinha(u, 200_000));
  assert.equal(inicial.esperando, true);
  assert.equal(inicial.segundos, p.segundos);
  assert.equal(comoJogo(await jogarNaCozinha(u, "tirar", 200_100)).rodada, 0);
  assert.equal(M.PARTIDAS.pegar(u)!.esperando, true);
  const v = comoJogo(comecarNaCozinha(u, undefined, 210_000));
  assert.equal(v.esperando, false);
  assert.equal(v.inicio, 210_000);
  assert.equal(v.prazo, 210_000 + p.segundos * 1000);
  // Começar de novo (dois cliques) não reinicia o relógio.
  assert.equal(comoJogo(comecarNaCozinha(u, undefined, 215_000)).inicio, 210_000);
});

test("a rotina espera a tela inicial por 15 min antes de dar como largada", () => {
  const u = "carregando";
  const p = comecarTesteNaAtividade(u, "cozinha_curry_caseiro", 0)!;
  assert.deepEqual(M.abandonadas(p.prazo + M.TOLERANCIA_MS + 10 * 60_000).filter((x) => x.usuario === u), []);
  assert.equal(M.abandonadas(p.prazo + M.TOLERANCIA_MS + 16 * 60_000).filter((x) => x.usuario === u).length, 1);
});

test("os cliques passam pelo motor: rodada certa, erro com motivo, clique inválido não muda nada, fim com placar", async () => {
  const u = "jogando";
  comecarTesteNaAtividade(u, "cozinha_curry_caseiro", 0);
  let v = comoJogo(comecarNaCozinha(u, undefined, 1_000));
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
  // O fim não espera o desenho do prato (segundos no servidor): a tela sai já, a imagem chega pelo endereço.
  const t0 = performance.now();
  const fim = await jogarNaCozinha(u, "tirar", v.inicio + v.dados.espera * 1000);
  assert.ok(performance.now() - t0 < 1200, `o fim demorou ${Math.round(performance.now() - t0)} ms`);
  assert.equal(fim.tipo, "fim");
  if (fim.tipo !== "fim") return;
  assert.equal(fim.nota, "bom");
  assert.equal(fim.acertos, 2);
  assert.equal(fim.modo, "teste");
  assert.match(fim.imagem ?? "", /^api\/imagem\/[\w-]+$/);
  const prato = await imagemGuardada(fim.imagem!.split("/").pop()!);
  assert.match(prato?.tipo ?? "", /^image\/(gif|png)$/);
  assert.ok((prato?.dados.length ?? 0) > 10_000);
  // Acabou: nada para jogar.
  assert.equal(estadoDaCozinha(u).tipo, "nada");
});

test("o tempo acaba pelo relógio do bot: 'tempo' antes do prazo não faz nada", async () => {
  const u = "atrasado";
  comecarTesteNaAtividade(u, "cozinha_nabe", 0);
  const v = comoJogo(comecarNaCozinha(u, undefined, 0));
  assert.equal(comoJogo(await jogarNaCozinha(u, "tempo", v.prazo - 10)).rodada, 0);
  const depois = comoJogo(await jogarNaCozinha(u, "tempo", v.prazo + 10));
  assert.equal(depois.rodada, 1);
  assert.match(depois.recado?.frase ?? "", /tempo/i);
});

test("em dupla: a sala mostra quem entrou, o chamado joga a etapa 2, o bot recusa quem não é da vez e os dois veem o fim", async () => {
  const [ana, bia, caio] = ["dupla-ana", "dupla-bia", "dupla-caio"];
  lembrarPessoa(ana, "Ana", null);
  lembrarPessoa(bia, "Bia", null);
  lembrarPessoa(caio, "Caio", null);
  const t = 5_000_000;
  comecarTesteNaAtividade(ana, "cozinha_curry_caseiro", t);
  estadoDaCozinha(ana, t, "sala-1");
  // Quem entrou depois vê a receita de quem vai cozinhar, esperando ser chamado.
  const daSala = estadoDaCozinha(bia, t + 100, "sala-1");
  assert.equal(daSala.tipo, "sala");
  if (daSala.tipo === "sala") assert.equal(daSala.anfitriao.nome, "Ana");
  // Caio está em outro jogo: aparece, mas não pode ser chamado.
  comecarTesteNaAtividade(caio, "cozinha_nabe", t);
  estadoDaCozinha(caio, t + 100, "sala-1");
  const inicial = comoJogo(estadoDaCozinha(ana, t + 200, "sala-1"));
  assert.deepEqual(inicial.sala!.map((x) => [x.nome, x.pode]).sort(), [["Bia", true], ["Caio", false]]);
  assert.equal(inicial.podeChamar, true);
  assert.equal(comoJogo(comecarNaCozinha(ana, caio, t + 300)).recado?.tipo, "erro");
  assert.equal(comoJogo(comecarNaCozinha(ana, "ninguem", t + 300)).recado?.tipo, "erro");
  assert.equal(M.PARTIDAS.pegar(ana)!.esperando, true);
  // Chamou a Bia: a partida começa e a Bia passa a ver a mesma cozinha.
  let v = comoJogo(comecarNaCozinha(ana, bia, t + 400));
  assert.equal(v.dupla?.vez, ana);
  const daBia = comoJogo(estadoDaCozinha(bia, t + 500, "sala-1"));
  assert.equal(daBia.dupla?.eu, bia);
  assert.equal(daBia.inicio, v.inicio);
  // Etapa 1 é da Ana: a Bia clicando não muda nada.
  const recusado = comoJogo(await jogarNaCozinha(bia, certos(v)[0]!, t + 600));
  assert.equal(recusado.recado?.tipo, "info");
  assert.match(recusado.recado!.frase, /vez de Ana/);
  assert.deepEqual(recusado.dados, v.dados);
  for (const x of certos(v)) v = comoJogo(await jogarNaCozinha(ana, x, t + 700));
  assert.equal(v.rodada, 1);
  assert.equal(v.dupla?.vez, bia);
  // Etapa 2 é da Bia: agora a Ana é recusada, e a Bia joga.
  assert.equal(comoJogo(await jogarNaCozinha(ana, "provar", v.inicio + 100)).rodada, 1);
  let b = comoJogo(estadoDaCozinha(bia, v.inicio + 100));
  for (const x of certos(b)) b = comoJogo(await jogarNaCozinha(bia, x, v.inicio + 200));
  assert.equal(b.rodada, 2);
  assert.equal(b.dupla?.vez, ana);
  // Etapa 3 (o fogo) é da Ana; no fim, os dois veem o prato.
  const fim = await jogarNaCozinha(ana, "tirar", b.inicio + b.dados.espera * 1000);
  assert.equal(fim.tipo, "fim");
  if (fim.tipo === "fim") {
    assert.equal(fim.acertos, 3);
    assert.equal(fim.com, "Bia");
  }
  const fimDaBia = estadoDaCozinha(bia, b.inicio + b.dados.espera * 1000 + 500);
  assert.equal(fimDaBia.tipo, "fim");
  if (fimDaBia.tipo === "fim") assert.equal(fimDaBia.com, "Ana");
});

test("a sala vem do Discord: quem cozinha some da marcação da página (Discord sem foco) e quem entra ainda o acha", async () => {
  const [anfitriao, convidado] = ["111111111111111111", "222222222222222222"];
  const t = 9_000_000;
  const antes = { fetch: globalThis.fetch, id: process.env.DISCORD_CLIENT_ID, token: process.env.DISCORD_TOKEN };
  process.env.DISCORD_CLIENT_ID = "999";
  process.env.DISCORD_TOKEN = "token-de-teste";
  const pedidos: string[] = [];
  globalThis.fetch = (async (url: string | URL | Request) => {
    const u = String(url);
    pedidos.push(u);
    if (u.includes("/activity-instances/")) return Response.json({ instance_id: "i-1", users: [anfitriao, convidado] });
    if (u.endsWith(`/users/${convidado}`)) return Response.json({ username: "bia", global_name: "Bia", avatar: null });
    return new Response("{}", { status: 404 });
  }) as typeof fetch;
  try {
    lembrarPessoa(anfitriao, "Akemi", null);
    comecarTesteNaAtividade(anfitriao, "cozinha_curry_caseiro", t);
    estadoDaCozinha(anfitriao, t, "i-1");
    // 5 min sem a página do anfitrião perguntar nada; o convidado entra agora.
    const depois = t + 5 * 60_000;
    estadoDaCozinha(convidado, depois, "i-1");
    await atualizarInstancia("i-1", depois);
    assert.ok(pedidos.some((x) => x.includes("/applications/999/activity-instances/i-1")));
    const v = estadoDaCozinha(convidado, depois, "i-1");
    assert.equal(v.tipo, "sala", JSON.stringify(v));
    // E o anfitrião vê a Bia (o nome veio do /users do bot, antes dela fazer login).
    const inicial = comoJogo(estadoDaCozinha(anfitriao, depois + 100));
    assert.deepEqual(inicial.sala?.map((x) => x.nome), ["Bia"]);
    // Perguntar de novo logo em seguida não chama o Discord outra vez.
    const n = pedidos.length;
    await atualizarInstancia("i-1", depois + 500);
    assert.equal(pedidos.length, n);
  } finally {
    globalThis.fetch = antes.fetch;
    if (antes.id === undefined) delete process.env.DISCORD_CLIENT_ID; else process.env.DISCORD_CLIENT_ID = antes.id;
    if (antes.token === undefined) delete process.env.DISCORD_TOKEN; else process.env.DISCORD_TOKEN = antes.token;
  }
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
    // O .js e o .css vão com a versão no endereço (o Cloudflare da Square Cloud os guarda por 31 dias).
    const pagina = await (await fetch(`${base}/`)).text();
    assert.match(pagina, /src="cozinha\.js\?v=[\w-]{10}"/);
    assert.match(pagina, /href="estilo\.css\?v=[\w-]{10}"/);
    assert.equal(await status(`/${/src="(cozinha\.js\?v=[\w-]+)"/.exec(pagina)![1]}`), 200);
    assert.equal(await status("/cozinha.js"), 200);
    assert.equal(await status("/estilo.css"), 200);
    assert.equal(await status("/arte/cozinha/panela_cima.webp"), 200);
    assert.equal(await status("/arte/ing/ovo.webp"), 200);
    assert.equal(await status("/arte/cozinha/..%2F..%2Fpackage.webp"), 404);
    assert.equal(await status("/arte/rp/qualquer.webp"), 404);
    // Os ícones do lote 38, pedidos pelo nome (docs/pedidos-emoji/lote-38-atividade.md).
    for (const n of ["musica", "som", "mudo", "provar", "ficha_da_receita", "teste_da_equipe"]) assert.equal(await status(`/arte/rp/${n}.webp`), 200, n);
    assert.equal(await status("/package.json"), 404);
    assert.equal(await status("/api/estado"), 401);
    assert.equal(await status("/api/comecar", { method: "POST" }), 401);
    assert.equal(await status("/musica.mp3"), 200);
    assert.equal(await status("/arte/avatar/123456789012345678.webp"), 404);
    // O login de demonstração (só com ATIVIDADE_DEMO=1) e uma partida pela API.
    const r = await fetch(`${base}/api/token`, { method: "POST", body: JSON.stringify({ code: "demo" }) });
    const { sessao } = (await r.json()) as { sessao: string };
    comecarTesteNaAtividade(USUARIO_DEMO, "cozinha_tamagoyaki");
    const v = (await (await fetch(`${base}/api/estado`, { headers: { Authorization: `Bearer ${sessao}` } })).json()) as Vista;
    assert.equal(v.tipo, "jogo");
    // A dupla pela API: a outra pessoa de mentira (a outra aba) entra na mesma sala e é chamada.
    const auth = { Authorization: `Bearer ${sessao}` };
    const ana = (await (await fetch(`${base}/api/token`, { method: "POST", body: JSON.stringify({ code: "demo:ana" }) })).json()) as { sessao: string };
    const daAna = { Authorization: `Bearer ${ana.sessao}` };
    await fetch(`${base}/api/estado?sala=teste-http`, { headers: auth });
    const sala = (await (await fetch(`${base}/api/estado?sala=teste-http`, { headers: daAna })).json()) as Vista;
    assert.equal(sala.tipo, "sala");
    const comecou = (await (await fetch(`${base}/api/comecar`, { method: "POST", headers: auth, body: JSON.stringify({ com: "demo-ana" }) })).json()) as Vista;
    assert.equal(comecou.tipo === "jogo" && comecou.esperando, false);
    assert.equal(comecou.tipo === "jogo" ? comecou.dupla?.parceiro.nome : null, "Ana");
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
