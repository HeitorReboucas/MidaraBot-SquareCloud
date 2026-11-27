// 🌟 PONTOS DE ATRIBUTO e o NÍVEL em imagem (pedido do dono, 27/11/2026), deitadas como a do /perfil, no kit de painel-kit.ts.
// Os dados chegam prontos de src/sistemas/pontos.ts (este arquivo não lê sistema nenhum).
//   - desenharPontos: à esquerda a MEDALHA DO NÍVEL (o aviso de nível: roseta com o número, "subiu de nível!" com confete
//     quando há ponto livre, o título, a barra de XP e o "+1 ponto de atributo" do nível que dá ponto); à direita os 4
//     atributos em bolinhas como o post-it do /perfil (cheia = atual, vazada = até o potencial).
//   - desenharConfirmarPonto: "Corpo 5 → 6" com a bolinha nova brilhando e, ao lado, o que muda de verdade (vida máxima,
//     espaço da mochila, status de combate, tempo e erros perdoados nos minigames), tudo calculado pelos sistemas.

import { brilho, coracao, tom } from "./banner.ts";
import { escrever, escreverDireita, escreverParagrafo, linhaQueCabe, porIcone, type Tela } from "./celular-kit.ts";
import { LARGURA, PAD, UTIL, VERDE, cabecalho, cartao, fechar, larguraDaPilula, novaTela, pilula } from "./painel-kit.ts";

export interface NivelNaMedalha {
  nivel: number;
  titulo: string;
  emoji: string;
  noNivel: number;
  precisa: number;
  maximo: boolean;
}
export interface AtributoNosPontos { emoji: string; nome: string; resumo: string; atual: number; potencial: number }
export interface PainelDePontos {
  nome: string;
  nivel: NivelNaMedalha;
  livres: number;
  /** "1 ponto a cada 3 níveis". */
  regra: string;
  /** O nível de agora deu ponto de atributo (o "+1 ponto" da medalha). */
  deuPonto: boolean;
  /** Sem ponto livre: o nível do próximo (null = nível máximo). */
  proximoPonto: number | null;
  atributos: readonly AtributoNosPontos[];
  /** Linha de baixo (a legenda das bolinhas). */
  legenda: string;
}

const AMARELO = "#E9B949";
const CONFETE = ["#F28CB1", "#8FD3F4", "#F9D56E", "#A7E3A1", "#C7A8F0"];

/** Texto centrado em cx. */
async function centro(t: Tela, s: string, tam: number, cor: string, cx: number, y: number, max: number, esp = 0): Promise<number> {
  const r = await linhaQueCabe(s, tam, max, cor, esp);
  t.pecas.push({ input: r.input, left: Math.round(cx - r.w / 2), top: Math.round(y) });
  return r.h;
}

/** A roseta: círculo ondulado na cor, aro tracejado e as duas fitas embaixo. */
function roseta(t: Tela, cx: number, cy: number, r: number): void {
  const fita = (lado: number) => {
    const x0 = cx + lado * r * 0.28;
    const x1 = cx + lado * r * 0.78;
    const y0 = cy + r * 0.5;
    const y1 = cy + r * 1.55;
    return `<path d="M${x0 - 20} ${y0} L${x0 + 20} ${y0} L${x1 + 20} ${y1} L${x1} ${y1 - 18} L${x1 - 20} ${y1} Z" fill="${tom(t.cor, lado < 0 ? -0.12 : -0.22)}"/>`;
  };
  const pontas = 28;
  const onda = Array.from({ length: pontas }, (_, i) => {
    const a = (i / pontas) * Math.PI * 2;
    const rr = i % 2 ? r * 0.9 : r;
    return `${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`;
  }).join(" ");
  t.svg.push(fita(-1), fita(1),
    `<polygon points="${onda}" fill="${t.cor}" transform="translate(0 5)" opacity="0.25"/>`,
    `<polygon points="${onda}" fill="${t.cor}"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r * 0.74}" fill="${tom(t.cor, -0.12)}"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r * 0.66}" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="5 5" opacity="0.9"/>`);
}

/** Confete espalhado (determinístico) num retângulo. */
function confete(t: Tela, x: number, y: number, l: number, a: number): void {
  for (let n = 0; n < 22; n++) {
    const px = x + ((n * 97) % 100) / 100 * l;
    const py = y + ((n * 61 + 17) % 100) / 100 * a;
    const cor = CONFETE[n % CONFETE.length]!;
    t.svg.push(n % 3 === 0
      ? `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4" fill="${cor}"/>`
      : `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="12" height="5" rx="2" fill="${cor}" transform="rotate(${(n * 37) % 180} ${px.toFixed(1)} ${py.toFixed(1)})"/>`);
  }
}

/** 🎉 A medalha do nível (o aviso de nível): roseta, título, barra de XP e o ponto. */
async function medalha(t: Tela, d: Pick<PainelDePontos, "livres" | "nivel" | "deuPonto">, x: number, y: number, l: number, a: number, celebrar = d.livres > 0): Promise<void> {
  t.svg.push(cartao(t, x, y, l, a, 28, celebrar ? tom(t.cor, 0.35) : undefined));
  const cx = x + l / 2;
  if (celebrar) confete(t, x + 24, y + 54, l - 48, 150);
  // A faixa do topo.
  const faixa = celebrar ? "SUBIU DE NÍVEL!" : "SEU NÍVEL";
  const f = await linhaQueCabe(faixa, 19, l - 120, "#FFFFFF", 2);
  const lf = f.w + 60;
  t.svg.push(`<path d="M${cx - lf / 2 - 18} ${y + 22} h18 v34 h-18 l10 -17 Z" fill="${tom(t.cor, -0.3)}"/>`,
    `<path d="M${cx + lf / 2 + 18} ${y + 22} h-18 v34 h18 l-10 -17 Z" fill="${tom(t.cor, -0.3)}"/>`,
    `<rect x="${cx - lf / 2}" y="${y + 16}" width="${lf}" height="36" rx="8" fill="${tom(t.cor, -0.18)}"/>`);
  t.pecas.push({ input: f.input, left: Math.round(cx - f.w / 2), top: Math.round(y + 34 - f.h / 2) });
  const cy = y + 128;
  const r = 60;
  roseta(t, cx, cy, r);
  t.svg.push(brilho(cx - r - 18, cy - 30, 11, AMARELO), brilho(cx + r + 20, cy + 6, 8, AMARELO), coracao(cx + r + 6, cy - r + 4, 26, 15, tom(t.cor, 0.3)));
  await centro(t, "NÍVEL", 13, "#FFFFFF", cx, cy - 30, 100, 2);
  await centro(t, String(d.nivel.nivel), d.nivel.nivel >= 10 ? 40 : 46, "#FFFFFF", cx, cy - 14, 76);
  // O título.
  const yt = cy + r + 40;
  const tit = await linhaQueCabe(d.nivel.titulo, 24, l - 90, t.escuro);
  const lt = tit.w + 40;
  await porIcone(t, d.nivel.emoji, 32, cx - lt / 2, yt - 3);
  t.pecas.push({ input: tit.input, left: Math.round(cx - lt / 2 + 40), top: Math.round(yt) });
  // A barra de XP.
  const yb = yt + 42;
  const bl = l - 64;
  const fr = d.nivel.maximo ? 1 : Math.max(0, Math.min(1, d.nivel.noNivel / Math.max(1, d.nivel.precisa)));
  t.svg.push(`<rect x="${x + 32}" y="${yb}" width="${bl}" height="22" rx="11" fill="#FFFFFF" stroke="${tom(t.cor, 0.45)}" stroke-width="2.5"/>`,
    `<rect x="${x + 35}" y="${yb + 3}" width="${Math.max(16, (bl - 6) * fr)}" height="16" rx="8" fill="${t.cor}"/>`,
    `<rect x="${x + 41}" y="${yb + 6}" width="${Math.max(0, (bl - 6) * fr - 14)}" height="4" rx="2" fill="#FFFFFF" opacity="0.5"/>`);
  await centro(t, d.nivel.maximo ? "Nível máximo!" : `XP ${d.nivel.noNivel.toLocaleString("pt-BR")} / ${d.nivel.precisa.toLocaleString("pt-BR")}`, 16, t.suave, cx, yb + 28, bl);
  // O ponto deste nível.
  if (d.deuPonto) {
    const s = "+1 ponto de atributo neste nível";
    const lp = await larguraDaPilula("✨", s, 16, 34);
    await pilula(t, "✨", s, cx - lp / 2, y + a - 52, { tam: 16, altura: 34, fundo: "#FFF3D1", cor: "#8A6512" });
  }
}

/** As bolinhas de um atributo: cheias até o atual, vazadas até o potencial; `nova` brilha (a do ponto que vai entrar). */
function bolinhas(t: Tela, x: number, cy: number, atual: number, potencial: number, passo: number, raio: number, nova?: number): void {
  for (let k = 0; k < potencial; k++) {
    const bx = x + raio + k * passo;
    if (k === nova) {
      t.svg.push(`<circle cx="${bx}" cy="${cy}" r="${raio + 6}" fill="${tom(AMARELO, 0.5)}" opacity="0.7"/>`,
        `<circle cx="${bx}" cy="${cy}" r="${raio}" fill="${AMARELO}" stroke="${tom(AMARELO, -0.3)}" stroke-width="2"/>`);
      continue;
    }
    const cheia = k < atual;
    t.svg.push(`<circle cx="${bx}" cy="${cy}" r="${raio}" fill="${cheia ? t.cor : "#FFFFFF"}" stroke="${cheia ? tom(t.cor, -0.25) : tom(t.cor, 0.35)}" stroke-width="2"/>`);
  }
}

export async function desenharPontos(corNumero: number, d: PainelDePontos): Promise<Buffer> {
  const t = novaTela(corNumero);
  const chip = d.livres
    ? { emoji: "✨", texto: `${d.livres} ponto${d.livres > 1 ? "s" : ""} livre${d.livres > 1 ? "s" : ""}` }
    : { emoji: "⏳", texto: d.proximoPonto ? `próximo ponto no nível ${d.proximoPonto}` : "todos os pontos já vieram" };
  const y = (await cabecalho(t, "✨", "Onde vai o seu ponto?", `${d.nome} ・ ${d.regra}`, [chip])) + 20;
  const a = 380;
  const lm = 380;
  await medalha(t, d, PAD, y, lm, a);

  // Os atributos.
  const xa = PAD + lm + 16;
  const la = UTIL - lm - 16;
  t.svg.push(cartao(t, xa, y, la, a, 28));
  await porIcone(t, "📊", 30, xa + 22, y + 16);
  await escrever(t, "Atributos", 22, t.escuro, xa + 62, y + 20, 300);
  await escreverDireita(t, "atual / potencial", 16, t.suave, xa + la - 24, y + 26, 300);
  const passoLinha = (a - 70) / Math.max(1, d.atributos.length);
  const maior = Math.max(1, ...d.atributos.map((x) => x.potencial));
  const xb = xa + 270;
  const lb = la - 270 - 124;
  const passo = Math.min(26, lb / maior);
  const raio = Math.max(4, Math.min(10, Math.floor(passo / 2) - 2));
  for (const [k, at] of d.atributos.entries()) {
    const yy = y + 62 + k * passoLinha;
    const cheio = at.atual >= at.potencial;
    t.svg.push(`<rect x="${xa + 14}" y="${yy}" width="${la - 28}" height="${passoLinha - 8}" rx="18" fill="${cheio ? "#F6F2F4" : tom(t.cor, 0.88)}"/>`);
    await porIcone(t, at.emoji, 42, xa + 26, yy + (passoLinha - 8) / 2 - 21);
    await escrever(t, at.nome, 22, t.escuro, xa + 80, yy + 12, 180);
    await escrever(t, cheio ? "no potencial (o máximo)" : at.resumo, 15, t.suave, xa + 80, yy + 42, 180);
    bolinhas(t, xb, yy + (passoLinha - 8) / 2, at.atual, at.potencial, passo, raio);
    await escreverDireita(t, `${at.atual}/${at.potencial}`, 24, cheio ? "#A898A2" : t.escuro, xa + la - 30, yy + (passoLinha - 8) / 2 - 14, 90);
  }
  const yl = y + a + 14;
  const leg = await linhaQueCabe(d.legenda, 17, UTIL - 40, t.suave);
  t.pecas.push({ input: leg.input, left: Math.round(LARGURA / 2 - leg.w / 2), top: yl });
  return fechar(t, yl + 48);
}

// ---------------- Confirmar ----------------

export interface Consequencia { emoji: string; nome: string; antes: string; depois: string }
export interface ConfirmarPonto {
  atributo: { emoji: string; nome: string; resumo: string };
  atual: number;
  potencial: number;
  livres: number;
  /** O que muda (calculado pelos sistemas); vazio = só o número. */
  consequencias: readonly Consequencia[];
}

export async function desenharConfirmarPonto(corNumero: number, d: ConfirmarPonto): Promise<Buffer> {
  const t = novaTela(corNumero);
  const y = (await cabecalho(t, d.atributo.emoji, `Pôr 1 ponto em ${d.atributo.nome}?`, d.atributo.resumo,
    [{ emoji: "✨", texto: `${d.livres} ponto${d.livres === 1 ? "" : "s"} livre${d.livres === 1 ? "" : "s"}` }])) + 20;
  const colunas = 2;
  const linhas = Math.max(1, Math.ceil(d.consequencias.length / colunas));
  const aLinha = 78;
  const a = Math.max(300, 72 + linhas * aLinha + 10);

  // O número: antes → depois e as bolinhas.
  const lm = 420;
  t.svg.push(cartao(t, PAD, y, lm, a, 28, tom(t.cor, 0.4)));
  const cx = PAD + lm / 2;
  const cy = y + a / 2 - 40;
  const antes = await linhaQueCabe(String(d.atual), 76, 140, "#B8AAB3");
  const depois = await linhaQueCabe(String(d.atual + 1), 96, 160, t.escuro);
  const meio = 96;
  const total = antes.w + meio + depois.w;
  const x0 = cx - total / 2;
  t.svg.push(`<circle cx="${x0 + antes.w + meio + depois.w / 2}" cy="${cy}" r="${Math.max(56, depois.w / 2 + 18)}" fill="${tom(AMARELO, 0.72)}"/>`);
  t.pecas.push({ input: antes.input, left: Math.round(x0), top: Math.round(cy - antes.h / 2) },
    { input: depois.input, left: Math.round(x0 + antes.w + meio), top: Math.round(cy - depois.h / 2) });
  const sx = x0 + antes.w + 14;
  t.svg.push(`<path d="M${sx} ${cy} h${meio - 50} m-12 -12 l12 12 l-12 12" fill="none" stroke="${t.cor}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
    brilho(x0 + total + 6, cy - 50, 12, AMARELO), brilho(x0 + total + 22, cy - 22, 7, AMARELO));
  const lb = lm - 60;
  const passo = Math.min(24, lb / Math.max(1, d.potencial));
  const raio = Math.max(4, Math.min(9, Math.floor(passo / 2) - 2));
  const larg = (d.potencial - 1) * passo + raio * 2;
  bolinhas(t, cx - larg / 2, cy + 86, d.atual, d.potencial, passo, raio, d.atual);
  const falta = d.potencial - d.atual - 1;
  await centro(t, falta > 0 ? `potencial ${d.potencial} ・ depois faltam ${falta}` : `potencial ${d.potencial} ・ chega ao máximo`, 17, t.suave, cx, cy + 112, lb);

  // O que muda.
  const xm = PAD + lm + 16;
  const lmu = UTIL - lm - 16;
  t.svg.push(cartao(t, xm, y, lmu, a, 28));
  await porIcone(t, "📈", 30, xm + 22, y + 16);
  await escrever(t, "O que muda", 22, t.escuro, xm + 62, y + 20, 300);
  if (!d.consequencias.length) {
    await escreverParagrafo(t, `Só o número de ${d.atributo.nome}: ele conta nos requisitos das vagas, nos minigames e no que mais pedir esse atributo.`, 19, t.suave, xm + 26, y + 80, lmu - 52, 120);
  }
  const lc = (lmu - 44 - 12) / colunas;
  for (const [k, c] of d.consequencias.entries()) {
    const x = xm + 22 + (k % colunas) * (lc + 12);
    const yy = y + 66 + Math.floor(k / colunas) * aLinha;
    t.svg.push(`<rect x="${x}" y="${yy}" width="${lc}" height="${aLinha - 10}" rx="18" fill="${tom(t.cor, 0.88)}"/>`);
    await porIcone(t, c.emoji, 36, x + 12, yy + (aLinha - 10) / 2 - 18);
    await escrever(t, c.nome, 16, t.suave, x + 58, yy + 10, lc - 70);
    const vDepois = await linhaQueCabe(c.depois, 22, 140, VERDE);
    const vAntes = await escrever(t, c.antes, 20, t.escuro, x + 58, yy + 34, 120);
    const sa = x + 58 + vAntes.w + 10;
    t.svg.push(`<path d="M${sa} ${yy + 47} h18 m-6 -6 l6 6 l-6 6" fill="none" stroke="${t.suave}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`);
    t.pecas.push({ input: vDepois.input, left: Math.round(sa + 28), top: Math.round(yy + 46 - vDepois.h / 2) });
  }
  return fechar(t, y + a + 34);
}

// ---------------- 🎉 Subiu de nível (o aviso que só a pessoa vê) ----------------

export interface SubiuDeNivel {
  nome: string;
  de: number;
  nivel: NivelNaMedalha;
  /** O nível novo deu ponto de atributo (o "+1 ponto" da medalha). */
  deuPonto: boolean;
  livres: number;
  /** O que mudou, uma linha cada: emoji, o texto forte e um complemento ("+2 de vida máxima"...). */
  ganhos: readonly { emoji: string; forte: string; resto: string; destaque?: boolean }[];
}

/** O aviso de nível: a medalha comemorando à esquerda e, à direita, "do nível X para o Y" e o que veio junto. */
export async function desenharSubiuDeNivel(corNumero: number, d: SubiuDeNivel): Promise<Buffer> {
  const t = novaTela(corNumero);
  const y = (await cabecalho(t, "🎉", `${d.nome} subiu de nível!`, "só você está vendo este aviso", [{ emoji: "🌟", texto: `nível ${d.nivel.nivel}` }])) + 20;
  const a = 380;
  const lm = 380;
  await medalha(t, d, PAD, y, lm, a, true);
  const xa = PAD + lm + 16;
  const la = UTIL - lm - 16;
  t.svg.push(cartao(t, xa, y, la, a, 28));
  // "Nível 8 → 9" grande.
  const de = await linhaQueCabe(`Nível ${d.de}`, 30, 260, t.suave);
  t.pecas.push({ input: de.input, left: Math.round(xa + 28), top: y + 24 });
  const sx = xa + 28 + de.w + 14;
  t.svg.push(`<path d="M${sx} ${y + 39} H${sx + 26} M${sx + 16} ${y + 29} L${sx + 28} ${y + 39} L${sx + 16} ${y + 49}" stroke="${t.cor}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`);
  const para = await linhaQueCabe(`Nível ${d.nivel.nivel}`, 40, 300, t.cor);
  t.pecas.push({ input: para.input, left: Math.round(xa + 28 + de.w + 62), top: y + 14 });
  // Os ganhos.
  const passo = Math.min(68, (a - 90) / Math.max(1, d.ganhos.length));
  for (const [k, g] of d.ganhos.entries()) {
    const yy = y + 82 + k * passo;
    t.svg.push(`<rect x="${xa + 18}" y="${yy}" width="${la - 36}" height="${passo - 10}" rx="18" fill="${g.destaque ? "#FFF3D1" : tom(t.cor, 0.88)}"/>`);
    await porIcone(t, g.emoji, 34, xa + 32, yy + (passo - 10) / 2 - 17);
    const f = await escrever(t, g.forte, 21, g.destaque ? "#8A6512" : t.escuro, xa + 80, yy + (passo - 10) / 2 - 14, la - 140);
    await escrever(t, g.resto, 17, t.suave, xa + 80 + f.w + 10, yy + (passo - 10) / 2 - 10, la - 140 - f.w - 10);
  }
  return fechar(t, y + a + 30);
}
