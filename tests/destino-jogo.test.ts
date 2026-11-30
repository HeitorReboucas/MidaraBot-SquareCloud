// 🌠🧩 Destinos e Dotes no jogo (fases 2 a 4, 30/11/2026): roll de nascimento, rolls pagos e grátis, a escolha pendente, Fragmentos,
// Recordar, potencial do Herdeiro, joia da Coroa, ativável; Dotes com sintonia, trava em atividade, Escolhas, caixa, Essência,
// conjuntos e feitos; e as telas (container V2 dentro dos limites).
import { test } from "node:test";
import assert from "node:assert/strict";
import { MessageFlags } from "discord.js";

process.env.MIDARA_BANCO = ":memory:";
const { colecao } = await import("../src/data/banco.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { PREMIUM } = await import("../src/sistemas/onyra.ts");
const { PROGRESSO, xpNoComecoDo } = await import("../src/sistemas/progresso.ts");
const { PRECO_DO_ROLL, PRECO_DO_PACOTE, PRECO_DO_SLOT, TROCA_DO_SLOT_MS, RARIDADES, FRAGMENTOS_POR_ROLL, destinoPorChave } = await import("../src/data/destinos.ts");
const D = await import("../src/sistemas/destino.ts");
const X = await import("../src/sistemas/dotes.ts");
const { SINTONIA_MS, PRECO_DA_CAIXA, CAIXAS_POR_SEMANA, ESSENCIAS_POR_ESCOLHA } = await import("../src/data/dotes.ts");
const { efeitoDeDestinoEDotes } = await import("../src/sistemas/tracos.ts");
const { telaDestinos, telaMeuDestino } = await import("../src/sistemas/destino-telas.ts");
const { telaDotes } = await import("../src/sistemas/dotes-telas.ts");
const { foraDosLimitesV2, medirV2 } = await import("../src/ui/container.ts");

const COR = 0x8fa3c8;
let n = 0;
/** Personagem novo (Humano, potencial 24) com `gemas` Onyra. */
function personagem(gemas = 0): string {
  const u = `dj${++n}`;
  FICHAS.gravar(u, { usuario: u, nome: `P${n}`, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 30,
    atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 6, destreza: 6, mental: 6, social: 6 }, aprovadaEm: `a${n}`, aprovadaPor: "0" });
  if (gemas) PREMIUM.gravar(u, { gemas });
  return u;
}
const sempre = (v: number) => () => v;

test("nascimento: uma vez, sem pity, entra no Arquivo", () => {
  assert.equal(D.revelarNascimento("ninguem").ok, false, "sem ficha");
  const u = personagem();
  const r = D.revelarNascimento(u);
  assert.ok(r.ok);
  assert.equal(D.destinoDe(u)?.chave, r.ok ? r.destino.chave : "");
  assert.equal(D.revelarNascimento(u).ok, false, "não se refaz");
  const c = D.contaDoDestino(u);
  assert.deepEqual(c.contadores, { raro: 0, epico: 0, lendario: 0, mitico: 0 }, "o nascimento não mexe no pity");
  assert.ok(c.arquivo.includes(D.destinoDe(u)!.chave));
  for (let i = 0; i < 300; i++) assert.notEqual(D.rolarNascimento(Math.random).raridade, "mitico", "o máximo no nascimento é Lendário");
});

test("roll pago: cobra, fica pendente, não deixa rolar de novo antes de escolher; manter o atual dá Fragmentos do novo", () => {
  const u = personagem(PRECO_DO_ROLL);
  D.definirDestino(u, "lider_nato");
  assert.equal(D.rolarDestinos("x", "onyra").ok, false);
  const r = D.rolarDestinos(u, "onyra", sempre(0.99));
  assert.ok(r.ok);
  assert.equal(PREMIUM.pegar(u)!.gemas, 0);
  assert.equal(D.rolarDestinos(u, "gratis").ok, false, "o pendente vem primeiro");
  const novo = r.ok ? r.opcoes[0]! : null;
  assert.notEqual(novo!.chave, "lider_nato", "nunca o Destino ativo");
  const d = D.decidirDestino(u, "atual");
  assert.ok(d.ok && !d.trocou);
  assert.equal(D.contaDoDestino(u).fragmentos, RARIDADES[novo!.raridade].fragmentos);
  assert.equal(D.destinoDe(u)!.chave, "lider_nato");
  assert.equal(D.contaDoDestino(u).contadores.raro, 1, "o roll pago conta no pity");
});

test("pacote de 10: escolhe 1 das 10; as outras 9 e o antigo viram Fragmentos", () => {
  const u = personagem(PRECO_DO_PACOTE);
  D.definirDestino(u, "lider_nato");
  const r = D.rolarDestinos(u, "pacote");
  assert.ok(r.ok && r.opcoes.length === 10);
  const opcoes = r.ok ? r.opcoes : [];
  const d = D.decidirDestino(u, "3");
  assert.ok(d.ok && d.trocou);
  const esperado = opcoes.filter((_, i) => i !== 3).reduce((s, x) => s + RARIDADES[x.raridade].fragmentos, 0) + RARIDADES.incomum.fragmentos;
  assert.equal(D.contaDoDestino(u).fragmentos, esperado);
  assert.equal(D.destinoDe(u)!.chave, opcoes[3]!.chave);
});

test("Fragmentos viram roll grátis; Recordar volta a um do Arquivo (Lendário não)", () => {
  const u = personagem();
  D.definirDestino(u, "lider_nato");
  D.definirDestino(u, "mente_brilhante");
  D.darParaConta(u, { fragmentos: FRAGMENTOS_POR_ROLL + RARIDADES.incomum.recordar! });
  assert.ok(D.trocarFragmentos(u).ok);
  assert.equal(D.contaDoDestino(u).gratis, 1);
  const r = D.recordar(u, "lider_nato");
  assert.ok(r.ok);
  assert.equal(D.destinoDe(u)!.chave, "lider_nato");
  assert.equal(D.contaDoDestino(u).fragmentos, RARIDADES.incomum.fragmentos, "pagou e o antigo virou Fragmentos");
  D.definirDestino(u, "legado_dos_deuses");
  D.definirDestino(u, "lider_nato");
  assert.equal(D.recordar(u, "legado_dos_deuses").ok, false);
});

test("pendente de 24 h ou de outro personagem vira Fragmentos", () => {
  const u = personagem(PRECO_DO_ROLL);
  D.definirDestino(u, "lider_nato");
  const agora = Date.now();
  assert.ok(D.rolarDestinos(u, "onyra", Math.random, agora).ok);
  const c = D.contaAgora(u, agora + 25 * 3_600_000);
  assert.equal(c.pendente, undefined);
  assert.ok(c.fragmentos > 0);
});

test("rolls grátis: níveis, marcos e semanas, uma vez por conta; o nível 50 dá um Estelar", () => {
  const u = personagem();
  PROGRESSO.gravar(u, { xp: xpNoComecoDo(50), pontosGastos: 0 });
  const g = D.concederGratis(u, ["m_ceo", "m_amizade"], 9);
  assert.equal(g.gratis, 5 + 1 + 2, "5 níveis, o CEO e 2 vezes 4 semanas");
  assert.equal(g.estelares, 1);
  assert.equal(D.concederGratis(u, ["m_ceo"], 9).gratis, 0, "não paga de novo");
  D.definirDestino(u, "lider_nato");
  assert.ok(D.rolarDestinos(u, "estelar", sempre(0.5)).ok);
  const op = D.contaDoDestino(u).pendente!.opcoes.map((k) => destinoPorChave(k)!.raridade);
  assert.ok(["epico", "lendario", "mitico"].includes(op[0]!), "Estelar: Épico ou melhor");
});

test("Herdeiro de uma Lenda: escolhe 2 atributos (+1); trocar de Destino tira o potencial e devolve os pontos acima", () => {
  const u = personagem();
  D.definirDestino(u, "herdeiro_de_uma_lenda");
  assert.equal(D.estadoDoDestino(u)!.falta, "dois");
  assert.equal(D.escolherPotencialDoDestino(u, ["mental"]).ok, false);
  assert.ok(D.escolherPotencialDoDestino(u, ["mental", "social"]).ok);
  assert.equal(FICHAS.pegar(u)!.potencial.mental, 7);
  // Sobe o Mental até o 7 (pontos distribuídos) e troca: desce para 6 e o ponto volta.
  FICHAS.gravar(u, { ...FICHAS.pegar(u)!, atributos: { ...FICHAS.pegar(u)!.atributos, mental: 7 } });
  PROGRESSO.gravar(u, { xp: 0, pontosGastos: 4, distribuidos: { mental: 4 } });
  D.definirDestino(u, "lider_nato");
  assert.equal(FICHAS.pegar(u)!.potencial.mental, 6);
  assert.equal(FICHAS.pegar(u)!.atributos.mental, 6);
  assert.equal(PROGRESSO.pegar(u)!.pontosGastos, 3);
});

test("Coroa do Destino: a joia soma o efeito dela e troca 1 vez por semana", () => {
  const u = personagem();
  D.definirDestino(u, "coroa_do_destino");
  assert.equal(D.escolherJoia(u, "legado_dos_deuses").ok, false, "joia é Incomum ou Raro");
  const agora = Date.now();
  assert.ok(D.escolherJoia(u, "herdeiro_de_uma_lenda", agora).ok);
  assert.equal(D.efeitoDoDestinoDe(u).xp, 15 + 8);
  assert.ok(!D.especiaisDoDestino(u).has("potencial_dois"), "a joia não traz potencial");
  assert.equal(D.escolherJoia(u, "lider_nato", agora + 3_600_000).ok, false, "1 vez por semana");
  assert.ok(D.escolherJoia(u, "lider_nato", agora + D.SEMANA_MS + 1).ok);
  assert.equal(efeitoDeDestinoEDotes(u).xp, 15, "Líder Nato não dá XP");
});

test("ativável: Momento de protagonista liga e entra em recarga", () => {
  const u = personagem();
  D.definirDestino(u, "protagonista_de_sua_era");
  const agora = Date.now();
  assert.ok(D.ativarDestino(u, () => {}, agora).ok);
  assert.ok(D.momentoAtivo(u, agora + 60_000));
  assert.ok(!D.momentoAtivo(u, agora + D.MOMENTO_MS + 1));
  assert.equal(D.ativarDestino(u, () => {}, agora + 1000).ok, false);
});

test("Dotes: nascimento sem sintonia; equipar entra em sintonia; trava em atividade; limites", () => {
  const u = personagem();
  X.nascerComDotes(u, ["carismatico", "organizado"]);
  assert.equal(efeitoDeDestinoEDotes(u).afinidade, 10, "os de nascimento já valem");
  X.desbloquear(u, ["atletico"]);
  assert.match((X.equipar(u, "atletico") as { erro: string }).erro, /Só cabem 2/);
  assert.ok(X.desequipar(u, "organizado").ok);
  const agora = Date.now();
  assert.ok(X.equipar(u, "atletico", undefined, agora).ok);
  assert.equal(X.efeitoDosDotesDe(u, agora).combate?.ataque, undefined, "em sintonia");
  assert.equal(X.efeitoDosDotesDe(u, agora + SINTONIA_MS).combate?.ataque, 1);
  colecao<{ empresa: string }>("partidas").gravar(u, { empresa: "x" });
  assert.match((X.desequipar(u, "atletico") as { erro: string }).erro, /minigame/);
  colecao("partidas").apagar(u);
  assert.equal(X.equipar(u, "talentoso").ok, false, "não está na coleção");
});

test("Escolhas: níveis e marcos (as atrasadas também), 3 opções guardadas, uma vez cada", () => {
  const u = personagem();
  X.nascerComDotes(u, ["carismatico", "organizado"]);
  PROGRESSO.gravar(u, { xp: xpNoComecoDo(10), pontosGastos: 0 });
  colecao<Record<string, number>>("conquistas").gravar(u, { m_emprego: 1 });
  assert.equal(X.sincronizarEscolhas(u), 3, "nível 5, nível 10 e o primeiro emprego");
  assert.equal(X.sincronizarEscolhas(u), 0);
  const tematica = X.dotesDe(u).escolhas!.find((e) => e.tipo === "marco")!;
  const aberta = X.abrirEscolha(u, tematica.id)!;
  assert.equal(aberta.opcoes!.length, 3);
  assert.deepEqual(X.abrirEscolha(u, tematica.id)!.opcoes, aberta.opcoes, "reabrir não re-sorteia");
  const r = X.usarEscolha(u, tematica.id, aberta.opcoes![0]!);
  assert.ok(r.ok);
  assert.ok(X.dotesDe(u).colecao.includes(aberta.opcoes![0]!));
  assert.equal(X.dotesDe(u).escolhas!.length, 2);
});

test("Caixa de Dotes: só Onyra, 3 por semana; repetido vira Essência; 5 Essências = Escolha livre", () => {
  const u = personagem(PRECO_DA_CAIXA * (CAIXAS_POR_SEMANA + 1));
  X.nascerComDotes(u, ["carismatico", "organizado"]);
  const primeiro = X.abrirCaixa(u, sempre(0));
  assert.ok(primeiro.ok && !primeiro.repetido, "o primeiro da lista (Intelectual) é novo");
  assert.ok(primeiro.ok);
  const repetido = X.abrirCaixa(u, sempre(0));
  assert.ok(repetido.ok && repetido.repetido, "o mesmo de novo: Essência");
  assert.equal(X.contaDosDotes(u).essencia, 1);
  assert.ok(X.abrirCaixa(u, sempre(0.5)).ok);
  assert.match((X.abrirCaixa(u) as { erro: string }).erro, /semana/);
  X.CONTAS_DOS_DOTES.gravar(u, { ...X.contaDosDotes(u), essencia: ESSENCIAS_POR_ESCOLHA });
  const e = X.trocarEssencia(u);
  assert.ok(e.ok && e.escolha.tipo === "livre");
});

test("conjuntos: salvar e usar mantém a sintonia de quem já estava; feitos ligam o Dote na meta", () => {
  const u = personagem();
  X.nascerComDotes(u, ["carismatico", "organizado"]);
  assert.ok(X.salvarConjunto(u, 0).ok);
  X.desbloquear(u, ["atletico"]);
  X.desequipar(u, "organizado");
  X.equipar(u, "atletico");
  assert.ok(X.usarConjunto(u, 0).ok);
  assert.deepEqual(X.dotesDe(u).equipados.map((e) => [e.chave, e.desde]), [["carismatico", 0], ["organizado", X.dotesDe(u).equipados[1]!.desde]]);
  for (let i = 0; i < 29; i++) X.registrarFeito(u, "curioso_por_natureza", `canal${i}`);
  assert.ok(!X.dotesDe(u).colecao.includes("curioso_por_natureza"));
  X.registrarFeito(u, "curioso_por_natureza", "canal0");
  assert.ok(!X.dotesDe(u).colecao.includes("curioso_por_natureza"), "o mesmo lugar não conta duas vezes");
  X.registrarFeito(u, "curioso_por_natureza", "canal99");
  assert.ok(X.dotesDe(u).colecao.includes("curioso_por_natureza"));
});

test("🗄️ Slot de Destino: compra única; guardar o novo, ativar e guardar o atual, trocar 1 vez por dia", () => {
  const u = personagem(PRECO_DO_SLOT + PRECO_DO_ROLL * 3);
  D.definirDestino(u, "lider_nato");
  assert.equal(D.trocarComOSlot(u).ok, false, "sem slot");
  assert.ok(D.rolarDestinos(u, "onyra", sempre(0.99)).ok);
  assert.equal(D.decidirDestino(u, "g0").ok, false, "guardar pede o slot");
  assert.ok(D.comprarSlot(u).ok);
  assert.equal(D.comprarSlot(u).ok, false, "uma vez só");
  assert.equal(PREMIUM.pegar(u)!.gemas, PRECO_DO_ROLL * 2);
  // Guardar o novo: o atual continua e nada vira Fragmento.
  const novo = D.contaDoDestino(u).pendente!.opcoes[0]!;
  const g = D.decidirDestino(u, "g0");
  assert.ok(g.ok && !g.trocou && g.guardou?.chave === novo);
  assert.equal(D.destinoDe(u)!.chave, "lider_nato");
  assert.equal(D.estadoDoDestino(u)!.guardado, novo);
  assert.equal(D.contaDoDestino(u).fragmentos, 0);
  // Trocar: o guardado fica ativo e o antigo vai para o slot; de novo só amanhã.
  const t0 = Date.now();
  const t = D.trocarComOSlot(u, t0);
  assert.ok(t.ok);
  assert.equal(D.destinoDe(u)!.chave, novo);
  assert.equal(D.estadoDoDestino(u)!.guardado, "lider_nato");
  assert.equal(D.trocarComOSlot(u, t0 + 1000).ok, false, "1 vez por dia");
  assert.ok(D.trocarComOSlot(u, t0 + TROCA_DO_SLOT_MS + 1).ok);
  assert.equal(D.destinoDe(u)!.chave, "lider_nato");
  // Ativar o novo e guardar o atual: o guardado antigo vira Fragmentos.
  assert.ok(D.rolarDestinos(u, "onyra", sempre(0.5)).ok);
  const outro = D.contaDoDestino(u).pendente!.opcoes[0]!;
  const s0 = D.decidirDestino(u, "s0");
  assert.ok(s0.ok && s0.trocou);
  assert.equal(D.destinoDe(u)!.chave, outro);
  assert.equal(D.estadoDoDestino(u)!.guardado, "lider_nato");
  assert.equal(D.contaDoDestino(u).fragmentos, outro === novo ? 0 : RARIDADES[destinoPorChave(novo)!.raridade].fragmentos);
  assert.equal(D.recordar(u, "lider_nato").ok, false, "o do slot não se recorda");
  // O slot é da conta: sobrevive ao fim do personagem.
  D.DESTINOS_DOS_PERSONAGENS.apagar(u);
  assert.equal(D.contaDoDestino(u).slot, true);
});

test("telas: Destinos, a carta e Dotes são um container V2 dentro dos limites", async () => {
  const u = personagem(5000);
  const conferir = (nome: string, p: { flags: number; components: { toJSON(): unknown }[] }) => {
    assert.ok(p.flags & MessageFlags.IsComponentsV2, nome);
    assert.equal(p.components.length, 1, `${nome}: um container`);
    assert.deepEqual(foraDosLimitesV2(medirV2(p.components as never)), [], nome);
  };
  conferir("revelar", await telaDestinos(u, COR));
  D.definirDestino(u, "escolhido_da_profecia");
  conferir("vitrine", await telaDestinos(u, COR));
  conferir("carta", await telaMeuDestino(u, COR, true));
  conferir("carta de outro", await telaMeuDestino(u, COR, false));
  assert.ok(D.rolarDestinos(u, "pacote").ok);
  conferir("pacote", await telaDestinos(u, COR));
  assert.ok(D.comprarSlot(u).ok);
  conferir("pacote com slot", await telaDestinos(u, COR));
  assert.ok(D.decidirDestino(u, "g0").ok);
  conferir("carta com slot", await telaMeuDestino(u, COR, true));
  conferir("vitrine com slot", await telaDestinos(u, COR));
  conferir("dotes: nascimento", await telaDotes(u, COR));
  X.nascerComDotes(u, ["carismatico", "organizado"]);
  conferir("dotes", await telaDotes(u, COR));
});
