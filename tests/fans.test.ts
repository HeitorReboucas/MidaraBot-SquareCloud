// MiFans: perfil de criador, assinatura paga pela conta (80% criador, 20% reserva), cancelar só desliga a renovação,
// renovação automática sem saldo encerra. A auditoria da economia tem que bater em todo passo.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const F = await import("../src/sistemas/celular/fans.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");

const bate = () => assert.equal(E.auditoria().diferenca, 0, "a auditoria tem que bater");
const ficha = (u: string) => FICHAS.gravar(u, {
  usuario: u, nome: u.toUpperCase(), origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 7, destreza: 7, mental: 7, social: 7 }, aprovadaEm: "x", aprovadaPor: "0",
});
const t0 = Date.UTC(2026, 10, 26, 15);
E.ligarEconomia();
for (const u of ["cria", "fa", "pobre"]) ficha(u);
E.mover("mibank", "banco:fa", 5_000, "admin", "teste");

test("perfil: preço e bio validados", () => {
  assert.equal(F.salvarCriador("cria", 50, "uma bio boa").ok, false, "abaixo do mínimo");
  assert.equal(F.salvarCriador("cria", 1_000, "curta").ok, false, "bio curta");
  assert.ok(F.salvarCriador("cria", 1_000, "Fotos exclusivas da Cria", t0).ok);
  assert.equal(F.criadoresAtivos().length, 1);
});

test("assinar: 80% para o criador, 20% para a reserva; não assina a si mesmo nem duas vezes", () => {
  const reserva = E.saldoDe("mibank");
  assert.ok(F.assinar("fa", "cria", t0).ok);
  assert.equal(E.saldoDaConta("fa"), 4_000);
  assert.equal(E.saldoDaConta("cria"), 800);
  assert.equal(E.saldoDe("mibank"), reserva + 200);
  assert.deepEqual(F.assinantesDe("cria", t0 + 1), ["fa"]);
  assert.equal(F.assinar("fa", "cria", t0).ok, false, "já assina");
  assert.equal(F.assinar("cria", "cria", t0).ok, false);
  assert.equal(F.assinar("pobre", "cria", t0).ok, false, "sem saldo");
  bate();
});

test("renovação: cobra de novo no vencimento; cancelada, acaba; sem saldo, acaba", () => {
  F.renovarAssinaturas(t0 + F.PERIODO);
  assert.equal(E.saldoDaConta("fa"), 3_000, "renovou");
  assert.ok(F.assinaturaDe("fa", "cria", t0 + F.PERIODO + 1));
  assert.ok(F.cancelar("fa", "cria", t0 + F.PERIODO + 1).ok);
  const fim = F.renovarAssinaturas(t0 + 2 * F.PERIODO);
  assert.ok(fim.has("cria"), "o tópico precisa tirar o fã");
  assert.equal(F.assinaturaDe("fa", "cria", t0 + 2 * F.PERIODO), null);
  assert.equal(E.saldoDaConta("fa"), 3_000, "cancelada não cobra");
  // Sem saldo na renovação.
  assert.ok(F.assinar("fa", "cria", t0 + 2 * F.PERIODO).ok);
  E.mover("banco:fa", "mibank", E.saldoDaConta("fa"), "admin", "teste: zera");
  assert.ok(F.renovarAssinaturas(t0 + 3 * F.PERIODO + 1).has("cria"));
  assert.equal(F.assinantesDe("cria", t0 + 3 * F.PERIODO + 1).length, 0);
  bate();
});

test("encerrar o perfil corta as renovações e some da lista", () => {
  E.mover("mibank", "banco:fa", 5_000, "admin", "teste");
  assert.ok(F.assinar("fa", "cria", t0 + 4 * F.PERIODO).ok);
  assert.ok(F.encerrarCriador("cria"));
  assert.equal(F.assinaturaDe("fa", "cria", t0 + 4 * F.PERIODO + 1)?.renovar, false);
  assert.equal(F.criadoresAtivos().length, 0);
  assert.equal(F.assinar("fa", "cria", t0 + 6 * F.PERIODO).ok, false);
  bate();
});

test("formulário: valor inicial só entra se couber no mínimo (o Discord recusa o formulário inteiro)", async () => {
  const { TextInputBuilder, TextInputStyle } = await import("discord.js");
  const { comValorInicial } = await import("../src/ui/container.ts");
  const campo = () => new TextInputBuilder().setCustomId("bio").setStyle(TextInputStyle.Paragraph).setMinLength(10).setMaxLength(300);
  assert.equal((comValorInicial(campo(), undefined).toJSON() as { value?: string }).value, undefined, "sem bio: sem valor");
  assert.equal((comValorInicial(campo(), "").toJSON() as { value?: string }).value, undefined, "vazio: sem valor");
  assert.equal((comValorInicial(campo(), "curta").toJSON() as { value?: string }).value, undefined, "abaixo do mínimo: sem valor");
  assert.equal((comValorInicial(campo(), "uma bio comprida o bastante").toJSON() as { value?: string }).value, "uma bio comprida o bastante");
});

test("📸 post do MiFans pelo bot: a IMAGEM do post inteira em spoiler, com ❤️ e 🗑️, dentro dos limites do Discord", async () => {
  const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
  const sharp = (await import("sharp")).default;
  const p = { autor: "c", topico: "t", mensagem: "m", texto: "Ensaio novo da semana ♡ ".repeat(20), foto: false, curtidas: ["a", "b"], em: Date.now() };
  const payload = await F.cartaoDoPostDoFans("x1", p, 0xe58fb5);
  const json = JSON.stringify(payload.components[0]!.toJSON());
  assert.ok(/"spoiler":true/.test(json), "o post (imagem) sai em spoiler");
  assert.ok(json.includes("attachment://SPOILER_"), "o anexo também tem o SPOILER_");
  assert.ok(json.includes("fans:curtir:x1") && json.includes("fans:apagar:x1"));
  assert.deepEqual(foraDosLimitesV2(medirV2(payload.components)), []);
  const png = payload.files?.[0] as { attachment: Buffer } | undefined;
  const m = await sharp(png!.attachment).metadata();
  assert.equal(m.width, 1000, "o print do post tem 1000 de largura, como o do MiGram");
});
