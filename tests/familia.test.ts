// Família: raça do filho (igual ou híbrida), gestação de 7 dias vira vaga, e a troca de personagem (o antigo vira NPC na
// árvore, herança com 10% de imposto, só veículos ficam na mochila, nível e relações zeram). A auditoria bate.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const E = await import("../src/sistemas/economia.ts");
const F = await import("../src/sistemas/familia.ts");
const R = await import("../src/sistemas/relacionamentos.ts");
const { racaDoFilho, racaPorChave } = await import("../src/data/racas.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS, mochilaDe, darDoCatalogo } = await import("../src/sistemas/mochila.ts");
const { PROGRESSO, progressoDe, xpNoComecoDo } = await import("../src/sistemas/progresso.ts");

const ficha = (u: string, nome: string, raca: "humano" | "elfo" | "anjo" | "demonio", sexo: "masculino" | "feminino" | "intersexo" = "feminino") => FICHAS.gravar(u, {
  usuario: u, nome, sexo, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca, idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0",
});
const A = "111111111111111111";
const B = "222222222222222222";
const C = "333333333333333333";
const t0 = Date.UTC(2026, 10, 26, 15);
const DIA = 24 * 60 * 60 * 1000;

test("raça do filho: igual, Meio-X, Nefilim e média dos atributos", () => {
  assert.equal(racaDoFilho("elfo", "elfo"), "elfo");
  const meio = racaPorChave(racaDoFilho("humano", "elfo"))!;
  assert.equal(meio.nome, "Meio-elfo");
  assert.equal(meio.inicial.corpo, Math.ceil((3 + 2) / 2));
  assert.equal(racaPorChave(racaDoFilho("demonio", "anjo"))!.nome, "Nefilim");
});

test("gestação: noivos ou casados, 7 dias, vira vaga com o sobrenome", () => {
  E.ligarEconomia();
  ficha(A, "Akemi", "humano");
  ficha(B, "Haru", "elfo", "masculino");
  for (const u of [A, B]) E.creditarPersonagem(u);
  assert.equal(F.pedirFilho(A, B, t0).ok, false, "sem casamento");
  R.RELACOES.gravar([A, B].sort().join(":"), { status: "casamento", desde: t0 });
  assert.ok(F.escolherSobrenome(A, B, "Kurogane").ok);
  assert.ok(F.pedirFilho(A, B, t0).ok);
  assert.ok(F.responderFilho(B, A, true, t0).ok);
  assert.equal(F.nascimentos(t0 + 6 * DIA), 0);
  assert.equal(F.nascimentos(t0 + 7 * DIA), 1);
  const [, vaga] = F.vagasAbertas()[0]!;
  assert.equal(vaga.sobrenome, "Kurogane");
  assert.equal(racaPorChave(vaga.raca)!.nome, "Meio-elfo");
});

test("a família do casal na tela do par: sobrenome, filho esperando e a barra da gestação", async () => {
  const T = await import("../src/sistemas/relacionamentos-telas.ts");
  const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
  let f = T.familiaNaImagem(A, B, t0)!;
  assert.equal(f.sobrenome, "Kurogane");
  assert.equal(f.esperando, 1);
  assert.equal(f.gestacao, null);
  const chave = [A, B].sort().join(":");
  F.GESTACOES.gravar(chave, { de: A, para: B, aceito: true, desde: t0, nasce: t0 + 4 * DIA, mae: A });
  f = T.familiaNaImagem(A, B, t0)!;
  assert.ok(Math.abs(f.gestacao!.fracao! - 3 / 7) < 1e-9, "3 dos 7 dias já passaram");
  assert.match(f.gestacao!.sub, /4 dias/);
  const p = await T.telaPar(A, B, 0xd9659f);
  assert.deepEqual(foraDosLimitesV2(medirV2(p.components)), []);
  F.GESTACOES.apagar(chave);
  assert.equal(T.familiaNaImagem(A, C, t0), null, "sem relação nem filho: sem o cartão");
});

test("troca de personagem: NPC na árvore, herança com imposto, só veículos, nível e relações zeram", () => {
  ficha(C, "Mei", "humano");
  E.creditarPersonagem(C);
  PROGRESSO.gravar(C, { xp: xpNoComecoDo(12), pontosGastos: 0 });
  assert.ok(F.podeAssumir(C).ok);
  let m = darDoCatalogo(mochilaDe(C), "onigiri", 3);
  assert.ok(m.ok);
  m = darDoCatalogo(m.mochila, "carro", 1);
  assert.ok(m.ok);
  MOCHILAS.gravar(C, m.mochila);
  R.RELACOES.gravar([C, A].sort().join(":"), { status: "amizade", desde: t0 });
  // Mei já tinha um filho (outro nó) apontando para ela: depois da troca ele aponta para o NPC.
  F.ARVORE.gravar("filho-antigo", { pais: [C], nome: "Yui", raca: "humano", npc: true });
  const dinheiro = E.saldoDaConta(C) + E.saldoDe(`carteira:${C}`);
  const [vagaId] = F.vagasAbertas()[0]!;
  const r = F.trocarDePersonagem(C, vagaId, FICHAS.pegar(C)!);
  assert.ok(r.ok);
  const imposto = Math.floor(dinheiro * F.IMPOSTO_DA_HERANCA);
  assert.equal(r.ok && r.imposto, imposto);
  assert.equal(E.saldoDaConta(C) + E.saldoDe(`carteira:${C}`), dinheiro - imposto);
  assert.deepEqual(mochilaDe(C).itens.map((x) => x.id), ["carro"], "só o veículo passa");
  assert.equal(progressoDe(C).xp, 0, "o filho começa do nível 1");
  assert.equal(R.relacaoEntre(C, A), null, "as relações do antigo não passam");
  assert.deepEqual(F.paisDe(C).sort(), [A, B].sort(), "o novo é filho do casal");
  const npc = F.paisDe("filho-antigo")[0]!;
  assert.ok(npc.startsWith("npc:") && F.ehNpc(npc) && F.nomeNaArvore(npc) === "Mei");
  assert.equal(F.vagasAbertas().length, 0);
  assert.equal(E.auditoria().diferenca, 0);
});

test("tela da árvore cabe no container", async () => {
  const T = await import("../src/sistemas/relacionamentos-telas.ts");
  const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
  const p = await T.telaFamilia(C, 0xd9659f);
  assert.deepEqual(foraDosLimitesV2(medirV2(p.components)), []);
});

test("árvore, filhos esperando e ships saem em imagem deitada (vazias e cheias)", async () => {
  const I = await import("../src/ui/familia-imagem.ts");
  const sharp = (await import("sharp")).default;
  const deitada = async (b: Buffer) => {
    const m = await sharp(b).metadata();
    assert.equal(m.width, 1200);
    assert.ok(m.height! <= 820, `alta demais: ${m.height}`);
  };
  const pessoa = (nome: string, papel: string, voce = false) => ({ nome, papel, emoji: "👤", raca: "Humano", foto: null, npc: false, voce });
  const ligacoes = [[["Avô/avó"], ["Pai/mãe"]], [["Pai/mãe"], ["Você"]], [["Você"], ["Filho(a)"]], [["Filho(a)"], ["Neto(a)"]]] as const;
  await deitada(await I.desenharArvore(0xd9659f, { titulo: "Família", sub: "sub", chips: [], faixas: [[pessoa("Eu", "Você", true)]], ligacoes }));
  await deitada(await I.desenharArvore(0xd9659f, {
    titulo: "Família", sub: "sub", chips: [], ligacoes, uniao: ["Você", "Cônjuge"],
    faixas: [[pessoa("A", "Avô/avó")], Array.from({ length: 9 }, (_, n) => pessoa(`P${n}`, "Pai/mãe")), [pessoa("Eu", "Você", true)], [pessoa("F", "Filho(a)")], [pessoa("N", "Neto(a)")]],
  }));
  await deitada(await I.desenharVagas(0xd9659f, { titulo: "Filhos", sub: "sub", regra: "regra", vagas: [], mais: 0 }));
  await deitada(await I.desenharVagas(0xd9659f, {
    titulo: "Filhos", sub: "sub", regra: "regra", mais: 3,
    vagas: Array.from({ length: 6 }, () => ({ pais: "A & B", raca: null, familia: null, selos: [{ emoji: "✍️", texto: "alguém está criando" }, { emoji: "🤰", texto: "só a mãe: A", alerta: true }] })),
  }));
  await deitada(await I.desenharShips(0xd9659f, { titulo: "Ships", sub: "sub", ships: [] }));
  const ship = (n: number) => ({ nome: `Ship ${n}`, a: { nome: "A", foto: null }, b: { nome: "B", foto: null }, torcida: 10 - n });
  await deitada(await I.desenharShips(0xd9659f, { titulo: "Ships", sub: "sub", ships: Array.from({ length: 10 }, (_, n) => ship(n)) }));
  // Assumir um filho: a herança mais comprida (com dívida) e o máximo de traços.
  await deitada(await I.desenharAssumir(0xd9659f, {
    titulo: "Filho(a) de A & B", sub: "sub", chips: [{ emoji: "🏷️", texto: "Kurogane" }],
    raca: { emoji: "🧝", nome: "Meio-elfo", destaque: "um texto de destaque comprido para ver se quebra em duas linhas sem passar do cartão" },
    atributos: [1, 2, 3, 4].map((n) => ({ emoji: "💪", nome: "Corpo", inicial: n, maximo: n * 3 })),
    tracos: [{ emoji: "✨", nome: "Vantagem comprida um", bom: true }, { emoji: "✨", nome: "Vantagem comprida dois", bom: true }, { emoji: "💧", nome: "Desvantagem", bom: false }],
    quem: "Akemi", passa: Array.from({ length: 6 }, () => ({ emoji: "💴", rotulo: "Dinheiro", valor: "M¥ 1.234.567" })),
    ficam: Array.from({ length: 6 }, () => ({ emoji: "🎒", rotulo: "Itens da mochila" })),
    situacao: { ok: false, emoji: "🔒", texto: "Trocar de personagem pede nível 10" },
  }));
});
