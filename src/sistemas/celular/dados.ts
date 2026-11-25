// CELULAR e os APPS do MidaraHub (25/11/2026, decidido com o dono). As regras e os dados; as telas
// ficam em telas.ts, o desenho da tela inicial em src/ui/celular-imagem.ts.
//
//   - /celular abre a tela inicial (só quem tem celular na mochila). Tiers (decisão do dono):
//     I: Gram, Chat, News, Map, Pay, Jobs ・ II: + Market ・ III: + Match. O social é de todos.
//   - Notificações só no celular (contador no ícone): NADA de DM do Discord (o documento pede).
//   - MidaraChat: conversa entre personagens, com bloqueio. MidaraMatch: só vira match se os dois curtirem.
//   - MidaraGram: cada post vai para o canal 📸・midaragram (curtir e comentar pelos botões).
//   - MidaraNews: a equipe publica (/admin celular) e o bot publica sozinho (promoções, aniversários).

import { randomUUID } from "node:crypto";
import { colecao, transacao } from "../../data/banco.ts";
import { itemPorId } from "../../data/itens.ts";
import { FICHAS } from "../ficha/dados.ts";
import { mochilaDe } from "../mochila.ts";

// ---------------- Apps e tiers ----------------

export type IdDoApp = "gram" | "chat" | "news" | "map" | "pay" | "jobs" | "market" | "match";
export interface App { id: IdDoApp; nome: string; emoji: string; tier: 1 | 2 | 3; resumo: string }
export const APPS: readonly App[] = [
  { id: "gram", nome: "MidaraGram", emoji: "📷", tier: 1, resumo: "Fotos, curtidas e comentários" },
  { id: "chat", nome: "MidaraChat", emoji: "🗨️", tier: 1, resumo: "Mensagens entre personagens" },
  { id: "news", nome: "MidaraNews", emoji: "📰", tier: 1, resumo: "Notícias e eventos da cidade" },
  { id: "map", nome: "MidaraMap", emoji: "🗺️", tier: 1, resumo: "Cidades, lugares, lojas e empresas" },
  { id: "pay", nome: "MidaraPay", emoji: "💳", tier: 1, resumo: "Sua conta do MiBank" },
  { id: "jobs", nome: "MidaraJobs", emoji: "💼", tier: 1, resumo: "Vagas, crachá e o ponto" },
  { id: "market", nome: "MidaraMarket", emoji: "🛒", tier: 2, resumo: "Compre de longe (entrega +10%)" },
  { id: "match", nome: "MidaraMatch", emoji: "💘", tier: 3, resumo: "Conhecer gente, só com match" },
];
export const appPorId = (id: string | null | undefined) => APPS.find((a) => a.id === id) ?? null;
export const TIERS = ["", "Celular básico", "Celular intermediário", "Celular top de linha"] as const;

/** O melhor celular da mochila (0: nenhum). */
export const tierDe = (u: string) => Math.max(0, ...mochilaDe(u).itens.map((x) => itemPorId(x.id)?.tier ?? 0));
export const podeUsar = (u: string, app: App) => tierDe(u) >= app.tier;

/** Nome do personagem (ou um texto neutro). */
export const nomeDe = (u: string) => FICHAS.pegar(u)?.nome ?? "Alguém";

// ---------------- Notificações (contadores no ícone) ----------------

/** Avisos que zeram ao abrir o app (curtidas/comentários no Gram, matches novos). */
export const AVISOS = colecao<{ gram?: number; match?: number }>("celular-avisos");
/** Até quando cada pessoa leu o MidaraNews (ms). */
export const LIDO = colecao<{ news?: number }>("celular-lido");

export function avisar(u: string, app: "gram" | "match", n = 1): void {
  const a = AVISOS.pegar(u) ?? {};
  AVISOS.gravar(u, { ...a, [app]: (a[app] ?? 0) + n });
}
export function zerarAvisos(u: string, app: "gram" | "match"): void {
  const a = AVISOS.pegar(u);
  if (a?.[app]) AVISOS.gravar(u, { ...a, [app]: 0 });
}

/** O contador de cada app para essa pessoa. */
export function notificacoes(u: string): Partial<Record<IdDoApp, number>> {
  const a = AVISOS.pegar(u) ?? {};
  const lido = LIDO.pegar(u)?.news ?? 0;
  return {
    chat: conversasDe(u).reduce((s, [, c]) => s + naoLidas(c, u), 0),
    news: NOTICIAS.todos().filter(([, n]) => n.em > lido).length,
    gram: a.gram ?? 0,
    match: a.match ?? 0,
  };
}

// ---------------- MidaraNews ----------------

/** "jornal": matéria de quem tem o cargo 📰 Jornalista. `mensagem`: o post no canal 📰・midaranews (vazio = falta postar). */
export interface Noticia { titulo: string; texto: string; tipo: "equipe" | "auto" | "jornal"; autor?: string; em: number; canal?: string; mensagem?: string }
export const NOTICIAS = colecao<Noticia>("noticias");

export function publicarNoticia(n: Omit<Noticia, "em">, agora = Date.now()): string {
  const id = `${agora.toString(36)}-${randomUUID().slice(0, 8)}`;
  NOTICIAS.gravar(id, { ...n, titulo: n.titulo.slice(0, 100), texto: n.texto.slice(0, 1000), em: agora });
  return id;
}
export const noticiasRecentes = () => NOTICIAS.todos().sort(([, a], [, b]) => b.em - a.em);
export const marcarNewsLido = (u: string, agora = Date.now()) => LIDO.gravar(u, { ...LIDO.pegar(u), news: agora });

/** Notícias que ainda não foram para o canal (a rotina posta). */
export const noticiasSemPost = () => NOTICIAS.todos().filter(([, n]) => !n.mensagem).sort(([, a], [, b]) => a.em - b.em);

// ---------------- MidaraMarket: classificados ----------------

export interface Anuncio { autor: string; titulo: string; texto: string; preco: number | null; ativo: boolean; canal: string; mensagem: string; em: number }
export const ANUNCIOS = colecao<Anuncio>("anuncios");
export const MAX_ANUNCIOS_ATIVOS = 3;
export const anunciosAtivos = () => ANUNCIOS.todos().filter(([, a]) => a.ativo).sort(([, a], [, b]) => b.em - a.em);
export const anunciosDe = (u: string) => anunciosAtivos().filter(([, a]) => a.autor === u);

// ---------------- MidaraChat ----------------

export interface Mensagem { de: string; texto: string; em: number }
/** `de` = "midara": aviso do sistema (ex.: o match). `total`: quantas já foram enviadas (as antigas saem de `msgs`). */
export interface Conversa { membros: [string, string]; msgs: Mensagem[]; total: number; lida: Record<string, number>; bloqueou: string[]; em: number }
export const CONVERSAS = colecao<Conversa>("conversas");
export const MAX_MENSAGEM = 500;
/** Mensagens guardadas por conversa (as mais antigas saem). */
export const GUARDADAS = 100;

export const idDaConversa = (a: string, b: string) => [a, b].sort().join(":");
export const outroDa = (c: Conversa, u: string) => (c.membros[0] === u ? c.membros[1] : c.membros[0]);
export const naoLidas = (c: Conversa, u: string) => Math.max(0, c.total - (c.lida[u] ?? 0));
export const conversasDe = (u: string) => CONVERSAS.todos().filter(([, c]) => c.membros.includes(u)).sort(([, a], [, b]) => b.em - a.em);

const nova = (a: string, b: string, agora: number): Conversa => ({ membros: [a, b].sort() as [string, string], msgs: [], total: 0, lida: {}, bloqueou: [], em: agora });

/** Junta uma mensagem na conversa (quem escreveu já fica com ela lida). */
function juntar(c: Conversa, m: Mensagem): Conversa {
  const total = c.total + 1;
  return { ...c, msgs: [...c.msgs, m].slice(-GUARDADAS), total, em: m.em, lida: m.de === "midara" ? c.lida : { ...c.lida, [m.de]: total } };
}

export type Envio = { ok: true; conversa: string } | { ok: false; erro: string };

/** Uma pessoa manda mensagem para outra. Respeita o bloqueio (de qualquer um dos dois). */
export function mandarMensagem(de: string, para: string, texto: string, agora = Date.now()): Envio {
  const limpo = texto.trim().slice(0, MAX_MENSAGEM);
  if (!limpo) return { ok: false, erro: "Mensagem vazia." };
  if (de === para) return { ok: false, erro: "Não dá para mandar mensagem para si mesmo(a)." };
  if (!FICHAS.pegar(de) || !FICHAS.pegar(para)) return { ok: false, erro: "Essa pessoa não tem personagem." };
  const id = idDaConversa(de, para);
  return transacao(() => {
    const c = CONVERSAS.pegar(id) ?? nova(de, para, agora);
    if (c.bloqueou.length) return { ok: false as const, erro: c.bloqueou.includes(de) ? "Você bloqueou essa conversa: desbloqueie para mandar." : "Não dá para mandar mensagem para essa pessoa." };
    CONVERSAS.gravar(id, juntar(c, { de, texto: limpo, em: agora }));
    return { ok: true as const, conversa: id };
  });
}

/** Aviso do sistema numa conversa entre duas pessoas (ex.: o match). */
export function avisoNaConversa(a: string, b: string, texto: string, agora = Date.now()): string {
  const id = idDaConversa(a, b);
  CONVERSAS.gravar(id, juntar(CONVERSAS.pegar(id) ?? nova(a, b, agora), { de: "midara", texto, em: agora }));
  return id;
}

/** Abre a conversa (só quem participa) e marca tudo como lido. */
export function lerConversa(id: string, u: string): Conversa | null {
  const c = CONVERSAS.pegar(id);
  if (!c || !c.membros.includes(u)) return null;
  return naoLidas(c, u) ? CONVERSAS.gravar(id, { ...c, lida: { ...c.lida, [u]: c.total } }) : c;
}

/** Bloqueia ou desbloqueia a conversa (quem bloqueou é quem desbloqueia). Devolve se ficou bloqueada. */
export function alternarBloqueio(id: string, u: string): boolean {
  const c = CONVERSAS.pegar(id);
  if (!c || !c.membros.includes(u)) return false;
  const bloqueou = c.bloqueou.includes(u) ? c.bloqueou.filter((x) => x !== u) : [...c.bloqueou, u];
  CONVERSAS.gravar(id, { ...c, bloqueou });
  return bloqueou.includes(u);
}

// ---------------- MidaraGram ----------------

export interface Comentario { de: string; texto: string; em: number }
export interface Post { autor: string; legenda: string; /** Nome do anexo da foto no post do canal. */ foto: string | null; canal: string; mensagem: string; curtidas: string[]; comentarios: Comentario[]; em: number }
export const POSTS = colecao<Post>("gram-posts");
export const MAX_LEGENDA = 500;
export const MAX_COMENTARIO = 300;

export const postsRecentes = () => POSTS.todos().sort(([, a], [, b]) => b.em - a.em);

/** Curte ou descurte. Devolve se ficou curtido. Avisa o autor só na curtida nova. */
export function alternarCurtida(id: string, u: string): boolean | null {
  return transacao(() => {
    const p = POSTS.pegar(id);
    if (!p) return null;
    const curtiu = !p.curtidas.includes(u);
    POSTS.gravar(id, { ...p, curtidas: curtiu ? [...p.curtidas, u] : p.curtidas.filter((x) => x !== u) });
    if (curtiu && u !== p.autor) avisar(p.autor, "gram");
    return curtiu;
  });
}

export function comentar(id: string, u: string, texto: string, agora = Date.now()): Post | null {
  const limpo = texto.trim().slice(0, MAX_COMENTARIO);
  if (!limpo) return null;
  return transacao(() => {
    const p = POSTS.pegar(id);
    if (!p) return null;
    const novo = { ...p, comentarios: [...p.comentarios, { de: u, texto: limpo, em: agora }].slice(-200) };
    POSTS.gravar(id, novo);
    if (u !== p.autor) avisar(p.autor, "gram");
    return novo;
  });
}

// ---------------- MidaraMatch ----------------

export interface PerfilDoMatch { bio: string; ativo: boolean; curtiu: string[]; passou: string[] }
export const MATCH = colecao<PerfilDoMatch>("match");
export const MAX_BIO = 300;

export function salvarBio(u: string, bio: string): PerfilDoMatch {
  const p = MATCH.pegar(u) ?? { bio: "", ativo: true, curtiu: [], passou: [] };
  return MATCH.gravar(u, { ...p, bio: bio.trim().slice(0, MAX_BIO) });
}

/** O próximo perfil para ver: ativo, com personagem, nem você, nem já curtido ou passado. */
export function proximoPerfil(u: string, sorte: () => number = Math.random): string | null {
  const eu = MATCH.pegar(u);
  if (!eu) return null;
  const vistos = new Set([u, ...eu.curtiu, ...eu.passou]);
  const lista = MATCH.todos().filter(([id, p]) => p.ativo && !vistos.has(id) && FICHAS.pegar(id)).map(([id]) => id);
  return lista.length ? lista[Math.floor(sorte() * lista.length)]! : null;
}

export const ehMatch = (a: string, b: string) => !!MATCH.pegar(a)?.curtiu.includes(b) && !!MATCH.pegar(b)?.curtiu.includes(a);
export const matchesDe = (u: string) => (MATCH.pegar(u)?.curtiu ?? []).filter((x) => ehMatch(u, x));

/** Curtir (true) ou passar (false). Curtida dos dois lados vira MATCH: abre o chat e avisa o outro. */
export function decidir(u: string, outro: string, curtir: boolean, agora = Date.now()): { match: boolean } {
  return transacao(() => {
    const eu = MATCH.pegar(u);
    if (!eu || u === outro) return { match: false };
    MATCH.gravar(u, curtir ? { ...eu, curtiu: [...new Set([...eu.curtiu, outro])] } : { ...eu, passou: [...new Set([...eu.passou, outro])] });
    if (!curtir || !ehMatch(u, outro)) return { match: false };
    avisoNaConversa(u, outro, `💞 ${nomeDe(u)} e ${nomeDe(outro)} deram match no MidaraMatch! Digam oi ♡`, agora);
    avisar(outro, "match");
    return { match: true };
  });
}
