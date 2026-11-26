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

export const MAX_AFINIDADE = 1_000;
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
  registrarAcao(de, "presente", 1, agora);
  const valores = ids.map((id) => itemPorId(id)?.afinidade ?? 0).filter((v) => v > 0);
  if (!valores.length || de === para) return { pontos: 0, contados: 0, foraDoTeto: 0, aniversario: false };
  const h = hojeEmBrasilia(new Date(agora));
  const a = aniversarioDe(para);
  const aniversario = !!a && fazAniversario(a, h);
  const chave = `${de}>${para}:${semanaDe(agora)}`;
  const ja = DA_SEMANA.pegar(chave)?.qtd ?? 0;
  const cabem = aniversario ? valores.length : Math.max(0, PRESENTES_POR_SEMANA - ja);
  const contam = valores.sort((x, y) => y - x).slice(0, cabem); // os mais valiosos primeiro
  const pontos = contam.reduce((s, v) => s + v * (aniversario ? 2 : 1), 0);
  if (!aniversario && contam.length) DA_SEMANA.gravar(chave, { qtd: ja + contam.length });
  if (pontos) AFINIDADES.gravar(par(de, para), { pontos: Math.min(MAX_AFINIDADE, afinidadeEntre(de, para) + pontos) });
  return { pontos, contados: contam.length, foraDoTeto: valores.length - contam.length, aniversario };
}
