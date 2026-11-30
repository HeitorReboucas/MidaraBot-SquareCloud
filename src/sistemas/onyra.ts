// 💎 A carteira de ONYRA (moeda premium) e o pagamento das conquistas. Fica à parte do premium.ts (que tem as telas e puxa a
// ficha) para as missões pagarem sem ciclo de import. A coleção "premium" está em PROTEGIDAS: sobrevive ao reset e à troca.
//
// Cada conquista paga Onyra UMA VEZ por pessoa, para sempre (`pagas`): a troca de personagem e o reset apagam as conquistas e
// deixam ganhar de novo, mas não pagam de novo (senão trocar de personagem viraria fábrica de Onyra).

import { colecao, transacao } from "../data/banco.ts";
import type { Pendente } from "./premium.ts";

export interface Premium {
  gemas: number; gastas?: number; pendente?: Pendente; pagas?: string[]; ganhas?: number;
  /** VALES (pedido do dono, 30/11/2026, o Pacote Inicial): rolls e bilhetes já pagos, por chave de PRODUTOS / ITENS_DA_LOJA. */
  vales?: Partial<Record<string, number>>;
}
export const PREMIUM = colecao<Premium>("premium");
export const gemasDe = (u: string) => PREMIUM.pegar(u)?.gemas ?? 0;
export const valesDe = (u: string, chave: string) => PREMIUM.pegar(u)?.vales?.[chave] ?? 0;

/** Soma vales (o Pacote Inicial). Quem chama já está numa transação. */
export function somarVales(u: string, vales: Readonly<Record<string, number>>): void {
  const p = PREMIUM.pegar(u) ?? { gemas: 0 };
  const v = { ...(p.vales ?? {}) };
  for (const [k, n] of Object.entries(vales)) v[k] = (v[k] ?? 0) + n;
  PREMIUM.gravar(u, { ...p, vales: v });
}

/** Soma Onyra ganha no jogo (missões). Quem chama já está numa transação. */
export function somarOnyra(u: string, n: number): void {
  if (!(n > 0)) return;
  const p = PREMIUM.pegar(u) ?? { gemas: 0 };
  PREMIUM.gravar(u, { ...p, gemas: p.gemas + n, ganhas: (p.ganhas ?? 0) + n });
}

/** Paga as conquistas que ainda não pagaram para essa pessoa. Devolve quanto pagou. */
export function pagarConquistas(u: string, conquistas: readonly { id: string; onyra: number }[]): number {
  if (!conquistas.length) return 0;
  return transacao(() => {
    const p = PREMIUM.pegar(u) ?? { gemas: 0 };
    const pagas = new Set(p.pagas ?? []);
    const novas = conquistas.filter((c) => c.onyra > 0 && !pagas.has(c.id));
    if (!novas.length) return 0;
    const total = novas.reduce((s, c) => s + c.onyra, 0);
    for (const c of novas) pagas.add(c.id);
    PREMIUM.gravar(u, { ...p, gemas: p.gemas + total, ganhas: (p.ganhas ?? 0) + total, pagas: [...pagas] });
    return total;
  });
}

/** Equipe (/admin premium definir): põe a Onyra num valor exato. Devolve antes e depois. */
export function definirGemas(u: string, n: number): { antes: number; depois: number } {
  return transacao(() => {
    const p = PREMIUM.pegar(u) ?? { gemas: 0 };
    PREMIUM.gravar(u, { ...p, gemas: n });
    return { antes: p.gemas, depois: n };
  });
}

/** A mesma coleção de pagamentos.ts (quem já comprou): o Pacote Inicial dado pela equipe também conta como o dele. */
const COMPRADORES = colecao<{ compras: number; inicial?: boolean }>("pagamentos-compradores");
/** Equipe (/admin premium vale): dá vales; `inicial` marca que a pessoa já tem o Pacote Inicial. */
export function darVales(u: string, vales: Readonly<Record<string, number>>, inicial = false): Partial<Record<string, number>> {
  return transacao(() => {
    somarVales(u, vales);
    if (inicial) COMPRADORES.gravar(u, { ...(COMPRADORES.pegar(u) ?? { compras: 0 }), inicial: true });
    return PREMIUM.pegar(u)?.vales ?? {};
  });
}
