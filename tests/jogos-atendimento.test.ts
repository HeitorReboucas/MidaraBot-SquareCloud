// Minigames de atendimento, lote 1 (refeitos em 27/11/2026: "têm que fazer sentido") e a DIFICULDADE pelo cargo.
// O cliente fala do jeito dele e o cardápio tem a nota que resolve; chá, inspeção do voo e lavanderia pela tabela da casa.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const M = await import("../src/sistemas/minigames/motor.ts");
const A = await import("../src/sistemas/minigames/jogos-atendimento.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");

const ctx = (escolhas: Record<string, string> = {}) => ({ rodada: 0, inicio: 0, prazo: 30_000, escolhas });
const semente = (n: number) => { let s = n; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const menu = (v: Record<string, string | number>) => ({ tipo: "menu" as const, valores: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, [String(x)]])) });
const jogo = (id: string) => A.JOGOS_DE_ATENDIMENTO[id]!;
const PEDIDOS = ["cafeteria", "bubble_tea", "confeitaria", "floricultura", "boutique", "galeria",
  "pet_shop", "brinquedos", "games", "ramen", "lanchonete", "izakaya", "restaurante"];

test("dificuldade pelo cargo: 0 no primeiro, 2 nos dois do topo; cada nível tira 2 s", () => {
  assert.deepEqual([0, 1, 2, 3].map((c) => M.dificuldadeDoCargo(c, 4)), [0, 1, 2, 2]);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((c) => M.dificuldadeDoCargo(c, 6)), [0, 1, 1, 1, 2, 2]);
  FICHAS.gravar("dif", {
    usuario: "dif", nome: "Dif", origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 20,
    atributos: { corpo: 5, destreza: 5, mental: 5, social: 5 }, potencial: { corpo: 9, destreza: 9, mental: 9, social: 9 }, aprovadaEm: "x", aprovadaPor: "0",
  });
  const [p0, p2] = [0, 2].map((d) => M.iniciarPartida("dif", "cafeteria", "turno", 0, Math.random, 0, d)!);
  assert.equal(p0!.segundos - p2!.segundos, 2 * M.SEGUNDOS_POR_DIFICULDADE);
  assert.equal(p2!.dificuldade, 2);
  assert.equal(p0!.dificuldade, undefined, "partida do primeiro cargo nem guarda o campo");
});

test("pedido do jeito do cliente: nunca é só copiar (1 + dificuldade partes indiretas), toda frase tem a nota que resolve, e só o pedido certo vale", () => {
  for (const id of PEDIDOS) {
    const j = jogo(id);
    for (const dificuldade of [0, 1, 2]) {
      for (let n = 1; n <= 40; n++) {
        const d = j.sortear(semente(n * 7 + dificuldade), undefined, dificuldade) as { alvo: Record<string, string>; indiretas: Record<string, string> };
        const indiretas = Object.keys(d.indiretas).length;
        assert.ok(indiretas >= 1, `${id}: sempre pelo menos uma parte indireta`);
        assert.ok(indiretas <= A.indiretasPara(dificuldade), `${id}: no máximo 1 + dificuldade`);
        assert.deepEqual(j.julgar(d, menu(d.alvo), 0, ctx()), { fim: true, certo: true }, `${id}: o pedido certo vale`);
        const [chave] = Object.keys(d.alvo);
        const v = j.julgar(d, menu({ ...d.alvo, [chave!]: "outra coisa" }), 0, ctx());
        assert.ok(v.fim && !v.certo && v.motivo, `${id}: errar diz o que foi`);
      }
    }
  }
  // A parte principal (a flor, a peça) é a primeira a ser indireta: no primeiro cargo, o significado das flores sempre entra.
  for (let n = 1; n <= 30; n++) {
    for (const id of ["floricultura", "boutique", "galeria"]) {
      const d = jogo(id).sortear(semente(n), undefined, 0) as { indiretas: Record<string, string> };
      assert.ok(["flor", "peca", "joia"].some((k) => k in d.indiretas), `${id}: a parte principal é indireta`);
    }
  }
  // Mais dificuldade, mais partes indiretas (onde o pedido tem campos para isso).
  const media = (dificuldade: number) => {
    let t = 0;
    for (let n = 1; n <= 30; n++) t += Object.keys((jogo("cafeteria").sortear(semente(n), undefined, dificuldade) as { indiretas: object }).indiretas).length;
    return t / 30;
  };
  assert.ok(media(2) > media(1) && media(1) > media(0));
});

test("🍵 chá: o cliente sempre descreve; temperatura e tempo da tabela; do meio em diante 'mais forte' (+30 s); no topo, colheres por pessoa", () => {
  const j = jogo("casa_de_cha");
  for (let n = 1; n <= 40; n++) {
    for (const dificuldade of [0, 1, 2]) {
      const d = j.sortear(semente(n + dificuldade * 100), undefined, dificuldade) as { cha: number; pedido: string; forte: boolean; pessoas: number };
      const c = A.CHAS[d.cha]!;
      assert.ok(c.pedidos.includes(d.pedido), "o cliente descreve o chá (nunca diz o nome)");
      assert.ok(!d.pedido.includes(c.nome), "a descrição não entrega o nome");
      if (dificuldade < 1) assert.equal(d.forte, false);
      assert.equal(d.pessoas > 1, dificuldade === 2, "colheres por pessoa só no topo");
      const tempo = A.tempoDoPedido(d as never);
      assert.equal(tempo, c.tempo + (d.forte ? 1 : 0));
      assert.ok(A.TEMPOS_DO_CHA[tempo], "o tempo existe no menu");
      assert.deepEqual(j.julgar(d, menu({ temp: c.temp, tempo, colheres: d.pessoas }), 0, ctx()), { fim: true, certo: true });
      if (d.pessoas > 1) {
        const poucas = j.julgar(d, menu({ temp: c.temp, tempo, colheres: 1 }), 0, ctx());
        assert.ok(poucas.fim && !poucas.certo && /colheres/.test(poucas.motivo ?? ""));
      }
      const errado = j.julgar(d, menu({ temp: c.temp === 60 ? 70 : 60, tempo, colheres: d.pessoas }), 0, ctx());
      assert.ok(errado.fim && !errado.certo && /°C/.test(errado.motivo ?? ""));
    }
  }
  // Nada de dois chás iguais na tabela (senão a pergunta teria duas respostas).
  assert.equal(new Set(A.CHAS.map((c) => `${c.temp}:${c.tempo}`)).size, A.CHAS.length);
});

test("🛫 inspeção: só um item fora do limite (ou nenhum), 4/5/6 itens pela dificuldade e o peso no topo bate com a conta", () => {
  const j = jogo("hangar");
  let semProblema = 0;
  for (let n = 1; n <= 200; n++) {
    const dificuldade = n % 3;
    const d = j.sortear(semente(n), undefined, dificuldade) as { itens: { chave: string; valor: string; limite: string }[]; problema: string | null };
    assert.equal(d.itens.length, A.itensDaInspecao(dificuldade));
    assert.equal(d.itens.some((i) => i.chave === "peso"), dificuldade === 2, "o peso (a conta) só no topo");
    if (!d.problema) semProblema++;
    assert.deepEqual(j.julgar(d, { tipo: "menu", valores: { s: [d.problema ?? "ok"] } }, 0, ctx()), { fim: true, certo: true, motivo: undefined });
    const peso = d.itens.find((i) => i.chave === "peso");
    if (peso) {
      // "4 × 80 + 81 kg": passageiros × peso de cada + bagagem.
      const [p, , b] = [...peso.valor.matchAll(/\d+/g)].map((m) => Number(m[0]));
      assert.equal(p! * A.PESO_POR_PASSAGEIRO + b! > A.PESO_MAXIMO, d.problema === "peso", peso.valor);
    }
  }
  assert.ok(semProblema > 20 && semProblema < 120, "às vezes está tudo certo");
});

test("🧺 lavanderia: a tabela do tecido; no cargo acima a etiqueta foi cortada e o cliente descreve o tecido", () => {
  const j = jogo("lavanderia");
  for (let n = 1; n <= 40; n++) {
    const dificuldade = n % 3;
    const d = j.sortear(semente(n), undefined, dificuldade) as { tecido: number; cortada: boolean };
    const t = A.TECIDOS[d.tecido]!;
    assert.equal(d.cortada, dificuldade >= 1);
    assert.deepEqual(j.julgar(d, menu({ lavagem: t.lavagem, secagem: t.secagem, ferro: t.ferro }), 0, ctx()), { fim: true, certo: true });
    const v = j.julgar(d, menu({ lavagem: t.lavagem, secagem: t.secagem, ferro: (t.ferro + 1) % 4 }), 0, ctx());
    assert.ok(v.fim && !v.certo && /ferro/i.test(v.motivo ?? ""));
  }
  // Nenhuma pista entrega o nome do tecido.
  for (const t of A.TECIDOS) assert.ok(!t.pista.toLowerCase().includes(t.nome.toLowerCase()), t.nome);
});

test("cenas: os 9 jogos de atendimento e os 5 de lazer saem com a imagem do lugar, nos 3 níveis", async () => {
  await import("../src/sistemas/minigames/jogos-lazer.ts");
  const ids = [...Object.keys(A.JOGOS_DE_ATENDIMENTO), "tokyo_karaokê-utahime", "osaka_boliche-strike", "osaka_fliperama-game-center", "sapporo_pista-de-patinação", "osaka_parque-yumeland"];
  for (const id of ids) {
    for (const dificuldade of [0, 2]) {
      const j = M.jogoDa(id)!;
      const d = j.sortear(semente(3), undefined, dificuldade);
      const c = await j.corpo(d, { ...ctx(), dificuldade });
      assert.equal(c.anexos?.length, 1, `${id}: com cena`);
      const json = JSON.stringify(c.filhos.map((f) => (f as { toJSON?: () => unknown })?.toJSON?.() ?? null));
      assert.ok(json.includes("attachment://cena.webp"), `${id}: a imagem aponta para o anexo`);
    }
  }
});

test("tempo: os jogos de ler e montar dão segundos a mais (pedido do dono: não dava tempo de ler)", async () => {
  await import("../src/sistemas/minigames/jogos-lazer.ts");
  const extra = (id: string) => M.jogoDa(id)!.segundosExtra ?? 0;
  assert.ok(extra("sapporo_pista-de-patinação") >= 30, "a patinação é a de mais conta");
  assert.equal(extra("cafeteria"), 10 + 5 * 4, "o pedido: 10 s + 5 s por menu");
  for (const id of [...Object.keys(A.JOGOS_DE_ATENDIMENTO), "osaka_boliche-strike", "tokyo_karaokê-utahime"]) assert.ok(extra(id) >= 10, id);
  // O tempo extra entra na partida (e a dificuldade continua tirando).
  const p = M.iniciarPartida("dif", "lavanderia", "turno", 0, Math.random, 0, 0)!;
  assert.equal(p.segundos, M.segundosPorRodada(5) + extra("lavanderia"));
});

test("balcão ilustrado: todo cenário e todo retrato de cliente usado existe no disco", async () => {
  const { existsSync } = await import("node:fs");
  const { NOMES, retratoDoNome } = await import("../src/sistemas/minigames/jogos.ts");
  const pasta = (p: string) => new URL(`../assets/minigames/${p}`, import.meta.url);
  for (const c of ["cafeteria", "bubble_tea", "confeitaria", "floricultura", "boutique", "joalheria", "casa_de_cha", "lavanderia", "pista_de_gelo",
    "boliche", "karaoke", "fliperama", "yumeland", "hangar",
    "konbini", "pet_shop", "brinquedos", "games", "lanchonete", "izakaya", "restaurante", "ramen", "hotel", "banco", "farmacia", "hospital",
    "shopping", "mercado", "estacao", "academia", "concessionaria", "motokaze",
    "escola", "jornal", "universidade", "livraria", "sushi", "padaria", "chocolateria", "doceria", "delegacia", "prefeitura", "salao",
    "onsen", "mirante", "aquario", "zoologico", "bar", "clube", "cinema"]) {
    assert.ok(existsSync(pasta(`cenarios/${c}.webp`)), `cenário ${c}`);
  }
  for (const n of NOMES) assert.ok(existsSync(pasta(`clientes/${retratoDoNome(n)}.png`)), `retrato de ${n}`);
  for (const t of ["tecnica_patinacao", "tecnico_patinacao", "barman"]) assert.ok(existsSync(pasta(`clientes/${t}.png`)), t);
  assert.ok(existsSync(pasta("sprites/pino.png")), "o pino do boliche");
  for (const g of ["limao", "yuzu", "pessego", "folha"]) assert.ok(existsSync(pasta(`sprites/guarnicao_${g}.png`)), `guarnição ${g} do drinque`);
});

test("montar vendo (bubble tea, cafeteria, confeitaria, ramen, floricultura): cada opção muda a peça no balcão e a arte existe", async () => {
  const { existsSync } = await import("node:fs");
  const { createHash } = await import("node:crypto");
  const { MONTAGEM_DO_PEDIDO, ARTES_DA_MONTAGEM } = await import("../src/ui/montagem-imagem.ts");
  for (const a of ARTES_DA_MONTAGEM) assert.ok(existsSync(new URL(`../assets/minigames/sprites/${a}.png`, import.meta.url)), `peça ${a}`);
  for (const [id, desenhar] of Object.entries(MONTAGEM_DO_PEDIDO)) {
    const campos = A.CAMPOS_DO_PEDIDO.get(jogo(id) as Parameters<typeof A.CAMPOS_DO_PEDIDO.get>[0])!;
    assert.ok(campos, id);
    const primeiras = Object.fromEntries(campos.map((c) => [c.chave, c.opcoes[0]!.nome]));
    for (const c of campos) {
      const vistos = new Map<string, string>();
      for (const o of c.opcoes) {
        const png = await desenhar({ ...primeiras, [c.chave]: o.nome });
        const h = createHash("sha1").update(png).digest("hex");
        assert.ok(!vistos.has(h), `${id}: ${c.chave} "${o.nome}" sai igual a "${vistos.get(h)}"`);
        vistos.set(h, o.nome);
      }
    }
  }
});

test("🏪 konbini (validade): marcar todos os vencidos e só eles; 'nenhum' quando não há; 6/8/10 produtos; no topo, o 'vence hoje' não está vencido", () => {
  const j = jogo("konbini");
  const marca = (v: string[]) => ({ tipo: "menu" as const, valores: { s: v } });
  for (let n = 1; n <= 60; n++) {
    const dificuldade = n % 3;
    const d = j.sortear(semente(n), undefined, dificuldade) as { hoje: string; itens: { data: string; vencido: boolean }[] };
    assert.equal(d.itens.length, A.produtosNaPrateleira(dificuldade));
    const vencidos = d.itens.flatMap((it, i) => (it.vencido ? [String(i)] : []));
    const certo = vencidos.length ? vencidos : ["nenhum"];
    assert.deepEqual(j.julgar(d, marca(certo), 0, ctx()), { fim: true, certo: true });
    for (const it of d.itens) if (it.data === d.hoje) assert.equal(it.vencido, false, "vence hoje ainda pode vender");
    if (vencidos.length) {
      const faltando = j.julgar(d, marca(vencidos.slice(1).length ? vencidos.slice(1) : ["nenhum"]), 0, ctx());
      assert.ok(faltando.fim && !faltando.certo && faltando.motivo);
    }
    const bom = d.itens.findIndex((it) => !it.vencido);
    if (bom >= 0) {
      const demais = j.julgar(d, marca([...vencidos, String(bom)]), 0, ctx());
      assert.ok(demais.fim && !demais.certo, "tirar um na validade erra");
    }
  }
});

test("clientes: um rosto por nome, e a rodada seguinte nunca repete o cliente", async () => {
  const { NOMES, retratoDoNome } = await import("../src/sistemas/minigames/jogos.ts");
  assert.equal(new Set(NOMES.map(retratoDoNome)).size, NOMES.length, "cada nome com o seu rosto");
  for (const id of ["cafeteria", "casa_de_cha", "lavanderia", "ramen"]) {
    let d = jogo(id).sortear(semente(1), undefined, 0) as { cliente: string };
    for (let n = 2; n < 40; n++) {
      const prox = jogo(id).sortear(semente(n), d as never, 0) as { cliente: string };
      assert.notEqual(prox.cliente, d.cliente, `${id}: repetiu o cliente`);
      d = prox;
    }
  }
});

test("falas: nunca 'um(a)'/'no(a)' (cada opção tem o artigo) e o pet shop não mistura cachorro com gata", async () => {
  for (const id of PEDIDOS) {
    for (let n = 1; n <= 25; n++) {
      const d = jogo(id).sortear(semente(n * 13), undefined, n % 3);
      const c = await jogo(id).corpo(d, ctx());
      const tudo = JSON.stringify(c.filhos.map((f) => (f as { toJSON?: () => unknown })?.toJSON?.() ?? null));
      assert.ok(!/\bum\(a\)|\bno\(a\)/.test(tudo), `${id}: fala com um(a)/no(a)`);
    }
  }
  const { readFileSync } = await import("node:fs");
  const fonte = readFileSync(new URL("../src/sistemas/minigames/jogos-atendimento.ts", import.meta.url), "utf8");
  const pet = fonte.slice(fonte.indexOf("const petShop"), fonte.indexOf("const brinquedos"));
  assert.ok(!/cachorro|gat[ao]\b/i.test(pet.replace(/nota: "[^"]*"/g, "")), "frase do pet shop citando a espécie");
});

test("retratos do salão (3 rostos × 6 cortes) e da delegacia (5 acessórios × 5 roupas) existem, e a repintura do cabelo troca o magenta", async () => {
  const { existsSync } = await import("node:fs");
  const { repintarCabelo } = await import("../src/ui/minigame-cenas.ts");
  const sharp = (await import("sharp")).default;
  for (const r of ["a", "b", "c"]) for (const c of ["pixie", "chanel", "longo", "franja", "rabo", "coque"]) assert.ok(existsSync(new URL(`../assets/minigames/salao/rosto_${r}_${c}.png`, import.meta.url)), `${r} ${c}`);
  for (let a = 0; a < 5; a++) for (let o = 0; o < 5; o++) assert.ok(existsSync(new URL(`../assets/minigames/suspeitos/suspeito_${a}_${o}.png`, import.meta.url)), `${a} ${o}`);
  // Depois de repintar de azul, não sobra magenta.
  const png = await repintarCabelo(new URL("../assets/minigames/salao/rosto_a_longo.png", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"), "#4A7BD0", 128);
  const { data } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  let magenta = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]! > 200 && data[i]! > 200 && data[i + 2]! > 200 && data[i + 1]! < 80) magenta++;
  assert.equal(magenta, 0);
});
