// TRAILER 1 da atualização de 01/12/2026: MÃOS À OBRA (os trabalhos e o lazer terminados). O crachá, o cliente que pede do
// jeito dele, o pedido que se monta na tela (bubble tea, café, bolo, ramen, buquê), estagiário × CEO, a volta pelos empregos,
// o lazer que virou emprego, a porta do clube, a noite (o drinque do Bartender Yoru e a batida do DJ) e a diversão em dupla.
// As cenas dos jogos saem dos PRÓPRIOS jogos (sortear + corpo, como na partida de verdade), com sementes fixas.
//
//   npm run trailer:trabalho                    -> dados/trailer/01-12 (trabalho e mapas)/trabalho.mp4 (e -discord.mp4)
//   npm run trailer:trabalho -- --previa 5,20   -> só os quadros desses segundos, em PNG

const M = await import("./mundo.ts");
const { U, COR } = M;
const { A, L, elastico, entre, img, mix, saida, suave } = await import("./motor.ts");
type Camada = import("./motor.ts").Camada;
type Img = import("./motor.ts").Img;
const { SUAVE, letreiro, mascote: arteDaMascote, placa, renderizar, telaLisa, topo } = await import("./pecas.ts");
const { abertura, caber, encerramento, sequencia, tela } = await import("./cenas.ts");
const { FICHAS, caminhoDaImagem } = await import("../../src/sistemas/ficha/dados.ts");
const { jogoDa, RESULTADOS } = await import("../../src/sistemas/minigames/motor.ts");
const { JOGOS } = await import("../../src/sistemas/minigames/jogos.ts");
const { JOGOS_DE_ATENDIMENTO, CAMPOS_DO_PEDIDO } = await import("../../src/sistemas/minigames/jogos-atendimento.ts");
const { JOGOS_DE_ENTRETENIMENTO } = await import("../../src/sistemas/minigames/jogos-entretenimento.ts");
await import("../../src/sistemas/minigames/jogos-lazer.ts");
const { EMPRESAS } = await import("../../src/data/empresas.ts");
const { XP_DA_DIVERSAO } = await import("../../src/sistemas/lazer.ts");
const { desenharCracha } = await import("../../src/ui/trabalho-imagem.ts");
const { desenharPlacar } = await import("../../src/ui/minigame-cenas.ts");

console.log("Desenhando os trabalhos...");

// ---------------- As cenas dos jogos de verdade ----------------

/** Sorte com semente (a mesma cena a cada render). */
const sorteDe = (semente: number) => { let s = semente; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const ctx = (escolhas: Record<string, string> = {}) => ({ rodada: 0, inicio: Date.now(), prazo: Date.now() + 60_000, escolhas });
/** A imagem que o jogo `id` mostra para os dados `d` (o anexo da tela da rodada). */
async function cena(id: string, d: unknown, escolhas: Record<string, string> = {}): Promise<Buffer> {
  const r = await jogoDa(id)!.corpo(d, ctx(escolhas));
  const a = (r.anexos ?? [])[0] as { attachment: unknown } | undefined;
  if (!a || !Buffer.isBuffer(a.attachment)) throw new Error(`O jogo ${id} não desenhou cena`);
  return a.attachment;
}
const sortear = (id: string, semente: number, dificuldade = 0) => jogoDa(id)!.sortear(sorteDe(semente), undefined, dificuldade);
const cenaDo = async (id: string, semente: number, dificuldade = 0) => img(await cena(id, sortear(id, semente, dificuldade)), `${id}-${semente}-${dificuldade}`);

/** O pedido se montando: a mesma rodada com 0, 1, 2... campos escolhidos (o que o cliente pediu). */
async function montando(id: string, semente: number): Promise<Img[]> {
  const jogo = jogoDa(id)!;
  const d = jogo.sortear(sorteDe(semente), undefined, 0) as { alvo: Record<string, string> };
  // O jogo do lazer é uma cópia (comDono) e não está no mapa dos campos: aí vale a ordem do próprio pedido.
  const chaves = (CAMPOS_DO_PEDIDO.get(jogo as never) ?? []).map((c) => c.chave);
  const out: Img[] = [];
  const escolhas: Record<string, string> = {};
  out.push(await img(await cena(id, d, { ...escolhas }), `${id}-m0`));
  for (const [n, chave] of (chaves.length ? chaves : Object.keys(d.alvo)).entries()) {
    escolhas[chave] = d.alvo[chave]!;
    out.push(await img(await cena(id, d, { ...escolhas }), `${id}-m${n + 1}`));
  }
  return out;
}

// ---- O crachá ----
const foto = (u: string) => caminhoDaImagem(FICHAS.pegar(u)?.aparencia);
const cracha = await img(await desenharCracha({
  nome: "Akemi Kurogane", foto: foto(U.akemi), emojiSemFoto: "👤", empresa: "Bubble Tea Momo", emojiDaEmpresa: "🧋", cargo: "Atendente",
  desde: "12 de novembro", turnos: 18, salario: 1320, hoje: "Pode bater o ponto", proximo: { nome: "Barista", turnos: 25 }, xpProfissional: 180,
  degrau: { n: 1, total: 5 }, cor: COR,
}), "cracha");

// ---- O cliente pede do jeito dele ----
const pedido = await cenaDo("bubble_tea", 11);

// ---- Montar vendo (as 5 lojas que montam o pedido) ----
const MONTAGENS: [string, number, string, string][] = [
  ["bubble_tea", 11, "🧋", "Bubble tea"], ["cafeteria", 23, "☕", "Cafeteria"], ["confeitaria", 31, "🍰", "Confeitaria"],
  ["ramen", 47, "🍜", "Ramen"], ["floricultura", 53, "💐", "Floricultura"],
];
const montagens: { quadros: Img[]; chip: Img }[] = [];
for (const [id, s, emoji, nome] of MONTAGENS) montagens.push({ quadros: await montando(id, s), chip: await placa(emoji, nome, null, { tam: 34 }) });

// ---- Estagiário × CEO (o mesmo emprego, dificuldade 0 e 2) ----
const estagiario = await cenaDo("cafeteria", 77, 0);
const ceo = await cenaDo("cafeteria", 77, 2);
const chipEstagiario = await placa("🌱", "Primeiro cargo", "o cliente diz quase tudo", { tam: 30 });
const chipCeo = await placa("🔥", "Topo da carreira", "o cliente complica e o tempo encurta", { tam: 30 });

// ---- A volta pelos empregos ----
const EMPREGOS: [string, number][] = [
  ["hangar", 5], ["lavanderia", 9], ["casa_de_cha", 14], ["konbini", 3], ["hospital", 8], ["delegacia", 6],
  ["estacao", 12], ["banco", 21], ["salao", 2], ["sushi", 4], ["farmacia", 17], ["boutique", 19], ["pet_shop", 7], ["jornal", 10],
];
const empregos: Img[] = [];
for (const [id, s] of EMPREGOS) empregos.push(await cenaDo(id, s));
const comJogo = EMPRESAS.filter((e) => jogoDa(e.id)).length;

// ---- O lazer virou emprego ----
const LAZER: [string, number][] = [["onsen", 3], ["aquario", 5], ["boliche", 8], ["yumeland", 13], ["cinema", 2], ["karaoke", 6]];
const lazerEmprego: Img[] = [];
for (const [id, s] of LAZER) lazerEmprego.push(await cenaDo(id, s));

// ---- A porta do clube (duas pessoas: uma barra, outra entra) ----
const porta = [await cenaDo("clube", 11), await cenaDo("clube", 29, 1)];

// ---- A noite: o drinque se montando e a batida ----
const drinque = await montando("tokyo_bar-midnight-rose:drinque", 11);
const idBatida = "tokyo_clube-neon-heart:batida";
const dBatida = sortear(idBatida, 5) as { combo: number[] };
const batida = [
  await img(await cena(idBatida, { ...dBatida, vendo: true, feitos: 0 }), "batida-ve"),
  await img(await cena(idBatida, { ...dBatida, vendo: false, feitos: 3 }), "batida-vez"),
];

// ---- A diversão em dupla ----
const DIVERSAO: [string, number][] = [["tokyo_karaokê-utahime", 4], ["osaka_boliche-strike", 9], ["osaka_parque-yumeland", 3], ["sapporo_pista-de-patinação", 6]];
const diversao: Img[] = [];
for (const [id, s] of DIVERSAO) diversao.push(await cenaDo(id, s));
const exc = RESULTADOS.excelente;
const placarDupla = await img(await desenharPlacar({
  jogo: "Siga a letra", emoji: "🎤", nota: exc.nome, emojiDaNota: exc.emoji, rodadas: [true, true, true],
  premio: `+${XP_DA_DIVERSAO.excelente * 2} XP`, sub: "para cada um: em dupla vale o dobro", dupla: ["Akemi", "Rin"], cenario: "karaoke",
}), "placar-dupla");

// ---------------- Placas ----------------

const branco = await telaLisa();
const mascote = await arteDaMascote();
const logo = await letreiro("✿ MIDARA ✿", 150, "#C2407F", 8);
const logoSub = await placa("💼", "ATUALIZAÇÃO ・ MÃOS À OBRA", "os trabalhos e o lazer, prontos", { tam: 44 });
const logoJp = await letreiro("働いて、遊ぼう ♡", 44, SUAVE, 2);
const cap = {
  cracha: await placa("🪪", "O SEU CRACHÁ", "bata o ponto: o minigame decide o bônus do salário"),
  pedido: await placa("🧋", "O CLIENTE PEDE DO JEITO DELE", "leia as notas do cardápio: nunca é só copiar"),
  montar: await placa("🎨", "O PEDIDO SE MONTA NA TELA", "cada escolha muda o copo, a xícara, o bolo, a tigela e o buquê"),
  ceo: await placa("🔥", "O CEO NÃO JOGA O MESMO QUE O ESTAGIÁRIO", "quanto mais alto o cargo, mais difícil o pedido"),
  empregos: await placa("🏙️", `${comJogo} EMPRESAS, CADA UMA COM O SEU JOGO`, "do hangar à lavanderia, todos com cenário e clientes"),
  lazer: await placa("🎟️", "O LAZER VIROU EMPREGO", "onsen, aquário, boliche, parque, cinema: atenda do outro lado"),
  porta: await placa("🪩", "A PORTA DO CLUBE", "idade, roupa e lista VIP: entra, VIP ou barra?"),
  drinque: await placa("🍸", "O SEU DRINQUE", "o Bartender Yoru dita pelo gosto e o copo se monta"),
  batida: await placa("🎶", "SIGA A BATIDA", "decore os passos do DJ e repita na pista"),
  diversao: await placa("🎤", "E NA FOLGA, DIVERSÃO", "karaokê, boliche, tiro ao alvo e patinação"),
  dupla: await placa("👫", "EM DUPLA", "os dois jogam no canal e o XP dobra para os dois"),
};
const fimPlaca = await placa("💼", "ABRA O MIJOBS E BATA O PONTO", "e depois do turno, divirta-se", { tam: 44 });
const fimJp = await letreiro("♡ あなたの物語を紡ごう ♡", 44, SUAVE, 2);

// ---------------- Linha do tempo ----------------

const DURACAO = 80;
/** A primeira peça entra `ESPERA` s depois da tela (o copo vazio aparece antes); a última fica pelo menos 1 s parada. */
const ESPERA = 0.7;
const passoDaPeca = (n: number, dur: number) => Math.min(0.7, (dur - ESPERA - 1.1) / Math.max(1, n - 1));

/** Um pedido se montando: os quadros trocam no lugar (sem fade: a peça muda como no Discord), com um pulinho na troca. */
function montagem(t: number, m: { quadros: Img[]; chip: Img }, a: number, b: number, o: { cx?: number; cy?: number; w?: number; h?: number } = {}): Camada[] {
  if (t < a || t > b) return [];
  const passo = passoDaPeca(m.quadros.length - 1, b - a);
  const k = Math.min(m.quadros.length - 1, Math.floor(Math.max(0, t - a - ESPERA) / passo) + (t - a >= ESPERA ? 1 : 0));
  const q = m.quadros[k]!;
  const pe = saida(entre(t, a, a + 0.35)), ps = suave(entre(t, b - 0.3, b));
  const troca = k > 0 ? 1 - entre(t, a + ESPERA + (k - 1) * passo, a + ESPERA + (k - 1) * passo + 0.18) : 0;
  const esc = caber(q, o.w ?? 1560, o.h ?? 820) * mix(0.95, 1, pe) * (1 + troca * 0.012);
  return [
    { img: q, cx: (o.cx ?? L / 2) - ps * 300, cy: o.cy ?? 575, escala: esc, opac: Math.min(1, entre(t, a, a + 0.2)) * (1 - ps), sombra: true, sombraId: `mont-${m.quadros[0]!.id}` },
    { img: m.chip, cx: o.cx ?? L / 2, cy: 1030, escala: elastico(entre(t, a, a + 0.35)), opac: 1 - ps, sombra: true },
  ];
}

/** Duas telas lado a lado (estagiário × CEO), cada uma com a plaquinha embaixo. */
function ladoALado(t: number, e: Img, d: Img, ce: Img, cd: Img, a: number, b: number): Camada[] {
  if (t < a || t > b) return [];
  const ps = suave(entre(t, b - 0.4, b));
  const out: Camada[] = [];
  for (const [i, im, chip, at] of [[0, e, ce, a], [1, d, cd, a + 0.6]] as const) {
    const pe = elastico(entre(t, at, at + 0.5));
    const cx = (i === 0 ? L / 2 - 470 : L / 2 + 470) - ps * 300;
    out.push({ img: im, cx, cy: 560, escala: caber(im, 900, 620) * mix(0.9, 1, pe), opac: Math.min(1, entre(t, at, at + 0.25)) * (1 - ps), sombra: true });
    out.push({ img: chip, cx, cy: 940, escala: pe, opac: (t > at ? 1 : 0) * (1 - ps), sombra: true });
  }
  return out;
}

function quadroDoTrailer(t: number): Camada[] {
  const c: (Camada | null)[] = [];
  const cima: (Camada | null)[] = [];
  c.push(...abertura(t, { mascote, logo, sub: logoSub, jp: logoJp }));

  // O crachá (4.6 – 9)
  cima.push(topo(cap.cracha, t, 4.6, 8.8));
  c.push(tela(t, cracha, 4.6, 9.0, { h: 800 }));

  // O cliente pede (9 – 14)
  cima.push(topo(cap.pedido, t, 9.1, 13.8));
  c.push(tela(t, pedido, 9.1, 14.0, { h: 820 }));

  // Montar vendo (14 – 30): 5 pedidos, ~3.2 s cada
  cima.push(topo(cap.montar, t, 14.1, 29.8));
  const PASSO = 3.15;
  for (const [n, m] of montagens.entries()) c.push(...montagem(t, m, 14.1 + n * PASSO, 14.1 + (n + 1) * PASSO));

  // Estagiário × CEO (30 – 36)
  cima.push(topo(cap.ceo, t, 30.0, 35.8));
  c.push(...ladoALado(t, estagiario, ceo, chipEstagiario, chipCeo, 30.0, 36.0));

  // A volta pelos empregos (36 – 46): troca rápida
  cima.push(topo(cap.empregos, t, 36.1, 45.8));
  c.push(...sequencia(t, empregos, 36.1, 0.7, 46.0, { h: 820 }));

  // O lazer virou emprego (46 – 52.5)
  cima.push(topo(cap.lazer, t, 46.1, 52.3));
  c.push(...sequencia(t, lazerEmprego, 46.1, 1.05, 52.5, { h: 820 }));

  // A porta do clube (52.5 – 57)
  cima.push(topo(cap.porta, t, 52.6, 56.8));
  c.push(...sequencia(t, porta, 52.6, 2.2, 57.0, { h: 820 }));

  // A noite: o drinque e a batida (57 – 66)
  cima.push(topo(cap.drinque, t, 57.1, 61.8), topo(cap.batida, t, 61.9, 65.8));
  c.push(...montagem(t, { quadros: drinque, chip: montagens[0]!.chip }, 57.1, 62.0).slice(0, 1));
  c.push(...sequencia(t, batida, 62.0, 1.95, 66.0, { h: 820 }));

  // Diversão e a dupla (66 – 74)
  cima.push(topo(cap.diversao, t, 66.1, 70.3), topo(cap.dupla, t, 70.4, 73.8));
  c.push(...sequencia(t, diversao, 66.1, 1.05, 70.4, { h: 820 }));
  c.push(tela(t, placarDupla, 70.4, 74.0, { w: 1560, h: 600, cy: 580 }));

  c.push(...encerramento(t, 74, { mascote, logo, fim: fimPlaca, jp: fimJp, branco }));
  void A;
  return [...c, ...cima].filter((x): x is Camada => x !== null);
}

void JOGOS; void JOGOS_DE_ATENDIMENTO; void JOGOS_DE_ENTRETENIMENTO;
await renderizar("trabalho", DURACAO, quadroDoTrailer, "01-12 (trabalho e mapas)");
