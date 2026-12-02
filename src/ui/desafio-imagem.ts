// ⚔️ O CARTAZ DO DESAFIO (pedido do dono, 02/12/2026: telas do combate melhores). Deitado, 1200 (kit de painel-kit.ts).
// Dois formatos (02/12/2026: "ter times limitados não é a melhor das ideias, tipo se quiserem fazer um todos vs todos"):
//  - TIMES: um painel por time (a hachimaki da cor em cima), os retratos de quem entrou e o VS entre os painéis; enquanto cabe
//    gente, um painel tracejado "novo time" chama quem quer abrir outra cor.
//  - TODOS CONTRA TODOS: um cartão por pessoa, cada uma na sua cor, e os lugares livres tracejados até o máximo.
// Embaixo, a faixa escura do "até a morte" (quem já disse sim). Recebe tudo pronto de luta-discord.ts.

import { brilho, tom } from "./banner.ts";
import { linhaQueCabe, porIcone, recorte, type Tela } from "./celular-kit.ts";
import { PAD, UTIL, cabecalho, cartao, fechar, novaTela } from "./painel-kit.ts";

export interface LutadorNoCartaz { nome: string; foto: string | null; nivel: number; sim?: boolean }
export interface Cartaz {
  lugar: { emoji: string; nome: string };
  cidade: string;
  modo: string;
  /** Ao vivo ou assíncrona (o ícone do chip). */
  assincrona: boolean;
  formato: "times" | "todos";
  /** Times: os 4 times (vazio = ainda sem ninguém). Todos: um lado por pessoa. */
  lados: readonly (readonly LutadorNoCartaz[])[];
  /** Por time (times) e na luta toda. */
  maximo: number;
  maximoNaLuta: number;
  morte: boolean;
}

/** A cor de cada lado: os 4 times e, no todos contra todos, mais 4 para chegar a 8. */
export const CORES_DOS_LADOS = ["#E8737F", "#5E92D6", "#5FC79A", "#F2CF4A", "#A98BE0", "#F4A26B", "#4FB8C4", "#E58FB5"] as const;
/** Os times (nome, cor e a hachimaki do lote 67). */
export const TIMES = [
  { nome: "Vermelho", icone: "rp:luta_time_vermelho" },
  { nome: "Azul", icone: "rp:luta_time_azul" },
  { nome: "Verde", icone: "rp:luta_time_verde" },
  { nome: "Amarelo", icone: "rp:luta_time_amarelo" },
] as const;

/** Um retrato redondo com a borda da cor, o primeiro nome e o nível (ou o sim do até a morte). */
async function retrato(t: Tela, p: LutadorNoCartaz, cor: string, cx: number, cy: number, r: number, largura: number, morte: boolean): Promise<void> {
  t.svg.push(`<circle cx="${cx}" cy="${cy}" r="${r + 7}" fill="#FFFFFF"/><circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="${cor}"/>`);
  t.pecas.push({ input: await recorte(p.foto, "👤", cor, r * 2, r * 2, r), left: Math.round(cx - r), top: Math.round(cy - r) });
  const nm = await linhaQueCabe(p.nome.split(" ")[0]!, r > 60 ? 22 : 18, largura - 8, tom(cor, -0.55));
  t.pecas.push({ input: nm.input, left: Math.round(cx - nm.w / 2), top: Math.round(cy + r + 12) });
  const nv = await linhaQueCabe(`nível ${p.nivel}${morte ? (p.sim ? " ・ disse sim" : " ・ falta o sim") : ""}`, 14, largura - 6, tom(cor, -0.35));
  t.pecas.push({ input: nv.input, left: Math.round(cx - nv.w / 2), top: Math.round(cy + r + 38) });
}

/** O VS redondo (escuro no até a morte). */
async function vs(t: Tela, cx: number, cy: number, r: number, morte: boolean): Promise<void> {
  t.svg.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${morte ? "#3B2B33" : t.escuro}" stroke="#FFFFFF" stroke-width="5"/>`,
    brilho(cx + r * 0.85, cy - r, r * 0.18, "#FFFFFF"));
  const v = await linhaQueCabe("VS", Math.round(r * 0.75), r * 2, "#FFFFFF", 2);
  t.pecas.push({ input: v.input, left: Math.round(cx - v.w / 2), top: Math.round(cy - v.h / 2) });
}

/** Painel tracejado de lugar livre (o "novo time" ou a vaga do todos contra todos). */
async function vaga(t: Tela, x: number, y: number, l: number, a: number, frase: string, sub?: string): Promise<void> {
  t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="26" fill="#FFFFFF" opacity="0.45" stroke="${t.suave}" stroke-width="3" stroke-dasharray="12 10"/>`);
  const f = await linhaQueCabe(frase, 19, l - 24, t.suave);
  const meio = y + a / 2 - (sub ? 14 : 0);
  t.pecas.push({ input: f.input, left: Math.round(x + l / 2 - f.w / 2), top: Math.round(meio - f.h / 2) });
  if (sub) {
    const g = await linhaQueCabe(sub, 14, l - 24, t.suave);
    t.pecas.push({ input: g.input, left: Math.round(x + l / 2 - g.w / 2), top: Math.round(meio + 16) });
  }
}

export async function desenharDesafio(corNumero: number, c: Cartaz): Promise<Buffer> {
  const t = novaTela(corNumero);
  const total = c.lados.reduce((s, x) => s + x.length, 0);
  let y = (await cabecalho(t, "⚔️", c.formato === "todos" ? "Todos contra todos!" : "Desafio!", `${c.lugar.nome}, ${c.cidade}`, [
    { emoji: c.assincrona ? "rp:luta_assincrono" : "rp:luta_ao_vivo", texto: c.modo },
    { emoji: null, texto: `${total}/${c.maximoNaLuta}` },
  ])) + 18;
  const A = 330;

  if (c.formato === "times") {
    // Os times que têm gente e, se ainda cabe um time e gente, o tracejado do "novo time".
    const usados = c.lados.map((g, i) => ({ g, i })).filter((x) => x.g.length);
    const novo = usados.length < c.lados.length && total < c.maximoNaLuta;
    const n = usados.length + (novo ? 1 : 0);
    const gap = 64;
    const l = (UTIL - gap * (n - 1)) / n;
    for (const [k, { g, i }] of usados.entries()) {
      const cor = CORES_DOS_LADOS[i]!;
      const x = PAD + k * (l + gap);
      t.svg.push(cartao(t, x, y, l, A, 28, cor), `<rect x="${x + 2}" y="${y + 2}" width="${l - 4}" height="${A - 4}" rx="26" fill="${tom(cor, 0.86)}" opacity="0.7"/>`);
      // A hachimaki e o nome do time.
      await porIcone(t, TIMES[i]!.icone, 46, x + 14, y + 10);
      const nt = await linhaQueCabe(`Time ${TIMES[i]!.nome}`, 20, l - 80, tom(cor, -0.5));
      t.pecas.push({ input: nt.input, left: Math.round(x + 66), top: Math.round(y + 33 - nt.h / 2) });
      // Retratos: 1 ou 2 numa linha; 3 ou 4 em duas.
      const porLinha = g.length <= 2 ? g.length : 2;
      const linhas = Math.ceil(g.length / porLinha);
      const r = Math.min(linhas > 1 ? 38 : 70, (l - 20) / porLinha / 2 - 12);
      const passo = (l - 20) / porLinha;
      const alturaDaPessoa = r * 2 + 62;
      const topo = y + 64 + (A - 64 - 36 - alturaDaPessoa * linhas) / 2;
      for (const [k2, p] of g.entries()) {
        const col = k2 % porLinha, lin = Math.floor(k2 / porLinha);
        await retrato(t, p, cor, x + 10 + passo * (col + 0.5), topo + r + 4 + lin * alturaDaPessoa, r, passo, c.morte);
      }
      const livres = c.maximo - g.length;
      const lv = await linhaQueCabe(livres ? `${g.length}/${c.maximo} ・ ${livres} ${livres === 1 ? "lugar" : "lugares"}` : "time cheio", 15, l - 40, tom(cor, -0.4));
      t.pecas.push({ input: lv.input, left: Math.round(x + l / 2 - lv.w / 2), top: y + A - 30 });
      if (k > 0) await vs(t, x - gap / 2, y + A / 2, n > 3 ? 30 : 40, c.morte);
    }
    if (novo) {
      const x = PAD + usados.length * (l + gap);
      await vaga(t, x, y, l, A, "+ novo time", "entre por uma cor livre");
      await vs(t, x - gap / 2, y + A / 2, n > 3 ? 30 : 40, c.morte);
    }
  } else {
    // Um cartão por pessoa (até 8: 4 por linha) e as vagas tracejadas até o máximo.
    // Todas as vagas da luta (as livres tracejadas): dá para ver de cara quanto cabe.
    const vagas = Math.max(total, c.maximoNaLuta);
    const porLinha = vagas <= 4 ? vagas : 4;
    const linhas = Math.ceil(vagas / porLinha);
    const gap = 18;
    const l = (UTIL - gap * (porLinha - 1)) / porLinha;
    const a = linhas > 1 ? 210 : A;
    const pessoas = c.lados.flatMap((g, i) => g.map((p) => ({ p, i })));
    for (let k = 0; k < vagas; k++) {
      const x = PAD + (k % porLinha) * (l + gap);
      const yy = y + Math.floor(k / porLinha) * (a + gap);
      const quem = pessoas[k];
      if (!quem) { await vaga(t, x, yy, l, a, "lugar livre"); continue; }
      const cor = CORES_DOS_LADOS[quem.i % CORES_DOS_LADOS.length]!;
      t.svg.push(cartao(t, x, yy, l, a, 26, cor), `<rect x="${x + 2}" y="${yy + 2}" width="${l - 4}" height="${a - 4}" rx="24" fill="${tom(cor, 0.86)}" opacity="0.7"/>`);
      const r = linhas > 1 ? 50 : 76;
      await retrato(t, quem.p, cor, x + l / 2, yy + (a - 52) / 2, r, l, c.morte);
    }
    y += (linhas - 1) * (a + gap) + (a - A);
  }
  y += A + 16;
  if (c.morte) {
    t.svg.push(`<rect x="${PAD}" y="${y}" width="${UTIL}" height="62" rx="31" fill="#3B2B33"/>`);
    const m = await linhaQueCabe("ATÉ A MORTE  ・  quem cair vira lembrança na árvore da família", 21, UTIL - 120, "#FFFFFF", 1);
    const mx = Math.round(PAD + UTIL / 2 - (m.w + 48) / 2);
    await porIcone(t, "rp:luta_ate_a_morte", 38, mx, y + 12);
    t.pecas.push({ input: m.input, left: mx + 48, top: Math.round(y + 31 - m.h / 2) });
    y += 62 + 16;
  }
  return fechar(t, y + 12);
}
