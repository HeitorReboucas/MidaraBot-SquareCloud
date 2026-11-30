// 💎 LOJA (pedido do dono, 30/11/2026): o painel da Onyra (compra por Pix na hora, src/sistemas/pagamentos.ts) e as
// recompensas de quem impulsiona o servidor (regra 2: por enquanto só descritas; a proposta está com o dono).
// O painel do 💎・loja-premium é IMAGEM (pedido do dono, 30/11/2026: "coloca pra ser imagem as mensagens das lojas pagas"),
// com o que cada coisa faz por extenso; se o desenho falhar, a lista em texto.
import type { Fixa } from "./tipos.ts";
import { AttachmentBuilder, ButtonStyle } from "discord.js";
import { botao, cartao, imagem, linha, rodape, secao, texto } from "../ui/container.ts";
import { lista } from "../ui/enfeites.ts";
import { itemPorId } from "../data/itens.ts";
import { BONUS_DA_PRIMEIRA, PACOTES, altDaVitrine, vitrineDeOnyra } from "../sistemas/pagamentos.ts";
import { ITENS_DA_LOJA, PRODUTOS } from "../sistemas/premium.ts";
import type { ItemDaOnyra } from "../ui/loja-paga-imagem.ts";
import { DESTINOS, PRECO_DO_PACOTE, PRECO_DO_ROLL, RARIDADES, ROLLS_NO_PACOTE } from "../data/destinos.ts";
import { CAIXAS_POR_SEMANA, ESSENCIAS_POR_ESCOLHA, PRECO_DA_CAIXA } from "../data/dotes.ts";
import { menuDosDetalhes } from "../sistemas/loja-detalhes.ts";
import { tela } from "./tela.ts";

const n = (x: number) => x.toLocaleString("pt-BR");

/** Tudo o que a Onyra compra, com o que faz (os rolls, os Destinos, a Caixa de Dotes e os bilhetes). */
export function itensDaOnyra(): ItemDaOnyra[] {
  const garantiaDoRaro = RARIDADES.raro.pity?.garantia ?? 10;
  return [
    { emoji: "🌠", nome: "Roll de Destino", preco: PRECO_DO_ROLL, efeito: `Sorteia um dos ${DESTINOS.length} Destinos (o poder grande do personagem, um ativo por vez). Pity: Raro garantido a cada ${garantiaDoRaro}. Você escolhe: o novo ou o atual.` },
    { emoji: "🔮", nome: `${ROLLS_NO_PACOTE} rolls de Destino`, preco: PRECO_DO_PACOTE, efeito: `${ROLLS_NO_PACOTE} sorteios de uma vez, ${n(PRECO_DO_ROLL * ROLLS_NO_PACOTE - PRECO_DO_PACOTE)} mais barato que um por um. Você fica com um dos ${ROLLS_NO_PACOTE} ou mantém o atual.` },
    { emoji: "🧩", nome: "Caixa de Dotes", preco: PRECO_DA_CAIXA, efeito: `Sorteia 1 Dote (talento) para a sua coleção, até ${CAIXAS_POR_SEMANA} por semana. Repetido vira Essência; ${ESSENCIAS_POR_ESCOLHA} Essências = você escolhe um Dote.` },
    ...Object.values(PRODUTOS).map((p) => ({ emoji: p.emoji, nome: p.nome, preco: p.preco, efeito: `${p.texto}.` })),
    ...Object.entries(ITENS_DA_LOJA).flatMap(([id, preco]) => {
      const it = itemPorId(id);
      return it ? [{ emoji: it.emoji, nome: it.nome, preco, efeito: `${it.efeito}.` }] : [];
    }),
  ];
}

const botoes = () => linha(
  botao({ id: "prem:loja", rotulo: "Comprar Onyra", emoji: "💳", estilo: ButtonStyle.Success }),
  botao({ id: "prem:abrir", rotulo: "Abrir o /premium", emoji: "💎" }),
  botao({ id: "dest:abrir", rotulo: "Destinos", emoji: "🌠" }),
  botao({ id: "dote:abrir", rotulo: "Dotes", emoji: "🧩" }),
);

export const LOJA: Record<string, Fixa> = {
  loja_premium: async () => {
    const itens = itensDaOnyra();
    try {
      const buf = await vitrineDeOnyra(null, itens);
      return cartao("personagens", [
        imagem("attachment://loja-premium.webp", `${altDaVitrine()} A Onyra compra: ${itens.map((i) => `${i.nome} (${i.preco})`).join(", ")}.`.slice(0, 1000)),
        texto("-# Onyra não vira Mi-Yens, não se transfere e não some no reset nem na troca de personagem. Problema com um pagamento? Abra um ticket no suporte."),
        menuDosDetalhes(),
        botoes(),
      ], { anexos: [new AttachmentBuilder(buf, { name: "loja-premium.webp" })] });
    } catch (e) {
      console.error("Loja premium (imagem):", e);
    }
    return tela("personagens", ["💎", "Loja premium", "Onyra, a moeda que apoia o servidor", "brilho"], [
      secao("💳", "Pacotes de Onyra", lista(PACOTES.map((p) => `💎 **${n(p.onyra)}** ・ **${p.preco}**`), "coracao"),
        `A primeira compra vem em dobro (×${BONUS_DA_PRIMEIRA}).`),
      secao("🛍️", "O que a Onyra compra", lista(itens.map((i) => `${i.emoji} **${i.nome}** ・ 💎 ${n(i.preco)}: ${i.efeito}`), "fita")),
      texto("-# Onyra não vira Mi-Yens, não se transfere e não some no reset nem na troca de personagem."),
      menuDosDetalhes(),
      botoes(),
    ]);
  },

  boosts: (ctx) =>
    tela(0xe4a3e8, ["🚀", "Boosts", "O mural de quem impulsiona o Midara", "brilho"], [
      texto(`Cada boost do servidor aparece aqui, na hora, com quem impulsionou e quantos boosts a pessoa tem. Quem impulsiona ganha o cargo ${ctx.r("booster")}.`),
      texto(`-# As recompensas ficam no ${ctx.c("recompensas_boost")} ♡`),
    ]),

  recompensas_boost: (ctx) =>
    tela("personagens", ["🚀", "Recompensas de booster", "Em breve", "brilho"], [
      texto(`Quem impulsiona o servidor com Nitro ganha o cargo ${ctx.r("booster")} e, em breve, **presentes todo mês** resgatados aqui, por botão.`),
      secao("🎁", "Como vai funcionar", lista([
        "Enquanto o boost estiver ativo, um presente por mês: Onyra e rolls",
        "Quanto mais boosts e mais tempo impulsionando, melhor o presente",
        "O resgate é aqui, por botão: nada de comando",
      ], "coracao"), "Os detalhes saem quando o sistema ligar."),
      rodape("♡ Obrigado por impulsionar o Midara ♡"),
    ]),
};
