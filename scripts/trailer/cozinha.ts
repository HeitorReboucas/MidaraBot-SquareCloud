// TRAILER, PARTE 2: COZINHAR COM CAPRICHO (pedido do dono, 26/11/2026). Mesmo jeito da parte 1 (index.ts): vídeo Full
// HD deitado, telas de verdade (a mesa de preparo de src/ui/cozinha-imagem.ts, animada a 30 quadros por segundo),
// sakuras e a música Apple Cider. As 10 receitas, a ficha do Curry, as 6 etapas (Curry: cesta, panela, fogo; Marmita:
// cortar, temperar, frigideira), a mascote provando (Excelente e queimado) e o nível de cozinheiro.
//
//   npm run trailer:cozinha                      -> dados/trailer/26-11 (telas e cozinha)/cozinha.mp4 (e -discord.mp4, até 10 MB)
//   npm run trailer:cozinha -- --previa 12,30    -> só os quadros desses segundos, em PNG

process.env.MIDARA_BANCO = ":memory:";

const { L, elastico, entre, img, mix, saida, suave } = await import("./motor.ts");
type Camada = import("./motor.ts").Camada;
type Gif = import("./pecas.ts").Gif;
const { SUAVE, cartaoGrande, letreiro, mascote, placa, quadroDoGif, quadrosDoDesenho, renderizar, telaLisa, topo } = await import("./pecas.ts");
const C = await import("./telas-cozinha.ts");

console.log("Desenhando a cozinha...");
const gif = async (d: Promise<{ imagem: Buffer; quadros?: { png: Buffer; ms: number }[] }>, id: string): Promise<Gif> => quadrosDoDesenho(await d, id);

const branco = await telaLisa();
const encantada = await mascote(380, "rp_mascote_encantada");
const logo = await letreiro("✿ MIDARA ✿", 150, "#C2407F", 8);
const logoSub = await placa("🍳", "PARTE 2 ・ COZINHAR COM CAPRICHO", "a cozinha da sua casa virou minigame", { tam: 44 });
const logoJp = await letreiro("いただきます ♡", 44, SUAVE, 2);

const receita = await img(C.receita(), "receita");
const fichas = await Promise.all(C.TODAS_AS_RECEITAS.map((r) => img(C.receita(r), `ficha-${r}`)));
const capReceitas = await placa("🍽️", `${C.TODAS_AS_RECEITAS.length} RECEITAS`, "do Tamagoyaki ao Tempurá: o nível da cozinha libera mais");
const capReceita = await placa("📖", "ESCOLHA A RECEITA", "o nível da cozinha libera receitas novas");
const chipRapido = await placa("⚡", "Rápido", "sem jogo, porção normal", { tam: 34 });
const chipCapricho = await placa("👩‍🍳", "Com capricho", "o minigame: nota boa, porção extra", { tam: 34 });

// As etapas (cada passo é uma imagem, ou um GIF quando há movimento).
const cestas = await Promise.all([0, 1, 2, 3, 4].map((n) => gif(C.cesta(n), `cesta${n}`)));
const PASSOS_DA_PANELA: [number, number][] = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [4, 3], [4, 4]];
const panelas = await Promise.all(PASSOS_DA_PANELA.map(([a, b], i) => gif(C.panela(a, b), `panela${i}`)));
const fogo = await gif(C.fogo(), "fogo");
const cortes = await Promise.all(C.PASSOS_DO_CORTE.map(([a, b], i) => gif(C.cortar(a, b), `corte${i}`)));
const temperos = await Promise.all(Array.from({ length: C.PASSOS_DO_TEMPERO + 1 }, (_, n) => gif(C.temperar(n), `tempero${n}`)));
const frigir = [await gif(C.frigideira(false), "frig0"), await gif(C.frigideira(true), "frig1")];
const pratoBom = await gif(C.pratoPronto(false), "pratobom");
const pratoQueimado = await gif(C.pratoPronto(true), "pratoqueimado");

const capCesta = await placa("🧺", "SEPARE NA CESTA", "só o que a ficha pede: tem coisa para confundir");
const capPanela = await placa("🥄", "NA PANELA, NA ORDEM", "e mexa até a barra encher (nem uma a mais)");
const capFogo = await placa("🔥", "TIRE DO FOGO NO PONTO", "quando a panela brilhar, é a hora");
const capCortar = await placa("🔪", "CORTE NO NÚMERO CERTO", "um corte a mais estraga a etapa");
const capTemperar = await placa("🧂", "TEMPERE NA MEDIDA", "as pitadas da ficha, nem uma a mais");
const capFrigir = await placa("🍳", "VIRE E TIRE NA HORA", "a frigideira brilha duas vezes");
const capProva = await placa("⭐", "A MASCOTE PROVA", "Excelente: uma porção a mais na mochila");
const capQueimou = await placa("💨", "...E SE QUEIMAR?", "perde uma porção: treino é treino");
const capPratica = await placa("🧑‍🍳", "PRÁTICA NA COZINHA", "cada prato com capricho conta");
const cartaoPratica = await cartaoGrande("🧑‍🍳", "Nível de cozinheiro", [
  "Aprendiz ・ Ajudante ・ Cozinheiro(a)", "Chef da casa ・ Mestre-cuca", "Cada nível dá +1 s em cada etapa",
]);
const fimPlaca = await placa("🍳", "NA COZINHA DA SUA CASA", "escolha a receita e cozinhe com capricho", { tam: 44 });
const fimJp = await letreiro("♡ ごちそうさまでした ♡", 44, SUAVE, 2);

// ---------------- Linha do tempo ----------------

const DURACAO = 59;
const MESA = { cx: L / 2, cy: 600, escala: 1.45 };

/** Uma etapa da mesa: os passos (imagem ou GIF) trocam em `quando[i]`; entra e sai em fade. */
function etapa(t: number, a: number, b: number, passos: readonly Gif[], quando: readonly number[], repetir = true): Camada[] {
  if (t < a || t > b) return [];
  let k = 0;
  while (k + 1 < quando.length && quando[k + 1]! <= t) k++;
  const pe = saida(entre(t, a, a + 0.35)), ps = suave(entre(t, b - 0.3, b));
  const g = passos[Math.min(k, passos.length - 1)]!;
  const desde = k === 0 ? a : quando[k]!;
  return [{ img: quadroDoGif(g, t - desde, repetir), ...MESA, escala: MESA.escala * mix(0.96, 1, pe), opac: pe * (1 - ps), sombra: true, sombraId: "mesa" }];
}
/** n instantes igualmente espaçados entre a e b (o primeiro é a). */
const passos = (n: number, a: number, b: number) => Array.from({ length: n }, (_, i) => (i === 0 ? -Infinity : a + ((b - a) * i) / (n - 1)));

function cena(t: number): Camada[] {
  const c: (Camada | null)[] = [];
  const cima: (Camada | null)[] = [];

  // ---- Abertura (0 – 4.5) ----
  if (t < 4.6) {
    const sai = suave(entre(t, 3.9, 4.5));
    const pm = elastico(entre(t, 0.15, 0.85));
    c.push({ img: encantada, cx: L / 2, cy: 330 + Math.sin(t * 3) * 10 - sai * 40, escala: pm * (1 + sai * 0.1), opac: (t > 0.15 ? 1 : 0) * (1 - sai), sombra: true });
    const pl = saida(entre(t, 0.6, 1.2));
    c.push({ img: logo, cx: L / 2, cy: 640 + (1 - pl) * 50, opac: pl * (1 - sai), escala: 1 + sai * 0.08 });
    const psb = elastico(entre(t, 1.1, 1.7));
    c.push({ img: logoSub, cx: L / 2, cy: 800, escala: psb, opac: (t > 1.1 ? 1 : 0) * (1 - sai), sombra: true });
    const pj = saida(entre(t, 1.5, 2.0));
    c.push({ img: logoJp, cx: L / 2, cy: 910 + (1 - pj) * 30, opac: pj * (1 - sai) });
  }

  // ---- As receitas passando (4.5 – 9.5) ----
  if (t >= 4.5 && t < 9.6) {
    cima.push(topo(capReceitas, t, 4.6, 9.3));
    const pe = saida(entre(t, 4.5, 5.1)), ps = suave(entre(t, 9.0, 9.5));
    const metade = Math.ceil(fichas.length / 2);
    for (let i = 0; i < fichas.length; i++) {
      const linha = i < metade ? 0 : 1, j = i % metade;
      // A de cima anda para a esquerda e a de baixo para a direita.
      const anda = 240 * (t - 4.5);
      const cx = linha === 0 ? 330 + j * 600 - anda : L - 330 - j * 600 + anda;
      const cy = (linha === 0 ? 420 : 770) + (1 - pe) * 80 + ps * 40;
      c.push({ img: fichas[i]!, cx, cy, escala: 0.56, opac: pe * (1 - ps), sombra: true, sombraId: "ficha" });
    }
  }

  {
  const u = t - 5; // daqui em diante as cenas foram escritas 5 s antes (entrou o carrossel das receitas)
  // ---- A receita (4.5 – 10.5) ----
  if (u >= 4.5 && u < 10.6) {
    cima.push(topo(capReceita, u, 4.6, 10.2));
    const pe = saida(entre(u, 4.6, 5.3)), ps = suave(entre(u, 10.0, 10.5));
    c.push({ img: receita, cx: L / 2, cy: 545 + (1 - pe) * 60 - ps * 40, escala: 1.4 * mix(0.9, 1, elastico(entre(u, 4.6, 5.3))), opac: pe * (1 - ps), sombra: true });
    const pr = elastico(entre(u, 7.6, 8.1)), pc = elastico(entre(u, 7.9, 8.4));
    const pulo = Math.sin(Math.PI * entre(u, 9.0, 9.6)) * 0.12;
    c.push({ img: chipRapido, cx: 700, cy: 1005, escala: pr, opac: (u > 7.6 ? 1 : 0) * (1 - ps), sombra: true });
    c.push({ img: chipCapricho, cx: 1250, cy: 1005, escala: pc * (1 + pulo), opac: (u > 7.9 ? 1 : 0) * (1 - ps), sombra: true });
  }

  // ---- Curry: cesta, panela, fogo (10.5 – 23.3) ----
  cima.push(topo(capCesta, u, 10.5, 14.2), topo(capPanela, u, 14.3, 18.2), topo(capFogo, u, 18.3, 23.2));
  c.push(...etapa(u, 10.5, 14.3, cestas, passos(cestas.length, 11.1, 13.3)));
  c.push(...etapa(u, 14.3, 18.3, panelas, passos(panelas.length, 14.8, 17.6)));
  c.push(...etapa(u, 18.3, 23.3, [fogo], [18.4], false));

  // ---- Marmita: cortar, temperar, frigideira (23.3 – 37.8) ----
  cima.push(topo(capCortar, u, 23.3, 27.2), topo(capTemperar, u, 27.3, 30.9), topo(capFrigir, u, 31.0, 37.7));
  c.push(...etapa(u, 23.3, 27.3, cortes, passos(cortes.length, 23.9, 26.6)));
  c.push(...etapa(u, 27.3, 31.0, temperos, passos(temperos.length, 27.9, 30.2)));
  c.push(...etapa(u, 31.0, 37.8, frigir, [31.0, 34.3], false));

  // ---- A mascote prova (37.8 – 45) ----
  if (u >= 37.8 && u < 45.1) {
    cima.push(topo(capProva, u, 37.9, 41.3), topo(capQueimou, u, 41.4, 44.9));
    const bom = u < 41.4;
    const a = bom ? 37.8 : 41.4, b = bom ? 41.4 : 45.0;
    const pe = elastico(entre(u, a, a + 0.5)), ps = suave(entre(u, b - 0.3, b));
    const g = bom ? pratoBom : pratoQueimado;
    c.push({ img: quadroDoGif(g, u - a, true), cx: L / 2, cy: 600, escala: 1.5 * mix(0.85, 1, pe), opac: Math.min(1, entre(u, a, a + 0.2)) * (1 - ps), sombra: true, sombraId: "prato" });
  }

  // ---- Prática (45 – 49) ----
  if (u >= 45 && u < 49.1) {
    cima.push(topo(capPratica, u, 45.1, 48.8));
    const pe = elastico(entre(u, 45.1, 45.7)), ps = suave(entre(u, 48.6, 49.1));
    c.push({ img: cartaoPratica, cx: L / 2, cy: 590, escala: 1.3 * pe, opac: (u > 45.1 ? 1 : 0) * (1 - ps), sombra: true });
  }

  // ---- Encerramento (49 – 54) ----
  if (u >= 49) {
    const pm = elastico(entre(u, 49.1, 49.8));
    c.push({ img: encantada, cx: L / 2, cy: 300 + Math.sin(u * 3) * 10, escala: pm * 0.9, opac: u > 49.1 ? 1 : 0, sombra: true });
    const pl = saida(entre(u, 49.4, 50.0));
    c.push({ img: logo, cx: L / 2, cy: 590 + (1 - pl) * 50, opac: pl });
    const pp = elastico(entre(u, 49.9, 50.5));
    c.push({ img: fimPlaca, cx: L / 2, cy: 760, escala: pp, opac: u > 49.9 ? 1 : 0, sombra: true });
    const pj = saida(entre(u, 50.4, 51.0));
    c.push({ img: fimJp, cx: L / 2, cy: 880 + (1 - pj) * 30, opac: pj });
    const fade = entre(u, 52.6, 54);
    if (fade > 0) c.push({ img: branco, cx: L / 2, cy: 540, opac: fade });
  }

  }

  return [...c, ...cima].filter((x): x is Camada => x !== null);
}

await renderizar("cozinha", DURACAO, cena, "26-11 (telas e cozinha)");
