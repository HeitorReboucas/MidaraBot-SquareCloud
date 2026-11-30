// Regras dos CÔMODOS da moradia (pedido do dono, 26/11/2026): obras (construir e evoluir) e o uso de cada cômodo.
// Catálogo e números em src/data/comodos.ts; o que eles fazem pelos outros sistemas em casa-efeitos.ts; telas em
// casa-telas.ts.
//
//   - OBRA: o dono ou quem tem a permissão "obras" (🔑 responsável), pagando da PRÓPRIA conta para a reserva do
//     MiBank; uma por moradia; tempo real (6 h a 4 dias). Durante a obra o cômodo funciona no nível antigo. A rotina
//     das moradias conclui (e avisa). Quem pagou (ou o dono) CANCELA antes de acabar: volta a parte do tempo que falta.
//   - USO: quem tem a permissão "comodos" e está na cidade; o convidado usa o Spa e o que o dono liberou (convivencia.ts).
//     Casa com contas atrasadas fica sem luz e água: nenhum cômodo funciona até pagar.
//   - Migração: a qualidade antiga vira o nível dos cômodos (simples 1, confortável 2, luxo 3), sem perder baú,
//     moradores nem valor; o IPTU da mansão fica igual.

import { colecao, transacao } from "../data/banco.ts";
import {
  ACADEMIA, BANHEIRO, COMODOS, ENERGIA_PARA_TREINAR, ESFORCO_DO_TREINO, HORAS_DO_BONUS, HORTA, ID_DA_ROSA, ID_DOS_INGREDIENTES, PLANTAS,
  NIVEIS_DE_COZINHEIRO, PONTOS_DE_PRATICA, PORCAO_EXTRA_NO_NIVEL, QUARTO, RECEITAS, SPA, custoDaEvolucao, horasDaObra, type Comodo, type Receita, type TipoDeComodo,
} from "../data/comodos.ts";
import { itemPorId } from "../data/itens.ts";
import { MORADIAS, type TipoDeMoradia } from "../data/moradias.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import {
  NIVEL_DA_QUALIDADE, comPrecoGrande, comodosDe, espacoDoBau, espacosLivres, investidoEm, maxMoradores, nivelDo, nomeDoComodo, semLuz,
} from "./casa-efeitos.ts";
import { SemSaldo, mover, saldoDaConta } from "./economia.ts";
import { MOCHILAS, darDoCatalogo, ienes, mochilaDe, remover, semEspaco, type Mochila } from "./mochila.ts";
import { MORADIAS_, cidadeDe, idDaMoradia, naCidade, type Moradia } from "./moradia.ts";
import { LIBERAVEIS, pode, podeUsarComodo } from "./convivencia.ts";
import {
  banhoAgora, descansarAgora, energiaDe, fraseDoBanho, fraseDoDescanso, gastarAgora, higieneDe, MAXIMO, necessidadesDe, vidaDe, vidaMaximaDe,
} from "./necessidades.ts";
import { PROGRESSO, nivelDe as nivelDoXp, progressoDe } from "./progresso.ts";
import { idDoJogo } from "./minigames/jogos-cozinha.ts";
import { PARTIDAS, TOLERANCIA_MS, iniciarPartida, margemDeErro, segundosPorRodada, type Nivel, type Partida } from "./minigames/motor.ts";
import { FICHAS } from "./ficha/dados.ts";
import { atributoDe } from "./acessorios-dados.ts";
import { registrarAcao } from "./missoes.ts";
import { ehContaAdmin } from "./conta-admin.ts";
import { elementoDe, temEspecial } from "./especiais.ts";

export type Resultado = { ok: true; frase: string } | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });
const HORA = 60 * 60 * 1000;

/** Bônus com espera (banho de ofurô, spa) e o treino do dia, por pessoa. */
export const USOS_DA_CASA = colecao<{ banho?: number; spa?: number; treino?: string }>("casa-usos");

const pegar = (dono: string, tipo: TipoDeMoradia) => MORADIAS_.pegar(idDaMoradia(dono, tipo));
const gravar = (m: Moradia) => MORADIAS_.gravar(idDaMoradia(m.dono, m.tipo), m);
export const comodoDe = (m: Moradia, id: string): Comodo | null => comodosDe(m).find((c) => c.id === id) ?? null;

// ---------------- Migração ----------------

/** Moradias antigas (com qualidade, sem cômodos) viram cômodos. Uma vez; devolve quantas mudaram. */
export function migrarParaComodos(): number {
  let n = 0;
  for (const [id, m] of MORADIAS_.todos()) {
    if (m.comodos) continue;
    const q = m.qualidade ?? "simples";
    const nova: Moradia = { ...m, comodos: comodosDe(m), investido: investidoEm(m) };
    delete nova.qualidade;
    // Nunca com menos baú nem moradores do que a qualidade dava.
    const antes = { bau: MORADIAS[m.tipo].bau[q], moradores: MORADIAS[m.tipo].moradores[q] };
    if (antes.bau > espacoDoBau(nova) || antes.moradores > maxMoradores(nova)) nova.minimo = antes;
    MORADIAS_.gravar(id, nova);
    n++;
  }
  return n;
}
export { NIVEL_DA_QUALIDADE };

// ---------------- Obras ----------------

export interface Orcamento { nivel: number; custo: number; horas: number }

/** O que custa subir o cômodo um nível (ou por que não dá). Com `u`, o preço de quem paga (Destino e Dotes: `precoGrande`). */
export function proximoNivel(m: Moradia, c: Comodo, u?: string): Orcamento | { erro: string } {
  const teto = PLANTAS[m.tipo].nivelMaximo;
  if (c.nivel >= teto) return { erro: `${nomeDoComodo(c)} já está no máximo de um(a) ${MORADIAS[m.tipo].nome.toLowerCase()} (nível ${teto}).` };
  const nivel = c.nivel + 1;
  const custo = custoDaEvolucao(c.tipo, nivel);
  return { nivel, custo: u ? comPrecoGrande(u, custo) : custo, horas: horasDaObra(nivel) };
}
/** O que custa construir um cômodo novo para quem paga (Destino e Dotes: `precoGrande`). */
export const custoDeConstruir = (u: string, t: TipoDeComodo) => comPrecoGrande(u, COMODOS[t].construir);

/** Os cômodos que ainda dá para construir aqui (tipo de moradia, máximo de cada um). */
export function construiveis(m: Moradia): TipoDeComodo[] {
  const tem = comodosDe(m);
  return (Object.keys(COMODOS) as TipoDeComodo[]).filter((t) =>
    COMODOS[t].onde.includes(m.tipo) && tem.filter((c) => c.tipo === t).length + (m.obra?.tipo === t && !comodoDe(m, m.obra.comodo) ? 1 : 0) < COMODOS[t].maximo);
}

/** O id do próximo cômodo daquele tipo ("quarto", "quarto-2"...). */
function novoId(m: Moradia, t: TipoDeComodo): string {
  const ids = new Set(comodosDe(m).map((c) => c.id));
  if (!ids.has(t)) return t;
  let n = 2;
  while (ids.has(`${t}-${n}`)) n++;
  return `${t}-${n}`;
}

function comecarObra(u: string, m: Moradia, comodo: string, t: TipoDeComodo, nivel: number, custo: number, horas: number, agora: number, oque: string): Resultado {
  try {
    transacao(() => {
      if (custo > 0) mover(`banco:${u}`, "mibank", custo, "moradia", `Obra: ${oque} (${MORADIAS[m.tipo].nome})`);
      gravar({ ...m, comodos: comodosDe(m), obra: { comodo, tipo: t, nivel, ate: agora + horas * HORA, custo, desde: agora, pagou: u }, investido: investidoEm(m) + custo });
    });
  } catch (e) {
    if (e instanceof SemSaldo) return erro(`A obra custa ${ienes(custo)} e sai da conta (na conta: ${ienes(saldoDaConta(u))}).`);
    throw e;
  }
  return { ok: true, frase: `🔨 Obra começou: ${oque} por ${ienes(custo)}. Fica pronta <t:${Math.floor((agora + horas * HORA) / 1000)}:R>.` };
}

const obraEmAndamento = (m: Moradia) =>
  m.obra ? erro(`Já tem uma obra aqui (${COMODOS[m.obra.tipo].emoji} ${COMODOS[m.obra.tipo].nome}): fica pronta <t:${Math.floor(m.obra.ate / 1000)}:R>. É uma por vez.`) : null;

/** Quem pode fazer obra aqui (o dono, ou quem tem a permissão "obras"), ou o erro. */
function paraObra(u: string, dono: string, tipo: TipoDeMoradia): Moradia | { erro: string } {
  const m = pegar(dono, tipo);
  if (!m) return { erro: "Essa moradia não existe mais." };
  if (!pode(u, m, "obras")) return { erro: "Você não faz obras nesta casa (o dono libera aos responsáveis)." };
  return m;
}

/** Evolui um cômodo (o dono ou um responsável, pagando da própria conta). */
export function evoluir(u: string, dono: string, tipo: TipoDeMoradia, comodo: string, agora = Date.now()): Resultado {
  const m = paraObra(u, dono, tipo);
  if ("erro" in m) return erro(m.erro);
  const ja = obraEmAndamento(m);
  if (ja) return ja;
  const c = comodoDe(m, comodo);
  if (!c) return erro("Esse cômodo não existe aqui.");
  const o = proximoNivel(m, c, u);
  if ("erro" in o) return erro(o.erro);
  return comecarObra(u, m, c.id, c.tipo, o.nivel, o.custo, o.horas, agora, `${COMODOS[c.tipo].emoji} ${nomeDoComodo(c)} para o nível ${o.nivel}`);
}

/** Constrói um cômodo novo num espaço livre (o dono ou um responsável, pagando da própria conta). */
export function construir(u: string, dono: string, tipo: TipoDeMoradia, t: TipoDeComodo, agora = Date.now()): Resultado {
  const m = paraObra(u, dono, tipo);
  if ("erro" in m) return erro(m.erro);
  const ja = obraEmAndamento(m);
  if (ja) return ja;
  if (!COMODOS[t].onde.includes(m.tipo)) return erro(`Um(a) ${MORADIAS[m.tipo].nome.toLowerCase()} não tem espaço para ${COMODOS[t].nome.toLowerCase()}.`);
  if (espacosLivres(m) <= 0) return erro("Não há espaço livre na planta: evolua os cômodos que já tem.");
  if (!construiveis(m).includes(t)) return erro(`Já tem o máximo de ${COMODOS[t].nome.toLowerCase()} (${COMODOS[t].maximo}).`);
  const id = novoId(m, t);
  return comecarObra(u, m, id, t, 1, custoDeConstruir(u, t), horasDaObra(1), agora, `${COMODOS[t].emoji} ${nomeDoComodo({ id, tipo: t })} novo`);
}

/** Aplica a obra pronta (pura sobre a moradia). */
function aplicarObra(m: Moradia): Moradia {
  const o = m.obra!;
  const lista = comodosDe(m);
  const comodos = lista.some((c) => c.id === o.comodo)
    ? lista.map((c) => (c.id === o.comodo ? { ...c, nivel: o.nivel } : c))
    : [...lista, { id: o.comodo, tipo: o.tipo, nivel: o.nivel }];
  const { obra: _o, ...resto } = m;
  return { ...resto, comodos };
}

/** Conclui as obras que já passaram do prazo. Devolve as moradias que mudaram (para avisar e refazer o canal). */
export function concluirObras(agora = Date.now()): { moradia: Moradia; frase: string }[] {
  const prontas: { moradia: Moradia; frase: string }[] = [];
  for (const [, m] of MORADIAS_.todos()) {
    if (!m.obra || m.obra.ate > agora) continue;
    const nova = gravar(aplicarObra(m));
    const c = { id: m.obra.comodo, tipo: m.obra.tipo };
    prontas.push({ moradia: nova, frase: `🔨 Obra pronta: ${COMODOS[c.tipo].emoji} ${nomeDoComodo(c)} no nível ${m.obra.nivel} (${cidadeDe(m)}).` });
  }
  return prontas;
}

/** A equipe conclui a obra agora. */
export function concluirObraAgora(dono: string, tipo: TipoDeMoradia): Moradia | null {
  const m = pegar(dono, tipo);
  return m?.obra ? gravar(aplicarObra(m)) : null;
}

/** Quanto volta se cancelar a obra agora: a parte do tempo que falta (a parte feita se perdeu). */
export function reembolsoDaObra(m: Moradia, agora = Date.now()): number {
  const o = m.obra;
  if (!o) return 0;
  const total = Math.max(1, o.ate - o.desde);
  const falta = Math.min(1, Math.max(0, (o.ate - agora) / total));
  return Math.floor(o.custo * falta);
}

/** Quem pode cancelar a obra: quem pagou ou o dono. */
export const podeCancelarObra = (u: string, m: Moradia) => !!m.obra && (u === m.dono || u === (m.obra.pagou ?? m.dono));

/**
 * Cancela a obra antes de acabar. Jogador: devolve a parte do tempo que falta. Equipe (`tudo`): devolve tudo.
 * O dinheiro sai da reserva para quem pagou.
 */
export function cancelarObra(quem: string | null, dono: string, tipo: TipoDeMoradia, agora = Date.now(), tudo = false): Resultado {
  const m = pegar(dono, tipo);
  if (!m?.obra) return erro("Não há obra nessa moradia.");
  if (quem !== null && !podeCancelarObra(quem, m)) return erro("Só quem pagou a obra (ou o dono) cancela.");
  const o = m.obra;
  const pagou = o.pagou ?? dono;
  const volta = tudo ? o.custo : reembolsoDaObra(m, agora);
  try {
    transacao(() => {
      if (volta > 0) mover("mibank", `banco:${pagou}`, volta, "moradia", `Obra cancelada: ${COMODOS[o.tipo].nome}`);
      const { obra: _o, ...resto } = m;
      gravar({ ...resto, investido: Math.max(0, investidoEm(m) - o.custo) });
    });
  } catch (e) {
    if (e instanceof SemSaldo) return erro("A reserva do MiBank não tem para devolver agora.");
    throw e;
  }
  return { ok: true, frase: `Obra cancelada; ${ienes(volta)} voltaram para a conta${pagou === quem || quem === null ? "" : " de quem pagou"}.` };
}

/** A equipe define o nível de um cômodo (cria se não existir). */
export function definirNivel(dono: string, tipo: TipoDeMoradia, t: TipoDeComodo, numero: number, nivel: number): Resultado & { antes?: number } {
  const m = pegar(dono, tipo);
  if (!m) return erro("Essa pessoa não tem essa moradia.");
  if (!Number.isInteger(nivel) || nivel < 1 || nivel > 5) return erro("Nível de 1 a 5.");
  const id = numero > 1 ? `${t}-${numero}` : t;
  const lista = comodosDe(m);
  const c = lista.find((x) => x.id === id);
  const comodos = c ? lista.map((x) => (x.id === id ? { ...x, nivel } : x)) : [...lista, { id, tipo: t, nivel }];
  gravar({ ...m, comodos });
  return { ok: true, frase: `${COMODOS[t].emoji} ${nomeDoComodo({ id, tipo: t })} no nível ${nivel}.`, antes: c?.nivel ?? 0 };
}

// ---------------- Uso ----------------

/** Quem pode usar o cômodo agora (permissão, Spa ou liberação de convidado; está na cidade; a casa tem luz). */
function paraUsar(u: string, dono: string, tipo: TipoDeMoradia, t: TipoDeComodo): { m: Moradia; nivel: number } | { erro: string } {
  const m = pegar(dono, tipo);
  if (!m) return { erro: "Essa moradia não existe mais." };
  if (!podeUsarComodo(u, m, t)) {
    return { erro: m.convidados.includes(u) && LIBERAVEIS.includes(t)
      ? `Convidado(a) usa ${COMODOS[t].emoji} ${COMODOS[t].nome} só com permissão: peça pela página do cômodo.`
      : `Você não usa ${COMODOS[t].emoji} ${COMODOS[t].nome} nesta casa.` };
  }
  if (!naCidade(u, m)) return { erro: `A moradia fica em ${cidadeDe(m)}: viaje até lá.` };
  if (semLuz(m)) return { erro: `💡 A casa está sem luz e água: as contas estão atrasadas (${ienes(m.devendo ?? 0)}). Quem mora aqui paga pelo painel.` };
  const nivel = nivelDo(m, t);
  if (!nivel) return { erro: `Esta moradia não tem ${COMODOS[t].nome.toLowerCase()}.` };
  return { m, nivel };
}
const i = (nivel: number) => nivel - 1;

/** 🛏️ Dormir no melhor Quarto: energia cheia, vida e Bem descansado. Sem banho (é no Banheiro). */
export function dormir(u: string, dono: string, tipo: TipoDeMoradia, agora = Date.now()): Resultado {
  const p = paraUsar(u, dono, tipo, "quarto");
  if ("erro" in p) return erro(p.erro);
  const r = descansarAgora(u, agora, { banho: false, cura: QUARTO.cura[i(p.nivel)], semCansacoHoras: QUARTO.semCansaco[i(p.nivel)] });
  return { ok: true, frase: `Você dormiu em casa. ${fraseDoDescanso(r)}.` };
}

/** 🚿 Banho no melhor Banheiro. A energia do ofurô vem uma vez a cada 8 h. */
export function tomarBanho(u: string, dono: string, tipo: TipoDeMoradia, agora = Date.now()): Resultado {
  const p = paraUsar(u, dono, tipo, "banheiro");
  if ("erro" in p) return erro(p.erro);
  const usos = USOS_DA_CASA.pegar(u) ?? {};
  const bonus = !usos.banho || agora - usos.banho >= HORAS_DO_BONUS * HORA ? BANHEIRO.energia[i(p.nivel)] : 0;
  const n = necessidadesDe(u, agora);
  if (higieneDe(n) >= MAXIMO && !(bonus && energiaDe(n) < MAXIMO)) return erro("Você já está limpinho(a).");
  const r = banhoAgora(u, { higiene: BANHEIRO.higiene[i(p.nivel)], energia: bonus }, agora);
  if (bonus) USOS_DA_CASA.gravar(u, { ...usos, banho: agora });
  return { ok: true, frase: `Banho tomado. ${fraseDoBanho(r)}.` };
}

/** 🧖 Spa (mansão): higiene cheia e, uma vez a cada 8 h, energia e vida. Convidados também. */
export function relaxar(u: string, dono: string, tipo: TipoDeMoradia, agora = Date.now()): Resultado {
  const p = paraUsar(u, dono, tipo, "spa");
  if ("erro" in p) return erro(p.erro);
  const usos = USOS_DA_CASA.pegar(u) ?? {};
  const pode = !usos.spa || agora - usos.spa >= HORAS_DO_BONUS * HORA;
  const n = necessidadesDe(u, agora);
  if (!pode && higieneDe(n) >= MAXIMO) return erro(`Você já relaxou: o próximo spa com energia e vida é <t:${Math.floor((usos.spa! + HORAS_DO_BONUS * HORA) / 1000)}:R>.`);
  const r = banhoAgora(u, { higiene: MAXIMO, ...(pode ? { energia: SPA.energia[i(p.nivel)], vida: SPA.vida[i(p.nivel)] } : {}) }, agora);
  if (pode) USOS_DA_CASA.gravar(u, { ...usos, spa: agora });
  return { ok: true, frase: `Que tarde no spa! ${fraseDoBanho(r)}.` };
}

/** As receitas que a cozinha deste nível faz. */
export const receitasDa = (nivel: number) => RECEITAS.filter((r) => r.nivel <= nivel);
export const porcoesDa = (r: Receita, nivel: number) => r.porcoes + (nivel >= PORCAO_EXTRA_NO_NIVEL ? 1 : 0);

/**
 * Confere a receita e separa os Ingredientes: devolve a mochila SEM eles. `reservar` porções a mais precisam caber
 * (o capricho pode dar +1 e as porções só entram no fim do jogo).
 */
function separarIngredientes(u: string, dono: string, tipo: TipoDeMoradia, item: string, reservar: number):
  { mochila: Mochila; porcoes: number; prato: NonNullable<ReturnType<typeof itemPorId>>; receita: Receita } | { erro: string } {
  const p = paraUsar(u, dono, tipo, "cozinha");
  if ("erro" in p) return { erro: p.erro };
  const r = RECEITAS.find((x) => x.item === item);
  const prato = itemPorId(item);
  if (!r || !prato) return { erro: "Essa receita não existe." };
  if (r.nivel > p.nivel) return { erro: `${prato.emoji} ${prato.nome} pede a cozinha no nível ${r.nivel}.` };
  const ingredientes = itemPorId(ID_DOS_INGREDIENTES)!;
  const antes = mochilaDe(u);
  const tem = antes.itens.find((x) => x.id === ID_DOS_INGREDIENTES)?.qtd ?? 0;
  if (tem < r.ingredientes) return { erro: `${prato.emoji} ${prato.nome} pede ${r.ingredientes} ${ingredientes.emoji} Ingredientes (você tem ${tem}). Tem no Mercado.` };
  const tirou = remover(antes, ingredientes.nome, r.ingredientes);
  if (!tirou.ok) return { erro: tirou.erro };
  const porcoes = porcoesDa(r, p.nivel);
  const pos = darDoCatalogo(tirou.mochila, item, porcoes + reservar);
  if (!pos.ok) return { erro: pos.erro };
  const cheio = semEspaco(u, antes, pos.mochila);
  if (cheio) return { erro: cheio };
  return { mochila: tirou.mochila, porcoes, prato, receita: r };
}

/** 🍳 Cozinhar (rápido): gasta Ingredientes da mochila e põe as porções nela, na hora. */
export function cozinhar(u: string, dono: string, tipo: TipoDeMoradia, item: string): Resultado {
  const s = separarIngredientes(u, dono, tipo, item, 0);
  if ("erro" in s) return erro(s.erro);
  const pos = darDoCatalogo(s.mochila, item, s.porcoes);
  if (!pos.ok) return erro(pos.erro);
  MOCHILAS.gravar(u, pos.mochila);
  registrarAcao(u, "cozinhar");
  return { ok: true, frase: `Você cozinhou ${s.porcoes}× ${s.prato.emoji} ${s.prato.nome} (−${s.receita.ingredientes} Ingredientes). Coma pela mochila.` };
}

// ---------------- 👩‍🍳 Cozinhar com capricho (minigame) ----------------
// Os Ingredientes saem ao COMEÇAR (já estão na panela: largar o jogo no meio não devolve) e as porções entram no fim,
// pelo placar. O espaço da porção extra fica reservado desde o começo, então no fim elas entram sem conferir de novo.

/** Coleção "cozinha-pratica": os pontos de prática de cada um (e quantos pratos e Excelentes). */
export const PRATICA = colecao<{ pontos: number; pratos: number; excelentes: number }>("cozinha-pratica");
export interface NivelDeCozinheiro { indice: number; nome: string; pontos: number; proximo: { nome: string; pontos: number } | null }
export function cozinheiroDe(u: string): NivelDeCozinheiro {
  const pontos = PRATICA.pegar(u)?.pontos ?? 0;
  let indice = 0;
  NIVEIS_DE_COZINHEIRO.forEach((n, k) => { if (pontos >= n.pontos) indice = k; });
  return { indice, nome: NIVEIS_DE_COZINHEIRO[indice]!.nome, pontos, proximo: NIVEIS_DE_COZINHEIRO[indice + 1] ?? null };
}
/** Segundos a mais por rodada no minigame da cozinha, pelo nível de cozinheiro. */
export const segundosDoCozinheiro = (u: string) => cozinheiroDe(u).indice;

/** Coleção "cozinhando": a receita no fogo de cada pessoa (uma por vez), até o minigame acabar. `junto`: quem está
 *  ajudando (cozinhar junto); a partida e a panela ficam no nome de quem chamou. */
export const COZINHANDO = colecao<{ dono: string; tipo: TipoDeMoradia; item: string; porcoes: number; em: number; junto?: string }>("cozinhando");

/** 🌟 Excelente +1 porção ・ ✨ Bom e 😅 Raspando: as de sempre ・ 💦 Mal: queima uma (a receita de 1 porção queima toda). */
export const porcoesPeloPlacar = (base: number, n: Nivel) => Math.max(0, base + (n === "excelente" ? 1 : n === "mal" ? -1 : 0));
/** Cozinhar junto (pedido do dono, 26/11/2026): +1 porção pela ajuda (se sobrou alguma), e o total se divide entre os dois. */
export const PORCAO_DE_QUEM_AJUDA = 1;
export function divisaoJunto(total: number): { quemChamou: number; quemAjudou: number } {
  const soma = total > 0 ? total + PORCAO_DE_QUEM_AJUDA : 0;
  return { quemChamou: Math.ceil(soma / 2), quemAjudou: Math.floor(soma / 2) };
}

/** Está cozinhando (chamou ou está ajudando alguém)? */
export function cozinhandoAgora(u: string): boolean {
  if (COZINHANDO.pegar(u)) return true;
  for (const [, c] of COZINHANDO.todos()) if (c.junto === u) return true;
  return false;
}

/** Quem pode cozinhar junto com `u` nesta moradia agora: quem usa a cozinha daqui, está na cidade e não está em outro jogo. */
export function parceirosPossiveis(u: string, dono: string, tipo: TipoDeMoradia, agora = Date.now()): string[] {
  const m = pegar(dono, tipo);
  if (!m) return [];
  const gente = [...new Set([m.dono, ...m.moradores, ...m.convidados])].filter((x) => x !== u);
  return gente.filter((x) => {
    if (!podeUsarComodo(x, m, "cozinha") || !naCidade(x, m)) return false;
    const p = PARTIDAS.pegar(x);
    return !(p && agora <= p.prazo + TOLERANCIA_MS) && !cozinhandoAgora(x);
  });
}

export function comecarComCapricho(u: string, dono: string, tipo: TipoDeMoradia, item: string, agora = Date.now(), junto?: string): { ok: true; partida: Partida } | { ok: false; erro: string } {
  const atual = PARTIDAS.pegar(u);
  if (atual && agora <= atual.prazo + TOLERANCIA_MS) return erro("Você está no meio de outro minigame: termine antes de ir para o fogão.");
  if ([...COZINHANDO.todos()].some(([, c]) => c.junto === u)) return erro("Você está ajudando alguém na cozinha: termine antes.");
  if (COZINHANDO.pegar(u)) servirPrato(u, "mal"); // panela esquecida de antes (a rotina ainda não tinha passado)
  if (junto && !parceirosPossiveis(u, dono, tipo, agora).includes(junto)) return erro("Essa pessoa não pode cozinhar aqui agora (precisa usar a cozinha, estar na cidade e não estar em outro jogo).");
  const s = separarIngredientes(u, dono, tipo, item, 1);
  if ("erro" in s) return erro(s.erro);
  // Junto: quem ajuda precisa de espaço para a parte dele (no melhor caso).
  if (junto) {
    const parte = divisaoJunto(porcoesPeloPlacar(s.porcoes, "excelente")).quemAjudou;
    const dele = mochilaDe(junto);
    const pos = darDoCatalogo(dele, item, parte);
    const cheio = pos.ok ? semEspaco(junto, dele, pos.mochila) : pos.erro;
    if (cheio) return erro(`Falta espaço na mochila de quem vai ajudar: ${cheio}`);
  }
  MOCHILAS.gravar(u, s.mochila);
  COZINHANDO.gravar(u, { dono, tipo, item, porcoes: s.porcoes, em: agora, ...(junto ? { junto } : {}) });
  // Junto: vale o melhor dos dois (tempo pela Destreza e pelo nível de cozinheiro, e as chances extras).
  const destreza = (x: string) => atributoDe(x, "destreza");
  const extra = junto
    ? Math.max(0, segundosPorRodada(destreza(junto)) - segundosPorRodada(destreza(u))) + Math.max(segundosDoCozinheiro(u), segundosDoCozinheiro(junto))
    : segundosDoCozinheiro(u);
  const partida = iniciarPartida(u, idDoJogo(item), "cozinha", agora, Math.random, extra);
  if (!partida) {
    // Sem jogo para a receita (não deveria acontecer): cozinha do jeito rápido.
    servirPrato(u, "bom");
    return erro("Essa receita não tem o modo com capricho: ela foi feita do jeito rápido.");
  }
  if (junto) {
    const perdoes = Math.max(partida.perdoes, margemDeErro(destreza(junto)));
    return { ok: true, partida: PARTIDAS.gravar(u, { ...partida, perdoes }) };
  }
  return { ok: true, partida };
}

/** O capricho abre na ACTIVITY (pedido do dono, 27/11/2026: cozinhar é só "rápido" ou "com capricho, na Activity"). A
 *  partida fica na tela inicial (`esperando`) até a pessoa começar lá. Se o Discord não abrir a Activity, `desfazer`
 *  devolve os Ingredientes e apaga a panela. */
export function comecarNaAtividade(u: string, dono: string, tipo: TipoDeMoradia, item: string, agora = Date.now()): { ok: true; desfazer: () => void } | { ok: false; erro: string } {
  if (COZINHANDO.pegar(u) && !PARTIDAS.pegar(u)) servirPrato(u, "mal"); // panela esquecida de antes
  const antes = mochilaDe(u);
  const r = comecarComCapricho(u, dono, tipo, item, agora);
  if (!r.ok) return r;
  PARTIDAS.gravar(u, { ...r.partida, esperando: true });
  return {
    ok: true,
    desfazer: () => {
      PARTIDAS.apagar(u);
      COZINHANDO.apagar(u);
      MOCHILAS.gravar(u, antes);
    },
  };
}

/** Na tela inicial da Activity, quem vai cozinhar chama alguém da sala para ajudar: a mesma regra do cozinhar junto
 *  (quem pode, espaço na mochila de quem ajuda, vale o melhor tempo e as chances dos dois; a porção extra é dividida). */
export function chamarAjuda(u: string, junto: string, agora = Date.now()): { ok: true } | { ok: false; erro: string } {
  const c = COZINHANDO.pegar(u);
  const p = PARTIDAS.pegar(u);
  if (!c || !p || p.modo !== "cozinha") return erro("Não tem panela no fogo.");
  if (c.junto) return erro("Já tem alguém ajudando.");
  if (!parceirosPossiveis(u, c.dono, c.tipo, agora).includes(junto)) return erro("Essa pessoa não pode cozinhar aqui agora: precisa poder usar esta cozinha, estar na cidade e não estar em outro jogo.");
  const parte = divisaoJunto(porcoesPeloPlacar(c.porcoes, "excelente")).quemAjudou;
  const dele = mochilaDe(junto);
  const pos = darDoCatalogo(dele, c.item, parte);
  const cheio = pos.ok ? semEspaco(junto, dele, pos.mochila) : pos.erro;
  if (cheio) return erro(`Falta espaço na mochila de quem vai ajudar: ${cheio}`);
  COZINHANDO.gravar(u, { ...c, junto });
  const du = atributoDe(u, "destreza");
  const dj = atributoDe(junto, "destreza");
  const segundos = p.segundos + Math.max(0, segundosPorRodada(dj) - segundosPorRodada(du)) + Math.max(0, segundosDoCozinheiro(junto) - segundosDoCozinheiro(u));
  PARTIDAS.gravar(u, { ...p, segundos, perdoes: Math.max(p.perdoes, margemDeErro(dj)) });
  return { ok: true };
}

export interface PratoServido {
  dono: string; tipo: TipoDeMoradia; item: string; porcoes: number; queimou: boolean; frase: string;
  /** A prática: pontos ganhos e, se subiu, o nível novo. */
  pratica: { ganhou: number; nivel: NivelDeCozinheiro; subiu: boolean };
  /** Cozinhando junto: quem ajudou, quantas porções foram para ele e a prática dele. */
  junto?: { quem: string; porcoes: number; pratica: { ganhou: number; nivel: NivelDeCozinheiro; subiu: boolean } };
}

/** Artesão Nato: +1 de prática por prato. Prodígio: prática ×1,5 (depois do +1). */
export function praticaDe(u: string, nivel: Nivel): number {
  let p: number = PONTOS_DE_PRATICA[nivel];
  if (temEspecial(u, "pratica_mais_1")) p += 1;
  if (temEspecial(u, "pratica_1_5")) p = Math.round(p * 1.5);
  return p;
}
/** Mãos Habilidosas: na cozinha, o Mal não queima porção (as porções ficam como no Raspando). */
export const placarDaPanela = (u: string, n: Nivel): Nivel => (n === "mal" && temEspecial(u, "mal_nao_queima") ? "raspando" : n);

/** Pontos de prática para um (devolve o antes e o depois). */
function praticar(u: string, nivel: Nivel): { ganhou: number; nivel: NivelDeCozinheiro; subiu: boolean } {
  const antes = cozinheiroDe(u);
  const ganhou = praticaDe(u, nivel);
  const p = PRATICA.pegar(u) ?? { pontos: 0, pratos: 0, excelentes: 0 };
  PRATICA.gravar(u, { pontos: p.pontos + ganhou, pratos: p.pratos + 1, excelentes: p.excelentes + (nivel === "excelente" ? 1 : 0) });
  const depois = cozinheiroDe(u);
  return { ganhou, nivel: depois, subiu: depois.indice > antes.indice };
}
const darPorcoes = (u: string, item: string, qtd: number) => {
  if (qtd <= 0) return;
  const pos = darDoCatalogo(mochilaDe(u), item, qtd);
  if (pos.ok) MOCHILAS.gravar(u, pos.mochila);
};

/** Fim do capricho: as porções do placar entram na mochila (junto: divididas). Null se não havia nada no fogo. */
export function servirPrato(u: string, nivel: Nivel): PratoServido | null {
  const c = COZINHANDO.pegar(u);
  if (!c) return null;
  COZINHANDO.apagar(u);
  registrarAcao(u, "cozinhar");
  registrarAcao(u, "capricho");
  const pratica = praticar(u, nivel);
  const prato = itemPorId(c.item);
  // Mãos Habilidosas (de quem chamou ou de quem ajuda): o Mal não queima a porção.
  const queima = nivel === "mal" && placarDaPanela(u, nivel) === "mal" && (!c.junto || placarDaPanela(c.junto, nivel) === "mal");
  const total = porcoesPeloPlacar(c.porcoes, nivel === "mal" && !queima ? "raspando" : nivel);
  const nome = `${prato?.emoji ?? "🍳"} ${prato?.nome ?? c.item}`;
  const subiu = (quem: string, p: { nivel: NivelDeCozinheiro; subiu: boolean }) => (p.subiu ? ` 🎉 ${quem} agora é **${p.nivel.nome}** na cozinha.` : "");
  if (c.junto) {
    const d = divisaoJunto(total);
    darPorcoes(u, c.item, d.quemChamou);
    darPorcoes(c.junto, c.item, d.quemAjudou);
    const dele = praticar(c.junto, nivel);
    const nomeDe = (x: string) => FICHAS.pegar(x)?.nome ?? "alguém";
    const frase = total === 0
      ? `O ${nome} queimou: não sobrou nada na panela.`
      : `${nome} feito a quatro mãos: **${d.quemChamou}** para ${nomeDe(u)} e **${d.quemAjudou}** para ${nomeDe(c.junto)} (uma porção a mais por cozinharem juntos).`;
    return {
      dono: c.dono, tipo: c.tipo, item: c.item, porcoes: d.quemChamou, queimou: total === 0,
      frase: frase + subiu(nomeDe(u), pratica) + subiu(nomeDe(c.junto), dele), pratica,
      junto: { quem: c.junto, porcoes: d.quemAjudou, pratica: dele },
    };
  }
  darPorcoes(u, c.item, total);
  const frase = total === 0
    ? `O ${nome} queimou: não sobrou nada na panela.`
    : nivel === "excelente" ? `Ficou perfeito! ${total}× ${nome} (uma porção a mais pelo capricho). Coma pela mochila.`
    : nivel === "mal" && queima ? `Passou do ponto: ${total}× ${nome} (uma porção queimou). Coma pela mochila.`
    : nivel === "mal" ? `Passou do ponto, mas mãos habilidosas salvaram a panela: ${total}× ${nome}. Coma pela mochila.`
    : `${total}× ${nome} na mochila. Coma pela mochila.`;
  return { dono: c.dono, tipo: c.tipo, item: c.item, porcoes: total, queimou: total === 0, frase: pratica.subiu ? `${frase} 🎉 Agora você é **${pratica.nivel.nome}** na cozinha (+1 s por etapa).` : frase, pratica };
}

/** Panelas esquecidas (o minigame foi largado ou trocado por outro): contam como Mal. A rotina das moradias chama. */
export function pratosEsquecidos(agora = Date.now()): { usuario: string; prato: PratoServido }[] {
  const lista: { usuario: string; prato: PratoServido }[] = [];
  for (const [u] of COZINHANDO.todos()) {
    const p = PARTIDAS.pegar(u);
    if (p?.modo === "cozinha" && agora <= p.prazo + TOLERANCIA_MS) continue;
    if (p?.modo === "cozinha") PARTIDAS.apagar(u);
    const prato = servirPrato(u, "mal");
    if (prato) lista.push({ usuario: u, prato });
  }
  return lista;
}

/** 🌱 Regar a horta: uma vez por dia por moradia (qualquer morador); a colheita vai para a mochila de quem regou. */
export function regar(u: string, dono: string, tipo: TipoDeMoradia, agora = Date.now()): Resultado {
  const p = paraUsar(u, dono, tipo, "horta");
  if ("erro" in p) return erro(p.erro);
  const hoje = hojeEmBrasilia(new Date(agora)).chave;
  if (p.m.regadaEm === hoje && !ehContaAdmin(u)) return erro("A horta já foi regada hoje. Volte amanhã!");
  // Caçador Nato: +1 Ingrediente; Afinidade Elemental (terra): +1 Ingrediente e +1 rosa.
  const terra = elementoDe(u) === "terra" ? 1 : 0;
  const ing = HORTA.ingredientes[i(p.nivel)] + (temEspecial(u, "horta_mais_1") ? 1 : 0) + terra;
  const rosas = HORTA.rosas[i(p.nivel)] + terra;
  const antes = mochilaDe(u);
  let depois: Mochila = antes;
  for (const [id, qtd] of [[ID_DOS_INGREDIENTES, ing], [ID_DA_ROSA, rosas]] as const) {
    if (!qtd) continue;
    const r = darDoCatalogo(depois, id, qtd);
    if (!r.ok) return erro(r.erro);
    depois = r.mochila;
  }
  const cheio = semEspaco(u, antes, depois);
  if (cheio) return erro(cheio);
  transacao(() => {
    MOCHILAS.gravar(u, depois);
    gravar({ ...p.m, regadaEm: hoje });
  });
  return { ok: true, frase: `Horta regada! Você colheu ${ing}× 🥕 Ingredientes${rosas ? ` e ${rosas}× 🌹 Rosa` : ""}.` };
}

/** Atlético: % a mais de XP no treino da Academia. */
export const XP_DO_ATLETICO = 25;

/** 🏋️ Treinar: uma vez por dia; gasta o corpo (como um esforço) e dá XP. Devolve o nível de antes e de depois. */
export function treinar(u: string, dono: string, tipo: TipoDeMoradia, agora = Date.now()): Resultado & { niveis?: [number, number] } {
  const p = paraUsar(u, dono, tipo, "academia");
  if ("erro" in p) return erro(p.erro);
  const usos = USOS_DA_CASA.pegar(u) ?? {};
  const hoje = hojeEmBrasilia(new Date(agora)).chave;
  if (usos.treino === hoje && !ehContaAdmin(u)) return erro("Você já treinou hoje. O corpo precisa descansar!");
  const n = necessidadesDe(u, agora);
  if (vidaDe(n, vidaMaximaDe(u)) === 0) return erro("Você está 💫 inconsciente: trate-se antes de treinar.");
  if (energiaDe(n) < ENERGIA_PARA_TREINAR) return erro(`Treinar pede ⚡ ${ENERGIA_PARA_TREINAR} de energia (você tem ${Math.floor(energiaDe(n))}). Durma antes.`);
  // Atlético: o treino dá +25% de XP.
  const base = ACADEMIA.xp[i(p.nivel)];
  const xp = temEspecial(u, "academia_xp") ? Math.round(base * (1 + XP_DO_ATLETICO / 100)) : base;
  const antes = progressoDe(u);
  transacao(() => {
    PROGRESSO.gravar(u, { ...antes, xp: antes.xp + xp });
    gastarAgora(u, ESFORCO_DO_TREINO, agora);
    USOS_DA_CASA.gravar(u, { ...usos, treino: hoje });
  });
  const niveis: [number, number] = [nivelDoXp(antes.xp).nivel, nivelDoXp(antes.xp + xp).nivel];
  return { ok: true, frase: `Treino feito! 🌟 +${xp} XP${niveis[1] > niveis[0] ? ` (nível ${niveis[1]}!)` : ""}. Fome, sede, energia e higiene caíram: coma, beba e tome banho.`, niveis };
}

/** Usa o cômodo pelo botão (o Quarto dorme, o Banheiro dá banho...). A Cozinha tem tela própria (receitas). */
export function usar(u: string, dono: string, tipo: TipoDeMoradia, t: TipoDeComodo, agora = Date.now()): Resultado & { niveis?: [number, number] } {
  switch (t) {
    case "quarto": return dormir(u, dono, tipo, agora);
    case "banheiro": return tomarBanho(u, dono, tipo, agora);
    case "spa": return relaxar(u, dono, tipo, agora);
    case "horta": return regar(u, dono, tipo, agora);
    case "academia": return treinar(u, dono, tipo, agora);
    default: return erro(`${COMODOS[t].emoji} ${COMODOS[t].nome} não tem botão: o efeito vale sozinho.`);
  }
}
