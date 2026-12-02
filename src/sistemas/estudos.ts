// Regras dos ESTUDOS (sistema de estudante, 26/11/2026, decidido com o dono). Catálogo em src/data/estudos.ts, dados em
// estudos-dados.ts, telas (MiJobs → 🎓 Estudos) em estudos-telas.ts.
//
//   - MATRÍCULA: um curso por vez. Técnico Geral 1 → 2 → 3 (cada um pede o anterior) na Escola Técnica Hanazono;
//     faculdade (Exatas, Humanas, Saúde, Geral) na Universidade Seiran, pelo VESTIBULAR (minigame da área, Bom ou mais;
//     Excelente = bolsa de 50%; 1 tentativa por dia por área; a aprovação vale 7 dias). A mensalidade de cada período
//     sai da carteira ou da conta para o CAIXA da escola (nada nasce nem some).
//   - ESTUDANTE É A PROFISSÃO PRINCIPAL (pedido do dono): quem estuda só tem o emprego de meio período. Ao se matricular,
//     o emprego principal vira meio período se o cargo for até o 2º (senão, precisa sair antes); ao deixar de estudar
//     (concluir, trancar, desistir), o meio período volta a ser o principal.
//   - AULA = abrir a aula + RP em qualquer canal da escola (300 caracteres úteis, as regras do XP), na cidade da escola.
//     Fecha sozinha em 3 h. Até 2 aulas por dia, ou 1 para quem tem o meio período (pedido do dono). Gasta o corpo
//     como esforço 100 (necessidades.ts).
//   - PROVA no fim de cada período (o minigame do curso, Bom ou mais; 1 tentativa por dia). Passou: próximo período
//     (paga a mensalidade dele) ou o DIPLOMA, que os cargos "@t"/"@f" pedem (src/sistemas/empregos.ts).
//   - 14 dias sem aula (ou sem pagar): a matrícula TRANCA (aviso no 12º). O progresso fica guardado; voltar a estudar
//     segue de onde parou, sem pagar de novo o período já pago.
//   - Pós-graduação: fica para depois (decisão do dono).

import type { Client } from "discord.js";
import { transacao } from "../data/banco.ts";
import { CIDADES, ESCOLAS, type ChaveCidade } from "../data/cidades.ts";
import { lerEstado } from "../data/estado.ts";
import {
  AULAS_POR_DIA, BOLSA_DO_EXCELENTE, DIAS_DA_APROVACAO, MINIMO_DA_AULA, cursoPorId, type Area, type Curso, type IdDoCurso,
} from "../data/estudos.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { publicarNoticia } from "./celular/dados.ts";
import { SemSaldo, mover } from "./economia.ts";
import { CARGO_MAXIMO_MEIO, empregoDe, temCelular, trocarDeVaga, turnoAberto, TURNO_MAXIMO_MS, type Requisito } from "./empregos.ts";
import {
  DIPLOMAS, MATRICULAS, VESTIBULARES, concluiu, diplomasDe, matriculaAtiva, type Matricula,
} from "./estudos-dados.ts";
import { FICHAS } from "./ficha/dados.ts";
import "./minigames/jogos-estudo.ts";
import { iniciarPartida, passouNaEntrevista, type Nivel, type Partida } from "./minigames/motor.ts";
import { ESFORCO, gastarAgora, impedimento } from "./necessidades.ts";
import { canaisDeRP, nivelDe, progressoDe } from "./progresso.ts";
import { estaNaCidade, localDe } from "./viagem.ts";
import { registrarAcao } from "./missoes.ts";
import { ehContaAdmin } from "./conta-admin.ts";
import { podeUsarNaSemana, quebrarRegra, temEspecial, usarNaSemana } from "./especiais.ts";
import { darEstudoDeMagia } from "./magia.ts";

export type Resultado = { ok: true } | { ok: false; erro: string };
export type Pagamento = "carteira" | "banco";

export const DIAS_PARA_AVISO = 12;
export const DIAS_PARA_TRANCAR = 14;
const DIA = 24 * 60 * 60 * 1000;
const hoje = (agora: number) => hojeEmBrasilia(new Date(agora)).chave;

// ---------------- Onde: a escola do curso ----------------

export const escolaDo = (c: Curso) => ESCOLAS.find((e) => e.chave === c.escola)!;
/** A cidade onde fica a escola do curso (a Escola Técnica em Hanazono, a Universidade em Tokyo). */
export const cidadeDaEscola = (c: Curso): ChaveCidade => CIDADES.find((x) => x.nome === escolaDo(c).local)!.chave;
export function estaNaEscola(u: string, c: Curso): boolean {
  return estaNaCidade(u, cidadeDaEscola(c));
}
/** O canal (ou o canal-pai do tópico) é um lugar da escola do curso? */
export function canalDaEscola(canal: string, c: Curso): boolean {
  return Object.entries(lerEstado().canais).some(([chave, id]) => id === canal && chave.startsWith(`${c.escola}_`));
}

export const cursoDa = (m: Matricula) => cursoPorId(m.curso)!;

// ---------------- Destino e Dotes nos estudos (src/sistemas/especiais.ts) ----------------

/** Aulas por período PARA ESSA PESSOA (Gênio entre Gênios: 25% menos, para cima: 8 vira 6, 10 vira 8). */
export const aulasPorPeriodoDe = (u: string, c: Curso) => (temEspecial(u, "aulas_menos") ? Math.ceil(c.aulasPorPeriodo * 0.75) : c.aulasPorPeriodo);
/** Caracteres que fazem a aula valer (Aprendizado Acelerado: 250). */
export const MINIMO_DA_AULA_COM_250 = 250;
export const minimoDaAula = (u: string) => (temEspecial(u, "caracteres_250") ? MINIMO_DA_AULA_COM_250 : MINIMO_DA_AULA);
/** O nível que o curso pede (Livre das Amarras: nenhum). */
export const nivelDoCurso = (u: string, c: Curso) => (temEspecial(u, "sem_nivel") ? 0 : c.nivelMinimo);
/** Tentativas por dia de vestibular (em cada área) e de prova (Abençoado pelo Destino: 2). */
export const tentativasDeEstudo = (u: string) => (temEspecial(u, "duas_tentativas") ? 2 : 1);
/** Autodidata: ainda tem nesta semana a aula que vale em qualquer canal de RP da cidade? (não gasta) */
export const temAulaFora = (u: string, agora = Date.now()) => temEspecial(u, "aula_fora", agora) && podeUsarNaSemana(u, "aula_fora", agora);
/** A Anomalia do Mundo ainda pode quebrar a regra do dia nesta semana? (não gasta: é para a tela) */
const podeQuebrar = (u: string, agora: number) => temEspecial(u, "quebra_regra", agora) && podeUsarNaSemana(u, "quebra_regra", agora);
export const valorDaMensalidade = (c: Curso, bolsa = 0) => Math.round(c.mensalidade * (1 - bolsa));
export const aulasHoje = (m: Matricula, agora = Date.now()) => (m.diaDaAula === hoje(agora) ? m.aulasNoDia ?? 0 : 0);
/** Aulas por dia: 2 para quem só estuda, 1 com o meio período. */
export const limiteDeAulas = (u: string) => ehContaAdmin(u) ? Infinity : (empregoDe(u, "meio") ? AULAS_POR_DIA.comMeioPeriodo : AULAS_POR_DIA.soEstuda);

// ---------------- Emprego: estudante é a profissão principal ----------------

/** O que o emprego da pessoa faz ao se matricular: nada, vira meio período, ou impede (com o porquê). */
export function efeitoNoEmprego(u: string): { tipo: "nada" } | { tipo: "vira-meio"; empresa: string } | { tipo: "impede"; erro: string } {
  const emp = empregoDe(u);
  if (!emp) return { tipo: "nada" };
  if (empregoDe(u, "meio")) return { tipo: "impede", erro: "Você tem dois empregos: estudante fica só com o meio período. Saia de um deles antes de estudar." };
  if (emp.cargo > CARGO_MAXIMO_MEIO) return { tipo: "impede", erro: "Seu cargo passa do 2º, e o meio período vai só até ele: peça demissão antes de estudar." };
  if (emp.turno) return { tipo: "impede", erro: "Feche o turno do trabalho antes de se matricular." };
  return { tipo: "vira-meio", empresa: emp.empresa };
}

/** Deixou de estudar (concluiu, trancou, desistiu): o meio período volta a ser o emprego principal. */
const voltarAoPrincipal = (u: string) => trocarDeVaga(u, "meio", "principal");

// ---------------- Requisitos e vestibular ----------------

export const nivelDoPersonagem = (u: string) => nivelDe(progressoDe(u).xp).nivel;

/** O que o curso pede (cada item cumprido ou não), para mostrar na tela. */
export function requisitosDoCurso(u: string, c: Curso, agora = Date.now()): Requisito[] {
  const nivel = nivelDoCurso(u, c);
  const lista: Requisito[] = [nivel ? { texto: `🌟 Nível ${nivel}`, ok: nivelDoPersonagem(u) >= nivel } : { texto: "🌟 Nível: livre (Livre das Amarras)", ok: true }];
  if (c.pede) lista.push({ texto: `🛠️ ${cursoPorId(c.pede)!.nome} concluído`, ok: concluiu(u, c.pede) });
  if (c.vestibular) lista.push({ texto: "📝 Aprovação no vestibular", ok: !!aprovacaoDe(u, c.id as Area, agora) });
  return lista;
}

export function aprovacaoDe(u: string, area: Area, agora = Date.now()): { em: number; bolsa: number } | null {
  const a = VESTIBULARES.pegar(`${u}:${area}`)?.aprovado;
  return a && agora - a.em < DIAS_DA_APROVACAO * DIA ? a : null;
}
/** Já gastou as tentativas de vestibular de hoje nesta área? */
export const fezVestibularHoje = (u: string, area: Area, agora = Date.now()) => {
  if (ehContaAdmin(u)) return false;
  const v = VESTIBULARES.pegar(`${u}:${area}`);
  return v?.dia === hoje(agora) && (v.n ?? 1) >= tentativasDeEstudo(u);
};

/** O que vale para o vestibular e para a matrícula (sem o pagamento nem a aprovação). */
function podeEntrar(u: string, c: Curso): Resultado {
  if (!FICHAS.pegar(u)) return { ok: false, erro: "Você ainda não tem ficha aprovada." };
  if (!temCelular(u)) return { ok: false, erro: "Os estudos ficam no MiJobs, que é um app: precisa de um celular na mochila." };
  const m = MATRICULAS.pegar(u);
  if (m && !m.trancada) return { ok: false, erro: `Você já está matriculado(a) em ${cursoDa(m).nome}: um curso por vez.` };
  if (m?.trancada) return { ok: false, erro: m.curso === c.id ? "Sua matrícula neste curso está trancada: use Voltar a estudar." : `Sua matrícula em ${cursoDa(m).nome} está trancada: volte a ela ou desista antes de outro curso.` };
  if (concluiu(u, c.id)) return { ok: false, erro: `Você já concluiu ${c.nome}.` };
  if (nivelDoPersonagem(u) < nivelDoCurso(u, c) && !ehContaAdmin(u)) return { ok: false, erro: `${c.nome} pede nível ${c.nivelMinimo}.` };
  if (c.pede && !concluiu(u, c.pede) && !ehContaAdmin(u)) return { ok: false, erro: `${c.nome} pede o ${cursoPorId(c.pede)!.nome} concluído.` };
  const emprego = efeitoNoEmprego(u);
  if (emprego.tipo === "impede") return { ok: false, erro: emprego.erro };
  return { ok: true };
}

export function podeFazerVestibular(u: string, c: Curso, agora = Date.now()): Resultado {
  if (!c.vestibular) return { ok: false, erro: "Este curso não tem vestibular." };
  const pode = podeEntrar(u, c);
  if (!pode.ok) return pode;
  if (aprovacaoDe(u, c.id as Area, agora)) return { ok: false, erro: "Você já foi aprovado(a): falta só a matrícula." };
  // A Anomalia do Mundo ainda pode liberar uma tentativa a mais (gasta só ao começar).
  if (fezVestibularHoje(u, c.id as Area, agora) && !podeQuebrar(u, agora)) return { ok: false, erro: "Você já fez o vestibular desta área hoje. Volte amanhã!" };
  return impedimento(u, "estudar", agora) ? { ok: false, erro: impedimento(u, "estudar", agora)! } : { ok: true };
}

/** Começa o vestibular (conta a tentativa do dia já ao começar, como a entrevista). */
export function iniciarVestibular(u: string, c: Curso, agora = Date.now()): Partida | null {
  if (!podeFazerVestibular(u, c, agora).ok) return null;
  // Já barrado pela regra do dia: só a Anomalia do Mundo (1 vez por semana) deixa.
  if (fezVestibularHoje(u, c.id as Area, agora) && !quebrarRegra(u, agora)) return null;
  const v = VESTIBULARES.pegar(`${u}:${c.id}`);
  VESTIBULARES.gravar(`${u}:${c.id}`, { dia: hoje(agora), n: v?.dia === hoje(agora) ? (v.n ?? 1) + 1 : 1 });
  return iniciarPartida(u, c.jogo, "vestibular", agora);
}

/** O resultado do vestibular: Bom ou mais aprova (Excelente com bolsa). */
export function resultadoDoVestibular(u: string, c: Curso, nivel: Nivel, agora = Date.now()): { passou: boolean; bolsa: number } {
  if (!passouNaEntrevista(nivel)) return { passou: false, bolsa: 0 };
  const bolsa = nivel === "excelente" ? BOLSA_DO_EXCELENTE : 0;
  VESTIBULARES.gravar(`${u}:${c.id}`, { dia: VESTIBULARES.pegar(`${u}:${c.id}`)?.dia ?? hoje(agora), aprovado: { em: agora, bolsa } });
  return { passou: true, bolsa };
}

// ---------------- Matrícula ----------------

export function podeMatricular(u: string, c: Curso, agora = Date.now()): Resultado {
  const pode = podeEntrar(u, c);
  if (!pode.ok) return pode;
  if (c.vestibular && !aprovacaoDe(u, c.id as Area, agora)) return { ok: false, erro: "Para a faculdade, passe antes no vestibular." };
  return { ok: true };
}

export type FimDaMatricula = { ok: true; valor: number; bolsa: number; viraMeio: boolean } | { ok: false; erro: string };

/** Matricula e paga o primeiro período. A equipe (`forcar`) pula requisitos, vestibular e pagamento, mas não a regra do emprego. */
export function matricular(u: string, curso: IdDoCurso, pagamento: Pagamento, { agora = Date.now(), forcar = false } = {}): FimDaMatricula {
  const c = cursoPorId(curso);
  if (!c) return { ok: false, erro: "Curso desconhecido." };
  try {
    return transacao(() => {
      if (!forcar) {
        const pode = podeMatricular(u, c, agora);
        if (!pode.ok) return pode;
      } else {
        if (!FICHAS.pegar(u)) return { ok: false as const, erro: "Essa pessoa não tem ficha aprovada." };
        if (MATRICULAS.pegar(u)) return { ok: false as const, erro: "Essa pessoa já tem uma matrícula (ativa ou trancada): cancele antes." };
      }
      const emprego = efeitoNoEmprego(u);
      if (emprego.tipo === "impede") return { ok: false as const, erro: emprego.erro };
      const bolsa = c.vestibular ? aprovacaoDe(u, c.id as Area, agora)?.bolsa ?? 0 : 0;
      const valor = forcar ? 0 : valorDaMensalidade(c, bolsa);
      if (valor) mover(`${pagamento}:${u}`, `empresa:${c.empresa}`, valor, "mensalidade", `Matrícula: ${c.nome}`);
      const viraMeio = emprego.tipo === "vira-meio" && trocarDeVaga(u, "principal", "meio");
      MATRICULAS.gravar(u, { curso: c.id, desde: agora, periodo: 0, aulas: 0, pago: true, ...(bolsa ? { bolsa } : {}) });
      if (c.vestibular) VESTIBULARES.apagar(`${u}:${c.id}`);
      return { ok: true as const, valor, bolsa, viraMeio };
    });
  } catch (e) {
    if (e instanceof SemSaldo) return { ok: false, erro: `${pagamento === "carteira" ? "Na carteira" : "Na conta"}: ${e.message}` };
    throw e;
  }
}

/** Paga a mensalidade do período atual (depois de passar na prova do anterior). */
export function pagarPeriodo(u: string, pagamento: Pagamento, agora = Date.now()): { ok: true; valor: number } | { ok: false; erro: string } {
  const m = matriculaAtiva(u);
  if (!m) return { ok: false, erro: "Você não está estudando." };
  if (m.pago) return { ok: false, erro: "Este período já está pago." };
  const c = cursoDa(m);
  const valor = valorDaMensalidade(c, m.bolsa);
  try {
    transacao(() => {
      mover(`${pagamento}:${u}`, `empresa:${c.empresa}`, valor, "mensalidade", `${c.nome}: ${m.periodo + 1}º período`);
      MATRICULAS.gravar(u, { ...m, pago: true, ultimaAula: agora, avisado: false });
    });
    return { ok: true, valor };
  } catch (e) {
    if (e instanceof SemSaldo) return { ok: false, erro: `${pagamento === "carteira" ? "Na carteira" : "Na conta"}: ${e.message}` };
    throw e;
  }
}

/** Tranca (pedido ou inatividade): o progresso fica, a pessoa deixa de ser estudante e o meio período vira o principal. */
export function trancar(u: string, agora = Date.now()): Resultado {
  const m = matriculaAtiva(u);
  if (!m) return { ok: false, erro: "Você não tem matrícula ativa." };
  const { aula: _fora, ...sem } = m;
  transacao(() => {
    MATRICULAS.gravar(u, { ...sem, trancada: agora, avisado: false });
    voltarAoPrincipal(u);
  });
  return { ok: true };
}

/** Volta à matrícula trancada, de onde parou (o período pago continua pago). A regra do emprego vale de novo. */
export function voltarAEstudar(u: string, agora = Date.now()): Resultado {
  const m = MATRICULAS.pegar(u);
  if (!m?.trancada) return { ok: false, erro: "Você não tem matrícula trancada." };
  if (!temCelular(u)) return { ok: false, erro: "Os estudos ficam no MiJobs: precisa de um celular na mochila." };
  const emprego = efeitoNoEmprego(u);
  if (emprego.tipo === "impede") return { ok: false, erro: emprego.erro };
  const { trancada: _t, ...sem } = m;
  transacao(() => {
    if (emprego.tipo === "vira-meio") trocarDeVaga(u, "principal", "meio");
    MATRICULAS.gravar(u, { ...sem, ultimaAula: agora, avisado: false });
  });
  return { ok: true };
}

/** Desiste do curso (ativo ou trancado): o progresso some; mensalidade paga não volta. */
export function desistir(u: string): Matricula | null {
  const m = MATRICULAS.pegar(u);
  if (!m) return null;
  transacao(() => {
    MATRICULAS.apagar(u);
    if (!m.trancada) voltarAoPrincipal(u);
  });
  return m;
}

// ---------------- Aula ----------------

export function podeAbrirAula(u: string, agora = Date.now()): Resultado {
  const m = matriculaAtiva(u);
  if (!m) return { ok: false, erro: "Você não está estudando." };
  const c = cursoDa(m);
  if (m.aula) return { ok: false, erro: "Sua aula já está aberta." };
  if (!m.pago) return { ok: false, erro: `Pague a mensalidade do ${m.periodo + 1}º período para assistir às aulas.` };
  if (m.aulas >= aulasPorPeriodoDe(u, c)) return { ok: false, erro: "Você já tem todas as aulas do período: faça a prova." };
  if (turnoAberto(u)) return { ok: false, erro: "Feche o turno do trabalho antes da aula." };
  if (aulasHoje(m, agora) >= limiteDeAulas(u))
    return { ok: false, erro: limiteDeAulas(u) === 1 ? "Com o meio período, é 1 aula por dia. Volte amanhã!" : "Já foram as 2 aulas de hoje. Volte amanhã!" };
  // Autodidata: 1 vez por semana, a aula vale em qualquer canal de RP da cidade onde está (então pode abrir fora da escola).
  if (!estaNaEscola(u, c) && !(temAulaFora(u, agora) && !localDe(u).viagem)) {
    const cidade = CIDADES.find((x) => x.chave === cidadeDaEscola(c))!.nome;
    return { ok: false, erro: `A ${escolaDo(c).nome} fica em ${cidade}: vá até lá para assistir à aula.` };
  }
  const impede = impedimento(u, "estudar", agora);
  return impede ? { ok: false, erro: impede } : { ok: true };
}

export function abrirAula(u: string, agora = Date.now()): Resultado {
  return transacao(() => {
    const pode = podeAbrirAula(u, agora);
    if (!pode.ok) return pode;
    MATRICULAS.gravar(u, { ...matriculaAtiva(u)!, aula: { inicio: agora, caracteres: 0 } });
    return { ok: true as const };
  });
}

/** O canal é de RP e fica na cidade onde a pessoa está agora (a aula do Autodidata)? */
export function canalDaCidadeAtual(u: string, canal: string): boolean {
  const l = localDe(u);
  if (l.viagem || !canaisDeRP().has(canal)) return false;
  return Object.entries(lerEstado().canais).some(([chave, id]) => id === canal && chave.startsWith(`${l.cidade}_`));
}

/** RP no canal (a cada mensagem de RP): soma na aula aberta, se for num lugar da escola do curso (ou, com o Autodidata, da cidade). */
export function contarNaAula(u: string, canal: string, caracteres: number): void {
  const m = matriculaAtiva(u);
  if (!m?.aula || caracteres < 1) return;
  const naEscola = canalDaEscola(canal, cursoDa(m));
  const fora = !naEscola && temAulaFora(u) && canalDaCidadeAtual(u, canal);
  if (!naEscola && !fora) return;
  MATRICULAS.gravar(u, { ...m, aula: { ...m.aula, caracteres: m.aula.caracteres + caracteres, ...(fora || m.aula.fora ? { fora: true } : {}) } });
}

export type FimDaAula =
  | { ok: true; valido: false; caracteres: number }
  | { ok: true; valido: true; aulas: number; total: number; prova: boolean }
  | { ok: false; erro: string };

/** Fecha a aula: com o mínimo de RP, conta (e cansa); sem, não vale e não gasta a vez do dia. */
export function encerrarAula(u: string, agora = Date.now()): FimDaAula {
  return transacao(() => {
    const m = matriculaAtiva(u);
    if (!m?.aula) return { ok: false as const, erro: "Você não está em aula." };
    const { aula, ...sem } = m;
    if (aula.caracteres < minimoDaAula(u)) {
      MATRICULAS.gravar(u, sem);
      return { ok: true as const, valido: false as const, caracteres: aula.caracteres };
    }
    const c = cursoDa(m);
    const dia = hoje(agora);
    const aulas = m.aulas + 1;
    MATRICULAS.gravar(u, { ...sem, aulas, diaDaAula: dia, aulasNoDia: aulasHoje(m, agora) + 1, ultimaAula: agora, avisado: false });
    // A aula do Autodidata (com RP fora da escola) gasta a vez da semana.
    if (aula.fora) usarNaSemana(u, "aula_fora", agora);
    // Estudar cansa (necessidades.ts): fome, sede, energia e higiene.
    gastarAgora(u, ESFORCO.estudo, agora);
    registrarAcao(u, "aula", 1, agora);
    const total = aulasPorPeriodoDe(u, c);
    return { ok: true as const, valido: true as const, aulas, total, prova: aulas >= total };
  });
}

// ---------------- Prova e diploma ----------------

/** Já gastou as tentativas de prova de hoje? Sem `u`, conta uma por dia. */
export const fezProvaHoje = (m: Matricula, agora = Date.now(), u?: string) =>
  m.diaDaProva === hoje(agora) && (m.provasNoDia ?? 1) >= (u ? tentativasDeEstudo(u) : 1);

export function podeFazerProva(u: string, agora = Date.now()): Resultado {
  const m = matriculaAtiva(u);
  if (!m) return { ok: false, erro: "Você não está estudando." };
  const c = cursoDa(m);
  if (!m.pago) return { ok: false, erro: "Pague a mensalidade do período antes." };
  const total = aulasPorPeriodoDe(u, c);
  if (m.aulas < total) return { ok: false, erro: `A prova vem depois das ${total} aulas do período (${m.aulas} até agora).` };
  if (m.aula) return { ok: false, erro: "Encerre a aula antes da prova." };
  if (turnoAberto(u)) return { ok: false, erro: "Feche o turno do trabalho antes da prova." };
  if (fezProvaHoje(m, agora, u) && !ehContaAdmin(u)) return { ok: false, erro: "Você já fez a prova hoje. Estude e volte amanhã!" };
  const impede = impedimento(u, "estudar", agora);
  return impede ? { ok: false, erro: impede } : { ok: true };
}

/** Começa a prova (conta a tentativa do dia já ao começar). */
export function iniciarProva(u: string, agora = Date.now()): Partida | null {
  if (!podeFazerProva(u, agora).ok) return null;
  const m = matriculaAtiva(u)!;
  MATRICULAS.gravar(u, { ...m, diaDaProva: hoje(agora), provasNoDia: m.diaDaProva === hoje(agora) ? (m.provasNoDia ?? 1) + 1 : 1 });
  return iniciarPartida(u, cursoDa(m).jogo, "prova", agora);
}

export type FimDaProva =
  | { passou: false }
  | { passou: true; proximoPeriodo: number; valor: number }
  | { passou: true; concluiu: Curso };

/** O resultado da prova: Bom ou mais passa (para o próximo período, ou o diploma). */
export function resultadoDaProva(u: string, nivel: Nivel, agora = Date.now()): FimDaProva | null {
  const m = matriculaAtiva(u);
  if (!m) return null;
  if (!passouNaEntrevista(nivel)) return { passou: false };
  const c = cursoDa(m);
  if (c.id === "magia") darEstudoDeMagia(u); // 🔮 cada período aprovado = 1 degrau de magia
  if (m.periodo + 1 < c.periodos) {
    MATRICULAS.gravar(u, { ...m, periodo: m.periodo + 1, aulas: 0, pago: false, ultimaAula: agora, avisado: false });
    return { passou: true, proximoPeriodo: m.periodo + 2, valor: valorDaMensalidade(c, m.bolsa) };
  }
  concluirCurso(u, c, agora);
  return { passou: true, concluiu: c };
}

/** Dá o diploma, encerra a matrícula e avisa a cidade (MiNews). */
export function concluirCurso(u: string, c: Curso, agora = Date.now(), { noticia = true } = {}): void {
  transacao(() => {
    darDiploma(u, c.id, agora);
    if (MATRICULAS.pegar(u)) {
      const ativa = !!matriculaAtiva(u);
      MATRICULAS.apagar(u);
      if (ativa) voltarAoPrincipal(u);
    }
  });
  if (noticia) publicarNoticia({
    titulo: "🎓 Formatura na cidade",
    texto: `**${FICHAS.pegar(u)?.nome ?? "Alguém"}** concluiu o **${c.nome}** na ${escolaDo(c).nome}. Parabéns!`, tipo: "auto",
  }, agora);
}

/** Dá (ou tira, com `tirar`) o diploma de um curso. O técnico é em degraus: tirar o 2 tira o 3 junto. */
export function darDiploma(u: string, curso: IdDoCurso, agora = Date.now(), tirar = false): void {
  const d = diplomasDe(u);
  const datas = { ...d.datas };
  if (curso.startsWith("tecnico")) {
    const n = Number(curso.slice(-1));
    const tecnico = tirar ? Math.min(d.tecnico, n - 1) : Math.max(d.tecnico, n);
    for (let k = 1; k <= 3; k++) {
      const id = `tecnico${k}` as IdDoCurso;
      if (k > tecnico) delete datas[id];
      else datas[id] ??= agora;
    }
    DIPLOMAS.gravar(u, { ...d, tecnico, datas });
    return;
  }
  const area = curso as Area;
  const faculdades = tirar ? d.faculdades.filter((a) => a !== area) : [...new Set([...d.faculdades, area])];
  if (tirar) delete datas[area];
  else datas[area] ??= agora;
  DIPLOMAS.gravar(u, { ...d, faculdades, datas });
}

/** Os diplomas em texto curto ("🛠️ Técnico Geral 2 ・ 🎓 Faculdade de Saúde"), ou null. */
export function textoDosDiplomas(u: string): string | null {
  const d = diplomasDe(u);
  const partes = [
    ...(d.tecnico ? [`🛠️ Técnico Geral ${d.tecnico}`] : []),
    ...d.faculdades.map((a) => `${cursoPorId(a)!.emoji} ${cursoPorId(a)!.nome}`),
  ];
  return partes.length ? partes.join(" ・ ") : null;
}

// ---------------- Rotina (de 10 em 10 minutos, junto da dos empregos) ----------------

/**
 * Fecha aulas abertas há 3 h e tranca quem está 14 dias sem aula (aviso por DM no 12º). Devolve quem deixou de
 * ser estudante (para o bot tirar o cargo 🎓 Matriculado(a)).
 */
export async function rotinaDosEstudos(agora = Date.now(), client?: Client): Promise<string[]> {
  const trancados: string[] = [];
  for (const [u, m] of MATRICULAS.todos()) {
    if (m.trancada) continue;
    if (m.aula && agora - m.aula.inicio >= TURNO_MAXIMO_MS) encerrarAula(u, agora);
    const dias = (agora - (m.ultimaAula ?? m.desde)) / DIA;
    const c = cursoDa(m);
    if (dias >= DIAS_PARA_TRANCAR) {
      trancar(u, agora);
      trancados.push(u);
      await dm(client, u, `Sua matrícula em **${c.nome}** foi trancada: ${DIAS_PARA_TRANCAR} dias sem aula. O progresso ficou guardado; volte pelo /celular → 💼 MiJobs → 🎓 Estudos.`);
    } else if (dias >= DIAS_PARA_AVISO && !m.avisado) {
      MATRICULAS.gravar(u, { ...matriculaAtiva(u)!, avisado: true });
      await dm(client, u, `Faz ${DIAS_PARA_AVISO} dias sem aula em **${c.nome}**. Em ${DIAS_PARA_TRANCAR - DIAS_PARA_AVISO} dias a matrícula tranca: assista a uma aula pelo /celular → 💼 MiJobs → 🎓 Estudos.`);
    }
  }
  return trancados;
}

async function dm(client: Client | undefined, u: string, frase: string): Promise<void> {
  if (!client) return;
  const { cartao, aviso } = await import("../ui/container.ts");
  const pessoa = await client.users.fetch(u).catch(() => null);
  await pessoa?.send(cartao("aviso", [aviso("aviso", frase)], { modulo: "sistema" })).catch(() => {});
}
