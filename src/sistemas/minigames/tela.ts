// A TELA de uma rodada do minigame (container efêmero do 💼 Trabalho): cabeçalho com a empresa, a
// rodada, os acertos, as chances extras e o relógio ao vivo (<t:...:R>), e embaixo o corpo do jogo.

import { ATRIBUTOS } from "../../data/racas.ts";
import { aviso, cartao, divisoria, texto, type Payload, type TipoAviso } from "../../ui/container.ts";
import "./jogos.ts";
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
};

export type Recado = { tipo: TipoAviso; frase: string };

/** `subtitulo`: troca a linha de baixo do título (o cozinhar junto diz de quem é a vez). */
export async function telaDoMinigame(p: Partida, cor: number, recado?: Recado, subtitulo?: string): Promise<Payload> {
  const jogo = jogoDa(p.empresa)!;
  const e = donoDoJogo(p.empresa)!;
  const { filhos, anexos } = await jogo.corpo(p.dados, contexto(p));
  const qual = subtitulo ?? QUAL[p.modo](e.nome);
  const extras = p.perdoes ? ` ・ 🛡️ ${p.perdoes} chance(s) extra` : "";
  return cartao(cor, [
    texto(`## ${e.emoji} ${jogo.nome}\n-# ${qual} ・ rodada **${p.rodada + 1}/${RODADAS}** ・ ✅ ${p.acertos}${extras}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto(`📋 ${instrucaoDe(jogo, p)}\n⏱️ O tempo acaba <t:${Math.ceil(p.prazo / 1000)}:R>`),
    divisoria(),
    ...filhos,
  ], { anexos: anexos ?? [], efemera: true, modulo: "sistema" });
}

/** Uma linha sobre a vantagem do atributo-chave (aparece antes da entrevista, do vestibular e da prova). */
export function vantagemDoAtributo(empresa: string, valor: number, escritorio = 0): string {
  const e = donoDoJogo(empresa);
  const at = ATRIBUTOS.find((a) => a.chave === e?.atributo);
  const margem = margemDeErro(valor);
  return `${at?.emoji ?? "⭐"} Seu ${at?.nome ?? "atributo"} **${valor}**: **${segundosPorRodada(valor) + escritorio} s** por rodada${escritorio ? ` (+${escritorio} s do 💻 Escritório)` : ""}` +
    (margem ? ` e **${margem}** chance(s) extra se errar` : " (com 6 ganha uma chance extra se errar)");
}
