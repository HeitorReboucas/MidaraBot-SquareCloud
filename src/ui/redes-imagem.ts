// Os posts dos CANAIS do 📱 MiHub em imagem, como a rede que inspira cada um (pedido do dono, 26/11/2026:
// "coisas das redes sociais seriam melhor se fossem imagens, tipo foto da rede social mesmo"):
//   - 📸 MiGram → o post do Instagram (cabeçalho com o anel, foto, ações, curtidas, legenda e comentários);
//   - 📰 MiNews → a matéria de um portal de notícias (cabeçalho do jornal, manchete, assinatura, foto, texto);
//   - 🛍️ MiMarket → o anúncio de um app de classificados (foto do item, preço, vendedor, VENDIDO);
//   - 💋 MiFans → o post de uma rede de assinatura (a marca, o criador, a foto, o texto e as curtidas), que vai em spoiler.
// Não é tela de celular: é o "print" do post. Fundo transparente fora do cartão (fica bem no tema claro e no escuro).

import sharp from "sharp";
import { brilho, escapar, paragrafo, paragrafoMarcado, sakura, semEmoji, texto, tom, type TextoDesenhado } from "./banner.ts";
import { TINTA, VERDE, VERMELHO, corDaTela, icone, linhaQueCabe, recorte, type Peca } from "./celular-kit.ts";

const L = 1000;
const CINZA = "#8E8290";

interface Folha { svg: string[]; pecas: Peca[] }
const por = (f: Folha, t: TextoDesenhado, x: number, y: number) => {
  f.pecas.push({ input: t.input, left: Math.round(x), top: Math.round(y) });
  return t;
};
/** Corta um parágrafo em `max` de altura (sem reticências: some a linha que não coube). */
async function cortar(t: TextoDesenhado, max: number): Promise<TextoDesenhado> {
  if (t.h <= max) return t;
  const input = await sharp(t.input).extract({ left: 0, top: 0, width: t.w, height: max }).png().toBuffer();
  return { ...t, input, h: max };
}
async function fechar(f: Folha, altura: number, fundo: string): Promise<Buffer> {
  const svg = `<svg width="${L}" height="${altura}" xmlns="http://www.w3.org/2000/svg">
    <defs><clipPath id="c"><rect width="${L}" height="${altura}" rx="34"/></clipPath></defs>
    <g clip-path="url(#c)"><rect width="${L}" height="${altura}" fill="${fundo}"/>${f.svg.join("")}</g>
  </svg>`;
  return sharp(Buffer.from(svg)).composite(f.pecas).png().toBuffer();
}
/** Sem emoji (sairia monocromático), mas com as quebras de linha (parágrafos). */
const corrido = (s: string) => s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
const sem = (s: string) => escapar(corrido(s));

// ---------------- Ícones de traço (os da barra de ações do Instagram) ----------------

const traco = (d: string, x: number, y: number, escala: number, cor: string, cheio = false) =>
  `<g transform="translate(${x},${y}) scale(${escala})"><path d="${d}" fill="${cheio ? cor : "none"}" stroke="${cor}" stroke-width="${2 / escala * 1.1}" stroke-linejoin="round" stroke-linecap="round"/></g>`;
const CORACAO = "M12 20.5s-7.6-4.6-9.6-9.2C1 8 3.1 4.4 6.8 4.4c2.1 0 3.7 1.2 5.2 3.1 1.5-1.9 3.1-3.1 5.2-3.1 3.7 0 5.8 3.6 4.4 6.9-2 4.6-9.6 9.2-9.6 9.2z";
const BALAO = "M20.6 11.6a8.6 8.6 0 0 1-1.3 4.5l1.3 4.7-4.8-1.3A8.6 8.6 0 1 1 20.6 11.6z";
const AVIAO = "M21.5 3.2 2.6 9.4l8.2 3.7 3.8 8.3zM21.5 3.2 10.8 13.1";
const MARCADOR = "M18.5 20.8 12 16l-6.5 4.8V4.4c0-.6.4-1 1-1h11c.6 0 1 .4 1 1z";

// ---------------- 📸 MiGram: o post ----------------

export interface PostDoGram {
  autor: string; retrato: string | null; emoji: string; onde: string;
  foto: string | null; legenda: string; curtidas: number;
  comentarios: { nome: string; texto: string }[]; totalDeComentarios: number;
  /** "26 de novembro" */
  quando: string;
}
export async function desenharPostDoGram(corNumero: number, p: PostDoGram): Promise<Buffer> {
  const cor = corDaTela(corNumero);
  const escuro = tom(cor, -0.62);
  const f: Folha = { svg: [], pecas: [] };
  // Cabeçalho: retrato com o anel (o "story" do Instagram, nas cores pessoais), nome e lugar.
  f.svg.push(
    `<defs><linearGradient id="anel" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FFC56E"/><stop offset="0.5" stop-color="${tom(cor, -0.1)}"/><stop offset="1" stop-color="#C77DDB"/></linearGradient></defs>`,
    `<circle cx="66" cy="62" r="44" fill="url(#anel)"/><circle cx="66" cy="62" r="39.5" fill="#FFFFFF"/>`,
  );
  f.pecas.push({ input: await recorte(p.retrato, p.emoji, cor, 72, 72, 36), left: 30, top: 26 });
  por(f, await linhaQueCabe(p.autor, 30, 720, escuro), 128, p.onde ? 22 : 42);
  if (p.onde) por(f, await linhaQueCabe(p.onde, 22, 720, CINZA), 129, 64);
  for (const n of [0, 1, 2]) f.svg.push(`<circle cx="${930 + n * 14}" cy="62" r="4.5" fill="${escuro}"/>`);
  let y = 124;
  // A foto, na proporção dela (deitada até 1,91:1; em pé vira quadrada, cortada por cima, para o post não ficar alto demais).
  let alto = L;
  if (p.foto) {
    const m = await sharp(p.foto).metadata().catch(() => null);
    if (m?.width && m.height) alto = Math.round(L / Math.min(1.91, Math.max(1, m.width / m.height)));
  }
  f.pecas.push({ input: await recorte(p.foto, "📸", cor, L, alto, 0), left: 0, top: y });
  y += alto + 22;
  // Ações.
  f.svg.push(
    traco(CORACAO, 28, y, 2.1, escuro), traco(BALAO, 104, y + 1, 2.0, escuro), traco(AVIAO, 178, y + 2, 1.95, escuro),
    traco(MARCADOR, L - 78, y + 1, 2.0, escuro),
  );
  y += 66;
  const curt = p.curtidas ? `${p.curtidas.toLocaleString("pt-BR")} curtida${p.curtidas > 1 ? "s" : ""}` : "Seja a primeira pessoa a curtir";
  y += por(f, await texto(curt, 26, p.curtidas ? escuro : CINZA), 32, y).h + 12;
  const largura = L - 64;
  if (p.legenda) {
    const leg = await paragrafoMarcado(`<span foreground="${escuro}">${sem(p.autor)}</span>  <span foreground="${TINTA}">${sem(p.legenda)}</span>`, 24, largura);
    y += por(f, await cortar(leg, 400), 32, y).h + 12;
  }
  if (p.totalDeComentarios > p.comentarios.length) {
    y += por(f, await texto(`Ver todos os ${p.totalDeComentarios} comentários`, 22, CINZA), 32, y).h + 10;
  }
  for (const c of p.comentarios) {
    const t = await paragrafoMarcado(`<span foreground="${escuro}">${sem(c.nome)}</span>  <span foreground="${TINTA}">${sem(c.texto)}</span>`, 22, largura);
    y += por(f, await cortar(t, 62), 32, y).h + 8;
  }
  y += 4;
  y += por(f, await texto(p.quando.toUpperCase(), 17, CINZA, 1), 32, y).h + 30;
  f.svg.push(`<rect x="1.5" y="1.5" width="${L - 3}" height="${y - 3}" rx="33" fill="none" stroke="${tom(cor, 0.55)}" stroke-width="3"/>`);
  return fechar(f, y, "#FFFFFF");
}

// ---------------- 💋 MiFans: o post do criador ----------------
// Pedido do dono, 01/12/2026: o post do MiFans pelo bot "como o MiGram e o MiNews", isto é, o PRINT do post numa rede de assinatura
// (a inspiração do MiFans): a faixa da marca com o ícone dele (rp_mifans, o cadeado na moldura), o criador e quantos assinam, a foto
// (se tiver), o texto, as curtidas e o selo "só para assinantes". A imagem inteira vai em SPOILER no tópico (celular/fans.ts).

export interface PostDoFansNaImagem {
  autor: string; retrato: string | null; emoji: string;
  foto: string | null; texto: string; curtidas: number; assinantes: number;
  /** "1 de dezembro" */
  quando: string;
}
/** Os tons do MiFans (os da arte do ícone: moldura azul, fundo lilás, cadeado creme). */
const FANS = { azul: "#8EC2EE", lilas: "#B7A3EE", escuro: "#5B4A86", creme: "#FFF4DC" };

export async function desenharPostDoFans(corNumero: number, p: PostDoFansNaImagem): Promise<Buffer> {
  const cor = corDaTela(corNumero);
  const f: Folha = { svg: [], pecas: [] };
  // A faixa da marca.
  f.svg.push(
    `<defs><linearGradient id="marca" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${FANS.lilas}"/><stop offset="1" stop-color="${FANS.azul}"/></linearGradient></defs>`,
    `<rect width="${L}" height="76" fill="url(#marca)"/>`,
  );
  const marca = await icone("💋", 52);
  if (marca) f.pecas.push({ input: marca, left: 26, top: 12 });
  por(f, await texto("MiFans", 32, "#FFFFFF"), 90, 18);
  const selo = await texto("só para assinantes", 19, FANS.escuro);
  const ls = selo.w + 64;
  f.svg.push(`<rect x="${L - 26 - ls}" y="19" width="${ls}" height="38" rx="19" fill="#FFFFFF" fill-opacity="0.85"/>`);
  const cadeado = await icone("🔒", 24);
  if (cadeado) f.pecas.push({ input: cadeado, left: L - 26 - ls + 16, top: 26 });
  por(f, selo, L - 26 - ls + 48, 38 - selo.h / 2);
  // O criador: retrato com anel nos tons da marca, nome e quantos assinam.
  let y = 96;
  f.svg.push(`<circle cx="66" cy="${y + 40}" r="44" fill="url(#marca)"/><circle cx="66" cy="${y + 40}" r="39.5" fill="#FFFFFF"/>`);
  f.pecas.push({ input: await recorte(p.retrato, p.emoji, cor, 72, 72, 36), left: 30, top: y + 4 });
  por(f, await linhaQueCabe(p.autor, 30, 720, FANS.escuro), 128, y + 4);
  por(f, await linhaQueCabe(`criador(a) ・ ${p.assinantes.toLocaleString("pt-BR")} assinante${p.assinantes === 1 ? "" : "s"}`, 21, 720, CINZA), 129, y + 46);
  y += 106;
  // A foto, na proporção dela (como no MiGram), com respiro dos lados.
  if (p.foto) {
    const lf = L - 52;
    let alto = lf;
    const m = await sharp(p.foto).metadata().catch(() => null);
    if (m?.width && m.height) alto = Math.round(lf / Math.min(1.91, Math.max(1, m.width / m.height)));
    f.pecas.push({ input: await recorte(p.foto, "🔒", cor, lf, alto, 24), left: 26, top: y });
    y += alto + 22;
  }
  // O texto (maior quando é só texto).
  if (p.texto) {
    const t = await paragrafo(corrido(p.texto), p.foto ? 24 : 30, TINTA, L - 64);
    y += por(f, await cortar(t, p.foto ? 360 : 640), 32, y).h + 18;
  }
  // As curtidas e a data.
  f.svg.push(`<line x1="32" y1="${y}" x2="${L - 32}" y2="${y}" stroke="${tom(FANS.lilas, 0.55)}" stroke-width="2"/>`);
  y += 18;
  f.svg.push(traco(CORACAO, 30, y, 1.7, "#E5668F", p.curtidas > 0));
  const curt = p.curtidas ? `${p.curtidas.toLocaleString("pt-BR")} curtida${p.curtidas > 1 ? "s" : ""}` : "Seja a primeira pessoa a curtir";
  por(f, await texto(curt, 24, p.curtidas ? FANS.escuro : CINZA), 80, y + 6);
  const quando = await texto(p.quando.toUpperCase(), 17, CINZA, 1);
  por(f, quando, L - 32 - quando.w, y + 12);
  y += 64;
  f.svg.push(`<rect x="1.5" y="1.5" width="${L - 3}" height="${y - 3}" rx="33" fill="none" stroke="${FANS.lilas}" stroke-width="3"/>`);
  return fechar(f, y, "#FFFFFF");
}

// ---------------- 📰 MiNews: a matéria ----------------

export interface MateriaNaImagem {
  titulo: string; texto: string; secao: string; assinatura: string; quando: string;
  retrato: string | null; emoji: string; foto: string | null;
}
export async function desenharMateria(corNumero: number, n: MateriaNaImagem): Promise<Buffer> {
  const cor = corDaTela(corNumero);
  const escuro = tom(cor, -0.62);
  const f: Folha = { svg: [], pecas: [] };
  // Cabeçalho do jornal.
  f.svg.push(
    `<rect width="${L}" height="132" fill="${escuro}"/>`,
    `<rect y="132" width="${L}" height="6" fill="${cor}"/>`,
    sakura(70, 66, 24, 15, tom(cor, 0.3), "#FFFFFF", 0.9), sakura(L - 70, 66, 24, 40, tom(cor, 0.3), "#FFFFFF", 0.9),
    brilho(128, 40, 7, "#FFFFFF", 0.8), brilho(L - 128, 96, 7, "#FFFFFF", 0.8),
  );
  const cab = await texto("MIDARA SHIMBUN 新聞", 46, "#FFFFFF", 3);
  por(f, cab, (L - cab.w) / 2, 24);
  const sub = await texto(`MiNews ・ ${n.quando}`, 20, tom(cor, 0.6));
  por(f, sub, (L - sub.w) / 2, 88);
  let y = 172;
  const x = 48;
  const largura = L - 96;
  // Seção.
  const sec = await texto(semEmoji(n.secao).toUpperCase(), 18, "#FFFFFF", 1);
  f.svg.push(`<rect x="${x}" y="${y}" width="${sec.w + 32}" height="34" rx="17" fill="${cor}"/>`);
  por(f, sec, x + 16, y + 6);
  y += 54;
  const tit = await paragrafo(semEmoji(n.titulo), 44, escuro, largura);
  y += por(f, tit, x, y).h + 20;
  // Assinatura.
  f.pecas.push({ input: await recorte(n.retrato, n.emoji, cor, 56, 56, 28), left: x, top: y });
  por(f, await linhaQueCabe(n.assinatura, 23, largura - 80, escuro), x + 72, y + 4);
  por(f, await linhaQueCabe(n.quando, 18, largura - 80, CINZA), x + 73, y + 34);
  y += 80;
  f.svg.push(`<rect x="${x}" y="${y}" width="${largura}" height="2" fill="${escuro}" opacity="0.15"/>`);
  y += 26;
  if (n.foto) {
    const alto = Math.round(largura * 9 / 16);
    f.pecas.push({ input: await recorte(n.foto, "📰", cor, largura, alto, 22), left: x, top: y });
    y += alto + 26;
  }
  const corpo = await paragrafo(corrido(n.texto), 26, TINTA, largura);
  y += por(f, await cortar(corpo, 1400), x, y).h + 34;
  f.svg.push(`<rect x="${x}" y="${y}" width="${largura}" height="2" fill="${escuro}" opacity="0.15"/>`);
  y += 18;
  const pe = await texto("MiNews ・ o jornal da cidade", 18, CINZA);
  por(f, pe, (L - pe.w) / 2, y);
  y += pe.h + 28;
  f.svg.push(`<rect x="1.5" y="1.5" width="${L - 3}" height="${y - 3}" rx="33" fill="none" stroke="${tom(cor, 0.55)}" stroke-width="3"/>`);
  return fechar(f, y, "#FFFFFF");
}

// ---------------- 🛍️ MiMarket: o anúncio ----------------

export interface AnuncioNaImagem {
  titulo: string; emoji: string; preco: string | null; qtd: number | null; texto: string; efeito: string | null;
  vendedor: string; retrato: string | null; emojiDoVendedor: string; quando: string;
  /** "vendido" e "encerrado" ganham o carimbo. */
  estado: "venda" | "vendido" | "encerrado"; direta: boolean;
}
export async function desenharClassificado(corNumero: number, a: AnuncioNaImagem): Promise<Buffer> {
  const cor = corDaTela(corNumero);
  const escuro = tom(cor, -0.62);
  const f: Folha = { svg: [], pecas: [] };
  // A "foto" do item: o ícone grande num fundo de estúdio, na cor de quem anunciou.
  const alto = 520;
  f.svg.push(
    `<defs><radialGradient id="luz" cx="0.5" cy="0.45" r="0.7"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="${tom(cor, 0.62)}"/></radialGradient>
      <pattern id="po" width="36" height="36" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="2.6" fill="#FFFFFF" opacity="0.55"/></pattern></defs>`,
    `<rect width="${L}" height="${alto}" fill="url(#luz)"/><rect width="${L}" height="${alto}" fill="url(#po)"/>`,
    `<ellipse cx="${L / 2}" cy="${alto - 92}" rx="190" ry="26" fill="${escuro}" opacity="0.12"/>`,
    sakura(120, 90, 26, 10, tom(cor, 0.3), "#FFFFFF", 0.8), sakura(L - 120, alto - 110, 22, 30, tom(cor, 0.3), "#FFFFFF", 0.8),
    brilho(L - 170, 110, 10, "#FFFFFF"), brilho(170, alto - 140, 8, "#FFFFFF"),
  );
  const ic = await icone(a.emoji, 300, a.estado === "encerrado");
  if (ic) f.pecas.push({ input: ic, left: (L - 300) / 2, top: 80 });
  if (a.qtd && a.qtd > 1) {
    const q = await texto(`× ${a.qtd}`, 30, "#FFFFFF");
    f.svg.push(`<rect x="${L - q.w - 80}" y="30" width="${q.w + 44}" height="54" rx="27" fill="${escuro}" opacity="0.85"/>`);
    por(f, q, L - q.w - 58, 40);
  }
  if (a.estado !== "venda") {
    // O carimbo (faixa + texto) é uma peça só, girada, por cima do item.
    const t = await texto(a.estado === "vendido" ? "VENDIDO" : "ENCERRADO", 64, "#FFFFFF", 6);
    const fl = t.w + 100;
    const fa = 112;
    const faixa = `<svg width="${fl}" height="${fa}" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="${fl - 6}" height="${fa - 6}" rx="18" fill="${a.estado === "vendido" ? VERMELHO : CINZA}" opacity="0.93" stroke="#FFFFFF" stroke-width="5"/></svg>`;
    const carimbo = await sharp(Buffer.from(faixa)).composite([{ input: t.input, left: 50, top: Math.round((fa - t.h) / 2) }]).png().toBuffer();
    const girado = await sharp(carimbo).rotate(-12, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true });
    f.pecas.push({ input: girado.data, left: Math.round((L - girado.info.width) / 2), top: Math.round((alto - girado.info.height) / 2) });
  }
  let y = alto + 30;
  const x = 44;
  const largura = L - 88;
  // Preço e o selo.
  const preco = await texto(a.preco ?? "Preço a combinar", a.preco ? 54 : 34, a.preco ? (a.estado === "venda" ? VERDE : CINZA) : CINZA);
  por(f, preco, x, y);
  const selo = await texto(a.direta ? "Compra direta" : "Combinar no chat", 19, a.direta ? "#FFFFFF" : escuro);
  f.svg.push(`<rect x="${L - x - selo.w - 32}" y="${y + (preco.h - 38) / 2}" width="${selo.w + 32}" height="38" rx="19" fill="${a.direta ? VERDE : tom(cor, 0.75)}"/>`);
  por(f, selo, L - x - selo.w - 16, y + (preco.h - 38) / 2 + 7);
  y += preco.h + 10;
  const tit = await paragrafo(semEmoji(a.titulo), 36, escuro, largura);
  y += por(f, await cortar(tit, 110), x, y).h + 8;
  if (a.efeito) y += por(f, await linhaQueCabe(a.efeito, 21, largura, tom(cor, -0.38)), x, y).h + 6;
  y += 16;
  f.svg.push(`<rect x="${x}" y="${y}" width="${largura}" height="2" fill="${escuro}" opacity="0.15"/>`);
  y += 22;
  f.pecas.push({ input: await recorte(a.retrato, a.emojiDoVendedor, cor, 64, 64, 32), left: x, top: y });
  por(f, await linhaQueCabe(a.vendedor, 26, largura - 90, escuro), x + 82, y + 4);
  por(f, await linhaQueCabe(`anunciou ${a.quando}`, 19, largura - 90, CINZA), x + 83, y + 38);
  y += 88;
  if (a.texto) {
    const desc = await paragrafo(corrido(a.texto), 23, TINTA, largura);
    y += por(f, await cortar(desc, 500), x, y).h + 20;
  }
  const pe = await texto("MiMarket ・ classificados da cidade", 17, CINZA);
  por(f, pe, (L - pe.w) / 2, y + 4);
  y += pe.h + 32;
  f.svg.push(`<rect x="1.5" y="1.5" width="${L - 3}" height="${y - 3}" rx="33" fill="none" stroke="${tom(cor, 0.55)}" stroke-width="3"/>`);
  return fechar(f, y, "#FFFFFF");
}
