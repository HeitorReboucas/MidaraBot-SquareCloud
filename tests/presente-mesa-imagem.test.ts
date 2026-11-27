// 🎁 Presente (/dar) e 🤝 mesa de troca (/trocar) em imagem: deitadas (1200 de largura, até 820 de altura) do vazio ao
// cheio, e as telas de verdade com a imagem dentro dos limites do V2.
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";

process.env.MIDARA_BANCO = ":memory:";
const { desenharPresente } = await import("../src/ui/presente-imagem.ts");
const { desenharMesa } = await import("../src/ui/mesa-imagem.ts");
const { foraDosLimitesV2, medirV2 } = await import("../src/ui/container.ts");
import type { CoisaNaCaixa } from "../src/ui/presente-imagem.ts";
import type { LadoDaMesa } from "../src/ui/mesa-imagem.ts";

const tamanho = async (b: Buffer) => {
  const m = await sharp(b).metadata();
  return { l: m.width ?? 0, a: m.height ?? 0 };
};
const deitada = async (nome: string, b: Buffer) => {
  const { l, a } = await tamanho(b);
  assert.equal(l, 1200, `${nome}: largura`);
  assert.ok(a > 0 && a <= 820, `${nome}: altura ${a}`);
};

const comprido = "Item de nome comprido demais para caber";
const cheio: CoisaNaCaixa[] = Array.from({ length: 10 }, (_, i) => ({
  emoji: ["🍙", "🍫", "🧸", "🍈", "💐"][i % 5]!, nome: `${i} ${comprido}`.slice(0, 40), qtd: 9999,
  raridade: (["comum", "incomum", "raro", "lendario", "antigo"] as const)[i % 5], afinidade: i % 2 ? 30 : 0,
}));
const pessoa = (nome: string) => ({ nome, foto: null });

test("presente: montando, fechado e entregue, do vazio ao cheio, sempre deitado", async () => {
  for (const modo of ["montando", "fechado", "entregue"] as const) {
    for (const [caso, itens, dinheiro, bilhete] of [
      ["vazio", [], null, null],
      ["só dinheiro", [], "M¥ 50", null],
      ["cheio", cheio, "M¥ 9.999.999.999", "k".repeat(200)],
    ] as const) {
      await deitada(`${modo} ${caso}`, await desenharPresente(0xd9659f, {
        modo, titulo: "O que você vai dar para Kazuki Aoyama-Takahashi de nome enorme?", sub: "10 coisas no embrulho",
        chips: [{ emoji: "💗", texto: "+999 de afinidade (em dobro)" }], de: pessoa("Hana Sato"), para: pessoa("Kazuki Aoyama-Takahashi"),
        itens, dinheiro, bilhete, vazio: "O embrulho está vazio",
      }));
    }
  }
});

test("mesa: as três fases, lados vazios e cheios, aviso e alerta, sempre deitada", async () => {
  const lado = (itens: readonly CoisaNaCaixa[], dinheiro: string | null, estado: LadoDaMesa["estado"], extenso: string | null = null): LadoDaMesa =>
    ({ pessoa: pessoa("Kazuki Aoyama-Takahashi de nome enorme"), itens, dinheiro, extenso, estado });
  for (const fase of ["montando", "revisao", "feita"] as const) {
    await deitada(`mesa ${fase} vazia`, await desenharMesa(0xd9659f, { fase, titulo: "Mesa de troca", sub: "a ⇄ b", aviso: null, a: lado([], null, "montando"), b: lado([], null, "montando") }));
    await deitada(`mesa ${fase} cheia`, await desenharMesa(0xffffff, {
      fase, titulo: "Mesa de troca", sub: "a ⇄ b", aviso: "Alguém mudou a oferta: os prontos foram desmarcados. Confiram de novo. ".repeat(3), alerta: fase === "revisao", voce: "b",
      a: lado(cheio, "M¥ 9.999.999.999", "confirmou", "nove bilhões, novecentos e noventa e nove milhões, novecentos e noventa e nove mil"),
      b: lado(cheio, "M¥ 1", "pronto"),
    }));
  }
});

test("telas de verdade: presente e mesa com a imagem e dentro dos limites do V2", async () => {
  const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
  const { MOCHILAS } = await import("../src/sistemas/mochila.ts");
  const { telaMontagem } = await import("../src/sistemas/montagem.ts");
  const { abrirOferta } = await import("../src/sistemas/trocas.ts");
  const { telaMesa, telaMinhaOferta } = await import("../src/sistemas/mesa.ts");
  const ficha = (u: string, nome: string) => FICHAS.gravar(u, {
    usuario: u, nome, origem: "oc", aparencia: "nao-existe.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "elfo", idade: 120,
    atributos: { corpo: 9, destreza: 4, mental: 4, social: 3 }, potencial: { corpo: 9, destreza: 9, mental: 10, social: 5 }, aprovadaEm: "x", aprovadaPor: "0",
  });
  ficha("71", "Hana Sato");
  ficha("72", "Kazuki Aoyama-Takahashi");
  const itens = [{ id: "onigiri", nome: "Onigiri", emoji: "🍙", qtd: 5 }, { id: "chocolate", nome: "Chocolate", emoji: "🍫", qtd: 2 }];
  MOCHILAS.gravar("71", { itens, dinheiro: 500 });
  MOCHILAS.gravar("72", { itens: [] });
  const oferta = [{ tipo: "item" as const, nome: "Onigiri", qtd: 2 }, { tipo: "item" as const, nome: "Chocolate", qtd: 1 }, { tipo: "dinheiro" as const, valor: 100 }];
  const conferir = async (nome: string, p: { components: { toJSON(): unknown }[]; files?: { name: string | null; attachment: unknown }[] }, arquivo: string) => {
    assert.deepEqual(foraDosLimitesV2(medirV2(p.components)), [], nome);
    const anexo = p.files?.find((a) => a.name === arquivo);
    assert.ok(anexo, `${nome}: sem o anexo ${arquivo}`);
    await deitada(nome, anexo.attachment as Buffer);
  };
  await conferir("montagem", await telaMontagem("71", { para: "72", itens: oferta, bilhete: "Bom apetite ♡" }), "presente.webp");
  const r = await abrirOferta({ de: "71", para: "72", itens: oferta });
  assert.ok(r.ok);
  await conferir("no canal", r.mensagem, "presente.webp");
  const mesa = { a: "71", b: "72", ofertas: { 71: oferta }, prontos: ["71"], confirmados: [], canal: "c", atualizada: Date.now(), fase: "montando" as const };
  await conferir("mesa", await telaMesa("m9", mesa), "mesa.webp");
  await conferir("mesa revisão", await telaMesa("m9", { ...mesa, fase: "revisao", prontos: ["71", "72"] }), "mesa.webp");
  await conferir("minha oferta", await telaMinhaOferta("m9", mesa, "72"), "mesa.webp");
});
