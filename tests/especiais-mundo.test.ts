// Destino e Dotes no MUNDO (30/11/2026): viagem (passagem, combustível, manutenção, Agilidade, Asas do céu, chegada com XP e
// o feito das cidades), compras grandes (`precoGrande`), lojas (Livraria, Sortudo, entrega), casa (Escritório, horta,
// academia, cozinha), lazer (XP do placar, Relaxar, Anomalia) e celular (contatos, post com XP, feito do MiChat).
// Quem não tem o especial paga e ganha como antes. A auditoria da economia bate sempre.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const J = await import("../src/sistemas/empregos.ts");
const V = await import("../src/sistemas/viagem.ts");
const Lj = await import("../src/sistemas/lojas.ts");
const C = await import("../src/sistemas/casa.ts");
const CE = await import("../src/sistemas/casa-efeitos.ts");
const Mo = await import("../src/sistemas/moradia.ts");
const Lz = await import("../src/sistemas/lazer.ts");
const Cel = await import("../src/sistemas/celular/dados.ts");
const { CIDADES } = await import("../src/data/cidades.ts");
type ChaveCidade = import("../src/data/cidades.ts").ChaveCidade;
const { MORADIAS } = await import("../src/data/moradias.ts");
const { ACADEMIA, HORTA, ID_DA_ROSA, ID_DOS_INGREDIENTES, PONTOS_DE_PRATICA, COMODOS } = await import("../src/data/comodos.ts");
const { lojaDa } = await import("../src/data/lojas.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS, mochilaDe } = await import("../src/sistemas/mochila.ts");
const { DESTINOS_DOS_PERSONAGENS } = await import("../src/sistemas/destino.ts");
const { DOTES_DOS_PERSONAGENS, dotesDe, progressoDoFeito } = await import("../src/sistemas/dotes.ts");
const { NECESSIDADES } = await import("../src/sistemas/necessidades.ts");
const { progressoDe } = await import("../src/sistemas/progresso.ts");

const bate = () => assert.equal(E.auditoria().diferenca, 0, "a auditoria tem que bater");
const ficha = (u: string, cidade: ChaveCidade = "hanazono") => FICHAS.gravar(u, {
  usuario: u, nome: u, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade, raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 7, destreza: 7, mental: 7, social: 7 }, aprovadaEm: "x", aprovadaPor: "0",
});
/** Equipa Dotes já fora da sintonia. */
const dotes = (u: string, chaves: string[], escolha?: string) =>
  DOTES_DOS_PERSONAGENS.gravar(u, { colecao: chaves, equipados: chaves.map((chave) => ({ chave, desde: 0, ...(escolha ? { escolha } : {}) })) });
const destino = (u: string, chave: string, extra: object = {}) => DESTINOS_DOS_PERSONAGENS.gravar(u, { chave, desde: 0, ...extra });
const dar = (u: string, id: string, qtd = 1) => MOCHILAS.gravar(u, { ...mochilaDe(u), itens: [...mochilaDe(u).itens, { id, nome: id, emoji: "📦", qtd }] });
const qtd = (u: string, id: string) => mochilaDe(u).itens.find((x) => x.id === id)?.qtd ?? 0;
const comDinheiro = (u: string) => { E.creditarPersonagem(u); E.mover("mibank", `banco:${u}`, 200_000, "admin", "teste"); };

E.prepararEconomia();
J.abrirEmpresas();
const t0 = Date.UTC(2026, 10, 30, 15);

// ---------------- Viagem ----------------

test("passagem: Poliglota −10%, com o Espírito Aventureiro −20%; quem não tem paga a tabela", () => {
  for (const u of ["v0", "v1", "v2"]) ficha(u);
  dotes("v1", ["poliglota"]);
  dotes("v2", ["poliglota", "espirito_aventureiro"]);
  const base = V.MEIOS.trem!.custo.perto!;
  const custo = (u: string) => (V.cotarPara(u, "hanazono", "tokyo", "trem") as { custo: number }).custo;
  assert.equal(custo("v0"), base);
  assert.equal(custo("v1"), Math.round(base * 0.9));
  assert.equal(custo("v2"), Math.round(base * 0.8));
  // O caixa da Estação recebe o que foi pago.
  comDinheiro("v2");
  const caixa = E.saldoDe("empresa:estacao");
  const r = V.partir("v2", "tokyo", "trem", "carteira", [], t0);
  assert.ok(r.ok && r.custo === Math.round(base * 0.8));
  assert.equal(E.saldoDe("empresa:estacao"), caixa + Math.round(base * 0.8));
  bate();
});

test("combustível: Espírito Aventureiro + Inventivo −25%; manutenção das aeronaves com Herdeiro Celeste + Inventivo para em −50%", () => {
  ficha("c1");
  dotes("c1", ["espirito_aventureiro", "inventivo"]);
  const base = V.MEIOS.carro!.custo.perto!;
  assert.equal((V.cotarPara("c1", "hanazono", "tokyo", "carro") as { custo: number }).custo, Math.round(base * 0.75));
  ficha("c2");
  assert.equal(V.manutencaoDe("c2", V.MODELOS.jato!), V.MODELOS.jato!.manutencao, "sem nada: a manutenção cheia");
  destino("c2", "herdeiro_celeste");
  dotes("c2", ["inventivo"]);
  assert.equal(V.manutencaoDe("c2", V.MODELOS.jato!), Math.round(V.MODELOS.jato!.manutencao! * 0.5), "−65% vira −50% (o teto)");
});

test("Agilidade Natural: moto e bicicleta 20% mais rápidas; o carro não", () => {
  ficha("ag0");
  ficha("ag1");
  dotes("ag1", ["agilidade_natural"]);
  const min = (u: string, m: string) => (V.cotarPara(u, "hanazono", "tokyo", m) as { minutos: number }).minutos;
  assert.equal(min("ag1", "moto"), Math.round(min("ag0", "moto") * 0.8));
  assert.equal(min("ag1", "bicicleta"), Math.round(min("ag0", "bicicleta") * 0.8));
  assert.equal(min("ag1", "carro"), min("ag0", "carro"));
});

test("Asas do céu: a viagem sem passageiros chega na hora e as asas se gastam; a próxima demora", () => {
  ficha("as");
  comDinheiro("as");
  destino("as", "herdeiro_celeste", { asas: true });
  assert.ok(V.temAsas("as"));
  const r = V.partir("as", "tokyo", "trem", "carteira", [], t0);
  assert.ok(r.ok && r.instantaneo);
  assert.deepEqual(V.localDe("as"), { cidade: "tokyo" });
  assert.equal(V.temAsas("as"), false);
  const r2 = V.partir("as", "yokohama", "trem", "carteira", [], t0 + 1000);
  assert.ok(r2.ok && !r2.instantaneo && V.localDe("as").viagem);
  bate();
});

test("Espírito Aventureiro: a primeira chegada do dia numa cidade diferente da anterior dá +40 XP; o feito pede todas as cidades", () => {
  ficha("ea");
  comDinheiro("ea");
  dotes("ea", ["espirito_aventureiro"]);
  const xp0 = progressoDe("ea").xp;
  assert.ok(V.partir("ea", "tokyo", "trem", "carteira", [], t0).ok);
  V.chegadas(t0 + 60 * 60 * 1000);
  assert.equal(progressoDe("ea").xp, xp0 + V.XP_DA_CHEGADA);
  assert.ok(V.partir("ea", "yokohama", "trem", "carteira", [], t0 + 61 * 60 * 1000).ok);
  V.chegadas(t0 + 2 * 60 * 60 * 1000);
  assert.equal(progressoDe("ea").xp, xp0 + V.XP_DA_CHEGADA, "a segunda chegada do dia não dá");
  assert.equal(V.aoChegar("ea", "yokohama", t0 + 2 * 86_400_000), 0, "no outro dia, a mesma cidade da anterior não dá");
  assert.equal(V.aoChegar("ea", "kyoto", t0 + 2 * 86_400_000), V.XP_DA_CHEGADA);

  // O feito: quem ainda não tem o Dote ganha ao chegar à última cidade.
  ficha("fe");
  for (const c of CIDADES.slice(0, -1)) V.aoChegar("fe", c.chave, t0);
  assert.equal(progressoDoFeito("fe", "espirito_aventureiro"), CIDADES.length - 1);
  assert.ok(!dotesDe("fe").colecao.includes("espirito_aventureiro"));
  V.aoChegar("fe", CIDADES.at(-1)!.chave, t0);
  assert.ok(dotesDe("fe").colecao.includes("espirito_aventureiro"), "chegou a todas: o Dote entra na coleção");
  bate();
});

// ---------------- Compras grandes e lojas ----------------

test("Bom Negociador: moradia, obras, cômodos e veículos 6% mais baratos", () => {
  ficha("bn0");
  ficha("bn", "tokyo");
  dotes("bn", ["bom_negociador"]);
  assert.equal(CE.comPrecoGrande("bn0", 1000), 1000);
  assert.equal(CE.comPrecoGrande("bn", 1000), 940);
  assert.equal(Mo.precoDaMoradia("bn", "apartamento"), Math.round(MORADIAS.apartamento.compra * 0.94));
  assert.equal(C.custoDeConstruir("bn", "escritorio"), Math.round(COMODOS.escritorio.construir * 0.94));
  // Veículo: a raça (humano −5%) e o precoGrande (−6%) somam.
  assert.equal(Lj.ajusteDoPreco("bn", "concessionaria", "carro"), -11);
  assert.equal(Lj.ajusteDoPreco("bn", "konbini", "onigiri"), -5, "fora dos veículos, só a raça");
  comDinheiro("bn");
  const conta = E.saldoDe("banco:bn");
  assert.ok(Mo.comprar("bn", "apartamento", "tokyo", t0).ok);
  assert.equal(E.saldoDe("banco:bn"), conta - Mo.precoDaMoradia("bn", "apartamento"));
  bate();
});

test("Livraria Kotonoha −15% e a entrega do MiMarket pela metade", () => {
  ficha("lv");
  dotes("lv", ["conhecimento_enciclopedico", "facilidade_com_tecnologia"]);
  assert.equal(Lj.ajusteDoPreco("lv", Lj.EMPRESA_DA_LIVRARIA, "carta"), -20, "−5 da raça e −15 da livraria");
  assert.equal(Lj.ajusteDoPreco("lv", "konbini", "onigiri"), -5);
  assert.equal(Lj.taxaDaEntregaDe(3, "lv"), Lj.taxaDaEntrega(3) / 2);
  ficha("lv0");
  assert.equal(Lj.taxaDaEntregaDe(3, "lv0"), Lj.taxaDaEntrega(3));
});

test("Sortudo: no balcão, 1 a mais de graça (a reserva paga a loja), até 2 por dia; no app, nunca", () => {
  ficha("sr");
  comDinheiro("sr");
  dotes("sr", ["sortudo"]);
  const loja = lojaDa("konbini")!;
  const sorte = () => 0;
  for (let k = 0; k < 2; k++) {
    const estoque = Lj.estoqueDe(loja, "onigiri");
    const antes = qtd("sr", "onigiri");
    const r = Lj.comprar("sr", "konbini", "onigiri", 1, "balcao", "carteira", sorte, t0);
    assert.ok(r.ok && r.brinde, "brinde");
    assert.equal(qtd("sr", "onigiri"), antes + 2);
    assert.equal(Lj.estoqueDe(loja, "onigiri"), estoque - 2);
    bate();
  }
  const r3 = Lj.comprar("sr", "konbini", "onigiri", 1, "balcao", "carteira", sorte, t0);
  assert.ok(r3.ok && !r3.brinde, "o terceiro do dia não vem");
  const r4 = Lj.comprar("sr", "konbini", "onigiri", 1, "balcao", "carteira", sorte, t0 + 86_400_000);
  assert.ok(r4.ok && r4.brinde, "no outro dia, volta");
  dar("sr", "celular_intermediario");
  const r6 = Lj.comprar("sr", "konbini", "onigiri", 1, "app", "banco", sorte, t0 + 86_400_000);
  assert.ok(r6.ok && !r6.brinde, "pelo app, não tem brinde");
  ficha("sr0");
  comDinheiro("sr0");
  const r5 = Lj.comprar("sr0", "konbini", "onigiri", 1, "balcao", "carteira", sorte, t0);
  assert.ok(r5.ok && !r5.brinde, "sem o Dote, nada");
  bate();
});

// ---------------- Casa ----------------

/** Uma casa na cidade da ficha, com os cômodos dados no nível 1. */
function casa(u: string, comodos: string[]) {
  Mo.MORADIAS_.gravar(`${u}:casa`, {
    dono: u, tipo: "casa", comodos: comodos.map((t) => ({ id: t, tipo: t as "quarto", nivel: 1 })), cidade: FICHAS.pegar(u)!.cidade,
    privada: true, moradores: [], convidados: [], bau: [], canal: null, vence: 0, desde: 0,
  });
}

test("Escritório +1 s (Inventivo), só para quem tem um Escritório", () => {
  ficha("es");
  dotes("es", ["inventivo"]);
  assert.equal(CE.segundosDoEscritorio("es"), 0, "sem escritório, nada");
  casa("es", ["escritorio"]);
  ficha("es0");
  casa("es0", ["escritorio"]);
  assert.equal(CE.segundosDoEscritorio("es"), CE.segundosDoEscritorio("es0") + 1);
});

test("horta: Caçador Nato +1 Ingrediente; Afinidade Elemental (terra) +1 Ingrediente e +1 rosa", () => {
  ficha("h0");
  ficha("h1");
  ficha("h2");
  dotes("h1", ["cacador_nato"]);
  dotes("h2", ["afinidade_elemental"], "terra");
  for (const u of ["h0", "h1", "h2"]) {
    casa(u, ["horta"]);
    assert.ok(C.regar(u, u, "casa", t0).ok);
  }
  assert.equal(qtd("h0", ID_DOS_INGREDIENTES), HORTA.ingredientes[0]);
  assert.equal(qtd("h1", ID_DOS_INGREDIENTES), HORTA.ingredientes[0] + 1);
  assert.equal(qtd("h2", ID_DOS_INGREDIENTES), HORTA.ingredientes[0] + 1);
  assert.equal(qtd("h2", ID_DA_ROSA), HORTA.rosas[0] + 1);
});

test("Academia: Atlético +25% de XP no treino", () => {
  ficha("at");
  dotes("at", ["atletico"]);
  casa("at", ["academia"]);
  NECESSIDADES.gravar("at", { fome: 100, sede: 100, energia: 100, higiene: 100, em: t0 });
  const xp = progressoDe("at").xp;
  assert.ok(C.treinar("at", "at", "casa", t0).ok);
  assert.equal(progressoDe("at").xp, xp + Math.round(ACADEMIA.xp[0] * 1.25));
});

test("cozinha: Artesão Nato +1 de prática, Prodígio ×1,5, Mãos Habilidosas não queima", () => {
  ficha("cz0");
  ficha("cz1");
  ficha("cz2");
  dotes("cz1", ["artesao_nato", "maos_habilidosas"]);
  dotes("cz2", ["artesao_nato"]);
  destino("cz2", "prodigio_inigualavel");
  assert.equal(C.praticaDe("cz0", "bom"), PONTOS_DE_PRATICA.bom);
  assert.equal(C.praticaDe("cz1", "bom"), PONTOS_DE_PRATICA.bom + 1);
  assert.equal(C.praticaDe("cz2", "excelente"), Math.round((PONTOS_DE_PRATICA.excelente + 1) * 1.5));
  assert.equal(C.placarDaPanela("cz0", "mal"), "mal");
  assert.equal(C.placarDaPanela("cz1", "mal"), "raspando");
  // O prato do Mal com Mãos Habilidosas: as porções de sempre.
  C.COZINHANDO.gravar("cz1", { dono: "cz1", tipo: "casa", item: "refeicao_caseira", porcoes: 2, em: t0 });
  const p = C.servirPrato("cz1", "mal");
  assert.equal(p?.porcoes, 2);
  assert.equal(p?.queimou, false);
  C.COZINHANDO.gravar("cz0", { dono: "cz0", tipo: "casa", item: "refeicao_caseira", porcoes: 2, em: t0 });
  assert.equal(C.servirPrato("cz0", "mal")?.porcoes, 1, "sem o Dote, uma queima");
});

// ---------------- Lazer ----------------

test("lazer: XP do placar +30% (Predestinado) e +25% (Espírito Competitivo) somam; Relaxar +30%", () => {
  ficha("lz0");
  ficha("lz1");
  destino("lz1", "predestinado_a_vitoria");
  dotes("lz1", ["espirito_competitivo", "percepcao_espiritual"]);
  assert.equal(Lz.xpDoPlacarDe("lz0", 80), 80);
  assert.equal(Lz.xpDoPlacarDe("lz1", 80), Math.round(80 * 1.55));
  assert.equal(Lz.xpDoPlacarDe("lz1", 0), 0);
  for (const u of ["lz0", "lz1"]) {
    ficha(u, "sapporo");
    comDinheiro(u);
    V.LOCAIS.gravar(u, { cidade: "sapporo" });
    NECESSIDADES.gravar(u, { fome: 100, sede: 100, energia: 10, higiene: 10, em: t0 });
    assert.ok(Lz.entrar(u, "sapporo_mirante-moiwa", undefined, t0).ok);
  }
  const ganho = (u: string) => (NECESSIDADES.pegar(u)!.energia ?? 0) - 10;
  assert.equal(ganho("lz1"), Math.round(ganho("lz0") * 1.3));
  bate();
});

test("Anomalia do Mundo: uma entrada a mais no mesmo lugar, uma vez por semana", () => {
  ficha("an", "sapporo");
  comDinheiro("an");
  destino("an", "anomalia_do_mundo");
  V.LOCAIS.gravar("an", { cidade: "sapporo" });
  const lugar = "sapporo_mirante-moiwa";
  assert.ok(Lz.entrar("an", lugar, undefined, t0).ok);
  assert.ok(Lz.entrar("an", lugar, undefined, t0 + 1000).ok, "a regra quebrada");
  assert.equal(Lz.entrar("an", lugar, undefined, t0 + 2000).ok, false, "a vez da semana já foi");
  ficha("an0", "sapporo");
  comDinheiro("an0");
  V.LOCAIS.gravar("an0", { cidade: "sapporo" });
  assert.ok(Lz.entrar("an0", lugar, undefined, t0).ok);
  assert.equal(Lz.entrar("an0", lugar, undefined, t0 + 1000).ok, false, "sem a Anomalia, uma por dia");
  bate();
});

// ---------------- Celular ----------------

test("celular: +5 contatos, post com XP 1 vez por dia, e cada mensagem conta para o Bom Ouvinte", () => {
  for (const u of ["ce0", "ce1"]) {
    ficha(u);
    dar(u, "celular_basico");
  }
  dotes("ce1", ["facilidade_com_tecnologia", "talento_artistico"]);
  assert.equal(Cel.maxContatos("ce1"), Cel.maxContatos("ce0") + Cel.CONTATOS_A_MAIS);
  ficha("ce2");
  assert.equal(Cel.maxContatos("ce2"), 0, "sem celular, sem agenda");

  const xp = progressoDe("ce1").xp;
  assert.equal(Cel.xpDoPost("ce1", t0), Cel.XP_DO_POST);
  assert.equal(Cel.xpDoPost("ce1", t0 + 1000), 0, "uma vez por dia");
  assert.equal(progressoDe("ce1").xp, xp + Cel.XP_DO_POST);
  assert.equal(Cel.xpDoPost("ce0", t0), 0);

  assert.ok(Cel.salvarContato("ce0", "ce1"));
  assert.ok(Cel.mandarMensagem("ce0", "ce1", "oi", t0).ok);
  assert.ok(Cel.mandarMensagem("ce0", "ce1", "tudo bem?", t0 + 3000).ok);
  assert.equal(progressoDoFeito("ce0", "bom_ouvinte"), 2);
});
