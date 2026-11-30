// 🌠 Destinos (plano de 28/11/2026, decisões do dono em 30/11/2026): catálogo com os nomes do pedido, chances, pity em escada e
// os números do documento (garantias, suave, simulação).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { RaridadeComPity } from "../src/data/destinos.ts";

const D = await import("../src/data/destinos.ts");

// Os nomes do pedido, sem mudar nenhum (diretriz do documento).
const PEDIDO: Record<string, readonly string[]> = {
  incomum: ["Sorte de Principiante", "Espírito Inabalável", "Líder Nato", "Mente Brilhante", "Estrela Ascendente", "Sangue de Guerreiro",
    "Alma Indomável", "Instinto Aguçado", "Abençoado pela Fortuna", "Persistência Extraordinária"],
  raro: ["Destinado à Grandeza", "Filho da Fortuna", "Vontade de Ferro", "Predestinado à Vitória", "Herdeiro de uma Lenda", "Alma de um Rei",
    "O Improvável", "Além dos Limites"],
  epico: ["O Protagonista de Sua Era", "Desafiante do Destino", "A Anomalia do Mundo", "O Gênio entre Gênios", "Prodígio Inigualável"],
  lendario: ["O Legado dos Deuses", "Abençoado pelo Destino", "Herdeiro Celeste", "O Escolhido da Profecia"],
  mitico: ["Coroa do Destino", "Livre das Amarras"],
};

/** Sorte com semente (mulberry32), para a simulação dar sempre o mesmo número. */
function semente(s: number) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const soma = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
const perto = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol;

test("catálogo: os 29 nomes do pedido, cada um na raridade dele, chaves únicas", () => {
  assert.equal(D.DESTINOS.length, 29);
  for (const [r, nomes] of Object.entries(PEDIDO)) {
    assert.deepEqual(D.destinosDa(r as never).map((x) => x.nome), nomes, r);
  }
  assert.equal(new Set(D.DESTINOS.map((x) => x.chave)).size, 29);
});

test("todo Destino tem efeito vivo, especiais conhecidos e PP na faixa da raridade; a média sobe com a raridade", () => {
  const medias: number[] = [];
  for (const r of D.ORDEM_DAS_RARIDADES) {
    const [min, max] = D.RARIDADES[r].pp;
    const lista = D.destinosDa(r);
    for (const x of lista) {
      assert.ok(x.pp >= min && x.pp <= max, `${x.nome}: ${x.pp} PP fora de ${min}-${max}`);
      for (const e of x.especiais ?? []) assert.ok(e in D.ESPECIAIS_DE_DESTINO, `${x.nome}: especial ${e}`);
      const ef = D.efeitoDoDestino(x, { nivel: 1 });
      assert.ok(Object.keys(ef).length > 0 || (x.especiais?.length ?? 0) > 0, `${x.nome} sem efeito`);
    }
    medias.push(lista.reduce((s, x) => s + x.pp, 0) / lista.length);
  }
  for (let i = 1; i < medias.length; i++) assert.ok(medias[i]! > medias[i - 1]!, "média de PP sobe com a raridade");
});

test("efeitos que dependem do nível: Sorte de Principiante enfraquece no 16, Estrela Ascendente cresce", () => {
  const sorte = D.destinoPorChave("sorte_de_principiante")!;
  assert.equal(D.efeitoDoDestino(sorte, { nivel: 15 }).xp, 15);
  assert.equal(D.efeitoDoDestino(sorte, { nivel: 16 }).xp, 6);
  const estrela = D.destinoPorChave("estrela_ascendente")!;
  assert.deepEqual([1, 10, 50].map((nivel) => D.efeitoDoDestino(estrela, { nivel }).xp), [2, 4, 12]);
  assert.equal(D.efeitoDoDestino(estrela, { nivel: 50 }).salario, 5);
});

test("chances: as raridades somam 100; nascimento sem Mítico; Estelar com Épico garantido", () => {
  assert.equal(soma(Object.fromEntries(D.ORDEM_DAS_RARIDADES.map((r) => [r, D.RARIDADES[r].chance]))), 100);
  const normal = D.chancesDoRoll(D.CONTADORES_ZERADOS);
  assert.ok(perto(soma(normal), 100));
  assert.deepEqual(normal, { mitico: 0.2, lendario: 1.3, epico: 6.5, raro: 22, incomum: 70 });
  const nasc = D.chancesDoRoll({ raro: 50, epico: 50, lendario: 100, mitico: 279 }, "nascimento");
  assert.equal(nasc.mitico, 0, "o máximo no nascimento é Lendário (decisão do dono)");
  assert.equal(nasc.incomum, 70.2);
  const est = D.chancesDoRoll(D.CONTADORES_ZERADOS, "estelar");
  assert.deepEqual(est, { mitico: 2.5, lendario: 16.25, epico: 81.25, raro: 0, incomum: 0 });
});

test("pity: garantias no 10º, 45º, 85º e 280º roll", () => {
  assert.equal(D.chancesDoRoll({ ...D.CONTADORES_ZERADOS, raro: 9 }).incomum, 0);
  const ep = D.chancesDoRoll({ ...D.CONTADORES_ZERADOS, raro: 9, epico: 44 });
  assert.equal(ep.incomum + ep.raro, 0);
  const le = D.chancesDoRoll({ raro: 9, epico: 44, lendario: 84, mitico: 84 });
  assert.ok(perto(le.lendario + le.mitico, 100));
  assert.equal(D.chancesDoRoll({ raro: 0, epico: 0, lendario: 0, mitico: 279 }).mitico, 100);
});

test("pity suave: os exemplos do documento", () => {
  const casos: [RaridadeComPity, number, number][] = [
    ["epico", 30, 14], ["epico", 34, 38], ["epico", 43, 92],
    ["lendario", 60, 5.5], ["lendario", 69, 41.5], ["lendario", 79, 81.5],
    ["mitico", 220, 1.7], ["mitico", 239, 30.2], ["mitico", 259, 60.2],
  ];
  for (const [r, contador, esperado] of casos) assert.ok(perto(D.chanceComPity(r, contador), esperado), `${r} em ${contador}: ${D.chanceComPity(r, contador)}`);
  assert.equal(D.chanceComPity("lendario", 59), 1.5, "antes do suave, a base");
});

test("pity: tirar uma raridade zera a dela e as de baixo; as de cima seguem", () => {
  assert.deepEqual(D.avancarPity({ raro: 3, epico: 20, lendario: 29, mitico: 29 }, "lendario"), { raro: 0, epico: 0, lendario: 0, mitico: 30 });
  assert.deepEqual(D.avancarPity({ raro: 9, epico: 9, lendario: 9, mitico: 9 }, "raro"), { raro: 0, epico: 10, lendario: 10, mitico: 10 });
  assert.deepEqual(D.avancarPity({ raro: 2, epico: 2, lendario: 2, mitico: 2 }, "incomum"), { raro: 3, epico: 3, lendario: 3, mitico: 3 });
  assert.deepEqual(D.avancarPity({ raro: 5, epico: 5, lendario: 5, mitico: 5 }, "mitico"), D.CONTADORES_ZERADOS);
  assert.deepEqual(D.faltamParaGarantia({ raro: 3, epico: 0, lendario: 62, mitico: 0 }).lendario, 23, "Lendário garantido em 23");
});

test("o nascimento não mexe no pity; o roll nunca repete o Destino ativo", () => {
  const sorte = semente(7);
  const c = { raro: 4, epico: 4, lendario: 4, mitico: 4 };
  assert.deepEqual(D.rolarDestino(c, "nascimento", sorte).contadores, c);
  for (let i = 0; i < 300; i++) assert.notEqual(D.sortearDestinoDa("mitico", sorte, "coroa_do_destino").chave, "coroa_do_destino");
});

test("simulação: a taxa real com o pity bate com o documento (Lendário ≈ 2%, Mítico ≈ 0,54%) e nada passa da garantia", () => {
  const sorte = semente(2026);
  let c = D.CONTADORES_ZERADOS;
  const conta: Record<string, number> = { incomum: 0, raro: 0, epico: 0, lendario: 0, mitico: 0 };
  const N = 400_000;
  for (let i = 0; i < N; i++) {
    const antes = c;
    const r = D.sortearRaridade(c, "normal", sorte);
    c = D.avancarPity(c, r);
    conta[r]!++;
    for (const t of D.RARIDADES_COM_PITY) assert.ok(antes[t] < D.RARIDADES[t].pity!.garantia, `${t} passou da garantia`);
  }
  const pct = (r: string) => (100 * conta[r]!) / N;
  assert.ok(Math.abs(pct("lendario") - 2.0) < 0.15, `Lendário ${pct("lendario")}%`);
  assert.ok(Math.abs(pct("mitico") - 0.54) < 0.06, `Mítico ${pct("mitico")}%`);
  assert.ok(Math.abs(pct("raro") - 22) < 0.5, `Raro ${pct("raro")}%`);
});
