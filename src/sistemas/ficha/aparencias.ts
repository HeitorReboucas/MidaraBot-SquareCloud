// Personagens de outra obra: a lista no 🎭・aparências-em-uso e a INATIVIDADE.
//
// Combinado com o dono (24/11/2026): qualquer mensagem no servidor conta como atividade.
// 12 dias sem falar → aviso por DM; 14 dias → a aparência fica livre. Se a pessoa volta e
// ninguém pegou, o bot devolve sozinho; se pegaram, ela escolhe outra em "Editar ficha".

import type { Client, Guild, Message } from "discord.js";
import { lerEstado } from "../../data/estado.ts";
import { APARENCIAS, ATIVIDADE, FICHAS, GERAL, donoDe, usos } from "./dados.ts";
import { dmDeInatividade, listaDeAparencias } from "./telas.ts";
import { edicao } from "../../ui/container.ts";

const DIA = 24 * 60 * 60 * 1000;
export const DIAS_AVISO = 12;
export const DIAS_LIBERA = 14;

// ---------------- Lista no canal ----------------

/** Reescreve a lista (edita as mensagens que já existem, manda/apaga o que sobrar). */
export async function atualizarListaDeAparencias(guild: Guild): Promise<void> {
  const id = lerEstado().canais.aparencias;
  const canal = id ? await guild.channels.fetch(id).catch(() => null) : null;
  if (!canal?.isTextBased() || !canal.isSendable()) return;
  const paginas = await listaDeAparencias(usos());
  const antigas = (GERAL.pegar("lista-aparencias") as string[] | null) ?? [];
  const novas: string[] = [];
  for (const [i, p] of paginas.entries()) {
    const antiga = antigas[i] ? await canal.messages.fetch(antigas[i]).catch(() => null) : null;
    if (antiga) novas.push((await antiga.edit(edicao(p))).id);
    else novas.push((await canal.send(p)).id);
  }
  for (const velha of antigas.slice(paginas.length)) await canal.messages.delete(velha).catch(() => {});
  GERAL.gravar("lista-aparencias", novas);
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
  if (!f?.aparenciaLiberada || f.origem !== "obra" || !f.chavePersonagem || f.perdidaAvisada) return;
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
