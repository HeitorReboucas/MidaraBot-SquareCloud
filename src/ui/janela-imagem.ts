// A JANELA DA VIAGEM (pedido do dono, 27/11/2026: "durante a viagem ir aparecendo uma tela de loading com a vista da janela,
// diferente pelo meio de transporte, como se fosse você olhando para a janela"). Um GIF deitado em loop:
//
//   - A PAISAGEM em camadas (o perto passa rápido, o longe fica): céu pela hora de Brasília (dia, pôr do sol, noite com as
//     luzes acesas), o horizonte e o caminho. Ela segue o ponto da viagem: no começo a cidade de onde saiu (o marco dela:
//     Skytree, castelo de Osaka, pagode de Kyoto...), no meio o caminho pela distância (perto = bairro; longe = arrozais e o
//     Monte Fuji; muito longe = o mar, o túnel do trem e a neve chegando a Sapporo) e no fim o horizonte do destino.
//   - A MOLDURA pelo transporte: trem (janela larga, cortina, parapeito com o copinho), ônibus (cortina franzida, barra
//     amarela, botão de parada), táxi (porta de trás, capa de renda, taxímetro), carros (janela do carona com o retrovisor
//     na cor pessoal; a minivan mais alta, o compacto menor, o de luxo baixo e de couro), bicicleta (ao ar livre: o guidão
//     e a cestinha no primeiro plano), moto (de lado, pela viseira do capacete; a esportiva escura), helicóptero (a bolha)
//     e jato (a janelinha com a asa e o mar de nuvens). Tudo de LADO, a janela do passageiro (pedido do dono). Com a arte
//     do lote 42 (`assets/janela/`, vidro transparente), ela entra no lugar da moldura desenhada.
//   - Um cartão com o trajeto, a barra de progresso e o "chega em".
//
// Só desenha: o que mostrar chega pronto de src/sistemas/viagem-telas.ts. `o.soltos` devolve os quadros (o trailer).

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { sakura, sorteador, tom } from "./banner.ts";
import { corDaTela, escrever, escreverDireita, icone, linhaQueCabe, type Peca, type Tela } from "./celular-kit.ts";

export const LARGURA_DA_JANELA = 1000;
export const ALTURA_DA_JANELA = 560;
const L = LARGURA_DA_JANELA;
const A = ALTURA_DA_JANELA;
/** Quadros do loop. */
const N = 20;

export type Janela =
  | "trem" | "onibus" | "taxi" | "compacto" | "carro" | "minivan" | "luxo"
  | "bicicleta" | "scooter" | "moto" | "moto_esportiva" | "helicoptero" | "jato";
export type DistanciaDaJanela = "perto" | "longe" | "muito";
/** O que aparece lá fora agora. */
export type Trecho = "origem" | "caminho" | "tunel" | "destino";
export type PeriodoDoDia = "dia" | "tarde" | "noite";

export interface VistaDaJanela {
  janela: Janela;
  origem: { chave: string; nome: string };
  destino: { chave: string; nome: string };
  distancia: DistanciaDaJanela;
  /** 0 = acabou de sair, 1 = chegou. */
  progresso: number;
  /** Hora de Brasília (0-23). */
  hora: number;
  /** Emoji do transporte (o cartão e a barra). */
  emoji: string;
  /** "Indo para Kyoto". */
  titulo: string;
  /** "Trem ・ chega em 12 min". */
  linha: string;
  /** O valor no taxímetro (só táxi). */
  taximetro?: string;
  /** Chegou na hora (aeronave): a barra cheia e "chegou". */
  chegou?: boolean;
  /** A estação lá fora; sem ela, a do Japão hoje (`estacaoDa`). Para o futuro chat do clima mandar. */
  estacao?: Estacao;
}

/** Inverno (dezembro a fevereiro no Japão, onde o RP se passa) ou o resto do ano. */
export type Estacao = "inverno" | "resto";
export function estacaoDa(quando: Date): Estacao {
  // O mês no Japão (UTC+9).
  const mes = new Date(quando.getTime() + 9 * 3600_000).getUTCMonth() + 1;
  return mes === 12 || mes <= 2 ? "inverno" : "resto";
}

export interface Animacao { soltos?: boolean }
export interface JanelaDesenhada { imagem: Buffer; quadros?: { png: Buffer; ms: number }[] }

/** A janela pelo transporte (o ID do modelo ou do público); o resto cai pela classe. */
export function janelaDoMeio(meio: string, classe?: string): Janela {
  const direto: Record<string, Janela> = {
    trem: "trem", onibus: "onibus", taxi: "taxi", bicicleta: "bicicleta", scooter: "scooter", moto: "moto", moto_esportiva: "moto_esportiva",
    carro_compacto: "compacto", carro: "carro", minivan: "minivan", esportivo_luxo: "luxo", helicoptero: "helicoptero", jato: "jato",
  };
  if (direto[meio]) return direto[meio]!;
  return ({ bicicleta: "bicicleta", moto: "moto", carro: "carro", aeronave: "jato" } as Record<string, Janela>)[classe ?? ""] ?? "trem";
}

export function periodoDa(hora: number): PeriodoDoDia {
  if (hora >= 7 && hora <= 16) return "dia";
  if (hora === 5 || hora === 6 || hora === 17 || hora === 18) return "tarde";
  return "noite";
}

/** O trecho pelo progresso: a cidade de saída no primeiro quarto, a de chegada no último, o caminho no meio (com o túnel do trem a Sapporo). */
export function trechoDa(v: Pick<VistaDaJanela, "janela" | "progresso" | "distancia" | "chegou">): Trecho {
  if (v.chegou || v.janela === "jato" || v.janela === "helicoptero") return "destino";
  if (v.progresso < 0.25) return "origem";
  if (v.progresso > 0.75) return "destino";
  if (v.janela === "trem" && v.distancia === "muito" && v.progresso > 0.42 && v.progresso < 0.58) return "tunel";
  return "caminho";
}

/** Neve lá fora: em Sapporo e no caminho que chega perto dela. */
function temNeve(v: VistaDaJanela, trecho: Trecho): boolean {
  if (trecho === "tunel") return false;
  if (trecho === "origem") return v.origem.chave === "sapporo";
  if (trecho === "destino") return v.destino.chave === "sapporo";
  if (v.distancia !== "muito") return false;
  return (v.destino.chave === "sapporo" && v.progresso > 0.55) || (v.origem.chave === "sapporo" && v.progresso < 0.45);
}

/** Para que lado o veículo anda, pela arte da janela (29/11/2026, o dono viu a paisagem passando ao contrário): nos carros o
 *  retrovisor e o painel ficam à esquerda, no táxi o banco da frente, e no trem a poltrona aparece de frente, virada para a
 *  esquerda. Então eles vão para a ESQUERDA e a paisagem passa da esquerda para a direita. Nas outras a arte não mostra a
 *  frente e fica como sempre foi (o veículo vai para a direita). Arte nova de janela: confira para onde fica a frente. */
const VAI_PARA_A_ESQUERDA: ReadonlySet<Janela> = new Set<Janela>(["trem", "taxi", "compacto", "carro", "luxo"]);
export function sentidoDaJanela(j: Janela): "esquerda" | "direita" {
  return VAI_PARA_A_ESQUERDA.has(j) ? "esquerda" : "direita";
}

/** Quanto tempo cada quadro fica: o transporte rápido passa mais depressa. */
const DEMORA: Record<Janela, number> = {
  trem: 60, onibus: 85, taxi: 70, compacto: 75, carro: 70, minivan: 80, luxo: 45,
  bicicleta: 130, scooter: 95, moto: 70, moto_esportiva: 50, helicoptero: 110, jato: 130,
};

// ---------------- Luz (as cores pela hora) ----------------

interface Luz {
  periodo: PeriodoDoDia;
  ceu: [string, string, string];
  serra: string;
  serraLonge: string;
  chao: string;
  chaoLonge: string;
  predios: string[];
  telhado: string;
  acesa: string;
  /** Chance de uma janela de prédio estar acesa. */
  acesas: number;
  poste: string;
  fio: string;
  arvore: string;
  mar: [string, string];
  estrada: string;
}

function luzDa(periodo: PeriodoDoDia, neve: boolean): Luz {
  const base: Record<PeriodoDoDia, Luz> = {
    dia: {
      periodo, ceu: ["#6EBFEF", "#A9DDF6", "#E4F5FC"], serra: "#8FB3D4", serraLonge: "#B7CFE5", chao: "#9CCB86", chaoLonge: "#B5D79E",
      predios: ["#F4E6EC", "#E4D6E2", "#D7E2EE", "#F6EEE1", "#E9DCCB"], telhado: "#5F7288", acesa: "#FFF3C4", acesas: 0.05,
      poste: "#8D8A93", fio: "#4D4A55", arvore: "#5FA867", mar: ["#4FA6D8", "#8FD0EE"], estrada: "#8E8C96",
    },
    tarde: {
      periodo, ceu: ["#8C7BD0", "#F09C8A", "#FCD6A8"], serra: "#9A7BA8", serraLonge: "#C49BB0", chao: "#A89A74", chaoLonge: "#C2AE86",
      predios: ["#D9B7C2", "#C9A6BA", "#BBA8C4", "#E0BFAF", "#CFAE9F"], telhado: "#5B4B66", acesa: "#FFD98A", acesas: 0.25,
      poste: "#6E6274", fio: "#3E3546", arvore: "#6E8A5A", mar: ["#7C79B8", "#F2A98F"], estrada: "#7C7280",
    },
    noite: {
      periodo, ceu: ["#121741", "#262C66", "#3D4485"], serra: "#2A2F5C", serraLonge: "#353B6E", chao: "#1F2A40", chaoLonge: "#27324C",
      predios: ["#2C3163", "#353A70", "#262A57", "#30345F", "#3A3F78"], telhado: "#1B1E3D", acesa: "#FFD683", acesas: 0.42,
      poste: "#3A3C55", fio: "#1A1B2E", arvore: "#213A3A", mar: ["#1B2457", "#2E3A78"], estrada: "#34364A",
    },
  };
  const l = base[periodo];
  if (!neve) return l;
  return { ...l, chao: periodo === "noite" ? "#B9C3DC" : "#F2F5FA", chaoLonge: periodo === "noite" ? "#A6B0CC" : "#E3EAF3", arvore: periodo === "noite" ? "#3B5356" : "#7E9E92" };
}

// ---------------- Peças da paisagem ----------------

/** Céu (estático): o degradê, o sol ou a lua, estrelas e nuvens. */
function ceu(l: Luz, H: number, semente: string, a: ArtesDoCeu = { nuvens: [] }): string {
  const r = sorteador(`${semente}:ceu`);
  const partes = [
    `<defs><linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${l.ceu[0]}"/><stop offset="0.55" stop-color="${l.ceu[1]}"/><stop offset="1" stop-color="${l.ceu[2]}"/></linearGradient>
      <radialGradient id="aura"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.75"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
      <radialGradient id="brasa"><stop offset="0" stop-color="#FFD3A0" stop-opacity="0.7"/><stop offset="0.45" stop-color="#FFC59A" stop-opacity="0.35"/><stop offset="1" stop-color="#FFB8A0" stop-opacity="0"/></radialGradient></defs>`,
    `<rect width="${L}" height="${A}" fill="url(#ceu)"/>`,
  ];
  if (l.periodo === "dia") partes.push(`<circle cx="790" cy="96" r="90" fill="url(#aura)"/>` + (a.sol ? imagem(a.sol, 790, 96, 104) : `<circle cx="790" cy="96" r="36" fill="#FFF6CF"/>`));
  // O pôr do sol: o brilho em degradê (sem borda) e o sol mais alto, para aparecer acima da paisagem.
  if (l.periodo === "tarde") partes.push(`<circle cx="640" cy="${H - 70}" r="200" fill="url(#brasa)"/>` + (a.solPoente ? imagem(a.solPoente, 640, H - 70, 130) : `<circle cx="640" cy="${H - 34}" r="54" fill="#FFB27A"/>`));
  if (l.periodo === "noite") {
    for (let k = 0; k < 70; k++) partes.push(`<circle cx="${(r() * L).toFixed(0)}" cy="${(r() * (H - 40)).toFixed(0)}" r="${(0.8 + r() * 1.6).toFixed(1)}" fill="#FFFFFF" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`);
    partes.push(`<circle cx="780" cy="92" r="60" fill="url(#aura)" opacity="0.5"/>` + (a.lua ? imagem(a.lua, 780, 92, 84) : `<path d="M780 58 a34 34 0 1 0 26 58 a28 28 0 1 1 -26 -58 z" fill="#FFF2CF"/>`));
  }
  if (l.periodo !== "noite") {
    const nuvem = (x: number, y: number, s: number, k: number) => {
      const arte = a.nuvens.length ? a.nuvens[k % a.nuvens.length]! : null;
      if (arte) return `<g opacity="${l.periodo === "dia" ? 0.95 : 0.8}">${imagem(arte, x + 30, y, 150 * s)}</g>`;
      return `<g transform="translate(${x} ${y}) scale(${s})" fill="#FFFFFF" opacity="${l.periodo === "dia" ? 0.85 : 0.55}"><circle cx="0" cy="0" r="26"/><circle cx="30" cy="-12" r="32"/><circle cx="64" cy="-2" r="24"/><rect x="-10" y="-2" width="86" height="24" rx="12"/></g>`;
    };
    for (let k = 0; k < 4; k++) partes.push(nuvem(80 + k * 240 + r() * 80, 60 + r() * 90, 0.7 + r() * 0.6, k));
  }
  return partes.join("");
}

/** Janelinhas de prédio (acesas pela hora). */
function janelasDoPredio(x: number, y: number, w: number, h: number, l: Luz, r: () => number): string {
  const s: string[] = [];
  for (let yy = y + 10; yy < y + h - 12; yy += 16) {
    for (let xx = x + 7; xx < x + w - 9; xx += 13) {
      const acesa = r() < l.acesas;
      s.push(`<rect x="${xx}" y="${yy}" width="6" height="8" rx="1.5" fill="${acesa ? l.acesa : "#FFFFFF"}" opacity="${acesa ? 0.95 : l.periodo === "noite" ? 0.06 : 0.35}"/>`);
    }
  }
  return s.join("");
}

/** O marco de cada cidade, em pé na linha `base`, centrado em x. */
function marco(cidade: string, x: number, base: number, l: Luz, neve: boolean): string {
  const noite = l.periodo === "noite";
  const longe = l.serraLonge;
  const fundoCidade = (n: number, alt: number) => {
    const r = sorteador(`${cidade}:fundo`);
    return Array.from({ length: n }, (_, k) => {
      const w = 34 + r() * 50;
      const h = 40 + r() * alt;
      const xx = x - 420 + k * (840 / n) + r() * 20;
      return `<rect x="${xx.toFixed(0)}" y="${(base - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="${longe}"/>`;
    }).join("");
  };
  const luzinha = (cx: number, cy: number) => (noite ? `<circle cx="${cx}" cy="${cy}" r="3.5" fill="#FF6B6B"/>` : "");
  switch (cidade) {
    case "tokyo": {
      const sky = `<path d="M${x - 16} ${base} L${x - 5} ${base - 240} L${x + 5} ${base - 240} L${x + 16} ${base} Z" fill="${noite ? "#5A64A8" : "#DCE4EE"}"/>` +
        `<rect x="${x - 17}" y="${base - 150}" width="34" height="12" rx="4" fill="${noite ? "#8C95D8" : "#B9C5D6"}"/><rect x="${x - 12}" y="${base - 196}" width="24" height="9" rx="3" fill="${noite ? "#8C95D8" : "#B9C5D6"}"/>` +
        `<path d="M${x} ${base - 240} V${base - 290}" stroke="${noite ? "#8C95D8" : "#B9C5D6"}" stroke-width="3"/>${luzinha(x, base - 292)}`;
      const tx = x + 190;
      const torre = `<path d="M${tx - 44} ${base} L${tx - 6} ${base - 160} L${tx + 6} ${base - 160} L${tx + 44} ${base} Z" fill="${noite ? "#E8734E" : "#E8603C"}"/>` +
        `<path d="M${tx - 30} ${base - 60} H${tx + 30} M${tx - 20} ${base - 100} H${tx + 20}" stroke="#FFFFFF" stroke-width="5" opacity="0.85"/>` +
        `<rect x="${tx - 14}" y="${base - 112}" width="28" height="10" fill="#FFFFFF"/><path d="M${tx} ${base - 160} V${base - 196}" stroke="#E8603C" stroke-width="3"/>${luzinha(tx, base - 198)}`;
      return fundoCidade(12, 90) + sky + torre;
    }
    case "yokohama": {
      const torre = `<path d="M${x - 34} ${base} L${x - 26} ${base - 210} L${x + 26} ${base - 210} L${x + 34} ${base} Z" fill="${noite ? "#4E5694" : "#D5DEEA"}"/><rect x="${x - 22}" y="${base - 226}" width="44" height="18" fill="${noite ? "#5E67A8" : "#C2CCDB"}"/>` +
        `<path d="M${x - 10} ${base - 200} V${base - 10}" stroke="#FFFFFF" stroke-width="3" opacity="0.4"/>`;
      const rx = x + 200;
      const ry = base - 92;
      const raios = Array.from({ length: 12 }, (_, k) => {
        const a = (k * Math.PI) / 6;
        return `<path d="M${rx} ${ry} L${(rx + Math.cos(a) * 78).toFixed(1)} ${(ry + Math.sin(a) * 78).toFixed(1)}" stroke="${noite ? "#9AE0FF" : "#FFFFFF"}" stroke-width="2"/><circle cx="${(rx + Math.cos(a) * 80).toFixed(1)}" cy="${(ry + Math.sin(a) * 80).toFixed(1)}" r="6" fill="${noite ? ["#FF8FB8", "#9AE0FF", "#FFE08A"][k % 3] : "#F59BB8"}"/>`;
      }).join("");
      const roda = `<circle cx="${rx}" cy="${ry}" r="80" fill="none" stroke="${noite ? "#9AE0FF" : "#FFFFFF"}" stroke-width="5"/>${raios}<path d="M${rx - 30} ${base} L${rx} ${ry} L${rx + 30} ${base}" stroke="${noite ? "#7880C0" : "#C9D2DE"}" stroke-width="7" fill="none"/>`;
      return fundoCidade(10, 80) + torre + roda;
    }
    case "osaka": {
      const cor = noite ? "#C9CDE8" : "#FFFFFF";
      const verde = noite ? "#3F6E78" : "#5E9C8A";
      const andar = (y: number, w: number, h: number) => `<rect x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" fill="${cor}"/><path d="M${x - w / 2 - 18} ${y - h} Q${x} ${y - h - 22} ${x + w / 2 + 18} ${y - h} L${x + w / 2 + 6} ${y - h + 6} L${x - w / 2 - 6} ${y - h + 6} Z" fill="${verde}"/>`;
      const castelo = `<path d="M${x - 110} ${base} L${x - 86} ${base - 54} H${x + 86} L${x + 110} ${base} Z" fill="${noite ? "#4A4F75" : "#9C9AA6"}"/>` +
        andar(base - 54, 150, 36) + andar(base - 96, 120, 30) + andar(base - 132, 92, 26) + andar(base - 164, 64, 22) +
        `<circle cx="${x - 22}" cy="${base - 192}" r="5" fill="#F0C14B"/><circle cx="${x + 22}" cy="${base - 192}" r="5" fill="#F0C14B"/>`;
      return fundoCidade(12, 100) + castelo;
    }
    case "kyoto": {
      const morros = `<path d="M${x - 520} ${base} Q${x - 360} ${base - 120} ${x - 200} ${base - 40} Q${x - 60} ${base - 150} ${x + 120} ${base - 60} Q${x + 300} ${base - 140} ${x + 520} ${base} Z" fill="${longe}"/>`;
      const escura = noite ? "#2A2140" : "#5B3A3A";
      const pagode = Array.from({ length: 5 }, (_, k) => {
        const y = base - k * 38;
        const w = 120 - k * 16;
        return `<rect x="${x - w / 2 + 16}" y="${y - 30}" width="${w - 32}" height="30" fill="${noite ? "#5A4A70" : "#B98A6A"}"/><path d="M${x - w / 2 - 14} ${y - 26} Q${x} ${y - 42} ${x + w / 2 + 14} ${y - 26} L${x + w / 2} ${y - 20} L${x - w / 2} ${y - 20} Z" fill="${escura}"/>`;
      }).join("") + `<path d="M${x} ${base - 190} V${base - 236}" stroke="${escura}" stroke-width="5"/>`;
      const tx = x + 210;
      const torii = `<rect x="${tx - 44}" y="${base - 90}" width="10" height="90" fill="#E2533D"/><rect x="${tx + 34}" y="${base - 90}" width="10" height="90" fill="#E2533D"/>` +
        `<path d="M${tx - 66} ${base - 100} Q${tx} ${base - 108} ${tx + 66} ${base - 100} L${tx + 60} ${base - 88} H${tx - 60} Z" fill="#E2533D"/><rect x="${tx - 50}" y="${base - 76}" width="100" height="8" fill="#E2533D"/>`;
      return morros + pagode + torii;
    }
    case "sapporo": {
      const serra = `<path d="M${x - 520} ${base} L${x - 330} ${base - 150} L${x - 200} ${base - 70} L${x - 40} ${base - 190} L${x + 140} ${base - 80} L${x + 300} ${base - 170} L${x + 520} ${base} Z" fill="${longe}"/>` +
        `<path d="M${x - 330} ${base - 150} L${x - 290} ${base - 118} L${x - 360} ${base - 124} Z M${x - 40} ${base - 190} L${x + 6} ${base - 150} L${x - 84} ${base - 154} Z M${x + 300} ${base - 170} L${x + 346} ${base - 132} L${x + 254} ${base - 136} Z" fill="#FFFFFF" opacity="0.95"/>`;
      const tx = x + 150;
      const tv = `<path d="M${tx - 36} ${base} L${tx - 6} ${base - 150} L${tx + 6} ${base - 150} L${tx + 36} ${base} Z" fill="${noite ? "#E0784E" : "#D9653F"}"/><rect x="${tx - 22}" y="${base - 96}" width="44" height="22" rx="3" fill="#FFFFFF"/>` +
        `<rect x="${tx - 16}" y="${base - 91}" width="32" height="12" rx="2" fill="${noite ? "#6BE38A" : "#2E3A4A"}"/><path d="M${tx} ${base - 150} V${base - 182}" stroke="#D9653F" stroke-width="3"/>${luzinha(tx, base - 184)}`;
      return serra + (neve ? "" : "") + tv;
    }
    default: {
      // Hanazono (cidade do interior, inventada): morros verdes, a torre do relógio e as cerejeiras.
      const morros = `<path d="M${x - 520} ${base} Q${x - 300} ${base - 130} ${x - 80} ${base - 50} Q${x + 140} ${base - 140} ${x + 520} ${base - 20} V${base} Z" fill="${longe}"/>`;
      const torre = `<rect x="${x - 18}" y="${base - 130}" width="36" height="130" fill="${noite ? "#5A5F95" : "#F4E3D3"}"/><path d="M${x - 26} ${base - 130} L${x} ${base - 168} L${x + 26} ${base - 130} Z" fill="${noite ? "#2E3266" : "#B85C6E"}"/>` +
        `<circle cx="${x}" cy="${base - 104}" r="12" fill="#FFFFFF"/><path d="M${x} ${base - 104} V${base - 112} M${x} ${base - 104} H${x + 7}" stroke="#4A3B47" stroke-width="2.5"/>`;
      const flores = [x - 230, x - 160, x + 120, x + 240].map((fx, k) => `<g opacity="${noite ? 0.6 : 0.95}"><circle cx="${fx}" cy="${base - 40 - (k % 2) * 10}" r="${36 + (k % 2) * 8}" fill="#F6B3CC"/><circle cx="${fx + 24}" cy="${base - 50}" r="26" fill="#F9C9DA"/></g>`).join("");
      return morros + flores + torre;
    }
  }
}

/** O Monte Fuji (o caminho longe). */
const fuji = (x: number, base: number, l: Luz) =>
  `<path d="M${x - 360} ${base} L${x - 56} ${base - 230} Q${x} ${base - 250} ${x + 56} ${base - 230} L${x + 360} ${base} Z" fill="${l.serra}"/>` +
  `<path d="M${x - 56} ${base - 230} Q${x} ${base - 250} ${x + 56} ${base - 230} L${x + 104} ${base - 194} L${x + 70} ${base - 182} L${x + 40} ${base - 198} L${x + 10} ${base - 180} L${x - 22} ${base - 200} L${x - 56} ${base - 184} L${x - 104} ${base - 194} Z" fill="#FFFFFF" opacity="${l.periodo === "noite" ? 0.75 : 0.97}"/>`;

/** O que fica ao longe (estático): o marco da cidade, a serra, o Fuji ou o mar, e o chão até a borda de baixo. */
function horizonte(trecho: Trecho, cidade: string, v: VistaDaJanela, l: Luz, H: number, neve: boolean): string {
  if (trecho === "tunel") return `<rect width="${L}" height="${A}" fill="#17151D"/>`;
  const chao = `<rect y="${H}" width="${L}" height="${A - H}" fill="${l.chao}"/><rect y="${H}" width="${L}" height="14" fill="${l.chaoLonge}"/>`;
  if (trecho !== "caminho") return marco(cidade, 560, H, l, neve) + chao;
  if (v.distancia === "longe") {
    return `<path d="M0 ${H} Q200 ${H - 70} 420 ${H - 20} V${H} Z" fill="${l.serraLonge}"/>` + fuji(600, H, l) + chao;
  }
  if (v.distancia === "muito") {
    const brilhos = l.periodo === "noite" ? "" : Array.from({ length: 14 }, (_, k) => `<rect x="${520 + (k % 5) * 34 - k * 3}" y="${H + 8 + k * 9}" width="${40 - k}" height="3" rx="1.5" fill="#FFFFFF" opacity="0.5"/>`).join("");
    return `<path d="M60 ${H} Q130 ${H - 30} 210 ${H} Z M760 ${H} Q840 ${H - 44} 930 ${H} Z" fill="${l.serraLonge}"/>` +
      `<defs><linearGradient id="mar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${l.mar[1]}"/><stop offset="1" stop-color="${l.mar[0]}"/></linearGradient></defs>` +
      `<rect y="${H}" width="${L}" height="${A - H}" fill="url(#mar)"/>${brilhos}`;
  }
  return `<path d="M0 ${H} Q160 ${H - 90} 360 ${H - 30} Q560 ${H - 110} 760 ${H - 40} Q900 ${H - 80} ${L} ${H - 30} V${H} Z" fill="${l.serraLonge}"/>` + chao;
}

/** Repete uma faixa de largura `T` (desenhada por `tile(dx)`) cobrindo L + T, para recortar em qualquer ponto. */
const repetir = (T: number, tile: (dx: number) => string) => Array.from({ length: Math.ceil(L / T) + 3 }, (_, k) => tile((k - 1) * T)).join("");

/** A faixa do meio (passa devagar): prédios, casas, arrozais, ondas ou as nervuras do túnel. Largura T. */
function faixaDoMeio(trecho: Trecho, cidade: string, v: VistaDaJanela, l: Luz, H: number, T: number, neve: boolean): string {
  const r0 = `${cidade}:${trecho}:${v.distancia}`;
  const chao = H + 78;
  if (trecho === "tunel") {
    return repetir(T, (dx) => Array.from({ length: 5 }, (_, k) => `<rect x="${dx + k * (T / 5)}" y="0" width="16" height="${A}" fill="#24212C"/><rect x="${dx + k * (T / 5) + 16}" y="0" width="3" height="${A}" fill="#34303D"/>`).join(""));
  }
  if (trecho === "caminho" && v.distancia === "muito") {
    const ondas = (dx: number) => {
      const r = sorteador(`${r0}:ondas`);
      return Array.from({ length: 16 }, () => {
        const x = dx + r() * T;
        const y = H + 24 + r() * (A - H - 40);
        const w = 24 + r() * 40;
        return `<path d="M${x.toFixed(0)} ${y.toFixed(0)} q${(w / 2).toFixed(0)} -8 ${w.toFixed(0)} 0" stroke="#FFFFFF" stroke-width="3" fill="none" opacity="${l.periodo === "noite" ? 0.25 : 0.55}" stroke-linecap="round"/>`;
      }).join("") + `<path d="M${dx + T * 0.6} ${chao + 20} q30 -34 70 -20 q26 8 34 20 Z" fill="${l.serra}"/>`;
    };
    return repetir(T, ondas);
  }
  if (trecho === "caminho" && v.distancia === "longe") {
    const campo = (dx: number) => {
      const r = sorteador(`${r0}:campo`);
      const faixas = Array.from({ length: 5 }, (_, k) => `<rect x="${dx}" y="${H + 14 + k * 22}" width="${T}" height="22" fill="${k % 2 ? l.chaoLonge : l.chao}"/>`).join("");
      const diques = Array.from({ length: 6 }, (_, k) => `<path d="M${dx + k * (T / 6)} ${H + 14} L${dx + k * (T / 6) - 30} ${H + 124}" stroke="${tom(l.chao, -0.15)}" stroke-width="3"/>`).join("");
      const agua = l.periodo === "noite" ? "" : `<rect x="${dx + 60}" y="${H + 40}" width="140" height="10" rx="5" fill="#FFFFFF" opacity="0.35"/>`;
      const casa = (x: number) => `<rect x="${x}" y="${H + 40}" width="56" height="34" fill="${l.predios[3]}"/><path d="M${x - 8} ${H + 42} L${x + 28} ${H + 16} L${x + 64} ${H + 42} Z" fill="${neve ? "#FFFFFF" : l.telhado}"/>`;
      const arvores = Array.from({ length: 3 }, () => {
        const x = dx + r() * T;
        return `<circle cx="${x.toFixed(0)}" cy="${H + 30}" r="${(14 + r() * 10).toFixed(0)}" fill="${l.arvore}"/>`;
      }).join("");
      return faixas + diques + agua + casa(dx + 300) + arvores;
    };
    return repetir(T, campo);
  }
  if (trecho === "caminho") {
    // Perto: o bairro de casas baixas, árvores e cerejeiras.
    const bairro = (dx: number) => {
      const r = sorteador(`${r0}:bairro`);
      const s: string[] = [];
      for (let x = 0; x < T; x += 70 + Math.floor(r() * 30)) {
        const w = 56 + r() * 30;
        const h = 40 + r() * 34;
        const cor = l.predios[Math.floor(r() * l.predios.length)]!;
        const xx = dx + x;
        if (r() < 0.3) {
          s.push(`<rect x="${xx + w / 2 - 4}" y="${chao - 40}" width="8" height="40" fill="#7A5A48"/><circle cx="${xx + w / 2}" cy="${chao - 58}" r="30" fill="${r() < 0.5 ? "#F6B3CC" : l.arvore}"/>`);
          continue;
        }
        s.push(`<rect x="${xx}" y="${chao - h}" width="${w}" height="${h}" fill="${cor}"/><path d="M${xx - 8} ${chao - h + 2} L${xx + w / 2} ${chao - h - 24} L${xx + w + 8} ${chao - h + 2} Z" fill="${neve ? "#FFFFFF" : l.telhado}"/>`,
          `<rect x="${xx + 10}" y="${chao - h + 12}" width="12" height="12" fill="${r() < l.acesas * 1.5 ? l.acesa : "#FFFFFF"}" opacity="0.8"/>`);
      }
      return s.join("") + `<rect x="${dx}" y="${chao}" width="${T}" height="${A - chao}" fill="${l.chao}"/>`;
    };
    return repetir(T, bairro);
  }
  // Cidade: a fileira de prédios com janelas.
  const predios = (dx: number) => {
    const r = sorteador(`${r0}:predios`);
    const s: string[] = [];
    for (let x = 0; x < T; ) {
      const w = 46 + Math.floor(r() * 50);
      const h = 60 + Math.floor(r() * 120);
      const cor = l.predios[Math.floor(r() * l.predios.length)]!;
      s.push(`<rect x="${dx + x}" y="${chao - h}" width="${w}" height="${h}" fill="${cor}"/>`, janelasDoPredio(dx + x, chao - h, w, h, l, r));
      if (neve) s.push(`<rect x="${dx + x}" y="${chao - h - 4}" width="${w}" height="7" rx="3" fill="#FFFFFF"/>`);
      x += w + 4 + Math.floor(r() * 10);
    }
    return s.join("") + `<rect x="${dx}" y="${chao}" width="${T}" height="${A - chao}" fill="${l.chao}"/>`;
  };
  return repetir(T, predios);
}

/** A faixa de perto (passa rápido): os postes com os fios, a catenária do trem, a mureta, as luzes do túnel. Largura T. */
/** O chão da frente (com a arte das paisagens): cobre da faixa do meio até a borda e corre junto com os postes, para nada
 *  parado aparecer embaixo (pedido do dono). Trilho (brita e dormentes), rua (grama e calçada), mar (a mureta da beira-mar:
 *  o mar fica do outro lado) e neve (o barranco). */
export type ChaoDaFrente = "trilho" | "rua" | "estrada" | "mar" | "neve";
function chaoDaFrente(tipo: ChaoDaFrente, l: Luz, dx: number, T: number, y0: number): string {
  const f = l.periodo === "noite" ? -0.55 : l.periodo === "tarde" ? -0.15 : 0;
  const c = (cor: string) => (f ? tom(cor, f) : cor);
  const h = A - y0;
  const r = sorteador(`chao:${tipo}`);
  switch (tipo) {
    case "trilho": {
      const pedras = Array.from({ length: 26 }, () => `<circle cx="${(dx + r() * T).toFixed(0)}" cy="${(y0 + 22 + r() * (h - 22)).toFixed(0)}" r="${(2 + r() * 3).toFixed(1)}" fill="${c("#B3A89C")}"/>`).join("");
      const dormentes = [0, 50, 100, 150].map((x) => `<rect x="${dx + x + 8}" y="${y0 + 22}" width="30" height="${h}" fill="${c("#6E5444")}" opacity="0.55"/>`).join("");
      return `<rect x="${dx}" y="${y0}" width="${T}" height="${h}" fill="${c("#8C8178")}"/>${dormentes}${pedras}` +
        `<rect x="${dx}" y="${y0}" width="${T}" height="14" fill="${c(l.chao)}"/><rect x="${dx}" y="${y0 + 30}" width="${T}" height="7" fill="${c("#C9CDD6")}"/><rect x="${dx}" y="${y0 + 30}" width="${T}" height="2" fill="#FFFFFF" opacity="${f ? 0.2 : 0.6}"/>`;
    }
    case "rua":
    case "estrada": {
      const tufos = Array.from({ length: 7 }, () => { const x = dx + r() * T; return `<path d="M${x.toFixed(0)} ${y0 + 16} l4 -12 l3 12 l4 -9 l3 9 z" fill="${c(tom(l.chao, -0.2))}"/>`; }).join("");
      return `<rect x="${dx}" y="${y0}" width="${T}" height="${h}" fill="${c("#C9C4BE")}"/><rect x="${dx}" y="${y0}" width="${T}" height="18" fill="${c(l.chao)}"/>${tufos}` +
        `<rect x="${dx}" y="${y0 + 18}" width="${T}" height="6" fill="${c("#E8E4DE")}"/><path d="M${dx + 2} ${y0 + 24} V${A} M${dx + T / 2} ${y0 + 24} V${A}" stroke="${c("#AFA9A2")}" stroke-width="3"/>`;
    }
    case "mar": {
      const ralos = [40, 140].map((x) => `<rect x="${dx + x}" y="${y0 + 40}" width="16" height="9" rx="4" fill="${c("#7D766E")}"/>`).join("");
      return `<rect x="${dx}" y="${y0}" width="${T}" height="${h}" fill="${c("#BDB4A6")}"/><rect x="${dx}" y="${y0}" width="${T}" height="16" fill="${c("#DCD5C8")}"/>` +
        `<rect x="${dx}" y="${y0 + 16}" width="${T}" height="4" fill="${c("#9C9386")}"/><path d="M${dx + 1} ${y0 + 20} V${A} M${dx + T / 2} ${y0 + 20} V${A}" stroke="${c("#A39A8D")}" stroke-width="3"/>${ralos}`;
    }
    case "neve": {
      return `<rect x="${dx}" y="${y0 + 10}" width="${T}" height="${h}" fill="${c("#F4F7FB")}"/><path d="M${dx} ${y0 + 14} Q${dx + T / 4} ${y0 - 4} ${dx + T / 2} ${y0 + 12} Q${dx + (3 * T) / 4} ${y0 - 6} ${dx + T} ${y0 + 14} V${y0 + 30} H${dx} Z" fill="${c("#FFFFFF")}"/>` +
        `<path d="M${dx + 20} ${y0 + 40} q30 8 60 0 M${dx + 110} ${y0 + 60} q30 8 60 0" stroke="${c("#C9D6E8")}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    }
  }
}

/** `a.chao` = o chão da frente vem da arte, numa camada própria (então aqui não se desenha o chão). */
function faixaDePerto(trecho: Trecho, janela: Janela, l: Luz, T: number, chao?: { y: number; tipo: ChaoDaFrente }, a: ArtesDePerto = {}): string {
  const solo = (dx: number) => (chao && !a.chao ? chaoDaFrente(chao.tipo, l, dx, T, chao.y) : "");
  const fio = (x1: number, y: number, cai: number, w: number) => `<path d="M${x1} ${y} Q${x1 + T / 2} ${y + cai} ${x1 + T} ${y}" stroke="${l.fio}" stroke-width="${w}" fill="none"/>`;
  if (trecho === "tunel") {
    return repetir(T, (dx) => `<ellipse cx="${dx + T / 2}" cy="120" rx="58" ry="7" fill="#FFB65C" opacity="0.95"/><ellipse cx="${dx + T / 2}" cy="120" rx="90" ry="16" fill="#FF9A3C" opacity="0.25"/>`);
  }
  if (janela === "helicoptero" || janela === "jato") return "";
  if (janela === "trem") {
    return repetir(T, (dx) => {
      const x = dx + 40;
      // A arte do mastro (lote 47): o eixo a 16 px da esquerda, os isoladores do braço terminam em (86, 42).
      const mastro = a.posteTrem
        ? `<image href="${a.posteTrem.uri}" x="${x - 16}" y="30" width="${a.posteTrem.w}" height="${a.posteTrem.h}"/>` + fio(x + 86, 52, 40, 2.5) + fio(x + 70, 72, 48, 3)
        : `<rect x="${x}" y="30" width="10" height="400" fill="${l.poste}"/><rect x="${x - 30}" y="46" width="70" height="8" fill="${l.poste}"/>` + fio(x, 62, 34, 3) + fio(x, 84, 26, 2);
      return solo(dx) + mastro +
        (chao ? "" : `<rect x="${dx}" y="402" width="${T}" height="40" fill="${tom(l.poste, -0.2)}"/><path d="M${dx} 410 H${dx + T}" stroke="${tom(l.poste, 0.3)}" stroke-width="2" opacity="0.6"/>`);
    });
  }
  // Rua: o poste de concreto japonês com os fios e a mureta.
  return repetir(T, (dx) => {
    const x = dx + 60;
    // A arte do poste (lote 47): o eixo a 44 px da esquerda; isoladores de cima em ±39 (y 67), o de baixo em −36 (y 112).
    const poste = a.posteRua
      ? `<image href="${a.posteRua.uri}" x="${x - 44}" y="50" width="${a.posteRua.w}" height="${a.posteRua.h}"/>` + fio(x - 39, 67, 62, 2.5) + fio(x + 39, 67, 54, 2.5) + fio(x - 36, 112, 50, 2)
      : `<rect x="${x}" y="50" width="12" height="380" fill="${l.poste}"/><rect x="${x - 20}" y="80" width="52" height="7" fill="${l.poste}"/><rect x="${x + 12}" y="120" width="16" height="22" rx="4" fill="${tom(l.poste, 0.15)}"/>` + fio(x, 84, 36, 2.5) + fio(x, 98, 30, 2);
    const mureta = a.mureta
      ? Array.from({ length: Math.round(T / 100) }, (_, k) => `<image href="${a.mureta!.uri}" x="${dx + k * (T / Math.round(T / 100))}" y="380" width="${T / Math.round(T / 100)}" height="${a.mureta!.h}" preserveAspectRatio="none"/>`).join("")
      : `<rect x="${dx}" y="388" width="${T}" height="9" fill="#E9EBF0" opacity="0.92"/><rect x="${dx}" y="400" width="${T}" height="9" fill="#D4D7DE" opacity="0.92"/>` +
        `<rect x="${dx + 10}" y="384" width="8" height="40" fill="#BFC3CC"/><rect x="${dx + T / 2 + 10}" y="384" width="8" height="40" fill="#BFC3CC"/>`;
    return solo(dx) + poste + mureta;
  });
}

/** A neve caindo (faixa repetida na vertical, altura TN). */
function faixaDeNeve(TN: number, semente: string): string {
  const r = sorteador(`${semente}:neve`);
  const flocos = Array.from({ length: 60 }, () => ({ x: r() * L, y: r() * TN, r: 1.5 + r() * 3 }));
  return [-1, 0, 1, 2, 3].map((k) => flocos.map((f) => `<circle cx="${f.x.toFixed(0)}" cy="${(f.y + k * TN).toFixed(0)}" r="${f.r.toFixed(1)}" fill="#FFFFFF" opacity="0.85"/>`).join("")).join("");
}

// ---------------- As molduras ----------------

const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`;
/** A parede com o buraco (a janela, ou várias). */
const parede = (furos: string[], fill: string) => `<path fill-rule="evenodd" d="M0 0 H${L} V${A} H0 Z ${furos.join(" ")}" fill="${fill}"/>`;
/** Reflexo de vidro por cima da paisagem, dentro da janela. */
const reflexo = (id: string, forma: string) =>
  `<defs><clipPath id="${id}"><path d="${forma}"/></clipPath></defs><g clip-path="url(#${id})" opacity="0.13"><path d="M120 -40 L260 -40 L60 620 L-80 620 Z M300 -40 L340 -40 L140 620 L100 620 Z" fill="#FFFFFF"/></g>`;

interface Moldura { svg: string; H: number }

function moldura(v: VistaDaJanela, t: Tela, l: Luz): Moldura {
  const c = t.cor;
  const noite = l.periodo === "noite";
  switch (v.janela) {
    case "trem": {
      const f = rr(100, 44, 800, 350, 42);
      const pregas = Array.from({ length: 6 }, (_, k) => `<rect x="${44 + k * 22}" y="28" width="24" height="402" rx="12" fill="${k % 2 ? tom(c, 0.5) : tom(c, 0.32)}"/>`).join("");
      return {
        H: 290,
        svg: `<defs><linearGradient id="pd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6F2EC"/><stop offset="1" stop-color="#E2DBD1"/></linearGradient></defs>` +
          parede([f], "url(#pd)") + reflexo("vt", f) +
          `<path d="${f}" fill="none" stroke="#6E6A72" stroke-width="13"/><path d="${rr(108, 52, 784, 334, 36)}" fill="none" stroke="#FFFFFF" stroke-width="2.5" opacity="0.45"/>` +
          `<rect x="74" y="400" width="852" height="28" rx="12" fill="#D6CEC3"/><rect x="74" y="424" width="852" height="8" rx="4" fill="#000000" opacity="0.08"/>` +
          // O copinho no parapeito.
          `<path d="M772 352 L812 352 L806 402 L778 402 Z" fill="#FFFFFF" stroke="#E6DDE2" stroke-width="2"/><rect x="775" y="368" width="34" height="14" fill="${c}"/><rect x="768" y="344" width="48" height="10" rx="4" fill="#F4EEF1"/>` +
          // A cortina presa do lado e o encosto com a capa branca.
          pregas + `<rect x="38" y="214" width="150" height="20" rx="10" fill="${tom(c, -0.15)}"/>` +
          `<path d="${rr(918, 140, 140, 330, 44)}" fill="#5D6A8C"/><path d="${rr(912, 140, 150, 130, 38)}" fill="#FFFFFF" stroke="#E5E5EA" stroke-width="2"/>`,
      };
    }
    case "onibus": {
      const f = rr(80, 70, 760, 320, 20);
      const babado = Array.from({ length: 20 }, (_, k) => `<circle cx="${99 + k * 38}" cy="84" r="19" fill="${tom(c, 0.42)}"/>`).join("");
      return {
        H: 300,
        svg: `<defs><linearGradient id="pd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F1EADF"/><stop offset="1" stop-color="#E2D8C8"/></linearGradient></defs>` +
          parede([f], "url(#pd)") + reflexo("vo", f) +
          `<rect x="0" y="420" width="${L}" height="140" fill="#C8BBA5"/>` +
          `<path d="${f}" fill="none" stroke="#8B8F99" stroke-width="11"/><rect x="452" y="70" width="14" height="320" fill="#8B8F99"/><rect x="80" y="160" width="380" height="11" fill="#8B8F99"/>` +
          `<rect x="72" y="56" width="776" height="30" rx="8" fill="${tom(c, 0.22)}"/>${babado}` +
          `<rect x="0" y="22" width="${L}" height="13" rx="6" fill="#E6B640"/><rect x="0" y="22" width="${L}" height="4" rx="2" fill="#FFFFFF" opacity="0.4"/>` +
          `<rect x="884" y="0" width="24" height="${A}" fill="#E6B640"/><rect x="889" y="0" width="5" height="${A}" fill="#FFFFFF" opacity="0.4"/>` +
          `<path d="${rr(926, 212, 62, 96, 16)}" fill="#F3D34A" stroke="#C9A928" stroke-width="2"/><circle cx="957" cy="248" r="21" fill="#7A4CC2"/><circle cx="951" cy="242" r="6" fill="#FFFFFF" opacity="0.35"/>`,
      };
    }
    case "taxi": {
      const f = "M172 92 H700 Q792 92 842 172 L904 330 Q916 384 860 384 H172 Q140 384 140 352 V124 Q140 92 172 92 Z";
      const renda = Array.from({ length: 8 }, (_, k) => `<circle cx="${-30 + k * 20}" cy="328" r="11" fill="#FFFFFF"/>`).join("");
      const furos = Array.from({ length: 12 }, (_, k) => `<circle cx="${-20 + (k % 6) * 22}" cy="${206 + Math.floor(k / 6) * 40}" r="4" fill="#E7E2EA"/>`).join("");
      return {
        H: 300,
        svg: `<defs><linearGradient id="pd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A3541"/><stop offset="1" stop-color="#25212A"/></linearGradient></defs>` +
          parede([f], "url(#pd)") + reflexo("vx", f) +
          `<path d="${f}" fill="none" stroke="#1B1820" stroke-width="15"/><path d="${f}" fill="none" stroke="#B9BCC6" stroke-width="2.5" opacity="0.8"/>` +
          `<path d="${rr(600, 414, 120, 22, 11)}" fill="#B9BCC6"/><rect x="140" y="400" width="780" height="6" rx="3" fill="#B9BCC6" opacity="0.35"/>` +
          `<path d="${rr(-60, 168, 180, 300, 44)}" fill="#4A4553"/><path d="${rr(-60, 168, 180, 160, 44)}" fill="#FFFFFF"/>${renda}${furos}` +
          `<path d="${rr(790, 14, 190, 62, 12)}" fill="#111015" stroke="#46434D" stroke-width="2"/>`,
      };
    }
    case "compacto":
    case "carro":
    case "minivan":
    case "luxo": {
      const g = {
        carro: { x0: 120, y0: 70, x1: 870, y1: 372, fundo: ["#625D6B", "#4B4753"], friso: "#2F2C35" },
        compacto: { x0: 170, y0: 96, x1: 830, y1: 352, fundo: ["#716A7A", "#58525F"], friso: "#37333D" },
        minivan: { x0: 100, y0: 46, x1: 882, y1: 402, fundo: ["#7C7684", "#625C69"], friso: "#3D3943" },
        luxo: { x0: 120, y0: 120, x1: 880, y1: 330, fundo: ["#7A3442", "#5A2230"], friso: "#2A1418" },
      }[v.janela];
      const { x0, y0, x1, y1 } = g;
      const f = `M${x0 + 104} ${y0} H${x1 - 26} Q${x1} ${y0} ${x1} ${y0 + 26} V${y1 - 20} Q${x1} ${y1} ${x1 - 20} ${y1} H${x0 + 22} Q${x0} ${y1} ${x0 + 6} ${y1 - 22} L${x0 + 86} ${y0 + 16} Q${x0 + 94} ${y0} ${x0 + 104} ${y0} Z`;
      const luxo = v.janela === "luxo";
      const costura = luxo ? `<path d="M0 ${y1 + 70} H${L} M0 ${y1 + 140} H${L}" stroke="#D9B48A" stroke-width="2.5" stroke-dasharray="9 7" opacity="0.8"/><rect x="0" y="${y1 + 18}" width="${L}" height="22" fill="#8A5A36"/><rect x="0" y="${y1 + 18}" width="${L}" height="5" fill="#FFFFFF" opacity="0.2"/>` : "";
      const mx = x0 + 30;
      const my = y1 - 64;
      return {
        H: Math.round(y0 + (y1 - y0) * 0.7),
        svg: `<defs><linearGradient id="pd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g.fundo[0]}"/><stop offset="1" stop-color="${g.fundo[1]}"/></linearGradient>
            <linearGradient id="esp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${noite ? "#3A4278" : "#D7ECF8"}"/><stop offset="1" stop-color="${noite ? "#1E2450" : "#8FC2E6"}"/></linearGradient></defs>` +
          parede([f], "url(#pd)") + reflexo("vc", f) +
          `<path d="${f}" fill="none" stroke="${g.friso}" stroke-width="14"/>` + costura +
          `<path d="${rr(x1 - 230, y0 - 40, 170, 18, 9)}" fill="${g.friso}"/>` +
          `<path d="${rr(x1 - 150, y1 + 56, 110, 40, 12)}" fill="${g.friso}"/><rect x="${x1 - 138}" y="${y1 + 66}" width="38" height="20" rx="5" fill="#8C8892"/><rect x="${x1 - 92}" y="${y1 + 66}" width="38" height="20" rx="5" fill="#8C8892"/>` +
          // O retrovisor, na cor pessoal (a cor do carro).
          `<path d="M${mx - 10} ${my + 70} L${mx + 6} ${my - 6} Q${mx + 14} ${my - 26} ${mx + 40} ${my - 26} H${mx + 128} Q${mx + 150} ${my - 26} ${mx + 150} ${my} V${my + 34} Q${mx + 150} ${my + 56} ${mx + 128} ${my + 56} H${mx + 40} Z" fill="${c}" stroke="${tom(c, -0.35)}" stroke-width="3"/>` +
          `<path d="${rr(mx + 34, my - 14, 104, 60, 14)}" fill="url(#esp)"/><path d="M${mx + 48} ${my + 30} L${mx + 90} ${my - 8}" stroke="#FFFFFF" stroke-width="4" opacity="0.55" stroke-linecap="round"/>`,
      };
    }
    case "helicoptero": {
      const f = "M70 60 Q500 -10 930 60 Q984 220 930 380 Q500 414 70 380 Q16 220 70 60 Z";
      const mostradores = [300, 380, 620, 700].map((x, k) => `<circle cx="${x}" cy="424" r="22" fill="#0E0F13" stroke="${k % 2 ? "#5BD08A" : "#7FB8F0"}" stroke-width="4"/><path d="M${x} 424 L${x + 12} ${412 + k * 4}" stroke="#FFFFFF" stroke-width="3"/>`).join("");
      return {
        H: 340,
        svg: `<defs><linearGradient id="pd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A3D45"/><stop offset="1" stop-color="#22242A"/></linearGradient></defs>` +
          parede([f], "url(#pd)") + reflexo("vh", f) +
          `<path d="${f}" fill="none" stroke="#1C1E23" stroke-width="16"/><path d="M520 24 Q556 220 520 400" fill="none" stroke="#1C1E23" stroke-width="18"/>` +
          `<path d="${rr(230, 392, 540, 70, 26)}" fill="#1A1B20"/>${mostradores}` +
          `<path d="M40 40 Q20 14 60 8" stroke="${c}" stroke-width="10" fill="none" stroke-linecap="round"/>`,
      };
    }
    case "jato": {
      const meio = rr(350, 62, 300, 372, 150);
      const esq = rr(-150, 86, 250, 330, 125);
      const dir = rr(900, 86, 250, 330, 125);
      return {
        H: 330,
        svg: `<defs><linearGradient id="pd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#E9E3DA"/><stop offset="0.5" stop-color="#F7F3ED"/><stop offset="1" stop-color="#E9E3DA"/></linearGradient>
            <clipPath id="cortina"><path d="${meio}"/></clipPath></defs>` +
          parede([meio, esq, dir], "url(#pd)") +
          `<g clip-path="url(#cortina)"><rect x="350" y="62" width="300" height="96" fill="#ECE6DD"/>${[78, 98, 118, 138].map((y) => `<path d="M350 ${y} H650" stroke="#D8D0C4" stroke-width="2"/>`).join("")}<rect x="470" y="146" width="60" height="10" rx="5" fill="#CFC4B5"/></g>` +
          [meio, esq, dir].map((p) => `<path d="${p}" fill="none" stroke="#DDD4C7" stroke-width="24"/><path d="${p}" fill="none" stroke="#C9BEAE" stroke-width="5"/>`).join("") +
          `<path d="M700 0 V${A} M300 0 V${A}" stroke="#E1D9CE" stroke-width="3" opacity="0.7"/>`,
      };
    }
    case "bicicleta": {
      // Ao ar livre: só o primeiro plano (o guidão com a campainha à esquerda e a cestinha à direita).
      const trama = Array.from({ length: 8 }, (_, k) => `<path d="M${716 + k * 38} 402 L${706 + k * 40} ${A}" stroke="#A47A48" stroke-width="5"/>`).join("") +
        [430, 462, 494, 526].map((y) => `<path d="M700 ${y} H${L}" stroke="#A47A48" stroke-width="5"/>`).join("");
      return {
        H: 300,
        svg: `<path d="M720 392 L${L + 10} 392 L${L + 10} ${A} L700 ${A} Z" fill="#D7AE78"/>${trama}<rect x="700" y="384" width="${L - 690}" height="22" rx="11" fill="#B88A55"/>` +
          `<path d="M738 384 l-16 -22 l26 8 z M758 384 l16 -22 l-26 8 z" fill="${c}"/><circle cx="748" cy="380" r="7" fill="${tom(c, -0.2)}"/>` +
          `<path d="M-30 520 Q120 470 300 452" fill="none" stroke="#C9CDD6" stroke-width="24" stroke-linecap="round"/><path d="M-30 520 Q120 470 300 452" fill="none" stroke="#FFFFFF" stroke-width="5" opacity="0.5" stroke-linecap="round"/>` +
          `<path d="M-40 500 L110 470 L120 520 L-30 552 Z" fill="#2E2A33"/>` +
          `<circle cx="236" cy="432" r="24" fill="#E8C04A" stroke="#B8922A" stroke-width="3"/><circle cx="229" cy="425" r="7" fill="#FFFFFF" opacity="0.6"/>`,
      };
    }
    default: {
      // Moto (e scooter): olhando de lado de dentro do capacete; a viseira é a janela.
      const furo = rr(60, 46, 880, 390, 170);
      return {
        H: 300,
        svg: `<defs><radialGradient id="vinheta" cx="0.5" cy="0.45" r="0.6"><stop offset="0.8" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.5"/></radialGradient></defs>` +
          `<rect width="${L}" height="${A}" fill="url(#vinheta)"/>` + parede([furo], "#141217") +
          `<path d="${furo}" fill="none" stroke="#2A2730" stroke-width="34"/><path d="${furo}" fill="none" stroke="#6B6874" stroke-width="6"/>` +
          `<path d="M160 62 Q500 28 840 62" stroke="#FFFFFF" stroke-width="5" fill="none" opacity="0.16"/>` +
          `<path d="M0 ${A} Q500 470 ${L} ${A}" fill="#1E1C22"/>`,
      };
    }
  }
}

/** O mar de nuvens do jato (faixa do meio dele). */
function nuvensDoJato(l: Luz, T: number): string {
  const cor = l.periodo === "noite" ? "#5A6299" : l.periodo === "tarde" ? "#FBE0D0" : "#FFFFFF";
  const sombra = l.periodo === "noite" ? "#434A80" : l.periodo === "tarde" ? "#E8B9B4" : "#DCEAF6";
  return repetir(T, (dx) => {
    const r = sorteador("jato:nuvens");
    return Array.from({ length: 12 }, () => {
      const x = dx + r() * T;
      const y = 330 + r() * 60;
      const rr2 = 34 + r() * 40;
      return `<circle cx="${x.toFixed(0)}" cy="${(y + 8).toFixed(0)}" r="${rr2.toFixed(0)}" fill="${sombra}"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${rr2.toFixed(0)}" fill="${cor}"/>`;
    }).join("") + `<rect x="${dx}" y="380" width="${T}" height="${A - 380}" fill="${cor}"/>`;
  });
}

/** A asa do jato (fica parada, entre as nuvens e a parede). */
const asa = (c: string) =>
  `<path d="M250 ${A} L520 346 L622 336 L700 ${A} Z" fill="#E8ECF2" stroke="#C5CCD6" stroke-width="3"/><path d="M520 346 L622 336 L640 290 L604 292 Z" fill="${c}"/><path d="M330 ${A - 20} L560 372 M420 ${A - 10} L590 360" stroke="#C5CCD6" stroke-width="3"/>`;

// ---------------- O cartão do trajeto ----------------

async function cartaoDoTrajeto(t: Tela, v: VistaDaJanela, y: number): Promise<void> {
  const x = 24;
  const w = L - 48;
  const h = 74;
  t.svg.push(`<rect x="${x}" y="${y + 5}" width="${w}" height="${h}" rx="37" fill="#000000" opacity="0.16"/>`,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="37" fill="#FFFFFF" opacity="0.95"/>`,
    sakura(x + w - 20, y + 10, 11, 20, tom(t.cor, 0.35), "#FFFFFF"));
  const ic = await icone(v.emoji, 50);
  if (ic) t.pecas.push({ input: ic, left: x + 16, top: y + 12 });
  await escrever(t, v.titulo, 25, t.escuro, x + 80, y + 9, 400);
  await escrever(t, v.linha, 17, t.suave, x + 81, y + 44, 400);
  // A barra: origem à esquerda, destino à direita, o transporte no ponto da viagem.
  const bx = x + 500;
  const bl = w - 500 - 34;
  const p = v.chegou ? 1 : Math.min(1, Math.max(0, v.progresso));
  await escrever(t, v.origem.nome, 15, t.suave, bx, y + 10, bl / 2 - 20);
  await escreverDireita(t, v.destino.nome, 15, t.escuro, bx + bl, y + 10, bl / 2 - 20);
  t.svg.push(`<rect x="${bx}" y="${y + 44}" width="${bl}" height="12" rx="6" fill="${tom(t.cor, 0.8)}"/>`,
    `<rect x="${bx}" y="${y + 44}" width="${Math.max(12, bl * p)}" height="12" rx="6" fill="${t.cor}"/>`,
    `<circle cx="${bx + bl}" cy="${y + 50}" r="9" fill="#FFFFFF" stroke="${t.cor}" stroke-width="4"/>`);
  const mi = await icone(v.emoji, 34);
  if (mi) t.pecas.push({ input: mi, left: Math.round(bx + bl * p - 17), top: y + 33 });
  if (v.chegou) {
    const r = await linhaQueCabe("chegou", 14, 80, "#FFFFFF");
    t.svg.push(`<rect x="${bx + bl / 2 - r.w / 2 - 10}" y="${y + 60}" width="${r.w + 20}" height="${r.h + 4}" rx="${(r.h + 4) / 2}" fill="#3F8F5A"/>`);
    t.pecas.push({ input: r.input, left: Math.round(bx + bl / 2 - r.w / 2), top: y + 62 });
  }
}

/** O taxímetro (só no táxi): o valor em verde no visor. */
async function taximetro(t: Tela, valor: string): Promise<void> {
  t.svg.push(`<path d="${rr(790, 14, 190, 62, 12)}" fill="#111015" stroke="#46434D" stroke-width="2"/>`);
  await escrever(t, "料金", 14, "#F0B44A", 806, 22, 60);
  await escreverDireita(t, valor, 26, "#6CF08A", 966, 32, 140);
}

// ---------------- Montagem ----------------

const svgDe = (corpo: string, l = L, a = A) => Buffer.from(`<svg width="${l}" height="${a}" xmlns="http://www.w3.org/2000/svg">${corpo}</svg>`);

// ---------------- As paisagens do Codex (lote 44) ----------------

/** As paisagens prontas: `assets/janela/paisagem/fundo_<cena>.webp` (céu transparente, horizonte a 55%, 1000 × 560) e
 *  `meio_<cena>.webp` (a faixa já emendada nas pontas, fundo transparente). */
export const PASTA_DAS_PAISAGENS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "assets", "janela", "paisagem");
/** Onde fica o horizonte na arte do fundo (fração da altura). */
const HORIZONTE_DA_ARTE = 0.55;
/** Altura da faixa do meio na tela. */
const ALTURA_DA_FAIXA = 170;

/** A cena da paisagem: a cidade no começo e no fim; no caminho, pela distância (e a neve perto de Sapporo). */
export function cenaDa(trecho: Trecho, v: Pick<VistaDaJanela, "distancia">, cidade: string, neve: boolean): string | null {
  if (trecho === "tunel") return "tunel";
  if (trecho !== "caminho") return cidade;
  if (v.distancia === "perto") return "bairro";
  if (v.distancia === "longe") return "campo";
  return neve ? "neve" : "mar";
}

/** O tom de cada hora por cima da arte de dia: pôr do sol quente, noite azul e escura. */
const TINTA: Record<PeriodoDoDia, { brilho: number; cor: string } | null> = {
  dia: null,
  tarde: { brilho: 0.92, cor: "#F7C2B0" },
  noite: { brilho: 0.5, cor: "#7C84D6" },
};
const PAISAGENS = new Map<string, { png: Buffer; w: number; h: number } | null>();
async function paisagem(nome: string, periodo: PeriodoDoDia): Promise<{ png: Buffer; w: number; h: number } | null> {
  const chave = `${nome}:${periodo}`;
  if (PAISAGENS.has(chave)) return PAISAGENS.get(chave)!;
  const arquivo = path.join(PASTA_DAS_PAISAGENS, `${nome}.webp`);
  let r: { png: Buffer; w: number; h: number } | null = null;
  if (existsSync(arquivo)) {
    const base = sharp(arquivo).ensureAlpha();
    const meta = await base.metadata();
    // Dentro do túnel a hora não muda nada (lote 46).
    const tinta = nome.endsWith("_tunel") ? null : TINTA[periodo];
    let png = await base.png().toBuffer();
    if (tinta) {
      // Em raw: o sharp aplica as operações numa ordem fixa, e o removeAlpha de um passo só comeria o alfa devolvido.
      const { width, height } = meta as { width: number; height: number };
      const alfa = await sharp(png).extractChannel(3).raw().toBuffer();
      const { data, info } = await sharp(png).removeAlpha().modulate({ brightness: tinta.brilho })
        .composite([{ input: { create: { width, height, channels: 3, background: tinta.cor } }, blend: "multiply" }]).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      png = await sharp(data, { raw: info }).joinChannel(alfa, { raw: { width, height, channels: 1 } }).png().toBuffer();
    }
    // Ao anoitecer e à noite, parte das janelas acende (por cima da tinta: a luz não escurece).
    const acesas = nome.endsWith("_tunel") ? 0 : FRACAO_ACESA[periodo];
    if (acesas > 0) png = await acenderJanelas(await base.png().toBuffer(), png, acesas, nome);
    r = { png, w: meta.width!, h: meta.height! };
  }
  PAISAGENS.set(chave, r);
  return r;
}

/** O interior do veículo pela hora: mais leve que lá fora (a cabine tem luz própria). */
const TINTA_DE_DENTRO: Record<PeriodoDoDia, { brilho: number; cor: string } | null> = {
  dia: null,
  tarde: { brilho: 0.97, cor: "#FBE3D6" },
  noite: { brilho: 0.72, cor: "#B9BEE6" },
};

/** Quantas janelas acendem em cada hora. */
const FRACAO_ACESA: Record<PeriodoDoDia, number> = { dia: 0, tarde: 0.18, noite: 0.55 };

/** Acende as janelas da arte: cada vidro (mancha azul-clara fechada pelo contorno) é sorteado pela posição, sempre o mesmo
 *  (o loop não pisca); manchas grandes (o mar, um lago) ficam de fora. `original` = a arte de dia, `tingida` = a da hora. */
async function acenderJanelas(original: Buffer, tingida: Buffer, fracao: number, semente: string): Promise<Buffer> {
  const { data, info } = await sharp(original).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const vidro = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const r = data[i * 4]!, g = data[i * 4 + 1]!, b = data[i * 4 + 2]!, a = data[i * 4 + 3]!;
    if (a > 200 && b > 150 && b > r + 25 && g > r) vidro[i] = 1;
  }
  const saida = await sharp(tingida).ensureAlpha().raw().toBuffer();
  const marca = new Int32Array(W * H);
  const pilha: number[] = [];
  const maior = W * H * 0.012;
  for (let i = 0; i < W * H; i++) {
    if (!vidro[i] || marca[i]) continue;
    // Uma mancha: preenche e guarda os pixels.
    const pixels: number[] = [];
    pilha.push(i);
    marca[i] = 1;
    let minX = W, maxX = 0;
    while (pilha.length) {
      const p = pilha.pop()!;
      pixels.push(p);
      const x = p % W;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      for (const q of [p - 1, p + 1, p - W, p + W]) {
        if (q < 0 || q >= W * H || marca[q] || !vidro[q]) continue;
        if ((q === p - 1 && x === 0) || (q === p + 1 && x === W - 1)) continue;
        marca[q] = 1;
        pilha.push(q);
      }
    }
    if (pixels.length < 12 || pixels.length > maior || maxX - minX > W * 0.2) continue;
    const r = sorteador(`${semente}:luz:${Math.round(minX / 4)}:${Math.round(pixels[0]! / W / 4)}`);
    if (r() >= fracao) continue;
    // Tons quentes: a maioria amarela, algumas mais alaranjadas.
    const [cr, cg, cb] = r() < 0.75 ? [255, 222, 140] : [255, 190, 120];
    for (const p of pixels) {
      const luz = 0.78 + (data[p * 4 + 1]! / 255) * 0.22;
      saida[p * 4] = Math.round(cr * luz);
      saida[p * 4 + 1] = Math.round(cg * luz);
      saida[p * 4 + 2] = Math.round(cb * luz);
    }
  }
  return sharp(saida, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
}

// ---------------- O céu e o que passa perto (Codex, lote 47) ----------------

/** O sol, a lua e as nuvens: `assets/janela/ceu/<nome>.webp`. Os postes, a mureta e os chãos: `assets/janela/perto/`. */
export const PASTA_DO_CEU = path.join(PASTA_DAS_PAISAGENS, "..", "ceu");
export const PASTA_DE_PERTO = path.join(PASTA_DAS_PAISAGENS, "..", "perto");
/** Uma peça pronta para entrar no SVG (data URI) ou numa camada (png). */
interface Sprite { uri: string; png: Buffer; w: number; h: number }
interface ArtesDoCeu { sol?: Sprite; solPoente?: Sprite; lua?: Sprite; nuvens: Sprite[] }
interface ArtesDePerto { posteRua?: Sprite; posteTrem?: Sprite; mureta?: Sprite; chao?: Sprite }

/** Uma peça centrada em (cx, cy), com o lado maior em `tamanho`. */
function imagem(s: Sprite, cx: number, cy: number, tamanho: number): string {
  const k = tamanho / Math.max(s.w, s.h);
  const w = s.w * k;
  const h = s.h * k;
  return `<image href="${s.uri}" x="${(cx - w / 2).toFixed(0)}" y="${(cy - h / 2).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}"/>`;
}

/** Escurece pela hora como as paisagens (o que fica lá fora junto do chão). */
export async function tingir(png: Buffer, periodo: PeriodoDoDia, tabela = TINTA): Promise<Buffer> {
  const tinta = tabela[periodo];
  if (!tinta) return png;
  const { width, height } = (await sharp(png).metadata()) as { width: number; height: number };
  const alfa = await sharp(png).ensureAlpha().extractChannel(3).raw().toBuffer();
  const { data, info } = await sharp(png).removeAlpha().modulate({ brightness: tinta.brilho })
    .composite([{ input: { create: { width, height, channels: 3, background: tinta.cor } }, blend: "multiply" }]).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return sharp(data, { raw: info }).joinChannel(alfa, { raw: { width, height, channels: 1 } }).png().toBuffer();
}

const SPRITES = new Map<string, Sprite | null>();
async function sprite(pasta: string, nome: string, periodo: PeriodoDoDia | null): Promise<Sprite | null> {
  const chave = `${pasta}:${nome}:${periodo ?? "-"}`;
  if (SPRITES.has(chave)) return SPRITES.get(chave)!;
  const arquivo = path.join(pasta, `${nome}.webp`);
  let r: Sprite | null = null;
  if (existsSync(arquivo)) {
    let png = await sharp(arquivo).ensureAlpha().png().toBuffer();
    if (periodo) png = await tingir(png, periodo);
    const m = await sharp(png).metadata();
    r = { uri: `data:image/png;base64,${png.toString("base64")}`, png, w: m.width!, h: m.height! };
  }
  SPRITES.set(chave, r);
  return r;
}

async function artesDoCeu(periodo: PeriodoDoDia): Promise<ArtesDoCeu> {
  const [sol, solPoente, lua, ...nuvens] = await Promise.all([
    sprite(PASTA_DO_CEU, "sol", null), sprite(PASTA_DO_CEU, "sol_poente", null), sprite(PASTA_DO_CEU, "lua", null),
    // As nuvens tomam a cor do pôr do sol.
    ...[1, 2, 3].map((k) => sprite(PASTA_DO_CEU, `nuvem_${k}`, periodo === "tarde" ? "tarde" : null)),
  ]);
  return { sol: sol ?? undefined, solPoente: solPoente ?? undefined, lua: lua ?? undefined, nuvens: nuvens.filter((n): n is Sprite => !!n) };
}

async function artesDePerto(periodo: PeriodoDoDia, chao?: ChaoDaFrente): Promise<ArtesDePerto> {
  const [posteRua, posteTrem, mureta, ch] = await Promise.all([
    sprite(PASTA_DE_PERTO, "poste_rua", periodo), sprite(PASTA_DE_PERTO, "poste_trem", periodo), sprite(PASTA_DE_PERTO, "mureta", periodo),
    chao ? sprite(PASTA_DE_PERTO, `chao_${chao}`, periodo) : null,
  ]);
  return { posteRua: posteRua ?? undefined, posteTrem: posteTrem ?? undefined, mureta: mureta ?? undefined, chao: ch ?? undefined };
}

/** O chão da frente da arte, numa faixa que dá a volta em `TC` (a arte é desenhada com 1000 de largura). */
async function faixaDoChao(chao: Sprite, y0: number, TC: number): Promise<Buffer> {
  const tile = await sharp(chao.png).resize(TC, Math.round((chao.h * TC) / chao.w), { fit: "fill" }).png().toBuffer();
  const voltas = Math.ceil((L + TC * 2) / TC);
  const altura = Math.max(1, Math.min(Math.round((chao.h * TC) / chao.w), A - y0));
  const corte = await sharp(tile).extract({ left: 0, top: 0, width: TC, height: altura }).png().toBuffer();
  return sharp({ create: { width: voltas * TC, height: A, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(Array.from({ length: voltas }, (_, k) => ({ input: corte, left: k * TC, top: y0 }))).png().toBuffer();
}

/** O túnel que corre: a parede é feita de vãos iguais (de nervura a nervura), então repete-se UM vão. O tamanho do vão sai
 *  da própria arte (a distância em que as colunas mais se parecem) e o corte cai onde a coluna de lá é quase a de cá: sem
 *  emenda nem fantasma. Guardado depois da primeira vez. */
let TUNEL: { w: number; faixa: Buffer } | null = null;
async function tunelQueCorre(png: Buffer): Promise<{ w: number; faixa: Buffer }> {
  if (TUNEL) return TUNEL;
  const { data } = await sharp(png).resize(L, A).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true });
  const coluna = (x: number) => Array.from({ length: A / 4 }, (_, k) => data[k * 4 * L + x]!);
  const colunas = Array.from({ length: L }, (_, x) => coluna(x));
  const dif = (a: number, b: number) => colunas[a]!.reduce((s, v, k) => s + Math.abs(v - colunas[b]![k]!), 0);
  // O vão: a distância (180 a 480) em que, na média, a coluna mais se parece com a de um vão adiante.
  let vao = 300;
  let menor = Infinity;
  for (let p = 180; p <= 480; p += 2) {
    let soma = 0;
    for (let x = 60; x + p < L - 60; x += 7) soma += dif(x, x + p);
    const media = soma / Math.max(1, Math.floor((L - 120 - p) / 7));
    if (media < menor) { menor = media; vao = p; }
  }
  // O corte: o começo do vão (longe das beiradas) cuja coluna é a mais parecida com a do fim.
  let x0 = 150;
  menor = Infinity;
  for (let x = 150; x + vao < L - 150; x++) { const d = dif(x, x + vao); if (d < menor) { menor = d; x0 = x; } }
  const tile = await sharp(png).resize(L, A).extract({ left: x0, top: 0, width: vao, height: A }).png().toBuffer();
  const voltas = Math.ceil((L + vao * 2) / vao);
  const faixa = await sharp({ create: { width: voltas * vao, height: A, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(Array.from({ length: voltas }, (_, k) => ({ input: tile, left: k * vao, top: 0 }))).png().toBuffer();
  TUNEL = { w: vao, faixa };
  return TUNEL;
}

/** Põe o fundo com o horizonte da arte na linha H da janela (recorta em cima ou embaixo, sem sair da tela). */
async function noHorizonte(png: Buffer, H: number): Promise<Peca> {
  const desloc = Math.round(H - A * HORIZONTE_DA_ARTE);
  if (desloc >= 0) return { input: await sharp(png).extract({ left: 0, top: 0, width: L, height: A - desloc }).png().toBuffer(), left: 0, top: desloc };
  return { input: await sharp(png).extract({ left: 0, top: -desloc, width: L, height: A + desloc }).png().toBuffer(), left: 0, top: 0 };
}

/** A largura de uma volta da faixa na tela (na altura da faixa). */
const larguraDaFaixa = (arte: { w: number; h: number }) => Math.round((arte.w * ALTURA_DA_FAIXA) / arte.h);
/** A faixa do meio repetida (pelo menos L + 2 voltas, um número inteiro delas), com o chão na linha `chao`. */
async function faixaDaArte(arte: { png: Buffer; w: number; h: number }, chao: number): Promise<Buffer> {
  const w = larguraDaFaixa(arte);
  const tile = await sharp(arte.png).resize(w, ALTURA_DA_FAIXA).png().toBuffer();
  const voltas = Math.ceil((L + w * 2) / w);
  const largura = voltas * w;
  const pecas: Peca[] = Array.from({ length: voltas }, (_, k) => ({ input: tile, left: k * w, top: chao - ALTURA_DA_FAIXA }));
  return sharp({ create: { width: largura, height: A, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(pecas).png().toBuffer();
}

/** A arte do interior (lote 42, Codex): `assets/janela/<arquivo>.webp`, já com o vidro transparente, em 1000 × 560. */
export const PASTA_DAS_JANELAS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "assets", "janela");
export const ARTE_DA_JANELA: Record<Janela, string> = {
  trem: "trem", onibus: "onibus", taxi: "taxi", compacto: "compacto", carro: "carro", minivan: "minivan", luxo: "luxo",
  bicicleta: "bicicleta", scooter: "moto", moto: "moto", moto_esportiva: "moto", helicoptero: "helicoptero", jato: "jato",
};
/** A arte pronta e o horizonte dela (a 2/3 da altura do vidro), guardados depois da primeira vez. */
const ARTES = new Map<string, { png: Buffer; H: number } | null>();
async function arteDa(janela: Janela): Promise<{ png: Buffer; H: number } | null> {
  const nome = ARTE_DA_JANELA[janela];
  if (ARTES.has(nome)) return ARTES.get(nome)!;
  const arquivo = path.join(PASTA_DAS_JANELAS, `${nome}.webp`);
  let r: { png: Buffer; H: number } | null = null;
  if (existsSync(arquivo)) {
    const png = await sharp(arquivo).resize(L, A, { fit: "cover" }).ensureAlpha().png().toBuffer();
    // O vidro = as linhas com pixel transparente: o horizonte fica a 2/3 do caminho entre o topo e o fundo dele.
    const { data } = await sharp(png).extractChannel(3).raw().toBuffer({ resolveWithObject: true });
    let topo = -1;
    let fundo = -1;
    for (let y = 0; y < A; y++) {
      let vazio = 0;
      for (let x = 0; x < L; x += 4) if (data[y * L + x]! < 40) vazio++;
      if (vazio > 20) {
        if (topo < 0) topo = y;
        fundo = y;
      }
    }
    r = { png, H: topo < 0 ? 300 : Math.round(topo + (fundo - topo) * 0.66) };
  }
  ARTES.set(nome, r);
  return r;
}

export async function desenharJanela(corNumero: number, v: VistaDaJanela, o: Animacao = {}): Promise<JanelaDesenhada> {
  const cor = corDaTela(corNumero);
  const t: Tela = { cor, escuro: tom(cor, -0.62), suave: tom(cor, -0.38), pecas: [], svg: [] };
  const trecho = trechoDa(v);
  const neve = temNeve(v, trecho);
  const l = luzDa(periodoDa(v.hora), neve);
  const cidade = trecho === "origem" ? v.origem.chave : v.destino.chave;
  const arte = await arteDa(v.janela);
  const m = arte ? { svg: "", H: arte.H } : moldura(v, t, l);
  const H = m.H;
  const semente = `${v.origem.chave}>${v.destino.chave}`;

  // A moldura (estática) com o cartão por cima.
  // A ordem: a moldura (arte ou desenho), depois o cartão do trajeto e o taxímetro por cima dela.
  const tm: Tela = { ...t, pecas: [], svg: [] };
  if (v.janela === "taxi") await taximetro(tm, v.taximetro ?? "M¥ 0");
  await cartaoDoTrajeto(tm, v, 470);
  // A bicicleta é ao ar livre: a arte (guidão e cestinha embaixo) sobe um pouco para o cartão não esconder tudo.
  const subir = v.janela === "bicicleta" ? 80 : 0;
  // O interior escurece pela hora (antes do cartão, que fica sempre legível).
  const dentro = arte ? await tingir(arte.png, l.periodo, TINTA_DE_DENTRO) : null;
  const base = arte && dentro
    ? subir ? await sharp({ create: { width: L, height: A, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: await sharp(dentro).extract({ left: 0, top: subir, width: L, height: A - subir }).png().toBuffer(), left: 0, top: 0 }]).png().toBuffer() : dentro
    : await sharp(svgDe(m.svg)).png().toBuffer();
  const molduraPng = await sharp(base).composite([{ input: svgDe(tm.svg.join("")), left: 0, top: 0 }, ...tm.pecas]).png().toBuffer();

  // A paisagem: o fundo parado e as faixas que passam. Com a arte do lote 44 (paisagem do Codex), o fundo e a faixa do meio
  // vêm dela (tingidos pela hora); sem a arte, o desenho de código.
  const cena = v.janela === "jato" ? null : cenaDa(trecho, v, cidade, neve);
  // No inverno, a versão com neve (lote 48) quando existe; senão a de sempre.
  const estacao = v.estacao ?? estacaoDa(new Date());
  const daEstacao = async (nome: string) => (estacao === "inverno" ? await paisagem(`${nome}_inverno`, l.periodo) : null) ?? paisagem(nome, l.periodo);
  const fundoArte = cena ? await daEstacao(`fundo_${cena}`) : null;
  // O túnel (pedido do dono): só a parede do fundo, e ELA corre (emendada nas pontas); nada passa na frente.
  const tunel = cena === "tunel" && fundoArte ? await tunelQueCorre(fundoArte.png) : null;
  const meioArte = cena && !tunel ? await daEstacao(`meio_${cena}`) : null;
  // O chão da cidade e da estrada fica branco no inverno quando a paisagem é a de neve.
  const invernoNaArte = estacao === "inverno" && !!cena && existsSync(path.join(PASTA_DAS_PAISAGENS, `meio_${cena}_inverno.webp`));
  const TM = tunel ? tunel.w : meioArte ? larguraDaFaixa(meioArte) : 500;
  // Postes a cada 500 (dois na tela); andam 1000 por volta, como antes.
  const TP = 500;
  const TN = 280;
  const ceuArte = await artesDoCeu(l.periodo);
  const fundo = v.janela === "jato"
    ? ceu({ ...l, ceu: l.periodo === "dia" ? ["#3F8FDB", "#88C6F0", "#D3ECFA"] : l.ceu }, 300, semente, ceuArte)
    : ceu(l, H, semente, ceuArte) + (fundoArte ? "" : horizonte(trecho, cidade, v, l, H, neve));
  const fundoPng = fundoArte && !tunel
    ? await sharp(svgDe(fundo)).composite([await noHorizonte(fundoArte.png, H)]).png().toBuffer()
    : await sharp(svgDe(fundo)).png().toBuffer();
  const meioSvg = v.janela === "jato" ? nuvensDoJato(l, TM) : faixaDoMeio(trecho, cidade, v, l, H, TM, neve);
  // Com a arte, o chão da frente cobre o que ficaria parado embaixo da faixa do meio (e o mar fica atrás da mureta).
  const chao = meioArte && v.janela !== "helicoptero" ? { y: H + 70, tipo: (cena === "mar" ? "mar" : cena === "neve" ? "neve" : v.janela === "trem" ? "trilho" : invernoNaArte ? "neve" : trecho === "caminho" ? "estrada" : "rua") as ChaoDaFrente } : undefined;
  // O lote 47: postes, mureta e o chão da frente em arte; o chão numa camada própria que dá a volta em TC (anda junto dos postes).
  const pertoArte = tunel ? {} : await artesDePerto(l.periodo, chao?.tipo);
  const TC = 1000;
  const chaoPng = chao && pertoArte.chao ? await faixaDoChao(pertoArte.chao, chao.y, TC) : null;
  const pertoSvg = tunel ? "" : faixaDePerto(trecho, v.janela, l, TP, chao, pertoArte);
  const meioPng = tunel ? tunel.faixa : meioArte
    ? await faixaDaArte(meioArte, H + 78)
    : await sharp(svgDe(`<g transform="translate(${TM} 0)">${meioSvg}</g>`, L + TM * 2, A)).png().toBuffer();
  const pertoPng = pertoSvg ? await sharp(svgDe(`<g transform="translate(${TP} 0)">${pertoSvg}</g>`, L + TP * 2, A)).png().toBuffer() : null;
  const nevePng = neve ? await sharp(svgDe(`<g transform="translate(0 ${TN})">${faixaDeNeve(TN, semente)}</g>`, L, A + TN * 2)).png().toBuffer() : null;
  // Parado por cima da paisagem: a asa do jato e a viseira escura da moto esportiva.
  const fixo = (v.janela === "jato" ? asa(cor) : "") + (v.janela === "moto_esportiva" ? `<rect width="${L}" height="${A}" fill="#14182E" opacity="0.3"/>` : "");
  const fixoPng = fixo ? await sharp(svgDe(fixo)).png().toBuffer() : null;

  // Rápido: cada camada é decodificada UMA vez (raw); por quadro só se recorta e se junta (sem decodificar PNG 20 vezes).
  const cru = async (png: Buffer) => sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const recortar = async (c: { data: Buffer; info: sharp.OutputInfo }, left: number, top: number): Promise<Peca> => ({
    input: await sharp(c.data, { raw: { width: c.info.width, height: c.info.height, channels: 4 } }).extract({ left, top, width: L, height: A }).raw().toBuffer(),
    raw: { width: L, height: A, channels: 4 }, left: 0, top: 0,
  });
  const inteira = (c: { data: Buffer }): Peca => ({ input: c.data, raw: { width: L, height: A, channels: 4 }, left: 0, top: 0 });
  const [fundoCru, meioCru, chaoCru, pertoCru, neveCru, fixoCru, molduraCru] = await Promise.all([
    cru(fundoPng), cru(meioPng), chaoPng ? cru(chaoPng) : null, pertoPng ? cru(pertoPng) : null, nevePng ? cru(nevePng) : null, fixoPng ? cru(fixoPng) : null, cru(molduraPng),
  ]);
  // UM quadro por vez (27/11/2026): os 20 juntos (Promise.all) passavam de 300 MB de pico e a hospedagem (512 MB) matava o bot
  // no 🪟 Olhar pela janela. Em série, cada quadro solta as camadas recortadas antes do próximo.
  const quadros: Buffer[] = [];
  // Quanto a faixa já andou → onde recortar: a paisagem corre para trás do veículo (para a esquerda, a vista anda para a direita).
  const aEsquerda = sentidoDaJanela(v.janela) === "esquerda";
  const corte = (T: number, andou: number) => aEsquerda ? T - (andou % T) : T + (andou % T);
  for (let f = 0; f < N; f++) {
    const fase = f / N;
    // O meio anda uma volta por loop; o túnel (vão curto) anda vários, para o trem não parecer devagar.
    const voltas = tunel ? Math.max(1, Math.round(800 / TM)) : 1;
    const camadas: Peca[] = [await recortar(meioCru, corte(TM, Math.round(fase * TM * voltas)), 0)];
    // O chão e os postes andam TC por volta.
    if (chaoCru) camadas.push(await recortar(chaoCru, corte(TC, Math.round(fase * TC)), 0));
    if (pertoCru) camadas.push(await recortar(pertoCru, corte(TP, Math.round(fase * TC)), 0));
    if (neveCru) camadas.push(await recortar(neveCru, 0, TN - Math.round(fase * TN)));
    if (fixoCru) camadas.push(inteira(fixoCru));
    camadas.push(inteira(molduraCru));
    quadros.push(await sharp(fundoCru.data, { raw: { width: L, height: A, channels: 4 } }).composite(camadas).png({ compressionLevel: 1 }).toBuffer());
  }
  const ms = DEMORA[v.janela];
  if (o.soltos) return { imagem: quadros[0]!, quadros: quadros.map((png) => ({ png, ms })) };
  const imagem = await sharp(quadros, { join: { animated: true } }).gif({ delay: ms, loop: 0, effort: 1, dither: 0 }).toBuffer();
  return { imagem };
}
