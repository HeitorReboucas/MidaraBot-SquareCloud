// ⏫ IMPULSOS (pedido do dono, 27/11/2026): itens comprados com Onyra no /premium, guardados na mochila e ATIVADOS quando a pessoa
// quiser (botão ⏫ Ativar na ficha do item). Cada um vale HORAS_DO_BILHETE (6 h desde 30/11/2026, pedido do dono; era 24 h);
// ativar de novo com um ativo soma mais esse tempo.
//   - 2× XP: dobra o XP de RP (as 25 mensagens do teto continuam as mesmas) e o XP das missões.
//   - 2× Mi-Yens: dobra o salário do turno e os Mi-Yens das missões; a parte extra sai da RESERVA do MiBank (economia fechada:
//     sem dinheiro na reserva, só o normal).
// Ficam à parte dos efeitos de comida (que valem "o mais forte"): somam por cima deles.

import { colecao, transacao } from "../data/banco.ts";
import { HORAS_DO_BILHETE, itemPorId } from "../data/itens.ts";
import { MOCHILAS, acharItem, mochilaDe, remover } from "./mochila.ts";

export type Impulso = "xp" | "ienes";
export const DURACAO_DO_IMPULSO = HORAS_DO_BILHETE * 60 * 60 * 1000;
const IMPULSOS = colecao<Partial<Record<Impulso, number>>>("impulsos");

/** Até quando o impulso vale (null se não está ativo). */
export const impulsoAte = (u: string, tipo: Impulso, agora = Date.now()): number | null => {
  const ate = IMPULSOS.pegar(u)?.[tipo];
  return ate && ate > agora ? ate : null;
};
/** Multiplicador de agora: 2 com o impulso ativo, 1 sem. */
export const fatorDoImpulso = (u: string, tipo: Impulso, agora = Date.now()) => (impulsoAte(u, tipo, agora) ? 2 : 1);

export type Resultado = { ok: true; frase: string; ate: number } | { ok: false; erro: string };

/** Gasta 1 bilhete da mochila e liga (ou estende) o impulso por HORAS_DO_BILHETE. */
export function ativarImpulso(u: string, nome: string, agora = Date.now()): Resultado {
  return transacao(() => {
    const m = mochilaDe(u);
    const x = acharItem(m, nome);
    const tipo = x ? itemPorId(x.id)?.impulso : undefined;
    if (!x || !tipo) return { ok: false as const, erro: "Esse item não está na sua mochila (ou não se ativa)." };
    const r = remover(m, x.nome, 1);
    if (!r.ok) return { ok: false as const, erro: r.erro };
    MOCHILAS.gravar(u, r.mochila);
    const ate = Math.max(agora, impulsoAte(u, tipo, agora) ?? 0) + DURACAO_DO_IMPULSO;
    IMPULSOS.gravar(u, { ...IMPULSOS.pegar(u), [tipo]: ate });
    return { ok: true as const, ate, frase: `${tipo === "xp" ? "🆙 2× XP" : "💹 2× Mi-Yens"} ativo até <t:${Math.floor(ate / 1000)}:f> (<t:${Math.floor(ate / 1000)}:R>).` };
  });
}
