// Ficha: raças, sorteio, chave do personagem de outra obra, validações e telas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MessageFlags } from "discord.js";
import { ATRIBUTOS, ATRIBUTO_MIN, IDADE_MINIMA, RACAS, faixaDoPotencial, racaPorChave, rolarPotencial, sortearRaca } from "../src/data/racas.ts";
import {
  ETAPAS, chavePersonagem, limparPartes, parecidos, partesMudadas, proximaEtapa, validarIdade, validarTexto,
  type DadosDoPersonagem, type Ficha, type Rascunho,
} from "../src/sistemas/ficha/regras.ts";
import {
  avisoDeDecisao, boasVindasDoTopico, cartaoDaAnalise, cartaoDaFichaAprovada, cartaoDeAparencia, cartaoDoResultado, dmDeInatividade, painelDaFicha,
  telaDasRacas, telaDoTopico, telaMinhaFicha, telaRolando,
} from "../src/sistemas/ficha/telas.ts";
import { foraDosLimitesV2, medirV2, type Payload } from "../src/ui/container.ts";

test("chances das raças somam 100% e batem com o combinado", () => {
  assert.equal(RACAS.reduce((s, r) => s + r.chance, 0), 100);
  const chance = Object.fromEntries(RACAS.map((r) => [r.chave, r.chance]));
  assert.deepEqual(chance, { humano: 75, elfo: 5, feerico: 5, demi_humano: 5, slime: 5, anjo: 2.5, demonio: 2.5 });
});

test("toda raça é maior de idade e tem atributos iniciais válidos", () => {
  for (const r of RACAS) {
    assert.equal(r.idade[0], IDADE_MINIMA, `${r.nome}: idade mínima`);
    assert.ok(r.idade[1] > r.idade[0]);
    for (const a of ATRIBUTOS) assert.ok(Number.isInteger(r.inicial[a.chave]) && r.inicial[a.chave] >= ATRIBUTO_MIN, `${r.nome}/${a.nome}`);
  }
  // Só o humano é equilibrado; anjo e demônio, os mais raros, começam mais fortes.
  const humano = racaPorChave("humano")!;
  assert.ok(ATRIBUTOS.every((a) => humano.inicial[a.chave] === humano.inicial.corpo));
  const total = (c: string) => Object.values(racaPorChave(c)!.inicial).reduce((s, v) => s + v, 0);
  assert.ok(total("anjo") > total("humano") && total("demonio") > total("humano"));
});

test("potencial vai do inicial até 3× (para baixo)", () => {
  assert.deepEqual(faixaDoPotencial(3), [3, 9]);
  assert.deepEqual(faixaDoPotencial(4), [4, 12]);
  assert.deepEqual(faixaDoPotencial(5), [5, 15]);
  assert.deepEqual(faixaDoPotencial(1), [1, 3]);
});

test("sorteio da raça segue as chances", () => {
  assert.equal(sortearRaca(() => 0).chave, "humano");
  assert.equal(sortearRaca(() => 0.749).chave, "humano");
  assert.equal(sortearRaca(() => 0.76).chave, "elfo");
  assert.equal(sortearRaca(() => 0.81).chave, "feerico");
  assert.equal(sortearRaca(() => 0.87).chave, "demi_humano");
  assert.equal(sortearRaca(() => 0.92).chave, "slime");
  assert.equal(sortearRaca(() => 0.96).chave, "anjo");
  assert.equal(sortearRaca(() => 0.9999).chave, "demonio");
});

test("potencial sorteado fica entre o inicial e 3× o inicial", () => {
  for (const r of RACAS) {
    const menor = rolarPotencial(r, () => 0);
    const maior = rolarPotencial(r, () => 0.9999);
    for (const a of ATRIBUTOS) {
      assert.equal(menor[a.chave], r.inicial[a.chave], `${r.nome}/${a.nome}: o pior sorteio é o próprio inicial`);
      assert.equal(maior[a.chave], Math.floor(r.inicial[a.chave] * 3), `${r.nome}/${a.nome}: o melhor é 3×`);
    }
  }
});

test("idade depende da raça", () => {
  assert.equal(validarIdade("17", "humano").ok, false);
  assert.deepEqual(validarIdade("18 anos", "humano"), { ok: true, valor: 18 });
  assert.equal(validarIdade("61", "humano").ok, false);
  assert.deepEqual(validarIdade("300", "elfo"), { ok: true, valor: 300 });
  assert.equal(validarIdade("1001", "anjo").ok, false);
  assert.equal(validarIdade("20", undefined).ok, false);
});

test("chave do personagem: conta o personagem, não a versão", () => {
  assert.equal(chavePersonagem("Goku"), "goku");
  assert.equal(chavePersonagem("Goku (Super)"), "goku");
  assert.equal(chavePersonagem("Goku Clássico"), "goku");
  assert.equal(chavePersonagem("  GOKU jovem "), "goku");
  assert.equal(chavePersonagem("Satoru Gojō"), "satoru gojo");
  // Nome que é só "palavra de versão" não some.
  assert.equal(chavePersonagem("Super"), "super");
});

test("nomes parecidos viram aviso para a staff", () => {
  assert.ok(parecidos("goku", "son goku"));
  assert.ok(parecidos("naruto", "naruto uzumaki"));
  assert.ok(parecidos("frieren", "frierem"));
  assert.ok(!parecidos("makima", "maki"));
  assert.ok(!parecidos("goku", "gohan"));
});

test("textos têm mínimo e máximo", () => {
  assert.equal(validarTexto("nome", "Nome", "A").ok, false);
  assert.deepEqual(validarTexto("nome", "Nome", "  Hana   Sato "), { ok: true, valor: "Hana Sato" });
  assert.equal(validarTexto("historia", "História", "x".repeat(1801)).ok, false);
});

// ---------------- Etapas e partes ----------------

const completo: DadosDoPersonagem = {
  nome: "Hana Sato", sexo: "feminino", genero: "mulher", origem: "obra", personagem: "Frieren", obra: "Sousou no Frieren", chavePersonagem: "frieren",
  aparencia: "nao-existe.png", personalidade: "p".repeat(900), historia: "h".repeat(1800), cidade: "tokyo", raca: "elfo", idade: 320,
  atributos: { corpo: 2, destreza: 4, mental: 4, social: 3 }, potencial: { corpo: 4, destreza: 9, mental: 10, social: 5 },
};
// Destino e Dotes de nascimento (30/11/2026): as opções já vêm prontas, para a tela não sortear nem gravar nada no teste.
const extras = { destino: "lider_nato", dotes: ["carismatico", "organizado"], opcoesDeDotes: ["carismatico", "organizado", "atletico", "sortudo", "poliglota"] };
const rascunho = (extra: Partial<Rascunho> = {}): Rascunho => ({ usuario: "1", tipo: "criacao", status: "preenchendo", criadoEm: "2026-11-25", ...completo, ...extras, ...extra });
const ficha: Ficha = { ...completo, usuario: "1", aprovadaEm: "2026-11-25", aprovadaPor: "2" };

test("a próxima etapa é a primeira que falta", () => {
  // A raça vem primeiro: o resto depende dela.
  assert.equal(proximaEtapa({}), "raca");
  assert.equal(proximaEtapa({ raca: "elfo" }), "atributos");
  // Depois dos atributos, o Destino e os Dotes de nascimento.
  assert.equal(proximaEtapa(completo), "destino");
  assert.equal(proximaEtapa({ ...completo, destino: "lider_nato" }), "dotes");
  assert.equal(proximaEtapa({ ...completo, destino: "lider_nato", dotes: ["carismatico"] }), "dotes", "são 2");
  assert.equal(proximaEtapa({ ...completo, ...extras }), null);
  assert.equal(proximaEtapa({ ...completo, tipo: "edicao" }), null, "a edição de ficha aprovada não refaz os dois");
  assert.equal(proximaEtapa({ ...limparPartes(completo, ["historia"]), ...extras }), "textos");
  assert.equal(proximaEtapa({ ...completo, ...extras, origem: "obra", personagem: undefined }), "origem");
  assert.equal(proximaEtapa({ ...completo, ...extras, origem: "oc", personagem: undefined }), null);
});

test("pedir ajuste apaga só as partes marcadas; a rolagem fica", () => {
  const r = limparPartes(completo, ["nome", "aparencia"]);
  assert.equal(r.nome, undefined);
  assert.equal(r.aparencia, undefined);
  assert.equal(r.raca, "elfo");
  assert.deepEqual(r.atributos, completo.atributos);
  assert.deepEqual(partesMudadas(completo, { ...completo, historia: "outra" }), ["historia"]);
});

// ---------------- Telas ----------------

async function conferir(nome: string, pp: Payload | Promise<Payload>) {
  const q = (await pp) as Payload & { content?: unknown; embeds?: unknown };
  assert.ok(q.flags & MessageFlags.IsComponentsV2, `${nome}: sem flag V2`);
  assert.equal(q.content, undefined, `${nome}: tem content`);
  assert.equal(q.embeds, undefined, `${nome}: tem embeds`);
  assert.equal(q.components.length, 1, `${nome}: deve ser UM container`);
  assert.deepEqual(foraDosLimitesV2(medirV2(q.components)), [], nome);
  return q;
}

/** Quantas seções com imagem à direita (cabeçalho com ícone/retrato) a tela tem. */
const comImagemADireita = (p: Payload) =>
  (p.components[0]!.toJSON().components as { type: number; accessory?: { type: number } }[]).filter((c) => c.type === 9 && c.accessory?.type === 11).length;

const ctx = { c: () => "<#1>", r: () => "<@&1>" };

test("toda tela da ficha é um container dentro dos limites (com textos no máximo)", async () => {
  await conferir("painel", painelDaFicha(ctx));
  const racas = await conferir("raças", telaDasRacas());
  // As raças são a VITRINE em imagem (a mesma da etapa 🎲; uma versão só, pedido do dono, 01/12/2026).
  const galerias = (racas.components[0]!.toJSON().components as { type: number }[]).filter((c) => c.type === 12).length;
  assert.equal(galerias, 1, "a vitrine das raças em imagem");
  // Um campo de cada etapa: tirando ele, a tela mostra aquela etapa.
  const campoDa = { nome: "nome", genero: "genero", origem: "origem", aparencia: "aparencia", textos: "personalidade", cidade: "cidade", raca: "raca", idade: "idade", atributos: "atributos", destino: "destino", dotes: "dotes" } as const;
  for (const e of ETAPAS) {
    const conf = await conferir(`confirmar ${e}`, telaDoTopico(rascunho({ confirmar: e })));
    assert.ok(comImagemADireita(conf) >= 1, `confirmar ${e}: cabeçalho sem imagem à direita`);
    assert.ok(conf.files?.some((a) => a.name?.startsWith("banner-")), `confirmar ${e}: sem banner`);
    const sem = rascunho({ [campoDa[e]]: undefined });
    assert.equal(proximaEtapa(sem), e);
    const tela = await conferir(`falta ${e}`, telaDoTopico(sem, "Um erro qualquer para caber junto."));
    assert.ok(tela.files?.some((a) => a.name === `banner-ficha_${e}.webp`), `capítulo ${e} sem o banner dele`);
  }
  // A revelação da raça usa o banner da raça sorteada.
  const revela = await telaDoTopico(rascunho({ confirmar: "raca" }));
  assert.ok(revela.files?.some((a) => a.name === "banner-raca_elfo.webp"));
  await conferir("resumo", telaDoTopico(rascunho({ pendencias: ["historia", "aparencia"], motivo: "m".repeat(900) })));
  await conferir("edição", telaDoTopico(rascunho({ tipo: "edicao" })));
  await conferir("pendente", telaDoTopico(rascunho({ status: "pendente" })));
  await conferir("rolando", telaRolando(rascunho(), "raca", 2, 5));
  await conferir("boas-vindas", boasVindasDoTopico("1", "criacao"));
  const minha = await conferir("minha ficha", telaMinhaFicha({ ...ficha, aparenciaLiberada: true }));
  // A ficha não tem imagem ao lado do título: a aparência grande já é a imagem (pedido do dono).
  assert.equal(comImagemADireita(minha), 0, "ficha com ícone ao lado do título");
  await conferir("ficha aprovada", cartaoDaFichaAprovada(ficha));
  const parecido = { usuario: "3", personagem: "Frierem", obra: "Frieren", chave: "frierem", pendente: false };
  await conferir("staff nova", cartaoDaAnalise(rascunho({ status: "pendente" }), { parecidos: [parecido, parecido] }));
  await conferir("staff edição", cartaoDaAnalise(rascunho({ status: "pendente", tipo: "edicao", historia: "outra ".repeat(300) }), { antes: ficha, parecidos: [] }));
  await conferir("staff decidida", cartaoDaAnalise(rascunho(), { parecidos: [], decisao: { tipo: "ajustes", por: "2", partes: ["historia"], motivo: "m".repeat(900) } }));
  for (const d of [{ tipo: "aprovada", por: "2" }, { tipo: "recusada", por: "2", motivo: "m".repeat(900) }, { tipo: "ajustes", por: "2", partes: ["nome"], motivo: "x" }] as const) {
    await conferir(`decisão ${d.tipo}`, avisoDeDecisao(rascunho(), d as never));
  }
  await conferir("resultado ajustes", cartaoDoResultado(rascunho(), { tipo: "ajustes", por: "2", partes: ["nome", "aparencia", "historia"], motivo: "segredo" }));
  const recusa = await conferir("resultado recusa", cartaoDoResultado(rascunho(), { tipo: "recusada", por: "2", motivo: "segredo" }));
  // O motivo fica só no tópico: nunca no canal público.
  assert.ok(!JSON.stringify(recusa.components[0]!.toJSON()).includes("segredo"), "motivo vazou para o canal público");
  for (const t of ["aviso", "liberada", "devolvida", "perdida"] as const) await conferir(`dm ${t}`, dmDeInatividade(t, "Frieren", 12));
});

test("aparência em uso: um cartão por personagem, com a imagem à direita", async () => {
  const uso = { usuario: "1", personagem: "Frieren", obra: "Sousou no Frieren", desde: "2026-11-25T03:00:00Z" };
  const comFicha = await conferir("cartão", cartaoDeAparencia(uso, ficha, 14));
  assert.equal(comImagemADireita(comFicha), 1, "retrato (ou ícone) à direita");
  const semFicha = await conferir("cartão sem ficha", cartaoDeAparencia({ ...uso, obra: "", desde: "?" }, null, 14));
  assert.equal(comImagemADireita(semFicha), 1, "sem retrato, o ícone 🎭 grande");
});

test("aparência e origem são uma parte só: refazer uma refaz as duas", () => {
  const r = limparPartes(completo, ["aparencia"]);
  assert.equal(r.aparencia, undefined);
  assert.equal(r.origem, undefined);
  assert.equal(r.personagem, undefined);
  assert.equal(r.chavePersonagem, undefined);
  // Primeiro a imagem, depois "de quem é?".
  assert.equal(proximaEtapa({ ...r, ...extras }), "aparencia");
  assert.equal(proximaEtapa({ ...r, ...extras, aparencia: "x.png" }), "origem");
  // Trocar só de personagem também conta como mudança dessa parte.
  assert.deepEqual(partesMudadas(completo, { ...completo, personagem: "Fern", chavePersonagem: "fern" }), ["aparencia"]);
});

test("potencial: 2 rolagens e o jogador escolhe uma", async () => {
  const p1 = { corpo: 2, destreza: 9, mental: 6, social: 4 };
  const p2 = { corpo: 4, destreza: 5, mental: 10, social: 7 };
  const sem = rascunho({ potencial: undefined, potenciais: undefined });
  assert.equal(proximaEtapa(sem), "atributos", "sem escolher, o capítulo continua aberto");
  const botoes = (p: Payload) => JSON.stringify(p.components[0]!.toJSON()).match(/ficha:(rolar|escolher):[a-z0-9]+/g) ?? [];
  const uma = await conferir("uma rolagem", telaDoTopico({ ...sem, potenciais: [p1] }));
  assert.deepEqual(botoes(uma), ["ficha:escolher:0", "ficha:rolar:atributos"], "1ª: ficar com esta ou usar a 2ª");
  const duas = await conferir("duas rolagens", telaDoTopico({ ...sem, potenciais: [p1, p2] }));
  assert.deepEqual(botoes(duas), ["ficha:escolher:0", "ficha:escolher:1"], "2ª: escolher entre as duas, sem rolar de novo");
  // Escolheu: o capítulo fecha.
  assert.notEqual(proximaEtapa({ ...sem, potencial: p2 }), "atributos");
});

test("sexo e gênero: duas escolhas no capítulo logo depois do nome; falta em ficha antiga", async () => {
  const { GENEROS, SEXOS, etapaFeita, limparPartes } = await import("../src/sistemas/ficha/regras.ts");
  assert.deepEqual(SEXOS.map((s) => s.nome), ["Masculino", "Feminino", "Intersexo"]);
  assert.deepEqual(GENEROS.map((g) => g.nome), ["Homem", "Mulher", "Não binário", "Gênero fluido", "Agênero"]);
  assert.equal(ETAPAS.indexOf("genero"), ETAPAS.indexOf("nome") + 1);
  // O capítulo só fecha com as duas respostas.
  assert.ok(etapaFeita({ sexo: "intersexo", genero: "nao-binario" }, "genero"));
  assert.equal(etapaFeita({ sexo: "feminino" }, "genero"), false);
  assert.equal(etapaFeita({ genero: "mulher" }, "genero"), false);
  assert.equal(etapaFeita({ sexo: "feminino", genero: "outro" as never }, "genero"), false);
  // Refazer a parte apaga as duas.
  const limpo = limparPartes({ sexo: "feminino", genero: "mulher", nome: "x" }, ["genero"]);
  assert.deepEqual(limpo, { nome: "x" });
  // Ficha de antes da escolha: é a etapa que falta.
  const { genero: _g, ...antiga } = completo;
  assert.equal(proximaEtapa({ ...antiga, ...extras }), "genero");
});

test("cis e trans saem sozinhos do sexo + gênero; fora do binário fica sem rótulo", async () => {
  const { condicaoDeGenero, generoEmTexto } = await import("../src/sistemas/ficha/regras.ts");
  assert.equal(condicaoDeGenero("masculino", "homem"), "cis");
  assert.equal(condicaoDeGenero("feminino", "mulher"), "cis");
  assert.equal(condicaoDeGenero("masculino", "mulher"), "trans");
  assert.equal(condicaoDeGenero("feminino", "homem"), "trans");
  assert.equal(condicaoDeGenero("intersexo", "mulher"), null);
  assert.equal(condicaoDeGenero("feminino", "nao-binario"), null);
  assert.equal(generoEmTexto({ sexo: "masculino", genero: "mulher" }), "Mulher trans");
  assert.equal(generoEmTexto({ sexo: "feminino", genero: "fluido" }), "Gênero fluido");
  assert.equal(generoEmTexto({ sexo: "feminino" }), null);
});

test("gênero antigo vira sexo + gênero (hermafrodita: intersexo, gênero a escolher)", async () => {
  const { migrarGeneroAntigo } = await import("../src/sistemas/ficha/regras.ts");
  const velho = (g: string) => ({ nome: "x", genero: g as never });
  assert.deepEqual(migrarGeneroAntigo(velho("masculino")), { nome: "x", sexo: "masculino", genero: "homem" });
  assert.deepEqual(migrarGeneroAntigo(velho("feminino")), { nome: "x", sexo: "feminino", genero: "mulher" });
  assert.deepEqual(migrarGeneroAntigo(velho("hermafrodita")), { nome: "x", sexo: "intersexo" });
  // Já no formato novo (ou sem nada): não mexe.
  assert.equal(migrarGeneroAntigo({ sexo: "feminino", genero: "mulher" }), null);
  assert.equal(migrarGeneroAntigo({}), null);
});
