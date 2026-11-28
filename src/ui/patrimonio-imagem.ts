// O PATRIMÔNIO em imagem, como VITRINE (pedido do dono, 26/11/2026; irmã da mochila em src/ui/mochila-imagem.ts):
//   - topo: o título e o total estimado (só o dono vê), e as caixinhas do dinheiro (carteira, conta, investido);
//   - 🏠 Imóveis: um cartão por moradia (arte do tipo, cidade, os ícones dos cômodos, valor e um selo: Dono,
//     Morador, Hóspede, IPTU atrasado, Sem luz);
//   - 🚗 Garagem: um cartão por veículo (arte do modelo, valor, lugares, manutenção, selo Parado);
//   - 🌟 Experiência: nível num medalhão, título, barra de XP, XP profissional, empregos e estudos.
// O FUNDO é a melhor moradia onde o personagem vive (dono ou morador): sem casa, a rua ao anoitecer; apartamento,
// papel de parede listrado; casa, o jardim; mansão, salão vinho com dourado. Subir de vida aparece na tela.
// A cor do cargo fica nas abas das seções, nos selos e nas barras.

import sharp from "sharp";
import { HEX_PESSOAL_PADRAO, brilho, sakura, texto, tom } from "./banner.ts";
import { corDaTela, escrever, escreverDireita, linhaQueCabe, porIcone, type Tela } from "./celular-kit.ts";

export type FundoDoPatrimonio = "rua" | "apartamento" | "casa" | "mansao";
export type TipoDeSelo = "dono" | "morador" | "hospede" | "alerta";

export interface ImovelNaVitrine {
  emoji: string;
  titulo: string;
  linha: string;
  /** Emojis dos cômodos (moradia) ou vazio (hotel). */
  comodos: readonly string[];
  /** "vale M¥ 84.000", "até 28/11 14:00"... */
  rodape: string;
  selo: { texto: string; tipo: TipoDeSelo };
}
export interface VeiculoNaVitrine {
  emoji: string;
  nome: string;
  valor: string | null;
  detalhe: string;
  parado: boolean;
}
export interface Vitrine {
  titulo: string;
  fundo: FundoDoPatrimonio;
  /** Só para o dono; null esconde. */
  total: string | null;
  dinheiro: readonly { emoji: string; rotulo: string; valor: string }[];
  /** Caixa a mais no fim da linha do dinheiro (ex.: "🔒 conta e investimentos só o dono vê"). */
  trancado?: string | null;
  imoveis: readonly ImovelNaVitrine[];
  veiculos: readonly VeiculoNaVitrine[];
  experiencia: {
    nivel: number;
    titulo: string;
    emojiDoTitulo: string;
    xp: string;
    noNivel: number;
    precisa: number;
    maximo: boolean;
    xpProfissional: string;
    empregos: readonly { emoji: string; texto: string }[];
    estudos: string;
  };
}

const L = 960;
const PAD = 30;
const IN = L - 2 * PAD;
const PAD_PAINEL = 20;
const GAP = 16;

const SELOS: Record<TipoDeSelo, string | null> = { dono: null, morador: "#7C8BD9", hospede: "#C29A5E", alerta: "#C2415B" };

// ---------------- Fundos (a melhor moradia) ----------------

interface Material { defs: string; base: string; enfeites: string }

/** Lua crescente. */
const lua = (x: number, y: number, r: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFF1B8"/><circle cx="${x + r * 0.45}" cy="${y - r * 0.25}" r="${r * 0.85}" fill="#3B3470"/>`;

/** Relógio de parede (apartamento). */
const relogio = (x: number, y: number) =>
  `<circle cx="${x}" cy="${y}" r="28" fill="#FFFFFF" stroke="#9C86C2" stroke-width="6"/><path d="M${x} ${y} V${y - 16} M${x} ${y} H${x + 11}" stroke="#5E4A86" stroke-width="4" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="3.5" fill="#5E4A86"/>`;

/** Quadrinho na parede (apartamento). */
const quadro = (x: number, y: number) =>
  `<rect x="${x - 30}" y="${y - 26}" width="60" height="52" rx="6" fill="#FFFFFF" stroke="#B79A6E" stroke-width="6"/><path d="M${x - 22} ${y + 16} L${x - 6} ${y - 4} L${x + 4} ${y + 8} L${x + 12} ${y} L${x + 22} ${y + 16} Z" fill="#9ED3B4"/><circle cx="${x + 12}" cy="${y - 10}" r="6" fill="#FFC86B"/>`;

/** Sol e nuvem (casa). */
const sol = (x: number, y: number) =>
  `${[0, 45, 90, 135, 180, 225, 270, 315].map((g) => `<rect x="${x - 3}" y="${y - 38}" width="6" height="12" rx="3" fill="#FFC23D" transform="rotate(${g} ${x} ${y})"/>`).join("")}<circle cx="${x}" cy="${y}" r="20" fill="#FFD95E"/>`;
const nuvem = (x: number, y: number) =>
  `<g fill="#FFFFFF"><circle cx="${x - 16}" cy="${y + 4}" r="14"/><circle cx="${x + 2}" cy="${y - 6}" r="19"/><circle cx="${x + 20}" cy="${y + 5}" r="13"/><rect x="${x - 30}" y="${y + 2}" width="62" height="16" rx="8"/></g>`;

function material(fundo: FundoDoPatrimonio, A: number): Material {
  if (fundo === "mansao") {
    // Salão azul-noite com o dourado (era vinho até 28/11/2026: o dono pediu o visual unissex).
    const ouro = "#E6BE62";
    return {
      defs: `<linearGradient id="fd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2F4A63"/><stop offset="1" stop-color="#1B2B3D"/></linearGradient>
        <pattern id="mat" width="48" height="48" patternUnits="userSpaceOnUse">
          <path d="M24 6 L34 24 L24 42 L14 24 Z" fill="none" stroke="${ouro}" stroke-width="1.6" opacity="0.35"/><circle cx="24" cy="24" r="3" fill="${ouro}" opacity="0.4"/>
          <circle cx="0" cy="0" r="2.4" fill="${ouro}" opacity="0.4"/><circle cx="48" cy="48" r="2.4" fill="${ouro}" opacity="0.4"/></pattern>`,
      base: `<rect x="4" y="4" width="${L - 8}" height="${A - 8}" rx="40" fill="url(#fd)"/><rect x="4" y="4" width="${L - 8}" height="${A - 8}" rx="40" fill="url(#mat)"/>
        <rect x="12" y="12" width="${L - 24}" height="${A - 24}" rx="34" fill="none" stroke="${ouro}" stroke-width="4"/>
        <rect x="20" y="20" width="${L - 40}" height="${A - 40}" rx="28" fill="none" stroke="${ouro}" stroke-width="1.5" opacity="0.7"/>`,
      enfeites: brilho(66, 58, 16, ouro) + brilho(L - 66, 58, 16, ouro) + brilho(44, 88, 7, ouro, 0.8) + brilho(L - 44, 88, 7, ouro, 0.8),
    };
  }
  if (fundo === "casa") {
    return {
      defs: `<linearGradient id="fd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#BFE6FA"/><stop offset="0.09" stop-color="#D8F0FA"/><stop offset="0.1" stop-color="#A9DB8E"/><stop offset="1" stop-color="#84C66F"/></linearGradient>
        <pattern id="mat" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M6 20 l3 -8 l3 8 M16 10 l2 -6 l2 6" stroke="#6FB25A" stroke-width="2" fill="none" opacity="0.55"/></pattern>`,
      base: `<rect x="4" y="4" width="${L - 8}" height="${A - 8}" rx="40" fill="url(#fd)"/><rect x="4" y="${Math.round(A * 0.1)}" width="${L - 8}" height="${A - Math.round(A * 0.1) - 4}" rx="0" fill="url(#mat)"/>
        <rect x="4" y="4" width="${L - 8}" height="${A - 8}" rx="40" fill="none" stroke="#FFFFFF" stroke-width="6"/>`,
      enfeites: sol(66, 60) + nuvem(L - 70, 58),
    };
  }
  if (fundo === "apartamento") {
    return {
      defs: `<pattern id="mat" width="48" height="10" patternUnits="userSpaceOnUse"><rect width="48" height="10" fill="#F6EEDF"/><rect x="0" width="22" height="10" fill="#E4D8F0"/><rect x="22" width="3" height="10" fill="#FFFFFF" opacity="0.8"/></pattern>`,
      base: `<rect x="4" y="4" width="${L - 8}" height="${A - 8}" rx="40" fill="url(#mat)"/>
        <rect x="4" y="${A - 34}" width="${L - 8}" height="30" fill="#B79A6E"/><rect x="4" y="${A - 40}" width="${L - 8}" height="8" fill="#D9BF94"/>
        <rect x="4" y="4" width="${L - 8}" height="${A - 8}" rx="40" fill="none" stroke="#FFFFFF" stroke-width="6"/>`,
      enfeites: relogio(66, 62) + quadro(L - 66, 62),
    };
  }
  // Rua ao anoitecer: céu em degradê até o pôr do sol pêssego, estrelinhas e a lua.
  const estrelas = [[40, 140], [L - 40, 170], [52, 300], [L - 52, 360], [36, 520], [L - 36, 600], [48, 760], [L - 48, 860]]
    .filter(([, y]) => y! < A - 40).map(([x, y]) => brilho(x!, y!, 6, "#FFF4C2", 0.8)).join("");
  return {
    defs: `<linearGradient id="fd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3B3470"/><stop offset="0.55" stop-color="#7A5C9E"/><stop offset="1" stop-color="#F6C29A"/></linearGradient>`,
    base: `<rect x="4" y="4" width="${L - 8}" height="${A - 8}" rx="40" fill="url(#fd)"/>${estrelas}
      <rect x="4" y="4" width="${L - 8}" height="${A - 8}" rx="40" fill="none" stroke="#FFFFFF" stroke-width="4" opacity="0.5"/>`,
    enfeites: lua(66, 60, 24) + brilho(L - 66, 60, 14, "#FFF4C2"),
  };
}

// ---------------- Peças ----------------

/** Selo (pílula) com o texto em maiúsculas; alinhado à direita em `xDireita`. Devolve a largura. */
async function selo(t: Tela, s: string, cor: string, xDireita: number, y: number): Promise<number> {
  const r = await texto(s.toUpperCase(), 13, "#FFFFFF", 1);
  const l = r.w + 22;
  t.svg.push(`<rect x="${xDireita - l}" y="${y}" width="${l}" height="26" rx="13" fill="${cor}"/>`);
  t.pecas.push({ input: r.input, left: Math.round(xDireita - l + 11), top: Math.round(y + 13 - r.h / 2) });
  return l;
}

/** Aba com o nome da seção (como as abas da mochila) e o painel branco embaixo. Devolve o y de dentro do painel. */
async function secao(t: Tela, emoji: string, nome: string, y: number, alturaDoPainel: number): Promise<number> {
  const r = await texto(nome, 20, t.escuro);
  const l = r.w + 84;
  t.svg.push(
    `<path d="M${PAD + 8} ${y + 52} V${y + 16} Q${PAD + 8} ${y} ${PAD + 24} ${y} H${PAD + 8 + l - 16} Q${PAD + 8 + l} ${y} ${PAD + 8 + l} ${y + 16} V${y + 52} Z" fill="#FFFFFF" opacity="0.95"/>`,
    `<rect x="${PAD}" y="${y + 44}" width="${IN}" height="${alturaDoPainel}" rx="26" fill="#FFFFFF" opacity="0.92"/>`,
  );
  await porIcone(t, emoji, 32, PAD + 26, y + 8);
  t.pecas.push({ input: r.input, left: PAD + 66, top: Math.round(y + 24 - r.h / 2) });
  return y + 44 + PAD_PAINEL;
}

/** "Nada por aqui" dentro de uma seção. */
async function vazioDaSecao(t: Tela, frase: string, y: number): Promise<void> {
  t.svg.push(`<rect x="${PAD + PAD_PAINEL}" y="${y}" width="${IN - 2 * PAD_PAINEL}" height="64" rx="20" fill="${tom(t.cor, 0.9)}" stroke="${tom(t.cor, 0.2)}" stroke-width="2.5" stroke-dasharray="9 8"/>`);
  const r = await linhaQueCabe(frase, 19, IN - 2 * PAD_PAINEL - 40, t.suave);
  t.pecas.push({ input: r.input, left: Math.round(L / 2 - r.w / 2), top: Math.round(y + 32 - r.h / 2) });
}

// ---------------- Medidas ----------------

const ALTURA_IMOVEL = 150;
const ALTURA_VEICULO = 206;
const COLUNAS_IMOVEL = 2;
const COLUNAS_VEICULO = 3;
const ALTURA_VAZIO = 64;
const painel = (linhas: number, altura: number) => (linhas ? PAD_PAINEL * 2 + linhas * altura + (linhas - 1) * GAP : PAD_PAINEL * 2 + ALTURA_VAZIO);

// ---------------- A tela ----------------

export async function desenharVitrine(corNumero: number, v: Vitrine): Promise<Buffer> {
  const cor = corDaTela(corNumero);
  const t: Tela = { cor, escuro: tom(cor, -0.62), suave: tom(cor, -0.38), pecas: [], svg: [] };

  // Cabeçalho: título e total estimado.
  const cab = { x: PAD + 76, y: 26, a: 66 };
  t.svg.push(`<rect x="${cab.x}" y="${cab.y}" width="${L - 2 * cab.x}" height="${cab.a}" rx="33" fill="#FFFFFF" opacity="0.95"/>`);
  let livre = L - 2 * cab.x - 52;
  if (v.total) {
    const tot = await escreverDireita(t, v.total, 24, t.escuro, L - cab.x - 26, cab.y + 26);
    await escreverDireita(t, "TOTAL ESTIMADO", 12, t.suave, L - cab.x - 26, cab.y + 10);
    livre -= tot.w + 30;
  }
  await escrever(t, v.titulo, 28, t.escuro, cab.x + 26, cab.y + 15, livre);

  // Dinheiro: caixinhas lado a lado.
  let y = cab.y + cab.a + 18;
  const caixas = [...v.dinheiro.map((d) => ({ ...d, trancado: false })), ...(v.trancado ? [{ emoji: "🔒", rotulo: "", valor: v.trancado, trancado: true }] : [])];
  const lc = (IN - GAP * (caixas.length - 1)) / caixas.length;
  for (const [n, c] of caixas.entries()) {
    const x = PAD + n * (lc + GAP);
    t.svg.push(`<rect x="${x}" y="${y}" width="${lc}" height="88" rx="24" fill="#FFFFFF" opacity="${c.trancado ? 0.75 : 0.95}"/>`);
    t.svg.push(`<circle cx="${x + 44}" cy="${y + 44}" r="28" fill="${tom(cor, 0.82)}"/>`);
    await porIcone(t, c.emoji, 38, x + 25, y + 25);
    if (c.trancado) {
      await escrever(t, c.valor, 17, t.suave, x + 84, y + 33, lc - 100);
    } else {
      await escrever(t, c.rotulo.toUpperCase(), 13, t.suave, x + 84, y + 18, lc - 100, 1);
      await escrever(t, c.valor, 25, t.escuro, x + 84, y + 40, lc - 100);
    }
  }
  y += 88 + 22;

  // 🏠 Imóveis.
  const linhasI = Math.ceil(v.imoveis.length / COLUNAS_IMOVEL);
  const hI = painel(linhasI, ALTURA_IMOVEL);
  let yi = await secao(t, "🏠", "Imóveis", y, hI);
  if (!v.imoveis.length) await vazioDaSecao(t, "Nenhum imóvel ainda: compra pelo /celular, no MiHome", yi);
  const li = (IN - 2 * PAD_PAINEL - GAP * (COLUNAS_IMOVEL - 1)) / COLUNAS_IMOVEL;
  for (const [n, im] of v.imoveis.entries()) {
    const x = PAD + PAD_PAINEL + (n % COLUNAS_IMOVEL) * (li + GAP);
    const yc = yi + Math.floor(n / COLUNAS_IMOVEL) * (ALTURA_IMOVEL + GAP);
    t.svg.push(`<rect x="${x}" y="${yc}" width="${li}" height="${ALTURA_IMOVEL}" rx="24" fill="${tom(cor, 0.9)}" stroke="${tom(cor, 0.45)}" stroke-width="3"/>`);
    t.svg.push(`<circle cx="${x + 70}" cy="${yc + ALTURA_IMOVEL / 2}" r="54" fill="#FFFFFF"/>`, sakura(x + 112, yc + 30, 11, n * 23, tom(cor, 0.4), "#FFFFFF", 0.9));
    await porIcone(t, im.emoji, 84, x + 28, yc + ALTURA_IMOVEL / 2 - 42);
    const sl = await selo(t, im.selo.texto, SELOS[im.selo.tipo] ?? cor, x + li - 14, yc + ALTURA_IMOVEL - 40);
    const tx = x + 138;
    const lt = li - 138 - 16;
    await escrever(t, im.titulo, 21, t.escuro, tx, yc + 16, lt);
    await escrever(t, im.linha, 16, t.suave, tx, yc + 50, lt);
    const lado = 26;
    const cabem = Math.max(1, Math.floor((lt + 4) / (lado + 4)));
    const mostrados = im.comodos.length > cabem ? im.comodos.slice(0, cabem - 1) : im.comodos;
    for (const [k, e] of mostrados.entries()) await porIcone(t, e, lado, tx + k * (lado + 4), yc + 78);
    if (im.comodos.length > mostrados.length) await escrever(t, `+${im.comodos.length - mostrados.length}`, 16, t.suave, tx + mostrados.length * (lado + 4) + 2, yc + 81);
    await escrever(t, im.rodape, 18, t.escuro, tx, yc + 112, lt - sl - 8);
  }
  y += 44 + hI + 22;

  // 🚗 Garagem.
  const linhasV = Math.ceil(v.veiculos.length / COLUNAS_VEICULO);
  const hV = painel(linhasV, ALTURA_VEICULO);
  const yv = await secao(t, "🚗", "Garagem", y, hV);
  if (!v.veiculos.length) await vazioDaSecao(t, "Nenhum veículo ainda: motos, carros e aeronaves nas lojas de veículos", yv);
  const lv = (IN - 2 * PAD_PAINEL - GAP * (COLUNAS_VEICULO - 1)) / COLUNAS_VEICULO;
  for (const [n, ve] of v.veiculos.entries()) {
    const x = PAD + PAD_PAINEL + (n % COLUNAS_VEICULO) * (lv + GAP);
    const yc = yv + Math.floor(n / COLUNAS_VEICULO) * (ALTURA_VEICULO + GAP);
    t.svg.push(
      `<rect x="${x}" y="${yc}" width="${lv}" height="${ALTURA_VEICULO}" rx="24" fill="${tom(cor, 0.9)}" stroke="${tom(cor, 0.45)}" stroke-width="3"/>`,
      `<ellipse cx="${x + lv / 2}" cy="${yc + 112}" rx="${lv * 0.32}" ry="11" fill="${tom(cor, 0.55)}" opacity="0.7"/>`,
    );
    await porIcone(t, ve.emoji, 100, x + lv / 2 - 50, yc + 14, ve.parado);
    if (ve.parado) await selo(t, "Parado", SELOS.alerta!, x + lv - 12, yc + 12);
    const nome = await linhaQueCabe(ve.nome, 20, lv - 24, t.escuro);
    t.pecas.push({ input: nome.input, left: Math.round(x + lv / 2 - nome.w / 2), top: yc + 130 });
    if (ve.valor) {
      const val = await linhaQueCabe(ve.valor, 18, lv - 24, cor === HEX_PESSOAL_PADRAO ? t.suave : tom(cor, -0.3));
      t.pecas.push({ input: val.input, left: Math.round(x + lv / 2 - val.w / 2), top: yc + 156 });
    }
    const det = await linhaQueCabe(ve.detalhe, 14, lv - 20, t.suave);
    t.pecas.push({ input: det.input, left: Math.round(x + lv / 2 - det.w / 2), top: yc + 180 });
  }
  y += 44 + hV + 22;

  // 🌟 Experiência.
  const e = v.experiencia;
  // Linhas: barra (até 98), XP profissional, cada emprego e os estudos, 30 cada.
  const hE = PAD_PAINEL * 2 + Math.max(140, 98 + 30 * (2 + e.empregos.length));
  const ye = await secao(t, "🌟", "Experiência", y, hE);
  const mx = PAD + PAD_PAINEL + 66;
  const my = ye + 70;
  t.svg.push(`<circle cx="${mx}" cy="${my}" r="64" fill="${cor}"/><circle cx="${mx}" cy="${my}" r="54" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="6 5"/>`);
  const rn = await texto("NÍVEL", 13, "#FFFFFF", 2);
  t.pecas.push({ input: rn.input, left: Math.round(mx - rn.w / 2), top: my - 34 });
  const nn = await texto(String(e.nivel), 44, "#FFFFFF");
  t.pecas.push({ input: nn.input, left: Math.round(mx - nn.w / 2), top: Math.round(my - 14) });
  const ex = PAD + PAD_PAINEL + 152;
  const el = L - PAD - PAD_PAINEL - ex;
  await porIcone(t, e.emojiDoTitulo, 30, ex, ye + 4);
  await escrever(t, e.titulo, 24, t.escuro, ex + 38, ye + 6, el - 260);
  await escreverDireita(t, e.xp, 16, t.suave, ex + el, ye + 12);
  const fr = e.maximo ? 1 : Math.min(1, e.noNivel / Math.max(1, e.precisa));
  t.svg.push(`<rect x="${ex}" y="${ye + 46}" width="${el}" height="16" rx="8" fill="${tom(cor, 0.78)}"/><rect x="${ex}" y="${ye + 46}" width="${Math.max(16, el * fr)}" height="16" rx="8" fill="${cor}"/>`);
  await escrever(t, e.maximo ? "Nível máximo!" : `${e.noNivel.toLocaleString("pt-BR")} / ${e.precisa.toLocaleString("pt-BR")} XP para o próximo`, 15, t.suave, ex, ye + 68, el);
  let yl = ye + 98;
  await porIcone(t, "💼", 24, ex, yl);
  await escrever(t, `XP profissional: ${e.xpProfissional}`, 17, t.escuro, ex + 32, yl + 2, el - 32);
  yl += 30;
  for (const emp of e.empregos) {
    await porIcone(t, emp.emoji, 24, ex, yl);
    await escrever(t, emp.texto, 17, t.escuro, ex + 32, yl + 2, el - 32);
    yl += 30;
  }
  await porIcone(t, "🎓", 24, ex, yl);
  await escrever(t, e.estudos, 17, t.escuro, ex + 32, yl + 2, el - 32);
  y += 44 + hE + PAD;

  const A = Math.round(y);
  const mat = material(v.fundo, A);
  const svg = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg"><defs>${mat.defs}</defs>${mat.base}${mat.enfeites}${t.svg.join("")}</svg>`;
  return sharp(Buffer.from(svg)).composite(t.pecas).webp({ quality: 90 }).toBuffer();
}
