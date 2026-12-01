// 🗺️ /mapa (pedido do dono, 30/11/2026): o mapa do canal de RP onde a pessoa usou o comando, na hora de Brasília (dia,
// pôr do sol, noite), com os personagens que escreveram RP ali há pouco como tokens (a aparência da ficha e a cor pessoal).
// Embaixo, os MESMOS botões do cartão fixado do lugar (abrir loja, bilheteria, hotel, lazer...). Canal sem mapa diz que não
// tem (e, se for um lugar de RP, mostra os botões assim mesmo). Resposta efêmera: só quem usou vê.

import { marcarTelaDoMapa } from "./mapa-mensagens.ts";
import { AttachmentBuilder, MessageFlags, type ChatInputCommandInteraction, type Interaction } from "discord.js";
import { lerEstado } from "../data/estado.ts";
import { MAPAS, casasDo, casasIsoladas, nomeDaCasa, type MapaDoCanal } from "../data/mapas.ts";
import { botoesDoLugar, lugarDoCanal } from "../mensagens/lugares.ts";
import { COR, aviso, botao, cartao, edicao, imagem, linha, texto, type Payload } from "../ui/container.ts";
import { periodoDa } from "../ui/janela-imagem.ts";
import { desenharMapa, type TokenNoMapa } from "../ui/mapa-imagem.ts";
import { horaDeBrasilia } from "./celular/nav.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { caminhoDaImagem, FICHAS } from "./ficha/dados.ts";
import { quemEscreveuNoCanal } from "./relacionamentos.ts";

/** Quem escreveu RP no canal nesse tempo aparece no mapa. */
export const JANELA_DO_MAPA = 30 * 60 * 1000;
/** Tokens no mapa, no máximo (os mais recentes). */
export const TOKENS_NO_MAPA = 12;

/** A chave do canal ("tokyo_cinema-starlight") pelo id do Discord, ou null. */
function chaveDoCanal(canalId: string): string | null {
  return Object.entries(lerEstado().canais).find(([, id]) => id === canalId)?.[0] ?? null;
}

/** Casas livres onde um token pode ficar (pisável, sem objeto, com caminho até o resto). */
function casasParaTokens(m: MapaDoCanal): { col: number; lin: number }[] {
  const presas = new Set(casasIsoladas(m));
  return casasDo(m).filter((c) => c.terreno === "livre" && !c.objeto && !presas.has(nomeDaCasa(c.col, c.lin)));
}

/** Uma casa fixa por pessoa (pelo id), sem duas no mesmo lugar: quem volta ao mapa aparece no mesmo canto. */
export function posicoesDosTokens(m: MapaDoCanal, usuarios: readonly string[]): Map<string, { col: number; lin: number }> {
  const livres = casasParaTokens(m);
  const usadas = new Set<number>();
  const pos = new Map<string, { col: number; lin: number }>();
  for (const u of usuarios) {
    if (usadas.size >= livres.length) break;
    let h = 0;
    for (const ch of u) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    let i = h % livres.length;
    while (usadas.has(i)) i = (i + 1) % livres.length;
    usadas.add(i);
    pos.set(u, livres[i]!);
  }
  return pos;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

/** A tela do /mapa para o canal `canalId`, vista por `u`. `tatico` = a visão da luta. */
export async function telaDoMapa(canalId: string, u: string, guild: Parameters<typeof corDoUsuario>[0], tatico = false): Promise<Payload> {
  const chave = chaveDoCanal(canalId);
  const onde = chave ? lugarDoCanal(chave) : null;
  if (!onde) return cartao("aviso", [aviso("info", "Este canal não tem mapa: o /mapa funciona nos lugares de RP das cidades e das escolas.")], { efemera: true });
  const { cidade, lugar } = onde;
  const botoes = botoesDoLugar(cidade, lugar);
  const m = MAPAS[lugar.slug];
  if (!m) {
    return cartao(cidade.chave, [
      aviso("info", `**${lugar.emoji} ${lugar.titulo}** ainda não tem mapa. Ele chega junto com os mapas de ${cidade.nome}.`),
      ...botoes,
    ], { efemera: true });
  }

  // Quem está aqui: quem escreveu RP neste canal há pouco (e quem abriu o mapa, se tem ficha).
  const recentes = quemEscreveuNoCanal(canalId, JANELA_DO_MAPA);
  const pessoas = [...new Set([...recentes, u])].filter((x) => FICHAS.pegar(x)).slice(0, TOKENS_NO_MAPA);
  const pos = posicoesDosTokens(m, pessoas);
  const tokens: TokenNoMapa[] = [];
  for (const p of pessoas) {
    const casa = pos.get(p);
    if (!casa) continue;
    const f = FICHAS.pegar(p)!;
    tokens.push({ ...casa, nome: f.nome, foto: caminhoDaImagem(f.aparencia), cor: hex(await corDoUsuario(guild, p)) });
  }

  const hora = horaDeBrasilia();
  const periodo = periodoDa(Number(hora.slice(0, 2)));
  const cor = typeof COR[cidade.chave as keyof typeof COR] === "number" ? (COR[cidade.chave as keyof typeof COR] as number) : 0x9ccfb8;
  const png = await desenharMapa({ mapa: m, cidade: cidade.nome, periodo, hora, corNumero: cor, tokens, tatico });
  const arquivo = new AttachmentBuilder(png, { name: "mapa.webp" });
  return cartao(cidade.chave, [
    imagem("attachment://mapa.webp", `Mapa de ${lugar.titulo}`),
    texto(tatico
      ? "-# ⚔️ Visão da luta: o que bloqueia, a água, o terreno difícil e o que quebra."
      : `-# 👥 No mapa: quem escreveu RP aqui nos últimos ${JANELA_DO_MAPA / 60000} min.`),
    linha(tatico
      ? botao({ id: "mapa:ver", rotulo: "Ver o lugar", emoji: "🗺️" })
      : botao({ id: "mapa:luta", rotulo: "Visão da luta", emoji: "⚔️" })),
    ...botoes,
  ], { efemera: true, anexos: [arquivo] });
}

/** O comando /mapa (src/comandos/mapa.ts). */
export async function abrirMapa(i: ChatInputCommandInteraction): Promise<void> {
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const msg = await i.editReply(edicao(await telaDoMapa(i.channelId, i.user.id, i.guild)));
  // Os botões dos lugares nesta tela abrem mensagem nova: o mapa não some (mapa-mensagens.ts).
  marcarTelaDoMapa(msg.id);
}

/** Os botões 🗺️ / ⚔️ da tela do mapa: trocam a vista no lugar. */
export async function tratarMapa(i: Interaction): Promise<boolean> {
  if (!i.isButton() || (i.customId !== "mapa:ver" && i.customId !== "mapa:luta")) return false;
  await i.deferUpdate();
  await i.editReply(edicao(await telaDoMapa(i.channelId, i.user.id, i.guild, i.customId === "mapa:luta")));
  return true;
}

