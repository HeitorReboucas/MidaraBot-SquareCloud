// 💎 A LOJA PAGA em imagem (pedido do dono, 30/11/2026: "coloca pra ser imagem as mensagens das lojas pagas"), deitada como as
// outras telas (painel-kit.ts, 1200 de largura). Os dados chegam prontos de src/sistemas/pagamentos.ts (aqui não se lê sistema).
//   - desenharVitrineDeOnyra: os 5 pacotes lado a lado (a pilha de gemas cresce, o quanto de Onyra a mais por real, o preço),
//     a faixa "como comprar" em 3 passos e o que a Onyra compra. Serve ao painel fixado do 💎・loja-premium e à escolha do pacote.
//   - desenharPagamento: o RECIBO do tópico: o pacote, o preço e os passos à esquerda; à direita o QR do Pix (vale 30 min) ou,
//     fechado, o carimbo PAGO / VENCIDO / RECUSADO.

import sharp from "sharp";
import { brilho, sakura, tom } from "./banner.ts";
import { escrever, escreverParagrafo, linhaQueCabe, porIcone, type Tela } from "./celular-kit.ts";
import { LARGURA, PAD, UTIL, VERDE, VERMELHO, cabecalho, cartao, fechar, larguraDaPilula, novaTela, pilula } from "./painel-kit.ts";

/** Lavanda: a cor da loja (pastel unissex; o rosa fica de detalhe). */
export const COR_DA_LOJA = 0xa996e0;
const MENTA = 0x6fc7a5;
const CINZA = 0xa7a3b3;
const OURO = "#E0A526";

export interface PacoteNaVitrine {
  onyra: number;
  preco: string;
  /** Quanto de Onyra a mais por real que o menor pacote (0 no menor). */
  aMais: number;
  /** Primeira compra desta pessoa: vem com o bônus (só na tela pessoal). */
  dobro: boolean;
  /** O preço sem o desconto de booster (riscado), quando tem desconto. */
  precoAntes?: string;
}
/** O Pacote Inicial (compra única): o que vem, quanto vale em Onyra e o preço. */
export interface InicialNaVitrine {
  preco: string;
  precoAntes?: string;
  vale: number;
  itens: readonly { emoji: string; nome: string; quantos: number }[];
  /** Esta pessoa já comprou (tela pessoal). */
  comprado: boolean;
}
export interface ItemDaOnyra {
  emoji: string; nome: string; preco: number;
  /** O que faz, por extenso (com a duração). */
  efeito: string;
  /** Na central do /premium: o que vale para a pessoa no lugar do preço ("vale (2)", "comprado", "só até o nível 10"). */
  etiqueta?: { emoji: string; texto: string };
}
export interface VitrineDeOnyra {
  pacotes: readonly PacoteNaVitrine[];
  /** Pix na hora (Mercado Pago) ou Pix conferido pela equipe. */
  pixNaHora: boolean;
  /** Tela pessoal: a Onyra de agora. null = o painel do canal (de todo mundo). */
  saldo: number | null;
  /** O multiplicador da 1ª compra (para a faixa do painel). */
  bonusDaPrimeira: number;
  inicial?: InicialNaVitrine;
  /** Desconto de booster desta pessoa (%), 0 = sem. */
  desconto?: number;
}

export type SituacaoDoPagamento = "aberto" | "pago" | "recusado" | "expirado";
export interface PagamentoNaTela {
  numero: string;
  quem: string;
  onyra: number;
  /** O que cai (com o bônus da 1ª compra). */
  credito: number;
  preco: string;
  status: SituacaoDoPagamento;
  /** Pix gerado pelo Mercado Pago (cai sozinho) ou o fixo (a equipe confere). */
  auto: boolean;
  /** "15:42": quando o Pix vence (Brasília). */
  vence: string | null;
  /** O QR (PNG); null = sem QR (fechado, ou a equipe manda). */
  qr: Buffer | null;
  motivo?: string;
  /** Pacote com nome (o Pacote Inicial): o título no lugar de "N Onyra" e o que vem dentro. */
  nome?: string;
  conteudo?: string;
  /** Desconto de booster que entrou no valor (%). */
  desconto?: number;
}

const n = (x: number) => x.toLocaleString("pt-BR");

/** Texto centrado em cx. Devolve a altura. */
async function centro(t: Tela, s: string, tam: number, cor: string, cx: number, y: number, max: number): Promise<number> {
  const r = await linhaQueCabe(s, tam, max, cor);
  t.pecas.push({ input: r.input, left: Math.round(cx - r.w / 2), top: Math.round(y) });
  return r.h;
}
/**
 * Número dentro de uma bolinha, centrado de VERDADE: o texto desenhado vem com a folga da fonte em cima e embaixo (o número
 * ficava alto), então ele é recortado justo (trim) antes de centrar no círculo.
 */
async function numeroNoCirculo(t: Tela, s: string, cx: number, cy: number, r: number, fundo: string): Promise<void> {
  t.svg.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fundo}"/>`);
  const tx = await linhaQueCabe(s, Math.round(r * 1.15), r * 2, "#FFFFFF");
  const justo = await sharp(tx.input).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
  t.pecas.push({ input: justo.data, left: Math.round(cx - justo.info.width / 2), top: Math.round(cy - justo.info.height / 2) });
}

/** Pílula centrada em cx. */
async function pilulaNoCentro(t: Tela, emoji: string | null, s: string, cx: number, y: number, o: Parameters<typeof pilula>[5] = {}) {
  const l = await larguraDaPilula(emoji, s, o.tam ?? 18, o.altura, o.max);
  await pilula(t, emoji, s, cx - l / 2, y, o);
}

/** Preço de antes, riscado, centrado em cx. */
async function riscado(t: Tela, s: string, cx: number, y: number): Promise<void> {
  const r = await linhaQueCabe(s, 16, 200, t.suave);
  t.pecas.push({ input: r.input, left: Math.round(cx - r.w / 2), top: Math.round(y) });
  t.svg.push(`<line x1="${cx - r.w / 2 - 3}" y1="${y + r.h / 2 + 1}" x2="${cx + r.w / 2 + 3}" y2="${y + r.h / 2 + 1}" stroke="${VERMELHO}" stroke-width="2.5"/>`);
}

/** O cartão largo do Pacote Inicial. Devolve o y de baixo. */
async function cartaoDoInicial(t: Tela, p: InicialNaVitrine, y: number): Promise<number> {
  const a = 196;
  t.svg.push(cartao(t, PAD, y, UTIL, a, 26, p.comprado ? undefined : OURO));
  // A fita "uma vez só" no canto.
  t.svg.push(`<rect x="${PAD + 24}" y="${y - 14}" width="220" height="30" rx="15" fill="${p.comprado ? "#B9B4C4" : OURO}"/>`);
  await centro(t, p.comprado ? "você já levou o seu" : "UMA VEZ SÓ ・ PARA COMEÇAR", 15, "#FFFFFF", PAD + 134, y - 9, 200);
  t.svg.push(`<circle cx="${PAD + 84}" cy="${y + a / 2 + 4}" r="54" fill="${tom(t.cor, 0.8)}"/>`);
  await porIcone(t, "🎁", 80, PAD + 44, y + a / 2 - 36, p.comprado);
  await escrever(t, "Pacote Inicial", 32, t.escuro, PAD + 160, y + 26, 420);
  await escrever(t, `vale ${n(p.vale)} Onyra na loja`, 19, t.suave, PAD + 162, y + 70, 420);
  // O que vem: pílulas.
  let x = PAD + 160;
  let yy = y + 106;
  for (const it of p.itens) {
    const s = `${it.quantos}× ${it.nome}`;
    const l = await larguraDaPilula(it.emoji, s, 16, 32);
    if (x + l > PAD + UTIL - 250) { x = PAD + 160; yy += 38; }
    await pilula(t, it.emoji, s, x, yy, { tam: 16, altura: 32 });
    x += l + 8;
  }
  // O preço, à direita.
  const cx = PAD + UTIL - 120;
  if (p.precoAntes) await riscado(t, p.precoAntes, cx, y + 40);
  t.svg.push(`<rect x="${cx - 96}" y="${y + 66}" width="192" height="50" rx="25" fill="${p.comprado ? "#B9B4C4" : OURO}"/>`);
  await centro(t, p.preco, 26, "#FFFFFF", cx, y + 76, 170);
  return y + a;
}

// ---------------- 💎 A vitrine ----------------

export async function desenharVitrineDeOnyra(d: VitrineDeOnyra): Promise<Buffer> {
  const t = novaTela(COR_DA_LOJA);
  const chips = d.saldo === null
    ? [{ emoji: d.pixNaHora ? "⚡" : "📲", texto: d.pixNaHora ? "Pix na hora" : "Pix" }]
    : [...(d.desconto ? [{ emoji: "🚀", texto: `booster: −${d.desconto}%` }] : []), { emoji: "💎", texto: `${n(d.saldo)} Onyra` }];
  let y = (await cabecalho(t, "💎", "Loja premium", d.pixNaHora ? "Onyra por Pix ・ cai sozinha, sem comprovante" : "Onyra por Pix ・ a equipe confere o pagamento", chips)) + 20;

  // Os pacotes.
  const gap = 16;
  const k = d.pacotes.length;
  const l = Math.floor((UTIL - gap * (k - 1)) / k);
  // Com desconto, o cartão cresce para o preço de antes (riscado) caber entre a pílula e o preço.
  const a = d.pacotes.some((p) => p.precoAntes) ? 300 : 268;
  for (const [i, p] of d.pacotes.entries()) {
    const x = PAD + i * (l + gap);
    const cx = x + l / 2;
    const maior = i === k - 1;
    t.svg.push(cartao(t, x, y, l, a, 26, maior ? OURO : tom(t.cor, 0.5)));
    // A pilha de gemas cresce com o pacote (1 a 3 gemas) sobre um brilho.
    t.svg.push(`<circle cx="${cx}" cy="${y + 66}" r="48" fill="${tom(t.cor, 0.82)}"/>`);
    const gemas = Math.min(3, 1 + Math.floor((i * 3) / k));
    const lado = 58 + i * 4;
    if (gemas >= 2) await porIcone(t, "💎", lado * 0.7, cx - lado * 0.78, y + 66 - lado * 0.2);
    if (gemas >= 3) await porIcone(t, "💎", lado * 0.7, cx + lado * 0.08, y + 66 - lado * 0.2);
    await porIcone(t, "💎", lado, cx - lado / 2, y + 66 - lado / 2 - (gemas > 1 ? 10 : 0));
    t.svg.push(brilho(cx + 40, y + 28, 7, "#FFFFFF", 0.95));
    await centro(t, n(p.onyra), 40, t.escuro, cx, y + 124, l - 24);
    await centro(t, "Onyra", 18, t.suave, cx, y + 172, l - 24);
    if (p.dobro) await pilulaNoCentro(t, "🎁", `vem ${n(Math.round(p.onyra * d.bonusDaPrimeira))}`, cx, y + 198, { tam: 15, altura: 28, fundo: "#FFF1D6", cor: "#9A6A12" });
    else if (p.aMais > 0) await pilulaNoCentro(t, null, `+${n(p.aMais)}% de Onyra`, cx, y + 198, { tam: 15, altura: 28, fundo: "#E3F4E8", cor: VERDE });
    // O preço, em baixo (com desconto de booster: o de antes riscado em cima).
    if (p.precoAntes) await riscado(t, p.precoAntes, cx, y + a - 72);
    t.svg.push(`<rect x="${x + 14}" y="${y + a - 46}" width="${l - 28}" height="34" rx="17" fill="${maior ? OURO : t.cor}"/>`);
    await centro(t, p.preco, 20, "#FFFFFF", cx, y + a - 41, l - 40);
  }
  y += a + 16;

  // 🎁 O Pacote Inicial (compra única).
  if (d.inicial) y = await cartaoDoInicial(t, d.inicial, y) + 16;

  // Faixa da 1ª compra (no painel do canal) ou da pessoa.
  const primeiraDaPessoa = d.pacotes.some((p) => p.dobro);
  if (d.saldo === null || primeiraDaPessoa) {
    t.svg.push(`<rect x="${PAD}" y="${y}" width="${UTIL}" height="46" rx="23" fill="#FFF1D6" stroke="${OURO}" stroke-width="2" stroke-dasharray="8 6"/>`);
    await porIcone(t, "🎁", 30, PAD + 18, y + 8);
    await escrever(t, primeiraDaPessoa ? `Seu primeiro pacote de Onyra vem com ${Math.round((d.bonusDaPrimeira - 1) * 100)}% A MAIS de Onyra.` : `O primeiro pacote de Onyra de cada pessoa vem com ${Math.round((d.bonusDaPrimeira - 1) * 100)}% A MAIS de Onyra.`, 20, "#8A5E10", PAD + 58, y + 11, UTIL - 80);
    y += 46 + 16;
  }

  // Como comprar: 3 passos.
  const passos: [string, string, string][] = d.pixNaHora
    ? [["💳", "Escolha o pacote", "o bot abre um tópico privado aqui, só seu"], ["📲", "Pague o Pix", "QR ou copia e cola, no app do banco (30 min)"], ["✨", "A Onyra cai sozinha", "em segundos, sem mandar comprovante"]]
    : [["💳", "Escolha o pacote", "o bot abre um tópico privado aqui, só seu"], ["📲", "Pague o Pix", "e mande o comprovante no tópico"], ["✨", "A equipe credita", "assim que conferir o pagamento"]];
  const ap = 92;
  t.svg.push(cartao(t, PAD, y, UTIL, ap, 26));
  const lp = Math.floor(UTIL / 3);
  for (const [i, [emoji, nome, sub]] of passos.entries()) {
    const x = PAD + i * lp;
    t.svg.push(`<circle cx="${x + 46}" cy="${y + ap / 2}" r="30" fill="${tom(t.cor, 0.8)}"/>`);
    await porIcone(t, emoji, 36, x + 28, y + ap / 2 - 18);
    await numeroNoCirculo(t, String(i + 1), x + 70, y + 22, 13, t.cor);
    await escrever(t, nome, 22, t.escuro, x + 92, y + 18, lp - 110);
    await escreverParagrafo(t, sub, 15, t.suave, x + 92, y + 48, lp - 110, 40);
    if (i < 2) t.svg.push(`<path d="M${x + lp - 14} ${y + ap / 2 - 10} l10 10 l-10 10" fill="none" stroke="${tom(t.cor, 0.35)}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  y += ap + 16;

  y += 8;
  return fechar(t, y);
}

/** Os itens em duas colunas (ícone, nome, preço e o que faz). Sobrando uma casa, entra a dica do menu de detalhes. Devolve o y de baixo. */
async function gradeDeItens(t: Tela, itens: readonly ItemDaOnyra[], y: number, dica?: string): Promise<number> {
  const li = Math.floor((UTIL - 12) / 2);
  // Alto o bastante para 3 linhas do que faz sem encostar na borda de baixo.
  const ai = 118;
  for (const [i, it] of itens.entries()) {
    const x = PAD + (i % 2) * (li + 12);
    const yi = y + Math.floor(i / 2) * (ai + 12);
    t.svg.push(cartao(t, x, yi, li, ai, 22));
    t.svg.push(`<circle cx="${x + 46}" cy="${yi + ai / 2}" r="32" fill="${tom(t.cor, 0.82)}"/>`);
    await porIcone(t, it.emoji, 44, x + 24, yi + ai / 2 - 22);
    const [pe, pt] = it.etiqueta ? [it.etiqueta.emoji, it.etiqueta.texto] : ["💎", n(it.preco)];
    const pl = await larguraDaPilula(pe, pt, 16, 30);
    await pilula(t, pe, pt, x + li - 16 - pl, yi + 12, { tam: 16, altura: 30 });
    await escrever(t, it.nome, 20, t.escuro, x + 92, yi + 14, li - 92 - pl - 28);
    await escreverParagrafo(t, it.efeito, 15, t.suave, x + 92, yi + 46, li - 110, ai - 58);
  }
  if (dica && itens.length % 2 === 1) {
    const x = PAD + li + 12;
    const yi = y + Math.floor(itens.length / 2) * (ai + 12);
    t.svg.push(`<rect x="${x}" y="${yi}" width="${li}" height="${ai}" rx="22" fill="${tom(t.cor, 0.86)}" stroke="${tom(t.cor, 0.35)}" stroke-width="2.5" stroke-dasharray="9 7"/>`);
    await porIcone(t, "🔎", 44, x + 24, yi + ai / 2 - 22);
    await escrever(t, "Quer ver por dentro?", 20, t.escuro, x + 92, yi + 20, li - 110);
    await escreverParagrafo(t, dica, 15, t.suave, x + 92, yi + 52, li - 110, ai - 58);
  }
  return y + Math.ceil(itens.length / 2) * (ai + 12) + 4;
}

/**
 * O que a Onyra compra, com o que cada coisa faz. É A MESMA imagem em dois lugares (pedido do dono, 01/12/2026: "uma versão só"):
 * a 2ª do painel do 💎・loja-premium (cabeçalho padrão) e a central do /premium (`cab`: o personagem, os vales e a Onyra; e a
 * etiqueta pessoal de cada item no lugar do preço).
 */
export async function desenharOQueAOnyraCompra(
  itens: readonly ItemDaOnyra[],
  cab?: { emoji: string; titulo: string; sub: string; chips: { emoji: string; texto: string }[] },
): Promise<Buffer> {
  const t = novaTela(COR_DA_LOJA);
  let y = (await (cab
    ? cabecalho(t, cab.emoji, cab.titulo, cab.sub, cab.chips)
    : cabecalho(t, "🛍️", "O que a Onyra compra", "rolls, Destinos, Dotes e bilhetes ・ tudo pelo /premium", [{ emoji: "💎", texto: `${itens.length} opções` }]))) + 20;
  y = await gradeDeItens(t, itens, y, "Cada um tem a sua tela no /premium, com o seu saldo, as chances e o botão de comprar.");
  return fechar(t, y + 12);
}

// ---------------- 💳 O recibo ----------------

const CARIMBO: Record<Exclude<SituacaoDoPagamento, "aberto">, { texto: string; cor: string }> = {
  pago: { texto: "PAGO", cor: "#3F9A62" },
  expirado: { texto: "VENCIDO", cor: "#8E8A9A" },
  recusado: { texto: "RECUSADO", cor: "#C2415B" },
};

export async function desenharPagamento(d: PagamentoNaTela): Promise<Buffer> {
  const t = novaTela(d.status === "pago" ? MENTA : d.status === "aberto" ? COR_DA_LOJA : CINZA);
  const chip = d.status === "aberto" ? { emoji: "⏳", texto: d.vence ? `vence às ${d.vence}` : "esperando o pagamento" }
    : d.status === "pago" ? { emoji: "✅", texto: "pago" } : d.status === "expirado" ? { emoji: "⌛", texto: "vencido" } : { emoji: "✖️", texto: "recusado" };
  let y = (await cabecalho(t, "💳", `Pagamento #${d.numero}`, `pedido de ${d.quem}`, [chip])) + 20;

  const lq = 380;
  const le = UTIL - lq - 16;
  const a = 420;
  // Esquerda: o pacote e os passos (ou o resultado).
  t.svg.push(cartao(t, PAD, y, le, a, 26));
  t.svg.push(`<circle cx="${PAD + 70}" cy="${y + 72}" r="48" fill="${tom(t.cor, 0.8)}"/>`);
  await porIcone(t, d.nome ? "🎁" : "💎", 64, PAD + 38, y + 40);
  await escrever(t, d.nome ?? `${n(d.onyra)} Onyra`, 40, t.escuro, PAD + 136, y + 30, le - 160);
  if (d.conteudo) await escreverParagrafo(t, d.conteudo, 17, t.suave, PAD + 138, y + 84, le - 170, 46);
  else if (d.credito > d.onyra) await pilula(t, "🎁", `primeira compra: vem ${n(d.credito)}`, PAD + 136, y + 84, { tam: 17, altura: 32, fundo: "#FFF1D6", cor: "#8A5E10" });
  else await escrever(t, "pacote de Onyra", 19, t.suave, PAD + 138, y + 88, le - 160);
  // O preço.
  t.svg.push(`<rect x="${PAD + 24}" y="${y + 138}" width="${le - 48}" height="64" rx="18" fill="${tom(t.cor, 0.86)}"/>`);
  { const rotulo = await linhaQueCabe(d.desconto ? `Valor do Pix (−${d.desconto}% booster)` : "Valor do Pix", 20, 320, t.suave); t.pecas.push({ input: rotulo.input, left: PAD + 46, top: Math.round(y + 170 - rotulo.h / 2) }); }
  const preco = await linhaQueCabe(d.preco, 36, 300, t.escuro);
  t.pecas.push({ input: preco.input, left: Math.round(PAD + le - 46 - preco.w), top: Math.round(y + 170 - preco.h / 2) });

  let yy = y + 226;
  if (d.status === "aberto") {
    const passos = d.auto
      ? ["No app do banco: Pix → Ler QR code, ou Pix copia e cola (o código vem embaixo da imagem)", "O valor já vem certo: não precisa digitar nada", `Pagou: ${d.nome ? "os vales caem sozinhos no seu /premium" : "a Onyra cai sozinha"} em segundos e o tópico fecha`]
      : ["Pague o Pix pelo QR (ou a equipe manda a chave aqui)", "Mande o comprovante (print) neste tópico", `A equipe confere e credita ${d.nome ? "o pacote no seu /premium" : "a Onyra"}`];
    for (const [i, s] of passos.entries()) {
      await numeroNoCirculo(t, String(i + 1), PAD + 44, yy + 16, 15, t.cor);
      const h = await escreverParagrafo(t, s, 19, t.escuro, PAD + 72, yy + 3, le - 100, 56);
      yy += Math.max(40, h + 14);
    }
  } else {
    const frase = d.status === "pago" ? (d.nome ? `Os vales do ${d.nome} já estão no seu /premium. Obrigado por apoiar o Midara!` : `Creditado: ${n(d.credito)} Onyra na sua conta. Obrigado por apoiar o Midara!`)
      : d.status === "expirado" ? `${d.motivo ?? "O Pix venceu sem pagamento."} Quer ainda? Peça outro no /premium ou na loja.`
      : `Recusado: ${d.motivo ?? "sem motivo"}`;
    await porIcone(t, d.status === "pago" ? "✨" : d.status === "expirado" ? "⌛" : "✖️", 40, PAD + 26, yy + 4);
    await escreverParagrafo(t, frase, 22, d.status === "recusado" ? VERMELHO : t.escuro, PAD + 78, yy + 8, le - 110, 150);
  }

  // Direita: o QR, ou o carimbo.
  const xq = PAD + le + 16;
  t.svg.push(cartao(t, xq, y, lq, a, 26, d.status === "aberto" ? t.cor : undefined));
  if (d.status === "aberto" && d.qr) {
    const lado = 316;
    const qr = await sharp(d.qr).flatten({ background: "#FFFFFF" }).resize(lado, lado, { kernel: "nearest", fit: "contain", background: "#FFFFFF" }).png().toBuffer();
    t.pecas.push({ input: qr, left: Math.round(xq + (lq - lado) / 2), top: Math.round(y + 24) });
    await centro(t, d.auto ? "Escaneie no app do seu banco" : "Pix da equipe", 19, t.escuro, xq + lq / 2, y + 352, lq - 30);
    if (d.vence) await centro(t, `vale até as ${d.vence} (Brasília)`, 16, t.suave, xq + lq / 2, y + 382, lq - 30);
  } else if (d.status === "aberto") {
    await porIcone(t, "📲", 96, xq + lq / 2 - 48, y + 120);
    await centro(t, "A equipe manda o Pix aqui", 20, t.escuro, xq + lq / 2, y + 240, lq - 30);
  } else {
    const c = CARIMBO[d.status];
    const cx = xq + lq / 2, cy = y + a / 2;
    t.svg.push(sakura(cx - 120, cy - 130, 22, 20, tom(t.cor, 0.5), "#FFFFFF", 0.7));
    t.svg.push(`<g transform="rotate(-14 ${cx} ${cy})">` +
      `<rect x="${cx - 150}" y="${cy - 52}" width="300" height="104" rx="18" fill="none" stroke="${c.cor}" stroke-width="7" opacity="0.9"/>` +
      `<rect x="${cx - 140}" y="${cy - 42}" width="280" height="84" rx="12" fill="none" stroke="${c.cor}" stroke-width="2.5" opacity="0.8"/></g>`);
    const r = await linhaQueCabe(c.texto, 54, 250, c.cor, 4);
    const rot = await sharp(r.input).rotate(-14, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    const m = await sharp(rot).metadata();
    t.pecas.push({ input: rot, left: Math.round(cx - (m.width ?? 0) / 2), top: Math.round(cy - (m.height ?? 0) / 2) });
  }
  y += a + 24;
  return fechar(t, y);
}

/** Largura da imagem (para os testes de proporção). */
export const LARGURA_DA_LOJA = LARGURA;

// ---------------- 🚀 Recompensas de booster ----------------

export interface NivelDeBoost { boosts: number; onyraPorDia: number; desconto: number }
/** O painel do 🎁・recompensas-booster: um cartão por nível (1 boost, 2 boosts) e como resgatar. */
export async function desenharRecompensasDeBoost(niveis: readonly NivelDeBoost[]): Promise<Buffer> {
  const t = novaTela(0xe4a3e8);
  let y = (await cabecalho(t, "🚀", "Recompensas de booster", "para quem impulsiona o Midara com Nitro", [{ emoji: "🎁", texto: "resgate todo dia" }])) + 20;
  const gap = 16;
  const l = Math.floor((UTIL - gap * (niveis.length - 1)) / niveis.length);
  const a = 250;
  for (const [i, nv] of niveis.entries()) {
    const x = PAD + i * (l + gap);
    const cx = x + l / 2;
    const topo = i === niveis.length - 1;
    t.svg.push(cartao(t, x, y, l, a, 26, topo ? OURO : tom(t.cor, 0.45)));
    t.svg.push(`<rect x="${cx - 90}" y="${y - 14}" width="180" height="30" rx="15" fill="${topo ? OURO : t.cor}"/>`);
    await centro(t, nv.boosts === 1 ? "1 BOOST" : `${nv.boosts} BOOSTS${topo ? " (O MÁXIMO)" : ""}`, 15, "#FFFFFF", cx, y - 9, 170);
    for (let k = 0; k < nv.boosts; k++) await porIcone(t, "🚀", 46, cx - (nv.boosts * 52) / 2 + k * 52 + 3, y + 30);
    await centro(t, `${n(nv.onyraPorDia)} Onyra por dia`, 34, t.escuro, cx, y + 96, l - 40);
    await centro(t, `${n(nv.onyraPorDia * 30)} Onyra num mês resgatando todo dia`, 16, t.suave, cx, y + 142, l - 40);
    await pilulaNoCentro(t, "🏷️", `${nv.desconto}% de desconto nos pacotes`, cx, y + 182, { tam: 18, altura: 38, fundo: "#E3F4E8", cor: VERDE });
  }
  y += a + 18;
  const passos: [string, string, string][] = [
    ["🚀", "Impulsione o servidor", "cada boost conta, até 2"],
    ["🎁", "Resgate aqui, todo dia", "o botão de baixo: vira à meia-noite"],
    ["🏷️", "Desconto na loja", "já sai no valor do Pix dos pacotes"],
  ];
  const ap = 92;
  t.svg.push(cartao(t, PAD, y, UTIL, ap, 26));
  const lp = Math.floor(UTIL / 3);
  for (const [i, [emoji, nome, sub]] of passos.entries()) {
    const x = PAD + i * lp;
    t.svg.push(`<circle cx="${x + 46}" cy="${y + ap / 2}" r="30" fill="${tom(t.cor, 0.8)}"/>`);
    await porIcone(t, emoji, 36, x + 28, y + ap / 2 - 18);
    await escrever(t, nome, 21, t.escuro, x + 92, y + 20, lp - 110);
    await escreverParagrafo(t, sub, 15, t.suave, x + 92, y + 50, lp - 110, 40);
  }
  y += ap + 24;
  return fechar(t, y);
}
