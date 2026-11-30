// 🌠 DESTINOS em imagem (plano de 28/11/2026). Deitadas, 1200 de largura, no kit de painel-kit.ts; os dados chegam prontos
// de src/sistemas/destino-telas.ts (este arquivo não lê sistema). Tema: céu de constelação e carta de tarô, em pastéis por
// raridade (menta, azul-bebê, lilás, dourado e o prisma do Mítico), como pede a regra das telas novas.
//   - desenharCartaDoDestino: a carta grande e, ao lado, o que faz, os limites, o ativável e o que vem com o combate.
//   - desenharVitrineDoDestino: o seu Destino, o saldo (Onyra, grátis, Estelares, Fragmentos), o pity e as chances.
//   - desenharEscolhaDoDestino: ATUAL × NOVO (1 roll) ou o atual + as 10 do pacote.
//   - desenharArquivoDoDestino: os 29, com os já tirados coloridos.
//   - animarRevelacao: o GIF da revelação (molde: o giro raro do Umamusume, pedido do dono 30/11/2026), que cresce com a
//     raridade: Raro curto; Épico com raios; Lendário dourado com estrelas cadentes; Mítico em prisma com clarão duplo.

import sharp from "sharp";
import { brilho, tom } from "./banner.ts";
import { escrever, escreverParagrafo, linhaQueCabe, porIcone, type Tela } from "./celular-kit.ts";
import { LARGURA, PAD, UTIL, barraSvg, cabecalho, cartao, fechar, novaTela } from "./painel-kit.ts";

export type RaridadeNaTela = "incomum" | "raro" | "epico" | "lendario" | "mitico";
export const ESTILO_DA_RARIDADE: Readonly<Record<RaridadeNaTela, { nome: string; cor: string; estrelas: number; borda: readonly string[] }>> = {
  incomum: { nome: "INCOMUM", cor: "#4FB58E", estrelas: 1, borda: ["#C9F2E1", "#4FB58E", "#2F8F6B"] },
  raro: { nome: "RARO", cor: "#4E98DE", estrelas: 2, borda: ["#D4EAFF", "#4E98DE", "#2D6FB0"] },
  epico: { nome: "ÉPICO", cor: "#8C6BE0", estrelas: 3, borda: ["#E6DCFF", "#8C6BE0", "#5E44B5"] },
  lendario: { nome: "LENDÁRIO", cor: "#D99A1E", estrelas: 4, borda: ["#FFF3B0", "#E0A526", "#B9801A"] },
  mitico: { nome: "MÍTICO", cor: "#E0569B", estrelas: 5, borda: ["#FF8FB8", "#FFD36E", "#7FE0B0", "#7FB8FF", "#B48CFF"] },
};
const PRISMA = ["#FF8FB8", "#FFC46E", "#FFE57A", "#8FE3B0", "#7FC8FF", "#B48CFF"];

export interface CartaNaTela { emoji: string; nome: string; raridade: RaridadeNaTela; selo?: string }

function estrela5(x: number, y: number, r: number, cor: string, contorno = "#FFFFFF"): string {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`;
  }).join(" ");
  return `<polygon points="${pts}" fill="${cor}" stroke="${contorno}" stroke-width="1.5" stroke-linejoin="round"/>`;
}
const gradiente = (id: string, cores: readonly string[], x2 = 1, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${cores.map((c, i) => `<stop offset="${(i / Math.max(1, cores.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join("")}</linearGradient>`;

/** Constelação pequena (pontos ligados) como enfeite do miolo da carta. */
function constelacao(x: number, y: number, l: number, a: number, cor: string, semente: number): string {
  let s = semente;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pts = Array.from({ length: 6 }, () => [x + r() * l, y + r() * a] as const);
  const linhas = pts.slice(1).map((p, i) => `<line x1="${pts[i]![0].toFixed(1)}" y1="${pts[i]![1].toFixed(1)}" x2="${p[0].toFixed(1)}" y2="${p[1].toFixed(1)}" stroke="${cor}" stroke-width="1.4" opacity="0.45"/>`).join("");
  return linhas + pts.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="${cor}" opacity="0.7"/>`).join("");
}

/**
 * A carta (em SVG + peças) na tela: moldura pela raridade, miolo creme com constelação, o emoji grande, as estrelas, o nome e
 * a fita da raridade. `id` dá nome único aos gradientes (várias cartas na mesma tela).
 */
async function carta(t: Tela, c: CartaNaTela, id: string, x: number, y: number, l: number, a: number, apagada = false): Promise<void> {
  const e = ESTILO_DA_RARIDADE[c.raridade];
  const r = Math.round(l * 0.09);
  const borda = apagada ? ["#E4E0EA", "#CFC8D8"] : e.borda;
  t.svg.push(`<defs>${gradiente(`${id}b`, borda)}${gradiente(`${id}m`, apagada ? ["#F4F2F7", "#FFFFFF"] : [tom(e.cor, 0.82), "#FFFDF8", tom(e.cor, 0.9)], 0, 1)}</defs>`);
  if (!apagada && (c.raridade === "lendario" || c.raridade === "mitico")) {
    t.svg.push(`<rect x="${x - 9}" y="${y - 9}" width="${l + 18}" height="${a + 18}" rx="${r + 8}" fill="${tom(e.cor, 0.45)}" opacity="0.45"/>`);
  }
  t.svg.push(
    `<rect x="${x}" y="${y + 5}" width="${l}" height="${a}" rx="${r}" fill="#3B2F4A" opacity="0.14"/>`,
    `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="${r}" fill="url(#${id}b)"/>`,
    `<rect x="${x + l * 0.035}" y="${y + l * 0.035}" width="${l * 0.93}" height="${a - l * 0.07}" rx="${r * 0.75}" fill="url(#${id}m)"/>`,
    `<rect x="${x + l * 0.065}" y="${y + l * 0.065}" width="${l * 0.87}" height="${a - l * 0.13}" rx="${r * 0.6}" fill="none" stroke="${apagada ? "#D9D3E2" : tom(e.cor, 0.35)}" stroke-width="1.6" stroke-dasharray="5 5"/>`,
  );
  if (!apagada) t.svg.push(constelacao(x + l * 0.12, y + a * 0.08, l * 0.76, a * 0.42, tom(e.cor, -0.1), Math.round(x * 7 + y * 3 + 11)));
  const lado = Math.round(l * 0.48);
  const cy = y + a * 0.36;
  if (!apagada) t.svg.push(`<circle cx="${x + l / 2}" cy="${cy}" r="${lado * 0.62}" fill="${tom(e.cor, 0.6)}" opacity="0.5"/>`);
  await porIcone(t, c.emoji, lado, x + l / 2 - lado / 2, cy - lado / 2, apagada);
  const ry = y + a * 0.64;
  const re = Math.max(5, l * 0.035);
  for (let n = 0; n < 5; n++) t.svg.push(estrela5(x + l / 2 + (n - 2) * re * 2.5, ry, re, apagada ? "#E3DEE9" : n < e.estrelas ? e.cor : "#EAE4EE"));
  // Nome longo ("Persistência Extraordinária") quebra em duas linhas, em vez de cortar.
  const tam = Math.max(13, Math.round(l * 0.085));
  const corDoNome = apagada ? "#A79FB2" : tom(e.cor, -0.55);
  const inteiro = await linhaQueCabe(c.nome, tam, 100_000, corDoNome);
  const palavras = c.nome.split(" ");
  const fy = y + a * 0.86;
  let linhas = [c.nome];
  if (inteiro.w > l * 0.84 && palavras.length > 1) {
    // O corte que deixa as duas linhas mais parecidas ("A Anomalia / do Mundo", não "A / Anomalia do Mundo").
    let corte = 1;
    const pior = (k: number) => Math.max(palavras.slice(0, k).join(" ").length, palavras.slice(k).join(" ").length);
    for (let k = 2; k < palavras.length; k++) if (pior(k) < pior(corte)) corte = k;
    linhas = [palavras.slice(0, corte).join(" "), palavras.slice(corte).join(" ")];
  }
  // Recortadas justas (sem a folga da fonte) e centradas no meio do espaço livre: entre a base das estrelas e o topo da fita.
  const desenhos = await Promise.all(linhas.map(async (txt) => {
    const r = await linhaQueCabe(txt, linhas.length > 1 ? Math.round(tam * 0.9) : tam, l * 0.86, corDoNome);
    const j = await sharp(r.input).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
    return { input: j.data, w: j.info.width, h: j.info.height };
  }));
  const entre = Math.round(tam * 0.32);
  const altura = desenhos.reduce((soma, d) => soma + d.h, 0) + entre * (desenhos.length - 1);
  const topoLivre = ry + re + 3;
  let yy = topoLivre + (fy - 3 - topoLivre - altura) / 2;
  for (const d of desenhos) {
    t.pecas.push({ input: d.input, left: Math.round(x + l / 2 - d.w / 2), top: Math.round(yy) });
    yy += d.h + entre;
  }
  const fita = await linhaQueCabe(c.selo ?? e.nome, Math.max(10, Math.round(l * 0.05)), l * 0.7, "#FFFFFF", 2);
  const fl = fita.w + l * 0.12;
  t.svg.push(`<rect x="${x + l / 2 - fl / 2}" y="${fy}" width="${fl}" height="${fita.h + 8}" rx="${(fita.h + 8) / 2}" fill="${apagada ? "#C9C1D3" : c.raridade === "mitico" ? `url(#${id}b)` : e.cor}"/>`);
  t.pecas.push({ input: fita.input, left: Math.round(x + l / 2 - fita.w / 2), top: Math.round(fy + 4) });
}

// ---------------- A carta de um Destino ----------------

export interface CartaDoDestino extends CartaNaTela {
  texto: string;
  limites: string;
  ativavel?: { emoji: string; nome: string; texto: string; estado: string } | null;
  futuro?: string | null;
  /** Linhas a mais (joia, sequência, capricho do dia, falta escolher). */
  extras?: readonly { emoji: string; texto: string }[];
  /** "SEU DESTINO", "NOVO"... */
  titulo: string;
  sub: string;
}

export async function desenharCartaDoDestino(corNumero: number, c: CartaDoDestino): Promise<Buffer> {
  const t = novaTela(corNumero);
  const e = ESTILO_DA_RARIDADE[c.raridade];
  const A = 600;
  await carta(t, c, "cd", PAD + 14, 40, 330, A - 80);
  const x = PAD + 380;
  const l = LARGURA - PAD - x;
  t.svg.push(cartao(t, x, 40, l, A - 80, 30));
  await escrever(t, c.titulo, 17, tom(e.cor, -0.3), x + 30, 62, l - 60, 2);
  await escrever(t, c.nome, 38, t.escuro, x + 30, 86, l - 60);
  await escrever(t, c.sub, 18, t.suave, x + 30, 138, l - 60);
  let y = 178;
  t.svg.push(`<rect x="${x + 30}" y="${y}" width="${l - 60}" height="2" fill="${tom(e.cor, 0.5)}"/>`);
  y += 16;
  y += await escreverParagrafo(t, c.texto, 21, t.escuro, x + 30, y, l - 60, 150) + 14;
  const caixa = async (emoji: string, rotulo: string, s: string, fundo: string) => {
    const h = 92;
    if (y + h > A - 46) return;
    t.svg.push(`<rect x="${x + 24}" y="${y}" width="${l - 48}" height="${h}" rx="18" fill="${fundo}"/>`);
    await porIcone(t, emoji, 28, x + 38, y + 12);
    await escrever(t, rotulo, 17, t.escuro, x + 76, y + 14, l - 120);
    await escreverParagrafo(t, s, 16, t.suave, x + 76, y + 38, l - 120, h - 44);
    y += h + 10;
  };
  if (c.ativavel) await caixa(c.ativavel.emoji, `${c.ativavel.nome} ・ ${c.ativavel.estado}`, c.ativavel.texto, tom(e.cor, 0.86));
  for (const ex of c.extras ?? []) {
    if (y > A - 80) break;
    const p = await linhaQueCabe(ex.texto, 18, l - 110, t.escuro);
    await porIcone(t, ex.emoji, 26, x + 34, y);
    t.pecas.push({ input: p.input, left: x + 70, top: y + 2 });
    y += 34;
  }
  await caixa("📏", "Limites", c.limites, "#F4F1F6");
  if (c.futuro) await caixa("🔒", "Quando o combate e os poderes chegarem", c.futuro, "#F1EEF5");
  return fechar(t, A);
}

// ---------------- Vitrine (a tela dos rolls) ----------------

export interface ContadorNaTela { raridade: RaridadeNaTela; feitos: number; garantia: number; suave?: number }
export interface VitrineDoDestino {
  atual: CartaNaTela | null;
  nomeDoPersonagem: string;
  gemas: number;
  gratis: number;
  estelares: number;
  fragmentos: number;
  fragmentosPorRoll: number;
  precoDoRoll: number;
  precoDoPacote: number;
  /** Chances do próximo roll (já com o pity), por raridade. */
  chances: readonly { raridade: RaridadeNaTela; pct: number; base: number }[];
  contadores: readonly ContadorNaTela[];
  arquivo: { tem: number; de: number };
  rolls: number;
}

export async function desenharVitrineDoDestino(corNumero: number, v: VitrineDoDestino): Promise<Buffer> {
  const t = novaTela(corNumero);
  const A = 640;
  const y0 = await cabecalho(t, "🌠", "Destinos", `${v.nomeDoPersonagem} ・ ${v.rolls.toLocaleString("pt-BR")} rolls feitos ・ Arquivo ${v.arquivo.tem}/${v.arquivo.de}`, [
    { emoji: "💎", texto: v.gemas.toLocaleString("pt-BR") },
    { emoji: "🎁", texto: `${v.gratis} grátis` },
    ...(v.estelares ? [{ emoji: "⭐", texto: `${v.estelares} Estelar` }] : []),
  ]);
  // A carta de agora (esquerda).
  const cy = y0 + 18;
  if (v.atual) await carta(t, { ...v.atual, selo: "SEU DESTINO" }, "va", PAD + 6, cy, 250, 380);
  else {
    t.svg.push(cartao(t, PAD + 6, cy, 250, 380, 24));
    await escreverParagrafo(t, "O seu Destino ainda não foi revelado.", 20, t.suave, PAD + 30, cy + 150, 200, 120);
  }
  // Fragmentos embaixo da carta.
  const fy = cy + 396;
  t.svg.push(cartao(t, PAD + 6, fy, 250, 92, 22));
  await porIcone(t, "🔹", 28, PAD + 22, fy + 14);
  await escrever(t, `Fragmentos ${v.fragmentos}/${v.fragmentosPorRoll}`, 19, t.escuro, PAD + 58, fy + 16, 190);
  t.svg.push(barraSvg(PAD + 24, fy + 56, 214, 16, v.fragmentos / v.fragmentosPorRoll, "#7FB8FF", tom(t.cor, 0.84)));

  // O pity (meio).
  const mx = PAD + 280;
  const ml = 430;
  t.svg.push(cartao(t, mx, cy, ml, A - cy - 28, 26));
  await porIcone(t, "🧭", 32, mx + 20, cy + 16);
  await escrever(t, "Pity: garantido em...", 24, t.escuro, mx + 60, cy + 18, ml - 80);
  let y = cy + 70;
  for (const c of v.contadores) {
    const e = ESTILO_DA_RARIDADE[c.raridade];
    const falta = Math.max(1, c.garantia - c.feitos);
    await escrever(t, `${e.nome}`, 17, tom(e.cor, -0.35), mx + 24, y, 160, 1);
    await escrever(t, `${falta} roll${falta === 1 ? "" : "s"}`, 19, t.escuro, mx + 200, y - 2, ml - 220);
    t.svg.push(barraSvg(mx + 24, y + 28, ml - 48, 14, c.feitos / c.garantia, e.cor, tom(e.cor, 0.85)));
    if (c.suave) {
      const sx = mx + 24 + ((ml - 48) * c.suave) / c.garantia;
      t.svg.push(`<line x1="${sx}" y1="${y + 24}" x2="${sx}" y2="${y + 46}" stroke="${tom(e.cor, -0.3)}" stroke-width="2" stroke-dasharray="3 3"/>`);
    }
    y += 70;
  }
  await escreverParagrafo(t, "A linha tracejada é onde a chance começa a subir (pity suave). Rolls grátis contam; o de nascimento não.", 15, t.suave, mx + 24, y - 4, ml - 48, 60);

  // As chances (direita).
  const rx = mx + ml + 18;
  const rl = LARGURA - PAD - rx;
  t.svg.push(cartao(t, rx, cy, rl, A - cy - 28, 26));
  await porIcone(t, "🎲", 32, rx + 20, cy + 16);
  await escrever(t, "Próximo roll", 24, t.escuro, rx + 60, cy + 18, rl - 80);
  y = cy + 70;
  for (const ch of [...v.chances].reverse()) {
    const e = ESTILO_DA_RARIDADE[ch.raridade];
    t.svg.push(`<rect x="${rx + 20}" y="${y}" width="${rl - 40}" height="44" rx="14" fill="${tom(e.cor, 0.86)}"/>`);
    for (let n = 0; n < e.estrelas; n++) t.svg.push(estrela5(rx + 38 + n * 15, y + 22, 6, e.cor));
    await escrever(t, e.nome, 15, tom(e.cor, -0.45), rx + 120, y + 13, 110, 1);
    const pct = `${ch.pct.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
    const subiu = ch.pct > ch.base + 1e-9;
    const r = await linhaQueCabe(pct, 19, 100, subiu ? "#B9801A" : t.escuro);
    t.pecas.push({ input: r.input, left: Math.round(rx + rl - 32 - r.w), top: y + 11 });
    y += 52;
  }
  await escreverParagrafo(t, `1 roll 💎 ${v.precoDoRoll} ・ 10 por 💎 ${v.precoDoPacote.toLocaleString("pt-BR")}. Em dourado: a chance que o pity já subiu.`, 15, t.suave, rx + 22, y + 4, rl - 44, 60);
  return fechar(t, A);
}

// ---------------- Escolha (ATUAL × NOVO, ou o pacote) ----------------

export interface OpcaoNaTela extends CartaNaTela { texto: string }
export async function desenharEscolhaDoDestino(corNumero: number, atual: OpcaoNaTela, opcoes: readonly OpcaoNaTela[], fragmentosPorRaridade: Readonly<Record<RaridadeNaTela, number>>): Promise<Buffer> {
  const t = novaTela(corNumero);
  if (opcoes.length === 1) {
    const novo = opcoes[0]!;
    const y0 = await cabecalho(t, "🔮", "O destino mudou de ideia?", "fique com o novo ou mantenha o atual ・ o que sobrar vira Fragmentos");
    const l = Math.floor((UTIL - 30) / 2);
    const LC = 200, AC = 300;
    const topo = y0 + 16;
    // Primeiro os textos (para saber a altura), depois o painel do tamanho certo e a carta no meio dele.
    let alturaDoTexto = 0;
    for (const [n, o] of [[0, atual], [1, novo]] as const) {
      const x = PAD + n * (l + 30);
      await escrever(t, o.nome, 26, t.escuro, x + 240, topo + 24, l - 260);
      await escrever(t, `${ESTILO_DA_RARIDADE[o.raridade].nome} ・ vira ${fragmentosPorRaridade[o.raridade]} Fragmentos se sair`, 15, t.suave, x + 240, topo + 62, l - 260);
      const h = await escreverParagrafo(t, o.texto, 17, t.escuro, x + 240, topo + 92, l - 260, 260);
      alturaDoTexto = Math.max(alturaDoTexto, 92 + h + 24);
    }
    const ap = Math.max(AC + 36, alturaDoTexto);
    for (const [n, o, rot] of [[0, atual, "ATUAL"], [1, novo, "NOVO"]] as const) {
      const x = PAD + n * (l + 30);
      t.svg.push(cartao(t, x, topo, l, ap, 28));
      await carta(t, { ...o, selo: rot }, `e${n}`, x + 20, topo + Math.round((ap - AC) / 2), LC, AC);
    }
    // O × no meio do círculo, recortado justo (o glifo tem folga em cima).
    const cy = topo + ap / 2;
    t.svg.push(`<circle cx="${LARGURA / 2}" cy="${cy}" r="26" fill="#FFFFFF" stroke="${t.cor}" stroke-width="3"/>`);
    const x_ = await linhaQueCabe("×", 34, 60, t.escuro);
    const xj = await sharp(x_.input).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
    t.pecas.push({ input: xj.data, left: Math.round(LARGURA / 2 - xj.info.width / 2), top: Math.round(cy - xj.info.height / 2) });
    return fechar(t, topo + ap + 28);
  }
  // Pacote: o atual e as 10, em 2 fileiras de 6.
  const A = 700;
  const y0 = await cabecalho(t, "🔮", "Pacote de 10", "escolha 1 (ou mantenha o atual) no menu ・ os outros viram Fragmentos");
  const todas = [{ ...atual, selo: "ATUAL" }, ...opcoes.map((o, n) => ({ ...o, selo: `${n + 1}` }))];
  const l = (UTIL - 5 * 14) / 6;
  const a = l * 1.42;
  for (let n = 0; n < todas.length; n++) {
    const col = n % 6;
    const lin = Math.floor(n / 6);
    // A fileira incompleta fica no meio (não encostada à esquerda).
    const naFileira = Math.min(6, todas.length - lin * 6);
    const sobra = ((6 - naFileira) * (l + 14)) / 2;
    await carta(t, todas[n]!, `p${n}`, PAD + sobra + col * (l + 14), y0 + 24 + lin * (a + 26), l, a);
  }
  return fechar(t, A);
}

// ---------------- Arquivo ----------------

export interface ItemDoArquivo extends CartaNaTela { tem: boolean; ativo: boolean; recordar: number | null }
export async function desenharArquivoDoDestino(corNumero: number, itens: readonly ItemDoArquivo[], fragmentos: number): Promise<Buffer> {
  const t = novaTela(corNumero);
  const tem = itens.filter((i) => i.tem).length;
  const y0 = await cabecalho(t, "📚", "Arquivo de Destinos", `${tem} de ${itens.length} já tirados ・ Recordar custa Fragmentos (Incomum a Épico)`, [{ emoji: "🔹", texto: `${fragmentos} Fragmentos` }]);
  const porLinha = 10;
  const l = (UTIL - (porLinha - 1) * 10) / porLinha;
  const a = l * 1.42;
  for (let n = 0; n < itens.length; n++) {
    const it = itens[n]!;
    const x = PAD + (n % porLinha) * (l + 10);
    const y = y0 + 20 + Math.floor(n / porLinha) * (a + 34);
    await carta(t, { ...it, selo: it.ativo ? "ATIVO" : it.tem ? ESTILO_DA_RARIDADE[it.raridade].nome : "?" }, `a${n}`, x, y, l, a, !it.tem);
    if (it.tem && it.recordar !== null && !it.ativo) {
      const r = await linhaQueCabe(`🔹 ${it.recordar}`, 13, l, t.suave);
      t.pecas.push({ input: r.input, left: Math.round(x + l / 2 - r.w / 2), top: Math.round(y + a + 6) });
    }
  }
  const linhas = Math.ceil(itens.length / porLinha);
  return fechar(t, y0 + 40 + linhas * (a + 34));
}

// ---------------- A animação da revelação (GIF) ----------------

export interface Revelacao extends CartaNaTela {
  /** A faixa de baixo depois de virar ("LENDÁRIO!") e a linha menor. */
  titulo: string;
  sub?: string;
  /** Faixa antes de virar ("O destino está se escrevendo..."). */
  antes: string;
}

const L = 720;
const AL = 400;
const CX = L / 2;
const CY = 172;
const CW = 168;
const CH = 238;
const FAIXA_Y = AL - 78;
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

/** Céu: degradê da noite, estrelas piscando, raios girando (`forca`) e o clarão do meio. */
function ceu(cores: readonly string[], giro: number, forca: number, clarao: number, q: number, raiosVisiveis: boolean): string {
  const n = 24;
  const raios = raiosVisiveis ? Array.from({ length: n }, (_, i) => {
    const a0 = ((i + giro) / n) * Math.PI * 2;
    const a1 = a0 + Math.PI / n;
    const p = (a: number) => `${(CX + Math.cos(a) * 900).toFixed(1)},${(CY + Math.sin(a) * 900).toFixed(1)}`;
    return `<polygon points="${CX},${CY} ${p(a0)} ${p(a1)}" fill="${cores[i % cores.length]}" opacity="${((i % 2 ? 0.22 : 0.38) * forca).toFixed(3)}"/>`;
  }).join("") : "";
  const estrelas = Array.from({ length: 34 }, (_, i) => {
    const x = (i * 211) % L;
    const y = (i * 97) % (AL - 90);
    const pisca = 0.3 + 0.7 * Math.abs(Math.sin(q * 0.4 + i * 1.3));
    return `<circle cx="${x}" cy="${y}" r="${(i % 3 ? 1.4 : 2.2).toFixed(1)}" fill="#FFFFFF" opacity="${pisca.toFixed(2)}"/>`;
  }).join("");
  return `<defs><radialGradient id="f" cx="50%" cy="40%" r="80%"><stop offset="0" stop-color="#3E3470"/><stop offset="0.6" stop-color="#231C45"/><stop offset="1" stop-color="#120E26"/></radialGradient>
<radialGradient id="c" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#FFFFFF" stop-opacity="${(0.9 * clarao).toFixed(2)}"/><stop offset="0.5" stop-color="${cores[0]}" stop-opacity="${(0.35 * clarao).toFixed(2)}"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient></defs>
<rect width="${L}" height="${AL}" fill="url(#f)"/>${estrelas}${raios}<circle cx="${CX}" cy="${CY}" r="230" fill="url(#c)"/>`;
}
/** A constelação que se desenha em volta da carta (0 a 1). */
function constelacaoDaChegada(k: number, cor: string): string {
  const pts: [number, number][] = [[CX - 200, CY - 90], [CX - 130, CY - 140], [CX - 40, CY - 120], [CX + 60, CY - 150], [CX + 150, CY - 100], [CX + 210, CY - 20], [CX + 170, CY + 80], [CX - 180, CY + 70]];
  const n = Math.floor(k * (pts.length - 1));
  let s = "";
  for (let i = 0; i < n; i++) s += `<line x1="${pts[i]![0]}" y1="${pts[i]![1]}" x2="${pts[i + 1]![0]}" y2="${pts[i + 1]![1]}" stroke="${cor}" stroke-width="1.8" opacity="0.7"/>`;
  return s + pts.slice(0, n + 1).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#FFFFFF"/>`).join("");
}
/** Estrelas cadentes (Lendário e Mítico) e pétalas/confete caindo (`k` = quadros desde a revelação). */
function festa(k: number, cores: readonly string[], cadentes: boolean): string {
  let s = "";
  let semente = 7;
  const r = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 36; i++) {
    const x0 = r() * L;
    const y = -20 - r() * 220 + (8 + r() * 10) * k;
    if (y > AL) continue;
    const x = x0 + Math.sin((k + i) * 0.35) * 12;
    const cor = cores[i % cores.length];
    s += i % 3 === 0
      ? `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(i * 40 + k * 18) % 360})"><ellipse rx="6" ry="3.2" fill="${cor}" opacity="0.9"/></g>`
      : `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="6" height="9" fill="${cor}" transform="rotate(${(i * 33 + k * 25) % 360} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
  }
  if (cadentes) for (let i = 0; i < 3; i++) {
    const t0 = (k * 0.09 + i * 0.33) % 1;
    const x = -80 + t0 * (L + 160);
    const y = 30 + i * 46 + t0 * 120;
    s += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x - 70).toFixed(1)}" y2="${(y - 26).toFixed(1)}" stroke="#FFFFFF" stroke-width="2.5" opacity="0.75"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="#FFFFFF"/>`;
  }
  return s;
}

/** O verso da carta (lua e estrela) e a frente (a carta do Destino), em PNG do tamanho final. */
async function versoDaCarta(cor: string): Promise<Buffer> {
  const svg = `<svg width="${CW}" height="${CH}" xmlns="http://www.w3.org/2000/svg"><defs>${gradiente("v", ["#4B3F86", "#2A2152"])}
<mask id="lua"><rect width="${CW}" height="${CH}" fill="#000"/><circle cx="${CW / 2}" cy="${CH / 2}" r="34" fill="#fff"/><circle cx="${CW / 2 + 14}" cy="${CH / 2 - 8}" r="30" fill="#000"/></mask></defs>
<rect width="${CW}" height="${CH}" rx="16" fill="url(#v)" stroke="${cor}" stroke-width="5"/>
<rect x="10" y="10" width="${CW - 20}" height="${CH - 20}" rx="10" fill="none" stroke="#FFFFFF" stroke-opacity="0.5" stroke-width="1.5" stroke-dasharray="4 4"/>
<rect width="${CW}" height="${CH}" fill="#FFF3B0" mask="url(#lua)"/>
${estrela5(CW / 2 - 6, CH / 2 + 4, 9, "#FFFFFF", "#FFF3B0")}${brilho(30, 34, 7, "#FFFFFF", 0.9)}${brilho(CW - 32, CH - 40, 8, "#FFFFFF", 0.9)}</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
async function frenteDaCarta(c: CartaNaTela): Promise<Buffer> {
  const t: Tela = { cor: ESTILO_DA_RARIDADE[c.raridade].cor, escuro: "#3B2F4A", suave: "#6B5E78", pecas: [], svg: [] };
  await carta(t, c, "fr", 0, 0, CW, CH);
  const svg = `<svg width="${CW}" height="${CH}" xmlns="http://www.w3.org/2000/svg">${t.svg.join("")}</svg>`;
  return sharp(Buffer.from(svg)).composite(t.pecas).png().toBuffer();
}
const escala = (b: Buffer, w: number, h: number) => sharp(b).resize(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { fit: "fill" }).png().toBuffer();
async function faixa(s: string, tam: number, cor: string) {
  return linhaQueCabe(s, tam, L - 120, cor);
}

/**
 * O GIF da revelação: o céu, a constelação se desenhando, a carta de costas subindo, tremendo (o brilho já na cor da
 * raridade), o clarão (duplo no Mítico), a carta virando e a festa: raios, confete e pétalas; no Lendário e no Mítico,
 * estrelas cadentes. O último quadro fica parado. Falha devolve null (a tela mostra a carta parada).
 */
export async function animarRevelacao(rv: Revelacao): Promise<Buffer | null> {
  try {
    const e = ESTILO_DA_RARIDADE[rv.raridade];
    const alta = rv.raridade === "lendario" || rv.raridade === "mitico";
    const cores = rv.raridade === "mitico" ? PRISMA : [e.cor, tom(e.cor, 0.5), "#FFFFFF"];
    const curta = rv.raridade === "raro" || rv.raridade === "incomum";
    const [verso, frente, antes, titulo, sub] = await Promise.all([
      versoDaCarta(e.cor), frenteDaCarta(rv), faixa(rv.antes, 24, "#FFF3B0"), faixa(rv.titulo, 32, rv.raridade === "mitico" ? "#FFFFFF" : tom(e.cor, 0.55)),
      rv.sub ? faixa(rv.sub, 17, "#EDE6FF") : Promise.resolve(null),
    ]);
    const NC = curta ? 6 : 12; // chegada
    const NT = curta ? 3 : alta ? 10 : 7; // tremor
    const NF = rv.raridade === "mitico" ? 5 : 2; // clarão
    const NV = 6; // virar
    const NR = curta ? 12 : 22; // festa
    const total = NC + NT + NF + NV + NR;
    // O giro dos raios acumula quadro a quadro: calculado antes, para os quadros serem desenhados em paralelo.
    const giros: number[] = [];
    for (let q = 0, g = 0; q < total; q++) giros.push((g += q < NC ? 0.05 : q < NC + NT ? 0.18 : q < NC + NT + NF ? 0.15 : 0.12));
    const quadro = async (q: number): Promise<Buffer> => {
      const giro = giros[q]!;
      const pecas: sharp.OverlayOptions[] = [];
      let svgFrente = "";
      let forca = 0;
      let clarao = 0.3;
      let raios = false;
      let flash = 0;
      let corDosRaios: readonly string[] = ["#FFFFFF", "#D9D0FF"];
      const yTexto = (h: number) => FAIXA_Y + Math.round((60 - h) / 2);
      if (q < NC + NT) {
        const chegando = q < NC;
        const k = chegando ? q / Math.max(1, NC - 1) : (q - NC) / Math.max(1, NT - 1);
        const s = chegando ? 0.5 + 0.38 * ease(k) : 0.9 + 0.025 * Math.sin(q * 2.3);
        const dy = chegando ? (1 - ease(k)) * 120 : 0;
        const dx = chegando ? 0 : (q % 2 ? 1 : -1) * (2 + 5 * k);
        const pulso = chegando ? 0.2 * k : 0.5 + 0.5 * Math.abs(Math.sin(q * 1.4));
        clarao = chegando ? 0.2 + 0.3 * k : 0.5 + 0.5 * pulso;
        // O brilho só ganha a cor da raridade no tremor (a "dica" do que vem).
        const halo = chegando ? "#FFFFFF" : e.cor;
        if (!chegando && !curta) {
          raios = true;
          forca = 0.25 + 0.5 * k;
          corDosRaios = cores;
        }
        svgFrente += constelacaoDaChegada(chegando ? k : 1, tom(halo, 0.3));
        const w = CW * s;
        const h = CH * s;
        svgFrente += `<rect x="${CX - w / 2 - 10 + dx}" y="${CY - h / 2 - 10 + dy}" width="${w + 20}" height="${h + 20}" rx="22" fill="${halo}" opacity="${(0.25 + 0.45 * pulso).toFixed(2)}"/>`;
        pecas.push({ input: await escala(verso, w, h), left: Math.round(CX - w / 2 + dx), top: Math.round(CY - h / 2 + dy) });
        pecas.push({ input: antes.input, left: Math.round(CX - antes.w / 2), top: yTexto(antes.h) });
      } else if (q < NC + NT + NF) {
        const k = q - NC - NT;
        flash = rv.raridade === "mitico" ? [1, 0.4, 1, 0.6, 0.3][k] ?? 0.3 : k === 0 ? 1 : 0.7;
        raios = !curta;
        forca = 1;
        clarao = 1;
        corDosRaios = cores;
      } else {
        const k = q - NC - NT - NF;
        raios = !curta || k > NV;
        forca = curta ? 0.6 : 1;
        clarao = 1;
        corDosRaios = cores;
        if (k < NV) {
          // Virando: encolhe na largura (verso) e abre (frente).
          const meio = NV / 2;
          const sx = k < meio ? 1 - k / meio : (k - meio) / meio;
          const w = Math.max(2, CW * 0.95 * sx);
          pecas.push({ input: await escala(k < meio ? verso : frente, w, CH * 0.95), left: Math.round(CX - w / 2), top: Math.round(CY - (CH * 0.95) / 2) });
          flash = k < 2 ? 0.25 : 0;
        } else {
          const kk = k - NV;
          const s = 1 + 0.14 * Math.exp(-kk / 3) * Math.cos(kk * 1.25);
          const w = CW * s;
          const h = CH * s;
          svgFrente += `<rect x="${CX - w / 2 - 14}" y="${CY - h / 2 - 14}" width="${w + 28}" height="${h + 28}" rx="24" fill="${e.cor}" opacity="0.45"/>`;
          pecas.push({ input: await escala(frente, w, h), left: Math.round(CX - w / 2), top: Math.round(CY - h / 2) });
          svgFrente += festa(kk, cores, alta);
          if (kk >= 1) {
            const ss = kk === 1 ? 1.3 : kk === 2 ? 1.1 : 1;
            const tw = titulo.w * ss;
            const th = titulo.h * ss;
            const bloco = titulo.h + (sub && kk >= 4 ? sub.h + 4 : 0);
            const yb = FAIXA_Y + Math.round((60 - bloco) / 2);
            pecas.push({ input: ss === 1 ? titulo.input : await escala(titulo.input, tw, th), left: Math.round(CX - tw / 2), top: Math.max(0, Math.round(yb - (th - titulo.h) / 2)) });
            if (sub && kk >= 4) pecas.push({ input: sub.input, left: Math.round(CX - sub.w / 2), top: yb + titulo.h + 4 });
          }
        }
      }
      const borda = rv.raridade === "mitico" ? `url(#mb)` : e.cor;
      const defsMb = rv.raridade === "mitico" ? `<defs>${gradiente("mb", PRISMA)}</defs>` : "";
      const fundo = `<svg width="${L}" height="${AL}" xmlns="http://www.w3.org/2000/svg">${ceu(corDosRaios, giro, forca, clarao, q, raios)}${svgFrente}</svg>`;
      const moldura = `<svg width="${L}" height="${AL}" xmlns="http://www.w3.org/2000/svg">${defsMb}<rect x="40" y="${FAIXA_Y}" width="${L - 80}" height="60" rx="22" fill="#120E26" fill-opacity="0.7"/><rect x="4" y="4" width="${L - 8}" height="${AL - 8}" rx="24" fill="none" stroke="${borda}" stroke-width="6"/></svg>`;
      // Ordem: céu → carta → faixa e moldura → texto da faixa → clarão (cobre tudo).
      const textos = pecas.filter((p) => (p.top as number) >= FAIXA_Y - 20);
      const resto = pecas.filter((p) => !textos.includes(p));
      const branco = flash > 0 ? [{ input: Buffer.from(`<svg width="${L}" height="${AL}"><rect width="${L}" height="${AL}" fill="#FFFFFF" opacity="${flash.toFixed(2)}"/></svg>`) }] : [];
      return sharp(Buffer.from(fundo)).composite([...resto, { input: Buffer.from(moldura) }, ...textos, ...branco]).png().toBuffer();
    };
    const quadros: Buffer[] = [];
    for (let q = 0; q < total; q += 8) quadros.push(...(await Promise.all(Array.from({ length: Math.min(8, total - q) }, (_, n) => quadro(q + n)))));
    // Cada quadro dura 70 ms; o último fica 4 s (o GIF toca uma vez).
    const delay = quadros.map((_, i) => (i === quadros.length - 1 ? 4000 : 70));
    return await sharp(quadros, { join: { animated: true } }).gif({ delay, loop: 1, effort: 1, dither: 0, colours: 128 }).toBuffer();
  } catch (e) {
    console.error("Animação do Destino:", e);
    return null;
  }
}

// ---------------- O pacote de 10 em GIF ----------------

/**
 * A revelação do PACOTE DE 10 (pedido do dono, 30/11/2026: "quando eu rolo 10x só mostra a animação de 1 Destino"): as 10
 * cartas chegam de costas numa grade 5 × 2 e viram uma atrás da outra; a MELHOR fica por último, treme no brilho da raridade,
 * o céu clareia e ela vira com a festa e o nome na faixa. `melhor` = o índice dela em `cartas`.
 */
export async function animarPacote(cartas: readonly CartaNaTela[], melhor: number, antes: string): Promise<Buffer | null> {
  try {
    const top = cartas[melhor]!;
    const e = ESTILO_DA_RARIDADE[top.raridade];
    const alta = top.raridade === "lendario" || top.raridade === "mitico";
    const cores = top.raridade === "mitico" ? PRISMA : [e.cor, tom(e.cor, 0.5), "#FFFFFF"];
    const W = 96, H = 134, GAP = 12;
    const x0 = (L - (5 * W + 4 * GAP)) / 2, y0 = 26;
    const pos = cartas.map((_, i) => ({ x: x0 + (i % 5) * (W + GAP), y: y0 + Math.floor(i / 5) * (H + GAP) }));
    const [verso, frentes, faixaAntes, titulo, sub] = await Promise.all([
      versoDaCarta("#B48CFF").then((b) => escala(b, W, H)),
      Promise.all(cartas.map((c) => frenteDaCarta(c).then((b) => escala(b, W, H)))),
      faixa(antes, 22, "#FFF3B0"),
      faixa(`${e.nome.toUpperCase()}!`, 30, top.raridade === "mitico" ? "#FFFFFF" : tom(e.cor, 0.55)),
      faixa(top.nome, 17, "#EDE6FF"),
    ]);
    // A ordem de virar: todas menos a melhor (na ordem da grade) e ela no fim.
    const ordem = [...cartas.keys()].filter((i) => i !== melhor);
    const NC = 6, PASSO = 2, NV = 4;
    const fimDasOutras = NC + Math.max(0, ordem.length - 1) * PASSO + NV;
    const NT = alta ? 9 : 6, NF = top.raridade === "mitico" ? 4 : 2, NR = alta ? 20 : 14;
    const total = fimDasOutras + NT + NF + NV + NR;
    const giros: number[] = [];
    for (let q = 0, g = 0; q < total; q++) giros.push((g += q < fimDasOutras ? 0.04 : 0.14));
    const quadro = async (q: number): Promise<Buffer> => {
      const pecas: sharp.OverlayOptions[] = [];
      let svgFrente = "";
      let raios = false, forca = 0, clarao = 0.35, flash = 0;
      let corDosRaios: readonly string[] = ["#FFFFFF", "#D9D0FF"];
      const tempoDaMelhor = q - fimDasOutras;
      for (const [i, c] of cartas.entries()) {
        const p = pos[i]!;
        if (q < NC) {
          // Chegando: descem e aparecem, uma fileira depois da outra.
          const k = Math.min(1, Math.max(0, (q - Math.floor(i / 5)) / (NC - 2)));
          if (k <= 0) continue;
          pecas.push({ input: verso, left: Math.round(p.x), top: Math.round(p.y - (1 - ease(k)) * 40) });
          continue;
        }
        const inicio = i === melhor ? fimDasOutras + NT + NF : NC + ordem.indexOf(i) * PASSO;
        const k = q - inicio;
        if (i === melhor && tempoDaMelhor >= 0 && tempoDaMelhor < NT) {
          // A melhor treme com o brilho da raridade (a "dica").
          const dx = (q % 2 ? 1 : -1) * (1 + 3 * (tempoDaMelhor / NT));
          svgFrente += `<rect x="${p.x - 7 + dx}" y="${p.y - 7}" width="${W + 14}" height="${H + 14}" rx="16" fill="${e.cor}" opacity="${(0.35 + 0.4 * Math.abs(Math.sin(q * 1.3))).toFixed(2)}"/>`;
          pecas.push({ input: verso, left: Math.round(p.x + dx), top: Math.round(p.y) });
          continue;
        }
        if (k < 0) {
          pecas.push({ input: verso, left: Math.round(p.x), top: Math.round(p.y) });
          continue;
        }
        if (k < NV) {
          const meio = NV / 2;
          const sx = k < meio ? 1 - k / meio : (k - meio) / meio;
          const w = Math.max(2, W * sx);
          pecas.push({ input: await escala(k < meio ? verso : frentes[i]!, w, H), left: Math.round(p.x + (W - w) / 2), top: Math.round(p.y) });
          continue;
        }
        // Virada: a carta fica; a melhor ganha a moldura de luz, as raras um brilho leve.
        if (i === melhor) svgFrente += `<rect x="${p.x - 8}" y="${p.y - 8}" width="${W + 16}" height="${H + 16}" rx="16" fill="${e.cor}" opacity="0.55"/>`;
        else if (c.raridade !== "incomum") svgFrente += `<rect x="${p.x - 4}" y="${p.y - 4}" width="${W + 8}" height="${H + 8}" rx="14" fill="${ESTILO_DA_RARIDADE[c.raridade].cor}" opacity="0.35"/>`;
        pecas.push({ input: frentes[i]!, left: Math.round(p.x), top: Math.round(p.y) });
      }
      // O céu: antes do clarão, calmo; a melhor tremendo acende os raios; depois do clarão, a festa.
      if (tempoDaMelhor >= 0 && tempoDaMelhor < NT) {
        raios = alta; forca = 0.3 + 0.5 * (tempoDaMelhor / NT); corDosRaios = cores; clarao = 0.7;
      } else if (tempoDaMelhor >= NT && tempoDaMelhor < NT + NF) {
        const k = tempoDaMelhor - NT;
        flash = top.raridade === "mitico" ? [1, 0.5, 0.9, 0.3][k] ?? 0.3 : k === 0 ? 0.9 : 0.5;
        raios = true; forca = 1; clarao = 1; corDosRaios = cores;
      } else if (tempoDaMelhor >= NT + NF) {
        const kk = tempoDaMelhor - NT - NF - NV;
        raios = alta || kk > 0; forca = alta ? 1 : 0.5; clarao = 1; corDosRaios = cores;
        if (kk >= 0) svgFrente += festa(kk, cores, alta);
      }
      const yTexto = (h: number) => FAIXA_Y + Math.round((60 - h) / 2);
      if (tempoDaMelhor < NT + NF + NV) pecas.push({ input: faixaAntes.input, left: Math.round(CX - faixaAntes.w / 2), top: yTexto(faixaAntes.h) });
      else {
        const bloco = titulo.h + sub.h + 4;
        const yb = FAIXA_Y + Math.round((60 - bloco) / 2);
        pecas.push({ input: titulo.input, left: Math.round(CX - titulo.w / 2), top: yb });
        pecas.push({ input: sub.input, left: Math.round(CX - sub.w / 2), top: yb + titulo.h + 4 });
      }
      const borda = top.raridade === "mitico" ? `url(#mb)` : e.cor;
      const defsMb = top.raridade === "mitico" ? `<defs>${gradiente("mb", PRISMA)}</defs>` : "";
      const fundo = `<svg width="${L}" height="${AL}" xmlns="http://www.w3.org/2000/svg">${ceu(corDosRaios, giros[q]!, forca, clarao, q, raios)}${svgFrente}</svg>`;
      const moldura = `<svg width="${L}" height="${AL}" xmlns="http://www.w3.org/2000/svg">${defsMb}<rect x="40" y="${FAIXA_Y}" width="${L - 80}" height="60" rx="22" fill="#120E26" fill-opacity="0.7"/><rect x="4" y="4" width="${L - 8}" height="${AL - 8}" rx="24" fill="none" stroke="${borda}" stroke-width="6"/></svg>`;
      const textos = pecas.filter((p) => (p.top as number) >= FAIXA_Y - 20);
      const resto = pecas.filter((p) => !textos.includes(p));
      const branco = flash > 0 ? [{ input: Buffer.from(`<svg width="${L}" height="${AL}"><rect width="${L}" height="${AL}" fill="#FFFFFF" opacity="${flash.toFixed(2)}"/></svg>`) }] : [];
      return sharp(Buffer.from(fundo)).composite([...resto, { input: Buffer.from(moldura) }, ...textos, ...branco]).png().toBuffer();
    };
    const quadros: Buffer[] = [];
    for (let q = 0; q < total; q += 8) quadros.push(...(await Promise.all(Array.from({ length: Math.min(8, total - q) }, (_, n) => quadro(q + n)))));
    const delay = quadros.map((_, i) => (i === quadros.length - 1 ? 4000 : 70));
    return await sharp(quadros, { join: { animated: true } }).gif({ delay, loop: 1, effort: 1, dither: 0, colours: 128 }).toBuffer();
  } catch (e) {
    console.error("Animação do pacote de Destinos:", e);
    return null;
  }
}
