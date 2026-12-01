// Pagamentos de Onyra: a equipe confirma uma vez só; a primeira compra vem com 50% a mais; recusar não credita.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const G = await import("../src/sistemas/pagamentos.ts");
const { gemasDe } = await import("../src/sistemas/onyra.ts");

const pedir = (topico: string, u: string, pacote: (typeof G.PACOTES)[number]["id"]) =>
  G.PAGAMENTOS.gravar(topico, { usuario: u, pacote, status: "aberto", abertoEm: Date.now() });

test("primeira compra com 50% a mais, depois o valor do pacote; confirmar duas vezes não credita de novo", () => {
  pedir("t1", "ana", "p650");
  assert.ok(G.ehPrimeiraCompra("ana"));
  const r = G.confirmarPagamento("t1", "staff");
  assert.ok(r.ok);
  assert.equal(gemasDe("ana"), 975, "650 + 50%");
  assert.equal(G.confirmarPagamento("t1", "staff").ok, false, "uma vez só");
  assert.equal(gemasDe("ana"), 975, "650 + 50%");
  pedir("t2", "ana", "p300");
  assert.ok(G.confirmarPagamento("t2", "staff").ok);
  assert.equal(gemasDe("ana"), 650 * G.BONUS_DA_PRIMEIRA + 300, "a segunda já não tem o bônus");
});

test("recusar não credita e fecha o pedido", () => {
  pedir("t3", "bia", "p1400");
  assert.ok(G.recusarPagamento("t3", "staff", "comprovante ilegível").ok);
  assert.equal(gemasDe("bia"), 0);
  assert.equal(G.confirmarPagamento("t3", "staff").ok, false);
  assert.ok(G.ehPrimeiraCompra("bia"), "recusado não conta como compra");
});

test("a tabela dos pacotes cabe no container", async () => {
  const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
  const t = await G.telaDosPacotes("ana");
  assert.deepEqual(foraDosLimitesV2(medirV2(t.components)), []);
});

test("Pix do Mercado Pago: credita só aprovado com o valor certo; vence depois do prazo; estorno avisa uma vez", () => {
  const agora = 1_000_000_000_000;
  const p = { usuario: "cai", pacote: "p650" as const, status: "aberto" as const, abertoEm: agora, mp: "123", expiraEm: agora + 30 * 60_000 };
  assert.equal(G.decidir(p, { status: "approved", valor: 11.9 }, agora), "creditar");
  assert.equal(G.decidir(p, { status: "approved", valor: 5.9 }, agora), "esperar", "valor errado não credita");
  assert.equal(G.decidir(p, { status: "pending", valor: 11.9 }, agora), "esperar");
  assert.equal(G.decidir(p, { status: "pending", valor: 11.9 }, agora + 31 * 60_000), "esperar", "folga de 2 min");
  assert.equal(G.decidir(p, { status: "pending", valor: 11.9 }, agora + 33 * 60_000), "fechar");
  assert.equal(G.decidir(p, { status: "cancelled", valor: 11.9 }, agora), "fechar");
  const pago = { ...p, status: "pago" as const };
  assert.equal(G.decidir(pago, { status: "approved", valor: 11.9 }, agora), "esperar");
  assert.equal(G.decidir(pago, { status: "refunded", valor: 11.9 }, agora), "estorno");
  assert.equal(G.decidir({ ...pago, estornado: true }, { status: "refunded", valor: 11.9 }, agora), "esperar");
});

test("Pix automático: confirmar pelo Mercado Pago credita uma vez; vencido não credita", () => {
  G.PAGAMENTOS.gravar("t4", { usuario: "dani", pacote: "p300", status: "aberto", abertoEm: Date.now(), mp: "9" });
  assert.ok(G.confirmarPagamento("t4", G.AUTOMATICO).ok);
  assert.equal(G.confirmarPagamento("t4", G.AUTOMATICO).ok, false);
  assert.equal(gemasDe("dani"), 300 * G.BONUS_DA_PRIMEIRA);
  G.PAGAMENTOS.gravar("t5", { usuario: "eli", pacote: "p300", status: "aberto", abertoEm: Date.now(), mp: "10" });
  const r = G.recusarPagamento("t5", G.AUTOMATICO, "O Pix venceu sem pagamento.", Date.now(), "expirado");
  assert.ok(r.ok && r.p.status === "expirado");
  assert.equal(G.confirmarPagamento("t5", G.AUTOMATICO).ok, false);
  assert.equal(gemasDe("eli"), 0);
});

test("assinatura do aviso do Mercado Pago e a data no horário de Brasília", async () => {
  const { assinaturaValida, dataDoMP } = await import("../src/sistemas/mercadopago.ts");
  const { createHmac } = await import("node:crypto");
  const v1 = createHmac("sha256", "segredo").update("id:123;request-id:abc;ts:1700;").digest("hex");
  assert.ok(assinaturaValida(`ts=1700,v1=${v1}`, "abc", "123", "segredo"));
  assert.equal(assinaturaValida(`ts=1700,v1=${v1}`, "abc", "124", "segredo"), false);
  assert.equal(assinaturaValida(undefined, "abc", "123", "segredo"), false);
  assert.ok(assinaturaValida(undefined, undefined, "123", undefined), "sem segredo configurado, aceita (a API é consultada)");
  assert.equal(dataDoMP(Date.UTC(2026, 10, 30, 18, 0, 0)), "2026-11-30T15:00:00.000-03:00");
});

test("o painel da loja premium cabe no container", async () => {
  const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
  const { LOJA } = await import("../src/mensagens/loja.ts");
  const ctx = { c: (k: string) => `<#${k}>`, r: (k: string) => `<@&${k}>` };
  for (const fn of Object.values(LOJA)) {
    const t = await fn(ctx);
    assert.deepEqual(foraDosLimitesV2(medirV2(t.components)), []);
  }
});

test("boosts: cada aviso soma um; parar de impulsionar zera os ativos e guarda o total", async () => {
  const B = await import("../src/sistemas/boosts.ts");
  assert.equal(B.contarBoost("fe", 1).ativos, 1);
  const dois = B.contarBoost("fe", 2);
  assert.equal(dois.ativos, 2);
  assert.equal(dois.desde, 1, "desde o primeiro");
  const parou = B.pararDeImpulsionar("fe");
  assert.equal(parou.ativos, 0);
  assert.equal(parou.total, 2);
  assert.equal(parou.desde, null);
});

test("boosts com o bot desligado: o aviso perdido conta uma vez só, e o de uma sequência antiga não conta", async () => {
  const B = await import("../src/sistemas/boosts.ts");
  const H = 3_600_000;
  const novo = { ativos: 0, total: 0, desde: null };
  assert.ok(B.avisoNovo(novo, 10 * H, 10 * H), "1º boost perdido conta");
  assert.ok(!B.avisoNovo(novo, 2 * H, 10 * H), "aviso de antes da sequência de agora não conta");
  const contado = B.contarBoost("ivo", 11 * H, 10 * H);
  assert.equal(contado.vistoAte, 10 * H);
  assert.ok(!B.avisoNovo(contado, 10 * H, 10 * H), "o mesmo aviso não conta duas vezes");
  assert.ok(B.avisoNovo(contado, 12 * H, 10 * H), "o 2º boost, mais novo, conta");
  // Contagem antiga (sem vistoAte): o 1º aviso, quase junto do "desde", já está contado.
  const antigo = { ativos: 1, total: 1, desde: 10 * H };
  assert.ok(!B.avisoNovo(antigo, 10 * H + 500, 10 * H));
  assert.ok(B.avisoNovo(antigo, 12 * H, 10 * H));
});

test("📚 Arquivo: os dois menus das cartas cobrem todos os Destinos, cada um no limite de 25", async () => {
  const { DESTINOS } = await import("../src/data/destinos.ts");
  const { MENUS_DAS_CARTAS } = await import("../src/sistemas/destino-telas.ts");
  const nos = MENUS_DAS_CARTAS.map(([, , rs]) => DESTINOS.filter((d) => rs.includes(d.raridade)));
  for (const l of nos) assert.ok(l.length >= 1 && l.length <= 25, String(l.length));
  assert.equal(nos.flat().length, DESTINOS.length);
});

test("Pacote Inicial: dá os vales uma vez, não dobra e não gasta o dobro da primeira compra", async () => {
  const { valesDe } = await import("../src/sistemas/onyra.ts");
  G.PAGAMENTOS.gravar("t6", { usuario: "gil", pacote: "inicial", status: "aberto", abertoEm: Date.now() });
  assert.ok(G.confirmarPagamento("t6", G.AUTOMATICO).ok);
  for (const [k, q] of Object.entries(G.PACOTE_INICIAL.vales)) assert.equal(valesDe("gil", k), q, k);
  assert.equal(gemasDe("gil"), 0, "não é Onyra");
  assert.ok(G.jaComprouInicial("gil"));
  assert.ok(G.ehPrimeiraCompra("gil"), "o bônus da primeira compra de Onyra continua guardado");
  assert.equal(G.valorDoInicialEmOnyra(), 1_600, "o dono contou 💎 1.600 pelos preços da loja");
});

test("desconto de booster: 5% por boost, até 2, no valor do Pix (e o aprovado tem que bater com ele)", async () => {
  const B = await import("../src/sistemas/boosts.ts");
  assert.equal(B.boostsQueContam("hana", false), 0, "sem impulsionar, nada");
  assert.equal(B.boostsQueContam("hana", true), 1, "impulsionando sem contagem = 1");
  B.contarBoost("hana"); B.contarBoost("hana"); B.contarBoost("hana");
  assert.equal(B.boostsQueContam("hana", true), 2, "acumula até 2");
  assert.equal(B.descontoDosBoosts(2), 10);
  assert.equal(G.comDesconto(14.99, 10), 13.49);
  assert.equal(G.comDesconto(89.9, 5), 85.41);
  const p = { usuario: "hana", pacote: "p650" as const, status: "aberto" as const, abertoEm: 0, valor: G.comDesconto(11.9, 10) };
  assert.equal(G.decidir(p, { status: "approved", valor: 10.71 }), "creditar");
  assert.equal(G.decidir(p, { status: "approved", valor: 11.9 }), "esperar", "o valor cheio não é o cobrado");
});

test("resgate do booster: 10 por boost por dia, uma vez por dia de Brasília", async () => {
  const B = await import("../src/sistemas/boosts.ts");
  const dia = Date.UTC(2026, 10, 30, 15, 0, 0);
  assert.equal(B.resgatarDoBoost("ivo", 0, dia).ok, false);
  const r = B.resgatarDoBoost("ivo", 2, dia);
  assert.ok(r.ok && r.onyra === 20);
  assert.equal(B.resgatarDoBoost("ivo", 2, dia + 60_000).ok, false, "de novo no mesmo dia, não");
  assert.equal(B.resgatarDoBoost("ivo", 2, Date.UTC(2026, 11, 1, 2, 30)).ok, false, "23h30 em Brasília ainda é o mesmo dia");
  assert.ok(B.resgatarDoBoost("ivo", 1, Date.UTC(2026, 11, 1, 3, 1)).ok, "virou a meia-noite de Brasília");
  assert.equal(gemasDe("ivo"), 30);
});

test("painéis da loja e das recompensas cabem no container", async () => {
  const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
  const { LOJA } = await import("../src/mensagens/loja.ts");
  const ctx = { c: (k: string) => `<#${k}>`, r: (k: string) => `<@&${k}>` };
  for (const fn of Object.values(LOJA)) assert.deepEqual(foraDosLimitesV2(medirV2((await fn(ctx)).components)), []);
  const t = await G.telaDosPacotes("nova", 10);
  assert.deepEqual(foraDosLimitesV2(medirV2(t.components)), []);
});

test("presente: cai na conta de quem ganha, não dobra, e o Pacote Inicial é um por quem recebe", async () => {
  const { valesDe } = await import("../src/sistemas/onyra.ts");
  G.PAGAMENTOS.gravar("t7", { usuario: "joa", pacote: "p650", status: "aberto", abertoEm: 0, para: "kai" });
  assert.ok(G.confirmarPagamento("t7", G.AUTOMATICO).ok);
  assert.equal(gemasDe("kai"), 650, "presente não tem o bônus");
  assert.equal(gemasDe("joa"), 0);
  assert.ok(G.ehPrimeiraCompra("joa") && G.ehPrimeiraCompra("kai"), "presente não gasta o dobro de ninguém");
  G.PAGAMENTOS.gravar("t8", { usuario: "joa", pacote: "inicial", status: "aberto", abertoEm: 0, para: "kai" });
  assert.ok(G.confirmarPagamento("t8", G.AUTOMATICO).ok);
  assert.equal(valesDe("kai", "potencial"), 2);
  assert.ok(G.jaComprouInicial("kai") && !G.jaComprouInicial("joa"));
  G.PAGAMENTOS.gravar("t9", { usuario: "lia", pacote: "inicial", status: "aberto", abertoEm: 0, para: "kai" });
  assert.ok(G.confirmarPagamento("t9", G.AUTOMATICO).ok, "o segundo (pago ao mesmo tempo) não trava o Pix");
  assert.equal(valesDe("kai", "potencial"), 2, "não dá os vales de novo");
  assert.equal(gemasDe("kai"), 650 + G.valorDoInicialEmOnyra(), "vira o valor do pacote em Onyra");
});
