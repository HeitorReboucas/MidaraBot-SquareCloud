// Patrimônio (/perfil → 💎): dinheiro, imóveis, veículos e experiência, fora da mochila.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MessageFlags } from "discord.js";

process.env.MIDARA_BANCO = ":memory:";
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS, telaMochila } = await import("../src/sistemas/mochila.ts");
const { CONTAS, INVESTIMENTOS } = await import("../src/sistemas/economia.ts");
const { MORADIAS_ } = await import("../src/sistemas/moradia.ts");
const { patrimonioDe, telaPatrimonio } = await import("../src/sistemas/patrimonio.ts");
const { itemPorId } = await import("../src/data/itens.ts");
const { MORADIAS } = await import("../src/data/moradias.ts");
const { foraDosLimitesV2, medirV2 } = await import("../src/ui/container.ts");
import type { Ficha } from "../src/sistemas/ficha/regras.ts";
import type { Payload } from "../src/ui/container.ts";

const ficha: Ficha = {
  usuario: "1", nome: "Hana Sato", origem: "oc", aparencia: "nao-existe.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "elfo", idade: 120,
  atributos: { corpo: 2, destreza: 4, mental: 4, social: 3 }, potencial: { corpo: 4, destreza: 9, mental: 10, social: 5 },
  aprovadaEm: "2026-11-25", aprovadaPor: "0",
};
FICHAS.gravar("1", ficha);
MOCHILAS.gravar("1", { dinheiro: 500, itens: [
  { id: "carro", nome: "Sedã", emoji: "🚗", qtd: 1 },
  { id: "jato", nome: "Jato particular", emoji: "🛩️", qtd: 1 },
  { id: "onigiri", nome: "Onigiri", emoji: "🍙", qtd: 2 },
] });
CONTAS.gravar("1", { saldo: 2_000 });
INVESTIMENTOS.gravar("1", { saldo: 10_000, principal: 10_000, desde: 0, rendido: 30 });
MORADIAS_.gravar("1:mansao", {
  dono: "1", tipo: "mansao", qualidade: "simples", cidade: "osaka", privada: true, moradores: [], convidados: [], bau: [],
  canal: null, vence: Date.now() + 86_400_000, desde: 0,
});

const textoDe = (p: Payload) => JSON.stringify(p.components[0]!.toJSON());

test("patrimônio: soma dinheiro, imóveis e veículos pelo preço de compra", () => {
  const p = patrimonioDe("1");
  assert.deepEqual([p.carteira, p.conta, p.investido], [500, 2_000, 10_000]);
  const veiculos = itemPorId("carro")!.preco! + itemPorId("jato")!.preco!;
  assert.equal(p.imoveis, MORADIAS.mansao.compra);
  assert.equal(p.veiculos, veiculos);
  assert.equal(p.total, 500 + 2_000 + 10_000 + MORADIAS.mansao.compra + veiculos);
});

test("patrimônio: um container V2 dentro dos limites; conta e investimento só para o dono", async () => {
  const dono = await telaPatrimonio(ficha, { dono: true });
  assert.ok(dono.flags & MessageFlags.IsComponentsV2 && dono.flags & MessageFlags.Ephemeral);
  assert.equal(dono.components.length, 1);
  assert.deepEqual(foraDosLimitesV2(medirV2(dono.components)), []);
  const t = textoDe(dono);
  for (const x of ["Sedã", "Jato particular", "Mansão", "Investido", "Total estimado", "XP profissional"]) assert.ok(t.includes(x), x);

  const outro = textoDe(await telaPatrimonio(ficha, { dono: false }));
  assert.ok(!outro.includes("Investido") && !outro.includes("Total estimado"), "outro não vê conta nem total");
  assert.ok(outro.includes("Sedã") && outro.includes("Mansão"));
});

test("patrimônio: vitrine em imagem, com o fundo da melhor moradia onde vive", async () => {
  const { fundoDoPatrimonio, vitrineDe } = await import("../src/sistemas/patrimonio.ts");
  const p = await telaPatrimonio(ficha, { dono: true });
  assert.ok((p.files ?? []).some((a) => a.name === "patrimonio.webp"), "sem a imagem da vitrine");
  assert.equal(fundoDoPatrimonio("1"), "mansao");
  assert.equal(fundoDoPatrimonio("sem-casa"), "rua");
  // Morador de uma casa (sem ser dono) também conta para o fundo.
  MORADIAS_.gravar("2:casa", {
    dono: "2", tipo: "casa", qualidade: "simples", cidade: "osaka", privada: true, moradores: ["3"], convidados: [], bau: [],
    canal: null, vence: Date.now() + 86_400_000, desde: 0,
  });
  assert.equal(fundoDoPatrimonio("3"), "casa");
  const v = vitrineDe(ficha, false);
  assert.equal(v.total, null, "outro não vê o total");
  assert.deepEqual(v.dinheiro.map((d) => d.rotulo), ["Carteira"]);
  assert.deepEqual(v.veiculos.map((x) => x.nome).sort(), ["Jato particular", "Sedã"]);
});

test("mochila: veículo é patrimônio, não aparece na lista dela", async () => {
  const t = textoDe(await telaMochila(ficha, MOCHILAS.pegar("1")!, { vista: "todas" }));
  assert.ok(t.includes("Onigiri"));
  assert.ok(!t.includes("Sedã") && !t.includes("Jato particular"));
});
