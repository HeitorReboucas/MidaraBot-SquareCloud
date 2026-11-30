// 🧩 Dotes (plano de 28/11/2026, decisões do dono em 30/11/2026): catálogo com os nomes do pedido, custos, regras de montagem,
// pontos de Dote e espaços, com os números do documento.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { CategoriaDeDote } from "../src/data/dotes.ts";

const X = await import("../src/data/dotes.ts");

const PEDIDO: Record<string, readonly string[]> = {
  inteligencia: ["Intelectual", "Gênio Natural", "Memória Fotográfica", "Raciocínio Rápido", "Aprendizado Acelerado", "Curioso por Natureza",
    "Pensamento Estratégico", "Mente Analítica", "Poliglota", "Conhecimento Enciclopédico"],
  fisicos: ["Atlético", "Flexibilidade Natural", "Reflexos Rápidos", "Coordenação Excepcional", "Resistência Física", "Agilidade Natural",
    "Força Natural", "Equilíbrio Perfeito", "Boa Constituição", "Sentidos Aguçados"],
  sociais: ["Carismático", "Persuasivo", "Líder Nato", "Intimidador", "Empático", "Diplomático", "Desenrolado", "Observador", "Bom Ouvinte",
    "Espírito Competitivo"],
  profissionais: ["Talentoso", "Artesão Nato", "Mãos Habilidosas", "Organizado", "Meticuloso", "Criatividade Natural", "Bom Negociador",
    "Planejador", "Inventivo", "Autodidata"],
  combate: ["Instinto de Combate", "Mira Precisa", "Mãos Leves", "Sobrevivente", "Caçador Nato", "Sangue Frio", "Instinto de Perigo", "Furtivo",
    "Improvisador", "Determinação Inabalável"],
  sorte: ["Sortudo", "Azarado", "No Lugar Certo", "No Momento Certo", "Espírito Aventureiro", "Teimoso", "Desastrado", "Madrugador", "Noturno",
    "Inquieto"],
  afinidades: ["Afinidade Mágica", "Sensibilidade Sobrenatural", "Instinto Arcano", "Facilidade com Tecnologia", "Afinidade Elemental",
    "Resistência Mental", "Percepção Espiritual", "Intuição Extraordinária", "Talento Artístico", "Facilidade de Adaptação"],
};

test("catálogo: os 70 nomes do pedido, 10 por categoria, chaves únicas", () => {
  assert.equal(X.DOTES.length, 70);
  for (const [c, nomes] of Object.entries(PEDIDO)) assert.deepEqual(X.dotesDa(c as CategoriaDeDote).map((x) => x.nome), nomes, c);
  assert.equal(new Set(X.DOTES.map((x) => x.chave)).size, 70);
});

test("custos: −1 a 3; só as 3 peculiaridades custam 0 ou menos", () => {
  for (const x of X.DOTES) {
    assert.ok(Number.isInteger(x.custo) && x.custo >= -1 && x.custo <= 3, `${x.nome}: ${x.custo}`);
    assert.equal(x.custo <= 0, !!x.peculiaridade, `${x.nome}: custo ${x.custo} e peculiaridade ${!!x.peculiaridade}`);
  }
  assert.deepEqual(X.DOTES.filter((x) => x.peculiaridade).map((x) => x.chave).sort(), ["azarado", "desastrado", "teimoso"]);
  assert.deepEqual(X.DOTES.filter(X.ehDePerdao).map((x) => x.chave).sort(), ["genio_natural", "meticuloso"]);
});

test("todo Dote tem efeito vivo (número ou especial conhecido), em toda escolha", () => {
  for (const x of X.DOTES) {
    for (const e of x.especiais ?? []) assert.ok(e in X.ESPECIAIS_DE_DOTE, `${x.nome}: especial ${e}`);
    const escolhas = x.escolha ? X.OPCOES_DA_ESCOLHA[x.escolha] : [undefined];
    for (const esc of escolhas) {
      const vivo = Object.keys(X.efeitoDoDote(x, esc)).length > 0 || (x.especiais?.length ?? 0) > 0;
      assert.ok(vivo, `${x.nome}${esc ? ` (${esc})` : ""} sem efeito vivo`);
    }
  }
  assert.ok(X.escolhaValida(X.dotePorChave("talentoso")!, "mental"));
  assert.ok(!X.escolhaValida(X.dotePorChave("talentoso")!, "fogo"));
  assert.ok(!X.escolhaValida(X.dotePorChave("talentoso")!));
});

test("incompatíveis: existem e valem dos dois lados", () => {
  for (const x of X.DOTES) for (const outro of x.incompativeis ?? []) {
    const y = X.dotePorChave(outro);
    assert.ok(y, `${x.nome}: ${outro} não existe`);
    assert.ok(y!.incompativeis?.includes(x.chave), `${y!.nome} não lista ${x.nome}`);
  }
});

test("pontos de Dote: a tabela do documento (Humano potencial 24, Anjo 45) e o máximo teórico 18", () => {
  const pd = (somaDoPotencial: number, nivel: number, marcos: number, extraPd = 0) => X.pontosDeDote({ somaDoPotencial, nivel, marcos, extraPd });
  assert.deepEqual([pd(24, 1, 0), pd(24, 20, 5), pd(24, 35, 10), pd(24, 50, 15)], [5, 8, 10, 13]);
  assert.deepEqual([pd(45, 1, 0), pd(45, 20, 5), pd(45, 35, 10), pd(45, 50, 15)], [7, 10, 12, 15]);
  assert.equal(pd(51, 50, 26, 2), 18, "os marcos param em +3");
});

test("espaços: 2, 3 no 10, 4 no 20, 5 no 35 com 8 marcos, 6 no 50 com 15; nunca passa de 6", () => {
  const esp = (nivel: number, marcos: number, extraEspacos = 0) => X.espacosDeDote({ somaDoPotencial: 0, nivel, marcos, extraEspacos });
  assert.deepEqual([esp(1, 0), esp(9, 0), esp(10, 0), esp(20, 0), esp(35, 7), esp(35, 8), esp(50, 14), esp(50, 15)], [2, 2, 3, 4, 4, 5, 5, 6]);
  assert.equal(esp(35, 8, 1), 6, "Anomalia ou Livre das Amarras: +1");
  assert.equal(esp(50, 15, 1), 6, "teto absoluto");
});

test("montagem: espaço, PD, 3 por categoria, 1 de perdão, 2 peculiaridades e os pares que não combinam", () => {
  const l = { pd: 30, espacos: 6 };
  assert.equal(X.problemaDoConjunto(["carismatico", "desenrolado"], { pd: 3, espacos: 2 }), "Os Dotes custam 4 PD e você tem 3.");
  assert.match(X.problemaDoConjunto(["carismatico", "desenrolado", "observador"], { pd: 9, espacos: 2 })!, /Só cabem 2/);
  assert.match(X.problemaDoConjunto(["carismatico", "desenrolado", "observador", "bom_ouvinte"], l)!, /No máximo 3/);
  assert.match(X.problemaDoConjunto(["genio_natural", "meticuloso"], l)!, /perdão/);
  assert.match(X.problemaDoConjunto(["azarado", "desastrado", "teimoso"], l)!, /peculiaridades/);
  assert.match(X.problemaDoConjunto(["madrugador", "noturno"], l)!, /não combina/);
  assert.match(X.problemaAoEquipar(["carismatico"], "carismatico", l)!, /já está/);
  // A veterana do documento (potencial 28, nível 50, 16 marcos: PD 13): 6 Dotes, 12 de 13 PD, o 6º espaço só com a peculiaridade.
  const pdDaMio = X.pontosDeDote({ somaDoPotencial: 28, nivel: 50, marcos: 16 });
  assert.equal(pdDaMio, 13);
  const mio = ["talentoso", "meticuloso", "aprendizado_acelerado", "criatividade_natural", "afinidade_magica", "azarado"];
  assert.equal(X.custoTotal(mio), 12);
  assert.equal(X.problemaDoConjunto(mio, { pd: pdDaMio, espacos: 6 }), null);
  assert.ok(X.problemaDoConjunto([...mio.slice(0, 5), "carismatico"], { pd: pdDaMio, espacos: 6 }), "sem o Azarado não cabe");
});

test("limites que caem: saem os últimos equipados até caber", () => {
  const r = X.ajustarAosLimites(["carismatico", "desenrolado", "organizado", "atletico"], { pd: 5, espacos: 3 });
  assert.deepEqual(r, { ficam: ["carismatico", "desenrolado", "organizado"], saem: ["atletico"] });
  assert.deepEqual(X.ajustarAosLimites(["carismatico"], { pd: 5, espacos: 2 }).saem, []);
});
