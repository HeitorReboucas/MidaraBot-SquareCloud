// 🎀 ACESSÓRIOS em imagem (pedido do dono, 27/11/2026): os 3 espaços como vitrine de joalheria. Cada espaço é um cartão
// com a faixa do tier (cor da raridade), a arte grande, o nome, a marca, o bônus do estilo e a barra de sujeira (verde,
// amarela, vermelha; suja = carimbo SUJO e o bônus riscado). Embaixo, os 4 atributos com o bônus que vale agora
// (bolinhas até o máximo) e a linha de onde limpar. Kit em painel-kit.ts.

import { brilho, sakura, tom } from "./banner.ts";
import { escrever, escreverDireita, linhaQueCabe, porIcone } from "./celular-kit.ts";
import { RARIDADE, type RaridadeNaGrade } from "./mochila-imagem.ts";
import { AMARELO, PAD, UTIL, VERDE, VERMELHO, barraSvg, cabecalho, cartao, fechar, larguraDaPilula, novaTela, pilula } from "./painel-kit.ts";

export interface AcessorioNoEspaco {
  emoji: string;
  nome: string;
  /** "Grife", "Luxo"... */
  tier: string;
  raridade: RaridadeNaGrade;
  marca: string;
  estilo: { emoji: string; nome: string };
  /** "+2 Social". */
  bonus: string;
  /** 0 a 100. */
  sujeira: number;
  sujo: boolean;
}
export interface PainelDeAcessorios {
  titulo: string;
  sub: string;
  espacos: readonly (AcessorioNoEspaco | null)[];
  /** Os 4 atributos: o bônus que vale agora (0 a `maximo`). */
  atributos: readonly { emoji: string; nome: string; bonus: number }[];
  maximo: number;
  /** A partir de quanto está sujo (a marca na barra). */
  sujo: number;
  rodape: string;
}

const TOPO = 136;
const ALTURA_ESPACO = 372;
const GAP = 18;

export async function desenharAcessorios(corNumero: number, p: PainelDeAcessorios): Promise<Buffer> {
  const t = novaTela(corNumero);
  const usados = p.espacos.filter(Boolean).length;
  await cabecalho(t, "🎀", p.titulo, p.sub, [{ emoji: "🎀", texto: `${usados}/${p.espacos.length} espaços` }]);

  const l = (UTIL - GAP * (p.espacos.length - 1)) / p.espacos.length;
  for (const [n, a] of p.espacos.entries()) {
    const x = PAD + n * (l + GAP);
    const y = TOPO;
    const cx = x + l / 2;
    // O número do espaço (bolinha no canto).
    const numero = async () => {
      t.svg.push(`<circle cx="${x + 26}" cy="${y + 26}" r="19" fill="${t.escuro}" stroke="#FFFFFF" stroke-width="4"/>`);
      const r = await linhaQueCabe(String(n + 1), 20, 30, "#FFFFFF");
      t.pecas.push({ input: r.input, left: Math.round(x + 26 - r.w / 2), top: Math.round(y + 26 - r.h / 2) });
    };
    if (!a) {
      t.svg.push(`<rect x="${x + 2}" y="${y + 2}" width="${l - 4}" height="${ALTURA_ESPACO - 4}" rx="28" fill="#FFFFFF" opacity="0.55" stroke="${tom(t.cor, -0.1)}" stroke-width="3" stroke-dasharray="11 9"/>`,
        `<circle cx="${cx}" cy="${y + 140}" r="62" fill="${tom(t.cor, 0.8)}"/>`,
        `<path d="M${cx - 24} ${y + 140} H${cx + 24} M${cx} ${y + 116} V${y + 164}" stroke="${t.suave}" stroke-width="9" stroke-linecap="round"/>`,
        sakura(cx + 54, y + 92, 15, 20, tom(t.cor, 0.4), "#FFFFFF", 0.8));
      const v = await linhaQueCabe("Espaço livre", 24, l - 30, t.escuro);
      t.pecas.push({ input: v.input, left: Math.round(cx - v.w / 2), top: y + 226 });
      const d = await linhaQueCabe("equipe pela mochila ou pelo menu", 16, l - 30, t.suave);
      t.pecas.push({ input: d.input, left: Math.round(cx - d.w / 2), top: y + 262 });
      await numero();
      continue;
    }
    const rar = RARIDADE[a.raridade];
    t.svg.push(cartao(t, x, y, l, ALTURA_ESPACO, 28, rar.borda));
    // A faixa do tier, em cima.
    t.svg.push(`<path d="M${x + 2} ${y + 54} V${y + 28} Q${x + 2} ${y + 2} ${x + 28} ${y + 2} H${x + l - 28} Q${x + l - 2} ${y + 2} ${x + l - 2} ${y + 28} V${y + 54} Z" fill="${rar.borda}"/>`);
    const tier = await linhaQueCabe(a.tier.toUpperCase(), 19, l - 100, "#FFFFFF", 2);
    t.pecas.push({ input: tier.input, left: Math.round(cx - tier.w / 2), top: Math.round(y + 28 - tier.h / 2) });
    // A arte num pedestal.
    t.svg.push(`<circle cx="${cx}" cy="${y + 128}" r="64" fill="${rar.fundo}" stroke="${rar.borda}" stroke-width="3" opacity="0.95"/>`,
      `<ellipse cx="${cx}" cy="${y + 186}" rx="54" ry="9" fill="${rar.borda}" opacity="0.25"/>`);
    if (a.raridade === "lendario") t.svg.push(brilho(cx - 70, y + 86, 10, rar.borda), brilho(cx + 72, y + 160, 8, rar.borda), brilho(cx + 60, y + 78, 6, rar.borda));
    if (a.raridade === "raro") t.svg.push(brilho(cx + 66, y + 84, 8, rar.borda, 0.85));
    await porIcone(t, a.emoji, 96, cx - 48, y + 80, a.sujo);
    if (a.sujo) {
      // O selo vai como PEÇA (por cima da arte, que também é peça).
      const selo = Buffer.from(`<svg width="140" height="70" xmlns="http://www.w3.org/2000/svg"><g transform="rotate(-10 70 35)"><rect x="8" y="14" width="124" height="42" rx="10" fill="#FFFFFF" stroke="${VERMELHO}" stroke-width="5"/></g></svg>`);
      t.pecas.push({ input: selo, left: Math.round(cx - 70), top: y + 136 });
      const s = await linhaQueCabe("SUJO", 26, 110, VERMELHO, 3);
      t.pecas.push({ input: s.input, left: Math.round(cx - s.w / 2), top: Math.round(y + 171 - s.h / 2) });
    }
    await numero();
    // Nome e marca.
    const nome = await linhaQueCabe(a.nome, 22, l - 28, t.escuro);
    t.pecas.push({ input: nome.input, left: Math.round(cx - nome.w / 2), top: y + 206 });
    const marca = await linhaQueCabe(a.marca, 16, l - 28, t.suave);
    t.pecas.push({ input: marca.input, left: Math.round(cx - marca.w / 2), top: y + 238 });
    // O bônus do estilo (riscado quando suja).
    const largura = await larguraDaPilula(a.estilo.emoji, a.bonus, 19, 38);
    const bx = cx - largura / 2;
    await pilula(t, a.estilo.emoji, a.bonus, bx, y + 266, { tam: 19, altura: 38, fundo: a.sujo ? "#EFE6EA" : tom(t.cor, 0.8), cor: a.sujo ? "#9C8B95" : t.escuro });
    if (a.sujo) t.svg.push(`<path d="M${bx + 10} ${y + 285} H${bx + largura - 10}" stroke="${VERMELHO}" stroke-width="3.5" stroke-linecap="round"/>`);
    // Sujeira.
    const corBarra = a.sujeira >= p.sujo ? VERMELHO : a.sujeira >= p.sujo * 0.6 ? AMARELO : VERDE;
    await escrever(t, "Sujeira", 15, t.suave, x + 22, y + 318);
    await escreverDireita(t, `${Math.floor(a.sujeira)}/100`, 15, a.sujeira >= p.sujo ? VERMELHO : t.suave, x + l - 22, y + 318);
    const bl = l - 44;
    t.svg.push(barraSvg(x + 22, y + 342, bl, 12, a.sujeira / 100, corBarra, tom(t.cor, 0.84)),
      `<path d="M${x + 22 + bl * (p.sujo / 100)} ${y + 337} V${y + 359}" stroke="${t.escuro}" stroke-width="2.5" opacity="0.5"/>`);
  }

  // Os 4 atributos com o bônus de agora.
  const yb = TOPO + ALTURA_ESPACO + 22;
  const ab = 108;
  t.svg.push(cartao(t, PAD, yb, UTIL, ab, 26));
  await escrever(t, `Bônus agora (até +${p.maximo} por atributo, passa do potencial)`, 17, t.suave, PAD + 24, yb + 14, UTIL - 48);
  const la = (UTIL - 48 - 12 * 3) / 4;
  for (const [n, at] of p.atributos.entries()) {
    const x = PAD + 24 + n * (la + 12);
    const y = yb + 44;
    const ativo = at.bonus > 0;
    t.svg.push(`<rect x="${x}" y="${y}" width="${la}" height="48" rx="24" fill="${ativo ? tom(t.cor, 0.78) : "#F3EEF1"}"/>`);
    await porIcone(t, at.emoji, 30, x + 10, y + 9, !ativo);
    await escrever(t, at.nome, 16, ativo ? t.escuro : "#A898A2", x + 44, y + 14, la - 44 - 82);
    for (let k = 0; k < p.maximo; k++) {
      t.svg.push(`<circle cx="${x + la - 72 + k * 13}" cy="${y + 24}" r="5" fill="${k < at.bonus ? t.cor : "#FFFFFF"}" stroke="${ativo ? t.suave : "#CDBFC7"}" stroke-width="2"/>`);
    }
    await escreverDireita(t, `+${at.bonus}`, 17, ativo ? t.escuro : "#A898A2", x + la - 12, y + 13);
  }

  // Onde limpar.
  const yr = yb + ab + 16;
  await porIcone(t, "🧺", 26, PAD + 8, yr);
  await escrever(t, p.rodape, 16, t.escuro, PAD + 42, yr + 4, UTIL - 50);
  return fechar(t, yr + 50);
}

