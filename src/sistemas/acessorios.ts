// ACESSÓRIOS: equipar, tirar e limpar, e a tela 🎀 (pedido do dono, 26/11/2026). Dados, estilos e o bônus ficam em
// acessorios-dados.ts.
//
//   - Equipar tira 1 da mochila e põe num dos 3 espaços (equipado não ocupa a mochila). Tirar devolve (pede espaço).
//   - LIMPAR: na 🧺 Lavanderia Bolhas (Hanazono), M¥ 60 por peça suja, para o caixa dela (botão no cartão fixado); ou
//     DE GRAÇA em casa, numa moradia onde você mora, na cidade dela, com 🚿 Banheiro nível 2 ou mais e com luz.
//
// Tela: IMAGEM (src/ui/acessorios-imagem.ts) com os 3 espaços, o bônus e a sujeira; menus e botões embaixo; ↩️ Perfil volta.
// IDs: aces:ver | aces:equipar:<nome do item> | aces:tirar (menu) | aces:casa | aces:lav:<carteira|banco> | aces:lavanderia

import { abreNovaMensagem } from "./mapa-mensagens.ts";
import { AttachmentBuilder, ButtonStyle, MessageFlags, type Interaction, type MessageComponentInteraction } from "discord.js";
import { transacao } from "../data/banco.ts";
import { MARCAS, TIERS_DE_ACESSORIO, itemPorId } from "../data/itens.ts";
import { aviso, botao, cartao, edicao, imagem, linha, menu, texto, type Payload, type TipoAviso } from "../ui/container.ts";
import { desenharAcessorios } from "../ui/acessorios-imagem.ts";
import { botaoDoPerfil } from "./perfil.ts";
import { tetoDosAcessoriosDe } from "./especiais.ts";
import { ACESSORIOS, BONUS_MAXIMO, ESPACOS, ESTILOS, SUJO, acessoriosDe, bonusDeAcessorios, equipados, estaSujo, sujeiraDe } from "./acessorios-dados.ts";
import { nivelDo, semLuz } from "./casa-efeitos.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { SemSaldo, mover } from "./economia.ts";
import { FICHAS } from "./ficha/dados.ts";
import { MORADIAS_, moraEm, naCidade } from "./moradia.ts";
import { MOCHILAS, darDoCatalogo, ienes, mochilaDe, remover, semEspaco } from "./mochila.ts";
import { reajustado } from "../data/reajuste.ts";

export const PRECO_DA_LIMPEZA = reajustado(60);
export const EMPRESA_DA_LAVANDERIA = "lavanderia";
export const BANHEIRO_QUE_LIMPA = 2;
export const CANAL_DA_LAVANDERIA = "hanazono_lavanderia-bolhas";

type Recado = { tipo: TipoAviso; frase: string };
export type Resultado = { ok: true; frase: string } | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });
const ATRIBUTO = { corpo: "Corpo", destreza: "Destreza", mental: "Mental", social: "Social" } as const;

export function equipar(u: string, nome: string): Resultado {
  const m = mochilaDe(u);
  const x = m.itens.find((i) => i.nome === nome);
  const c = itemPorId(x?.id);
  if (!x || !c?.acessorio) return erro("Esse item não é um acessório.");
  const a = acessoriosDe(u);
  const livre = a.espacos.indexOf(null);
  if (livre < 0) return erro(`Os ${ESPACOS} espaços estão ocupados: tire um acessório antes.`);
  return transacao(() => {
    const r = remover(m, nome, 1);
    if (!r.ok) return erro(r.erro);
    MOCHILAS.gravar(u, r.mochila);
    const espacos = [...a.espacos];
    espacos[livre] = c.id;
    ACESSORIOS.gravar(u, { ...a, espacos });
    return { ok: true as const, frase: `${c.emoji} ${c.nome} equipado.` };
  });
}

export function tirar(u: string, espaco: number): Resultado {
  const a = acessoriosDe(u);
  const id = a.espacos[espaco];
  const c = itemPorId(id);
  if (!id || !c) return erro("Esse espaço está vazio.");
  return transacao(() => {
    const antes = mochilaDe(u);
    const r = darDoCatalogo(antes, id, 1);
    if (!r.ok) return erro(r.erro);
    // Tira ANTES de medir: um acessório de Corpo dá espaço, e sem ele a mochila pode não caber.
    const espacos = [...a.espacos];
    espacos[espaco] = null;
    ACESSORIOS.gravar(u, { ...a, espacos });
    const cheia = semEspaco(u, antes, r.mochila);
    if (cheia) {
      ACESSORIOS.gravar(u, a);
      return erro(cheia);
    }
    MOCHILAS.gravar(u, r.mochila);
    return { ok: true as const, frase: `${c.emoji} ${c.nome} voltou para a mochila.` };
  });
}

export const CONJUNTOS = 3;

/** Salva o que está equipado como o conjunto `n` (0 a 2). */
export function salvarConjunto(u: string, n: number): Resultado {
  const a = acessoriosDe(u);
  if (!(n >= 0 && n < CONJUNTOS)) return erro("Conjunto inválido.");
  if (!a.espacos.some(Boolean)) return erro("Equipe alguma coisa antes de salvar o conjunto.");
  const conjuntos = [...(a.conjuntos ?? [])];
  while (conjuntos.length <= n) conjuntos.push(null);
  conjuntos[n] = [...a.espacos];
  ACESSORIOS.gravar(u, { ...a, conjuntos });
  return { ok: true, frase: `Conjunto ${n + 1} salvo.` };
}

/** Troca para o conjunto `n`: o que está equipado volta para a mochila e o do conjunto sai dela (o que faltar fica vazio). */
export function usarConjunto(u: string, n: number): Resultado {
  const a = acessoriosDe(u);
  const alvo = a.conjuntos?.[n];
  if (!alvo) return erro("Esse conjunto está vazio: equipe e salve antes.");
  return transacao(() => {
    const antes = mochilaDe(u);
    let m = antes;
    for (const id of a.espacos) {
      if (!id) continue;
      const r = darDoCatalogo(m, id, 1);
      if (!r.ok) return erro(r.erro);
      m = r.mochila;
    }
    const espacos: (string | null)[] = [];
    const faltam: string[] = [];
    for (const id of alvo) {
      const x = id ? m.itens.find((i) => i.id === id) : null;
      if (!id) { espacos.push(null); continue; }
      if (!x) { espacos.push(null); faltam.push(itemPorId(id)?.nome ?? id); continue; }
      const r = remover(m, x.nome, 1);
      if (!r.ok) return erro(r.erro);
      m = r.mochila;
      espacos.push(id);
    }
    // Mede o espaço já com os acessórios novos (um de Corpo muda o tamanho da mochila); não coube, desfaz.
    ACESSORIOS.gravar(u, { ...a, espacos });
    const cheia = semEspaco(u, antes, m);
    if (cheia) {
      ACESSORIOS.gravar(u, a);
      return erro(cheia);
    }
    MOCHILAS.gravar(u, m);
    return { ok: true as const, frase: `Conjunto ${n + 1} equipado.${faltam.length ? ` Não estava na mochila: ${faltam.join(", ")}.` : ""}` };
  });
}

/** Os equipados com alguma sujeira. */
export const sujos = (u: string) => {
  const a = acessoriosDe(u);
  return equipados(u).filter((id) => sujeiraDe(a, id) > 0);
};
const zerar = (u: string, ids: string[]) => {
  const a = acessoriosDe(u);
  ACESSORIOS.gravar(u, { ...a, sujeira: { ...a.sujeira, ...Object.fromEntries(ids.map((id) => [id, 0])) } });
};

/** A moradia onde dá para limpar de graça agora (mora, está na cidade, Banheiro 2+, com luz), ou null. */
export const casaQueLimpa = (u: string) =>
  MORADIAS_.todos().map(([, m]) => m).find((m) => moraEm(u, m) && naCidade(u, m) && !semLuz(m) && nivelDo(m, "banheiro") >= BANHEIRO_QUE_LIMPA) ?? null;

export function limparEmCasa(u: string): Resultado {
  const ids = sujos(u);
  if (!ids.length) return erro("Seus acessórios já estão limpos.");
  if (!casaQueLimpa(u)) return erro(`Limpar em casa pede estar numa moradia sua (ou onde mora), na cidade dela, com 🚿 Banheiro nível ${BANHEIRO_QUE_LIMPA}+ e luz.`);
  zerar(u, ids);
  return { ok: true, frase: `${ids.length} acessório(s) limpo(s) em casa.` };
}

/** Na Lavanderia: M¥ 60 por peça suja, para o caixa dela. */
export function limparNaLavanderia(u: string, de: "carteira" | "banco"): Resultado {
  const ids = sujos(u);
  if (!ids.length) return erro("Seus acessórios já estão limpos.");
  const valor = PRECO_DA_LIMPEZA * ids.length;
  try {
    transacao(() => {
      mover(`${de}:${u}`, `empresa:${EMPRESA_DA_LAVANDERIA}`, valor, "compra", `Lavanderia: limpeza de ${ids.length} acessório(s)`);
      zerar(u, ids);
    });
  } catch (e) {
    if (e instanceof SemSaldo) return erro(`${e.message} A limpeza custa ${ienes(valor)}.`);
    throw e;
  }
  return { ok: true, frase: `${ids.length} acessório(s) limpo(s) por ${ienes(valor)}.` };
}

// ---------------- Telas ----------------

export async function telaAcessorios(u: string, cor: number, recado?: Recado, naLavanderia = false): Promise<Payload> {
  const a = acessoriosDe(u);
  // A imagem (src/ui/acessorios-imagem.ts) mostra os 3 espaços, o bônus de agora e a sujeira: o texto não repete.
  const png = await desenharAcessorios(cor, {
    titulo: `Acessórios de ${FICHAS.pegar(u)?.nome ?? "você"}`,
    sub: `o bônus soma no atributo em tudo ・ sujo (${SUJO}+), o bônus some até limpar`,
    espacos: a.espacos.map((id) => {
      const c = itemPorId(id);
      if (!id || !c?.acessorio) return null;
      const e = ESTILOS[c.acessorio.estilo];
      const t = TIERS_DE_ACESSORIO[c.acessorio.tier];
      return {
        emoji: c.emoji, nome: c.nome, tier: t.nome, raridade: t.raridade, marca: MARCAS[c.acessorio.estilo][c.acessorio.tier],
        estilo: { emoji: e.emoji, nome: e.nome }, bonus: `+${t.bonus} ${ATRIBUTO[e.atributo]}`, sujeira: sujeiraDe(a, id), sujo: estaSujo(a, id),
      };
    }),
    atributos: (Object.keys(ESTILOS) as (keyof typeof ESTILOS)[]).map((k) => ({ emoji: ESTILOS[k].emoji, nome: ATRIBUTO[ESTILOS[k].atributo], bonus: bonusDeAcessorios(u, ESTILOS[k].atributo) })),
    maximo: tetoDosAcessoriosDe(u, BONUS_MAXIMO), sujo: SUJO, // o Destino pode subir o teto (+4/+5)
    rodape: `Limpar: de graça em casa (🚿 Banheiro ${BANHEIRO_QUE_LIMPA}+, com luz) ou na Lavanderia Bolhas (Hanazono), ${ienes(PRECO_DA_LIMPEZA)} por peça`,
  });
  const mochila = mochilaDe(u).itens.filter((x) => itemPorId(x.id)?.acessorio);
  const casa = casaQueLimpa(u);
  const nSujos = sujos(u).length;
  const ocupados = a.espacos.map((id, n) => [id, n] as const).filter(([id]) => id);
  const cheio = a.espacos.every(Boolean);
  const descricao = `Acessórios: ${a.espacos.map((id) => itemPorId(id)?.nome ?? "vazio").join(", ")}`;
  return cartao(cor, [
    imagem("attachment://acessorios.webp", descricao),
    recado ? aviso(recado.tipo, recado.frase) : null,
    mochila.length ? menu("aces:equipar", cheio ? "🎀 Equipar (tire um antes: os 3 estão ocupados)" : "🎀 Equipar da mochila", mochila.slice(0, 25).map((x) => {
      const c = itemPorId(x.id)!;
      const t = TIERS_DE_ACESSORIO[c.acessorio!.tier];
      return { valor: x.nome, rotulo: x.nome, emoji: x.emoji ?? undefined, descricao: `${t.nome} ・ +${t.bonus} ${ATRIBUTO[ESTILOS[c.acessorio!.estilo].atributo]} ・ tem ${x.qtd}` };
    })) : texto("-# Nenhum acessório na mochila: compre no Shopping, na Boutique Harajuku, na Galeria Midōsuji..."),
    ocupados.length ? menu("aces:tirar", "↩️ Tirar um acessório (volta para a mochila)", ocupados.map(([id, n]) => ({ valor: String(n), rotulo: itemPorId(id)!.nome, emoji: itemPorId(id)!.emoji, descricao: `Espaço ${n + 1}` }))) : null,
    menu("aces:conj", "🧥 Conjuntos (trocar tudo com um clique)", Array.from({ length: CONJUNTOS }, (_, n) => {
      const c = a.conjuntos?.[n];
      const emojis = c?.filter(Boolean).map((id) => itemPorId(id)?.emoji ?? "🎀").join(" ");
      return [
        ...(c ? [{ valor: `usar:${n}`, rotulo: `Usar o conjunto ${n + 1}`, emoji: "🧥", descricao: emojis || "vazio" }] : []),
        { valor: `salvar:${n}`, rotulo: `Salvar o atual como conjunto ${n + 1}`, emoji: "💾", descricao: c ? `Substitui: ${emojis || "vazio"}` : "Espaço livre" },
      ];
    }).flat()),
    naLavanderia
      ? linha(
        botao({ id: "aces:lav:carteira", rotulo: nSujos ? `Limpar ${nSujos} (${ienes(PRECO_DA_LIMPEZA * nSujos)}) com a carteira` : "Nada para limpar", emoji: "💴", estilo: ButtonStyle.Success, desativado: !nSujos }),
        botao({ id: "aces:lav:banco", rotulo: "Com a conta", emoji: "🏦", desativado: !nSujos }),
        botaoDoPerfil(),
      )
      : linha(
        botao({ id: "aces:casa", rotulo: !nSujos ? "Tudo limpo" : casa ? "Limpar em casa (grátis)" : `Em casa: Banheiro ${BANHEIRO_QUE_LIMPA}+`, emoji: "🧼", estilo: ButtonStyle.Success, desativado: !casa || !nSujos }),
        botaoDoPerfil(),
      ),
  ], { anexos: [new AttachmentBuilder(png, { name: "acessorios.webp" })], efemera: true, modulo: "mochila" });
}

/** Trata `aces:*`. Devolve true se era nosso. */
export async function tratarAcessorios(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("aces:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu())) return true;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) return void (await i.reply(cartao("aviso", [aviso("info", "Você ainda não tem ficha aprovada.")], { efemera: true }))), true;
  const [, acao = "", ...resto] = id.split(":");
  const arg = resto.join(":");
  // Do cartão público (lavanderia) ou do perfil/mochila: resposta nova só para quem clicou; de uma tela só sua, edita.
  const publico = abreNovaMensagem(i); // o /mapa também: a tela dele não some
  if (publico) await i.deferReply({ flags: MessageFlags.Ephemeral });
  else await (i as MessageComponentInteraction).deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const res = (r: Resultado): Recado => (r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro });
  let recado: Recado | undefined;
  const lavanderia = acao === "lavanderia" || acao === "lav";
  if (acao === "equipar") recado = res(equipar(u, i.isStringSelectMenu() ? i.values[0] ?? "" : arg));
  else if (acao === "tirar" && i.isStringSelectMenu()) recado = res(tirar(u, Number(i.values[0])));
  else if (acao === "conj" && i.isStringSelectMenu()) {
    const [o = "", n = "0"] = (i.values[0] ?? "").split(":");
    recado = res(o === "usar" ? usarConjunto(u, Number(n)) : salvarConjunto(u, Number(n)));
  }
  else if (acao === "casa") recado = res(limparEmCasa(u));
  else if (acao === "lav" && (arg === "carteira" || arg === "banco")) recado = res(limparNaLavanderia(u, arg));
  await i.editReply(edicao(await telaAcessorios(u, cor, recado, lavanderia)));
  return true;
}
