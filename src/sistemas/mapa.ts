// 🗺️ /mapa (pedido do dono, 30/11/2026): o mapa do canal de RP onde a pessoa usou o comando, na hora de Brasília (dia,
// pôr do sol, noite), com os personagens que escreveram RP ali há pouco como tokens (a aparência da ficha e a cor pessoal).
// Embaixo, os MESMOS botões do cartão fixado do lugar (abrir loja, bilheteria, hotel, lazer...). Canal sem mapa diz que não
// tem (e, se for um lugar de RP, mostra os botões assim mesmo). Resposta efêmera: só quem usou vê.
// 🚶 Andar (pedido do dono, 01/12/2026: "botões tipo setinhas, um para cada lado"): ⬅️ ⬆️ ⬇️ ➡️ movem o SEU token uma casa,
// para casa pisável (não parede, água nem objeto que bloqueia; terreno difícil pode) e sem outro token. A posição fica guardada
// ("mapa-posicoes", uma por pessoa: o lugar e a casa) e quem andou ali há pouco também aparece no mapa dos outros.

import { marcarTelaDoMapa } from "./mapa-mensagens.ts";
import { AttachmentBuilder, ButtonStyle, MessageFlags, type ChatInputCommandInteraction, type Interaction } from "discord.js";
import { colecao } from "../data/banco.ts";
import { emojiPeloNome } from "../data/emojis.ts";
import { lerEstado } from "../data/estado.ts";
import { COLUNAS, LINHAS, MAPAS, casasDo, casasIsoladas, nomeDaCasa, objetoDe, type MapaDoCanal } from "../data/mapas.ts";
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
export function chaveDoCanal(canalId: string): string | null {
  return Object.entries(lerEstado().canais).find(([, id]) => id === canalId)?.[0] ?? null;
}

/** Casas livres onde um token pode ficar (pisável, sem objeto, com caminho até o resto). */
function casasParaTokens(m: MapaDoCanal): { col: number; lin: number }[] {
  const presas = new Set(casasIsoladas(m));
  return casasDo(m).filter((c) => c.terreno === "livre" && !c.objeto && !presas.has(nomeDaCasa(c.col, c.lin)));
}

/** Onde cada pessoa está, por lugar (chave do canal): uma posição por pessoa. */
export interface PosicaoNoMapa { chave: string; col: number; lin: number; em: number }
export const POSICOES = colecao<PosicaoNoMapa>("mapa-posicoes");

/** Dá para pisar nesta casa? (parede, água e objeto que bloqueia, não; terreno difícil, sim.) */
export function pisavel(m: MapaDoCanal, col: number, lin: number): boolean {
  if (col < 0 || lin < 0 || col >= COLUNAS || lin >= LINHAS) return false;
  const c = casasDo(m)[lin * COLUNAS + col]!;
  return c.terreno !== "bloqueia" && c.terreno !== "agua" && !(c.objeto && objetoDe(c.objeto).bloqueia);
}

/** As setas (arte pelo nome, `rp_seta_<id>`, lote 66: o ⬆️ das outras telas segue o Unicode): id do botão → passo, na ordem do quadrado 3 × 3 (pedido do dono: "um para cada lado, incluindo diagonal"); o do
 *  meio ("x") é o 🔄 Atualizar: redesenha sem andar (a tela efêmera não se atualiza sozinha quando os outros andam). */
export const PASSOS: Record<string, { dc: number; dl: number; emoji: string }> = {
  no: { dc: -1, dl: -1, emoji: "↖️" },
  n: { dc: 0, dl: -1, emoji: "⬆️" },
  ne: { dc: 1, dl: -1, emoji: "↗️" },
  o: { dc: -1, dl: 0, emoji: "⬅️" },
  x: { dc: 0, dl: 0, emoji: "🔄" },
  l: { dc: 1, dl: 0, emoji: "➡️" },
  so: { dc: -1, dl: 1, emoji: "↙️" },
  s: { dc: 0, dl: 1, emoji: "⬇️" },
  se: { dc: 1, dl: 1, emoji: "↘️" },
};

/** Uma casa por pessoa, sem duas no mesmo lugar: primeiro quem tem posição guardada neste lugar (e ela ainda é pisável), depois
 *  os outros numa casa fixa pelo id (quem volta ao mapa aparece no mesmo canto). */
export function posicoesDosTokens(
  m: MapaDoCanal, usuarios: readonly string[], guardadas: ReadonlyMap<string, { col: number; lin: number }> = new Map(),
): Map<string, { col: number; lin: number }> {
  const livres = casasParaTokens(m);
  const ocupadas = new Set<string>();
  const pos = new Map<string, { col: number; lin: number }>();
  for (const u of usuarios) {
    const g = guardadas.get(u);
    if (g && pisavel(m, g.col, g.lin) && !ocupadas.has(`${g.col},${g.lin}`)) {
      pos.set(u, g);
      ocupadas.add(`${g.col},${g.lin}`);
    }
  }
  const usadas = new Set<number>(livres.flatMap((c, i) => (ocupadas.has(`${c.col},${c.lin}`) ? [i] : [])));
  for (const u of usuarios) {
    if (pos.has(u)) continue;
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

/** 🗺️ Ver o lugar / ⚔️ Visão da luta. */
const botaoDaVista = (tatico: boolean) => (tatico
  ? botao({ id: "mapa:ver", rotulo: "Ver o lugar", emoji: "🗺️" })
  : botao({ id: "mapa:luta", rotulo: "Visão da luta", emoji: "⚔️" }));

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

/** A tela do /mapa para o canal `canalId`, vista por `u`. `tatico` = a visão da luta. */
export async function telaDoMapa(
  canalId: string, u: string, guild: Parameters<typeof corDoUsuario>[0], tatico = false, passo?: string,
): Promise<Payload> {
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

  // Quem está aqui: quem escreveu RP ou andou neste lugar há pouco (e quem abriu o mapa, se tem ficha).
  const agora = Date.now();
  const recentes = quemEscreveuNoCanal(canalId, JANELA_DO_MAPA);
  const doLugar = POSICOES.todos().filter(([, p]) => p.chave === chave);
  const andaram = doLugar.filter(([, p]) => agora - p.em <= JANELA_DO_MAPA).sort((a, b) => b[1].em - a[1].em).map(([x]) => x);
  const pessoas = [...new Set([u, ...recentes, ...andaram])].filter((x) => FICHAS.pegar(x)).slice(0, TOKENS_NO_MAPA);
  const pos = posicoesDosTokens(m, pessoas, new Map(doLugar.map(([x, p]) => [x, { col: p.col, lin: p.lin }])));
  // 🚶 Um passo do seu token.
  let recado: string | null = null;
  const minha = pos.get(u);
  const ir = passo ? PASSOS[passo] : undefined;
  if (minha && ir && (ir.dc || ir.dl)) {
    const alvo = { col: minha.col + ir.dc, lin: minha.lin + ir.dl };
    const ocupada = [...pos].some(([x, c]) => x !== u && c.col === alvo.col && c.lin === alvo.lin);
    // Na diagonal não se passa espremido entre duas paredes no canto.
    const espremido = ir.dc && ir.dl && !pisavel(m, minha.col + ir.dc, minha.lin) && !pisavel(m, minha.col, minha.lin + ir.dl);
    if (!pisavel(m, alvo.col, alvo.lin) || espremido) recado = "🚧 Não dá para ir para lá.";
    else if (ocupada) recado = "👥 Tem alguém nessa casa.";
    else pos.set(u, alvo);
  }
  const fim = pos.get(u);
  if (fim) POSICOES.gravar(u, { chave: chave!, col: fim.col, lin: fim.lin, em: agora });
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
  const vista = tatico ? "t" : "v";
  const eu = pos.get(u);
  return cartao(cidade.chave, [
    imagem("attachment://mapa.webp", `Mapa de ${lugar.titulo}`),
    texto([
      recado,
      eu ? `-# 📍 Você está em **${nomeDaCasa(eu.col, eu.lin)}** ・ as setas andam uma casa e o 🔄 atualiza` : null,
      tatico
        ? "-# ⚔️ Visão da luta: o que bloqueia, a água, o terreno difícil e o que quebra."
        : `-# 👥 No mapa: quem escreveu RP ou andou aqui nos últimos ${JANELA_DO_MAPA / 60000} min.`,
    ].filter(Boolean).join("\n")),
    // O quadrado 3 × 3 das direções (o meio atualiza) e, ao lado da última fileira, a troca de vista.
    ...(eu
      ? [0, 1, 2].map((f) => linha(
        ...Object.entries(PASSOS).slice(f * 3, f * 3 + 3).map(([d, p]) =>
          botao({ id: `mapa:m:${d}:${vista}`, rotulo: "", emoji: d === "x" ? p.emoji : emojiPeloNome(`seta_${d}`, p.emoji), estilo: d === "x" ? ButtonStyle.Primary : ButtonStyle.Secondary })),
        ...(f === 2 ? [botaoDaVista(tatico)] : []),
      ))
      : [linha(botaoDaVista(tatico))]),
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

/** Os botões da tela do mapa: 🗺️ / ⚔️ trocam a vista no lugar; as setas (mapa:m:<lado>:<vista>) andam uma casa. */
export async function tratarMapa(i: Interaction): Promise<boolean> {
  if (!i.isButton()) return false;
  const [pre, acao, lado, vista] = i.customId.split(":");
  if (pre !== "mapa" || (acao !== "ver" && acao !== "luta" && acao !== "m")) return false;
  await i.deferUpdate();
  const tatico = acao === "m" ? vista === "t" : acao === "luta";
  await i.editReply(edicao(await telaDoMapa(i.channelId, i.user.id, i.guild, tatico, acao === "m" ? lado : undefined)));
  return true;
}

