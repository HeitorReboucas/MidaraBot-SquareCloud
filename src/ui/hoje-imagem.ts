// 📅 HOJE em imagem (pedido do dono, 27/11/2026), DEITADA como a do /perfil (1200 de largura, ~16:9): à esquerda a AGENDA
// (o que está vencido em pílulas vermelhas no topo, depois cada linha com o ícone), à direita as MISSÕES do dia e da semana
// (barra, contagem, recompensa e o estado: andando, pronta para resgatar, resgatada). O corpo e os atributos NÃO entram:
// já estão no /perfil (pedido do dono). As conquistas viram um chip no cabeçalho.
// 🏅 CONQUISTAS: a visão geral (um cartão por grupo, 4 colunas) e a página de UM grupo com todas as conquistas dele: o
// selo, o nome, COMO ganhar, a Onyra e o progresso (pedido do dono: "só a próxima" confundia). Kit em painel-kit.ts.

import { tom } from "./banner.ts";
import { escrever, escreverDireita, escreverParagrafo, linhaQueCabe, porIcone, type Tela } from "./celular-kit.ts";
import { PAD, UTIL, VERDE, VERMELHO, barraSvg, cabecalho, cartao, fechar, novaTela, pilula, separarEmoji, tituloDaSecao } from "./painel-kit.ts";

const OURO = "#E2A93B";
const OURO_ESCURO = "#B8862A";
const APAGADO = "#A898A2";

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
  dia: readonly MissaoNoPainel[];
  semana: readonly MissaoNoPainel[];
  conquistas: { tem: number; de: number };
}

const ALTURA_DA_MISSAO = 84;

async function missao(t: Tela, m: MissaoNoPainel, x: number, y: number, l: number): Promise<void> {
  const pronta = m.estado === "pronta";
  const feita = m.estado === "resgatada";
  t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="${ALTURA_DA_MISSAO - 10}" rx="20" fill="${pronta ? "#E9F7EE" : feita ? "#F4F1F3" : tom(t.cor, 0.9)}"${pronta ? ` stroke="${VERDE}" stroke-width="3"` : ""}/>`);
  await porIcone(t, feita ? "✅" : pronta ? "🎁" : m.emoji, 40, x + 14, y + 17);
  const tx = x + 66;
  const direita = x + l - 16;
  // Linha 1: o texto com a largura toda. Linha 2: a barra, a contagem e, à direita, a recompensa (ou o estado).
  await escrever(t, m.texto, 20, feita ? APAGADO : t.escuro, tx, y + 9, direita - tx);
  const bl = 170;
  t.svg.push(barraSvg(tx, y + 47, bl, 12, m.meta ? m.feito / m.meta : 0, feita ? "#CDBFC7" : pronta ? VERDE : t.cor, "#FFFFFF"));
  const cont = await escrever(t, `${m.feito}/${m.meta}`, 17, feita ? APAGADO : t.escuro, tx + bl + 12, y + 41);
  await escreverDireita(t, feita ? "resgatada" : pronta ? "pronta para resgatar!" : m.premio, 17, feita ? APAGADO : pronta ? VERDE : t.suave, direita, y + 41, direita - (tx + bl + 12 + cont.w + 18));
}

export async function desenharHoje(corNumero: number, p: PainelDeHoje): Promise<Buffer> {
  const t = novaTela(corNumero);
  const y = (await cabecalho(t, "📅", p.titulo, "o que fazer, o que vence e as suas missões", [
    { emoji: "🏅", texto: `${p.conquistas.tem}/${p.conquistas.de}` }, { emoji: "🕐", texto: p.data },
  ])) + 20;
  const la = 440;
  const lm = UTIL - la - 20;
  const xm = PAD + la + 20;
  const am = 60 + 30 + p.dia.length * ALTURA_DA_MISSAO + 34 + p.semana.length * ALTURA_DA_MISSAO + 6;

  // Agenda (esquerda): cada linha em até 2 linhas de texto. Mede antes: o cartão acompanha o maior dos dois lados.
  const linhas = p.agenda.length ? p.agenda : [p.vazio];
  const itens = [...p.urgentes.map((s) => ({ ...separarEmoji(s), urgente: true })), ...linhas.map((s) => ({ ...separarEmoji(s), urgente: false }))];
  const rascunho: Tela = { ...t, pecas: [], svg: [] };
  const alturas: number[] = [];
  for (const d of itens) alturas.push(Math.max(30, await escreverParagrafo(rascunho, d.resto, 19, "#000000", 0, 0, la - 100, 54)));
  const aa = Math.max(am, 72 + alturas.reduce((s, h, n) => s + h + (itens[n]!.urgente ? 26 : 16), 0));
  t.svg.push(cartao(t, PAD, y, la, aa, 26), cartao(t, xm, y, lm, aa, 26));
  await tituloDaSecao(t, "🗓️", "Agenda", PAD + 22, y + 16);
  let yy = y + 72;
  for (const [n, d] of itens.entries()) {
    const h = alturas[n]!;
    if (d.urgente) t.svg.push(`<rect x="${PAD + 16}" y="${yy - 8}" width="${la - 32}" height="${h + 16}" rx="18" fill="#FCE6EA" stroke="${VERMELHO}" stroke-width="2.5"/>`);
    if (d.emoji) await porIcone(t, d.emoji, 28, PAD + 28, yy);
    await escreverParagrafo(t, d.resto, 19, d.urgente ? VERMELHO : d.emoji === "✅" ? "#8F8089" : t.escuro, PAD + 68, yy + 2, la - 100, 54);
    yy += h + (d.urgente ? 26 : 16);
  }

  // Missões (direita).
  await tituloDaSecao(t, "🎯", "Missões", xm + 22, y + 16);
  let ym = y + 66;
  await escrever(t, "DO DIA", 16, t.suave, xm + 26, ym, 200, 2);
  ym += 30;
  for (const m of p.dia) { await missao(t, m, xm + 18, ym, lm - 36); ym += ALTURA_DA_MISSAO; }
  await escrever(t, "DA SEMANA", 16, t.suave, xm + 26, ym + 4, 200, 2);
  ym += 34;
  for (const m of p.semana) { await missao(t, m, xm + 18, ym, lm - 36); ym += ALTURA_DA_MISSAO; }
  return fechar(t, y + aa + 30);
}

// ---------------- 🏅 Conquistas: a visão geral ----------------

export interface GrupoNoPainel {
  emoji: string;
  nome: string;
  /** Cada conquista do grupo, na ordem: o selo e se já é sua. */
  selos: readonly { emoji: string; tem: boolean }[];
}

const COLUNAS = 4;
const ALTURA_DO_GRUPO = 136;

export async function desenharConquistas(corNumero: number, p: { titulo: string; sub: string; tem: number; de: number; grupos: readonly GrupoNoPainel[] }): Promise<Buffer> {
  const t = novaTela(corNumero);
  const y = (await cabecalho(t, "🏅", p.titulo, p.sub, [{ emoji: "🏅", texto: `${p.tem}/${p.de}` }])) + 20;
  const gap = 16;
  const l = (UTIL - gap * (COLUNAS - 1)) / COLUNAS;
  for (const [n, g] of p.grupos.entries()) {
    const x = PAD + (n % COLUNAS) * (l + gap);
    const yy = y + Math.floor(n / COLUNAS) * (ALTURA_DO_GRUPO + gap);
    const ganhas = g.selos.filter((s) => s.tem).length;
    const completo = ganhas === g.selos.length;
    t.svg.push(cartao(t, x, yy, l, ALTURA_DO_GRUPO, 24, completo ? OURO : undefined));
    await porIcone(t, g.emoji, 34, x + 14, yy + 14);
    const cont = await escreverDireita(t, `${ganhas}/${g.selos.length}`, 19, completo ? OURO_ESCURO : t.suave, x + l - 16, yy + 20);
    await escrever(t, g.nome, 20, t.escuro, x + 56, yy + 19, l - 56 - cont.w - 24);
    t.svg.push(barraSvg(x + 16, yy + 62, l - 32, 10, ganhas / Math.max(1, g.selos.length), completo ? OURO : t.cor, tom(t.cor, 0.86)));
    // Os selos numa linha só: grupo grande (Lutas tem 19) mostra os que cabem e um "+N" no fim, sem amontoar.
    const passo = 34;
    const cabem = Math.max(1, Math.floor((l - 32 + 4) / passo));
    const sobra = g.selos.length > cabem ? g.selos.length - (cabem - 1) : 0;
    const vistos = sobra ? [...g.selos.filter((s) => s.tem), ...g.selos.filter((s) => !s.tem)].slice(0, cabem - 1) : g.selos;
    for (const [k, s] of vistos.entries()) {
      const sx = x + 16 + k * passo;
      t.svg.push(`<circle cx="${sx + 15}" cy="${yy + 104}" r="15" fill="${s.tem ? tom(t.cor, 0.78) : "#F1ECEF"}"${s.tem ? "" : ' stroke="#D9CDD4" stroke-width="2" stroke-dasharray="4 4"'}/>`);
      await porIcone(t, s.emoji, 22, sx + 4, yy + 93, !s.tem);
    }
    if (sobra) {
      const sx = x + 16 + (cabem - 1) * passo;
      t.svg.push(`<circle cx="${sx + 15}" cy="${yy + 104}" r="15" fill="${tom(t.cor, 0.6)}"/>`);
      const mais = await linhaQueCabe(`+${sobra}`, 13, 30, t.escuro);
      t.pecas.push({ input: mais.input, left: Math.round(sx + 15 - mais.w / 2), top: Math.round(yy + 104 - mais.h / 2) });
    }
  }
  return fechar(t, y + Math.ceil(p.grupos.length / COLUNAS) * (ALTURA_DO_GRUPO + gap) - gap + 30);
}

// ---------------- 🏅 Conquistas: um grupo inteiro ----------------

export interface ConquistaNoPainel {
  emoji: string;
  nome: string;
  /** Como ganhar ("100 mensagens de RP", "Compre um apartamento"). */
  como: string;
  onyra: number;
  tem: boolean;
  /** Contagem até a meta (null = marco de momento, sem contagem). */
  progresso: { feito: number; meta: number } | null;
}

const ALTURA_DA_CONQUISTA = 100;

export async function desenharGrupoDeConquistas(corNumero: number, p: { emoji: string; nome: string; sub: string; conquistas: readonly ConquistaNoPainel[] }): Promise<Buffer> {
  const t = novaTela(corNumero);
  const ganhas = p.conquistas.filter((c) => c.tem).length;
  const y = (await cabecalho(t, p.emoji, p.nome, p.sub, [{ emoji: "🏅", texto: `${ganhas}/${p.conquistas.length}` }])) + 20;
  const colunas = p.conquistas.length > 5 ? 2 : 1;
  const porColuna = Math.ceil(p.conquistas.length / colunas);
  const gap = 18;
  const l = (UTIL - gap * (colunas - 1)) / colunas;
  for (const [n, c] of p.conquistas.entries()) {
    const x = PAD + Math.floor(n / porColuna) * (l + gap);
    const yy = y + (n % porColuna) * (ALTURA_DA_CONQUISTA + 12);
    t.svg.push(cartao(t, x, yy, l, ALTURA_DA_CONQUISTA, 24, c.tem ? OURO : undefined));
    // O selo.
    t.svg.push(`<circle cx="${x + 54}" cy="${yy + 50}" r="34" fill="${c.tem ? "#FFF3D6" : "#F1ECEF"}" stroke="${c.tem ? OURO : "#D9CDD4"}" stroke-width="3"${c.tem ? "" : ' stroke-dasharray="6 5"'}/>`);
    await porIcone(t, c.emoji, 44, x + 32, yy + 28, !c.tem);
    const tx = x + 104;
    const direita = x + l - 18;
    // A Onyra (pílula à direita) e o nome.
    const onyra = `${c.onyra} Onyra`;
    const lo = await linhaQueCabe(onyra, 17, 200, "#000000");
    const po = lo.w + 28 + 31;
    await pilula(t, "💎", onyra, direita - po, yy + 12, { tam: 17, altura: 34, fundo: c.tem ? "#FFF3D6" : tom(t.cor, 0.86), cor: c.tem ? OURO_ESCURO : t.escuro });
    await escrever(t, c.nome, 21, t.escuro, tx, yy + 14, direita - po - tx - 12);
    // Como ganhar e o progresso.
    await escrever(t, c.como, 18, t.suave, tx, yy + 46, direita - tx);
    if (c.tem) {
      await escrever(t, "Conquistada!", 16, OURO_ESCURO, tx, yy + 72, 200);
    } else if (c.progresso) {
      const f = c.progresso.meta ? Math.min(1, c.progresso.feito / c.progresso.meta) : 0;
      const bl = Math.min(260, direita - tx - 140);
      t.svg.push(barraSvg(tx, yy + 78, bl, 10, f, t.cor, tom(t.cor, 0.86)));
      await escrever(t, `${c.progresso.feito.toLocaleString("pt-BR")}/${c.progresso.meta.toLocaleString("pt-BR")}`, 16, t.escuro, tx + bl + 12, yy + 72, 160);
    } else {
      await escrever(t, "liga sozinha quando acontecer", 16, APAGADO, tx, yy + 72, direita - tx);
    }
  }
  return fechar(t, y + porColuna * (ALTURA_DA_CONQUISTA + 12) - 12 + 30);
}
