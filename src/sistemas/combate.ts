// ⚔️ STATUS DE COMBATE (pedido do dono, 27/11/2026: "considere o básico de um sistema de combate e já comece a fazer buffs").
// O combate e os poderes ainda não existem: aqui só os NÚMEROS, prontos para quando chegarem (o teste d20 vai somar o status).
//
//   base   = a soma dos dois atributos de cada status (STATUS_DE_COMBATE em racas.ts), pelos atributos que VALEM (ficha +
//            acessórios limpos, `atributoDe`)
//   bônus  = os pontos da raça (`combate`) + os dos acessórios limpos (EFEITO_DO_ACESSORIO em itens.ts), pelo `efeitoDe`
//   corpo  = os debuffs de agora (fome, sede, cansaço, ferido...) tiram, pela `penalidade` (a do Social só pesa onde ele entra)
//   total  = base + bônus − corpo, nunca abaixo de 0
//   Destino e Dotes (30/11/2026): o debuff tira o que vale para a pessoa (`penalidadeDe`: Espírito Inabalável, Vontade de Ferro,
//   Instinto de Combate...), e o Desafiante do Destino ganha +3 em todos com algum debuff ou a vida abaixo de 50% (no bônus).

import { STATUS_DE_COMBATE, type ChaveAtributo, type StatusDeCombate } from "../data/racas.ts";
import { atributoDe } from "./acessorios-dados.ts";
import { debuffsDe, necessidadesDe, penalidadeDe, vidaDe, vidaMaximaDe, VIDA_EM_APUROS } from "./necessidades.ts";
import { temEspecial } from "./especiais.ts";
import { efeitoDe } from "./tracos.ts";

export interface ValorDeCombate { chave: StatusDeCombate; nome: string; emoji: string; base: number; bonus: number; corpo: number; total: number }

/** Desafiante do Destino: +3 em todos os status quando está contra a maré. */
export const CONTRA_A_MARE = 3;

/** O Desafiante do Destino está "contra a maré" agora (tem o especial e algum debuff, ou a vida abaixo de 50%)? */
export function contraAMare(u: string, agora = Date.now(), n = necessidadesDe(u, agora), vidaMax = vidaMaximaDe(u)): boolean {
  return temEspecial(u, "contra_a_mare", agora) && (debuffsDe(n, vidaMax).length > 0 || vidaDe(n, vidaMax) < vidaMax * VIDA_EM_APUROS);
}

export function statusDeCombate(u: string, agora = Date.now()): ValorDeCombate[] {
  const efeito = efeitoDe(u).combate ?? {};
  const n = necessidadesDe(u, agora);
  const vidaMax = vidaMaximaDe(u);
  const mare = contraAMare(u, agora, n, vidaMax) ? CONTRA_A_MARE : 0;
  return STATUS_DE_COMBATE.map((s) => {
    const base = s.de.reduce((soma, a) => soma + atributoDe(u, a), 0);
    const bonus = (efeito[s.chave] ?? 0) + mare;
    // O debuff pesa uma vez por status; o que é só de um atributo (Mal cheiroso → Social) conta onde esse atributo entra.
    const atributos = [...new Set(s.de)] as ChaveAtributo[];
    const corpo = Math.max(...atributos.map((a) => penalidadeDe(u, n, vidaMax, a)));
    return { chave: s.chave, nome: s.nome, emoji: s.emoji, base, bonus, corpo, total: Math.max(0, base + bonus - corpo) };
  });
}
