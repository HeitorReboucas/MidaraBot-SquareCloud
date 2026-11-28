// Personagens de outra obra: a lista no 🎭・aparências-em-uso e a INATIVIDADE.
//
// Combinado com o dono (24/11/2026): qualquer mensagem no servidor conta como atividade.
// 12 dias sem falar → aviso por DM; 14 dias → a aparência fica livre. Se a pessoa volta e
// ninguém pegou, o bot devolve sozinho; se pegaram, ela escolhe outra em "Editar ficha".

import type { Client, Guild, Message } from "discord.js";
import { lerEstado } from "../../data/estado.ts";
import { APARENCIAS, ATIVIDADE, FICHAS, GERAL, donoDe } from "./dados.ts";
import { cartaoDeAparencia, dmDeInatividade } from "./telas.ts";
import { edicao } from "../../ui/container.ts";
import { ehContaAdmin } from "../conta-admin.ts";

const DIA = 24 * 60 * 60 * 1000;
export const DIAS_AVISO = 12;
export const DIAS_LIBERA = 14;

// ---------------- Cartões no canal ----------------
// Um cartão (mensagem) por personagem em uso, molde do One Piece Project. A mensagem principal
// (banner + como funciona) é do montar-servidor e fica fixada; os cartões vêm embaixo.

/** chave do personagem -> { id da mensagem, assinatura do que está nela }. */
type Cartoes = Record<string, { id: string; sig: string }>;

/** Põe o canal igual à lista: cartão novo para quem entrou, editado quando muda, apagado quando fica livre. */
export async function atualizarListaDeAparencias(guild: Guild): Promise<void> {
  const id = lerEstado().canais.aparencias;
  const canal = id ? await guild.channels.fetch(id).catch(() => null) : null;
  if (!canal?.isTextBased() || !canal.isSendable()) return;

  // A lista única da primeira versão sai uma vez.
  const listaVelha = GERAL.pegar("lista-aparencias") as string[] | null;
  if (listaVelha) {
    for (const velha of listaVelha) await canal.messages.delete(velha).catch(() => {});
    GERAL.apagar("lista-aparencias");
  }

  const cartoes: Cartoes = { ...((GERAL.pegar("cartoes-aparencias") as Cartoes | null) ?? {}) };
  const salvar = () => GERAL.gravar("cartoes-aparencias", cartoes);
  const emUso = new Map(APARENCIAS.todos());

  for (const [chave, c] of Object.entries(cartoes)) {
    if (emUso.has(chave)) continue;
    await canal.messages.delete(c.id).catch(() => {});
    delete cartoes[chave];
    salvar();
  }
  for (const [chave, a] of emUso) {
    const ficha = FICHAS.pegar(a.usuario);
    // O que, se mudar, pede para editar o cartão: dono, nome, obra, retrato.
    const sig = [a.usuario, a.personagem, a.obra, a.desde, ficha?.nome, ficha?.aparencia].join("|");
    const atual = cartoes[chave];
    if (atual?.sig === sig) continue;
    const p = await cartaoDeAparencia(a, ficha, DIAS_LIBERA);
    const msg = atual ? await canal.messages.fetch(atual.id).catch(() => null) : null;
    const enviada = msg ? await msg.edit(edicao(p)) : await canal.send(p);
    cartoes[chave] = { id: enviada.id, sig };
    salvar();
  }
}

// ---------------- Atividade ----------------

const ultimaGravacao = new Map<string, number>();

/** Toda mensagem de gente no servidor: guarda a data (no máximo a cada 5 min por pessoa). */
export async function registrarMensagem(m: Message): Promise<void> {
  if (m.author.bot || !m.inGuild()) return;
  const agora = Date.now();
  if (agora - (ultimaGravacao.get(m.author.id) ?? 0) < 5 * 60 * 1000) return;
  ultimaGravacao.set(m.author.id, agora);
  ATIVIDADE.gravar(m.author.id, { ultima: agora });

  // Voltou depois de perder a aparência por inatividade?
  const f = FICHAS.pegar(m.author.id);
  if (!f?.aparenciaLiberada || f.origem !== "obra" || !f.chavePersonagem || f.perdidaAvisada || ehContaAdmin(f.usuario)) return;
  if (!donoDe(f.chavePersonagem, f.usuario)) {
    APARENCIAS.gravar(f.chavePersonagem, { usuario: f.usuario, personagem: f.personagem ?? "", obra: f.obra ?? "", desde: new Date().toISOString() });
    FICHAS.gravar(f.usuario, { ...f, aparenciaLiberada: false });
    await m.author.send(await dmDeInatividade("devolvida", f.personagem ?? "", 0)).catch(() => {});
    await atualizarListaDeAparencias(m.guild).catch((e) => console.error("Lista de aparências:", e));
  } else {
    FICHAS.gravar(f.usuario, { ...f, perdidaAvisada: true });
    await m.author.send(await dmDeInatividade("perdida", f.personagem ?? "", 0)).catch(() => {});
  }
}

/** Roda de hora em hora: avisa aos 12 dias e libera aos 14. */
export async function verificarInatividade(client: Client): Promise<void> {
  const guildId = process.env.DISCORD_GUILD_ID;
  const guild = guildId ? await client.guilds.fetch(guildId).catch(() => null) : null;
  if (!guild) return;
  const agora = Date.now();
  let mudou = false;
  for (const [chave, a] of APARENCIAS.todos()) {
    const atv = ATIVIDADE.pegar(a.usuario);
    const ultima = atv?.ultima ?? Date.parse(a.desde);
    const dias = Math.floor((agora - ultima) / DIA);
    const usuario = await client.users.fetch(a.usuario).catch(() => null);
    if (dias >= DIAS_LIBERA) {
      APARENCIAS.apagar(chave);
      const f = FICHAS.pegar(a.usuario);
      if (f) FICHAS.gravar(f.usuario, { ...f, aparenciaLiberada: true, perdidaAvisada: false });
      await usuario?.send(await dmDeInatividade("liberada", a.personagem, dias)).catch(() => {});
      mudou = true;
    } else if (dias >= DIAS_AVISO && !atv?.avisado) {
      ATIVIDADE.gravar(a.usuario, { ultima, avisado: true });
      await usuario?.send(await dmDeInatividade("aviso", a.personagem, dias)).catch(() => {});
    }
  }
  if (mudou) await atualizarListaDeAparencias(guild);
}
