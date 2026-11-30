// 💎 Premium e 🌟 Pontos em IMAGEM (src/ui/premium-imagem.ts e src/ui/pontos-imagem.ts): deitadas, 1200 de largura e no máximo
// 820 de altura em todo caso (cheio, vazio, nomes longos, raça mais rara); as telas cabem nos limites do V2; o "o que muda"
// do ponto sai das funções dos sistemas; a raridade vem da chance.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { AttachmentBuilder } from "discord.js";

process.env.MIDARA_BANCO = ":memory:";
const sharp = (await import("sharp")).default;
const PI = await import("../src/ui/premium-imagem.ts");
const PO = await import("../src/ui/pontos-imagem.ts");
const P = await import("../src/sistemas/premium.ts");
const Pontos = await import("../src/sistemas/pontos.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { PROGRESSO, xpNoComecoDo } = await import("../src/sistemas/progresso.ts");
const { RACAS, racaPorChave } = await import("../src/data/racas.ts");
const { VIDA_POR_CORPO } = await import("../src/sistemas/necessidades.ts");
const { ESPACO_POR_CORPO } = await import("../src/sistemas/mochila.ts");
const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");

const tamanho = async (b: Buffer) => {
  const m = await sharp(b).metadata();
  return { l: m.width!, a: m.height! };
};
const deitada = async (b: Buffer, caso: string) => {
  const { l, a } = await tamanho(b);
  assert.equal(l, 1200, `${caso}: largura`);
  assert.ok(a <= 820, `${caso}: altura ${a} passou de 820`);
};
const imagemDa = (files: AttachmentBuilder[] | undefined, nome: string) => {
  const f = files?.find((x) => x.name === nome);
  assert.ok(f, `sem o anexo ${nome}`);
  return f.attachment as Buffer;
};

const LONGO = "Maria Fernanda de Albuquerque Kurogane Takahashi da Silva";
const atr = (v: number[][]) => ["Corpo", "Destreza", "Mental", "Social"].map((nome, k) => ({ emoji: "💪", nome, atual: v[k]![0]!, potencial: v[k]![1]! }));

test("vitrine e resultado do premium: 1200 de largura e até 820 de altura em todo caso", async () => {
  const chances = RACAS.map((r) => ({ emoji: r.emoji, nome: r.nome, raridade: P.raridadeDaRaca(r), comum: r.chance, premium: P.chancesDoPremium()[r.chave]! }));
  const produtos = (Object.keys(P.PRODUTOS) as (keyof typeof P.PRODUTOS)[]).map((k) => ({ ...P.PRODUTOS[k], trava: k === "atributo" ? "faltam 99.999 Onyra" : null }));
  const pot = ["Corpo", "Destreza", "Mental", "Social"].map((nome) => ({ emoji: "💪", nome, valor: 18 }));
  for (const [caso, personagem] of [
    ["cheia", { nome: "Akemi", foto: null, raca: { emoji: "🧑", nome: "Humano", raridade: "comum" as const }, nivel: 5, potencial: pot }],
    ["nome longo", { nome: LONGO, foto: null, raca: { emoji: "😈", nome: "Meio-demônio de nome comprido", raridade: "rara" as const }, nivel: 50, potencial: pot }],
    ["sem ficha", null],
  ] as const) {
    await deitada(await PI.desenharLojaPremium(0xE58FB5, { gemas: 9_999_999, produtos, chances, personagem, rodape: "rodapé", subDasChances: "roll comum → Roll premium ・ raça só até o nível 10" }), `loja ${caso}`);
  }
  for (const raridade of ["comum", "rara", "rarissima"] as const) {
    for (const ehRaca of [true, false]) {
      await deitada(await PI.desenharResultadoPremium(0xFFFFFF, {
        produto: { emoji: "🌟", nome: "Roll de potencial (Único Atributo) com nome bem comprido" }, gemas: 0, ehRaca,
        carta: { emoji: "😈", titulo: LONGO, sub: "2,5% no roll comum ・ 6,25% no Roll premium", selo: "RARÍSSIMA", raridade },
        atual: { raca: { emoji: "🧑", nome: "Humano", raridade: "comum" }, atributos: atr([[1, 3], [18, 18], [3, 9], [4, 8]]) },
        novo: { raca: { emoji: "😈", nome: "Demônio", raridade }, atributos: atr([[5, 15], [4, 12], [4, 18], [4, 9]]) },
        ...(ehRaca ? {} : { destaque: "Mental" }),
        nota: "Ficar com a raça nova devolve todos os seus pontos de atributo (os iniciais mudam) e ajusta a idade à faixa dela.",
      }), `resultado ${raridade} ${ehRaca ? "raça" : "atributo"}`);
    }
  }
});

test("pontos e confirmação: 1200 de largura e até 820 de altura (com e sem ponto, nível máximo, potencial alto)", async () => {
  const atributos = ["Corpo", "Destreza", "Mental", "Social"].map((nome, k) => ({ emoji: "💪", nome, resumo: "agilidade, reflexo e precisão", atual: k * 4 + 1, potencial: 18 }));
  for (const [livres, maximo] of [[0, false], [3, false], [1, true]] as const) {
    await deitada(await PO.desenharPontos(0xE58FB5, {
      nome: LONGO, nivel: { nivel: maximo ? 50 : 12, titulo: "Patrimônio de Midara", emoji: "👑", noNivel: 340, precisa: 1200, maximo },
      livres, regra: "1 ponto a cada 3 níveis", deuPonto: true, proximoPonto: maximo ? null : 15, atributos, legenda: "legenda",
    }), `pontos ${livres} livres`);
  }
  const muitas = Array.from({ length: 8 }, (_, k) => ({ emoji: "❤️", nome: `Consequência número ${k} com nome comprido`, antes: "1.234 s", depois: "1.236 s" }));
  for (const consequencias of [[], muitas]) {
    await deitada(await PO.desenharConfirmarPonto(0xE58FB5, {
      atributo: { emoji: "💪", nome: "Corpo", resumo: "força e resistência" }, atual: 17, potencial: 18, livres: 16, consequencias,
    }), `confirmar ${consequencias.length}`);
  }
});

const ficha = (u: string, raca: "humano" | "anjo") => {
  const r = racaPorChave(raca)!;
  return FICHAS.gravar(u, {
    usuario: u, nome: "Akemi", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca, idade: 25,
    atributos: { ...r.inicial }, potencial: { corpo: r.inicial.corpo * 3, destreza: r.inicial.destreza * 3, mental: r.inicial.mental * 3, social: r.inicial.social * 3 },
    aprovadaEm: "x", aprovadaPor: "0",
  });
};

test("raridade pela chance: a mais comum, as do meio e as mais raras", () => {
  assert.equal(P.raridadeDaRaca(racaPorChave("humano")!), "comum");
  assert.equal(P.raridadeDaRaca(racaPorChave("elfo")!), "rara");
  assert.equal(P.raridadeDaRaca(racaPorChave("anjo")!), "rarissima");
  assert.equal(P.raridadeDaRaca(racaPorChave("demonio")!), "rarissima");
  const h = racaPorChave("humano")!;
  assert.equal(P.sorteDoPotencial(h, { corpo: 9, destreza: 9, mental: 9, social: 9 }), "rarissima", "tudo no teto");
  assert.equal(P.sorteDoPotencial(h, h.inicial), "comum", "tudo no inicial");
});

test("telas do premium: imagem anexada, cabem no V2, e o resultado pendente vira carta", async () => {
  const u = "prem-img";
  let tela = await P.telaPremium(u);
  assert.deepEqual(foraDosLimitesV2(medirV2(tela.components)), []);
  await deitada(imagemDa(tela.files, "premium.webp"), "sem ficha");
  ficha(u, "humano");
  P.mudarGemas(u, 5000);
  tela = await P.telaPremium(u);
  assert.deepEqual(foraDosLimitesV2(medirV2(tela.components)), []);
  await deitada(imagemDa(tela.files, "premium.webp"), "vitrine");
  for (const [tipo, sorte] of [["raca_premium", 0.999], ["potencial", 0.5], ["atributo", 0.99]] as const) {
    assert.ok(P.rolarPremium(u, tipo, tipo === "atributo" ? "mental" : undefined, () => sorte).ok);
    tela = await P.telaPremium(u);
    assert.deepEqual(foraDosLimitesV2(medirV2(tela.components)), []);
    await deitada(imagemDa(tela.files, "premium.webp"), `resultado ${tipo}`);
    assert.ok(JSON.stringify(tela.components.map((c) => c.toJSON())).includes("prem:d:novo"), "os botões da escolha continuam");
    assert.ok(P.decidir(u, false).ok);
  }
});

test("o que muda com o ponto sai dos sistemas: Corpo dá vida e mochila; Social não", async () => {
  const u = "pontos-img";
  ficha(u, "humano");
  PROGRESSO.gravar(u, { xp: xpNoComecoDo(9), pontosGastos: 0 });
  const corpo = Pontos.consequenciasDoPonto(FICHAS.pegar(u)!, "corpo");
  const vida = corpo.find((c) => c.nome === "Vida máxima")!;
  assert.equal(Number(vida.depois) - Number(vida.antes), VIDA_POR_CORPO);
  const mochila = corpo.find((c) => c.nome === "Espaço da mochila")!;
  assert.equal(Number(mochila.depois) - Number(mochila.antes), ESPACO_POR_CORPO);
  assert.ok(corpo.some((c) => c.nome === "Ataque"), "Corpo entra no Ataque");
  const social = Pontos.consequenciasDoPonto(FICHAS.pegar(u)!, "social");
  assert.ok(!social.some((c) => c.nome === "Vida máxima" || c.nome === "Espaço da mochila"));
  assert.ok(social.some((c) => c.nome.includes("tempo")), "o tempo dos minigames de Social");
  const tela = await Pontos.telaPontos(FICHAS.pegar(u)!);
  assert.deepEqual(foraDosLimitesV2(medirV2(tela.components)), []);
  await deitada(imagemDa(tela.files, "pontos.webp"), "tela dos pontos");
});
