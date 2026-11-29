// Base dos guias do /guia (molde do /guias do Umamusume, pedido do dono, 26/11/2026).
//
// Cada guia monta as seções NA HORA, a partir dos dados dos sistemas (as constantes de progresso.ts,
// necessidades.ts, empresas.ts, lojas.ts, viagem.ts, moradias.ts...): mudou um número no código, o guia muda
// junto, sem ninguém reescrever texto. Regra: número que existe no código NUNCA é digitado aqui, é lido.
// A paginação é automática: seções demais (ou longas demais) para um container viram páginas.

import { emTexto } from "../data/emojis.ts";
import { lista as listaAmino } from "../ui/enfeites.ts";

/** Uma seção do guia: vira um bloco do container (cabeçalho + texto), separado dos outros por divisória. */
export interface Secao {
  emoji: string;
  titulo: string;
  texto: string;
}

/** Um pedaço de seção já paginado. Só o primeiro pedaço de uma seção leva o cabeçalho. */
export interface Bloco {
  emoji?: string;
  titulo?: string;
  texto: string;
}

/** Grupos do menu, na ordem em que aparecem; cada um com a cor dos seus guias. */
export const GRUPOS = [
  { id: "comeco", titulo: "Começo", emoji: "🌸", cor: 0xf06ba8 },
  { id: "personagem", titulo: "Personagem", emoji: "🧸", cor: 0xa98bd9 },
  { id: "economia", titulo: "Economia", emoji: "💴", cor: 0x8fb07a },
  { id: "mundo", titulo: "Mundo", emoji: "🗺️", cor: 0xb58cf0 },
  { id: "social", titulo: "Social", emoji: "💬", cor: 0xff8fc7 },
] as const;
export type IdDoGrupo = (typeof GRUPOS)[number]["id"];
export const grupoDe = (id: IdDoGrupo) => GRUPOS.find((g) => g.id === id)!;

/**
 * Quem está lendo e o filtro escolhido. Com `usuario`, o guia mostra também os números DELE (vida, espaço, o que
 * falta para cada emprego...). Sem ficha ou sem usuário (teste, canal público), só a regra geral.
 */
export interface Contexto {
  usuario?: string;
  /** Valor de um dos `filtros` do guia (ex.: a cidade). Sem ele, vale o `filtroPadrao`. */
  filtro?: string;
}

/** Uma opção do menu de filtro (ex.: "Tokyo"). */
export interface Filtro {
  valor: string;
  rotulo: string;
  emoji: string;
}

export interface Guia {
  /** Curto, sem ":" (vai no customId dos botões). */
  id: string;
  titulo: string;
  emoji: string;
  /** Uma linha para o menu (até 100 caracteres). */
  resumo: string;
  grupo: IdDoGrupo;
  /** As seções, montadas com os dados de AGORA (e do leitor, quando há). */
  secoes(ctx: Contexto): Secao[];
  /** Guia com lista longa: o menu "Ver de…" (até 25 opções) e o filtro de quem abre sem escolher. */
  filtros?(ctx: Contexto): Filtro[];
  filtroPadrao?(ctx: Contexto): string;
}

/** O filtro valendo: o escolhido (se existe) ou o padrão do guia. */
export function filtroDe(guia: Guia, ctx: Contexto): string | undefined {
  const lista = guia.filtros?.(ctx) ?? [];
  if (!lista.length) return undefined;
  if (ctx.filtro && lista.some((f) => f.valor === ctx.filtro)) return ctx.filtro;
  const padrao = guia.filtroPadrao?.(ctx);
  return padrao && lista.some((f) => f.valor === padrao) ? padrao : lista[0]!.valor;
}

// Limites de uma página: o container aceita 4000 caracteres ao todo (folga para título, moldura, divisórias e
// a troca de emoji Unicode pelo emoji do bot, que deixa o texto mais longo) e poucas seções por tela.
export const LIMITE_DE_TEXTO = 2600;
export const SECOES_POR_PAGINA = 4;

// Medido como vai ao Discord: o emoji Unicode vira o emoji próprio do bot (<:nome:id>), bem mais longo.
const medir = (s: string) => emTexto(s).length;
const tamanho = (b: Bloco) => medir(b.texto) + medir(b.titulo ?? "") + 12;

/** As páginas do guia: cada uma é uma lista de blocos. */
export function paginas(guia: Guia, ctx: Contexto = {}): Bloco[][] {
  const blocos = guia.secoes({ ...ctx, filtro: filtroDe(guia, ctx) }).filter((s) => s.texto.trim()).flatMap(partir);
  // Divide por igual (5 seções viram 3 + 2, não 4 + 1), sem passar de SECOES_POR_PAGINA.
  const porPagina = Math.ceil(blocos.length / Math.max(1, Math.ceil(blocos.length / SECOES_POR_PAGINA)));
  const lista: Bloco[][] = [];
  let atual: Bloco[] = [];
  let soma = 0;
  for (const b of blocos) {
    if (atual.length && (soma + tamanho(b) > LIMITE_DE_TEXTO || atual.length >= porPagina)) {
      lista.push(atual);
      atual = [];
      soma = 0;
    }
    atual.push(b);
    soma += tamanho(b);
  }
  if (atual.length) lista.push(atual);
  return lista.length ? lista : [[{ texto: "Guia vazio por enquanto." }]];
}

/** Seção maior que uma página é cortada nas quebras de linha (o cabeçalho fica só no primeiro pedaço). */
function partir(s: Secao): Bloco[] {
  const limite = LIMITE_DE_TEXTO - tamanho({ emoji: s.emoji, titulo: s.titulo, texto: "" });
  if (medir(s.texto) <= limite) return [{ emoji: s.emoji, titulo: s.titulo, texto: s.texto }];
  const pedacos: string[] = [];
  let atual = "";
  // A nota em letra pequena ("-# ...") fica com a linha de cima: o item e o detalhe dele nunca se separam.
  const unidades: string[] = [];
  for (const l of s.texto.split("\n")) {
    if (l.startsWith("-# ") && unidades.length) unidades[unidades.length - 1] += `\n${l}`;
    else unidades.push(l);
  }
  for (const linha of unidades) {
    if (atual && medir(atual) + medir(linha) + 1 > limite) {
      pedacos.push(atual);
      atual = "";
    }
    atual = atual ? `${atual}\n${linha}` : linha.slice(0, limite);
  }
  if (atual) pedacos.push(atual);
  return pedacos.map((texto, i) => (i === 0 ? { emoji: s.emoji, titulo: s.titulo, texto } : { texto }));
}

// ---------------- Formatadores dos guias ----------------

export const num = (n: number) => n.toLocaleString("pt-BR");
export const pct = (fracao: number) => `${num(Math.round(fracao * 1000) / 10)}%`;
/** "M¥ 1.000" em negrito. */
export const my = (n: number) => `**M¥ ${num(n)}**`;
export const horas = (ms: number) => `${num(Math.round((ms / 3_600_000) * 10) / 10)} h`;
export const dias = (ms: number) => `${num(Math.round(ms / 86_400_000))} dias`;
/** "8 a 15" (ou só "8" quando os dois são iguais). */
export const faixa = ([a, b]: readonly [number, number], fmt: (n: number) => string = num) => (a === b ? fmt(a) : `${fmt(a)} a ${fmt(b)}`);
/** Lista com o marcador Amino (♡), não a bolinha cinza do markdown. Itens vazios saem. */
export const lista = (itens: readonly (string | false | null | undefined)[]) => listaAmino(itens.filter((i): i is string => !!i), "coracao");
/** Observação em letra pequena. */
export const nota = (texto: string) => `-# ${texto}`;
/** "a, b e c". */
export const juntar = (itens: readonly string[]) => (itens.length < 2 ? itens.join("") : `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}`);
/** "1 vaga", "3 vagas" (o plural é a palavra + s, ou o que vier). */
export const qtd = (n: number, um: string, varios = `${um}s`) => `${num(n)} ${n === 1 ? um : varios}`;
/** "1º", "2º"... */
export const ordinal = (n: number) => `${n}º`;
