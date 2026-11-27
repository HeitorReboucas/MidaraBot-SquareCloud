// 🛒 BALCÃO DAS LOJAS em imagem (pedido do dono, 27/11/2026: as telas de texto viram imagem, deitadas como a do /perfil).
// Os dados chegam prontos de src/sistemas/compras.ts (este arquivo não lê sistema nenhum; preço e estoque vêm de lojas.ts lá).
//   - desenharVitrine: a FACHADA (placa com o emoji e o nome da loja, os saldos e o toldo listrado) e a VITRINE de vidro com
//     prateleiras: cada produto em pé na prateleira (a arte do item), a etiqueta de preço pendurada na borda, o estoque num
//     selinho, o "20+" das bebidas alcoólicas e o carimbo ESGOTADO quando acaba.
//   - desenharNota: o item no balcão (a arte grande, raridade, o que faz, estoque) ao lado do CUPOM da compra (quantidade ×
//     preço, total, valor por extenso e de onde sai o dinheiro, com o saldo depois). Serve à escolha da quantidade
//     ("orçamento") e à confirmação.

import sharp from "sharp";
import { brilho, sakura, texto, tom } from "./banner.ts";
import { escrever, escreverDireita, escreverParagrafo, icone, linhaQueCabe, porIcone, type Tela } from "./celular-kit.ts";
import { RARIDADE, type RaridadeNaGrade } from "./mochila-imagem.ts";
import { LARGURA, PAD, UTIL, VERDE, VERMELHO, cartao, fechar, larguraDaPilula, novaTela, pilula } from "./painel-kit.ts";

export interface Saldo { emoji: string; texto: string }

export interface ProdutoNaVitrine {
  emoji: string;
  nome: string;
  /** O preço já em texto ("M¥ 120"). */
  preco: string;
  estoque: number;
  raridade: RaridadeNaGrade;
  /** Bebida alcoólica (só 20+). */
  adulto?: boolean;
  /** Quem está vendo não pode levar (menor de 20 numa bebida alcoólica). */
  bloqueado?: boolean;
}

export interface Vitrine {
  emoji: string;
  nome: string;
  /** A linha de baixo da placa ("No balcão ・ Tokyo"). */
  sub: string;
  /** Carteira e conta de quem abriu. */
  saldos: readonly Saldo[];
  produtos: readonly ProdutoNaVitrine[];
}

/** Até 6 colunas e 4 prateleiras (24 produtos; a maior loja tem 19). */
export const MAX_NA_VITRINE = 24;

/** Sombra de texto clara (placa escura). */
const CREME = "#FFF7EC";

// ---------------- Peças ----------------

/** A placa da fachada: tábua na cor da loja, com o ícone, o nome, a linha de baixo e os saldos à direita. Devolve o y de baixo. */
async function placa(t: Tela, emoji: string, nome: string, sub: string, chips: readonly Saldo[], y = 22): Promise<number> {
  const a = 96;
  const madeira = tom(t.cor, -0.5);
  t.svg.push(
    // Os dois suportes que penduram a placa.
    `<rect x="${PAD + 70}" y="${y - 14}" width="10" height="22" rx="4" fill="${tom(t.cor, -0.65)}"/>`,
    `<rect x="${PAD + UTIL - 80}" y="${y - 14}" width="10" height="22" rx="4" fill="${tom(t.cor, -0.65)}"/>`,
    `<rect x="${PAD}" y="${y + 6}" width="${UTIL}" height="${a}" rx="24" fill="${tom(t.cor, -0.7)}" opacity="0.25"/>`,
    `<rect x="${PAD}" y="${y}" width="${UTIL}" height="${a}" rx="24" fill="${madeira}"/>`,
    `<rect x="${PAD + 7}" y="${y + 7}" width="${UTIL - 14}" height="${a - 14}" rx="18" fill="none" stroke="${tom(t.cor, 0.35)}" stroke-width="2.5" stroke-dasharray="8 6"/>`,
    brilho(PAD + 26, y + 24, 7, CREME, 0.9), brilho(PAD + UTIL - 30, y + a - 24, 6, CREME, 0.7),
  );
  // O ícone num disco claro.
  t.svg.push(`<circle cx="${PAD + 66}" cy="${y + a / 2}" r="38" fill="${tom(t.cor, 0.85)}" stroke="${CREME}" stroke-width="3"/>`);
  await porIcone(t, emoji, 58, PAD + 37, y + a / 2 - 29);
  let direita = PAD + UTIL - 22;
  for (const c of [...chips].reverse()) {
    const l = await larguraDaPilula(c.emoji, c.texto, 20, 42);
    direita -= l;
    await pilula(t, c.emoji, c.texto, direita, y + a / 2 - 21, { tam: 20, altura: 42, fundo: tom(t.cor, 0.88), cor: tom(t.cor, -0.62) });
    direita -= 8;
  }
  const max = direita - (PAD + 120) - 14;
  await escrever(t, nome, 34, CREME, PAD + 120, y + 12, max);
  if (sub.trim()) await escrever(t, sub, 19, tom(t.cor, 0.7), PAD + 121, y + 60, max);
  return y + a;
}

/** O toldo listrado, com a barra ondulada embaixo. Devolve o y de baixo das ondas. */
function toldo(t: Tela, y: number): number {
  const a = 24;
  const listras = 16;
  const l = UTIL / listras;
  const partes: string[] = [];
  for (let k = 0; k < listras; k++) {
    const x = PAD + k * l;
    const cor = k % 2 ? "#FFFFFF" : t.cor;
    // Cada listra termina num semicírculo (a "onda" do toldo).
    partes.push(`<path d="M${x} ${y} H${x + l} V${y + a} A${l / 2} ${l / 3.2} 0 0 1 ${x} ${y + a} Z" fill="${cor}"/>`);
  }
  t.svg.push(
    `<path d="M${PAD} ${y + 6} H${PAD + UTIL} V${y + a + 12} H${PAD} Z" fill="${tom(t.cor, -0.6)}" opacity="0.12"/>`,
    ...partes,
    `<rect x="${PAD - 6}" y="${y - 4}" width="${UTIL + 12}" height="10" rx="5" fill="${tom(t.cor, -0.4)}"/>`,
  );
  return y + a + l / 3.2;
}

/** O carimbo vermelho torto (ESGOTADO), centrado em (cx, cy). */
async function carimbo(t: Tela, s: string, cx: number, cy: number, tam: number, giro = -14): Promise<void> {
  const r = await texto(s, tam, VERMELHO, 2);
  const l = r.w + 30;
  const a = r.h + 16;
  const moldura = Buffer.from(`<svg width="${l}" height="${a}" xmlns="http://www.w3.org/2000/svg">` +
    `<rect x="2" y="2" width="${l - 4}" height="${a - 4}" rx="10" fill="#FFFFFF" fill-opacity="0.78" stroke="${VERMELHO}" stroke-width="4"/>` +
    `<rect x="8" y="8" width="${l - 16}" height="${a - 16}" rx="6" fill="none" stroke="${VERMELHO}" stroke-width="1.6"/></svg>`);
  const plano = await sharp(moldura).composite([{ input: r.input, left: 15, top: 8 }]).png().toBuffer();
  const girado = await sharp(plano).rotate(giro, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true });
  t.pecas.push({ input: girado.data, left: Math.round(cx - girado.info.width / 2), top: Math.round(cy - girado.info.height / 2) });
}

/** Selinho redondo do "20+" (bebida alcoólica). */
async function seloAdulto(t: Tela, cx: number, cy: number, r = 19, bloqueado = false): Promise<void> {
  t.svg.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${bloqueado ? "#7A3243" : VERMELHO}" stroke="#FFFFFF" stroke-width="3"/>`);
  const s = await texto("20+", Math.round(r * 0.78), "#FFFFFF");
  t.pecas.push({ input: s.input, left: Math.round(cx - s.w / 2), top: Math.round(cy - s.h / 2) });
}

/** Etiqueta de preço com o furinho e o barbante; `x` é a borda esquerda. */
function etiqueta(t: Tela, x: number, y: number, l: number, a: number, borda: string, apagada: boolean): void {
  t.svg.push(
    `<rect x="${x}" y="${y + 3}" width="${l}" height="${a}" rx="10" fill="${tom(t.cor, -0.6)}" opacity="0.14"/>`,
    `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="10" fill="${apagada ? "#F2EDF0" : "#FFFFFF"}" stroke="${borda}" stroke-width="2.5"/>`,
    `<circle cx="${x + 13}" cy="${y + 12}" r="4" fill="${tom(t.cor, 0.75)}" stroke="${borda}" stroke-width="1.5"/>`,
  );
}

// ---------------- 🛒 Vitrine ----------------

/** Colunas pelo número de produtos (poucos ficam grandes; a vitrine nunca passa de 4 prateleiras). */
function grade(n: number): { cols: number; linhas: number } {
  const cols = n <= 5 ? Math.max(3, n) : n <= 10 ? 5 : 6;
  return { cols, linhas: Math.max(1, Math.ceil(Math.min(n, MAX_NA_VITRINE) / cols)) };
}

export async function desenharVitrine(corNumero: number, v: Vitrine): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = await placa(t, v.emoji, v.nome, v.sub, v.saldos);
  y = toldo(t, y + 10);
  const produtos = v.produtos.slice(0, MAX_NA_VITRINE);
  const { cols, linhas } = grade(produtos.length);
  // A altura da prateleira encolhe com o número delas (4 prateleiras ainda cabem nos 820 px).
  const lado = linhas === 1 ? 120 : linhas === 2 ? 100 : linhas === 3 ? 80 : 62;
  const ae = linhas <= 2 ? 62 : 52;
  // A arte, o tampo, a etiqueta presa na borda da frente e o respiro até a próxima prateleira.
  const passo = lado + 8 + 6 + ae + 14;
  const gap = 16;
  const l = Math.min(230, (UTIL - 2 * 22 - gap * (cols - 1)) / cols);
  const larguraDaGrade = cols * l + (cols - 1) * gap;
  const topo = y + 8;
  const altura = 22 + Math.max(1, linhas) * passo + 4;
  // O vidro da vitrine: moldura na cor da loja, reflexos em diagonal.
  t.svg.push(
    `<rect x="${PAD}" y="${topo + 6}" width="${UTIL}" height="${altura}" rx="28" fill="${t.escuro}" opacity="0.10"/>`,
    `<rect x="${PAD}" y="${topo}" width="${UTIL}" height="${altura}" rx="28" fill="#FFFFFF" opacity="0.9" stroke="${tom(t.cor, -0.25)}" stroke-width="5"/>`,
    `<path d="M${PAD + 150} ${topo + 6} L${PAD + 60} ${topo + altura - 6} H${PAD + 96} L${PAD + 186} ${topo + 6} Z" fill="${tom(t.cor, 0.75)}" opacity="0.35"/>`,
    `<path d="M${PAD + UTIL - 220} ${topo + 6} L${PAD + UTIL - 290} ${topo + altura - 6} H${PAD + UTIL - 272} L${PAD + UTIL - 202} ${topo + 6} Z" fill="${tom(t.cor, 0.75)}" opacity="0.3"/>`,
  );
  if (!produtos.length) {
    const f = await linhaQueCabe("A prateleira está vazia por enquanto", 24, UTIL - 120, t.escuro);
    t.pecas.push({ input: f.input, left: Math.round(LARGURA / 2 - f.w / 2), top: Math.round(topo + altura / 2 - f.h / 2) });
    return fechar(t, topo + altura + 30);
  }
  for (let linha = 0; linha < linhas; linha++) {
    const daLinha = produtos.slice(linha * cols, (linha + 1) * cols);
    // A última prateleira, com menos produtos, fica centrada.
    const x0 = LARGURA / 2 - (daLinha.length * l + (daLinha.length - 1) * gap) / 2;
    const yl = topo + 22 + linha * passo;
    const yTabua = yl + lado + 8;
    // A tábua da prateleira (de uma ponta à outra da grade): o tampo e a borda da frente.
    const xt = LARGURA / 2 - larguraDaGrade / 2 - 14;
    t.svg.push(
      `<path d="M${xt + 10} ${yTabua - 8} H${xt + larguraDaGrade + 18} L${xt + larguraDaGrade + 28} ${yTabua} H${xt} Z" fill="${tom(t.cor, 0.55)}"/>`,
      `<rect x="${xt}" y="${yTabua}" width="${larguraDaGrade + 28}" height="14" rx="4" fill="${tom(t.cor, -0.2)}"/>`,
      `<rect x="${xt}" y="${yTabua + 14}" width="${larguraDaGrade + 28}" height="5" rx="2" fill="${t.escuro}" opacity="0.15"/>`,
    );
    for (const [k, p] of daLinha.entries()) {
      const x = x0 + k * (l + gap);
      const cx = x + l / 2;
      const esgotado = p.estoque <= 0;
      const r = RARIDADE[p.raridade];
      // Sombra no tampo e a arte em pé na prateleira.
      t.svg.push(`<ellipse cx="${cx}" cy="${yTabua - 3}" rx="${lado * 0.4}" ry="6" fill="${t.escuro}" opacity="0.16"/>`);
      if (p.raridade === "lendario" && !esgotado) t.svg.push(brilho(cx - lado / 2 - 4, yl + 18, 9, r.borda), brilho(cx + lado / 2 + 2, yl + lado - 18, 6, r.borda));
      if (p.raridade === "raro" && !esgotado) t.svg.push(brilho(cx + lado / 2, yl + 14, 7, r.borda, 0.85));
      const arte = (await icone(p.emoji, lado, esgotado)) ?? (await icone("📦", lado, esgotado));
      if (arte) {
        const input = esgotado ? await sharp(arte).composite([{ input: Buffer.from([255, 255, 255, 120]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: "dest-in" }]).png().toBuffer() : arte;
        t.pecas.push({ input, left: Math.round(cx - lado / 2), top: Math.round(yl) });
      }
      // Etiqueta presa na borda da frente: o nome, o preço e o estoque (pouco = âmbar).
      const ye = yTabua + 6;
      etiqueta(t, x + 4, ye, l - 8, ae, esgotado ? "#CDBFC7" : r.borda, esgotado);
      const nome = await linhaQueCabe(p.nome, linhas <= 2 ? 18 : 16, l - 44, esgotado ? "#8F8089" : t.escuro);
      t.pecas.push({ input: nome.input, left: Math.round(x + 26), top: Math.round(ye + 6) });
      const preco = await linhaQueCabe(p.preco, linhas <= 2 ? 23 : 20, l - 40, esgotado ? "#9C8F97" : VERDE);
      t.pecas.push({ input: preco.input, left: Math.round(x + 26), top: Math.round(ye + ae - preco.h - 5) });
      // O estoque num adesivo colado na quina da etiqueta, em cima da borda da prateleira (pouco = âmbar).
      if (!esgotado) {
        const pouco = p.estoque <= 3;
        const s = `${p.estoque.toLocaleString("pt-BR")} un.`;
        const ls = await larguraDaPilula(null, s, 13, 21);
        await pilula(t, null, s, x + l - ls - 10, ye - 16, {
          tam: 13, altura: 21, fundo: pouco ? "#FCE7C2" : tom(t.cor, 0.88), cor: pouco ? "#9A5B0E" : t.escuro,
        });
      }
      if (p.adulto) await seloAdulto(t, x + 22, yl + 14, linhas <= 2 ? 21 : 18, p.bloqueado);
      if (esgotado) await carimbo(t, "ESGOTADO", cx, yl + lado / 2 + 6, linhas <= 2 ? 26 : 21);
    }
  }
  t.svg.push(sakura(PAD + UTIL - 20, topo + 16, 15, 30, tom(t.cor, 0.3), "#FFFFFF", 0.85), sakura(PAD + 18, topo + altura - 14, 12, 10, tom(t.cor, 0.4), "#FFFFFF", 0.7));
  return fechar(t, topo + altura + 30);
}

// ---------------- 🧾 O item e o cupom ----------------

export interface LinhaDoCupom { rotulo: string; valor: string }

export interface FormaDePagar {
  emoji: string;
  rotulo: string;
  /** Saldo de agora. */
  saldo: string;
  /** O que sobra depois ("M¥ 800"); sem saldo, o que falta ("faltam M¥ 30"). */
  depois: string;
  /** Dá para pagar com ela. */
  da: boolean;
  /** Já escolhida (confirmação). */
  escolhida?: boolean;
}

export interface Nota {
  /** "orcamento": a escolha da quantidade; "confirmar": a última tela antes de comprar. */
  modo: "orcamento" | "confirmar";
  loja: { emoji: string; nome: string; sub: string };
  item: { emoji: string; nome: string; efeito: string; raridade: RaridadeNaGrade; raridadeNome: string; estoque: number; adulto?: boolean };
  linhas: readonly LinhaDoCupom[];
  total: string;
  /** O total por extenso (só na confirmação: um zero a menos salta aos olhos). */
  extenso?: string;
  pagamentos: readonly FormaDePagar[];
  /** Não pode comprar (bebida alcoólica para menor de 20): a faixa vermelha no lugar do pagamento. */
  bloqueio?: string;
  /** Linha pequena no pé do cupom ("Retirada no balcão" etc.). */
  rodape?: string;
}

/** O cupom: papel branco com a borda serrilhada embaixo. */
function papelDoCupom(t: Tela, x: number, y: number, l: number, a: number): string {
  const dente = 16;
  const n = Math.floor(l / dente);
  let serra = `M${x} ${y + 14} Q${x} ${y} ${x + 14} ${y} H${x + l - 14} Q${x + l} ${y} ${x + l} ${y + 14} V${y + a}`;
  for (let k = n; k > 0; k--) serra += ` L${x + (k - 0.5) * (l / n)} ${y + a - 10} L${x + (k - 1) * (l / n)} ${y + a}`;
  serra += " Z";
  return `<path d="${serra}" fill="${t.escuro}" opacity="0.12" transform="translate(0 6)"/>` +
    `<path d="${serra}" fill="#FFFFFF"/>` +
    `<rect x="${x}" y="${y}" width="${l}" height="10" rx="5" fill="${tom(t.cor, 0.55)}"/>`;
}
const tracejado = (t: Tela, x: number, y: number, l: number) =>
  t.svg.push(`<path d="M${x} ${y} H${x + l}" stroke="${tom(t.cor, 0.25)}" stroke-width="2" stroke-dasharray="5 6"/>`);

export async function desenharNota(corNumero: number, n: Nota): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = await placa(t, n.loja.emoji, n.loja.nome, n.loja.sub, []);
  y = toldo(t, y + 10) + 16;

  // ---- O item, à esquerda ----
  const lc = 470;
  const xc = PAD;
  const r = RARIDADE[n.item.raridade];
  // O cartão e o papel entram por baixo do conteúdo no fim, quando a altura (a do lado mais comprido) já se sabe.
  const fundoDoCartao = t.svg.length;
  // O pedestal e a arte grande.
  const lado = 168;
  const cx = xc + lc / 2;
  t.svg.push(
    `<circle cx="${cx}" cy="${y + 26 + lado / 2}" r="${lado / 2 + 18}" fill="${r.fundo}" stroke="${r.borda}" stroke-width="3" stroke-dasharray="7 6"/>`,
    `<ellipse cx="${cx}" cy="${y + 34 + lado}" rx="${lado * 0.36}" ry="9" fill="${t.escuro}" opacity="0.14"/>`,
    brilho(cx - lado / 2 - 6, y + 40, 10, r.borda), brilho(cx + lado / 2 + 8, y + lado - 10, 7, r.borda, 0.8),
  );
  const esgotado = n.item.estoque <= 0;
  await porIcone(t, n.item.emoji, lado, cx - lado / 2, y + 26, esgotado);
  if (n.item.adulto) await seloAdulto(t, cx + lado / 2 + 4, y + 40, 24);
  if (esgotado) await carimbo(t, "ESGOTADO", cx, y + 26 + lado / 2, 34);
  let yi = y + 26 + lado + 34;
  const nome = await linhaQueCabe(n.item.nome, 30, lc - 48, t.escuro);
  t.pecas.push({ input: nome.input, left: Math.round(cx - nome.w / 2), top: Math.round(yi) });
  yi += nome.h + 12;
  // Raridade e estoque, lado a lado e centrados.
  const p1 = { emoji: null, s: n.item.raridadeNome };
  const p2 = { emoji: "📦", s: esgotado ? "esgotado" : `${n.item.estoque.toLocaleString("pt-BR")} em estoque` };
  const l1 = await larguraDaPilula(p1.emoji, p1.s, 17, 34);
  const l2 = await larguraDaPilula(p2.emoji, p2.s, 17, 34);
  const xp = cx - (l1 + 10 + l2) / 2;
  await pilula(t, p1.emoji, p1.s, xp, yi, { tam: 17, altura: 34, fundo: r.fundo, cor: tom(r.borda, -0.45) });
  await pilula(t, p2.emoji, p2.s, xp + l1 + 10, yi, { tam: 17, altura: 34, fundo: esgotado ? "#F8D9DF" : tom(t.cor, 0.85), cor: esgotado ? VERMELHO : t.escuro });
  yi += 48;
  yi += await escreverParagrafo(t, n.item.efeito, 18, t.suave, xc + 30, yi, lc - 60, 96);

  // ---- O cupom, à direita ----
  const xr = xc + lc + 30;
  const lr = PAD + UTIL - xr;
  const fundoDoPapel = t.svg.length;
  const xi = xr + 34;
  const li = lr - 68;
  let yr = y + 26;
  await porIcone(t, n.modo === "confirmar" ? "🧾" : "🛒", 40, xi, yr - 2);
  await escrever(t, n.modo === "confirmar" ? "Confira a compra" : "Sua compra", 26, t.escuro, xi + 52, yr + 2, li - 52);
  yr += 54;
  tracejado(t, xi, yr, li);
  yr += 14;
  for (const ln of n.linhas) {
    const v = await escreverDireita(t, ln.valor, 20, t.escuro, xi + li, yr, li / 2);
    await escrever(t, ln.rotulo, 20, t.suave, xi, yr, li - v.w - 20);
    yr += 34;
  }
  tracejado(t, xi, yr + 2, li);
  yr += 16;
  const tot = await escreverDireita(t, n.total, 34, VERDE, xi + li, yr, li - 120);
  await escrever(t, "TOTAL", 24, t.escuro, xi, yr + Math.max(0, tot.h - 30) / 2 + 4, 110, 2);
  yr += tot.h + 6;
  if (n.extenso) {
    const h = await escreverParagrafo(t, n.extenso, 17, t.suave, xi, yr, li, 44);
    yr += h + 6;
  }
  yr += 8;
  tracejado(t, xi, yr, li);
  yr += 16;
  if (n.bloqueio) {
    const a = 70;
    t.svg.push(`<rect x="${xi}" y="${yr}" width="${li}" height="${a}" rx="16" fill="#FBE3E8" stroke="${VERMELHO}" stroke-width="2.5"/>`);
    await seloAdulto(t, xi + 36, yr + a / 2, 22);
    await escreverParagrafo(t, n.bloqueio, 18, VERMELHO, xi + 72, yr + 12, li - 88, a - 18);
    yr += a + 12;
  } else {
    for (const pg of n.pagamentos) {
      const a = 50;
      const cor = pg.da ? (pg.escolhida ? VERDE : t.cor) : "#CDBFC7";
      t.svg.push(`<rect x="${xi}" y="${yr}" width="${li}" height="${a}" rx="14" fill="${pg.escolhida ? "#EAF6EE" : tom(t.cor, 0.92)}" stroke="${cor}" stroke-width="${pg.escolhida ? 3 : 2}"/>`);
      await porIcone(t, pg.emoji, 30, xi + 12, yr + 10);
      const m = await escreverDireita(t, pg.da ? `${pg.saldo}  →  ${pg.depois}` : `${pg.saldo}  ・  ${pg.depois}`, 18, pg.da ? t.escuro : VERMELHO, xi + li - 14, yr + 14, li - 190);
      await escrever(t, pg.rotulo, 19, pg.da ? t.escuro : "#8F8089", xi + 52, yr + 13, li - 52 - m.w - 24);
      yr += a + 10;
    }
  }
  if (n.rodape) {
    const ro = await escrever(t, n.rodape, 16, t.suave, xi, yr + 2, li);
    yr += ro.h + 8;
  }
  const ac = Math.max(yi + 24, yr + 26) - y;
  t.svg.splice(fundoDoPapel, 0, papelDoCupom(t, xr, y, lr, ac));
  t.svg.splice(fundoDoCartao, 0, cartao(t, xc, y, lc, ac, 28, r.borda));
  t.svg.push(sakura(xr + lr - 26, y + 36, 13, 20, tom(t.cor, 0.35), "#FFFFFF", 0.8));
  return fechar(t, y + ac + 34);
}
