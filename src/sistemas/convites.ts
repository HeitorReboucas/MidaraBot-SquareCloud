// 📨 QUEM CONVIDOU QUEM (pedido do dono, 02/12/2026: marcos "Convidando amigos", "Formando grupos!" e "Influencer").
// O Discord não diz qual convite alguém usou: guardamos os usos de cada convite e, quando alguém entra, o que subiu (ou o
// de uso único que sumiu) é o dele. Ambíguo (dois juntos, link do servidor sem dono), não conta. Só a PRIMEIRA entrada
// conta (sair e voltar não troca quem convidou). O amigo conta para o marco quando o personagem dele chega ao nível 3.
// O bot precisa de "Gerenciar servidor" para ler os convites; sem isso, nada é registrado (e nada quebra).

import type { Guild, GuildMember, Invite } from "discord.js";
import { colecao } from "../data/banco.ts";
import { FICHAS } from "./ficha/dados.ts";
import { nivelDe, progressoDe } from "./progresso.ts";

export interface Convite { por: string; em: number }
export const CONVITES = colecao<Convite>("convites");
/** O nível que o amigo convidado precisa alcançar para contar. */
export const NIVEL_DO_CONVIDADO = 3;

/** As entradas de cada pessoa (a coleção da recepção, entradas.ts, que grava antes desta fila rodar). */
const VISITAS = colecao<{ entradas?: number }>("recepcao");

export interface Uso { usos: number; maximo: number; por: string | null }
const USOS = new Map<string, Uso>();
let fila: Promise<unknown> = Promise.resolve();

const usoDe = (i: Invite): Uso => ({ usos: i.uses ?? 0, maximo: i.maxUses ?? 0, por: i.inviterId ?? null });
async function lerConvites(guild: Guild): Promise<Map<string, Uso>> {
  const lista = await guild.invites.fetch();
  return new Map([...lista.values()].map((i) => [i.code, usoDe(i)]));
}
/** Convite criado agora (evento InviteCreate): entra na lista, para um de uso único usado logo depois ser reconhecido. */
export const conviteCriado = (i: Invite) => void USOS.set(i.code, usoDe(i));

/**
 * Quem convidou, comparando os convites de antes com os de agora: o único cujo uso subiu; senão o único que sumiu estando a
 * um uso do limite (o que só VENCEU pelo tempo também some, e não conta). Nenhum ou mais de um: null (não dá para saber).
 */
export function quemUsou(antes: ReadonlyMap<string, Uso>, agora: ReadonlyMap<string, Uso>): string | null {
  const subiu = [...agora].filter(([c, v]) => v.usos > (antes.get(c)?.usos ?? 0)).map(([, v]) => v.por);
  const sumiu = [...antes].filter(([c, v]) => !agora.has(c) && v.maximo > 0 && v.usos === v.maximo - 1).map(([, v]) => v.por);
  const candidatos = subiu.length ? subiu : sumiu;
  return candidatos.length === 1 ? candidatos[0]! : null;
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
    const por = quemUsou(USOS, agora);
    USOS.clear();
    for (const [c, v] of agora) USOS.set(c, v);
    // Só a PRIMEIRA entrada: quem já tem ficha ou já tinha entrado antes (sair e voltar) não conta como amigo novo.
    if (!por || por === m.id || CONVITES.pegar(m.id) || FICHAS.pegar(m.id) || (VISITAS.pegar(m.id)?.entradas ?? 1) > 1) return;
    CONVITES.gravar(m.id, { por, em: Date.now() });
  }).catch((e) => console.error("Convites:", e));
  return fila;
}

/** Quantos amigos que `u` convidou já chegaram ao nível 3. */
export const amigosQueChegaram = (u: string): number =>
  CONVITES.todos().filter(([id, c]) => c.por === u && nivelDe(progressoDe(id).xp).nivel >= NIVEL_DO_CONVIDADO).length;
