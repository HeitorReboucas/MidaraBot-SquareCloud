// ⚔️ STATUS DE COMBATE em imagem (pedido do dono, 27/11/2026: "hexágono"). Deitada, 1200 de largura, no kit de painel-kit.ts:
//   - à esquerda o HEXÁGONO (radar): os 6 status nas pontas, o tracejado é a base (só os atributos) e o preenchido é o que vale
//     agora (com raça, acessórios e o corpo);
//   - à direita, uma linha por status com a conta inteira: base (os dois atributos) + raça + acessórios − corpo = total.
// Os números chegam prontos de src/sistemas/combate-tela.ts (este arquivo não lê sistema).

import { brilho, sakura, tom } from "./banner.ts";
import { escrever, escreverDireita, linhaQueCabe, porIcone, type Tela } from "./celular-kit.ts";
import { PAD, UTIL, VERDE, VERMELHO, cabecalho, cartao, fechar, novaTela } from "./painel-kit.ts";

export interface LinhaDeCombate {
  emoji: string;
  nome: string;
  /** "força dos golpes". */
  texto: string;
  /** "💪 Corpo + 💪 Corpo" em texto curto ("Corpo + Corpo"). */
  de: string;
  base: number;
  raca: number;
  acessorios: number;
  corpo: number;
  total: number;
}
export interface TelaDeCombate {
  nome: string;
  sub: string;
  chips: readonly { emoji: string | null; texto: string }[];
  status: readonly LinhaDeCombate[];
  /** Os debuffs que estão tirando agora ("🍙 Fome −1"); vazio = nada. */
  debuffs: readonly string[];
  /** A ficha de luta (o `/combate`): os cartões de baixo (equipamento, artes marciais, grimório, lutas). */
  arsenal?: readonly { emoji: string; titulo: string; linhas: readonly string[] }[];
}

const sinal = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

export async function desenharCombate(corNumero: number, d: TelaDeCombate): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, "⚔️", d.nome, d.sub, d.chips)) + 18;
  const A = 560;

  // O hexágono.
  const hl = 470;
  t.svg.push(cartao(t, PAD, y, hl, A, 26));
  const cx = PAD + hl / 2;
  const cy = y + A / 2 + 6;
  const R = 168;
  const n = d.status.length;
  const ang = (k: number) => -Math.PI / 2 + (k * 2 * Math.PI) / n;
  const ponto = (k: number, r: number) => [cx + Math.cos(ang(k)) * r, cy + Math.sin(ang(k)) * r] as const;
  const teto = Math.max(12, ...d.status.map((s) => Math.max(s.total, s.base))) * 1.08;
  const poli = (r: (k: number) => number) => d.status.map((_, k) => ponto(k, r(k)).map((v) => v.toFixed(1)).join(",")).join(" ");
  // Os anéis e os eixos.
  for (const f of [0.25, 0.5, 0.75, 1]) t.svg.push(`<polygon points="${poli(() => R * f)}" fill="${f === 1 ? tom(t.cor, 0.9) : "none"}" stroke="${tom(t.cor, 0.55)}" stroke-width="${f === 1 ? 3 : 1.5}"/>`);
  for (let k = 0; k < n; k++) {
    const [x, yy] = ponto(k, R);
    t.svg.push(`<path d="M${cx} ${cy} L${x.toFixed(1)} ${yy.toFixed(1)}" stroke="${tom(t.cor, 0.55)}" stroke-width="1.5"/>`);
  }
  // A base (tracejada) e o total (cheio).
  t.svg.push(`<polygon points="${poli((k) => (R * d.status[k]!.base) / teto)}" fill="none" stroke="${t.suave}" stroke-width="3" stroke-dasharray="7 6"/>`,
    `<polygon points="${poli((k) => (R * d.status[k]!.total) / teto)}" fill="${t.cor}" fill-opacity="0.45" stroke="${tom(t.cor, -0.25)}" stroke-width="4" stroke-linejoin="round"/>`);
  for (let k = 0; k < n; k++) {
    const [x, yy] = ponto(k, (R * d.status[k]!.total) / teto);
    t.svg.push(`<circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="7" fill="#FFFFFF" stroke="${tom(t.cor, -0.25)}" stroke-width="3"/>`);
  }
  // Os rótulos nas pontas: ícone, nome e o total.
  for (const [k, s] of d.status.entries()) {
    const [x, yy] = ponto(k, R + 52);
    await porIcone(t, s.emoji, 34, x - 17, yy - 30);
    const nm = await linhaQueCabe(`${s.nome} ${s.total}`, 17, 150, t.escuro);
    t.pecas.push({ input: nm.input, left: Math.round(x - nm.w / 2), top: Math.round(yy + 6) });
  }
  t.svg.push(sakura(PAD + hl - 30, y + 30, 13, 15, tom(t.cor, 0.35), "#FFFFFF"), brilho(PAD + 34, y + A - 34, 9, t.cor, 0.7));
  // Legenda.
  t.svg.push(`<path d="M${PAD + 24} ${y + 26} h28" stroke="${t.suave}" stroke-width="3" stroke-dasharray="7 6"/><rect x="${PAD + 24}" y="${y + 44}" width="28" height="14" rx="4" fill="${t.cor}" fill-opacity="0.45" stroke="${tom(t.cor, -0.25)}" stroke-width="2"/>`);
  await escrever(t, "base", 14, t.suave, PAD + 60, y + 17);
  await escrever(t, "agora", 14, t.suave, PAD + 60, y + 42);

  // A conta de cada status.
  const tx = PAD + hl + 16;
  const tl = UTIL - hl - 16;
  t.svg.push(cartao(t, tx, y, tl, A, 26));
  const colunas = [{ rot: "BASE", x: tx + tl - 372 }, { rot: "RAÇA", x: tx + tl - 302 }, { rot: "ACESS.", x: tx + tl - 232 }, { rot: "CORPO", x: tx + tl - 162 }];
  for (const c of colunas) await escreverDireita(t, c.rot, 12, t.suave, c.x + 30, y + 16);
  await escreverDireita(t, "TOTAL", 12, t.suave, tx + tl - 20, y + 16);
  const linhaA = (A - 40 - (d.debuffs.length ? 46 : 0)) / n;
  for (const [k, s] of d.status.entries()) {
    const ly = y + 38 + k * linhaA;
    if (k % 2 === 0) t.svg.push(`<rect x="${tx + 10}" y="${ly}" width="${tl - 20}" height="${linhaA - 4}" rx="16" fill="${tom(t.cor, 0.9)}"/>`);
    await porIcone(t, s.emoji, 38, tx + 20, ly + linhaA / 2 - 21);
    await escrever(t, s.nome, 21, t.escuro, tx + 70, ly + linhaA / 2 - 26, 160);
    await escrever(t, s.de, 14, t.suave, tx + 70, ly + linhaA / 2 + 2, colunas[0]!.x - tx - 90);
    const vals: [number, string][] = [[s.base, t.escuro], [s.raca, s.raca > 0 ? VERDE : s.raca < 0 ? VERMELHO : "#B8ADB3"], [s.acessorios, s.acessorios > 0 ? VERDE : "#B8ADB3"], [-s.corpo, s.corpo ? VERMELHO : "#B8ADB3"]];
    for (const [j, [v, cor]] of vals.entries()) {
      await escreverDireita(t, j === 0 ? String(v) : sinal(v), 20, cor, colunas[j]!.x + 30, ly + linhaA / 2 - 13);
    }
    t.svg.push(`<rect x="${tx + tl - 82}" y="${ly + linhaA / 2 - 22}" width="62" height="40" rx="14" fill="${t.cor}"/>`);
    const tot = await linhaQueCabe(String(s.total), 24, 56, "#FFFFFF");
    t.pecas.push({ input: tot.input, left: Math.round(tx + tl - 51 - tot.w / 2), top: Math.round(ly + linhaA / 2 - 2 - tot.h / 2) });
  }
  if (d.debuffs.length) {
    const by = y + A - 50;
    t.svg.push(`<rect x="${tx + 14}" y="${by}" width="${tl - 28}" height="36" rx="18" fill="#FBE6EA"/>`);
    await escrever(t, `O corpo tira agora: ${d.debuffs.join(" ・ ")}`, 15, VERMELHO, tx + 30, by + 9, tl - 60);
  }
  y += A;
  if (d.arsenal?.length) {
    y += 16;
    const n = d.arsenal.length, g = 14, l = (UTIL - g * (n - 1)) / n;
    const al = 70 + Math.max(...d.arsenal.map((c) => c.linhas.length)) * 26;
    for (const [k, c] of d.arsenal.entries()) {
      const x = PAD + k * (l + g);
      t.svg.push(cartao(t, x, y, l, al, 24));
      await porIcone(t, c.emoji, 36, x + 16, y + 14);
      await escrever(t, c.titulo, 21, t.escuro, x + 60, y + 18, l - 76);
      for (const [j, s] of c.linhas.entries()) await escrever(t, s, 15, j === 0 ? t.escuro : t.suave, x + 18, y + 62 + j * 26, l - 34);
    }
    y += al;
  }
  return fechar(t, y + 28);
}
