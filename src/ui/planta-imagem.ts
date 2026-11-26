// A PLANTA da moradia em imagem (app 🏠 MidaraHome, cômodos: pedido do dono, 26/11/2026): o celular em pé com o
// resumo (baú, moradores, IPTU ou obra) e uma grade de 3 colunas, um cartão por cômodo (ícone, nome, nível em
// bolinhas, obra em andamento) e os espaços livres tracejados. Peças do kit (celular-kit.ts).

import { sakura, tom } from "./banner.ts";
import { AREA, FIM, VERDE, escrever, fecharTela, porIcone, resumo, rotulo, telaDeApp } from "./celular-kit.ts";

export interface ComodoNaPlanta {
  emoji: string;
  nome: string;
  nivel: number;
  /** Teto do tipo de moradia. */
  maximo: number;
  /** "🔨 3 h" (a obra deste cômodo) ou null. */
  obra?: string | null;
  /** Número no canto (para achar no menu). */
  numero: number;
}

export interface PlantaNaTela {
  nome: string;
  emoji: string;
  sub: string;
  resumo: readonly { rotulo: string; valor: string; cor?: string }[];
  comodos: readonly ComodoNaPlanta[];
  /** Espaços livres (cartões tracejados). */
  livres: number;
  /** Cômodo novo em obra (ocupa um espaço livre). */
  novo?: { emoji: string; nome: string; obra: string } | null;
}

const COLUNAS = 3;
const GAP = 12;

export async function desenharPlanta(cor: number, hora: string, p: PlantaNaTela): Promise<Buffer> {
  const t = await telaDeApp(cor, hora, { nome: p.nome, emoji: p.emoji }, p.sub);
  let y = (await resumo(t, AREA.y, p.resumo)) + 16;
  y += (await rotulo(t, "Planta ・ toque no menu para ver um cômodo", AREA.x + 4, y)) + 12;
  const l = (AREA.l - GAP * (COLUNAS - 1)) / COLUNAS;
  const total = p.comodos.length + (p.novo ? 1 : 0) + p.livres;
  const linhas = Math.ceil(total / COLUNAS);
  const a = Math.min(196, Math.floor((FIM - y - GAP * (linhas - 1)) / Math.max(1, linhas)));
  const lado = Math.min(84, a - 92);
  const posicao = (n: number) => ({ x: AREA.x + (n % COLUNAS) * (l + GAP), y: y + Math.floor(n / COLUNAS) * (a + GAP) });

  let n = 0;
  for (const c of p.comodos) {
    const { x, y: yc } = posicao(n++);
    t.svg.push(`<rect x="${x}" y="${yc}" width="${l}" height="${a}" rx="22" fill="#FFFFFF" opacity="0.93"${c.obra ? ` stroke="${t.cor}" stroke-width="4" stroke-dasharray="10 7"` : ""}/>`);
    t.svg.push(`<circle cx="${x + l / 2}" cy="${yc + 14 + lado / 2}" r="${lado / 2 + 4}" fill="${tom(t.cor, 0.78)}"/>`);
    await porIcone(t, c.emoji, lado, x + (l - lado) / 2, yc + 14);
    const ny = yc + 22 + lado;
    const nome = await escrever(t, c.nome, 19, t.escuro, x + 10, ny, l - 20);
    // Nível em bolinhas: cheias até o nível, vazias até o teto.
    const r = 6;
    const passo = 17;
    const largura = c.maximo * passo - (passo - 2 * r);
    const bx = x + (l - largura) / 2 + r;
    const by = ny + nome.h + 14;
    for (let k = 0; k < c.maximo; k++) {
      t.svg.push(k < c.nivel
        ? `<circle cx="${bx + k * passo}" cy="${by}" r="${r}" fill="${t.cor}"/>`
        : `<circle cx="${bx + k * passo}" cy="${by}" r="${r - 1}" fill="none" stroke="${t.cor}" stroke-width="2.5" opacity="0.7"/>`);
    }
    if (c.obra) await escrever(t, c.obra, 15, t.suave, x + 10, by + 12, l - 20);
    const nn = String(c.numero);
    t.svg.push(`<circle cx="${x + 18}" cy="${yc + 18}" r="13" fill="${t.escuro}"/>`);
    await escrever(t, nn, 14, "#FFFFFF", x + 18 - (nn.length > 1 ? 8 : 4), yc + 10);
  }
  if (p.novo) {
    const { x, y: yc } = posicao(n++);
    t.svg.push(`<rect x="${x}" y="${yc}" width="${l}" height="${a}" rx="22" fill="#FFFFFF" opacity="0.6" stroke="${t.cor}" stroke-width="4" stroke-dasharray="10 7"/>`);
    await porIcone(t, p.novo.emoji, lado, x + (l - lado) / 2, yc + 14, true);
    await escrever(t, p.novo.nome, 19, t.suave, x + 10, yc + 22 + lado, l - 20);
    await escrever(t, p.novo.obra, 15, VERDE, x + 10, yc + 52 + lado, l - 20);
  }
  for (let k = 0; k < p.livres; k++) {
    const { x, y: yc } = posicao(n++);
    t.svg.push(`<rect x="${x + 2}" y="${yc + 2}" width="${l - 4}" height="${a - 4}" rx="22" fill="#FFFFFF" opacity="0.35" stroke="${t.escuro}" stroke-width="2.5" stroke-dasharray="8 8" stroke-opacity="0.35"/>`);
    t.svg.push(sakura(x + l / 2, yc + a / 2 - 14, 18, 15, tom(t.cor, 0.3), "#FFFFFF", 0.7));
    await escrever(t, "espaço livre", 16, t.suave, x + l / 2 - 44, yc + a / 2 + 16, l - 20);
  }
  return fecharTela(t);
}
