// Telas do /guia: o menu (todos os guias por grupo) e as páginas de cada guia, com setas, "Ir para…" e o
// voltar. Tudo efêmero: só quem abriu vê e clica. Os botões trocam a tela no lugar.
//
// customIds: guia:menu · guia:ver:<guia>:<página> (setas) · guia:abrir (menu principal; o valor é o guia) ·
// guia:ir:<guia> (menu de páginas; o valor é a página).

import { ButtonStyle, type Interaction } from "discord.js";
import { mencionarComandos } from "../comandos/mencoes.ts";
import { botao, cabecalho, cartao, divisoria, edicao, linha, menu, rodape, secao, texto, titulo, type Filho, type Payload } from "../ui/container.ts";
import { GRUPOS, grupoDe, paginas, type Bloco, type Guia } from "./guia.ts";
import { GUIAS, guiaPorId } from "./index.ts";

const corte = (t: string, max: number) => (t.length > max ? `${t.slice(0, max - 1)}…` : t);

/** Menu do /guia: cada grupo numa seção com os guias dele, e o menu para abrir um. */
export function telaDoMenu(efemera = true): Payload {
  const grupos = GRUPOS.map((g) => {
    const doGrupo = GUIAS.filter((x) => x.grupo === g.id);
    return doGrupo.length ? secao(g.emoji, g.titulo, doGrupo.map((x) => `${x.emoji} **${x.titulo}**\n-# ${x.resumo}`)) : null;
  });
  return cartao("info", [
    titulo("📖", "Guia de Midara", "Como cada sistema funciona, com os números que o bot usa de verdade."),
    divisoria(),
    ...grupos.flatMap((g, i): Filho[] => (g ? [...(i ? [divisoria()] : []), g] : [])),
    divisoria(),
    rodape("Escolha um guia no menu aqui embaixo", "feliz"),
    menu("guia:abrir", "📖 Escolha um guia", GUIAS.map((x) => ({ valor: x.id, rotulo: x.titulo, descricao: corte(x.resumo, 100), emoji: x.emoji }))),
  ], { banner: "guia", efemera, modulo: "menu" });
}

const blocoEmTexto = (b: Bloco) => texto(mencionarComandos(b.titulo ? `${cabecalho(b.emoji ?? "", b.titulo)}\n${b.texto}` : b.texto));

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

/** Uma página de um guia: título, as seções, as setas, o voltar e (em guia longo) o "Ir para…". */
export function telaDoGuia(guia: Guia, pagina = 0): Payload {
  const lista = paginas(guia);
  const total = lista.length;
  const p = Math.min(Math.max(0, Number.isFinite(pagina) ? pagina : 0), total - 1);
  const g = grupoDe(guia.grupo);
  const botoes = [
    ...(total > 1
      ? [
        botao({ id: `guia:ver:${guia.id}:${p - 1}`, rotulo: "Anterior", emoji: "◀️", desativado: p === 0 }),
        botao({ id: `guia:ver:${guia.id}:${p + 1}`, rotulo: "Próxima", emoji: "▶️", desativado: p === total - 1 }),
      ]
      : []),
    botao({ id: "guia:menu", rotulo: "Todos os guias", emoji: "📖", estilo: ButtonStyle.Primary }),
  ];
  return cartao(g.cor, [
    titulo(guia.emoji, guia.titulo, `Guia · ${g.emoji} ${g.titulo}${total > 1 ? ` · página ${p + 1} de ${total}` : ""}`),
    ...lista[p]!.flatMap((b) => [divisoria(), blocoEmTexto(b)]),
    linha(...botoes),
    total >= PAGINAS_PARA_MENU ? menuDePaginas(guia, lista, p) : null,
  ], { modulo: "menu" });
}

/** Botões e menus do /guia. Devolve true se era do guia. */
export async function tratarGuia(i: Interaction): Promise<boolean> {
  if (!(i.isButton() || i.isStringSelectMenu()) || !i.customId.startsWith("guia:")) return false;
  const [, acao, id, pagina] = i.customId.split(":");
  if (i.isStringSelectMenu()) {
    const valor = i.values[0] ?? "";
    const guia = acao === "abrir" ? guiaPorId(valor) : guiaPorId(id);
    await i.update(edicao(guia ? telaDoGuia(guia, acao === "ir" ? Number(valor) : 0) : telaDoMenu()));
    return true;
  }
  const guia = acao === "ver" ? guiaPorId(id) : null;
  await i.update(edicao(guia ? telaDoGuia(guia, Number(pagina)) : telaDoMenu()));
  return true;
}
