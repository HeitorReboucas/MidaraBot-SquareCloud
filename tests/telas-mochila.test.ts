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

/** O banner (galeria no topo, anexo capa-mochila.webp). */
const temBanner = (p: Payload) => filhos(p)[0]?.type === 12 && (p.files ?? []).some((a) => a.name === "capa-mochila.webp");

test("mochila: banner, imagem à direita, cor do cargo e dentro dos limites com tudo no máximo", async () => {
  const f = FICHAS.pegar("1")!;
  const rosa = 0xff3d9a;
  for (const vista of ["geral", "todas", "outros", "comida"] as const) {
    for (const pagina of [0, 2, 99]) {
      const p = conferir(`mochila ${vista}/${pagina}`, await telaMochila(f, cheia, { dono: true, vista, pagina, cor: rosa }));
      assert.ok(temBanner(p), `${vista}: sem banner`);
      assert.equal(comImagemADireita(p), 1, `${vista}: cabeçalho sem imagem à direita`);
      assert.equal(p.components[0]!.toJSON().accent_color, rosa, `${vista}: barra fora da cor do cargo`);
    }
  }
  conferir("mochila vazia", await telaMochila(f, { itens: [] }, { dono: true }));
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
  const celular = await telaItem(f, m, "Celular básico", { dono: true });
  assert.equal(achar(celular, "mochila:comer:Celular básico"), undefined, "celular não se consome");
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

test("/trocar: imagem à direita, dois menus e o botão só libera com tudo escolhido", async () => {
  const vazia = conferir("troca vazia", await telaMontagem("1", { tipo: "troca", para: "2" }));
  assert.equal(comImagemADireita(vazia), 1);
  assert.ok(achar(vazia, "mont:da") && achar(vazia, "mont:pede"));
  assert.equal(achar(vazia, "mont:confirmar")!.disabled, true);
  const pronta = conferir("troca pronta", await telaMontagem("1", {
    tipo: "troca", para: "2", da: { tipo: "dinheiro", valor: 500 }, pede: { tipo: "item", nome: cheia.itens[0]!.nome, qtd: 3 },
  }));
  assert.equal(achar(pronta, "mont:confirmar")!.disabled, false);
  // /dar tem um menu só.
  const dar = conferir("dar", await telaMontagem("1", { tipo: "dar", para: "2" }));
  assert.ok(achar(dar, "mont:da") && !achar(dar, "mont:pede"));
});

test("/dar: não abre para si mesmo, bot ou quem não tem ficha", async () => {
  const pessoa = (id: string, bot = false) => ({ id, bot }) as User;
  for (const [alvo, motivo] of [[pessoa("1"), "si mesmo"], [pessoa("9", true), "bot"], [pessoa("3"), "sem ficha"]] as const) {
    const p = await abrirMontagem("1", "dar", alvo);
    assert.equal(achar(p, "mont:confirmar"), undefined, motivo);
  }
  assert.equal(MONTAGENS.pegar("1"), null, "recusado não deixa montagem salva");
});

test("proposta no canal: imagem à direita, Aceitar/Recusar e só marca quem recebe", async () => {
  // Mochilas comuns (as cheias recusariam: passaria do máximo por item, e está certo recusar).
  FICHAS.gravar("5", ficha("5", "Mio"));
  FICHAS.gravar("6", ficha("6", "Ren"));
  MOCHILAS.gravar("5", { itens: [], dinheiro: 100 });
  MOCHILAS.gravar("6", { itens: [{ nome: "Bolinho", emoji: "🍡", qtd: 2 }] });
  const r = await abrirOferta({ tipo: "troca", de: "5", para: "6", da: { tipo: "dinheiro", valor: 10 }, pede: { tipo: "item", nome: "Bolinho", qtd: 1 } });
  assert.ok(r.ok);
  const p = conferir("proposta", r.mensagem);
  assert.equal(comImagemADireita(p), 1);
  assert.ok(achar(p, `oferta:aceitar:${r.id}`) && achar(p, `oferta:recusar:${r.id}`));
  assert.deepEqual(p.allowedMentions, { users: ["6"] });
});
