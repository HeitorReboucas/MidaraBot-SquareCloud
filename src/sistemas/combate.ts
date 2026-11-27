// ⚔️ STATUS DE COMBATE (pedido do dono, 27/11/2026: "considere o básico de um sistema de combate e já comece a fazer buffs").
// O combate e os poderes ainda não existem: aqui só os NÚMEROS, prontos para quando chegarem (o teste d20 vai somar o status).
//
//   base   = a soma dos dois atributos de cada status (STATUS_DE_COMBATE em racas.ts), pelos atributos que VALEM (ficha +
//            acessórios limpos, `atributoDe`)
//   bônus  = os pontos da raça (`combate`) + os dos acessórios limpos (EFEITO_DO_ACESSORIO em itens.ts), pelo `efeitoDe`
//   corpo  = os debuffs de agora (fome, sede, cansaço, ferido...) tiram, pela `penalidade` (a do Social só pesa onde ele entra)
//   total  = base + bônus − corpo, nunca abaixo de 0

import { STATUS_DE_COMBATE, type ChaveAtributo, type StatusDeCombate } from "../data/racas.ts";
import { atributoDe } from "./acessorios-dados.ts";
import { necessidadesDe, penalidade, vidaMaximaDe } from "./necessidades.ts";
import { efeitoDe } from "./tracos.ts";

export interface ValorDeCombate { chave: StatusDeCombate; nome: string; emoji: string; base: number; bonus: number; corpo: number; total: number }

export function statusDeCombate(u: string, agora = Date.now()): ValorDeCombate[] {
  const efeito = efeitoDe(u).combate ?? {};
  const n = necessidadesDe(u, agora);
  const vidaMax = vidaMaximaDe(u);
  return STATUS_DE_COMBATE.map((s) => {
    const base = s.de.reduce((soma, a) => soma + atributoDe(u, a), 0);
    const bonus = efeito[s.chave] ?? 0;
    // O debuff pesa uma vez por status; o que é só de um atributo (Mal cheiroso → Social) conta onde esse atributo entra.
    const atributos = [...new Set(s.de)] as ChaveAtributo[];
    const corpo = Math.max(...atributos.map((a) => penalidade(n, vidaMax, a)));
    return { chave: s.chave, nome: s.nome, emoji: s.emoji, base, bonus, corpo, total: Math.max(0, base + bonus - corpo) };
  });
}

/** "⚔️ 12 ・ 🛡️ 9 ・ ...": a linha curta do /perfil. */
export const linhaDeCombate = (u: string, agora = Date.now()) =>
  statusDeCombate(u, agora).map((v) => `${v.emoji} ${v.total}`).join(" ・ ");
