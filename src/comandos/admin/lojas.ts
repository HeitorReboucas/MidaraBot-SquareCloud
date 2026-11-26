// /admin lojas <ação>: edição COMPLETA da equipe nas lojas (economia, etapa 3; regra do dono: todo sistema
// tem o seu /admin), por comandos DIRETOS (sem painel, pedido do dono 25/11/2026):
//   ver loja                                         — caixa, vendas do mês, preço e estoque de cada item
//   item loja item motivo [preco] [maximo] [estoque] — o que não vier fica como está
//   repor loja motivo                                — repõe tudo, pago pelo caixa da loja
//   atualizar-cartao loja                            — refaz o cartão fixado do canal (itens e preços)
// loja e item vêm pelo autocompletar. Toda mudança pede MOTIVO e vai para o 📋・logs.

import { MessageFlags, type AutocompleteInteraction, type ChatInputCommandInteraction, type SlashCommandSubcommandBuilder } from "discord.js";
import { empresaPorId, type Empresa } from "../../data/empresas.ts";
import { itemPorId } from "../../data/itens.ts";
import { LOJAS, lojaDa, maximoPadrao, precoPadrao } from "../../data/lojas.ts";
import { atualizarPainelDaLoja } from "../../sistemas/compras.ts";
import { saldoDe } from "../../sistemas/economia.ts";
import { ESTOQUES, LOJAS_CONFIG, custoDeRepor, prateleira, repor, vendasDoMes } from "../../sistemas/lojas.ts";
import { ienes } from "../../sistemas/mochila.ts";
import { registrar } from "../../sistemas/registro.ts";
import { cartao, divisoria, texto, tituloComIcone, type Payload } from "../../ui/container.ts";
import { anexos } from "../../ui/icone.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, feito, motivoDoComando, responder, sugerir } from "./comum.ts";

async function telaDaLoja(e: Empresa): Promise<Payload> {
  const a = anexos();
  const itens = prateleira(e.id);
  const vendas = vendasDoMes(e.id);
  return cartao("staff", [
    tituloComIcone(await a.icone(e.emoji), e.emoji, e.nome, "Loja ・ vista da equipe", "brilho",
      `-# Caixa **${ienes(saldoDe(`empresa:${e.id}`))}** ・ vendas do mês **${ienes(vendas.total)}** (${vendas.unidades} un.)`),
    divisoria(),
    texto(itens.map((p) => {
      const padrao = precoPadrao(e.id, p.id);
      return `${p.item.emoji} **${p.item.nome}** ・ ${ienes(p.preco)}${p.preco !== padrao ? ` (padrão ${ienes(padrao)})` : ""} ・ 📦 ${p.estoque}/${p.maximo}\n-# repor 1 custa ${ienes(custoDeRepor(e.id, p.id))} ao caixa`;
    }).join("\n")),
    texto("-# Mudar: /admin-economia lojas item, repor ou atualizar-cartao."),
  ], { anexos: a.lista, efemera: true });
}

const comLoja = (s: SlashCommandSubcommandBuilder) =>
  s.addStringOption((o) => o.setName("loja").setDescription("Qual loja (digite para buscar)").setRequired(true).setAutocomplete(true));

/** Autocompletar de loja e, quando for a opção "item", dos itens da loja já escolhida. */
async function sugerirLojaOuItem(i: AutocompleteInteraction) {
  if (i.options.getFocused(true).name === "item") {
    const loja = String(i.options.get("loja")?.value ?? "");
    return sugerir(i, prateleira(loja).map((p) => ({ name: `${p.item.emoji} ${p.item.nome} ・ ${ienes(p.preco)} ・ 📦 ${p.estoque}/${p.maximo}`, value: p.id })));
  }
  await sugerir(i, LOJAS.map((l) => empresaPorId(l.empresa)!).map((e) => ({ name: `${e.emoji} ${e.nome}`, value: e.id })));
}

/** A loja escolhida (ou responde o erro e devolve null). */
async function lojaEscolhida(i: ChatInputCommandInteraction): Promise<Empresa | null> {
  const e = empresaPorId(i.options.getString("loja", true));
  if (e && lojaDa(e.id)) return e;
  await responder(i, "erro", "Essa loja não existe: escolha uma da lista.");
  return null;
}

export const GRUPO_LOJAS: Grupo = {
  nome: "lojas",
  descricao: "Lojas: preço, estoque, reposição e vendas",
  subcomandos: [
    {
      nome: "ver",
      descricao: "Caixa, vendas do mês, preço e estoque de cada item de uma loja",
      opcoes: comLoja,
      autocompletar: sugerirLojaOuItem,
      async executar(i) {
        const e = await lojaEscolhida(i);
        if (e) await i.reply(await telaDaLoja(e));
      },
    },
    {
      nome: "item",
      descricao: "Muda preço, estoque máximo ou estoque de um item (o que não vier fica)",
      opcoes: (s) => comMotivo(comLoja(s)
        .addStringOption((o) => o.setName("item").setDescription("Item da loja").setRequired(true).setAutocomplete(true)))
        .addIntegerOption((o) => o.setName("preco").setDescription("Preço em M¥").setMinValue(1))
        .addIntegerOption((o) => o.setName("maximo").setDescription("Estoque máximo").setMinValue(0))
        .addIntegerOption((o) => o.setName("estoque").setDescription("Estoque agora (mudar aqui não custa ao caixa; o repor custa)").setMinValue(0)),
      autocompletar: sugerirLojaOuItem,
      async executar(i) {
        const e = await lojaEscolhida(i);
        if (!e) return;
        const id = i.options.getString("item", true);
        const p = prateleira(e.id).find((x) => x.id === id);
        if (!p) return responder(i, "erro", `A ${e.nome} não vende esse item.`);
        const preco = i.options.getInteger("preco") ?? p.preco;
        const maximo = i.options.getInteger("maximo") ?? p.maximo;
        const estoque = i.options.getInteger("estoque") ?? Math.min(p.estoque, maximo);
        if (estoque > maximo) return responder(i, "erro", `O estoque (${estoque}) passa do máximo (${maximo}).`);
        const cfg = LOJAS_CONFIG.pegar(e.id) ?? {};
        LOJAS_CONFIG.gravar(e.id, { precos: { ...cfg.precos, [id]: preco }, maximos: { ...cfg.maximos, [id]: maximo } });
        ESTOQUES.gravar(e.id, { itens: { ...ESTOQUES.pegar(e.id)?.itens, [id]: estoque } });
        const antes = `${ienes(p.preco)}, ${p.estoque}/${p.maximo}`, depois = `${ienes(preco)}, ${estoque}/${maximo}`;
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        await registrar(i.guild, { quem: i.user.id, alvo: "-", sistema: "Lojas", acao: `Editar ${itemPorId(id)?.nome ?? id} (${e.nome})`, antes, depois, motivo: motivoDoComando(i) });
        if (preco !== p.preco) await atualizarPainelDaLoja(i.guild, e.id).catch(() => {});
        await feito(i, `${p.item.emoji} **${p.item.nome}** na ${e.nome}: atualizado.\n-# Padrão da loja: ${ienes(precoPadrao(e.id, id))}, máximo ${maximoPadrao(lojaDa(e.id)!, id)}.`, antes, depois);
      },
    },
    {
      nome: "repor",
      descricao: "Repõe o estoque todo da loja, pago pelo caixa dela",
      opcoes: (s) => comMotivo(comLoja(s)),
      autocompletar: sugerirLojaOuItem,
      async executar(i) {
        const e = await lojaEscolhida(i);
        if (!e) return;
        const caixa = ienes(saldoDe(`empresa:${e.id}`));
        const unidades = repor(e.id, 1, "Reposição pela equipe");
        if (!unidades) return responder(i, "info", `Nada a repor na ${e.nome} (cheia ou sem caixa).`);
        const depois = `${unidades} un. ・ caixa ${ienes(saldoDe(`empresa:${e.id}`))}`;
        await registrar(i.guild, { quem: i.user.id, alvo: "-", sistema: "Lojas", acao: `Repor tudo (${e.nome})`, antes: caixa, depois, motivo: motivoDoComando(i) });
        await feito(i, `${unidades} unidade(s) repostas na ${e.nome}.`, `caixa ${caixa}`, depois);
      },
    },
    {
      nome: "atualizar-cartao",
      descricao: "Refaz o cartão fixado do canal da loja (itens e preços)",
      opcoes: comLoja,
      autocompletar: sugerirLojaOuItem,
      async executar(i) {
        const e = await lojaEscolhida(i);
        if (!e) return;
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const ok = await atualizarPainelDaLoja(i.guild, e.id).catch(() => false);
        await responder(i, ok ? "sucesso" : "erro", ok ? `Cartão da ${e.nome} atualizado.` : "Não achei o cartão fixado do canal: rode o npm run montar.");
      },
    },
  ],
};
