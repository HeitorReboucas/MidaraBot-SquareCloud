// Telas do /guia: o menu (todos os guias por grupo) e as páginas de cada guia, com setas, "Ir para…" e o
// voltar. Tudo efêmero: só quem abriu vê e clica. Os botões trocam a tela no lugar.
//
// Hierarquia (skill container-discord): título com a imagem grande do guia à direita; cada seção separada por
// divisória, com o título dela e a arte do emoji dela grande à direita; divisória antes dos botões.
//
// customIds: guia:menu · guia:ver:<guia>:<página> (setas) · guia:abrir (menu principal; o valor é o guia) ·
// guia:ir:<guia> (menu de páginas; o valor é a página).

import { ButtonStyle, type Interaction } from "discord.js";
import { mencionarComandos } from "../comandos/mencoes.ts";
import {
  botao, cartao, divisoria, edicao, linha, menu, rodape, secaoComIcone, texto, tituloComIcone, type Filho, type Payload,
} from "../ui/container.ts";
import { anexos, type Anexos } from "../ui/icone.ts";
import { GRUPOS, grupoDe, paginas, type Bloco, type Guia } from "./guia.ts";
import { GUIAS, guiaPorId } from "./index.ts";

const corte = (t: string, max: number) => (t.length > max ? `${t.slice(0, max - 1)}…` : t);

/** Seção com a arte do emoji grande à direita; sem arte, o emoji volta para o título. */
async function secaoGrande(a: Anexos, emoji: string, nome: string, corpo: string): Promise<Filho> {
  const url = await a.icone(emoji);
  return url ? secaoComIcone(url, nome, corpo) : texto(`**${emoji} ${nome}**\n${corpo}`);
}

/** Menu do /guia: cada grupo numa seção (arte do grupo à direita) com os guias dele, e o menu para abrir um. */
export async function telaDoMenu(efemera = true): Promise<Payload> {
  const a = anexos();
  const grupos: Filho[] = [];
  for (const g of GRUPOS) {
    const doGrupo = GUIAS.filter((x) => x.grupo === g.id);
    if (!doGrupo.length) continue;
    grupos.push(divisoria(), await secaoGrande(a, g.emoji, g.titulo, doGrupo.map((x) => `${x.emoji} **${x.titulo}**\n-# ${x.resumo}`).join("\n")));
  }
  return cartao("info", [
    tituloComIcone(await a.icone("📖"), "📖", "Guia de Midara", "Como cada sistema funciona, com os números que o bot usa de verdade."),
    ...grupos,
    divisoria(),
    rodape("Escolha um guia no menu aqui embaixo", "feliz"),
    menu("guia:abrir", "📖 Escolha um guia", GUIAS.map((x) => ({ valor: x.id, rotulo: x.titulo, descricao: corte(x.resumo, 100), emoji: x.emoji }))),
  ], { banner: "guia", efemera, modulo: "menu", anexos: a.lista });
}

/** Bloco de uma página: com título, seção com a arte à direita; continuação de seção longa, só o texto. */
async function blocoDaPagina(a: Anexos, b: Bloco): Promise<Filho> {
  const corpo = mencionarComandos(b.texto);
  return b.titulo ? secaoGrande(a, b.emoji ?? "📖", b.titulo, corpo) : texto(corpo);
}

/** Menu "Ir para…" de um guia longo: cada opção é uma página, com os títulos dela. */
function menuDePaginas(guia: Guia, lista: Bloco[][], atual: number) {
  return menu(`guia:ir:${guia.id}`, "📑 Ir para…", lista.map((p, i) => {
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

/** Uma página de um guia: título com a arte do guia, as seções, as setas, o voltar e (em guia longo) o "Ir para…". */
export async function telaDoGuia(guia: Guia, pagina = 0): Promise<Payload> {
  const lista = paginas(guia);
  const total = lista.length;
  const p = Math.min(Math.max(0, Number.isFinite(pagina) ? pagina : 0), total - 1);
  const g = grupoDe(guia.grupo);
  const a = anexos();
  const botoes = [
    ...(total > 1
      ? [
        botao({ id: `guia:ver:${guia.id}:${p - 1}`, rotulo: "Anterior", emoji: "◀️", desativado: p === 0 }),
        botao({ id: `guia:ver:${guia.id}:${p + 1}`, rotulo: "Próxima", emoji: "▶️", desativado: p === total - 1 }),
      ]
      : []),
    botao({ id: "guia:menu", rotulo: "Todos os guias", emoji: "📖", estilo: ButtonStyle.Primary }),
  ];
  const blocos: Filho[] = [];
  for (const b of lista[p]!) blocos.push(divisoria(), await blocoDaPagina(a, b));
  return cartao(g.cor, [
    tituloComIcone(await a.icone(guia.emoji), guia.emoji, guia.titulo, `Guia · ${g.emoji} ${g.titulo}${total > 1 ? ` · página ${p + 1} de ${total}` : ""}`),
    ...blocos,
    divisoria(),
    linha(...botoes),
    total >= PAGINAS_PARA_MENU ? menuDePaginas(guia, lista, p) : null,
  ], { modulo: "menu", anexos: a.lista });
}

/** Botões e menus do /guia. Devolve true se era do guia. */
export async function tratarGuia(i: Interaction): Promise<boolean> {
  if (!(i.isButton() || i.isStringSelectMenu()) || !i.customId.startsWith("guia:")) return false;
  const [, acao, id, pagina] = i.customId.split(":");
  // Desenhar os ícones leva um instante: confirma o clique antes (limite de 3 s) e troca a tela depois.
  await i.deferUpdate();
  let tela: Payload;
  if (i.isStringSelectMenu()) {
    const valor = i.values[0] ?? "";
    const guia = acao === "abrir" ? guiaPorId(valor) : guiaPorId(id);
    tela = guia ? await telaDoGuia(guia, acao === "ir" ? Number(valor) : 0) : await telaDoMenu();
  } else {
    const guia = acao === "ver" ? guiaPorId(id) : null;
    tela = guia ? await telaDoGuia(guia, Number(pagina)) : await telaDoMenu();
  }
  await i.editReply(edicao(tela));
  return true;
}
