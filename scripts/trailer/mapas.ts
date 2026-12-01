// TRAILER 2 da atualização de 01/12/2026: CADA LUGAR TEM UM MAPA. O /mapa com quem fez RP ali, a hora de verdade (dia, pôr do
// sol e noite, as lâmpadas acendendo; no interior, só o lado de fora escurece), a volta pelas 8 regiões, andar com as setas,
// os objetos que quebram e a visão da luta, fechando com o aviso de que o combate vem depois (os objetos ainda não quebram no
// jogo: o mapa já sabe desenhar, as lutas chegam numa próxima fase). Tudo pelo `desenharMapa` de verdade.
//
//   npm run trailer:mapas                    -> dados/trailer/01-12 (trabalho e mapas)/mapas.mp4 (e -discord.mp4)
//   npm run trailer:mapas -- --previa 5,20   -> só os quadros desses segundos, em PNG

const M = await import("./mundo.ts");
const { U } = M;
const { L, elastico, entre, img, mix, saida, suave } = await import("./motor.ts");
type Camada = import("./motor.ts").Camada;
type Img = import("./motor.ts").Img;
const { SUAVE, cartaoGrande, letreiro, mascote: arteDaMascote, placa, renderizar, telaLisa, topo } = await import("./pecas.ts");
const { abertura, caber, encerramento, tela } = await import("./cenas.ts");
const { FICHAS, caminhoDaImagem } = await import("../../src/sistemas/ficha/dados.ts");
const { MAPAS, OBJETOS, casasDo, objetosDo } = await import("../../src/data/mapas.ts");
type MapaDoCanal = import("../../src/data/mapas.ts").MapaDoCanal;
const { CIDADES, ESCOLAS } = await import("../../src/data/cidades.ts");
const { CASA, desenharMapa } = await import("../../src/ui/mapa-imagem.ts");
const { COR } = await import("../../src/ui/container.ts");
const { pngDoEmoji } = await import("../../src/ui/icone.ts");

console.log("Desenhando os mapas...");

// ---------------- O mundo dos mapas ----------------

/** A região (cidade ou escola) de cada lugar, e a cor dela (a mesma do /mapa). */
const REGIAO = new Map<string, { nome: string; cor: number; emoji: string }>();
for (const r of [...CIDADES, ...ESCOLAS]) {
  const cor = typeof COR[r.chave as keyof typeof COR] === "number" ? (COR[r.chave as keyof typeof COR] as number) : 0x9ccfb8;
  for (const l of r.lugares) REGIAO.set(l.slug, { nome: r.nome, cor, emoji: r.emoji });
}
const mapa = (canal: string): MapaDoCanal => { const m = MAPAS[canal]; if (!m) throw new Error(`Sem mapa: ${canal}`); return m; };

const foto = (u: string) => caminhoDaImagem(FICHAS.pegar(u)?.aparencia);
type Token = { col: number; lin: number; nome: string; foto: string | null; cor: string };
const akemi = (col: number, lin: number): Token => ({ col, lin, nome: "Akemi Kurogane", foto: foto(U.akemi), cor: "#E58FB5" });
const rin = (col: number, lin: number): Token => ({ col, lin, nome: "Rin Hoshino", foto: foto(U.rin), cor: "#8FB8E5" });

const HORA = { dia: "12:00", tarde: "18:10", noite: "21:40" } as const;
type Periodo = keyof typeof HORA;
async function desenhar(canal: string, periodo: Periodo, o: { tokens?: Token[]; quebrados?: string[]; tatico?: boolean; id?: string } = {}): Promise<Img> {
  const m = mapa(canal);
  const r = REGIAO.get(m.canal) ?? { nome: "", cor: 0x9ccfb8, emoji: "🗺️" };
  const png = await desenharMapa({ mapa: m, cidade: r.nome, periodo, hora: HORA[periodo], corNumero: r.cor, tokens: o.tokens ?? [], quebrados: o.quebrados ?? [], tatico: !!o.tatico } as never);
  return img(png, o.id ?? `${canal}-${periodo}-${o.tatico ? "t" : "v"}-${(o.quebrados ?? []).length}`);
}

/** Casa pisável e livre (onde um token pode ficar). */
const livre = (m: MapaDoCanal) => new Set(casasDo(m).filter((c) => c.terreno === "livre" && !c.objeto).map((c) => `${c.col},${c.lin}`));
/** O caminho mais curto (8 direções, sem passar espremido entre duas paredes na diagonal). */
function caminho(m: MapaDoCanal, de: [number, number], ate: [number, number]): [number, number][] {
  const ok = livre(m);
  const chave = (c: number, l: number) => `${c},${l}`;
  const antes = new Map<string, string | null>([[chave(...de), null]]);
  const fila: [number, number][] = [de];
  while (fila.length) {
    const [c, l] = fila.shift()!;
    if (c === ate[0] && l === ate[1]) break;
    for (const [dc, dl] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const n = chave(c + dc, l + dl);
      if (!ok.has(n) || antes.has(n)) continue;
      if (dc && dl && !ok.has(chave(c + dc, l)) && !ok.has(chave(c, l + dl))) continue;
      antes.set(n, chave(c, l));
      fila.push([c + dc, l + dl]);
    }
  }
  const out: [number, number][] = [];
  for (let k: string | null | undefined = chave(...ate); k; k = antes.get(k)) out.unshift(k.split(",").map(Number) as [number, number]);
  return out[0]?.[0] === de[0] && out[0]?.[1] === de[1] ? out : [de];
}
/** A casa livre mais perto de (col, lin). */
function perto(m: MapaDoCanal, col: number, lin: number): [number, number] {
  const ok = [...livre(m)].map((k) => k.split(",").map(Number) as [number, number]);
  return ok.sort((a, b) => Math.hypot(a[0] - col, a[1] - lin) - Math.hypot(b[0] - col, b[1] - lin))[0]!;
}

// ---- O /mapa: o parque, de dia, a Akemi e a Rin ----
const PARQUE = "parque-das-cerejeiras";
const mp = mapa(PARQUE);
const [ak, rn] = [perto(mp, 6, 6), perto(mp, 8, 7)];
const tokensDoParque = [akemi(...ak), rin(...rn)];
const parque = {
  dia: await desenhar(PARQUE, "dia", { tokens: tokensDoParque }),
  tarde: await desenhar(PARQUE, "tarde", { tokens: tokensDoParque }),
  noite: await desenhar(PARQUE, "noite", { tokens: tokensDoParque }),
};

// ---- Por dentro: o konbini, de dia e de noite ----
const KONBINI = "konbini-24h";
const mk = mapa(KONBINI);
const tokensDoKonbini = [akemi(...perto(mk, 9, 7))];
const konbini = [await desenhar(KONBINI, "dia", { tokens: tokensDoKonbini }), await desenhar(KONBINI, "noite", { tokens: tokensDoKonbini })];

// ---- A volta pelas regiões (um lugar de cada, a hora alternando) ----
const VOLTA: [string, Periodo][] = [
  ["cruzamento-de-shibuya", "noite"], ["rua-de-dotonbori", "noite"], ["santuário-inari", "dia"], ["orla-minato-mirai", "tarde"],
  ["parque-odori", "dia"], ["pátio-escolar", "tarde"], ["gramado-central", "dia"], ["praia-de-hanazono", "tarde"],
  ["clube-neon-heart", "noite"], ["ruas-de-gion", "noite"],
];
const volta: { img: Img; chip: Img }[] = [];
for (const [canal, periodo] of VOLTA) {
  const m = mapa(canal), r = REGIAO.get(canal)!;
  volta.push({ img: await desenhar(canal, periodo), chip: await placa(m.emoji, `${m.nome} ・ ${r.nome}`, null, { tam: 34 }) });
}
const regioes = new Set([...REGIAO.values()].map((r) => r.nome)).size;

// ---- Andar: a Akemi pelo parque, casa por casa ----
const passos = caminho(mp, ak, perto(mp, 15, 6)).slice(0, 10);
const andar: Img[] = [];
for (const [n, [c, l]] of passos.entries()) andar.push(await desenhar(PARQUE, "dia", { tokens: [akemi(c, l), rin(...rn)], id: `andar-${n}` }));
const setas = await placa("🚶", "⬅️ ⬆️ ➡️ ⬇️ e as diagonais", "uma casa a cada clique", { tam: 34 });

// ---- Quebrar: a praia no pôr do sol, um objeto de cada vez ----
const PRAIA = "praia-de-hanazono";
const mpr = mapa(PRAIA);
const destrutiveis = objetosDo(mpr).filter((o) => (OBJETOS[o.chave] as { vida?: number }).vida)
  .sort((a, b) => a.casas[0]!.col - b.casas[0]!.col).filter((_, i, l) => l.length <= 7 || i % Math.ceil(l.length / 7) === 0).slice(0, 7);
const quebrando: { img: Img; onde: { col: number; lin: number } | null }[] = [{ img: await desenhar(PRAIA, "tarde"), onde: null }];
for (let n = 1; n <= destrutiveis.length; n++) {
  const o = destrutiveis[n - 1]!;
  const meio = { col: o.casas.reduce((s, c) => s + c.col, 0) / o.casas.length, lin: o.casas.reduce((s, c) => s + c.lin, 0) / o.casas.length };
  quebrando.push({ img: await desenhar(PRAIA, "tarde", { quebrados: destrutiveis.slice(0, n).map((x) => x.nome) }), onde: meio });
}
const tatico = await desenhar(PRAIA, "tarde", { quebrados: destrutiveis.map((x) => x.nome), tatico: true });
const estouro = await img(pngDoEmoji("💥", 150), "estouro");

// ---------------- Placas ----------------

const branco = await telaLisa();
const mascote = await arteDaMascote();
const logo = await letreiro("✿ MIDARA ✿", 150, "#C2407F", 8);
const total = Object.keys(MAPAS).length;
const logoSub = await placa("🗺️", "ATUALIZAÇÃO ・ CADA LUGAR TEM UM MAPA", `${total} lugares de RP, de dia e de noite`, { tam: 44 });
const logoJp = await letreiro("この場所の地図 ♡", 44, SUAVE, 2);
const cap = {
  mapa: await placa("🗺️", "/MAPA EM QUALQUER LUGAR DE RP", "o lugar onde você está, com quem fez RP ali há pouco"),
  hora: await placa("🌗", "A HORA DE VERDADE", "dia, pôr do sol e noite pela hora de Brasília"),
  luzes: await placa("💡", "AS LÂMPADAS ACENDEM", "postes, lanternas e vitrines iluminam a noite"),
  dentro: await placa("🏪", "POR DENTRO TAMBÉM", "à noite, só o lado de fora escurece"),
  volta: await placa("🏙️", `AS ${regioes} REGIÕES, LUGAR POR LUGAR`, "as cidades e as duas escolas, cada canal com o seu"),
  andar: await placa("🚶", "ANDE PELO MAPA", "as setas levam o seu personagem e os outros veem"),
  quebrar: await placa("💥", "OBJETOS QUE QUEBRAM", "barracas, guarda-sóis, cadeiras... cada um tem vida"),
  luta: await placa("⚔️", "A VISÃO DA LUTA", "o que bloqueia, a água, o terreno difícil e o entulho"),
};
const combate = await cartaoGrande("⚔️", "O combate vem aí", [
  "Os mapas já sabem o que bloqueia,", "o que protege e o que quebra.", "As lutas e os poderes chegam", "numa próxima atualização.",
]);
const fimPlaca = await placa("🗺️", "USE O /MAPA NO SEU PRÓXIMO RP", "e veja quem está por perto", { tam: 44 });
const fimJp = await letreiro("♡ あなたの物語を紡ごう ♡", 44, SUAVE, 2);

// ---------------- Linha do tempo ----------------

const DURACAO = 68;
/** Onde o mapa fica e de que tamanho (todos os mapas têm o mesmo tamanho). */
const AREA = { cx: L / 2, cy: 585, w: 1560, h: 830 };
const escalaDoMapa = caber(parque.dia, AREA.w, AREA.h);
/** Coordenada da grade dentro da imagem do mapa (a margem e o cabeçalho do `desenharMapa`). */
const GRADE = { x0: 72, y0: 176 };
const naTela = (i: Img, col: number, lin: number, cx = AREA.cx, cy = AREA.cy) => ({
  x: cx - (i.w * escalaDoMapa) / 2 + (GRADE.x0 + (col + 0.5) * CASA) * escalaDoMapa,
  y: cy - (i.h * escalaDoMapa) / 2 + (GRADE.y0 + (lin + 0.5) * CASA) * escalaDoMapa,
});

/** Mapas que se fundem um no outro devagar (a hora passando): troca a cada `passo`, fusão de `fusao` s. */
function fundidos(t: number, imgs: readonly Img[], a: number, passo: number, b: number, fusao = 0.9): Camada[] {
  if (t < a || t > b) return [];
  const pe = saida(entre(t, a, a + 0.5)), ps = suave(entre(t, b - 0.4, b));
  const k = Math.min(imgs.length - 1, Math.floor((t - a) / passo));
  const f = k + 1 < imgs.length ? entre(t, a + (k + 1) * passo - fusao, a + (k + 1) * passo) : 0;
  const base = { cx: AREA.cx - ps * 300, cy: AREA.cy + (1 - pe) * 80, escala: escalaDoMapa * mix(0.94, 1, elastico(entre(t, a, a + 0.5))) };
  const out: Camada[] = [{ ...base, img: imgs[k]!, opac: Math.min(1, entre(t, a, a + 0.25)) * (1 - ps), sombra: true, sombraId: "mapa" }];
  if (f > 0) out.push({ ...base, img: imgs[k + 1]!, opac: suave(f) * (1 - ps) });
  return out;
}

function quadroDoTrailer(t: number): Camada[] {
  const c: (Camada | null)[] = [];
  const cima: (Camada | null)[] = [];
  c.push(...abertura(t, { mascote, logo, sub: logoSub, jp: logoJp }));

  // O /mapa (4.6 – 9.5)
  cima.push(topo(cap.mapa, t, 4.6, 9.3));
  c.push(tela(t, parque.dia, 4.6, 9.5, AREA));

  // A hora passando no parque (9.5 – 18)
  cima.push(topo(cap.hora, t, 9.6, 13.6), topo(cap.luzes, t, 13.7, 17.8));
  c.push(...fundidos(t, [parque.dia, parque.tarde, parque.noite], 9.6, 2.9, 18.0, 1.2));

  // Por dentro: o konbini (18 – 22.5)
  cima.push(topo(cap.dentro, t, 18.1, 22.3));
  c.push(...fundidos(t, konbini, 18.1, 2.0, 22.5, 0.9));

  // A volta pelas regiões (22.5 – 35)
  cima.push(topo(cap.volta, t, 22.6, 34.8));
  const PASSO = 1.22, a0 = 22.6;
  if (t >= a0 && t < a0 + PASSO * volta.length + 0.4) {
    const k = Math.min(volta.length - 1, Math.floor((t - a0) / PASSO));
    const ini = a0 + k * PASSO, fim = a0 + PASSO * volta.length + 0.4;
    const ps = suave(entre(t, fim - 0.4, fim));
    const v = volta[k]!;
    c.push({ img: v.img, cx: AREA.cx - ps * 300, cy: AREA.cy - 20, escala: escalaDoMapa * 0.95 * mix(0.97, 1, saida(entre(t, ini, ini + 0.3))), opac: Math.min(1, entre(t, ini, ini + 0.18)) * (1 - ps), sombra: true, sombraId: "mapa-volta" });
    c.push({ img: v.chip, cx: L / 2, cy: 1035, escala: elastico(entre(t, ini, ini + 0.3)), opac: 1 - ps, sombra: true });
  }

  // Andar (35 – 42)
  cima.push(topo(cap.andar, t, 35.1, 41.8));
  if (t >= 35.1 && t <= 42.0) {
    const k = Math.min(andar.length - 1, Math.max(0, Math.floor((t - 35.9) / 0.55)));
    const pe = saida(entre(t, 35.1, 35.6)), ps = suave(entre(t, 41.6, 42.0));
    c.push({ img: andar[k]!, cx: AREA.cx - ps * 300, cy: AREA.cy - 20 + (1 - pe) * 80, escala: escalaDoMapa * 0.95, opac: Math.min(1, entre(t, 35.1, 35.35)) * (1 - ps), sombra: true, sombraId: "mapa" });
    c.push({ img: setas, cx: L / 2, cy: 1035, escala: elastico(entre(t, 35.4, 35.8)), opac: 1 - ps, sombra: true });
  }

  // Quebrar (42 – 52): um objeto a cada 1.15 s, com tremida e o estouro
  cima.push(topo(cap.quebrar, t, 42.1, 51.8));
  if (t >= 42.1 && t <= 52.0) {
    const PASSO_Q = 1.15, q0 = 43.0;
    const k = Math.min(quebrando.length - 1, Math.max(0, Math.floor((t - q0) / PASSO_Q) + 1));
    const desde = q0 + (k - 1) * PASSO_Q;
    const pe = saida(entre(t, 42.1, 42.6)), ps = suave(entre(t, 51.6, 52.0));
    const treme = k > 0 ? Math.max(0, 1 - (t - desde) / 0.35) : 0;
    const cx = AREA.cx + Math.sin(t * 90) * 14 * treme - ps * 300, cy = AREA.cy + Math.cos(t * 77) * 9 * treme + (1 - pe) * 80;
    const q = quebrando[k]!;
    c.push({ img: q.img, cx, cy, escala: escalaDoMapa, opac: Math.min(1, entre(t, 42.1, 42.35)) * (1 - ps), sombra: true, sombraId: "mapa" });
    if (q.onde && t - desde < 0.55) {
      const p = naTela(q.img, q.onde.col, q.onde.lin, cx, cy);
      const u = (t - desde) / 0.55;
      c.push({ img: estouro, cx: p.x, cy: p.y, escala: elastico(Math.min(1, u * 2.2)) * mix(1, 1.25, u), opac: 1 - suave(entre(u, 0.55, 1)) });
    }
  }

  // A visão da luta (52 – 57)
  cima.push(topo(cap.luta, t, 52.1, 56.8));
  if (t >= 52.1 && t <= 57.0) {
    const ps = suave(entre(t, 56.6, 57.0));
    const base = { cx: AREA.cx - ps * 300, cy: AREA.cy, escala: escalaDoMapa };
    c.push({ ...base, img: quebrando[quebrando.length - 1]!.img, opac: 1 - ps, sombra: true, sombraId: "mapa" });
    c.push({ ...base, img: tatico, opac: suave(entre(t, 52.4, 53.4)) * (1 - ps) });
  }

  // O combate vem aí (57 – 62)
  c.push(tela(t, combate, 57.1, 62.0, { h: 800, cy: 560 }));

  c.push(...encerramento(t, 62, { mascote, logo, fim: fimPlaca, jp: fimJp, branco }));
  return [...c, ...cima].filter((x): x is Camada => x !== null);
}

await renderizar("mapas", DURACAO, quadroDoTrailer, "01-12 (trabalho e mapas)");
