// O CHAT DA VIAGEM (pedido do dono, 27/11/2026: "um chat temporário para vocês durante a viagem, com quem você viajar
// junto"). Durante a viagem nenhuma cidade aparece; ao partir, o bot abre um TÓPICO PRIVADO no 🚆・vagões (categoria
// 🚆 EM VIAGEM, que só quem viaja vê: cargo 🚆 Em viagem, dado junto com os de localização em viagem.ts) com quem viaja junto.
//   - A primeira mensagem é a JANELA (src/ui/janela-imagem.ts), PÚBLICA para todos do tópico (pedido do dono, 27/11/2026:
//     "quero que mande para todos"). Quando a paisagem muda de trecho (a cidade de saída, o caminho, a de chegada) a rotina
//     manda uma janela NOVA (e apaga a anterior), e o 🪟 Olhar pela janela de qualquer viajante também manda no tópico:
//     a conversa não esconde a janela lá em cima.
//   - O RP aqui vale XP como nas cidades (decisão do dono; canaisDeRP em progresso.ts).
//   - Na chegada: a janela de chegada, o aviso e o tópico TRANCA e arquiva.
// Aeronave chega na hora: sem chat.

import { AttachmentBuilder, ButtonStyle, ChannelType, type Guild, type ThreadChannel } from "discord.js";
import { colecao } from "../data/banco.ts";
import { lerEstado } from "../data/estado.ts";
import type { ChaveCidade } from "../data/cidades.ts";
import { botao, cartao, imagem, linha, texto, type Payload } from "../ui/container.ts";
import { desenharJanela, janelaDoMeio, trechoDa, type Trecho } from "../ui/janela-imagem.ts";
import { FICHAS } from "./ficha/dados.ts";
import { MEIOS, distancia, nomeDaCidade, type Meio } from "./viagem.ts";

export interface ChatDaViagem {
  viajantes: string[];
  meio: Meio;
  origem: ChaveCidade;
  destino: ChaveCidade;
  saiu: number;
  chega: number;
  /** A mensagem da janela (redesenhada quando o trecho muda). */
  mensagem: string;
  trecho: Trecho;
}
/** id = o do tópico. */
export const CHATS_DE_VIAGEM = colecao<ChatDaViagem>("chats-de-viagem");

const COR = 0xe58fb5;
const ARQUIVO = "janela.gif";
const nome = (u: string) => FICHAS.pegar(u)?.nome ?? "Alguém";
const horaDeBrasilia = (ms: number) => Number(new Date(ms).toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false })) % 24;

/** A janela pública do tópico (no ponto da viagem de agora; `chegou` = a cena da chegada). */
async function cartaoDaJanela(c: ChatDaViagem, agora: number, chegou = false): Promise<Payload> {
  const t = MEIOS[c.meio]!;
  const progresso = chegou ? 1 : Math.min(1, Math.max(0, (agora - c.saiu) / Math.max(1, c.chega - c.saiu)));
  const faltam = Math.max(1, Math.ceil((c.chega - agora) / 60_000));
  const { imagem: gif } = await desenharJanela(COR, {
    janela: janelaDoMeio(c.meio, t.classe), origem: { chave: c.origem, nome: nomeDaCidade(c.origem) }, destino: { chave: c.destino, nome: nomeDaCidade(c.destino) },
    distancia: distancia(c.origem, c.destino) ?? "perto", progresso, hora: horaDeBrasilia(agora), emoji: t.emoji,
    titulo: chegou ? `Chegou em ${nomeDaCidade(c.destino)}` : `Indo para ${nomeDaCidade(c.destino)}`,
    linha: `${t.nome} ・ ${chegou ? "chegaram" : `chega em ${faltam} min`}${c.viajantes.length > 1 ? ` ・ ${c.viajantes.length} viajando` : ""}`,
  });
  return cartao(COR, [
    imagem(`attachment://${ARQUIVO}`, `${t.nome}: ${nomeDaCidade(c.origem)} → ${nomeDaCidade(c.destino)}`),
    texto(chegou
      ? `## 🗺️ Chegaram em ${nomeDaCidade(c.destino)}!\n-# A categoria de lá já apareceu. Este chat fecha agora: até a próxima viagem ♡`
      : `-# 🧳 ${c.viajantes.map(nome).join(", ")} ・ chega <t:${Math.ceil(c.chega / 1000)}:R>\n-# Conversem e façam RP aqui durante a viagem: vale XP como nas cidades. A janela muda com o caminho.`),
    // O mesmo id do 🪟 do /perfil (via:j): no tópico, quem aperta manda uma janela nova para todos.
    chegou ? null : linha(botao({ id: "via:j", rotulo: "Olhar pela janela", emoji: "🪟", estilo: ButtonStyle.Primary })),
  ], { anexos: [new AttachmentBuilder(gif, { name: ARQUIVO })], modulo: "viagem" });
}

/** O tópico da viagem de agora de quem viaja (ou null). */
export function chatDe(u: string): string | null {
  return CHATS_DE_VIAGEM.todos().find(([, c]) => c.viajantes.includes(u))?.[0] ?? null;
}

/** Manda uma janela NOVA no tópico (todos veem) e apaga a anterior, para ela não ficar escondida lá em cima da conversa. */
async function janelaNova(topico: ThreadChannel, id: string, c: ChatDaViagem, agora: number, trecho = c.trecho): Promise<void> {
  const msg = await topico.send(await cartaoDaJanela(c, agora));
  CHATS_DE_VIAGEM.gravar(id, { ...c, mensagem: msg.id, trecho });
  if (c.mensagem && c.mensagem !== msg.id) await topico.messages.delete(c.mensagem).catch(() => {});
}

/** O 🪟 Olhar pela janela de quem viaja: manda a janela de agora no tópico da viagem. Devolve o id do tópico (ou null). */
export async function janelaNoVagao(guild: Guild, u: string, agora = Date.now()): Promise<string | null> {
  const id = chatDe(u);
  const c = id ? CHATS_DE_VIAGEM.pegar(id) : null;
  if (!id || !c || agora >= c.chega) return null;
  const topico = (await guild.channels.fetch(id).catch(() => null)) as ThreadChannel | null;
  if (!topico) return null;
  await janelaNova(topico, id, c, agora);
  return id;
}

/** Abre o chat de uma viagem que acabou de partir (não abre para aeronave, que chega na hora). Devolve o id do tópico.
 *  Falha não impede a viagem. */
export async function abrirChatDaViagem(guild: Guild, viajantes: string[], origem: ChaveCidade, destino: ChaveCidade, meio: Meio, saiu: number, chega: number): Promise<string | null> {
  if (MEIOS[meio]?.instantaneo) return null;
  const id = lerEstado().canais.vagoes;
  const canal = id ? await guild.channels.fetch(id).catch(() => null) : null;
  if (!canal || canal.type !== ChannelType.GuildText) return null;
  const t = MEIOS[meio]!;
  const topico = await canal.threads.create({
    name: `${t.emoji} ${nomeDaCidade(origem)} → ${nomeDaCidade(destino)} ・ ${nome(viajantes[0]!)}`.slice(0, 100),
    type: ChannelType.PrivateThread, invitable: false, autoArchiveDuration: 1440, reason: "Chat da viagem",
  });
  for (const v of viajantes) await topico.members.add(v).catch((e) => console.error("Chat da viagem (membro):", e));
  const c: ChatDaViagem = { viajantes, meio, origem, destino, saiu, chega, mensagem: "", trecho: trechoDa({ janela: janelaDoMeio(meio, t.classe), progresso: 0, distancia: distancia(origem, destino) ?? "perto" }) };
  const msg = await topico.send(await cartaoDaJanela(c, saiu));
  CHATS_DE_VIAGEM.gravar(topico.id, { ...c, mensagem: msg.id });
  return topico.id;
}

let rodando = false;
/** Rotina (de 30 em 30 s): redesenha a janela quando muda o trecho e fecha os chats de quem chegou. */
export async function atualizarChatsDeViagem(guild: Guild, agora = Date.now()): Promise<void> {
  if (rodando) return;
  rodando = true;
  try {
    for (const [id, c] of CHATS_DE_VIAGEM.todos()) {
      const topico = (await guild.channels.fetch(id).catch(() => null)) as ThreadChannel | null;
      if (!topico) { CHATS_DE_VIAGEM.apagar(id); continue; }
      if (agora >= c.chega) {
        await topico.send(await cartaoDaJanela(c, agora, true)).catch((e) => console.error("Chat da viagem (chegada):", e));
        await topico.setLocked(true, "Viagem: chegaram").catch(() => {});
        await topico.setArchived(true, "Viagem: chegaram").catch(() => {});
        CHATS_DE_VIAGEM.apagar(id);
        continue;
      }
      const t = MEIOS[c.meio]!;
      const trecho = trechoDa({ janela: janelaDoMeio(c.meio, t.classe), progresso: (agora - c.saiu) / Math.max(1, c.chega - c.saiu), distancia: distancia(c.origem, c.destino) ?? "perto" });
      if (trecho === c.trecho) continue;
      await janelaNova(topico, id, c, agora, trecho).catch((e) => console.error("Chat da viagem (janela):", e));
    }
  } finally {
    rodando = false;
  }
}
