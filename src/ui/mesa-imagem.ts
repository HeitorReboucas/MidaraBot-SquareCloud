// 🤝 A MESA DE TROCA (/trocar) em imagem (pedido do dono, 27/11/2026), no kit dos painéis deitados (painel-kit.ts):
// uma mesa de madeira vista de cima com um jogo americano para cada lado: o retrato e o nome da pessoa, o estado
// (⏳ montando, ✅ pronto, 🔍 conferindo, ✅ confirmou), os itens em quadradinhos (como a grade da mochila: arte, ×quantidade,
// nome, borda da raridade) e os Mi-Yens embaixo (na revisão final, também por extenso). Quem está pronto ganha o CARIMBO;
// no meio, as setas ⇄. Em cima, a faixa do aviso ("fulano mudou a oferta", "fulano não recebe nada").
// A mesa é AO VIVO (redesenhada a cada mudança): só peças simples, nada de fundo pesado.
// Recebe os dados prontos (não lê sistema nenhum); as peças da grade vêm de presente-imagem.ts.

import { tom } from "./banner.ts";
import { escrever, linhaQueCabe, porIcone, type Tela } from "./celular-kit.ts";
import { PAD, UTIL, VERDE, VERMELHO, cabecalho, cartao, fechar, larguraDaPilula, novaTela, pilula } from "./painel-kit.ts";
import { carimbo, casaDoItem, retratoRedondo, type CoisaNaCaixa, type Retrato } from "./presente-imagem.ts";

export type EstadoDoLado = "montando" | "pronto" | "conferindo" | "confirmou" | "trocou";
export interface LadoDaMesa {
  pessoa: Retrato;
  itens: readonly CoisaNaCaixa[];
  /** "M¥ 1.500" ou null. */
  dinheiro: string | null;
  /** O valor por extenso (revisão final), ou null. */
  extenso: string | null;
  estado: EstadoDoLado;
}
export interface MesaNaImagem {
  fase: "montando" | "revisao" | "feita";
  titulo: string;
  sub: string;
  /** A faixa em cima da mesa (amarela; vermelha com `alerta`). */
  aviso: string | null;
  alerta?: boolean;
  /** O lado de quem está vendo (a tela "Minha oferta"): ganha a borda e a pílula "você". */
  voce?: "a" | "b";
  a: LadoDaMesa;
  b: LadoDaMesa;
}

const ESTADO: Record<EstadoDoLado, { emoji: string; nome: string; fundo: string; cor: string; carimbo: string | null }> = {
  montando: { emoji: "⏳", nome: "montando", fundo: "#F1ECEF", cor: "#7D6D77", carimbo: null },
  pronto: { emoji: "✅", nome: "pronto", fundo: "#E5F4EA", cor: "#2F7A4B", carimbo: "PRONTO" },
  conferindo: { emoji: "🔍", nome: "conferindo", fundo: "#FFF6E2", cor: "#7A5A1E", carimbo: null },
  confirmou: { emoji: "✅", nome: "confirmou", fundo: "#E5F4EA", cor: "#2F7A4B", carimbo: "CONFIRMADO" },
  trocou: { emoji: "🤝", nome: "trocou", fundo: "#E5F4EA", cor: "#2F7A4B", carimbo: "TROCADO" },
};

const MADEIRA = { tampo: "#D9A877", veio: "#C4905C", borda: "#A8743F" };
const BORDA_DA_MESA = 22;
const MEIO = 92; // espaço das setas entre os dois lados
const LADO = (UTIL - 2 * BORDA_DA_MESA - MEIO) / 2;
const PAD_LADO = 22;
const COLUNAS = 5;
const LINHAS = 2; // até 10 coisas por oferta (MAX_NA_LISTA)
const GAP = 12;
const CASA = Math.floor((LADO - 2 * PAD_LADO - (COLUNAS - 1) * GAP) / COLUNAS);
const PASSO = CASA + 48;
const TOPO_DO_LADO = 116; // retrato e nome
const ALTURA_DINHEIRO = 58;
const ALTURA_LADO = TOPO_DO_LADO + LINHAS * PASSO + ALTURA_DINHEIRO + 14;

/** Um lado da mesa (o jogo americano). */
async function lado(t: Tela, l: LadoDaMesa, x: number, y: number, voce: boolean, fase: MesaNaImagem["fase"], k: number): Promise<void> {
  t.svg.push(cartao(t, x, y, LADO, ALTURA_LADO, 26, voce ? t.cor : undefined));
  const e = ESTADO[l.estado];
  const raio = 38;
  await retratoRedondo(t, l.pessoa, x + PAD_LADO + raio, y + 18 + 42, raio, l.estado === "montando" || l.estado === "conferindo" ? tom(t.cor, 0.55) : VERDE);
  const tx = x + PAD_LADO + raio * 2 + 22;
  const larg = LADO - (tx - x) - (e.carimbo ? 150 : 22);
  await escrever(t, l.pessoa.nome, 24, t.escuro, tx, y + 22, larg);
  let px = tx;
  const lp = await larguraDaPilula(e.emoji, e.nome, 16, 32);
  await pilula(t, e.emoji, e.nome, px, y + 62, { tam: 16, altura: 32, fundo: e.fundo, cor: e.cor });
  px += lp + 8;
  if (voce) await pilula(t, null, "você", px, y + 62, { tam: 16, altura: 32, fundo: t.cor, cor: "#FFFFFF" });
  if (e.carimbo) await carimbo(t, e.carimbo, VERDE, x + LADO - 82, y + 58, -10, e.carimbo.length > 7 ? 19 : 24);

  // A grade.
  const x0 = x + PAD_LADO;
  const y0 = y + TOPO_DO_LADO;
  for (let n = 0; n < COLUNAS * LINHAS; n++) {
    await casaDoItem(t, l.itens[n], x0 + (n % COLUNAS) * (CASA + GAP), y0 + Math.floor(n / COLUNAS) * PASSO, CASA, n + k * 3);
  }
  if (!l.itens.length) {
    const frase = l.dinheiro ? "só Mi-Yens" : fase === "montando" ? "nada ainda" : "nada";
    const f = await linhaQueCabe(frase, 20, LADO - 120, t.suave);
    const cx = x + LADO / 2;
    const cy = y0 + PASSO - 8;
    t.svg.push(`<rect x="${cx - f.w / 2 - 26}" y="${cy - 24}" width="${f.w + 52}" height="48" rx="24" fill="#FFFFFF" stroke="${tom(t.cor, 0.3)}" stroke-width="2.5"/>`);
    t.pecas.push({ input: f.input, left: Math.round(cx - f.w / 2), top: Math.round(cy - f.h / 2) });
  }

  // Os Mi-Yens.
  const yd = y0 + LINHAS * PASSO - 4;
  const ld = LADO - 2 * PAD_LADO;
  t.svg.push(`<rect x="${x0}" y="${yd}" width="${ld}" height="${ALTURA_DINHEIRO - 6}" rx="16" fill="${l.dinheiro ? tom(t.cor, 0.86) : "#F6F2F4"}"/>`);
  await porIcone(t, "💴", 32, x0 + 12, yd + (ALTURA_DINHEIRO - 6) / 2 - 16, !l.dinheiro);
  if (!l.dinheiro) return void (await escrever(t, "sem Mi-Yens", 17, "#8F8089", x0 + 56, yd + 15, ld - 70));
  if (l.extenso) {
    await escrever(t, l.dinheiro, 19, t.escuro, x0 + 56, yd + 4, ld - 70);
    await escrever(t, l.extenso, 14, t.suave, x0 + 57, yd + 28, ld - 70);
  } else await escrever(t, l.dinheiro, 21, t.escuro, x0 + 56, yd + 13, ld - 70);
}

/** As setas ⇄ no meio da mesa (verdes com a troca feita). */
function setas(t: Tela, cx: number, cy: number, feita: boolean): void {
  const cor = feita ? VERDE : t.escuro;
  t.svg.push(
    `<circle cx="${cx}" cy="${cy + 4}" r="40" fill="${t.escuro}" opacity="0.15"/>`,
    `<circle cx="${cx}" cy="${cy}" r="40" fill="#FFFFFF" stroke="${feita ? VERDE : t.cor}" stroke-width="4"/>`,
    `<path d="M${cx - 20} ${cy - 9} H${cx + 16} M${cx + 7} ${cy - 18} L${cx + 17} ${cy - 9} L${cx + 7} ${cy}" stroke="${cor}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="M${cx + 20} ${cy + 11} H${cx - 16} M${cx - 7} ${cy + 2} L${cx - 17} ${cy + 11} L${cx - 7} ${cy + 20}" stroke="${cor}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  );
}

export async function desenharMesa(corNumero: number, m: MesaNaImagem): Promise<Buffer> {
  const t = novaTela(corNumero);
  const prontos = [m.a, m.b].filter((l) => l.estado === "pronto" || l.estado === "confirmou").length;
  const chips = m.fase === "feita"
    ? [{ emoji: "🤝", texto: "troca feita" }]
    : m.fase === "revisao"
      ? [{ emoji: "🔍", texto: "revisão final" }, { emoji: "✅", texto: `${prontos}/2 confirmaram` }]
      : [{ emoji: "✏️", texto: "montando" }, { emoji: "✅", texto: `${prontos}/2 prontos` }];
  let y = (await cabecalho(t, "🤝", m.titulo, m.sub, chips)) + 18;

  if (m.aviso) {
    const a = 50;
    t.svg.push(`<rect x="${PAD}" y="${y}" width="${UTIL}" height="${a}" rx="25" fill="${m.alerta ? "#FDECEF" : "#FFF6E2"}" stroke="${m.alerta ? VERMELHO : "#E2A93B"}" stroke-width="3"/>`);
    await porIcone(t, m.alerta ? "⚠️" : "🔔", 28, PAD + 18, y + 11);
    await escrever(t, m.aviso, 19, m.alerta ? "#8A2238" : "#7A5A1E", PAD + 56, y + 13, UTIL - 80);
    y += a + 14;
  }

  // A mesa de madeira e os dois lados.
  const am = ALTURA_LADO + 2 * BORDA_DA_MESA;
  t.svg.push(
    `<defs><pattern id="veio" width="240" height="44" patternUnits="userSpaceOnUse"><rect width="240" height="44" fill="${MADEIRA.tampo}"/>` +
    `<path d="M0 12 Q60 6 120 13 T240 11 M0 31 Q80 37 150 30 T240 33" stroke="${MADEIRA.veio}" stroke-width="2.2" fill="none" opacity="0.75"/></pattern></defs>`,
    `<rect x="${PAD}" y="${y + 8}" width="${UTIL}" height="${am}" rx="34" fill="${t.escuro}" opacity="0.18"/>`,
    `<rect x="${PAD}" y="${y}" width="${UTIL}" height="${am}" rx="34" fill="url(#veio)" stroke="${MADEIRA.borda}" stroke-width="6"/>`,
    `<rect x="${PAD + 9}" y="${y + 9}" width="${UTIL - 18}" height="${am - 18}" rx="27" fill="none" stroke="#FFFFFF" stroke-width="2" opacity="0.25"/>`,
  );
  const xa = PAD + BORDA_DA_MESA;
  const xb = xa + LADO + MEIO;
  await lado(t, m.a, xa, y + BORDA_DA_MESA, m.voce === "a", m.fase, 0);
  await lado(t, m.b, xb, y + BORDA_DA_MESA, m.voce === "b", m.fase, 1);
  setas(t, xa + LADO + MEIO / 2, y + am / 2, m.fase === "feita");
  return fechar(t, y + am + 30);
}
