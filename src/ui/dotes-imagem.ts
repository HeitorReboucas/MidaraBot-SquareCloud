// 🧩 DOTES em imagem (plano de 28/11/2026). Deitadas, 1200 de largura, no kit de painel-kit.ts; os dados chegam prontos de
// src/sistemas/dotes-telas.ts (este arquivo não lê sistema). Uma cor pastel por categoria (regra das telas novas).
//   - desenharDotes: os 6 espaços (equipados, livres e os travados com o que falta), a barra de PD e a coleção inteira em
//     grade (uma fileira por categoria, os que você tem coloridos).
//   - desenharCartoesDeDotes: cartões com o efeito de cada Dote (uma Escolha, os 5 do nascimento, uma categoria).

import { tom } from "./banner.ts";
import { escrever, escreverParagrafo, linhaQueCabe, porIcone, type Tela } from "./celular-kit.ts";
import { PAD, UTIL, barraSvg, cabecalho, cartao, fechar, novaTela } from "./painel-kit.ts";

export const CORES_DAS_CATEGORIAS: Readonly<Record<string, string>> = {
  inteligencia: "#5E9EE0", fisicos: "#E8915F", sociais: "#E07AA6", profissionais: "#6FA86A",
  combate: "#D4655F", sorte: "#D9A62B", afinidades: "#8E72DB",
};
const corDa = (cat: string) => CORES_DAS_CATEGORIAS[cat] ?? "#9A8FB0";

export interface DoteNaTela { emoji: string; nome: string; categoria: string; custo: number }
export interface EspacoNaTela {
  dote: (DoteNaTela & { sintonia?: string | null; escolha?: string | null }) | null;
  /** Espaço ainda travado: o que falta ("nível 20"). */
  trava?: string | null;
}
export interface TelaDosDotes {
  nome: string;
  pd: { usados: number; total: number };
  espacos: readonly EspacoNaTela[];
  categorias: readonly { chave: string; nome: string; emoji: string; dotes: readonly (DoteNaTela & { tem: boolean; equipado: boolean; novo: boolean })[] }[];
  colecao: { tem: number; de: number };
  escolhas: number;
  essencia: number;
}

const custoEmTexto = (c: number) => (c > 0 ? `${c} PD` : c === 0 ? "0 PD" : `+${-c} PD`);

async function espaco(t: Tela, e: EspacoNaTela, x: number, y: number, l: number, a: number): Promise<void> {
  if (e.dote) {
    const c = corDa(e.dote.categoria);
    t.svg.push(`<rect x="${x}" y="${y + 4}" width="${l}" height="${a}" rx="22" fill="${t.escuro}" opacity="0.1"/>`,
      `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="22" fill="#FFFFFF" stroke="${c}" stroke-width="4"/>`,
      `<rect x="${x + 4}" y="${y + 4}" width="${l - 8}" height="${a * 0.46}" rx="18" fill="${tom(c, 0.82)}"/>`);
    await porIcone(t, e.dote.emoji, 62, x + l / 2 - 31, y + 14);
    const n = await linhaQueCabe(e.dote.nome, 18, l - 20, t.escuro);
    t.pecas.push({ input: n.input, left: Math.round(x + l / 2 - n.w / 2), top: Math.round(y + a * 0.52) });
    const sub = await linhaQueCabe(`${custoEmTexto(e.dote.custo)}${e.dote.escolha ? ` ・ ${e.dote.escolha}` : ""}`, 14, l - 20, tom(c, -0.35));
    t.pecas.push({ input: sub.input, left: Math.round(x + l / 2 - sub.w / 2), top: Math.round(y + a * 0.52 + 28) });
    if (e.dote.sintonia) {
      const s = await linhaQueCabe(`⏳ ${e.dote.sintonia}`, 13, l - 24, "#FFFFFF");
      t.svg.push(`<rect x="${x + l / 2 - s.w / 2 - 10}" y="${y + a - 34}" width="${s.w + 20}" height="${s.h + 8}" rx="${(s.h + 8) / 2}" fill="${tom(c, -0.15)}"/>`);
      t.pecas.push({ input: s.input, left: Math.round(x + l / 2 - s.w / 2), top: Math.round(y + a - 30) });
    }
    return;
  }
  t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="22" fill="${e.trava ? "#F1EEF4" : "#FFFFFF"}" opacity="0.92" stroke="${tom(t.cor, e.trava ? 0.55 : 0.3)}" stroke-width="3" stroke-dasharray="8 7"/>`);
  await porIcone(t, e.trava ? "🔒" : "✨", 44, x + l / 2 - 22, y + a * 0.22, !!e.trava);
  const s = await linhaQueCabe(e.trava ?? "livre", 16, l - 20, t.suave);
  t.pecas.push({ input: s.input, left: Math.round(x + l / 2 - s.w / 2), top: Math.round(y + a * 0.62) });
}

export async function desenharDotes(corNumero: number, d: TelaDosDotes): Promise<Buffer> {
  const t = novaTela(corNumero);
  const y0 = await cabecalho(t, "🧩", "Dotes", `${d.nome} ・ coleção ${d.colecao.tem}/${d.colecao.de}`, [
    { emoji: "🔷", texto: `${d.pd.usados}/${d.pd.total} PD` },
    ...(d.escolhas ? [{ emoji: "🎁", texto: `${d.escolhas} Escolha${d.escolhas === 1 ? "" : "s"}` }] : []),
    ...(d.essencia ? [{ emoji: "💧", texto: `${d.essencia} Essência` }] : []),
  ]);
  // Os 6 espaços.
  const l = Math.floor((UTIL - 5 * 14) / 6);
  const a = 176;
  for (let n = 0; n < 6; n++) await espaco(t, d.espacos[n] ?? { dote: null, trava: "—" }, PAD + n * (l + 14), y0 + 18, l, a);
  const by = y0 + 18 + a + 16;
  t.svg.push(barraSvg(PAD, by, UTIL, 14, d.pd.total ? d.pd.usados / d.pd.total : 0, t.cor, tom(t.cor, 0.84)));
  // A coleção: uma fileira por categoria.
  let y = by + 30;
  t.svg.push(cartao(t, PAD, y, UTIL, 7 * 64 + 26, 26));
  y += 14;
  for (const c of d.categorias) {
    const cor = corDa(c.chave);
    await porIcone(t, c.emoji, 30, PAD + 18, y + 12);
    await escrever(t, c.nome.split(" ")[0]!, 16, tom(cor, -0.35), PAD + 56, y + 18, 150);
    const lado = 48;
    const passo = (UTIL - 230) / 10;
    for (let n = 0; n < c.dotes.length; n++) {
      const x = PAD + 210 + n * passo;
      const dt = c.dotes[n]!;
      t.svg.push(`<rect x="${x}" y="${y + 4}" width="${passo - 8}" height="56" rx="14" fill="${dt.tem ? tom(cor, 0.82) : "#F2EFF5"}" ${dt.equipado ? `stroke="${cor}" stroke-width="3"` : ""}/>`);
      await porIcone(t, dt.emoji, lado - 10, x + (passo - 8) / 2 - (lado - 10) / 2, y + 8, !dt.tem);
      if (dt.novo) t.svg.push(`<circle cx="${x + passo - 16}" cy="${y + 12}" r="6" fill="#E0475B" stroke="#FFFFFF" stroke-width="2"/>`);
    }
    y += 64;
  }
  await escreverParagrafo(t, "Contorno = equipado ・ ponto vermelho = novo ・ cinza = ainda não tem (escolhas de nível e marco, caixas, feitos)", 15, t.suave, PAD + 20, y + 16, UTIL - 40, 40);
  return fechar(t, y + 64);
}

export interface CartaoDeDote extends DoteNaTela {
  texto: string;
  /** "✅ equipado", "🔒 feito: 12/30", "❌ falta 1 PD"... */
  estado?: string | null;
  apagado?: boolean;
  /** Número no canto (para escolher no menu). */
  numero?: string;
}

export async function desenharCartoesDeDotes(corNumero: number, titulo: string, sub: string, cartoes: readonly CartaoDeDote[], emoji = "🧩"): Promise<Buffer> {
  const t = novaTela(corNumero);
  const y0 = await cabecalho(t, emoji, titulo, sub);
  const porLinha = cartoes.length <= 3 ? 3 : cartoes.length <= 6 ? 3 : 5;
  const l = Math.floor((UTIL - (porLinha - 1) * 16) / porLinha);
  const a = cartoes.length <= 3 ? 300 : 238;
  for (let n = 0; n < cartoes.length; n++) {
    const c = cartoes[n]!;
    const x = PAD + (n % porLinha) * (l + 16);
    const y = y0 + 18 + Math.floor(n / porLinha) * (a + 16);
    const cor = c.apagado ? "#B9B1C4" : corDa(c.categoria);
    t.svg.push(`<rect x="${x}" y="${y + 4}" width="${l}" height="${a}" rx="24" fill="${t.escuro}" opacity="0.1"/>`,
      `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="24" fill="#FFFFFF" stroke="${cor}" stroke-width="4"/>`,
      `<rect x="${x + 4}" y="${y + 4}" width="${l - 8}" height="72" rx="20" fill="${tom(cor, 0.84)}"/>`);
    await porIcone(t, c.emoji, 56, x + 16, y + 12, !!c.apagado);
    await escrever(t, c.nome, 21, t.escuro, x + 82, y + 14, l - (c.numero ? 136 : 100));
    await escrever(t, `${custoEmTexto(c.custo)}`, 15, tom(cor, -0.4), x + 82, y + 44, l - 100);
    if (c.numero) {
      const nr = await linhaQueCabe(c.numero, 16, 40, "#FFFFFF");
      t.svg.push(`<circle cx="${x + l - 22}" cy="${y + 22}" r="15" fill="${tom(cor, -0.2)}"/>`);
      t.pecas.push({ input: nr.input, left: Math.round(x + l - 22 - nr.w / 2), top: Math.round(y + 22 - nr.h / 2) });
    }
    await escreverParagrafo(t, c.texto, 16, c.apagado ? "#9A92A6" : t.escuro, x + 18, y + 88, l - 36, a - 88 - (c.estado ? 38 : 14));
    if (c.estado) await escrever(t, c.estado, 15, t.suave, x + 18, y + a - 32, l - 36);
  }
  const linhas = Math.ceil(cartoes.length / porLinha);
  return fechar(t, y0 + 18 + linhas * (a + 16) + 24);
}

