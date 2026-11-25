// Tela de MONTAR um presente (/dar usuario). O comando recebe só a pessoa e abre um container; o
// resto se escolhe por menus, formulários e botões (pedido do dono, 25/11/2026):
//   ➕ pôr no presente (itens e Mi-Yens da mochila; com mais de um, um formulário pergunta quantos),
//   ➖ tirar do presente, ✍️ bilhete (opcional), ✅ Confirmar → o presente vai para o canal (trocas.ts).
// O rascunho fica no banco (coleção "montagens", id = quem monta): sobrevive a reinício do bot.
//
// IDs: mont:por / mont:tirar (menus) | mont:bilhete | mont:confirmar | mont:cancelar
//      formulários montform:por:<item ou VALOR_DINHEIRO> e montform:bilhete

import {
  ButtonStyle, LabelBuilder, ModalBuilder, TextInputBuilder, TextInputStyle,
  type Interaction, type ModalSubmitInteraction, type StringSelectMenuInteraction, type User,
} from "discord.js";
import { colecao } from "../data/banco.ts";
import { aviso, botao, cabecalho, cartao, divisoria, edicao, linha, menu, rodape, texto, tituloComIcone, type Payload } from "../ui/container.ts";
import { anexos } from "../ui/icone.ts";
import { MOEDA, formularioDeQuantidade, ienes, mochilaDe, quantidadeDoFormulario, retratoDe, type Coisa, type Recado } from "./mochila.ts";
import { MAX_NA_LISTA, VALOR_DINHEIRO, disponivel, listaEmTexto, opcoesParaPor, opcoesParaTirar, porNaLista, tirarDaLista } from "./oferecer.ts";
import { BILHETE_MAX, VALIDADE_MS, abrirOferta, bilheteEmTexto, conferirJogadores, efemera, nomeDoPersonagem } from "./trocas.ts";

export interface Montagem {
  para: string;
  itens: Coisa[];
  bilhete?: string;
}

/** Coleção "montagens", id = quem está montando (uma por pessoa: abrir de novo recomeça). */
export const MONTAGENS = colecao<Montagem>("montagens");

/** Tela de montar (efêmera): retrato do outro personagem à direita, pergunta no título. */
export async function telaMontagem(de: string, m: Montagem, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const outro = nomeDoPersonagem(m.para);
  const itens = Array.isArray(m.itens) ? m.itens : [];
  const paraPor = opcoesParaPor(mochilaDe(de), itens);
  return cartao("personagens", [
    tituloComIcone(await retratoDe(a, m.para, "🎁"), "🎁", `O que você vai dar para ${outro}?`, `Presente para <@${m.para}>`, "coracao",
      `-# ${itens.length ? `${itens.length} coisa(s) no embrulho` : "O embrulho está vazio"}${m.bilhete ? " ・ com bilhete 💌" : ""}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto([`${cabecalho("🎁", "No embrulho")}\n${listaEmTexto(de, itens, "escolha no menu ➕ abaixo")}`, m.bilhete && bilheteEmTexto(m.bilhete, de)].filter(Boolean).join("\n\n")),
    rodape(`Nada sai da sua mochila até ${outro} aceitar`, "fofo", de),
    divisoria(),
    paraPor.length && itens.length < MAX_NA_LISTA
      ? menu("mont:por", "➕ Pôr no presente", paraPor)
      : aviso("info", paraPor.length ? `O embrulho já tem ${MAX_NA_LISTA} coisas diferentes.` : "Não sobrou nada na mochila para pôr."),
    itens.length ? menu("mont:tirar", "➖ Tirar do presente", opcoesParaTirar(de, itens)) : null,
    !itens.length && texto("-# Ponha pelo menos uma coisa para liberar o **Confirmar**."),
    linha(
      botao({ id: "mont:confirmar", rotulo: "Confirmar", emoji: "✅", estilo: ButtonStyle.Success, desativado: !itens.length }),
      botao({ id: "mont:bilhete", rotulo: m.bilhete ? "Mudar bilhete" : "Bilhete", emoji: "✍️" }),
      botao({ id: "mont:cancelar", rotulo: "Cancelar", emoji: "↩️" }),
    ),
  ], { banner: "dar", anexos: a.lista, efemera: true, modulo: "social" });
}

/** O comando: confere a pessoa, começa uma montagem do zero e mostra a tela. */
export async function abrirMontagem(de: string, alvo: User): Promise<Payload> {
  const erro = conferirJogadores(de, alvo.id, alvo.bot);
  if (erro) return efemera("bloqueio", erro);
  const m: Montagem = { para: alvo.id, itens: [] };
  MONTAGENS.gravar(de, m);
  return telaMontagem(de, m);
}

const fim = (tipo: "sucesso" | "info", frase: string): Payload =>
  cartao(tipo === "sucesso" ? "sucesso" : "aviso", [aviso(tipo, frase)], { efemera: true, modulo: "social" });

function formularioDoBilhete(atual?: string): ModalBuilder {
  const campo = new TextInputBuilder().setCustomId("bilhete").setStyle(TextInputStyle.Paragraph).setRequired(false)
    .setMaxLength(BILHETE_MAX).setPlaceholder("Ex.: Para você não passar fome no plantão ♡");
  if (atual) campo.setValue(atual);
  return new ModalBuilder().setCustomId("montform:bilhete").setTitle("Bilhete do presente")
    .addLabelComponents(new LabelBuilder().setLabel("O que você quer escrever?").setDescription("Aparece no cartão do presente. Vazio: sem bilhete.").setTextInputComponent(campo));
}

/** Trata `mont:*` e `montform:*`. Devolve true se era nosso. */
export async function tratarMontagem(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("mont:") && !id.startsWith("montform:")) return false;
  if (!i.isRepliable()) return true;
  const m = MONTAGENS.pegar(i.user.id);
  // Rascunho de antes desta versão (um item só): recomeça.
  if (!m || !Array.isArray(m.itens)) {
    await i.reply(efemera("info", "Essa tela é antiga. Use **/dar** de novo."));
    return true;
  }
  if (i.isStringSelectMenu() && id === "mont:por") await escolheuPor(i, m);
  else if (i.isStringSelectMenu() && id === "mont:tirar") {
    const novo = MONTAGENS.gravar(i.user.id, { ...m, itens: tirarDaLista(m.itens, i.values[0] ?? "") });
    await i.update(edicao(await telaMontagem(i.user.id, novo)));
  } else if (i.isModalSubmit() && id.startsWith("montform:")) await formulario(i, m);
  else if (i.isButton() && id === "mont:bilhete") await i.showModal(formularioDoBilhete(m.bilhete));
  else if (i.isButton() && id === "mont:cancelar") {
    MONTAGENS.apagar(i.user.id);
    await i.update(edicao(fim("info", "Cancelado. Nada mudou na sua mochila.")));
  } else if (i.isButton() && id === "mont:confirmar") {
    const canal = i.channel;
    if (!canal?.isSendable()) {
      await i.update(edicao(await telaMontagem(i.user.id, m, { tipo: "erro", frase: "Não consigo mandar mensagem neste canal. Use o comando em outro." })));
      return true;
    }
    const r = await abrirOferta({ de: i.user.id, para: m.para, itens: m.itens, ...(m.bilhete ? { bilhete: m.bilhete } : {}) });
    if (!r.ok) {
      await i.update(edicao(await telaMontagem(i.user.id, m, { tipo: "erro", frase: r.erro })));
      return true;
    }
    MONTAGENS.apagar(i.user.id);
    await canal.send(r.mensagem);
    await i.update(edicao(fim("sucesso", `Presente enviado a ${nomeDoPersonagem(m.para)} (<@${m.para}>)! Ele está no canal e vale por **${VALIDADE_MS / 60000} minutos**; lá você também pode desistir.`)));
  }
  return true;
}

async function escolheuPor(i: StringSelectMenuInteraction, m: Montagem) {
  const valor = i.values[0] ?? "";
  const livre = disponivel(mochilaDe(i.user.id), m.itens, valor);
  if (livre < 1) return void (await i.update(edicao(await telaMontagem(i.user.id, m, { tipo: "erro", frase: "Isso não está mais livre na mochila." }))));
  // Item com 1 livre: não pergunta quantos.
  if (valor !== VALOR_DINHEIRO && livre === 1) {
    const r = porNaLista(mochilaDe(i.user.id), m.itens, valor, 1);
    const novo = r.ok ? MONTAGENS.gravar(i.user.id, { ...m, itens: r.lista }) : m;
    return void (await i.update(edicao(await telaMontagem(i.user.id, novo, r.ok ? undefined : { tipo: "erro", frase: r.erro }))));
  }
  const nome = valor === VALOR_DINHEIRO ? MOEDA : valor;
  await i.showModal(formularioDeQuantidade(`montform:por:${valor}`, `Presente: ${nome}`, {
    max: livre, padrao: 1, ajuda: `Livre na mochila: ${valor === VALOR_DINHEIRO ? ienes(livre) : livre}.`,
  }));
}

async function formulario(i: ModalSubmitInteraction, m: Montagem) {
  const tela = async (p: Promise<Payload>) => (i.isFromMessage() ? i.update(edicao(await p)) : i.reply(await p));
  if (i.customId === "montform:bilhete") {
    const bilhete = i.fields.getTextInputValue("bilhete").trim();
    const { bilhete: _velho, ...sem } = m;
    const novo = MONTAGENS.gravar(i.user.id, bilhete ? { ...sem, bilhete } : sem);
    return void (await tela(telaMontagem(i.user.id, novo)));
  }
  const valor = i.customId.slice("montform:por:".length);
  const livre = disponivel(mochilaDe(i.user.id), m.itens, valor);
  const qtd = quantidadeDoFormulario(i, Math.max(1, livre));
  if (livre < 1) return void (await tela(telaMontagem(i.user.id, m, { tipo: "erro", frase: "Isso não está mais livre na mochila." })));
  if (!qtd) return void (await tela(telaMontagem(i.user.id, m, { tipo: "erro", frase: `Digite um número de **1** a **${livre.toLocaleString("pt-BR")}**.` })));
  const r = porNaLista(mochilaDe(i.user.id), m.itens, valor, qtd);
  if (!r.ok) return void (await tela(telaMontagem(i.user.id, m, { tipo: "erro", frase: r.erro })));
  await tela(telaMontagem(i.user.id, MONTAGENS.gravar(i.user.id, { ...m, itens: r.lista })));
}
