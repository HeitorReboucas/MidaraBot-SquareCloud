// CELULAR e os APPS do MiHub (25/11/2026, decidido com o dono). As regras e os dados; as telas
// ficam em telas.ts, o desenho da tela inicial em src/ui/celular-imagem.ts.
//
//   - /celular abre a tela inicial (só quem tem celular na mochila). Tiers (decisão do dono):
//     I: Gram, Chat, News, Map, Pay, Jobs ・ II: + Market ・ III: + Match. O social é de todos.
//   - Notificações só no celular (contador no ícone): NADA de DM do Discord (o documento pede).
//   - MiChat: conversa entre personagens, com bloqueio. MiMatch: só vira match se os dois curtirem.
//   - MiGram: cada post vai para o canal 📸・migram (curtir e comentar pelos botões).
//   - MiNews: a equipe publica (/admin celular) e o bot publica sozinho (promoções, aniversários).

import { randomInt, randomUUID } from "node:crypto";
import { colecao, transacao } from "../../data/banco.ts";
import { itemPorId } from "../../data/itens.ts";
import { FICHAS } from "../ficha/dados.ts";
import { mochilaDe } from "../mochila.ts";
import { somarAfinidade } from "../afinidade.ts";
import { ehContaAdmin } from "../conta-admin.ts";
import { temEspecial, usarHoje } from "../especiais.ts";
import { registrarFeito } from "../dotes.ts";
import { PROGRESSO, progressoDe } from "../progresso.ts";

/** Avisos do 🏠 MiHome (cobrança, despejo, hotel): a mesma coleção que moradia-telas.ts grava. */
const AVISOS_DA_CASA = colecao<{ lista: { frase: string; em: number }[] }>("moradias-avisos");

// ---------------- Apps e tiers ----------------

export type IdDoApp = "gram" | "chat" | "news" | "map" | "pay" | "jobs" | "home" | "market" | "match" | "fans";
export interface App { id: IdDoApp; nome: string; emoji: string; tier: 1 | 2 | 3 | 4; resumo: string }
export const APPS: readonly App[] = [
  { id: "gram", nome: "MiGram", emoji: "📷", tier: 2, resumo: "Fotos, curtidas e comentários" },
  { id: "chat", nome: "MiChat", emoji: "🗨️", tier: 1, resumo: "Mensagens entre personagens" },
  { id: "news", nome: "MiNews", emoji: "📰", tier: 2, resumo: "Notícias e eventos da cidade" },
  { id: "map", nome: "MiMap", emoji: "🗺️", tier: 1, resumo: "Cidades, lugares, lojas e empresas" },
  { id: "pay", nome: "MiBank", emoji: "💳", tier: 1, resumo: "Sua conta no banco" },
  { id: "jobs", nome: "MiJobs", emoji: "💼", tier: 1, resumo: "Vagas, crachá e o ponto" },
  { id: "home", nome: "MiHome", emoji: "🏠", tier: 4, resumo: "Alugar, comprar e cuidar da sua moradia" },
  { id: "market", nome: "MiMarket", emoji: "🛒", tier: 3, resumo: "Compre de longe (entrega +10%)" },
  { id: "match", nome: "MiMatch", emoji: "💘", tier: 2, resumo: "Conhecer gente, só com match" },
  { id: "fans", nome: "MiFans", emoji: "💋", tier: 2, resumo: "Assinaturas de criadores (🔞 +18)" },
];
export const appPorId = (id: string | null | undefined) => APPS.find((a) => a.id === id) ?? null;
export const TIERS = ["", "Celular Hoshi", "Celular Tsuki", "Celular Taiyo", "Celular Ginga"] as const;
/**
 * O que cada tier libera DENTRO dos apps (pedido do dono, 25/11/2026: restringir de verdade os mais baixos).
 * Índice = tier (0 = sem celular).
 */
export const POR_TIER = {
  contatos: [0, 5, 15, 25, 50],
  /** Mensagens guardadas por conversa (vale o maior tier dos dois). */
  mensagens: [0, 20, 50, 100, 200],
  /** Tamanho da legenda do MiGram. */
  legenda: [0, 0, 200, 350, 500],
  /** Anúncios ativos nos classificados (o MiMarket é do tier III). */
  anuncios: [0, 0, 0, 1, 3],
} as const;
/** Foto na matéria do jornal: tier III ou mais. */
export const TIER_DA_FOTO_NO_JORNAL = 3;

/** O melhor celular da mochila (0: nenhum). */
/** Conta de admin: o melhor celular (tier IV), com ou sem celular na mochila. */
export const tierDe = (u: string) => ehContaAdmin(u) ? 4 : Math.max(0, ...mochilaDe(u).itens.map((x) => itemPorId(x.id)?.tier ?? 0));
export const podeUsar = (u: string, app: App) => tierDe(u) >= app.tier;

/** Nome do personagem (ou um texto neutro). */
export const nomeDe = (u: string) => FICHAS.pegar(u)?.nome ?? "Alguém";

// ---------------- Notificações (contadores no ícone) ----------------

/** Avisos que zeram ao abrir o app (curtidas/comentários no Gram, matches novos). */
export const AVISOS = colecao<{ gram?: number; match?: number }>("celular-avisos");
/** Até quando cada pessoa leu o MiNews (ms). */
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
    home: AVISOS_DA_CASA.pegar(u)?.lista.length ?? 0,
  };
}

// ---------------- MiNews ----------------

/** "jornal": matéria de quem tem o cargo 📰 Jornalista. `mensagem`: o post no canal 📰・minews (vazio = falta postar). */
/** `foto`: arquivo em dados/news/ (matéria com imagem, pelo formulário). */
export interface Noticia {
  titulo: string; texto: string; tipo: "equipe" | "auto" | "jornal"; autor?: string; em: number; canal?: string; mensagem?: string; foto?: string; /** Já está em imagem no canal. */ img?: boolean;
  /** Casamento e nascimento automáticos: a foto é o cartão do momento, desenhado antes de postar (src/sistemas/momentos.ts). */
  momento?: { tipo: "casamento" | "nascimento"; a: string; b: string; raca?: string; sobrenome?: string };
}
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

// ---------------- MiMarket: classificados ----------------

/**
 * `item`/`qtd`: VENDA DIRETA (26/11/2026): o item do catálogo e a quantidade do lote, pelo `preco`; quem compra paga
 * pelo app (classificados.ts). Sem item: anúncio antigo, de texto livre ("Tenho interesse" abre o MiChat).
 */
export interface Anuncio {
  autor: string; titulo: string; texto: string; preco: number | null; ativo: boolean; canal: string; mensagem: string; em: number;
  item?: string; qtd?: number; comprador?: string; vendidoEm?: number;
  /** O cartão do canal já está em imagem. */
  img?: boolean;
}
export const ANUNCIOS = colecao<Anuncio>("anuncios");
export const MAX_ANUNCIOS_ATIVOS = 3;
export const maxAnuncios = (u: string) => POR_TIER.anuncios[tierDe(u)] ?? 0;
export const anunciosAtivos = () => ANUNCIOS.todos().filter(([, a]) => a.ativo).sort(([, a], [, b]) => b.em - a.em);
export const anunciosDe = (u: string) => anunciosAtivos().filter(([, a]) => a.autor === u);

// ---------------- MiChat ----------------

export interface Mensagem { de: string; texto: string; em: number }
/** `de` = "midara": aviso do sistema (ex.: o match). `total`: quantas já foram enviadas (as antigas saem de `msgs`). */
export interface Conversa { membros: [string, string]; msgs: Mensagem[]; total: number; lida: Record<string, number>; bloqueou: string[]; em: number }
export const CONVERSAS = colecao<Conversa>("conversas");
export const MAX_MENSAGEM = 500;
/** Mensagens guardadas por conversa (as mais antigas saem). */
export const GUARDADAS = 200;

export const idDaConversa = (a: string, b: string) => [a, b].sort().join(":");
export const outroDa = (c: Conversa, u: string) => (c.membros[0] === u ? c.membros[1] : c.membros[0]);
export const naoLidas = (c: Conversa, u: string) => Math.max(0, c.total - (c.lida[u] ?? 0));
export const conversasDe = (u: string) => CONVERSAS.todos().filter(([, c]) => c.membros.includes(u)).sort(([, a], [, b]) => b.em - a.em);

// Quem está com a conversa aberta na tela (telas.ts) ouve as mudanças para atualizar sozinho
// (pedido do dono, 26/11/2026: "em vez do botão Atualizar").
const ouvintes = new Set<(id: string) => void>();
export function aoMudarConversa(f: (id: string) => void): () => void {
  ouvintes.add(f);
  return () => void ouvintes.delete(f);
}
function mudou(id: string): void {
  for (const f of ouvintes) {
    try { f(id); } catch (e) { console.error("MiChat:", e); }
  }
}
/** A mensagem de índice `k` em `c.msgs` já foi vista por `u`? (lida conta pelo total, e as antigas saem de msgs) */
export const vistaPor = (c: Conversa, k: number, u: string) => (c.lida[u] ?? 0) >= c.total - c.msgs.length + k + 1;

const nova = (a: string, b: string, agora: number): Conversa => ({ membros: [a, b].sort() as [string, string], msgs: [], total: 0, lida: {}, bloqueou: [], em: agora });

/** Junta uma mensagem na conversa (quem escreveu já fica com ela lida). */
function juntar(c: Conversa, m: Mensagem): Conversa {
  const total = c.total + 1;
  const guarda = Math.max(...c.membros.map((x) => POR_TIER.mensagens[tierDe(x)] ?? 0), POR_TIER.mensagens[1]);
  return { ...c, msgs: [...c.msgs, m].slice(-guarda), total, em: m.em, lida: m.de === "midara" ? c.lida : { ...c.lida, [m.de]: total } };
}

// Número e contatos (pedido do dono, 25/11/2026): cada personagem tem um número; para mandar a PRIMEIRA
// mensagem a alguém, é preciso ter o número dele nos contatos. Conversa que já existe segue normal.
export const NUMEROS = colecao<{ numero: string }>("numeros");
export const CONTATOS = colecao<{ lista: string[] }>("contatos");
/** Um menu do Discord mostra até 25. */
export const MAX_CONTATOS = 50;
/** Facilidade com Tecnologia: contatos a mais na agenda (com celular). */
export const CONTATOS_A_MAIS = 5;
export const maxContatos = (u: string) => {
  const base = POR_TIER.contatos[tierDe(u)] ?? 0;
  return base > 0 && FICHAS.pegar(u) && temEspecial(u, "contatos_5") ? base + CONTATOS_A_MAIS : base;
};
const digitos = (s: string) => s.replace(/\D/g, "");

/** O número do personagem (090-XXXX-XXXX, celular no Japão). Nasce na primeira vez que é pedido. */
export function numeroDe(u: string): string {
  const ja = NUMEROS.pegar(u)?.numero;
  if (ja) return ja;
  return transacao(() => {
    const usados = new Set(NUMEROS.todos().map(([, n]) => n.numero));
    let n: string;
    do n = `090-${String(randomInt(0, 10_000)).padStart(4, "0")}-${String(randomInt(0, 10_000)).padStart(4, "0")}`; while (usados.has(n));
    NUMEROS.gravar(u, { numero: n });
    return n;
  });
}
export const donoDoNumero = (numero: string) => NUMEROS.todos().find(([, n]) => digitos(n.numero) === digitos(numero))?.[0] ?? null;
export const contatosDe = (u: string) => CONTATOS.pegar(u)?.lista ?? [];
export const temContato = (u: string, outro: string) => contatosDe(u).includes(outro);
/** Salva sem perguntar (match, "Tenho interesse" do anúncio). Lotado: não salva. */
export function salvarContato(u: string, outro: string): boolean {
  const lista = contatosDe(u);
  if (lista.includes(outro)) return true;
  if (u === outro || lista.length >= maxContatos(u)) return false;
  CONTATOS.gravar(u, { lista: [...lista, outro] });
  return true;
}
export function adicionarPorNumero(u: string, numero: string): { ok: true; contato: string } | { ok: false; erro: string } {
  const outro = donoDoNumero(numero);
  if (!digitos(numero) || !outro || !FICHAS.pegar(outro)) return { ok: false, erro: "Esse número não existe." };
  if (outro === u) return { ok: false, erro: "Esse é o seu número." };
  if (temContato(u, outro)) return { ok: false, erro: `${nomeDe(outro)} já está nos seus contatos.` };
  if (!salvarContato(u, outro)) return { ok: false, erro: `A agenda do seu celular cabe ${maxContatos(u)} contatos: tire alguém ou troque de celular.` };
  return { ok: true, contato: outro };
}
export const tirarContato = (u: string, outro: string) => CONTATOS.gravar(u, { lista: contatosDe(u).filter((x) => x !== outro) });

export type Envio = { ok: true; conversa: string } | { ok: false; erro: string };

/** Uma pessoa manda mensagem para outra. Respeita o bloqueio (de qualquer um dos dois). */
export function mandarMensagem(de: string, para: string, texto: string, agora = Date.now()): Envio {
  const limpo = texto.trim().slice(0, MAX_MENSAGEM);
  if (!limpo) return { ok: false, erro: "Mensagem vazia." };
  if (de === para) return { ok: false, erro: "Não dá para mandar mensagem para si mesmo(a)." };
  if (!FICHAS.pegar(de) || !FICHAS.pegar(para)) return { ok: false, erro: "Essa pessoa não tem personagem." };
  const id = idDaConversa(de, para);
  const r: Envio = transacao(() => {
    const existe = CONVERSAS.pegar(id);
    if (!existe && !temContato(de, para)) return { ok: false as const, erro: "Para mandar a primeira mensagem, salve o número dessa pessoa nos 📇 Contatos." };
    const c = existe ?? nova(de, para, agora);
    if (c.bloqueou.length) return { ok: false as const, erro: c.bloqueou.includes(de) ? "Você bloqueou essa conversa: desbloqueie para mandar." : "Não dá para mandar mensagem para essa pessoa." };
    CONVERSAS.gravar(id, juntar(c, { de, texto: limpo, em: agora }));
    somarAfinidade(de, para, 2, "chat", agora); // conversar no MiChat sobe um pouco a afinidade (teto por dia)
    return { ok: true as const, conversa: id };
  });
  if (r.ok) {
    mudou(id);
    registrarFeito(de, "bom_ouvinte"); // o feito do Bom Ouvinte: mensagens no MiChat (nunca falha o envio)
  }
  return r;
}

/** Aviso do sistema numa conversa entre duas pessoas (ex.: o match). */
export function avisoNaConversa(a: string, b: string, texto: string, agora = Date.now()): string {
  const id = idDaConversa(a, b);
  CONVERSAS.gravar(id, juntar(CONVERSAS.pegar(id) ?? nova(a, b, agora), { de: "midara", texto, em: agora }));
  mudou(id);
  return id;
}

/** Abre a conversa (só quem participa) e marca tudo como lido. */
export function lerConversa(id: string, u: string): Conversa | null {
  const c = CONVERSAS.pegar(id);
  if (!c || !c.membros.includes(u)) return null;
  if (!naoLidas(c, u)) return c;
  const lida = CONVERSAS.gravar(id, { ...c, lida: { ...c.lida, [u]: c.total } });
  mudou(id); // quem mandou vê o "Visualizada"
  return lida;
}

/** Bloqueia ou desbloqueia a conversa (quem bloqueou é quem desbloqueia). Devolve se ficou bloqueada. */
export function alternarBloqueio(id: string, u: string): boolean {
  const c = CONVERSAS.pegar(id);
  if (!c || !c.membros.includes(u)) return false;
  const bloqueou = c.bloqueou.includes(u) ? c.bloqueou.filter((x) => x !== u) : [...c.bloqueou, u];
  CONVERSAS.gravar(id, { ...c, bloqueou });
  mudou(id);
  return bloqueou.includes(u);
}

// ---------------- MiGram ----------------

export interface Comentario { de: string; texto: string; em: number }
/** `nomeDoAutor`: o nome guardado de quem postou quando ele virou NPC (troca de personagem, familia.ts). */
export interface Post { autor: string; nomeDoAutor?: string; legenda: string; /** Nome do anexo da foto no post do canal. */ foto: string | null; canal: string; mensagem: string; curtidas: string[]; comentarios: Comentario[]; em: number; /** Já está em imagem no canal. */ img?: boolean }
export const POSTS = colecao<Post>("gram-posts");
export const MAX_LEGENDA = 500;
export const maxLegenda = (u: string) => POR_TIER.legenda[tierDe(u)] ?? 0;

/** Talento Artístico: XP do primeiro post do dia no MiGram. */
export const XP_DO_POST = 30;
/** Postou no MiGram: com o Talento Artístico, o primeiro post do dia dá +30 XP. Devolve o XP. Nunca falha quem chamou. */
export function xpDoPost(u: string, agora = Date.now()): number {
  try {
    if (!FICHAS.pegar(u) || !temEspecial(u, "post_xp", agora) || !usarHoje(u, "post_xp", agora)) return 0;
    const p = progressoDe(u);
    PROGRESSO.gravar(u, { ...p, xp: p.xp + XP_DO_POST });
    return XP_DO_POST;
  } catch (e) {
    console.error("XP do post:", e);
    return 0;
  }
}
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

// Seguir pessoas (26/11/2026): cada um guarda QUEM SEGUE; os seguidores saem dessa lista. O feed tem a aba
// "Seguindo" (só os posts de quem você segue) e cada personagem tem o perfil dele no app.
export const SEGUINDO = colecao<{ lista: string[] }>("gram-seguindo");
export const seguindoDe = (u: string) => SEGUINDO.pegar(u)?.lista ?? [];
export const segue = (u: string, outro: string) => seguindoDe(u).includes(outro);
export const seguidoresDe = (u: string) => SEGUINDO.todos().filter(([id, s]) => id !== u && s.lista.includes(u) && FICHAS.pegar(id)).map(([id]) => id);

/** Segue ou deixa de seguir. Devolve se ficou seguindo (null: não dá, é você ou não tem personagem). Avisa só no seguir. */
export function alternarSeguir(u: string, outro: string): boolean | null {
  if (u === outro || !FICHAS.pegar(outro)) return null;
  return transacao(() => {
    const lista = seguindoDe(u);
    const seguiu = !lista.includes(outro);
    SEGUINDO.gravar(u, { lista: seguiu ? [...lista, outro] : lista.filter((x) => x !== outro) });
    if (seguiu) avisar(outro, "gram");
    return seguiu;
  });
}

// ---------------- MiMatch ----------------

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
    salvarContato(u, outro);
    salvarContato(outro, u);
    avisoNaConversa(u, outro, `💞 ${nomeDe(u)} e ${nomeDe(outro)} deram match no MiMatch! Digam oi ♡`, agora);
    avisar(outro, "match");
    return { match: true };
  });
}
