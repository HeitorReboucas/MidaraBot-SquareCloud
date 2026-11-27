// Telas da mochila, do /dar, do /trocar e da proposta no canal: padrão da skill container-discord
// (um container, imagem à direita no cabeçalho, dentro dos limites com a mochila no máximo).
import { test } from "node:test";
import assert from "node:assert/strict";
import { MessageFlags } from "discord.js";

process.env.MIDARA_BANCO = ":memory:";
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MAX_QTD, MAX_TIPOS, MOCHILAS, NOME_MAX, telaItem, telaMochila } = await import("../src/sistemas/mochila.ts");
const { ITENS } = await import("../src/data/itens.ts");
const { corDeDestaque, ehNeutra } = await import("../src/sistemas/cor-pessoal.ts");
const { CORES } = await import("../src/data/cargos.ts");
const { MONTAGENS, telaMontagem, abrirMontagem } = await import("../src/sistemas/montagem.ts");
const { telaMesa, telaMinhaOferta } = await import("../src/sistemas/mesa.ts");
const { abrirOferta } = await import("../src/sistemas/trocas.ts");
const { foraDosLimitesV2, medirV2 } = await import("../src/ui/container.ts");
import type { Ficha } from "../src/sistemas/ficha/regras.ts";
import type { Payload } from "../src/ui/container.ts";
import type { User } from "discord.js";

const ficha = (usuario: string, nome: string): Ficha => ({
  usuario, nome, origem: "oc", aparencia: "nao-existe.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "elfo", idade: 120,
  atributos: { corpo: 2, destreza: 4, mental: 4, social: 3 }, potencial: { corpo: 4, destreza: 9, mental: 10, social: 5 },
  aprovadaEm: "2026-11-25", aprovadaPor: "0",
});
FICHAS.gravar("1", ficha("1", "Hana Sato"));
FICHAS.gravar("2", ficha("2", "Kazuki Aoyama-Takahashi"));
// Mochila no MÁXIMO: todos os tipos de item, nomes compridos, quantidades e dinheiro altos.
const cheia = {
  itens: Array.from({ length: MAX_TIPOS }, (_, i) => ({ nome: `${i} ${"Item comprido".padEnd(NOME_MAX - 3, "x")}`.slice(0, NOME_MAX), emoji: "🍡", qtd: MAX_QTD })),
  dinheiro: 9_999_999_999,
};
MOCHILAS.gravar("1", cheia);
MOCHILAS.gravar("2", cheia);

function conferir(nome: string, p: Payload) {
  const q = p as Payload & { content?: unknown; embeds?: unknown };
  assert.ok(q.flags & MessageFlags.IsComponentsV2, `${nome}: sem flag V2`);
  assert.equal(q.content, undefined, `${nome}: tem content`);
  assert.equal(q.embeds, undefined, `${nome}: tem embeds`);
  assert.equal(q.components.length, 1, `${nome}: deve ser UM container`);
  assert.deepEqual(foraDosLimitesV2(medirV2(q.components)), [], nome);
  return q;
}

type No = { type: number; accessory?: { type: number }; components?: No[]; custom_id?: string; disabled?: boolean };
const filhos = (p: Payload) => p.components[0]!.toJSON().components as No[];
/** Cabeçalho com imagem grande à direita (seção com thumbnail). */
const comImagemADireita = (p: Payload) => filhos(p).filter((c) => c.type === 9 && c.accessory?.type === 11).length;
const achar = (p: Payload, id: string): No | undefined => {
  const busca = (ns: No[]): No | undefined => ns.map((n) => (n.custom_id === id ? n : busca(n.components ?? []))).find(Boolean);
  return busca(filhos(p));
};

/** Galeria com o anexo `nome` (as telas do /dar e do /trocar são imagem). */
const temImagem = (p: Payload, nome: string) => JSON.stringify(filhos(p)).includes(`attachment://${nome}`) && (p.files ?? []).some((a) => a.name === nome);

/** O banner (galeria no topo, anexo capa-mochila.webp). */
const temBanner = (p: Payload) => filhos(p)[0]?.type === 12 && (p.files ?? []).some((a) => a.name === "capa-mochila.webp");

test("mochila: banner, imagem à direita, cor do cargo e dentro dos limites com tudo no máximo", async () => {
  const f = FICHAS.pegar("1")!;
  const rosa = 0xff3d9a;
  for (const pagina of [0, 2, 99]) {
    const p = conferir(`mochila geral/${pagina}`, await telaMochila(f, cheia, { dono: true, pagina, cor: rosa }));
    assert.ok(temBanner(p), "geral: sem banner");
    assert.equal(comImagemADireita(p), 1, "geral: cabeçalho sem imagem à direita");
    assert.equal(p.components[0]!.toJSON().accent_color, rosa, "geral: barra fora da cor do cargo");
  }
  // Bolsos: o inventário em imagem (abas + grade) no topo, a aba escolhida em destaque nos botões.
  for (const vista of ["todas", "outros", "comida"] as const) {
    for (const pagina of [0, 2, 99]) {
      const p = conferir(`mochila ${vista}/${pagina}`, await telaMochila(f, cheia, { dono: true, vista, pagina, cor: rosa }));
      assert.ok(filhos(p)[0]?.type === 12 && (p.files ?? []).some((a) => a.name === "inventario.webp"), `${vista}: sem a imagem do inventário`);
      assert.equal(p.components[0]!.toJSON().accent_color, rosa, `${vista}: barra fora da cor do cargo`);
      const aba = achar(p, `mochila:nav:1:${vista}:0:a`) as (No & { style?: number }) | undefined;
      assert.equal(aba?.style, 1, `${vista}: aba escolhida sem destaque`);
    }
  }
  conferir("mochila vazia", await telaMochila(f, { itens: [] }, { dono: true }));
  conferir("mochila vazia, um bolso", await telaMochila(f, { itens: [] }, { dono: true, vista: "comida" }));
});

test("inventário: o fundo é a MAIOR bolsa carregada", async () => {
  const { fundoDaMochila } = await import("../src/sistemas/mochila.ts");
  const de = (...ids: string[]) => ({ itens: ids.map((id) => ({ id, nome: id, emoji: "👜", qtd: 1 })) });
  assert.equal(fundoDaMochila({ itens: [] }), "bolsos");
  assert.equal(fundoDaMochila(de("onigiri")), "bolsos");
  assert.equal(fundoDaMochila(de("bolsa")), "bolsa");
  assert.equal(fundoDaMochila(de("bolsa", "mala_de_viagem", "mochila_escolar")), "mala_de_viagem");
  assert.equal(fundoDaMochila(de("bolsa", "mochila_escolar")), "mochila_escolar");
});

test("ficha do item: imagem à direita, Consumir e Descartar só para o dono, Voltar sempre", async () => {
  const f = FICHAS.pegar("1")!;
  const m = { itens: ITENS.map((x) => ({ id: x.id, nome: x.nome, emoji: x.emoji, qtd: MAX_QTD })) };
  for (const x of ITENS) {
    const p = conferir(`item ${x.id}`, await telaItem(f, m, x.nome, { dono: true, vista: "todas", pagina: 1 }));
    assert.equal(comImagemADireita(p), 1, x.id);
    assert.ok(achar(p, `mochila:descartar:${x.nome}`), `${x.id}: sem Descartar`);
    assert.ok(achar(p, "mochila:nav:1:todas:1"), `${x.id}: Voltar não leva à página de onde veio`);
  }
  const onigiri = await telaItem(f, m, "Onigiri", { dono: true });
  assert.ok(achar(onigiri, "mochila:comer:Onigiri"), "comida tem Consumir");
  const celular = await telaItem(f, m, "Celular Hoshi", { dono: true });
  assert.equal(achar(celular, "mochila:comer:Celular Hoshi"), undefined, "celular não se consome");
  const deOutro = await telaItem(f, m, "Onigiri");
  assert.equal(achar(deOutro, "mochila:comer:Onigiri"), undefined, "quem não é dono não consome");
  assert.equal(achar(deOutro, "mochila:descartar:Onigiri"), undefined, "quem não é dono não descarta");
  // Item que saiu da mochila: volta para a lista com o aviso.
  conferir("item sumido", await telaItem(f, m, "Não existe", { dono: true }));
});

test("cor do banner: neutra vira rosa, clara demais escurece, as outras ficam", () => {
  for (const c of CORES) {
    const d = corDeDestaque(c.hex);
    if (["cor_white", "cor_gray", "cor_black"].includes(c.chave)) assert.ok(ehNeutra(c.hex) && d !== c.hex, c.nome);
    else assert.ok(!ehNeutra(c.hex), `${c.nome} não é neutra`);
  }
  assert.equal(corDeDestaque(0xff3d9a), 0xff3d9a, "Hot Pink fica como está");
  assert.notEqual(corDeDestaque(0xfdf1a1), 0xfdf1a1, "Butter Yellow escurece");
});

test("/dar: a imagem do presente, menus e Confirmar só com algo no embrulho", async () => {
  const vazia = conferir("presente vazio", await telaMontagem("1", { para: "2", itens: [] }));
  assert.ok(temImagem(vazia, "presente.webp"), "a imagem do presente");
  assert.ok(achar(vazia, "mont:por") && !achar(vazia, "mont:tirar"));
  assert.equal(achar(vazia, "mont:confirmar")!.disabled, true);
  // Embrulho no máximo: 10 coisas de nome comprido e bilhete do tamanho máximo.
  const itens = cheia.itens.slice(0, 9).map((x) => ({ tipo: "item" as const, nome: x.nome, qtd: MAX_QTD }));
  const cheio = conferir("presente cheio", await telaMontagem("1", { para: "2", itens: [...itens, { tipo: "dinheiro", valor: 9_999_999_999 }], bilhete: "b".repeat(200) }));
  assert.equal(achar(cheio, "mont:confirmar")!.disabled, false);
  assert.ok(achar(cheio, "mont:tirar"));
});

test("/dar: não abre para si mesmo, bot ou quem não tem ficha", async () => {
  const pessoa = (id: string, bot = false) => ({ id, bot }) as User;
  for (const [alvo, motivo] of [[pessoa("1"), "si mesmo"], [pessoa("9", true), "bot"], [pessoa("3"), "sem ficha"]] as const) {
    const p = await abrirMontagem("1", alvo);
    assert.equal(achar(p, "mont:confirmar"), undefined, motivo);
  }
  assert.equal(MONTAGENS.pegar("1"), null, "recusado não deixa montagem salva");
});

test("presente no canal: a imagem (com o bilhete), Aceitar/Recusar e só marca quem recebe", async () => {
  FICHAS.gravar("5", ficha("5", "Mio"));
  FICHAS.gravar("6", ficha("6", "Ren"));
  MOCHILAS.gravar("5", { itens: [{ nome: "Bolinho", emoji: "🍡", qtd: 2 }], dinheiro: 100 });
  MOCHILAS.gravar("6", { itens: [] });
  const r = await abrirOferta({ de: "5", para: "6", itens: [{ tipo: "dinheiro", valor: 10 }, { tipo: "item", nome: "Bolinho", qtd: 1 }], bilhete: "Bom apetite" });
  assert.ok(r.ok);
  const p = conferir("presente", r.mensagem);
  assert.ok(temImagem(p, "presente.webp"), "a imagem do presente");
  const json = JSON.stringify(p.components[0]!.toJSON());
  assert.match(json, /<@6>/, "marca quem recebe no texto");
  assert.match(json, /Bom apetite/, "o bilhete vai na descrição da imagem");
  assert.ok(achar(p, `oferta:aceitar:${r.id}`) && achar(p, `oferta:recusar:${r.id}`));
  assert.deepEqual(p.allowedMentions, { users: ["6"] });
});

test("mesa de troca: a imagem da mesa, botões de cada fase e dentro dos limites com as duas ofertas no máximo", async () => {
  const oferta = cheia.itens.slice(0, 9).map((x) => ({ tipo: "item" as const, nome: x.nome, qtd: MAX_QTD }));
  const base = {
    a: "1", b: "2", ofertas: { 1: [...oferta, { tipo: "dinheiro" as const, valor: 9_999_999_999 }], 2: [...oferta] },
    prontos: [], confirmados: [], canal: "c", atualizada: Date.now(), aviso: "Hana Sato mudou a oferta: os ✅ foram desmarcados. Confiram de novo.",
  };
  const montando = conferir("mesa montando", await telaMesa("m1", { ...base, fase: "montando" }));
  assert.ok(temImagem(montando, "mesa.webp"), "a imagem da mesa");
  assert.ok(achar(montando, "mesa:editar:m1") && achar(montando, "mesa:pronto:m1") && achar(montando, "mesa:cancelar:m1"));
  const revisao = conferir("mesa revisão", await telaMesa("m1", { ...base, fase: "revisao", prontos: ["1", "2"] }));
  assert.ok(achar(revisao, "mesa:confirmar:m1") && achar(revisao, "mesa:voltar:m1") && !achar(revisao, "mesa:pronto:m1"));
  // Um lado vazio: a revisão alerta que alguém não recebe nada.
  const desigual = await telaMesa("m1", { ...base, ofertas: { 1: [{ tipo: "dinheiro", valor: 10 }] }, fase: "revisao" });
  assert.match(JSON.stringify(desigual.components[0]!.toJSON()), /não recebe nada/);
  const minha = conferir("minha oferta", await telaMinhaOferta("m1", { ...base, fase: "montando" }, "1"));
  assert.ok(temImagem(minha, "mesa.webp"), "a mesa na Minha oferta");
  assert.ok(achar(minha, "mesaed:tirar:m1") && achar(minha, "mesaed:fechar:m1"));
});
