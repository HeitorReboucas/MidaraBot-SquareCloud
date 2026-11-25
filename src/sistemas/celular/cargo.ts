// O cargo 📱 Celular (pedido do dono, 25/11/2026): a categoria 📱 MIDARAHUB só aparece para quem tem celular.
// O bot dá o cargo a quem tem um celular na mochila e tira de quem não tem mais. Roda ao ligar, de 10 em
// 10 minutos, ao abrir o /celular e logo depois de comprar um celular.

import type { Guild } from "discord.js";
import { lerEstado } from "../../data/estado.ts";
import { FICHAS } from "../ficha/dados.ts";
import { tierDe } from "./dados.ts";

/** Acerta o cargo de uma pessoa (ou de todas com ficha). Devolve quantas mudaram. */
export async function sincronizarCelulares(guild: Guild, so?: string): Promise<number> {
  const cargo = lerEstado().cargos.celular;
  if (!cargo) return 0;
  let mudou = 0;
  const quem = so ? [so] : FICHAS.todos().map(([u]) => u);
  for (const u of quem) {
    const membro = await guild.members.fetch(u).catch(() => null);
    if (!membro) continue;
    const tem = tierDe(u) > 0;
    if (tem === membro.roles.cache.has(cargo)) continue;
    await (tem ? membro.roles.add(cargo, "Tem celular na mochila") : membro.roles.remove(cargo, "Não tem mais celular")).catch((e) => console.error("Cargo do celular:", e));
    mudou++;
  }
  return mudou;
}
