// Tipos comuns das mensagens fixas.
import type { Payload } from "../ui/container.ts";

/** Menções resolvidas pelo montar-servidor (pela chave de estrutura.ts / cargos.ts). */
export interface Ctx {
  /** Menção de canal: `<#id>`. */
  c(chave: string): string;
  /** Menção de cargo: `<@&id>`. */
  r(chave: string): string;
}

/** Monta a mensagem fixa de um canal. */
export type Fixa = (ctx: Ctx) => MensagemFixa | Promise<MensagemFixa>;

/** Mensagem fixa. No fórum, cada uma vira um post com este nome e estas tags. */
export interface MensagemFixa extends Payload {
  nomeDoPost?: string;
  tagsDoPost?: string[];
}
