// Mochila do personagem (25/11/2026, pedido do dono): os itens que ele carrega e o dinheiro.
//
//   - Itens: a EQUIPE dá e tira (/admin mochila); o jogador CONSOME e DESCARTA pela ficha do item
//     (com confirmação) e passa para outro jogador com /dar e /trocar (src/sistemas/trocas.ts).
//   - DINHEIRO (Mi-Yens, M¥) NÃO é item: é um campo próprio. Regra do dono: é IMPOSSÍVEL criar ou sumir com
//     dinheiro. Nenhum caminho soma ou tira dinheiro do nada: ele só MUDA DE MÃO (`transferir`,
//     sempre numa transação do banco). Não se descarta, e nenhum item pode se chamar dinheiro.
//     Por enquanto todo mundo tem M¥ 0; a origem do dinheiro fica para o sistema de economia.
//
// IDs: mochila:nav:<dono>[...] (navegação, ver "Telas") | mochila:item:<item> | mochila:comer:<item>
//      mochila:consumir | mochila:consumir-item (menu) | mochila:descartar:<item> | mochila:descartar-ok:<qtd>:<item>
//      mochila:voltar | formulário mochilaform:descartar:<item>

import { botaoDoPerfil } from "./perfil-botao.ts";
import {
  AttachmentBuilder, ButtonStyle, LabelBuilder, type ButtonBuilder, ModalBuilder, TextInputBuilder, TextInputStyle,
  type ButtonInteraction, type Interaction, type ModalSubmitInteraction, type StringSelectMenuInteraction,
} from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import {
  aviso, barra, botao, cabecalho, cartao, COR, divisoria, edicao, imagem, linha, menu, progresso, rodape, secao, texto, tituloComIcone,
  type Filho, type Payload, type TipoAviso,
} from "../ui/container.ts";
import { anexos, type Anexos } from "../ui/icone.ts";
import { botaoDoGuia } from "../guias/atalho.ts";
import { NOME_DO_FUNDO, POR_TELA, desenharInventario, type FundoDaBolsa } from "../ui/mochila-imagem.ts";
import { desenharCapa } from "../ui/banner-estilos.ts";
import { COR_PESSOAL_PADRAO } from "../ui/banner.ts";
import { CATEGORIAS_DE_ITEM, HORAS_DO_BILHETE, RARIDADES, categoriaPorChave, consumivel, itemPorId, type ChaveCategoria, type ItemDoCatalogo, type Raridade } from "../data/itens.ts";
import { corDeDestaque, corDoMembro, corDoUsuario } from "./cor-pessoal.ts";
import { DEBUFFS, NECESSIDADES, consumir, danoDe, debuffsDe, energiaDe, higieneDe, necessidadesDe, textoDoCorpo, vidaDe, vidaMaximaDe, type Necessidades } from "./necessidades.ts";
import { desenharConsumo, type EfeitoDoConsumo } from "../ui/consumir-imagem.ts";
import { ehEquipe } from "./equipe.ts";
import { kaomoji } from "../ui/enfeites.ts";
import { racaPorChave } from "../data/racas.ts";
import { anexoDaImagem, FICHAS } from "./ficha/dados.ts";
import type { Ficha } from "./ficha/regras.ts";
import { atributoDe } from "./acessorios-dados.ts";
import { ehContaAdmin } from "./conta-admin.ts";
import { efeitoDe } from "./tracos.ts";
import { esquecerDesgaste } from "./equipamento.ts";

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

// ---------------- Espaço (pedido do dono, 25/11/2026) ----------------
// Cada UNIDADE ocupa 1 espaço (bolsa não ocupa). Espaço = 10 + 2 por ponto de Corpo + a maior bolsa.
// Encher além do espaço é bloqueado (comprar, receber no /dar e no /trocar, a equipe dar item); quem já
// passou do limite (ex.: deu a bolsa) pode continuar tirando coisas, só não pega mais.
export const ESPACO_BASE = 10;
export const ESPACO_POR_CORPO = 2;
export const extraDaBolsa = (m: Mochila) => Math.max(0, ...m.itens.map((x) => itemPorId(x.id)?.espaco ?? 0));
/** Bolsa e veículo não ocupam espaço (veículo fica no patrimônio). */
export const ocupado = (m: Mochila) => m.itens.reduce((s, x) => { const c = itemPorId(x.id); return s + (c?.espaco || c?.veiculo ? 0 : x.qtd); }, 0);
export const capacidade = (u: string, m: Mochila = mochilaDe(u)) =>
  ESPACO_BASE + ESPACO_POR_CORPO * (FICHAS.pegar(u) ? atributoDe(u, "corpo") : 0) + extraDaBolsa(m) + Math.max(-ESPACO_BASE, efeitoDe(u).mochila ?? 0); // + os Dotes (tracos.ts)
/** Erro se a mochila nova passar do espaço E tiver ficado mais cheia que antes. */
export function semEspaco(u: string, antes: Mochila, depois: Mochila): string | null {
  if (ehContaAdmin(u)) return null; // conta de admin: mochila sem limite
  const usado = ocupado(depois);
  const cap = capacidade(u, depois);
  return usado > cap && usado > ocupado(antes) ? `A mochila de ${FICHAS.pegar(u)?.nome ?? "alguém"} não tem espaço: ficaria ${usado}/${cap}. 👜 Uma bolsa aumenta o espaço.` : null;
}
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

/** Passa VÁRIAS coisas de uma vez: tudo ou nada (o presente com vários itens, um lado da mesa de troca). */
export function transferirVarias(de: Mochila, para: Mochila, coisas: readonly Coisa[]): Passagem {
  let atual: Passagem = { ok: true, de, para };
  for (const c of coisas) {
    atual = transferir(atual.de, atual.para, c);
    if (!atual.ok) return atual;
  }
  return atual;
}

/** Mesa de troca: `a` entrega `daA` e `b` entrega `daB`, tudo ou nada. Listas vazias valem (presente de um lado só). */
export function trocarVarias(a: Mochila, b: Mochila, daA: readonly Coisa[], daB: readonly Coisa[]): { ok: true; a: Mochila; b: Mochila } | { ok: false; erro: string } {
  const ida = transferirVarias(a, b, daA);
  if (!ida.ok) return ida;
  const volta = transferirVarias(ida.para, ida.de, daB);
  if (!volta.ok) return volta;
  return { ok: true, a: volta.para, b: volta.de };
}

// Valores por extenso na revisão da troca: um zero a menos salta aos olhos ("M¥ 10.000 (dez mil)").
// O RuneScape fez o mesmo depois de golpes com zeros perdidos na tela de confirmação.
const UNIDADES = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZENAS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const CENTENAS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

function ate999(n: number): string {
  if (n === 100) return "cem";
  const c = Math.floor(n / 100);
  const resto = n % 100;
  const d = resto < 20 ? UNIDADES[resto]! : [DEZENAS[Math.floor(resto / 10)], UNIDADES[resto % 10]].filter(Boolean).join(" e ");
  return [CENTENAS[c], d].filter(Boolean).join(" e ");
}

/** Número inteiro por extenso, em português (até centenas de bilhões). */
export function porExtenso(n: number): string {
  if (!Number.isInteger(n) || n < 0) return String(n);
  if (n === 0) return "zero";
  const grupos: [number, string, string][] = [[1e9, "bilhão", "bilhões"], [1e6, "milhão", "milhões"], [1e3, "mil", "mil"], [1, "", ""]];
  const partes: { texto: string; valor: number }[] = [];
  let resto = n;
  for (const [base, um, varios] of grupos) {
    const q = Math.floor(resto / base);
    resto %= base;
    if (!q) continue;
    const nome = base === 1 ? "" : q === 1 ? um : varios;
    const numero = base === 1e3 && q === 1 ? "" : ate999(q); // "mil", não "um mil"
    partes.push({ texto: [numero, nome].filter(Boolean).join(" "), valor: q });
  }
  // O último grupo entra com "e" quando é menor que 100 ou centena redonda ("mil e quinhentos", "dois mil e dez").
  return partes.map((p, i) => {
    if (i === 0) return p.texto;
    const ultimo = i === partes.length - 1;
    return `${ultimo && (p.valor < 100 || p.valor % 100 === 0) ? " e " : ", "}${p.texto}`;
  }).join("");
}

export const ienesPorExtenso = (n: number) => `${ienes(n)} (${porExtenso(n)})`;

/**
 * A mochila de alguém. Item do catálogo sai com o nome e o emoji ATUAIS do catálogo (o item guarda os de
 * quando foi dado: se o catálogo mudar, a mochila acompanha).
 */
export const mochilaDe = (usuario: string): Mochila => {
  const m = MOCHILAS.pegar(usuario) ?? { itens: [] };
  return { ...m, itens: m.itens.map((x) => { const c = itemPorId(x.id); return c ? { ...x, nome: c.nome, emoji: c.emoji } : x; }) };
};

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

// ---------------- Banner da mochila (na cor do cargo de cor) ----------------
// Estilo scrapbook (o dos sistemas pessoais): papel claro e a cor de destaque na polaroid, no
// coração e na fita. A cor de destaque é a do cargo de cor do dono (pedido do dono, 25/11/2026);
// cor neutra (branco, cinza, preto) fica no rosa padrão. Desenhado sob demanda e guardado em memória.

const CAPAS = new Map<string, Buffer>();
const ARQUIVO_CAPA = "capa-mochila.webp";

export async function capaDaMochila(f: Ficha, cor: number): Promise<{ url: string; arquivo: AttachmentBuilder } | null> {
  const destaque = corDeDestaque(cor);
  const chave = `${f.nome}|${destaque}`;
  try {
    let png = CAPAS.get(chave);
    if (!png) {
      png = await desenharCapa({
        estilo: "scrapbook", rotulo: "Mochila", jp: "かばん", titulo: f.nome, cor: destaque, emoji: EMOJI_MOCHILA,
        resumo: "Comidinhas, bebidas, celular, presentes e Mi-Yens.",
      });
      if (CAPAS.size >= 300) CAPAS.clear();
      CAPAS.set(chave, png);
    }
    return { url: `attachment://${ARQUIVO_CAPA}`, arquivo: new AttachmentBuilder(png, { name: ARQUIVO_CAPA }) };
  } catch {
    return null; // sem capa a tela continua inteira
  }
}

// ---------------- Telas ----------------
// Molde: o inventário do One Piece (visão geral + categorias + ficha do item), refeito:
//   🏠 Visão geral   banner, retrato, Mi-Yens, espaço e os bolsos com a contagem (celulares no 🔮 Especiais).
//   🗂️ Bolsos        uma categoria por vez (ou Todos) em IMAGEM, como inventário de jogo (pedido do dono, 26/11/2026):
//                    abas em cima, grade de 5 × 4 quadradinhos (arte, quantidade, nome, borda da raridade) e o FUNDO
//                    da bolsa que o personagem carrega (src/ui/mochila-imagem.ts). As abas são botões embaixo.
//   🔎 Item          ícone grande, raridade, o que faz em números, Consumir, Descartar e Voltar.
// Tudo na cor do cargo de cor do DONO da mochila (src/sistemas/cor-pessoal.ts).
// Navegação por `nav` (prefixo dos IDs): o jogador usa `mochila:nav:<dono>`, o painel da equipe o dele.
//   abas `<nav>:<vista>:0:a` | botões `<nav>:<vista>:<página>` | menu `<nav>:ver:<vista>:<página>` (valor = item)
//   (o menu `<nav>` com valor = vista, das telas antigas, continua aceito)

export type VistaDaMochila = ChaveCategoria | "geral" | "todas" | "outros";
export const POR_PAGINA = POR_TELA;
export const VISTAS: readonly string[] = ["geral", "todas", "outros", ...CATEGORIAS_DE_ITEM.map((c) => c.chave)];
/**
 * Os BOLSOS (abas) da mochila: as categorias do catálogo, menos as que moram dentro de outra (pedido do dono, 01/12/2026: "não
 * precisa de uma aba na mochila só para celulares": eles ficam em 🔮 Especiais). A categoria do item no catálogo não muda.
 */
const BOLSO_DE: Partial<Record<string, ChaveCategoria>> = { celulares: "especiais" };
const BOLSOS = CATEGORIAS_DE_ITEM.filter((c) => !BOLSO_DE[c.chave]);
const bolsoDo = (x: Item) => { const c = categoriaDoItem(x); return BOLSO_DE[c] ?? c; };
export const vistaValida = (v: string | undefined): VistaDaMochila =>
  (v && BOLSO_DE[v] ? BOLSO_DE[v] : v && VISTAS.includes(v) ? v : "geral") as VistaDaMochila;

/** Veículo fica guardado na mochila mas é PATRIMÔNIO (src/sistemas/patrimonio.ts): não aparece nas telas dela. */
const ehVeiculo = (x: Item) => !!itemPorId(x.id)?.veiculo;
const ordenados = (m: Mochila) => m.itens.filter((x) => !ehVeiculo(x)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
const daVista = (m: Mochila, v: VistaDaMochila) => ordenados(m).filter((x) => v === "geral" || v === "todas" || bolsoDo(x) === v);
const unidades = (lista: readonly Item[]) => lista.reduce((s, x) => s + x.qtd, 0);
const num = (n: number) => n.toLocaleString("pt-BR");
const vezes = (n: number) => (n > 1 ? ` ×${num(n)}` : "");
const itens = (n: number) => `${num(n)} ${n === 1 ? "item" : "itens"}`;
/** Itens da mochila que dá para consumir agora. */
export const consumiveisDe = (m: Mochila) => ordenados(m).filter((x) => { const c = itemPorId(x.id); return c ? consumivel(c) : false; });

export interface OpcoesDaMochila {
  /** Quem está vendo é o dono (aparecem Consumir e Descartar). */
  dono?: boolean;
  recado?: Recado;
  /** Componentes a mais no fim (o painel da equipe põe os botões dele). */
  extras?: Filho[];
  vista?: VistaDaMochila;
  /** Página, começando em 0 (fora do intervalo cai na última). */
  pagina?: number;
  /** Prefixo dos IDs de navegação (padrão: `mochila:nav:<dono da ficha>`). */
  nav?: string;
  /** Cor do cargo de cor do DONO da mochila (corDoUsuario): barra do container e banner. */
  cor?: number;
  /** A imagem do que acabou de consumir (antes → depois das barras): entra no lugar do recado. */
  consumo?: ImagemDoConsumo;
}

/** Nome da vista para o título e o menu. */
function vistaEmTexto(v: VistaDaMochila): { emoji: string; nome: string; resumo: string } {
  const cat = categoriaPorChave(v);
  if (cat) return { emoji: cat.emoji, nome: cat.nome, resumo: cat.resumo };
  if (v === "outros") return { emoji: EMOJI_PADRAO, nome: "Outros", resumo: "Itens de antes do catálogo." };
  if (v === "todas") return { emoji: EMOJI_MOCHILA, nome: "Todos os itens", resumo: "Tudo o que está na mochila, em ordem de nome." };
  return { emoji: "🏠", nome: "Visão geral", resumo: "Os bolsos da mochila." };
}

/** Item na lista, em duas linhas: o que é (ícone, nome, quantos) e, menor, a raridade e o efeito. */
export function linhaDoItem(x: Item): string {
  const c = itemPorId(x.id);
  const topo = `${x.emoji} **${x.nome}**${vezes(x.qtd)}`;
  if (!c) return `${topo}\n-# ${EMOJI_PADRAO} item antigo, de antes do catálogo`;
  return `${topo}\n-# ${RARIDADES[c.raridade].marca} ${RARIDADES[c.raridade].nome} ・ ${c.efeito}`;
}

/** As ABAS da mochila, em botões (a selecionada em destaque): Geral, Todos, cada categoria e Outros, se houver. */
function abas(m: Mochila, nav: string, atual: VistaDaMochila): Filho[] {
  const temOutros = m.itens.some((x) => categoriaDoItem(x) === "outros");
  const aba = (v: VistaDaMochila, rotulo: string, emoji: string) =>
    botao({ id: `${nav}:${v}:0:a`, rotulo, emoji, estilo: v === atual ? ButtonStyle.Primary : ButtonStyle.Secondary });
  const todas = [
    aba("geral", "Geral", "🏠"), aba("todas", "Todos", EMOJI_MOCHILA),
    ...BOLSOS.map((c) => aba(c.chave, c.nome, c.emoji)),
    ...(temOutros ? [aba("outros", "Outros", EMOJI_PADRAO)] : []),
  ];
  return [linha(...todas.slice(0, 5)), linha(...todas.slice(5))];
}

/** A maior bolsa que o personagem carrega (a única que conta no espaço) vira o fundo do inventário. */
export function fundoDaMochila(m: Mochila): FundoDaBolsa {
  let melhor: { id: string; espaco: number } | null = null;
  for (const x of m.itens) {
    const c = itemPorId(x.id);
    if (c?.espaco && (!melhor || c.espaco > melhor.espaco)) melhor = { id: c.id, espaco: c.espaco };
  }
  return melhor && melhor.id in NOME_DO_FUNDO ? (melhor.id as FundoDaBolsa) : "bolsos";
}

const ARQUIVO_INVENTARIO = "inventario.webp";

/** A imagem do inventário (abas + grade) de uma vista e página. */
async function imagemDoInventario(f: Ficha, m: Mochila, vista: VistaDaMochila, daPagina: readonly Item[], p: number, paginas: number, cor: number) {
  const temOutros = m.itens.some((x) => categoriaDoItem(x) === "outros");
  const v = vistaEmTexto(vista);
  const fundo = fundoDaMochila(m);
  const png = await desenharInventario(cor, {
    titulo: `${NOME_DO_FUNDO[fundo]} de ${f.nome}`, fundo, dinheiro: ienes(dinheiroDe(m)),
    espaco: { usado: ocupado(m), total: capacidade(f.usuario, m) },
    abas: [
      { emoji: EMOJI_MOCHILA, nome: "Todos", qtd: unidades(daVista(m, "todas")), selecionada: vista === "todas" },
      ...BOLSOS.map((c) => ({ emoji: c.emoji, nome: c.nome, qtd: unidades(daVista(m, c.chave)), selecionada: vista === c.chave })),
      ...(temOutros ? [{ emoji: EMOJI_PADRAO, nome: "Outros", qtd: unidades(daVista(m, "outros")), selecionada: vista === "outros" }] : []),
    ],
    itens: daPagina.map((x) => ({ emoji: x.emoji, nome: x.nome, qtd: x.qtd, raridade: itemPorId(x.id)?.raridade ?? "antigo" })),
    pagina: p, paginas, dica: v.resumo,
    vazio: vista === "todas" ? "A mochila está vazia" : `Nenhum item de ${v.nome} por enquanto`,
  });
  return { url: `attachment://${ARQUIVO_INVENTARIO}`, arquivo: new AttachmentBuilder(png, { name: ARQUIVO_INVENTARIO }) };
}

/** Bolsos em pares, para caber no celular: `🥢 Comida **3** ・ 🫗 Bebidas **1**`. */
function bolsos(m: Mochila): string {
  const partes = BOLSOS.map((c) => `${c.emoji} ${c.nome} **${num(unidades(daVista(m, c.chave)))}**`);
  const outros = unidades(daVista(m, "outros"));
  if (outros) partes.push(`${EMOJI_PADRAO} Outros **${num(outros)}**`);
  const linhas: string[] = [];
  for (let i = 0; i < partes.length; i += 2) linhas.push(partes.slice(i, i + 2).join(" ・ "));
  return linhas.join("\n");
}

/** Tela da mochila (efêmera): a visão geral ou um bolso. */
export async function telaMochila(
  f: Ficha, m: Mochila,
  { dono = false, recado, extras = [], vista = "geral", pagina = 0, nav = `mochila:nav:${f.usuario}`, cor = COR_PESSOAL_PADRAO, consumo }: OpcoesDaMochila = {},
): Promise<Payload> {
  const a = anexos();
  const capa = a.incluir(await capaDaMochila(f, cor));
  const todos = ordenados(m);
  const v = vistaEmTexto(vista);
  const topo: Filho[] = [capa ? imagem(capa, `Mochila de ${f.nome}`) : null];
  const doJogador = nav === `mochila:nav:${f.usuario}`;
  const fim = (...botoes: ButtonBuilder[]): Filho[] => [
    divisoria(),
    botoes.length || doJogador ? linha(...botoes, ...(doJogador ? [botaoDoPerfil(f.usuario)] : [])) : null,
    ...abas(m, nav, vista),
    rodape(`Jogado por <@${f.usuario}> ・ para passar itens: /dar e /trocar`, "fofo", `mochila-${f.usuario}`),
    ...extras,
  ];

  if (vista === "geral") {
    const resumo = todos.length ? `${itens(unidades(todos))} ・ ${num(todos.length)} ${todos.length === 1 ? "tipo" : "tipos"}` : "mochila vazia";
    const comer = dono && consumiveisDe(m).length > 0
      ? [botao({ id: "mochila:consumir", rotulo: "Comer ou beber", emoji: "🍽️", estilo: ButtonStyle.Success })] : [];
    return cartao(cor, [
      ...topo,
      tituloComIcone(await retratoDe(a, f.usuario, EMOJI_MOCHILA), v.emoji, v.nome, resumo, "fita",
        `${EMOJI_DINHEIRO} **${MOEDA}:** ${ienes(dinheiroDe(m))}\n${EMOJI_MOCHILA} **Espaço:** ${progresso(ocupado(m), capacidade(f.usuario, m))}${extraDaBolsa(m) ? ` ・ 👜 +${extraDaBolsa(m)}` : ""}`),
      recado ? aviso(recado.tipo, recado.frase) : null,
      // Acabou de consumir: a imagem mostra as barras antes → depois. As barras do corpo NÃO repetem aqui: estão no /perfil
      // (pedido do dono, 01/12/2026: uma versão só).
      consumo ? imagem(a.incluir(consumo)!, consumo.alt) : null,
      divisoria(),
      texto([
        `${cabecalho("🗂️", "Bolsos")}\n${bolsos(m)}`,
        todos.length ? null : `-# Nada aqui ainda ${kaomoji("timido", f.usuario)} Itens chegam por eventos e cenas, ou de outros jogadores.`,
      ].filter(Boolean).join("\n\n")),
      // "❓ Como funciona" só na mochila do próprio jogador (o painel da equipe usa outro `nav`); o Voltar do guia reabre esta tela.
      ...fim(...comer, ...(dono && nav === `mochila:nav:${f.usuario}` ? [botaoDoGuia("mochila", `${nav}:geral:0`)] : [])),
    ], { anexos: a.lista, efemera: true, modulo: "mochila" });
  }

  const lista = daVista(m, vista);
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const p = Math.min(Math.max(0, pagina), paginas - 1);
  const daPagina = lista.slice(p * POR_PAGINA, (p + 1) * POR_PAGINA);
  // A imagem mostra tudo (abas, itens, quantidades, espaço, Mi-Yens): o texto não repete.
  const inv = a.incluir(await imagemDoInventario(f, m, vista, daPagina, p, paginas, cor));
  const descricao = daPagina.length
    ? `${v.nome}: ${daPagina.map((x) => `${x.nome} ×${num(x.qtd)}`).join(", ")}`.slice(0, 1000)
    : `${v.nome}: vazio`;
  return cartao(cor, [
    inv ? imagem(inv, descricao) : null,
    recado ? aviso(recado.tipo, recado.frase) : null,
    daPagina.length ? menu(`${nav}:ver:${vista}:${p}`, "🔎 Ver um item", daPagina.map((x) => {
      const c = itemPorId(x.id);
      return {
        valor: x.nome, rotulo: x.nome, emoji: x.emoji,
        descricao: [x.qtd > 1 ? `×${num(x.qtd)}` : null, c ? RARIDADES[c.raridade].nome : "item antigo", c?.efeito].filter(Boolean).join(" ・ ").slice(0, 100),
      };
    })) : null,
    paginas > 1 ? linha(
      botao({ id: `${nav}:${vista}:${p - 1}`, rotulo: "Anterior", emoji: "◀️", desativado: p === 0 }),
      botao({ id: `${nav}:${vista}:x`, rotulo: `${p + 1}/${paginas}`, desativado: true }),
      botao({ id: `${nav}:${vista}:${p + 1}`, rotulo: "Próxima", emoji: "▶️", desativado: p >= paginas - 1 }),
    ) : null,
    ...fim(),
  ], { anexos: a.lista, efemera: true, modulo: "mochila" });
}

const sinal = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

/** O que o item faz, em números (os campos de mecânica do catálogo). */
function numerosDoItem(c: ItemDoCatalogo): string[] {
  const medidor = (emoji: string, nome: string, n: number) => `${emoji} **${nome}** ${sinal(n)}${n > 0 ? ` ${barra(n / 100)}` : ""}`;
  return [
    c.fome !== undefined ? medidor("🍙", "Fome", c.fome) : null,
    c.sede !== undefined ? medidor("💧", "Sede", c.sede) : null,
    c.vida !== undefined ? `❤️ **Vida** +${c.vida}` : null,
    c.higiene !== undefined ? medidor("🧼", "Higiene", c.higiene) : null,
    c.cura === "doenca" ? "💊 **Cura:** Doença" : null,
    c.semCansacoHoras ? `☕ **Sem Cansaço:** ${c.semCansacoHoras} h` : null,
    c.buff?.tipo === "xp" ? `✨ **XP de RP** +${c.buff.valor}% por ${c.buff.horas} h` : null,
    c.buff?.tipo === "minigame" ? `🎯 **Minigames** +${c.buff.valor} s por rodada, por ${c.buff.horas} h` : null,
    c.tier ? `📶 **Tier** ${progresso(c.tier, 4)}` : null,
    c.afinidade ? `💗 **Afinidade** +${c.afinidade} (dando pelo /dar)` : null,
    c.sorteia ? "🎲 **Abrir:** sorteia um item" : null,
  ].filter((x): x is string => !!x);
}

/** Ficha de UM item: ícone grande, raridade, o que faz e as ações. */
export async function telaItem(
  f: Ficha, m: Mochila, nome: string,
  { dono = false, recado, extras = [], vista = "todas", pagina = 0, nav = `mochila:nav:${f.usuario}`, cor = COR_PESSOAL_PADRAO, consumo }: OpcoesDaMochila = {},
): Promise<Payload> {
  const x = acharItem(m, nome);
  if (!x) return telaMochila(f, m, { dono, recado: recado ?? { tipo: "erro", frase: "Esse item não está mais na mochila." }, vista, pagina, nav, cor, extras, ...(consumo ? { consumo } : {}) });
  const a = anexos();
  const c = itemPorId(x.id);
  const cat = c ? categoriaPorChave(c.categoria) : null;
  const sub = [cat ? `${cat.emoji} ${cat.nome}` : `${EMOJI_PADRAO} Outros`, c ? `${RARIDADES[c.raridade].marca} ${RARIDADES[c.raridade].nome}` : null].filter(Boolean).join(" ・ ");
  const podeConsumir = dono && !!c && consumivel(c);
  return cartao(cor, [
    tituloComIcone(await a.icone(x.emoji), x.emoji, x.nome, sub, "brilho", `**Na mochila:** ${num(x.qtd)}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    consumo ? imagem(a.incluir(consumo)!, consumo.alt) : null,
    divisoria(),
    c
      ? secao("✨", "O que faz", [c.efeito, ...numerosDoItem(c)].join("\n"))
      : secao("📦", "Item antigo", "Veio de antes do catálogo: não tem efeito."),
    rodape(
      podeConsumir ? "Consumir gasta 1 e já vale nas suas barras"
        : c ? "Efeito de sistema que ainda não chegou liga quando ele chegar" : "A equipe pode trocá-lo por um item do catálogo",
      "fofo", x.nome,
    ),
    divisoria(),
    linha(
      ...(podeConsumir ? [botao({ id: `mochila:comer:${x.nome}`, rotulo: "Consumir", emoji: "🍽️", estilo: ButtonStyle.Success })] : []),
      ...(dono && c?.acessorio ? [botao({ id: `aces:equipar:${x.nome}`, rotulo: "Equipar", emoji: "🎀", estilo: ButtonStyle.Success })] : []),
      ...(dono && c?.impulso ? [botao({ id: `mochila:ativar:${x.nome}`, rotulo: `Ativar (${HORAS_DO_BILHETE} h)`, emoji: "⏫", estilo: ButtonStyle.Success })] : []),
      ...(dono ? [botao({ id: `mochila:descartar:${x.nome}`, rotulo: "Descartar", emoji: "🗑️", estilo: ButtonStyle.Danger })] : []),
      botao({ id: `${nav}:${vista}:${pagina}`, rotulo: "Voltar", emoji: "↩️" }),
    ),
    ...extras,
  ], { anexos: a.lista, efemera: true, modulo: "mochila" });
}

export type Navegacao = { vista: VistaDaMochila; pagina: number; item?: string };

/**
 * Lê um clique de navegação: menu `<nav>` (valor = vista), botão `<nav>:<vista>:<página>` ou
 * menu `<nav>:ver:<vista>:<página>` (valor = item: abre a ficha do item).
 */
export function lerNavegacao(i: ButtonInteraction | StringSelectMenuInteraction, prefixo: string): Navegacao {
  const [primeiro, ...resto] = i.customId.slice(prefixo.length + 1).split(":");
  const ver = primeiro === "ver";
  const [vista, pagina] = ver ? resto : [primeiro, resto[0]];
  const n = Number(pagina);
  const base = { vista: vistaValida(vista), pagina: Number.isFinite(n) ? n : 0 };
  if (i.isStringSelectMenu()) return ver ? { ...base, item: i.values[0] ?? "" } : { vista: vistaValida(i.values[0]), pagina: 0 };
  return base;
}

const efemera = (tipo: "erro" | "info", frase: string) => cartao(tipo === "erro" ? "erro" : "aviso", [aviso(tipo, frase)], { efemera: true, modulo: "mochila" });

// ---------------- Consumir (comer, beber, se limpar, fazer curativo, tomar remédio) ----------------
// Pela ficha do item (🍽️ Consumir) ou pelo botão da visão geral (menu dos consumíveis). Gasta 1 e
// aplica na fome/sede (src/sistemas/necessidades.ts). Tudo numa transação: dois cliques não comem duas vezes.

async function telaConsumir(f: Ficha, m: Mochila, cor: number): Promise<Payload> {
  const a = anexos();
  const lista = consumiveisDe(m).slice(0, 25);
  return cartao(cor, [
    tituloComIcone(await retratoDe(a, f.usuario, "🍽️"), "🍽️", "O que você vai consumir?", "Gasta 1 do item", "fita", textoDoCorpo(f.usuario)),
    divisoria(),
    menu("mochila:consumir-item", "Escolha o que consumir", lista.map((x) => ({
      valor: x.nome, rotulo: `${x.nome} (×${x.qtd})`.slice(0, 100), emoji: x.emoji, descricao: itemPorId(x.id)?.efeito.slice(0, 100),
    }))),
    linha(botao({ id: "mochila:voltar", rotulo: "Voltar", emoji: "↩️" })),
  ], { anexos: a.lista, efemera: true, modulo: "mochila" });
}

export type Consumido =
  | { ok: true; c: ItemDoCatalogo; mochila: Mochila; sobrou: number; frase: string; antes: Necessidades; depois: Necessidades }
  | { ok: false; erro: string };

/** Gasta 1 do item `nome` da mochila de `usuario` e aplica nas necessidades. */
export function consumirUm(usuario: string, nome: string): Consumido {
  const agora = Date.now();
  const r = transacao(() => {
    const m = mochilaDe(usuario);
    const item = acharItem(m, nome);
    const c = itemPorId(item?.id);
    if (!item || !c) return { ok: false as const, erro: "Esse item não está mais na sua mochila." };
    const comeu = consumir(necessidadesDe(usuario, agora), c, agora);
    if (!comeu.ok) return comeu;
    const saiu = remover(m, item.nome, 1);
    if (!saiu.ok) return saiu;
    MOCHILAS.gravar(usuario, saiu.mochila);
    NECESSIDADES.gravar(usuario, comeu.depois);
    return { ok: true as const, c, mochila: saiu.mochila, sobrou: saiu.item.qtd, antes: comeu.antes, depois: comeu.depois, derrubou: "derrubou" in comeu && !!comeu.derrubou };
  });
  if (!r.ok) return r;
  // Desastrado (Dote): a unidade caiu e não fez efeito.
  if (r.derrubou) return { ok: true, c: r.c, mochila: r.mochila, sobrou: r.sobrou, frase: `${r.c.emoji} Ops! ${r.c.nome} escorregou da mão e caiu: não fez efeito (Desastrado).`, antes: r.antes, depois: r.depois };
  const mudou = [
    r.c.fome ? `Fome ${Math.floor(r.antes.fome)} → **${Math.floor(r.depois.fome)}**` : null,
    r.c.sede ? `Sede ${Math.floor(r.antes.sede)} → **${Math.floor(r.depois.sede)}**` : null,
    r.c.higiene ? `Higiene ${Math.floor(higieneDe(r.antes))} → **${Math.floor(higieneDe(r.depois))}**` : null,
    r.c.vida ? `Vida **+${Math.floor(danoDe(r.antes) - danoDe(r.depois))}**` : null,
    r.c.cura === "doenca" ? "**Doença curada**" : null,
  ].filter(Boolean).join(" ・ ");
  return { ok: true, c: r.c, mochila: r.mochila, sobrou: r.sobrou, frase: `${r.c.emoji} ${r.c.nome}: ${mudou}`, antes: r.antes, depois: r.depois };
}

// A imagem do consumo (pedido do dono, 27/11/2026): as barras antes → depois com o item no meio e os efeitos embaixo
// (src/ui/consumir-imagem.ts). Os números são os do próprio consumo (antes e depois da transação).

export interface ImagemDoConsumo { url: string; arquivo: AttachmentBuilder; alt: string }
const ARQUIVO_CONSUMO = "consumo.webp";
const horaDe = (ms: number) => new Date(ms).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
const horas = (h: number) => `${h.toLocaleString("pt-BR")} h`;

/** Os efeitos do consumo: o buff que pegou (ou o mais forte que já valia), Sem Cansaço, Doença curada e os debuffs que saíram ou ficaram. */
export function efeitosDoConsumo(c: ItemDoCatalogo, antes: Necessidades, depois: Necessidades, vidaMax: number): EfeitoDoConsumo[] {
  const bons: EfeitoDoConsumo[] = [];
  if (c.buff) {
    const campo = c.buff.tipo === "xp" ? "buffXp" : "buffMinigame";
    const b = depois[campo];
    const pegou = !!b && (b.ate !== antes[campo]?.ate || b.valor !== antes[campo]?.valor);
    const nome = (v: number) => (c.buff!.tipo === "xp" ? `+${v}% de XP de RP` : `+${v} s nos minigames`);
    const emoji = c.buff.tipo === "xp" ? "✨" : "🎯";
    if (pegou) bons.push({ emoji, titulo: nome(b!.valor), sub: `por ${horas(c.buff.horas)}, até ${horaDe(b!.ate)}`, bom: true });
    else if (b) bons.push({ emoji, titulo: `Já vale ${nome(b.valor)}`, sub: `o mais forte fica, até ${horaDe(b.ate)}`, bom: false });
  }
  if (c.semCansacoHoras && depois.semCansacoAte) bons.push({ emoji: "😌", titulo: "Sem Cansaço", sub: `por ${horas(c.semCansacoHoras)}, até ${horaDe(depois.semCansacoAte)}`, bom: true });
  const eram = debuffsDe(antes, vidaMax);
  const ficam = debuffsDe(depois, vidaMax);
  for (const d of eram.filter((d) => !ficam.includes(d))) {
    bons.push(d === "doenca"
      ? { emoji: "💊", titulo: "Doença curada", sub: "a atividade não tira mais vida", bom: true }
      : { emoji: DEBUFFS[d].emoji, titulo: `Saiu: ${DEBUFFS[d].nome}`, sub: "", bom: true });
  }
  const ruins = ficam.map((d): EfeitoDoConsumo => ({ emoji: DEBUFFS[d].emoji, titulo: `Ainda: ${DEBUFFS[d].nome}`, sub: DEBUFFS[d].efeito, bom: false }));
  return [...bons, ...ruins];
}

/** Desenha o consumo; se a imagem falhar, volta o recado em texto (a tela continua inteira). */
export async function resultadoDoConsumo(usuario: string, r: Extract<Consumido, { ok: true }>, cor: number): Promise<{ consumo: ImagemDoConsumo } | { recado: Recado }> {
  try {
    const vidaMax = vidaMaximaDe(usuario);
    const verbo = r.c.categoria === "comida" ? "comeu" : r.c.categoria === "bebidas" ? "bebeu" : "usou";
    const raridade = RARIDADES[r.c.raridade];
    const png = await desenharConsumo(cor, {
      item: { emoji: r.c.emoji, nome: r.c.nome, raridade: r.c.raridade },
      titulo: `Você ${verbo} ${r.c.nome}`,
      sub: r.sobrou ? `${r.sobrou === 1 ? "Sobrou" : "Sobraram"} ${num(r.sobrou)} na mochila` : "Era o último da mochila",
      chips: [{ emoji: raridade.marca, texto: raridade.nome }],
      barras: [
        { chave: "vida", emoji: "❤️", nome: "Vida", antes: vidaDe(r.antes, vidaMax), depois: vidaDe(r.depois, vidaMax), max: vidaMax },
        { chave: "fome", emoji: "🍙", nome: "Fome", antes: r.antes.fome, depois: r.depois.fome, max: 100 },
        { chave: "sede", emoji: "💧", nome: "Sede", antes: r.antes.sede, depois: r.depois.sede, max: 100 },
        { chave: "energia", emoji: "⚡", nome: "Energia", antes: energiaDe(r.antes), depois: energiaDe(r.depois), max: 100 },
        { chave: "higiene", emoji: "🧼", nome: "Higiene", antes: higieneDe(r.antes), depois: higieneDe(r.depois), max: 100 },
      ],
      efeitos: efeitosDoConsumo(r.c, r.antes, r.depois, vidaMax),
    });
    return { consumo: { url: `attachment://${ARQUIVO_CONSUMO}`, arquivo: new AttachmentBuilder(png, { name: ARQUIVO_CONSUMO }), alt: r.frase.slice(0, 1000) } };
  } catch (err) {
    console.error("[mochila] imagem do consumo:", err);
    return { recado: { tipo: "sucesso", frase: r.frase } };
  }
}

// ---------------- Descartar (na ficha do item, com confirmação) ----------------

async function telaConfirmarDescarte(item: Item, qtd: number, cor: number): Promise<Payload> {
  const a = anexos();
  const sobra = item.qtd - qtd;
  return cartao(cor, [
    tituloComIcone(await a.icone(item.emoji), item.emoji, `Descartar ${item.nome}?`, "Confira antes de confirmar", "brilho"),
    divisoria(),
    texto([
      `**Vai embora:** ${item.emoji} ${item.nome} × **${num(qtd)}**`,
      `**Fica na mochila:** ${sobra ? `**${num(sobra)}**` : "nenhum"}`,
    ].join("\n")),
    aviso("aviso", "Não tem volta: o item some da mochila."),
    divisoria(),
    linha(
      botao({ id: `mochila:descartar-ok:${qtd}:${item.nome}`, rotulo: "Descartar", emoji: "🗑️", estilo: ButtonStyle.Danger }),
      botao({ id: `mochila:item:${item.nome}`, rotulo: "Cancelar", emoji: "↩️" }),
    ),
  ], { anexos: a.lista, efemera: true, modulo: "mochila" });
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

// ---------------- Cliques ----------------

/** Botões, menus e formulário da mochila. Devolve true se era nosso. */
export async function tratarMochila(i: Interaction): Promise<boolean> {
  if ((i.isButton() || i.isStringSelectMenu()) && i.customId.startsWith("mochila:nav:")) await navegar(i);
  else if (i.isButton() && i.customId.startsWith("mochila:")) await botaoDaMochila(i);
  else if (i.isStringSelectMenu() && i.customId === "mochila:consumir-item") await consumirPeloMenu(i);
  else if (i.isModalSubmit() && i.customId.startsWith("mochilaform:descartar:")) await quantidadeEnviada(i);
  else return false;
  return true;
}

/** Cor de quem clicou (a mochila é sempre a dele nos botões do dono). */
const corDeQuemClicou = (i: ButtonInteraction | StringSelectMenuInteraction | ModalSubmitInteraction) =>
  i.inCachedGuild() ? Promise.resolve(corDoMembro(i.member)) : corDoUsuario(i.guild, i.user.id);

/** Troca de vista, de página ou abre um item da mochila de um jogador. Só o dono ou a equipe. */
async function navegar(i: ButtonInteraction | StringSelectMenuInteraction) {
  const dono = i.customId.split(":")[2] ?? "";
  if (dono !== i.user.id && !(i.inCachedGuild() && ehEquipe(i.member))) {
    return void (await i.reply(efemera("info", "Essa mochila não é sua. Use /perfil para ver a sua.")));
  }
  const f = FICHAS.pegar(dono);
  if (!f) return void (await i.reply(efemera("info", "Essa ficha não existe mais.")));
  await i.deferUpdate(); // o banner pode levar um instante na primeira vez: confirma o clique antes (3 s)
  const { vista, pagina, item } = lerNavegacao(i, `mochila:nav:${dono}`);
  const cor = dono === i.user.id ? await corDeQuemClicou(i) : await corDoUsuario(i.guild, dono);
  const m = mochilaDe(dono);
  const opcoes = { dono: dono === i.user.id, vista, pagina, cor };
  await i.editReply(edicao(item !== undefined ? await telaItem(f, m, item, opcoes) : await telaMochila(f, m, opcoes)));
}

/** Botões do dono (sempre na mochila de QUEM CLICOU). */
async function botaoDaMochila(i: ButtonInteraction) {
  const f = FICHAS.pegar(i.user.id);
  if (!f) return void (await i.reply(efemera("info", "Você ainda não tem ficha aprovada.")));
  const [, acao, ...resto] = i.customId.split(":");
  const nome = acao === "descartar-ok" ? resto.slice(1).join(":") : resto.join(":");
  const m = mochilaDe(i.user.id);
  const item = acharItem(m, nome);
  // Descartar com mais de um abre o formulário: tem que ser a PRIMEIRA resposta ao clique (sem defer).
  if (acao === "descartar" && item && item.qtd > 1) {
    return void (await i.showModal(formularioDeQuantidade(`mochilaform:descartar:${item.nome}`, `Descartar ${item.nome}`, { max: item.qtd, padrao: item.qtd, ajuda: `Você tem ${item.qtd}.` })));
  }
  await i.deferUpdate();
  const cor = await corDeQuemClicou(i);
  const mostrar = async (p: Promise<Payload>) => void (await i.editReply(edicao(await p)));
  const casa = (recado?: Recado) => telaMochila(f, mochilaDe(i.user.id), { dono: true, cor, ...(recado ? { recado } : {}) });
  const ficha = (n: string, recado?: Recado) => telaItem(f, mochilaDe(i.user.id), n, { dono: true, cor, ...(recado ? { recado } : {}) });

  if (acao === "item") return mostrar(ficha(nome));
  if (acao === "consumir") return mostrar(consumiveisDe(m).length ? telaConsumir(f, m, cor) : casa());
  if (acao === "comer") {
    const r = consumirUm(i.user.id, nome);
    if (!r.ok) return mostrar(ficha(nome, { tipo: "erro", frase: r.erro }));
    console.log(`[mochila] ${i.user.tag} consumiu ${r.c.id}`);
    // Sobrou: continua na ficha do item; acabou: volta para a visão geral. As barras antes → depois vão em imagem.
    const opcoes = { dono: true, cor, ...(await resultadoDoConsumo(i.user.id, r, cor)) };
    return mostrar(r.sobrou ? telaItem(f, mochilaDe(i.user.id), r.c.nome, opcoes) : telaMochila(f, mochilaDe(i.user.id), opcoes));
  }
  if (acao === "ativar") {
    const { ativarImpulso } = await import("./impulsos.ts");
    const r = ativarImpulso(i.user.id, nome);
    const recado: Recado = r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro };
    return mostrar(acharItem(mochilaDe(i.user.id), nome) ? ficha(nome, recado) : casa(recado));
  }
  if (acao === "descartar") {
    if (!item) return mostrar(casa({ tipo: "erro", frase: "Esse item não está mais na sua mochila." }));
    return mostrar(telaConfirmarDescarte(item, 1, cor));
  }
  if (acao === "descartar-ok") {
    const qtd = Number(resto[0]);
    // Relê e grava junto: dois cliques no mesmo botão não descartam duas vezes.
    const r = transacao(() => {
      const res = remover(mochilaDe(i.user.id), nome, qtd);
      if (res.ok) { MOCHILAS.gravar(i.user.id, res.mochila); esquecerDesgaste(i.user.id); }
      return res;
    });
    if (!r.ok) return mostrar(casa({ tipo: "erro", frase: r.erro }));
    console.log(`[mochila] ${i.user.tag} descartou ${qtd}× ${r.item.nome}`);
    const recado: Recado = { tipo: "sucesso", frase: `${r.item.emoji} ${r.item.nome} × ${qtd} descartado.` };
    return mostrar(r.item.qtd ? ficha(r.item.nome, recado) : casa(recado));
  }
  return mostrar(casa()); // Voltar, e botões antigos (de antes das telas novas)
}

async function consumirPeloMenu(i: StringSelectMenuInteraction) {
  const f = FICHAS.pegar(i.user.id);
  if (!f) return void (await i.reply(efemera("info", "Você ainda não tem ficha aprovada.")));
  await i.deferUpdate();
  const cor = await corDeQuemClicou(i);
  const r = consumirUm(i.user.id, i.values[0] ?? "");
  if (r.ok) console.log(`[mochila] ${i.user.tag} consumiu ${r.c.id}`);
  const feito = r.ok ? await resultadoDoConsumo(i.user.id, r, cor) : { recado: { tipo: "erro", frase: r.erro } satisfies Recado };
  await i.editReply(edicao(await telaMochila(f, mochilaDe(i.user.id), { dono: true, cor, ...feito })));
}

async function quantidadeEnviada(i: ModalSubmitInteraction) {
  const nome = i.customId.slice("mochilaform:descartar:".length);
  const item = acharItem(mochilaDe(i.user.id), nome);
  if (!item) return void (await i.reply(efemera("erro", "Esse item não está mais na sua mochila.")));
  const qtd = quantidadeDoFormulario(i, item.qtd);
  if (!qtd) return void (await i.reply(efemera("erro", `Digite um número de **1** a **${item.qtd}**.`)));
  const tela = await telaConfirmarDescarte(item, qtd, await corDeQuemClicou(i));
  if (i.isFromMessage()) await i.update(edicao(tela));
  else await i.reply(tela);
}
