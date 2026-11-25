// /admin mochila painel: a equipe dá e tira itens das mochilas por um PAINEL (sem opções no comando,
// pedido do dono, 25/11/2026): menu de pessoa → mochila dela com ➕ Dar item (formulário) e
// ➖ Tirar item (menu do item → quantos). Mi-Yens não entram aqui: dinheiro não se cria nem some.
//
// IDs: admmoch:quem (pessoa) | admmoch:dar:<usuário> | admmoch:tirar:<usuário> | admmoch:item:<usuário> (menu)
//      formulários admmochform:dar:<usuário> e admmochform:tirar:<usuário>:<item>

import {
  ButtonStyle, LabelBuilder, ModalBuilder, TextInputBuilder, TextInputStyle,
  type ButtonInteraction, type Interaction, type ModalSubmitInteraction,
} from "discord.js";
import { ehEquipe } from "../../sistemas/equipe.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import {
  MAX_QTD, MOCHILAS, NOME_MAX, acharItem, adicionar, formularioDeQuantidade, mochilaDe, quantidadeDoFormulario, remover, telaMochila,
} from "../../sistemas/mochila.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, menu, menuDePessoa, texto, type Payload } from "../../ui/container.ts";
import type { Grupo } from "../tipos.ts";

const efemera = (tipo: "erro" | "info" | "bloqueio", frase: string) =>
  cartao(tipo === "erro" ? "erro" : "staff", [aviso(tipo, frase)], { efemera: true });

const escolherPessoa = (padrao?: string) => menuDePessoa("admmoch:quem", "👤 De quem é a mochila?", padrao);

function painelInicial(): Payload {
  return cartao("staff", [
    texto("## 🎒 Mochilas (equipe)\n-# Escolha a pessoa. Daqui só entram e saem **itens**: Mi-Yens não se criam nem somem."),
    divisoria(),
    escolherPessoa(),
  ], { efemera: true });
}

/** A mochila de `usuario` com os botões da equipe. */
function painelDe(usuario: string, recado?: { tipo: "sucesso" | "erro"; frase: string }): Payload {
  const f = FICHAS.pegar(usuario);
  if (!f) {
    return cartao("staff", [aviso("info", `<@${usuario}> não tem ficha aprovada: a mochila é do personagem.`), divisoria(), escolherPessoa()], { efemera: true });
  }
  const m = mochilaDe(usuario);
  return telaMochila(f, m, {
    ...(recado ? { recado } : {}),
    extras: [
      divisoria(),
      linha(
        botao({ id: `admmoch:dar:${usuario}`, rotulo: "Dar item", emoji: "➕", estilo: ButtonStyle.Success }),
        botao({ id: `admmoch:tirar:${usuario}`, rotulo: "Tirar item", emoji: "➖", estilo: ButtonStyle.Danger, desativado: !m.itens.length }),
      ),
      escolherPessoa(usuario),
    ],
  });
}

function formularioDeItem(usuario: string): ModalBuilder {
  const campo = (id: string, opcional = false) => new TextInputBuilder().setCustomId(id).setStyle(TextInputStyle.Short).setRequired(!opcional);
  return new ModalBuilder()
    .setCustomId(`admmochform:dar:${usuario}`)
    .setTitle("Dar item")
    .addLabelComponents(
      new LabelBuilder().setLabel("Item").setDescription("Mesmo nome de um que já tem: soma.").setTextInputComponent(campo("nome").setMaxLength(NOME_MAX).setPlaceholder("Ex.: Bolinho de arroz")),
      new LabelBuilder().setLabel("Quantos?").setTextInputComponent(campo("qtd").setMaxLength(String(MAX_QTD).length).setValue("1")),
      new LabelBuilder().setLabel("Emoji (opcional)").setDescription("Sem nada: 📦").setTextInputComponent(campo("emoji", true).setMaxLength(64).setPlaceholder("🍙")),
    );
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
  if (i.isUserSelectMenu() && acao === "quem") await i.update(edicao(painelDe(i.values[0]!)));
  else if (i.isButton()) await botaoDoPainel(i, acao!, usuario);
  else if (i.isStringSelectMenu() && acao === "item") {
    const item = acharItem(mochilaDe(usuario), i.values[0] ?? "");
    if (!item) await i.update(edicao(painelDe(usuario, { tipo: "erro", frase: "Esse item não está mais na mochila." })));
    else await i.showModal(formularioDeQuantidade(`admmochform:tirar:${usuario}:${item.nome}`, `Tirar ${item.nome}`, { max: item.qtd, padrao: item.qtd, ajuda: `Tem ${item.qtd}.` }));
  } else if (i.isModalSubmit()) await formularioDoPainel(i, acao!, usuario, resto.join(":"));
  return true;
}

async function botaoDoPainel(i: ButtonInteraction, acao: string, usuario: string) {
  if (!FICHAS.pegar(usuario)) return void (await i.update(edicao(painelDe(usuario))));
  if (acao === "dar") return void (await i.showModal(formularioDeItem(usuario)));
  if (acao === "tirar") {
    const itens = [...mochilaDe(usuario).itens].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).slice(0, 25);
    if (!itens.length) return void (await i.update(edicao(painelDe(usuario))));
    await i.update(edicao(cartao("staff", [
      texto(`## ➖ Tirar item\n-# Da mochila de <@${usuario}>.`),
      divisoria(),
      menu(`admmoch:item:${usuario}`, "Qual item?", itens.map((x) => ({ valor: x.nome, rotulo: `${x.nome} (×${x.qtd})`.slice(0, 100), emoji: x.emoji }))),
      escolherPessoa(usuario),
    ], { efemera: true })));
  }
}

async function formularioDoPainel(i: ModalSubmitInteraction<"cached">, acao: string, usuario: string, nomeDoItem: string) {
  const f = FICHAS.pegar(usuario);
  const tela = (p: Payload) => (i.isFromMessage() ? i.update(edicao(p)) : i.reply(p));
  if (!f) return void (await tela(painelDe(usuario)));
  if (acao === "dar") {
    const qtd = quantidadeDoFormulario(i, MAX_QTD);
    if (!qtd) return void (await tela(painelDe(usuario, { tipo: "erro", frase: `Quantidade: um número de 1 a ${MAX_QTD}.` })));
    const r = adicionar(mochilaDe(usuario), i.fields.getTextInputValue("nome"), qtd, i.fields.getTextInputValue("emoji"));
    if (!r.ok) return void (await tela(painelDe(usuario, { tipo: "erro", frase: r.erro })));
    MOCHILAS.gravar(usuario, r.mochila);
    console.log(`[admin] ${i.user.tag} deu ${qtd}× ${r.item.nome} para ${f.nome} (${usuario}): agora ${r.item.qtd}`);
    return void (await tela(painelDe(usuario, { tipo: "sucesso", frase: `${r.item.emoji} ${r.item.nome}: agora tem ${r.item.qtd}.` })));
  }
  if (acao === "tirar") {
    const item = acharItem(mochilaDe(usuario), nomeDoItem);
    const qtd = item ? quantidadeDoFormulario(i, item.qtd) : null;
    if (!item || !qtd) return void (await tela(painelDe(usuario, { tipo: "erro", frase: item ? `Quantidade: de 1 a ${item.qtd}.` : "Esse item não está mais na mochila." })));
    const r = remover(mochilaDe(usuario), item.nome, qtd);
    if (!r.ok) return void (await tela(painelDe(usuario, { tipo: "erro", frase: r.erro })));
    MOCHILAS.gravar(usuario, r.mochila);
    console.log(`[admin] ${i.user.tag} tirou ${qtd}× ${r.item.nome} de ${f.nome} (${usuario}): sobrou ${r.item.qtd}`);
    await tela(painelDe(usuario, { tipo: "sucesso", frase: `${r.item.emoji} ${r.item.nome}: ${r.item.qtd ? `sobrou ${r.item.qtd}` : "saiu da mochila"}.` }));
  }
}

export const GRUPO_MOCHILA: Grupo = {
  nome: "mochila",
  descricao: "Itens da mochila dos personagens",
  subcomandos: [
    {
      nome: "painel",
      descricao: "Abre o painel: escolha a pessoa e dê ou tire itens",
      async executar(i) {
        await i.reply(painelInicial());
      },
    },
  ],
};
