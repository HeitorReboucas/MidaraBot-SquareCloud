// Destino e Dotes no personagem (30/11/2026): XP de RP, pontos de atributo, corpo, combate, acessórios, mochila, afinidade,
// relacionamentos e perfil. Banco em memória; cada teste tem as próprias pessoas.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const P = await import("../src/sistemas/progresso.ts");
const N = await import("../src/sistemas/necessidades.ts");
const C = await import("../src/sistemas/combate.ts");
const AD = await import("../src/sistemas/acessorios-dados.ts");
const AF = await import("../src/sistemas/afinidade.ts");
const REL = await import("../src/sistemas/relacionamentos.ts");
const { localOcultoPara } = await import("../src/sistemas/perfil.ts");
const { capacidade, MOCHILAS } = await import("../src/sistemas/mochila.ts");
const { ITENS } = await import("../src/data/itens.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { DESTINOS_DOS_PERSONAGENS } = await import("../src/sistemas/destino.ts");
const { DOTES_DOS_PERSONAGENS, progressoDoFeito } = await import("../src/sistemas/dotes.ts");
const { CONTATOS } = await import("../src/sistemas/celular/dados.ts");

const H = 60 * 60 * 1000;
const ANTES = Date.now() - 30 * 24 * H; // equipado há um mês: já passou da sintonia em qualquer hora de teste
const ficha = (u: string, raca = "humano") => FICHAS.gravar(u, { usuario: u, nome: u, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h",
  cidade: "tokyo", raca: raca as never, idade: 25, atributos: { corpo: 4, destreza: 4, mental: 4, social: 4 },
  potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0" });
const destino = (u: string, chave: string, extra: object = {}) => DESTINOS_DOS_PERSONAGENS.gravar(u, { chave, desde: ANTES, ...extra });
const dotes = (u: string, ...chaves: (string | [string, string])[]) => DOTES_DOS_PERSONAGENS.gravar(u, {
  colecao: chaves.map((c) => (Array.isArray(c) ? c[0] : c)),
  equipados: chaves.map((c) => (Array.isArray(c) ? { chave: c[0], desde: ANTES, escolha: c[1] } : { chave: c, desde: ANTES })),
});
const pessoa = (u: string, raca?: string) => { ficha(u, raca); return u; };

// ---------------- Pontos ----------------

test("pontos: Prodígio a cada 2 níveis; Além dos Limites depois do 50 (até +4); perder o Destino não deixa negativo", () => {
  const u = pessoa("pt1");
  const xp12 = P.xpNoComecoDo(12);
  assert.equal(P.pontosGanhos(xp12, u), 4);
  destino(u, "prodigio_inigualavel");
  assert.equal(P.pontosGanhos(xp12, u), 6);
  assert.equal(P.pontosNoNivel(12, u), 6);
  assert.equal(P.pontosGanhos(xp12), 4, "sem `u`: a regra de todos");

  const v = pessoa("pt2");
  const xp50 = P.xpNoComecoDo(50);
  destino(v, "alem_dos_limites");
  assert.equal(P.pontosGanhos(xp50 + 31_000, v), 16 + 2);
  assert.equal(P.pontosGanhos(xp50 + 999_999, v), 16 + 4, "no máximo +4");

  // Gastou 6 com o Prodígio e trocou de Destino: nível 12 dá 4, os livres ficam 0.
  P.PROGRESSO.gravar(u, { xp: xp12, pontosGastos: 6 });
  DESTINOS_DOS_PERSONAGENS.gravar(u, { chave: "sorte_de_principiante", desde: ANTES });
  assert.equal(P.pontosLivres(P.progressoDe(u), u), 0);
});

// ---------------- XP de RP ----------------

const msg = (o: Partial<Parameters<typeof P.percentualDeXp>[1]> = {}) =>
  ({ caracteres: 300, agora: Date.parse("2026-11-30T17:00:00Z") /* 14h em Brasília */, canal: "c1", rpHoje: 10, ...o });

test("XP: condições do Destino e dos Dotes somam no teto deles; as 3 primeiras do dia ficam fora", () => {
  const u = pessoa("xp1"); // humano: +10
  assert.equal(P.percentualDeXp(u, msg()), 10);
  dotes(u, "criatividade_natural", "inquieto");
  assert.equal(P.percentualDeXp(u, msg()), 10, "mensagem curta, mesmo canal");
  assert.equal(P.percentualDeXp(u, msg({ caracteres: 800 })), 20, "cena longa +10");
  assert.equal(P.percentualDeXp(u, msg({ caracteres: 800, canalAnterior: "c0" })), 28, "+8 do canal diferente");
  destino(u, "coroa_do_destino"); // xp 15: 15 + 10 + 8 passa do teto de 25
  assert.equal(P.percentualDeXp(u, msg({ caracteres: 800, canalAnterior: "c0" })), 10 + 25);

  const w = pessoa("xp2");
  dotes(w, "no_momento_certo");
  assert.equal(P.percentualDeXp(w, msg({ rpHoje: 0 })), 10 + 40);
  assert.equal(P.percentualDeXp(w, msg({ rpHoje: 3 })), 10);

  const m = pessoa("xp3");
  dotes(m, "madrugador");
  assert.equal(P.percentualDeXp(m, msg({ agora: Date.parse("2026-11-30T11:00:00Z") })), 20, "8h em Brasília");
  assert.equal(P.percentualDeXp(m, msg()), 10, "14h não");
});

test("XP: Momento de protagonista é buff temporário (vale o mais forte); Desafiante contra a maré +15", () => {
  const u = pessoa("xp4");
  destino(u, "protagonista_de_sua_era", { momentoAte: Date.now() + H });
  assert.equal(P.percentualDeXp(u, msg({ agora: Date.now() })), 10 + 12 + 50);

  const d = pessoa("xp5");
  destino(d, "desafiante_do_destino");
  assert.equal(P.percentualDeXp(d, msg({ agora: Date.now() })), 10);
  N.NECESSIDADES.gravar(d, { ...N.novas(Date.now()), fome: 10 });
  assert.equal(P.percentualDeXp(d, msg({ agora: Date.now() })), 10 + 15);
});

test("XP fora do teto: lugar novo (+40 e o feito), RP juntos (+3), Líder Nato uma vez por par por dia", () => {
  const u = pessoa("ex1");
  dotes(u, "curioso_por_natureza", "no_lugar_certo");
  const base = { ...msg({ agora: Date.now() }), rpDaCidade: true, lugares: [] as string[], parceiros: [] as string[] };
  const esp = P.especiaisDe(u);
  assert.deepEqual(P.extrasDoRp(u, base, esp), { xp: 40, pct: 0, lugarNovo: true });
  assert.deepEqual(P.extrasDoRp(u, { ...base, lugares: ["c1"] }, esp), { xp: 0, pct: 0, lugarNovo: false });
  assert.equal(P.extrasDoRp(u, { ...base, lugares: ["c1"], parceiros: ["ex2"] }, esp).xp, 3);

  const lider = pessoa("ex2");
  destino(lider, "lider_nato");
  const outro = pessoa("ex3");
  const junto = { ...base, lugares: ["c1"], parceiros: [lider] };
  assert.equal(P.extrasDoRp(outro, junto, P.especiaisDe(outro)).pct, 10);
  assert.equal(P.extrasDoRp(outro, junto, P.especiaisDe(outro)).pct, 0, "uma vez por par, por dia");
  assert.equal(P.extrasDoRp(lider, { ...junto, parceiros: [outro] }, P.especiaisDe(lider)).pct, 5);
});

// ---------------- Corpo ----------------

test("corpo: Instinto de Perigo (20), Boa Constituição (36 h), descanso 6 h e +10% de vida", () => {
  const t = Date.now();
  const p = pessoa("co1");
  dotes(p, "instinto_de_perigo", "boa_constituicao");
  const r = N.regrasDoCorpo(p)!;
  assert.equal(r.limite, 20);
  assert.equal(r.horasAteDoenca, 36);
  const fome22 = { ...N.novas(t), fome: 22 };
  assert.deepEqual(N.debuffsDe({ ...fome22, regras: r }), []);
  assert.deepEqual(N.debuffsDe(fome22), ["fome"]);
  N.NECESSIDADES.gravar(p, { ...N.novas(t), fome: 0, zeroDesde: t - 30 * H });
  assert.ok(!N.necessidadesDe(p, t).doente, "30 h: ainda não");
  const q = pessoa("co2");
  N.NECESSIDADES.gravar(q, { ...N.novas(t), fome: 0, zeroDesde: t - 30 * H });
  assert.ok(N.necessidadesDe(q, t).doente, "sem o Dote: 24 h");

  const v = pessoa("co3");
  destino(v, "vontade_de_ferro");
  dotes(v, "sobrevivente");
  N.NECESSIDADES.gravar(v, { ...N.novas(t), dano: 60, curouDescansandoEm: t - 6.5 * H });
  const d = N.descansar(N.necessidadesDe(v, t), t, 100);
  assert.equal(d.curou, 40, "6 h depois já cura, 30% + 10%");
  const sem = N.descansar({ ...N.novas(t), dano: 60, curouDescansandoEm: t - 6.5 * H }, t, 100);
  assert.equal(sem.curou, 0, "sem o Destino: 8 h");
});

test("corpo: debuffs que valem pela pessoa (penalidadeDe), Exaustão −1 da Vontade de Ferro", () => {
  const t = Date.now();
  const e = pessoa("pe1");
  destino(e, "espirito_inabalavel");
  const fraco = { ...N.novas(t), fome: 10, sede: 0 }; // Fome −1, Desidratação −3
  assert.equal(N.penalidade(fraco), 4);
  assert.equal(N.penalidadeDe(e, fraco), 0 + 2);
  const v = pessoa("pe2");
  destino(v, "vontade_de_ferro");
  assert.equal(N.penalidadeDe(v, { ...N.novas(t), energia: 0 }), 1);
  assert.equal(N.penalidadeDe("ninguem", { ...N.novas(t), energia: 0 }), 3);
});

test("corpo: Sobrevivente acorda sozinho depois de 6 h e conta o feito; quem não tem fica caído", () => {
  const t = Date.now();
  const s = pessoa("in1");
  dotes(s, "sobrevivente");
  const max = N.vidaMaximaDe(s);
  N.NECESSIDADES.gravar(s, { ...N.novas(t), dano: max, inconscienteDesde: t - 7 * H });
  const n = N.necessidadesDe(s, t);
  assert.equal(n.inconscienteDesde, undefined);
  assert.equal(N.vidaDe(n, max), Math.round(max * 0.1));
  assert.equal(progressoDoFeito(s, "sobrevivente"), 0, "o feito é para quem ainda não tem o Dote");

  const c = pessoa("in2");
  const max2 = N.vidaMaximaDe(c);
  N.NECESSIDADES.gravar(c, { ...N.novas(t), dano: max2 });
  assert.ok(N.necessidadesDe(c, t).inconscienteDesde, "marca quando caiu");
  assert.equal(N.vidaDe(N.necessidadesDe(c, t + 7 * H), max2), 0, "sem o Dote, não acorda");
  N.NECESSIDADES.gravar(c, { ...N.NECESSIDADES.pegar(c)!, dano: max2 - 15 }); // um curativo
  N.necessidadesDe(c, t + 8 * H);
  assert.equal(progressoDoFeito(c, "sobrevivente"), 1, "voltou da inconsciência");
});

test("corpo: água dá +25% de higiene; o Desastrado derruba sem efeito", () => {
  const t = Date.now();
  const a = pessoa("ag1");
  dotes(a, ["afinidade_elemental", "agua"]);
  const sujo = { ...N.necessidadesDe(a, t), higiene: 10 };
  const lenco = ITENS.find((i) => i.higiene && !i.fome && !i.sede)!;
  const r = N.consumir(sujo, lenco, t);
  assert.ok(r.ok && N.higieneDe(r.depois) === Math.min(100, 10 + lenco.higiene! * 1.25));
  assert.equal(N.higieneDe(N.banho(sujo, t, 100, { higiene: 40 }).depois), 60);

  const comida = ITENS.find((i) => i.categoria === "comida" && i.fome && i.fome > 0)!;
  const caiu = N.consumir({ ...N.novas(t), fome: 30, regras: { derrubar: 1 } }, comida, t);
  assert.ok(caiu.ok && caiu.derrubou && caiu.depois.fome === 30);
});

// ---------------- Combate, acessórios e mochila ----------------

test("combate: o Desafiante ganha +3 em tudo contra a maré", () => {
  const u = pessoa("cb1");
  destino(u, "desafiante_do_destino");
  const antes = C.statusDeCombate(u).map((v) => v.bonus);
  N.NECESSIDADES.gravar(u, { ...N.novas(Date.now()), dano: N.vidaMaximaDe(u) * 0.6 });
  assert.deepEqual(C.statusDeCombate(u).map((v) => v.bonus), antes.map((b) => b + C.CONTRA_A_MARE));
});

test("acessórios: Alma de um Rei +1 Social que vale; o teto sobe com o Livre das Amarras", () => {
  const u = pessoa("ac1");
  assert.equal(AD.bonusDeAcessorios(u, "social"), 0);
  destino(u, "alma_de_um_rei");
  assert.equal(AD.bonusDeAcessorios(u, "social"), 1);
  assert.equal(AD.atributoDe(u, "social"), 5);
  const formais = ITENS.filter((i) => i.acessorio?.estilo === "formal").sort((x, y) => y.acessorio!.tier - x.acessorio!.tier).slice(0, 3).map((i) => i.id);
  AD.ACESSORIOS.gravar(u, { espacos: formais, sujeira: {} });
  assert.equal(AD.bonusDeAcessorios(u, "social"), 3, "o teto de todos");
  destino(u, "livre_das_amarras");
  assert.ok(AD.bonusDeAcessorios(u, "social") > 3 && AD.bonusDeAcessorios(u, "social") <= 5);
});

test("mochila: os Dotes de espaço somam", () => {
  const u = pessoa("mo1");
  MOCHILAS.gravar(u, { dinheiro: 0, itens: [] } as never);
  const antes = capacidade(u);
  dotes(u, "organizado");
  assert.equal(capacidade(u), antes + 4);
});

// ---------------- Afinidade e relacionamentos ----------------

test("afinidade: Empático e Bom Ouvinte sobem o teto do dia (qualquer um dos dois); Poliglota e Sobrenatural +15%", () => {
  const [a, b] = [pessoa("af1"), pessoa("af2")];
  assert.equal(AF.tetoDoDia(a, b, "rp"), 40);
  dotes(b, "empatico");
  assert.equal(AF.tetoDoDia(a, b, "rp"), 55);
  assert.equal(AF.tetoDoDia(a, b, "encontro"), 100);
  assert.equal(AF.tetoDoDia(a, b, "chat"), 10);
  dotes(a, "bom_ouvinte");
  assert.equal(AF.tetoDoDia(a, b, "chat"), 20);

  const [h, anjo, hib] = [pessoa("af3"), pessoa("af4", "anjo"), pessoa("af5", "hibrido:demonio+humano")];
  assert.equal(AF.bonusDeRaca(h, anjo), 0);
  dotes(h, "poliglota", "sensibilidade_sobrenatural");
  assert.equal(AF.bonusDeRaca(h, anjo), 30);
  assert.equal(AF.bonusDeRaca(anjo, h), 30, "o par é o mesmo dos dois lados");
  assert.equal(AF.bonusDeRaca(h, hib), 30, "híbrido de demônio conta");
  assert.equal(AF.bonusDeRaca(h, pessoa("af6")), 0, "humano com humano: nada");
  assert.ok(AF.ehSobrenatural("feerico") && !AF.ehSobrenatural("elfo"));
});

test("relacionamentos: Diplomático pede 10% menos e terminar tira 100", () => {
  const [a, b] = [pessoa("re1"), pessoa("re2")];
  assert.equal(REL.afinidadePedida(a, b, "namoro"), 400);
  assert.equal(REL.quedaAoTerminar(a, b), 200);
  dotes(b, "diplomatico");
  assert.equal(REL.afinidadePedida(a, b, "namoro"), 360);
  assert.equal(REL.afinidadePedida(a, b, "amizade"), 0);
  assert.equal(REL.quedaAoTerminar(a, b), 100);
});

// ---------------- Perfil ----------------

test("perfil: o Furtivo esconde onde está de quem não é contato", () => {
  const [f, x, y] = [pessoa("fu1"), pessoa("fu2"), pessoa("fu3")];
  assert.equal(localOcultoPara(f, x), false);
  dotes(f, "furtivo");
  assert.equal(localOcultoPara(f, x), true);
  assert.equal(localOcultoPara(f, f), false, "ela mesma vê");
  CONTATOS.gravar(f, { lista: [y] });
  assert.equal(localOcultoPara(f, y), false, "contato vê");
});
