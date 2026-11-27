// Regressões da rodada de testes de 26/11: cada teste prende um erro achado (MiCoin com ponto, gestação depois de terminar,
// troca de personagem com cidade, investimentos e dívida, missão de presente só com presente, e o ciclo de importação).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const J = await import("../src/sistemas/empregos.ts");
const L = await import("../src/sistemas/emprestimos.ts");
const I = await import("../src/sistemas/investimentos.ts");
const R = await import("../src/sistemas/relacionamentos.ts");
const F = await import("../src/sistemas/familia.ts");
const M = await import("../src/sistemas/missoes.ts");
const { registrarPresente } = await import("../src/sistemas/afinidade.ts");
const { fracao } = await import("../src/sistemas/investir-telas.ts");
const { LOCAIS } = await import("../src/sistemas/viagem.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS, mochilaDe, darDoCatalogo } = await import("../src/sistemas/mochila.ts");

const DIA = 24 * 60 * 60 * 1000;
const t0 = Date.UTC(2026, 10, 26, 15);
const [A, B, C] = ["300000000000000001", "300000000000000002", "300000000000000003"];
const ficha = (u: string, nome: string, sexo: "masculino" | "feminino" | "intersexo" = "feminino") => FICHAS.gravar(u, {
  usuario: u, nome, sexo, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "hanazono", raca: "humano", idade: 25,
  atributos: { corpo: 9, destreza: 9, mental: 9, social: 9 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0",
});
const dar = (u: string, id: string, q = 1) => { const r = darDoCatalogo(mochilaDe(u), id, q); assert.ok(r.ok); MOCHILAS.gravar(u, r.mochila); };
E.ligarEconomia();
for (const [u, n, s] of [[A, "Akemi", "feminino"], [B, "Haru", "masculino"], [C, "Mei", "feminino"]] as const) { ficha(u, n, s); E.creditarPersonagem(u); }

test("MiCoin: \"1.5\" e \"1,5\" são 1,5 moeda (antes \"1.5\" virava 15 e vendia tudo)", () => {
  assert.equal(fracao("1.5"), 1.5);
  assert.equal(fracao("1,5"), 1.5);
  assert.equal(fracao("0.25"), 0.25);
});

test("filho: só casal com masculino e feminino (ou intersexo); separados, a gestação continua e só a mãe assume", () => {
  R.RELACOES.gravar([A, C].sort().join(":"), { status: "casamento", desde: t0 });
  assert.match((F.pedirFilho(A, C, t0) as { erro: string }).erro, /sexo masculino/, "duas de sexo feminino, sem intersexo");
  assert.equal(F.maeDoCasal(B, A), A, "a mãe é quem tem sexo feminino");
  R.RELACOES.gravar([A, B].sort().join(":"), { status: "casamento", desde: t0 });
  assert.ok(F.pedirFilho(B, A, t0).ok);
  assert.ok(F.responderFilho(A, B, true, t0).ok);
  assert.ok(R.terminar(A, B, t0 + DIA).ok);
  assert.equal(F.nascimentos(t0 + 8 * DIA), 1, "a gestação continuou");
  const [, v] = F.vagasAbertas().find(([, x]) => x.pais.includes(A))!;
  assert.equal(F.soAMae(v), A, "separados: só a mãe pode assumir");
  F.VAGAS.todos().forEach(([id]) => F.VAGAS.apagar(id));
});

test("missão de presente: só presente de verdade conta (/dar de só dinheiro não)", () => {
  const antes = M.contagemDoDia(A, t0).presente ?? 0;
  registrarPresente(A, B, [], t0);
  registrarPresente(A, B, ["onigiri"], t0);
  assert.equal(M.contagemDoDia(A, t0).presente ?? 0, antes, "sem item de afinidade não conta");
  registrarPresente(A, B, ["rosa"], t0);
  assert.equal(M.contagemDoDia(A, t0).presente ?? 0, antes + 1);
});

test("troca de personagem: filho na cidade da ficha, investimentos no espólio, dívida paga primeiro", () => {
  // O casal tem um filho esperando.
  R.RELACOES.gravar([A, B].sort().join(":"), { status: "casamento", desde: t0 });
  assert.ok(F.pedirFilho(A, B, t0 + 2 * DIA).ok);
  assert.ok(F.responderFilho(B, A, true, t0 + 2 * DIA).ok);
  assert.equal(F.nascimentos(t0 + 10 * DIA), 1);
  const [vaga] = F.vagasAbertas()[0]!;
  // Mei: viajando, com poupança e um empréstimo.
  dar(C, "celular_popular");
  J.contratar(C, "konbini", { forcar: true });
  E.mover("mibank", `banco:${C}`, 20_000, "admin", "teste");
  assert.ok(I.guardarNaPoupanca(C, 5_000).ok);
  assert.ok(L.pegar(C, 3_000, 2, t0).ok);
  const deve = L.emprestimoDe(C)!.restante;
  LOCAIS.gravar(C, { cidade: "osaka", viagem: { destino: "sapporo", meio: "trem", saiu: t0, chega: t0 + DIA } });
  const total = E.saldoDaConta(C) + E.saldoDe(`carteira:${C}`) + E.saldoDe(`investimento:${C}`);
  const r = F.trocarDePersonagem(C, vaga, FICHAS.pegar(C)!);
  assert.ok(r.ok);
  assert.equal(LOCAIS.pegar(C), null, "a localização do antigo (e a viagem) não passa");
  assert.equal(E.saldoDe(`investimento:${C}`), 0, "investimentos viraram dinheiro");
  assert.equal(L.emprestimoDe(C), null, "a dívida foi paga pelo espólio");
  const imposto = r.ok ? r.imposto : 0;
  assert.equal(imposto, Math.floor((total - deve) * F.IMPOSTO_DA_HERANCA), "o imposto inclui o que estava investido");
  assert.equal(E.auditoria().diferenca, 0);
});

test("o guia do começo e o /guia carregam sozinhos (sem o ciclo de importação)", () => {
  for (const f of ["src/guias/comeco.ts", "src/comandos/guia.ts"]) {
    const saida = execFileSync(process.execPath, ["-e", `import('./${f}').then(()=>console.log('ok')).catch(e=>console.log('ERRO '+e.message))`], { env: { ...process.env, MIDARA_BANCO: ":memory:" }, encoding: "utf8" });
    assert.match(saida, /ok/, `${f}: ${saida}`);
  }
});

test("árvore: o lado do cônjuge (sogros, cunhados e enteados)", () => {
  // Pai e Mãe de B; Irmão de B; Enteado: filho de B com outra pessoa. A casada com B.
  F.ARVORE.gravar(B, { pais: ["sogro-1", "sogra-1"] });
  F.ARVORE.gravar("cunhado-1", { pais: ["sogro-1", "sogra-1"], nome: "Kenji", npc: true });
  F.ARVORE.gravar("enteado-1", { pais: [B, "outra"], nome: "Yui", npc: true });
  R.RELACOES.gravar([A, B].sort().join(":"), { status: "casamento", desde: t0 });
  const g = Object.fromEntries(F.parentesDe(A).map(([ids, papel]) => [papel, ids]));
  assert.deepEqual(g["Sogro(a)"]!.sort(), ["sogra-1", "sogro-1"]);
  assert.ok(g["Cunhado(a)"]!.includes("cunhado-1"));
  assert.deepEqual(g["Enteado(a)"], ["enteado-1"]);
});

test("híbrido de híbrido: o pai híbrido passa um dos dois lados", async () => {
  const { racaDoFilho } = await import("../src/data/racas.ts");
  assert.equal(racaDoFilho("hibrido:elfo+humano", "humano", () => 0), "hibrido:elfo+humano", "lado elfo: meio-elfo");
  assert.equal(racaDoFilho("hibrido:elfo+humano", "humano", () => 0.99), "humano", "lado humano: humano");
});

test("encontro: os dois precisam estar na cidade do lugar", () => {
  LOCAIS.gravar(A, { cidade: "tokyo" });
  LOCAIS.gravar(B, { cidade: "osaka" });
  assert.match((R.convidarEncontro(A, B, "canal", "Aquário", "tokyo", t0) as { erro: string }).erro, /não está nessa cidade/);
  LOCAIS.gravar(B, { cidade: "tokyo", viagem: { destino: "osaka", meio: "trem", saiu: t0, chega: t0 + DIA } });
  assert.equal(R.convidarEncontro(A, B, "canal", "Aquário", "tokyo", t0).ok, false, "viajando também não");
  LOCAIS.gravar(B, { cidade: "tokyo" });
  assert.ok(R.convidarEncontro(A, B, "canal", "Aquário", "tokyo", t0).ok);
});

test("troca de personagem: os posts do antigo ficam com o nome dele (não viram do filho nem somem)", async () => {
  const { POSTS } = await import("../src/sistemas/celular/dados.ts");
  ficha("400000000000000009", "Rin");
  const u = "400000000000000009";
  POSTS.gravar("post-rin", { autor: u, legenda: "oi", foto: null, canal: "c", mensagem: "m", curtidas: [], comentarios: [], em: t0 });
  F.VAGAS.gravar("vaga-rin", { pais: [A, B], raca: "humano", criada: t0 });
  const r = F.trocarDePersonagem(u, "vaga-rin", FICHAS.pegar(u)!);
  assert.ok(r.ok);
  const p = POSTS.pegar("post-rin");
  assert.ok(p, "o post continua");
  assert.ok(p!.autor.startsWith("npc:") && p!.nomeDoAutor === "Rin");
});
