// A TELA INICIAL do celular (/celular, 25/11/2026): o aparelho em pé, papel de parede na cor do cargo de
// cor do jogador (poá e sakuras), relógio de Brasília, saudação, os 8 apps com contador de notificações
// (e cadeado nos que o tier não libera) e o modelo do celular embaixo.

import sharp from "sharp";
import { brilho, hex, sakura, texto, tom } from "./banner.ts";
import { pngDoEmoji } from "./icone.ts";

const L = 600;
const A = 1000;

export interface AppNaTela { emoji: string; nome: string; contador: number; bloqueado: boolean }
export interface DadosDaTelaInicial { nome: string; cor: number; hora: string; data: string; modelo: string; apps: AppNaTela[] }

function luz(cor: string): number {
  const n = parseInt(cor.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

export async function desenharTelaInicial(d: DadosDaTelaInicial): Promise<Buffer> {
  const base = hex(d.cor);
  const cor = luz(base) > 0.78 || luz(base) < 0.12 ? "#E58FB5" : base; // neutra (branco/preto) fica no rosa
  const escuro = tom(cor, -0.62);
  const colunas = 4;
  const celula = (n: number) => ({ x: 82 + (n % colunas) * 112, y: 400 + Math.floor(n / colunas) * 176 });
  const icones = d.apps.map((app, n) => {
    const { x, y } = celula(n);
    return `<rect x="${x}" y="${y}" width="88" height="88" rx="24" fill="#FFFFFF" opacity="${app.bloqueado ? 0.45 : 0.92}"/>`;
  }).join("");
  const contadores = d.apps.map((app, n) => {
    if (!app.contador || app.bloqueado) return "";
    const { x, y } = celula(n);
    return `<circle cx="${x + 84}" cy="${y + 4}" r="17" fill="#E0475B" stroke="#FFFFFF" stroke-width="3"/>`;
  }).join("");
  const fundo = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0" stop-color="${tom(cor, 0.55)}"/><stop offset="0.6" stop-color="${tom(cor, 0.8)}"/><stop offset="1" stop-color="${tom(cor, 0.45)}"/>
      </linearGradient>
      <pattern id="po" width="30" height="30" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2.6" fill="#FFFFFF" opacity="0.45"/></pattern>
      <clipPath id="tela"><rect x="56" y="36" width="488" height="928" rx="46"/></clipPath>
    </defs>
    <rect x="36" y="16" width="528" height="968" rx="64" fill="${tom(cor, -0.7)}"/>
    <rect x="42" y="22" width="516" height="956" rx="60" fill="${tom(cor, -0.55)}"/>
    <g clip-path="url(#tela)">
      <rect x="56" y="36" width="488" height="928" fill="url(#g)"/>
      <rect x="56" y="36" width="488" height="928" fill="url(#po)"/>
      ${sakura(500, 300, 34, 15, "#FFFFFF", tom(cor, 0.3), 0.8)}${sakura(100, 330, 22, -10, "#FFFFFF", tom(cor, 0.3), 0.7)}
      ${sakura(470, 880, 26, 30, "#FFFFFF", tom(cor, 0.3), 0.7)}${brilho(130, 170, 10, "#FFFFFF")}${brilho(470, 200, 8, "#FFFFFF")}
      <rect x="236" y="48" width="128" height="30" rx="15" fill="#1E1820"/>
      <rect x="96" y="840" width="408" height="72" rx="36" fill="#FFFFFF" opacity="0.55"/>
      <rect x="452" y="58" width="34" height="16" rx="4" fill="none" stroke="${escuro}" stroke-width="2.5"/>
      <rect x="486" y="62" width="4" height="8" rx="1.5" fill="${escuro}"/>
      <rect x="455" y="61" width="24" height="10" rx="2" fill="${escuro}"/>
      ${[0, 1, 2, 3].map((n) => `<rect x="${412 + n * 8}" y="${70 - n * 4}" width="5" height="${6 + n * 4}" rx="1.5" fill="${escuro}"/>`).join("")}
      ${icones}${contadores}
      <rect x="230" y="946" width="140" height="6" rx="3" fill="${escuro}" opacity="0.6"/>
    </g>
  </svg>`;

  const pecas: sharp.OverlayOptions[] = [];
  const centro = async (t: string, tam: number, corTexto: string, y: number) => {
    const r = await texto(t, tam, corTexto);
    pecas.push({ input: r.input, left: Math.round((L - r.w) / 2), top: y });
  };
  const hora = await texto(d.hora, 22, escuro);
  pecas.push({ input: hora.input, left: 92, top: 56 });
  await centro(d.hora, 104, "#FFFFFF", 112);
  await centro(d.data, 26, escuro, 248);
  await centro(`Oi, ${d.nome}!`, 28, escuro, 296);
  for (const [n, app] of d.apps.entries()) {
    const { x, y } = celula(n);
    const ic = await pngDoEmoji(app.emoji, 62).catch(() => null);
    if (ic) pecas.push({ input: app.bloqueado ? await sharp(ic).grayscale().png().toBuffer() : ic, left: x + 13, top: y + 13 });
    if (app.bloqueado) {
      const cadeado = await pngDoEmoji("🔒", 30).catch(() => null);
      if (cadeado) pecas.push({ input: cadeado, left: x + 62, top: y - 6 });
    } else if (app.contador) {
      const num = await texto(app.contador > 9 ? "9+" : String(app.contador), 18, "#FFFFFF");
      pecas.push({ input: num.input, left: Math.round(x + 84 - num.w / 2), top: Math.round(y + 4 - num.h / 2) });
    }
    const rotulo = await texto(app.nome.replace("Midara", ""), 17, escuro);
    pecas.push({ input: rotulo.input, left: Math.round(x + 44 - rotulo.w / 2), top: y + 96 });
  }
  const modelo = await texto(`📱 ${d.modelo}`.replace("📱 ", ""), 22, escuro);
  pecas.push({ input: modelo.input, left: Math.round((L - modelo.w) / 2), top: 876 - Math.round(modelo.h / 2) });
  return sharp(Buffer.from(fundo)).composite(pecas).png().toBuffer();
}
