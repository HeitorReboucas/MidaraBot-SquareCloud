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
// Também (pedido do dono, 25/11/2026): 💴 mover Mi-Yens para outro jogador (nunca cria nem some),
// 🍙 fome e sede, 💊 curar doença, 🍱 encher tudo e 📦 ver/cancelar presentes e mesas abertas.
//      admmoch:<dinheiro|fome|curar|encher|trocas>:<usuário> | admmoch:<cancelaroferta|cancelarmesa>:<usuário>:<id>
// TODA ação pede motivo e vai para o 📋・logs (src/sistemas/registro.ts).

import {
  ButtonStyle, LabelBuilder, MessageFlags, UserSelectMenuBuilder,
  type ButtonInteraction, type Guild, type Interaction, type ModalSubmitInteraction,
} from "discord.js";
import { SemSaldo, mover } from "../../sistemas/economia.ts";
import { MESAS, mesaDe } from "../../sistemas/mesa.ts";
import { MAXIMO, NECESSIDADES, necessidadesDe } from "../../sistemas/necessidades.ts";
import { campoDeTexto, campoMotivo, formularioDeAdmin, motivoDe, registrar } from "../../sistemas/registro.ts";
import { OFERTAS, VALIDADE_MS } from "../../sistemas/trocas.ts";
import { corDoUsuario } from "../../sistemas/cor-pessoal.ts";
import { ehEquipe } from "../../sistemas/equipe.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import {
  MAX_QTD, MOCHILAS, MOEDA, acharItem, darDoCatalogo, dinheiroDe, ienes, formularioDeQuantidade, lerNavegacao, mochilaDe, quantidadeDoFormulario, remover, retratoDe, semEspaco, telaItem, telaMochila,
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
      linha(
        botao({ id: `admmoch:dinheiro:${usuario}`, rotulo: "Mover Mi-Yens", emoji: "💴", desativado: !dinheiroDe(m) }),
        botao({ id: `admmoch:fome:${usuario}`, rotulo: "Fome e sede", emoji: "🍙" }),
        botao({ id: `admmoch:curar:${usuario}`, rotulo: "Curar doença", emoji: "💊", desativado: !necessidadesDe(usuario).doente }),
        botao({ id: `admmoch:encher:${usuario}`, rotulo: "Encher tudo", emoji: "🍱" }),
        botao({ id: `admmoch:trocas:${usuario}`, rotulo: "Trocas abertas", emoji: "📦" }),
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

/** Presentes (/dar) e a mesa de troca abertos de alguém, com cancelar. */
async function telaTrocas(usuario: string): Promise<Payload> {
  const a = anexos();
  const agora = Date.now();
  const ofertas = OFERTAS.todos().filter(([, o]) => (o.de === usuario || o.para === usuario) && agora - o.criada <= VALIDADE_MS).slice(0, 4);
  const mesa = mesaDe(usuario);
  const linhas = [
    ...ofertas.map(([, o], n) => `🎁 **Presente ${n + 1}:** <@${o.de}> → <@${o.para}> ・ ${o.itens.length} coisa(s)`),
    ...(mesa ? [`🤝 **Mesa de troca:** <@${mesa[1].a}> ⇄ <@${mesa[1].b}> ・ ${mesa[1].fase === "revisao" ? "na revisão" : "montando"}`] : []),
  ];
  const botoes = [
    ...ofertas.map(([id], n) => botao({ id: `admmoch:cancelaroferta:${usuario}:${id}`, rotulo: `Cancelar presente ${n + 1}`, emoji: "✖️", estilo: ButtonStyle.Danger })),
    ...(mesa ? [botao({ id: `admmoch:cancelarmesa:${usuario}:${mesa[0]}`, rotulo: "Cancelar mesa", emoji: "✖️", estilo: ButtonStyle.Danger })] : []),
  ];
  return cartao("staff", [
    tituloComIcone(await retratoDe(a, usuario, "📦"), "📦", `Trocas abertas de ${FICHAS.pegar(usuario)?.nome ?? "essa pessoa"}`, `<@${usuario}>`, "brilho"),
    divisoria(),
    texto(linhas.length ? linhas.join("\n") : "Nada aberto agora."),
    texto("-# Cancelar não muda nada nas mochilas: a proposta só deixa de valer."),
    divisoria(),
    botoes.length ? linha(...botoes) : null,
    linha(botao({ id: `admmoch:voltar:${usuario}`, rotulo: "Voltar", emoji: "↩️" })),
  ], { anexos: a.lista, efemera: true });
}

/** Formulários das ações da segunda linha (todas com motivo). */
function formularioDaAcao(acao: string, usuario: string, extra: string) {
  const id = `admmochform:${acao}:${usuario}${extra ? `:${extra}` : ""}`;
  const n = necessidadesDe(usuario);
  switch (acao) {
    case "dinheiro": return formularioDeAdmin(id, `Mover ${MOEDA}`, [
      new LabelBuilder().setLabel("Para quem").setDescription("O dinheiro sai desta mochila e vai para a dessa pessoa.")
        .setUserSelectMenuComponent(new UserSelectMenuBuilder().setCustomId("destino").setMinValues(1).setMaxValues(1)),
      campoDeTexto("valor", `Quanto (tem ${ienes(dinheiroDe(mochilaDe(usuario)))})`, { max: 12 }),
    ]);
    case "fome": return formularioDeAdmin(id, "Fome e sede", [
      campoDeTexto("fome", `Fome (0 a ${MAXIMO})`, { max: 3, valor: String(Math.round(n.fome)) }),
      campoDeTexto("sede", `Sede (0 a ${MAXIMO})`, { max: 3, valor: String(Math.round(n.sede)) }),
    ]);
    case "curar": return formularioDeAdmin(id, "Curar doença");
    case "encher": return formularioDeAdmin(id, "Encher fome e sede");
    case "cancelaroferta": return formularioDeAdmin(id, "Cancelar presente");
    case "cancelarmesa": return formularioDeAdmin(id, "Cancelar mesa de troca");
  }
  return null;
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
    else await i.showModal(formularioDeQuantidade(`admmochform:dar:${usuario}:${c.id}`, `Dar ${c.nome}`, { max: MAX_QTD, padrao: 1, ajuda: `${c.emoji} ${c.nome}: ${c.efeito}` }).addLabelComponents(campoMotivo()));
  } else if (i.isStringSelectMenu() && acao === "item") {
    const item = acharItem(mochilaDe(usuario), i.values[0] ?? "");
    if (!item) await i.update(edicao(await painelDe(i.guild, usuario, { tipo: "erro", frase: "Esse item não está mais na mochila." })));
    else await i.showModal(formularioDeQuantidade(`admmochform:tirar:${usuario}:${item.nome}`, `Tirar ${item.nome}`, { max: item.qtd, padrao: item.qtd, ajuda: `Tem ${item.qtd}.` }).addLabelComponents(campoMotivo()));
  } else if (i.isModalSubmit()) await formularioDoPainel(i, acao!, usuario, resto.join(":"));
  return true;
}

async function botaoDoPainel(i: ButtonInteraction, acao: string, usuario: string, nomeDoItem: string) {
  const form = FICHAS.pegar(usuario) ? formularioDaAcao(acao, usuario, nomeDoItem) : null;
  if (form) return void (await i.showModal(form));
  if (acao === "trocas") return void (await i.update(edicao(await telaTrocas(usuario))));
  // Tirar este item (ficha do item): o formulário tem que ser a PRIMEIRA resposta ao clique.
  const item = acao === "tirarum" ? acharItem(mochilaDe(usuario), nomeDoItem) : undefined;
  if (item) {
    return void (await i.showModal(formularioDeQuantidade(`admmochform:tirar:${usuario}:${item.nome}`, `Tirar ${item.nome}`, { max: item.qtd, padrao: item.qtd, ajuda: `Tem ${item.qtd}.` }).addLabelComponents(campoMotivo())));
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
    const cheia = semEspaco(usuario, mochilaDe(usuario), r.mochila);
    if (cheia) return void (await tela(await painelDe(i.guild, usuario, { tipo: "erro", frase: cheia })));
    MOCHILAS.gravar(usuario, r.mochila);
    await registrar(i.guild, { quem: i.user.id, alvo: usuario, sistema: "Mochila", acao: "Dar item", antes: `${r.item.nome} × ${r.item.qtd - qtd}`, depois: `${r.item.nome} × ${r.item.qtd}`, motivo: motivoDe(i) });
    return void (await tela(await painelDe(i.guild, usuario, { tipo: "sucesso", frase: `${r.item.emoji} ${r.item.nome}: agora tem ${r.item.qtd}.` })));
  }
  const ok = async (frase: string) => tela(await painelDe(i.guild, usuario, { tipo: "sucesso", frase }));
  const erro = async (frase: string) => void (await tela(await painelDe(i.guild, usuario, { tipo: "erro", frase })));
  const log = (acao: string, antes: string, depois: string, alvo = usuario) =>
    registrar(i.guild, { quem: i.user.id, alvo, sistema: "Mochila", acao, antes, depois, motivo: motivoDe(i) });
  const textoFomeSede = (u: string) => { const n = necessidadesDe(u); return `fome ${Math.round(n.fome)}, sede ${Math.round(n.sede)}${n.doente ? ", doente" : ""}`; };
  if (acao === "dinheiro") {
    const destino = i.fields.getSelectedUsers("destino", true).first();
    const valor = Number(i.fields.getTextInputValue("valor").replace(/\./g, "").trim());
    if (!destino || destino.id === usuario) return erro("Escolha outra pessoa para receber.");
    if (!FICHAS.pegar(destino.id)) return erro(`<@${destino.id}> não tem ficha aprovada.`);
    try {
      mover(`carteira:${usuario}`, `carteira:${destino.id}`, valor, "admin", `Equipe (<@${i.user.id}>): ${motivoDe(i)}`);
    } catch (e) {
      if (e instanceof SemSaldo) return erro(e.message);
      throw e;
    }
    await log(`Mover ${MOEDA} para <@${destino.id}>`, ienes(dinheiroDe(mochilaDe(usuario)) + valor), ienes(dinheiroDe(mochilaDe(usuario))));
    return void (await ok(`${ienes(valor)} foram para <@${destino.id}>.`));
  }
  if (acao === "fome" || acao === "curar" || acao === "encher") {
    const antes = textoFomeSede(usuario);
    const atual = necessidadesDe(usuario);
    const agora = Date.now();
    if (acao === "fome") {
      const [fome, sede] = ["fome", "sede"].map((c) => Number(i.fields.getTextInputValue(c).trim()));
      if (![fome, sede].every((v) => Number.isInteger(v) && v >= 0 && v <= MAXIMO)) return erro(`Fome e sede vão de 0 a ${MAXIMO}.`);
      const { zeroDesde: _z, ...resto } = atual;
      NECESSIDADES.gravar(usuario, { ...resto, fome: fome!, sede: sede!, em: agora, ...(fome === 0 || sede === 0 ? { zeroDesde: atual.zeroDesde ?? agora } : {}) });
    } else if (acao === "curar") {
      const { doente: _d, zeroDesde: _z, ...resto } = atual;
      NECESSIDADES.gravar(usuario, { ...resto, em: agora });
    } else NECESSIDADES.gravar(usuario, { fome: MAXIMO, sede: MAXIMO, em: agora });
    const nomes: Record<string, string> = { fome: "Fome e sede", curar: "Curar doença", encher: "Encher tudo" };
    await log(nomes[acao]!, antes, textoFomeSede(usuario));
    return void (await ok(`${nomes[acao]}: feito.`));
  }
  if (acao === "cancelaroferta" || acao === "cancelarmesa") {
    const colecao = acao === "cancelaroferta" ? OFERTAS : MESAS;
    if (!colecao.pegar(nomeDoItem)) return erro("Isso já foi resolvido.");
    colecao.apagar(nomeDoItem);
    await log(acao === "cancelaroferta" ? "Cancelar presente" : "Cancelar mesa de troca", "aberto", "cancelado (nada mudou nas mochilas)");
    return void (await ok("Cancelado. Nada mudou nas mochilas."));
  }
  if (acao === "tirar") {
    const item = acharItem(mochilaDe(usuario), nomeDoItem);
    const qtd = item ? quantidadeDoFormulario(i, item.qtd) : null;
    if (!item || !qtd) return void (await tela(await painelDe(i.guild, usuario, { tipo: "erro", frase: item ? `Quantidade: de 1 a ${item.qtd}.` : "Esse item não está mais na mochila." })));
    const r = remover(mochilaDe(usuario), item.nome, qtd);
    if (!r.ok) return void (await tela(await painelDe(i.guild, usuario, { tipo: "erro", frase: r.erro })));
    MOCHILAS.gravar(usuario, r.mochila);
    await registrar(i.guild, { quem: i.user.id, alvo: usuario, sistema: "Mochila", acao: "Tirar item", antes: `${r.item.nome} × ${r.item.qtd + qtd}`, depois: `${r.item.nome} × ${r.item.qtd}`, motivo: motivoDe(i) });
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
