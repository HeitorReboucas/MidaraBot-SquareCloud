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
import { aviso, botao, cartao, divisoria, edicao, linha, menu, rodape, texto, tituloComIcone, type Filho, type Payload, type TipoAviso } from "../ui/container.ts";
import { anexos, iconeAnexo, type Anexos, type IconeAnexo } from "../ui/icone.ts";
import { CATEGORIAS_DE_ITEM, RARIDADES, categoriaPorChave, consumivel, itemPorId, type ChaveCategoria } from "../data/itens.ts";
import { NECESSIDADES, consumir, necessidadesDe, textoDasNecessidades } from "./necessidades.ts";
import { ehEquipe } from "./equipe.ts";
import { kaomoji, ornar } from "../ui/enfeites.ts";
import { racaPorChave } from "../data/racas.ts";
import { anexoDaImagem, FICHAS } from "./ficha/dados.ts";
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
 * Dá um item do CATÁLOGO pelo ID: a única forma de a equipe pôr item na mochila (ninguém cria item
 * novo pelo comando, pedido do dono 25/11/2026). Nome e emoji vêm do catálogo.
 */
export function darDoCatalogo(m: Mochila, id: string, qtd: number): Resultado {
  const c = itemPorId(id);
  if (!c) return { ok: false, erro: `Não existe item com o ID **${id}** no catálogo (src/data/itens.ts).` };
  return adicionar(m, c.nome, qtd, c.emoji, c.id);
}

/** Categoria do item na mochila ("outros": item antigo, sem ID do catálogo). */
export const categoriaDoItem = (x: Item): ChaveCategoria | "outros" => itemPorId(x.id)?.categoria ?? "outros";

// ---------------- Imagem do canto (telas da mochila e das trocas) ----------------

/**
 * O RETRATO do personagem (a aparência da ficha) para o canto da tela; sem ele, o ícone da raça;
 * sem ficha, o `emoji` do assunto. `como` dá nome único ao anexo (duas pessoas na mesma tela).
 */
export async function retratoDe(a: Anexos, usuario: string, emoji: string, como = "retrato"): Promise<string | null> {
  const f = FICHAS.pegar(usuario);
  const foto = a.incluir(anexoDaImagem(f?.aparencia, como));
  if (foto) return foto;
  const raca = racaPorChave(f?.raca);
  return a.icone(raca?.emoji ?? emoji);
}

export type Recado = { tipo: TipoAviso; frase: string };

// ---------------- Tela ----------------
// Mochila com CATEGORIAS em páginas (pedido do dono, 25/11/2026): um menu escolhe a categoria
// (Todas, Roupas, Acessórios...) e ◀ ▶ passam a página. Cada categoria tem o emoji próprio dela.
// A navegação usa `nav` (prefixo dos IDs): o jogador usa `mochila:nav:<dono>`, o painel da equipe
// usa o dele. Menu: `<nav>` (valor = categoria). Botões: `<nav>:<categoria>:<página>`.

export type VistaDaMochila = ChaveCategoria | "todas" | "outros";
export const POR_PAGINA = 8;
export const VISTAS: readonly string[] = ["todas", "outros", ...CATEGORIAS_DE_ITEM.map((c) => c.chave)];
export const vistaValida = (v: string | undefined): VistaDaMochila => (v && VISTAS.includes(v) ? v : "todas") as VistaDaMochila;

const ordenados = (m: Mochila) => [...m.itens].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
const daVista = (m: Mochila, v: VistaDaMochila) => ordenados(m).filter((x) => v === "todas" || categoriaDoItem(x) === v);

// Ícone grande do inventário (rp_mochila): preparado uma vez ao ligar, para a tela continuar síncrona.
let iconeDaMochila: IconeAnexo | null = null;
/** Resolve quando o ícone está pronto (os testes esperam por ele). */
export const iconeDaMochilaPronto = iconeAnexo(EMOJI_MOCHILA).then((ic) => { iconeDaMochila = ic; }).catch(() => {});

export interface OpcoesDaMochila {
  /** Quem está vendo é o dono (aparece o botão Descartar). */
  dono?: boolean;
  recado?: Recado;
  /** Componentes a mais no fim (o painel da equipe põe os botões dele). */
  extras?: Filho[];
  vista?: VistaDaMochila;
  /** Página, começando em 0 (fora do intervalo cai na última). */
  pagina?: number;
  /** Prefixo dos IDs de navegação (padrão: `mochila:nav:<dono da ficha>`). */
  nav?: string;
}

const linhaDoItem = (x: Item) => {
  const c = itemPorId(x.id);
  return c ? `${x.emoji} **${x.nome}** × ${x.qtd} ${RARIDADES[c.raridade].marca}\n-# ${c.efeito}` : `${x.emoji} **${x.nome}** × ${x.qtd}`;
};

/** Título da categoria aberta (vazio em "Todas"). */
function cabecaDaVista(v: VistaDaMochila): string {
  const cat = categoriaPorChave(v);
  if (cat) return `**${cat.emoji} ${cat.nome}**\n-# ${cat.resumo}\n`;
  if (v === "outros") return `**${EMOJI_PADRAO} Outros**\n-# Itens de antes do catálogo.\n`;
  return "";
}

/** Tela da mochila (efêmera). */
export function telaMochila(f: Ficha, m: Mochila, { dono = false, recado, extras = [], vista = "todas", pagina = 0, nav = `mochila:nav:${f.usuario}` }: OpcoesDaMochila = {}): Payload {
  const todos = ordenados(m);
  const total = todos.reduce((s, x) => s + x.qtd, 0);
  const itens = daVista(m, vista);
  const paginas = Math.max(1, Math.ceil(itens.length / POR_PAGINA));
  const p = Math.min(Math.max(0, pagina), paginas - 1);
  const daPagina = itens.slice(p * POR_PAGINA, (p + 1) * POR_PAGINA);
  const temOutros = todos.some((x) => categoriaDoItem(x) === "outros");
  const contar = (v: VistaDaMochila) => daVista(m, v).length;
  const opcoes = [
    { valor: "todas", rotulo: `Todas (${todos.length})`, emoji: EMOJI_MOCHILA, padrao: vista === "todas" },
    ...CATEGORIAS_DE_ITEM.map((c) => ({ valor: c.chave, rotulo: `${c.nome} (${contar(c.chave)})`, emoji: c.emoji, descricao: c.resumo, padrao: vista === c.chave })),
    ...(temOutros ? [{ valor: "outros", rotulo: `Outros (${contar("outros")})`, emoji: EMOJI_PADRAO, descricao: "Itens de antes do catálogo", padrao: vista === "outros" }] : []),
  ];
  const vazio = vista === "todas"
    ? `Nada aqui ainda ${kaomoji("timido", f.usuario)} Itens chegam por eventos e cenas, ou de outros jogadores.`
    : `Nenhum item de **${categoriaPorChave(vista)?.nome ?? "Outros"}** por enquanto.`;

  return cartao("personagens", [
    tituloComIcone(iconeDaMochila?.url ?? null, EMOJI_MOCHILA, `Mochila de ${f.nome}`,
      todos.length ? `${todos.length} tipo(s) de item ・ ${total} no total` : "nenhum item por enquanto", "fita",
      `${EMOJI_DINHEIRO} **${MOEDA}:** ${ienes(dinheiroDe(m))}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(textoDasNecessidades(necessidadesDe(f.usuario))),
    divisoria(),
    menu(nav, "Escolha a categoria", opcoes),
    texto(cabecaDaVista(vista) + (daPagina.length ? daPagina.map(linhaDoItem).join("\n") : vazio)),
    paginas > 1 ? linha(
      botao({ id: `${nav}:${vista}:${p - 1}`, rotulo: "Anterior", emoji: "◀️", desativado: p === 0 }),
      botao({ id: `${nav}:${vista}:x`, rotulo: `${p + 1}/${paginas}`, desativado: true }),
      botao({ id: `${nav}:${vista}:${p + 1}`, rotulo: "Próxima", emoji: "▶️", desativado: p >= paginas - 1 }),
    ) : null,
    divisoria(),
    rodape(`Jogado por <@${f.usuario}> ・ efeitos valem quando os sistemas deles chegarem`, "fofo", `mochila-${f.usuario}`),
    dono && todos.length ? linha(
      ...(consumiveisDe(m).length ? [botao({ id: "mochila:consumir", rotulo: "Consumir", emoji: "🍽️", estilo: ButtonStyle.Success })] : []),
      botao({ id: "mochila:descartar", rotulo: "Descartar", emoji: "🗑️", estilo: ButtonStyle.Danger }),
    ) : null,
    ...extras,
  ], { anexos: iconeDaMochila ? [iconeDaMochila.arquivo] : [], efemera: true });
}

/** Lê um clique de navegação: menu `<nav>` (valor = categoria) ou botão `<nav>:<categoria>:<página>`. */
export function lerNavegacao(i: ButtonInteraction | StringSelectMenuInteraction, prefixo: string): { vista: VistaDaMochila; pagina: number } {
  if (i.isStringSelectMenu()) return { vista: vistaValida(i.values[0]), pagina: 0 };
  const [vista, pagina] = i.customId.slice(prefixo.length + 1).split(":");
  const n = Number(pagina);
  return { vista: vistaValida(vista), pagina: Number.isFinite(n) ? n : 0 };
}

// ---------------- Consumir (comer, beber, tomar remédio) ----------------
// Botão 🍽️ Consumir da mochila → menu dos itens consumíveis → gasta 1 e aplica na fome/sede
// (src/sistemas/necessidades.ts). Tudo numa transação: dois cliques não comem duas vezes.

/** Itens da mochila que dá para consumir agora. */
const consumiveisDe = (m: Mochila) => ordenados(m).filter((x) => { const c = itemPorId(x.id); return c ? consumivel(c) : false; });

async function telaConsumir(f: Ficha, m: Mochila): Promise<Payload> {
  const a = anexos();
  const itens = consumiveisDe(m).slice(0, 25);
  return cartao("personagens", [
    tituloComIcone(await retratoDe(a, f.usuario, "🍽️"), "🍽️", "O que você vai consumir?", "Gasta 1 do item", "fita", textoDasNecessidades(necessidadesDe(f.usuario))),
    divisoria(),
    menu("mochila:consumir-item", "Escolha o que comer ou beber", itens.map((x) => ({
      valor: x.nome, rotulo: `${x.nome} (×${x.qtd})`.slice(0, 100), emoji: x.emoji, descricao: itemPorId(x.id)?.efeito.slice(0, 100),
    }))),
    linha(botao({ id: "mochila:voltar", rotulo: "Voltar", emoji: "↩️" })),
  ], { anexos: a.lista, efemera: true });
}

/** Gasta 1 do item e aplica nas necessidades. */
async function consumirItem(i: StringSelectMenuInteraction) {
  const f = FICHAS.pegar(i.user.id);
  if (!f) return void (await i.reply(efemera("info", "Você ainda não tem ficha aprovada.")));
  const agora = Date.now();
  const r = transacao(() => {
    const m = mochilaDe(i.user.id);
    const item = acharItem(m, i.values[0] ?? "");
    const c = itemPorId(item?.id);
    if (!item || !c) return { ok: false as const, erro: "Esse item não está mais na sua mochila." };
    const comeu = consumir(necessidadesDe(i.user.id, agora), c, agora);
    if (!comeu.ok) return comeu;
    const saiu = remover(m, item.nome, 1);
    if (!saiu.ok) return saiu;
    MOCHILAS.gravar(i.user.id, saiu.mochila);
    NECESSIDADES.gravar(i.user.id, comeu.depois);
    return { ok: true as const, c, mochila: saiu.mochila, antes: comeu.antes, depois: comeu.depois };
  });
  if (!r.ok) return void (await i.update(edicao(telaMochila(f, mochilaDe(i.user.id), { dono: true, recado: { tipo: "erro", frase: r.erro } }))));
  const mudou = [
    r.c.fome ? `Fome ${Math.floor(r.antes.fome)} → **${Math.floor(r.depois.fome)}**` : null,
    r.c.sede ? `Sede ${Math.floor(r.antes.sede)} → **${Math.floor(r.depois.sede)}**` : null,
    r.c.cura === "doenca" ? "**Doença curada**" : null,
  ].filter(Boolean).join(" ・ ");
  console.log(`[mochila] ${i.user.tag} consumiu ${r.c.id}`);
  await i.update(edicao(telaMochila(f, r.mochila, { dono: true, recado: { tipo: "sucesso", frase: `${r.c.emoji} ${r.c.nome}: ${mudou}` } })));
}

// ---------------- Descartar (botão na mochila, com confirmação) ----------------

const efemera = (tipo: "erro" | "info", frase: string) => cartao(tipo === "erro" ? "erro" : "aviso", [aviso(tipo, frase)], { efemera: true });

async function telaEscolherDescarte(m: Mochila): Promise<Payload> {
  const a = anexos();
  // shortcut: o menu do Discord mostra até 25 opções; com mais itens, os 25 primeiros por nome. Paginar se alguém chegar perto de 40.
  const itens = ordenados(m).slice(0, 25);
  return cartao("personagens", [
    tituloComIcone(await a.icone("🗑️"), "🗑️", "O que você quer descartar?", "O item some da mochila de vez", "brilho"),
    divisoria(),
    texto(`-# ${EMOJI_DINHEIRO} ${MOEDA} não se descartam: só passam de mão em mão.`),
    divisoria(),
    menu("mochila:descartar-item", `${EMOJI_MOCHILA} Escolha o item`, itens.map((x) => ({ valor: x.nome, rotulo: `${x.nome} (×${x.qtd})`.slice(0, 100), emoji: x.emoji }))),
    linha(botao({ id: "mochila:voltar", rotulo: "Voltar", emoji: "↩️" })),
  ], { anexos: a.lista, efemera: true });
}

async function telaConfirmarDescarte(item: Item, qtd: number): Promise<Payload> {
  const a = anexos();
  const sobra = item.qtd - qtd;
  return cartao("personagens", [
    tituloComIcone(await a.icone(item.emoji), item.emoji, `Descartar ${item.nome}?`, "Confira antes de confirmar", "brilho"),
    divisoria(),
    texto([
      `**Vai embora:** ${item.emoji} ${item.nome} × **${qtd}**`,
      `**Fica na mochila:** ${sobra ? `**${sobra}**` : "nenhum"}`,
    ].join("\n")),
    aviso("aviso", "Não tem volta: o item some da mochila."),
    divisoria(),
    linha(
      botao({ id: `mochila:descartar-ok:${qtd}:${item.nome}`, rotulo: "Descartar", emoji: "🗑️", estilo: ButtonStyle.Danger }),
      botao({ id: "mochila:voltar", rotulo: "Cancelar", emoji: "↩️" }),
    ),
  ], { anexos: a.lista, efemera: true });
}

/** Formulário de UMA quantidade (campo "qtd"). Serve no descarte, no /dar, no /trocar e no painel da equipe. */
export function formularioDeQuantidade(id: string, titulo: string, { max, padrao = 1, ajuda }: { max: number; padrao?: number; ajuda: string }): ModalBuilder {
  const qtd = new TextInputBuilder().setCustomId("qtd").setStyle(TextInputStyle.Short).setRequired(true)
    .setMinLength(1).setMaxLength(String(max).length).setValue(String(Math.min(padrao, max))).setPlaceholder(`De 1 a ${max.toLocaleString("pt-BR")}`);
  return new ModalBuilder()
    .setCustomId(id)
    .setTitle(titulo.slice(0, 45))
    .addLabelComponents(new LabelBuilder().setLabel("Quantos?").setDescription(ajuda.slice(0, 100)).setTextInputComponent(qtd));
}

/** Lê o campo "qtd" (aceita "1.500"). null se não for inteiro de 1 a `max`. */
export function quantidadeDoFormulario(i: ModalSubmitInteraction, max: number): number | null {
  const n = Number(i.fields.getTextInputValue("qtd").trim().replace(/\./g, ""));
  return qtdValida(n) && n <= max ? n : null;
}

/** Botões, menu e formulário da mochila. Devolve true se era nosso. Sempre na mochila de QUEM CLICOU. */
export async function tratarMochila(i: Interaction): Promise<boolean> {
  if ((i.isButton() || i.isStringSelectMenu()) && i.customId.startsWith("mochila:nav:")) await navegar(i);
  else if (i.isButton() && i.customId.startsWith("mochila:")) await botaoDaMochila(i);
  else if (i.isStringSelectMenu() && i.customId === "mochila:descartar-item") await itemEscolhido(i);
  else if (i.isStringSelectMenu() && i.customId === "mochila:consumir-item") await consumirItem(i);
  else if (i.isModalSubmit() && i.customId.startsWith("mochilaform:descartar:")) await quantidadeEnviada(i);
  else return false;
  return true;
}

/** Troca de categoria (menu) ou de página (◀ ▶) da mochila de um jogador. Só o dono ou a equipe. */
async function navegar(i: ButtonInteraction | StringSelectMenuInteraction) {
  const dono = i.customId.split(":")[2] ?? "";
  if (dono !== i.user.id && !(i.inCachedGuild() && ehEquipe(i.member))) {
    return void (await i.reply(efemera("info", "Essa mochila não é sua. Use /perfil para ver a sua.")));
  }
  const f = FICHAS.pegar(dono);
  if (!f) return void (await i.reply(efemera("info", "Essa ficha não existe mais.")));
  const { vista, pagina } = lerNavegacao(i, `mochila:nav:${dono}`);
  await i.update(edicao(telaMochila(f, mochilaDe(dono), { dono: dono === i.user.id, vista, pagina })));
}

async function botaoDaMochila(i: ButtonInteraction) {
  const f = FICHAS.pegar(i.user.id);
  if (!f) return void (await i.reply(efemera("info", "Você ainda não tem ficha aprovada.")));
  const m = mochilaDe(i.user.id);
  const [, acao, ...resto] = i.customId.split(":");
  if (acao === "voltar") return void (await i.update(edicao(telaMochila(f, m, { dono: true }))));
  if (acao === "consumir") {
    if (!consumiveisDe(m).length) return void (await i.update(edicao(telaMochila(f, m, { dono: true }))));
    return void (await i.update(edicao(await telaConsumir(f, m))));
  }
  if (acao === "descartar") {
    if (!m.itens.length) return void (await i.update(edicao(telaMochila(f, m, { dono: true }))));
    return void (await i.update(edicao(await telaEscolherDescarte(m))));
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
    if (!r.ok) return void (await i.update(edicao(telaMochila(f, mochilaDe(i.user.id), { dono: true, recado: { tipo: "erro", frase: r.erro } }))));
    console.log(`[mochila] ${i.user.tag} descartou ${qtd}× ${r.item.nome}`);
    await i.update(edicao(telaMochila(f, r.mochila, { dono: true, recado: { tipo: "sucesso", frase: `${r.item.emoji} ${r.item.nome} × ${qtd} descartado.` } })));
  }
}

async function itemEscolhido(i: StringSelectMenuInteraction) {
  const item = acharItem(mochilaDe(i.user.id), i.values[0] ?? "");
  if (!item) return void (await i.reply(efemera("erro", "Esse item não está mais na sua mochila.")));
  // Um só: vai direto para a confirmação; mais de um: pergunta quantos.
  if (item.qtd === 1) return void (await i.update(edicao(await telaConfirmarDescarte(item, 1))));
  await i.showModal(formularioDeQuantidade(`mochilaform:descartar:${item.nome}`, `Descartar ${item.nome}`, { max: item.qtd, padrao: item.qtd, ajuda: `Você tem ${item.qtd}.` }));
}

async function quantidadeEnviada(i: ModalSubmitInteraction) {
  const nome = i.customId.slice("mochilaform:descartar:".length);
  const item = acharItem(mochilaDe(i.user.id), nome);
  if (!item) return void (await i.reply(efemera("erro", "Esse item não está mais na sua mochila.")));
  const qtd = quantidadeDoFormulario(i, item.qtd);
  if (!qtd) return void (await i.reply(efemera("erro", `Digite um número de **1** a **${item.qtd}**.`)));
  if (i.isFromMessage()) await i.update(edicao(await telaConfirmarDescarte(item, qtd)));
  else await i.reply(await telaConfirmarDescarte(item, qtd));
}
