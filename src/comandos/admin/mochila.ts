// /admin mochila painel usuario: a equipe dá e tira itens por um PAINEL (pedido do dono, 25/11/2026):
// só a pessoa vem no comando; a mochila dela abre com ➕ Dar item e ➖ Tirar item (menu do item → quantos).
// Dar é SÓ do catálogo (src/data/itens.ts): categoria → item → quantos. Ninguém cria item pelo comando
// (pedido do dono). Mi-Yens não entram aqui: dinheiro não se cria nem some.
//
// IDs: admmoch:dar:<usuário> | admmoch:darcat:<usuário> (menu da categoria) | admmoch:daritem:<usuário> (menu do item)
//      admmoch:tirar:<usuário> | admmoch:item:<usuário> (menu) | admmoch:tirarum:<usuário>:<item> (na ficha do item)
//      admmoch:nav:<usuário>[:<vista>:<página>] e admmoch:nav:<usuário>:ver:<vista>:<página> (menu: abre o item)
// A mochila sai na cor do cargo de cor do JOGADOR (é a mochila dele), as telas da equipe na cor da staff.
//      formulários admmochform:dar:<usuário>:<id do item> e admmochform:tirar:<usuário>:<item>

import { ButtonStyle, MessageFlags, type ButtonInteraction, type Guild, type Interaction, type ModalSubmitInteraction } from "discord.js";
import { corDoUsuario } from "../../sistemas/cor-pessoal.ts";
import { ehEquipe } from "../../sistemas/equipe.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import {
  MAX_QTD, MOCHILAS, acharItem, darDoCatalogo, formularioDeQuantidade, lerNavegacao, mochilaDe, quantidadeDoFormulario, remover, retratoDe, telaItem, telaMochila,
  type Navegacao,
} from "../../sistemas/mochila.ts";
import { CATEGORIAS_DE_ITEM, ITENS, categoriaPorChave, itemPorId } from "../../data/itens.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, menu, texto, tituloComIcone, type Payload } from "../../ui/container.ts";
import { anexos } from "../../ui/icone.ts";
import type { Grupo } from "../tipos.ts";

const efemera = (tipo: "erro" | "info" | "bloqueio", frase: string) =>
  cartao(tipo === "erro" ? "erro" : "staff", [aviso(tipo, frase)], { efemera: true });

const AVISO_DA_EQUIPE = "-# 🛡️ Painel da equipe: o que entra ou sai daqui fica no registro do bot.";

/** A mochila de `usuario` com os botões da equipe (ou a ficha de um item dela, se `nav.item`). */
async function painelDe(
  guild: Guild | null, usuario: string, recado?: { tipo: "sucesso" | "erro"; frase: string },
  { vista = "geral", pagina = 0, item }: Partial<Navegacao> = {},
): Promise<Payload> {
  const f = FICHAS.pegar(usuario);
  if (!f) {
    return efemera("info", `<@${usuario}> não tem ficha aprovada: a mochila é do personagem.`);
  }
  const m = mochilaDe(usuario);
  const base = { ...(recado ? { recado } : {}), vista, pagina, nav: `admmoch:nav:${usuario}`, cor: await corDoUsuario(guild, usuario) };
  const achado = item !== undefined ? acharItem(m, item) : undefined;
  if (achado) {
    return telaItem(f, m, achado.nome, {
      ...base,
      extras: [
        texto(AVISO_DA_EQUIPE),
        linha(botao({ id: `admmoch:tirarum:${usuario}:${achado.nome}`, rotulo: "Tirar este item", emoji: "➖", estilo: ButtonStyle.Danger })),
      ],
    });
  }
  return telaMochila(f, m, {
    ...base,
    extras: [
      divisoria(),
      texto(AVISO_DA_EQUIPE),
      linha(
        botao({ id: `admmoch:dar:${usuario}`, rotulo: "Dar item", emoji: "➕", estilo: ButtonStyle.Success }),
        botao({ id: `admmoch:tirar:${usuario}`, rotulo: "Tirar item", emoji: "➖", estilo: ButtonStyle.Danger, desativado: !m.itens.length }),
      ),
    ],
  });
}

/** Dar item: escolher a categoria, depois o item do CATÁLOGO (nunca um nome inventado). */
async function telaDarItem(usuario: string, categoria?: string): Promise<Payload> {
  const a = anexos();
  const cat = categoriaPorChave(categoria);
  const itens = cat ? ITENS.filter((x) => x.categoria === cat.chave) : [];
  const nome = FICHAS.pegar(usuario)?.nome ?? "essa pessoa";
  return cartao("staff", [
    tituloComIcone(await retratoDe(a, usuario, "➕"), "➕", `O que vai para a mochila de ${nome}?`, `Dar item ・ <@${usuario}>`, "brilho",
      `-# ${cat ? `${cat.emoji} **${cat.nome}**: agora escolha o item` : "Primeiro a categoria, depois o item"}`),
    divisoria(),
    texto("-# Só itens do catálogo: ninguém cria item novo por aqui."),
    divisoria(),
    menu(`admmoch:darcat:${usuario}`, "Categoria", CATEGORIAS_DE_ITEM.map((c) => ({ valor: c.chave, rotulo: c.nome, emoji: c.emoji, padrao: c.chave === cat?.chave }))),
    cat ? menu(`admmoch:daritem:${usuario}`, `Item de ${cat.nome}`, itens.slice(0, 25).map((x) => ({ valor: x.id, rotulo: x.nome, emoji: x.emoji, descricao: `${x.efeito} · ${x.id}`.slice(0, 100) }))) : null,
    linha(botao({ id: `admmoch:voltar:${usuario}`, rotulo: "Voltar", emoji: "↩️" })),
  ], { anexos: a.lista, efemera: true });
}

/** Tirar item: escolher o item da mochila (depois um formulário pergunta quantos). */
async function telaTirarItem(usuario: string): Promise<Payload | null> {
  const itens = [...mochilaDe(usuario).itens].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).slice(0, 25);
  if (!itens.length) return null;
  const a = anexos();
  return cartao("staff", [
    tituloComIcone(await retratoDe(a, usuario, "➖"), "➖", `O que sai da mochila de ${FICHAS.pegar(usuario)?.nome ?? "essa pessoa"}?`, `Tirar item ・ <@${usuario}>`, "brilho"),
    divisoria(),
    texto("-# Escolha o item; depois diga quantos. Mi-Yens não saem por aqui."),
    divisoria(),
    menu(`admmoch:item:${usuario}`, "🎒 Qual item?", itens.map((x) => ({ valor: x.nome, rotulo: `${x.nome} (×${x.qtd})`.slice(0, 100), emoji: x.emoji }))),
    linha(botao({ id: `admmoch:voltar:${usuario}`, rotulo: "Voltar", emoji: "↩️" })),
  ], { anexos: a.lista, efemera: true });
}

/** Trata `admmoch:*` e `admmochform:*`. Só a equipe. Devolve true se era nosso. */
export async function tratarPainelDeMochila(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("admmoch:") && !id.startsWith("admmochform:")) return false;
  if (!i.isRepliable() || !i.inCachedGuild()) return true;
  if (!ehEquipe(i.member)) {
    await i.reply(efemera("bloqueio", "Só a equipe mexe nas mochilas."));
    return true;
  }
  const [, acao, usuario = "", ...resto] = id.split(":");
  if (acao === "nav" && (i.isButton() || i.isStringSelectMenu())) {
    await i.deferUpdate(); // a tela leva o banner: confirma o clique antes (3 s)
    const nav = lerNavegacao(i, `admmoch:nav:${usuario}`);
    await i.editReply(edicao(await painelDe(i.guild, usuario, undefined, nav)));
  } else if (i.isButton()) await botaoDoPainel(i, acao!, usuario, resto.join(":"));
  else if (i.isStringSelectMenu() && acao === "darcat") await i.update(edicao(await telaDarItem(usuario, i.values[0])));
  else if (i.isStringSelectMenu() && acao === "daritem") {
    const c = itemPorId(i.values[0]);
    if (!c) await i.update(edicao(await telaDarItem(usuario)));
    else await i.showModal(formularioDeQuantidade(`admmochform:dar:${usuario}:${c.id}`, `Dar ${c.nome}`, { max: MAX_QTD, padrao: 1, ajuda: `${c.emoji} ${c.nome}: ${c.efeito}` }));
  } else if (i.isStringSelectMenu() && acao === "item") {
    const item = acharItem(mochilaDe(usuario), i.values[0] ?? "");
    if (!item) await i.update(edicao(await painelDe(i.guild, usuario, { tipo: "erro", frase: "Esse item não está mais na mochila." })));
    else await i.showModal(formularioDeQuantidade(`admmochform:tirar:${usuario}:${item.nome}`, `Tirar ${item.nome}`, { max: item.qtd, padrao: item.qtd, ajuda: `Tem ${item.qtd}.` }));
  } else if (i.isModalSubmit()) await formularioDoPainel(i, acao!, usuario, resto.join(":"));
  return true;
}

async function botaoDoPainel(i: ButtonInteraction, acao: string, usuario: string, nomeDoItem: string) {
  // Tirar este item (ficha do item): o formulário tem que ser a PRIMEIRA resposta ao clique.
  const item = acao === "tirarum" ? acharItem(mochilaDe(usuario), nomeDoItem) : undefined;
  if (item) {
    return void (await i.showModal(formularioDeQuantidade(`admmochform:tirar:${usuario}:${item.nome}`, `Tirar ${item.nome}`, { max: item.qtd, padrao: item.qtd, ajuda: `Tem ${item.qtd}.` })));
  }
  await i.deferUpdate(); // a mochila leva o banner: confirma o clique antes (3 s)
  const mostrar = async (p: Promise<Payload | null>) => void (await i.editReply(edicao((await p) ?? (await painelDe(i.guild, usuario)))));
  if (FICHAS.pegar(usuario) && acao === "dar") return mostrar(telaDarItem(usuario));
  if (FICHAS.pegar(usuario) && acao === "tirar") return mostrar(telaTirarItem(usuario));
  return mostrar(painelDe(i.guild, usuario)); // Voltar, item que já saiu, ficha que não existe mais
}

async function formularioDoPainel(i: ModalSubmitInteraction<"cached">, acao: string, usuario: string, nomeDoItem: string) {
  const f = FICHAS.pegar(usuario);
  // Confirma o envio antes de montar a mochila (o banner pode levar um instante; limite de 3 s).
  if (i.isFromMessage()) await i.deferUpdate();
  else await i.deferReply({ flags: MessageFlags.Ephemeral });
  const tela = (p: Payload) => i.editReply(edicao(p, { trocarAnexos: i.isFromMessage() }));
  if (!f) return void (await tela(await painelDe(i.guild, usuario)));
  if (acao === "dar") {
    // nomeDoItem aqui é o ID do catálogo (o formulário vem do menu de itens).
    const qtd = quantidadeDoFormulario(i, MAX_QTD);
    if (!qtd) return void (await tela(await painelDe(i.guild, usuario, { tipo: "erro", frase: `Quantidade: um número de 1 a ${MAX_QTD}.` })));
    const r = darDoCatalogo(mochilaDe(usuario), nomeDoItem, qtd);
    if (!r.ok) return void (await tela(await painelDe(i.guild, usuario, { tipo: "erro", frase: r.erro })));
    MOCHILAS.gravar(usuario, r.mochila);
    console.log(`[admin] ${i.user.tag} deu ${qtd}× ${r.item.nome} (${r.item.id}) para ${f.nome} (${usuario}): agora ${r.item.qtd}`);
    return void (await tela(await painelDe(i.guild, usuario, { tipo: "sucesso", frase: `${r.item.emoji} ${r.item.nome}: agora tem ${r.item.qtd}.` })));
  }
  if (acao === "tirar") {
    const item = acharItem(mochilaDe(usuario), nomeDoItem);
    const qtd = item ? quantidadeDoFormulario(i, item.qtd) : null;
    if (!item || !qtd) return void (await tela(await painelDe(i.guild, usuario, { tipo: "erro", frase: item ? `Quantidade: de 1 a ${item.qtd}.` : "Esse item não está mais na mochila." })));
    const r = remover(mochilaDe(usuario), item.nome, qtd);
    if (!r.ok) return void (await tela(await painelDe(i.guild, usuario, { tipo: "erro", frase: r.erro })));
    MOCHILAS.gravar(usuario, r.mochila);
    console.log(`[admin] ${i.user.tag} tirou ${qtd}× ${r.item.nome} de ${f.nome} (${usuario}): sobrou ${r.item.qtd}`);
    await tela(await painelDe(i.guild, usuario, { tipo: "sucesso", frase: `${r.item.emoji} ${r.item.nome}: ${r.item.qtd ? `sobrou ${r.item.qtd}` : "saiu da mochila"}.` }));
  }
}

export const GRUPO_MOCHILA: Grupo = {
  nome: "mochila",
  descricao: "Itens da mochila dos personagens",
  subcomandos: [
    {
      nome: "painel",
      descricao: "Abre a mochila de alguém para dar ou tirar itens",
      opcoes: (s) => s.addUserOption((o) => o.setName("usuario").setDescription("De quem é a mochila").setRequired(true)),
      async executar(i) {
        await i.deferReply({ flags: MessageFlags.Ephemeral }); // a mochila leva o banner
        await i.editReply(edicao(await painelDe(i.guild, i.options.getUser("usuario", true).id), { trocarAnexos: false }));
      },
    },
  ],
};
