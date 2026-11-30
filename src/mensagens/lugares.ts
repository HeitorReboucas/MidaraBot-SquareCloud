// Mensagens das CIDADES: a porta de cada cidade (com banner, no primeiro lugar
// dela) e o cartão de cada lugar de RP (intensidade Festa, ícone grande à direita).
import { SectionBuilder, ThumbnailBuilder } from "discord.js";
import { cartao, divisoria, rodape, secao, texto } from "../ui/container.ts";
import { DIVISORIAS, ORNAMENTOS, escolher, galhos, kaomoji, lista } from "../ui/enfeites.ts";
import { iconeAnexo } from "../ui/icone.ts";
import { CIDADES, ESCOLAS, type Lugar, type Regiao } from "../data/cidades.ts";
import { EMPRESAS } from "../data/empresas.ts";
import { lojaDa } from "../data/lojas.ts";
import { TAXA_DO_APP } from "../sistemas/lojas.ts";
import { ienes } from "../sistemas/mochila.ts";
import { ButtonStyle } from "discord.js";
import { botao, linha } from "../ui/container.ts";
import { MEIOS, MEIOS_PUBLICOS, PRECO_DO_PASSE, TERMINAIS } from "../sistemas/viagem.ts";
import { botaoDaBilheteria } from "../sistemas/viagem-telas.ts";
import type { Payload } from "../ui/container.ts";
import { CANAL_DO_DORMITORIO, CANAL_DOS_QUARTOS, MAX_NOITES, QUARTOS } from "../data/moradias.ts";
import type { Ctx } from "./tipos.ts";
import { CANAL_DA_LAVANDERIA, PRECO_DA_LIMPEZA } from "../sistemas/acessorios.ts";
import { CANAL_DO_BANDEJAO, PRECO_DO_BANDEJAO, REFEICAO_DO_BANDEJAO, REFEICOES_POR_DIA } from "../sistemas/bandejao.ts";
import { BONUS_DO_OPCIONAL, BOTAO_DO_OPCIONAL, IDADE_DA_NOITE, LAZERES, TIPOS_DE_LAZER, botoesDoLazer, textoDoEfeito } from "../sistemas/lazer.ts";

const ORNAMENTOS_DO_LUGAR = ["sakura", "estrela", "flor", "coracao", "brilho", "fita", "nuvem", "borboleta"] as const;
const MARCADORES_DO_LUGAR = ["coracao", "flor", "fita", "estrela", "sakura"] as const;
const HUMORES = ["feliz", "fofo", "amor", "animado", "comida", "gato", "urso"] as const;

/** Porta da cidade: banner + identidade + mapa dos lugares (menções de canal). */
export function portaDaCidade(cidade: Regiao, ctx: Ctx): Payload {
  const lugares = cidade.lugares.map((l) => ctx.c(`${cidade.chave}_${l.slug}`));
  const metade = Math.ceil(lugares.length / 2);
  return cartao(cidade.chave, [
    texto(`${cidade.identidade} ${kaomoji("feliz", cidade.chave)}`),
    divisoria(),
    secao("🗺️", "Lugares da cidade", galhos(lugares.slice(0, metade), "sakura")),
    texto(galhos(lugares.slice(metade), "sakura")),
    texto(`${escolher(Object.values(DIVISORIAS), cidade.chave)}\n-# Para escrever aqui: ficha aprovada ・ ${ctx.r("ficha_aprovada")}`),
  ], { banner: cidade.chave });
}

/** Cartão do lugar: ícone grande à direita, ambientação e ideias de cena. */
export async function cartaoDoLugar(cidade: Regiao, l: Lugar): Promise<Payload> {
  const ic = await iconeAnexo(l.emoji);
  const [e, d] = ORNAMENTOS[escolher(ORNAMENTOS_DO_LUGAR, l.slug)];
  const marcador = escolher(MARCADORES_DO_LUGAR, `${l.slug}:m`);
  const humor = escolher(HUMORES, `${l.slug}:h`);

  const cabeca = new SectionBuilder()
    .addTextDisplayComponents(
      texto(`## ${e} ${l.titulo} ${d}\n-# ${l.jp} ・ ${cidade.nome} ${cidade.jp}\n${l.topico}`),
    )
    .setThumbnailAccessory(new ThumbnailBuilder().setURL(ic.url).setDescription(l.titulo));

  // Lugar com loja (economia, etapa 3): o balcão vai neste cartão fixado, com o botão 🛒 Abrir loja (pedido do dono).
  const loja = EMPRESAS.find((e) => e.canal === `${cidade.chave}_${l.slug}` && lojaDa(e.id));
  // Canal de transporte (viagem): a bilheteria vai neste cartão fixado.
  const terminal = TERMINAIS[`${cidade.chave}_${l.slug}`];
  // Hotel (moradia): os quartos se alugam no cartão fixado dos 🛏️ Quartos do Lumière. Dormitório: descanso de estudante.
  const chave = `${cidade.chave}_${l.slug}`;
  const hotel = chave === CANAL_DOS_QUARTOS;
  const dormitorio = chave === CANAL_DO_DORMITORIO;
  // Lavanderia (acessórios): limpa os acessórios equipados que estão sujos.
  const lavanderia = chave === CANAL_DA_LAVANDERIA;
  const bandejao = chave === CANAL_DO_BANDEJAO;
  // Lazer (src/sistemas/lazer.ts): a entrada vendida no cartão fixado.
  const lazer = LAZERES[chave];
  return cartao(cidade.chave, [
    cabeca,
    divisoria(),
    secao("🎐", "Ambiente", l.cena),
    divisoria(),
    secao("💭", "Ideias de cena", lista(l.ganchos, marcador)),
    l.vinte ? texto("🍶 **Somente personagens com 20 anos ou mais** consomem bebida alcoólica aqui (lei japonesa).") : null,
    loja ? divisoria() : null,
    // Pedido do dono (26/11/2026): a lista de produtos não fica no cartão fixado; o 🛒 Abrir loja mostra tudo só para quem clicou.
    loja ? secao("🛒", `Balcão: ${loja.nome}`, "Toque em **🛒 Abrir loja** para ver os produtos, os preços e o estoque e comprar (só você vê).") : null,
    loja ? texto(`-# 📱 De longe? Com celular tier III ou mais: /celular → 🛒 MiMarket (entrega +${TAXA_DO_APP * 100}%; no Ginga, +5%).`) : null,
    terminal ? divisoria() : null,
    terminal ? secao("🎫", "Bilheteria", [
      "Quer ir para outra cidade? Toque em **🎫 Abrir bilheteria**: você escolhe o destino, o transporte e paga (só você vê).",
      ...MEIOS_PUBLICOS.map((m) => `${MEIOS[m]!.emoji} **${MEIOS[m]!.nome}**: de ${MEIOS[m]!.minutos.perto} a ${MEIOS[m]!.minutos.muito ?? MEIOS[m]!.minutos.longe} min`),
      `🚃 **Passe de trem** (${ienes(PRECO_DO_PASSE)}): vale uma viagem de trem para qualquer cidade; compre lá dentro`,
    ], "Durante a viagem nenhuma cidade aparece; a de destino abre quando você chegar") : null,
    hotel ? divisoria() : null,
    hotel ? secao("🛎️", "Hospedagem", Object.values(QUARTOS).map((q) => `${q.emoji} **${q.nome}** ・ ${ienes(q.noite)} por noite`),
      `De 1 a ${MAX_NOITES} noites; o quarto é um tópico privado (acabou o prazo, ele tranca; pagou de novo, reabre)`) : null,
    dormitorio ? divisoria() : null,
    dormitorio ? secao("😴", "Descanso", "Só quem está matriculado(a) numa faculdade da Universidade Seiran (🎓 Matriculado(a), o bot dá sozinho) escreve e descansa aqui.") : null,
    lazer ? divisoria() : null,
    lazer ? secao(TIPOS_DE_LAZER[lazer.tipo].emoji, `Lazer: ${TIPOS_DE_LAZER[lazer.tipo].nome.toLowerCase()}`, [
      `🎟️ Entrada **${ienes(lazer.preco)}**: ${textoDoEfeito(lazer)}`,
      "💞 Em dupla: convide alguém desta cidade; quando a pessoa aceitar, o efeito dobra para os dois, e trocando RP aqui vira encontro",
      ...(BOTAO_DO_OPCIONAL[chave] ? [`${BOTAO_DO_OPCIONAL[chave]!.emoji} Opcional, depois de entrar: **${BOTAO_DO_OPCIONAL[chave]!.rotulo.toLowerCase()}** uma vez por dia e somar até +${BONUS_DO_OPCIONAL.excelente}% ao XP de RP`] : []),
    ], `Uma entrada por dia${lazer.vinte ? ` ・ só ${IDADE_DA_NOITE}+` : ""}`) : null,
    lavanderia ? divisoria() : null,
    lavanderia ? secao("🧺", "Lavar acessórios", `Os acessórios equipados sujos saem limpos: ${ienes(PRECO_DA_LIMPEZA)} por peça, da carteira ou da conta.`) : null,
    bandejao ? divisoria() : null,
    bandejao ? secao("🍛", "Bandeja do dia", `Só para quem estuda (matrícula ativa): **${ienes(PRECO_DO_BANDEJAO)}** a bandeja, fome +${REFEICAO_DO_BANDEJAO.fome} e sede +${REFEICAO_DO_BANDEJAO.sede} na hora. Até ${REFEICOES_POR_DIA} por dia, da carteira ou da conta.`) : null,
    // O rodapé fecha o cartão (depois do balcão e da bilheteria); os botões vêm por último.
    rodape(`📍 ${cidade.nome} ・ ${l.titulo}`, humor, l.slug),
    ...botoesDoLugar(cidade, l),
  ], { anexos: [ic.arquivo], modulo: loja ? "colecao" : terminal ? "viagem" : null });
}

/** As linhas de botões do cartão fixado de um lugar (loja, bilheteria, hotel, lazer...). O /mapa repete as mesmas. */
export function botoesDoLugar(cidade: Regiao, l: Lugar) {
  const chave = `${cidade.chave}_${l.slug}`;
  const loja = EMPRESAS.find((e) => e.canal === chave && lojaDa(e.id));
  const terminal = TERMINAIS[chave];
  return [
    loja ? linha(botao({ id: `loja:v:${loja.id}:b`, rotulo: "Abrir loja", emoji: "🛒", estilo: ButtonStyle.Primary })) : null,
    terminal ? linha(botaoDaBilheteria(terminal)) : null,
    chave === CANAL_DOS_QUARTOS ? linha(botao({ id: "hotel:menu", rotulo: "Alugar um quarto", emoji: "🛎️", estilo: ButtonStyle.Primary }), botao({ id: "hotel:desc", rotulo: "Descansar", emoji: "😴" })) : null,
    chave === CANAL_DO_DORMITORIO ? linha(botao({ id: "dorm:desc", rotulo: "Descansar", emoji: "😴", estilo: ButtonStyle.Primary })) : null,
    LAZERES[chave] ? botoesDoLazer(chave) : null,
    chave === CANAL_DA_LAVANDERIA ? linha(botao({ id: "aces:lavanderia", rotulo: "Lavar acessórios", emoji: "🧺", estilo: ButtonStyle.Primary })) : null,
    chave === CANAL_DO_BANDEJAO ? linha(botao({ id: "band:comer", rotulo: `Comer no bandejão (${ienes(PRECO_DO_BANDEJAO)})`, emoji: "🍛", estilo: ButtonStyle.Primary })) : null,
  ].filter((x) => x !== null);
}

/** O lugar de um canal de RP ("<cidade>_<slug>"), com a cidade ou escola dele. */
export function lugarDoCanal(chave: string): { cidade: Regiao; lugar: Lugar } | null {
  for (const cidade of [...CIDADES, ...ESCOLAS]) {
    const lugar = cidade.lugares.find((l) => `${cidade.chave}_${l.slug}` === chave);
    if (lugar) return { cidade, lugar };
  }
  return null;
}
