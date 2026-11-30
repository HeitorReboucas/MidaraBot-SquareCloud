// Os guias do /guia, na ordem do menu. Guia novo: um objeto `Guia` (guia.ts) no arquivo do grupo dele e uma
// linha aqui. O texto se monta com os dados dos sistemas na hora de abrir: nada de número digitado.

import { COMANDOS_DE_MEMBRO, FICHA_E_RACAS, PRIMEIROS_PASSOS, RACAS_GUIA } from "./comeco.ts";
import { DINHEIRO, EMPREGOS, ESTUDOS, LOJAS_E_COMPRAS } from "./economia.ts";
import type { Guia } from "./guia.ts";
import { CELULAR, CIDADES_E_ESCOLAS, LAZER, MORADIA, VIAGEM } from "./mundo.ts";
import { ACESSORIOS, COMBATE_GUIA, CORPO, HOJE, MOCHILA, NIVEIS, PREMIUM_GUIA } from "./personagem.ts";
import { DESTINOS_GUIA, DOTES_GUIA } from "./destinos.ts";
import { ANIVERSARIOS, CONVIVENCIA, COZINHA, REDES, RELACOES } from "./social.ts";

export const GUIAS: readonly Guia[] = [
  PRIMEIROS_PASSOS,
  FICHA_E_RACAS,
  RACAS_GUIA,
  COMANDOS_DE_MEMBRO,
  NIVEIS,
  CORPO,
  MOCHILA,
  ACESSORIOS,
  COMBATE_GUIA,
  DESTINOS_GUIA,
  DOTES_GUIA,
  HOJE,
  PREMIUM_GUIA,
  DINHEIRO,
  EMPREGOS,
  LOJAS_E_COMPRAS,
  ESTUDOS,
  CIDADES_E_ESCOLAS,
  VIAGEM,
  LAZER,
  MORADIA,
  COZINHA,
  CONVIVENCIA,
  CELULAR,
  RELACOES,
  REDES,
  ANIVERSARIOS,
];

export const guiaPorId = (id: string | undefined) => GUIAS.find((g) => g.id === id) ?? null;
