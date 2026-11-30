// Quem é da equipe (staff), para botões e comandos que só ela pode usar.

import { GuildMember, PermissionFlagsBits, type APIInteractionGuildMember } from "discord.js";
import { STAFF } from "../data/cargos.ts";
import { lerEstado } from "../data/estado.ts";

/**
 * ADMIN PARA CIMA (pedido do dono, 30/11/2026: "remove mod de ficar vendo compra de player, só admin pra cima"): Owner e
 * Administrator, ou a permissão de administrador. É quem vê e mexe nas compras com dinheiro real (pagamentos, /admin premium).
 */
export const CARGOS_DE_ADMIN = ["owner", "admin"] as const;
export function ehAdmin(membro: GuildMember | APIInteractionGuildMember | null | undefined): boolean {
  if (!membro) return false;
  const ids = CARGOS_DE_ADMIN.map((k) => lerEstado().cargos[k]).filter(Boolean) as string[];
  if (membro instanceof GuildMember) {
    return membro.permissions.has(PermissionFlagsBits.Administrator) || membro.roles.cache.some((r) => ids.includes(r.id));
  }
  return (BigInt(membro.permissions) & PermissionFlagsBits.Administrator) !== 0n || membro.roles.some((r) => ids.includes(r));
}

/** Tem um cargo da equipe (cargos.ts → STAFF) ou é administrador. */
export function ehEquipe(membro: GuildMember | APIInteractionGuildMember | null | undefined): boolean {
  if (!membro) return false;
  const ids = STAFF.map((k) => lerEstado().cargos[k]).filter(Boolean) as string[];
  if (membro instanceof GuildMember) {
    return membro.permissions.has(PermissionFlagsBits.Administrator) || membro.roles.cache.some((r) => ids.includes(r.id));
  }
  return (BigInt(membro.permissions) & PermissionFlagsBits.Administrator) !== 0n || membro.roles.some((r) => ids.includes(r));
}
