// Catálogo das mensagens fixas: para cada canal, a lista de mensagens (em
// container) que o `montar-servidor` posta e, nas próximas vezes, EDITA.
import { CENTRAL } from "./central.js";
import { COMUNIDADE } from "./comunidade.js";
import { INFO } from "./info.js";
import { cartaoDoLugar, portaDaCidade } from "./lugares.js";
import { EVENTOS, PERSONAGENS } from "./personagens.js";
import { STAFF } from "./staff.js";

const FIXAS = { ...INFO, ...COMUNIDADE, ...CENTRAL, ...PERSONAGENS, ...EVENTOS, ...STAFF };

/**
 * Mensagens de um canal da estrutura, na ordem em que aparecem.
 * @returns {Array<() => Promise<object>>} cada função monta um payload (cartao)
 */
export function mensagensDoCanal(canal, ctx) {
  const cidade = canal.categoria.cidade;
  if (cidade && canal.lugar) {
    return [
      ...(canal.porta ? [async () => portaDaCidade(cidade, ctx)] : []),
      async () => cartaoDoLugar(cidade, canal.lugar),
    ];
  }
  const fn = FIXAS[canal.chave];
  return fn ? [async () => fn(ctx)] : [];
}
