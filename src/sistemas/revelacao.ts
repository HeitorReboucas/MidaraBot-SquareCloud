// 🎰 A REVELAÇÃO de toda roleta (raça, potencial, Destinos, Caixa de Dotes). Pedido do dono, 30/11/2026: "primeiro o GIF de
// sorteio, depois o resultado. Nunca os 2 juntos" e "estão demorando pra carregar".
//
//   1. `girando`: logo depois do clique, a tela vira um cartão curto "✧ GIRANDO ✧" SEM botões (a pessoa vê que pegou, e não
//      dá para clicar de novo enquanto o GIF é montado).
//   2. `revelarEDepois`: o GIF SOZINHO; a tela do resultado é desenhada ENQUANTO ele toca e só entra quando a animação
//      acaba (a soma dos quadros + um respiro para ler o nome). Sem GIF (o desenho falhou), o resultado direto.

import { AttachmentBuilder, type ButtonInteraction, type StringSelectMenuInteraction } from "discord.js";
import sharp from "sharp";
import { cartao, edicao, imagem, texto, type Payload } from "../ui/container.ts";

type Clique = ButtonInteraction | StringSelectMenuInteraction;

/** Depois do último quadro, quanto tempo o nome fica na tela antes do resultado entrar. */
const RESPIRO_MS = 1_800;
/** Nunca segura o resultado por mais que isto (GIF muito longo ou metadado estranho). */
const ESPERA_MAXIMA_MS = 9_000;

/** O cartão "girando" (sem botões), logo depois do clique. Falhar aqui não impede o resto. */
export async function girando(i: Clique, cor: number, frase: string): Promise<void> {
  if (!i.deferred && !i.replied) await i.deferUpdate();
  await i.editReply(edicao(cartao(cor, [texto(`🔮 **✧ GIRANDO ✧**\n${frase}\n⋆｡‧˚ʚ♡ɞ˚‧｡⋆`)], { efemera: true }))).catch(() => {});
}

/** Quanto o GIF leva para tocar até o último quadro (o último fica parado, então não conta). */
export async function duracaoDoGif(gif: Buffer): Promise<number> {
  try {
    const { delay } = await sharp(gif, { animated: true }).metadata();
    if (!delay?.length) return 3_000;
    return delay.slice(0, -1).reduce((a, b) => a + b, 0);
  } catch {
    return 3_000;
  }
}

/**
 * Mostra o GIF SOZINHO e, quando ele acaba, troca pela tela do resultado (`depois`, que já pode estar sendo desenhada).
 * `nome`: o nome do arquivo (`revelacao.gif`, `caixa.gif`).
 */
export async function revelarEDepois(i: Clique, cor: number, gif: Buffer | null, descricao: string, depois: Promise<Payload>, nome = "revelacao.gif"): Promise<void> {
  if (gif) {
    try {
      await i.editReply(edicao(cartao(cor, [imagem(`attachment://${nome}`, descricao.slice(0, 1000))], { efemera: true, anexos: [new AttachmentBuilder(gif, { name: nome })] })));
      const comeco = Date.now();
      const [tela, dura] = await Promise.all([depois, duracaoDoGif(gif)]);
      const falta = Math.min(ESPERA_MAXIMA_MS, dura + RESPIRO_MS) - (Date.now() - comeco);
      if (falta > 0) await new Promise((r) => setTimeout(r, falta));
      await i.editReply(edicao(tela));
      return;
    } catch (e) {
      console.error("Revelação:", e);
    }
  }
  await i.editReply(edicao(await depois));
}
