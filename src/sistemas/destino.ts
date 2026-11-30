// 🌠 O DESTINO de cada personagem (dados em src/data/destinos.ts; plano de 28/11/2026, decisões do dono em 30/11/2026).
//
// Fase 1 (esta): só a coleção e o efeito, que o `efeitoDe` (src/sistemas/tracos.ts) soma com o teto do Destino + Dotes.
// Ninguém tem Destino ainda: o roll de nascimento, os rolls do Premium, o pity da conta, os Fragmentos e o Arquivo chegam na
// fase 2. A coleção é do PERSONAGEM (sai no reset); o pity e os Fragmentos vão ficar numa coleção da CONTA, protegida.

import { colecao } from "../data/banco.ts";
import { destinoPorChave, efeitoDoDestino } from "../data/destinos.ts";
import type { Efeito } from "../data/racas.ts";
import { nivelDe, progressoDe } from "./progresso.ts";

export interface DestinoDoPersonagem {
  /** O Destino ativo (chave de DESTINOS). */
  chave: string;
  /** Desde quando (ms). */
  desde: number;
}
export const DESTINOS_DOS_PERSONAGENS = colecao<DestinoDoPersonagem>("destinos");

export const destinoDe = (u: string) => destinoPorChave(DESTINOS_DOS_PERSONAGENS.pegar(u)?.chave);

/** Os números do Destino ativo de alguém, no nível de agora (sem Destino: nada). Sem o teto: quem limita é o tracos.ts. */
export function efeitoDoDestinoDe(u: string): Efeito {
  const d = destinoDe(u);
  return d ? efeitoDoDestino(d, { nivel: nivelDe(progressoDe(u).xp).nivel }) : {};
}
