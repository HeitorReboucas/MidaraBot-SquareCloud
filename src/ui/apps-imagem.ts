// Telas dos APPS do celular em imagem, de pé, na proporção 1:2 (600 × 1200; pedido do dono, 26/11/2026). A
// moldura, a lista e as peças vêm do kit (celular-kit.ts); aqui fica o desenho de cada app. A conversa do
// MiChat é deitada (chat-imagem.ts); a tela inicial, celular-imagem.ts.

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { brilho, paragrafo, sakura, semEmoji, texto, tom } from "./banner.ts";
import {
  A as A_TELA, L as L_TELA, AREA, FIM, TINTA, VERDE, VERMELHO, cabem, cartaoBranco, escrever, escreverDireita, escreverParagrafo, fecharTela, lista, porIcone, recorte, resumo,
  rotulo, telaDeApp, vazio, barraDeRolagem, type LinhaDaLista, type OpcoesDaLista,
} from "./celular-kit.ts";

export { AREA, corDaTela } from "./celular-kit.ts";
export type { LinhaDaLista } from "./celular-kit.ts";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

// ---------------- Lista genérica (Chat, Contatos, Market, Jobs, extrato...) ----------------

export interface TelaDeLista extends OpcoesDaLista {
  /** Caixinhas no topo (saldo, vagas...). */
  resumo?: readonly { rotulo: string; valor: string; cor?: string }[];
  /** Rótulo da lista ("SUAS CONVERSAS"). */
  rotulo?: string;
  /** Uma frase curta antes da lista. */
  frase?: string;
  /** Gráfico de linha depois do resumo (pedido do dono, 27/11/2026: as cotações da bolsa e do MiCoin). */
  grafico?: GraficoDeLinha;
}

/** Os fechamentos em ordem (o último é o de agora) e os rótulos das pontas ("30 dias", "hoje"). */
export interface GraficoDeLinha { valores: readonly number[]; inicio: string; fim: string }
export const ALTURA_DO_GRAFICO = 214;

/** O gráfico de linha (área preenchida, verde se subiu no período e vermelha se caiu), num cartão branco. Devolve a altura. */
async function grafico(t: Awaited<ReturnType<typeof telaDeApp>>, g: GraficoDeLinha, y: number): Promise<number> {
  const { x, l } = AREA;
  const a = ALTURA_DO_GRAFICO - 14;
  t.svg.push(cartaoBranco(x, y, l, a, 22));
  const v = g.valores.length > 1 ? g.valores : [g.valores[0] ?? 0, g.valores[0] ?? 0];
  const min = Math.min(...v);
  const max = Math.max(...v);
  const folga = (max - min) * 0.12 || Math.max(1, max * 0.05);
  const [lo, hi] = [min - folga, max + folga];
  const gx = x + 16;
  const gl = l - 32;
  const gy = y + 40;
  const ga = a - 78;
  const px = (k: number) => gx + (k / (v.length - 1)) * gl;
  const py = (n: number) => gy + ga - ((n - lo) / (hi - lo)) * ga;
  const subiu = v[v.length - 1]! >= v[0]!;
  const cor = subiu ? VERDE : VERMELHO;
  const linha = v.map((n, k) => `${k ? "L" : "M"}${px(k).toFixed(1)} ${py(n).toFixed(1)}`).join(" ");
  for (const f of [0, 0.5, 1]) t.svg.push(`<path d="M${gx} ${(gy + ga * f).toFixed(1)} H${gx + gl}" stroke="${tom(t.cor, 0.7)}" stroke-width="1.5" stroke-dasharray="5 6"/>`);
  t.svg.push(`<defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cor}" stop-opacity="0.32"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></linearGradient></defs>`,
    `<path d="${linha} L${px(v.length - 1).toFixed(1)} ${gy + ga} L${gx} ${gy + ga} Z" fill="url(#area)"/>`,
    `<path d="${linha}" fill="none" stroke="${cor}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`,
    `<circle cx="${px(v.length - 1).toFixed(1)}" cy="${py(v[v.length - 1]!).toFixed(1)}" r="7" fill="#FFFFFF" stroke="${cor}" stroke-width="4"/>`);
  const fmt = (n: number) => `M¥ ${Math.round(n).toLocaleString("pt-BR")}`;
  await escrever(t, "Fechamentos", 17, t.escuro, x + 16, y + 10);
  await escreverDireita(t, `${fmt(min)} – ${fmt(max)}`, 15, t.suave, x + l - 16, y + 12);
  await escrever(t, g.inicio, 14, t.suave, gx, y + a - 30);
  await escreverDireita(t, g.fim, 14, t.suave, gx + gl, y + a - 30);
  return ALTURA_DO_GRAFICO;
}

/** Uma tela de app com resumo (opcional), rótulo e a lista padrão. */
export async function desenharLista(cor: number, hora: string, app: { nome: string; emoji: string }, sub: string, o: TelaDeLista): Promise<Buffer> {
  const t = await telaDeApp(cor, hora, app, sub);
  let y = AREA.y;
  if (o.resumo?.length) y = (await resumo(t, y, o.resumo)) + 16;
  if (o.grafico) y += await grafico(t, o.grafico, y);
  if (o.frase) {
    const h = await escreverParagrafo(t, o.frase, 19, t.suave, AREA.x + 4, y, AREA.l - 8, 80);
    y += h + 12;
  }
  if (o.rotulo) y += (await rotulo(t, o.rotulo, AREA.x + 4, y)) + 10;
  await lista(t, { ...o, y });
  return fecharTela(t);
}
/** Quantas linhas a lista padrão mostra, conforme o que vai em cima dela. */
export const linhasDaLista = (o: { resumo?: boolean; rotulo?: boolean; frase?: boolean } = {}) =>
  cabem(AREA.y + (o.resumo ? 108 : 0) + (o.rotulo ? 28 : 0) + (o.frase ? 60 : 0));

// ---------------- 📰 MiNews: a página do jornal ----------------

export interface NoticiaNaTela { titulo: string; texto: string; assinatura: string; quando: string; foto?: string | null }
export async function desenharNews(cor: number, hora: string, principal: NoticiaNaTela | null, outras: string[], pagina: string, posicao?: { inicio: number; total: number }): Promise<Buffer> {
  const t = await telaDeApp(cor, hora, { nome: "MiNews", emoji: "📰" }, `O jornal da cidade ・ ${pagina}`);
  const { x, l } = AREA;
  let y = AREA.y;
  t.svg.push(cartaoBranco(x - 8, y - 6, l + 16, FIM - y + 12, 24, 0.94));
  const cab = await texto("MIDARA SHIMBUN 新聞", 30, t.escuro, 2);
  t.pecas.push({ input: cab.input, left: Math.round(x + (l - cab.w) / 2), top: y + 8 });
  y += cab.h + 18;
  t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="4" fill="${t.escuro}"/><rect x="${x}" y="${y + 8}" width="${l}" height="1.5" fill="${t.escuro}"/>`);
  y += 26;
  if (!principal) {
    await vazio(t, "📰", "Nenhuma notícia ainda.", y + 80);
    return fecharTela(t);
  }
  const tit = await paragrafo(semEmoji(principal.titulo), 34, t.escuro, l);
  t.pecas.push({ input: tit.input, left: x, top: y });
  y += tit.h + 8;
  y += (await escrever(t, `${principal.assinatura} ・ ${principal.quando}`, 19, t.suave, x, y, l)).h + 14;
  if (principal.foto && existsSync(principal.foto)) {
    const alto = 250;
    t.pecas.push({ input: await recorte(principal.foto, "📰", t.cor, l, alto, 18), left: x, top: y });
    y += alto + 14;
  }
  const reservaMais = outras.length ? 40 + Math.min(3, outras.length) * 34 : 0;
  y += (await escreverParagrafo(t, principal.texto, 21, TINTA, x, y, l, FIM - y - reservaMais - 10)) + 16;
  if (outras.length) {
    t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="2" fill="${t.escuro}" opacity="0.5"/>`);
    y += 12;
    y += (await rotulo(t, "Mais notícias", x, y)) + 8;
    for (const o of outras.slice(0, 3)) {
      if (y > FIM - 30) break;
      y += (await escrever(t, `・ ${o}`, 21, t.escuro, x, y, l)).h + 8;
    }
  }
  if (posicao && posicao.total > 1) barraDeRolagem(t, AREA.y, AREA.a, posicao.inicio, 1, posicao.total);
  return fecharTela(t);
}

// ---------------- 📸 MiGram: perfil e grade de fotos ----------------

/** O texto recortado só no desenho das letras (sem a folga da linha), para centralizar de verdade num selo. */
async function tinta(t: { input: Buffer; w: number; h: number }): Promise<{ input: Buffer; w: number; h: number }> {
  const { data, info } = await sharp(t.input).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true }).catch(() => ({ data: t.input, info: { width: t.w, height: t.h } }));
  return { input: data, w: info.width, h: info.height };
}

export interface FotoNaGrade { arquivo: string | null; curtidas: number; numero: number }
export const GRAM_COLUNAS = 3;
export const GRAM_LINHAS = 4;
/** O topo do perfil (posts, curtidas, seguidores, seguindo) e a grade. `o`: o subtítulo, o rótulo da grade e o texto de vazio. */
export async function desenharGram(cor: number, hora: string,
  eu: { nome: string; foto: string | null; emoji: string; posts: number; curtidas: number; seguidores?: number; seguindo?: number },
  grade: FotoNaGrade[], posicao: { inicio: number; total: number },
  o: { subtitulo?: string; rotulo?: string; vazio?: string } = {}): Promise<Buffer> {
  const t = await telaDeApp(cor, hora, { nome: "MiGram", emoji: "📸" }, o.subtitulo ?? "O que a cidade está postando");
  const { x, l } = AREA;
  let y = AREA.y;
  t.svg.push(cartaoBranco(x, y, l, 124, 26));
  t.pecas.push({ input: await recorte(eu.foto, eu.emoji, t.cor, 96, 96, 48), left: x + 14, top: y + 14 });
  await escrever(t, eu.nome, 30, t.escuro, x + 126, y + 16, l - 140);
  await escrever(t, `${eu.posts} post(s) ・ ${eu.curtidas} curtida(s)`, 20, t.suave, x + 128, y + 58, l - 140);
  await escrever(t, `${eu.seguidores ?? 0} seguidor(es) ・ ${eu.seguindo ?? 0} seguindo`, 20, t.suave, x + 128, y + 86, l - 140);
  y += 140;
  const nome = o.rotulo ?? "Feed";
  y += (await rotulo(t, posicao.total ? `${nome} ・ ${posicao.inicio + 1}-${posicao.inicio + grade.length} de ${posicao.total}` : nome, x + 4, y)) + 10;
  if (!grade.length) {
    await vazio(t, "📸", o.vazio ?? "Ninguém postou ainda. Seja o primeiro!", y + 40);
    return fecharTela(t);
  }
  const largura = l - (posicao.total > grade.length ? 16 : 0);
  const gap = 10;
  const lado = Math.floor((largura - gap * (GRAM_COLUNAS - 1)) / GRAM_COLUNAS);
  for (const [n, f] of grade.slice(0, GRAM_COLUNAS * GRAM_LINHAS).entries()) {
    const cx = x + (n % GRAM_COLUNAS) * (lado + gap);
    const cy = y + Math.floor(n / GRAM_COLUNAS) * (lado + gap);
    if (cy + lado > FIM) break;
    // Número (para abrir pelo menu) e curtidas, por cima da foto (na própria miniatura). O texto vai recortado pelo
    // desenho (`tinta`): a caixa da fonte tem a altura da linha e deixava tudo alto e torto dentro da pílula.
    const num = await tinta(await texto(String(f.numero), 16, "#FFFFFF"));
    const c = f.curtidas ? await tinta(await texto(`♡ ${f.curtidas}`, 17, VERMELHO)) : null;
    const pw = c ? c.w + 22 : 0, ph = 26, px = 8, py = lado - 8 - ph;
    const selos = `<svg width="${lado}" height="${lado}" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="15" fill="${t.escuro}" opacity="0.85"/>${c ? `<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="${ph / 2}" fill="#FFFFFF" opacity="0.9"/>` : ""}</svg>`;
    const mini = await sharp(await recorte(f.arquivo, "📸", t.cor, lado, lado, 18)).composite([
      { input: Buffer.from(selos), left: 0, top: 0 }, { input: num.input, left: Math.round(20 - num.w / 2), top: Math.round(20 - num.h / 2) },
      ...(c ? [{ input: c.input, left: Math.round(px + (pw - c.w) / 2), top: Math.round(py + (ph - c.h) / 2) }] : []),
    ]).png().toBuffer();
    t.pecas.push({ input: mini, left: cx, top: cy });
  }
  const linhas = Math.ceil(Math.min(grade.length, GRAM_COLUNAS * GRAM_LINHAS) / GRAM_COLUNAS);
  if (posicao.total > grade.length) barraDeRolagem(t, y, linhas * (lado + gap) - gap, posicao.inicio, grade.length, posicao.total);
  return fecharTela(t);
}

// ---------------- 📸 MiGram: uma postagem aberta ----------------

export interface PostNaTela {
  autor: string; retrato: string | null; emoji: string; onde: string; foto: string | null; legenda: string;
  curtidas: number; curtiu: boolean; comentarios: { nome: string; texto: string }[]; totalDeComentarios: number; posicao: string;
}
export async function desenharPost(cor: number, hora: string, p: PostNaTela): Promise<Buffer> {
  const t = await telaDeApp(cor, hora, { nome: "MiGram", emoji: "📸" }, `Postagem ${p.posicao}`);
  const { x, l } = AREA;
  let y = AREA.y;
  t.svg.push(cartaoBranco(x - 8, y - 6, l + 16, FIM - y + 12, 24, 0.94));
  t.pecas.push({ input: await recorte(p.retrato, p.emoji, t.cor, 62, 62, 31), left: x + 4, top: y + 4 });
  await escrever(t, p.autor, 26, t.escuro, x + 80, y + 6, l - 90);
  await escrever(t, p.onde, 18, t.suave, x + 82, y + 40, l - 90);
  y += 80;
  const alto = 440;
  t.pecas.push({ input: await recorte(p.foto, "📸", t.cor, l, alto, 18), left: x, top: y });
  y += alto + 14;
  // Curtidas e comentários (o coração cheio quando você curtiu).
  t.svg.push(`<path d="M0,0.38 C-0.55,0 -0.6,-0.5 -0.27,-0.55 C-0.1,-0.57 0,-0.44 0,-0.33 C0,-0.44 0.1,-0.57 0.27,-0.55 C0.6,-0.5 0.55,0 0,0.38Z" transform="translate(${x + 18} ${y + 16}) scale(34)" fill="${p.curtiu ? VERMELHO : "none"}" stroke="${VERMELHO}" stroke-width="0.09"/>`);
  const c1 = await escrever(t, `${p.curtidas} curtida(s)`, 21, t.escuro, x + 44, y + 2);
  await porIcone(t, "💬", 28, x + 64 + c1.w, y);
  await escrever(t, `${p.totalDeComentarios} comentário(s)`, 21, t.escuro, x + 98 + c1.w, y + 2, l - 110 - c1.w);
  y += 40;
  if (p.legenda) y += (await escreverParagrafo(t, p.legenda, 20, TINTA, x, y, l, Math.max(30, Math.min(150, FIM - y - 120)))) + 12;
  if (p.comentarios.length) {
    t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="1.5" fill="${t.escuro}" opacity="0.25"/>`);
    y += 10;
    for (const c of p.comentarios) {
      if (y > FIM - 34) break;
      const nome = await texto(semEmoji(c.nome), 18, t.escuro);
      t.pecas.push({ input: nome.input, left: x, top: y });
      y += (await escreverParagrafo(t, c.texto, 18, TINTA, x + nome.w + 10, y, l - nome.w - 10, Math.min(48, FIM - y))) + 8;
    }
  }
  return fecharTela(t);
}

/** Os comentários de uma postagem (cartões com o texto inteiro), de `inicio` em diante. Devolve quantos couberam. */
export async function desenharComentarios(cor: number, hora: string, de: string, comentarios: { nome: string; texto: string; quando: string; retrato: string | null; emoji: string }[],
  posicao: { inicio: number; total: number }): Promise<{ png: Buffer; mostrados: number }> {
  const t = await telaDeApp(cor, hora, { nome: "MiGram", emoji: "💬" }, `Comentários ・ post de ${de}`);
  const { x, l } = AREA;
  let y = AREA.y;
  if (!comentarios.length) {
    await vazio(t, "💬", "Nenhum comentário ainda. Comente primeiro!");
    return { png: await fecharTela(t), mostrados: 0 };
  }
  const largura = l - (posicao.total > 1 ? 16 : 0);
  let n = 0;
  for (const c of comentarios) {
    const p = await paragrafo(semEmoji(c.texto) || " ", 19, TINTA, largura - 92);
    const h = Math.max(78, p.h + 50);
    if (y + h > FIM && n > 0) break;
    const altura = Math.min(h, FIM - y);
    t.svg.push(cartaoBranco(x, y, largura, altura, 20));
    t.pecas.push({ input: await recorte(c.retrato, c.emoji, t.cor, 54, 54, 27), left: x + 12, top: y + 12 });
    await escrever(t, c.nome, 20, t.escuro, x + 78, y + 10, largura - 200);
    await escreverDireita(t, c.quando, 15, t.suave, x + largura - 14, y + 14, 120);
    const visivel = Math.min(p.h, altura - 50);
    t.pecas.push({ input: visivel < p.h ? await sharp(p.input).extract({ left: 0, top: 0, width: p.w, height: Math.max(1, visivel) }).png().toBuffer() : p.input, left: x + 78, top: y + 40 });
    y += altura + 10;
    n++;
  }
  if (posicao.total > n) barraDeRolagem(t, AREA.y, y - AREA.y - 10, posicao.inicio, n, posicao.total);
  return { png: await fecharTela(t), mostrados: n };
}

// ---------------- 🛒 MiMarket: um anúncio dos classificados ----------------

export interface AnuncioNaTela {
  titulo: string; emoji: string; preco: string | null; texto: string; efeito: string | null;
  vendedor: string; retrato: string | null; emojiDoVendedor: string; quando: string;
  /** "À venda", "Vendido", "Encerrado", "Seu anúncio"... */
  estado: string; corDoEstado?: string;
}
export async function desenharAnuncio(cor: number, hora: string, a: AnuncioNaTela): Promise<Buffer> {
  const t = await telaDeApp(cor, hora, { nome: "MiMarket", emoji: "🛒" }, "Classificados da cidade");
  const { x, l } = AREA;
  let y = AREA.y;
  t.svg.push(cartaoBranco(x - 8, y - 6, l + 16, FIM - y + 12, 26, 0.94));
  t.svg.push(`<circle cx="${x + l / 2}" cy="${y + 130}" r="120" fill="${tom(t.cor, 0.75)}"/>`, sakura(x + l / 2 + 104, y + 30, 20, 15, tom(t.cor, 0.35), "#FFFFFF", 0.85));
  await porIcone(t, a.emoji, 190, x + l / 2 - 95, y + 35);
  y += 272;
  const tit = await paragrafo(semEmoji(a.titulo), 32, t.escuro, l);
  t.pecas.push({ input: tit.input, left: Math.round(x + (l - tit.w) / 2), top: y });
  y += tit.h + 10;
  const preco = await texto(a.preco ?? "Preço a combinar", a.preco ? 40 : 26, a.preco ? VERDE : t.suave);
  t.pecas.push({ input: preco.input, left: Math.round(x + (l - preco.w) / 2), top: y });
  y += preco.h + 12;
  const est = await texto(semEmoji(a.estado), 18, "#FFFFFF");
  t.svg.push(`<rect x="${x + (l - est.w - 32) / 2}" y="${y}" width="${est.w + 32}" height="34" rx="17" fill="${a.corDoEstado ?? t.cor}"/>`);
  t.pecas.push({ input: est.input, left: Math.round(x + (l - est.w) / 2), top: y + 6 });
  y += 54;
  t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="1.5" fill="${t.escuro}" opacity="0.2"/>`);
  y += 14;
  t.pecas.push({ input: await recorte(a.retrato, a.emojiDoVendedor, t.cor, 58, 58, 29), left: x, top: y });
  await escrever(t, a.vendedor, 24, t.escuro, x + 74, y + 4, l - 80);
  await escrever(t, `anunciou ${a.quando}`, 17, t.suave, x + 76, y + 36, l - 80);
  y += 76;
  if (a.texto) y += (await escreverParagrafo(t, a.texto, 20, TINTA, x, y, l, Math.max(40, FIM - y - (a.efeito ? 80 : 10)))) + 12;
  if (a.efeito && y < FIM - 50) {
    t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="${Math.min(64, FIM - y)}" rx="16" fill="${tom(t.cor, 0.82)}"/>`);
    await escrever(t, a.efeito, 18, t.escuro, x + 16, y + 18, l - 32);
  }
  return fecharTela(t);
}

// ---------------- 💘 MiMatch: o cartão do perfil ----------------

export interface PerfilNaTela { nome: string; idade: number; raca: string; cidade: string; bio: string; foto: string | null; emoji: string }
export async function desenharMatch(cor: number, hora: string, p: PerfilNaTela | null, aviso: string): Promise<Buffer> {
  const t = await telaDeApp(cor, hora, { nome: "MiMatch", emoji: "💘" }, aviso);
  const { x, l } = AREA;
  let y = AREA.y;
  if (!p) {
    await vazio(t, "💘", aviso, y + 120);
    return fecharTela(t);
  }
  t.svg.push(cartaoBranco(x - 8, y - 6, l + 16, FIM - y - 110, 28, 0.94));
  t.pecas.push({ input: await recorte(p.foto, p.emoji, t.cor, l, 480, 24), left: x, top: y });
  y += 494;
  y += (await escrever(t, `${p.nome}, ${p.idade}`, 34, t.escuro, x + 4, y, l - 8)).h + 8;
  // Etiquetas: raça e cidade.
  let ex = x + 4;
  for (const e of [p.raca, p.cidade].filter(Boolean)) {
    const r = await texto(semEmoji(e), 18, t.escuro);
    t.svg.push(`<rect x="${ex}" y="${y}" width="${r.w + 24}" height="32" rx="16" fill="${tom(t.cor, 0.7)}"/>`);
    t.pecas.push({ input: r.input, left: ex + 12, top: y + 5 });
    ex += r.w + 34;
  }
  y += 46;
  await escreverParagrafo(t, p.bio || "(sem bio)", 21, TINTA, x + 4, y, l - 8, FIM - y - 124);
  for (const [n, e] of ["✖️", "💗"].entries()) {
    const cx = n ? x + l - 110 : x + 110;
    t.svg.push(`<circle cx="${cx}" cy="${FIM - 50}" r="46" fill="#FFFFFF" opacity="0.97" stroke="${tom(t.cor, 0.4)}" stroke-width="3"/>`);
    await porIcone(t, e, 52, cx - 26, FIM - 76);
  }
  return fecharTela(t);
}

// ---------------- 🗺️ MiMap: o mapa ilustrado ----------------

/** O mapa do Japão (arte do Codex, lote 22). */
export const ARTE_DO_MAPA = path.join(RAIZ, "assets", "celular", "mapa.webp");
/** Onde fica cada cidade NA ARTE (1024 × 1536), ao pé do marco desenhado, e de que lado vai o nome (Kanto é apertado). */
export const PINOS: Record<string, { x: number; y: number; lado: "esq" | "dir" | "baixo" | "cima" }> = {
  sapporo: { x: 722, y: 372, lado: "baixo" }, hanazono: { x: 640, y: 822, lado: "esq" }, tokyo: { x: 770, y: 868, lado: "dir" },
  yokohama: { x: 712, y: 952, lado: "baixo" }, kyoto: { x: 392, y: 968, lado: "cima" }, osaka: { x: 322, y: 1058, lado: "esq" },
};
/** Recorte da arte no app: tira um pouco do mar dos lados para o mapa ficar maior. */
const CORTE = { x: 46, l: 932 };
export interface CidadeNoMapa { chave: string; nome: string }
export async function desenharMapa(cor: number, hora: string, cidades: CidadeNoMapa[], escolhida: string | null, resumoDoTopo: string, aqui: string | null = null): Promise<Buffer> {
  const t = await telaDeApp(cor, hora, { nome: "MiMap", emoji: "🗺️" }, resumoDoTopo);
  const { x, y, l } = AREA;
  const escala = l / CORTE.l;
  const alto = Math.round(1536 * escala);
  const arte = existsSync(ARTE_DO_MAPA)
    ? await sharp(ARTE_DO_MAPA).extract({ left: CORTE.x, top: 0, width: CORTE.l, height: 1536 }).resize(l, alto).png().toBuffer()
    : await sharp({ create: { width: l, height: alto, channels: 4, background: "#CFE8F5" } }).png().toBuffer();
  t.pecas.push({ input: await sharp(arte).composite([{ input: Buffer.from(`<svg width="${l}" height="${alto}"><rect width="${l}" height="${alto}" rx="24" fill="#fff"/></svg>`), blend: "dest-in" }]).png().toBuffer(), left: x, top: y });
  // Pinos e etiquetas vão numa camada POR CIMA da arte (o fundo SVG fica por baixo dela).
  const pinos: string[] = [];
  const rotulos: string[] = [];
  const nomes: sharp.OverlayOptions[] = [];
  for (const c of cidades) {
    const pos = PINOS[c.chave];
    if (!pos) continue;
    const px = x + (pos.x - CORTE.x) * escala;
    const py = y + pos.y * escala;
    const sel = c.chave === escolhida;
    const voce = c.chave === aqui;
    const corPino = sel ? VERMELHO : voce ? t.cor : t.escuro;
    pinos.push(`<path d="M${px},${py} c-9,-12 -15,-19 -15,-27 a15,15 0 1 1 30,0 c0,8 -6,15 -15,27 z" fill="${corPino}" stroke="#FFFFFF" stroke-width="3.5"/><circle cx="${px}" cy="${py - 27}" r="5.5" fill="#FFFFFF"/>`);
    const r = await texto(voce ? `${c.nome} (você)` : c.nome, sel ? 20 : 17, sel ? VERMELHO : t.escuro);
    let lx = pos.lado === "esq" ? px - 28 - r.w : pos.lado === "dir" ? px + 28 : px - r.w / 2;
    const ly = pos.lado === "baixo" ? py + 6 : pos.lado === "cima" ? py - 44 - r.h : py - 22 - r.h / 2;
    lx = Math.min(Math.max(lx, x + 10), x + l - r.w - 10);
    rotulos.push(`<rect x="${lx - 8}" y="${ly - 3}" width="${r.w + 16}" height="${r.h + 6}" rx="${(r.h + 6) / 2}" fill="#FFFFFF" opacity="0.93" stroke="${corPino}" stroke-opacity="${sel || voce ? 1 : 0}" stroke-width="2"/>`);
    nomes.push({ input: r.input, left: Math.round(lx), top: Math.round(ly) });
  }
  t.pecas.push({ input: Buffer.from(`<svg width="${L_TELA}" height="${A_TELA}" xmlns="http://www.w3.org/2000/svg">${rotulos.join("")}${pinos.join("")}</svg>`), left: 0, top: 0 }, ...nomes);
  // Legenda embaixo do mapa.
  let ly = y + alto + 16;
  t.svg.push(cartaoBranco(x, ly, l, FIM - ly, 22));
  ly += 14;
  const legenda = escolhida ? `Lugares de ${cidades.find((c) => c.chave === escolhida)?.nome ?? ""} logo abaixo, no chat` : "Escolha uma cidade no menu para ver os lugares";
  await escrever(t, legenda, 20, t.escuro, x + 18, ly, l - 36);
  ly += 36;
  const itens: [string, string][] = [[t.cor, "Você está aqui"], ...(escolhida ? [[VERMELHO, "Cidade escolhida"] as [string, string]] : [])];
  let ix = x + 18;
  for (const [c, s] of itens) {
    t.svg.push(`<circle cx="${ix + 8}" cy="${ly + 11}" r="8" fill="${c}" stroke="#FFFFFF" stroke-width="2"/>`);
    ix += 24 + (await escrever(t, s, 17, t.suave, ix + 22, ly)).w + 20;
  }
  t.svg.push(brilho(x + l - 30, y + alto - 30, 9, "#FFFFFF"), sakura(x + l - 26, ly - 26, 14, 20, tom(t.cor, 0.5), "#FFFFFF"));
  return fecharTela(t);
}

// ---------------- 💳 MiBank: o cartão do banco ----------------

export interface MovimentoNaTela { descricao: string; valor: string; entrou: boolean }
export interface PayNaTela { nome: string; conta: string; carteira: string; investido: string; chave: string | null; movimentos: MovimentoNaTela[] }
export async function desenharPay(cor: number, hora: string, p: PayNaTela): Promise<Buffer> {
  const t = await telaDeApp(cor, hora, { nome: "MiBank", emoji: "💳" }, "O banco da cidade");
  const { x, l } = AREA;
  let y = AREA.y;
  const claro = "#FFFFFF";
  t.svg.push(
    `<defs><linearGradient id="cartao" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tom(t.cor, -0.15)}"/><stop offset="1" stop-color="${tom(t.cor, -0.5)}"/></linearGradient></defs>`,
    `<rect x="${x}" y="${y}" width="${l}" height="260" rx="28" fill="url(#cartao)"/>`,
    `<circle cx="${x + l - 40}" cy="${y + 30}" r="90" fill="#FFFFFF" opacity="0.08"/><circle cx="${x + 60}" cy="${y + 250}" r="70" fill="#FFFFFF" opacity="0.06"/>`,
    `<rect x="${x + 28}" y="${y + 76}" width="54" height="40" rx="8" fill="#F4D58D"/><rect x="${x + 28}" y="${y + 94}" width="54" height="3" fill="#C9A24E"/>`,
    sakura(x + l - 44, y + 44, 18, 0, tom(t.cor, 0.6), "#FFFFFF"),
  );
  await escrever(t, "MiBank", 30, claro, x + 28, y + 22, undefined, 1);
  await escrever(t, "SALDO NA CONTA", 16, tom(t.cor, 0.7), x + 28, y + 134, undefined, 2);
  await escrever(t, p.conta, 44, claro, x + 28, y + 156, l - 56);
  await escrever(t, `${p.nome.toUpperCase()}  ・  ${p.chave ? `CHAVE ${p.chave}` : "SEM CHAVE"}`, 18, tom(t.cor, 0.8), x + 28, y + 220, l - 56, 1);
  y += 278;
  y = (await resumo(t, y, [{ rotulo: "Carteira", valor: p.carteira }, { rotulo: "Investido", valor: p.investido }], 96)) + 18;
  t.svg.push(cartaoBranco(x, y, l, FIM - y, 20));
  await rotulo(t, "Últimas movimentações", x + 18, y + 16);
  y += 52;
  if (!p.movimentos.length) await escrever(t, "Nada por aqui ainda.", 20, "#8A7A86", x + 18, y);
  for (const mv of p.movimentos) {
    if (y > FIM - 44) break;
    const v = await escreverDireita(t, `${mv.entrou ? "+" : "−"} ${mv.valor}`, 20, mv.entrou ? VERDE : VERMELHO, x + l - 18, y);
    await escrever(t, mv.descricao, 19, TINTA, x + 18, y, l - 52 - v.w);
    y += 42;
    t.svg.push(`<rect x="${x + 18}" y="${y - 11}" width="${l - 36}" height="1" fill="${t.escuro}" opacity="0.12"/>`);
  }
  return fecharTela(t);
}

// ---------------- 🏠 MiHome: a vitrine de uma moradia ----------------

export interface ImovelNaTela {
  nome: string; emoji: string; resumo: string; preco: string; cidade: string; bau: number; moradores: number;
  /** "contas M¥ 250/semana" (o que sai por semana), ou null (nada por semana). */
  iptu: string | null; venda: string; saldo: string; podePagar: boolean;
  /** "Você já tem um apartamento" */
  aviso?: string;
}
export async function desenharImovel(cor: number, hora: string, d: ImovelNaTela): Promise<Buffer> {
  const t = await telaDeApp(cor, hora, { nome: "MiHome", emoji: "🏠" }, "Comprar uma moradia");
  const { x, l } = AREA;
  let y = AREA.y;
  t.svg.push(cartaoBranco(x - 8, y - 6, l + 16, 404, 26, 0.94));
  t.svg.push(`<circle cx="${x + l / 2}" cy="${y + 118}" r="108" fill="${tom(t.cor, 0.75)}"/>`, sakura(x + l / 2 + 96, y + 26, 20, 15, tom(t.cor, 0.35), "#FFFFFF", 0.85), brilho(x + l / 2 - 104, y + 190, 8, "#FFFFFF"));
  await porIcone(t, d.emoji, 170, x + l / 2 - 85, y + 32);
  y += 240;
  const nome = await paragrafo(semEmoji(d.nome), 32, t.escuro, l - 20);
  t.pecas.push({ input: nome.input, left: Math.round(x + (l - nome.w) / 2), top: y });
  y += nome.h + 12;
  const preco = await texto(d.preco, 40, VERDE);
  t.pecas.push({ input: preco.input, left: Math.round(x + (l - preco.w) / 2), top: y });
  y += preco.h + 8;
  const sub = await texto(semEmoji(d.iptu ? `+ ${d.iptu}` : "Sem aluguel: é sua"), 19, t.suave);
  t.pecas.push({ input: sub.input, left: Math.round(x + (l - sub.w) / 2), top: y });
  y = AREA.y + 414;
  y = (await resumo(t, y, [{ rotulo: "Cidade", valor: d.cidade }, { rotulo: "Na sua conta", valor: d.saldo, cor: d.podePagar ? VERDE : VERMELHO }], 88)) + 12;
  y = (await resumo(t, y, [{ rotulo: "Baú", valor: `${d.bau} itens` }, { rotulo: "Moradores", valor: `até ${d.moradores}` }, { rotulo: "Vender", valor: d.venda }], 88)) + 16;
  y += (await escreverParagrafo(t, d.resumo, 20, TINTA, x + 4, y, l - 8, 120)) + 14;
  if (d.aviso && y < FIM - 40) {
    t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="56" rx="18" fill="${tom(VERMELHO, 0.8)}"/>`);
    await escrever(t, d.aviso, 19, tom(VERMELHO, -0.3), x + 18, y + 16, l - 36);
  }
  return fecharTela(t);
}

// ---------------- 🗺️ MiMap: a página de um lugar no 📖 Guia ----------------

export interface LugarNaTela {
  emoji: string; titulo: string; jp: string; cidade: string;
  /** A seção do guia ("Pontos turísticos"). */
  secao: string;
  topico: string; cena: string;
  /** O que o lugar oferece (loja, trabalho, bilheteria...): um ícone e uma frase. */
  servicos: readonly { emoji: string; texto: string }[];
  /** Ideias de cena. */
  ganchos: readonly string[];
}
export async function desenharLugar(cor: number, hora: string, d: LugarNaTela): Promise<Buffer> {
  const t = await telaDeApp(cor, hora, { nome: "MiMap", emoji: "📖" }, `Guia de ${d.cidade}`);
  const { x, l } = AREA;
  let y = AREA.y;
  // O cartão do topo: ícone, nome, nome em japonês e a seção.
  const fundo = t.svg.length; // o cartão entra aqui no fim, com a altura do que coube nele
  t.svg.push(`<circle cx="${x + l / 2}" cy="${y + 92}" r="84" fill="${tom(t.cor, 0.75)}"/>`, sakura(x + l / 2 + 78, y + 22, 18, 15, tom(t.cor, 0.35), "#FFFFFF", 0.85), brilho(x + l / 2 - 84, y + 150, 7, "#FFFFFF"));
  await porIcone(t, d.emoji, 130, x + l / 2 - 65, y + 27);
  y += 190;
  const tit = await paragrafo(semEmoji(d.titulo), 30, t.escuro, l - 24);
  t.pecas.push({ input: tit.input, left: Math.round(x + (l - tit.w) / 2), top: y });
  y += tit.h + 4;
  const jp = await texto(d.jp, 19, t.suave);
  t.pecas.push({ input: jp.input, left: Math.round(x + (l - jp.w) / 2), top: y });
  y += jp.h + 10;
  const sec = await texto(semEmoji(d.secao).toUpperCase(), 15, "#FFFFFF", 1);
  t.svg.push(`<rect x="${x + (l - sec.w - 30) / 2}" y="${y}" width="${sec.w + 30}" height="30" rx="15" fill="${t.cor}"/>`);
  t.pecas.push({ input: sec.input, left: Math.round(x + (l - sec.w) / 2), top: y + 6 });
  y += 30 + 22;
  t.svg.splice(fundo, 0, cartaoBranco(x - 8, AREA.y - 6, l + 16, y - AREA.y - 4, 26, 0.94));
  y += 8;
  // A descrição e o ambiente.
  y += (await escreverParagrafo(t, d.topico, 21, t.escuro, x + 4, y, l - 8, 60)) + 8;
  y += (await escreverParagrafo(t, d.cena, 18, TINTA, x + 4, y, l - 8, 96)) + 16;
  // O que tem aqui (os sistemas do lugar).
  if (d.servicos.length) {
    y += (await rotulo(t, "Aqui tem", x + 4, y)) + 8;
    for (const s of d.servicos.slice(0, 4)) {
      if (y > FIM - 56) break;
      t.svg.push(cartaoBranco(x, y, l, 50, 16, 0.9));
      await porIcone(t, s.emoji, 32, x + 12, y + 9);
      await escrever(t, s.texto, 18, t.escuro, x + 54, y + 14, l - 66);
      y += 58;
    }
    y += 8;
  }
  // Ideias de cena.
  if (d.ganchos.length && y < FIM - 80) {
    y += (await rotulo(t, "Ideias de cena", x + 4, y)) + 8;
    for (const g of d.ganchos) {
      if (y > FIM - 30) break;
      t.svg.push(`<circle cx="${x + 12}" cy="${y + 14}" r="5" fill="${t.cor}"/>`);
      y += (await escreverParagrafo(t, g, 18, TINTA, x + 26, y, l - 30, Math.min(48, FIM - y))) + 8;
    }
  }
  return fecharTela(t);
}

// ---------------- 🖼️ Papel de parede: a escolha ----------------

export interface PapelNaGrade { arquivo: string | null; emoji: string; nome: string; atual: boolean; numero: number }
export const PAPEL_COLUNAS = 3;
export const PAPEL_LINHAS = 3;
/** A grade de papéis de parede (miniaturas em pé, o atual marcado), com rolagem de linha em linha. */
export async function desenharPapeis(cor: number, hora: string, grade: PapelNaGrade[], posicao: { inicio: number; total: number }): Promise<Buffer> {
  const t = await telaDeApp(cor, hora, { nome: "Papel de parede", emoji: "🖼️" }, "Da tela inicial ・ todos grátis");
  const { x, l } = AREA;
  let y = AREA.y;
  y += (await rotulo(t, `Escolha ・ ${posicao.inicio + 1}-${posicao.inicio + grade.length} de ${posicao.total}`, x + 4, y)) + 10;
  const rolar = posicao.total > grade.length;
  const largura = l - (rolar ? 16 : 0);
  const gap = 12;
  const lado = Math.floor((largura - gap * (PAPEL_COLUNAS - 1)) / PAPEL_COLUNAS);
  const alto = Math.round(lado * 1.75);
  const passo = alto + 44;
  for (const [n, p] of grade.slice(0, PAPEL_COLUNAS * PAPEL_LINHAS).entries()) {
    const cx = x + (n % PAPEL_COLUNAS) * (lado + gap);
    const cy = y + Math.floor(n / PAPEL_COLUNAS) * passo;
    if (cy + alto > FIM) break;
    if (p.atual) t.svg.push(`<rect x="${cx - 5}" y="${cy - 5}" width="${lado + 10}" height="${alto + 10}" rx="22" fill="none" stroke="${t.escuro}" stroke-width="5"/>`);
    // A miniatura com o número (para achar no menu) e, no atual, o ✓, por cima da foto.
    const num = await texto(String(p.numero), 16, "#FFFFFF");
    const selos = `<svg width="${lado}" height="${alto}" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="15" fill="${t.escuro}" opacity="0.85"/>${p.atual ? `<circle cx="${lado - 20}" cy="20" r="16" fill="${VERDE}" stroke="#FFFFFF" stroke-width="3"/><path d="M${lado - 28},20 l6,6 l11,-12" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>` : ""}</svg>`;
    const mini = await sharp(await recorte(p.arquivo, p.emoji, t.cor, lado, alto, 18))
      .composite([{ input: Buffer.from(selos), left: 0, top: 0 }, { input: num.input, left: Math.round(20 - num.w / 2), top: Math.round(20 - num.h / 2) }]).png().toBuffer();
    t.pecas.push({ input: mini, left: cx, top: cy });
    await escrever(t, p.nome, 16, p.atual ? t.escuro : t.suave, cx + 2, cy + alto + 8, lado - 4);
  }
  const linhas = Math.ceil(Math.min(grade.length, PAPEL_COLUNAS * PAPEL_LINHAS) / PAPEL_COLUNAS);
  if (rolar) barraDeRolagem(t, y, linhas * passo - 44, posicao.inicio, grade.length, posicao.total);
  return fecharTela(t);
}
