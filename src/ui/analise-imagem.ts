// 📥 ANÁLISE DE FICHA em imagem (pedido do dono, 27/11/2026): o cartão da equipe no 📥・análise-de-fichas
// vira um FORMULÁRIO para ler rápido, irmão do /perfil (ficha-imagem.ts), mas com cara de documento oficial:
//   - cabeçalho com o tipo (ficha nova / edição) e a situação (em análise, aprovada, ajustes, recusada);
//   - a aparência inteira (sem cortar: a equipe confere a arte) num quadro com clipe, e o CARIMBO da decisão;
//   - os campos em caixinhas rotuladas: nome (e "Filho(a) de X & Y"), sexo, gênero (cis/trans calculado),
//     idade (com a faixa da raça), raça (híbrida ou a chance do sorteio), cidade e origem;
//   - na edição, o campo que MUDOU ganha borda âmbar e a etiqueta "MUDOU";
//   - a faixa dos 4 atributos: inicial/atual, potencial e o teto da raça (3×) em bolinhas.
// Personalidade e história (textos longos) ficam em TEXTO no container, abaixo da imagem.
// A ficha APROVADA no ✅・aprovação-de-fichas usa a mesma folha (tipo "arquivo", pedido do dono 27/11/2026),
// com o carimbo APROVADA e os atributos de agora.
// Recebe dados prontos; não lê nenhum sistema.

import { readFileSync } from "node:fs";
import sharp from "sharp";
import { brilho, sakura, texto, tom } from "./banner.ts";
import { escrever, escreverDireita, porIcone, recorte, type Tela } from "./celular-kit.ts";
import { AMARELO, PAD, UTIL, VERDE, VERMELHO, cabecalho, cartao, fechar, novaTela } from "./painel-kit.ts";

/** Campos do formulário que a edição pode marcar como mudados. */
export type CampoDaAnalise = "nome" | "genero" | "idade" | "aparencia" | "cidade";
export type SituacaoDaAnalise = "pendente" | "aprovada" | "ajustes" | "recusada";

export interface AtributoDaAnalise {
  nome: string;
  emoji: string;
  /** Inicial da raça (ficha nova) ou o valor de agora (edição). */
  atual: number;
  /** Potencial sorteado; null se ainda não sorteou. */
  potencial: number | null;
  /** O máximo que o sorteio podia dar (inicial × 3). */
  teto: number;
}

export interface DadosDaAnalise {
  /** Cor do cartão (staff, sucesso, erro, aviso). */
  cor: number;
  /** "arquivo" = a ficha aprovada no canal público (✅・aprovação-de-fichas). */
  tipo: "nova" | "edicao" | "arquivo";
  situacao: SituacaoDaAnalise;
  nome: string;
  /** Caminho da aparência; null usa o emoji da raça. */
  foto: string | null;
  emojiSemFoto: string;
  sexo: { emoji: string; nome: string } | null;
  /** "Mulher cis", "Não binário". */
  genero: { emoji: string; nome: string } | null;
  idade: number | null;
  /** "18 a 120 anos" (a faixa da raça). */
  faixaDeIdade: string | null;
  raca: { emoji: string; nome: string; detalhe: string } | null;
  cidade: { emoji: string; nome: string } | null;
  origem: { emoji: string; texto: string; detalhe: string };
  /** Ficha de filho (troca de personagem): os nomes dos pais. */
  filhoDe: readonly [string, string] | null;
  atributos: readonly AtributoDaAnalise[];
  /** Edição: o que mudou (borda âmbar). */
  mudou: readonly CampoDaAnalise[];
  /** Edição: nomes de tudo que mudou (inclui personalidade e história, que estão no texto). */
  mudouEmTexto: readonly string[];
}

const R = Math.round;
const SITUACAO: Record<SituacaoDaAnalise, { emoji: string; nome: string; carimbo: string | null; cor: string }> = {
  pendente: { emoji: "⏳", nome: "Em análise", carimbo: null, cor: "#7A6A78" },
  aprovada: { emoji: "✅", nome: "Aprovada", carimbo: "APROVADA", cor: VERDE },
  ajustes: { emoji: "✏️", nome: "Ajustes pedidos", carimbo: "AJUSTES", cor: AMARELO },
  recusada: { emoji: "❌", nome: "Recusada", carimbo: "RECUSADA", cor: VERMELHO },
};

/**
 * A aparência INTEIRA, centrada no quadro (a equipe confere a arte: nada cortado), cantos redondos.
 * Sem foto (ou arquivo sumido): o recorte padrão do kit, com o emoji.
 */
async function retratoInteiro(caminho: string | null, emoji: string, cor: string, l: number, a: number, r: number): Promise<Buffer> {
  if (!caminho) return recorte(null, emoji, cor, l, a, r);
  try {
    const fundo = tom(cor, 0.88);
    const base = await sharp(readFileSync(caminho), { animated: false })
      .resize(l, a, { fit: "contain", position: "centre", background: fundo }).flatten({ background: fundo }).png().toBuffer();
    const mascara = Buffer.from(`<svg width="${l}" height="${a}"><rect width="${l}" height="${a}" rx="${r}" fill="#fff"/></svg>`);
    return await sharp(base).composite([{ input: mascara, blend: "dest-in" }]).png().toBuffer();
  } catch {
    return recorte(null, emoji, cor, l, a, r);
  }
}

/** Carimbo de borracha: texto espaçado com borda dupla, girado. */
async function carimbo(s: string, cor: string, giro: number): Promise<{ input: Buffer; w: number; h: number }> {
  const r = await texto(s, 40, cor, 6);
  const l = r.w + 56, a = r.h + 34;
  const moldura = `<svg width="${l}" height="${a}" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="4" width="${l - 8}" height="${a - 8}" rx="12" fill="#FFFFFF" fill-opacity="0.82" stroke="${cor}" stroke-width="6"/>` +
    `<rect x="13" y="13" width="${l - 26}" height="${a - 26}" rx="7" fill="none" stroke="${cor}" stroke-width="2.5"/></svg>`;
  const base = await sharp(Buffer.from(moldura)).composite([{ input: r.input, left: 28, top: R((a - r.h) / 2) }]).png().toBuffer();
  const { data, info } = await sharp(base).rotate(giro, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true });
  return { input: data, w: info.width, h: info.height };
}

/** Etiqueta âmbar "MUDOU" no canto de cima de uma caixa (xDireita = borda direita). */
async function etiquetaMudou(t: Tela, xDireita: number, y: number): Promise<void> {
  const r = await texto("MUDOU", 13, "#FFFFFF", 2);
  const l = r.w + 18;
  t.svg.push(`<rect x="${xDireita - l - 10}" y="${y - 11}" width="${l}" height="24" rx="12" fill="${AMARELO}"/>`);
  t.pecas.push({ input: r.input, left: R(xDireita - l - 10 + 9), top: R(y + 1 - r.h / 2) });
}

/** Caixa rotulada do formulário: RÓTULO pequeno em cima, ícone e valor, e uma linha de detalhe opcional. */
async function campo(t: Tela, x: number, y: number, l: number, a: number, rotulo: string, valor: { emoji?: string | null; texto: string; tam?: number }, detalhe: string | null, mudou: boolean): Promise<void> {
  t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="16" fill="${mudou ? "#FFF6E2" : tom(t.cor, 0.93)}" stroke="${mudou ? AMARELO : tom(t.cor, 0.7)}" stroke-width="${mudou ? 3 : 2}"/>`);
  await escrever(t, rotulo.toUpperCase(), 13, t.suave, x + 16, y + 11, l - 32, 2);
  const tam = valor.tam ?? 24;
  let vx = x + 16;
  const vy = y + 32;
  if (valor.emoji) {
    await porIcone(t, valor.emoji, tam + 6, vx, vy - 1);
    vx += tam + 14;
  }
  await escrever(t, valor.texto || "—", tam, t.escuro, vx, vy, x + l - 16 - vx);
  if (detalhe) await escrever(t, detalhe, 15, t.suave, x + 16, y + a - 26, l - 32);
  if (mudou) await etiquetaMudou(t, x + l, y);
}

/** Bolinhas do atributo: cheias = atual, aro = até o potencial, tracejadas = até o teto da raça. */
function bolinhas(t: Tela, at: AtributoDaAnalise, x: number, y: number, largura: number): void {
  const total = Math.max(1, at.teto, at.potencial ?? 0, at.atual);
  const passo = Math.min(18, Math.floor(largura / total));
  const raio = Math.max(3, Math.min(7, Math.floor(passo / 2) - 1));
  for (let k = 0; k < total; k++) {
    const cx = x + raio + k * passo;
    if (k < at.atual) t.svg.push(`<circle cx="${cx}" cy="${y}" r="${raio}" fill="${t.cor}" stroke="${tom(t.cor, -0.3)}" stroke-width="2"/>`);
    else if (at.potencial !== null && k < at.potencial) t.svg.push(`<circle cx="${cx}" cy="${y}" r="${raio}" fill="#FFFFFF" stroke="${t.cor}" stroke-width="2.5"/>`);
    else t.svg.push(`<circle cx="${cx}" cy="${y}" r="${raio - 1}" fill="none" stroke="${tom(t.cor, 0.55)}" stroke-width="1.6" stroke-dasharray="3 2.5"/>`);
  }
}

export async function desenharAnalise(d: DadosDaAnalise): Promise<Buffer> {
  const t = novaTela(d.cor);
  const sit = SITUACAO[d.situacao];
  const nova = d.tipo === "nova";
  const arquivo = d.tipo === "arquivo";
  const sub = arquivo
    ? "Aprovada pela equipe ・ arquivo do servidor"
    : nova
      ? d.situacao === "pendente" ? "Ficha de personagem para a equipe conferir" : "Ficha de personagem ・ decidida pela equipe"
      : d.mudouEmTexto.length ? `Mudou: ${d.mudouEmTexto.join(", ")}` : "Nada mudou";
  const chips = [
    ...(d.filhoDe ? [{ emoji: "👶", texto: "Troca de personagem" }] : []),
    { emoji: sit.emoji, texto: sit.nome },
  ];
  const [emojiDoTopo, tituloDoTopo] = arquivo ? ["📜", "Ficha do personagem"] : nova ? ["📥", "Ficha nova"] : ["✏️", "Edição de ficha"];
  let y = (await cabecalho(t, emojiDoTopo, tituloDoTopo, sub, chips)) + 18;

  // ---- Folha do formulário ----
  const FX = PAD, FL = UTIL;
  const folhaY = y;
  const dentro = 22;
  // Retrato: a aparência INTEIRA (contain), num quadro com clipe.
  const RX = FX + dentro, RY = folhaY + dentro + 6, RL = 300, RA = 404;
  const mudouFoto = d.mudou.includes("aparencia");
  const foto = await retratoInteiro(d.foto, d.emojiSemFoto, t.cor, RL, RA, 14);
  // Colunas dos campos.
  const CX = RX + RL + 26, CL = FX + FL - dentro - CX, GAP = 14;
  const A1 = d.filhoDe ? 118 : 96, A = 92;
  const alturaCampos = A1 + 3 * A + 3 * GAP;
  const alturaFolha = Math.max(RA + 6, alturaCampos) + 2 * dentro;
  t.svg.push(cartao(t, FX, folhaY, FL, alturaFolha, 28));
  t.svg.push(`<rect x="${RX - 6}" y="${RY - 6}" width="${RL + 12}" height="${RA + 12}" rx="18" fill="#FFFFFF" stroke="${mudouFoto ? AMARELO : tom(t.cor, 0.55)}" stroke-width="${mudouFoto ? 4 : 3}"/>`);
  t.pecas.push({ input: foto, left: RX, top: RY });
  // Clipe de papel no topo do retrato.
  t.svg.push(`<path d="M${RX + 52} ${RY + 46} V${RY - 22} a12 12 0 0 1 24 0 V${RY + 34} a6 6 0 0 1 -12 0 V${RY - 8}" fill="none" stroke="${tom(t.cor, -0.35)}" stroke-width="5" stroke-linecap="round"/>`);
  if (mudouFoto) await etiquetaMudou(t, RX + RL + 6, RY - 6);
  t.svg.push(sakura(RX + RL - 6, RY + RA - 2, 18, 20, tom(t.cor, 0.3), "#FFFFFF", 0.9), brilho(RX + 18, RY + RA - 22, 9, "#FFFFFF", 0.9));

  // Linha 1: nome (e de quem é filho).
  let cy = folhaY + dentro;
  await campo(t, CX, cy, CL, A1, "Nome do personagem", { texto: d.nome, tam: 34 }, null, d.mudou.includes("nome"));
  if (d.filhoDe) {
    await porIcone(t, "👶", 22, CX + 16, cy + A1 - 32);
    await escrever(t, `Filho(a) de ${d.filhoDe[0]} & ${d.filhoDe[1]}`, 17, t.suave, CX + 46, cy + A1 - 30, CL - 64);
  }
  cy += A1 + GAP;
  // Linha 2: sexo, gênero, idade.
  const l3 = (CL - 2 * GAP) / 3;
  const mudouGenero = d.mudou.includes("genero");
  await campo(t, CX, cy, l3, A, "Sexo", { emoji: d.sexo?.emoji, texto: d.sexo?.nome ?? "—", tam: 22 }, null, mudouGenero);
  await campo(t, CX + l3 + GAP, cy, l3, A, "Gênero", { emoji: d.genero?.emoji, texto: d.genero?.nome ?? "—", tam: 22 }, null, mudouGenero);
  await campo(t, CX + 2 * (l3 + GAP), cy, l3, A, "Idade", { emoji: "🎂", texto: d.idade !== null ? `${d.idade} anos` : "—", tam: 22 }, d.faixaDeIdade ? `raça: ${d.faixaDeIdade}` : null, d.mudou.includes("idade"));
  cy += A + GAP;
  // Linha 3: raça e cidade.
  const l2 = (CL - GAP) / 2;
  await campo(t, CX, cy, l2, A, "Raça", { emoji: d.raca?.emoji, texto: d.raca?.nome ?? "—", tam: 22 }, d.raca?.detalhe ?? null, false);
  await campo(t, CX + l2 + GAP, cy, l2, A, "Cidade", { emoji: d.cidade?.emoji, texto: d.cidade?.nome ?? "—", tam: 22 }, null, d.mudou.includes("cidade"));
  cy += A + GAP;
  // Linha 4: origem.
  await campo(t, CX, cy, CL, A, "Origem", { emoji: d.origem.emoji, texto: d.origem.texto, tam: 22 }, d.origem.detalhe, mudouFoto);

  // Carimbo da decisão, por cima do canto do retrato.
  if (sit.carimbo) {
    const c = await carimbo(sit.carimbo, sit.cor, -12);
    t.pecas.push({ input: c.input, left: R(RX + RL / 2 - c.w / 2 + 20), top: R(RY + RA - c.h + 6) });
  }

  // ---- Atributos ----
  y = folhaY + alturaFolha + 16;
  const AA = 132;
  t.svg.push(cartao(t, FX, y, FL, AA, 26));
  await porIcone(t, "📊", 30, FX + 22, y + 14);
  await escrever(t, "Atributos", 22, t.escuro, FX + 60, y + 16, 300);
  const temPot = d.atributos.some((a) => a.potencial !== null);
  await escreverDireita(t, temPot ? `cheia = ${nova ? "inicial" : "atual"} ・ aro = potencial ・ tracejada = até o teto da raça` : "potencial ainda não sorteado", 15, t.suave, FX + FL - 22, y + 22, 760);
  const n = Math.max(1, d.atributos.length);
  const colL = (FL - 44 - (n - 1) * GAP) / n;
  for (const [i, at] of d.atributos.entries()) {
    const x = FX + 22 + i * (colL + GAP);
    const yy = y + 54;
    t.svg.push(`<rect x="${x}" y="${yy}" width="${colL}" height="64" rx="14" fill="${tom(t.cor, 0.93)}"/>`);
    await porIcone(t, at.emoji, 26, x + 10, yy + 8);
    await escrever(t, at.nome, 17, t.escuro, x + 42, yy + 10, colL - 130);
    const num = at.potencial !== null ? `${at.atual} → ${at.potencial}` : `${at.atual} → ?`;
    await escreverDireita(t, num, 20, t.escuro, x + colL - 12, yy + 8, 110);
    bolinhas(t, at, x + 12, yy + 48, colL - 24);
  }
  return fechar(t, y + AA + 28);
}

/** Texto alternativo da imagem (leitor de tela e a prévia). */
export function descricaoDaAnalise(d: DadosDaAnalise): string {
  const partes = [
    d.nome,
    d.filhoDe && `filho(a) de ${d.filhoDe[0]} & ${d.filhoDe[1]}`,
    d.sexo?.nome, d.genero?.nome, d.idade !== null && `${d.idade} anos`, d.raca?.nome, d.cidade?.nome, d.origem.texto,
    d.atributos.map((a) => `${a.nome} ${a.atual}${a.potencial !== null ? `/${a.potencial}` : ""}`).join(", "),
    SITUACAO[d.situacao].nome,
  ];
  return partes.filter(Boolean).join(" ・ ").slice(0, 1000);
}
