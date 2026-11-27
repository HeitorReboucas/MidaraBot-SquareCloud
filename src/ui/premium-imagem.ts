// 💎 PREMIUM em imagem (pedido do dono, 27/11/2026), deitada como a do /perfil, no kit de painel-kit.ts. Os dados chegam
// prontos de src/sistemas/premium.ts (este arquivo não lê sistema nenhum).
//   - desenharLojaPremium: a vitrine dos 4 rolls (ícone, preço em Onyra, o que faz e se dá para rolar agora), a tabela das
//     chances das raças (roll comum → 🌟 premium, com as estrelas da raridade) e o personagem de hoje (retrato, raça, potencial).
//   - desenharResultadoPremium: o roll REVELADO como carta de gacha (moldura pela raridade: comum na cor pessoal, rara em
//     lilás com brilhos, raríssima dourada com raios), e ao lado o "ATUAL × NOVO" (raça e os 4 atributos, atual / potencial,
//     com ▲ ▼ do que muda), para a escolha ficar fácil.

import { brilho, sakura, tom } from "./banner.ts";
import { escrever, escreverDireita, escreverParagrafo, linhaQueCabe, porIcone, recorte, type Tela } from "./celular-kit.ts";
import { LARGURA, PAD, UTIL, VERDE, VERMELHO, barraSvg, cabecalho, cartao, fechar, larguraDaPilula, novaTela, pilula } from "./painel-kit.ts";

/** A raridade da raça (pela chance) ou, no roll de potencial, a sorte do sorteio. */
export type Raridade = "comum" | "rara" | "rarissima";
export interface RacaNaTela { emoji: string; nome: string; raridade: Raridade }
export interface ProdutoNaLoja {
  emoji: string;
  nome: string;
  preco: number;
  texto: string;
  /** Por que não dá para rolar agora ("só até o nível 10", "falta 💎 120"); null = pode. */
  trava: string | null;
}
export interface ChanceNaTela extends RacaNaTela { comum: number; premium: number }
export interface AtributoNaLoja { emoji: string; nome: string; valor: number }
export interface LojaPremium {
  gemas: number;
  produtos: readonly ProdutoNaLoja[];
  chances: readonly ChanceNaTela[];
  /** O personagem de hoje; null = sem ficha aprovada. */
  personagem: { nome: string; foto: string | null; raca: RacaNaTela; nivel: number; potencial: readonly AtributoNaLoja[] } | null;
  /** A linha de baixo (de onde vem a Onyra). */
  rodape: string;
  /** A linha à direita do título das chances ("roll comum → Roll premium ・ raça só até o nível 10"). */
  subDasChances: string;
}

export interface LinhaDoRoll { emoji: string; nome: string; atual: number; potencial: number }
export interface LadoDoRoll { raca: RacaNaTela; atributos: readonly LinhaDoRoll[] }
export interface ResultadoPremium {
  produto: { emoji: string; nome: string };
  gemas: number;
  /** Roll de raça (mostra a linha da raça no ATUAL × NOVO). */
  ehRaca: boolean;
  /** A carta: o emoji grande, o título, a linha de baixo, o selo e a raridade (a moldura). */
  carta: { emoji: string; titulo: string; sub: string; selo: string; raridade: Raridade };
  atual: LadoDoRoll;
  novo: LadoDoRoll;
  /** Roll de um atributo só: o nome dele (as outras linhas ficam apagadas). */
  destaque?: string;
  /** O que acontece se ficar com o novo. */
  nota: string;
}

const ESTRELAS: Record<Raridade, number> = { comum: 1, rara: 2, rarissima: 3 };
const OURO = "#E0A526";
const LILAS = "#8C7BE8";
/** A cor da raridade (a da comum é a cor pessoal). */
const corDa = (t: Tela, r: Raridade) => (r === "rarissima" ? OURO : r === "rara" ? LILAS : t.cor);

/** Estrela de 5 pontas centrada em (x, y). */
function estrela(x: number, y: number, r: number, cor: string, borda = "#FFFFFF"): string {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`;
  }).join(" ");
  return `<polygon points="${pts}" fill="${cor}" stroke="${borda}" stroke-width="1.5" stroke-linejoin="round"/>`;
}
/** As estrelas da raridade (1 a 3), centradas em x. */
function estrelas(t: Tela, r: Raridade, cx: number, y: number, raio: number, apagada = "#E6DCE2"): void {
  const passo = raio * 2.3;
  for (let n = 0; n < 3; n++) t.svg.push(estrela(cx + (n - 1) * passo, y, raio, n < ESTRELAS[r] ? corDa(t, r) : apagada));
}

/** Texto centrado em cx. */
async function centro(t: Tela, s: string, tam: number, cor: string, cx: number, y: number, max: number): Promise<number> {
  const r = await linhaQueCabe(s, tam, max, cor);
  t.pecas.push({ input: r.input, left: Math.round(cx - r.w / 2), top: Math.round(y) });
  return r.h;
}

/** Retrato redondo com aro. */
async function retrato(t: Tela, foto: string | null, emoji: string, cx: number, cy: number, raio: number, aro: string): Promise<void> {
  t.svg.push(`<circle cx="${cx}" cy="${cy}" r="${raio + 5}" fill="${aro}"/>`);
  const img = await recorte(foto, emoji, t.cor, raio * 2, raio * 2, raio);
  t.pecas.push({ input: img, left: Math.round(cx - raio), top: Math.round(cy - raio) });
}

const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const gemas = (n: number) => n.toLocaleString("pt-BR");

// ---------------- 💎 A vitrine ----------------

export async function desenharLojaPremium(corNumero: number, d: LojaPremium): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, "💎", "Premium", "rolls do personagem ・ você vê o resultado e escolhe qual fica", [{ emoji: "💎", texto: `${gemas(d.gemas)} Onyra` }])) + 20;

  // Os 4 rolls, lado a lado.
  const gap = 16;
  const n = d.produtos.length;
  const l = (UTIL - gap * (n - 1)) / n;
  const a = 290;
  for (const [k, p] of d.produtos.entries()) {
    const x = PAD + k * (l + gap);
    const pode = !p.trava;
    t.svg.push(cartao(t, x, y, l, a, 26, pode ? tom(t.cor, 0.45) : undefined));
    // Brilho atrás do ícone.
    t.svg.push(`<circle cx="${x + 54}" cy="${y + 54}" r="40" fill="${pode ? tom(t.cor, 0.8) : "#F1ECEF"}"/>`);
    await porIcone(t, p.emoji, 60, x + 24, y + 24, !pode);
    const pl = await larguraDaPilula("💎", gemas(p.preco), 22, 44);
    await pilula(t, "💎", gemas(p.preco), x + l - 18 - pl, y + 32, { tam: 22, altura: 44, fundo: pode ? tom(t.cor, 0.78) : "#F1ECEF" });
    const hNome = await escreverParagrafo(t, p.nome, 22, t.escuro, x + 22, y + 104, l - 40, 56);
    await escreverParagrafo(t, p.texto, 16, t.suave, x + 22, y + 108 + hNome + 6, l - 40, a - (108 + hNome + 6) - 62);
    if (pode) await pilula(t, "✨", "pode rolar", x + 20, y + a - 50, { tam: 16, altura: 34, fundo: "#E3F4E8", cor: VERDE });
    else await pilula(t, "🔒", p.trava!, x + 20, y + a - 50, { tam: 16, altura: 34, fundo: "#FBE6EA", cor: VERMELHO, max: l - 90 });
  }
  y += a + 18;

  // As chances das raças e o personagem de hoje.
  const ab = 268;
  const lc = 728;
  t.svg.push(cartao(t, PAD, y, lc, ab, 26));
  await porIcone(t, "🌟", 34, PAD + 22, y + 16);
  await escrever(t, "Chances das raças", 23, t.escuro, PAD + 64, y + 20, 340);
  await escreverDireita(t, d.subDasChances, 17, t.suave, PAD + lc - 24, y + 26, lc - 330);
  const colunas = 2;
  const lCel = (lc - 48 - 16) / colunas;
  const linhas = Math.ceil(d.chances.length / colunas);
  const aCel = Math.min(62, (ab - 76) / Math.max(1, linhas));
  for (const [k, c] of d.chances.entries()) {
    const cx = PAD + 24 + (k % colunas) * (lCel + 16);
    const cy = y + 68 + Math.floor(k / colunas) * aCel;
    const cor = corDa(t, c.raridade);
    t.svg.push(`<rect x="${cx}" y="${cy}" width="${lCel}" height="${aCel - 8}" rx="16" fill="${c.raridade === "comum" ? "#FBF7F9" : tom(cor, 0.88)}"/>`);
    await porIcone(t, c.emoji, 34, cx + 12, cy + (aCel - 8) / 2 - 17);
    const prem = await linhaQueCabe(pct(c.premium), 22, 90, cor === t.cor ? t.escuro : tom(cor, -0.35));
    t.pecas.push({ input: prem.input, left: Math.round(cx + lCel - 14 - prem.w), top: Math.round(cy + (aCel - 8) / 2 - prem.h / 2) });
    const xSeta = cx + lCel - 14 - prem.w - 28;
    t.svg.push(`<path d="M${xSeta} ${cy + (aCel - 8) / 2} h16 m-6 -6 l6 6 l-6 6" fill="none" stroke="${t.suave}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`);
    const com = await linhaQueCabe(pct(c.comum), 17, 70, "#A898A2");
    t.pecas.push({ input: com.input, left: Math.round(xSeta - 8 - com.w), top: Math.round(cy + (aCel - 8) / 2 - com.h / 2) });
    await escrever(t, c.nome, 19, t.escuro, cx + 56, cy + 7, xSeta - 8 - com.w - (cx + 56) - 10);
    estrelas(t, c.raridade, cx + 56 + 16, cy + aCel - 21, 7);
  }

  // Hoje.
  const xh = PAD + lc + 16;
  const lh = UTIL - lc - 16;
  t.svg.push(cartao(t, xh, y, lh, ab, 26));
  if (d.personagem) {
    const p = d.personagem;
    await retrato(t, p.foto, p.raca.emoji, xh + 66, y + 70, 44, corDa(t, p.raca.raridade));
    await escrever(t, `Hoje ・ nível ${p.nivel}`, 16, t.suave, xh + 128, y + 22, lh - 150);
    await escrever(t, p.nome, 23, t.escuro, xh + 128, y + 42, lh - 150);
    const pr = await pilula(t, p.raca.emoji, p.raca.nome, xh + 128, y + 78, { tam: 16, altura: 32, max: 160 });
    estrelas(t, p.raca.raridade, xh + 128 + pr + 32, y + 94, 7);
    await escrever(t, "potencial (o máximo de cada atributo)", 15, t.suave, xh + 24, y + 134, lh - 48);
    const lp = (lh - 48 - 12) / 2;
    for (const [k, at] of p.potencial.entries()) {
      const px = xh + 24 + (k % 2) * (lp + 12);
      const py = y + 162 + Math.floor(k / 2) * 48;
      t.svg.push(`<rect x="${px}" y="${py}" width="${lp}" height="40" rx="14" fill="${tom(t.cor, 0.86)}"/>`);
      await porIcone(t, at.emoji, 26, px + 10, py + 7);
      await escrever(t, at.nome, 17, t.escuro, px + 42, py + 10, lp - 90);
      await escreverDireita(t, String(at.valor), 22, t.escuro, px + lp - 12, py + 7);
    }
  } else {
    t.svg.push(sakura(xh + lh - 40, y + 40, 18, 15, tom(t.cor, 0.45), "#FFFFFF", 0.8));
    await porIcone(t, "📝", 76, xh + lh / 2 - 38, y + 46);
    await escreverParagrafo(t, "Os rolls são do personagem: primeiro tenha uma ficha aprovada no canal de criação de fichas.", 19, t.escuro, xh + 28, y + 140, lh - 56, 90);
  }
  y += ab + 14;
  await centro(t, d.rodape, 17, t.suave, LARGURA / 2, y, UTIL - 40);
  return fechar(t, y + 50);
}

// ---------------- 🎲 O resultado ----------------

/** A carta revelada: moldura, raios e brilhos pela raridade. */
async function carta(t: Tela, c: ResultadoPremium["carta"], x: number, y: number, l: number, a: number): Promise<void> {
  const cor = corDa(t, c.raridade);
  const cx = x + l / 2;
  const id = `carta-${c.raridade}`;
  const borda = c.raridade === "rarissima"
    ? `<linearGradient id="${id}-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3B0"/><stop offset="0.45" stop-color="${OURO}"/><stop offset="0.7" stop-color="#FFE07A"/><stop offset="1" stop-color="#B9801A"/></linearGradient>`
    : c.raridade === "rara"
      ? `<linearGradient id="${id}-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#D9D0FF"/><stop offset="0.5" stop-color="${LILAS}"/><stop offset="1" stop-color="#7FD3FF"/></linearGradient>`
      : `<linearGradient id="${id}-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tom(t.cor, 0.3)}"/><stop offset="1" stop-color="${t.cor}"/></linearGradient>`;
  const miolo = `<linearGradient id="${id}-m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tom(cor, c.raridade === "comum" ? 0.8 : 0.72)}"/><stop offset="0.6" stop-color="#FFFFFF"/></linearGradient>`;
  const halo = `<radialGradient id="${id}-h"><stop offset="0" stop-color="${tom(cor, 0.35)}" stop-opacity="0.9"/><stop offset="1" stop-color="${tom(cor, 0.6)}" stop-opacity="0"/></radialGradient>`;
  t.svg.push(`<defs>${borda}${miolo}${halo}</defs>`);
  // O brilho em volta (rara e raríssima).
  if (c.raridade !== "comum") t.svg.push(`<rect x="${x - 14}" y="${y - 14}" width="${l + 28}" height="${a + 28}" rx="40" fill="${tom(cor, 0.55)}" opacity="${c.raridade === "rarissima" ? 0.55 : 0.35}"/>`);
  t.svg.push(`<rect x="${x}" y="${y + 6}" width="${l}" height="${a}" rx="30" fill="${tom(t.cor, -0.62)}" opacity="0.14"/>`,
    `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="30" fill="url(#${id}-b)"/>`,
    `<rect x="${x + 12}" y="${y + 12}" width="${l - 24}" height="${a - 24}" rx="22" fill="url(#${id}-m)"/>`,
    `<rect x="${x + 20}" y="${y + 20}" width="${l - 40}" height="${a - 40}" rx="18" fill="none" stroke="${tom(cor, 0.3)}" stroke-width="2" stroke-dasharray="6 6"/>`);
  // Raios atrás do emoji.
  const ey = y + 150;
  if (c.raridade !== "comum") {
    const raios = c.raridade === "rarissima" ? 16 : 10;
    const R = l / 2 - 26;
    const fatias = Array.from({ length: raios }, (_, i) => {
      const a0 = (i / raios) * Math.PI * 2;
      const a1 = a0 + Math.PI / raios;
      return `<path d="M${cx} ${ey} L${(cx + Math.cos(a0) * R).toFixed(1)} ${(ey + Math.sin(a0) * R).toFixed(1)} L${(cx + Math.cos(a1) * R).toFixed(1)} ${(ey + Math.sin(a1) * R).toFixed(1)} Z" fill="${tom(cor, 0.4)}" opacity="0.35"/>`;
    }).join("");
    t.svg.push(`<g>${fatias}</g>`);
  }
  t.svg.push(`<circle cx="${cx}" cy="${ey}" r="${l / 2 - 40}" fill="url(#${id}-h)"/>`);
  // Brilhos espalhados.
  const nBrilhos = ESTRELAS[c.raridade] * 2;
  const lugares = [[0.16, 0.12], [0.84, 0.2], [0.12, 0.48], [0.88, 0.5], [0.22, 0.3], [0.8, 0.08]];
  for (const [bx, by] of lugares.slice(0, nBrilhos)) t.svg.push(brilho(x + l * bx!, y + a * by!, c.raridade === "rarissima" ? 13 : 10, "#FFFFFF", 0.95));
  // O selo no topo.
  const selo = await linhaQueCabe(c.selo, 17, l - 90, "#FFFFFF", 2);
  const ls = selo.w + 40;
  t.svg.push(`<rect x="${cx - ls / 2}" y="${y - 16}" width="${ls}" height="36" rx="18" fill="${c.raridade === "comum" ? t.escuro : tom(cor, -0.25)}" stroke="#FFFFFF" stroke-width="3"/>`);
  t.pecas.push({ input: selo.input, left: Math.round(cx - selo.w / 2), top: Math.round(y + 2 - selo.h / 2) });
  await porIcone(t, c.emoji, 150, cx - 75, ey - 75);
  estrelas(t, c.raridade, cx, y + 266, 13);
  await centro(t, c.titulo, 32, t.escuro, cx, y + 292, l - 50);
  // A linha de baixo em linhas centradas (uma por "・").
  for (const [n, parte] of c.sub.split(/\s*・\s*/).slice(0, 3).entries()) await centro(t, parte, 18, t.suave, cx, y + 344 + n * 28, l - 60);
  // "NOVO!" no pé da carta.
  const novo = await linhaQueCabe("NOVO!", 20, 200, "#FFFFFF", 3);
  t.svg.push(`<rect x="${cx - 70}" y="${y + a - 62}" width="140" height="40" rx="20" fill="${c.raridade === "comum" ? t.cor : cor}"/>`);
  t.pecas.push({ input: novo.input, left: Math.round(cx - novo.w / 2), top: Math.round(y + a - 42 - novo.h / 2) });
}

export async function desenharResultadoPremium(corNumero: number, d: ResultadoPremium): Promise<Buffer> {
  const t = novaTela(corNumero);
  const y0 = (await cabecalho(t, d.produto.emoji, `Resultado: ${d.produto.nome}`, "a opção que você deixar não volta: escolha com calma", [{ emoji: "💎", texto: `${gemas(d.gemas)} Onyra` }])) + 34;
  const lc = 352;
  const ac = 520;
  await carta(t, d.carta, PAD + 6, y0, lc - 12, ac);

  // ATUAL × NOVO.
  const xt = PAD + lc + 20;
  const lt = UTIL - lc - 20;
  const at = ac;
  t.svg.push(cartao(t, xt, y0, lt, at, 28));
  const xRotulo = xt + 24;
  const xAtual = xt + 230;
  const xNovo = xt + 480;
  const lCol = 230;
  await escrever(t, "ATUAL", 18, t.suave, xAtual, y0 + 20, lCol, 2);
  t.svg.push(`<rect x="${xNovo - 12}" y="${y0 + 12}" width="${lt - (xNovo - xt) - 12}" height="${at - 24}" rx="20" fill="${tom(t.cor, 0.86)}"/>`);
  await escrever(t, "NOVO", 18, t.escuro, xNovo, y0 + 20, lCol, 2);
  t.svg.push(`<path d="M${xNovo - 40} ${y0 + 31} h18 m-7 -7 l7 7 l-7 7" fill="none" stroke="${t.suave}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`);

  const linhas = (d.ehRaca ? 1 : 0) + d.novo.atributos.length;
  const topo = y0 + 58;
  const pe = 78;
  const passo = Math.min(100, (at - 58 - pe) / Math.max(1, linhas));
  let yy = topo;
  const traco = (yl: number) => t.svg.push(`<path d="M${xt + 20} ${yl} H${xNovo - 24}" stroke="${tom(t.cor, 0.75)}" stroke-width="2" stroke-dasharray="4 6"/>`);
  if (d.ehRaca) {
    await porIcone(t, "🧬", 34, xRotulo, yy + passo / 2 - 17);
    await escrever(t, "Raça", 20, t.escuro, xRotulo + 44, yy + passo / 2 - 13, 150);
    for (const [lado, xx] of [[d.atual, xAtual], [d.novo, xNovo]] as const) {
      await porIcone(t, lado.raca.emoji, 40, xx, yy + passo / 2 - 26);
      await escrever(t, lado.raca.nome, 21, t.escuro, xx + 50, yy + passo / 2 - 26, lCol - 60);
      estrelas(t, lado.raca.raridade, xx + 50 + 16, yy + passo / 2 + 13, 8);
    }
    yy += passo;
    traco(yy);
  }
  // Uma escala só para as barras (o maior potencial dos dois lados).
  const escala = Math.max(1, ...d.atual.atributos.map((x) => x.potencial), ...d.novo.atributos.map((x) => x.potencial));
  for (const [k, novo] of d.novo.atributos.entries()) {
    const velho = d.atual.atributos[k]!;
    const apagado = !!d.destaque && d.destaque !== novo.nome;
    const tinta = apagado ? "#B8AAB3" : t.escuro;
    if (d.destaque === novo.nome) t.svg.push(`<rect x="${xt + 12}" y="${yy + 4}" width="${lt - 24}" height="${passo - 8}" rx="16" fill="none" stroke="${t.cor}" stroke-width="3"/>`);
    await porIcone(t, novo.emoji, 34, xRotulo, yy + passo / 2 - 17, apagado);
    await escrever(t, novo.nome, 20, tinta, xRotulo + 44, yy + passo / 2 - 13, 150);
    for (const [v, xx, ehNovo] of [[velho, xAtual, false], [novo, xNovo, true]] as const) {
      const num = await escrever(t, `${v.atual} / ${v.potencial}`, 24, tinta, xx, yy + passo / 2 - 24, 110);
      t.svg.push(barraSvg(xx, yy + passo / 2 + 10, lCol - 60, 12, v.potencial / escala, apagado ? "#E2D8DE" : tom(t.cor, 0.5), "#F1ECEF"),
        barraSvg(xx, yy + passo / 2 + 10, lCol - 60, 12, v.atual / escala, apagado ? "#CFC2CA" : t.cor, "none"));
      if (!ehNovo) continue;
      const dif = novo.potencial - velho.potencial;
      if (apagado) {
        await escrever(t, "não muda", 15, "#B8AAB3", xx + num.w + 14, yy + passo / 2 - 18, 100);
        continue;
      }
      const s = dif > 0 ? `▲ +${dif}` : dif < 0 ? `▼ −${-dif}` : "=";
      const cor = dif > 0 ? VERDE : dif < 0 ? VERMELHO : t.suave;
      await pilula(t, null, s, xx + num.w + 12, yy + passo / 2 - 25, { tam: 17, altura: 30, fundo: dif > 0 ? "#E3F4E8" : dif < 0 ? "#FBE6EA" : "#FFFFFF", cor });
    }
    yy += passo;
    if (k < d.novo.atributos.length - 1) traco(yy);
  }
  // A nota (o que acontece se ficar com o novo).
  const yn = y0 + at - pe + 6;
  t.svg.push(`<path d="M${xt + 20} ${yn - 8} H${xNovo - 24}" stroke="${tom(t.cor, 0.6)}" stroke-width="2"/>`);
  await porIcone(t, "💡", 26, xt + 22, yn + 6);
  await escreverParagrafo(t, d.nota, 16, t.suave, xt + 58, yn + 4, xNovo - xt - 90, pe - 14);
  await escrever(t, "atual / potencial", 14, t.suave, xNovo, y0 + at - 40, lCol);
  return fechar(t, y0 + ac + 34);
}
