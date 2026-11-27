// O lado DISCORD da moradia: cria, ajusta e apaga o canal de cada moradia e os quartos do hotel.
//
//   TODA moradia é +18 (decisão do dono, 25/11/2026): o canal de apartamentos é restrito por idade, e casas e
//   mansões nascem restritas.
//   🏢 Apartamento: tópico no 🏢・apartamentos. Privado = tópico privado (só quem o bot adiciona: dono, moradores
//      e convidados); aberto = tópico público. Mudar a privacidade RECRIA o tópico (o Discord não muda o tipo de um
//      tópico): o antigo fica trancado e arquivado.
//   🏡 Casa / 🏰 Mansão: canal de texto na categoria 🏡 CASAS / fórum na 🏰 MANSÕES (cheia, com 50 canais, o bot
//      abre "CASAS 2", e assim por diante). Privada = só dono, moradores e convidados.
//   CIDADE (pedido do dono): a moradia só aparece para quem está na cidade dela. Aberta = cargo loc_<cidade>;
//      dono, moradores e convidados longe dela perdem a vista (o bot refaz ao viajar: sincronizarMoradiasDe).
//      Apartamentos são todos em Tokyo: o canal 🏢・apartamentos só aparece com loc_tokyo (montar).
//   🛎️ Quarto de hotel: tópico privado no canal 🛏️ Quartos do Lumière; vence = trancado; pagou de novo = reabre.

import {
  ChannelType, OverwriteType, PermissionFlagsBits as P, ThreadAutoArchiveDuration, type CategoryChannel, type Guild, type GuildBasedChannel,
  type OverwriteResolvable, type ThreadChannel,
} from "discord.js";
import { colecao } from "../data/banco.ts";
import { lerEstado } from "../data/estado.ts";
import { CANAL_DOS_QUARTOS, MORADIAS, QUARTOS } from "../data/moradias.ts";
import { STAFF } from "../data/cargos.ts";
import { FICHAS } from "./ficha/dados.ts";
import { HOSPEDAGENS, MORADIAS_, cidadeDe, gravarCanal, hospedagemDe, moradiaDe, naCidade, nomeDaMoradia, type Moradia } from "./moradia.ts";
import type { TipoDeMoradia } from "../data/moradias.ts";

/** Categorias extras abertas quando a 🏡 CASAS ou a 🏰 MANSÕES enche (ids; id da coleção = "casa" ou "mansao"). */
const EXTRAS = colecao<{ ids: string[] }>("moradias-categorias");
const LIMITE_POR_CATEGORIA = 50;

const nomeCurto = (u: string) => (FICHAS.pegar(u)?.nome ?? "alguém").split(/\s+/)[0]!.toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N}-]/gu, "").slice(0, 20) || "alguem";
export const nomeDoCanal = (m: Moradia) => `${MORADIAS[m.tipo].emoji}・${MORADIAS[m.tipo].nome.toLowerCase().replace("ã", "a")}-de-${nomeCurto(m.dono)}`;

async function buscar(guild: Guild, id: string | null | undefined): Promise<GuildBasedChannel | null> {
  if (!id) return null;
  return guild.channels.cache.get(id) ?? (await guild.channels.fetch(id).catch(() => null));
}

/** A categoria do tipo (casas ou mansões) com espaço; abre outra se todas estiverem cheias. */
async function categoriaComEspaco(guild: Guild, tipo: TipoDeMoradia): Promise<CategoryChannel> {
  const chave = tipo === "mansao" ? "mansoes" : "casas";
  const base = await buscar(guild, lerEstado().categorias[chave]);
  if (base?.type !== ChannelType.GuildCategory) throw new Error(`Falta a categoria de ${chave}: rode o npm run montar.`);
  const extras = EXTRAS.pegar(tipo)?.ids ?? [];
  for (const id of [base.id, ...extras]) {
    const c = await buscar(guild, id);
    if (c?.type === ChannelType.GuildCategory && c.children.cache.size < LIMITE_POR_CATEGORIA) return c;
  }
  const nova = await guild.channels.create({
    name: base.name.replace(/(CASAS|MANSÕES)/, `$1 ${extras.length + 2}`), type: ChannelType.GuildCategory,
    permissionOverwrites: base.permissionOverwrites.cache.map((o) => ({ id: o.id, type: o.type, allow: o.allow, deny: o.deny })),
  });
  EXTRAS.gravar(tipo, { ids: [...extras, nova.id] });
  return nova;
}

/** Permissões do canal da casa ou da mansão. */
function permissoes(guild: Guild, m: Moradia): OverwriteResolvable[] {
  const estado = lerEstado();
  const forum = MORADIAS[m.tipo].formato === "forum";
  const entra = [P.ViewChannel, P.ReadMessageHistory, P.SendMessages, P.SendMessagesInThreads, P.AttachFiles, P.EmbedLinks, P.AddReactions, ...(forum ? [] : [P.CreatePublicThreads])];
  const ficha = estado.cargos.ficha_aprovada;
  const local = estado.cargos[`loc_${m.cidade}`];
  const semVer = entra.filter((x) => x !== P.ViewChannel);
  // Quem tem acesso mas está longe: escreve quando voltar, mas não vê agora.
  const pessoa = (id: string, extra: bigint[] = []) => naCidade(id, m)
    ? { id, type: OverwriteType.Member, allow: [...entra, ...extra] }
    : { id, type: OverwriteType.Member, allow: [...semVer, ...extra], deny: [P.ViewChannel] };
  return [
    { id: guild.roles.everyone.id, type: OverwriteType.Role, deny: [P.ViewChannel] },
    // Aberta: quem está na cidade vê; quem tem ficha escreve. Privada: ninguém além das pessoas abaixo.
    ...(ficha && !m.privada ? [{ id: ficha, type: OverwriteType.Role, allow: semVer }] : []),
    ...(local && !m.privada ? [{ id: local, type: OverwriteType.Role, allow: [P.ViewChannel, P.ReadMessageHistory] }] : []),
    ...STAFF.map((k) => estado.cargos[k]).filter((x): x is string => !!x).map((id) => ({ id, type: OverwriteType.Role, allow: [P.ViewChannel, P.ReadMessageHistory, P.SendMessages, P.SendMessagesInThreads] })),
    // O dono organiza as mensagens (e os posts, na mansão); o canal em si fica com o bot.
    pessoa(m.dono, [P.ManageMessages, ...(forum ? [P.ManageThreads] : [])]),
    ...[...m.moradores, ...m.convidados].map((id) => pessoa(id)),
    { id: guild.members.me!.id, type: OverwriteType.Member, allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.ManageChannels, P.ManageThreads, P.SendMessagesInThreads, P.AttachFiles, P.EmbedLinks] },
  ];
}

const topico = (m: Moradia) =>
  `${nomeDaMoradia(m)} ・ ${cidadeDe(m)} ・ ${m.privada ? "🔒 privada" : "🚪 aberta a visitas"} ・ 📌 painel nos fixados${MORADIAS[m.tipo].formato === "forum" ? " (post 🏠 Entrada) e um post por cômodo" : ""}`;

/** Quem entra no tópico do apartamento. */
const pessoas = (m: Moradia) => [m.dono, ...m.moradores, ...m.convidados];

/**
 * Garante que o canal da moradia existe e está com as permissões certas. `recriar`: o apartamento mudou
 * privacidade ou +18 (o tópico antigo é trancado). Devolve o canal (ou tópico) e se ele é novo.
 */
export async function garantirCanal(guild: Guild, dono: string, tipo: TipoDeMoradia, { recriar = false } = {}): Promise<{ canal: GuildBasedChannel; novo: boolean } | null> {
  const m = moradiaDe(dono, tipo);
  if (!m) return null;
  const atual = await buscar(guild, m.canal);
  if (MORADIAS[tipo].formato === "topico") {
    if (atual?.isThread() && !recriar) {
      await sincronizarTopico(atual, pessoas(m));
      return { canal: atual, novo: false };
    }
    if (atual?.isThread()) await atual.edit({ locked: true, archived: true }).catch(() => {});
    const pai = await buscar(guild, lerEstado().canais.apartamentos);
    if (pai?.type !== ChannelType.GuildText) throw new Error("Falta o canal de apartamentos: rode o npm run montar.");
    const t = await pai.threads.create({
      name: nomeDoCanal(m).slice(0, 100), type: m.privada ? ChannelType.PrivateThread : ChannelType.PublicThread,
      invitable: false, autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
    });
    await sincronizarTopico(t, pessoas(m));
    gravarCanal(dono, tipo, t.id);
    return { canal: t, novo: true };
  }
  if (atual && !atual.isThread() && "permissionOverwrites" in atual) {
    // Sem `nsfw` aqui: a casa já nasce +18 e o Discord recusa mexer nisso depois (50307).
    await atual.edit({ topic: topico(m), permissionOverwrites: permissoes(guild, m) } as never);
    return { canal: atual, novo: false };
  }
  const categoria = await categoriaComEspaco(guild, tipo);
  const novo = await guild.channels.create({
    name: nomeDoCanal(m), type: MORADIAS[tipo].formato === "forum" ? ChannelType.GuildForum : ChannelType.GuildText,
    parent: categoria.id, topic: topico(m), permissionOverwrites: permissoes(guild, m), nsfw: true,
  });
  gravarCanal(dono, tipo, novo.id);
  return { canal: novo, novo: true };
}

/** Deixa no tópico só quem pode estar (o bot fica). */
async function sincronizarTopico(t: ThreadChannel, quem: string[]): Promise<void> {
  if (t.archived) await t.setArchived(false).catch(() => {});
  const membros = await t.members.fetch().catch(() => null);
  for (const u of quem) if (!membros?.has(u)) await t.members.add(u).catch(() => {});
  if (t.type === ChannelType.PrivateThread && membros) {
    for (const [id] of membros) if (id !== t.client.user.id && !quem.includes(id)) await t.members.remove(id).catch(() => {});
  }
}

/** A moradia saiu do dono: o canal some (o tópico do apartamento é apagado também). */
export async function apagarCanal(guild: Guild, m: Moradia): Promise<void> {
  const c = await buscar(guild, m.canal);
  await c?.delete().catch(() => {});
}

/** Alguém mudou de cidade: refaz a vista das casas e mansões em que essa pessoa entra (sem `so`, todas). */
export async function sincronizarMoradiasDe(guild: Guild, so?: string[]): Promise<void> {
  for (const [, m] of MORADIAS_.todos()) {
    if (MORADIAS[m.tipo].formato === "topico" || !m.canal) continue;
    if (so && ![m.dono, ...m.moradores, ...m.convidados].some((u) => so.includes(u))) continue;
    const c = await buscar(guild, m.canal);
    if (c && !c.isThread() && "permissionOverwrites" in c) await c.permissionOverwrites.set(permissoes(guild, m)).catch((e) => console.error("Moradia (cidade):", e));
  }
}

// ---------------- Hotel ----------------

/** Abre (ou reabre) o quarto do hóspede. Devolve o tópico. */
export async function abrirQuarto(guild: Guild, u: string): Promise<ThreadChannel | null> {
  const h = hospedagemDe(u);
  if (!h) return null;
  const antigo = await buscar(guild, h.topico);
  if (antigo?.isThread()) {
    await antigo.edit({ locked: false, archived: false }).catch(() => {});
    await antigo.members.add(u).catch(() => {});
    await antigo.setName(`${QUARTOS[h.tipo].emoji}・quarto-de-${nomeCurto(u)}`).catch(() => {});
    return antigo;
  }
  const pai = await buscar(guild, lerEstado().canais[CANAL_DOS_QUARTOS]);
  if (pai?.type !== ChannelType.GuildText) return null;
  // invitable: o hóspede leva convidados marcando-os dentro do quarto.
  const t = await pai.threads.create({
    name: `${QUARTOS[h.tipo].emoji}・quarto-de-${nomeCurto(u)}`, type: ChannelType.PrivateThread, invitable: true,
    autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
  });
  await t.members.add(u).catch(() => {});
  HOSPEDAGENS.gravar(u, { ...h, topico: t.id });
  return t;
}

/** O prazo acabou: tranca e arquiva o quarto (ele volta se a pessoa pagar de novo). */
export async function fecharQuarto(guild: Guild, topicoId: string): Promise<void> {
  const t = await buscar(guild, topicoId);
  if (t?.isThread()) await t.edit({ locked: true, archived: true }).catch(() => {});
}

/** O cargo 🎓 Matriculado(a) segue a marca de estudante. */
export async function sincronizarMatricula(guild: Guild, u: string, estudante: boolean): Promise<void> {
  const cargo = lerEstado().cargos.matriculado;
  const membro = cargo ? await guild.members.fetch(u).catch(() => null) : null;
  if (!membro || !cargo || membro.roles.cache.has(cargo) === estudante) return;
  if (estudante) await membro.roles.add(cargo).catch(() => {});
  else await membro.roles.remove(cargo).catch(() => {});
}
