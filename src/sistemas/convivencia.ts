// CONVIVÊNCIA na moradia (pedido do dono, 26/11/2026): quem é quem na casa e o que cada um pode.
//
//   👑 Dono         tudo; só ele vende, muda as permissões e nomeia responsáveis
//   🔑 Responsável  um morador promovido pelo dono (padrão: tudo menos o que é só do dono; obra paga do PRÓPRIO bolso)
//   🫂 Morador      padrão: usar os cômodos e o baú
//   💌 Convidado    entra (e usa o Spa); PEDE para usar alguns cômodos, e o dono ou quem pode convidar libera por 24 h
//
// O dono liga e desliga as permissões do Responsável e do Morador (tela 👥 Convivência, convivencia-telas.ts).
// Aqui ficam as regras (puras sobre a moradia, mais as que gravam). Lê e grava a mesma coleção de moradia.ts.

import { colecao } from "../data/banco.ts";
import { COMODOS, type TipoDeComodo } from "../data/comodos.ts";
import type { Moradia } from "./moradia.ts";

const MORADIAS_ = colecao<Moradia>("moradias");
const idDaMoradiaPura = (dono: string, tipo: Moradia["tipo"]) => `${dono}:${tipo}`;

export type Permissao = "comodos" | "bau_guardar" | "bau_pegar" | "convidar" | "moradores" | "privacidade" | "obras";
export type CargoNaCasa = "dono" | "responsavel" | "morador" | "convidado";
/** Os cargos cujas permissões o dono escolhe. */
export type CargoAjustavel = "responsavel" | "morador";

export const PERMISSOES: Record<Permissao, { nome: string; emoji: string; descricao: string }> = {
  comodos: { nome: "Usar os cômodos", emoji: "🛏️", descricao: "Dormir, banho, cozinhar, regar, treinar" },
  bau_guardar: { nome: "Guardar no baú", emoji: "⬇️", descricao: "Pôr coisas da mochila no baú" },
  bau_pegar: { nome: "Pegar do baú", emoji: "⬆️", descricao: "Levar coisas do baú para a mochila" },
  convidar: { nome: "Convidar e tirar convidados", emoji: "💌", descricao: "E responder os pedidos dos convidados" },
  moradores: { nome: "Adicionar e tirar moradores", emoji: "🫂", descricao: "Nunca o dono nem um responsável" },
  privacidade: { nome: "Abrir ou fechar a visitas", emoji: "🚪", descricao: "Privada ou aberta a quem tem ficha" },
  obras: { nome: "Fazer obras", emoji: "🔨", descricao: "Pagando da própria conta" },
};
export const LISTA_DE_PERMISSOES = Object.keys(PERMISSOES) as Permissao[];

export const PADRAO: Record<CargoAjustavel, readonly Permissao[]> = {
  responsavel: LISTA_DE_PERMISSOES,
  morador: ["comodos", "bau_guardar", "bau_pegar"],
};

export const CARGOS: Record<CargoNaCasa, { nome: string; emoji: string }> = {
  dono: { nome: "Dono(a)", emoji: "👑" },
  responsavel: { nome: "Responsável", emoji: "🔑" },
  morador: { nome: "Morador(a)", emoji: "🫂" },
  convidado: { nome: "Convidado(a)", emoji: "💌" },
};

/** Cômodos que um convidado pode PEDIR para usar (o Spa já é aberto; baú, garagem etc. nunca). */
export const LIBERAVEIS: readonly TipoDeComodo[] = ["quarto", "banheiro", "cozinha", "horta", "academia"];
export const HORAS_DA_LIBERACAO = 24;
const HORA = 60 * 60 * 1000;

// ---------------- Leitura ----------------

export function cargoNaCasa(u: string, m: Moradia): CargoNaCasa | null {
  if (m.dono === u) return "dono";
  if (m.moradores.includes(u)) return (m.responsaveis ?? []).includes(u) ? "responsavel" : "morador";
  if (m.convidados.includes(u)) return "convidado";
  return null;
}

export const permissoesDe = (m: Moradia, cargo: CargoAjustavel): readonly Permissao[] => m.permissoes?.[cargo] ?? PADRAO[cargo];

/** A pessoa pode fazer isto nesta moradia? */
export function pode(u: string, m: Moradia, p: Permissao): boolean {
  const cargo = cargoNaCasa(u, m);
  if (cargo === "dono") return true;
  if (cargo === "responsavel" || cargo === "morador") return permissoesDe(m, cargo).includes(p);
  return false;
}

/** Até quando o convidado pode usar aquele tipo de cômodo (0: não pode). */
export const liberadoAte = (u: string, m: Moradia, t: TipoDeComodo) => m.liberados?.[u]?.[t] ?? 0;

/** Pode usar este tipo de cômodo agora? (quem tem a permissão, o Spa para convidados, ou o convidado liberado) */
export function podeUsarComodo(u: string, m: Moradia, t: TipoDeComodo, agora = Date.now()): boolean {
  if (pode(u, m, "comodos")) return true;
  if (!m.convidados.includes(u)) return false;
  return !!COMODOS[t].convidados || liberadoAte(u, m, t) > agora;
}

/** Quem tira quem: a própria pessoa sai; o dono tira qualquer um; ninguém tira o dono; responsável não tira responsável. */
export function podeTirar(quem: string, m: Moradia, alvo: string): boolean {
  if (alvo === m.dono) return false;
  if (quem === alvo || quem === m.dono) return true;
  const cargo = cargoNaCasa(alvo, m);
  if (cargo === "convidado") return pode(quem, m, "convidar");
  if (cargo === "morador") return pode(quem, m, "moradores");
  return false;
}

/** Os pedidos de convidados esperando resposta. */
export const pedidosDe = (m: Moradia) => m.pedidos ?? [];
/** Quem recebe o aviso de um pedido (o dono e quem pode convidar). */
export const quemResponde = (m: Moradia) => [m.dono, ...m.moradores.filter((x) => pode(x, m, "convidar"))];

// ---------------- O que grava ----------------

type Resultado = { ok: true; frase: string; moradia: Moradia } | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });
const gravar = (m: Moradia) => MORADIAS_.gravar(idDaMoradiaPura(m.dono, m.tipo), m);
const pegar = (dono: string, tipo: Moradia["tipo"]) => MORADIAS_.pegar(idDaMoradiaPura(dono, tipo));

/** O dono escolhe o que um cargo pode. */
export function definirPermissoes(quem: string, dono: string, tipo: Moradia["tipo"], cargo: CargoAjustavel, lista: readonly string[]): Resultado {
  const m = pegar(dono, tipo);
  if (!m || quem !== dono) return erro("Só o dono muda as permissões.");
  const validas = LISTA_DE_PERMISSOES.filter((p) => lista.includes(p));
  const nova = gravar({ ...m, permissoes: { ...(m.permissoes ?? {}), [cargo]: validas } });
  return { ok: true, frase: `${CARGOS[cargo].emoji} ${CARGOS[cargo].nome}: ${validas.length ? validas.map((p) => PERMISSOES[p].nome.toLowerCase()).join(", ") : "nada além de entrar"}.`, moradia: nova };
}

/** O dono promove um morador a responsável (ou tira). */
export function definirResponsavel(quem: string, dono: string, tipo: Moradia["tipo"], alvo: string, sim: boolean): Resultado {
  const m = pegar(dono, tipo);
  if (!m || quem !== dono) return erro("Só o dono escolhe os responsáveis.");
  if (!m.moradores.includes(alvo)) return erro("Só um morador vira responsável: adicione a pessoa como moradora antes.");
  const lista = new Set(m.responsaveis ?? []);
  if (sim) lista.add(alvo);
  else lista.delete(alvo);
  const nova = gravar({ ...m, responsaveis: [...lista] });
  return { ok: true, frase: sim ? "Agora é 🔑 responsável pela casa." : "Voltou a ser 🫂 morador(a).", moradia: nova };
}

/** O convidado pede para usar um cômodo. */
export function pedirParaUsar(u: string, dono: string, tipo: Moradia["tipo"], t: TipoDeComodo, agora = Date.now()): Resultado {
  const m = pegar(dono, tipo);
  if (!m || !m.convidados.includes(u)) return erro("Só convidados pedem para usar um cômodo.");
  if (!LIBERAVEIS.includes(t)) return erro(`${COMODOS[t].emoji} ${COMODOS[t].nome} é só de quem mora aqui.`);
  if (liberadoAte(u, m, t) > agora) return erro("Você já pode usar esse cômodo.");
  if (pedidosDe(m).some((p) => p.de === u && p.comodo === t)) return erro("Você já pediu: espere a resposta.");
  const nova = gravar({ ...m, pedidos: [...pedidosDe(m), { de: u, comodo: t, em: agora }].slice(-10) });
  return { ok: true, frase: `🙋 Pedido enviado: ${COMODOS[t].emoji} ${COMODOS[t].nome}. O dono (ou quem cuida da casa) responde pelo celular.`, moradia: nova };
}

/** O dono ou quem pode convidar responde um pedido (libera por 24 h ou recusa). */
export function responderPedido(quem: string, dono: string, tipo: Moradia["tipo"], de: string, t: TipoDeComodo, aceitar: boolean, agora = Date.now()): Resultado {
  const m = pegar(dono, tipo);
  if (!m || !pode(quem, m, "convidar")) return erro("Você não responde os pedidos desta casa.");
  if (!pedidosDe(m).some((p) => p.de === de && p.comodo === t)) return erro("Esse pedido não existe mais.");
  const pedidos = pedidosDe(m).filter((p) => !(p.de === de && p.comodo === t));
  if (!aceitar || !m.convidados.includes(de)) return { ok: true, frase: "Pedido recusado.", moradia: gravar({ ...m, pedidos }) };
  const ate = agora + HORAS_DA_LIBERACAO * HORA;
  const liberados = { ...(m.liberados ?? {}), [de]: { ...(m.liberados?.[de] ?? {}), [t]: ate } };
  return { ok: true, frase: `Liberado: ${COMODOS[t].emoji} ${COMODOS[t].nome} por ${HORAS_DA_LIBERACAO} h.`, moradia: gravar({ ...m, pedidos, liberados }) };
}

/** Corta a liberação de um convidado (um cômodo, ou todos). */
export function revogar(quem: string, dono: string, tipo: Moradia["tipo"], de: string, t?: TipoDeComodo): Resultado {
  const m = pegar(dono, tipo);
  if (!m || !pode(quem, m, "convidar")) return erro("Você não cuida dos convidados desta casa.");
  const dele = { ...(m.liberados?.[de] ?? {}) };
  if (t) delete dele[t];
  const liberados = { ...(m.liberados ?? {}) };
  if (t && Object.keys(dele).length) liberados[de] = dele;
  else delete liberados[de];
  return { ok: true, frase: "Acesso cortado.", moradia: gravar({ ...m, liberados }) };
}

/** Limpa o que era da pessoa que saiu (cargo, liberações, pedidos). Pura. */
export function semAPessoa(m: Moradia, alvo: string): Moradia {
  const liberados = { ...(m.liberados ?? {}) };
  delete liberados[alvo];
  return {
    ...m,
    moradores: m.moradores.filter((x) => x !== alvo),
    convidados: m.convidados.filter((x) => x !== alvo),
    responsaveis: (m.responsaveis ?? []).filter((x) => x !== alvo),
    liberados,
    pedidos: pedidosDe(m).filter((p) => p.de !== alvo),
  };
}
