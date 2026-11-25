// Mensagem fixa no padrão da skill container-discord (seção 5 e 10): cabeçalho com
// a IMAGEM GRANDE do assunto à direita e divisória entre ele e o conteúdo.
import { cartao, divisoria, tituloComIcone, type Cor, type Filho, type OpcoesCartao, type Payload } from "../ui/container.ts";
import type { Ornamento } from "../ui/enfeites.ts";
import { anexos } from "../ui/icone.ts";
import { SeparatorBuilder } from "discord.js";

/** Cabeçalho: [emoji, nome, subtítulo?, ornamento?] (os mesmos argumentos de `titulo`). */
export type Cabecalho = [emoji: string, nome: string, sub?: string | null, ornamento?: Ornamento | null];

/** `cartao` com cabeçalho de imagem grande; sem arte, cai no título com emoji. */
export async function tela(cor: Cor, [emoji, nome, sub, orn]: Cabecalho, filhos: readonly Filho[], opcoes: OpcoesCartao = {}): Promise<Payload> {
  const a = anexos();
  const cab = tituloComIcone(await a.icone(emoji), emoji, nome, sub, orn === undefined ? "sakura" : orn);
  const resto = filhos.filter(Boolean);
  const dividir = resto.length > 0 && !(resto[0] instanceof SeparatorBuilder);
  return cartao(cor, [cab, dividir ? divisoria() : null, ...resto], { ...opcoes, anexos: [...(opcoes.anexos ?? []), ...a.lista] });
}
