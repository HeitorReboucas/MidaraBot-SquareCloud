// 🗳️ VOTAÇÃO em imagem (pedido do dono, 30/11/2026): painel deitado (1200 de largura, kit painel-kit.ts) com
//   - o cartão da pergunta: urna, "VOTAÇÃO ・ Nº", a pergunta (até 3 linhas), quando encerra e o selo ABERTA/ENCERRADA;
//   - pílulas: quantas pessoas votaram, quantas eram booster e o total de votos com o peso;
//   - um cartão por opção: o número, o texto, a barra (cada opção num pastel), a porcentagem e os votos; encerrada,
//     a vencedora ganha a coroa e a borda dourada;
//   - a faixa de baixo: "Quem impulsiona o servidor vota com peso 2".
// Recebe dados prontos; não lê nenhum sistema.

import { texto, tom } from "./banner.ts";
import { escrever, escreverDireita, escreverParagrafo, porIcone } from "./celular-kit.ts";
import { AMARELO, LARGURA, PAD, UTIL, VERDE, barraSvg, cartao, fechar, larguraDaPilula, novaTela, pilula } from "./painel-kit.ts";

export interface OpcaoNaImagem {
  numero: string;
  texto: string;
  votos: number;
  pessoas: number;
  boosters: number;
  fracao: number;
  vencedora: boolean;
}

export interface DadosDaVotacao {
  pergunta: string;
  /** Os 4 últimos do id, para a equipe achar. */
  numero: string;
  aberta: boolean;
  /** "Encerra em 30/11 às 18:00 (Brasília)". */
  quando: string;
  pessoas: number;
  boosters: number;
  total: number;
  peso: number;
  opcoes: readonly OpcaoNaImagem[];
}

/** Menta da central (a mesma cor do container). */
const COR_DA_VOTACAO = 0x5fbf9a;
/** Um pastel por opção (menta, azul-bebê, lilás, pêssego, manteiga, sálvia, rosa, céu, lavanda, coral). */
const PASTEIS = ["#5FBF9A", "#7FB2E5", "#A98BD9", "#F0A27A", "#E3BE4F", "#8FB07A", "#F08FB8", "#6FC3D3", "#B58CF0", "#FF8A7A"];
const CINZA = "#8A8290";
const R = Math.round;

const n = (x: number) => x.toLocaleString("pt-BR");

export async function desenharVotacao(d: DadosDaVotacao): Promise<Buffer> {
  const t = novaTela(COR_DA_VOTACAO);

  // ---- A pergunta ----
  const topo = 24;
  const xTexto = PAD + 128;
  // O selo (canto de cima à direita) é medido antes, para a pergunta não passar por baixo dele.
  const selo = d.aberta ? "ABERTA" : "ENCERRADA";
  const st = await texto(selo, 20, "#FFFFFF", 3);
  const sl = st.w + 74;
  const sx = PAD + UTIL - 24 - sl;
  const largPergunta = PAD + UTIL - 28 - xTexto;
  // Altura do cartão: 1ª linha (rótulo), a pergunta e a linha do prazo.
  const hPergunta = await escreverParagrafo(t, d.pergunta, 36, t.escuro, xTexto, topo + 66, largPergunta, 3 * 46);
  const aCartao = Math.max(170, 66 + hPergunta + 54);
  // O cartão vai por baixo do texto (svg é desenhado antes das peças).
  t.svg.push(cartao(t, PAD, topo, UTIL, aCartao, 34));
  // Urna num medalhão.
  const mx = PAD + 64, my = topo + aCartao / 2, mr = 46;
  t.svg.push(`<circle cx="${mx}" cy="${my}" r="${mr + 8}" fill="${tom(t.cor, 0.6)}"/>`,
    `<circle cx="${mx}" cy="${my}" r="${mr}" fill="#FFFFFF" stroke="${t.cor}" stroke-width="5"/>`);
  await porIcone(t, "🗳️", 62, mx - 31, my - 31);
  await escrever(t, `VOTAÇÃO ・ Nº ${d.numero}`, 17, t.suave, xTexto, topo + 30, sx - xTexto - 16, 3);
  // Selo.
  const corSelo = d.aberta ? VERDE : CINZA;
  t.svg.push(`<rect x="${sx}" y="${topo + 20}" width="${sl}" height="44" rx="22" fill="${corSelo}"/>`,
    `<rect x="${sx + 5}" y="${topo + 25}" width="${sl - 10}" height="34" rx="17" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-dasharray="5 4" opacity="0.75"/>`);
  await porIcone(t, d.aberta ? "🔓" : "🔒", 26, sx + 14, topo + 29);
  t.pecas.push({ input: st.input, left: R(sx + 50), top: R(topo + 42 - st.h / 2) });
  await porIcone(t, "🕐", 22, xTexto, topo + aCartao - 42);
  await escrever(t, d.quando, 19, t.suave, xTexto + 30, topo + aCartao - 41, largPergunta - 30);

  // ---- Pílulas do total ----
  let y = topo + aCartao + 16;
  const pilulas = [
    { emoji: "👥", texto: `${n(d.pessoas)} ${d.pessoas === 1 ? "pessoa votou" : "pessoas votaram"}` },
    { emoji: "🚀", texto: `${n(d.boosters)} ${d.boosters === 1 ? "booster" : "boosters"} (peso ${d.peso})` },
    { emoji: "🗳️", texto: `${n(d.total)} ${d.total === 1 ? "voto" : "votos"} no total` },
  ];
  let px = PAD;
  for (const p of pilulas) px += (await pilula(t, p.emoji, p.texto, px, y, { tam: 19, altura: 40, fundo: "#FFFFFF" })) + 10;
  y += 40 + 16;

  // ---- As opções ----
  const aOpcao = 92;
  const xDir = PAD + UTIL - 26;
  const colDir = 170;
  const xBarra = PAD + 100;
  const lBarra = UTIL - 100 - colDir - 30;
  for (const [i, o] of d.opcoes.entries()) {
    const cor = PASTEIS[i % PASTEIS.length]!;
    t.svg.push(cartao(t, PAD, y, UTIL, aOpcao, 26, o.vencedora ? AMARELO : undefined));
    // Número num círculo (a vencedora: coroa).
    const cx = PAD + 50, cy = y + aOpcao / 2;
    t.svg.push(`<circle cx="${cx}" cy="${cy}" r="30" fill="${tom(cor, 0.7)}" stroke="${cor}" stroke-width="3"/>`);
    await porIcone(t, o.vencedora ? "👑" : o.numero, 36, cx - 18, cy - 18);
    // Texto e, se teve booster, a pílula 🚀.
    const tx = await escrever(t, o.texto, 25, t.escuro, xBarra, y + 13, lBarra - (o.boosters ? 90 : 0));
    if (o.boosters) await pilula(t, "🚀", `${n(o.boosters)}`, xBarra + tx.w + 12, y + 14, { tam: 16, altura: 30, fundo: tom(cor, 0.8) });
    // Barra.
    t.svg.push(barraSvg(xBarra, y + 56, lBarra, 20, o.fracao, cor, tom(cor, 0.82)));
    // Porcentagem e votos.
    await escreverDireita(t, `${Math.round(o.fracao * 100)}%`, 32, o.vencedora ? tom(AMARELO, -0.3) : t.escuro, xDir, y + 10, colDir);
    await escreverDireita(t, `${n(o.votos)} ${o.votos === 1 ? "voto" : "votos"}`, 18, t.suave, xDir, y + 54, colDir);
    y += aOpcao + 10;
  }

  // ---- Faixa de baixo ----
  y += 4;
  const fraseBooster = `Quem impulsiona o servidor vota com peso ${d.peso}`;
  const lf = await larguraDaPilula("🚀", fraseBooster, 19, 42, 900);
  await pilula(t, "🚀", fraseBooster, R(LARGURA / 2 - lf / 2), y, { tam: 19, altura: 42, max: 900, fundo: tom(t.cor, 0.72) });
  y += 42 + 30;
  return fechar(t, y);
}

/** Texto alternativo da imagem. */
export function descricaoDaVotacao(d: DadosDaVotacao): string {
  return [`Votação: ${d.pergunta}`, ...d.opcoes.map((o) => `${o.texto}: ${Math.round(o.fracao * 100)}% (${o.votos})`), d.aberta ? "aberta" : "encerrada"]
    .join(" ・ ").slice(0, 1000);
}
