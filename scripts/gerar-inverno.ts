// As paisagens de inverno da janela da viagem (lote 48), tiradas das próprias artes do lote 44 enquanto o Codex não faz as
// dele: a cerejeira e o verde viram neve (galhos e campo brancos com sombra azulada), e todo topo que dá para o céu ganha
// uma camada de neve (logo abaixo do contorno, para o traço continuar). Mesma imagem, mesmo recorte: a faixa continua
// emendando. Uso: `node scripts/gerar-inverno.ts` (não sobrescreve um _inverno que já exista; `--refazer` sobrescreve).
import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const PASTA = path.join(import.meta.dirname, "..", "assets", "janela", "paisagem");
const CENAS = ["tokyo", "yokohama", "osaka", "kyoto", "hanazono", "bairro", "campo", "mar"];
const refazer = process.argv.includes("--refazer");

const NEVE: [number, number, number] = [246, 249, 255];
const SOMBRA: [number, number, number] = [196, 211, 234];

function hsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, max ? d / max : 0, max / 255];
}
const mistura = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);

async function inverno(arquivo: string, saida: string): Promise<void> {
  const { data, info } = await sharp(arquivo).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const px = (x: number, y: number) => (y * W + x) * 4;
  const lum = (i: number) => 0.3 * data[i]! + 0.59 * data[i + 1]! + 0.11 * data[i + 2]!;
  const original = Buffer.from(data);

  // 1) Cor: rosa da cerejeira e verde (folhas, grama, arrozal) viram neve; o claro fica neve, o escuro vira a sombra azul.
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 10) continue;
    const [h, s, v] = hsv(data[i]!, data[i + 1]!, data[i + 2]!);
    if (v < 0.35) continue; // contorno e sombras fortes ficam
    // Rosa de cerejeira tem mais azul que verde e é claro (pouca saturação); o vermelho (torii, tijolo, telhado, toldo) é
    // saturado e quase sem azul a mais (o rosa forte da flor tem); o cinza rosado (prédio) tem pouca saturação.
    const azulDoRosa = data[i + 2]! - data[i + 1]!;
    const rosa = (h >= 300 || h <= 15) && s > 0.1 && v > 0.6 && azulDoRosa >= 0 && data[i]! > data[i + 1]! + 8 &&
      (s < 0.5 || azulDoRosa > 20);
    const verde = h >= 65 && h <= 170 && s > 0.18;
    if (!rosa && !verde) continue;
    const t = Math.min(1, (v - 0.35) / 0.55);
    const alvo = SOMBRA.map((c, k) => mistura(c, NEVE[k]!, t)) as [number, number, number];
    // O verde escuro (pinheiros, folhagem funda) guarda um pouco de cor: árvore nevada, não borrão.
    const forca = rosa ? 0.95 : v > 0.5 ? 0.9 : 0.72;
    for (let k = 0; k < 3; k++) data[i + k] = mistura(data[i + k]!, alvo[k]!, forca);
  }

  // 2) Neve nos topos: descendo cada coluna, onde o céu (transparente) encontra a arte, pula o contorno escuro e pinta
  //    uma camada branca; a linha de baixo da camada ganha a sombra azul. Só em superfície quase deitada (os vizinhos têm
  //    o topo na mesma altura), para não escorrer pelas paredes.
  // Camada fina e irregular (ondula pela coluna), para parecer neve e não um contorno branco.
  const base = Math.max(3, Math.round(H * 0.016));
  const camadaEm = (x: number) =>
    Math.max(2, Math.round(base * (0.55 + 0.25 * Math.sin(x * 0.11) + 0.2 * Math.sin(x * 0.037 + 1.7))));
  // Azulado (mar, vidro, prédio distante) não junta neve: senão o horizonte do mar vira uma faixa e o skyline ganha chapéus.
  const azulado = (j: number) => original[j + 2]! > original[j]! + 15;
  const topoEm = (x: number, y0: number) => {
    for (let y = y0 - 3; y <= y0 + 3; y++) {
      if (y < 1 || y >= H) continue;
      if (original[px(x, y) + 3]! > 128 && original[px(x, y - 1) + 3]! <= 128) return true;
    }
    return false;
  };
  for (let x = 2; x < W - 2; x++) {
    const camada = camadaEm(x);
    for (let y = 1; y < H - camada - 4; y++) {
      const i = px(x, y);
      if (!(original[i + 3]! > 128 && original[px(x, y - 1) + 3]! <= 128)) continue;
      if (!topoEm(x - 2, y) || !topoEm(x + 2, y)) continue;
      let yy = y;
      while (yy < y + 6 && yy < H && lum(px(x, yy)) < 95) yy++;
      if (yy < H && azulado(px(x, yy))) continue;
      for (let k = 0; k < camada && yy + k < H; k++) {
        const j = px(x, yy + k);
        if (original[j + 3]! <= 128 || lum(j) < 70) break; // outro contorno: para
        const cor = k === camada - 1 ? SOMBRA : NEVE;
        data[j] = cor[0]; data[j + 1] = cor[1]; data[j + 2] = cor[2];
      }
    }
  }

  // 3) Um frio leve no resto (o branco da neve já está no lugar).
  const out = await sharp(data, { raw: { width: W, height: H, channels: 4 } })
    .modulate({ saturation: 0.88, brightness: 1.02 }).webp({ quality: 92, alphaQuality: 100 }).toBuffer();
  await sharp(out).toFile(saida);
}

for (const cena of CENAS) {
  for (const parte of ["fundo", "meio"]) {
    const de = path.join(PASTA, `${parte}_${cena}.webp`);
    const para = path.join(PASTA, `${parte}_${cena}_inverno.webp`);
    if (!existsSync(de) || (existsSync(para) && !refazer)) continue;
    await inverno(de, para);
    console.log("feito", path.basename(para));
  }
}
