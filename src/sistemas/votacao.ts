// 🗳️ VOTAÇÕES (pedido do dono, 30/11/2026: "um comando para admin criar votação com tela, e quem é boost conta como 2× voto").
//
// A equipe cria pelo `/admin-mundo votacao criar` (pergunta, 2 a 10 opções separadas por ";", duração em horas, canal e cargo
// para marcar, se quiser). O bot posta um container com a TELA EM IMAGEM (src/ui/votacao-imagem.ts: a pergunta, uma barra por
// opção com a porcentagem e os votos) e um botão por opção. Qualquer membro vota clicando: outra opção TROCA o voto, a mesma
// TIRA. Quem está impulsionando o servidor NA HORA DO VOTO vota com peso 2 (`PESO_DO_BOOSTER`); o peso fica gravado no voto
// (votar de novo confere outra vez). A imagem se redesenha alguns segundos depois do clique (vários cliques juntos = um desenho
// só). No fim do prazo (rotina de 1 min) ou pelo `encerrar`, a tela mostra a vencedora com a coroa e os botões travam.
//
// Coleção "votacoes" em PROTEGIDAS (reset.ts): é do servidor, não de uma pessoa.

import { AttachmentBuilder, ButtonStyle, type ButtonBuilder, type Guild, type Interaction } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { aviso, barra, botao, cartao, imagem, linha, texto, type Payload, edicao } from "../ui/container.ts";
import { descricaoDaVotacao, desenharVotacao, type DadosDaVotacao } from "../ui/votacao-imagem.ts";

export interface Voto {
  opcao: number;
  /** 2 se a pessoa impulsionava o servidor quando votou. */
  peso: number;
  em: number;
}

export interface Votacao {
  pergunta: string;
  opcoes: string[];
  /** id do usuário → voto. */
  votos: Record<string, Voto>;
  criadaPor: string;
  criadaEm: number;
  fimEm: number;
  canal: string;
  /** Cargo marcado ao postar (a menção fica no topo da mensagem). */
  cargo?: string | null;
  mensagem?: string;
  status: "aberta" | "encerrada";
  /** Quem encerrou antes do prazo (null = acabou o tempo). */
  encerradaPor?: string | null;
  encerradaEm?: number;
}

export const VOTACOES = colecao<Votacao>("votacoes");

export const PESO_DO_BOOSTER = 2;
export const OPCOES_DA_VOTACAO = { min: 2, max: 10, tamanho: 80 } as const;
export const PERGUNTA_MAX = 200;
export const HORAS_DA_VOTACAO = { min: 1, max: 720, padrao: 24 } as const;
/** Os números dos botões (e da imagem). */
export const NUMEROS = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"] as const;

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };

/** "Sim; Não; Talvez" (ou separado por "|" ou quebra de linha) → as opções limpas, sem repetir. */
export function lerOpcoes(s: string): Resultado<{ opcoes: string[] }> {
  const opcoes = s.split(/[;|\n]/).map((x) => x.trim().replace(/\s+/g, " ")).filter(Boolean);
  const { min, max, tamanho } = OPCOES_DA_VOTACAO;
  if (opcoes.length < min) return { ok: false, erro: `Pelo menos ${min} opções, separadas por ";" (ex.: Sim; Não).` };
  if (opcoes.length > max) return { ok: false, erro: `No máximo ${max} opções (vieram ${opcoes.length}).` };
  const longa = opcoes.find((o) => o.length > tamanho);
  if (longa) return { ok: false, erro: `Cada opção cabe em ${tamanho} caracteres: "${longa.slice(0, 40)}…" passou.` };
  const vistas = new Set<string>();
  for (const o of opcoes) {
    const k = o.toLocaleLowerCase("pt-BR");
    if (vistas.has(k)) return { ok: false, erro: `A opção "${o}" está repetida.` };
    vistas.add(k);
  }
  return { ok: true, opcoes };
}

export function novaVotacao(d: { pergunta: string; opcoes: string[]; horas: number; criadaPor: string; canal: string; cargo?: string | null }, agora = Date.now()): Votacao {
  return {
    pergunta: d.pergunta.trim(), opcoes: d.opcoes, votos: {}, criadaPor: d.criadaPor, criadaEm: agora,
    fimEm: agora + d.horas * 60 * 60 * 1000, canal: d.canal, cargo: d.cargo ?? null, status: "aberta",
  };
}

export type AcaoDoVoto = "votou" | "trocou" | "tirou";

/** Um clique na opção `opcao` (0…): vota, troca ou tira. O peso é conferido de novo a cada clique. Função pura. */
export function votar(v: Votacao, u: string, opcao: number, booster: boolean, agora = Date.now()): Resultado<{ votacao: Votacao; acao: AcaoDoVoto; peso: number }> {
  if (v.status !== "aberta" || agora >= v.fimEm) return { ok: false, erro: "Esta votação já foi encerrada." };
  if (!Number.isInteger(opcao) || opcao < 0 || opcao >= v.opcoes.length) return { ok: false, erro: "Essa opção não existe." };
  const antes = v.votos[u];
  const votos = { ...v.votos };
  const peso = booster ? PESO_DO_BOOSTER : 1;
  if (antes?.opcao === opcao) {
    delete votos[u];
    return { ok: true, votacao: { ...v, votos }, acao: "tirou", peso: antes.peso };
  }
  votos[u] = { opcao, peso, em: agora };
  return { ok: true, votacao: { ...v, votos }, acao: antes ? "trocou" : "votou", peso };
}

export interface Apuracao {
  /** Por opção: votos (com o peso), pessoas e quantas dessas eram booster. */
  opcoes: { texto: string; votos: number; pessoas: number; boosters: number; fracao: number }[];
  total: number;
  pessoas: number;
  boosters: number;
  /** As de mais votos (empate = várias); vazio sem nenhum voto. */
  vencedoras: number[];
}

export function apurar(v: Votacao): Apuracao {
  const opcoes = v.opcoes.map((texto) => ({ texto, votos: 0, pessoas: 0, boosters: 0, fracao: 0 }));
  for (const voto of Object.values(v.votos)) {
    const o = opcoes[voto.opcao];
    if (!o) continue;
    o.votos += voto.peso;
    o.pessoas++;
    if (voto.peso > 1) o.boosters++;
  }
  const total = opcoes.reduce((s, o) => s + o.votos, 0);
  for (const o of opcoes) o.fracao = total ? o.votos / total : 0;
  const maior = Math.max(0, ...opcoes.map((o) => o.votos));
  return {
    opcoes, total,
    pessoas: opcoes.reduce((s, o) => s + o.pessoas, 0),
    boosters: opcoes.reduce((s, o) => s + o.boosters, 0),
    vencedoras: maior > 0 ? opcoes.flatMap((o, i) => (o.votos === maior ? [i] : [])) : [],
  };
}

/** Encerra (pelo tempo ou pela equipe). Função pura. */
export const encerrada = (v: Votacao, por: string | null, agora = Date.now()): Votacao => ({ ...v, status: "encerrada", encerradaPor: por, encerradaEm: agora });

export const pct = (f: number) => `${Math.round(f * 100)}%`;
const n = (x: number) => x.toLocaleString("pt-BR");
const plural = (x: number, um: string, varios: string) => `${n(x)} ${x === 1 ? um : varios}`;
const horaBR = (ms: number) => new Date(ms).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", " às");

// ---------------- A mensagem ----------------

function dadosDaImagem(id: string, v: Votacao): DadosDaVotacao {
  const a = apurar(v);
  return {
    pergunta: v.pergunta,
    numero: id.slice(-4).toUpperCase(),
    aberta: v.status === "aberta",
    quando: v.status === "aberta" ? `Encerra em ${horaBR(v.fimEm)} (Brasília)` : `Encerrada em ${horaBR(v.encerradaEm ?? v.fimEm)}`,
    pessoas: a.pessoas,
    boosters: a.boosters,
    total: a.total,
    opcoes: a.opcoes.map((o, i) => ({ ...o, numero: NUMEROS[i]!, vencedora: v.status === "encerrada" && a.vencedoras.includes(i) })),
    peso: PESO_DO_BOOSTER,
  };
}

/** Os botões das opções, 5 por linha. Encerrada: travados, a vencedora em verde. */
function botoes(id: string, v: Votacao): ReturnType<typeof linha>[] {
  const a = apurar(v);
  const fechada = v.status !== "aberta";
  const lista: ButtonBuilder[] = v.opcoes.map((o, i) => botao({
    id: `vot:v:${id}:${i}`,
    rotulo: o.length > 70 ? `${o.slice(0, 69)}…` : o,
    emoji: NUMEROS[i],
    estilo: fechada && a.vencedoras.includes(i) ? ButtonStyle.Success : ButtonStyle.Secondary,
    desativado: fechada,
  }));
  const linhas = [];
  for (let k = 0; k < lista.length; k += 5) linhas.push(linha(...lista.slice(k, k + 5)));
  return linhas;
}

/** O resultado em texto (quando o desenho falha). */
export function resultadoEmTexto(v: Votacao): string {
  const a = apurar(v);
  return [
    `## 🗳️ ${v.pergunta}`,
    ...a.opcoes.map((o, i) => `${a.vencedoras.includes(i) && v.status === "encerrada" ? "👑" : NUMEROS[i]} **${o.texto}**\n${barra(o.fracao)} ${pct(o.fracao)} ・ ${plural(o.votos, "voto", "votos")}`),
    `-# ${plural(a.pessoas, "pessoa votou", "pessoas votaram")} ・ 🚀 ${plural(a.boosters, "booster", "boosters")}`,
  ].join("\n");
}

/** A tela em imagem (anexo "votacao.webp"); null se o desenho falhar (volta ao resultado em texto). */
export async function arteDaVotacao(id: string, v: Votacao): Promise<{ componente: ReturnType<typeof imagem>; arquivo: AttachmentBuilder } | null> {
  const d = dadosDaImagem(id, v);
  try {
    return { componente: imagem("attachment://votacao.webp", descricaoDaVotacao(d)), arquivo: new AttachmentBuilder(await desenharVotacao(d), { name: "votacao.webp" }) };
  } catch (e) {
    console.error("Imagem da votação:", e);
    return null;
  }
}

/** A mensagem pública da votação (imagem + botões). `marcar`: a menção do cargo notifica (só ao postar). */
export async function mensagemDaVotacao(id: string, v: Votacao, marcar = false): Promise<Payload> {
  const cargo = v.cargo ?? null;
  const arte = await arteDaVotacao(id, v);
  const aberta = v.status === "aberta";
  const p = cartao("central", [
    cargo ? texto(`<@&${cargo}>`) : null,
    arte ? arte.componente : texto(resultadoEmTexto(v)),
    texto(aberta
      ? `🚀 **Quem impulsiona o servidor vota com peso ${PESO_DO_BOOSTER}.** Clique numa opção para votar; em outra para trocar; na mesma para tirar o voto.\n-# Encerra <t:${Math.floor(v.fimEm / 1000)}:R>`
      : `🔒 **Votação encerrada.** ${apurar(v).vencedoras.length ? "Obrigado a todos que votaram ♡" : "Ninguém votou."}`),
    ...botoes(id, v),
  ], { anexos: arte ? [arte.arquivo] : [], modulo: "social" });
  return cargo && marcar ? { ...p, allowedMentions: { roles: [cargo] } } : p;
}

// ---------------- Discord ----------------

/** Posta a votação no canal e guarda a mensagem. Devolve o id da votação. */
export async function postarVotacao(guild: Guild, v: Votacao): Promise<Resultado<{ id: string; url: string }>> {
  const canal = await guild.channels.fetch(v.canal).catch(() => null);
  if (!canal?.isSendable()) return { ok: false, erro: "O bot não consegue mandar mensagem nesse canal." };
  const id = `${Date.now().toString(36)}${Math.floor(Math.random() * 36 ** 3).toString(36).padStart(3, "0")}`;
  VOTACOES.gravar(id, v);
  try {
    const m = await canal.send(await mensagemDaVotacao(id, v, true));
    VOTACOES.gravar(id, { ...v, mensagem: m.id });
    return { ok: true, id, url: m.url };
  } catch (e) {
    VOTACOES.apagar(id);
    return { ok: false, erro: `O Discord recusou a mensagem: ${(e as Error).message}` };
  }
}

/** Redesenha a mensagem pública agora. */
export async function atualizarMensagem(guild: Guild, id: string): Promise<void> {
  const v = VOTACOES.pegar(id);
  if (!v?.mensagem) return;
  const canal = await guild.channels.fetch(v.canal).catch(() => null);
  if (!canal?.isTextBased()) return;
  await canal.messages.edit(v.mensagem, edicao(await mensagemDaVotacao(id, v))).catch((e) => console.error("Votação (mensagem):", e));
}

// Vários cliques em seguida viram um desenho só: o primeiro arma o relógio, os outros só esperam.
const ESPERA_DO_DESENHO_MS = 2500;
const agendados = new Map<string, ReturnType<typeof setTimeout>>();
function agendarAtualizacao(guild: Guild, id: string): void {
  if (agendados.has(id)) return;
  agendados.set(id, setTimeout(() => {
    agendados.delete(id);
    void atualizarMensagem(guild, id);
  }, ESPERA_DO_DESENHO_MS));
}

/** Encerra pela equipe (ou pelo tempo, `por` = null) e redesenha. */
export async function encerrarVotacao(guild: Guild, id: string, por: string | null): Promise<Resultado<{ votacao: Votacao }>> {
  const v = VOTACOES.pegar(id);
  if (!v) return { ok: false, erro: "Votação não encontrada." };
  if (v.status !== "aberta") return { ok: false, erro: "Esta votação já está encerrada." };
  const fim = VOTACOES.gravar(id, encerrada(v, por));
  const t = agendados.get(id);
  if (t) { clearTimeout(t); agendados.delete(id); }
  await atualizarMensagem(guild, id);
  return { ok: true, votacao: fim };
}

/** De minuto em minuto: as que passaram do prazo encerram. */
export async function rotinaDasVotacoes(guild: Guild, agora = Date.now()): Promise<void> {
  for (const [id, v] of VOTACOES.todos()) if (v.status === "aberta" && agora >= v.fimEm) await encerrarVotacao(guild, id, null);
}

/** Resumo de uma votação para a equipe (o `ver`). */
export function resumoParaEquipe(id: string, v: Votacao, guildId: string): string {
  const a = apurar(v);
  const quem = (i: number) => Object.entries(v.votos).filter(([, x]) => x.opcao === i).map(([u, x]) => `<@${u}>${x.peso > 1 ? " 🚀" : ""}`);
  return [
    `## 🗳️ ${v.pergunta}`,
    `-# \`${id}\` ・ ${v.status === "aberta" ? `aberta, encerra <t:${Math.floor(v.fimEm / 1000)}:R>` : `encerrada${v.encerradaPor ? ` por <@${v.encerradaPor}>` : " pelo tempo"}`} ・ criada por <@${v.criadaPor}>${v.mensagem ? ` ・ https://discord.com/channels/${guildId}/${v.canal}/${v.mensagem}` : ""}`,
    ...a.opcoes.map((o, i) => {
      const lista = quem(i);
      return `${NUMEROS[i]} **${o.texto}**: ${pct(o.fracao)} ・ ${plural(o.votos, "voto", "votos")} (${plural(o.pessoas, "pessoa", "pessoas")}${o.boosters ? `, 🚀 ${o.boosters}` : ""})\n-# ${lista.length ? lista.slice(0, 40).join(" ") + (lista.length > 40 ? ` e mais ${lista.length - 40}` : "") : "ninguém"}`;
    }),
  ].join("\n").slice(0, 3800);
}

/** Trata `vot:v:<id>:<opção>`: o clique de voto (resposta só para quem clicou). */
export async function tratarVotacao(i: Interaction): Promise<boolean> {
  const cid = "customId" in i ? i.customId : "";
  if (!cid.startsWith("vot:") || !i.isButton() || !i.inCachedGuild()) return false;
  const [, acao, id, n] = cid.split(":");
  if (acao !== "v" || !id) return true;
  if (i.user.bot) return true;
  const booster = Boolean(i.member.premiumSinceTimestamp);
  const r = transacao(() => {
    const v = VOTACOES.pegar(id);
    if (!v) return { ok: false as const, erro: "Esta votação não existe mais." };
    const x = votar(v, i.user.id, Number(n), booster);
    if (x.ok) VOTACOES.gravar(id, x.votacao);
    return x;
  });
  if (!r.ok) {
    await i.reply(cartao("aviso", [aviso("aviso", r.erro)], { efemera: true }));
    return true;
  }
  const opcao = r.votacao.opcoes[Number(n)]!;
  const frase = r.acao === "tirou"
    ? `Você tirou o seu voto de **${opcao}**.`
    : `${r.acao === "trocou" ? "Voto trocado" : "Voto registrado"}: ${NUMEROS[Number(n)]} **${opcao}**${r.peso > 1 ? `\n🚀 Como você impulsiona o servidor, ele vale **${r.peso} votos**. Obrigado ♡` : ""}`;
  await i.reply(cartao(r.acao === "tirou" ? "aviso" : "sucesso", [aviso(r.acao === "tirou" ? "info" : "sucesso", frase)], { efemera: true }));
  agendarAtualizacao(i.guild, id);
  return true;
}

