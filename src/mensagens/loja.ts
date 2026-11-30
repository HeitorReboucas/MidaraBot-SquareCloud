// 💎 LOJA (pedido do dono, 30/11/2026): o painel da Onyra (compra por Pix na hora, src/sistemas/pagamentos.ts) e as
// recompensas de quem impulsiona o servidor (regra 2: por enquanto só descritas; a proposta está com o dono).
import type { Fixa } from "./tipos.ts";
import { ButtonStyle } from "discord.js";
import { botao, linha, rodape, secao, texto } from "../ui/container.ts";
import { lista } from "../ui/enfeites.ts";
import { itemPorId } from "../data/itens.ts";
import { BONUS_DA_PRIMEIRA, PACOTES } from "../sistemas/pagamentos.ts";
import { ITENS_DA_LOJA, PRODUTOS } from "../sistemas/premium.ts";
import { tela } from "./tela.ts";

const n = (x: number) => x.toLocaleString("pt-BR");

export const LOJA: Record<string, Fixa> = {
  loja_premium: () =>
    tela("personagens", ["💎", "Loja premium", "Onyra, a moeda que apoia o servidor", "brilho"], [
      secao("💳", "Pacotes de Onyra", lista(PACOTES.map((p) => `💎 **${n(p.onyra)}** ・ **${p.preco}**`), "coracao"),
        `A primeira compra vem em dobro (×${BONUS_DA_PRIMEIRA}).`),
      secao("📲", "Como comprar", lista([
        "Aperte **💳 Comprar Onyra** e escolha o pacote",
        "O bot abre um **tópico privado** aqui, com um Pix só seu (QR e copia e cola, vale 30 min)",
        "Pagou no app do banco: a Onyra cai **sozinha** em segundos. Sem comprovante",
      ], "coracao")),
      secao("🛍️", "O que a Onyra compra", lista([
        ...Object.values(PRODUTOS).map((p) => `${p.emoji} ${p.nome} ・ 💎 ${n(p.preco)}`),
        ...Object.entries(ITENS_DA_LOJA).map(([id, preco]) => {
          const it = itemPorId(id);
          return it ? `${it.emoji} ${it.nome} ・ 💎 ${n(preco)}` : null;
        }).filter((x): x is string => Boolean(x)),
      ], "fita"), "Tudo pelo /premium, onde as chances de cada roll aparecem antes de pagar."),
      texto("-# Onyra não vira Mi-Yens, não se transfere e não some no reset nem na troca de personagem. Problema com um pagamento? Abra um ticket no suporte."),
      linha(
        botao({ id: "prem:loja", rotulo: "Comprar Onyra", emoji: "💳", estilo: ButtonStyle.Success }),
        botao({ id: "prem:abrir", rotulo: "Abrir o /premium", emoji: "💎" }),
      ),
      rodape("♡ Obrigado por apoiar o Midara ♡"),
    ]),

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
        "Quanto mais tempo impulsionando, melhor o presente",
        "O resgate é aqui, por botão: nada de comando",
      ], "coracao"), "Os detalhes saem quando o sistema ligar."),
      rodape("♡ Obrigado por impulsionar o Midara ♡"),
    ]),
};
