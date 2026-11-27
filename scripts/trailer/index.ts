// TRAILER da atualização das telas (pedido do dono, 26/11/2026): vídeo Full HD deitado, ~1 min e 25 s, com a música
// Apple Cider (CC0, assets/trailer/musica.ogg). Mostra as telas de verdade (perfil, celular nos 4 tiers, apps,
// mochila nas 4 bolsas, patrimônio da rua à mansão) e a cor de cargo mudando o perfil e o celular.
//
//   npm run trailer                      -> dados/trailer/26-11 (telas e cozinha)/telas.mp4 e telas-discord.mp4 (até 10 MB)
//   npm run trailer -- --previa 5,20,33  -> só os quadros desses segundos, em PNG (para conferir o layout)
// A parte 2 (a cozinha) é scripts/trailer/cozinha.ts (npm run trailer:cozinha). Peças comuns em pecas.ts.
//
// Banco em memória: nada aqui lê nem grava o dados/midara.db.

process.env.MIDARA_BANCO = ":memory:";


const { A, L, elastico, entre, img, mix, saida, suave } = await import("./motor.ts");
type Camada = import("./motor.ts").Camada;
type Img = import("./motor.ts").Img;
const T = await import("./telas.ts");
const { SUAVE, cartaoGrande, letreiro, mascote: arteDaMascote, placa, renderizar, telaLisa, topo } = await import("./pecas.ts");

// ---------------- Preparação ----------------

console.log("Desenhando as telas...");
const branco = await telaLisa();
const mascote = await arteDaMascote();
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
const capApps = await placa("✦", "O MIHUB", "os apps do celular, todos em imagem");
const capTokyo = await placa("🗺️", "O MAPA DE CADA CIDADE", "um pino por lugar: lojas, empresas e RP");
const capChat = await placa("💬", "MIDARACHAT", "✓✓ visualizada e conversa que se atualiza sozinha");
const cartoesApps = {
  mibank: await cartaoGrande("💳", "MiBank", ["Saldo, carteira e investimentos", "Transferência pela sua chave", "Extrato e ranking da cidade"]),
  gram: await cartaoGrande("📷", "MiGram", ["Poste fotos com legenda", "Curta, comente e siga", "Cada post vai para o canal"]),
  mapa: await cartaoGrande("🗺️", "MiMap", ["O Japão inteiro ilustrado", "Guia de cada cidade", "Onde você está agora"]),
};

// Postar no Gram: no app e no canal, com as curtidas e os comentários chegando.
const postApp = await img(T.postNoApp(T.ROSA), "postapp");
const ETAPAS_DO_POST: [number, number][] = [[0, 0], [3, 0], [9, 1], [17, 1], [26, 2], [34, 3], [42, 3]];
const postCanal = await Promise.all(ETAPAS_DO_POST.map(([c, n], i) => img(T.postNoCanal(T.ROSA, c, n), `postcanal${i}`)));
const capPostar = await placa("📸", "POSTE NO MIDARAGRAM", "foto e legenda pelo celular: o post vai para o canal");
const setaCanal = await placa("📸", "chega no canal ・ migram", null, { tam: 28 });

// Os outros apps.
const maisApps = await Promise.all([T.news(T.ROSA), T.match(T.ROSA), T.anuncio(T.ROSA), T.casaAVenda(T.ROSA)].map((b, i) => img(b, `mais${i}`)));
const rotulosMais = await Promise.all([["📰", "MiNews"], ["💘", "MiMatch"], ["🛒", "MiMarket"], ["🏠", "MiHome"]].map(([e, n]) => placa(e!, n!, null, { tam: 30 })));
const capMais = await placa("📲", "E MAIS APPS", "jornal, paquera, classificados e casa própria");

// Papel de parede.
const gradePapeis = await img(T.gradeDePapeis(T.ROSA), "gradepapeis");
const comPapel = await Promise.all(T.PAPEIS_DO_TRAILER.map((p, i) => img(T.telaInicial(4, T.ROSA, p.arquivo), `papel${i}`)));
const chipsPapel = await Promise.all(T.PAPEIS_DO_TRAILER.map((p) => placa(p.emoji, p.nome, null, { tam: 32 })));
const capPapel = await placa("🖼️", "PAPEL DE PAREDE", "10 artes grátis ou uma foto sua do Gram");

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

const DURACAO = 85.5;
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

  // ---- Postar no Gram (36 – 43) ----
  if (t >= 36 && t < 43.1) {
    cima.push(topo(capPostar, t, 36.1, 42.6));
    const pe = saida(entre(t, 36.1, 36.7)), ps = suave(entre(t, 42.4, 43));
    c.push({ img: postApp, cx: mix(-300, 470, pe) - ps * 900, cy: 605, escala: 0.74, sombra: true });
    const pc = saida(entre(t, 37.0, 37.6));
    const etapa = Math.min(postCanal.length - 1, Math.floor(entre(t, 37.8, 41.6) * postCanal.length));
    const canal = postCanal[etapa]!;
    c.push({ img: canal, cx: mix(L + 700, 1290, pc) + ps * 900, cy: 575, escala: Math.min(790 / canal.h, 1000 / canal.w), sombra: true });
    const pa = elastico(entre(t, 37.4, 37.9));
    c.push({ img: setaCanal, cx: 1290 + ps * 900, cy: 1028, escala: pa, opac: t > 37.4 ? 1 : 0, sombra: true });
  }

  // ---- Os outros apps (43 – 51) ----
  if (t >= 43 && t < 51.1) {
    cima.push(topo(capMais, t, 43.1, 50.6));
    const xs = [330, 750, 1170, 1590];
    const ps = suave(entre(t, 50.4, 51));
    for (let k = 0; k < 4; k++) {
      const pk = entre(t, 43.3 + k * 0.3, 43.95 + k * 0.3);
      if (pk <= 0) continue;
      const pulo = Math.sin(Math.PI * entre(t, 45.6 + k * 1.1, 46.4 + k * 1.1)) * 0.08;
      c.push({ img: maisApps[k]!, cx: xs[k]!, cy: 575 + (1 - elastico(pk)) * 650 + ps * 300, escala: 0.66 * (1 + pulo), opac: 1 - ps, sombra: true });
      const pr = elastico(entre(t, 43.6 + k * 0.3, 44.1 + k * 0.3));
      c.push({ img: rotulosMais[k]!, cx: xs[k]!, cy: 1018, escala: pr * (1 + pulo), opac: (t > 43.6 + k * 0.3 ? 1 : 0) * (1 - ps), sombra: true });
    }
  }

  {
  const u = t - 15; // a cena foi escrita para 36 – 41 e hoje vai de 51 a 56
  // ---- O celular em cada cor (36 – 41) ----
  if (u >= 36 && u < 41.1) {
    cima.push(topo(capCores, u, 36.1, 40.6));
    const ps = suave(entre(u, 40.4, 41));
    for (let k = 0; k < celCores.length; k++) {
      const pk = entre(u, 36.2 + k * 0.13, 36.85 + k * 0.13);
      if (pk <= 0) continue;
      const giro = (k - 2.5) * 3.5;
      const cx = 285 + k * 270;
      const cy = 585 + Math.abs(k - 2.5) * 14;
      c.push({ img: celCores[k]!, cx, cy: cy + (1 - elastico(pk)) * 700 + ps * 200, escala: 0.56, giro, opac: 1 - ps, sombra: true });
      const pc = elastico(entre(u, 36.7 + k * 0.13, 37.15 + k * 0.13));
      c.push({ img: chipsPequenos[k]!, cx, cy: 975 + Math.abs(k - 2.5) * 10, escala: pc, opac: (u > 36.7 + k * 0.13 ? 1 : 0) * (1 - ps), sombra: true });
    }
  }

  }

  // ---- Papel de parede (56 – 63.5) ----
  if (t >= 56 && t < 63.6) {
    cima.push(topo(capPapel, t, 56.1, 63.1));
    const pe = saida(entre(t, 56.15, 56.7)), ps = suave(entre(t, 62.9, 63.5));
    c.push({ img: gradePapeis, cx: mix(-300, 420, pe) - ps * 800, cy: 605, escala: 0.74, sombra: true });
    const pf = saida(entre(t, 56.5, 57.1));
    const passo = 0.85, comeco = 57.0;
    const seg = Math.max(0, Math.min(comPapel.length - 1, Math.floor((t - comeco) / passo)));
    const fr = t < comeco ? 1 : saida(entre(t, comeco + seg * passo, comeco + seg * passo + 0.3));
    const fone = { cx: 1010, cy: 605 + (1 - pf) * 700 + ps * 300, escala: 0.76 };
    if (seg > 0 && fr < 1) c.push({ ...fone, img: comPapel[seg - 1]!, sombra: true, opac: 1 - ps });
    c.push({ ...fone, img: comPapel[seg]!, opac: (seg > 0 ? fr : 1) * (1 - ps), sombra: seg === 0 || fr >= 1 });
    const pc = elastico(entre(t, comeco + seg * passo, comeco + seg * passo + 0.35));
    if (t >= comeco) c.push({ img: chipsPapel[seg]!, cx: 1580, cy: 605, escala: pc, opac: 1 - ps, sombra: true });
  }

  {
  const v = t - 22.5; // escritas para 41 – 63; hoje vão de 63.5 a 85.5
  // ---- Mochila (41 – 49.5) ----
  if (v >= 41 && v < 49.6) {
    cima.push(topo(capMochila, v, 41.1, 49.1));
    const escala = (i: Img) => Math.min(850 / i.h, 1000 / i.w);
    c.push(...estagios(v, 41.3, 2.0, mochilas.length, 49.1, 1260, 600, (k, dentro) => {
      const q = mochilas[k]!;
      return q[Math.min(q.length - 1, Math.floor(entre(dentro, 0.35, 1.45) * (q.length - 1) + (dentro > 0.35 ? 1 : 0)))]!;
    }, escala));
    for (let k = 0; k < placasMochila.length; k++) {
      const s = 41.3 + k * 2.0, prox = k + 1 < placasMochila.length ? s + 2.0 : 49.1;
      if (v < s || v > prox + 0.4) continue;
      const pe = saida(entre(v, s + 0.1, s + 0.55)), ps = suave(entre(v, prox, prox + 0.4));
      c.push({ img: placasMochila[k]!, cx: 440 - (1 - pe) * 80, cy: 600, escala: 0.82, opac: pe * (1 - ps), sombra: true });
    }
  }

  // ---- Patrimônio (49.5 – 58) ----
  if (v >= 49.5 && v < 58.1) {
    cima.push(topo(capPatri, v, 49.6, 57.7));
    const escala = (i: Img) => Math.min(860 / i.h, 1000 / i.w);
    c.push(...estagios(v, 49.8, 2.0, vitrines.length, 57.7, 1260, 605, (k) => vitrines[k]!, escala));
    for (let k = 0; k < placasPatri.length; k++) {
      const s = 49.8 + k * 2.0, prox = k + 1 < placasPatri.length ? s + 2.0 : 57.7;
      if (v < s || v > prox + 0.4) continue;
      const pe = saida(entre(v, s + 0.1, s + 0.55)), ps = suave(entre(v, prox, prox + 0.4));
      c.push({ img: placasPatri[k]!, cx: 440 - (1 - pe) * 80, cy: 600, escala: 0.82, opac: pe * (1 - ps), sombra: true });
    }
  }

  // ---- Encerramento (58 – 63) ----
  if (v >= 58) {
    const pm = elastico(entre(v, 58.1, 58.8));
    c.push({ img: mascote, cx: L / 2, cy: 300 + Math.sin(v * 3) * 10, escala: pm * 0.9, opac: v > 58.1 ? 1 : 0, sombra: true });
    const pl = saida(entre(v, 58.4, 59.0));
    c.push({ img: logo, cx: L / 2, cy: 590 + (1 - pl) * 50, opac: pl });
    const pp = elastico(entre(v, 58.9, 59.5));
    c.push({ img: fimPlaca, cx: L / 2, cy: 760, escala: pp, opac: v > 58.9 ? 1 : 0, sombra: true });
    const pj = saida(entre(v, 59.4, 60.0));
    c.push({ img: fimJp, cx: L / 2, cy: 880 + (1 - pj) * 30, opac: pj });
    const fade = entre(v, 61.6, 63);
    if (fade > 0) c.push({ img: branco, cx: L / 2, cy: A / 2, opac: fade });
  }

  }

  return [...c, ...cima].filter((x): x is Camada => x !== null);
}

// ---------------- Render ----------------

await renderizar("telas", DURACAO, cena, "26-11 (telas e cozinha)");
