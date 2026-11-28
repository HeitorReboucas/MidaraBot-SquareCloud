// Cor PESSOAL (pedido do dono, 25/11/2026): telas que falam do SEU personagem (perfil, mochila,
// detalhe de item, descarte) saem na cor do seu cargo de COR (as 24 de src/data/cargos.ts): a barra
// do container, a imagem do perfil e o banner da mochila. Sem cargo de cor: o rosa dos personagens.

import type { Guild, GuildMember } from "discord.js";
import { CORES } from "../data/cargos.ts";
import { lerEstado } from "../data/estado.ts";
import { COR_PESSOAL_PADRAO } from "../ui/banner.ts";

/** Cor do cargo de cor do membro (ou o rosa dos personagens). */
export function corDoMembro(membro: GuildMember | null | undefined): number {
  if (!membro) return COR_PESSOAL_PADRAO;
  const ids = lerEstado().cargos;
  return CORES.find((c) => ids[c.chave] && membro.roles.cache.has(ids[c.chave]!))?.hex ?? COR_PESSOAL_PADRAO;
}

/** Cor de quem tem o id `usuario` no servidor (busca o membro se não estiver no cache). */
export async function corDoUsuario(guild: Guild | null | undefined, usuario: string): Promise<number> {
  if (!guild) return COR_PESSOAL_PADRAO;
  const membro = guild.members.cache.get(usuario) ?? (await guild.members.fetch(usuario).catch(() => null));
  return corDoMembro(membro);
}

const canais = (n: number) => [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;

/** Cor sem matiz (branco, cinza, preto): o banner não teria cor nenhuma para mostrar. */
export function ehNeutra(cor: number): boolean {
  const c = canais(cor);
  const max = Math.max(...c);
  return max === 0 || (max - Math.min(...c)) / max < 0.12;
}

/** Brilho percebido de 0 (preto) a 1 (branco). */
export function luzDaCor(cor: number): number {
  const [r, g, b] = canais(cor);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/**
 * Cor de DESTAQUE para desenho (banner): neutra vira a cor pessoal padrão (azul-acinzentado); clara demais (Butter Yellow,
 * Peach) escurece um pouco, senão some no papel claro do banner.
 */
export function corDeDestaque(cor: number): number {
  if (ehNeutra(cor)) return COR_PESSOAL_PADRAO;
  if (luzDaCor(cor) <= 0.78) return cor;
  const k = 0.38;
  const [r, g, b] = canais(cor).map((v) => Math.round(v * (1 - k)));
  return (r! << 16) | (g! << 8) | b!;
}
