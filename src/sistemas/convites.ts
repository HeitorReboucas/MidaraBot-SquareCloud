// 📨 QUEM CONVIDOU QUEM (pedido do dono, 02/12/2026: marcos "Convidando amigos", "Formando grupos!" e "Influencer").
// O Discord não diz qual convite alguém usou: guardamos os usos de cada convite e, quando alguém entra, o que subiu (ou o
// de uso único que sumiu) é o dele. Ambíguo (dois juntos, link do servidor sem dono), não conta. Só a PRIMEIRA entrada
// conta (sair e voltar não troca quem convidou). O amigo conta para o marco quando o personagem dele chega ao nível 3.
// O bot precisa de "Gerenciar servidor" para ler os convites; sem isso, nada é registrado (e nada quebra).

import type { Guild, GuildMember } from "discord.js";
import { colecao } from "../data/banco.ts";
import { nivelDe, progressoDe } from "./progresso.ts";

export interface Convite { por: string; em: number }
export const CONVITES = colecao<Convite>("convites");
/** O nível que o amigo convidado precisa alcançar para contar. */
export const NIVEL_DO_CONVIDADO = 3;

const USOS = new Map<string, { usos: number; por: string | null }>();
let fila: Promise<unknown> = Promise.resolve();

async function lerConvites(guild: Guild): Promise<Map<string, { usos: number; por: string | null }>> {
  const lista = await guild.invites.fetch();
  return new Map([...lista.values()].map((i) => [i.code, { usos: i.uses ?? 0, por: i.inviterId ?? null }]));
}

/** Ao ligar: guarda os usos de agora. */
export async function lembrarConvites(guild: Guild): Promise<void> {
  const agora = await lerConvites(guild).catch(() => null);
  if (!agora) return;
  USOS.clear();
  for (const [c, v] of agora) USOS.set(c, v);
}

/** Quando alguém entra: descobre quem convidou e grava (uma vez por pessoa). Em fila: duas entradas juntas não se misturam. */
export function registrarConvite(m: GuildMember): Promise<unknown> {
  fila = fila.then(async () => {
    const agora = await lerConvites(m.guild).catch(() => null);
    if (!agora) return;
    const subiu = [...agora].filter(([c, v]) => v.usos > (USOS.get(c)?.usos ?? 0)).map(([, v]) => v.por);
    // Convite de uso único some ao ser usado: o que sumiu entre a última leitura e agora.
    const sumiu = [...USOS].filter(([c]) => !agora.has(c)).map(([, v]) => v.por);
    USOS.clear();
    for (const [c, v] of agora) USOS.set(c, v);
    const candidatos = subiu.length ? subiu : sumiu;
    const por = candidatos.length === 1 ? candidatos[0] : null;
    if (!por || por === m.id || CONVITES.pegar(m.id)) return;
    CONVITES.gravar(m.id, { por, em: Date.now() });
  }).catch((e) => console.error("Convites:", e));
  return fila;
}

/** Quantos amigos que `u` convidou já chegaram ao nível 3. */
export const amigosQueChegaram = (u: string): number =>
  CONVITES.todos().filter(([id, c]) => c.por === u && nivelDe(progressoDe(id).xp).nivel >= NIVEL_DO_CONVIDADO).length;
