// UMA cópia do bot no ar: duas ligadas respondem o mesmo clique e brigam pelo banco.
//
// Antes era o arquivo dados/bot.pid, que sobrava quando o processo morria sem fechar (reinício forçado da Square Cloud)
// e o número salvo podia ser de outro programa. Agora a cópia no ar BATE PONTO no próprio banco a cada 20 s; uma batida
// com mais de 60 s é de um bot que já morreu e não segura ninguém. Ninguém precisa apagar nada à mão, nunca.

import { existsSync, unlinkSync } from "node:fs";
import path from "node:path";
import { ARQUIVO_BANCO, colecao } from "../data/banco.ts";

export interface Trava { pid: number; batida: number }
export const TRAVA = colecao<Trava>("instancia");
export const BATIDA_MS = 20_000;
export const VENCE_MS = 60_000;

/** Quem tem a trava agora, se ainda vale (bateu ponto há menos de VENCE_MS e não é este processo). */
export function outraCopia(t: Trava | null | undefined, eu: number, agora: number): Trava | null {
  return t && t.pid !== eu && agora - t.batida < VENCE_MS ? t : null;
}

/**
 * Espera a outra cópia sair (ou a batida dela vencer) e pega a trava. Depois bate ponto sozinha e solta ao sair.
 * Em reinício normal a cópia velha solta ao fechar e esta liga na hora; se ela morreu sem soltar, espera até 60 s.
 * NUNCA espera para sempre: passado `esperaMax`, liga assim mesmo. A hospedagem pode manter a cópia velha viva até a
 * nova ficar pronta, e a nova esperando a velha deixaria o bot fora do ar.
 */
export async function pegarTrava(eu = process.pid, esperaMax = VENCE_MS + 15_000): Promise<void> {
  const inicio = Date.now();
  // O arquivo antigo não serve mais para nada: some sozinho.
  const antigo = path.join(path.dirname(ARQUIVO_BANCO), "bot.pid");
  if (ARQUIVO_BANCO !== ":memory:" && existsSync(antigo)) try { unlinkSync(antigo); } catch { /* sem permissão: ignorado, ninguém mais lê */ }

  for (let avisou = false; ; ) {
    const outra = outraCopia(TRAVA.pegar("bot"), eu, Date.now());
    if (!outra) break;
    if (Date.now() - inicio >= esperaMax) {
      console.warn(`A outra cópia (processo ${outra.pid}) não saiu em ${Math.round(esperaMax / 1000)} s: ligando assim mesmo.`);
      break;
    }
    if (!avisou) console.warn(`Outra cópia do bot (processo ${outra.pid}) bateu ponto há ${Math.round((Date.now() - outra.batida) / 1000)} s. Esperando ela sair...`);
    avisou = true;
    await new Promise((r) => setTimeout(r, 5_000));
  }
  const bater = () => {
    try { TRAVA.gravar("bot", { pid: eu, batida: Date.now() }); } catch (e) { console.error("Trava (bater ponto):", e); }
  };
  bater();
  setInterval(bater, BATIDA_MS).unref();
  process.on("exit", () => {
    try { if (TRAVA.pegar("bot")?.pid === eu) TRAVA.apagar("bot"); } catch { /* banco já fechado */ }
  });
}
