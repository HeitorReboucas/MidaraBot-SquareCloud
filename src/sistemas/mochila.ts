// Mochila do personagem (25/11/2026, pedido do dono): os itens que ele carrega e o dinheiro.
//
//   - Itens: a EQUIPE dá e tira (/admin mochila); o jogador DESCARTA pelo botão da mochila
//     (com confirmação) e passa para outro jogador com /dar e /trocar (src/sistemas/trocas.ts).
//   - DINHEIRO (Mi-Yens, M¥) NÃO é item: é um campo próprio. Regra do dono: é IMPOSSÍVEL criar ou sumir com
//     dinheiro. Nenhum caminho soma ou tira dinheiro do nada: ele só MUDA DE MÃO (`transferir`,
//     sempre numa transação do banco). Não se descarta, e nenhum item pode se chamar dinheiro.
//     Por enquanto todo mundo tem M¥ 0; a origem do dinheiro fica para o sistema de economia.
//
// IDs: mochila:descartar | mochila:descartar-item (menu) | mochila:descartar-ok:<qtd>:<item>
//      mochila:voltar | formulário mochilaform:descartar:<item>

import {
  ButtonStyle, LabelBuilder, ModalBuilder, TextInputBuilder, TextInputStyle,
  type ButtonInteraction, type Interaction, type ModalSubmitInteraction, type StringSelectMenuInteraction,
} from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, menu, rodape, texto, tituloComIcone, type Payload } from "../ui/container.ts";
import { anexos } from "../ui/icone.ts";
import { kaomoji } from "../ui/enfeites.ts";
import { FICHAS } from "./ficha/dados.ts";
import { ehEquipe } from "./equipe.ts";
import { CATEGORIAS_DE_ITEM, RARIDADES, categoriaPorChave, itemPorId, type ChaveCategoria } from "../data/itens.ts";
import type { Ficha } from "./ficha/regras.ts";

export interface Item {
  /** ID do catálogo (src/data/itens.ts). Itens antigos, de antes do catálogo, não têm: vão em "Outros". */
  id?: string;
  nome: string;
  emoji: string;
  qtd: number;
}

/** Coleção "mochilas", id = id do usuário (a mesma pessoa da ficha). */
export interface Mochila {
  itens: Item[];
  /** Mi-Yens (M¥), a moeda do servidor. Só muda por `transferir`/`trocar` (nunca nasce nem some). Ausente = 0. */
  dinheiro?: number;
}

export const MOCHILAS = colecao<Mochila>("mochilas");

export const EMOJI_PADRAO = "📦";
/** Emoji do inventário (rp_mochila). */
export const EMOJI_MOCHILA = "🎒";
export const EMOJI_DINHEIRO = "💴";
/** Tipos de item diferentes por mochila (a lista cabe num container com folga). */
export const MAX_TIPOS = 40;
export const MAX_QTD = 9999;
export const NOME_MAX = 40;

const normal = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, " ");

export const dinheiroDe = (m: Mochila) => m.dinheiro ?? 0;
/** A moeda do servidor se chama Mi-Yens (M¥), pedido do dono (25/11/2026). */
export const MOEDA = "Mi-Yens";
export const ienes = (n: number) => `M¥ ${n.toLocaleString("pt-BR")}`;

/** Nome que imita dinheiro: proibido como item (senão a equipe "criaria" dinheiro sem querer). */
const PALAVRAS_DE_DINHEIRO = /\b(dinheiro|mi ?-?yens?|ienes?|yens?|moedas?|grana|cash|money|cedulas?|reais|dolar(es)?|euros?|bufunfa|trocados?)\b|[¥$€]/;
export const pareceDinheiro = (nome: string) => PALAVRAS_DE_DINHEIRO.test(normal(nome));

/** Item com esse nome (sem caixa nem acento). */
export const acharItem = (m: Mochila, nome: string) => m.itens.find((x) => normal(x.nome) === normal(nome));

export type Resultado = { ok: true; mochila: Mochila; item: Item } | { ok: false; erro: string };

const qtdValida = (q: number) => Number.isInteger(q) && q >= 1;

/** Põe `qtd` do item (junta com o que já tem o mesmo nome). Não muda a mochila recebida. */
export function adicionar(m: Mochila, nomeBruto: string, qtd: number, emoji?: string | null, id?: string): Resultado {
  const nome = nomeBruto.trim().replace(/\s+/g, " ");
  if (nome.length < 1 || nome.length > NOME_MAX) return { ok: false, erro: `O nome do item precisa ter de 1 a **${NOME_MAX}** caracteres.` };
  if (pareceDinheiro(nome)) return { ok: false, erro: "Mi-Yens (dinheiro) não é item: não pode ser criado, só passa de um jogador para outro." };
  if (!qtdValida(qtd)) return { ok: false, erro: "A quantidade precisa ser um número inteiro a partir de 1." };
  const ja = acharItem(m, nome);
  if (!ja && m.itens.length >= MAX_TIPOS) return { ok: false, erro: `A mochila já tem **${MAX_TIPOS}** tipos de item. Tire algum antes.` };
  const total = (ja?.qtd ?? 0) + qtd;
  if (total > MAX_QTD) return { ok: false, erro: `Passaria de **${MAX_QTD}** unidades de ${ja?.nome ?? nome}.` };
  const idFinal = ja?.id ?? id;
  const item: Item = { ...(idFinal ? { id: idFinal } : {}), nome: ja?.nome ?? nome, emoji: emoji?.trim() || ja?.emoji || EMOJI_PADRAO, qtd: total };
  const itens = ja ? m.itens.map((x) => (x === ja ? item : x)) : [...m.itens, item];
  return { ok: true, mochila: { ...m, itens }, item };
}

/** Tira `qtd` do item (sem qtd: tira tudo). O item some quando chega a zero. */
export function remover(m: Mochila, nome: string, qtd?: number | null): Resultado {
  const ja = acharItem(m, nome);
  if (!ja) return { ok: false, erro: `Não tem **${nome.trim()}** na mochila.` };
  const tirar = qtd ?? ja.qtd;
  if (!qtdValida(tirar)) return { ok: false, erro: "A quantidade precisa ser um número inteiro a partir de 1." };
  if (tirar > ja.qtd) return { ok: false, erro: `Só tem **${ja.qtd}** de ${ja.nome}.` };
  const item = { ...ja, qtd: ja.qtd - tirar };
  const itens = item.qtd === 0 ? m.itens.filter((x) => x !== ja) : m.itens.map((x) => (x === ja ? item : x));
  return { ok: true, mochila: { ...m, itens }, item };
}

// ---------------- Passar de mão (a ÚNICA forma de o dinheiro mudar) ----------------

/** O que passa de um jogador para outro. */
export type Coisa = { tipo: "item"; nome: string; qtd: number } | { tipo: "dinheiro"; valor: number };

export const coisaEmTexto = (c: Coisa, emoji = EMOJI_PADRAO) =>
  c.tipo === "dinheiro" ? `${EMOJI_DINHEIRO} **${ienes(c.valor)}**` : `${emoji} **${c.nome}** × ${c.qtd}`;

export type Passagem = { ok: true; de: Mochila; para: Mochila } | { ok: false; erro: string };

/** Passa `c` de uma mochila para outra. Não muda as recebidas; o total de dinheiro se conserva. */
export function transferir(de: Mochila, para: Mochila, c: Coisa): Passagem {
  if (c.tipo === "dinheiro") {
    if (!qtdValida(c.valor)) return { ok: false, erro: "O valor precisa ser um número inteiro a partir de M¥ 1." };
    if (dinheiroDe(de) < c.valor) return { ok: false, erro: `Não tem ${ienes(c.valor)} (tem ${ienes(dinheiroDe(de))}).` };
    return { ok: true, de: { ...de, dinheiro: dinheiroDe(de) - c.valor }, para: { ...para, dinheiro: dinheiroDe(para) + c.valor } };
  }
  const saiu = remover(de, c.nome, c.qtd);
  if (!saiu.ok) return saiu;
  const original = acharItem(de, c.nome)!;
  const entrou = adicionar(para, original.nome, c.qtd, original.emoji, original.id);
  if (!entrou.ok) return { ok: false, erro: `A mochila de quem recebe não aceita: ${entrou.erro}` };
  return { ok: true, de: saiu.mochila, para: entrou.mochila };
}

/** Troca: `a` dá `daA` para `b`, e `b` dá `daB` para `a`. Tudo ou nada. */
export function trocar(a: Mochila, b: Mochila, daA: Coisa, daB: Coisa): { ok: true; a: Mochila; b: Mochila } | { ok: false; erro: string } {
  const ida = transferir(a, b, daA);
  if (!ida.ok) return ida;
  const volta = transferir(ida.para, ida.de, daB);
  if (!volta.ok) return volta;
  return { ok: true, a: volta.para, b: volta.de };
}

export const mochilaDe = (usuario: string): Mochila => MOCHILAS.pegar(usuario) ?? { itens: [] };

/**
 * Dá um item do CATÁLOGO pelo ID (a única forma de a equipe pôr item na mochila: ninguém cria
 * item novo pelo comando). Nome e emoji vêm do catálogo.
 */
export function darDoCatalogo(m: Mochila, id: string, qtd: number): Resultado {
  const c = itemPorId(id);
  if (!c) return { ok: false, erro: `Não existe item com o ID **${id}**. Escolha um da lista (o catálogo fica em src/data/itens.ts).` };
  return adicionar(m, c.nome, qtd, c.emoji, c.id);
}

/** Categoria do item na mochila ("outros": item antigo, sem ID do catálogo). */
export const categoriaDoItem = (x: Item): ChaveCategoria | "outros" => itemPorId(x.id)?.categoria ?? "outros";

// ---------------- Tela ----------------
// Mochila com CATEGORIAS em páginas (pedido do dono, 25/11/2026): um menu escolhe a categoria
// (Todas, Roupas, Acessórios...) e ◀ ▶ passam a página. Cada categoria tem o emoji próprio dela.
// IDs: mochila:cat:<dono> (menu) | mochila:pag:<dono>:<categoria>:<página>

export type VistaDaMochila = ChaveCategoria | "todas" | "outros";
export const POR_PAGINA = 8;

const ordenados = (m: Mochila) => [...m.itens].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
const daVista = (m: Mochila, v: VistaDaMochila) => ordenados(m).filter((x) => v === "todas" || categoriaDoItem(x) === v);

export interface OpcoesDaMochila {
  /** Quem está vendo é o dono (aparece o botão Descartar). */
  dono?: boolean;
  recado?: { tipo: "sucesso" | "erro"; frase: string };
  vista?: VistaDaMochila;
  /** Página, começando em 0 (fora do intervalo cai na última). */
  pagina?: number;
}

const linhaDoItem = (x: Item) => {
  const c = itemPorId(x.id);
  return c
    ? `${x.emoji} **${x.nome}** × ${x.qtd} ${RARIDADES[c.raridade].marca}\n-# ${c.efeito}`
    : `${x.emoji} **${x.nome}** × ${x.qtd}`;
};

/** Título da categoria aberta (vazio em "Todas"). */
function cabecaDaVista(v: VistaDaMochila): string {
  const cat = categoriaPorChave(v);
  if (cat) return `**${cat.emoji} ${cat.nome}**\n-# ${cat.resumo}\n`;
  if (v === "outros") return `**${EMOJI_PADRAO} Outros**\n-# Itens de antes do catálogo.\n`;
  return "";
}

/** Tela da mochila (efêmera). */
export async function telaMochila(f: Ficha, m: Mochila, { dono = false, recado, vista = "todas", pagina = 0 }: OpcoesDaMochila = {}): Promise<Payload> {
  const a = anexos();
  const todos = ordenados(m);
  const total = todos.reduce((s, x) => s + x.qtd, 0);
  const itens = daVista(m, vista);
  const paginas = Math.max(1, Math.ceil(itens.length / POR_PAGINA));
  const p = Math.min(Math.max(0, pagina), paginas - 1);
  const daPagina = itens.slice(p * POR_PAGINA, (p + 1) * POR_PAGINA);
  const cat = categoriaPorChave(vista);
  const temOutros = todos.some((x) => categoriaDoItem(x) === "outros");
  const contar = (v: VistaDaMochila) => daVista(m, v).length;

  const opcoes = [
    { valor: "todas", rotulo: `Todas (${todos.length})`, emoji: EMOJI_MOCHILA, padrao: vista === "todas" },
    ...CATEGORIAS_DE_ITEM.map((c) => ({ valor: c.chave, rotulo: `${c.nome} (${contar(c.chave)})`, emoji: c.emoji, descricao: c.resumo, padrao: vista === c.chave })),
    ...(temOutros ? [{ valor: "outros", rotulo: `Outros (${contar("outros")})`, emoji: EMOJI_PADRAO, descricao: "Itens de antes do catálogo", padrao: vista === "outros" }] : []),
  ];
  const vazio = vista === "todas"
    ? `Nada aqui ainda ${kaomoji("timido", f.usuario)} Itens chegam por eventos e cenas, ou de outros jogadores.`
    : `Nenhum item de **${cat?.nome ?? "Outros"}** por enquanto.`;

  return cartao("personagens", [
    tituloComIcone(await a.icone(EMOJI_MOCHILA), EMOJI_MOCHILA, `Mochila de ${f.nome}`,
      todos.length ? `${todos.length} tipo(s) de item ・ ${total} no total` : "nenhum item por enquanto", "fita",
      `${EMOJI_DINHEIRO} **${MOEDA}:** ${ienes(dinheiroDe(m))}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    menu(`mochila:cat:${f.usuario}`, "Escolha a categoria", opcoes),
    texto(cabecaDaVista(vista) + (daPagina.length ? daPagina.map(linhaDoItem).join("\n") : vazio)),
    paginas > 1 ? linha(
      botao({ id: `mochila:pag:${f.usuario}:${vista}:${p - 1}`, rotulo: "Anterior", emoji: "◀️", desativado: p === 0 }),
      botao({ id: `mochila:pag:${f.usuario}:${vista}:x`, rotulo: `${p + 1}/${paginas}`, desativado: true }),
      botao({ id: `mochila:pag:${f.usuario}:${vista}:${p + 1}`, rotulo: "Próxima", emoji: "▶️", desativado: p >= paginas - 1 }),
    ) : null,
    divisoria(),
    rodape(`Jogado por <@${f.usuario}> ・ efeitos valem quando os sistemas deles chegarem`, "fofo", `mochila-${f.usuario}`),
    dono && todos.length ? linha(botao({ id: "mochila:descartar", rotulo: "Descartar", emoji: "🗑️", estilo: ButtonStyle.Danger })) : null,
  ], { anexos: a.lista, efemera: true });
}

// ---------------- Descartar (botão na mochila, com confirmação) ----------------

const efemera = (tipo: "erro" | "info", frase: string) => cartao(tipo === "erro" ? "erro" : "aviso", [aviso(tipo, frase)], { efemera: true });

function telaEscolherDescarte(m: Mochila): Payload {
  // shortcut: o menu do Discord mostra até 25 opções; com mais itens, os 25 primeiros por nome. Paginar se alguém chegar perto de 40.
  const itens = ordenados(m).slice(0, 25);
  return cartao("aviso", [
    texto(`## 🗑️ Descartar um item\n-# O item some de vez. ${EMOJI_DINHEIRO} ${MOEDA} não se descartam.`),
    divisoria(),
    menu("mochila:descartar-item", "Escolha o item", itens.map((x) => ({ valor: x.nome, rotulo: `${x.nome} (×${x.qtd})`.slice(0, 100), emoji: x.emoji }))),
    linha(botao({ id: "mochila:voltar", rotulo: "Voltar", emoji: "↩️" })),
  ], { efemera: true });
}

function telaConfirmarDescarte(item: Item, qtd: number): Payload {
  return cartao("erro", [
    texto(`## 🗑️ Confirmar descarte\nVocê vai jogar fora ${item.emoji} **${item.nome}** × ${qtd}${qtd === item.qtd ? " (todos)" : ` (fica com ${item.qtd - qtd})`}.\n-# Não tem volta: o item some da mochila.`),
    divisoria(),
    linha(
      botao({ id: `mochila:descartar-ok:${qtd}:${item.nome}`, rotulo: "Descartar", emoji: "🗑️", estilo: ButtonStyle.Danger }),
      botao({ id: "mochila:voltar", rotulo: "Cancelar", emoji: "↩️" }),
    ),
  ], { efemera: true });
}

function formularioDeQuantidade(item: Item): ModalBuilder {
  const qtd = new TextInputBuilder().setCustomId("qtd").setStyle(TextInputStyle.Short).setRequired(true)
    .setMinLength(1).setMaxLength(4).setValue(String(item.qtd)).setPlaceholder(`De 1 a ${item.qtd}`);
  return new ModalBuilder()
    .setCustomId(`mochilaform:descartar:${item.nome}`)
    .setTitle(`Descartar ${item.nome}`.slice(0, 45))
    .addLabelComponents(new LabelBuilder().setLabel("Quantos?").setDescription(`Você tem ${item.qtd}.`).setTextInputComponent(qtd));
}

/** Botões, menu e formulário da mochila. Devolve true se era nosso. Sempre na mochila de QUEM CLICOU. */
export async function tratarMochila(i: Interaction): Promise<boolean> {
  if (i.isButton() && i.customId.startsWith("mochila:pag:")) await navegar(i, i.customId.split(":")[2] ?? "", i.customId.split(":")[3] ?? "todas", Number(i.customId.split(":")[4]));
  else if (i.isStringSelectMenu() && i.customId.startsWith("mochila:cat:")) await navegar(i, i.customId.split(":")[2] ?? "", i.values[0] ?? "todas", 0);
  else if (i.isButton() && i.customId.startsWith("mochila:")) await botaoDaMochila(i);
  else if (i.isStringSelectMenu() && i.customId === "mochila:descartar-item") await itemEscolhido(i);
  else if (i.isModalSubmit() && i.customId.startsWith("mochilaform:descartar:")) await quantidadeEnviada(i);
  else return false;
  return true;
}

const VISTAS: readonly string[] = ["todas", "outros", ...CATEGORIAS_DE_ITEM.map((c) => c.chave)];

/** Troca de categoria (menu) ou de página (◀ ▶). Só o dono da mochila ou a equipe navegam. */
async function navegar(i: ButtonInteraction | StringSelectMenuInteraction, dono: string, vista: string, pagina: number) {
  if (dono !== i.user.id && !(i.inCachedGuild() && ehEquipe(i.member))) {
    return void (await i.reply(efemera("info", "Essa mochila não é sua. Use /perfil para ver a sua.")));
  }
  const f = FICHAS.pegar(dono);
  if (!f) return void (await i.reply(efemera("info", "Essa ficha não existe mais.")));
  await i.deferUpdate(); // a tela leva o ícone: confirma o clique antes (limite de 3 s do Discord)
  const v = (VISTAS.includes(vista) ? vista : "todas") as VistaDaMochila;
  await i.editReply(edicao(await telaMochila(f, mochilaDe(dono), { dono: dono === i.user.id, vista: v, pagina: Number.isFinite(pagina) ? pagina : 0 })));
}

async function botaoDaMochila(i: ButtonInteraction) {
  const f = FICHAS.pegar(i.user.id);
  if (!f) return void (await i.reply(efemera("info", "Você ainda não tem ficha aprovada.")));
  const m = mochilaDe(i.user.id);
  const [, acao, ...resto] = i.customId.split(":");
  if (acao === "voltar") return void (await i.update(edicao(await telaMochila(f, m, { dono: true }))));
  if (acao === "descartar") {
    if (!m.itens.length) return void (await i.update(edicao(await telaMochila(f, m, { dono: true }))));
    return void (await i.update(edicao(telaEscolherDescarte(m))));
  }
  if (acao === "descartar-ok") {
    const qtd = Number(resto[0]);
    const nome = resto.slice(1).join(":");
    // Relê e grava junto: dois cliques no mesmo botão não descartam duas vezes.
    const r = transacao(() => {
      const atual = mochilaDe(i.user.id);
      const res = remover(atual, nome, qtd);
      if (res.ok) MOCHILAS.gravar(i.user.id, res.mochila);
      return res;
    });
    if (!r.ok) return void (await i.update(edicao(await telaMochila(f, mochilaDe(i.user.id), { dono: true, recado: { tipo: "erro", frase: r.erro } }))));
    console.log(`[mochila] ${i.user.tag} descartou ${qtd}× ${r.item.nome}`);
    await i.update(edicao(await telaMochila(f, r.mochila, { dono: true, recado: { tipo: "sucesso", frase: `${r.item.emoji} ${r.item.nome} × ${qtd} descartado.` } })));
  }
}

async function itemEscolhido(i: StringSelectMenuInteraction) {
  const item = acharItem(mochilaDe(i.user.id), i.values[0] ?? "");
  if (!item) return void (await i.reply(efemera("erro", "Esse item não está mais na sua mochila.")));
  // Um só: vai direto para a confirmação; mais de um: pergunta quantos.
  if (item.qtd === 1) return void (await i.update(edicao(telaConfirmarDescarte(item, 1))));
  await i.showModal(formularioDeQuantidade(item));
}

async function quantidadeEnviada(i: ModalSubmitInteraction) {
  const nome = i.customId.slice("mochilaform:descartar:".length);
  const item = acharItem(mochilaDe(i.user.id), nome);
  const qtd = Number(i.fields.getTextInputValue("qtd").trim());
  if (!item) return void (await i.reply(efemera("erro", "Esse item não está mais na sua mochila.")));
  if (!qtdValida(qtd) || qtd > item.qtd) return void (await i.reply(efemera("erro", `Digite um número de **1** a **${item.qtd}**.`)));
  if (i.isFromMessage()) await i.update(edicao(telaConfirmarDescarte(item, qtd)));
  else await i.reply(telaConfirmarDescarte(item, qtd));
}
