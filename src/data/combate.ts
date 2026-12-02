// ⚔️ Os NÚMEROS do combate (docs/combate/regras-do-combate.md, aprovado pelo dono em 01/12/2026). Tudo que o motor, as telas e
// os guias usam vem daqui: número de combate digitado em outro lugar é bug (regra §A das regras de balanceamento).
// Regra que todo número novo segue: a magia escala com Foco ÷ 3 e o físico com Ataque ÷ 2 + nível ÷ 4; coisa maior multiplica a
// BASE, nunca mexe no divisor.

/** 💧 Mana = MANA_BASE + 2 × Mental + ⌊nível ÷ 5⌋ (cheia no começo da luta). */
export const MANA_BASE = 20;
export const MANA_POR_MENTAL = 2;
/** +2 de mana no começo de cada turno seu, até o máximo. */
export const MANA_POR_TURNO = 2;

/** PA por turno: 3; 4 a partir do nível 20 se Destreza + Mental de POTENCIAL ≥ 12; 5 a partir do 40 se ≥ 18. */
export const PA_POR_NIVEL = [
  { nivel: 1, pa: 3, potencial: 0 },
  { nivel: 20, pa: 4, potencial: 12 },
  { nivel: 40, pa: 5, potencial: 18 },
] as const;

/** Dano físico = base + BONUS_FISICO + ⌊nível ÷ NIVEIS_POR_DANO⌋ + Ataque ÷ 2 − redução. */
export const BONUS_FISICO = 3;
export const NIVEIS_POR_DANO = 4;
/** Dano de magia = base + Foco ÷ DIVISOR_DO_FOCO − redução contra magia. */
export const DIVISOR_DO_FOCO = 3;
/** O acerto é d20 + status ≥ DEFESA_BASE + Esquiva (ou Defesa, em bloqueio). */
export const DEFESA_BASE = 10;
/** 20 natural que acerta: dano × CRITICO. */
export const CRITICO = 1.5;

/** 👊 Ataque básico desarmado: 2 PA, base 3. */
export const ATAQUE_BASICO = { pa: 2, base: 3 } as const;
/** 🛡️ Defender: 1 PA, +2 Defesa e +2 Esquiva até a sua próxima vez (quem perde o prazo também fica assim, sem gastar PA). */
export const DEFENDER = { pa: 1, bonus: 2 } as const;
/** 🧱 Bloquear (postura): o atacante usa a Defesa no lugar da Esquiva e o dano que passa cai 2. */
export const BLOQUEIO_REDUZ = 2;
/** ↩️ Contra-atacar (postura): golpe corpo a corpo que errou devolve um ataque básico de graça, −2 no acerto, 1× por rodada. */
export const CONTRA_ATAQUE_ACERTO = -2;
/** Andar: 1 PA por casa; terreno difícil e água custam 2. 🏃 Avançar: 2 casas em linha por 1 PA, 1× por turno. */
export const PA_POR_CASA = { livre: 1, dificil: 2, agua: 2 } as const;
export const AVANCAR = { pa: 1, casas: 2 } as const;

/** Distância inicial (em casas) entre os dois lados no começo da luta. */
export const DISTANCIA_INICIAL = 5;
/** Teto de rodadas: acabou, vence a maior % de vida; diferença menor que isto = empate. */
export const RODADAS_MAXIMAS = 20;
export const EMPATE_ABAIXO_DE = 0.05;
/** Prazos: turno ao vivo, turno assíncrono (eventos), resposta ao desafio. */
export const PRAZO_AO_VIVO_MS = 90 * 1000;
export const PRAZO_ASSINCRONO_MS = 12 * 60 * 60 * 1000;
export const PRAZO_DO_DESAFIO_MS = 10 * 60 * 1000;
/** Grupo: até 4 de cada lado (fase 6). */
export const MAXIMO_POR_LADO = 4;
/**
 * Times de até 4 cores ou todos contra todos (cada um é um lado), até 8 na luta (02/12/2026: "ter times limitados nas lutas
 * não é a melhor das ideias, tipo se quiserem fazer um todos vs todos").
 */
export const MAXIMO_DE_TIMES = 4;
export const MAXIMO_NA_LUTA = 8;
/** Lutar do MESMO lado: afinidade por luta que vale (fonte "luta", teto do dia em afinidade.ts). */
export const AFINIDADE_DE_LUTAR_JUNTO = 15;
/** Turnos perdidos seguidos que viram rendição. */
export const TURNOS_PERDIDOS_PARA_RENDER = 2;

/** O corpo paga a luta: esforço = PA gastos × isto (uma luta de ~8 rodadas ≈ um turno de trabalho). */
export const ESFORCO_POR_PA = 5;

/** Prêmio (prática, missão, conquista, ranking) só com até esta diferença de nível... */
export const DIFERENCA_PARA_PREMIO = 15;
/** ...e até tantas lutas por dia contra a mesma pessoa. */
export const LUTAS_COM_PREMIO_POR_DIA = 3;

// ---------------- Contas puras ----------------

export const manaMaxima = (mental: number, nivel: number) => MANA_BASE + MANA_POR_MENTAL * mental + Math.floor(nivel / 5);

/** PA por turno pelo nível e pela soma do potencial de Destreza + Mental. */
export function paPorTurno(nivel: number, potencialDestrezaMental: number): number {
  let pa = PA_POR_NIVEL[0].pa as number;
  for (const p of PA_POR_NIVEL) if (nivel >= p.nivel && potencialDestrezaMental >= p.potencial) pa = p.pa;
  return pa;
}

/** Dano de um golpe físico (mínimo 1, para baixo). */
export const danoFisico = (base: number, nivel: number, ataque: number, reducao = 0) =>
  Math.max(1, Math.floor(base + BONUS_FISICO + Math.floor(nivel / NIVEIS_POR_DANO) + ataque / 2 - reducao));

/** Dano de um feitiço (mínimo 1, para baixo). */
export const danoMagico = (base: number, foco: number, reducao = 0) => Math.max(1, Math.floor(base + foco / DIVISOR_DO_FOCO - reducao));

/** O resultado de um d20 contra a defesa: 1 erra sempre; 20 que acerta é crítico. */
export function rolagem(d20: number, bonus: number, defesa: number): { acertou: boolean; critico: boolean; total: number; alvo: number } {
  const total = d20 + bonus;
  const alvo = DEFESA_BASE + defesa;
  const acertou = d20 !== 1 && total >= alvo;
  return { acertou, critico: acertou && d20 === 20, total, alvo };
}
