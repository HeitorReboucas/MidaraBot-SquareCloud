// 💎 LOJA (pedido do dono, 30/11/2026): o painel da Onyra (compra por Pix na hora, src/sistemas/pagamentos.ts) e as
// recompensas de quem impulsiona o servidor (regra 2: por enquanto só descritas; a proposta está com o dono).
// O painel do 💎・loja-premium é IMAGEM (pedido do dono, 30/11/2026: "coloca pra ser imagem as mensagens das lojas pagas"),
// com o que cada coisa faz por extenso; se o desenho falhar, a lista em texto.
import type { Fixa } from "./tipos.ts";
import { AttachmentBuilder, ButtonStyle } from "discord.js";
import { botao, cartao, divisoria, imagem, linha, rodape, secao, texto } from "../ui/container.ts";
import { lista } from "../ui/enfeites.ts";
import { itemPorId } from "../data/itens.ts";
import { PACOTES, TEXTO_DO_BONUS, altDaVitrine, vitrineDeOnyra } from "../sistemas/pagamentos.ts";
import { ITENS_DA_LOJA, PRODUTOS } from "../sistemas/premium.ts";
import type { ItemDaOnyra } from "../ui/loja-paga-imagem.ts";
import { DESTINOS, PRECO_DO_PACOTE, PRECO_DO_ROLL, PRECO_DO_SLOT, RARIDADES, ROLLS_NO_PACOTE, TROCA_DO_SLOT_MS } from "../data/destinos.ts";
import { CAIXAS_POR_SEMANA, ESSENCIAS_POR_ESCOLHA, PRECO_DA_CAIXA } from "../data/dotes.ts";
import { menuDosDetalhes } from "../sistemas/loja-detalhes.ts";
import { BOOSTS_QUE_CONTAM, ONYRA_POR_BOOST_POR_DIA, descontoDosBoosts } from "../sistemas/boosts.ts";
import { desenharOQueAOnyraCompra, desenharRecompensasDeBoost } from "../ui/loja-paga-imagem.ts";
import { tela } from "./tela.ts";

const n = (x: number) => x.toLocaleString("pt-BR");

/** Tudo o que a Onyra compra, com o que faz (os rolls, os Destinos e o Slot, a Caixa de Dotes e os bilhetes). Coisa nova paga com Onyra entra aqui. */
export function itensDaOnyra(): ItemDaOnyra[] {
  const garantiaDoRaro = RARIDADES.raro.pity?.garantia ?? 10;
  return [
    { emoji: "🌠", nome: "Roll de Destino", preco: PRECO_DO_ROLL, efeito: `Sorteia um dos ${DESTINOS.length} Destinos (o poder grande do personagem, um ativo por vez). Pity: Raro garantido a cada ${garantiaDoRaro}. Você escolhe: o novo ou o atual.` },
    { emoji: "🔮", nome: `${ROLLS_NO_PACOTE} rolls de Destino`, preco: PRECO_DO_PACOTE, efeito: `${ROLLS_NO_PACOTE} sorteios de uma vez, ${n(PRECO_DO_ROLL * ROLLS_NO_PACOTE - PRECO_DO_PACOTE)} mais barato que um por um. Você fica com um dos ${ROLLS_NO_PACOTE} ou mantém o atual.` },
    { emoji: "🗄️", nome: "Slot de Destino", preco: PRECO_DO_SLOT, efeito: `Compra única, fica na conta (a troca de personagem não tira). Guarda um 2º Destino sem efeito para trocar com o ativo, 1 vez a cada ${TROCA_DO_SLOT_MS / 3_600_000} h.` },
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
    // Duas imagens, uma embaixo da outra (pedido do dono, 30/11/2026): 1) comprar (pacotes e o Pacote Inicial) com os botões
    // de comprar; 2) o que a Onyra compra, com o menu de detalhes e os atalhos de Destinos e Dotes.
    try {
      const [comprar, gastar] = await Promise.all([vitrineDeOnyra(null, []), desenharOQueAOnyraCompra(itens)]);
      return cartao("personagens", [
        imagem("attachment://loja-premium.webp", altDaVitrine().slice(0, 1000)),
        linha(
          botao({ id: "prem:loja", rotulo: "Comprar Onyra", emoji: "💳", estilo: ButtonStyle.Success }),
          botao({ id: "prem:abrir", rotulo: "Abrir o /premium", emoji: "💎" }),
        ),
        divisoria(),
        imagem("attachment://onyra-compra.webp", `A Onyra compra: ${itens.map((i) => `${i.nome} (${i.preco}): ${i.efeito}`).join(" ")}`.slice(0, 1000)),
        menuDosDetalhes(),
        linha(
          botao({ id: "dest:abrir", rotulo: "Destinos", emoji: "🌠" }),
          botao({ id: "dote:abrir", rotulo: "Dotes", emoji: "🧩" }),
        ),
        texto("-# Onyra não vira Mi-Yens, não se transfere e não some no reset nem na troca de personagem. Problema com um pagamento? Abra um ticket no suporte."),
      ], { anexos: [new AttachmentBuilder(comprar, { name: "loja-premium.webp" }), new AttachmentBuilder(gastar, { name: "onyra-compra.webp" })] });
    } catch (e) {
      console.error("Loja premium (imagem):", e);
    }
    return tela("personagens", ["💎", "Loja premium", "Onyra, a moeda que apoia o servidor", "brilho"], [
      secao("💳", "Pacotes de Onyra", lista(PACOTES.map((p) => `💎 **${n(p.onyra)}** ・ **${p.preco}**`), "coracao"),
        `A primeira compra vem com ${TEXTO_DO_BONUS} de Onyra.`),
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

  // 🎁 Recompensas de booster (pedido do dono, 30/11/2026): 💎 10 por dia e 5% de desconto por boost, até 2 (boosts.ts).
  recompensas_boost: async (ctx) => {
    const niveis = Array.from({ length: BOOSTS_QUE_CONTAM }, (_, k) => ({ boosts: k + 1, onyraPorDia: (k + 1) * ONYRA_POR_BOOST_POR_DIA, desconto: descontoDosBoosts(k + 1) }));
    const botoesDoBoost = linha(
      botao({ id: "boost:resgatar", rotulo: "Resgatar a Onyra de hoje", emoji: "🎁", estilo: ButtonStyle.Success }),
      botao({ id: "boost:ver", rotulo: "Ver os meus boosts", emoji: "🚀" }),
    );
    const resumo = niveis.map((x) => `${x.boosts} boost${x.boosts > 1 ? "s" : ""}: ${x.onyraPorDia} Onyra por dia e ${x.desconto}% de desconto nos pacotes`).join("; ");
    try {
      const buf = await desenharRecompensasDeBoost(niveis);
      return cartao(0xe4a3e8, [
        imagem("attachment://recompensas-boost.webp", `Recompensas de booster. ${resumo}.`),
        texto(`-# Vale para quem tem o cargo ${ctx.r("booster")} agora. Dia sem resgate não acumula; o resgate vira à meia-noite de Brasília.`),
        botoesDoBoost,
      ], { anexos: [new AttachmentBuilder(buf, { name: "recompensas-boost.webp" })] });
    } catch (e) {
      console.error("Recompensas de booster (imagem):", e);
    }
    return tela(0xe4a3e8, ["🚀", "Recompensas de booster", "resgate todo dia", "brilho"], [
      secao("🎁", "Por boost", lista(niveis.map((x) => `${x.boosts} boost${x.boosts > 1 ? "s" : ""}: 💎 **${x.onyraPorDia} por dia** e **${x.desconto}%** de desconto nos pacotes`), "coracao")),
      texto(`-# Vale para quem tem o cargo ${ctx.r("booster")} agora. Dia sem resgate não acumula.`),
      botoesDoBoost,
    ]);
  },
};
