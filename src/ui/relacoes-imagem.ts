// 💞 RELAÇÕES em imagem (pedido do dono, 27/11/2026). Duas telas, no kit de painel-kit.ts:
//   - desenharRelacoes: as relações da pessoa em cartões (retrato redondo, nome, o status numa pílula, os 10 corações
//     da afinidade e o ship), em três colunas (9 por tela), da maior afinidade para a menor; pedidos e convites como pílulas no topo.
//   - desenharPar: "Você e fulano": os dois retratos, o coração com a afinidade no meio, a ESCADA do status
//     (Amizade → Interesse → Namoro → Noivado → Casamento: o que já foi, o atual, o próximo e quanto pede) e as notas
//     (ship, torcida, pedido aberto, encontro); noivos e casados ganham o cartão "A família de vocês" (sobrenome, filhos e a
//     gestação com a barra dos 7 dias).
//   - Pedidos e convites para responder entram na caixa "Esperando a sua resposta", em cima dos cartões das relações.

import { coracao, sakura, tom } from "./banner.ts";
import { escrever, escreverDireita, linhaQueCabe, porIcone, recorte, type Tela } from "./celular-kit.ts";
import { LARGURA, PAD, UTIL, barraSvg, cabecalho, cartao, coracoes, fechar, larguraDaPilula, novaTela, pilula, separarEmoji } from "./painel-kit.ts";

export interface Retrato { nome: string; foto: string | null }
export interface RelacaoNoPainel extends Retrato {
  status: { emoji: string; nome: string };
  romance: boolean;
  afinidade: number;
  ship: string | null;
}
export interface ItemDaCaixa extends Retrato {
  /** O emoji do pedido (💓 interesse, 💟 noivado...) ou 🌸 do encontro. */
  emoji: string;
  /** "quer namorar com você", "convidou para um encontro". */
  texto: string;
  /** Linha pequena: "precisa do seu sim", "em Café Hanami". */
  sub: string;
}
export interface PainelDeRelacoes {
  titulo: string;
  sub: string;
  chips: readonly { emoji: string | null; texto: string }[];
  relacoes: readonly RelacaoNoPainel[];
  /** Pedidos e convites esperando a resposta da pessoa (a caixa de entrada, em cima dos cartões). */
  caixa?: readonly ItemDaCaixa[];
  /** Quantas ficaram de fora (só cabem 9). */
  mais: number;
  vazio: string;
  max: number;
  porCoracao: number;
}

export const NA_TELA = 9;
const COLUNAS = 3;
const ALTURA_CARTAO = 142;
const GAP = 16;

/** Retrato redondo com aro na cor. */
async function retrato(t: Tela, r: Retrato, cx: number, cy: number, raio: number, aro: string) {
  t.svg.push(`<circle cx="${cx}" cy="${cy}" r="${raio + 6}" fill="${aro}"/>`);
  const img = await recorte(r.foto, "👤", t.cor, raio * 2, raio * 2, raio);
  t.pecas.push({ input: img, left: Math.round(cx - raio), top: Math.round(cy - raio) });
}

export async function desenharRelacoes(corNumero: number, p: PainelDeRelacoes): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, "💞", p.titulo, p.sub, p.chips)) + 22;
  if (p.caixa?.length) y = await caixaDeEntrada(t, p.caixa, y);
  if (!p.relacoes.length) {
    t.svg.push(cartao(t, PAD, y, UTIL, 200, 28), sakura(LARGURA / 2 + 70, y + 46, 20, 15, tom(t.cor, 0.4), "#FFFFFF", 0.8));
    await porIcone(t, "🤍", 84, LARGURA / 2 - 42, y + 30);
    const v = await linhaQueCabe(p.vazio, 21, UTIL - 60, t.escuro);
    t.pecas.push({ input: v.input, left: Math.round(LARGURA / 2 - v.w / 2), top: y + 136 });
    return fechar(t, y + 230);
  }
  // 3 colunas (deitado, como o /perfil: imagem alta o Discord encolhe).
  const l = (UTIL - GAP * (COLUNAS - 1)) / COLUNAS;
  for (const [n, r] of p.relacoes.slice(0, NA_TELA).entries()) {
    const x = PAD + (n % COLUNAS) * (l + GAP);
    const yy = y + Math.floor(n / COLUNAS) * (ALTURA_CARTAO + GAP);
    t.svg.push(cartao(t, x, yy, l, ALTURA_CARTAO, 26, r.romance ? tom(t.cor, 0.35) : undefined));
    await retrato(t, r, x + 56, yy + ALTURA_CARTAO / 2, 40, r.romance ? t.cor : tom(t.cor, 0.6));
    const tx = x + 112;
    const larg = l - 112 - 16;
    await escrever(t, r.nome, 22, t.escuro, tx, yy + 16, larg);
    const lp = await larguraDaPilula(r.status.emoji, r.status.nome, 16, 32);
    await pilula(t, r.status.emoji, r.status.nome, tx, yy + 50, { tam: 16, altura: 32, fundo: r.romance ? tom(t.cor, 0.75) : "#F1ECEF" });
    // O ship ao lado da pílula, se couber (inteiro fica na tela da relação).
    const sobra = larg - lp - 34;
    if (r.ship && sobra > 50) {
      await porIcone(t, "💘", 20, tx + lp + 8, yy + 56);
      await escrever(t, r.ship, 15, t.suave, tx + lp + 32, yy + 58, sobra - 4);
    }
    const cheios = Math.floor(r.afinidade / p.porCoracao);
    coracoes(t, tx + 1, yy + 110, cheios, Math.round(p.max / p.porCoracao), 8, 19);
    await escreverDireita(t, String(r.afinidade), 18, t.suave, x + l - 16, yy + 100);
  }
  const linhas = Math.ceil(Math.min(NA_TELA, p.relacoes.length) / COLUNAS);
  y += linhas * (ALTURA_CARTAO + GAP) - GAP;
  if (p.mais > 0) {
    const m = await linhaQueCabe(`e mais ${p.mais}: abra pelo menu "Abrir uma relação"`, 17, UTIL, t.suave);
    t.pecas.push({ input: m.input, left: Math.round(LARGURA / 2 - m.w / 2), top: y + 14 });
    y += 40;
  }
  return fechar(t, y + 34);
}

const NA_CAIXA = 3;
/** 📨 Esperando a sua resposta: até 3 pedidos/convites lado a lado (o resto vira "+N"; responde-se pelos menus). */
async function caixaDeEntrada(t: Tela, caixa: readonly ItemDaCaixa[], y: number): Promise<number> {
  const a = 138;
  t.svg.push(`<rect x="${PAD}" y="${y}" width="${UTIL}" height="${a}" rx="26" fill="#FFF6E2" stroke="#E2A93B" stroke-width="3"/>`);
  await porIcone(t, "📨", 28, PAD + 20, y + 12);
  await escrever(t, "Esperando a sua resposta", 19, "#7A5A1E", PAD + 56, y + 15, 400);
  if (caixa.length > NA_CAIXA) await escreverDireita(t, `+${caixa.length - NA_CAIXA} nos menus abaixo`, 16, "#9A7A3E", PAD + UTIL - 22, y + 18, 300);
  const gap = 14;
  const n = Math.min(NA_CAIXA, caixa.length);
  const l = (UTIL - 36 - gap * (NA_CAIXA - 1)) / NA_CAIXA;
  for (const [k, c] of caixa.slice(0, n).entries()) {
    const x = PAD + 18 + k * (l + gap);
    const yy = y + 52;
    t.svg.push(cartao(t, x, yy, l, 72, 20));
    await retrato(t, c, x + 38, yy + 36, 24, tom(t.cor, 0.5));
    t.svg.push(`<circle cx="${x + 58}" cy="${yy + 56}" r="13" fill="#FFFFFF"/>`);
    await porIcone(t, c.emoji, 20, x + 48, yy + 46);
    const tx = x + 78;
    const larg = l - 78 - 12;
    await escrever(t, c.nome, 18, t.escuro, tx, yy + 8, larg);
    await escrever(t, c.texto, 15, t.escuro, tx, yy + 30, larg);
    await escrever(t, c.sub, 14, t.suave, tx, yy + 50, larg);
  }
  return y + a + 18;
}

export interface Degrau { emoji: string; nome: string; afinidade: number; estado: "feito" | "atual" | "proximo" | "depois" }
export interface PainelDoPar {
  eu: Retrato;
  outro: Retrato;
  /** "🤝 Amizade", "🫶 Melhores amigos" ou null (sem relação). */
  status: { emoji: string; nome: string } | null;
  afinidade: number;
  max: number;
  porCoracao: number;
  degraus: readonly Degrau[];
  /** Linhas curtas com emoji no começo (ship, torcida, pedido aberto, encontro, próximo passo). */
  notas: readonly string[];
  /** A família do casal (noivos e casados, ou quem já tem filho junto): sobrenome, gestação e filhos. */
  familia?: FamiliaDoPar | null;
}
export interface FamiliaDoPar {
  /** O sobrenome escolhido; null = casados sem sobrenome ainda; undefined = não se aplica (noivos). */
  sobrenome?: string | null;
  /** A gestação: o texto, a linha de baixo e quanto já passou (0 a 1; null = pedido ainda sem resposta). */
  gestacao: { texto: string; sub: string; fracao: number | null } | null;
  /** Os filhos dos dois: na árvore (nome) e os que esperam alguém assumir. */
  filhos: readonly string[];
  esperando: number;
}

export async function desenharPar(corNumero: number, p: PainelDoPar): Promise<Buffer> {
  const t = novaTela(corNumero);
  // Os dois, frente a frente, e o coração com a afinidade no meio.
  const y = 24;
  const a = 300;
  t.svg.push(cartao(t, PAD, y, UTIL, a, 34));
  const raio = 92;
  const cxA = PAD + 150;
  const cxB = LARGURA - PAD - 150;
  const cy = y + 128;
  await retrato(t, p.eu, cxA, cy, raio, t.cor);
  await retrato(t, p.outro, cxB, cy, raio, t.cor);
  for (const [r, cx] of [[p.eu, cxA], [p.outro, cxB]] as const) {
    const nome = await linhaQueCabe(r.nome, 22, 270, t.escuro);
    t.pecas.push({ input: nome.input, left: Math.round(cx - nome.w / 2), top: cy + raio + 18 });
  }
  t.svg.push(`<path d="M${cxA + raio + 16} ${cy} H${cxB - raio - 16}" stroke="${tom(t.cor, 0.45)}" stroke-width="5" stroke-dasharray="3 12" stroke-linecap="round"/>`,
    coracao(LARGURA / 2, cy - 4, 170, 0, t.cor), coracao(LARGURA / 2 - 22, cy - 30, 34, -20, "#FFFFFF", 0.45));
  const num = await linhaQueCabe(String(p.afinidade), 36, 140, "#FFFFFF");
  t.pecas.push({ input: num.input, left: Math.round(LARGURA / 2 - num.w / 2), top: Math.round(cy - 18 - num.h / 2) });
  const de = await linhaQueCabe(`de ${p.max.toLocaleString("pt-BR")}`, 15, 140, "#FFFFFF");
  t.pecas.push({ input: de.input, left: Math.round(LARGURA / 2 - de.w / 2), top: Math.round(cy + 8) });
  const total = Math.round(p.max / p.porCoracao);
  const largura = total * 26;
  coracoes(t, LARGURA / 2 - largura / 2, cy + 98, Math.floor(p.afinidade / p.porCoracao), total, 10, 26);
  const st = p.status ?? { emoji: "🤍", nome: "Ainda sem relação" };
  const pl = await larguraDaPilula(st.emoji, st.nome, 19, 40);
  await pilula(t, st.emoji, st.nome, LARGURA / 2 - pl / 2, cy + 120, { tam: 19, altura: 40 });

  // A escada do status.
  const ye = y + a + 22;
  const ae = 168;
  t.svg.push(cartao(t, PAD, ye, UTIL, ae, 28));
  await escrever(t, "O caminho de vocês", 19, t.suave, PAD + 24, ye + 14);
  const passo = (UTIL - 120) / (p.degraus.length - 1);
  const yc = ye + 82;
  const xs = p.degraus.map((_, n) => PAD + 60 + n * passo);
  for (let n = 0; n < p.degraus.length - 1; n++) {
    const feito = p.degraus[n + 1]!.estado === "feito" || p.degraus[n + 1]!.estado === "atual";
    t.svg.push(`<path d="M${xs[n]! + 34} ${yc} H${xs[n + 1]! - 34}" stroke="${feito ? t.cor : tom(t.cor, 0.7)}" stroke-width="6" stroke-linecap="round"${feito ? "" : ' stroke-dasharray="2 12"'}/>`);
  }
  for (const [n, d] of p.degraus.entries()) {
    const x = xs[n]!;
    const cheio = d.estado === "feito" || d.estado === "atual";
    if (d.estado === "atual") t.svg.push(`<circle cx="${x}" cy="${yc}" r="40" fill="none" stroke="${t.cor}" stroke-width="4" opacity="0.45"/>`);
    t.svg.push(`<circle cx="${x}" cy="${yc}" r="32" fill="${cheio ? tom(t.cor, 0.55) : d.estado === "proximo" ? "#FFFFFF" : "#F1ECEF"}" stroke="${cheio ? t.cor : d.estado === "proximo" ? t.suave : "#D9CDD4"}" stroke-width="${d.estado === "proximo" ? 3.5 : 3}"${d.estado === "proximo" ? ' stroke-dasharray="6 5"' : ""}/>`);
    await porIcone(t, d.emoji, 38, x - 19, yc - 19, d.estado === "depois");
    const nome = await linhaQueCabe(d.nome, 17, passo - 8, cheio || d.estado === "proximo" ? t.escuro : "#A898A2");
    t.pecas.push({ input: nome.input, left: Math.round(x - nome.w / 2), top: yc + 40 });
    if (!cheio && d.afinidade > 0) {
      const req = await linhaQueCabe(`💗 ${d.afinidade}`, 14, passo - 8, p.afinidade >= d.afinidade ? "#3F9A62" : "#A898A2");
      t.pecas.push({ input: req.input, left: Math.round(x - req.w / 2), top: yc + 62 });
    }
  }

  // A família de vocês.
  let yn = ye + ae + 18;
  if (p.familia) yn = await familiaDoPar(t, p.familia, yn);
  // As notas.
  if (p.notas.length) {
    const an = 22 + p.notas.length * 38;
    t.svg.push(cartao(t, PAD, yn, UTIL, an, 24));
    for (const [n, s] of p.notas.entries()) {
      const { emoji, resto } = separarEmoji(s);
      const yy = yn + 14 + n * 38;
      if (emoji) await porIcone(t, emoji, 26, PAD + 22, yy + 2);
      await escrever(t, resto, 18, t.escuro, PAD + 58, yy + 4, UTIL - 80);
    }
    yn += an + 18;
  }
  return fechar(t, yn + 16);
}

/** 👪 A família de vocês: o sobrenome e os filhos em pílulas; a gestação com a barra dos 7 dias. */
async function familiaDoPar(t: Tela, f: FamiliaDoPar, y: number): Promise<number> {
  const a = f.gestacao ? 150 : 104;
  t.svg.push(cartao(t, PAD, y, UTIL, a, 24));
  await porIcone(t, "👪", 30, PAD + 22, y + 16);
  await escrever(t, "A família de vocês", 19, t.suave, PAD + 62, y + 20, 260);
  const pilulas: { emoji: string; texto: string; fundo?: string; cor?: string }[] = [];
  if (f.sobrenome !== undefined) pilulas.push(f.sobrenome ? { emoji: "🏷️", texto: `família ${f.sobrenome}` } : { emoji: "🏷️", texto: "sem sobrenome: escolham abaixo", fundo: "#F1ECEF", cor: "#8F8089" });
  for (const nome of f.filhos.slice(0, 4)) pilulas.push({ emoji: "👶", texto: nome });
  if (f.filhos.length > 4) pilulas.push({ emoji: "👪", texto: `+${f.filhos.length - 4}` });
  if (f.esperando) pilulas.push({ emoji: "🍼", texto: `${f.esperando} esperando alguém assumir`, fundo: "#FFF6E2", cor: "#7A5A1E" });
  if (!pilulas.length) pilulas.push({ emoji: "🌱", texto: "nenhum filho ainda", fundo: "#F1ECEF", cor: "#8F8089" });
  let x = PAD + 22;
  for (const pl of pilulas) {
    const l = await larguraDaPilula(pl.emoji, pl.texto, 16, 32, 300);
    if (x + l > PAD + UTIL - 20) break;
    await pilula(t, pl.emoji, pl.texto, x, y + 58, { tam: 16, altura: 32, max: 300, ...(pl.fundo ? { fundo: pl.fundo } : {}), ...(pl.cor ? { cor: pl.cor } : {}) });
    x += l + 8;
  }
  if (f.gestacao) {
    const g = f.gestacao;
    const yg = y + 102;
    await porIcone(t, "🤰", 30, PAD + 22, yg + 2);
    const tx = await escrever(t, g.texto, 18, t.escuro, PAD + 62, yg + 6, 520);
    if (g.fracao !== null) {
      const bx = PAD + 62 + tx.w + 20;
      const bl = PAD + UTIL - 230 - bx;
      t.svg.push(barraSvg(bx, yg + 12, bl, 14, g.fracao, t.cor, "#F1ECEF"));
    }
    await escreverDireita(t, g.sub, 17, t.suave, PAD + UTIL - 22, yg + 7, 200);
  }
  return y + a + 18;
}
