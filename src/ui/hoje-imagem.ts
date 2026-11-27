// 📅 HOJE em imagem (pedido do dono, 27/11/2026), como a página de uma agenda: o cabeçalho com a data, a AGENDA (o que
// está vencido em pílulas vermelhas no topo, depois cada linha com o ícone), o CORPO em barras (e os efeitos) ao lado das
// MISSÕES do dia e da semana (barra de progresso, recompensa e o estado: andando, 🎁 pronta para resgatar, ✅ resgatada)
// e a faixa das CONQUISTAS com os selos mais recentes. Kit em painel-kit.ts.

import { tom } from "./banner.ts";
import { escrever, escreverDireita, linhaQueCabe, porIcone } from "./celular-kit.ts";
import { AMARELO, PAD, UTIL, VERDE, VERMELHO, barraSvg, cabecalho, cartao, fechar, novaTela, pilula, separarEmoji, tituloDaSecao } from "./painel-kit.ts";

export interface MissaoNoPainel {
  emoji: string;
  texto: string;
  feito: number;
  meta: number;
  /** "+40 XP ・ M¥ 120 ・ 10 Onyra". */
  premio: string;
  estado: "andando" | "pronta" | "resgatada";
}
export interface PainelDeHoje {
  titulo: string;
  data: string;
  urgentes: readonly string[];
  agenda: readonly string[];
  vazio: string;
  corpo: readonly { emoji: string; nome: string; valor: number; max: number }[];
  efeitos: readonly { emoji: string; nome: string }[];
  dia: readonly MissaoNoPainel[];
  semana: readonly MissaoNoPainel[];
  conquistas: { tem: number; de: number; selos: readonly string[] };
}

const ALTURA_DA_LINHA = 40;
const ALTURA_DA_MISSAO = 72;

async function missao(t: ReturnType<typeof novaTela>, m: MissaoNoPainel, x: number, y: number, l: number): Promise<void> {
  const pronta = m.estado === "pronta";
  const feita = m.estado === "resgatada";
  t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="${ALTURA_DA_MISSAO - 10}" rx="18" fill="${pronta ? "#E9F7EE" : feita ? "#F4F1F3" : tom(t.cor, 0.9)}"${pronta ? ` stroke="${VERDE}" stroke-width="3"` : ""}/>`);
  await porIcone(t, feita ? "✅" : pronta ? "🎁" : m.emoji, 34, x + 12, y + 14, false);
  const tx = x + 58;
  const direita = x + l - 14;
  // Linha 1: o texto com a largura toda. Linha 2: a barra, a contagem e, à direita, a recompensa (ou o estado).
  await escrever(t, m.texto, 17, feita ? "#A898A2" : t.escuro, tx, y + 9, direita - tx);
  const bl = 150;
  t.svg.push(barraSvg(tx, y + 42, bl, 10, m.meta ? m.feito / m.meta : 0, feita ? "#CDBFC7" : pronta ? VERDE : t.cor, "#FFFFFF"));
  const cont = await escrever(t, `${m.feito}/${m.meta}`, 15, feita ? "#A898A2" : t.escuro, tx + bl + 10, y + 36);
  await escreverDireita(t, feita ? "resgatada" : pronta ? "pronta para resgatar!" : m.premio, 15, feita ? "#A898A2" : pronta ? VERDE : t.suave, direita, y + 36, direita - (tx + bl + 10 + cont.w + 16));
}

export async function desenharHoje(corNumero: number, p: PainelDeHoje): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, "📅", p.titulo, "o que fazer, o que vence e as suas missões", [{ emoji: "🕐", texto: p.data }])) + 20;

  // Agenda.
  const linhas = p.agenda.length ? p.agenda : [p.vazio];
  const aa = 62 + p.urgentes.length * 46 + linhas.length * ALTURA_DA_LINHA + 8;
  t.svg.push(cartao(t, PAD, y, UTIL, aa, 26));
  await tituloDaSecao(t, "🗓️", "Agenda", PAD + 22, y + 14);
  let yy = y + 60;
  for (const u of p.urgentes) {
    const { emoji, resto } = separarEmoji(u);
    t.svg.push(`<rect x="${PAD + 18}" y="${yy}" width="${UTIL - 36}" height="38" rx="19" fill="#FCE6EA" stroke="${VERMELHO}" stroke-width="2.5"/>`);
    if (emoji) await porIcone(t, emoji, 24, PAD + 30, yy + 7);
    await escrever(t, resto, 17, VERMELHO, PAD + 62, yy + 9, UTIL - 100);
    yy += 46;
  }
  for (const s of linhas) {
    const { emoji, resto } = separarEmoji(s);
    const feito = emoji === "✅";
    if (emoji) await porIcone(t, emoji, 26, PAD + 26, yy + 5);
    await escrever(t, resto, 18, feito ? "#8F8089" : t.escuro, PAD + 64, yy + 8, UTIL - 100);
    yy += ALTURA_DA_LINHA;
  }
  y += aa + 18;

  // Corpo (esquerda) e missões (direita).
  const lc = 330;
  const lm = UTIL - lc - 18;
  const xm = PAD + lc + 18;
  const am = 62 + 30 + p.dia.length * ALTURA_DA_MISSAO + 30 + p.semana.length * ALTURA_DA_MISSAO;
  const ac0 = 62 + p.corpo.length * 56 + (p.efeitos.length ? 16 + Math.ceil(p.efeitos.length / 2) * 40 : 0);
  const alt = Math.max(am, ac0);
  t.svg.push(cartao(t, PAD, y, lc, alt, 26), cartao(t, xm, y, lm, alt, 26));
  await tituloDaSecao(t, "💗", "Corpo", PAD + 22, y + 14);
  let yc = y + 64;
  for (const c of p.corpo) {
    const f = c.max ? c.valor / c.max : 0;
    await porIcone(t, c.emoji, 26, PAD + 22, yc);
    await escrever(t, c.nome, 16, t.escuro, PAD + 56, yc + 1);
    await escreverDireita(t, `${Math.round(c.valor)}/${c.max}`, 15, f < 0.25 ? VERMELHO : t.suave, PAD + lc - 22, yc + 2);
    t.svg.push(barraSvg(PAD + 56, yc + 28, lc - 78, 11, f, f < 0.25 ? VERMELHO : f < 0.5 ? AMARELO : t.cor, tom(t.cor, 0.86)));
    yc += 56;
  }
  if (p.efeitos.length) {
    yc += 8;
    for (const [n, e] of p.efeitos.entries()) {
      await pilula(t, e.emoji, e.nome, PAD + 20 + (n % 2) * ((lc - 40) / 2), yc + Math.floor(n / 2) * 40, { tam: 14, altura: 32, fundo: "#FCE6EA", cor: VERMELHO, max: (lc - 40) / 2 - 60 });
    }
  }

  await tituloDaSecao(t, "🎯", "Missões", xm + 22, y + 14);
  let ym = y + 62;
  await escrever(t, "DO DIA", 14, t.suave, xm + 24, ym, 200, 2);
  ym += 28;
  for (const m of p.dia) { await missao(t, m, xm + 18, ym, lm - 36); ym += ALTURA_DA_MISSAO; }
  await escrever(t, "DA SEMANA", 14, t.suave, xm + 24, ym + 2, 200, 2);
  ym += 30;
  for (const m of p.semana) { await missao(t, m, xm + 18, ym, lm - 36); ym += ALTURA_DA_MISSAO; }
  y += alt + 18;

  // Conquistas.
  const ak = 64;
  t.svg.push(cartao(t, PAD, y, UTIL, ak, 32));
  await porIcone(t, "🏅", 34, PAD + 20, y + 15);
  const tx = await escrever(t, `${p.conquistas.tem} de ${p.conquistas.de} conquistas`, 19, t.escuro, PAD + 64, y + 20);
  let xs = PAD + 64 + tx.w + 18;
  for (const s of p.conquistas.selos) {
    if (xs + 34 > PAD + UTIL - 16) break;
    t.svg.push(`<circle cx="${xs + 17}" cy="${y + 32}" r="20" fill="${tom(t.cor, 0.82)}"/>`);
    await porIcone(t, s, 28, xs + 3, y + 18);
    xs += 44;
  }
  if (!p.conquistas.selos.length) {
    const v = await linhaQueCabe("a primeira está logo ali", 16, 300, t.suave);
    t.pecas.push({ input: v.input, left: Math.round(xs), top: y + 24 });
  }
  return fechar(t, y + ak + 30);
}

// ---------------- 🏅 Conquistas (a tela do botão "Conquistas" do Hoje) ----------------
// Um cartão por grupo, em duas colunas: ícone, nome, "ganhas/total" com a barra, os selos ganhos (os que faltam vazados) e a
// próxima. Em imagem porque a lista em texto, com os emojis próprios, passava dos 4000 caracteres do Discord.

export interface GrupoNoPainel {
  emoji: string;
  nome: string;
  /** Cada conquista do grupo, na ordem: o selo e se já é sua. */
  selos: readonly { emoji: string; tem: boolean }[];
  /** "Próxima: Pegando o ritmo (100 mensagens de RP)" ou null (completo). */
  proxima: string | null;
}

const ALTURA_DO_GRUPO = 128;

export async function desenharConquistas(corNumero: number, p: { titulo: string; sub: string; tem: number; de: number; grupos: readonly GrupoNoPainel[] }): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, "🏅", p.titulo, p.sub, [{ emoji: "🏅", texto: `${p.tem}/${p.de}` }])) + 20;
  const gap = 16;
  const l = (UTIL - gap) / 2;
  for (const [n, g] of p.grupos.entries()) {
    const x = PAD + (n % 2) * (l + gap);
    const yy = y + Math.floor(n / 2) * (ALTURA_DO_GRUPO + gap);
    const ganhas = g.selos.filter((s) => s.tem).length;
    const completo = ganhas === g.selos.length;
    t.svg.push(cartao(t, x, yy, l, ALTURA_DO_GRUPO, 24, completo ? "#E2A93B" : undefined));
    await porIcone(t, g.emoji, 34, x + 16, yy + 14);
    const cont = await escreverDireita(t, `${ganhas}/${g.selos.length}`, 17, completo ? "#B8862A" : t.suave, x + l - 18, yy + 20);
    await escrever(t, g.nome, 20, t.escuro, x + 58, yy + 18, l - 58 - cont.w - 30);
    // Os selos: ganhos em bolinha cheia, os que faltam em cinza.
    const passo = Math.min(44, (l - 36) / Math.max(1, g.selos.length));
    for (const [k, s] of g.selos.entries()) {
      const sx = x + 18 + k * passo;
      t.svg.push(`<circle cx="${sx + 17}" cy="${yy + 73}" r="18" fill="${s.tem ? tom(t.cor, 0.78) : "#F1ECEF"}"${s.tem ? "" : ' stroke="#D9CDD4" stroke-width="2" stroke-dasharray="4 4"'}/>`);
      await porIcone(t, s.emoji, 26, sx + 4, yy + 60, !s.tem);
    }
    await escrever(t, completo ? "Completo!" : g.proxima ?? "", 15, completo ? "#B8862A" : t.suave, x + 18, yy + 100, l - 36);
  }
  y += Math.ceil(p.grupos.length / 2) * (ALTURA_DO_GRUPO + gap) - gap;
  return fechar(t, y + 34);
}
