// MISSÕES (3 do dia, 2 da semana) e CONQUISTAS (selos no /perfil), pedido do dono 26/11/2026: o motivo para voltar todo
// dia. Tudo sai do que os sistemas já fazem: cada sistema chama `registrarAcao` quando a coisa acontece (RP que deu XP,
// turno, aula, presente, cozinhar, compra, viagem, post) e aqui só se conta.
//
//   - MISSÃO: sorteada por pessoa e por dia/semana (semente), só entre as que ela consegue fazer (turno pede emprego, aula
//     pede matrícula...). Cumpriu: o botão 🎁 Resgatar (tela Hoje) dá XP e Mi-Yens da RESERVA do MiBank (nada nasce).
//   - CONQUISTA: um marco na contagem da vida toda (ou no nível). Liga sozinha e fica no /perfil como selo. Não paga nada.

import { colecao, transacao } from "../data/banco.ts";
import { sorteador } from "../ui/banner.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";

export type Acao = "rp" | "turno" | "turno_bom" | "aula" | "presente" | "cozinhar" | "capricho" | "compra" | "viagem" | "post";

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

export interface Missao { id: string; acao: Acao; meta: number; texto: string; emoji: string; xp: number; ienes: number }
/** O que a pessoa consegue fazer (as missões só saem entre as possíveis). */
export interface Pode { emprego: boolean; estudo: boolean; cozinha: boolean; celular: boolean }

export const DIARIAS: readonly (Missao & { pede?: keyof Pode })[] = [
  { id: "rp5", acao: "rp", meta: 5, texto: "Escreva 5 mensagens de RP que valem XP", emoji: "✍️", xp: 60, ienes: 150 },
  { id: "rp10", acao: "rp", meta: 10, texto: "Escreva 10 mensagens de RP que valem XP", emoji: "📝", xp: 120, ienes: 250 },
  { id: "turno", acao: "turno", meta: 1, texto: "Feche um turno no trabalho", emoji: "💼", xp: 80, ienes: 200, pede: "emprego" },
  { id: "turno_bom", acao: "turno_bom", meta: 1, texto: "Faça um turno Bom ou Excelente", emoji: "⭐", xp: 100, ienes: 250, pede: "emprego" },
  { id: "aula", acao: "aula", meta: 1, texto: "Assista a uma aula", emoji: "📚", xp: 80, ienes: 200, pede: "estudo" },
  { id: "cozinhar", acao: "cozinhar", meta: 1, texto: "Cozinhe um prato em casa", emoji: "🍳", xp: 60, ienes: 150, pede: "cozinha" },
  { id: "compra", acao: "compra", meta: 1, texto: "Compre algo numa loja", emoji: "🛒", xp: 40, ienes: 100 },
  { id: "presente", acao: "presente", meta: 1, texto: "Dê um presente pelo /dar", emoji: "🎁", xp: 60, ienes: 150 },
  { id: "post", acao: "post", meta: 1, texto: "Poste uma foto no MiGram", emoji: "📸", xp: 50, ienes: 120, pede: "celular" },
];
export const SEMANAIS: readonly (Missao & { pede?: keyof Pode })[] = [
  { id: "s_rp", acao: "rp", meta: 50, texto: "Escreva 50 mensagens de RP na semana", emoji: "📖", xp: 500, ienes: 1_200 },
  { id: "s_turnos", acao: "turno", meta: 4, texto: "Feche 4 turnos na semana", emoji: "🏢", xp: 400, ienes: 1_000, pede: "emprego" },
  { id: "s_aulas", acao: "aula", meta: 4, texto: "Assista a 4 aulas na semana", emoji: "🎓", xp: 400, ienes: 1_000, pede: "estudo" },
  { id: "s_capricho", acao: "capricho", meta: 2, texto: "Cozinhe 2 pratos com capricho", emoji: "👩‍🍳", xp: 300, ienes: 800, pede: "cozinha" },
  { id: "s_presentes", acao: "presente", meta: 3, texto: "Dê 3 presentes na semana", emoji: "💝", xp: 300, ienes: 800 },
  { id: "s_viagem", acao: "viagem", meta: 2, texto: "Viaje 2 vezes na semana", emoji: "🚆", xp: 250, ienes: 600 },
];
export const POR_DIA = 3;
export const POR_SEMANA = 2;

const sortear = <T>(lista: readonly T[], n: number, semente: string) => {
  const s = sorteador(semente);
  return [...lista].map((x) => [s(), x] as const).sort((a, b) => a[0] - b[0]).slice(0, n).map(([, x]) => x);
};
const possiveis = (lista: readonly (Missao & { pede?: keyof Pode })[], pode: Pode) => lista.filter((m) => !m.pede || pode[m.pede]);

export interface MissaoAgora extends Missao { feito: number; pronta: boolean; resgatada: boolean; periodo: "d" | "s" }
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
    ...sortear(possiveis(DIARIAS, pode), POR_DIA, `missao:${u}:${dia}`).map((m) => montar(m, cd, rd, "d")),
    ...sortear(possiveis(SEMANAIS, pode), POR_SEMANA, `missao:${u}:${semana}s`).map((m) => montar(m, cs, rs, "s")),
  ];
}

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

// ---------------- Conquistas ----------------

export interface Conquista { id: string; nome: string; emoji: string; texto: string; acao?: Acao; nivel?: number; meta: number }
export const CONQUISTAS_LISTA: readonly Conquista[] = [
  { id: "rp100", nome: "Contador(a) de histórias", emoji: "📖", texto: "100 mensagens de RP", acao: "rp", meta: 100 },
  { id: "rp1000", nome: "Lenda do RP", emoji: "📚", texto: "1.000 mensagens de RP", acao: "rp", meta: 1_000 },
  { id: "turno10", nome: "Trabalhador(a)", emoji: "💼", texto: "10 turnos", acao: "turno", meta: 10 },
  { id: "turno100", nome: "Funcionário(a) do mês", emoji: "🏆", texto: "100 turnos", acao: "turno", meta: 100 },
  { id: "bom25", nome: "Caprichoso(a)", emoji: "⭐", texto: "25 turnos Bom ou Excelente", acao: "turno_bom", meta: 25 },
  { id: "aula20", nome: "Estudioso(a)", emoji: "🎓", texto: "20 aulas", acao: "aula", meta: 20 },
  { id: "presente10", nome: "Coração generoso", emoji: "💝", texto: "10 presentes dados", acao: "presente", meta: 10 },
  { id: "cozinha20", nome: "Mão na massa", emoji: "🍳", texto: "20 pratos cozinhados", acao: "cozinhar", meta: 20 },
  { id: "capricho10", nome: "Chef de verdade", emoji: "👩‍🍳", texto: "10 pratos com capricho", acao: "capricho", meta: 10 },
  { id: "compra50", nome: "Freguês(a) fiel", emoji: "🛍️", texto: "50 compras", acao: "compra", meta: 50 },
  { id: "viagem10", nome: "Cidadão(ã) do mundo", emoji: "🗾", texto: "10 viagens", acao: "viagem", meta: 10 },
  { id: "post10", nome: "Influencer", emoji: "📸", texto: "10 posts no MiGram", acao: "post", meta: 10 },
  { id: "nivel10", nome: "Veterano(a) em formação", emoji: "🌱", texto: "Nível 10", nivel: 10, meta: 10 },
  { id: "nivel25", nome: "Figura conhecida", emoji: "🌸", texto: "Nível 25", nivel: 25, meta: 25 },
  { id: "nivel50", nome: "Lenda de Midara", emoji: "👑", texto: "Nível 50", nivel: 50, meta: 50 },
];

/** Liga as conquistas que chegaram (com o nível atual). Devolve as NOVAS. */
export function conferirConquistas(u: string, nivel: number, agora = Date.now()): Conquista[] {
  const vida = contagemDaVida(u);
  const tem = CONQUISTAS.pegar(u) ?? {};
  const novas = CONQUISTAS_LISTA.filter((c) => !tem[c.id] && (c.nivel ? nivel >= c.nivel : (vida[c.acao!] ?? 0) >= c.meta));
  if (novas.length) CONQUISTAS.gravar(u, { ...tem, ...Object.fromEntries(novas.map((c) => [c.id, agora])) });
  return novas;
}
export const conquistasDe = (u: string) => CONQUISTAS_LISTA.filter((c) => CONQUISTAS.pegar(u)?.[c.id]);
