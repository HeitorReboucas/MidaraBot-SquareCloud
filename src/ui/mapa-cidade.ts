// O MAPA DE UMA CIDADE no 🗺️ MiMap (pedido do dono, 26/11/2026: "ao clicar numa cidade, abrir a imagem do
// mapa da cidade com os pontos nela, tipo um Google satélite"). Celular DEITADO (como a conversa do Chat): o mapa
// grande à esquerda, com um pino por lugar (o ícone do lugar), e a legenda à direita. A arte (vista de cima) é do
// Codex: assets/celular/cidades/<chave>.webp, 1200 × 800 (lote 23); as posições dos pinos estão em PINOS_DA_CIDADE,
// em pixels dessa arte.

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { brilho, sakura, texto, tom } from "./banner.ts";
import { TINTA, VERDE, bateria, corDaTela, escrever, escreverDireita, icone, linhaQueCabe, recortarDeitado, sinal, type Peca, type Tela } from "./celular-kit.ts";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const PASTA = path.join(RAIZ, "assets", "celular", "cidades");
export const arteDaCidade = (chave: string) => {
  const f = path.join(PASTA, `${chave}.webp`);
  return existsSync(f) ? f : null;
};

/** Onde fica cada lugar (pelo slug do canal), em pixels da arte 1200 × 800. */
export const PINOS_DA_CIDADE: Record<string, Record<string, [number, number]>> = {
  tokyo: {
    "estação-de-shibuya": [330, 460], "cruzamento-de-shibuya": [225, 420], "metrô-de-tóquio": [470, 440], "shopping-hoshizora": [530, 290],
    "boutique-harajuku": [190, 320], "cosméticos-miyu": [290, 230], "salão-bijou": [140, 540], "games-de-akihabara": [960, 210],
    "cafeteria-sakura": [110, 200], "bubble-tea-momo": [420, 600], "hangar-haneda": [800, 620], "redação-midara-shimbun": [510, 60],
    "karaokê-utahime": [610, 130], "cinema-starlight": [900, 120], "ruas-de-shinjuku": [700, 45], "bar-midnight-rose": [640, 230],
    "clube-neon-heart": [800, 90],
  },
  kyoto: {
    "terminal-de-ônibus": [430, 700], "ruas-de-gion": [560, 260], "santuário-inari": [1040, 470], "jardim-de-sakura": [180, 280],
    "bosque-de-bambu": [100, 90], "casa-de-chá-uji": [1100, 100], "doceria-tsukimi": [480, 470], "mercado-nishiki": [330, 395],
    "livraria-kotonoha": [640, 600], "ciclovia-do-rio-kamo": [840, 300], "casas-machiya": [400, 130],
  },
  osaka: {
    "estação-de-umeda": [160, 130], "avenida-midosuji": [320, 250], "rua-de-dotonbori": [600, 430], "ramen-kuidaore": [430, 360],
    "lanchonete-yume": [680, 340], "restaurante-familiar-okan": [200, 360], "fliperama-game-center": [1110, 380], "boliche-strike": [970, 370],
    "parque-yumeland": [1000, 560], "brinquedos-kuma": [840, 530], "distrito-shinsekai": [560, 560], "moto-kaze": [60, 520],
    "izakaya-tanuki": [420, 470], "beco-hōzenji": [650, 680], "delegacia-de-namba": [120, 720], "ponto-de-táxi": [200, 640],
  },
  yokohama: {
    "ponte-da-baía": [1000, 200], "estação-minato-mirai": [650, 440], "minato-motors": [200, 640], "orla-minato-mirai": [760, 380],
    "rua-motomachi": [180, 420], "hotel-lumière": [175, 70], "recepção-lumière": [100, 170], "quartos-lumière": [250, 170],
    "aquário-umi-no-hoshi": [600, 610], "padaria-croissant-de-lune": [60, 300], "confeitaria-ribbon": [230, 320],
    "floricultura-hanakotoba": [420, 560], "banco-mitsuboshi": [380, 300], "hospital-minato": [520, 50],
  },
  sapporo: {
    "estação-de-sapporo": [540, 150], "parque-odori": [830, 330], "pista-de-patinação": [545, 340], "onsen-jōzankei": [700, 640],
    "sushi-bar-otaru": [1100, 460], "chocolateria-shirayuki": [250, 230], "pet-shop-nekomimi": [760, 230], "zoológico-maruyama": [1050, 130],
    "lago-shikotsu": [1080, 680], "academia-polaris": [420, 470], "mirante-moiwa": [120, 520],
  },
  hanazono: {
    "parque-das-cerejeiras": [150, 330], "ruas-residenciais": [700, 200], "apartamentos-hanazono": [1110, 160], "casas-de-hanazono": [480, 540],
    "konbini-24h": [860, 300], "lavanderia-bolhas": [980, 300], "estação-de-hanazono": [640, 85], "farmácia-hanazono": [980, 400],
    "prefeitura-de-hanazono": [510, 340], "praia-de-hanazono": [600, 645],
  },
  colegio: {
    "portão-da-escola": [265, 690], "sala-de-aula": [370, 170], "corredores": [260, 280], "pátio-escolar": [490, 310],
    "terraço-da-escola": [740, 150], "biblioteca-escolar": [135, 330], "laboratório-de-ciências": [580, 120], "sala-de-artes": [710, 300],
    "sala-de-música": [475, 110], "quadra-coberta": [970, 180], "campo-esportivo": [900, 540], "refeitório": [480, 470],
    "enfermaria": [135, 425], "conselho-estudantil": [1070, 360], "piscina-da-escola": [510, 580], "clube-de-kendo": [150, 160],
  },
  universidade: {
    "campus-central": [600, 150], "auditório": [185, 120], "salas-de-aula": [920, 90], "biblioteca-central": [210, 360],
    "laboratórios": [1050, 210], "bandejão": [590, 600], "café-do-campus": [140, 650], "sala-dos-clubes": [300, 560],
    "ginásio-poliesportivo": [990, 580], "gramado-central": [600, 390], "dormitório-estudantil": [990, 340],
  },
};

const L = 1200;
const A = 680;
/** Onde o mapa fica na tela deitada (proporção da arte, 3:2). */
const MAPA = { x: 52, y: 60, l: 780, a: 520 } as const;
const COLUNA = { x: 850, l: 296 } as const;

export interface LugarNoMapa { slug: string; emoji: string; nome: string; marca?: "loja" | "empresa" }
export interface CidadeNoMapa { chave: string; nome: string; jp: string; lugares: LugarNoMapa[]; aqui: boolean; hora: string }

/** A tela deitada do mapa da cidade. */
export async function desenharMapaDaCidade(corNumero: number, c: CidadeNoMapa): Promise<Buffer> {
  const cor = corDaTela(corNumero);
  const escuro = tom(cor, -0.62);
  const t: Tela = { cor, escuro, suave: tom(cor, -0.38), pecas: [], svg: [] };
  const esc = MAPA.l / 1200;
  // A arte (vista de cima), com cantos redondos.
  const arte = arteDaCidade(c.chave);
  const mascara = Buffer.from(`<svg width="${MAPA.l}" height="${MAPA.a}"><rect width="${MAPA.l}" height="${MAPA.a}" rx="26" fill="#fff"/></svg>`);
  const base = arte
    ? await sharp(arte).resize(MAPA.l, MAPA.a, { fit: "cover" }).png().toBuffer()
    : await sharp({ create: { width: MAPA.l, height: MAPA.a, channels: 4, background: tom(cor, 0.7) } }).png().toBuffer();
  t.pecas.push({ input: await sharp(base).composite([{ input: mascara, blend: "dest-in" }]).png().toBuffer(), left: MAPA.x, top: MAPA.y });
  // Os pinos (gota com o ícone do lugar), numa camada por cima da arte.
  const pinos = PINOS_DA_CIDADE[c.chave] ?? {};
  const camada: string[] = [];
  const icones: Peca[] = [];
  const R = 23;
  for (const lu of c.lugares) {
    const p = pinos[lu.slug];
    if (!p) continue;
    const cx = Math.round(MAPA.x + p[0] * esc);
    const cy = Math.max(MAPA.y + 66, Math.round(MAPA.y + p[1] * esc));
    const fundo = lu.marca === "loja" ? VERDE : lu.marca === "empresa" ? "#3E7CC4" : escuro;
    // A gota: o círculo em cima, a ponta no lugar exato.
    camada.push(
      `<ellipse cx="${cx}" cy="${cy + 2}" rx="9" ry="4" fill="#000" opacity="0.3"/>`,
      `<path d="M${cx},${cy} L${cx - 16},${cy - 24} A${R},${R} 0 1 1 ${cx + 16},${cy - 24} Z" fill="${fundo}" stroke="#FFFFFF" stroke-width="3"/>`,
      `<circle cx="${cx}" cy="${cy - 40}" r="${R - 4}" fill="#FFFFFF"/>`,
    );
    const ic = await icone(lu.emoji, 28);
    if (ic) icones.push({ input: ic, left: cx - 14, top: cy - 54 });
  }
  t.pecas.push({ input: Buffer.from(`<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">${camada.join("")}</svg>`), left: 0, top: 0 }, ...icones);
  // Faixa de baixo do mapa: a legenda das cores dos pinos.
  const yb = MAPA.y + MAPA.a + 14;
  let xb = MAPA.x + 6;
  for (const [corDoPino, nome] of [[VERDE, "loja"], ["#3E7CC4", "empresa"], [escuro, "lugar de RP"]] as const) {
    t.svg.push(`<circle cx="${xb + 10}" cy="${yb + 14}" r="10" fill="${corDoPino}" stroke="#FFFFFF" stroke-width="2.5"/>`);
    const r = await texto(nome, 20, escuro);
    t.pecas.push({ input: r.input, left: xb + 28, top: Math.round(yb + 14 - r.h / 2) });
    xb += r.w + 60;
  }
  if (c.aqui) {
    const r = await texto("Você está nesta cidade", 20, "#FFFFFF");
    t.svg.push(`<rect x="${MAPA.x + MAPA.l - r.w - 34}" y="${yb - 2}" width="${r.w + 34}" height="34" rx="17" fill="${VERDE}"/>`);
    t.pecas.push({ input: r.input, left: MAPA.x + MAPA.l - r.w - 17, top: yb + 4 });
  }
  // Coluna da direita: hora e status, a cidade e a legenda.
  await escreverDireita(t, c.hora, 20, escuro, 1072, 50);
  t.svg.push(sinal(1080, 52, escuro), bateria(1114, 52, escuro));
  t.svg.push(`<rect x="${COLUNA.x - 6}" y="80" width="${COLUNA.l + 12}" height="92" rx="22" fill="#FFFFFF" opacity="0.92"/>`);
  await escrever(t, c.nome, c.nome.length > 14 ? 25 : 32, escuro, COLUNA.x + 10, c.nome.length > 14 ? 94 : 88, COLUNA.l - 20);
  await escrever(t, `${c.jp} ・ ${c.lugares.length} lugares`, 19, t.suave, COLUNA.x + 11, 132, COLUNA.l - 20);
  const topo = 186;
  const fim = 630;
  const passo = Math.min(40, Math.floor((fim - topo) / Math.max(1, c.lugares.length)));
  const tam = passo >= 34 ? 21 : 18;
  const lado = passo >= 34 ? 28 : 24;
  t.svg.push(`<rect x="${COLUNA.x - 6}" y="${topo - 8}" width="${COLUNA.l + 12}" height="${fim - topo + 12}" rx="22" fill="#FFFFFF" opacity="0.85"/>`);
  for (const [n, lu] of c.lugares.entries()) {
    const y = topo + n * passo;
    const ic = await icone(lu.emoji, lado);
    if (ic) t.pecas.push({ input: ic, left: COLUNA.x + 6, top: y + Math.round((passo - lado) / 2) - 2 });
    const corNome = lu.marca === "loja" ? VERDE : lu.marca === "empresa" ? "#3E7CC4" : TINTA;
    const r = await linhaQueCabe(lu.nome, tam, COLUNA.l - lado - 24, corNome);
    t.pecas.push({ input: r.input, left: COLUNA.x + lado + 14, top: y + Math.round((passo - r.h) / 2) - 2 });
  }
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
      <rect x="${MAPA.x - 4}" y="${MAPA.y - 4}" width="${MAPA.l + 8}" height="${MAPA.a + 8}" rx="29" fill="#FFFFFF" opacity="0.9"/>
      ${sakura(COLUNA.x + COLUNA.l - 22, 126, 16, 20, tom(cor, 0.55), "#FFFFFF")}${brilho(COLUNA.x + COLUNA.l - 50, 96, 6, tom(cor, 0.3))}
      ${t.svg.join("")}
      <rect x="540" y="636" width="120" height="5" rx="2.5" fill="${escuro}" opacity="0.45"/>
    </g>
  </svg>`;
  return recortarDeitado(await sharp(Buffer.from(fundo)).composite(t.pecas).png().toBuffer());
}
