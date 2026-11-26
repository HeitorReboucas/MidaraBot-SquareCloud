// Telas da COZINHA para a parte 2 do trailer: a mesa de preparo de verdade (src/ui/cozinha-imagem.ts) em cada etapa,
// passo a passo, com duas receitas que juntas mostram as 6 etapas: Curry caseiro (cesta, panela, fogo) e Marmita
// caseira (cortar, temperar, frigideira). Também a ficha de cada receita e o prato pronto com a mascote.
// As animações vêm a 30 quadros por segundo e soltas (`ANIMACAO`), em vez do GIF leve do Discord.

import { desenharMesa, desenharPrato, desenharReceita, type Animacao, type CenaDaCozinha, type Desenho, type Faixa } from "../../src/ui/cozinha-imagem.ts";
import { EMOJI_DA_ETAPA, INGREDIENTES_DA_MESA, NA_RECEITA, TEMPEROS, type Etapa } from "../../src/sistemas/minigames/jogos-cozinha.ts";
import { RECEITAS } from "../../src/data/comodos.ts";
import { itemPorId } from "../../src/data/itens.ts";

/** O vídeo roda a 30 quadros por segundo: as animações da cozinha vêm assim, lisas. */
const ANIMACAO: Animacao = { fps: 30, soltos: true };

const ing = (id: string) => INGREDIENTES_DA_MESA[id]!;
const prato = (id: string) => ({ nome: itemPorId(id)!.nome, emoji: itemPorId(id)!.emoji });
export const CURRY = prato("curry_caseiro");
export const MARMITA = prato("marmita_caseira");

const faixa = (etapas: Etapa[], atual: number): Faixa => ({ emojis: etapas.map((e) => EMOJI_DA_ETAPA[e]), atual, resultados: Array.from({ length: atual }, () => true) });

// ---------------- Curry: cesta, panela, fogo ----------------

const DO_CURRY = ["batata", "cenoura", "cebola", "carne"];
const ETAPAS_DO_CURRY: Etapa[] = ["cesta", "panela", "fogo"];
const MESA = ["morango", "batata", "queijo", "cenoura", "chocolate", "cebola", "tomate", "carne"];

/** 🧺 A cesta enchendo: 0 a 4 ingredientes pegos da mesa. */
export const cesta = (pegos: number): Promise<Desenho> => desenharMesa(CURRY, {
  etapa: "cesta", faixa: faixa(ETAPAS_DO_CURRY, 0), pedidos: DO_CURRY.map(ing), mesa: MESA.map(ing), pegos: [1, 3, 5, 7].slice(0, pegos),
});

/** 🥄 A panela: os ingredientes entrando na ordem e depois as mexidas (a colher girando). */
export const panela = (naPanela: number, mexidas: number): Promise<Desenho> => desenharMesa(CURRY, {
  etapa: "panela", faixa: faixa(ETAPAS_DO_CURRY, 1), ordem: DO_CURRY.map(ing), naPanela, mexidas, precisa: 4,
}, ANIMACAO);

/** 🔥 A panela tampada no fogo, seguindo o relógio até o ponto. */
export const fogo = (): Promise<Desenho> => desenharMesa(CURRY, {
  etapa: "fogo", faixa: faixa(ETAPAS_DO_CURRY, 2), ingredientes: DO_CURRY.map(ing), espera: 4, desde: 0,
}, ANIMACAO);

// ---------------- Marmita: cortar, temperar, frigideira ----------------

const DA_MARMITA = ["arroz", "frango", "brocolis", "cenoura"];
const ETAPAS_DA_MARMITA: Etapa[] = ["cortar", "temperar", "frigideira"];
const CORTES = [{ id: "frango", pedacos: 4 }, { id: "cenoura", pedacos: 3 }];

/** 🔪 A tábua: `atual` é o ingrediente da vez e `feitos` os cortes nele. */
export const cortar = (atual: number, feitos: number): Promise<Desenho> => desenharMesa(MARMITA, {
  etapa: "cortar", faixa: faixa(ETAPAS_DA_MARMITA, 0), cortes: CORTES.map((x) => ({ ing: ing(x.id), pedacos: x.pedacos })), atual, feitos,
});
/** Os passos da tábua, em ordem: [atual, feitos]. */
export const PASSOS_DO_CORTE: [number, number][] = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2]];

const PEDE = [2, 0, 1, 0, 0, 1];
/** 🧂 Os potes: os `n` primeiros passos de tempero já postos. */
export const PASSOS_DO_TEMPERO = 4;
export function temperar(n: number): Promise<Desenho> {
  const postos = PEDE.map(() => 0);
  for (const k of [0, 0, 2, 5].slice(0, n)) postos[k]!++;
  const cena: CenaDaCozinha = { etapa: "temperar", faixa: faixa(ETAPAS_DA_MARMITA, 1), base: DA_MARMITA.map(ing), prateleira: TEMPEROS, pede: PEDE, postos };
  return desenharMesa(MARMITA, cena);
}

/** 🍳 A frigideira: antes de virar e depois de virar, seguindo o relógio. */
export const frigideira = (virou: boolean): Promise<Desenho> => desenharMesa(MARMITA, {
  etapa: "frigideira", faixa: faixa(ETAPAS_DA_MARMITA, 2), ing: ing("frango"), virou, espera: 3, desde: 0,
}, ANIMACAO);

// ---------------- Receitas e prato ----------------

/** Todas as receitas do jogo, na ordem do catálogo (src/data/comodos.ts). */
export const TODAS_AS_RECEITAS = RECEITAS.map((r) => r.item);

/** A ficha de uma receita, como o jogador vê ao escolher (com a cozinha no nível que ela pede). */
export function receita(item = "curry_caseiro"): Promise<Buffer> {
  const r = RECEITAS.find((x) => x.item === item)!;
  const cena = NA_RECEITA[item]!;
  return desenharReceita(prato(item), {
    ingredientes: cena.ingredientes.map(ing),
    etapas: cena.etapas.map((ops) => ops.map((e) => EMOJI_DA_ETAPA[e])),
    porcoes: { rapido: r.porcoes, excelente: r.porcoes + 1, normal: r.porcoes, mal: Math.max(0, r.porcoes - 1) },
    tem: 12, gasta: r.ingredientes, nivelDaCozinha: r.nivel,
    cozinheiro: { nome: "Cozinheiro(a)", pontos: 52, proximo: { nome: "Chef da casa", pontos: 90 }, segundos: 2 },
  });
}

/** O prato pronto: Excelente (mascote encantada) ou queimado (mascote decepcionada). */
export const pratoPronto = (queimou: boolean): Promise<Desenho> => desenharPrato(queimou ? MARMITA : CURRY, queimou
  ? { porcoes: 0, nota: "mal", acertos: 0, queimou: true, cozinheiro: { nome: "Cozinheiro(a)", subiu: false } }
  : { porcoes: 4, nota: "excelente", acertos: 3, queimou: false, cozinheiro: { nome: "Chef da casa", subiu: true } },
  () => 0.1, ANIMACAO);
