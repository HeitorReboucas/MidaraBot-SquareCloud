// 🔮 OS MESTRES DE MAGIA em imagem (lote 71: os retratos dos 6, em assets/combate/mestres/<id>.png). Um cartão por mestre: o retrato,
// o nome, a cidade, a escola que ensina (o grimório do lote 69), a frase dele e o que vale para a pessoa: o preço do próximo
// degrau na cidade onde ela está, "em <cidade>" longe, ou o motivo de não dar. Recebe tudo pronto de magia-telas.ts.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { brilho, tom } from "./banner.ts";
import { escrever, escreverParagrafo, porIcone } from "./celular-kit.ts";
import { PAD, UTIL, cabecalho, cartao, fechar, novaTela, pilula } from "./painel-kit.ts";

const PASTA = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "assets", "combate", "mestres");

export interface MestreNaTela {
  id: string;
  nome: string;
  cidade: string;
  escola: { emoji: string; nome: string; cor: string };
  frase: string;
  /** "aqui": ensina agora (o preço); "longe": está em outra cidade; "nao": não dá (o motivo). */
  estado: "aqui" | "longe" | "nao";
  /** O preço e o degrau ("Iniciado ・ M¥ 1.850"), ou o motivo. */
  detalhe: string;
}

/** O retrato do mestre (o adesivo inteiro, sem cortar), ou null sem a arte. */
async function retrato(id: string, lado: number): Promise<Buffer | null> {
  const f = path.join(PASTA, `${id}.png`);
  if (!existsSync(f)) return null;
  return sharp(readFileSync(f)).resize(lado, lado, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
}

export async function desenharMestres(corNumero: number, o: { sub: string; mestres: readonly MestreNaTela[] }): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, "rp:mag_mestre", "Mestres de magia", o.sub)) + 18;
  const porLinha = 3;
  const gap = 16;
  const l = (UTIL - gap * (porLinha - 1)) / porLinha;
  const a = 250;
  for (const [k, m] of o.mestres.entries()) {
    const x = PAD + (k % porLinha) * (l + gap);
    const yy = y + Math.floor(k / porLinha) * (a + gap);
    const cor = m.escola.cor;
    const aqui = m.estado === "aqui";
    t.svg.push(cartao(t, x, yy, l, a, 26, aqui ? "#F2B33D" : tom(cor, 0.3)));
    t.svg.push(`<rect x="${x + 2}" y="${yy + 2}" width="${l - 4}" height="${a - 4}" rx="24" fill="${tom(cor, 0.86)}" opacity="${m.estado === "nao" ? 0.35 : 0.75}"/>`);
    // O retrato à esquerda, sobre um círculo claro da cor da escola.
    const lado = 170;
    t.svg.push(`<circle cx="${x + 20 + lado / 2}" cy="${yy + 28 + lado / 2}" r="${lado / 2 - 4}" fill="${tom(cor, 0.6)}" opacity="0.7"/>`);
    const r = await retrato(m.id, lado);
    if (r) t.pecas.push({ input: m.estado === "nao" ? await sharp(r).modulate({ saturation: 0.35 }).png().toBuffer() : r, left: Math.round(x + 20), top: Math.round(yy + 22) });
    if (aqui) t.svg.push(brilho(x + l - 18, yy + 14, 10, "#F2B33D"));
    // Nome, cidade e a escola.
    const tx = x + 20 + lado + 10, max = x + l - tx - 14;
    await escrever(t, m.nome.replace(/^Mestr[ea] /, ""), 22, tom(cor, -0.6), tx, yy + 20, max);
    await escrever(t, m.nome.startsWith("Mestra") ? "Mestra" : "Mestre", 14, tom(cor, -0.35), tx, yy + 50, max);
    await porIcone(t, m.escola.emoji, 34, tx - 2, yy + 74);
    await escrever(t, m.escola.nome, 17, tom(cor, -0.5), tx + 36, yy + 76, max - 36);
    await escrever(t, m.cidade, 15, t.suave, tx + 36, yy + 98, max - 36);
    // A frase dele, embaixo do retrato.
    await escreverParagrafo(t, `“${m.frase}”`, 15, tom(cor, -0.45), x + 18, yy + 190, l - 36, 42);
    // O que vale para a pessoa.
    await pilula(t, aqui ? "📍" : m.estado === "longe" ? "🚆" : "🔒", m.detalhe, tx - 4, yy + 134,
      { tam: 14, altura: 30, max: max - 30, fundo: aqui ? tom("#F2B33D", 0.6) : tom(cor, 0.7), cor: tom(cor, -0.6) });
  }
  const linhas = Math.ceil(o.mestres.length / porLinha);
  y += linhas * a + (linhas - 1) * gap + 16;
  return fechar(t, y + 8);
}
