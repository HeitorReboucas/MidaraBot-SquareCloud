// Telas do /guia: o menu (todos os guias por grupo) e as páginas de cada guia, com setas, "Ir para…", "Ver de…"
// (filtro por cidade), "Todos os guias" e, quando o guia veio de outra tela, "↩️ Voltar" para ela. Tudo efêmero:
// só quem abriu vê e clica. Os customIds estão em atalho.ts.
//
// Hierarquia (skill container-discord): banner do grupo; título com a imagem grande do guia à direita; cada seção
// separada por divisória, com o título dela e a arte do emoji dela grande à direita; divisória antes dos botões.

import { ButtonStyle, MessageFlags, type Interaction, type MessageComponentInteraction } from "discord.js";
import { mencionarComandos } from "../comandos/mencoes.ts";
import {
  botao, cartao, divisoria, edicao, linha, menu, rodape, secaoComIcone, texto, tituloComIcone, type Filho, type Payload,
} from "../ui/container.ts";
import { anexos, type Anexos } from "../ui/icone.ts";
import { comVolta, idDaPagina } from "./atalho.ts";
import { GRUPOS, filtroDe, grupoDe, paginas, type Bloco, type Contexto, type Guia } from "./guia.ts";
import { GUIAS, guiaPorId } from "./index.ts";

const corte = (t: string, max: number) => (t.length > max ? `${t.slice(0, max - 1)}…` : t);

/** Banner de cada grupo (assets/banners/guia_<grupo>.webp; sem o arquivo, a tela sai sem capa). */
export const bannerDoGrupo = (grupo: string) => `guia_${grupo}`;

/** Seção com a arte do emoji grande à direita; sem arte, o emoji volta para o título. */
async function secaoGrande(a: Anexos, emoji: string, nome: string, corpo: string): Promise<Filho> {
  const url = await a.icone(emoji);
  return url ? secaoComIcone(url, nome, corpo) : texto(`**${emoji} ${nome}**\n${corpo}`);
}

const botaoVoltar = (volta?: string | null) => (volta ? botao({ id: volta, rotulo: "Voltar", emoji: "↩️" }) : null);

/** Menu do /guia: cada grupo numa seção (arte do grupo à direita) com os guias dele, e o menu para abrir um. */
export async function telaDoMenu({ efemera = true, volta }: { efemera?: boolean; volta?: string | null } = {}): Promise<Payload> {
  const a = anexos();
  const grupos: Filho[] = [];
  for (const g of GRUPOS) {
    const doGrupo = GUIAS.filter((x) => x.grupo === g.id);
    if (!doGrupo.length) continue;
    grupos.push(divisoria(), await secaoGrande(a, g.emoji, g.titulo, doGrupo.map((x) => `${x.emoji} **${x.titulo}**\n-# ${x.resumo}`).join("\n")));
  }
  const voltar = botaoVoltar(volta);
  return cartao("info", [
    tituloComIcone(await a.icone("📖"), "📖", "Guia de Midara", "Como cada sistema funciona, com os números que o bot usa de verdade."),
    ...grupos,
    divisoria(),
    rodape("Escolha um guia no menu aqui embaixo", "feliz"),
    // O menu do Discord leva 25 opções: com mais guias, dois menus (Começo e Personagem | Economia, Mundo e Social).
    ...menusDosGuias(volta),
    voltar ? linha(voltar) : null,
  ], { banner: "guia", efemera, modulo: "menu", anexos: a.lista });
}

function menusDosGuias(volta?: string | null) {
  const opcao = (x: (typeof GUIAS)[number]) => ({ valor: x.id, rotulo: x.titulo, descricao: corte(x.resumo, 100), emoji: x.emoji });
  if (GUIAS.length <= 25) return [menu(comVolta("guia:abrir", volta), "📖 Escolha um guia", GUIAS.map(opcao))];
  const primeiros = GUIAS.filter((x) => x.grupo === "comeco" || x.grupo === "personagem");
  const resto = GUIAS.filter((x) => !primeiros.includes(x));
  return [
    menu(comVolta("guia:abrir", volta), "📖 Começo e Personagem", primeiros.map(opcao)),
    menu(comVolta("guia:abrir2", volta), "📖 Economia, Mundo e Social", resto.map(opcao)),
  ];
}

/** Bloco de uma página: com título, seção com a arte à direita; continuação de seção longa, só o texto. */
async function blocoDaPagina(a: Anexos, b: Bloco): Promise<Filho> {
  const corpo = mencionarComandos(b.texto);
  return b.titulo ? secaoGrande(a, b.emoji ?? "📖", b.titulo, corpo) : texto(corpo);
}

/** Menu "Ir para…" de um guia longo: cada opção é uma página, com os títulos dela. */
function menuDePaginas(guia: Guia, lista: Bloco[][], atual: number, filtro: string | undefined, volta?: string | null) {
  return menu(comVolta(`guia:ir:${guia.id}:${filtro || "-"}`, volta), "📑 Ir para…", lista.map((p, i) => {
    const titulos = p.map((b) => b.titulo).filter((t): t is string => !!t);
    return {
      valor: String(i),
      rotulo: corte(`${i + 1}. ${titulos[0] ?? "continuação"}`, 100),
      ...(titulos.length > 1 ? { descricao: corte(titulos.slice(1).join(" · "), 100) } : {}),
      ...(p[0]?.titulo && p[0].emoji ? { emoji: p[0].emoji } : {}),
      padrao: i === atual,
    };
  }));
}

/** A partir de quantas páginas o guia ganha o menu "Ir para…" (com 2, as setas bastam). */
const PAGINAS_PARA_MENU = 3;

export interface OpcoesDaPagina {
  pagina?: number;
  /** Quem lê (o guia mostra os números dele). */
  usuario?: string;
  filtro?: string;
  /** customId que reabre a tela de onde o guia veio. */
  volta?: string | null;
}

/** Uma página de um guia: banner do grupo, título com a arte do guia, as seções e a navegação. */
export async function telaDoGuia(guia: Guia, { pagina = 0, usuario, filtro, volta }: OpcoesDaPagina = {}): Promise<Payload> {
  const ctx: Contexto = { usuario, filtro };
  const valendo = filtroDe(guia, ctx);
  const lista = paginas(guia, { ...ctx, filtro: valendo });
  const total = lista.length;
  const p = Math.min(Math.max(0, Number.isFinite(pagina) ? pagina : 0), total - 1);
  const g = grupoDe(guia.grupo);
  const a = anexos();
  const voltar = botaoVoltar(volta);
  const botoes = [
    ...(total > 1
      ? [
        botao({ id: idDaPagina(guia.id, p - 1, valendo, volta), rotulo: "Anterior", emoji: "◀️", desativado: p === 0 }),
        botao({ id: idDaPagina(guia.id, p + 1, valendo, volta), rotulo: "Próxima", emoji: "▶️", desativado: p === total - 1 }),
      ]
      : []),
    botao({ id: comVolta("guia:menu", volta), rotulo: "Todos os guias", emoji: "📖", estilo: ButtonStyle.Primary }),
    ...(voltar ? [voltar] : []),
  ];
  const filtros = guia.filtros?.(ctx) ?? [];
  const blocos: Filho[] = [];
  for (const b of lista[p]!) blocos.push(divisoria(), await blocoDaPagina(a, b));
  return cartao(g.cor, [
    tituloComIcone(await a.icone(guia.emoji), guia.emoji, guia.titulo, `Guia · ${g.emoji} ${g.titulo}${total > 1 ? ` · página ${p + 1} de ${total}` : ""}`),
    ...blocos,
    divisoria(),
    filtros.length > 1
      ? menu(comVolta(`guia:filtro:${guia.id}`, volta), "🏙️ Ver de…", filtros.slice(0, 25).map((f) => ({ valor: f.valor, rotulo: f.rotulo, emoji: f.emoji, padrao: f.valor === valendo })))
      : null,
    linha(...botoes),
    total >= PAGINAS_PARA_MENU ? menuDePaginas(guia, lista, p, valendo, volta) : null,
  ], { banner: bannerDoGrupo(guia.grupo), modulo: "menu", anexos: a.lista });
}

/** Botões e menus do /guia. Devolve true se era do guia. */
export async function tratarGuia(i: Interaction): Promise<boolean> {
  if (!(i.isButton() || i.isStringSelectMenu()) || !i.customId.startsWith("guia:")) return false;
  const partes = i.customId.split(":");
  const acao = partes[1] ?? "";
  // De mensagem pública (o fixado do canal do guia, um cartão de canal): abre uma resposta só para quem clicou.
  const publico = !!i.message && !i.message.flags.has(MessageFlags.Ephemeral);
  // Desenhar os ícones leva um instante: confirma o clique antes (limite de 3 s).
  if (publico) await i.deferReply({ flags: MessageFlags.Ephemeral });
  else await (i as MessageComponentInteraction).deferUpdate();
  const usuario = i.user.id;
  const valor = i.isStringSelectMenu() ? i.values[0] ?? "" : "";
  let tela: Payload | null = null;
  if (acao === "ver") {
    const [, , id, pagina, filtro, ...volta] = partes;
    const guia = guiaPorId(id);
    if (guia) tela = await telaDoGuia(guia, { pagina: Number(pagina), usuario, filtro: filtro === "-" ? undefined : filtro, volta: volta.join(":") || null });
  } else if (acao === "ir" || acao === "filtro") {
    const [, , id, ...resto] = partes;
    const guia = guiaPorId(id);
    const filtro = acao === "ir" ? resto.shift() : valor;
    if (guia) tela = await telaDoGuia(guia, { pagina: acao === "ir" ? Number(valor) : 0, usuario, filtro: filtro === "-" ? undefined : filtro, volta: resto.join(":") || null });
  } else if (acao === "abrir" || acao === "abrir2") {
    const guia = guiaPorId(valor);
    if (guia) tela = await telaDoGuia(guia, { usuario, volta: partes.slice(2).join(":") || null });
  }
  tela ??= await telaDoMenu({ volta: acao === "menu" ? partes.slice(2).join(":") || null : null });
  await i.editReply(edicao(tela));
  return true;
}
