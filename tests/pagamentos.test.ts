// Pagamentos de Onyra: a equipe confirma uma vez só; a primeira compra vem em dobro; recusar não credita.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const G = await import("../src/sistemas/pagamentos.ts");
const { gemasDe } = await import("../src/sistemas/onyra.ts");

const pedir = (topico: string, u: string, pacote: (typeof G.PACOTES)[number]["id"]) =>
  G.PAGAMENTOS.gravar(topico, { usuario: u, pacote, status: "aberto", abertoEm: Date.now() });

test("primeira compra em dobro, depois o valor do pacote; confirmar duas vezes não credita de novo", () => {
  pedir("t1", "ana", "p650");
  assert.ok(G.ehPrimeiraCompra("ana"));
  const r = G.confirmarPagamento("t1", "staff");
  assert.ok(r.ok);
  assert.equal(gemasDe("ana"), 650 * G.BONUS_DA_PRIMEIRA);
  assert.equal(G.confirmarPagamento("t1", "staff").ok, false, "uma vez só");
  assert.equal(gemasDe("ana"), 650 * G.BONUS_DA_PRIMEIRA);
  pedir("t2", "ana", "p300");
  assert.ok(G.confirmarPagamento("t2", "staff").ok);
  assert.equal(gemasDe("ana"), 650 * G.BONUS_DA_PRIMEIRA + 300, "a segunda já não dobra");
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

test("detalhes da loja: todas as telas cabem no container e os menus no limite do Discord", async () => {
  const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
  const L = await import("../src/sistemas/loja-detalhes.ts");
  const { DESTINOS } = await import("../src/data/destinos.ts");
  const { CATEGORIAS_DE_DOTE } = await import("../src/data/dotes.ts");
  const clique = (customId: string, valor?: string) => {
    let resposta: { components: unknown[] } | null = null;
    return {
      i: {
        customId, values: valor ? [valor] : [], isButton: () => !valor, isStringSelectMenu: () => Boolean(valor),
        message: { flags: { has: () => true } }, deferUpdate: async () => {}, deferReply: async () => {},
        editReply: async (p: { components: unknown[] }) => { resposta = p; },
      },
      resposta: () => resposta!,
    };
  };
  const casos: [string, string?][] = [
    ...L.ASSUNTOS.map((a) => ["lojad:menu", a.valor] as [string, string]),
    ["lojad:d", DESTINOS[0]!.chave], ["lojad:d:2", DESTINOS[DESTINOS.length - 1]!.chave],
    ...Object.keys(CATEGORIAS_DE_DOTE).map((c) => ["lojad:c", c] as [string, string]),
  ];
  for (const [id, valor] of casos) {
    const c = clique(id, valor);
    assert.ok(await L.tratarLojaDetalhes(c.i as never));
    assert.deepEqual(foraDosLimitesV2(medirV2(c.resposta().components as never)), [], `${id} ${valor}`);
  }
});
