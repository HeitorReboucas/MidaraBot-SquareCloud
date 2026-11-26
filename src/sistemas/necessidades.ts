// FOME e SEDE do personagem (Saúde, pedido do dono, 25/11/2026). Vão de 0 a 100 e CAEM com o tempo
// (a sede mais rápido); comer e beber (botão Consumir da mochila) enchem.
//
//   abaixo de 25   → debuff Fome / Sede
//   em 0           → Inanição / Desidratação
//   24 h em 0      → Doença (fica até tomar Remédio)
//
// Sem rotina rodando: o valor é CALCULADO quando alguém olha, a partir de `em` (última conta). Reiniciar
// o bot não perde nem acelera nada. Coleção "necessidades", id = id do usuário (o dono da ficha).
//
// ENERGIA (moradia, pedido do dono, 25/11/2026): também de 0 a 100; DESCANSAR (cama de casa, quarto de
// hotel, dormitório) enche. Cai com a queda ligada (zera em 40 h); abaixo de 25, Cansaço; em 0, Exaustão.
// Café e energético tiram o Cansaço por algumas horas. Ficha antiga sem o campo começa cheia.
// Os debuffs ainda não tiram pontos de rolagem: isso liga quando as rolagens/combate chegarem
// (`penalidade` já diz quanto).

import { colecao } from "../data/banco.ts";
import type { ItemDoCatalogo } from "../data/itens.ts";
import { barra } from "../ui/container.ts";

export interface Necessidades {
  fome: number;
  sede: number;
  /** Energia (descanso). Ausente = cheia (contas de antes dela). */
  energia?: number;
  /** Quando os valores acima foram calculados (ms). */
  em: number;
  /** Desde quando a fome OU a sede está em 0 (ms). */
  zeroDesde?: number;
  /** Doença: vem de 24 h com fome ou sede em 0; só o Remédio cura. */
  doente?: boolean;
  /** Sem Cansaço até (ms): café e energético (o sono, quando existir, usa). */
  semCansacoAte?: number;
}

export const NECESSIDADES = colecao<Necessidades>("necessidades");

export const MAXIMO = 100;
/** Quanto cai por hora: a fome zera em 50 h, a sede em ~33 h. */
export const QUEDA_POR_HORA = { fome: 2, sede: 3, energia: 2.5 } as const;
/**
 * DESLIGADA a pedido do dono (25/11/2026): por enquanto fome e sede NÃO caem com o tempo (só mudam
 * comendo e bebendo). Para religar: `true`. A conta da queda continua aqui e nos testes.
 */
export const QUEDA_LIGADA = false;
export type Queda = { fome: number; sede: number; energia?: number };
const SEM_QUEDA: Queda = { fome: 0, sede: 0, energia: 0 };
/** A taxa em uso agora (zero enquanto a queda estiver desligada). */
export const quedaAtual = (): Queda => (QUEDA_LIGADA ? QUEDA_POR_HORA : SEM_QUEDA);
export const LIMITE_DEBUFF = 25;
export const HORAS_ATE_DOENCA = 24;
const HORA = 60 * 60 * 1000;

const limitar = (n: number) => Math.max(0, Math.min(MAXIMO, Math.round(n * 10) / 10));

/** Quem nunca teve conta começa cheio. */
export const novas = (agora: number): Necessidades => ({ fome: MAXIMO, sede: MAXIMO, energia: MAXIMO, em: agora });
export const energiaDe = (n: Necessidades) => n.energia ?? MAXIMO;

/** Os valores AGORA (pura: não grava). */
export function atualizar(n: Necessidades, agora: number, queda: Queda = quedaAtual()): Necessidades {
  const horas = Math.max(0, agora - n.em) / HORA;
  const fome = limitar(n.fome - queda.fome * horas);
  const sede = limitar(n.sede - queda.sede * horas);
  const energia = limitar(energiaDe(n) - (queda.energia ?? 0) * horas);
  // Quando zerou: a primeira das duas que chegou a 0 (ou o que já estava guardado).
  const zerou = (antes: number, taxa: number) => (antes <= 0 || taxa <= 0 ? n.em : n.em + (antes / taxa) * HORA);
  let zeroDesde: number | undefined;
  if (fome === 0 || sede === 0) {
    const candidatos = [fome === 0 ? zerou(n.fome, queda.fome) : Infinity, sede === 0 ? zerou(n.sede, queda.sede) : Infinity];
    zeroDesde = n.zeroDesde ?? Math.min(...candidatos);
  }
  const doente = Boolean(n.doente) || (zeroDesde !== undefined && agora - zeroDesde >= HORAS_ATE_DOENCA * HORA);
  return {
    fome, sede, energia, em: agora,
    ...(zeroDesde !== undefined ? { zeroDesde } : {}),
    ...(doente ? { doente } : {}),
    ...(n.semCansacoAte && n.semCansacoAte > agora ? { semCansacoAte: n.semCansacoAte } : {}),
  };
}

export type Consumo = { ok: true; antes: Necessidades; depois: Necessidades } | { ok: false; erro: string };

/** Comer, beber ou tomar remédio (pura). */
export function consumir(n: Necessidades, item: ItemDoCatalogo, agora: number): Consumo {
  const antes = atualizar(n, agora);
  const mexe = item.fome !== undefined || item.sede !== undefined || item.cura === "doenca";
  if (!mexe) return { ok: false, erro: `${item.emoji} ${item.nome} não é de comer nem de beber.` };
  if (item.cura === "doenca" && !antes.doente) return { ok: false, erro: "Você não está doente: guarde o remédio." };
  const fome = limitar(antes.fome + (item.fome ?? 0));
  const sede = limitar(antes.sede + (item.sede ?? 0));
  const depois: Necessidades = { fome, sede, energia: energiaDe(antes), em: agora };
  // Saiu do zero: o relógio da Doença zera. A Doença em si só o Remédio cura.
  if ((fome === 0 || sede === 0) && antes.zeroDesde !== undefined) depois.zeroDesde = antes.zeroDesde;
  if (antes.doente && item.cura !== "doenca") depois.doente = true;
  const semCansaco = item.semCansacoHoras ? agora + item.semCansacoHoras * HORA : antes.semCansacoAte;
  if (semCansaco && semCansaco > agora) depois.semCansacoAte = semCansaco;
  return { ok: true, antes, depois };
}

export type Debuff = "fome" | "inanicao" | "sede" | "desidratacao" | "cansaco" | "exaustao" | "doenca";

export const DEBUFFS: Record<Debuff, { nome: string; emoji: string; efeito: string }> = {
  fome: { nome: "Fome", emoji: "🍙", efeito: "−1 nas rolagens" },
  inanicao: { nome: "Inanição", emoji: "💀", efeito: "−3 nas rolagens; 24 h assim dá Doença" },
  sede: { nome: "Sede", emoji: "💧", efeito: "−1 nas rolagens" },
  desidratacao: { nome: "Desidratação", emoji: "🥵", efeito: "−3 nas rolagens; 24 h assim dá Doença" },
  cansaco: { nome: "Cansaço", emoji: "🥱", efeito: "−1 nas rolagens; descanse ou tome café" },
  exaustao: { nome: "Exaustão", emoji: "😵", efeito: "−3 nas rolagens até descansar" },
  doenca: { nome: "Doença", emoji: "🤒", efeito: "−2 nas rolagens até tomar Remédio" },
};

export function debuffsDe(n: Necessidades): Debuff[] {
  const d: Debuff[] = [];
  if (n.fome === 0) d.push("inanicao");
  else if (n.fome < LIMITE_DEBUFF) d.push("fome");
  if (n.sede === 0) d.push("desidratacao");
  else if (n.sede < LIMITE_DEBUFF) d.push("sede");
  const e = energiaDe(n);
  const cafe = n.semCansacoAte !== undefined && n.semCansacoAte > n.em;
  if (e === 0) d.push("exaustao");
  else if (e < LIMITE_DEBUFF && !cafe) d.push("cansaco");
  if (n.doente) d.push("doenca");
  return d;
}

/** Quanto os debuffs tiram das rolagens (para quando as rolagens/combate chegarem). */
export function penalidade(n: Necessidades): number {
  const valor: Record<Debuff, number> = { fome: 1, sede: 1, inanicao: 3, desidratacao: 3, cansaco: 1, exaustao: 3, doenca: 2 };
  return debuffsDe(n).reduce((s, d) => s + valor[d], 0);
}

/** Descansar enche a energia (pura). */
export const descansar = (n: Necessidades, agora: number): Necessidades => ({ ...atualizar(n, agora), energia: MAXIMO });
/** Grava o descanso de alguém. Devolve a energia de antes. */
export function descansarAgora(usuario: string, agora = Date.now()): number {
  const antes = necessidadesDe(usuario, agora);
  NECESSIDADES.gravar(usuario, descansar(antes, agora));
  return energiaDe(antes);
}

/** As necessidades de alguém AGORA (cria cheias na primeira vez). Não grava. */
export function necessidadesDe(usuario: string, agora = Date.now()): Necessidades {
  const salvas = NECESSIDADES.pegar(usuario);
  return salvas ? atualizar(salvas, agora) : novas(agora);
}

// ---------------- Tela ----------------

/** As duas barras e os debuffs, para a mochila e o perfil. */
export function textoDasNecessidades(n: Necessidades): string {
  const linhaDe = (emoji: string, nome: string, v: number) => `${emoji} **${nome}** ${barra(v / MAXIMO)} **${Math.floor(v)}**`;
  const debuffs = debuffsDe(n);
  return [
    linhaDe("🍙", "Fome", n.fome),
    linhaDe("💧", "Sede", n.sede),
    linhaDe("⚡", "Energia", energiaDe(n)),
    debuffs.length
      ? `-# ${debuffs.map((d) => `${DEBUFFS[d].emoji} **${DEBUFFS[d].nome}** (${DEBUFFS[d].efeito})`).join(" ・ ")}`
      : QUEDA_LIGADA ? "-# Tudo em dia. Fome, sede e energia caem com o tempo: coma, beba e descanse." : "-# Tudo em dia. Coma e beba pela mochila; descanse em casa, no hotel ou no dormitório.",
  ].join("\n");
}
