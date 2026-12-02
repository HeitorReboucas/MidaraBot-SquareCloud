// EMPREGOS (economia, etapa 2; decidido com o dono em 25/11/2026):
//
//   - Empresas públicas e comércios (src/data/empresas.ts), cada uma com CAIXA no livro-razão
//     (`empresa:<id>`, src/sistemas/economia.ts). Ao abrir, o caixa recebe da RESERVA do MiBank
//     3 turnos de até 3 vagas de cada cargo (nada nasce: é uma transferência).
//   - Um emprego por personagem. Contratar exige: vaga livre no cargo inicial, REQUISITOS
//     OBRIGATÓRIOS (atributo-chave e nível), orçamento (caixa ≥ 1 turno do cargo) e um CELULAR na
//     mochila (as vagas estão no app MiJobs).
//   - TURNO = bater ponto + RP no canal da empresa: ao encerrar (ou sozinho depois de 3 h), com pelo
//     menos 300 caracteres úteis de RP (as mesmas regras do XP: sem OFF, tempo de escrita), paga o
//     salário do cargo, da conta do caixa para a conta do jogador. 1 turno válido por dia (Brasília);
//     turno sem o mínimo não vale e não gasta o dia.
//   - Caixa sem dinheiro: o salário fica PENDENTE e é pago quando entrar dinheiro no caixa.
//   - PROMOÇÃO automática: ao juntar os turnos e cumprir os requisitos do próximo cargo, com vaga.
//   - XP PROFISSIONAL: trilha separada (10 por turno válido), a carreira do personagem.
//   - 14 dias sem turno válido: desligado (aviso por DM no 12º). A vaga volta a abrir.
//   - Dia 1 de cada mês: o MiBank repassa a cada empresa o que ela pagou de salário no mês
//     anterior (limitado ao que a reserva tem). Empresa sem trabalhador não recebe.

import { randomUUID } from "node:crypto";
import type { Client } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { lerEstado } from "../data/estado.ts";
import { EMPRESAS, empresaPorId, indiceDoCeo, type Cargo, type Empresa } from "../data/empresas.ts";
import { textoDaExigencia } from "../data/estudos.ts";
import { itemPorId } from "../data/itens.ts";
import { ATRIBUTOS, type ChaveAtributo } from "../data/racas.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { SemSaldo, mover, saldoDe } from "./economia.ts";
import { fatorDoImpulso } from "./impulsos.ts";
import { FICHAS } from "./ficha/dados.ts";
import { RESULTADOS, abandonadas, type Nivel } from "./minigames/motor.ts";
import { publicarNoticia } from "./celular/dados.ts";
import { reporPorTurno, reposicaoDiaria } from "./lojas.ts";
import { renderInvestimentos } from "./investimentos.ts";
import { cobrar, rotinaDosEmprestimos } from "./emprestimos.ts";
import { cobrarManutencoes } from "./viagem.ts";
import { mochilaDe } from "./mochila.ts";
import { ESFORCO, gastarAgora, impedimento } from "./necessidades.ts";
import { nivelDe, progressoDe } from "./progresso.ts";
import { cumpreExigencia, estudando, matriculaAtiva } from "./estudos-dados.ts";
import { atributoDe } from "./acessorios-dados.ts";
import { registrarAcao } from "./missoes.ts";
import { ehContaAdmin } from "./conta-admin.ts";
import { TETOS_DE_DESTINO_E_DOTES, efeitoDeDestinoEDotes } from "./tracos.ts";
import { podeUsarNaSemana, quebrarRegra, temEspecial, usarHoje, usarNaSemana } from "./especiais.ts";
import { marcarDiaDaSequencia } from "./destino.ts";

export interface Emprego {
  empresa: string;
  /** Índice em cargosDe(empresa): 0 é o inicial, o último é o CEO. */
  cargo: number;
  desde: number;
  /** Turnos válidos nesta empresa (contam para a promoção). */
  turnos: number;
  /** Último turno válido (ms) e o dia dele em Brasília ("AAAA-MM-DD"). */
  ultimoTurno?: number;
  diaDoTurno?: string;
  /**
   * Turno aberto (bateu o ponto): quando abriu, quantos caracteres de RP já escreveu no canal e como
   * foi no minigame do ponto (mexe no salário; abre como "mal" até o jogo terminar). `extra`: o turno a mais do dia da
   * Anomalia do Mundo (paga 50%).
   */
  turno?: { inicio: number; caracteres: number; nivel?: Nivel; extra?: boolean };
  /** Já foi avisado de que vai ser desligado por inatividade. */
  avisado?: boolean;
}

export const EMPREGOS = colecao<Emprego>("empregos");
/**
 * Segundo emprego, de MEIO PERÍODO (pedido do dono, 25/11/2026: no máximo dois empregos). Em outra empresa, depois do
 * principal: paga metade do salário, o turno pede 150 caracteres de RP e não passa do 2º cargo. Um turno aberto por vez.
 */
export const MEIO_PERIODO = colecao<Emprego>("empregos-meio");
export type Vaga = "principal" | "meio";
export const tabelaDa = (v: Vaga) => (v === "meio" ? MEIO_PERIODO : EMPREGOS);
export const MINIMO_MEIO_PERIODO = 150;
export const CARGO_MAXIMO_MEIO = 1;
export const FATOR_MEIO_PERIODO = 0.5;
/** Caracteres que fazem o turno valer (Aprendizado Acelerado: 250, meio período 125). Sem `u`, o padrão. */
export const minimoDoTurno = (v: Vaga, u?: string) =>
  u && temEspecial(u, "caracteres_250") ? (v === "meio" ? MINIMO_MEIO_COM_250 : MINIMO_COM_250) : v === "meio" ? MINIMO_MEIO_PERIODO : MINIMO_DO_TURNO;
/** XP profissional (a carreira), por pessoa: continua mesmo trocando de emprego. */
export const CARREIRAS = colecao<{ xp: number }>("carreiras");
/** Salários devidos por caixa vazio (id = uuid). */
export const PENDENTES = colecao<{ usuario: string; empresa: string; valor: number; em: number }>("salarios-pendentes");
/** Mudanças da equipe nos cargos (id = empresa). */
export const CONFIG = colecao<{ cargos: Partial<Cargo>[] }>("empresas-config");
const ABERTAS = colecao<{ em: number }>("empresas-abertas");
/** O que cada empresa pagou de salário no mês (id = "<empresa>:AAAA-MM"). */
const FOLHA = colecao<{ pago: number }>("folha");
const REPASSES = colecao<{ em: number }>("repasses");
/** Última entrevista de cada pessoa em cada empresa (id = "<usuario>:<empresa>", dia em Brasília; `n` = tentativas no dia). */
export const ENTREVISTAS = colecao<{ dia: string; n?: number }>("entrevistas");

export const MINIMO_DO_TURNO = 300;
/** Aprendizado Acelerado (Dote): o turno vale com 250 caracteres, o meio período com 125. */
export const MINIMO_COM_250 = 250;
export const MINIMO_MEIO_COM_250 = 125;
export const TURNO_MAXIMO_MS = 3 * 60 * 60 * 1000;
export const XP_PROFISSIONAL_POR_TURNO = 10;
export const DIAS_PARA_AVISO = 12;
export const DIAS_PARA_DESLIGAR = 14;
/** CEO sem turno há 7 dias volta ao cargo de baixo e libera a vaga (decisão do dono). */
export const DIAS_CEO_INATIVO = 7;
export const TURNOS_NO_CAIXA_INICIAL = 3;
const DIA = 24 * 60 * 60 * 1000;

const mesDe = (dia: string) => dia.slice(0, 7);
const mesAnterior = (ano: number, mes: number) => (mes === 1 ? `${ano - 1}-12` : `${ano}-${String(mes - 1).padStart(2, "0")}`);

// ---------------- Cargos, vagas e requisitos ----------------

/** Os cargos da empresa com as mudanças da equipe por cima do padrão. */
export function cargosDe(e: Empresa): Cargo[] {
  const muda = CONFIG.pegar(e.id)?.cargos ?? [];
  return e.cargos.map((c, n) => ({ ...c, ...muda[n] }));
}
export const ehCeo = (emp: Emprego | null | undefined) => {
  const e = emp && empresaPorId(emp.empresa);
  return !!e && emp!.cargo === indiceDoCeo(e);
};

/**
 * Uma vez (cargos variáveis, 25/11/2026): antes eram 3 cargos e o 2 era o "chefe". Quem era chefe vai para
 * o último cargo antes do CEO, e a mudança da equipe nesse cargo vai junto.
 */
const MIGRACOES = colecao<{ em: number }>("migracoes");
export function migrarCargosAntigos(agora = Date.now()): number {
  if (MIGRACOES.pegar("cargos-variaveis")) return 0;
  let n = 0;
  transacao(() => {
    for (const [u, emp] of EMPREGOS.todos()) {
      const e = empresaPorId(emp.empresa);
      if (e && emp.cargo === 2 && indiceDoCeo(e) - 1 !== 2) { EMPREGOS.gravar(u, { ...emp, cargo: indiceDoCeo(e) - 1 }); n++; }
    }
    for (const [id, cfg] of CONFIG.todos()) {
      const e = empresaPorId(id);
      if (!e || indiceDoCeo(e) - 1 === 2 || !cfg.cargos[2]) continue;
      const cargos = [...cfg.cargos];
      cargos[indiceDoCeo(e) - 1] = cargos[2]!;
      cargos[2] = {};
      CONFIG.gravar(id, { cargos });
    }
    MIGRACOES.gravar("cargos-variaveis", { em: agora });
  });
  return n;
}

export const empregoDe = (u: string, v: Vaga = "principal") => tabelaDa(v).pegar(u);
/** Quem trabalha na empresa (principal e meio período): [usuário, emprego, vaga]. */
export const empregados = (empresa: string, cargo?: number): [string, Emprego, Vaga][] =>
  [...EMPREGOS.todos().map(([u, e]) => [u, e, "principal"] as [string, Emprego, Vaga]), ...MEIO_PERIODO.todos().map(([u, e]) => [u, e, "meio"] as [string, Emprego, Vaga])]
    .filter(([, e]) => e.empresa === empresa && (cargo === undefined || e.cargo === cargo));
/** O emprego da pessoa nesta empresa (qualquer das duas vagas). */
export function empregoNa(u: string, empresa: string): { emp: Emprego; vaga: Vaga } | null {
  for (const v of ["principal", "meio"] as const) { const emp = empregoDe(u, v); if (emp?.empresa === empresa) return { emp, vaga: v }; }
  return null;
}
/** Trabalha nesta empresa (qualquer vaga)? */
export const trabalhaEm = (u: string, empresa: string) => !!empregoNa(u, empresa);
/** Qual das duas vagas está com o turno aberto. */
export const turnoAberto = (u: string): Vaga | null => (empregoDe(u)?.turno ? "principal" : empregoDe(u, "meio")?.turno ? "meio" : null);
/** Vagas abertas no cargo (a conta de admin não ocupa vaga de ninguém). */
export const vagasLivres = (e: Empresa, cargo: number) => Math.max(0, cargosDe(e)[cargo]!.vagas - empregados(e.id, cargo).filter(([u]) => !ehContaAdmin(u)).length);

/** Tem um celular (qualquer tier) na mochila: o MiJobs é um app. */
export const temCelular = (u: string) => ehContaAdmin(u) || mochilaDe(u).itens.some((x) => !!itemPorId(x.id)?.tier);

export interface Requisito { texto: string; ok: boolean }

// ---------------- Destino e Dotes nos requisitos (src/sistemas/especiais.ts) ----------------

/**
 * O nível que o cargo pede PARA ESSA PESSOA: Livre das Amarras ignora (0); Destinado à Grandeza tira 2; o Desafiante do Destino
 * deixa se CANDIDATAR (cargo inicial) com até 3 abaixo. Entre os dois últimos, vale o melhor (não somam).
 */
export function nivelPedido(u: string, reqNivel: number, candidatura = false): number {
  if (temEspecial(u, "sem_nivel")) return 0;
  const menos = Math.max(temEspecial(u, "nivel_do_cargo") ? 2 : 0, candidatura && temEspecial(u, "nivel_do_cargo_3") ? 3 : 0);
  return Math.max(1, reqNivel - menos);
}
/** Turnos que a promoção pede (Destinado à Grandeza: 25% menos, para cima). */
export const turnosPedidos = (u: string, reqTurnos: number) => (temEspecial(u, "promocao_rapida") ? Math.ceil(reqTurnos * 0.75) : reqTurnos);
/** O atributo nos REQUISITOS (não no minigame): o Intelectual conta +1 no Mental. */
export const atributoNoRequisito = (u: string, atributo: ChaveAtributo) =>
  atributoDe(u, atributo) + (atributo === "mental" && temEspecial(u, "requisito_mental") ? 1 : 0);

/** Os requisitos do cargo para essa pessoa, cada um cumprido ou não. `candidatura`: entrar pelo MiJobs (o cargo inicial). */
export function requisitos(u: string, e: Empresa, cargo: number, turnosNaEmpresa = 0, candidatura = false): Requisito[] {
  const c = cargosDe(e)[cargo]!;
  const f = FICHAS.pegar(u);
  const at = ATRIBUTOS.find((a) => a.chave === e.atributo)!;
  const nivel = nivelDe(progressoDe(u).xp).nivel;
  const pedeNivel = nivelPedido(u, c.reqNivel, candidatura);
  const pedeTurnos = turnosPedidos(u, c.reqTurnos ?? 0);
  const lista: Requisito[] = [
    { texto: `${at.emoji} ${at.nome} ${c.reqAtributo}`, ok: !!f && atributoNoRequisito(u, e.atributo) >= c.reqAtributo },
    pedeNivel ? { texto: `🌟 Nível ${pedeNivel}`, ok: nivel >= pedeNivel } : { texto: "🌟 Nível: livre (Livre das Amarras)", ok: true },
  ];
  if (pedeTurnos) lista.push({ texto: `⏳ Tempo de experiência: ${pedeTurnos} turnos`, ok: turnosNaEmpresa >= pedeTurnos });
  // Estudo (src/data/estudos.ts): o degrau do técnico ou a faculdade da área, com diploma.
  if (c.estudo) lista.push({ texto: textoDaExigencia(c.estudo), ok: cumpreExigencia(u, c.estudo) });
  return lista;
}

/**
 * Quanto falta para entrar no 1º cargo de `e` (pedido do dono, 01/12/2026: "um iniciante encontrar o trabalho mais próximo que ele
 * pode"): níveis e pontos do atributo que faltam, e se falta o estudo. `peso` ordena o MiJobs (1 ponto de atributo ≈ 3 níveis, que é
 * quando vem um ponto; estudo pesa mais, leva semanas). `texto` é a frase curta ("+2 níveis ・ Corpo +1").
 */
export function faltaParaEntrar(u: string, e: Empresa): { peso: number; texto: string } {
  const c = cargosDe(e)[0]!;
  const at = ATRIBUTOS.find((a) => a.chave === e.atributo)!;
  const niveis = Math.max(0, nivelPedido(u, c.reqNivel, true) - nivelDe(progressoDe(u).xp).nivel);
  const pontos = FICHAS.pegar(u) ? Math.max(0, c.reqAtributo - atributoNoRequisito(u, e.atributo)) : c.reqAtributo;
  const estudo = !!c.estudo && !cumpreExigencia(u, c.estudo);
  const partes = [niveis ? `+${niveis} ${niveis > 1 ? "níveis" : "nível"}` : null, pontos ? `${at.nome} +${pontos}` : null, estudo ? textoDaExigencia(c.estudo!) : null].filter(Boolean);
  return { peso: niveis + pontos * 3 + (estudo ? 30 : 0), texto: partes.join(" ・ ") };
}

export type Resultado = { ok: true } | { ok: false; erro: string };

/** Pode se candidatar ao cargo inicial dessa empresa (no emprego principal ou no de meio período)? */
export function podeContratar(u: string, e: Empresa, vaga: Vaga = "principal"): Resultado {
  if (!FICHAS.pegar(u)) return { ok: false, erro: "Você ainda não tem ficha aprovada." };
  // Estudante é a profissão PRINCIPAL (pedido do dono, 26/11/2026): quem estuda só trabalha de meio período.
  if (vaga === "principal" && estudando(u)) return { ok: false, erro: "Você está estudando: estudante só tem o emprego de meio período." };
  if (vaga === "principal" && empregoDe(u)) return { ok: false, erro: "Você já tem um emprego. Dá para ter um segundo, de meio período." };
  if (vaga === "meio" && !empregoDe(u) && !estudando(u)) return { ok: false, erro: "O meio período é o segundo emprego: arrume o principal antes (ou estude: estudante trabalha de meio período)." };
  if (vaga === "meio" && empregoDe(u, "meio")) return { ok: false, erro: "Você já tem um emprego de meio período (o máximo são dois)." };
  if (vaga === "meio" && empregoDe(u)?.empresa === e.id) return { ok: false, erro: "O meio período é em OUTRA empresa." };
  if (!temCelular(u)) return { ok: false, erro: "O MiJobs é um app: precisa de um celular na mochila." };
  if (ehContaAdmin(u)) return { ok: true }; // conta de admin: sem requisito, sem vaga e sem orçamento
  if (!vagasLivres(e, 0)) return { ok: false, erro: "Não tem vaga aberta agora." };
  const falta = requisitos(u, e, 0, 0, true).filter((r) => !r.ok);
  if (falta.length) return { ok: false, erro: `Falta: ${falta.map((r) => r.texto).join(", ")}.` };
  if (saldoDe(`empresa:${e.id}`) < cargosDe(e)[0].salario) return { ok: false, erro: "A empresa está sem orçamento para contratar agora." };
  return { ok: true };
}

/** Contrata (o jogador, conferindo tudo; ou a equipe, com `forcar`, no cargo que quiser). */
export function contratar(u: string, empresa: string, { cargo = 0, forcar = false, vaga = "principal" }: { cargo?: number; forcar?: boolean; vaga?: Vaga } = {}): Resultado {
  const e = empresaPorId(empresa);
  if (!e) return { ok: false, erro: "Empresa desconhecida." };
  return transacao(() => {
    if (!forcar) {
      const pode = podeContratar(u, e, vaga);
      if (!pode.ok) return pode;
    } else if (!FICHAS.pegar(u)) return { ok: false as const, erro: "Essa pessoa não tem ficha aprovada." };
    if (!Number.isInteger(cargo) || cargo < 0 || cargo >= e.cargos.length) return { ok: false as const, erro: `A ${e.nome} tem ${e.cargos.length} cargos.` };
    if (vaga === "meio" && cargo > CARGO_MAXIMO_MEIO) return { ok: false as const, erro: "Meio período vai até o 2º cargo." };
    tabelaDa(vaga).gravar(u, { empresa, cargo, desde: Date.now(), turnos: 0 });
    return { ok: true as const };
  });
}

/**
 * Troca o emprego de vaga, com tudo o que tem (cargo, turnos, turno aberto): o principal vira meio período quando a pessoa
 * se matricula (estudante é a profissão principal) e o meio período vira o principal quando ela deixa de estudar.
 * Só muda se a vaga de destino estiver livre. Devolve se mudou.
 */
export function trocarDeVaga(u: string, de: Vaga, para: Vaga): boolean {
  const emp = empregoDe(u, de);
  if (!emp || de === para || empregoDe(u, para)) return false;
  transacao(() => {
    tabelaDa(para).gravar(u, emp);
    tabelaDa(de).apagar(u);
  });
  return true;
}

/** Sai do emprego (pedido, inatividade ou equipe). Salários pendentes continuam devidos. */
export function desligar(u: string, vaga: Vaga = "principal"): Emprego | null {
  const e = empregoDe(u, vaga);
  if (e) tabelaDa(vaga).apagar(u);
  return e;
}

/**
 * Saiu de um emprego (pediu demissão, demitido pelo CEO, inatividade ou equipe): do principal, o meio período vira o principal
 * com tudo o que tinha (cargo, tempo de experiência). Quem estuda continua só com o meio período (estudante é a profissão
 * principal). `promovido` = o meio período virou principal.
 */
export function sairDoEmprego(u: string, vaga: Vaga = "principal"): { antes: Emprego | null; promovido: boolean } {
  return transacao(() => {
    const antes = desligar(u, vaga);
    const promovido = !!antes && vaga === "principal" && !estudando(u) && trocarDeVaga(u, "meio", "principal");
    return { antes, promovido };
  });
}

// ---------------- Turno ----------------

/** O ponto batido: `achado` = os M¥ que o Abençoado pela Fortuna achou (da reserva); `extra` = o turno a mais da Anomalia. */
export type Ponto = { ok: true; achado?: number; extra?: boolean } | { ok: false; erro: string };

/** Abençoado pela Fortuna: 1 vez por dia, ao bater ponto, 20% de chance de achar M¥ 50 a 200 da reserva (sem reserva, nada). */
export const CHANCE_DO_ACHADO = 0.2;
export const ACHADO = { min: 50, max: 200 } as const;
function tentarAchado(u: string, agora: number, sorte: () => number): number {
  try {
    if (!temEspecial(u, "achado", agora) || !usarHoje(u, "achado", agora)) return 0;
    if (sorte() >= CHANCE_DO_ACHADO) return 0;
    const valor = ACHADO.min + Math.floor(sorte() * (ACHADO.max - ACHADO.min + 1));
    if (saldoDe("mibank") < valor) return 0;
    mover("mibank", `carteira:${u}`, valor, "missao", "Achado no caminho do trabalho (Abençoado pela Fortuna)");
    return valor;
  } catch (e) {
    console.error("Achado:", e);
    return 0;
  }
}

export function baterPonto(u: string, agora = Date.now(), vaga: Vaga = "principal", sorte: () => number = Math.random): Ponto {
  return transacao(() => {
    const emp = empregoDe(u, vaga);
    if (!emp) return { ok: false as const, erro: "Você não tem emprego." };
    const impede = impedimento(u, "trabalhar", agora);
    if (impede) return { ok: false as const, erro: impede };
    if (emp.turno) return { ok: false as const, erro: "Seu turno já está aberto." };
    if (turnoAberto(u)) return { ok: false as const, erro: "Feche o turno do outro emprego antes." };
    if (matriculaAtiva(u)?.aula) return { ok: false as const, erro: "Você está em aula: encerre a aula antes de bater o ponto." };
    // A Anomalia do Mundo: 1 vez por semana, um turno a mais no dia, pagando 50% (a semana só se gasta se o turno valer).
    let extra = false;
    if (emp.diaDoTurno === hojeEmBrasilia(new Date(agora)).chave && !ehContaAdmin(u)) {
      if (!(temEspecial(u, "quebra_regra", agora) && podeUsarNaSemana(u, "quebra_regra", agora))) return { ok: false as const, erro: "Você já fez o turno de hoje. Volte amanhã!" };
      extra = true;
    }
    tabelaDa(vaga).gravar(u, { ...emp, turno: { inicio: agora, caracteres: 0, nivel: "mal", ...(extra ? { extra } : {}) } });
    const achado = tentarAchado(u, agora, sorte);
    return { ok: true as const, ...(achado ? { achado } : {}), ...(extra ? { extra } : {}) };
  });
}

/** O resultado do minigame do ponto entra no turno aberto. Devolve false se o turno já fechou. */
export function resultadoDoPonto(u: string, nivel: Nivel): boolean {
  const v = turnoAberto(u);
  const emp = v && empregoDe(u, v);
  if (!v || !emp?.turno) return false;
  tabelaDa(v).gravar(u, { ...emp, turno: { ...emp.turno, nivel } });
  return true;
}

// ---------------- Entrevista (o minigame da empresa; 1 tentativa por empresa por dia) ----------------

/** Tentativas de entrevista por empresa por dia (Abençoado pelo Destino: 2). */
export const tentativasPorDia = (u: string) => (temEspecial(u, "duas_tentativas") ? 2 : 1);
/** Já gastou as tentativas de hoje nesta empresa? */
export const entrevistouHoje = (u: string, empresa: string, agora = Date.now()) => {
  if (ehContaAdmin(u)) return false;
  const r = ENTREVISTAS.pegar(`${u}:${empresa}`);
  return r?.dia === hojeEmBrasilia(new Date(agora)).chave && (r.n ?? 1) >= tentativasPorDia(u);
};
export const marcarEntrevista = (u: string, empresa: string, agora = Date.now()) => {
  const dia = hojeEmBrasilia(new Date(agora)).chave;
  const r = ENTREVISTAS.pegar(`${u}:${empresa}`);
  ENTREVISTAS.gravar(`${u}:${empresa}`, { dia, n: r?.dia === dia ? (r.n ?? 1) + 1 : 1 });
};
/** Ainda dá para tentar de novo hoje pelo Destino (Alma Indomável ou a Anomalia do Mundo)? Não gasta nada: é para a tela. */
export const podeTentarDeNovo = (u: string, agora = Date.now()) =>
  (temEspecial(u, "entrevista_de_novo", agora) && podeUsarNaSemana(u, "entrevista_de_novo", agora)) ||
  (temEspecial(u, "quebra_regra", agora) && podeUsarNaSemana(u, "quebra_regra", agora));
/**
 * A regra do dia já barrou a entrevista: a Alma Indomável (entrevista recusada, de novo no mesmo dia) ou, senão, a Anomalia do
 * Mundo liberam mais uma, 1 vez por semana cada. Gasta a semana e devolve true se liberou.
 */
export function liberarOutraEntrevista(u: string, agora = Date.now()): boolean {
  if (temEspecial(u, "entrevista_de_novo", agora) && usarNaSemana(u, "entrevista_de_novo", agora)) return true;
  return quebrarRegra(u, agora);
}
/** Passou na entrevista? Bom ou mais; com a Alma de um Rei, Raspando já passa. */
export const passaNaEntrevista = (u: string, nivel: Nivel) =>
  nivel === "excelente" || nivel === "bom" || (nivel === "raspando" && temEspecial(u, "entrevista_raspando"));

/** RP no canal (chamado a cada mensagem de RP): soma no turno aberto, se for no canal da empresa. */
export function contarNoTurno(u: string, canal: string, caracteres: number): void {
  const v = turnoAberto(u);
  const emp = v && empregoDe(u, v);
  if (!v || !emp?.turno || caracteres < 1) return;
  const e = empresaPorId(emp.empresa);
  if (!e || lerEstado().canais[e.canal] !== canal) return;
  tabelaDa(v).gravar(u, { ...emp, turno: { ...emp.turno, caracteres: emp.turno.caracteres + caracteres } });
}

/** Da reserva para a conta, se ela tiver (extra nunca cria dinheiro: sem reserva, não acontece). Devolve o que pagou. */
function daReserva(u: string, valor: number, descricao: string): number {
  if (valor < 1 || saldoDe("mibank") < valor) return 0;
  mover("mibank", `banco:${u}`, valor, "salario", descricao);
  return valor;
}

/**
 * Paga um salário: do caixa para a conta; sem caixa, fica pendente. O `extra` do Destino e Dotes sai da RESERVA (não é a
 * empresa que paga o dom de alguém), e o Bilhete 2× dobra os dois. Devolve se o caixa pagou agora e o extra que caiu.
 */
function pagarSalario(u: string, empresa: string, valor: number, agora: number, extra = 0): { pago: boolean; extra: number } {
  let pago = true;
  try {
    mover(`empresa:${empresa}`, `banco:${u}`, valor, "salario", `Salário: ${empresaPorId(empresa)?.nome ?? empresa}`);
    somarFolha(empresa, valor, agora);
  } catch (e) {
    if (!(e instanceof SemSaldo)) throw e;
    PENDENTES.gravar(randomUUID(), { usuario: u, empresa, valor, em: agora });
    pago = false;
  }
  const caiu = daReserva(u, extra, "Destino e Dotes: bônus de salário");
  if (fatorDoImpulso(u, "ienes") > 1) daReserva(u, (pago ? valor : 0) + caiu, "Bônus 2× Mi-Yens (bilhete do /premium)");
  if (pago) cobrar(u, agora); // com parcela vencida, o salário vai direto para a dívida
  return { pago, extra: caiu };
}

// ---------------- Destino e Dotes no salário ----------------

const horaEmBrasilia = (ms: number) => new Date(ms - 3 * 60 * 60 * 1000).getUTCHours();
/** Facilidade de Adaptação: os primeiros 7 dias num emprego novo. */
export const DIAS_DE_EMPREGO_NOVO = 7;

/**
 * O % a mais de salário que o Destino e os Dotes dão NESTE turno: o `salario` do efeito (Coroa, Destinado à Grandeza,
 * sequência...) mais os condicionais (CEO, topo da empresa, horário, emprego novo), com o teto do Destino + Dotes.
 */
export function bonusDeSalario(u: string, emp: Emprego, e: Empresa, inicio: number, vaga: Vaga = "principal"): number {
  try {
    let pct = efeitoDeDestinoEDotes(u, inicio).salario ?? 0;
    const total = cargosDe(e).length;
    if (vaga === "principal" && emp.cargo === indiceDoCeo(e) && temEspecial(u, "ceo_salario", inicio)) pct += 10;
    if (emp.cargo >= total - 2 && temEspecial(u, "salario_topo", inicio)) pct += 8;
    const h = horaEmBrasilia(inicio);
    // As janelas do Madrugador e do Noturno são as mesmas do XP de RP (dotes.ts): 5h às 11h e 20h às 4h.
    if (h >= 5 && h < 11 && temEspecial(u, "horario_manha", inicio)) pct += 4;
    if ((h >= 20 || h < 5) && temEspecial(u, "horario_noite", inicio)) pct += 4;
    if (inicio - emp.desde < DIAS_DE_EMPREGO_NOVO * DIA && temEspecial(u, "emprego_novo", inicio)) pct += 5;
    return Math.min(pct, TETOS_DE_DESTINO_E_DOTES.salario);
  } catch (x) {
    console.error("Bônus de salário:", x);
    return 0;
  }
}

/** O bônus do placar do ponto: Predestinado à Vitória (Excelente +40%, Bom +15%) e Espírito Competitivo (Excelente +5%). */
export function bonusDoPlacar(u: string, nivel: Nivel | null | undefined): number {
  if (!nivel) return 0;
  let b = RESULTADOS[nivel].bonus;
  if (temEspecial(u, "placar_melhor")) b = nivel === "excelente" ? 0.4 : nivel === "bom" ? 0.15 : b;
  if (nivel === "excelente" && temEspecial(u, "excelente_5")) b += 0.05;
  return b;
}

/** XP profissional de um turno: o % do Destino e Dotes e o Prodígio (×1,5). */
export function xpProfissionalDoTurno(u: string): number {
  const pct = efeitoDeDestinoEDotes(u).xpProfissional ?? 0;
  return Math.round(XP_PROFISSIONAL_POR_TURNO * (1 + pct / 100) * (temEspecial(u, "xp_profissional_1_5") ? 1.5 : 1));
}

function somarFolha(empresa: string, valor: number, agora: number): void {
  const id = `${empresa}:${mesDe(hojeEmBrasilia(new Date(agora)).chave)}`;
  FOLHA.gravar(id, { pago: (FOLHA.pegar(id)?.pago ?? 0) + valor });
}

/** Sobe de cargo se der: turnos, requisitos do próximo cargo e vaga. Devolve o cargo novo ou null. */
function tentarPromover(u: string, emp: Emprego, vaga: Vaga = "principal"): Emprego | null {
  if (ehContaAdmin(u)) return null; // conta de admin não sobe sozinha: não toma o cargo (nem o CEO) de ninguém
  const e = empresaPorId(emp.empresa);
  if (!e || emp.cargo >= (vaga === "meio" ? CARGO_MAXIMO_MEIO : indiceDoCeo(e))) return null;
  const proximo = emp.cargo + 1;
  if (!vagasLivres(e, proximo)) return null;
  if (!requisitos(u, e, proximo, emp.turnos).every((r) => r.ok)) return null;
  return { ...emp, cargo: proximo };
}

export type FimDoTurno =
  | { ok: true; valido: false; caracteres: number }
  | {
    ok: true; valido: true; salario: number; base: number; nivel: Nivel | null; pago: boolean; promovidoPara?: string;
    /** O bônus do placar (fração; pode ser negativo) e os M¥ que o Destino e Dotes deram a mais (da reserva). */
    placar: number; destino: number; extra?: boolean;
  }
  | { ok: false; erro: string };

/** Fecha o turno aberto: com o mínimo de RP, paga e conta; sem, não vale (e não gasta o dia). */
export function encerrarTurno(u: string, agora = Date.now(), vaga: Vaga = turnoAberto(u) ?? "principal"): FimDoTurno {
  return transacao(() => {
    const emp = empregoDe(u, vaga);
    if (!emp?.turno) return { ok: false as const, erro: "Você não está em turno." };
    const { turno, ...sem } = emp;
    // O turno a mais da Anomalia gasta a semana só agora (se ela já foi usada noutra regra, este turno não vale).
    if (turno.caracteres < minimoDoTurno(vaga, u) || (turno.extra && !quebrarRegra(u, agora))) {
      tabelaDa(vaga).gravar(u, sem);
      return { ok: true as const, valido: false as const, caracteres: turno.caracteres };
    }
    const e = empresaPorId(emp.empresa)!;
    const base = Math.round(cargosDe(e)[emp.cargo]!.salario * (vaga === "meio" ? FATOR_MEIO_PERIODO : 1) * (turno.extra ? 0.5 : 1));
    // Bônus (ou desconto) do minigame do ponto: o bônus sai do caixa; o desconto fica nele.
    const placar = bonusDoPlacar(u, turno.nivel);
    const salario = Math.round(base * (1 + placar));
    // Destino e Dotes multiplicam por cima (o extra sai da reserva).
    const extra = Math.max(0, Math.round(salario * bonusDeSalario(u, emp, e, turno.inicio, vaga) / 100));
    const pagou = pagarSalario(u, e.id, salario, agora, extra);
    CARREIRAS.gravar(u, { xp: (CARREIRAS.pegar(u)?.xp ?? 0) + xpProfissionalDoTurno(u) });
    reporPorTurno(e.id); // loja: o turno repõe o estoque (pago pelo caixa ao fornecedor)
    // Trabalhar cansa (pedido do dono, 26/11/2026): fome, sede, energia e higiene.
    gastarAgora(u, vaga === "meio" ? ESFORCO.meioPeriodo : ESFORCO.turno, agora);
    let novo: Emprego = { ...sem, turnos: emp.turnos + 1, ultimoTurno: agora, diaDoTurno: hojeEmBrasilia(new Date(agora)).chave, avisado: false };
    const promovido = tentarPromover(u, novo, vaga);
    if (promovido) {
      novo = promovido;
      // MiNews automática (decisão do dono): a cidade fica sabendo das promoções.
      publicarNoticia({ titulo: "🎉 Promoção na cidade", texto: `**${FICHAS.pegar(u)?.nome ?? "Alguém"}** agora é **${cargosDe(e)[promovido.cargo].nome}** na ${e.nome}. Parabéns!`, tipo: "auto" }, agora);
    }
    tabelaDa(vaga).gravar(u, novo);
    registrarAcao(u, "turno", 1, agora);
    if (turno.nivel === "bom" || turno.nivel === "excelente") registrarAcao(u, "turno_bom", 1, agora);
    // Persistência Extraordinária: o dia conta na sequência (nunca quebra o turno).
    try { marcarDiaDaSequencia(u, agora); } catch (x) { console.error("Sequência:", x); }
    return {
      ok: true as const, valido: true as const, salario: salario + pagou.extra, base, nivel: turno.nivel ?? null, pago: pagou.pago, placar, destino: pagou.extra,
      ...(turno.extra ? { extra: true } : {}), ...(promovido ? { promovidoPara: cargosDe(e)[promovido.cargo].nome } : {}),
    };
  });
}

// ---------------- Caixas: abrir, repasse e pendências ----------------

/** Caixa inicial de quem ainda não abriu: 3 turnos de até 3 vagas de cada cargo, da reserva (o que ela tiver). */
/** Folha de 3 turnos com até 3 pessoas por cargo (o caixa com que uma empresa abre). */
const caixaDeAbertura = (e: (typeof EMPRESAS)[number]) => TURNOS_NO_CAIXA_INICIAL * cargosDe(e).reduce((s, c) => s + Math.min(c.vagas, 3) * c.salario, 0);

/** Reajuste dos salários (×8, 25/11/2026), uma vez: o caixa de quem já abriu completa até a folha nova, da reserva. */
export function reajustarCaixas(agora = Date.now()): number {
  if (MIGRACOES.pegar("salarios-x8")) return 0;
  let total = 0;
  transacao(() => {
    for (const e of EMPRESAS) {
      if (!ABERTAS.pegar(e.id)) continue;
      const falta = Math.min(saldoDe("mibank"), caixaDeAbertura(e) - saldoDe(`empresa:${e.id}`));
      if (falta > 0) { mover("mibank", `empresa:${e.id}`, falta, "caixa", `Reajuste dos salários: ${e.nome}`); total += falta; }
    }
    MIGRACOES.gravar("salarios-x8", { em: agora });
  });
  return total;
}

export function abrirEmpresas(): number {
  let abertas = 0;
  for (const e of EMPRESAS) {
    if (ABERTAS.pegar(e.id)) continue;
    // Até 3 vagas por cargo: com 10-20 vagas, "todas" passaria da reserva inteira (200 mil) nas 16 empresas.
    const valor = Math.min(saldoDe("mibank"), caixaDeAbertura(e));
    transacao(() => {
      if (valor > 0) mover("mibank", `empresa:${e.id}`, valor, "caixa", `Caixa inicial: ${e.nome}`);
      ABERTAS.gravar(e.id, { em: Date.now() });
    });
    abertas++;
  }
  return abertas;
}

/** Paga os salários pendentes que os caixas já cobrem (do mais antigo). Devolve quantos pagou. */
export function pagarPendentes(agora = Date.now()): number {
  let pagos = 0;
  const lista = PENDENTES.todos().sort(([, a], [, b]) => a.em - b.em);
  for (const [id, p] of lista) {
    if (saldoDe(`empresa:${p.empresa}`) < p.valor) continue;
    transacao(() => {
      PENDENTES.apagar(id);
      mover(`empresa:${p.empresa}`, `banco:${p.usuario}`, p.valor, "salario", `Salário pendente: ${empresaPorId(p.empresa)?.nome ?? p.empresa}`);
      somarFolha(p.empresa, p.valor, agora);
    });
    pagos++;
  }
  return pagos;
}

/** Dia 1: repassa a cada empresa o que pagou no mês anterior (limitado à reserva). Uma vez por mês. */
export function repasseDoMes(agora = Date.now()): number {
  const hoje = hojeEmBrasilia(new Date(agora));
  if (hoje.dia !== 1) return 0;
  const mes = mesAnterior(hoje.ano, hoje.mes);
  if (REPASSES.pegar(mes)) return 0;
  let total = 0;
  transacao(() => {
    for (const e of EMPRESAS) {
      const pago = FOLHA.pegar(`${e.id}:${mes}`)?.pago ?? 0;
      const valor = Math.min(pago, saldoDe("mibank"));
      if (valor > 0) {
        mover("mibank", `empresa:${e.id}`, valor, "repasse", `Repasse de ${mes}: ${e.nome}`);
        total += valor;
      }
    }
    REPASSES.gravar(mes, { em: agora });
  });
  return total;
}

/** O que a empresa pagou de salário neste mês. */
export const pagoNoMes = (empresa: string, agora = Date.now()) => FOLHA.pegar(`${empresa}:${mesDe(hojeEmBrasilia(new Date(agora)).chave)}`)?.pago ?? 0;

// ---------------- Rotina (de 10 em 10 minutos) ----------------

/**
 * Fecha turnos abertos há 3 h, avisa e desliga por inatividade, faz o repasse do dia 1 e paga as
 * pendências que os caixas cobrem. `avisar`: manda a DM (o bot passa o client; os testes não).
 */
export async function rotinaDosEmpregos(agora = Date.now(), client?: Client): Promise<void> {
  for (const [u, emp, vaga] of [...EMPREGOS.todos().map(([u, e]) => [u, e, "principal"] as const), ...MEIO_PERIODO.todos().map(([u, e]) => [u, e, "meio"] as const)]) {
    if (emp.turno && agora - emp.turno.inicio >= TURNO_MAXIMO_MS) encerrarTurno(u, agora, vaga);
    const desde = emp.ultimoTurno ?? emp.desde;
    const dias = (agora - desde) / DIA;
    const e = empresaPorId(emp.empresa);
    if (vaga === "principal" && e && emp.cargo === indiceDoCeo(e) && dias >= DIAS_CEO_INATIVO && dias < DIAS_PARA_DESLIGAR) {
      // CEO parado: volta um cargo e a vaga de CEO abre para o próximo que cumprir os requisitos.
      EMPREGOS.gravar(u, { ...emp, cargo: emp.cargo - 1 });
      publicarNoticia({ titulo: "🪑 Cadeira de CEO vaga", texto: `A ${e.nome} está sem CEO: ${FICHAS.pegar(u)?.nome ?? "quem ocupava"} ficou ${DIAS_CEO_INATIVO} dias sem turno e voltou a ${cargosDe(e)[emp.cargo - 1]!.nome}.`, tipo: "auto" }, agora);
      continue;
    }
    if (dias >= DIAS_PARA_DESLIGAR) {
      const { promovido } = sairDoEmprego(u, vaga);
      await dm(client, u, `Você foi desligado(a) de **${e?.nome ?? emp.empresa}** por ${DIAS_PARA_DESLIGAR} dias sem turno. A vaga voltou a abrir; procure outra no MiJobs (/celular → 💼).${promovido ? " O seu meio período virou o emprego principal." : ""}`);
    } else if (dias >= DIAS_PARA_AVISO && !emp.avisado) {
      tabelaDa(vaga).gravar(u, { ...emp, avisado: true });
      await dm(client, u, `Faz ${DIAS_PARA_AVISO} dias sem turno em **${e?.nome ?? emp.empresa}**. Em ${DIAS_PARA_DESLIGAR - DIAS_PARA_AVISO} dias você é desligado(a): bata o ponto pelo /celular → 💼 MiJobs.`);
    }
  }
  abandonadas(agora); // minigame largado: o turno fica com o "mal" com que abriu
  reposicaoDiaria(agora);
  renderInvestimentos(agora); // investimentos do MiBank: 0,1% ao dia, pagos pela reserva
  rotinaDosEmprestimos(agora); // parcelas que venceram e juros de atraso
  cobrarManutencoes(agora); // aeronaves: manutenção da semana (sem saldo, fica parada)
  repasseDoMes(agora);
  pagarPendentes(agora);
}

async function dm(client: Client | undefined, u: string, frase: string): Promise<void> {
  if (!client) return;
  const { cartao, aviso } = await import("../ui/container.ts");
  const pessoa = await client.users.fetch(u).catch(() => null);
  await pessoa?.send(cartao("aviso", [aviso("aviso", frase)])).catch(() => {});
}
