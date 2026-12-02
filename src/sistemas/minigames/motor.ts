// MOTOR dos minigames do trabalho (25/11/2026, pedido do dono): um jogo por empresa
// (src/sistemas/minigames/jogos.ts), jogado ao BATER PONTO (o resultado mexe no salário do turno) e na
// ENTREVISTA (para entrar, precisa de Bom ou Excelente). Os ESTUDOS (26/11/2026) usam o mesmo motor: um jogo por
// curso (jogos-estudo.ts), no VESTIBULAR e na PROVA de cada período; esses jogos dizem o "dono" deles (nome, emoji e
// atributo), porque não são de uma empresa.
//
//   - 3 rodadas, cada uma com relógio: 15 s + 2 s por ponto do ATRIBUTO-CHAVE da empresa.
//   - MARGEM DE ERRO pelo atributo: 6+ perdoa 1 erro, 9+ perdoa 2. Errar (ou estourar o tempo) com
//     margem sobrando dá outra chance na mesma rodada, com outra situação sorteada.
//   - Placar pelos acertos: 3 Excelente (+30%), 2 Bom (+10%), 1 Raspando (0%), 0 Mal (−20%).
//   - Abandonar (sumir sem responder) conta como Mal (decisão do dono).
//   - DIFICULDADE pelo cargo (pedido do dono, 27/11/2026: "o CEO não joga o mesmo que o estagiário"): 0 no primeiro cargo
//     (e na entrevista), 1 nos do meio, 2 nos dois do topo (`dificuldadeDoCargo`). Cada nível tira 2 s da rodada e o jogo
//     que sabe usar fica mais exigente (`sortear(sorte, antes, dificuldade)`, `ctx.dificuldade`).
//
// IDs que os jogos usam nas telas: mg:b:<valor> (botão), mg:s (menu que já responde), mg:m:<chave>
// (menu de uma escolha entre várias, confirmada por mg:ok), mg:f (abre o formulário "mgform").

import type { AttachmentBuilder, ModalBuilder } from "discord.js";
import { colecao } from "../../data/banco.ts";
import { empresaPorId } from "../../data/empresas.ts";
import type { ChaveAtributo } from "../../data/racas.ts";
import type { Filho } from "../../ui/container.ts";
import { segundosDoEscritorio } from "../casa-efeitos.ts";
import { segundosDoBuff } from "../necessidades.ts";
import { atributoDe } from "../acessorios-dados.ts";
import { FICHAS } from "../ficha/dados.ts";
import { efeitoDe } from "../tracos.ts";
import { aoTerminar, prepararPartida, salvamento, tempoExtra, IMPROVISO_S } from "./destino-e-dotes.ts";

export type Sorte = () => number;
export const escolher = <T>(lista: readonly T[], sorte: Sorte): T => lista[Math.floor(sorte() * lista.length)]!;
export const embaralhar = <T>(lista: readonly T[], sorte: Sorte): T[] =>
  lista.map((x) => [sorte(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

export type Resposta = (
  | { tipo: "botao"; valor: string }
  | { tipo: "menu"; valores: Record<string, readonly string[]> }
  | { tipo: "form"; campos: Record<string, string | readonly string[]> }
) & {
  /** O lance da tela em que a pessoa clicou (o `~N` no fim do id, `comLance` em tela.ts). Diferente do da partida = clique
   *  numa tela velha (clique duplo, ou a tela nova ainda subia): é ignorado, em vez de julgado como o passo seguinte. */
  lance?: number;
};

/** fim: a rodada acabou (certa ou não). continua: o jogo andou um passo dentro da rodada (sequências). */
/** `motivo`: o que deu errado, em poucas palavras (vira o recado da próxima tela no lugar de "Errou essa"). */
export type Veredito = { fim: true; certo: boolean; motivo?: string } | { fim: false; dados: unknown };

export interface Contexto {
  rodada: number;
  inicio: number;
  prazo: number;
  /** Escolhas já feitas nos menus mg:m:<chave> desta rodada. */
  escolhas: Record<string, string>;
  /** Como foram as rodadas anteriores (true = acertou). */
  resultados?: readonly boolean[];
  /** 0 (primeiro cargo), 1 (meio) ou 2 (topo): ver `dificuldadeDoCargo`. */
  dificuldade?: number;
  /** Intuição Extraordinária (Dote): na 1ª rodada, o jogo de menu mostra uma opção errada riscada (o molde do pedido). */
  riscar?: boolean;
}

export interface Jogo<D = any> {
  nome: string;
  /** O que fazer, numa linha (aparece em toda rodada). Pode mudar com a rodada (a cozinha: uma etapa por rodada). */
  instrucao: string | ((d: D, ctx: Contexto) => string);
  /** `antes`: os dados da rodada anterior (ou da tentativa perdoada), para o jogo manter o que vale a partida toda. */
  /** `dificuldade`: 0, 1 ou 2 (pelo cargo); jogo que não usa ignora. */
  sortear(sorte: Sorte, antes?: D, dificuldade?: number): D;
  corpo(d: D, ctx: Contexto): Promise<{ filhos: Filho[]; anexos?: AttachmentBuilder[] }> | { filhos: Filho[]; anexos?: AttachmentBuilder[] };
  formulario?(d: D): ModalBuilder;
  julgar(d: D, r: Resposta, agora: number, ctx: Contexto): Veredito;
  /** Jogo que não é de uma empresa (os dos estudos): de quem é e o atributo que ajuda. */
  dono?: { nome: string; emoji: string; atributo: ChaveAtributo };
  /** Segundos A MAIS por rodada, para o jogo de ler e montar (pedido do dono, 27/11/2026: "nem dá tempo de ler e aplicar").
   *  Soma ao tempo do atributo; a dificuldade do cargo continua tirando. */
  segundosExtra?: number;
}

/** "teste": a equipe jogando para ver como é (`/admin-economia empresas testar`); no fim, só o placar.
 *  "cozinha": cozinhar com capricho na 🍳 Cozinha de casa (jogos-cozinha.ts; o fim em casa.ts). */
export type Modo = "turno" | "entrevista" | "vestibular" | "prova" | "teste" | "cozinha" | "lazer" | "licenca" | "treino";

export interface Partida {
  empresa: string;
  modo: Modo;
  rodada: number;
  acertos: number;
  perdoes: number;
  /** Segundos por rodada (pelo atributo). */
  segundos: number;
  inicio: number;
  prazo: number;
  dados: unknown;
  escolhas: Record<string, string>;
  /** Como foram as rodadas já jogadas (partidas antigas não têm). */
  resultados?: boolean[];
  /** Aberta na Activity do Discord (src/atividade/): o relógio só começa quando a página carrega (`armarRelogio`). */
  esperando?: boolean;
  /** 0, 1 ou 2 (pelo cargo; partidas antigas não têm = 0). */
  dificuldade?: number;
  /** Quantas vezes a rodada foi sorteada (rodada nova ou outra chance): vai no id dos botões, para o clique numa tela de
   *  uma rodada que já passou não contar. Dentro da rodada não muda: clicar rápido (+100 g três vezes, a faca duas vezes
   *  para cima) é de propósito. Jogo que muda os botões no meio da rodada se protege sozinho (o giro da barraca). */
  lance?: number;
  // --- Destino e Dotes (destino-e-dotes.ts, 30/11/2026) ---
  /** Segundos a mais (ou a menos) em cada rodada, além de `segundos`: a 1ª rodada, a etapa da cozinha. */
  extras?: number[];
  /** Já usou o salvamento da partida (golpe de sorte, refazer a rodada ou o primeiro erro do dia). */
  salvou?: true;
  /** Mostra uma opção errada riscada na 1ª rodada (Intuição Extraordinária). */
  riscar?: true;
  /** O que o Destino e os Dotes deram nesta partida (a primeira tela mostra). */
  bonus?: string[];
}

/** Coleção "partidas": a partida em andamento de cada pessoa (uma por vez). */
export const PARTIDAS = colecao<Partida>("partidas");
export const RODADAS = 3;
/** Depois do prazo, quanto esperar até contar como abandono. */
export const TOLERANCIA_MS = 60_000;
/** A partida aberta na Activity espera na tela inicial (receita, etapas, chamar alguém) até 15 min antes de contar como largada. */
export const ESPERA_DA_TELA_INICIAL_MS = 15 * 60_000;

export type Nivel = "excelente" | "bom" | "raspando" | "mal";
export const RESULTADOS: Record<Nivel, { nome: string; emoji: string; bonus: number }> = {
  excelente: { nome: "Excelente", emoji: "🌟", bonus: 0.3 },
  bom: { nome: "Bom", emoji: "✨", bonus: 0.1 },
  raspando: { nome: "Raspando", emoji: "😅", bonus: 0 },
  mal: { nome: "Mal", emoji: "💦", bonus: -0.2 },
};
export const nivelPelosAcertos = (acertos: number): Nivel => (acertos >= 3 ? "excelente" : acertos === 2 ? "bom" : acertos === 1 ? "raspando" : "mal");
export const passouNaEntrevista = (n: Nivel) => n === "excelente" || n === "bom";

/** Vantagens do atributo-chave: mais tempo e margem de erro. */
export const segundosPorRodada = (atributo: number) => 15 + 2 * atributo;
export const margemDeErro = (atributo: number) => (atributo >= 9 ? 2 : atributo >= 6 ? 1 : 0);

/** Dificuldade do minigame pelo cargo `cargo` (índice) numa empresa de `total` cargos: 0 no primeiro, 2 nos dois do topo. */
export const dificuldadeDoCargo = (cargo: number, total: number) => (cargo <= 0 ? 0 : cargo >= total - 2 ? 2 : 1);
/** Segundos a menos por rodada em cada nível de dificuldade. */
export const SEGUNDOS_POR_DIFICULDADE = 2;

let jogos: Record<string, Jogo> = {};
/** Os jogos se registram aqui (jogos.ts, jogos-estudo.ts), para o motor não depender deles. */
export function registrarJogos(lista: Record<string, Jogo>): void {
  jogos = { ...jogos, ...lista };
}
export const jogoDa = (empresa: string): Jogo | null => jogos[empresa] ?? null;
/** De quem é o jogo (a empresa ou o dono do jogo de estudo): nome, emoji e o atributo que ajuda. */
export function donoDoJogo(id: string): { nome: string; emoji: string; atributo: ChaveAtributo } | null {
  const e = empresaPorId(id);
  return e ? { nome: e.nome, emoji: e.emoji, atributo: e.atributo } : jogoDa(id)?.dono ?? null;
}

export const contexto = (p: Partida): Contexto => ({
  rodada: p.rodada, inicio: p.inicio, prazo: p.prazo, escolhas: p.escolhas, resultados: p.resultados ?? [], dificuldade: p.dificuldade ?? 0,
  ...(p.riscar && p.rodada === 0 ? { riscar: true } : {}),
});
/** Os segundos da rodada `rodada` (os de toda rodada + o extra dela; nunca menos de 5). */
export const segundosDaRodada = (p: Partida, rodada = p.rodada) => Math.max(5, p.segundos + (p.extras?.[rodada] ?? 0));
/** A instrução da rodada (fixa ou pela rodada). */
export const instrucaoDe = (jogo: Jogo, p: Partida) => (typeof jogo.instrucao === "function" ? jogo.instrucao(p.dados, contexto(p)) : jogo.instrucao);

/** Começa a partida da pessoa naquela empresa (substitui uma antiga). */
export function iniciarPartida(usuario: string, empresa: string, modo: Modo, agora = Date.now(), sorte: Sorte = Math.random, segundosExtra = 0, dificuldade = 0): Partida | null {
  const jogo = jogoDa(empresa);
  const dono = donoDoJogo(empresa);
  if (!jogo || !dono) return null;
  // Os acessórios limpos somam no atributo (até +3, podendo passar do potencial; acessorios-dados.ts).
  const atributo = atributoDe(usuario, dono.atributo);
  // O 💻 Escritório de casa dá segundos a mais por rodada (cômodos, casa-efeitos.ts).
  const buff = segundosDoBuff(usuario);
  const tira = SEGUNDOS_POR_DIFICULDADE * dificuldade;
  const segundos = segundosPorRodada(atributo) + segundosDoEscritorio(usuario) + buff + (efeitoDe(usuario).minigame?.[dono.atributo] ?? 0) + segundosExtra
    + (jogo.segundosExtra ?? 0) - tira;
  const dados = jogo.sortear(sorte, undefined, dificuldade);
  // Destino e Dotes: segundos e perdões por alvo, momento e especiais (destino-e-dotes.ts). Se falhar, a partida segue sem eles.
  const etapas = (dados as { etapas?: unknown } | null)?.etapas;
  const d = seguro(() => prepararPartida(usuario, empresa, modo, dono.atributo, {
    dificuldade, tiraDaDificuldade: tira, buff, rodadas: RODADAS, agora,
    ...(Array.isArray(etapas) ? { etapas: etapas.map(String) } : {}),
  }), { segundos: 0, perdao: 0 });
  const p: Partida = {
    empresa, modo, rodada: 0, acertos: 0, perdoes: margemDeErro(atributo) + d.perdao, segundos: segundos + d.segundos,
    inicio: agora, prazo: 0, dados, escolhas: {}, resultados: [],
    ...(dificuldade ? { dificuldade } : {}),
    ...(d.extras ? { extras: d.extras } : {}), ...(d.riscar ? { riscar: d.riscar } : {}), ...(d.bonus ? { bonus: d.bonus } : {}),
  };
  return PARTIDAS.gravar(usuario, { ...p, prazo: agora + segundosDaRodada(p, 0) * 1000 });
}

export type Andamento =
  | { estado: "continua"; partida: Partida; recado?: string; acertou?: boolean }
  | { estado: "fim"; empresa: string; modo: Modo; nivel: Nivel; acertos: number; resultados?: boolean[] }
  | { estado: "sem-partida" };

/** Uma resposta do jogador. Confere o relógio, julga, aplica a margem e avança. */
export function responder(usuario: string, r: Resposta, agora = Date.now(), sorte: Sorte = Math.random): Andamento {
  const p = PARTIDAS.pegar(usuario);
  const jogo = p && jogoDa(p.empresa);
  if (!p || !jogo) return { estado: "sem-partida" };
  // Clique numa tela de outra rodada: nada acontece (a tela de agora é redesenhada, sem recado).
  if (r.lance != null && r.lance !== (p.lance ?? 0)) return { estado: "continua", partida: p };
  const lance = (p.lance ?? 0) + 1;
  let atrasou = agora > p.prazo;
  let improviso = "";
  // Improvisador (Dote): 1 vez por dia, o tempo que acabou ganha +8 s. Clicou dentro deles: o clique vale; depois: +8 s a partir de agora.
  if (atrasou && seguro(() => tempoExtra(usuario, p, agora), false)) {
    const prazo = p.prazo + IMPROVISO_S * 1000;
    if (agora > prazo) {
      return { estado: "continua", partida: PARTIDAS.gravar(usuario, { ...p, prazo: agora + IMPROVISO_S * 1000 }), recado: `🎒 O tempo acabou, mas você improvisou: +${IMPROVISO_S} s!` };
    }
    p.prazo = prazo;
    atrasou = false;
    improviso = ` 🎒 Improvisou +${IMPROVISO_S} s.`;
  }
  const v: Veredito = atrasou ? { fim: true, certo: false } : jogo.julgar(p.dados, r, agora, contexto(p));
  if (!v.fim) return { estado: "continua", partida: PARTIDAS.gravar(usuario, { ...p, dados: v.dados }), ...(improviso ? { recado: improviso.trim() } : {}) };
  // Errou (ou o tempo acabou) com margem: outra chance na mesma rodada, com outra situação.
  if (!v.certo && p.perdoes > 0) {
    const novo = { ...p, lance, perdoes: p.perdoes - 1, inicio: agora, prazo: agora + segundosDaRodada(p) * 1000, dados: jogo.sortear(sorte, p.dados, p.dificuldade ?? 0), escolhas: {} };
    const erro = atrasou ? "O tempo acabou" : v.motivo ?? "Não foi dessa vez";
    return { estado: "continua", partida: PARTIDAS.gravar(usuario, novo), recado: `${erro}, mas o seu atributo te deu outra chance!` };
  }
  // Sem perdão sobrando: um salvamento do Destino ou de um Dote (no máximo 1 por partida).
  let certo = v.certo;
  let salvo = "";
  if (!certo) {
    const s = seguro(() => salvamento(usuario, p, sorte, agora), null);
    if (s && s.tipo !== "golpe") {
      const novo = { ...p, lance, salvou: true as const, inicio: agora, prazo: agora + segundosDaRodada(p) * 1000, dados: jogo.sortear(sorte, p.dados, p.dificuldade ?? 0), escolhas: {} };
      return { estado: "continua", partida: PARTIDAS.gravar(usuario, novo), recado: s.recado };
    }
    if (s) {
      // O golpe que não sai também gasta o salvamento da partida.
      p.salvou = true;
      if (s.recado) {
        certo = true;
        salvo = s.recado;
      }
    }
  }
  const acertos = p.acertos + (certo ? 1 : 0);
  const rodada = p.rodada + 1;
  const resultados = [...(p.resultados ?? []), certo];
  if (rodada >= RODADAS) {
    PARTIDAS.apagar(usuario);
    const nivel = nivelPelosAcertos(acertos);
    seguro(() => aoTerminar(usuario, p.empresa, p.modo, nivel, agora), undefined);
    return { estado: "fim", empresa: p.empresa, modo: p.modo, nivel, acertos, resultados };
  }
  const prox = { ...p, lance, rodada, acertos, resultados, inicio: agora, prazo: agora + segundosDaRodada(p, rodada) * 1000, dados: jogo.sortear(sorte, p.dados, p.dificuldade ?? 0), escolhas: {} };
  const recado = (salvo || (v.certo ? "Certo!" : atrasou ? "O tempo acabou." : v.motivo ? `${v.motivo}.` : "Errou essa.")) + improviso;
  return { estado: "continua", partida: PARTIDAS.gravar(usuario, prox), recado, acertou: certo && !atrasou };
}

/** Roda uma parte do Destino e Dotes sem deixar o erro dela derrubar a partida. */
function seguro<T>(f: () => T, se: T): T {
  try {
    return f();
  } catch (e) {
    console.error("Minigame (Destino e Dotes):", e);
    return se;
  }
}

/** A Activity abriu: o relógio da partida que estava `esperando` começa agora (o tempo de carregar a página não conta).
 *  Só a primeira vez; depois devolve a partida como está. */
export function armarRelogio(usuario: string, agora = Date.now()): Partida | null {
  const p = PARTIDAS.pegar(usuario);
  if (!p?.esperando) return p;
  const { esperando: _, ...resto } = p;
  return PARTIDAS.gravar(usuario, { ...resto, inicio: agora, prazo: agora + segundosDaRodada(p) * 1000 });
}

/** Escolha num menu mg:m:<chave> (fica guardada até o mg:ok). */
export function guardarEscolha(usuario: string, chave: string, valor: string): Partida | null {
  const p = PARTIDAS.pegar(usuario);
  return p ? PARTIDAS.gravar(usuario, { ...p, escolhas: { ...p.escolhas, [chave]: valor } }) : null;
}

/** Partidas paradas além do prazo (+1 min): contam como Mal. A rotina dos empregos chama. */
export function abandonadas(agora = Date.now()): { usuario: string; empresa: string; modo: Modo }[] {
  const lista: { usuario: string; empresa: string; modo: Modo }[] = [];
  for (const [usuario, p] of PARTIDAS.todos()) {
    // Na tela inicial da Activity (o relógio nem começou): espera mais, para dar tempo de chamar alguém.
    if (agora <= p.prazo + TOLERANCIA_MS + (p.esperando ? ESPERA_DA_TELA_INICIAL_MS : 0)) continue;
    PARTIDAS.apagar(usuario);
    // Largada conta como Mal (o Destino e os Dotes que olham o Mal também contam).
    seguro(() => aoTerminar(usuario, p.empresa, p.modo, "mal", agora), undefined);
    lista.push({ usuario, empresa: p.empresa, modo: p.modo });
  }
  return lista;
}
