// TRAÇOS DAS RAÇAS (pedido do dono, 26/11/2026): o efeito somado da raça de alguém (vantagens e desvantagem, em
// src/data/racas.ts). Cada sistema lê só o número que é dele: XP (progresso), preço (lojas), vida (necessidades), afinidade,
// tempo de viagem, segundos de minigame e o gasto do corpo. Sem ficha: nenhum efeito.

import { efeitoDaRaca, racaPorChave, somarEfeitos, type Efeito } from "../data/racas.ts";
import { efeitoDosAcessorios } from "./acessorios-dados.ts";
import { FICHAS } from "./ficha/dados.ts";

/** Raça + acessórios limpos (pedido do dono, 27/11/2026: os acessórios também dão bônus pequenos em várias coisas). */
export const efeitoDe = (u: string): Efeito => somarEfeitos(efeitoDaRaca(racaPorChave(FICHAS.pegar(u)?.raca)), efeitoDosAcessorios(u));
/** Só o da raça (o guia das raças mostra o traço sem os acessórios). */
export const efeitoDaRacaDe = (u: string): Efeito => efeitoDaRaca(racaPorChave(FICHAS.pegar(u)?.raca));
