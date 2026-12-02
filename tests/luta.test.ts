// ⚔️ O motor da luta (fase 1): números aprovados, andar no mapa, ataque, posturas, prazo, nocaute e teto de rodadas.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const C = await import("../src/data/combate.ts");
const L = await import("../src/sistemas/luta.ts");
const { MAPAS } = await import("../src/data/mapas.ts");

const mapa = Object.values(MAPAS)[0]!;
const fixo = (...valores: number[]) => { let i = 0; return () => valores[i++ % valores.length]!; };
const status = { ataque: 8, defesa: 8, precisao: 8, esquiva: 7, foco: 7, iniciativa: 8 };
const ficha = (u: string, nome: string) => ({ u, nome, vida: 105, vidaMax: 105, manaMax: 27, paMax: 3, nivel: 6, status: { ...status }, postura: "esquivar" as const, atributos: { corpo: 4, destreza: 4, mental: 4, social: 4 } });
const PRAZO = C.PRAZO_AO_VIVO_MS;

function nova(dado = fixo(20, 1)) {
  const pos = L.posicoesIniciais(mapa, 1)!;
  return L.comecarLuta({ id: "x", canal: "c", lugar: mapa.canal, modo: "vivo" }, [[ficha("a", "Akemi")], [ficha("b", "Rin")]], [[pos[0]], [pos[1]]], dado, 0, PRAZO);
}

test("os números aprovados (etapa 4)", () => {
  assert.equal(C.manaMaxima(4, 6), 29);
  assert.equal(C.paPorTurno(19, 30), 3);
  assert.equal(C.paPorTurno(20, 11), 3);
  assert.equal(C.paPorTurno(20, 12), 4);
  assert.equal(C.paPorTurno(45, 17), 4);
  assert.equal(C.paPorTurno(45, 18), 5);
  assert.equal(C.danoFisico(3, 6, 8), 3 + 3 + 1 + 4);
  assert.equal(C.danoMagico(13, 14), 17);
  assert.equal(C.rolagem(1, 99, 0).acertou, false);
  assert.equal(C.rolagem(20, 0, 5).critico, true);
});

test("começa com a iniciativa e PA cheio; o ataque gasta 2 PA e tira vida", () => {
  const l = nova();
  const quem = L.daVez(l);
  assert.equal(quem.pa, 3);
  const alvo = l.lutadores.find((x) => x !== quem)!;
  const r = L.agir(l, mapa, quem.u, { tipo: "atacar", alvo: alvo.u }, fixo(15), 0, PRAZO);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(L.lutadorDe(r.luta, quem.u)!.pa, 1);
  assert.equal(L.lutadorDe(r.luta, alvo.u)!.vida, 105 - C.danoFisico(3, 6, 8));
});

test("fora da vez não age; longe não soca", () => {
  const l = nova();
  const outro = l.lutadores.find((x) => x !== L.daVez(l))!;
  assert.equal(L.agir(l, mapa, outro.u, { tipo: "defender" }, fixo(10), 0, PRAZO).ok, false);
  const longe = L.comecarLuta({ id: "y", canal: "c", lugar: mapa.canal, modo: "vivo" }, [[ficha("a", "A")], [ficha("b", "B")]], (([p, q]) => [[p], [q]] as [typeof p[], typeof q[]])(L.posicoesIniciais(mapa, 5)!), fixo(10), 0, PRAZO);
  const q = L.daVez(longe);
  const r = L.agir(longe, mapa, q.u, { tipo: "atacar", alvo: longe.lutadores.find((x) => x !== q)!.u }, fixo(10), 0, PRAZO);
  assert.equal(r.ok, false);
});

test("bloquear usa a Defesa e tira 2 do dano; sem PA a vez passa", () => {
  let l = nova();
  const quem = L.daVez(l);
  const alvo = l.lutadores.find((x) => x !== quem)!;
  const p = L.agir(l, mapa, alvo.u, { tipo: "postura", postura: "bloquear" }, fixo(1), 0, PRAZO);
  assert.ok(p.ok); if (!p.ok) return; l = p.luta;
  const r = L.agir(l, mapa, quem.u, { tipo: "atacar", alvo: alvo.u }, fixo(15), 0, PRAZO);
  assert.ok(r.ok); if (!r.ok) return;
  assert.equal(L.lutadorDe(r.luta, alvo.u)!.vida, 105 - (C.danoFisico(3, 6, 8) - C.BLOQUEIO_REDUZ));
  const d = L.agir(r.luta, mapa, quem.u, { tipo: "defender" }, fixo(1), 0, PRAZO);
  assert.ok(d.ok); if (!d.ok) return;
  assert.equal(L.daVez(d.luta).u, alvo.u);
});

test("nocaute acaba a luta; 2 prazos perdidos = rendição", () => {
  let l = nova();
  const quem = L.daVez(l);
  const alvo = l.lutadores.find((x) => x !== quem)!;
  l.lutadores.find((x) => x.u === alvo.u)!.vida = 1;
  const r = L.agir(l, mapa, quem.u, { tipo: "atacar", alvo: alvo.u }, fixo(15), 0, PRAZO);
  assert.ok(r.ok); if (!r.ok) return;
  assert.deepEqual(r.luta.fim, { vencedor: quem.lado, motivo: "nocaute" });

  l = nova();
  const primeiro = L.daVez(l).u;
  l = L.prazoPerdido(l, PRAZO + 1, PRAZO);
  assert.ok(L.lutadorDe(l, primeiro)!.defendendo);
  l = L.prazoPerdido(l, 3 * PRAZO, PRAZO); // o outro perde uma
  l = L.prazoPerdido(l, 5 * PRAZO, PRAZO); // o primeiro perde a 2ª
  assert.equal(l.fim?.motivo, "prazo");
  assert.notEqual(l.fim?.vencedor, L.lutadorDe(l, primeiro)!.lado);
});

test("teto de rodadas: vence a maior % de vida", () => {
  let l = nova();
  l.lutadores[0]!.vida = 50;
  for (let i = 0; i < 2 * C.RODADAS_MAXIMAS && !l.fim; i++) {
    const r = L.agir(l, mapa, L.daVez(l).u, { tipo: "fim" }, fixo(10), 0, PRAZO);
    assert.ok(r.ok); if (!r.ok) return; l = r.luta;
  }
  assert.deepEqual(l.fim, { vencedor: 1, motivo: "rodadas" });
});

const E = await import("../src/sistemas/luta-efeitos.ts");

test("reações: Água + Raio eletrocarrega; Fogo sobre Gelo dobra; Vento dispersa; par sem reação troca a marca", () => {
  const l = nova();
  const [a, b] = l.lutadores as [any, any];
  b.marca = { elemento: "agua", turnos: 2 };
  E.aplicarElemento(l, mapa, a, b, "raio", 10, { dado: fixo(1) });
  assert.ok(E.tem(b, "eletrocarregado"));
  assert.equal(b.marca, undefined);
  b.marca = { elemento: "gelo", turnos: 2 };
  assert.equal(E.aplicarElemento(l, mapa, a, b, "fogo", 10, { dado: fixo(1) }).dano, 20);
  assert.equal(E.reacaoEntre("fogo", "vento"), "dispersar");
  assert.equal(E.reacaoEntre("luz", "fogo"), null);
});

test("condições: resistência, pilhas, dano por turno, Molhado apaga, Congelado zera o PA e Estilhaçar", () => {
  const l = nova();
  const [a, b] = l.lutadores as [any, any];
  assert.match(E.aplicarCondicao(l, b, "queimando", { dado: fixo(20), cd: 12 })[0]!, /resistiu/);
  E.aplicarCondicao(l, b, "queimando", { dado: fixo(1), cd: 12 });
  E.aplicarCondicao(l, b, "queimando", { dado: fixo(1), cd: 12 });
  assert.equal(b.cond.queimando.pilhas, 2);
  const antes = b.vida;
  E.inicioDoTurno(l, b);
  assert.equal(b.vida, antes - 6);
  E.aplicarCondicao(l, b, "molhado", { dado: fixo(1) });
  assert.ok(!E.tem(b, "queimando"), "Molhado apaga o fogo");
  E.aplicarCondicao(l, b, "congelado", { dado: fixo(1) });
  assert.equal(E.paDoTurno(b), 0);
  const r = E.aplicarElemento(l, mapa, a, b, null, 10, { dado: fixo(1), pesado: true });
  assert.equal(r.dano, 18);
  assert.ok(!E.tem(b, "congelado"));
});

test("escudo segura o dano antes da vida", () => {
  const l = nova();
  const b = l.lutadores[1] as any;
  b.escudo = { pontos: 5, turnos: 2 };
  assert.equal(E.causarDano(b, 8), 3);
  assert.equal(b.escudo, undefined);
});

const M = await import("../src/data/magia.ts");
const LM = await import("../src/sistemas/luta-magia.ts");

test("magia: custo, PA, limite do degrau e o que não combina", () => {
  const bola = { id: "b", nome: "", forma: "projetil" as const, efeitos: ["dano" as const], mods: [], elemento: "fogo" as const };
  assert.equal(M.manaDo(bola), 5);
  assert.equal(M.manaDo(bola, "fogo"), 4, "a afinidade do dom tira 1");
  assert.equal(M.paDo(bola), 1);
  assert.equal(M.problemaDoFeitico(bola, { ataque: 1 }), null);
  assert.match(M.problemaDoFeitico({ ...bola, mods: ["forte"] }, { ataque: 1 })!, /passam do seu degrau/);
  assert.match(M.problemaDoFeitico(bola, { cura: 2 })!, /não estudou/);
  assert.match(M.problemaDoFeitico({ ...bola, efeitos: ["curar"], elemento: null }, { cura: 1 })!, /Em si/);
  assert.equal(M.problemaDoFeitico({ ...bola, forma: "si", efeitos: ["curar"], elemento: null }, { cura: 1 }), null);
});

test("feitiço na luta: gasta mana e PA, acerta com d20 + Foco e marca a prática", () => {
  const l = nova();
  const eu = L.daVez(l), outro = l.lutadores.find((x) => x !== eu)!;
  const f = { id: "b", nome: "Projétil de Fogo", forma: "projetil" as const, efeitos: ["dano" as const], mods: [], elemento: "fogo" as const };
  eu.feiticos = [f];
  const r = L.agir(l, mapa, eu.u, { tipo: "feitico", indice: 0 }, fixo(15), 0, PRAZO);
  assert.ok(r.ok); if (!r.ok) return;
  const a = L.lutadorDe(r.luta, eu.u)!, b = L.lutadorDe(r.luta, outro.u)!;
  assert.equal(a.mana, 27 - 5);
  assert.equal(b.vida, 105 - C.danoMagico(13, 7));
  assert.equal(b.marca?.elemento, "fogo");
  assert.deepEqual(a.acertosMagia, { ataque: 1 });
  a.cond = { silenciado: { turnos: 1, pilhas: 1 } };
  assert.match(LM.naoLanca(a, f)!, /Silenciado/);
});

test("técnica: Jab gasta 1 PA, combo do Boxe, Agarrar e o que pede agarrão", () => {
  const l = nova();
  const eu = L.daVez(l), outro = l.lutadores.find((x) => x !== eu)!;
  eu.estilo = "boxe";
  eu.tecnicas = [{ id: "jab", grau: 0 }, { id: "agarrar", grau: 0 }, { id: "joelhada", grau: 0 }];
  const r = L.agir(l, mapa, eu.u, { tipo: "tecnica", id: "jab" }, fixo(15), 0, PRAZO);
  assert.ok(r.ok); if (!r.ok) return;
  const a = L.lutadorDe(r.luta, eu.u)!;
  assert.equal(a.pa, 2);
  assert.equal(L.lutadorDe(r.luta, outro.u)!.vida, 105 - C.danoFisico(4, 6, 8));
  const r2 = L.agir(r.luta, mapa, eu.u, { tipo: "tecnica", id: "jab" }, fixo(15), 0, PRAZO);
  assert.ok(r2.ok); if (!r2.ok) return;
  assert.equal(L.lutadorDe(r2.luta, eu.u)!.pa, 2, "o 2º golpe de Boxe do turno é de graça");
  assert.equal(L.agir(r2.luta, mapa, eu.u, { tipo: "tecnica", id: "joelhada" }, fixo(15), 0, PRAZO).ok, false, "joelhada só no agarrão");
  const r3 = L.agir(r2.luta, mapa, eu.u, { tipo: "tecnica", id: "agarrar" }, fixo(1), 0, PRAZO);
  assert.ok(r3.ok); if (!r3.ok) return;
  assert.equal(L.lutadorDe(r3.luta, outro.u)!.cond?.agarrado?.de, eu.u);
  assert.deepEqual(L.lutadorDe(r3.luta, eu.u)!.usosTecnica, { jab: 2, agarrar: 1 });
});

test("equipamento: katana contra colete, tiro fixo gasta bala, escudo de choque +1 PA e desarmado pega a arma", async () => {
  const E = await import("../src/data/equipamento.ts");
  const l = nova();
  const eu = L.daVez(l), outro = l.lutadores.find((x) => x !== eu)!;
  eu.equip = { arma: "katana", balas: 0 };
  outro.equip = { armadura: "colete_balistico", balas: 0 };
  const r = L.agir(l, mapa, eu.u, { tipo: "arma" }, fixo(15), 0, PRAZO);
  assert.ok(r.ok); if (!r.ok) return;
  const b = L.lutadorDe(r.luta, outro.u)!;
  assert.equal(b.vida, 105 - (C.danoFisico(E.baseDaArma("katana"), 6, 8) - 2));
  assert.equal(b.golpesRecebidos, 1);
  assert.equal(L.lutadorDe(r.luta, eu.u)!.golpesArma, 1);

  const t = nova();
  const a2 = L.daVez(t), o2 = t.lutadores.find((x) => x !== a2)!;
  a2.equip = { arma: "pistola", balas: 1 };
  o2.equip = { armadura: "colete_balistico", balas: 0 };
  const r2 = L.agir(t, mapa, a2.u, { tipo: "arma" }, fixo(15), 0, PRAZO);
  assert.ok(r2.ok); if (!r2.ok) return;
  assert.equal(L.lutadorDe(r2.luta, o2.u)!.vida, 105 - (E.baseDaArma("pistola") - 4), "tiro: dano fixo menos a proteção contra tiro");
  assert.equal(L.lutadorDe(r2.luta, a2.u)!.tiros, 1);
  assert.equal(L.agir(r2.luta, mapa, a2.u, { tipo: "arma" }, fixo(15), 0, PRAZO).ok, false, "sem munição");

  const s = nova();
  const a3 = L.daVez(s);
  a3.equip = { arma: "katana", secundaria: "escudo_de_choque", balas: 0 };
  a3.cond = { desarmado: { turnos: null, pilhas: 1 } };
  assert.equal(L.agir(s, mapa, a3.u, { tipo: "arma" }, fixo(15), 0, PRAZO).ok, false, "desarmado não ataca com a arma");
  const r3 = L.agir(s, mapa, a3.u, { tipo: "pegar" }, fixo(15), 0, PRAZO);
  assert.ok(r3.ok); if (!r3.ok) return;
  assert.equal(L.lutadorDe(r3.luta, a3.u)!.pa, 2);
  const r4 = L.agir(r3.luta, mapa, a3.u, { tipo: "arma" }, fixo(15), 0, PRAZO);
  assert.equal(r4.ok, false, "katana (2) + escudo de choque (+1) = 3 PA, e só sobram 2");
});

test("grupo 2 × 2: render-se só tira quem rendeu; o lado inteiro fora acaba a luta", () => {
  const pos = L.posicoesDoGrupo(mapa, 5, null, [2, 2])!;
  assert.equal(pos[0].length + pos[1].length, 4);
  const l = L.comecarLuta({ id: "g", canal: "c", lugar: mapa.canal, modo: "vivo" },
    [[ficha("a", "A"), ficha("c", "C")], [ficha("b", "B"), ficha("d", "D")]], pos, fixo(10), 0, PRAZO);
  assert.equal(l.lutadores.length, 4);
  const r = L.agir(l, mapa, "b", { tipo: "render" }, fixo(10), 0, PRAZO);
  assert.ok(r.ok); if (!r.ok) return;
  assert.equal(r.luta.fim, undefined, "o D ainda luta");
  const r2 = L.agir(r.luta, mapa, "d", { tipo: "render" }, fixo(10), 0, PRAZO);
  assert.ok(r2.ok); if (!r2.ok) return;
  assert.deepEqual(r2.luta.fim, { vencedor: 0, motivo: "rendicao" });
});

test("assíncrono: todos agem na mesma rodada; ela fecha quando todos agiram ou no prazo", () => {
  const pos = L.posicoesIniciais(mapa, 5)!;
  const l = L.comecarLuta({ id: "z", canal: "c", lugar: mapa.canal, modo: "assincrono" }, [[ficha("a", "A")], [ficha("b", "B")]], [[pos[0]], [pos[1]]], fixo(10), 0, C.PRAZO_ASSINCRONO_MS);
  assert.equal(l.rodada, 1);
  assert.equal(L.faltamAgir(l).length, 2);
  const r = L.agir(l, mapa, "b", { tipo: "fim" }, fixo(10), 0, C.PRAZO_ASSINCRONO_MS);
  assert.ok(r.ok); if (!r.ok) return;
  assert.equal(r.luta.rodada, 1);
  assert.equal(L.agir(r.luta, mapa, "b", { tipo: "defender" }, fixo(10), 0, C.PRAZO_ASSINCRONO_MS).ok, false, "já agiu");
  const r2 = L.agir(r.luta, mapa, "a", { tipo: "fim" }, fixo(10), 0, C.PRAZO_ASSINCRONO_MS);
  assert.ok(r2.ok); if (!r2.ok) return;
  assert.equal(r2.luta.rodada, 2);
  const p = L.prazoPerdido(r2.luta, r2.luta.prazo, C.PRAZO_ASSINCRONO_MS);
  assert.equal(p.rodada, 3, "o prazo fecha a rodada");
  assert.ok(p.lutadores.every((x) => x.defendendo));
});

test("todos contra todos: cada um é um lado, as casas não se repetem e a luta acaba quando sobra um", () => {
  const pos = L.posicoesDoGrupo(mapa, 5, null, [1, 1, 1, 1, 1])!;
  assert.equal(pos.length, 5);
  const casas = new Set(pos.flat().map((c) => `${c.col},${c.lin}`));
  assert.equal(casas.size, 5, "ninguém começa na casa de outro");
  const nomes = ["a", "b", "c", "d", "e"];
  const l = L.comecarLuta({ id: "t", canal: "c", lugar: mapa.canal, modo: "vivo", formato: "todos" }, nomes.map((u) => [ficha(u, u.toUpperCase())]), pos, fixo(10), 0, PRAZO);
  assert.deepEqual(l.lutadores.map((x) => x.lado).sort(), [0, 1, 2, 3, 4]);
  const eu = l.lutadores.find((x) => x.u === "a")!;
  assert.equal(L.inimigosDe(l, eu).length, 4, "todo mundo é inimigo");
  let atual = l;
  for (const u of ["b", "c", "d"]) {
    const r = L.agir(atual, mapa, u, { tipo: "render" }, fixo(10), 0, PRAZO);
    assert.ok(r.ok); if (!r.ok) return;
    assert.equal(r.luta.fim, undefined, "ainda sobram dois de pé");
    atual = r.luta;
  }
  const r = L.agir(atual, mapa, "e", { tipo: "render" }, fixo(10), 0, PRAZO);
  assert.ok(r.ok); if (!r.ok) return;
  assert.deepEqual(r.luta.fim, { vencedor: 0, motivo: "rendicao" }, "venceu quem sobrou (o lado da A)");
});

test("times de 3 e 4 cores: posições para cada time, juntos em volta da âncora; até 8 na luta", () => {
  assert.equal(C.MAXIMO_DE_TIMES, 4);
  assert.equal(C.MAXIMO_NA_LUTA, 8);
  const pos = L.posicoesDoGrupo(mapa, 5, null, [2, 2, 2, 2])!;
  assert.equal(pos.length, 4);
  assert.equal(new Set(pos.flat().map((c) => `${c.col},${c.lin}`)).size, 8);
  for (const g of pos) assert.ok(L.distancia(g[0]!, g[1]!) <= 2, "o time começa junto");
  const tres = L.posicoesDoGrupo(mapa, 5, null, [3, 1, 2])!;
  assert.deepEqual(tres.map((g) => g.length), [3, 1, 2]);
});
