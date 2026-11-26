// NAVEGAÇÃO PADRÃO das telas do celular (pedido do dono, 26/11/2026: "padronizar o Início em todas as telas do
// celular, incluindo o MidaraJobs"). Toda tela de app termina com a MESMA última linha: [↩️ Voltar] [🏠 Início]
// (o Voltar só quando há para onde voltar), como a barra de navegação de um celular. Tela que rola tem, logo
// acima, a linha de ROLAGEM: ⏫ topo, 🔼 subir, 🔽 descer, ⏬ fim (os saltos ficam, para não ir de página em página).
//
// Este módulo não importa nenhum sistema: banco, trabalho, moradia, lojas e CEO usam sem ciclo.

import { type ActionRowBuilder, type ButtonBuilder, type ContainerBuilder } from "discord.js";
import { botao, linha, texto, type Payload } from "../../ui/container.ts";

export const ID_INICIO = "cel:inicio";
export const botaoInicio = () => botao({ id: ID_INICIO, rotulo: "Início", emoji: "🏠" });

export interface Voltar { id: string; rotulo?: string }
/** A última linha de toda tela do celular. `extras`: botões do app que cabem ao lado (até 3). */
export function navegacao(voltar?: Voltar | null, ...extras: ButtonBuilder[]): ActionRowBuilder<ButtonBuilder> {
  return linha(
    ...extras.slice(0, 3),
    ...(voltar ? [botao({ id: voltar.id, rotulo: voltar.rotulo ?? "Voltar", emoji: "↩️" })] : []),
    botaoInicio(),
  );
}

export const horaDeBrasilia = (agora = new Date()) =>
  agora.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });

/** A barra do app em texto (telas do celular só de container: confirmações, formulários). */
export const barraDoApp = (nome: string, extra?: string) => texto(`-# 📱 **${nome}** ・ 🕐 ${horaDeBrasilia()}${extra ? ` ・ ${extra}` : ""}`);

/**
 * Linha de rolagem de uma lista de `total` itens, mostrando `janela` a partir de `inicio`. Os IDs são
 * `${base}:<novo início>:<t|s|d|f>` (a letra final só deixa os quatro IDs diferentes). `passo`: quanto sobe/desce.
 * Rótulos: listas do mais novo para o mais antigo dizem "Mais novos/antigos"; o resto, "Subir/Descer".
 * Devolve null quando tudo cabe numa tela.
 */
export function rolagem(base: string, inicio: number, total: number, janela: number, passo = Math.max(1, Math.floor(janela / 2)),
  rotulos: { topo: string; fim: string } = { topo: "Topo", fim: "Fim" }): ActionRowBuilder<ButtonBuilder> | null {
  if (total <= janela) return null;
  const ultimo = Math.max(0, total - janela);
  const i = Math.max(0, Math.min(inicio, ultimo));
  return linha(
    botao({ id: `${base}:0:t`, rotulo: rotulos.topo, emoji: "⏫", desativado: i === 0 }),
    botao({ id: `${base}:${Math.max(0, i - passo)}:s`, rotulo: "Subir", emoji: "🔼", desativado: i === 0 }),
    botao({ id: `${base}:${Math.min(ultimo, i + passo)}:d`, rotulo: "Descer", emoji: "🔽", desativado: i >= ultimo }),
    botao({ id: `${base}:${ultimo}:f`, rotulo: rotulos.fim, emoji: "⏬", desativado: i >= ultimo }),
  );
}
/** O início pedido, dentro dos limites. */
export const inicioValido = (inicio: number, total: number, janela: number) => Math.max(0, Math.min(Number.isFinite(inicio) ? inicio : 0, Math.max(0, total - janela)));

/**
 * Põe uma tela de outro sistema (já pronta) no padrão do celular: a barra do app no topo (se ainda não tem imagem)
 * e a linha de navegação no fim. Se a última linha já tem 🏠 Início, não mexe.
 */
export function noCelular(p: Payload, app: string, voltar?: Voltar | null): Payload {
  const c = p.components[0] as ContainerBuilder;
  const json = JSON.stringify(c.toJSON());
  if (json.includes(`"${ID_INICIO}"`)) return p;
  if (!json.includes('"type":12')) c.components.unshift(barraDoApp(app));
  c.addActionRowComponents(navegacao(voltar));
  return p;
}

