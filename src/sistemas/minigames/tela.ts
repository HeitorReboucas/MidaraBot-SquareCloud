// A TELA de uma rodada do minigame (container efêmero do 💼 Trabalho): cabeçalho com a empresa, a
// rodada, os acertos, as chances extras e o relógio ao vivo (<t:...:R>), e embaixo o corpo do jogo.

import { ContainerBuilder } from "discord.js";
import { ATRIBUTOS } from "../../data/racas.ts";
import { aviso, cartao, divisoria, texto, type Payload, type TipoAviso } from "../../ui/container.ts";
import "./jogos.ts";
import "./jogos-atendimento.ts";
import "./jogos-entretenimento.ts";
import "./jogos-estudo.ts";
import "./jogos-cozinha.ts";
import { RODADAS, contexto, donoDoJogo, instrucaoDe, jogoDa, margemDeErro, segundosPorRodada, type Modo, type Partida } from "./motor.ts";

const QUAL: Record<Modo, (nome: string) => string> = {
  entrevista: (n) => `Entrevista na ${n}`,
  turno: (n) => `Ponto na ${n}`,
  vestibular: (n) => `Vestibular ・ ${n}`,
  prova: (n) => `Prova ・ ${n}`,
  teste: (n) => `🧪 Teste da equipe ・ ${n}`,
  cozinha: () => "Cozinhando com capricho",
  lazer: (n) => `🎟️ Diversão ・ ${n}`,
  licenca: () => "🪪 Prova da licença de arma",
  treino: (n) => `🏋️ Treino no dojô ・ ${n}`,
};

export type Recado = { tipo: TipoAviso; frase: string };

/** `subtitulo`: troca a linha de baixo do título (o cozinhar junto diz de quem é a vez). */
export async function telaDoMinigame(p: Partida, cor: number, recado?: Recado, subtitulo?: string): Promise<Payload> {
  const jogo = jogoDa(p.empresa)!;
  const e = donoDoJogo(p.empresa)!;
  const { filhos, anexos } = await jogo.corpo(p.dados, contexto(p));
  const qual = subtitulo ?? QUAL[p.modo](e.nome);
  const extras = (p.perdoes ? ` ・ 🛡️ ${p.perdoes} chance(s) extra` : "") + (p.dificuldade ? ` ・ ${"🔥".repeat(p.dificuldade)} cargo ${p.dificuldade === 2 ? "do topo" : "acima"}` : "");
  return comLance(cartao(cor, [
    texto(`## ${e.emoji} ${jogo.nome}\n-# ${qual} ・ rodada **${p.rodada + 1}/${RODADAS}** ・ ✅ ${p.acertos}${extras}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    // O que o Destino e os Dotes deram nesta partida: só na primeira tela.
    p.bonus?.length && !p.lance ? texto(`-# ✨ ${p.bonus.join(" ・ ")}`) : null,
    texto(`📋 ${instrucaoDe(jogo, p)}\n⏱️ O tempo acaba <t:${Math.ceil(p.prazo / 1000)}:R>`),
    divisoria(),
    ...filhos,
  ], { anexos: anexos ?? [], efemera: true, modulo: "sistema" }), p.lance ?? 0);
}

/** Troca cada custom_id (de cada componente, em qualquer profundidade). */
function trocarIds(p: Payload, troca: (id: string) => string): Payload {
  const andar = (o: unknown): unknown => {
    if (Array.isArray(o)) return o.map(andar);
    if (!o || typeof o !== "object") return o;
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === "custom_id" && typeof v === "string" ? troca(v) : andar(v)]));
  };
  return { ...p, components: p.components.map((c) => new ContainerBuilder(andar(c.toJSON()) as ConstructorParameters<typeof ContainerBuilder>[0])) };
}

/** Põe o lance da partida no fim dos ids do jogo (`mg:b:3` → `mg:b:3~5`): o clique numa tela de uma rodada que já passou
 *  (clique duplo no último botão, ou a tela nova ainda subindo) chega com o lance antigo e o motor ignora (28/11/2026). */
export const comLance = (p: Payload, lance: number): Payload => trocarIds(p, (id) => (id.startsWith("mg:") ? `${id}~${lance}` : id));

/** Separa o id do lance (`mg:b:3~5` → ["mg:b:3", 5]); id sem lance (tela de antes desta mudança) volta sem ele. */
export function tirarLance(id: string): [string, number | undefined] {
  const m = /^(.*)~(\d+)$/.exec(id);
  return m ? [m[1]!, Number(m[2])] : [id, undefined];
}

/** Uma linha sobre a vantagem do atributo-chave (aparece antes da entrevista, do vestibular e da prova). */
export function vantagemDoAtributo(empresa: string, valor: number, escritorio = 0): string {
  const e = donoDoJogo(empresa);
  const at = ATRIBUTOS.find((a) => a.chave === e?.atributo);
  const margem = margemDeErro(valor);
  const doJogo = jogoDa(empresa)?.segundosExtra ?? 0;
  return `${at?.emoji ?? "⭐"} Seu ${at?.nome ?? "atributo"} **${valor}**: **${segundosPorRodada(valor) + escritorio + doJogo} s** por rodada${escritorio ? ` (+${escritorio} s do 💻 Escritório)` : ""}${doJogo ? ` (+${doJogo} s deste jogo, que é de ler)` : ""}` +
    (margem ? ` e **${margem}** chance(s) extra se errar` : " (com 6 ganha uma chance extra se errar)");
}

// ---------------- Em dupla (cozinhar junto, lazer em dupla) ----------------

/** De quem é a vez na partida em dupla: quem chamou joga as rodadas 1 e 3; quem aceitou, a 2. */
export const vezDe = (rodada: number, quemChamou: string, parceiro: string) => (rodada === 1 ? parceiro : quemChamou);

/** Troca os ids do jogo (mg:…) por `<prefixo>:mg:<quem chamou>:…`, para a partida em dupla (mensagem pública) não cair no
 *  clique do jogo de uma pessoa só e dizer de quem é a partida (o motor guarda a partida no nome de quem chamou). */
export function idsDaDupla(p: Payload, prefixo: string, quemChamou: string): Payload {
  return trocarIds(p, (id) => (id.startsWith("mg:") ? `${prefixo}:mg:${quemChamou}:${id.slice(3)}` : id));
}
