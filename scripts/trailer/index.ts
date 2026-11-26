// TRAILER da atualização das telas (pedido do dono, 26/11/2026): vídeo Full HD deitado, ~1 min, com a música
// Apple Cider (CC0, assets/trailer/musica.ogg). Mostra as telas de verdade (perfil, celular nos 4 tiers, apps,
// mochila nas 4 bolsas, patrimônio da rua à mansão) e a cor de cargo mudando o perfil e o celular.
//
//   npm run trailer                      -> dados/trailer/trailer.mp4 (master) e trailer-discord.mp4 (até 10 MB)
//   npm run trailer -- --previa 5,20,33  -> só os quadros desses segundos, em PNG (para conferir o layout)
//
// Banco em memória: nada aqui lê nem grava o dados/midara.db.

process.env.MIDARA_BANCO = ":memory:";

import { mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const { A, L, FPS, abrirFfmpeg, elastico, entre, img, mix, quadro, saida, suave, versaoLeve } = await import("./motor.ts");
type Camada = import("./motor.ts").Camada;
type Img = import("./motor.ts").Img;
const T = await import("./telas.ts");
const { texto, tom, sakura, brilho, caber } = await import("../../src/ui/banner.ts");
const { pngDoEmoji } = await import("../../src/ui/icone.ts");

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PASTA = path.join(RAIZ, "dados", "trailer");
const MUSICA = path.join(RAIZ, "assets", "trailer", "musica.ogg");
mkdirSync(PASTA, { recursive: true });

const ROSA = "#F06AA8";
const ESCURO = "#7A2450";
const SUAVE = "#B0487D";

// ---------------- Peças desenhadas ----------------

/** Texto com contorno branco borrado (para ler sobre o fundo). */
async function letreiro(s: string, tam: number, cor: string, esp = 0): Promise<Img> {
  const t = await texto(s, tam, cor, esp);
  const branco = await texto(s, tam, "#FFFFFF", esp);
  const pad = 24;
  const halo = await sharp(branco.input).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).blur(7).png().toBuffer();
  const halo2 = await sharp(halo).linear([1, 1, 1, 3], [0, 0, 0, 0]).png().toBuffer();
  return img(sharp(halo2).composite([{ input: t.input, left: pad, top: pad }]).png().toBuffer());
}

/** Placa branca com ícone, título e uma linha embaixo (legenda do topo e cartões). */
async function placa(emoji: string | null, titulo: string, sub: string | null, o: { tam?: number; largura?: number; cor?: string } = {}): Promise<Img> {
  const tam = o.tam ?? 46;
  const cor = o.cor ?? ROSA;
  const tt = await texto(titulo, tam, tom(cor, -0.6), 2);
  const ts = sub ? await texto(sub, Math.round(tam * 0.58), tom(cor, -0.35)) : null;
  const ic = emoji ? await pngDoEmoji(emoji, Math.round(tam * 1.45)).catch(() => null) : null;
  const lado = ic ? Math.round(tam * 1.45) : 0;
  const padX = Math.round(tam * 0.7), padY = Math.round(tam * 0.42);
  const textoL = Math.max(tt.w, ts?.w ?? 0);
  const w = Math.max(o.largura ?? 0, padX * 2 + (ic ? lado + Math.round(tam * 0.45) : 0) + textoL);
  const h = padY * 2 + Math.max(lado, tt.h + (ts ? ts.h + 2 : 0));
  const svg = `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="${Math.min(h / 2, 40)}" fill="#FFFFFF" opacity="0.96"/>
    <rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="${Math.min(h / 2, 40) - 6}" fill="none" stroke="${cor}" stroke-width="3" stroke-dasharray="10 7"/></svg>`;
  const x = padX + (ic ? lado + Math.round(tam * 0.45) : 0);
  const yt = Math.round((h - (tt.h + (ts ? ts.h + 2 : 0))) / 2);
  const camadas: sharp.OverlayOptions[] = [{ input: tt.input, left: x, top: yt }];
  if (ts) camadas.push({ input: ts.input, left: x, top: yt + tt.h + 2 });
  if (ic) camadas.push({ input: ic, left: padX, top: Math.round((h - lado) / 2) });
  return img(sharp(Buffer.from(svg)).composite(camadas).png().toBuffer());
}

/** Cartão grande (apps): ícone em cima, nome, e linhas de explicação. */
async function cartaoGrande(emoji: string, nome: string, linhas: string[]): Promise<Img> {
  const w = 760;
  const ic = await pngDoEmoji(emoji, 150);
  const tn = await caber(nome, 64, w - 80, ESCURO, 1);
  const tl = await Promise.all(linhas.map((l) => caber(l, 32, w - 90, SUAVE)));
  const h = 60 + 150 + 20 + tn.h + 26 + tl.reduce((s, x) => s + x.h + 12, 0) + 40;
  const svg = `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="44" fill="#FFFFFF" opacity="0.95"/>
    <rect x="12" y="12" width="${w - 24}" height="${h - 24}" rx="36" fill="none" stroke="${ROSA}" stroke-width="3.5" stroke-dasharray="11 8"/>
    ${sakura(w - 60, 64, 26, 15, tom(ROSA, 0.4), "#FFFFFF")}${brilho(w - 110, 110, 10, ROSA)}</svg>`;
  const camadas: sharp.OverlayOptions[] = [{ input: ic, left: 50, top: 50 }, { input: tn.input, left: 54, top: 60 + 150 + 20 }];
  let y = 60 + 150 + 20 + tn.h + 26;
  for (const l of tl) { camadas.push({ input: l.input, left: 56, top: y }); y += l.h + 12; }
  return img(sharp(Buffer.from(svg)).composite(camadas).png().toBuffer());
}

/** Fundo: degradê rosa, poá, renda em cima e embaixo. */
async function fundoRaw(): Promise<Buffer> {
  const renda = (y: number) => Array.from({ length: 50 }, (_, i) => `<circle cx="${i * 40}" cy="${y}" r="20" fill="#FFFFFF" opacity="0.9"/><circle cx="${i * 40}" cy="${y + (y ? -6 : 6)}" r="5" fill="${tom(ROSA, 0.55)}"/>`).join("");
  const svg = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg"><defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tom(ROSA, 0.84)}"/><stop offset="0.5" stop-color="${tom(ROSA, 0.93)}"/><stop offset="1" stop-color="${tom(ROSA, 0.78)}"/></linearGradient>
    <pattern id="po" width="44" height="44" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="3.4" fill="#FFFFFF" opacity="0.6"/><circle cx="30" cy="30" r="3.4" fill="#FFFFFF" opacity="0.6"/></pattern></defs>
    <rect width="${L}" height="${A}" fill="url(#g)"/><rect width="${L}" height="${A}" fill="url(#po)"/>${renda(0)}${renda(A)}</svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
}

// ---------------- Pétalas ----------------

interface Petala { x: number; y: number; vel: number; balanco: number; fase: number; giro: number; vgiro: number; img: Img }
async function petalas(n: number): Promise<Petala[]> {
  let semente = 7;
  const r = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
  const lista: Petala[] = [];
  for (let i = 0; i < n; i++) {
    const tam = 12 + r() * 20;
    const cor = [tom(ROSA, 0.45), tom(ROSA, 0.6), "#FFFFFF", tom(ROSA, 0.3)][i % 4]!;
    const lado = Math.ceil(tam * 2.4);
    const svg = `<svg width="${lado}" height="${lado}" xmlns="http://www.w3.org/2000/svg">${i % 5 === 4 ? brilho(lado / 2, lado / 2, tam * 0.8, "#FFFFFF") : sakura(lado / 2, lado / 2, tam, 0, cor, "#FFFFFF", 0.9)}</svg>`;
    lista.push({ x: r() * L, y: r() * (A + 200), vel: 45 + r() * 70, balanco: 20 + r() * 50, fase: r() * 6.28, giro: r() * 360, vgiro: (r() - 0.5) * 120, img: await img(Buffer.from(svg), `petala${i}`) });
  }
  return lista;
}
const camadasDasPetalas = (ps: Petala[], t: number): Camada[] => ps.map((p) => ({
  img: p.img,
  cx: p.x + Math.sin(t * 0.9 + p.fase) * p.balanco,
  cy: ((p.y + p.vel * t) % (A + 200)) - 100,
  giro: Math.round((p.giro + p.vgiro * t) / 15) * 15,
  opac: 0.85,
}));

// ---------------- Preparação ----------------

console.log("Desenhando as telas...");
const fundo = await fundoRaw();
const ps = await petalas(18);
const branco = await img(sharp({ create: { width: L, height: A, channels: 4, background: "#FFF6FA" } }).png().toBuffer(), "branco");

const mascote = await img(sharp(path.join(RAIZ, "assets/emojis/rp_mascote.png")).resize(380, 380, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(), "mascote");
const logo = await letreiro("✿ MIDARA ✿", 150, "#C2407F", 8);
const logoSub = await placa("✨", "ATUALIZAÇÃO ・ TELAS NOVAS", "perfil, celular, mochila e patrimônio de cara nova", { tam: 44 });
const logoJp = await letreiro("新しい画面が来たよ ♡", 40, SUAVE, 2);

// Perfil nas cores de cargo.
const cores = T.CORES_DO_TRAILER;
const perfis = await Promise.all(cores.map((c, i) => img(T.perfil(c.hex), `perfil${i}`)));
const chipsDeCor = await Promise.all(cores.map((c) => placa(c.emoji, c.nome, null, { tam: 34, cor: `#${c.hex.toString(16).padStart(6, "0")}` })));
const capPerfil1 = await placa("📔", "PERFIL NOVO", "o /perfil virou um diário do personagem");
const capPerfil2 = await placa("🎨", "A COR É A DO SEU CARGO", "troque o cargo de cor e o perfil acompanha");

// Celulares nos 4 tiers.
const tiers = await Promise.all(([1, 2, 3, 4] as const).map((t) => img(T.telaInicial(t, T.ROSA), `tier${t}`)));
const rotulosTier = await Promise.all(T.NOMES_DOS_TIERS.map((n, i) => placa(null, `${["I", "II", "III", "IV"][i]} ・ ${n.replace("Celular ", "")}`, null, { tam: 30 })));
const capTiers1 = await placa("📱", "4 CELULARES", "quanto melhor o celular, mais apps abrem");
const capTiers2 = await placa("📳", "TOP DE LINHA", "tudo liberado e o corpo na tela inicial");

// Apps.
const telas = {
  mibank: await img(T.mibank(T.ROSA), "mibank"),
  gram: await img(T.gram(T.ROSA), "gram"),
  mapa: await img(T.mapa(T.ROSA), "mapa"),
  tokyo: await img(T.mapaDeTokyo(T.ROSA), "tokyo"),
};
const chats = await Promise.all(Array.from({ length: T.MENSAGENS_DO_CHAT }, (_, i) => img(T.chat(T.ROSA, i + 1), `chat${i}`)));
const capApps = await placa("✦", "O MIDARAHUB", "os apps do celular, todos em imagem");
const capTokyo = await placa("🗺️", "O MAPA DE CADA CIDADE", "um pino por lugar: lojas, empresas e RP");
const capChat = await placa("💬", "MIDARACHAT", "✓✓ visualizada e conversa que se atualiza sozinha");
const cartoesApps = {
  mibank: await cartaoGrande("💳", "MiBank", ["Saldo, carteira e investimentos", "Transferência pela sua chave", "Extrato e ranking da cidade"]),
  gram: await cartaoGrande("📷", "MidaraGram", ["Poste fotos com legenda", "Curta, comente e siga", "Cada post vai para o canal"]),
  mapa: await cartaoGrande("🗺️", "MidaraMap", ["O Japão inteiro ilustrado", "Guia de cada cidade", "Onde você está agora"]),
};

// Celular em cada cor.
const celCores = await Promise.all(cores.map((c, i) => img(T.telaInicial(4, c.hex), `celcor${i}`)));
const chipsPequenos = await Promise.all(cores.map((c) => placa(c.emoji, c.nome, null, { tam: 24, cor: `#${c.hex.toString(16).padStart(6, "0")}` })));
const capCores = await placa("🎨", "SUA COR, SEU CELULAR", "a tela inicial também pega a cor do cargo");

// Mochilas (cada uma com os itens entrando).
console.log("Desenhando as mochilas...");
const mochilas: Img[][] = [];
const placasMochila: Img[] = [];
for (let k = 0; k < T.QUANTAS_MOCHILAS; k++) {
  const { total, espaco } = T.mochila(k, T.ROSA, 0);
  const quadros: Img[] = [];
  for (let n = 0; n <= total; n++) quadros.push(await img(T.mochila(k, T.ROSA, n).png, `moch${k}-${n}`));
  mochilas.push(quadros);
  placasMochila.push(await cartaoGrande(["🎒", "👜", "👝", "🧳"][k]!, ["Sem bolsa", "Bolsa", "Mochila escolar", "Mala de viagem"][k]!, [
    `Espaço: ${espaco} unidades`,
    ["10 + 2 por ponto de Corpo", "+4 de espaço", "+8 de espaço", "+12 de espaço"][k]!,
    ["Bolsos de tecido na sua cor", "Couro bege matelassê", "Lona azul com fivelas", "Casco verde com adesivos"][k]!,
  ]));
}
const capMochila = await placa("🎒", "MOCHILA", "a maior bolsa vira o fundo e aumenta o espaço");

// Patrimônio.
console.log("Desenhando os patrimônios...");
const vitrines = await Promise.all(Array.from({ length: T.QUANTOS_PATRIMONIOS }, (_, k) => img(T.patrimonio(k, T.ROSA), `patri${k}`)));
const placasPatri = await Promise.all([
  cartaoGrande("🌙", "Começando", ["Sem casa: a rua ao anoitecer", "Total estimado M¥ 3.400"]),
  cartaoGrande("🏢", "Apartamento", ["Papel de parede listrado", "Total estimado M¥ 48.600"]),
  cartaoGrande("🏡", "Casa", ["O jardim com sol e nuvem", "Total estimado M¥ 312.000"]),
  cartaoGrande("🏰", "Mansão", ["Salão vinho com dourado", "Total estimado M¥ 4.870.000"]),
]);
const capPatri = await placa("💎", "PATRIMÔNIO", "o fundo é a melhor casa onde você mora");

const fimPlaca = await placa("📲", "ABRA O /perfil E O /celular", "e veja as telas novas do seu personagem", { tam: 44 });
const fimJp = await letreiro("♡ あなたの物語を紡ごう ♡", 44, SUAVE, 2);

// ---------------- Linha do tempo ----------------

const DURACAO = 63;
const TOPO = 100;

/** Legenda do topo visível entre a e b (entra descendo, sai subindo). */
function topo(c: Img, t: number, a: number, b: number): Camada | null {
  if (t < a || t > b) return null;
  const pe = entre(t, a, a + 0.45), ps = entre(t, b - 0.4, b);
  return { img: c, cx: L / 2, cy: TOPO - (1 - saida(pe)) * 40 - suave(ps) * 30, opac: pe * (1 - ps), sombra: true };
}

/** Estágios em sequência (mochila, patrimônio): o novo entra pela direita, o velho some no lugar. */
function estagios(t: number, inicio: number, passo: number, n: number, fim: number, cx: number, cy: number, imgDe: (k: number, dentro: number) => Img, escalaDe: (i: Img) => number): Camada[] {
  const out: Camada[] = [];
  for (let k = 0; k < n; k++) {
    const s = inicio + k * passo;
    const prox = k + 1 < n ? inicio + (k + 1) * passo : fim;
    if (t < s || t > prox + 0.45) continue;
    const pe = saida(entre(t, s, s + 0.5));
    const px = suave(entre(t, prox, prox + 0.45));
    const i = imgDe(k, t - s);
    out.push({ img: i, cx: mix(L + 600, cx, pe) - px * 80, cy, escala: escalaDe(i) * (1 - px * 0.08), opac: 1 - px, sombra: true });
  }
  return out;
}

function cena(t: number): Camada[] {
  const c: (Camada | null)[] = [];
  /** Legendas do topo: vão por cima de tudo. */
  const cima: (Camada | null)[] = [];

  // ---- Abertura (0 – 4.5) ----
  if (t < 4.6) {
    const sai = suave(entre(t, 3.9, 4.5));
    const pm = elastico(entre(t, 0.15, 0.85));
    c.push({ img: mascote, cx: L / 2, cy: 330 + Math.sin(t * 3) * 10 - sai * 40, escala: pm * (1 + sai * 0.1), opac: (t > 0.15 ? 1 : 0) * (1 - sai), sombra: true });
    const pl = saida(entre(t, 0.6, 1.2));
    c.push({ img: logo, cx: L / 2, cy: 640 + (1 - pl) * 50, opac: pl * (1 - sai), escala: 1 + sai * 0.08 });
    const psb = elastico(entre(t, 1.1, 1.7));
    c.push({ img: logoSub, cx: L / 2, cy: 800, escala: psb, opac: (t > 1.1 ? 1 : 0) * (1 - sai), sombra: true });
    const pj = saida(entre(t, 1.5, 2.0));
    c.push({ img: logoJp, cx: L / 2, cy: 910 + (1 - pj) * 30, opac: pj * (1 - sai) });
  }

  // ---- Perfil (4.5 – 13) ----
  if (t >= 4.5 && t < 13.1) {
    cima.push(topo(capPerfil1, t, 4.6, 7.1), topo(capPerfil2, t, 7.1, 12.7));
    const pe = saida(entre(t, 4.6, 5.4));
    const ps = suave(entre(t, 12.4, 13));
    const seg = t < 7.3 ? -1 : Math.min(5, Math.floor((t - 7.3) / 0.9));
    const atual = seg < 0 ? 0 : (seg + 1) % 6;
    const anterior = seg <= 0 ? 0 : seg % 6;
    const fr = seg < 0 ? 1 : saida(entre(t, 7.3 + seg * 0.9, 7.3 + seg * 0.9 + 0.3));
    const base = { cx: L / 2 - ps * 1500, cy: 580 + (1 - pe) * 60, escala: 1.2 * mix(0.88, 1, elastico(entre(t, 4.6, 5.4))), opac: pe };
    if (fr < 1) c.push({ ...base, img: perfis[anterior]!, sombra: true });
    c.push({ ...base, img: perfis[atual]!, opac: pe * fr, sombra: fr >= 1 });
    if (t >= 7.1) {
      const pc = elastico(entre(t, 7.3 + Math.max(0, seg) * 0.9, 7.3 + Math.max(0, seg) * 0.9 + 0.35));
      c.push({ img: chipsDeCor[atual]!, cx: L / 2 - ps * 1500, cy: 1030, escala: pc, opac: 1 - ps, sombra: true });
    }
  }

  // ---- Celulares nos 4 tiers (13 – 22) ----
  if (t >= 13 && t < 22.05) {
    cima.push(topo(capTiers1, t, 13.1, 18.5), topo(capTiers2, t, 18.6, 21.7));
    const xs = [330, 750, 1170, 1590];
    const foco = suave(entre(t, 18.4, 19.4));
    const paraEsq = suave(entre(t, 21.3, 22));
    for (let k = 0; k < 4; k++) {
      const pk = entre(t, 13.3 + k * 0.3, 13.95 + k * 0.3);
      if (pk <= 0) continue;
      const pulo = Math.sin(Math.PI * entre(t, 15.8 + k * 0.55, 16.3 + k * 0.55)) * 0.06;
      if (k < 3) {
        c.push({ img: tiers[k]!, cx: xs[k]!, cy: 575 + (1 - elastico(pk)) * 650 + foco * 300, escala: 0.66 * (1 + pulo), opac: 1 - foco, sombra: true });
      } else {
        c.push({ img: tiers[k]!, cx: mix(mix(xs[k]!, 960, foco), 520, paraEsq), cy: mix(575 + (1 - elastico(pk)) * 650, 605, foco), escala: mix(0.66 * (1 + pulo), 0.74, foco), sombra: true });
      }
      const pr = elastico(entre(t, 13.6 + k * 0.3, 14.1 + k * 0.3));
      c.push({ img: rotulosTier[k]!, cx: xs[k]!, cy: 1018, escala: pr, opac: (t > 13.6 + k * 0.3 ? 1 : 0) * (1 - foco), sombra: true });
    }
  }

  // ---- Apps (22 – 36) ----
  if (t >= 22 && t < 36.1) {
    cima.push(topo(capApps, t, 22, 29.9), topo(capTokyo, t, 30.0, 32.6), topo(capChat, t, 32.7, 35.9));
    const sequencia: [keyof typeof cartoesApps, number, number][] = [["mibank", 22.6, 25.0], ["gram", 25.0, 27.4], ["mapa", 27.4, 29.8]];
    const saiFone = suave(entre(t, 29.8, 30.4));
    const fone = { cx: 520 - saiFone * 1000, cy: 605, escala: 0.74 };
    if (t < 30.5) {
      // A tela inicial (top de linha) e os apps se sobrepondo.
      c.push({ ...fone, img: tiers[3]!, sombra: true, opac: 1 - entre(t, 22.6, 22.95) });
      for (const [k, a, b] of sequencia) {
        if (t < a || t > b + 0.4) continue;
        const pe = saida(entre(t, a, a + 0.35));
        c.push({ ...fone, img: telas[k], escala: 0.74 * mix(0.95, 1, pe), opac: pe, sombra: true });
        const pc = saida(entre(t, a + 0.1, a + 0.55));
        const pcs = suave(entre(t, b - 0.3, b));
        c.push({ img: cartoesApps[k], cx: 1330 + (1 - pc) * 120 - pcs * 60, cy: 590, opac: pc * (1 - pcs), sombra: true });
      }
    }
    // Mapa de Tokyo (deitado) e a conversa do Chat.
    if (t >= 29.9 && t < 33.1) {
      const pe = saida(entre(t, 29.9, 30.5));
      const ps = entre(t, 32.6, 33.0);
      c.push({ img: telas.tokyo, cx: mix(L + 900, L / 2, pe), cy: 600, escala: 1.24, opac: 1 - ps, sombra: true });
    }
    if (t >= 32.6) {
      const pe = saida(entre(t, 32.6, 33.0));
      const ps = suave(entre(t, 35.5, 36.05));
      const n = Math.min(chats.length - 1, Math.floor(entre(t, 32.8, 35.0) * chats.length));
      c.push({ img: chats[n]!, cx: L / 2, cy: 600 - ps * 60, escala: 1.24 * mix(0.96, 1, pe), opac: pe * (1 - ps), sombra: true });
    }
  }

  // ---- O celular em cada cor (36 – 41) ----
  if (t >= 36 && t < 41.1) {
    cima.push(topo(capCores, t, 36.1, 40.6));
    const ps = suave(entre(t, 40.4, 41));
    for (let k = 0; k < celCores.length; k++) {
      const pk = entre(t, 36.2 + k * 0.13, 36.85 + k * 0.13);
      if (pk <= 0) continue;
      const giro = (k - 2.5) * 3.5;
      const cx = 285 + k * 270;
      const cy = 585 + Math.abs(k - 2.5) * 14;
      c.push({ img: celCores[k]!, cx, cy: cy + (1 - elastico(pk)) * 700 + ps * 200, escala: 0.56, giro, opac: 1 - ps, sombra: true });
      const pc = elastico(entre(t, 36.7 + k * 0.13, 37.15 + k * 0.13));
      c.push({ img: chipsPequenos[k]!, cx, cy: 975 + Math.abs(k - 2.5) * 10, escala: pc, opac: (t > 36.7 + k * 0.13 ? 1 : 0) * (1 - ps), sombra: true });
    }
  }

  // ---- Mochila (41 – 49.5) ----
  if (t >= 41 && t < 49.6) {
    cima.push(topo(capMochila, t, 41.1, 49.1));
    const escala = (i: Img) => Math.min(850 / i.h, 1000 / i.w);
    c.push(...estagios(t, 41.3, 2.0, mochilas.length, 49.1, 1260, 600, (k, dentro) => {
      const q = mochilas[k]!;
      return q[Math.min(q.length - 1, Math.floor(entre(dentro, 0.35, 1.45) * (q.length - 1) + (dentro > 0.35 ? 1 : 0)))]!;
    }, escala));
    for (let k = 0; k < placasMochila.length; k++) {
      const s = 41.3 + k * 2.0, prox = k + 1 < placasMochila.length ? s + 2.0 : 49.1;
      if (t < s || t > prox + 0.4) continue;
      const pe = saida(entre(t, s + 0.1, s + 0.55)), ps = suave(entre(t, prox, prox + 0.4));
      c.push({ img: placasMochila[k]!, cx: 440 - (1 - pe) * 80, cy: 600, escala: 0.82, opac: pe * (1 - ps), sombra: true });
    }
  }

  // ---- Patrimônio (49.5 – 58) ----
  if (t >= 49.5 && t < 58.1) {
    cima.push(topo(capPatri, t, 49.6, 57.7));
    const escala = (i: Img) => Math.min(860 / i.h, 1000 / i.w);
    c.push(...estagios(t, 49.8, 2.0, vitrines.length, 57.7, 1260, 605, (k) => vitrines[k]!, escala));
    for (let k = 0; k < placasPatri.length; k++) {
      const s = 49.8 + k * 2.0, prox = k + 1 < placasPatri.length ? s + 2.0 : 57.7;
      if (t < s || t > prox + 0.4) continue;
      const pe = saida(entre(t, s + 0.1, s + 0.55)), ps = suave(entre(t, prox, prox + 0.4));
      c.push({ img: placasPatri[k]!, cx: 440 - (1 - pe) * 80, cy: 600, escala: 0.82, opac: pe * (1 - ps), sombra: true });
    }
  }

  // ---- Encerramento (58 – 63) ----
  if (t >= 58) {
    const pm = elastico(entre(t, 58.1, 58.8));
    c.push({ img: mascote, cx: L / 2, cy: 300 + Math.sin(t * 3) * 10, escala: pm * 0.9, opac: t > 58.1 ? 1 : 0, sombra: true });
    const pl = saida(entre(t, 58.4, 59.0));
    c.push({ img: logo, cx: L / 2, cy: 590 + (1 - pl) * 50, opac: pl });
    const pp = elastico(entre(t, 58.9, 59.5));
    c.push({ img: fimPlaca, cx: L / 2, cy: 760, escala: pp, opac: t > 58.9 ? 1 : 0, sombra: true });
    const pj = saida(entre(t, 59.4, 60.0));
    c.push({ img: fimJp, cx: L / 2, cy: 880 + (1 - pj) * 30, opac: pj });
    const fade = entre(t, 61.6, 63);
    if (fade > 0) c.push({ img: branco, cx: L / 2, cy: A / 2, opac: fade });
  }

  return [...c, ...cima].filter((x): x is Camada => x !== null);
}

// ---------------- Render ----------------

const args = process.argv.slice(2);
const iPrevia = args.indexOf("--previa");
if (iPrevia >= 0) {
  const tempos = (args[iPrevia + 1] ?? "5").split(",").map(Number);
  for (const t of tempos) {
    const raw = await quadro(fundo, [...camadasDasPetalas(ps, t), ...cena(t)]);
    const arq = path.join(PASTA, `previa-${String(t).replace(".", "_")}.png`);
    await sharp(raw, { raw: { width: L, height: A, channels: 4 } }).png().toFile(arq);
    console.log(arq);
  }
} else {
  const master = path.join(PASTA, "trailer.mp4");
  const leve = path.join(PASTA, "trailer-discord.mp4");
  const total = Math.round(DURACAO * FPS);
  const ff = abrirFfmpeg(master, DURACAO, MUSICA);
  const inicio = Date.now();
  for (let f = 0; f < total; f++) {
    const t = f / FPS;
    await ff.escrever(await quadro(fundo, [...camadasDasPetalas(ps, t), ...cena(t)]));
    if (f % 90 === 0) console.log(`quadro ${f}/${total} (${Math.round((Date.now() - inicio) / 1000)} s)`);
  }
  await ff.fechar();
  console.log(`Master: ${master} (${(statSync(master).size / 1048576).toFixed(1)} MB)`);
  await versaoLeve(master, leve, DURACAO, 9.5);
  console.log(`Discord: ${leve} (${(statSync(leve).size / 1048576).toFixed(1)} MB)`);
}
