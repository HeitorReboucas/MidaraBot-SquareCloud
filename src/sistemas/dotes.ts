// 🧩 Os DOTES de cada personagem (dados em src/data/dotes.ts; plano de 28/11/2026, decisões do dono em 30/11/2026).
//
// Fase 1 (esta): só a coleção e o efeito dos equipados, que o `efeitoDe` (src/sistemas/tracos.ts) soma com o teto do Destino +
// Dotes. Dote recém-equipado fica em SINTONIA por 1 h e não vale nada até lá (decisão do dono). Os Dotes de nascimento, as
// Escolhas, equipar pela tela, os conjuntos e a Caixa de Dotes chegam nas fases 3 e 4. Coleção do PERSONAGEM (sai no reset).

import { colecao } from "../data/banco.ts";
import { SINTONIA_MS, dotePorChave, efeitoDoDote } from "../data/dotes.ts";
import { somarEfeitos, type Efeito } from "../data/racas.ts";

export interface DoteEquipado {
  chave: string;
  /** Quando foi equipado (ms): a sintonia conta daqui. */
  desde: number;
  /** Atributo (Talentoso) ou elemento (Afinidade Elemental). */
  escolha?: string;
}
export interface DotesDoPersonagem {
  /** Todos os Dotes desbloqueados (para sempre). */
  colecao: string[];
  /** Os equipados, na ordem em que entraram (quando os limites caem, saem os últimos). */
  equipados: DoteEquipado[];
}
export const DOTES_DOS_PERSONAGENS = colecao<DotesDoPersonagem>("dotes");

export const dotesDe = (u: string): DotesDoPersonagem => DOTES_DOS_PERSONAGENS.pegar(u) ?? { colecao: [], equipados: [] };
/** Ainda em sintonia (não vale)? */
export const emSintonia = (e: DoteEquipado, agora = Date.now()) => agora - e.desde < SINTONIA_MS;

/** Os números dos Dotes equipados que já passaram da sintonia. Sem o teto: quem limita é o tracos.ts. */
export function efeitoDosDotesDe(u: string, agora = Date.now()): Efeito {
  return somarEfeitos(...dotesDe(u).equipados.flatMap((e) => {
    const x = dotePorChave(e.chave);
    return x && !emSintonia(e, agora) ? [efeitoDoDote(x, e.escolha)] : [];
  }));
}
