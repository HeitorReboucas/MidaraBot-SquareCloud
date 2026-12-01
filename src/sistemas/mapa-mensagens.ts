// 🗺️ As telas do /mapa NÃO SOMEM (pedido do dono, 01/12/2026: "as coisas do mapa podem abrir mensagens novas, para não sumir o mapa
// e o visual dele"). O /mapa marca a mensagem dele aqui; os botões dos lugares que ele mostra (loja, bilheteria, hotel, dormitório,
// lazer, lavanderia, bandejão) perguntam `abreNovaMensagem` e respondem numa efêmera NOVA, como no cartão fixado. Fora do /mapa vale
// a regra de sempre (seção 9 do CLAUDE.md): dentro de uma tela efêmera, troca no lugar.
// Arquivo pequeno de propósito: os sistemas dos lugares importam daqui sem puxar o mapa inteiro.
import { MessageFlags, type Interaction } from "discord.js";
import { colecao } from "../data/banco.ts";

/** Id da mensagem do /mapa → quando foi aberta. Fica no banco para valer depois de o bot reiniciar. */
const TELAS_DO_MAPA = colecao<{ em: number }>("mapa-telas");
/** Depois disso a mensagem efêmera já foi embora há muito: a marca pode sair. */
const GUARDA_MS = 2 * 24 * 60 * 60 * 1000;

/** Marca a mensagem do /mapa (e varre as marcas velhas). */
export function marcarTelaDoMapa(id: string, agora = Date.now()): void {
  for (const [x, v] of TELAS_DO_MAPA.todos()) if (agora - v.em > GUARDA_MS) TELAS_DO_MAPA.apagar(x);
  TELAS_DO_MAPA.gravar(id, { em: agora });
}

/** O clique abre a resposta numa mensagem NOVA, só para quem clicou: veio de mensagem pública (cartão fixado) ou da tela do /mapa. */
export function abreNovaMensagem(i: Interaction): boolean {
  const m = "message" in i ? i.message : null;
  if (!m) return false;
  return !m.flags.has(MessageFlags.Ephemeral) || !!TELAS_DO_MAPA.pegar(m.id);
}
