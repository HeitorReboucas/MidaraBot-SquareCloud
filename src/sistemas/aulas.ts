// 🧑‍🏫 JOGADOR ENSINA JOGADOR (docs/combate/regras-do-combate.md §4.5; pedido do dono, 01/12/2026): magia (um degrau numa escola) e
// artes marciais (uma técnica), a mesma regra. O professor convida no canal com o preço (50% a 200% do NPC); o aluno aceita e paga
// pela conta (o dinheiro fica guardado na reserva); a aula é RP: 3 trocas, um respondendo ao outro em até 10 min. Fechou: 90% vai
// para o professor (10% fica na reserva) e o aluno aprende (magia sem dom pode falhar pelo degrau do professor). Sem fechar em 2 h,
// o dinheiro volta ao aluno. Telas e o convite no canal: aulas-telas.ts.

import { colecao, transacao } from "../data/banco.ts";
import {
  AFINIDADE_DA_AULA, AULA_VALE_MS, CONVITE_DA_AULA_MS, ESPERA_DEPOIS_DA_FALHA_MS, FAIXA_DO_PROFESSOR, FALHA_COM_PROFESSOR, JANELA_DA_AULA_MS,
  DESCONTO_DO_INSTRUTOR, DOJOS, LIMITES_DA_AULA, MESTRE_HA_MS, PARTE_DO_PROFESSOR, PRECO_DA_TECNICA, TECNICAS, TROCAS_DA_AULA,
} from "../data/artes-marciais.ts";
import { DEGRAUS, ESCOLAS, MESTRE, PRECO_DO_DEGRAU, type Escola } from "../data/magia.ts";
import { somarAfinidade } from "./afinidade.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { darTecnica, sabe, tecnicasDe } from "./artes-marciais.ts";
import { ehContaAdmin } from "./conta-admin.ts";
import { SemSaldo, mover } from "./economia.ts";
import { FICHAS } from "./ficha/dados.ts";
import { empregoDe } from "./empregos.ts";
import { dominioDe, podeEstudar, resultadoDaAula, soFaculdade, temDom } from "./magia.ts";

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };
export type TipoDeAula = "magia" | "tecnica";

export interface Aula {
  professor: string;
  aluno: string;
  tipo: TipoDeAula;
  /** A escola (magia) ou o id da técnica. */
  alvo: string;
  /** Magia: o degrau que o aluno vai alcançar. */
  degrau?: number;
  /** 🏋️ Instrutor(a) de dojô: a 2ª técnica da mesma aula. */
  alvo2?: string;
  preco: number;
  canal: string;
  mensagem?: string;
  criada: number;
  aceita?: number;
  trocas: number;
  ultimo?: { u: string; em: number };
}
export const AULAS = colecao<Aula>("aulas-de-jogador");
const NO_DIA = colecao<{ n: number }>("aulas-dia");
const chaveDoDia = (u: string, papel: string, agora: number) => `${u}:${papel}:${hojeEmBrasilia(new Date(agora)).chave}`;
const noDia = (u: string, papel: string, agora: number) => NO_DIA.pegar(chaveDoDia(u, papel, agora))?.n ?? 0;
const contar = (u: string, papel: string, agora: number) => NO_DIA.gravar(chaveDoDia(u, papel, agora), { n: noDia(u, papel, agora) + 1 });

/** O que a pessoa pode ensinar: o degrau COMPLETO de cada escola (Mestre só há 30 dias) e as técnicas Dominadas. */
export function oQueEnsina(u: string, agora = Date.now()): { magia: { escola: Escola; ate: number }[]; tecnicas: string[] } {
  const magia = (Object.entries(dominioDe(u, agora).escolas) as [Escola, { degrau: number; pratica: number; desde?: number }][]).map(([escola, x]) => {
    const completo = x.pratica >= DEGRAUS[x.degrau].pratica;
    let ate = completo ? x.degrau : x.degrau - 1;
    if (ate === DEGRAUS.length - 1 && agora - (x.desde ?? agora) < MESTRE_HA_MS) ate--;
    return { escola, ate };
  }).filter((x) => x.ate > 0);
  return { magia, tecnicas: tecnicasDe(u).filter((t) => t.grau === 2).map((t) => t.id) };
}

/** 🏋️ Instrutor(a): trabalha num dojô do 2º cargo para cima (o Recepcionista não ensina). */
export const ehInstrutor = (u: string) => (["principal", "meio"] as const).some((v) => {
  const e = empregoDe(u, v);
  return !!e && e.cargo >= 1 && DOJOS.some((d) => d.empresa === e.empresa);
});

/** O preço do NPC (a base da faixa do professor). Técnica com Instrutor(a): 25% menos. */
export const precoBase = (tipo: TipoDeAula, alvo: string, degrau = 1, prof?: string) =>
  tipo === "magia" ? PRECO_DO_DEGRAU[degrau] ?? 0
    : Math.round((PRECO_DA_TECNICA[TECNICAS[alvo]?.pa ?? 1] ?? 0) * (prof && ehInstrutor(prof) ? 1 - DESCONTO_DO_INSTRUTOR : 1));

/** A 2ª técnica do Instrutor(a): outra Dominada dele que o aluno não sabe (a do mesmo estilo primeiro). */
function segundaTecnica(prof: string, aluno: string, alvo: string, agora: number): string | undefined {
  if (!ehInstrutor(prof)) return undefined;
  const estilo = TECNICAS[alvo]?.estilo;
  return oQueEnsina(prof, agora).tecnicas.filter((id) => id !== alvo && !sabe(aluno, id))
    .sort((a, b) => Number(TECNICAS[b]!.estilo === estilo) - Number(TECNICAS[a]!.estilo === estilo))[0];
}
export const faixaDoPreco = (base: number) => [Math.ceil(base * FAIXA_DO_PROFESSOR[0]), Math.floor(base * FAIXA_DO_PROFESSOR[1])] as const;

/** Por que o aluno não pode ter essa aula com esse professor (ou o degrau que ele alcança). */
export function conferirAula(prof: string, aluno: string, tipo: TipoDeAula, alvo: string, agora = Date.now()): Resultado<{ degrau?: number; nome: string; alvo2?: string }> {
  if (prof === aluno) return { ok: false, erro: "Ninguém dá aula a si mesmo." };
  if (!FICHAS.pegar(prof) || !FICHAS.pegar(aluno)) return { ok: false, erro: "Os dois precisam de ficha aprovada." };
  if (ehContaAdmin(prof) || ehContaAdmin(aluno)) return { ok: false, erro: "Conta de admin não dá nem recebe aula paga." };
  const pode = oQueEnsina(prof, agora);
  if (tipo === "tecnica") {
    const t = TECNICAS[alvo];
    if (!t || !pode.tecnicas.includes(alvo)) return { ok: false, erro: "Só se ensina técnica Dominada." };
    if (sabe(aluno, alvo)) return { ok: false, erro: `${FICHAS.pegar(aluno)!.nome} já sabe ${t.nome}.` };
    const dois = segundaTecnica(prof, aluno, alvo, agora);
    return { ok: true, nome: dois ? `${t.nome} + ${TECNICAS[dois]!.nome} (🏋️ Instrutor(a))` : t.nome, ...(dois ? { alvo2: dois } : {}) };
  }
  const escola = alvo as Escola;
  const ate = pode.magia.find((x) => x.escola === escola)?.ate ?? 0;
  if (!ate) return { ok: false, erro: "Você ainda não pode ensinar essa escola (o degrau tem de estar completo)." };
  if (soFaculdade(aluno)) return { ok: false, erro: "Humano sem dom só aprende magia na 🎓 Faculdade de Magia." };
  const espera = dominioDe(aluno, agora).espera?.[escola] ?? 0;
  if (espera > agora) return { ok: false, erro: `Depois da falha, a próxima aula de ${ESCOLAS[escola].nome} é <t:${Math.ceil(espera / 1000)}:R>.` };
  const p = podeEstudar(aluno, escola, agora);
  if (!p.ok) return p;
  if (p.degrau > ate) return { ok: false, erro: `O próximo degrau do aluno é ${DEGRAUS[p.degrau].nome}: você ensina até ${DEGRAUS[ate].nome}.` };
  return { ok: true, degrau: p.degrau, nome: `${ESCOLAS[escola].nome} (${DEGRAUS[p.degrau].nome})` };
}

const ocupado = (u: string) => AULAS.todos().some(([, a]) => a.professor === u || a.aluno === u);

/** O professor oferece a aula (o convite vai ao canal pelo aulas-telas.ts). */
export function oferecerAula(prof: string, aluno: string, tipo: TipoDeAula, alvo: string, preco: number, canal: string, agora = Date.now()): Resultado<{ id: string; aula: Aula; nome: string }> {
  const c = conferirAula(prof, aluno, tipo, alvo, agora);
  if (!c.ok) return c;
  const [min, max] = faixaDoPreco(precoBase(tipo, alvo, c.degrau, prof));
  if (!Number.isInteger(preco) || preco < min || preco > max) return { ok: false, erro: `O preço tem de ficar entre M¥ ${min.toLocaleString("pt-BR")} e M¥ ${max.toLocaleString("pt-BR")}.` };
  if (ocupado(prof) || ocupado(aluno)) return { ok: false, erro: "Um de vocês já tem uma aula combinada: termine essa antes." };
  if (noDia(prof, "professor", agora) >= LIMITES_DA_AULA.professor) return { ok: false, erro: `Até ${LIMITES_DA_AULA.professor} aulas dadas por dia.` };
  const id = Math.random().toString(36).slice(2, 10);
  const aula: Aula = { professor: prof, aluno, tipo, alvo, ...(c.degrau ? { degrau: c.degrau } : {}), ...(c.alvo2 ? { alvo2: c.alvo2 } : {}), preco, canal, criada: agora, trocas: 0 };
  AULAS.gravar(id, aula);
  return { ok: true, id, aula, nome: c.nome };
}

/** O aluno aceita e paga pela conta (o dinheiro fica na reserva até a aula fechar). */
export function aceitarAula(id: string, u: string, agora = Date.now()): Resultado<{ aula: Aula }> {
  try {
    return transacao(() => {
      const a = AULAS.pegar(id);
      if (!a || a.aceita) return { ok: false as const, erro: "Essa aula já foi respondida ou expirou." };
      if (a.aluno !== u) return { ok: false as const, erro: "Só o aluno responde." };
      const c = conferirAula(a.professor, a.aluno, a.tipo, a.alvo, agora);
      if (!c.ok) return c;
      if (noDia(u, a.tipo, agora) >= LIMITES_DA_AULA[a.tipo]) return { ok: false as const, erro: `Até ${LIMITES_DA_AULA[a.tipo]} aula${LIMITES_DA_AULA[a.tipo] > 1 ? "s" : ""} de ${a.tipo === "magia" ? "magia" : "técnica"} por dia.` };
      mover(`banco:${u}`, "mibank", a.preco, "mensalidade", `Aula com jogador: ${c.nome}`);
      contar(u, a.tipo, agora);
      contar(a.professor, "professor", agora);
      const aceita: Aula = { ...a, aceita: agora, ...(c.degrau ? { degrau: c.degrau } : {}) };
      AULAS.gravar(id, aceita);
      return { ok: true as const, aula: aceita };
    });
  } catch (e) {
    if (e instanceof SemSaldo) return { ok: false, erro: `Na conta: ${e.message}` };
    throw e;
  }
}

/** Recusar (o aluno) ou cancelar (o professor) antes de aceitar. */
export function desistirDoConvite(id: string, u: string): Resultado<{ aula: Aula }> {
  const a = AULAS.pegar(id);
  if (!a || a.aceita) return { ok: false, erro: "Essa aula já foi respondida ou expirou." };
  if (u !== a.aluno && u !== a.professor) return { ok: false, erro: "Essa aula não é sua." };
  AULAS.apagar(id);
  return { ok: true, aula: a };
}

export interface FimDaAula { id: string; aula: Aula; nome: string; falhou: boolean }
const nomeDa = (a: Aula) => (a.tipo === "tecnica" ? `${TECNICAS[a.alvo]?.nome ?? a.alvo}${a.alvo2 ? ` + ${TECNICAS[a.alvo2]?.nome ?? a.alvo2}` : ""}` : `${ESCOLAS[a.alvo as Escola].nome} (${DEGRAUS[a.degrau ?? 1].nome})`);

/** Fecha: 90% ao professor, o aluno aprende (ou a magia falha), afinidade da aula. */
function concluir(id: string, a: Aula, sorte: () => number, agora: number): FimDaAula {
  const parte = Math.floor(a.preco * PARTE_DO_PROFESSOR);
  if (parte) mover("mibank", `banco:${a.professor}`, parte, "salario", `Aula dada: ${nomeDa(a)}`);
  let falhou = false;
  if (a.tipo === "tecnica") { darTecnica(a.aluno, a.alvo); if (a.alvo2 && !sabe(a.aluno, a.alvo2)) darTecnica(a.aluno, a.alvo2); }
  else {
    const grauDoProf = dominioDe(a.professor, agora).escolas[a.alvo as Escola]?.degrau ?? 1;
    falhou = !temDom(a.aluno, agora) && sorte() < (FALHA_COM_PROFESSOR[grauDoProf] ?? MESTRE.falha);
    resultadoDaAula(a.aluno, a.alvo as Escola, a.degrau ?? 1, falhou, ESPERA_DEPOIS_DA_FALHA_MS, agora);
  }
  AULAS.apagar(id);
  somarAfinidade(a.professor, a.aluno, AFINIDADE_DA_AULA, "aula", agora);
  return { id, aula: a, nome: nomeDa(a), falhou };
}

/** Chamado a cada RP que contou: a troca da aula naquele canal (um respondendo ao outro). Devolve as aulas que fecharam. */
export function rpNaAula(u: string, canal: string, sorte = Math.random, agora = Date.now()): FimDaAula[] {
  const fins: FimDaAula[] = [];
  for (const [id, a] of AULAS.todos()) {
    if (!a.aceita || a.canal !== canal || (a.professor !== u && a.aluno !== u)) continue;
    const respondeu = !!a.ultimo && a.ultimo.u !== u && agora - a.ultimo.em <= JANELA_DA_AULA_MS;
    const trocas = a.trocas + (respondeu ? 1 : 0);
    if (trocas < TROCAS_DA_AULA) { AULAS.gravar(id, { ...a, trocas, ultimo: { u, em: agora } }); continue; }
    fins.push(transacao(() => concluir(id, a, sorte, agora)));
  }
  return fins;
}

/** Convites sem resposta (10 min) somem; aula aceita sem fechar em 2 h devolve o dinheiro ao aluno. */
export function aulasVencidas(agora = Date.now()): { id: string; aula: Aula; devolveu: boolean }[] {
  const fora: { id: string; aula: Aula; devolveu: boolean }[] = [];
  for (const [id, a] of AULAS.todos()) {
    if (!a.aceita && agora - a.criada > CONVITE_DA_AULA_MS) { AULAS.apagar(id); fora.push({ id, aula: a, devolveu: false }); }
    else if (a.aceita && agora - a.aceita > AULA_VALE_MS) {
      transacao(() => {
        mover("mibank", `banco:${a.aluno}`, a.preco, "devolucao", `Aula não terminou: ${nomeDa(a)}`);
        AULAS.apagar(id);
      });
      fora.push({ id, aula: a, devolveu: true });
    }
  }
  return fora;
}
