// ⚔️ As telas da LUTA em imagem (pedido do dono, 02/12/2026: "as interfaces do combate ficaram abaixo do esperado"; ícones dos
// lotes 67 e 68). Kit de painel-kit.ts, 1200 de largura. Recebe tudo pronto de luta-discord.ts (não lê sistema).
//  - `cartoesDaLuta`: embaixo do mapa da arena, um cartão por lutador: retrato no aro da cor, a hachimaki do time, vida e mana em
//    barras, os PA de quem joga, a postura, os selos das condições e o estado (caiu, rendeu, já agiu).
//  - `desenharFimDaLuta`: o resultado: quem venceu (ou o empate) com os retratos num pódio, o motivo, cada lutador com a vida
//    final e o que aconteceu com ele, as conquistas ganhas ali e, no até a morte, a faixa de luto.

import { brilho, tom } from "./banner.ts";
import { escrever, escreverDireita, linhaQueCabe, porIcone, recorte, type Tela } from "./celular-kit.ts";
import { PAD, UTIL, barraSvg, cabecalho, cartao, fechar, novaTela, pilula } from "./painel-kit.ts";

export interface LutadorNaArena {
  nome: string;
  foto: string | null;
  /** Cor do aro (time ou a pessoal). */
  cor: string;
  /** Ícone do time (a hachimaki), ou null (1 contra 1, todos contra todos). */
  time: string | null;
  vida: number;
  vidaMax: number;
  mana: number;
  manaMax: number;
  pa: number;
  paMax: number;
  /** É a vez dele (ao vivo) ou ainda falta agir (assíncrono). */
  vez: boolean;
  /** Assíncrono: já agiu nesta rodada. */
  agiu?: boolean;
  fora?: "caiu" | "rendeu" | "prazo";
  postura: { emoji: string; nome: string };
  defendendo?: boolean;
  /** Ícones das condições de agora (rp:cond_..., rp:elem_... da marca). */
  selos: readonly string[];
}

const COR_DA_VIDA = (f: number) => (f > 0.5 ? "#4CAF6A" : f > 0.25 ? "#E3A23B" : "#D9485F");
const MANA = "#8E7BE0";

/** Uma barra com o ícone à esquerda e o número à direita. */
async function barraComNumero(t: Tela, icone: string, x: number, y: number, l: number, fracao: number, cor: string, numero: string): Promise<void> {
  await porIcone(t, icone, 26, x, y - 5);
  const nl = 64;
  t.svg.push(barraSvg(x + 32, y + 2, l - 32 - nl - 6, 13, fracao, cor, tom(cor, 0.78)));
  await escreverDireita(t, numero, 15, t.escuro, x + l, y - 1, nl);
}

/** Os cartões dos lutadores embaixo do mapa. Devolve o y depois deles. */
export async function cartoesDaLuta(t: Tela, y: number, lutadores: readonly LutadorNaArena[]): Promise<number> {
  const porLinha = lutadores.length <= 2 ? 2 : lutadores.length === 3 ? 3 : 4;
  const gap = 14;
  const l = (UTIL - gap * (porLinha - 1)) / porLinha;
  const a = 188;
  for (const [k, x] of lutadores.entries()) {
    const cx = PAD + (k % porLinha) * (l + gap);
    const cy = y + Math.floor(k / porLinha) * (a + gap);
    const fora = !!x.fora;
    // O cartão: borda grossa na cor de quem joga agora; apagado quando saiu.
    t.svg.push(cartao(t, cx, cy, l, a, 24, x.vez ? "#F2B33D" : tom(x.cor, 0.35)));
    t.svg.push(`<rect x="${cx + 2}" y="${cy + 2}" width="${l - 4}" height="${a - 4}" rx="22" fill="${tom(x.cor, 0.88)}" opacity="${fora ? 0.25 : 0.65}"/>`);
    if (x.vez) t.svg.push(brilho(cx + l - 14, cy + 10, 9, "#F2B33D"));
    // Retrato.
    const r = 34;
    const rx = cx + 14 + r, ry = cy + 16 + r;
    t.svg.push(`<circle cx="${rx}" cy="${ry}" r="${r + 5}" fill="#FFFFFF"/><circle cx="${rx}" cy="${ry}" r="${r + 3}" fill="${x.cor}"/>`);
    t.pecas.push({ input: await recorte(x.foto, "👤", x.cor, r * 2, r * 2, r), left: Math.round(rx - r), top: Math.round(ry - r) });
    if (fora) t.svg.push(`<circle cx="${rx}" cy="${ry}" r="${r}" fill="#3B2B33" opacity="0.45"/>`);
    if (x.time) await porIcone(t, x.time, 34, rx - 17, ry + r - 10);
    // Nome e estado.
    const tx = cx + 14 + r * 2 + 14;
    const max = cx + l - tx - 12;
    await escrever(t, x.nome.split(" ")[0]!, 21, tom(x.cor, -0.6), tx, cy + 12, max);
    const estado = x.fora === "caiu" ? "rp:cond_atordoado caiu" : x.fora ? "rp:luta_render saiu da luta" : x.vez ? (x.agiu === false ? "falta agir" : "jogando agora") : x.agiu ? "✅ já agiu" : `${x.postura.emoji} ${x.postura.nome}`;
    const partes = estado.split(" ");
    const ic = partes[0]!.startsWith("rp:") || /\p{Extended_Pictographic}/u.test(partes[0]!) ? partes.shift()! : null;
    if (ic) await porIcone(t, ic, 20, tx, cy + 44);
    await escrever(t, partes.join(" "), 15, t.suave, tx + (ic ? 24 : 0), cy + 45, max - 24);
    // PA de quem joga (bolinhas).
    if (x.vez && !fora) {
      const px = tx, py = cy + 72;
      await porIcone(t, "rp:luta_pa", 22, px, py - 4);
      for (let i = 0; i < x.paMax; i++) t.svg.push(`<circle cx="${px + 34 + i * 18}" cy="${py + 7}" r="7" fill="${i < x.pa ? "#F2B33D" : "#FFFFFF"}" stroke="${tom("#F2B33D", -0.3)}" stroke-width="2"/>`);
    }
    // Vida e mana.
    const bx = cx + 14, bl = l - 28;
    await barraComNumero(t, "❤️", bx, cy + 104, bl, x.vida / x.vidaMax, COR_DA_VIDA(x.vida / x.vidaMax), `${Math.ceil(x.vida)}/${x.vidaMax}`);
    await barraComNumero(t, "rp:luta_mana", bx, cy + 132, bl, x.manaMax ? x.mana / x.manaMax : 0, MANA, `${x.mana}/${x.manaMax}`);
    // Selos das condições (e o 🛡️ do defender).
    const selos = [...(x.defendendo ? ["🛡️"] : []), ...x.selos];
    const cabe = Math.floor((bl + 4) / 30);
    for (const [n, s] of selos.slice(0, cabe).entries()) await porIcone(t, s, 26, bx + n * 30, cy + 154);
    if (!selos.length) await escrever(t, "sem condições", 13, t.suave, bx, cy + 160, bl);
  }
  const linhas = Math.ceil(lutadores.length / porLinha);
  return y + linhas * a + (linhas - 1) * gap;
}

// ---------------- O fim da luta ----------------

export interface LutadorNoFim {
  nome: string;
  foto: string | null;
  cor: string;
  time: string | null;
  vida: number;
  vidaMax: number;
  venceu: boolean;
  /** O que aconteceu: "caiu", "rendeu", "prazo", "morreu" ou null (de pé). */
  fim: "caiu" | "rendeu" | "prazo" | "morreu" | null;
  /** Conquistas ganhas nesta luta (nome e ícone). */
  conquistas: readonly { emoji: string; nome: string }[];
}
export interface FimNaTela {
  lugar: { emoji: string; nome: string };
  cidade: string;
  /** "nocaute", "rendição"... */
  motivo: { emoji: string; texto: string };
  rodadas: number;
  /** Nome do lado vencedor ("Time Azul", "Akemi") ou null (empate). */
  vencedor: string | null;
  morte: boolean;
  lutadores: readonly LutadorNoFim[];
}

const FRASE_DO_FIM: Record<NonNullable<LutadorNoFim["fim"]>, { emoji: string; texto: string }> = {
  caiu: { emoji: "rp:cond_atordoado", texto: "nocaute" },
  rendeu: { emoji: "rp:luta_render", texto: "se rendeu" },
  prazo: { emoji: "⌛", texto: "perdeu a vez 2×" },
  morreu: { emoji: "rp:luta_ate_a_morte", texto: "morreu" },
};

export async function desenharFimDaLuta(corNumero: number, f: FimNaTela): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, "🏁", "Fim da luta", `${f.lugar.nome}, ${f.cidade} ・ ${f.rodadas} rodada${f.rodadas === 1 ? "" : "s"}`,
    [{ emoji: f.motivo.emoji, texto: f.motivo.texto }])) + 18;

  // A faixa do resultado com os vencedores no pódio.
  const vencedores = f.lutadores.filter((x) => x.venceu);
  const A = 250;
  const dourado = "#F2B33D";
  t.svg.push(cartao(t, PAD, y, UTIL, A, 30, f.vencedor ? dourado : t.suave),
    `<rect x="${PAD + 3}" y="${y + 3}" width="${UTIL - 6}" height="${A - 6}" rx="27" fill="${tom(f.vencedor ? dourado : t.cor, 0.85)}" opacity="0.8"/>`);
  if (f.vencedor) {
    await porIcone(t, "🏆", 92, PAD + 34, y + 36);
    await escrever(t, vencedores.length > 1 ? "VENCERAM" : "VENCEU", 22, tom(dourado, -0.5), PAD + 150, y + 44, 360, 3);
    await escrever(t, f.vencedor, 40, tom(dourado, -0.62), PAD + 150, y + 74, 420);
    if (vencedores.length > 1) await escrever(t, vencedores.map((x) => x.nome.split(" ")[0]).join(" e "), 20, tom(dourado, -0.4), PAD + 150, y + 128, 420);
    // Pódio: os retratos dos vencedores, o do meio mais alto.
    const n = vencedores.length;
    const r = n <= 2 ? 66 : n === 3 ? 54 : 44;
    const larg = Math.min(UTIL - 620, n * (r * 2 + 30));
    const x0 = PAD + UTIL - 40 - larg;
    for (const [k, v] of vencedores.entries()) {
      const cx = x0 + (k + 0.5) * (larg / n);
      const alto = n > 1 && k === Math.floor((n - 1) / 2) ? 14 : 0;
      const cy = y + A / 2 - alto - 8;
      // O retrato num aro dourado com os raios de luz atrás.
      t.svg.push(`<circle cx="${cx}" cy="${cy}" r="${r + 22}" fill="${tom(dourado, 0.55)}" opacity="0.6"/>`,
        `<circle cx="${cx}" cy="${cy}" r="${r + 9}" fill="${dourado}"/><circle cx="${cx}" cy="${cy}" r="${r + 5}" fill="#FFFFFF"/><circle cx="${cx}" cy="${cy}" r="${r + 3}" fill="${v.cor}"/>`,
        brilho(cx + r + 10, cy - r, 9, "#FFFFFF"));
      t.pecas.push({ input: await recorte(v.foto, "👤", v.cor, r * 2, r * 2, r), left: Math.round(cx - r), top: Math.round(cy - r) });
      if (v.time) await porIcone(t, v.time, 34, cx - 17, cy + r - 14);
    }
    t.svg.push(brilho(PAD + 128, y + 30, 12, "#FFFFFF"), brilho(PAD + UTIL - 30, y + 22, 9, "#FFFFFF"), brilho(PAD + 60, y + A - 30, 8, "#FFFFFF"));
  } else {
    await porIcone(t, "🤝", 92, PAD + 34, y + 36);
    await escrever(t, "EMPATE", 40, t.escuro, PAD + 150, y + 70, 600, 3);
    await escrever(t, "Ninguém ficou na frente: a luta acabou igual.", 20, t.suave, PAD + 150, y + 128, 700);
  }
  y += A + 18;

  // Cada lutador: retrato, o que aconteceu, a vida final e as conquistas.
  const porLinha = f.lutadores.length <= 2 ? 2 : f.lutadores.length <= 6 ? 3 : 4;
  const gap = 14;
  const l = (UTIL - gap * (porLinha - 1)) / porLinha;
  const a = 150;
  for (const [k, x] of f.lutadores.entries()) {
    const cx = PAD + (k % porLinha) * (l + gap);
    const cy = y + Math.floor(k / porLinha) * (a + gap);
    const morto = x.fim === "morreu";
    t.svg.push(cartao(t, cx, cy, l, a, 22, x.venceu ? dourado : morto ? "#3B2B33" : tom(x.cor, 0.35)));
    t.svg.push(`<rect x="${cx + 2}" y="${cy + 2}" width="${l - 4}" height="${a - 4}" rx="20" fill="${morto ? "#3B2B33" : tom(x.cor, 0.88)}" opacity="${morto ? 0.18 : 0.6}"/>`);
    const r = 30;
    const rx = cx + 12 + r, ry = cy + 14 + r;
    t.svg.push(`<circle cx="${rx}" cy="${ry}" r="${r + 4}" fill="#FFFFFF"/><circle cx="${rx}" cy="${ry}" r="${r + 2}" fill="${x.cor}"/>`);
    t.pecas.push({ input: await recorte(x.foto, "👤", x.cor, r * 2, r * 2, r), left: Math.round(rx - r), top: Math.round(ry - r) });
    if (x.fim) t.svg.push(`<circle cx="${rx}" cy="${ry}" r="${r}" fill="#3B2B33" opacity="${morto ? 0.6 : 0.35}"/>`);
    const tx = rx + r + 14, max = cx + l - tx - 10;
    await escrever(t, x.nome.split(" ")[0]!, 20, tom(x.cor, -0.6), tx, cy + 10, max);
    const o = x.venceu ? { emoji: "🏆", texto: x.fim ? `venceu (${FRASE_DO_FIM[x.fim].texto})` : "venceu" } : x.fim ? FRASE_DO_FIM[x.fim] : { emoji: "rp:cond_protegido", texto: "de pé" };
    await porIcone(t, o.emoji, 20, tx, cy + 40);
    await escrever(t, o.texto, 15, morto ? "#3B2B33" : t.suave, tx + 24, cy + 41, max - 24);
    await barraComNumero(t, "❤️", cx + 12, cy + 88, l - 24, x.vida / x.vidaMax, COR_DA_VIDA(x.vida / x.vidaMax), `${Math.ceil(x.vida)}/${x.vidaMax}`);
    if (x.conquistas.length) {
      let px = cx + 12;
      for (const c of x.conquistas.slice(0, 2)) {
        const larg = await pilula(t, c.emoji, c.nome, px, cy + 114, { tam: 13, altura: 26, max: (l - 30) / 2 });
        px += larg + 6;
      }
    } else await escrever(t, "sem conquista nesta", 13, t.suave, cx + 12, cy + 120, l - 24);
  }
  const linhas = Math.ceil(f.lutadores.length / porLinha);
  y += linhas * a + (linhas - 1) * gap + 16;

  if (f.morte && f.lutadores.some((x) => x.fim === "morreu")) {
    t.svg.push(`<rect x="${PAD}" y="${y}" width="${UTIL}" height="62" rx="31" fill="#3B2B33"/>`);
    const mortos = f.lutadores.filter((x) => x.fim === "morreu").map((x) => x.nome.split(" ")[0]).join(" e ");
    const m = await linhaQueCabe(`${mortos} agora ${mortos.includes(" e ") ? "são lembrança" : "é lembrança"} na árvore da família`, 21, UTIL - 120, "#FFFFFF", 1);
    const mx = Math.round(PAD + UTIL / 2 - (m.w + 48) / 2);
    await porIcone(t, "rp:luta_ate_a_morte", 38, mx, y + 12);
    t.pecas.push({ input: m.input, left: mx + 48, top: Math.round(y + 31 - m.h / 2) });
    y += 62 + 16;
  }
  return fechar(t, y + 8);
}
