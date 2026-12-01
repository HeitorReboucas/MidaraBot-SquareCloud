// Atalho para o /guia a partir das telas dos sistemas (MiJobs, MiBank, mochila, bilheteria...): o botão
// "❓ Como funciona" abre o guia daquele sistema NA MESMA tela, e o "↩️ Voltar" do guia devolve para a tela de
// origem (o customId de volta é um botão do próprio sistema, que ele já sabe tratar).
// Este módulo não importa guia nenhum: os sistemas usam sem ciclo de import.
//
// customIds do /guia (telas.ts lê):
//   guia:ver:<guia>:<página>:<filtro>[:<volta...>]   página de um guia ("-" = filtro padrão)
//   guia:menu[:<volta...>]                           o menu com todos os guias
//   guia:abrir[:<volta...>]                          menu de seleção do menu principal (valor = o guia)
//   guia:ir:<guia>:<filtro>[:<volta...>]             "Ir para…" (valor = a página)
//   guia:filtro:<guia>[:<volta...>]                  "Ver de…" (valor = o filtro)
// Clique num botão de guia numa mensagem PÚBLICA (ex.: o fixado do canal do guia) abre uma resposta só para quem clicou.

import { ActionRowBuilder, ButtonBuilder, type ContainerBuilder } from "discord.js";
import { LIMITES_V2, botao, linha, medirV2, type Payload } from "../ui/container.ts";

const TETO_DO_ID = 100;

/** Junta a volta no fim do customId, se couber nos 100 caracteres do Discord (senão, sai sem volta). */
export const comVolta = (base: string, volta?: string | null) => (volta && `${base}:${volta}`.length <= TETO_DO_ID ? `${base}:${volta}` : base);

export const idDaPagina = (guia: string, pagina: number, filtro?: string | null, volta?: string | null) =>
  comVolta(`guia:ver:${guia}:${pagina}:${filtro || "-"}`, volta);

/** O botão "❓ Como funciona" de uma tela de sistema. `volta`: o customId que reabre a tela de origem. */
export const botaoDoGuia = (guia: string, volta?: string | null) =>
  botao({ id: idDaPagina(guia, 0, null, volta), rotulo: "Como funciona", emoji: "❓" });

/**
 * Põe o "❓ Como funciona" numa tela pronta: na última linha de botões, se houver lugar (até 5), ou numa linha nova.
 * Se a tela já está no teto de componentes do Discord, devolve como veio.
 */
export function comAtalhoDoGuia(p: Payload, guia: string, volta?: string | null): Payload {
  const c = p.components[0] as ContainerBuilder | undefined;
  if (!c) return p;
  if (JSON.stringify(c.toJSON()).includes('"label":"Como funciona"')) return p;
  // Pelo tipo do componente (1 = linha, 2 = botão), não por instanceof: as linhas podem vir de outra cópia da classe (discord.js x
  // @discordjs/builders) e aí o instanceof falha e o atalho caía numa linha nova embaixo da navegação.
  const tipo = (x: unknown) => (x as { data?: { type?: number } }).data?.type;
  const linhas = c.components.filter((x): x is ActionRowBuilder<ButtonBuilder> => tipo(x) === 1);
  const ultima = linhas.at(-1);
  const cabe = !!ultima && ultima.components.length < 5 && ultima.components.every((x) => tipo(x) === 2);
  if (medirV2(p.components).componentes + (cabe ? 1 : 2) > LIMITES_V2.componentes) return p;
  const b = botaoDoGuia(guia, volta);
  if (cabe) ultima!.setComponents(b, ...ultima!.components);
  // Linha nova ANTES da última (a da navegação, ↩️ Voltar 🏠 Início, continua sendo a de baixo).
  else if (ultima) c.spliceComponents(c.components.indexOf(ultima), 0, linha(b));
  else c.addActionRowComponents(linha(b));
  return p;
}
