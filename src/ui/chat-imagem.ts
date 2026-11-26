// A CONVERSA do 💬 MidaraChat em imagem, com o celular DEITADO (pedido do dono, 26/11/2026: "a imagem do chat podia
// ser deitada, com opções de subir a conversa ou descer"). Bolhas: as suas à direita, na sua cor; as da outra pessoa
// à esquerda, em branco; avisos do sistema no meio. A janela mostra o que cabe, ancorada:
//   - pelo FIM (`{ ate }`: a última mensagem mostrada é a de índice ate − 1; o normal, e o "descer");
//   - ou pelo COMEÇO (`{ de }`: a primeira mostrada; o "⏫ início da conversa").

import sharp from "sharp";
import { brilho, paragrafo, sakura, semEmoji, texto, tom } from "./banner.ts";
import { TINTA, bateria, corDaTela, escrever, escreverDireita, recortarDeitado, recorte, sinal, type Peca } from "./celular-kit.ts";

const L = 1200;
const A = 680;
/** Área das mensagens (dentro da tela deitada). */
const M = { x: 120, y: 160, l: 1000, a: 420 } as const;
const LARGURA_DA_BOLHA = 600;

export interface MensagemNaTela {
  minha: boolean; sistema: boolean; texto: string; quando: string;
  /** Só nas suas: a outra pessoa já viu (✓✓ azul) ou ainda não (✓). */
  vista?: boolean;
  /** Linha pequena embaixo da bolha ("Visualizada"). */
  rotulo?: string;
}
export interface ConversaNaTela {
  nome: string; numero: string; retrato: string | null; emoji: string; hora: string;
  /** Linha de estado (bloqueio, "salvo nos contatos"). */
  estado?: string;
  msgs: readonly MensagemNaTela[];
}
export type Ancora = { ate: number } | { de: number };

interface Bolha { png: Buffer; l: number; h: number; m: MensagemNaTela }
/** Azul do "visto" (o de todo app de conversa: quem usa reconhece na hora). */
const COR_DA_VISTA = "#2F80D8";
/** Os tiques: um (enviada) ou dois (vista). */
function tiques(x: number, y: number, vista: boolean, cor: string): string {
  const um = (dx: number) => `<path d="M${x + dx},${y + 6} l4,4.5 l8.5,-9.5" fill="none" stroke="${cor}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  return vista ? um(0) + um(6) : um(3);
}

async function bolha(m: MensagemNaTela, cor: string): Promise<Bolha> {
  const corTexto = m.sistema ? tom(cor, -0.55) : TINTA;
  const p = await paragrafo(semEmoji(m.texto) || "…", m.sistema ? 18 : 22, corTexto, m.sistema ? 760 : LARGURA_DA_BOLHA - 36);
  const q = await texto(m.quando, 14, m.sistema ? tom(cor, -0.3) : m.minha ? tom(cor, -0.45) : "#9A8C96");
  const comTique = m.minha && !m.sistema;
  const l = m.sistema ? p.w + 40 : Math.max(p.w + 36, q.w + 36 + (comTique ? 26 : 0));
  const h = m.sistema ? p.h + 20 : p.h + q.h + 30;
  const rot = m.rotulo ? await texto(m.rotulo, 14, m.vista ? COR_DA_VISTA : "#9A8C96") : null;
  const extra = rot ? rot.h + 6 : 0;
  const fundo = m.sistema ? tom(cor, 0.78) : m.minha ? tom(cor, 0.6) : "#FFFFFF";
  const rabo = m.sistema ? "" : m.minha
    ? `<path d="M${l - 22},${h} l22,0 l-6,-14 z" fill="${fundo}"/>`
    : `<path d="M22,${h} l-22,0 l6,-14 z" fill="${fundo}"/>`;
  const marca = comTique ? tiques(l - 34, h - q.h - 7, !!m.vista, m.vista ? COR_DA_VISTA : tom(cor, -0.35)) : "";
  const svg = `<svg width="${l}" height="${h + extra}" xmlns="http://www.w3.org/2000/svg"><rect width="${l}" height="${h}" rx="${m.sistema ? h / 2 : 22}" fill="${fundo}"/>${rabo}${marca}</svg>`;
  const pecas: Peca[] = [{ input: p.input, left: m.sistema ? 20 : 18, top: m.sistema ? 10 : 12 }];
  if (!m.sistema) pecas.push({ input: q.input, left: l - q.w - 16 - (comTique ? 26 : 0), top: h - q.h - 9 });
  if (rot) pecas.push({ input: rot.input, left: Math.max(0, l - rot.w - 4), top: h + 4 });
  const png = await sharp(Buffer.from(svg)).composite(pecas).png().toBuffer();
  return { png, l, h: h + extra, m };
}

/** Desenha a conversa. Devolve a imagem e quais mensagens apareceram (de ≤ i < ate). */
export async function desenharConversa(corNumero: number, c: ConversaNaTela, ancora: Ancora): Promise<{ png: Buffer; de: number; ate: number }> {
  const cor = corDaTela(corNumero);
  const escuro = tom(cor, -0.62);
  const t = { cor, escuro, suave: tom(cor, -0.38), pecas: [] as Peca[], svg: [] as string[] };
  const total = c.msgs.length;
  const gap = 12;
  const postas: { b: Bolha; y: number }[] = [];
  let de = 0;
  let ate = 0;
  if (total) {
    if ("de" in ancora) {
      de = Math.max(0, Math.min(ancora.de, total - 1));
      let y = M.y;
      for (let i = de; i < total; i++) {
        const b = await bolha(c.msgs[i]!, cor);
        if (y + b.h > M.y + M.a && postas.length) break;
        postas.push({ b, y });
        y += b.h + gap;
        ate = i + 1;
      }
    } else {
      ate = Math.max(1, Math.min(ancora.ate, total));
      let y = M.y + M.a;
      for (let i = ate - 1; i >= 0; i--) {
        const b = await bolha(c.msgs[i]!, cor);
        if (y - b.h < M.y && postas.length) break;
        y -= b.h;
        postas.unshift({ b, y: Math.max(M.y, y) });
        y -= gap;
        de = i;
      }
    }
  }
  for (const { b, y } of postas) {
    const x = b.m.sistema ? M.x + (M.l - b.l) / 2 : b.m.minha ? M.x + M.l - 24 - b.l : M.x;
    t.pecas.push({ input: b.png, left: Math.round(x), top: Math.round(y) });
  }
  if (!total) {
    const v = await texto("Nenhuma mensagem ainda: mande a primeira!", 24, escuro);
    t.pecas.push({ input: v.input, left: Math.round(M.x + (M.l - v.w) / 2), top: M.y + M.a / 2 - 20 });
  }
  // Barra de rolagem.
  if (total > ate - de) {
    const vistos = ate - de;
    const polegar = Math.max(40, (M.a * vistos) / total);
    const topo = M.y + ((M.a - polegar) * de) / Math.max(1, total - vistos);
    t.svg.push(`<rect x="${M.x + M.l - 8}" y="${M.y}" width="8" height="${M.a}" rx="4" fill="${escuro}" opacity="0.12"/>`,
      `<rect x="${M.x + M.l - 8}" y="${Math.round(topo)}" width="8" height="${Math.round(polegar)}" rx="4" fill="${escuro}" opacity="0.55"/>`);
  }
  // Barra de cima: retrato, nome e número; status à direita.
  t.pecas.push({ input: await recorte(c.retrato, c.emoji, cor, 64, 64, 32), left: M.x, top: 66 });
  await escrever(t, c.nome, 28, escuro, M.x + 80, 66, 560);
  await escrever(t, c.estado ? `${c.numero} ・ ${c.estado}` : c.numero, 18, t.suave, M.x + 82, 104, 560);
  // Status dentro do cartão de cima (antes a bateria passava da borda).
  await escreverDireita(t, c.hora, 22, escuro, 1014, 76);
  // Barra de baixo (campo de digitar, só enfeite: responde-se pelo botão).
  const dica = await texto("Para escrever, use o botão Responder", 18, "#9A8C96");
  t.pecas.push({ input: dica.input, left: M.x + 24, top: 610 - Math.round(dica.h / 2) });
  const fundo = `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="0.4"><stop offset="0" stop-color="${tom(cor, 0.82)}"/><stop offset="1" stop-color="${tom(cor, 0.92)}"/></linearGradient>
      <pattern id="po" width="30" height="30" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2.4" fill="#FFFFFF" opacity="0.5"/></pattern>
      <clipPath id="tela"><rect x="36" y="36" width="1128" height="608" rx="46"/></clipPath>
    </defs>
    <rect x="16" y="16" width="1168" height="648" rx="64" fill="${tom(cor, -0.7)}"/>
    <rect x="22" y="22" width="1156" height="636" rx="60" fill="${tom(cor, -0.55)}"/>
    <g clip-path="url(#tela)">
      <rect x="36" y="36" width="1128" height="608" fill="url(#g)"/><rect x="36" y="36" width="1128" height="608" fill="url(#po)"/>
      <rect x="48" y="276" width="30" height="128" rx="15" fill="#1E1820"/>
      <rect x="${M.x - 14}" y="52" width="${M.l + 28}" height="94" rx="26" fill="#FFFFFF" opacity="0.9"/>
      ${sinal(1026, 80, escuro)}${bateria(1064, 80, escuro)}
      <rect x="${M.x}" y="590" width="${M.l - 80}" height="40" rx="20" fill="#FFFFFF" opacity="0.85"/>
      <circle cx="${M.x + M.l - 30}" cy="610" r="22" fill="${cor}"/><path d="M${M.x + M.l - 40},600 l22,10 l-22,10 l5,-10 z" fill="#FFFFFF"/>
      ${sakura(1110, 200, 18, 15, tom(cor, 0.55), "#FFFFFF", 0.7)}${brilho(1130, 540, 8, "#FFFFFF")}
      ${t.svg.join("")}
      <rect x="540" y="636" width="120" height="5" rx="2.5" fill="${escuro}" opacity="0.45"/>
    </g>
  </svg>`;
  const png = await recortarDeitado(await sharp(Buffer.from(fundo)).composite(t.pecas).png().toBuffer());
  return { png, de, ate };
}
