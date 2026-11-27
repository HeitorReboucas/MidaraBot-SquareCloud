// TRAÇOS DAS RAÇAS (pedido do dono, 26/11/2026): o efeito somado da raça de alguém (vantagens e desvantagem, em
// src/data/racas.ts). Cada sistema lê só o número que é dele: XP (progresso), preço (lojas), vida (necessidades), afinidade,
// tempo de viagem, segundos de minigame e o gasto do corpo. Sem ficha: nenhum efeito.

import { efeitoDaRaca, racaPorChave, type Efeito } from "../data/racas.ts";
import { FICHAS } from "./ficha/dados.ts";

export const efeitoDe = (u: string): Efeito => efeitoDaRaca(racaPorChave(FICHAS.pegar(u)?.raca));
