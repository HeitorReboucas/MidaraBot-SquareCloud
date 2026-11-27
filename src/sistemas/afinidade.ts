// AFINIDADE entre dois personagens (pedido do dono, 26/11/2026: a semente dos relacionamentos, para os presentes
// terem mecânica). Molde: os corações do Stardew Valley.
//
//   - É do PAR (A com B = B com A), de 0 a 1.000: 10 corações de 100.
//   - Sobe quando um dá ao outro, pelo /dar, um item com `afinidade` (presentes, alguns doces). Cada item conta.
//   - Teto: 2 presentes por SEMANA de quem dá para quem recebe (semana de domingo a sábado, Brasília); o resto do
//     pacote chega, mas não soma afinidade. No ANIVERSÁRIO de quem recebe, vale o dobro e não conta no teto.
//   - Não cai com o tempo (por enquanto) e é só um número: nada força romance (documento, seção 13).

import { colecao } from "../data/banco.ts";
import { itemPorId } from "../data/itens.ts";
import { aniversarioDe, fazAniversario, hojeEmBrasilia } from "./aniversarios.ts";
import { registrarAcao } from "./missoes.ts";
import { efeitoDe } from "./tracos.ts";

export const MAX_AFINIDADE = 1_000;
/** Traço da raça dos dois (feérico +20%, demônio −20%), somado: src/sistemas/tracos.ts. */
const fatorDoPar = (a: string, b: string) => Math.max(0, 1 + ((efeitoDe(a).afinidade ?? 0) + (efeitoDe(b).afinidade ?? 0)) / 100);
export const POR_CORACAO = 100;
export const PRESENTES_POR_SEMANA = 2;

const AFINIDADES = colecao<{ pontos: number }>("afinidades");
/** id = "<quem dá>><quem recebe>:<domingo da semana>" */
const DA_SEMANA = colecao<{ qtd: number }>("presentes-da-semana");

const par = (a: string, b: string) => [a, b].sort().join(":");
export const afinidadeEntre = (a: string, b: string) => AFINIDADES.pegar(par(a, b))?.pontos ?? 0;
export const coracoes = (pontos: number) => Math.floor(pontos / POR_CORACAO);
/** 💗 cheios e 🤍 vazios (emoji de propósito: o ♥ de texto o Discord troca por emoji colorido). */
export const textoDeCoracoes = (pontos: number) => `${"💗".repeat(coracoes(pontos))}${"🤍".repeat(MAX_AFINIDADE / POR_CORACAO - coracoes(pontos))}`;

/** O domingo da semana (Brasília), "AAAA-MM-DD". */
function semanaDe(agora: number): string {
  const h = hojeEmBrasilia(new Date(agora));
  const d = new Date(Date.UTC(h.ano, h.mes - 1, h.dia));
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d.toISOString().slice(0, 10);
}

export interface Ganho { pontos: number; contados: number; foraDoTeto: number; aniversario: boolean }

/** Quem deu (`de`) mandou estes itens para `para` pelo /dar: soma a afinidade. Chame dentro da transação do presente. */
export function registrarPresente(de: string, para: string, ids: (string | undefined)[], agora = Date.now()): Ganho {
  const valores = ids.map((id) => itemPorId(id)?.afinidade ?? 0).filter((v) => v > 0);
  if (!valores.length || de === para) return { pontos: 0, contados: 0, foraDoTeto: 0, aniversario: false };
  // Só presente de verdade (item que dá afinidade) conta para a missão: /dar de só dinheiro não vale.
  registrarAcao(de, "presente", 1, agora);
  const h = hojeEmBrasilia(new Date(agora));
  const a = aniversarioDe(para);
  const aniversario = !!a && fazAniversario(a, h);
  const chave = `${de}>${para}:${semanaDe(agora)}`;
  const ja = DA_SEMANA.pegar(chave)?.qtd ?? 0;
  const cabem = aniversario ? valores.length : Math.max(0, PRESENTES_POR_SEMANA - ja);
  const contam = valores.sort((x, y) => y - x).slice(0, cabem); // os mais valiosos primeiro
  const pontos = Math.round(contam.reduce((s, v) => s + v * (aniversario ? 2 : 1), 0) * fatorDoPar(de, para));
  if (!aniversario && contam.length) DA_SEMANA.gravar(chave, { qtd: ja + contam.length });
  if (pontos) AFINIDADES.gravar(par(de, para), { pontos: Math.min(MAX_AFINIDADE, afinidadeEntre(de, para) + pontos) });
  return { pontos, contados: contam.length, foraDoTeto: valores.length - contam.length, aniversario };
}

// ---------------- Outras fontes (relacionamentos, 26/11/2026) ----------------

/** Teto por DIA de cada fonte, por par (pedido do dono: RP juntos, encontros e conversa no MiChat também sobem a barra). */
export const TETO_POR_DIA = { rp: 40, encontro: 80, chat: 10 } as const;
export type Fonte = keyof typeof TETO_POR_DIA;
const DO_DIA = colecao<{ pontos: number }>("afinidade-dia");

/** Soma afinidade de uma fonte, respeitando o teto do dia (Brasília). Devolve quanto somou. */
export function somarAfinidade(a: string, b: string, pontos: number, fonte: Fonte, agora = Date.now()): number {
  if (a === b || pontos <= 0) return 0;
  const chave = `${par(a, b)}:${fonte}:${hojeEmBrasilia(new Date(agora)).chave}`;
  const ja = DO_DIA.pegar(chave)?.pontos ?? 0;
  const soma = Math.min(Math.round(pontos * fatorDoPar(a, b)), TETO_POR_DIA[fonte] - ja, MAX_AFINIDADE - afinidadeEntre(a, b));
  if (soma <= 0) return 0;
  DO_DIA.gravar(chave, { pontos: ja + soma });
  AFINIDADES.gravar(par(a, b), { pontos: afinidadeEntre(a, b) + soma });
  return soma;
}

/** Tira afinidade (término de relacionamento). */
export function tirarAfinidade(a: string, b: string, pontos: number): void {
  AFINIDADES.gravar(par(a, b), { pontos: Math.max(0, afinidadeEntre(a, b) - pontos) });
}
