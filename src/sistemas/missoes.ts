// MISSÕES (3 do dia, 2 da semana) e CONQUISTAS (tela 🏅 do Hoje), pedido do dono 26/11/2026: o motivo para voltar todo
// dia. Tudo sai do que os sistemas já fazem: cada sistema chama `registrarAcao` quando a coisa acontece (RP que deu XP,
// turno, aula, presente, cozinhar, compra, viagem, post) e aqui só se conta.
//
//   - MISSÃO: sorteada por pessoa e por dia/semana (semente), só entre as que ela consegue fazer (turno pede emprego, aula
//     pede matrícula...). Cumpriu: o botão 🎁 Resgatar (tela Hoje) dá XP e Mi-Yens da RESERVA do MiBank (nada nasce).
//   - CONQUISTA: um marco na contagem da vida toda (ou no nível). Liga sozinha e fica no /perfil como selo. Não paga nada.

import { colecao, transacao } from "../data/banco.ts";
import { sorteador } from "../ui/banner.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { pagarConquistas } from "./onyra.ts";
import { podeUsarHoje, temEspecial, usarHoje } from "./especiais.ts";

export type Acao = "rp" | "turno" | "turno_bom" | "aula" | "presente" | "cozinhar" | "capricho" | "compra" | "viagem" | "post" | "lazer" | "luta" | "vitoria";

/** Contagens: id `${u}:d:${dia}`, `${u}:s:${semana}` e `${u}:vida`. Resgates: id `${u}:r:${dia ou semana}`. */
const CONTAGENS = colecao<Partial<Record<Acao, number>>>("missoes");
const RESGATES = colecao<{ ids: string[] }>("missoes-resgates");
const CONQUISTAS = colecao<Record<string, number>>("conquistas");

const DIA = 24 * 60 * 60 * 1000;
export const diaDe = (agora: number) => hojeEmBrasilia(new Date(agora)).chave;
/** A semana (domingo, Brasília): o dia do domingo que a abriu. */
export const semanaDe = (agora: number) => {
  const local = new Date(agora - 3 * 60 * 60 * 1000);
  return diaDe(agora - local.getUTCDay() * DIA);
};

/** Chamado pelos sistemas. Nunca falha o que chamou (contar não pode quebrar um turno ou uma compra). */
export function registrarAcao(u: string, acao: Acao, n = 1, agora = Date.now()): void {
  try {
    for (const id of [`${u}:d:${diaDe(agora)}`, `${u}:s:${semanaDe(agora)}`, `${u}:vida`]) {
      const c = CONTAGENS.pegar(id) ?? {};
      CONTAGENS.gravar(id, { ...c, [acao]: (c[acao] ?? 0) + n });
    }
  } catch (e) {
    console.error("Missões:", e);
  }
}
export const contagemDoDia = (u: string, agora = Date.now()) => CONTAGENS.pegar(`${u}:d:${diaDe(agora)}`) ?? {};
export const contagemDaSemana = (u: string, agora = Date.now()) => CONTAGENS.pegar(`${u}:s:${semanaDe(agora)}`) ?? {};
export const contagemDaVida = (u: string) => CONTAGENS.pegar(`${u}:vida`) ?? {};

// ---------------- Missões ----------------

export interface Missao { id: string; acao: Acao; meta: number; texto: string; emoji: string; xp: number; ienes: number; onyra?: number }
/** O que a pessoa consegue fazer (as missões só saem entre as possíveis). */
export interface Pode { emprego: boolean; estudo: boolean; cozinha: boolean; celular: boolean; /** Já lutou alguma vez (as missões de luta só saem para quem luta). */ luta?: boolean }

export const DIARIAS: readonly (Missao & { pede?: keyof Pode })[] = [
  { id: "rp5", acao: "rp", meta: 5, texto: "Escreva 5 mensagens de RP que valem XP", emoji: "✍️", xp: 60, ienes: 150 },
  { id: "rp10", acao: "rp", meta: 10, texto: "Escreva 10 mensagens de RP que valem XP", emoji: "📝", xp: 120, ienes: 250 },
  { id: "turno", acao: "turno", meta: 1, texto: "Feche um turno no trabalho", emoji: "💼", xp: 80, ienes: 200, pede: "emprego" },
  { id: "turno_bom", acao: "turno_bom", meta: 1, texto: "Faça um turno Bom ou Excelente", emoji: "⭐", xp: 100, ienes: 250, pede: "emprego" },
  { id: "aula", acao: "aula", meta: 1, texto: "Assista a uma aula", emoji: "📚", xp: 80, ienes: 200, pede: "estudo" },
  { id: "cozinhar", acao: "cozinhar", meta: 1, texto: "Cozinhe um prato em casa", emoji: "🍳", xp: 60, ienes: 150, pede: "cozinha" },
  { id: "compra", acao: "compra", meta: 1, texto: "Compre algo numa loja", emoji: "🛒", xp: 40, ienes: 100 },
  { id: "lazer", acao: "lazer", meta: 1, texto: "Divirta-se num lugar de lazer", emoji: "🎟️", xp: 50, ienes: 100 },
  { id: "presente", acao: "presente", meta: 1, texto: "Dê um presente pelo /dar", emoji: "🎁", xp: 60, ienes: 150 },
  { id: "post", acao: "post", meta: 1, texto: "Poste uma foto no MiGram", emoji: "📸", xp: 50, ienes: 120, pede: "celular" },
  { id: "luta", acao: "luta", meta: 1, texto: "Lute uma luta (/combate)", emoji: "⚔️", xp: 60, ienes: 150, pede: "luta" },
];
export const SEMANAIS: readonly (Missao & { pede?: keyof Pode })[] = [
  { id: "s_rp", acao: "rp", meta: 50, texto: "Escreva 50 mensagens de RP na semana", emoji: "📖", xp: 500, ienes: 1_200 },
  { id: "s_turnos", acao: "turno", meta: 4, texto: "Feche 4 turnos na semana", emoji: "🏢", xp: 400, ienes: 1_000, pede: "emprego" },
  { id: "s_aulas", acao: "aula", meta: 4, texto: "Assista a 4 aulas na semana", emoji: "🎓", xp: 400, ienes: 1_000, pede: "estudo" },
  { id: "s_capricho", acao: "capricho", meta: 2, texto: "Cozinhe 2 pratos com capricho", emoji: "👩‍🍳", xp: 300, ienes: 800, pede: "cozinha" },
  { id: "s_presentes", acao: "presente", meta: 3, texto: "Dê 3 presentes na semana", emoji: "💝", xp: 300, ienes: 800 },
  { id: "s_viagem", acao: "viagem", meta: 2, texto: "Viaje 2 vezes na semana", emoji: "🚆", xp: 250, ienes: 600 },
  { id: "s_vitorias", acao: "vitoria", meta: 3, texto: "Vença 3 lutas na semana", emoji: "🏆", xp: 300, ienes: 800, pede: "luta" },
];
export const POR_DIA = 3;

/**
 * TETO DE RP POR DIA (pedido do dono, 27/11/2026): só as primeiras TETO_DE_RP_POR_DIA mensagens de RP do dia (Brasília) dão XP.
 * Depois o RP continua valendo para turno, aula, RP juntos e encontros, só sem XP. Chegar ao teto é uma MISSÃO DIÁRIA FIXA, para
 * todos e todo dia (fora das 3 sorteadas), que paga só Onyra no resgate.
 */
export const TETO_DE_RP_POR_DIA = 25;
export const MISSAO_DO_TETO: Missao = {
  id: "teto_rp", acao: "rp", meta: TETO_DE_RP_POR_DIA, texto: `Chegue ao limite do dia: ${TETO_DE_RP_POR_DIA} mensagens de RP que valem XP`,
  emoji: "🌟", xp: 0, ienes: 0, onyra: 30,
};
export const POR_SEMANA = 2;

const sortear = <T>(lista: readonly T[], n: number, semente: string) => {
  const s = sorteador(semente);
  return [...lista].map((x) => [s(), x] as const).sort((a, b) => a[0] - b[0]).slice(0, n).map(([, x]) => x);
};
const possiveis = (lista: readonly (Missao & { pede?: keyof Pode })[], pode: Pode) => lista.filter((m) => !m.pede || pode[m.pede]);

/**
 * 💎 Onyra por missão resgatada (pedido do dono, 27/11/2026; era 2/10, subiu para 10/50). Fazendo TODAS todo dia e toda semana:
 * 3 × 10 por dia + 2 × 50 por semana ≈ 16.150 por ano (~32 Rolls premium), mais que as conquistas (~7.840).
 */
export const ONYRA_DA_MISSAO = { d: 10, s: 50 } as const;
export interface MissaoAgora extends Missao { feito: number; pronta: boolean; resgatada: boolean; periodo: "d" | "s" }

// ---------------- Destino e Dotes nas missões do dia (src/sistemas/especiais.ts) ----------------

/**
 * As escolhas do dia (id `${u}:${dia}`): `sorteio` = qual dos 2 sorteios vale (Filho da Fortuna; sem escolha, o melhor) e
 * `ids` = as 3 missões depois de uma troca (Planejador). Da PESSOA (sai no reset).
 */
const ESCOLHAS = colecao<{ sorteio?: 1 | 2; ids?: string[] }>("missoes-escolhas");
/** O que uma missão paga, para comparar sorteios. */
const valorDe = (lista: readonly Missao[]) => lista.reduce((s, m) => s + m.xp + m.ienes, 0);
const sorteioDoDia = (u: string, lista: readonly (Missao & { pede?: keyof Pode })[], dia: string, n: 1 | 2) =>
  sortear(lista, POR_DIA, n === 1 ? `missao:${u}:${dia}` : `missao:${u}:${dia}:2`);

/** As 3 do dia: a troca do Planejador; senão o sorteio escolhido (ou o melhor dos 2, com o Filho da Fortuna); senão o de sempre. */
function diariasDe(u: string, pode: Pode, dia: string): { lista: Missao[]; sorteio: 1 | 2 | null } {
  const lista = possiveis(DIARIAS, pode);
  const e = ESCOLHAS.pegar(`${u}:${dia}`);
  if (e?.ids) {
    const trocadas = e.ids.map((id) => lista.find((m) => m.id === id)).filter((m): m is (typeof lista)[number] => !!m);
    if (trocadas.length === e.ids.length) return { lista: trocadas, sorteio: null };
  }
  const um = sorteioDoDia(u, lista, dia, 1);
  if (!temEspecial(u, "missoes_duas_vezes")) return { lista: um, sorteio: null };
  const dois = sorteioDoDia(u, lista, dia, 2);
  const qual = e?.sorteio ?? (valorDe(dois) > valorDe(um) ? 2 : 1);
  return { lista: qual === 2 ? dois : um, sorteio: qual };
}

export function missoesDe(u: string, pode: Pode, agora = Date.now()): MissaoAgora[] {
  const dia = diaDe(agora);
  const semana = semanaDe(agora);
  const cd = contagemDoDia(u, agora);
  const cs = contagemDaSemana(u, agora);
  const rd = RESGATES.pegar(`${u}:r:${dia}`)?.ids ?? [];
  const rs = RESGATES.pegar(`${u}:r:${semana}s`)?.ids ?? [];
  const montar = (m: Missao, c: Partial<Record<Acao, number>>, r: string[], periodo: "d" | "s"): MissaoAgora => {
    const feito = Math.min(m.meta, c[m.acao] ?? 0);
    return { ...m, feito, pronta: feito >= m.meta, resgatada: r.includes(m.id), periodo };
  };
  return [
    montar(MISSAO_DO_TETO, cd, rd, "d"),
    ...diariasDe(u, pode, dia).lista.map((m) => montar(m, cd, rd, "d")),
    ...sortear(possiveis(SEMANAIS, pode), POR_SEMANA, `missao:${u}:${semana}s`).map((m) => montar(m, cs, rs, "s")),
  ];
}

/** Já resgatou alguma das 3 do dia (a fixa do teto não conta)? Aí o sorteio não troca mais. */
const resgatouDoDia = (u: string, agora: number) => (RESGATES.pegar(`${u}:r:${diaDe(agora)}`)?.ids ?? []).some((id) => id !== MISSAO_DO_TETO.id);

/** Filho da Fortuna: qual sorteio vale hoje e se ainda dá para trocar pelo outro (antes de resgatar e de trocar missão). */
export function sorteioDasMissoes(u: string, pode: Pode, agora = Date.now()): { atual: 1 | 2; podeTrocar: boolean } | null {
  const d = diariasDe(u, pode, diaDe(agora));
  if (!d.sorteio) return null;
  return { atual: d.sorteio, podeTrocar: !resgatouDoDia(u, agora) };
}
/** Troca para o outro sorteio do dia (o progresso conta pelas ações, então não se perde). */
export function trocarSorteio(u: string, pode: Pode, agora = Date.now()): { ok: true; sorteio: 1 | 2 } | { ok: false; erro: string } {
  const s = sorteioDasMissoes(u, pode, agora);
  if (!s) return { ok: false, erro: "Só o Filho da Fortuna sorteia as missões duas vezes." };
  if (!s.podeTrocar) return { ok: false, erro: "Você já resgatou uma missão de hoje: o sorteio ficou." };
  const sorteio = s.atual === 1 ? 2 : 1;
  ESCOLHAS.gravar(`${u}:${diaDe(agora)}`, { sorteio });
  return { ok: true, sorteio };
}

/** Planejador: ainda dá para trocar uma missão hoje? (não gasta) */
export const podeTrocarMissao = (u: string, agora = Date.now()) => temEspecial(u, "trocar_missao", agora) && podeUsarHoje(u, "trocar_missao", agora);
/**
 * Planejador: 1 vez por dia, troca uma das 3 do dia (não resgatada; a fixa do teto não) por outra sorteada entre as possíveis
 * que ainda não estão na lista. Devolve a nova.
 */
export function trocarMissao(u: string, pode: Pode, id: string, agora = Date.now(), sorte: () => number = Math.random): { ok: true; nova: Missao } | { ok: false; erro: string } {
  if (!temEspecial(u, "trocar_missao", agora)) return { ok: false, erro: "Só o Planejador troca missões." };
  if (!podeUsarHoje(u, "trocar_missao", agora)) return { ok: false, erro: "Você já trocou uma missão hoje. Amanhã tem outra troca!" };
  const dia = diaDe(agora);
  const atuais = diariasDe(u, pode, dia).lista;
  const sai = atuais.find((m) => m.id === id);
  if (!sai) return { ok: false, erro: "Essa missão não está entre as de hoje (a do teto não se troca)." };
  if ((RESGATES.pegar(`${u}:r:${dia}`)?.ids ?? []).includes(id)) return { ok: false, erro: "Essa missão já foi resgatada." };
  const fora = possiveis(DIARIAS, pode).filter((m) => !atuais.some((x) => x.id === m.id));
  if (!fora.length) return { ok: false, erro: "Não tem outra missão possível para trocar agora." };
  const nova = fora[Math.min(fora.length - 1, Math.floor(sorte() * fora.length))]!;
  return transacao(() => {
    if (!usarHoje(u, "trocar_missao", agora)) return { ok: false as const, erro: "Você já trocou uma missão hoje." };
    ESCOLHAS.gravar(`${u}:${dia}`, { ...ESCOLHAS.pegar(`${u}:${dia}`), ids: atuais.map((m) => (m.id === id ? nova.id : m.id)) });
    return { ok: true as const, nova };
  });
}

/** Abençoado pela Fortuna: +10% nos Mi-Yens das missões (da reserva, como o resto). */
export const ienesDaMissao = (u: string, m: Missao) => (temEspecial(u, "missoes_ienes") ? Math.round(m.ienes * 1.1) : m.ienes);

/** Marca o resgate (uma vez). Devolve a missão se pode pagar; quem paga é a tela (XP e reserva). */
export function marcarResgate(u: string, m: MissaoAgora, agora = Date.now()): boolean {
  if (!m.pronta || m.resgatada) return false;
  const id = m.periodo === "d" ? `${u}:r:${diaDe(agora)}` : `${u}:r:${semanaDe(agora)}s`;
  return transacao(() => {
    const ids = RESGATES.pegar(id)?.ids ?? [];
    if (ids.includes(m.id)) return false;
    RESGATES.gravar(id, { ids: [...ids, m.id] });
    return true;
  });
}

/** Quantas semanas a pessoa resgatou as missões semanais todas (🌠 Destinos: um roll grátis a cada 4). */
export function semanasCompletas(u: string): number {
  let n = 0;
  for (const [id, r] of RESGATES.todos()) if (id.startsWith(`${u}:r:`) && id.endsWith("s") && r.ids.length >= POR_SEMANA) n++;
  return n;
}

// ---------------- Conquistas ----------------

/** `marco`: conquista de MOMENTO (casar, virar CEO...), conferida pelo estado do jogo em marcos.ts, não por contagem. */
export type GrupoDeMarco = "familia" | "carreira" | "patrimonio" | "vida" | "luta" | "amigos" | "colecao";
export interface Conquista { id: string; nome: string; emoji: string; texto: string; acao?: Acao; nivel?: number; meta: number; marco?: GrupoDeMarco; onyra: number }
/**
 * 💎 Onyra de cada conquista (pedido do dono, 27/11/2026; proposta aprovada). Pela DIFICULDADE (dias de jogo ativo até ela; o
 * topo de cada escada, ~1 ano, dá 200) e pelos GASTOS (mansão, milhão, CEO valem mais). Tudo junto ≈ 7.840 Onyra, uns 15 Rolls
 * premium para quem fizer TUDO em mais de um ano; a primeira semana dá ~230. Paga uma vez por pessoa, para sempre (onyra.ts).
 */
export const ONYRA_DAS_CONQUISTAS: Readonly<Record<string, number>> = {
  rp10: 5, rp100: 20, rp500: 45, rp1000: 70, rp2000: 100, rp3500: 125, rp5000: 175, rp7000: 200,
  turno1: 10, turno10: 30, turno50: 70, turno100: 100, turno200: 150, turno300: 200,
  bom10: 40, bom25: 70, bom100: 150, bom200: 225,
  aula1: 10, aula20: 60, aula100: 125, aula200: 200,
  presente1: 15, presente10: 45, presente50: 100, presente150: 200,
  cozinha1: 10, cozinha20: 40, cozinha100: 100, cozinha300: 175,
  capricho1: 15, capricho10: 45, capricho50: 100, capricho150: 200,
  compra1: 5, compra50: 45, compra150: 90, compra350: 125, compra700: 200,
  viagem1: 15, viagem10: 45, viagem50: 100, viagem150: 200,
  post1: 15, post10: 60, post40: 125, post100: 200,
  nivel5: 15, nivel10: 25, nivel15: 40, nivel20: 60, nivel25: 75, nivel30: 100, nivel40: 150, nivel50: 250,
  m_amizade: 25, m_emprego: 25, m_veiculo: 25, m_visual: 25, m_investidor: 25,
  m_namoro: 50, m_melhores: 50, m_ship: 50, m_promocao: 50, m_dois: 50, m_tecnico: 50, m_ginga: 50, m_quitou: 50, m_apartamento: 50,
  m_noivado: 100, m_coracoes: 100, m_faculdade: 100, m_casa: 100, m_luxo: 100,
  m_casamento: 150, m_filho: 150,
  m_troca: 200, m_aeronave: 200,
  m_ceo: 300, m_mansao: 300, m_milhao: 300,
  // ⚔️ Lutas (pedido do dono, 02/12/2026: só conquistas e missões como prêmio).
  luta1: 10, luta10: 30, luta50: 70, luta150: 150, vitoria1: 15, vitoria10: 45, vitoria50: 100, vitoria100: 175,
  m_por_um_fio: 50, m_intocavel: 75, m_virada: 75, m_exercito: 100, m_equipe: 50, m_paciencia: 40, m_relampago: 50, m_arsenal: 60,
  m_bandeira: 10, m_faixa_preta: 75, m_arquimago: 150,
  // 📨 Convites e 🏆 conquistas de conquistas (pedido do dono, 02/12/2026; valores propostos, o dono pode ajustar).
  m_convite1: 100, m_convite5: 300, m_convite10: 600,
  m_comeco: 20, m_metade: 400, m_fim: 1_000,
};
const onyraDe = (id: string) => ONYRA_DAS_CONQUISTAS[id] ?? 0;

/** Conquista de contagem: o id fica "<prefixo><meta>" (os 15 primeiros ids não mudam: quem já ganhou continua com eles). */
const cq = (prefixo: string, acao: Acao, meta: number, nome: string, emoji: string, texto: string): Conquista =>
  ({ id: `${prefixo}${meta}`, nome, emoji, texto: `${meta.toLocaleString("pt-BR")} ${texto}`, acao, meta, onyra: onyraDe(`${prefixo}${meta}`) });
const mc = (marco: GrupoDeMarco, id: string, nome: string, emoji: string, texto: string): Conquista => ({ id, nome, emoji, texto, meta: 1, marco, onyra: onyraDe(id) });
const nv = (meta: number, nome: string, emoji: string): Conquista => ({ id: `nivel${meta}`, nome, emoji, texto: `Nível ${meta}`, nivel: meta, meta, onyra: onyraDe(`nivel${meta}`) });

/**
 * 55 conquistas em escada por ação (pedido do dono, 26/11/2026: "no mínimo 50, nem que seja só mudança numérica"). O TOPO de cada
 * escada leva ~1 ano de jogo ativo (pedido do dono): RP ~20/dia, turnos ~6/semana, compras ~2/dia, cozinha ~1/dia, viagens,
 * presentes e capricho ~3/semana, posts ~2/semana. Os degraus do começo continuam rápidos.
 */
export const CONQUISTAS_LISTA: readonly Conquista[] = [
  // ✍️ RP
  cq("rp", "rp", 10, "Primeiras linhas", "✏️", "mensagens de RP"),
  cq("rp", "rp", 100, "Pegando o ritmo", "📝", "mensagens de RP"),
  cq("rp", "rp", 500, "Contador(a) de histórias", "📖", "mensagens de RP"),
  cq("rp", "rp", 1_000, "Roteirista", "🎬", "mensagens de RP"),
  cq("rp", "rp", 2_000, "Romancista", "🖋️", "mensagens de RP"),
  cq("rp", "rp", 3_500, "Lenda do RP", "📚", "mensagens de RP"),
  cq("rp", "rp", 5_000, "Autor(a) consagrado(a)", "🏛️", "mensagens de RP"),
  cq("rp", "rp", 7_000, "Voz de Midara", "🌌", "mensagens de RP"),
  // 💼 Trabalho
  cq("turno", "turno", 1, "Primeiro expediente", "🪪", "turno"),
  cq("turno", "turno", 10, "Trabalhador(a)", "💼", "turnos"),
  cq("turno", "turno", 50, "Batendo ponto", "⏰", "turnos"),
  cq("turno", "turno", 100, "Veterano(a) da firma", "🗂️", "turnos"),
  cq("turno", "turno", 200, "Funcionário(a) do mês", "🏆", "turnos"),
  cq("turno", "turno", 300, "Pilar da empresa", "🏢", "turnos"),
  cq("bom", "turno_bom", 10, "Bom de serviço", "👍", "turnos Bom ou Excelente"),
  cq("bom", "turno_bom", 25, "Caprichoso(a)", "⭐", "turnos Bom ou Excelente"),
  cq("bom", "turno_bom", 100, "Exemplo da equipe", "🌟", "turnos Bom ou Excelente"),
  cq("bom", "turno_bom", 200, "Perfeccionista", "💫", "turnos Bom ou Excelente"),
  // 🎓 Estudos
  cq("aula", "aula", 1, "Primeiro dia de aula", "🎒", "aula"),
  cq("aula", "aula", 20, "Estudioso(a)", "🎓", "aulas"),
  cq("aula", "aula", 100, "Rato de biblioteca", "📚", "aulas"),
  cq("aula", "aula", 200, "Mestre dos cadernos", "🧠", "aulas"),
  // 💝 Presentes
  cq("presente", "presente", 1, "Primeiro mimo", "🎀", "presente dado"),
  cq("presente", "presente", 10, "Coração generoso", "💝", "presentes dados"),
  cq("presente", "presente", 50, "Papai Noel de Midara", "🎁", "presentes dados"),
  cq("presente", "presente", 150, "Pura generosidade", "💖", "presentes dados"),
  // 🍳 Cozinha
  cq("cozinha", "cozinhar", 1, "Primeira panela", "🥄", "prato cozinhado"),
  cq("cozinha", "cozinhar", 20, "Mão na massa", "🍳", "pratos cozinhados"),
  cq("cozinha", "cozinhar", 100, "Cozinheiro(a) de mão cheia", "🍲", "pratos cozinhados"),
  cq("cozinha", "cozinhar", 300, "Banquete em casa", "🍱", "pratos cozinhados"),
  cq("capricho", "capricho", 1, "Com carinho", "🧁", "prato com capricho"),
  cq("capricho", "capricho", 10, "Chef de verdade", "👩‍🍳", "pratos com capricho"),
  cq("capricho", "capricho", 50, "Estrela da cozinha", "🌟", "pratos com capricho"),
  cq("capricho", "capricho", 150, "Mestre-cuca", "🍣", "pratos com capricho"),
  // 🛍️ Compras
  cq("compra", "compra", 1, "Primeira compra", "🛒", "compra"),
  cq("compra", "compra", 50, "Cliente da casa", "🧾", "compras"),
  cq("compra", "compra", 150, "Freguês(a) fiel", "🛍️", "compras"),
  cq("compra", "compra", 350, "Rei/rainha do shopping", "💳", "compras"),
  cq("compra", "compra", 700, "Consumista assumido(a)", "💸", "compras"),
  // 🚆 Viagem
  cq("viagem", "viagem", 1, "Pé na estrada", "🎫", "viagem"),
  cq("viagem", "viagem", 10, "Cidadão(ã) do mundo", "🗾", "viagens"),
  cq("viagem", "viagem", 50, "Mochileiro(a)", "🧭", "viagens"),
  cq("viagem", "viagem", 150, "Passaporte carimbado", "✈️", "viagens"),
  // 📸 MiGram
  cq("post", "post", 1, "Primeiro clique", "📷", "post no MiGram"),
  cq("post", "post", 10, "Criador(a) de conteúdo", "📸", "posts no MiGram"),
  cq("post", "post", 40, "Feed impecável", "🖼️", "posts no MiGram"),
  cq("post", "post", 100, "Celebridade do MiGram", "🤳", "posts no MiGram"),
  // 🌱 Nível
  nv(5, "Chegando na cidade", "🌿"),
  nv(10, "Veterano(a) em formação", "🌱"),
  nv(15, "Rosto conhecido", "🍀"),
  nv(20, "Morador(a) de raiz", "🌳"),
  nv(25, "Figura conhecida", "🌸"),
  nv(30, "Referência da cidade", "🏮"),
  nv(40, "Lenda viva", "🔥"),
  nv(50, "Lenda de Midara", "👑"),
  // ⭐ Marcos da vida (pedido do dono, 26/11/2026: "tenha um filho", "se case", "se torne CEO"...): conferidos em marcos.ts.
  mc("familia", "m_amizade", "Primeira amizade", "🤝", "Faça uma amizade"),
  mc("familia", "m_melhores", "Melhores amigos", "🫶", "Chegue a 600 de afinidade numa amizade"),
  mc("familia", "m_namoro", "Primeiro namoro", "💑", "Comece um namoro"),
  mc("familia", "m_noivado", "Noivado", "💟", "Fique noivo(a)"),
  mc("familia", "m_casamento", "Se case", "💒", "Case-se"),
  mc("familia", "m_coracoes", "Coração cheio", "💗", "Chegue aos 10 corações com alguém"),
  mc("familia", "m_ship", "Ship famoso", "💘", "Seja shippado(a) por 5 pessoas"),
  mc("familia", "m_filho", "Tenha um filho", "👶", "Tenha um filho"),
  mc("familia", "m_troca", "Nova geração", "🔄", "Troque de personagem (assuma um filho)"),
  mc("carreira", "m_emprego", "Primeiro emprego", "🪪", "Seja contratado(a)"),
  mc("carreira", "m_promocao", "Promovido(a)", "📈", "Seja promovido(a)"),
  mc("carreira", "m_ceo", "Se torne CEO", "👑", "Vire o(a) CEO de uma empresa"),
  mc("carreira", "m_dois", "Jornada dupla", "🔁", "Tenha dois empregos"),
  mc("carreira", "m_tecnico", "Técnico(a) formado(a)", "🛠️", "Conclua um curso técnico"),
  mc("carreira", "m_faculdade", "Diploma na mão", "🎓", "Forme-se na faculdade"),
  mc("patrimonio", "m_apartamento", "Casa própria", "🏢", "Compre um apartamento"),
  mc("patrimonio", "m_casa", "Lar doce lar", "🏡", "Compre uma casa"),
  mc("patrimonio", "m_mansao", "Vida de mansão", "🏰", "Compre uma mansão"),
  mc("patrimonio", "m_veiculo", "Primeiro veículo", "🚗", "Tenha um veículo"),
  mc("patrimonio", "m_aeronave", "Dono(a) dos céus", "🛩️", "Tenha um helicóptero ou um jato"),
  mc("patrimonio", "m_milhao", "Primeiro milhão", "💰", "Junte M¥ 1.000.000 (carteira, conta e investido)"),
  mc("vida", "m_ginga", "Celular de ponta", "📳", "Tenha o Celular Ginga"),
  mc("vida", "m_investidor", "Investidor(a)", "📊", "Tenha dinheiro investido"),
  mc("vida", "m_quitou", "Nome limpo", "✅", "Quite um empréstimo"),
  mc("vida", "m_luxo", "Toque de luxo", "♦️", "Equipe um acessório de luxo"),
  mc("vida", "m_visual", "Visual completo", "🎀", "Equipe 3 acessórios"),
  // ⚔️ Lutas: escadas (lutas e vitórias) e momentos, dados no fim da luta (luta-discord.ts, `conquistasDaLuta`).
  cq("luta", "luta", 1, "Primeira briga", "🥊", "luta"),
  cq("luta", "luta", 10, "Brigão(ona)", "⚔️", "lutas"),
  cq("luta", "luta", 50, "Casca grossa", "🛡️", "lutas"),
  cq("luta", "luta", 150, "Veterano(a) de guerra", "🎖️", "lutas"),
  cq("vitoria", "vitoria", 1, "Primeira vitória", "🏅", "vitória"),
  cq("vitoria", "vitoria", 10, "Invicto(a) na rua", "🥇", "vitórias"),
  cq("vitoria", "vitoria", 50, "Campeão(ã) do bairro", "🏆", "vitórias"),
  cq("vitoria", "vitoria", 100, "Lenda dos ringues", "👊", "vitórias"),
  mc("luta", "m_por_um_fio", "Por um fio", "❤️‍🩹", "Vença uma luta com 1 de vida"),
  mc("luta", "m_intocavel", "Intocável", "✨", "Vença uma luta sem perder vida"),
  mc("luta", "m_virada", "Virada épica", "🔄", "Vença depois de ficar abaixo de 20% da vida"),
  mc("luta", "m_exercito", "Exército de um(a) só", "🦸", "Vença sozinho(a) contra 2 ou mais"),
  mc("luta", "m_equipe", "Trabalho em equipe", "👥", "Vença uma luta 4 contra 4"),
  mc("luta", "m_paciencia", "Xadrez lento", "rp:luta_assincrono", "Vença uma luta assíncrona"),
  mc("luta", "m_relampago", "Nocaute relâmpago", "rp:luta_ao_vivo", "Vença por nocaute nas 2 primeiras rodadas"),
  mc("luta", "m_arsenal", "Arsenal completo", "🧰", "Use arma, técnica e feitiço na mesma luta"),
  mc("luta", "m_bandeira", "Bandeira branca", "rp:luta_render", "Renda-se numa luta"),
  mc("luta", "m_faixa_preta", "Faixa preta", "rp:estilo_jiu_jitsu", "Deixe uma técnica Dominada"),
  mc("luta", "m_arquimago", "Arquimago(a)", "rp:mag_mestre", "Chegue a Mestre numa escola de magia"),
  // 📨 Convidar amigos (convites.ts): o amigo conta quando o personagem dele chega ao nível 3.
  mc("amigos", "m_convite1", "Convidando amigos", "📨", "Convide 1 amigo e veja ele chegar ao nível 3"),
  mc("amigos", "m_convite5", "Formando grupos!", "👥", "Convide 5 amigos e vejam eles chegarem ao nível 3"),
  mc("amigos", "m_convite10", "Influencer", "🌟", "Convide 10 amigos e vejam eles chegarem ao nível 3 (+ Dote especial Influencer)"),
  // 🏆 Conquistas de conquistas: contam TODAS, as de convite e estas três incluídas (marcos.ts, `REGRAS_DA_COLECAO`).
  mc("colecao", "m_comeco", "O Começo", "🌱", "Faça uma conquista"),
  mc("colecao", "m_metade", "Início do fim", "⏳", "Conclua 50% das conquistas"),
  mc("colecao", "m_fim", "O Fim?", "🏁", "Conclua 100% das conquistas"),
];

/** Liga as conquistas que chegaram (com o nível atual). Devolve as NOVAS. */
export function conferirConquistas(u: string, nivel: number, agora = Date.now()): Conquista[] {
  const vida = contagemDaVida(u);
  const tem = CONQUISTAS.pegar(u) ?? {};
  const novas = CONQUISTAS_LISTA.filter((c) => !c.marco && !tem[c.id] && (c.nivel ? nivel >= c.nivel : (vida[c.acao!] ?? 0) >= c.meta));
  if (novas.length) transacao(() => {
    CONQUISTAS.gravar(u, { ...tem, ...Object.fromEntries(novas.map((c) => [c.id, agora])) });
    pagarConquistas(u, novas);
  });
  return novas;
}
/** Dá conquistas pelo id (marcos), uma vez. Devolve as que eram novas. */
export function ganharConquistas(u: string, ids: string[], agora = Date.now()): Conquista[] {
  const tem = CONQUISTAS.pegar(u) ?? {};
  const novas = CONQUISTAS_LISTA.filter((c) => ids.includes(c.id) && !tem[c.id]);
  if (novas.length) transacao(() => {
    CONQUISTAS.gravar(u, { ...tem, ...Object.fromEntries(novas.map((c) => [c.id, agora])) });
    pagarConquistas(u, novas);
  });
  return novas;
}
/** Ao ligar: paga a Onyra das conquistas ganhas antes dela existir (uma vez: o `pagas` impede repetir). Devolve o total. */
export function pagarConquistasAntigas(): number {
  let total = 0;
  for (const [u, tem] of CONQUISTAS.todos()) total += pagarConquistas(u, CONQUISTAS_LISTA.filter((c) => tem[c.id]));
  return total;
}
export const conquistasDe = (u: string) => CONQUISTAS_LISTA.filter((c) => CONQUISTAS.pegar(u)?.[c.id]);
/** Os grupos da tela (uma linha por grupo: o que já tem e a próxima). */
export const GRUPOS_DE_CONQUISTA: readonly { nome: string; emoji: string; de: (c: Conquista) => boolean }[] = [
  { nome: "RP", emoji: "✍️", de: (c) => c.acao === "rp" },
  { nome: "Trabalho", emoji: "💼", de: (c) => c.acao === "turno" },
  { nome: "Turnos caprichados", emoji: "⭐", de: (c) => c.acao === "turno_bom" },
  { nome: "Estudos", emoji: "🎓", de: (c) => c.acao === "aula" },
  { nome: "Presentes", emoji: "💝", de: (c) => c.acao === "presente" },
  { nome: "Cozinha", emoji: "🍳", de: (c) => c.acao === "cozinhar" },
  { nome: "Com capricho", emoji: "👩‍🍳", de: (c) => c.acao === "capricho" },
  { nome: "Compras", emoji: "🛍️", de: (c) => c.acao === "compra" },
  { nome: "Viagens", emoji: "🗾", de: (c) => c.acao === "viagem" },
  { nome: "MiGram", emoji: "📸", de: (c) => c.acao === "post" },
  { nome: "Nível", emoji: "🌱", de: (c) => !!c.nivel },
  { nome: "Família e amor", emoji: "💞", de: (c) => c.marco === "familia" },
  { nome: "Carreira e estudo", emoji: "🏢", de: (c) => c.marco === "carreira" },
  { nome: "Patrimônio", emoji: "🏠", de: (c) => c.marco === "patrimonio" },
  { nome: "Vida", emoji: "🌟", de: (c) => c.marco === "vida" },
  { nome: "Lutas", emoji: "⚔️", de: (c) => c.acao === "luta" || c.acao === "vitoria" || c.marco === "luta" },
  { nome: "Amigos", emoji: "📨", de: (c) => c.marco === "amigos" },
  { nome: "Colecionador(a)", emoji: "🏆", de: (c) => c.marco === "colecao" },
];
