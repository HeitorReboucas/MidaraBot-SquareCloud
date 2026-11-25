// dados/estado.json: os ids que o montar-servidor criou no Discord, por chave
// (as chaves de cargos.ts e estrutura.ts). Versionado: a Square Cloud sobe com ele.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const ARQUIVO_ESTADO = path.join(RAIZ, "dados", "estado.json");

export interface Estado {
  /** chave do cargo -> id */
  cargos: Record<string, string>;
  /** chave da categoria -> id */
  categorias: Record<string, string>;
  /** chave do canal -> id */
  canais: Record<string, string>;
  /** chave do canal -> ids das mensagens fixas, na ordem */
  mensagens: Record<string, string[]>;
}

/** Lê o estado.json (ids do servidor). Lido a cada uso: o montar pode ter mudado. */
export function lerEstado(): Estado {
  return JSON.parse(readFileSync(ARQUIVO_ESTADO, "utf8")) as Estado;
}
