// /admin lojas painel: edição COMPLETA da equipe nas lojas (economia, etapa 3; regra do dono: todo
// sistema tem o seu /admin). Escolhe a loja e vê caixa, vendas do mês, cada item (preço, estoque e
// máximo); edita um item (preço, máximo e estoque atual), repõe tudo pago pelo caixa e atualiza o
// painel fixado do canal. Toda ação pede MOTIVO e vai para o 📋・logs.
//
// IDs: admloja:loja (menu) | admloja:item:<empresa> (menu) | admloja:repor:<empresa> | admloja:painel:<empresa>
//      formulários admlojaform:<item|repor>:<empresa>[:<item>]

import { type Interaction, type ModalSubmitInteraction } from "discord.js";
import { empresaPorId, type Empresa } from "../../data/empresas.ts";
import { itemPorId } from "../../data/itens.ts";
import { LOJAS, lojaDa, maximoPadrao, precoPadrao } from "../../data/lojas.ts";
import { atualizarPainelDaLoja } from "../../sistemas/compras.ts";
import { saldoDe } from "../../sistemas/economia.ts";
import { ehEquipe } from "../../sistemas/equipe.ts";
import { ESTOQUES, LOJAS_CONFIG, custoDeRepor, prateleira, repor, vendasDoMes } from "../../sistemas/lojas.ts";
import { ienes } from "../../sistemas/mochila.ts";
import { campoDeTexto, formularioDeAdmin, motivoDe, registrar } from "../../sistemas/registro.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, menu, texto, tituloComIcone, type Payload, type TipoAviso } from "../../ui/container.ts";
import { anexos } from "../../ui/icone.ts";
import type { Grupo } from "../tipos.ts";

type Recado = { tipo: TipoAviso; frase: string };

const menuDeLojas = (padrao?: string) => menu("admloja:loja", "🏬 Escolha a loja", LOJAS.map((l) => {
  const e = empresaPorId(l.empresa)!;
  return { valor: e.id, rotulo: e.nome, emoji: e.emoji, padrao: e.id === padrao };
}));

async function painelInicial(): Promise<Payload> {
  const a = anexos();
  return cartao("staff", [
    tituloComIcone(await a.icone("🛒"), "🛒", "Lojas da cidade", "Painel da equipe", "brilho", `-# ${LOJAS.length} lojas ・ preço, estoque e reposição`),
    divisoria(),
    menuDeLojas(),
  ], { anexos: a.lista, efemera: true });
}

async function painelDaLoja(e: Empresa, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const itens = prateleira(e.id);
  const vendas = vendasDoMes(e.id);
  return cartao("staff", [
    tituloComIcone(await a.icone(e.emoji), e.emoji, e.nome, "Loja ・ painel da equipe", "brilho",
      `-# Caixa **${ienes(saldoDe(`empresa:${e.id}`))}** ・ vendas do mês **${ienes(vendas.total)}** (${vendas.unidades} un.)`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(itens.map((p) => {
      const padrao = precoPadrao(e.id, p.id);
      return `${p.item.emoji} **${p.item.nome}** ・ ${ienes(p.preco)}${p.preco !== padrao ? ` (padrão ${ienes(padrao)})` : ""} ・ 📦 ${p.estoque}/${p.maximo}\n-# repor 1 custa ${ienes(custoDeRepor(e.id, p.id))} ao caixa`;
    }).join("\n")),
    divisoria(),
    menu(`admloja:item:${e.id}`, "✏️ Editar um item (preço, estoque)", itens.map((p) => ({ valor: p.id, rotulo: p.item.nome, emoji: p.item.emoji }))),
    linha(
      botao({ id: `admloja:repor:${e.id}`, rotulo: "Repor tudo (pago pelo caixa)", emoji: "📦" }),
      botao({ id: `admloja:painel:${e.id}`, rotulo: "Atualizar o cartão do canal", emoji: "📌" }),
    ),
    menuDeLojas(e.id),
  ], { anexos: a.lista, efemera: true });
}

/** Trata `admloja:*` e `admlojaform:*`. Só a equipe. Devolve true se era nosso. */
export async function tratarAdminLojas(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("admloja:") && !id.startsWith("admlojaform:")) return false;
  if (!i.isRepliable() || !i.inCachedGuild()) return true;
  if (!ehEquipe(i.member)) {
    await i.reply(cartao("aviso", [aviso("bloqueio", "Só a equipe mexe nas lojas.")], { efemera: true }));
    return true;
  }
  const [prefixo, acao = "", emp = "", item = ""] = id.split(":");
  if (prefixo === "admlojaform" && i.isModalSubmit()) return void (await formulario(i, acao, emp, item)), true;
  if (i.isStringSelectMenu() && acao === "loja") {
    const e = empresaPorId(i.values[0]);
    return void (await i.update(edicao(e && lojaDa(e.id) ? await painelDaLoja(e) : await painelInicial()))), true;
  }
  const e = empresaPorId(emp);
  const loja = lojaDa(emp);
  if (!e || !loja) return true;
  if (i.isStringSelectMenu() && acao === "item") {
    const p = prateleira(e.id).find((x) => x.id === i.values[0]);
    if (!p) return true;
    await i.showModal(formularioDeAdmin(`admlojaform:item:${e.id}:${p.id}`, `${e.nome}: ${p.item.nome}`.slice(0, 45), [
      campoDeTexto("preco", `Preço (M¥; padrão ${precoPadrao(e.id, p.id)})`, { valor: String(p.preco), max: 9 }),
      campoDeTexto("maximo", `Estoque máximo (padrão ${maximoPadrao(loja, p.id)})`, { valor: String(p.maximo), max: 5 }),
      campoDeTexto("estoque", "Estoque agora", { valor: String(p.estoque), max: 5, ajuda: "Mudar aqui não custa ao caixa (o Repor custa)." }),
    ]));
    return true;
  }
  if (!i.isButton()) return true;
  if (acao === "repor") return void (await i.showModal(formularioDeAdmin(`admlojaform:repor:${e.id}`, `Repor ${e.nome}`.slice(0, 45)))), true;
  if (acao === "painel") {
    await i.deferUpdate();
    const ok = await atualizarPainelDaLoja(i.guild, e.id).catch(() => false);
    await i.editReply(edicao(await painelDaLoja(e, ok ? { tipo: "sucesso", frase: "Cartão do canal atualizado (itens e preços)." } : { tipo: "erro", frase: "Não achei o cartão fixado do canal: rode o npm run montar." })));
  }
  return true;
}

async function formulario(i: ModalSubmitInteraction<"cached">, acao: string, emp: string, id: string) {
  const e = empresaPorId(emp);
  const loja = lojaDa(emp);
  if (!e || !loja) return;
  const tela = async (p: Payload) => (i.isFromMessage() ? i.update(edicao(p)) : i.reply(p));
  const log = (oque: string, antes: string, depois: string) =>
    registrar(i.guild, { quem: i.user.id, alvo: "-", sistema: "Lojas", acao: `${oque} (${e.nome})`, antes, depois, motivo: motivoDe(i) });
  if (acao === "repor") {
    const caixa = saldoDe(`empresa:${e.id}`);
    const unidades = repor(e.id, 1, "Reposição pela equipe");
    await log("Repor tudo", ienes(caixa), `${unidades} un. ・ caixa ${ienes(saldoDe(`empresa:${e.id}`))}`);
    return void (await tela(await painelDaLoja(e, { tipo: unidades ? "sucesso" : "aviso", frase: unidades ? `${unidades} unidade(s) repostas.` : "Nada a repor (cheia ou sem caixa)." })));
  }
  const p = prateleira(e.id).find((x) => x.id === id);
  if (acao !== "item" || !p) return;
  const num = (campo: string) => Number(i.fields.getTextInputValue(campo).replace(/\./g, "").trim());
  const [preco, maximo, estoque] = [num("preco"), num("maximo"), num("estoque")];
  if (![preco, maximo, estoque].every(Number.isInteger) || preco < 1 || maximo < 0 || estoque < 0 || estoque > maximo) {
    return void (await tela(await painelDaLoja(e, { tipo: "erro", frase: "Preço ≥ 1, máximo ≥ 0 e estoque entre 0 e o máximo (números inteiros)." })));
  }
  const cfg = LOJAS_CONFIG.pegar(e.id) ?? {};
  LOJAS_CONFIG.gravar(e.id, { precos: { ...cfg.precos, [id]: preco }, maximos: { ...cfg.maximos, [id]: maximo } });
  ESTOQUES.gravar(e.id, { itens: { ...ESTOQUES.pegar(e.id)?.itens, [id]: estoque } });
  await log(`Editar ${itemPorId(id)?.nome ?? id}`, `${ienes(p.preco)}, ${p.estoque}/${p.maximo}`, `${ienes(preco)}, ${estoque}/${maximo}`);
  if (preco !== p.preco) await atualizarPainelDaLoja(i.guild, e.id).catch(() => {});
  await tela(await painelDaLoja(e, { tipo: "sucesso", frase: `${p.item.nome}: atualizado.` }));
}

export const GRUPO_LOJAS: Grupo = {
  nome: "lojas",
  descricao: "Lojas: preço, estoque, reposição e vendas",
  subcomandos: [
    {
      nome: "painel",
      descricao: "Abre as lojas: caixa, vendas, preço e estoque de cada item",
      async executar(i) {
        await i.reply(await painelInicial());
      },
    },
  ],
};
