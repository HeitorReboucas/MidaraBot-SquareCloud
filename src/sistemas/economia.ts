// ECONOMIA FECHADA do Midara (25/11/2026, plano do dono "Sistema de Economia Fechada", etapa 1: banco).
//
// Todo Mi-Yen (M¥) está SEMPRE em um lugar, e toda mudança de lugar vira um LANÇAMENTO no livro-razão:
//   carteira:<usuário>  dinheiro em mãos (campo `dinheiro` da mochila; /dar e mesa de troca usam este)
//   banco:<usuário>     conta no MiBank (salários e empréstimos caem aqui, quando existirem)
//   mibank              a RESERVA do banco central
//   empresa:<id>       o CAIXA de cada empresa (etapa 2: paga os salários; src/sistemas/empregos.ts)
//
// Dinheiro só NASCE por EMISSÃO, e só em dois momentos (regra do dono):
//   - uma vez, ao ligar a economia: 10.000.000 M¥ para a reserva (era 200.000, depois 500.000; o dono subiu em 25/11/2026,
//     e quem ligou com o valor antigo recebe a diferença uma vez, como emissão no livro-razão);
//   - a cada personagem novo (ficha aprovada): +2.000 M¥ = 500 na carteira do jogador + 1.500 na reserva.
// Nada some: ficha apagada devolve carteira e conta para a reserva. A AUDITORIA confere que
// emitido = carteiras + contas + reserva (+ caixas).

import { randomUUID } from "node:crypto";
import { banco, colecao, transacao } from "../data/banco.ts";
import { empresaPorId } from "../data/empresas.ts";
import { FICHAS } from "./ficha/dados.ts";
import { MOCHILAS, ienes } from "./mochila.ts";
import { SALDO_DE_ADMIN, ehContaAdmin } from "./conta-admin.ts";

/** `investimento:<usuário>`: o dinheiro aplicado no MiBank (src/sistemas/investimentos.ts). */
export type Conta = `carteira:${string}` | `banco:${string}` | `empresa:${string}` | `investimento:${string}` | "mibank";
export type TipoDeLancamento = "emissao" | "deposito" | "saque" | "transferencia" | "presente" | "troca" | "admin" | "devolucao" | "salario" | "repasse" | "caixa" | "compra" | "fornecedor"
  | "aplicacao" | "rendimento" | "resgate" | "multa" | "passagem" | "combustivel" | "manutencao" | "moradia" | "hotel" | "assinatura" | "mensalidade" | "emprestimo" | "missao" | "heranca";

export interface Lancamento {
  /** null: emissão (dinheiro novo, só nos dois momentos da regra). */
  de: Conta | null;
  para: Conta;
  valor: number;
  tipo: TipoDeLancamento;
  descricao: string;
  em: string;
}

/** Conta bancária do jogador (coleção "contas", id = usuário). */
export interface ContaBancaria {
  saldo: number;
  /** Chave de transferência escolhida pelo jogador (minúscula). Não troca nunca. */
  chave?: string;
  /** Já recebeu os 2.000 M¥ do personagem atual (volta a false se a ficha for apagada). */
  recebeuInicial?: boolean;
  /** 2 = já recebeu os valores do reajuste (ausente com recebeuInicial = só os antigos). */
  versaoInicial?: number;
}

export const CONTAS = colecao<ContaBancaria>("contas");
/** Coleção "lancamentos": o livro-razão, em ordem de gravação. */
export const LANCAMENTOS = colecao<Lancamento>("lancamentos");
/** Coleção "economia": "reserva" (saldo do MiBank) e "estado" (total emitido). */
const ECONOMIA = colecao<{ saldo?: number; emitido?: number; ligada?: boolean; inicial?: number }>("economia");
/** Coleção "caixas": o caixa de cada empresa (id = id da empresa). */
export const CAIXAS = colecao<{ saldo: number }>("caixas");
/** Coleção "investimentos" (id = usuário): o saldo aplicado e o controle do prazo e do rendimento. */
/** `saldo` = tudo pelo custo; o resto da carteira (poupança, CDBs, ações, MiCoin) é de src/sistemas/investimentos.ts. */
export interface Investimento { saldo: number; principal: number; desde: number; rendido: number; ultimoDia?: string; [campo: string]: unknown }
export const INVESTIMENTOS = colecao<Investimento>("investimentos");
export const investimentoDe = (u: string): Investimento => INVESTIMENTOS.pegar(u) ?? { saldo: 0, principal: 0, desde: 0, rendido: 0 };

export const EMISSAO_INICIAL = 100_000_000;
/** O que a reserva inicial era antes (economias ligadas sem o campo `inicial`). */
const EMISSAO_INICIAL_ANTIGA = 200_000;
/** Um salário mínimo (o menor salário de entrada é ~M¥ 960), pedido do dono (25/11/2026): dá para o Celular Hoshi. */
export const POR_PERSONAGEM = { carteira: 1_000, banco: 0, reserva: 20_000 } as const;
/** O que cada personagem recebia antes do reajuste (25/11/2026): quem já recebeu ganha a diferença, uma vez. */
const POR_PERSONAGEM_ANTIGO = { carteira: 500, banco: 0, reserva: 1_500 } as const;
const VERSAO_DO_INICIAL = 2;

const contaDe = (u: string): ContaBancaria => CONTAS.pegar(u) ?? { saldo: 0 };

// ---------------- Saldos ----------------

/** O dono da conta pessoal (carteira, conta ou investimento); null para reserva e caixas. */
const donoDe = (c: Conta): string | null => (c === "mibank" || c.startsWith("empresa:") ? null : c.slice(c.indexOf(":") + 1));
/** A conta é de uma conta de admin (conta-admin.ts): saldo "infinito", nada se grava nela. */
const deAdmin = (c: Conta) => ehContaAdmin(donoDe(c));

export function saldoDe(c: Conta): number {
  if (deAdmin(c)) return SALDO_DE_ADMIN;
  if (c === "mibank") return ECONOMIA.pegar("reserva")?.saldo ?? 0;
  if (c.startsWith("empresa:")) return CAIXAS.pegar(c.slice(8))?.saldo ?? 0;
  if (c.startsWith("investimento:")) return investimentoDe(c.slice(13)).saldo;
  const [tipo, u] = c.split(":") as ["carteira" | "banco", string];
  return tipo === "carteira" ? (MOCHILAS.pegar(u)?.dinheiro ?? 0) : contaDe(u).saldo;
}

function gravarSaldo(c: Conta, saldo: number): void {
  if (!Number.isInteger(saldo) || saldo < 0) throw new Error(`Saldo inválido em ${c}: ${saldo}`);
  if (c === "mibank") return void ECONOMIA.gravar("reserva", { saldo });
  if (c.startsWith("empresa:")) return void CAIXAS.gravar(c.slice(8), { saldo });
  if (c.startsWith("investimento:")) return void INVESTIMENTOS.gravar(c.slice(13), { ...investimentoDe(c.slice(13)), saldo });
  const [tipo, u] = c.split(":") as ["carteira" | "banco", string];
  if (tipo === "carteira") MOCHILAS.gravar(u, { ...(MOCHILAS.pegar(u) ?? { itens: [] }), dinheiro: saldo });
  else CONTAS.gravar(u, { ...contaDe(u), saldo });
}

/** Lança no livro-razão SEM mexer em saldo (para quem já gravou os saldos, como o /dar e a mesa). */
export function lancar(l: Omit<Lancamento, "em">): void {
  LANCAMENTOS.gravar(`${Date.now().toString(36)}-${randomUUID()}`, { ...l, em: new Date().toISOString() });
}

export class SemSaldo extends Error {}

/**
 * Move `valor` de uma conta para outra, numa transação: confere o saldo, grava os dois e lança.
 * É a ÚNICA forma de o dinheiro mudar de lugar fora do /dar e da mesa (que lançam por `lancar`).
 */
export function mover(de: Conta, para: Conta, valor: number, tipo: TipoDeLancamento, descricao: string): void {
  if (!Number.isInteger(valor) || valor < 1) throw new SemSaldo("O valor precisa ser um número inteiro a partir de M¥ 1.");
  if (de === para) throw new SemSaldo("A origem e o destino são a mesma conta.");
  // Conta de admin: nada entra nem sai dela. Com um JOGADOR do outro lado, a reserva faz a parte dela (o jogador recebe
  // da reserva ou paga à reserva); com um sistema (reserva, caixa, outra conta de admin), nada se move.
  const [admDe, admPara] = [deAdmin(de), deAdmin(para)];
  if (admDe || admPara) {
    const outro = admDe ? para : de;
    if (deAdmin(outro) || !donoDe(outro)) return;
    return mover(admDe ? "mibank" : de, admDe ? para : "mibank", valor, tipo, `${descricao} (conta de admin)`);
  }
  transacao(() => {
    const tem = saldoDe(de);
    if (tem < valor) throw new SemSaldo(`Saldo insuficiente: tem ${ienes(tem)}.`);
    gravarSaldo(de, tem - valor);
    gravarSaldo(para, saldoDe(para) + valor);
    lancar({ de, para, valor, tipo, descricao });
  });
}

/** Dinheiro NOVO (só nos dois momentos da regra). Soma no total emitido. */
function emitir(para: Conta, valor: number, descricao: string): void {
  gravarSaldo(para, saldoDe(para) + valor);
  const e = ECONOMIA.pegar("estado") ?? {};
  ECONOMIA.gravar("estado", { ...e, emitido: (e.emitido ?? 0) + valor });
  lancar({ de: null, para, valor, tipo: "emissao", descricao });
}

// ---------------- Emissões da regra ----------------

/**
 * Liga a economia uma vez: EMISSAO_INICIAL para a reserva. Se ela já foi ligada com um valor menor,
 * emite só a diferença (uma vez). Idempotente; devolve true se emitiu algo.
 */
export function ligarEconomia(): boolean {
  return transacao(() => {
    const estado = ECONOMIA.pegar("estado");
    const ja = estado?.ligada ? (estado.inicial ?? EMISSAO_INICIAL_ANTIGA) : 0;
    if (ja >= EMISSAO_INICIAL) return false;
    emitir("mibank", EMISSAO_INICIAL - ja, ja ? "Complemento da reserva inicial do MiBank" : "Reserva inicial do MiBank");
    ECONOMIA.gravar("estado", { ...ECONOMIA.pegar("estado"), ligada: true, inicial: EMISSAO_INICIAL });
    return true;
  });
}

/** Personagem novo: +2.000 M¥ (500 na carteira, 1.500 na reserva). Uma vez por personagem. */
export function creditarPersonagem(usuario: string): boolean {
  return transacao(() => {
    const c = contaDe(usuario);
    if (ehContaAdmin(usuario)) return false; // conta de admin não recebe o inicial (recebe ao deixar de ser admin)
    if (!FICHAS.pegar(usuario) || (c.recebeuInicial && c.versaoInicial === VERSAO_DO_INICIAL)) return false;
    // Quem recebeu os valores antigos ganha só a diferença (reajuste, uma vez).
    const ja = c.recebeuInicial ? POR_PERSONAGEM_ANTIGO : { carteira: 0, banco: 0, reserva: 0 };
    const motivo = c.recebeuInicial ? "Reajuste: complemento do dinheiro inicial" : "Personagem novo: dinheiro inicial";
    if (POR_PERSONAGEM.carteira > ja.carteira) emitir(`carteira:${usuario}`, POR_PERSONAGEM.carteira - ja.carteira, motivo);
    if (POR_PERSONAGEM.banco > ja.banco) emitir(`banco:${usuario}`, POR_PERSONAGEM.banco - ja.banco, motivo);
    if (POR_PERSONAGEM.reserva > ja.reserva) emitir("mibank", POR_PERSONAGEM.reserva - ja.reserva, `${motivo} (${usuario}): parte da reserva`);
    CONTAS.gravar(usuario, { ...contaDe(usuario), recebeuInicial: true, versaoInicial: VERSAO_DO_INICIAL });
    return true;
  });
}

/** Ao ligar o bot: liga a economia e credita quem já tinha ficha (retroativo, uma vez). */
export function prepararEconomia(): { ligou: boolean; creditados: number } {
  const ligou = ligarEconomia();
  let creditados = 0;
  for (const [u] of FICHAS.todos()) if (creditarPersonagem(u)) creditados++;
  return { ligou, creditados };
}

/** Ficha apagada: carteira e conta voltam para a reserva (nada some); o próximo personagem recebe de novo. */
export function devolverAoMiBank(usuario: string): number {
  return transacao(() => {
    let total = 0;
    for (const c of [`carteira:${usuario}`, `banco:${usuario}`, `investimento:${usuario}`] as const) {
      const v = saldoDe(c);
      if (v > 0) {
        mover(c, "mibank", v, "devolucao", "Ficha apagada: o dinheiro volta para a reserva");
        total += v;
      }
    }
    if (CONTAS.pegar(usuario)) CONTAS.gravar(usuario, { ...contaDe(usuario), recebeuInicial: false, versaoInicial: undefined });
    // A carteira de investimentos (poupança, CDBs, ações, MiCoin) zera junto: o custo já voltou à reserva acima.
    colecao("emprestimos").apagar(usuario); // a dívida some com o personagem (o dinheiro já está na reserva)
    if (INVESTIMENTOS.pegar(usuario)) INVESTIMENTOS.gravar(usuario, { ...investimentoDe(usuario), principal: 0, ...{ poupanca: 0, cdbs: [], acoes: {}, micoin: { qtd: 0, custo: 0 } } });
    return total;
  });
}

// ---------------- Chaves ----------------

export const CHAVE = { min: 3, max: 20 } as const;
const normalChave = (t: string) => t.trim().toLowerCase();

export function validarChave(texto: string, usuario: string): { ok: true; chave: string } | { ok: false; erro: string } {
  const chave = normalChave(texto);
  if (chave.length < CHAVE.min || chave.length > CHAVE.max) return { ok: false, erro: `A chave tem de ${CHAVE.min} a ${CHAVE.max} caracteres.` };
  if (!/^[a-z0-9._]+$/.test(chave)) return { ok: false, erro: "Use só letras sem acento, números, ponto e _." };
  if (chave === "mibank") return { ok: false, erro: "Essa chave é do banco." };
  const dono = donoDaChave(chave);
  if (dono && dono !== usuario) return { ok: false, erro: "Essa chave já é de outra pessoa." };
  return { ok: true, chave };
}

export const donoDaChave = (texto: string): string | null =>
  CONTAS.todos().find(([, c]) => c.chave === normalChave(texto))?.[0] ?? null;

/** Escolhe a chave (uma vez só: não troca nunca, regra do dono). */
export function escolherChave(usuario: string, texto: string): { ok: true; chave: string } | { ok: false; erro: string } {
  return transacao(() => {
    if (contaDe(usuario).chave) return { ok: false as const, erro: "Sua chave já foi escolhida e não troca." };
    const v = validarChave(texto, usuario);
    if (v.ok) CONTAS.gravar(usuario, { ...contaDe(usuario), chave: v.chave });
    return v;
  });
}

export const chaveDe = (usuario: string) => contaDe(usuario).chave;
export const saldoDaConta = (usuario: string) => (ehContaAdmin(usuario) ? SALDO_DE_ADMIN : contaDe(usuario).saldo);

// ---------------- Extrato e auditoria ----------------

/** Lançamentos de uma conta, do mais novo ao mais velho. shortcut: o SQL percorre o livro-razão inteiro (sem índice); criar índice por conta se passar de ~200 mil lançamentos. */
export function extratoDe(c: Conta): (Lancamento & { id: string })[] {
  // Filtra no SQL: o livro-razão só cresce, e ler tudo a cada abertura do MiBank travaria o bot (o banco é síncrono).
  return banco()
    .prepare("SELECT id, dados FROM docs WHERE colecao = 'lancamentos' AND (json_extract(dados, '$.de') = ? OR json_extract(dados, '$.para') = ?) ORDER BY atualizado DESC, rowid DESC")
    .all(c, c)
    .map((l) => ({ ...(JSON.parse(String(l.dados)) as Lancamento), id: String(l.id) }));
}

/** Os lançamentos gravados a partir de `desde` (ms), sem ler o livro-razão inteiro. */
export function lancamentosDesde(desde: number): Lancamento[] {
  return banco()
    .prepare("SELECT dados FROM docs WHERE colecao = 'lancamentos' AND atualizado >= ?")
    .all(desde)
    .map((l) => JSON.parse(String(l.dados)) as Lancamento);
}

export interface Auditoria {
  emitido: number;
  carteiras: number;
  contas: number;
  reserva: number;
  caixas: number;
  investimentos: number;
  /** emitido − (carteiras + contas + reserva + caixas + investimentos). Tem que ser 0. */
  diferenca: number;
}

export function auditoria(): Auditoria {
  const carteiras = MOCHILAS.todos().reduce((s, [, m]) => s + (m.dinheiro ?? 0), 0);
  const contas = CONTAS.todos().reduce((s, [, c]) => s + c.saldo, 0);
  const reserva = saldoDe("mibank");
  const caixas = CAIXAS.todos().reduce((s, [, c]) => s + c.saldo, 0);
  const investimentos = INVESTIMENTOS.todos().reduce((s, [, c]) => s + c.saldo, 0);
  const emitido = ECONOMIA.pegar("estado")?.emitido ?? 0;
  return { emitido, carteiras, contas, reserva, caixas, investimentos, diferenca: emitido - (carteiras + contas + reserva + caixas + investimentos) };
}

/** Nome para mostrar uma conta (o personagem, ou o MiBank). */
export function nomeDaConta(c: Conta | null): string {
  if (!c) return "Emissão";
  if (c === "mibank") return "MiBank (reserva)";
  if (c.startsWith("empresa:")) return `caixa de ${empresaPorId(c.slice(8))?.nome ?? c.slice(8)}`;
  if (c.startsWith("investimento:")) return `${FICHAS.pegar(c.slice(13))?.nome ?? `<@${c.slice(13)}>`} (investimento)`;
  const [tipo, u] = c.split(":") as ["carteira" | "banco", string];
  return `${FICHAS.pegar(u)?.nome ?? `<@${u}>`} (${tipo === "carteira" ? "em mãos" : "conta"})`;
}
