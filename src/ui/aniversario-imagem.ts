// 🎂 ANIVERSÁRIOS em imagem (pedido do dono, 27/11/2026). Três telas, no kit de painel-kit.ts:
//   - desenharProximos: o 📅 Próximos aniversários como CALENDÁRIO das próximas 5 semanas (a semana de hoje primeiro,
//     domingo a sábado), com os retratos e os nomes nos dias, o dia de hoje em destaque e os dias que já passaram
//     apagados; à direita, "Mais adiante" com quem vem depois dessas semanas.
//   - desenharMes: a lista do dia 1º como o calendário do mês inteiro (um nome por linha no dia; não coube, "+N").
//   - desenharParabens: o post da meia-noite como um CARTÃO DE ANIVERSÁRIO (varal de bandeirinhas, confete, o retrato
//     com chapéu de festa, o nome grande e o bolo com as velas).
// Só desenha: os dados chegam prontos de src/sistemas/aniversarios.ts.

import sharp from "sharp";
import { brilho, coracao, sakura, sorteador, texto, tom } from "./banner.ts";
import { escrever, escreverDireita, icone, linhaQueCabe, porIcone, recorte, type Tela } from "./celular-kit.ts";
import { PAD, UTIL, cabecalho, cartao, fechar, novaTela } from "./painel-kit.ts";

/** Foto: o caminho da aparência da ficha, ou os bytes já baixados (o avatar do Discord), ou nada (👤). */
export type Foto = string | Buffer | null;
export interface PessoaNoCalendario { nome: string; foto: Foto; voce?: boolean }

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"] as const;
const CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"] as const;
const SEMANA = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"] as const;
const DIA_MS = 86_400_000;
/** Altura máxima de toda tela (o Discord encolhe imagem alta). */
export const ALTURA_MAX = 820;

/** Retrato recortado (círculo); aceita bytes (avatar baixado) além do caminho. */
async function retratoBuf(f: Foto, cor: string, lado: number): Promise<Buffer> {
  if (Buffer.isBuffer(f)) {
    try {
      const base = await sharp(f, { animated: false }).resize(lado, lado, { fit: "cover", position: "top" }).flatten({ background: tom(cor, 0.85) }).png().toBuffer();
      const mascara = Buffer.from(`<svg width="${lado}" height="${lado}"><circle cx="${lado / 2}" cy="${lado / 2}" r="${lado / 2}" fill="#fff"/></svg>`);
      return await sharp(base).composite([{ input: mascara, blend: "dest-in" }]).png().toBuffer();
    } catch { /* bytes ruins: cai no 👤 */ }
    return recorte(null, "👤", cor, lado, lado, lado / 2);
  }
  return recorte(f, "👤", cor, lado, lado, lado / 2);
}

/** Retrato redondo com aro, centrado em (cx, cy). */
async function retrato(t: Tela, f: Foto, cx: number, cy: number, raio: number, aro: string, grossura = 4) {
  t.svg.push(`<circle cx="${cx}" cy="${cy}" r="${raio + grossura}" fill="${aro}"/>`);
  t.pecas.push({ input: await retratoBuf(f, t.cor, Math.round(raio * 2)), left: Math.round(cx - raio), top: Math.round(cy - raio) });
}

// ---------------- O calendário (comum às duas telas) ----------------

interface Celula {
  dia: number;
  /** "1 dez": o primeiro dia de um mês no meio da grade. */
  marca?: string;
  hoje?: boolean;
  /** Já passou (ou é de outro mês, no calendário do mês). */
  apagado?: boolean;
  pessoas: PessoaNoCalendario[];
}

/** Uma grade 7 × n de células, com os dias da semana em cima. Devolve a altura usada. */
async function grade(t: Tela, x: number, y: number, l: number, celulas: Celula[], alturaDaLinha: number): Promise<number> {
  const gap = 8;
  const cl = (l - gap * 6) / 7;
  for (const [k, s] of SEMANA.entries()) {
    const r = await texto(s, 15, k === 0 ? tom(t.cor, -0.2) : t.suave, 1);
    t.pecas.push({ input: r.input, left: Math.round(x + k * (cl + gap) + cl / 2 - r.w / 2), top: y });
  }
  const y0 = y + 28;
  for (const [n, c] of celulas.entries()) {
    const cx = x + (n % 7) * (cl + gap);
    const cy = y0 + Math.floor(n / 7) * (alturaDaLinha + gap);
    await celula(t, c, cx, cy, cl, alturaDaLinha);
  }
  const linhas = Math.ceil(celulas.length / 7);
  return 28 + linhas * alturaDaLinha + (linhas - 1) * gap;
}

async function celula(t: Tela, c: Celula, x: number, y: number, l: number, a: number) {
  const tem = c.pessoas.length > 0;
  const fundo = c.hoje ? tom(t.cor, 0.7) : tem ? tom(t.cor, 0.86) : tom(t.cor, 0.94);
  const opac = c.apagado && !c.hoje ? 0.45 : 0.95;
  t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="16" fill="${fundo}" opacity="${opac}"${c.hoje ? ` stroke="${t.cor}" stroke-width="4"` : tem ? ` stroke="${tom(t.cor, 0.55)}" stroke-width="2"` : ""}/>`);
  // O número do dia (e o "1 dez" da virada do mês).
  const corDia = c.apagado && !c.hoje ? tom(t.suave, 0.45) : t.escuro;
  const num = await texto(c.marca ?? String(c.dia), c.marca ? 15 : 18, corDia);
  t.pecas.push({ input: num.input, left: Math.round(x + 10), top: y + 7 });
  if (c.hoje) {
    const h = await texto("HOJE", 12, "#FFFFFF", 1);
    const hl = h.w + 14;
    t.svg.push(`<rect x="${x + l - hl - 7}" y="${y + 8}" width="${hl}" height="${h.h + 6}" rx="${(h.h + 6) / 2}" fill="${t.cor}"/>`);
    t.pecas.push({ input: h.input, left: Math.round(x + l - hl - 7 + 7), top: y + 11 });
  } else if (tem) {
    await porIcone(t, "🎂", 22, x + l - 29, y + 6);
  }
  if (!tem) return;
  // Larga (o mês inteiro): uma pessoa por linha (retrato + nome). Estreita (próximas semanas): retratos em pilha + nome.
  if (l >= 140) {
    const passo = 27;
    const cabe = Math.max(1, Math.floor((a - 36) / passo));
    const nomes = c.pessoas.length <= cabe ? c.pessoas : c.pessoas.slice(0, cabe - 1);
    for (const [k, p] of nomes.entries()) {
      const ly = y + 34 + k * passo;
      await retrato(t, p.foto, x + 22, ly + 11, 11, p.voce ? t.cor : "#FFFFFF", 2);
      await escrever(t, p.nome, 15, p.voce ? tom(t.cor, -0.35) : t.escuro, x + 40, ly + 2, l - 48);
    }
    if (nomes.length < c.pessoas.length) {
      const resto = c.pessoas.slice(nomes.length);
      const ly = y + 34 + nomes.length * passo;
      for (const [k, p] of resto.slice(0, 3).entries()) await retrato(t, p.foto, x + 22 + k * 15, ly + 11, 11, "#FFFFFF", 2);
      await escrever(t, `+${resto.length}`, 15, t.suave, x + 22 + Math.min(3, resto.length) * 15 + 2, ly + 2, 60);
    }
    return;
  }
  const raio = Math.min(21, (a - 60) / 2);
  const mostra = c.pessoas.slice(0, 3);
  const passo = raio * 1.25;
  const largura = raio * 2 + (mostra.length - 1) * passo;
  const cy = y + 36 + raio;
  for (const [k, p] of [...mostra.entries()].reverse()) {
    await retrato(t, p.foto, x + l / 2 - largura / 2 + raio + k * passo, cy, raio, p.voce ? t.cor : "#FFFFFF", 3);
  }
  const primeiro = c.pessoas[0]!;
  const extra = c.pessoas.length > 1 ? ` +${c.pessoas.length - 1}` : "";
  const nm = await linhaQueCabe(`${primeiro.nome.split(" ")[0]}${extra}`, 14, l - 10, primeiro.voce ? tom(t.cor, -0.35) : t.escuro);
  t.pecas.push({ input: nm.input, left: Math.round(x + l / 2 - nm.w / 2), top: Math.round(cy + raio + 5) });
}

// ---------------- 📅 Próximos aniversários ----------------

export interface Proximo extends PessoaNoCalendario {
  /** Dias até o aniversário (0 = hoje), como o `diasAte` dos aniversários. */
  em: number;
  /** "3 de janeiro" (para a lista "Mais adiante"). */
  data: string;
}
export interface Proximos {
  hoje: { ano: number; mes: number; dia: number };
  /** Todos os marcados, em ordem de `em`. */
  pessoas: readonly Proximo[];
  total: number;
  /** "25 de novembro" (o da pessoa) ou null (não marcou). */
  seu: string | null;
}

/** Semanas do calendário dos próximos. */
export const SEMANAS = 5;
const MAIS_ADIANTE = 7;

export async function desenharProximos(corNumero: number, p: Proximos): Promise<Buffer> {
  const t = novaTela(corNumero);
  const hojeMs = Date.UTC(p.hoje.ano, p.hoje.mes - 1, p.hoje.dia);
  const semanaDeHoje = new Date(hojeMs).getUTCDay();
  const fimDaGrade = SEMANAS * 7 - semanaDeHoje; // `em` a partir do qual a pessoa não cabe mais na grade
  const y = (await cabecalho(t, "📅", "Próximos aniversários", `${p.total} marcados na cidade ・ hoje é ${p.hoje.dia} de ${MESES[p.hoje.mes - 1]}`,
    [{ emoji: "🎂", texto: p.seu ? `O seu: ${p.seu}` : "Você ainda não marcou" }])) + 22;

  const lc = 836;
  const celulas: Celula[] = [];
  for (let k = 0; k < SEMANAS * 7; k++) {
    const em = k - semanaDeHoje;
    const d = new Date(hojeMs + em * DIA_MS);
    const dia = d.getUTCDate();
    celulas.push({
      dia, hoje: em === 0, apagado: em < 0,
      ...(dia === 1 && k > 0 ? { marca: `1 ${CURTO[d.getUTCMonth()]}` } : {}),
      pessoas: em < 0 ? [] : p.pessoas.filter((x) => x.em === em),
    });
  }
  const linha = 100;
  const altura = 16 + 28 + SEMANAS * linha + (SEMANAS - 1) * 8 + 16;
  t.svg.push(cartao(t, PAD, y, lc, altura, 28));
  // O mês (ou os dois meses) da grade, à direita dos dias da semana não: no canto do cartão, pequeno.
  await grade(t, PAD + 16, y + 16, lc - 32, celulas, linha);

  // Mais adiante: quem vem depois das 5 semanas.
  const xr = PAD + lc + 16;
  const lr = UTIL - lc - 16;
  t.svg.push(cartao(t, xr, y, lr, altura, 28));
  await porIcone(t, "🗓️", 30, xr + 16, y + 16);
  await escrever(t, "Mais adiante", 22, t.escuro, xr + 54, y + 19, lr - 70);
  const depois = p.pessoas.filter((x) => x.em >= fimDaGrade).slice(0, MAIS_ADIANTE);
  if (!p.total) {
    t.svg.push(sakura(xr + lr / 2 + 40, y + 190, 16, 20, tom(t.cor, 0.45), "#FFFFFF", 0.8));
    await porIcone(t, "🎂", 78, xr + lr / 2 - 39, y + 170);
    const v1 = await linhaQueCabe("Ninguém marcou ainda.", 18, lr - 30, t.escuro);
    const v2 = await linhaQueCabe("Seja o primeiro!", 18, lr - 30, t.suave);
    t.pecas.push({ input: v1.input, left: Math.round(xr + lr / 2 - v1.w / 2), top: y + 262 }, { input: v2.input, left: Math.round(xr + lr / 2 - v2.w / 2), top: y + 290 });
  } else if (!depois.length) {
    const v = await linhaQueCabe("Todo mundo já está no calendário.", 16, lr - 30, t.suave);
    t.pecas.push({ input: v.input, left: Math.round(xr + lr / 2 - v.w / 2), top: y + 70 });
  }
  for (const [k, x] of depois.entries()) {
    const ly = y + 64 + k * 74;
    t.svg.push(`<rect x="${xr + 12}" y="${ly}" width="${lr - 24}" height="64" rx="18" fill="${x.voce ? tom(t.cor, 0.8) : tom(t.cor, 0.9)}"/>`);
    await retrato(t, x.foto, xr + 44, ly + 32, 23, x.voce ? t.cor : "#FFFFFF", 3);
    await escrever(t, x.nome, 18, t.escuro, xr + 78, ly + 9, lr - 104);
    await escrever(t, `${x.data} ・ em ${x.em} dias`, 14, t.suave, xr + 78, ly + 36, lr - 104);
  }
  const mais = p.pessoas.filter((x) => x.em >= fimDaGrade).length - depois.length;
  if (mais > 0) await escreverDireita(t, `e mais ${mais}`, 14, t.suave, xr + lr - 18, y + altura - 26, lr - 30);
  // Sobrou lugar embaixo: o bolo e um recado (o cartão não fica vazio).
  else if (p.total && depois.length <= MAIS_ADIANTE - 3) {
    const yb = y + altura - 190;
    t.svg.push(`<ellipse cx="${xr + lr / 2}" cy="${yb + 112}" rx="70" ry="11" fill="${tom(t.cor, 0.75)}"/>`,
      sakura(xr + lr / 2 + 76, yb + 22, 14, 20, tom(t.cor, 0.45), "#FFFFFF", 0.8), brilho(xr + lr / 2 - 78, yb + 40, 8, tom(t.cor, 0.3)));
    await porIcone(t, "🎂", 110, xr + lr / 2 - 55, yb + 4);
    const v = await linhaQueCabe("Na meia-noite do dia, a cidade comemora", 14, lr - 30, t.suave);
    t.pecas.push({ input: v.input, left: Math.round(xr + lr / 2 - v.w / 2), top: yb + 136 });
  }
  return fechar(t, y + altura + 30);
}

// ---------------- 📅 Aniversariantes do mês (dia 1º) ----------------

export interface DoMes {
  mes: number;
  ano: number;
  /** Quem faz aniversário em cada dia (chave = o dia). */
  porDia: ReadonlyMap<number, readonly PessoaNoCalendario[]>;
  total: number;
}

const DIAS_NO_MES = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();

export async function desenharMes(corNumero: number, m: DoMes): Promise<Buffer> {
  const t = novaTela(corNumero);
  const nome = MESES[m.mes - 1]!;
  const y = (await cabecalho(t, "📅", `Aniversariantes de ${nome}`, m.total ? `${m.total} na cidade este mês` : "Ninguém marcou aniversário neste mês. Ainda dá tempo!",
    [{ emoji: "🎂", texto: `${m.ano}` }])) + 22;
  const primeiro = new Date(Date.UTC(m.ano, m.mes - 1, 1)).getUTCDay();
  const dias = DIAS_NO_MES(m.ano, m.mes);
  const celulas: Celula[] = [];
  const antes = DIAS_NO_MES(m.ano, m.mes - 1);
  for (let k = 0; k < primeiro; k++) celulas.push({ dia: antes - primeiro + k + 1, apagado: true, pessoas: [] });
  for (let d = 1; d <= dias; d++) celulas.push({ dia: d, pessoas: [...(m.porDia.get(d) ?? [])] });
  for (let d = 1; celulas.length % 7; d++) celulas.push({ dia: d, apagado: true, pessoas: [] });
  const semanas = celulas.length / 7;
  // Cabe na altura máxima: 5 semanas têm linhas mais altas que 6.
  const disponivel = ALTURA_MAX - y - 30 - 32 - 28 - (semanas - 1) * 8;
  const linha = Math.min(112, Math.floor(disponivel / semanas));
  const altura = 16 + 28 + semanas * linha + (semanas - 1) * 8 + 16;
  t.svg.push(cartao(t, PAD, y, UTIL, altura, 28));
  await grade(t, PAD + 16, y + 16, UTIL - 32, celulas, linha);
  return fechar(t, y + altura + 30);
}

// ---------------- 🎂 Cartão de parabéns (meia-noite) ----------------

export interface Parabens {
  nome: string;
  foto: Foto;
  /** "27 de novembro". */
  data: string;
}

const LP = 1200;
const AP = 600;
/** Confete: cores de festa, todas pastel. */
const CONFETE = ["#FFB3C7", "#FFD98A", "#B5E4FF", "#C9B5FF", "#B8F0C9", "#FFFFFF"];

export async function desenharParabens(corNumero: number, p: Parabens): Promise<Buffer> {
  const t = novaTela(corNumero);
  const sorte = sorteador(`${p.nome}:${p.data}`);
  const base: string[] = [];
  // Fundo: a cor em degradê com poá, a costura e um brilho atrás do retrato.
  base.push(`<defs><pattern id="poa" width="36" height="36" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="3.4" fill="#FFFFFF" opacity="0.5"/><circle cx="27" cy="27" r="3.4" fill="#FFFFFF" opacity="0.5"/></pattern>
    <linearGradient id="ceu" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tom(t.cor, 0.72)}"/><stop offset="1" stop-color="${tom(t.cor, 0.45)}"/></linearGradient>
    <radialGradient id="luz" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.85"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient></defs>`,
  `<rect width="${LP}" height="${AP}" rx="36" fill="url(#ceu)"/><rect width="${LP}" height="${AP}" rx="36" fill="url(#poa)"/>`,
  `<rect x="10" y="10" width="${LP - 20}" height="${AP - 20}" rx="30" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-dasharray="9 7" opacity="0.85"/>`);

  // Confete espalhado (com semente: o mesmo nome sai sempre igual).
  for (let n = 0; n < 70; n++) {
    const x = 30 + sorte() * (LP - 60);
    const yy = 80 + sorte() * (AP - 110);
    const c = CONFETE[Math.floor(sorte() * CONFETE.length)]!;
    const g = Math.round(sorte() * 180);
    base.push(sorte() < 0.5
      ? `<rect x="${x}" y="${yy}" width="10" height="5" rx="2" fill="${c}" transform="rotate(${g} ${x} ${yy})" opacity="0.9"/>`
      : `<circle cx="${x}" cy="${yy}" r="${2.5 + sorte() * 2.5}" fill="${c}" opacity="0.9"/>`);
  }

  // O varal de bandeirinhas em cima (duas curvas).
  const varal = (y0: number, curva: number, n: number, deslocar: number) => {
    base.push(`<path d="M0 ${y0} Q${LP / 2} ${y0 + curva} ${LP} ${y0}" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.9"/>`);
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5 + deslocar) / n;
      const x = f * LP;
      const yy = (1 - f) * (1 - f) * y0 + 2 * (1 - f) * f * (y0 + curva) + f * f * y0;
      const c = [t.cor, "#FFFFFF", tom(t.cor, 0.5), "#FFD98A"][k % 4]!;
      base.push(`<path d="M${x - 20} ${yy - 2} L${x + 20} ${yy - 2} L${x} ${yy + 38} Z" fill="${c}" stroke="${tom(t.cor, -0.25)}" stroke-width="1.5" stroke-opacity="0.25"/>`);
      if (k % 4 === 1) base.push(coracao(x, yy + 13, 13, 0, t.cor));
    }
  };
  varal(-8, 92, 16, 0);
  varal(-30, 70, 12, 0.5);

  // O retrato: um halo, o aro branco grosso com costura e o chapéu de festa.
  const rx = 300;
  const ry = 340;
  const raio = 150;
  base.push(`<circle cx="${rx}" cy="${ry}" r="${raio + 70}" fill="url(#luz)"/>`);
  t.svg.push(`<circle cx="${rx}" cy="${ry + 8}" r="${raio + 16}" fill="${tom(t.cor, -0.45)}" opacity="0.15"/>`,
    `<circle cx="${rx}" cy="${ry}" r="${raio + 16}" fill="#FFFFFF"/>`,
    `<circle cx="${rx}" cy="${ry}" r="${raio + 9}" fill="none" stroke="${t.cor}" stroke-width="3" stroke-dasharray="7 6"/>`);
  t.pecas.push({ input: await retratoBuf(p.foto, t.cor, raio * 2), left: rx - raio, top: ry - raio });
  // Chapéu de festa inclinado no alto do retrato (por cima da foto: vai no SVG "de cima").
  const cima: string[] = [];
  const hx = rx + 84;
  const hy = ry - raio + 18;
  cima.push(`<g transform="translate(${hx} ${hy}) rotate(24)">
    <clipPath id="chapeu"><path d="M-46 0 L46 0 L0 -118 Z"/></clipPath>
    <path d="M-46 0 L46 0 L0 -118 Z" fill="${t.cor}"/>
    <g clip-path="url(#chapeu)">${[0, 1, 2, 3, 4].map((k) => `<path d="M-60 ${-16 - k * 26} L60 ${-48 - k * 26} L60 ${-36 - k * 26} L-60 ${-4 - k * 26} Z" fill="#FFFFFF" opacity="0.75"/>`).join("")}</g>
    <path d="M-46 0 L46 0 L0 -118 Z" fill="none" stroke="${tom(t.cor, -0.35)}" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="0" cy="-122" r="15" fill="#FFD98A" stroke="${tom(t.cor, -0.35)}" stroke-width="3"/>
    <rect x="-52" y="-6" width="104" height="14" rx="7" fill="#FFFFFF" stroke="${tom(t.cor, -0.35)}" stroke-width="2.5"/>
  </g>`);
  // Corações e sakuras em volta do retrato.
  t.svg.push(coracao(rx - raio - 18, ry + 70, 34, -18, "#FFFFFF"), coracao(rx - raio + 2, ry + 112, 22, 12, t.cor),
    sakura(rx + raio + 6, ry + raio - 22, 24, 10, "#FFFFFF", tom(t.cor, 0.2)), brilho(rx - raio - 6, ry - 90, 12, "#FFFFFF"), brilho(rx + raio + 30, ry + 20, 9, "#FFFFFF"));

  // O texto num cartão branco à direita.
  const cx = 540;
  const cy = 150;
  const cl = LP - cx - 56;
  const ca = 300;
  t.svg.push(`<rect x="${cx}" y="${cy + 8}" width="${cl}" height="${ca}" rx="30" fill="${tom(t.cor, -0.5)}" opacity="0.12"/>`,
    `<rect x="${cx}" y="${cy}" width="${cl}" height="${ca}" rx="30" fill="#FFFFFF" opacity="0.96"/>`,
    `<rect x="${cx + 10}" y="${cy + 10}" width="${cl - 20}" height="${ca - 20}" rx="22" fill="none" stroke="${tom(t.cor, 0.45)}" stroke-width="2.5" stroke-dasharray="8 6"/>`);
  // A fita com o título em japonês por cima do cartão.
  const fita = await texto("お誕生日おめでとう", 22, "#FFFFFF", 2);
  const fl = fita.w + 70;
  const fx = cx + cl / 2 - fl / 2;
  const fy = cy - 26;
  t.svg.push(`<path d="M${fx - 26} ${fy + 12} L${fx} ${fy + 12} L${fx} ${fy + 52} L${fx - 26} ${fy + 52} L${fx - 14} ${fy + 32} Z" fill="${tom(t.cor, -0.2)}"/>`,
    `<path d="M${fx + fl + 26} ${fy + 12} L${fx + fl} ${fy + 12} L${fx + fl} ${fy + 52} L${fx + fl + 26} ${fy + 52} L${fx + fl - 12 + 26} ${fy + 32} Z" fill="${tom(t.cor, -0.2)}"/>`,
    `<rect x="${fx}" y="${fy}" width="${fl}" height="48" rx="12" fill="${t.cor}"/>`);
  t.pecas.push({ input: fita.input, left: Math.round(fx + fl / 2 - fita.w / 2), top: Math.round(fy + 24 - fita.h / 2) });

  const meio = cx + cl / 2;
  const centro = async (s: string, tam: number, cor: string, y: number, max = cl - 80) => {
    const r = await linhaQueCabe(s, tam, max, cor);
    t.pecas.push({ input: r.input, left: Math.round(meio - r.w / 2), top: Math.round(y) });
    return r;
  };
  await centro("Feliz aniversário,", 30, t.suave, cy + 46);
  // O nome: grande numa linha; comprido, menor ou em duas linhas (quebra no espaço mais perto do meio).
  const max = cl - 80;
  let linhas = [p.nome];
  let tam = 60;
  if ((await texto(p.nome, 60, "#000")).w > max) {
    tam = 48;
    if ((await texto(p.nome, 48, "#000")).w > max) {
      const espacos = [...p.nome.matchAll(/ /g)].map((m) => m.index!);
      const corte = espacos.sort((a, b) => Math.abs(a - p.nome.length / 2) - Math.abs(b - p.nome.length / 2))[0];
      if (corte !== undefined) { linhas = [p.nome.slice(0, corte), p.nome.slice(corte + 1)]; tam = 40; }
    }
  }
  let yn = cy + (linhas.length > 1 ? 84 : 92 + (60 - tam) / 2);
  let largura = 0;
  for (const s of linhas) {
    const r = await centro(s, tam, t.escuro, yn, max);
    largura = Math.max(largura, r.w);
    yn += r.h + (linhas.length > 1 ? 2 : 0);
  }
  const sub = Math.min(largura, max) / 2;
  t.svg.push(`<path d="M${meio - sub} ${yn + 12} q${sub / 2} 10 ${sub} 0 t${sub} 0" fill="none" stroke="${tom(t.cor, 0.3)}" stroke-width="4" stroke-linecap="round"/>`);
  await centro("Hoje a cidade inteira comemora com você", 21, t.suave, yn + 32);
  // A data numa pílula.
  const dt = await texto(p.data, 20, t.escuro);
  const pl = dt.w + 66;
  const py = cy + ca - 66;
  t.svg.push(`<rect x="${meio - pl / 2}" y="${py}" width="${pl}" height="42" rx="21" fill="${tom(t.cor, 0.8)}"/>`);
  const ic = await icone("📅", 26);
  if (ic) t.pecas.push({ input: ic, left: Math.round(meio - pl / 2 + 14), top: py + 8 });
  t.pecas.push({ input: dt.input, left: Math.round(meio - pl / 2 + 48), top: Math.round(py + 21 - dt.h / 2) });

  // O bolo (arte 🎂) num pratinho, os presentes e o confete estourando, na beira de baixo.
  const bx = cx + cl - 120;
  const by = AP - 236;
  t.svg.push(`<ellipse cx="${bx + 95}" cy="${by + 188}" rx="105" ry="16" fill="${tom(t.cor, -0.4)}" opacity="0.16"/>`,
    `<ellipse cx="${bx + 95}" cy="${by + 180}" rx="100" ry="15" fill="#FFFFFF" stroke="${tom(t.cor, 0.4)}" stroke-width="3"/>`);
  await porIcone(t, "🎂", 190, bx, by);
  await porIcone(t, "🎁", 96, cx + 30, AP - 128);
  await porIcone(t, "🎉", 92, LP - 130, 96);
  t.svg.push(sakura(cx + 160, AP - 60, 20, 30, "#FFFFFF", tom(t.cor, 0.2)), coracao(cx + 220, AP - 76, 24, 14, "#FFFFFF"),
    brilho(LP - 70, AP - 230, 12, "#FFFFFF"), brilho(cx - 20, 120, 10, "#FFFFFF"), sakura(60, AP - 60, 22, 40, "#FFFFFF", tom(t.cor, 0.2), 0.8));

  const svg = `<svg width="${LP}" height="${AP}" xmlns="http://www.w3.org/2000/svg">${base.join("")}${t.svg.join("")}</svg>`;
  const topo = Buffer.from(`<svg width="${LP}" height="${AP}" xmlns="http://www.w3.org/2000/svg">${cima.join("")}</svg>`);
  // O chapéu vem depois da foto (por cima dela); os ícones e os textos por último.
  const [foto, ...resto] = t.pecas;
  return sharp(Buffer.from(svg)).composite([foto!, { input: topo, left: 0, top: 0 }, ...resto]).webp({ quality: 90 }).toBuffer();
}
