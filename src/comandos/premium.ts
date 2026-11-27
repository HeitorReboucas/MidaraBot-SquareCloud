// /premium: a loja de microtransações (rolls de raça e de potencial, pagos com 💎 Onyra). Comando de MEMBRO sem grupo e
// sem opções: exceção pedida pelo dono em 27/11/2026 (como /perfil e /celular). Resposta efêmera; as telas e as regras
// ficam em src/sistemas/premium.ts.

import { telaPremium } from "../sistemas/premium.ts";
import type { ComandoSimples } from "./tipos.ts";

export const PREMIUM_CMD: ComandoSimples = {
  nome: "premium",
  soEquipe: false,
  descricao: "Loja premium: rolls de raça e de potencial com 💎 Onyra",
  async executar(i) {
    await i.reply(await telaPremium(i.user.id));
  },
};
