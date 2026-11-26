// Pequenas consultas que vários guias usam: o canal de um lugar (menção clicável quando o servidor já está
// montado), a cidade de uma empresa e onde cada item é vendido. Tudo lido dos dados, nada digitado.

import { lerEstado } from "../data/estado.ts";
import { CIDADES, ESCOLAS } from "../data/cidades.ts";
import { EMPRESAS, empresaPorId, type Empresa } from "../data/empresas.ts";
import { LOJAS } from "../data/lojas.ts";
import { precoDe } from "../sistemas/lojas.ts";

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
  return `${e.emoji} **${e.nome}** (${cidadeDaEmpresa(e)})${c ? ` · ${c}` : ""}`;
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
