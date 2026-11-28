// CONTA DE ADMIN (pedido do dono, 28/11/2026): uma conta da equipe marcada por comando (`/admin conta-admin`) que
// anda pelo servidor inteiro sem atrapalhar o jogo de ninguém:
//   - vê TODAS as cidades e escolas e conta como "presente" em qualquer uma (viagem.ts → `cargosDeLocal`, `estaNaCidade`);
//   - dinheiro infinito SEM quebrar a economia fechada: o que ela paga a um sistema (loja, passagem, obra, mensalidade...)
//     sai de graça e nenhum Mi-Yen se move; o que ela paga a um JOGADOR sai da reserva; o que um jogador paga a ela vai para
//     a reserva (economia.ts → `mover`). A auditoria continua batendo;
//   - fora de todo ranking (MiBank, ships), sem limite por dia/semana, sem requisito (nível, atributo, idade, celular,
//     diploma) e com o corpo sempre cheio;
//   - a ficha dela sai do ✅・aprovação-de-fichas e a aparência fica livre (sai do 🎭・aparências-em-uso).
// A marca fica numa coleção PROTEGIDA (reset.ts): resetar o personagem não tira a conta de admin.

import { colecao } from "../data/banco.ts";

export interface MarcaDeAdmin { desde: string; por: string }
export const CONTAS_ADMIN = colecao<MarcaDeAdmin>("contas-admin");

/** O saldo que a conta de admin "tem" em qualquer lugar (nunca é gravado: é só o que as telas e as conferências leem). */
export const SALDO_DE_ADMIN = 999_999_999;

export const ehContaAdmin = (u: string | null | undefined): boolean => !!u && !!CONTAS_ADMIN.pegar(u);
export const contasAdmin = (): string[] => CONTAS_ADMIN.todos().map(([u]) => u);
