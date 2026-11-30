// Catálogo das mensagens fixas: para cada canal, a lista de mensagens (em
// container) que o `montar-servidor` posta e, nas próximas vezes, EDITA.
import { CENTRAL } from "./central.ts";
import { COMUNIDADE } from "./comunidade.ts";
import { INFO } from "./info.ts";
import { LOJA } from "./loja.ts";
import { cartaoDoLugar, portaDaCidade } from "./lugares.ts";
import { PERSONAGENS } from "./personagens.ts";
import { STAFF } from "./staff.ts";
import type { CanalNaCategoria } from "../data/estrutura.ts";
import type { Ctx, Fixa, MensagemFixa } from "./tipos.ts";

export type { Ctx, Fixa, MensagemFixa } from "./tipos.ts";

const FIXAS: Record<string, Fixa> = { ...INFO, ...COMUNIDADE, ...CENTRAL, ...LOJA, ...PERSONAGENS, ...STAFF };

/** Mensagens de um canal da estrutura, na ordem em que aparecem (cada função monta um payload). */
export function mensagensDoCanal(canal: CanalNaCategoria, ctx: Ctx): (() => Promise<MensagemFixa>)[] {
  const cidade = canal.categoria.cidade;
  const lugar = canal.lugar;
  if (cidade && lugar) {
    return [
      ...(canal.porta ? [async () => portaDaCidade(cidade, ctx)] : []),
      async () => cartaoDoLugar(cidade, lugar),
    ];
  }
  const fn = FIXAS[canal.chave];
  return fn ? [async () => fn(ctx)] : [];
}
