// 🥋 Os números das ARTES MARCIAIS e do ENSINO entre jogadores (docs/combate/regras-do-combate.md §4.5 e §5, aprovados pelo dono
// em 02/12/2026). Só dados e contas puras: as regras ficam em src/sistemas/artes-marciais.ts e src/sistemas/aulas.ts; a técnica na
// luta, em src/sistemas/luta-tecnica.ts.

import type { Condicao } from "./condicoes.ts";

export type Estilo = "boxe" | "muay_thai" | "kickboxing" | "karate" | "taekwondo" | "judo" | "jiu_jitsu" | "wrestling" | "sambo" | "mma";
export const ESTILOS: Record<Estilo, { nome: string; emoji: string; bonus: string }> = {
  boxe: { nome: "Boxe", emoji: "rp:estilo_boxe", bonus: "o 2º golpe de Boxe do turno custa 0 PA (combo)" },
  muay_thai: { nome: "Muay Thai", emoji: "rp:estilo_muay_thai", bonus: "joelhada e cotovelada +2 de dano" },
  kickboxing: { nome: "Kickboxing", emoji: "rp:estilo_kickboxing", bonus: "chutes têm alcance 2" },
  karate: { nome: "Karatê", emoji: "rp:estilo_karate", bonus: "+1 no acerto das técnicas de 1 PA" },
  taekwondo: { nome: "Taekwondo", emoji: "rp:estilo_taekwondo", bonus: "1× por turno, chute depois de andar ou avançar custa 1 PA a menos" },
  judo: { nome: "Judô", emoji: "rp:estilo_judo", bonus: "projeções: CD +2 para o Derrubado" },
  jiu_jitsu: { nome: "Jiu-jitsu", emoji: "rp:estilo_jiu_jitsu", bonus: "agarrão com CD +2; no chão (os dois Derrubados) +2 de dano" },
  wrestling: { nome: "Wrestling", emoji: "rp:estilo_wrestling", bonus: "Agarrar custa 0 PA, 1× por turno" },
  sambo: { nome: "Sambo", emoji: "rp:estilo_sambo", bonus: "ao Derrubar, o alvo que falha por 5+ também fica Desarmado" },
  mma: { nome: "MMA", emoji: "rp:estilo_mma", bonus: "os bônus de número dos outros estilos pela metade (dano, acerto e CD)" },
};

/** Como a técnica age. `exige`: o que precisa estar valendo no alvo. `chute`/`projecao`: para os bônus dos estilos. */
export interface Tecnica {
  nome: string;
  emoji: string;
  /** null = técnica de todos os estilos (Agarrar). */
  estilo: Estilo | null;
  pa: number;
  /** null = sem dano (só o efeito). */
  base: number | null;
  efeito: string;
  condicao?: Condicao;
  /** Turnos da condição (sem: a duração da própria condição). */
  turnos?: number;
  /** Na própria pessoa, sem rolagem (Kiai). */
  emSi?: boolean;
  /** Sem rolagem de acerto: só a resistência do alvo (Agarrar). */
  semAcerto?: boolean;
  exige?: "agarrado" | "agarrado_e_derrubado" | "derrubado";
  critico19?: boolean;
  chute?: boolean;
  projecao?: boolean;
  /** Suplex: solta o agarrão e derruba sem teste. */
  suplex?: boolean;
}

export const TECNICAS: Record<string, Tecnica> = {
  jab: { nome: "Jab", emoji: "rp:tec_soco", estilo: "boxe", pa: 1, base: 4, efeito: "rápido e leve" },
  direto: { nome: "Direto", emoji: "rp:tec_soco", estilo: "boxe", pa: 2, base: 9, efeito: "o soco cheio" },
  gancho: { nome: "Gancho", emoji: "rp:tec_soco", estilo: "boxe", pa: 2, base: 10, efeito: "crítico com 19-20", critico19: true },
  joelhada: { nome: "Joelhada", emoji: "rp:tec_joelho_cotovelo", estilo: "muay_thai", pa: 2, base: 10, efeito: "só no agarrão (agarrando ou agarrado)", exige: "agarrado" },
  cotovelada: { nome: "Cotovelada", emoji: "rp:tec_joelho_cotovelo", estilo: "muay_thai", pa: 1, base: 6, efeito: "Sangrando (CD)", condicao: "sangrando" },
  chute_baixo: { nome: "Chute baixo", emoji: "rp:tec_chute", estilo: "kickboxing", pa: 1, base: 5, efeito: "Lento 1 turno (CD)", condicao: "lento", turnos: 1, chute: true },
  chute_alto: { nome: "Chute alto", emoji: "rp:tec_chute", estilo: "kickboxing", pa: 2, base: 11, efeito: "o chute forte", chute: true },
  seiken: { nome: "Soco reto (Seiken)", emoji: "rp:tec_soco", estilo: "karate", pa: 1, base: 5, efeito: "o soco do karatê" },
  kiai: { nome: "Kiai", emoji: "rp:tec_kiai", estilo: "karate", pa: 1, base: null, efeito: "Focado em si por 1 turno", condicao: "focado", turnos: 1, emSi: true },
  chute_giratorio: { nome: "Chute giratório", emoji: "rp:tec_chute", estilo: "taekwondo", pa: 3, base: 14, efeito: "o chute mais forte", chute: true },
  osoto_gari: { nome: "Osoto-gari", emoji: "rp:tec_projecao", estilo: "judo", pa: 2, base: 6, efeito: "projeção: Derrubado (CD)", condicao: "derrubado", projecao: true },
  agarrar: { nome: "Agarrar", emoji: "rp:tec_agarrao", estilo: null, pa: 1, base: null, efeito: "Agarrado (resiste com Corpo)", condicao: "agarrado", semAcerto: true },
  chave_de_braco: { nome: "Chave de braço", emoji: "rp:tec_finalizacao", estilo: "jiu_jitsu", pa: 2, base: 7, efeito: "no agarrado; Desarmado (CD)", condicao: "desarmado", exige: "agarrado" },
  estrangulamento: { nome: "Estrangulamento", emoji: "rp:tec_finalizacao", estilo: "jiu_jitsu", pa: 3, base: 12, efeito: "no agarrado e Derrubado; Fraco 2 turnos (CD)", condicao: "fraco", turnos: 2, exige: "agarrado_e_derrubado" },
  suplex: { nome: "Suplex", emoji: "rp:tec_projecao", estilo: "wrestling", pa: 3, base: 12, efeito: "solta o agarrão e Derruba (sem teste)", exige: "agarrado", suplex: true },
  leg_lock: { nome: "Leg lock", emoji: "rp:tec_finalizacao", estilo: "sambo", pa: 2, base: 8, efeito: "Lento 2 turnos (CD)", condicao: "lento", turnos: 2 },
  ground_and_pound: { nome: "Ground and pound", emoji: "rp:tec_soco", estilo: "mma", pa: 2, base: 9, efeito: "só no Derrubado", exige: "derrubado" },
};
export type IdDaTecnica = keyof typeof TECNICAS;

/** Domínio da técnica: Aprendida → Treinada (20 usos, +1 acerto) → Dominada (50 usos, +1 acerto e CD +1). */
export const GRAUS_DA_TECNICA = [
  { nome: "Aprendida", usos: 0, acerto: 0, cd: 0 },
  { nome: "Treinada", usos: 20, acerto: 1, cd: 0 },
  { nome: "Dominada", usos: 50, acerto: 2, cd: 1 },
] as const;
export const grauDaTecnica = (usos: number) => (usos >= 50 ? 2 : usos >= 20 ? 1 : 0);
/** Usos que contam por dia (somando as técnicas), em lutas que valem. */
export const USOS_POR_DIA = 10;
/** CD de técnica = 10 + domínio (0-2) + ⌊Ataque ÷ 5⌋ (o bônus do estilo soma por cima). */
export const cdDaTecnica = (grau: number, ataque: number) => 10 + grau + Math.floor(ataque / 5);

/** Bônus de número dos estilos (o MMA leva a metade, arredondada para baixo). */
export const BONUS = { muayDano: 2, karateAcerto: 1, judoCd: 2, jiuCd: 2, jiuDanoNoChao: 2, alcanceDoChute: 2, sambaMargem: 5 } as const;

// ---------------- 🏋️ Dojô ----------------

/** Aula de técnica no dojô pelo PA dela (antes do fator do dojô). */
export const PRECO_DA_TECNICA: Record<number, number> = { 1: 300, 2: 500, 3: 800 };
export const FAIXA_DO_DOJO = [0.85, 1.3] as const;
export const AULAS_DE_DOJO_POR_DIA = 2;
/** Trocar de estilo principal (o domínio das técnicas do antigo volta a Aprendida). */
export const TROCA_DE_ESTILO = 2_000;

export interface Dojo { id: string; nome: string; emoji: string; cidade: string; empresa: string }
/** Academia nova que vira dojô entra aqui. */
/** 🏋️ Instrutor(a) de dojô (emprego): aula de técnica 25% mais barata e ensina 2 técnicas. */
export const DESCONTO_DO_INSTRUTOR = 0.25;
/** ✨ Técnica própria: nível do personagem (nome e descrição dele sobre o molde de uma técnica que ele sabe). */
export const NIVEL_DA_TECNICA_PROPRIA = 30;
/** Treino no dojô (minigame da academia, Corpo): usos a mais na técnica treinada pelo placar, 1× por dia. */
export const TREINO_DO_DOJO = { excelente: 3, bom: 3, raspando: 1, mal: 0 } as const;

export const DOJOS: readonly Dojo[] = [
  { id: "polaris", nome: "Academia Polaris", emoji: "🏋️", cidade: "sapporo", empresa: "academia" },
];
const semente = (id: string) => {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (h % 1000) / 999;
};
export const fatorDoDojo = (id: string) => FAIXA_DO_DOJO[0] + semente(id) * (FAIXA_DO_DOJO[1] - FAIXA_DO_DOJO[0]);
export const precoNoDojo = (d: Dojo, t: Tecnica) => Math.round((PRECO_DA_TECNICA[t.pa] ?? 0) * fatorDoDojo(d.id) / 10) * 10;

// ---------------- 🧑‍🏫 Jogador ensina jogador (magia e técnica) ----------------

/** O professor escolhe entre 50% e 200% do preço do NPC; 90% para ele, 10% para a reserva. */
export const FAIXA_DO_PROFESSOR = [0.5, 2] as const;
export const PARTE_DO_PROFESSOR = 0.9;
/** A aula: 3 trocas de RP (cada um respondendo ao outro em até 10 min); sem fechar em 2 h, o dinheiro volta. */
export const TROCAS_DA_AULA = 3;
export const JANELA_DA_AULA_MS = 10 * 60 * 1000;
export const AULA_VALE_MS = 2 * 60 * 60 * 1000;
/** O convite espera isto pelo aluno. */
export const CONVITE_DA_AULA_MS = 10 * 60 * 1000;
export const LIMITES_DA_AULA = { professor: 3, magia: 1, tecnica: 2 } as const;
/** Falha sem dom com professor jogador (pelo degrau do professor). Falhou: tenta de novo em 3 dias. */
export const FALHA_COM_PROFESSOR: Record<number, number> = { 2: 0.35, 3: 0.25, 4: 0.15 };
export const ESPERA_DEPOIS_DA_FALHA_MS = 3 * 24 * 60 * 60 * 1000;
/** O degrau Mestre só é ensinado por quem é Mestre há 30 dias. */
export const MESTRE_HA_MS = 30 * 24 * 60 * 60 * 1000;
/** Afinidade da aula entre dois jogadores (fonte "aula"). */
export const AFINIDADE_DA_AULA = 10;
