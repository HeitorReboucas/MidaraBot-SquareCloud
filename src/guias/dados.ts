// Pequenas consultas que vários guias usam: o canal de um lugar (menção clicável quando o servidor já está
// montado), a cidade de uma empresa e onde cada item é vendido. Tudo lido dos dados, nada digitado.

import { lerEstado } from "../data/estado.ts";
import { CIDADES, ESCOLAS } from "../data/cidades.ts";
import { EMPRESAS, empresaPorId, type Empresa } from "../data/empresas.ts";
import { LOJAS } from "../data/lojas.ts";
import { precoDe } from "../sistemas/lojas.ts";
import { FICHAS } from "../sistemas/ficha/dados.ts";
import { localDe } from "../sistemas/viagem.ts";
import type { Contexto, Filtro } from "./guia.ts";

/** `<#id>` do canal pela chave do estado.json; sem o estado (teste, servidor não montado), o texto de reserva. */
export function canal(chave: string, reserva: string): string {
  try {
    const id = lerEstado().canais[chave];
    return id ? `<#${id}>` : reserva;
  } catch {
    return reserva;
  }
}

/** Nome da cidade (ou escola) pela chave do canal: "tokyo_shopping-hoshizora" → "Tokyo". */
export function cidadeDoCanal(chaveDoCanal: string): string {
  const prefixo = chaveDoCanal.split("_")[0] ?? "";
  return CIDADES.find((c) => c.chave === prefixo)?.nome ?? ESCOLAS.find((e) => e.chave === prefixo)?.nome ?? prefixo;
}

export const cidadeDaEmpresa = (e: Empresa) => cidadeDoCanal(e.canal);

/**
 * "🛍️ **Shopping Hoshizora** (Tokyo) · #canal". O nome vai sempre escrito: quem está em outra cidade não vê o
 * canal, e a menção de canal escondido aparece sem nome.
 */
export function ondeFica(e: Empresa): string {
  const c = canal(e.canal, "");
  const cidade = cidadeDaEmpresa(e);
  return `${e.emoji} **${e.nome}**${cidade !== e.nome ? ` (${cidade})` : ""}${c ? ` · ${c}` : ""}`;
}

/** As lojas que vendem o item, com o preço de AGORA em cada uma (o CEO pode ter mudado). */
export function ondeVende(item: string): { empresa: Empresa; preco: number }[] {
  return LOJAS.filter((l) => l.itens.some((x) => x.id === item))
    .map((l) => ({ empresa: empresaPorId(l.empresa)!, preco: precoDe(l.empresa, item) }))
    .filter((x) => x.empresa);
}

/** O menor preço do item entre as lojas (null: ninguém vende). */
export function menorPreco(item: string): { empresa: Empresa; preco: number } | null {
  return ondeVende(item).sort((a, b) => a.preco - b.preco)[0] ?? null;
}

export const empresasDoTipo = (tipo: Empresa["tipo"]) => EMPRESAS.filter((e) => e.tipo === tipo);

// ---------------- O leitor ----------------

/** A ficha de quem está lendo (null: sem usuário ou sem ficha aprovada; aí o guia mostra só a regra geral). */
export const fichaDoLeitor = (ctx: Contexto) => (ctx.usuario ? FICHAS.pegar(ctx.usuario) : null);

/** A cidade onde o leitor está (em viagem: a de origem). */
export const cidadeDoLeitor = (ctx: Contexto) => (fichaDoLeitor(ctx) ? localDe(ctx.usuario!).cidade : null);

/** Filtro por cidade (as escolas entram na cidade onde ficam). */
export const filtrosDeCidade = (): Filtro[] => CIDADES.map((c) => ({ valor: c.chave, rotulo: c.nome, emoji: c.emoji }));

/** A cidade do canal: "tokyo_shopping-hoshizora" → "tokyo"; canal de escola → a cidade da escola. */
export function cidadeDaChaveDoCanal(chaveDoCanal: string): string {
  const prefixo = chaveDoCanal.split("_")[0] ?? "";
  if (CIDADES.some((c) => c.chave === prefixo)) return prefixo;
  const escola = ESCOLAS.find((e) => e.chave === prefixo);
  return CIDADES.find((c) => c.nome === escola?.local)?.chave ?? prefixo;
}