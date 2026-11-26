// A 🍳 COZINHA NA ACTIVITY (pedido do dono, 26/11/2026; piloto antes dos outros minigames): a página da Activity
// (web/cozinha/) só DESENHA e manda os cliques; quem julga continua sendo o motor dos minigames (motor.ts +
// jogos-cozinha.ts), com os mesmos valores dos botões do Discord (p3, cortar, o1, mexer, t2, provar, tirar, virar...).
// Assim não dá para trapacear pela página, e a partida é a MESMA: dá para começar no Discord e seguir na Activity.
//
// O fim repete o que trabalho.ts faz no Discord: no teste da equipe só o placar; na cozinha de casa, servirPrato
// põe as porções na mochila. O prato pronto é o mesmo desenho do Discord (desenharPrato), guardado por 10 min.

import { randomBytes } from "node:crypto";
import { RECEITAS } from "../data/comodos.ts";
import { itemPorId } from "../data/itens.ts";
import { FICHAS } from "../sistemas/ficha/dados.ts";
import { COZINHANDO, cozinheiroDe, porcoesDa, porcoesPeloPlacar, servirPrato } from "../sistemas/casa.ts";
import { FOLGA_DO_FORNO_MS } from "../sistemas/minigames/jogos.ts";
import { INGREDIENTES_DA_MESA, NA_RECEITA, TEMPEROS, pratoDoJogo, type DadosDaCozinha } from "../sistemas/minigames/jogos-cozinha.ts";
import { PARTIDAS, RESULTADOS, RODADAS, TOLERANCIA_MS, armarRelogio, iniciarPartida, jogoDa, responder, type Nivel, type Partida } from "../sistemas/minigames/motor.ts";
import { desenharPrato } from "../ui/cozinha-imagem.ts";
import type { DadosNaTela, IngNaTela, Recado, Vista, VistaDeNada, VistaDoJogo } from "./tipos.ts";

const TODOS: Record<string, IngNaTela> = Object.fromEntries([
  ...Object.entries(INGREDIENTES_DA_MESA).map(([id, x]) => [id, { id, nome: x.nome, emoji: x.emoji }] as const),
  ...TEMPEROS.map((t) => [t.id, { id: t.id, nome: t.nome, emoji: t.emoji }] as const),
]);

const nada = (frase: string): VistaDeNada => ({ tipo: "nada", frase });
const SEM_JOGO = nada("Você não está cozinhando agora. Comece uma receita pelo Discord (👩‍🍳 Com capricho) ou peça à equipe um teste.");

/** A partida da pessoa, se for da cozinha (no teste da equipe ou na cozinha de casa). */
function partidaDaCozinha(u: string): { p: Partida; item: string } | VistaDeNada {
  const p = PARTIDAS.pegar(u);
  const item = p ? pratoDoJogo(p.empresa) : null;
  if (!p || !item || (p.modo !== "teste" && p.modo !== "cozinha")) return SEM_JOGO;
  // Cozinhar junto continua só pelo Discord por enquanto (a mesa pública dos dois).
  if (p.modo === "cozinha" && COZINHANDO.pegar(u)?.junto) return nada("Cozinhar junto ainda é só pelo Discord: continue na mensagem do convite.");
  return { p, item };
}

function vistaDoJogo(u: string, p: Partida, item: string, agora: number, recado?: Recado, acertou?: boolean): VistaDoJogo | VistaDeNada {
  const r = NA_RECEITA[item];
  const prato = itemPorId(item);
  if (!r || !prato) return SEM_JOGO;
  // O mesmo formato (o compilador confere que o motor e a página falam a mesma língua).
  const dados: DadosNaTela = p.dados as DadosDaCozinha;
  return {
    tipo: "jogo",
    modo: p.modo === "teste" ? "teste" : "cozinha",
    prato: { item, nome: prato.nome, emoji: prato.emoji },
    personagem: FICHAS.pegar(u)?.nome ?? "Você",
    rodada: p.rodada, rodadas: RODADAS, acertos: p.acertos, perdoes: p.perdoes, resultados: p.resultados ?? [],
    inicio: p.inicio, prazo: p.prazo, agora, folgaMs: FOLGA_DO_FORNO_MS,
    receita: [...r.ingredientes], temperos: TEMPEROS.map((t) => t.id), frigideira: r.frigideira ?? r.ingredientes[0]!,
    ingredientes: TODOS, dados,
    ...(recado ? { recado } : {}), ...(acertou ? { acertou } : {}),
  };
}

/** A página abriu (ou recarregou): começa o relógio de quem estava esperando e devolve a tela. `armar: false` só olha
 *  (a página pede assim antes de baixar a arte, para o tempo de carregar não comer a 1ª rodada). */
export function estadoDaCozinha(u: string, agora = Date.now(), armar = true): Vista {
  const achou = partidaDaCozinha(u);
  if ("tipo" in achou) return achou;
  const p = (armar ? armarRelogio(u, agora) : null) ?? achou.p;
  // Largada há muito tempo: a rotina ainda não passou, mas não tem mais o que jogar.
  if (!p.esperando && agora > p.prazo + TOLERANCIA_MS) return nada("Essa panela ficou tempo demais parada e já saiu do fogo.");
  return vistaDoJogo(u, p, achou.item, agora);
}

/** Os valores que os botões do jogo mandam (os mesmos do Discord, sem o "mg:b:"). */
const VALOR = /^[a-z]{1,8}\d{0,2}$/;

/** Um clique na página. */
export async function jogarNaCozinha(u: string, valor: string, agora = Date.now()): Promise<Vista> {
  // Clique que não existe: nada muda (devolve a tela de agora).
  if (!VALOR.test(valor)) return estadoDaCozinha(u, agora, false);
  const achou = partidaDaCozinha(u);
  if ("tipo" in achou) return achou;
  const a = responder(u, { tipo: "botao", valor }, agora);
  if (a.estado === "sem-partida") return SEM_JOGO;
  if (a.estado === "continua") {
    const tipo = a.acertou ? "sucesso" : a.recado?.includes("outra chance") ? "aviso" : "erro";
    return vistaDoJogo(u, a.partida, achou.item, agora, a.recado ? { tipo, frase: a.recado } : undefined, a.acertou);
  }
  return fimDaCozinha(u, achou.item, a.modo === "cozinha" ? "cozinha" : "teste", a.nivel, a.acertos);
}

async function fimDaCozinha(u: string, item: string, modo: "teste" | "cozinha", nivel: Nivel, acertos: number): Promise<Vista> {
  const prato = itemPorId(item);
  const cena = { nome: prato?.nome ?? item, emoji: prato?.emoji ?? "🍳" };
  const res = RESULTADOS[nivel];
  const base = { tipo: "fim" as const, modo, prato: { item, ...cena }, nota: nivel, nomeDaNota: res.nome, emojiDaNota: res.emoji, acertos };
  if (modo === "teste") {
    const receita = RECEITAS.find((x) => x.item === item);
    const porcoes = receita ? porcoesPeloPlacar(porcoesDa(receita, 1), nivel) : 0;
    const img = await desenharPrato(cena, { porcoes, nota: nivel, acertos, queimou: porcoes === 0, cozinheiro: { nome: cozinheiroDe(u).nome, subiu: false } }).catch(() => null);
    return { ...base, frase: "🧪 Era só um teste: nada mudou no seu personagem.", imagem: img ? guardarImagem(img.imagem, img.gif) : null, cozinheiro: null };
  }
  // As porções entram antes de qualquer await (a rotina não serve o mesmo prato junto).
  const servido = servirPrato(u, nivel);
  if (!servido) return { ...base, frase: "A panela já tinha saído do fogo.", imagem: null, cozinheiro: null };
  const img = await desenharPrato(cena, {
    porcoes: servido.porcoes, nota: nivel, acertos, queimou: servido.queimou,
    cozinheiro: { nome: servido.pratica.nivel.nome, subiu: servido.pratica.subiu },
  }).catch(() => null);
  const ck = servido.pratica.nivel;
  const pratica = servido.pratica.ganhou ? ` ・ +${servido.pratica.ganhou} de prática${ck.proximo ? ` (${ck.pontos}/${ck.proximo.pontos})` : ""}` : "";
  return { ...base, frase: servido.frase.replace(/\*\*/g, ""), imagem: img ? guardarImagem(img.imagem, img.gif) : null, cozinheiro: `👩‍🍳 ${ck.nome}${pratica}` };
}

/** O teste da equipe NA ACTIVITY (`/admin-economia empresas testar ... atividade:true`): o relógio espera a página abrir. */
export function comecarTesteNaAtividade(u: string, jogo: string, agora = Date.now()): Partida | null {
  if (!pratoDoJogo(jogo) || !jogoDa(jogo)) return null;
  const p = iniciarPartida(u, jogo, "teste", agora);
  return p && PARTIDAS.gravar(u, { ...p, esperando: true });
}
/** Os minigames que já abrem na Activity (por enquanto, as receitas da cozinha). */
export const abreNaAtividade = (jogo: string) => pratoDoJogo(jogo) !== null;

// ---------------- As imagens do fim (servidas em /api/imagem/<id>) ----------------

const IMAGENS = new Map<string, { dados: Buffer; tipo: string; expira: number }>();
const DEZ_MIN = 10 * 60_000;
function guardarImagem(dados: Buffer, gif: boolean, agora = Date.now()): string {
  for (const [id, x] of IMAGENS) if (x.expira < agora) IMAGENS.delete(id);
  const id = randomBytes(12).toString("base64url");
  IMAGENS.set(id, { dados, tipo: gif ? "image/gif" : "image/png", expira: agora + DEZ_MIN });
  return `api/imagem/${id}`;
}
export function imagemGuardada(id: string, agora = Date.now()): { dados: Buffer; tipo: string } | null {
  const x = IMAGENS.get(id);
  return x && x.expira >= agora ? x : null;
}
