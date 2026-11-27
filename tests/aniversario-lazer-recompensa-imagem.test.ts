// Telas em imagem de 27/11/2026: 🎂 aniversários (calendário dos próximos, do mês e o cartão de parabéns), 🎟️ o ingresso
// do lazer e 🎁 o baú da recompensa de missão. Toda imagem sai DEITADA e com no máximo 820 de altura, nos casos difíceis
// (mês vazio, dia lotado, nome comprido, dupla); e as mensagens continuam um container dentro dos limites do V2.
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";

process.env.MIDARA_BANCO = ":memory:";
const AI = await import("../src/ui/aniversario-imagem.ts");
const LI = await import("../src/ui/lazer-imagem.ts");
const RI = await import("../src/ui/recompensa-imagem.ts");
const AN = await import("../src/sistemas/aniversarios.ts");
const L = await import("../src/sistemas/lazer.ts");
const E = await import("../src/sistemas/economia.ts");
const M = await import("../src/sistemas/missoes.ts");
const H = await import("../src/sistemas/hoje.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { LOCAIS } = await import("../src/sistemas/viagem.ts");
const { foraDosLimitesV2, medirV2 } = await import("../src/ui/container.ts");

const FOTO = "assets/emojis/rp_mascote.png";
const LONGO = "Ren Takahashi da Silva Montenegro de Alcântara";

async function deitada(nome: string, png: Buffer | Promise<Buffer>) {
  const m = await sharp(await png).metadata();
  assert.ok(m.width! > m.height!, `${nome}: deitada (${m.width} × ${m.height})`);
  assert.ok(m.height! <= 820, `${nome}: altura ${m.height} passa de 820`);
}
const cabe = (nome: string, p: { components: Parameters<typeof medirV2>[0]; files?: unknown[] }, anexo: string) => {
  assert.deepEqual(foraDosLimitesV2(medirV2(p.components)), [], nome);
  assert.ok((p.files as { name: string }[] | undefined)?.some((f) => f.name === anexo), `${nome}: anexo ${anexo}`);
};

const ficha = (u: string, nome = u.toUpperCase(), cidade: import("../src/data/cidades.ts").ChaveCidade = "tokyo") => FICHAS.gravar(u, {
  usuario: u, nome, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade, raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0",
});

// ---------------- 🎂 Aniversários ----------------

test("calendário dos próximos: vazio, dia lotado e nomes compridos", async () => {
  const hoje = { ano: 2026, mes: 11, dia: 27 };
  await deitada("próximos vazio", AI.desenharProximos(0xe58bd8, { hoje, pessoas: [], total: 0, seu: null }));
  const pessoas = Array.from({ length: 30 }, (_, k) => ({ nome: k % 2 ? LONGO : `P${k}`, foto: k % 3 ? FOTO : null, em: k < 6 ? 0 : k * 9, data: `${k} de dezembro`, voce: k === 1 }));
  await deitada("próximos lotado", AI.desenharProximos(0xe58bd8, { hoje, pessoas, total: 30, seu: "27 de novembro" }));
  // Hoje num sábado (a grade começa no domingo de 6 dias atrás) e na virada do ano.
  await deitada("próximos virada", AI.desenharProximos(0xe58bd8, { hoje: { ano: 2026, mes: 12, dia: 26 }, pessoas, total: 30, seu: null }));
});

test("calendário do mês: vazio, mês de 6 semanas e dia lotado", async () => {
  await deitada("mês vazio", AI.desenharMes(0xe58bd8, { mes: 2, ano: 2026, porDia: new Map(), total: 0 }));
  // Agosto de 2026 começa num sábado: 6 semanas na grade.
  const porDia = new Map<number, import("../src/ui/aniversario-imagem.ts").PessoaNoCalendario[]>([[1, Array.from({ length: 9 }, (_, k) => ({ nome: k ? `P${k}` : LONGO, foto: FOTO }))], [31, [{ nome: "Hana", foto: null }]]]);
  await deitada("mês de 6 semanas", AI.desenharMes(0xe58bd8, { mes: 8, ano: 2026, porDia, total: 10 }));
});

test("cartão de parabéns: retrato por caminho, por bytes (até ruins) e sem foto; nome comprido", async () => {
  await deitada("parabéns", AI.desenharParabens(0xe58bd8, { nome: "Akemi Kurogane", foto: FOTO, data: "27 de novembro" }));
  await deitada("parabéns bytes", AI.desenharParabens(0xe58bd8, { nome: "Hana", foto: await sharp(FOTO).png().toBuffer(), data: "1 de janeiro" }));
  await deitada("parabéns bytes ruins", AI.desenharParabens(0xe58bd8, { nome: "Hana", foto: Buffer.from("não é imagem"), data: "1 de janeiro" }));
  await deitada("parabéns longo", AI.desenharParabens(0xe58bd8, { nome: LONGO, foto: null, data: "29 de fevereiro" }));
  await deitada("parabéns sem espaço", AI.desenharParabens(0xe58bd8, { nome: "Aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", foto: null, data: "3 de março" }));
});

test("telas de aniversário saem com a imagem e dentro dos limites", async () => {
  const muitos: [string, import("../src/sistemas/aniversarios.ts").Aniversario][] = Array.from({ length: 200 }, (_, i) => [`${100000000000000000n + BigInt(i)}`, { dia: (i % 28) + 1, mes: 11, marcadoEm: "" }]);
  cabe("próximos", await AN.telaProximos(muitos, "1", new Date("2026-11-25T12:00:00Z")), "aniversarios.webp");
  cabe("próximos vazio", await AN.telaProximos([], "1"), "aniversarios.webp");
  cabe("parabéns", await AN.cartaoDeParabens("1", "Hana", null, FOTO), "parabens.webp");
  cabe("mês cheio", await AN.cartaoDoMes(11, muitos, 2026), "aniversarios-mes.webp");
  cabe("mês vazio", await AN.cartaoDoMes(2, [], 2026), "aniversarios-mes.webp");
});

// ---------------- 🎟️ Lazer ----------------

test("ingresso: solo e em dupla, com os números das tabelas", async () => {
  E.ligarEconomia();
  for (const u of ["a", "b"]) { ficha(u, u === "b" ? LONGO : "Akemi", "sapporo"); E.creditarPersonagem(u); E.mover("mibank", `banco:${u}`, 5_000, "admin", "teste"); LOCAIS.gravar(u, { cidade: "tokyo" }); }
  const t0 = Date.UTC(2026, 10, 27, 15);
  const r = L.entrar("a", "tokyo_cinema-starlight", "b", t0);
  assert.ok(r.ok);
  const d = L.dadosDoIngresso("a", "tokyo_cinema-starlight", r, "b", t0);
  const l = L.LAZERES["tokyo_cinema-starlight"]!;
  assert.equal(d.efeitos[0]!.valor, `+${l.xp! * 2}%`, "em dupla, o efeito dobrado");
  assert.equal(d.pessoas.length, 2);
  assert.ok(d.efeitos.some((e) => e.emoji === "💞"), "em dupla o ingresso marca o encontro");
  await deitada("ingresso dupla", LI.desenharIngresso(0xd9659f, d));
  LOCAIS.gravar("a", { cidade: "sapporo" });
  const s = L.entrar("a", "sapporo_onsen-jōzankei", undefined, t0);
  assert.ok(s.ok);
  const ds = L.dadosDoIngresso("a", "sapporo_onsen-jōzankei", s, undefined, t0);
  assert.equal(ds.efeitos.length, 2, "energia e higiene");
  await deitada("ingresso solo", LI.desenharIngresso(0xd9659f, ds));
  const dv = L.dadosDoIngresso("a", "sapporo_pista-de-patinação", { ok: true, frase: "", jogo: true, pago: "conta" }, undefined, t0);
  assert.equal(dv.pago, "da conta");
  await deitada("ingresso diversão", LI.desenharIngresso(0xd9659f, dv));
});

// ---------------- 🎁 Recompensa ----------------

test("baú da recompensa: 3 prêmios, 2 prêmios com nota e nível novo", async () => {
  await deitada("baú", RI.desenharRecompensa(0xd9659f, { titulo: "Missão do dia cumprida!", missao: { emoji: "✍️", texto: "Escreva 3 RPs" },
    premios: [{ emoji: "🌟", valor: "+50", rotulo: "XP" }, { emoji: "💴", valor: "M¥ 100", rotulo: "na conta" }, { emoji: "💎", valor: "+10", rotulo: "Onyra" }] }));
  await deitada("baú sem ienes", RI.desenharRecompensa(0xd9659f, { titulo: "Missão da semana cumprida!", missao: { emoji: "✍️", texto: LONGO.repeat(3) }, nivel: 50,
    premios: [{ emoji: "🌟", valor: "+1.500", rotulo: "XP" }, { emoji: "💎", valor: "+50", rotulo: "Onyra" }], nota: "A reserva do MiBank estava vazia: sem Mi-Yens desta vez." }));
});

test("resgatar devolve o prêmio e a tela Hoje leva o baú em cima, dentro dos limites", async () => {
  ficha("h");
  E.creditarPersonagem("h");
  const sem: import("../src/sistemas/missoes.ts").Pode = { emprego: false, estudo: false, cozinha: false, celular: false };
  const alvo = M.missoesDe("h", sem).find((m) => m.periodo === "d" && m.id !== M.MISSAO_DO_TETO.id)!;
  M.registrarAcao("h", alvo.acao, alvo.meta);
  const r = H.resgatar("h", "d", alvo.id, sem);
  assert.equal(r.tipo, "sucesso");
  assert.ok(r.premio);
  assert.equal(r.premio.premios[0]!.valor, `+${alvo.xp}`);
  assert.equal(r.premio.premios.at(-1)!.valor, `+${M.ONYRA_DA_MISSAO.d}`);
  const t = await H.telaHoje("h", 0xd9659f, r);
  cabe("hoje com baú", t, "recompensa.webp");
  assert.ok((t.files as { name: string }[]).some((f) => f.name === "hoje.webp"), "a imagem do Hoje continua");
});
