// 🔮 Regras da MAGIA fora da luta (docs/combate/regras-do-combate.md §4): o grimório, o domínio por escola, o dom e as
// formas de aprender (Faculdade de Magia, mestre de cada cidade, livro). Os números ficam em src/data/magia.ts; o feitiço na
// luta, em luta-magia.ts; as telas, em magia-telas.ts.
//
//   - O ESTUDO libera o próximo degrau de uma escola e a PRÁTICA (feitiço que acertou numa luta que vale) completa o degrau
//     de agora: só estuda o degrau seguinte quem completou o atual. Entrar numa escola nova é só estudar (sem prática).
//   - Quantas escolas pelo nível (2ª no 10, 3ª no 20, 4ª no 40).
//   - Faculdade: cada período aprovado = 1 estudo para usar na escola que quiser (na hora).
//   - Mestre (na cidade dele, 3 dias) e livro (Livraria, 7 dias): sem dom, pode falhar (o dinheiro não volta). Humano sem
//     dom só aprende na faculdade.
//   - Dom (raça, Dote ou Destino): sem risco de falha e −1 de mana no elemento da afinidade.

import { colecao, transacao } from "../data/banco.ts";
import { ELEMENTOS, type Elemento } from "../data/condicoes.ts";
import {
  AUTODIDATA, DEGRAUS, DEGRAU_MAXIMO, DESTINOS_COM_DOM, DOTES_COM_DOM, ELEMENTO_DA_RACA, ESCOLAS, MESTRE, MESTRES, NIVEL_DO_FEITICO_PROPRIO,
  PRATICA_POR_DIA, RACAS_COM_DOM, escolasPermitidas, nomeAutomatico, precoDoMestre, problemaDoFeitico, tamanhoDoGrimorio,
  type Escola, type Feitico,
} from "../data/magia.ts";
import type { ChaveOrdinaria } from "../data/racas.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { destinoDe } from "./destino.ts";
import { dotesValendo } from "./dotes.ts";
import { SemSaldo, mover } from "./economia.ts";
import { FICHAS } from "./ficha/dados.ts";
import { nivelDe, progressoDe } from "./progresso.ts";
import { estaNaCidade } from "./viagem.ts";

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };
export type Pagamento = "carteira" | "banco";

export interface Dominio {
  escolas: Partial<Record<Escola, { degrau: number; pratica: number; desde?: number }>>;
  /** Falhou na aula de um jogador: tenta de novo nessa escola depois disto. */
  espera?: Partial<Record<Escola, number>>;
  /** Estudos da faculdade ainda não usados. */
  estudos?: number;
  /** O elemento do dom, para quem a raça não dá um. */
  elemento?: Elemento;
  pratica?: { dia: string; n: number };
  /** Estudo com mestre ou livro, esperando o tempo. `falhou` já é sorteado ao começar. */
  pendente?: { escola: Escola; degrau: number; fim: number; via: "mestre" | "livro"; falhou: boolean };
  /** O último estudo que terminou (a tela mostra uma vez). */
  terminou?: { escola: Escola; degrau: number; falhou: boolean };
}
export const DOMINIOS = colecao<Dominio>("dominios");
export const GRIMORIOS = colecao<{ feiticos: Feitico[] }>("grimorios");

const nivelDo = (u: string) => nivelDe(progressoDe(u).xp).nivel;
const dia = (agora: number) => hojeEmBrasilia(new Date(agora)).chave;
const ladosDaRaca = (u: string): ChaveOrdinaria[] => {
  const r = FICHAS.pegar(u)?.raca ?? "";
  return (r.startsWith("hibrido:") ? r.slice(8).split("+") : [r]) as ChaveOrdinaria[];
};

/** O domínio, resolvendo o estudo que já terminou. */
export function dominioDe(u: string, agora = Date.now()): Dominio {
  const d = DOMINIOS.pegar(u) ?? { escolas: {} };
  const p = d.pendente;
  if (!p || p.fim > agora) return d;
  const escolas = { ...d.escolas };
  if (!p.falhou) escolas[p.escola] = { degrau: p.degrau, pratica: 0, desde: p.fim };
  const novo: Dominio = { ...d, escolas, terminou: { escola: p.escola, degrau: p.degrau, falhou: p.falhou } };
  delete novo.pendente;
  DOMINIOS.gravar(u, novo);
  return novo;
}
export const degrausDe = (u: string, agora = Date.now()): Partial<Record<Escola, number>> =>
  Object.fromEntries(Object.entries(dominioDe(u, agora).escolas).map(([e, x]) => [e, x!.degrau]));

export function temDom(u: string, agora = Date.now()): boolean {
  if (ladosDaRaca(u).some((r) => RACAS_COM_DOM.has(r))) return true;
  if (dotesValendo(u, agora).some((e) => DOTES_COM_DOM.has(e.chave))) return true;
  return DESTINOS_COM_DOM.has(destinoDe(u)?.chave ?? "");
}
/** O elemento da afinidade (−1 de mana nele), ou null sem dom. */
export function elementoDoDom(u: string, agora = Date.now()): Elemento | null {
  if (!temDom(u, agora)) return null;
  return ladosDaRaca(u).map((r) => ELEMENTO_DA_RACA[r]).find((x) => x) ?? DOMINIOS.pegar(u)?.elemento ?? null;
}
/** Quem tem dom sem elemento da raça escolhe o dele (uma vez). */
export function escolherElemento(u: string, el: Elemento): Resultado {
  if (!ELEMENTOS[el]) return { ok: false, erro: "Elemento desconhecido." };
  if (!temDom(u)) return { ok: false, erro: "Só quem tem dom tem afinidade." };
  if (elementoDoDom(u)) return { ok: false, erro: "Sua afinidade já está escolhida." };
  DOMINIOS.gravar(u, { ...dominioDe(u), elemento: el });
  return { ok: true };
}

/** O degrau que a pessoa pode estudar agora nessa escola. */
export function podeEstudar(u: string, escola: Escola, agora = Date.now()): Resultado<{ degrau: number }> {
  if (!FICHAS.pegar(u)) return { ok: false, erro: "Você precisa de uma ficha aprovada." };
  const d = dominioDe(u, agora);
  if (d.pendente) return { ok: false, erro: `Você já está estudando ${ESCOLAS[d.pendente.escola].nome}: termine esse antes.` };
  const atual = d.escolas[escola];
  if (!atual) {
    const tem = Object.keys(d.escolas).length, pode = escolasPermitidas(nivelDo(u));
    if (tem >= pode) return { ok: false, erro: `No seu nível você tem até ${pode} escola${pode > 1 ? "s" : ""} (a próxima vem no nível ${[10, 20, 40][pode - 1] ?? "máximo"}).` };
    return { ok: true, degrau: 1 };
  }
  if (atual.degrau >= DEGRAU_MAXIMO) return { ok: false, erro: `Você já é ${DEGRAUS[DEGRAU_MAXIMO].nome} em ${ESCOLAS[escola].nome}.` };
  const falta = DEGRAUS[atual.degrau].pratica - atual.pratica;
  if (falta > 0) return { ok: false, erro: `Pratique antes: faltam ${falta} de prática em ${ESCOLAS[escola].nome} (feitiço que acerta numa luta).` };
  return { ok: true, degrau: atual.degrau + 1 };
}

const subir = (u: string, d: Dominio, escola: Escola, degrau: number, extra: Partial<Dominio> = {}, agora = Date.now()) =>
  DOMINIOS.gravar(u, { ...d, ...extra, escolas: { ...d.escolas, [escola]: { degrau, pratica: 0, desde: agora } } });

/** 🧑‍🏫 A aula de um jogador terminou: sobe o degrau, ou (falhou) marca a espera. */
export function resultadoDaAula(u: string, escola: Escola, degrau: number, falhou: boolean, espera: number, agora = Date.now()): void {
  const d = dominioDe(u, agora);
  if (falhou) DOMINIOS.gravar(u, { ...d, espera: { ...d.espera, [escola]: agora + espera } });
  else subir(u, d, escola, degrau, {}, agora);
}

/** 🎓 A faculdade dá um estudo por período aprovado. */
export function darEstudoDeMagia(u: string): void {
  const d = dominioDe(u);
  DOMINIOS.gravar(u, { ...d, estudos: (d.estudos ?? 0) + 1 });
}
/** Usa um estudo da faculdade (na hora, sem risco). */
export function usarEstudo(u: string, escola: Escola): Resultado<{ degrau: number }> {
  return transacao(() => {
    const d = dominioDe(u);
    if (!d.estudos) return { ok: false as const, erro: "Você não tem estudo da faculdade para usar." };
    const p = podeEstudar(u, escola);
    if (!p.ok) return p;
    subir(u, d, escola, p.degrau, { estudos: d.estudos - 1 });
    return p;
  });
}

export const soFaculdade = (u: string) => ladosDaRaca(u).every((r) => r === "humano") && !temDom(u);

function comecarEstudo(u: string, escola: Escola, via: "mestre" | "livro", pagar: () => void, sorte: () => number, agora: number): Resultado<{ degrau: number; fim: number }> {
  if (soFaculdade(u)) return { ok: false, erro: "Humano sem dom só aprende magia na 🎓 Faculdade de Magia." };
  try {
    return transacao(() => {
      const p = podeEstudar(u, escola, agora);
      if (!p.ok) return p;
      pagar();
      const regra = via === "mestre" ? MESTRE : AUTODIDATA;
      const fim = agora + regra.dias * 24 * 60 * 60 * 1000;
      const falhou = !temDom(u, agora) && sorte() < regra.falha;
      DOMINIOS.gravar(u, { ...dominioDe(u, agora), pendente: { escola, degrau: p.degrau, fim, via, falhou } });
      return { ok: true as const, degrau: p.degrau, fim };
    });
  } catch (e) {
    if (e instanceof SemSaldo) return { ok: false, erro: e.message };
    throw e;
  }
}

/** 🧙 Estudar com o mestre da cidade (a escola é a dele). O dinheiro vai para a reserva. */
export function estudarComMestre(u: string, id: string, pag: Pagamento, sorte = Math.random, agora = Date.now()) {
  const m = MESTRES.find((x) => x.id === id);
  if (!m) return { ok: false as const, erro: "Mestre desconhecido." };
  if (!estaNaCidade(u, m.cidade)) return { ok: false as const, erro: `${m.nome} só ensina em pessoa: vá até a cidade dele(a).` };
  const p = podeEstudar(u, m.escola, agora);
  if (!p.ok) return p;
  const preco = precoDoMestre(m, p.degrau);
  return comecarEstudo(u, m.escola, "mestre", () => mover(`${pag}:${u}`, "mibank", preco, "mensalidade", `${m.nome}: ${ESCOLAS[m.escola].nome} ${DEGRAUS[p.degrau].nome}`), sorte, agora);
}
/** 📚 Estudar sozinho pelo livro da Livraria. */
export function estudarSozinho(u: string, escola: Escola, pag: Pagamento, sorte = Math.random, agora = Date.now()) {
  return comecarEstudo(u, escola, "livro", () => mover(`${pag}:${u}`, `empresa:${AUTODIDATA.loja}`, AUTODIDATA.preco, "compra", `Livro de magia: ${ESCOLAS[escola].nome}`), sorte, agora);
}
/** A tela já mostrou o estudo que terminou. */
export function esquecerTerminou(u: string): void {
  const d = DOMINIOS.pegar(u);
  if (d?.terminou) { delete d.terminou; DOMINIOS.gravar(u, d); }
}

/** ✨ Prática dos feitiços que acertaram numa luta que vale (teto por dia, somando as escolas). Devolve o que entrou. */
export function praticar(u: string, porEscola: Partial<Record<Escola, number>>, agora = Date.now()): number {
  return transacao(() => {
    const d = dominioDe(u, agora);
    const hoje = dia(agora);
    let livre = PRATICA_POR_DIA - (d.pratica?.dia === hoje ? d.pratica.n : 0);
    let ganho = 0;
    const escolas = { ...d.escolas };
    for (const [e, n] of Object.entries(porEscola) as [Escola, number][]) {
      const x = escolas[e];
      if (!x || livre <= 0) continue;
      const cabe = Math.max(0, DEGRAUS[x.degrau].pratica - x.pratica);
      const entra = Math.min(n, livre, cabe);
      if (!entra) continue;
      escolas[e] = { ...x, pratica: x.pratica + entra };
      livre -= entra; ganho += entra;
    }
    if (ganho) DOMINIOS.gravar(u, { ...d, escolas, pratica: { dia: hoje, n: PRATICA_POR_DIA - livre } });
    return ganho;
  });
}

// ---------------- 📖 Grimório ----------------

export const feiticosDe = (u: string) => GRIMORIOS.pegar(u)?.feiticos ?? [];

/** Guarda (ou troca, mesmo id) um feitiço. O nome próprio só do nível 30; antes, o das peças. */
export function salvarFeitico(u: string, f: Omit<Feitico, "id" | "nome"> & { id?: string; nome?: string }): Resultado<{ feitico: Feitico }> {
  const lista = feiticosDe(u);
  const nivel = nivelDo(u);
  const troca = f.id ? lista.findIndex((x) => x.id === f.id) : -1;
  if (troca < 0 && lista.length >= tamanhoDoGrimorio(nivel)) return { ok: false, erro: `Seu grimório está cheio (${tamanhoDoGrimorio(nivel)}): apague um feitiço antes.` };
  const nome = nivel >= NIVEL_DO_FEITICO_PROPRIO && f.nome?.trim() ? f.nome.trim().slice(0, 40) : nomeAutomatico(f);
  const feitico: Feitico = { ...f, id: f.id ?? Math.random().toString(36).slice(2, 8), nome };
  const erro = problemaDoFeitico(feitico, degrausDe(u));
  if (erro) return { ok: false, erro };
  const nova = troca >= 0 ? lista.map((x, i) => (i === troca ? feitico : x)) : [...lista, feitico];
  GRIMORIOS.gravar(u, { feiticos: nova });
  return { ok: true, feitico };
}
export function apagarFeitico(u: string, id: string): boolean {
  const lista = feiticosDe(u);
  if (!lista.some((x) => x.id === id)) return false;
  GRIMORIOS.gravar(u, { feiticos: lista.filter((x) => x.id !== id) });
  return true;
}
