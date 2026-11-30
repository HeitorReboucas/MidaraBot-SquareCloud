// O que os CÔMODOS fazem pelos outros sistemas, em leitura leve (só o banco e os dados): o baú e os moradores da
// moradia, o IPTU da mansão, o valor do imóvel, e os efeitos que outros sistemas consultam sem importar a moradia
// inteira (sem ciclo de import): XP do RP em casa (Sala, progresso.ts), segundos do minigame (Escritório,
// minigames/motor.ts), combustível (Garagem) e manutenção das aeronaves (Heliponto, viagem.ts). Também o preço das
// compras grandes com Destino e Dotes (`comPrecoGrande`), que moradia, obras e veículos dividem.
// As regras das obras e do uso ficam em casa.ts; o catálogo, em src/data/comodos.ts.

import { colecao } from "../data/banco.ts";
import {
  ADEGA, ARMAZEM, COMODOS, ESCRITORIO, GARAGEM, HELIPONTO, PESO_NO_IPTU, PLANTAS, QUARTO, SALA, type Comodo, type TipoDeComodo,
} from "../data/comodos.ts";
import { itemPorId } from "../data/itens.ts";
import { CONTAS, MORADIAS, precoDeCompra, type Qualidade, type TipoDeMoradia } from "../data/moradias.ts";
import type { Item } from "./mochila.ts";
import type { Moradia } from "./moradia.ts";
import { efeitoDe } from "./tracos.ts";
import { temEspecial } from "./especiais.ts";

/** A mesma coleção de moradia.ts (só leitura aqui). */
const MORADIAS_ = colecao<Moradia>("moradias");

/** O nível que cada qualidade antiga vira (migração). */
export const NIVEL_DA_QUALIDADE: Record<Qualidade, number> = { simples: 1, confortavel: 2, luxo: 3 };

/** A planta inicial de um tipo, no nível dado (compra: 1). */
export const comodosIniciais = (tipo: TipoDeMoradia, nivel = 1): Comodo[] =>
  PLANTAS[tipo].iniciais.map((t) => ({ id: t, tipo: t, nivel: Math.min(nivel, PLANTAS[tipo].nivelMaximo) }));

/** Os cômodos da moradia (a antiga, sem eles, é lida pela qualidade). */
export const comodosDe = (m: Moradia): Comodo[] => m.comodos ?? comodosIniciais(m.tipo, NIVEL_DA_QUALIDADE[m.qualidade ?? "simples"]);
/** O MELHOR nível de um tipo de cômodo na moradia (0: não tem). */
export const nivelDo = (m: Moradia, t: TipoDeComodo) => Math.max(0, ...comodosDe(m).filter((c) => c.tipo === t).map((c) => c.nivel));
const soma = (m: Moradia, t: TipoDeComodo, tabela: readonly number[]) =>
  comodosDe(m).filter((c) => c.tipo === t).reduce((s, c) => s + (tabela[c.nivel - 1] ?? 0), 0);
/** Um efeito pelo melhor cômodo daquele tipo (0 se não tem). */
const pelo = (m: Moradia, t: TipoDeComodo, tabela: readonly number[]) => { const n = nivelDo(m, t); return n ? tabela[n - 1] ?? 0 : 0; };

// ---------------- Baú, moradores, IPTU, valor ----------------

/** Espaço do baú: a base do tipo + cada Armazém (moradia antiga: nunca menos do que tinha). */
export const espacoDoBau = (m: Moradia) => Math.max(m.minimo?.bau ?? 0, PLANTAS[m.tipo].baseDoBau + soma(m, "armazem", ARMAZEM));
/** Espaço da Adega (só bebidas). */
export const espacoDaAdega = (m: Moradia) => pelo(m, "adega", ADEGA);
export const ocupadoNoBau = (m: Moradia) => m.bau.reduce((s, x) => s + x.qtd, 0);
const ehBebida = (x: Pick<Item, "id">) => itemPorId(x.id)?.categoria === "bebidas";
/** Cabem mais `qtd` deste item? As bebidas ocupam a Adega primeiro. */
export function cabeNoBau(m: Moradia, item: Pick<Item, "id">, qtd: number): boolean {
  const bebidas = m.bau.filter(ehBebida).reduce((s, x) => s + x.qtd, 0) + (ehBebida(item) ? qtd : 0);
  const outros = m.bau.filter((x) => !ehBebida(x)).reduce((s, x) => s + x.qtd, 0) + (ehBebida(item) ? 0 : qtd);
  return outros + Math.max(0, bebidas - espacoDaAdega(m)) <= espacoDoBau(m);
}
/** "12/60" ou "12/60 + adega 20" (para as telas). */
export const textoDoBau = (m: Moradia) => `${ocupadoNoBau(m)}/${espacoDoBau(m)}${espacoDaAdega(m) ? ` + adega ${espacoDaAdega(m)}` : ""}`;

/** Moradores além do dono: a base do tipo + cada Quarto (moradia antiga: nunca menos do que tinha). */
export const maxMoradores = (m: Moradia) => Math.max(m.minimo?.moradores ?? 0, PLANTAS[m.tipo].baseDeMoradores + soma(m, "quarto", QUARTO.moradores));

/** IPTU semanal: só quem tinha IPTU (a mansão), pelo peso de cada cômodo no nível dele. */
export function iptuDe(m: Moradia): number {
  const base = MORADIAS[m.tipo].iptu;
  if (!base) return 0;
  const porPeso = base / PLANTAS[m.tipo].iniciais.length;
  return Math.round(porPeso * comodosDe(m).reduce((s, c) => s + (PESO_NO_IPTU[c.nivel - 1] ?? 0), 0));
}

const pesoDosComodos = (m: Moradia) => comodosDe(m).reduce((s, c) => s + (PESO_NO_IPTU[c.nivel - 1] ?? 0), 0);
/** Contas da casa (luz, água e gás) por semana: o peso dos cômodos × o valor do tipo + cada morador. Toda moradia paga. */
export const contasDe = (m: Moradia) => Math.round(CONTAS.porPeso[m.tipo] * pesoDosComodos(m)) + CONTAS.porMorador * m.moradores.length;
/** O que sai da conta do dono toda semana: contas + IPTU (só a mansão). */
export const semanalTotal = (m: Moradia) => contasDe(m) + iptuDe(m);
/** Contas atrasadas: a casa está sem luz e água (os cômodos param, o baú continua). */
export const semLuz = (m: Moradia) => (m.devendo ?? 0) > 0;

/** O que se pagou nas obras (moradia antiga: a diferença da qualidade). */
export const investidoEm = (m: Moradia) => m.investido ?? (m.qualidade ? precoDeCompra(m.tipo, m.qualidade) - MORADIAS[m.tipo].compra : 0);
/** Quanto a moradia vale: compra + obras (patrimônio; a venda devolve uma parte disto). */
export const valorDe = (m: Moradia) => MORADIAS[m.tipo].compra + investidoEm(m);

/** Os espaços livres: quantos cômodos a mais ainda cabem na planta. */
export const espacosLivres = (m: Moradia) => PLANTAS[m.tipo].iniciais.length + PLANTAS[m.tipo].livres - comodosDe(m).length - (m.obra && !comodosDe(m).some((c) => c.id === m.obra!.comodo) ? 1 : 0);

// ---------------- Efeitos para os outros sistemas ----------------

const moraEm = (u: string, m: Moradia) => m.dono === u || m.moradores.includes(u);
/** Onde a pessoa mora e a casa está com luz (sem luz, os bônus dos cômodos param). */
const ondeMora = (u: string) => MORADIAS_.todos().map(([, m]) => m).filter((m) => moraEm(u, m) && !semLuz(m));

/** A moradia daquele canal (casa: o canal; mansão: o fórum, pai do post; apartamento: o tópico). */
export const moradiaDoCanal = (canal: string, pai: string | null): Moradia | null =>
  MORADIAS_.todos().map(([, m]) => m).find((m) => m.canal && (m.canal === canal || m.canal === pai)) ?? null;

/** Sala: a parte do XP normal que o RP dentro da moradia dá (0: não é moradia, ou não tem sala). */
export function fatorDeXpNoCanal(canal: string, pai: string | null): number {
  const m = moradiaDoCanal(canal, pai);
  return m && !semLuz(m) ? pelo(m, "sala", SALA) : 0;
}

/** Inventivo (Dote): o Escritório de casa dá +1 s (só para quem tem um Escritório que vale). */
export const SEGUNDO_DO_INVENTIVO = 1;
/** Escritório: segundos a mais por rodada nos minigames do trabalho (o melhor das casas onde a pessoa mora). */
export const segundosDoEscritorio = (u: string) => {
  const s = Math.max(0, ...ondeMora(u).map((m) => pelo(m, "escritorio", ESCRITORIO)));
  return s > 0 && temEspecial(u, "escritorio_1") ? s + SEGUNDO_DO_INVENTIVO : s;
};

/** Garagem: desconto no combustível de quem sai da cidade de uma casa onde mora (0 a 1). */
export const descontoDaGaragem = (u: string, cidade: string) =>
  Math.max(0, ...ondeMora(u).filter((m) => m.cidade === cidade).map((m) => pelo(m, "garagem", GARAGEM)));

/** Heliponto: desconto na manutenção semanal das aeronaves (0 a 1). */
export const descontoDoHeliponto = (u: string) => Math.max(0, ...ondeMora(u).map((m) => pelo(m, "heliponto", HELIPONTO)));

/**
 * COMPRAS GRANDES (Destino e Dotes, 30/11/2026): imóveis, veículos, obras e cômodos custam `precoGrande` % a menos (Bom
 * Negociador e afins; o teto já vem do efeitoDe). Quem não tem, paga o preço da tabela.
 */
export function comPrecoGrande(u: string, valor: number): number {
  if (valor <= 0) return valor;
  const d = efeitoDe(u).precoGrande ?? 0;
  return d ? Math.max(1, Math.round(valor * (1 + Math.max(-50, d) / 100))) : valor;
}

/** O nome do cômodo com o número quando há mais de um ("Quarto 2"). */
export function nomeDoComodo(c: Pick<Comodo, "id" | "tipo">): string {
  const n = c.id.match(/-(\d+)$/)?.[1];
  return `${COMODOS[c.tipo].nome}${n ? ` ${n}` : ""}`;
}
