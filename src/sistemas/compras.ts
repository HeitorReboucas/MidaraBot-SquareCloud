// Telas das LOJAS (economia, etapa 3). As regras ficam em lojas.ts.
//   - BALCÃO: o cartão do lugar fixado no canal (src/mensagens/lugares.ts) tem só o botão 🛒 Abrir loja (os produtos abrem só para quem clicou).
//     O bot refaz o cartão ao ligar (garantirPaineisDasLojas) e quando a equipe muda um preço.
//   - App MIDARAMARKET (/celular → 🛒): escolhe a loja e compra de longe (tier III+, conta, +10%; tier IV +5%).
//   - Telas efêmeras: a loja → o item (quantidade, de onde paga) → confirmar (valor por extenso).
//     No BALCÃO as três são imagens (pedido do dono, 27/11/2026; src/ui/loja-imagem.ts): a vitrine com as prateleiras, e o
//     item ao lado do cupom (orçamento e confirmação). As do app continuam como estão.
//
// IDs: loja:abrir (tela nova) | loja:app | loja:menu (menu de lojas do app) | loja:v:<empresa>:<b|a> (a loja)
//      loja:s:<empresa>:<via> (menu do item) | loja:i:<empresa>:<via>:<item>:<qtd> (o item)
//      loja:q:<empresa>:<via>:<item> (formulário da quantidade → lojaform:q:...)
//      loja:p:<empresa>:<via>:<item>:<qtd>:<c|b> (confirmar) | loja:c:... (comprar)

import { abreNovaMensagem } from "./mapa-mensagens.ts";
import { comAtalhoDoGuia } from "../guias/atalho.ts";
import { AttachmentBuilder, ButtonStyle, MessageFlags, type Guild, type Interaction, type MessageComponentInteraction, type ModalSubmitInteraction } from "discord.js";
import { colecao } from "../data/banco.ts";
import { empresaPorId, type Empresa } from "../data/empresas.ts";
import { lerEstado } from "../data/estado.ts";
import { RARIDADES, itemPorId } from "../data/itens.ts";
import { LOJAS, lojaDa } from "../data/lojas.ts";
import { TERMINAIS } from "./viagem.ts";
import { cartaoDoLugar, lugarDoCanal } from "../mensagens/lugares.ts";
import { COR, aviso, botao, cartao, divisoria, edicao, imagem, linha, menu, texto, tituloComIcone, type Cor, type Payload, type TipoAviso } from "../ui/container.ts";
import { desenharNota, desenharVitrine, type FormaDePagar, type LinhaDoCupom } from "../ui/loja-imagem.ts";
import { desenharLista, linhasDaLista } from "../ui/apps-imagem.ts";
import { anexos } from "../ui/icone.ts";
import { CIDADES, ESCOLAS } from "../data/cidades.ts";
import { barraDoApp, horaDeBrasilia, inicioValido, navegacao, rolagem } from "./celular/nav.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { saldoDe } from "./economia.ts";
import { sincronizarCelulares } from "./celular/cargo.ts";
import { FICHAS } from "./ficha/dados.ts";
import { IDADE_PARA_ALCOOL, TIER_DO_APP, taxaDaEntregaDe, comprar, conta, prateleira, tierDoCelular, type NaPrateleira, type Pagamento, type Via } from "./lojas.ts";
import { MAX_QTD, formularioDeQuantidade, ienes, ienesPorExtenso, porExtenso, quantidadeDoFormulario } from "./mochila.ts";
import { ehContaAdmin } from "./conta-admin.ts";

type Recado = { tipo: TipoAviso; frase: string };
const VIA: Record<string, Via> = { b: "balcao", a: "app" };
const LETRA: Record<Via, string> = { balcao: "b", app: "a" };
const PAGA: Record<string, Pagamento> = { c: "carteira", b: "banco" };
const LETRA_PAGA: Record<Pagamento, string> = { carteira: "c", banco: "b" };

/** A última compra de cada um em cada loja (id `${u}:${empresa}`): vira o botão 🔁 Comprar de novo. */
const ULTIMAS = colecao<{ item: string; qtd: number; pg: Pagamento }>("ultimas-compras");
function botaoDeRepetir(u: string, e: Empresa, via: Via) {
  const x = ULTIMAS.pegar(`${u}:${e.id}`);
  const p = x && prateleira(e.id).find((y) => y.id === x.item);
  if (!x || !p || (via === "app" && x.pg !== "banco")) return null;
  const pagar = conta(e.id, x.item, x.qtd, via, tierDoCelular(u), u).pagar;
  return linha(botao({
    id: `loja:c:${e.id}:${LETRA[via]}:${x.item}:${x.qtd}:${LETRA_PAGA[x.pg]}`, rotulo: `Comprar de novo: ${x.qtd}× ${p.item.nome} (${ienes(pagar)})`.slice(0, 80),
    emoji: "🔁", estilo: ButtonStyle.Primary, desativado: p.estoque < x.qtd || saldoDe(`${x.pg}:${u}`) < pagar,
  }));
}

/** Banner das concessionárias (pedido do dono: um por categoria de veículo). */
const BANNER_DA_LOJA: Record<string, string> = { motokaze: "motos", concessionaria: "carros", hangar: "luxo" };

/** A cor da cidade da loja (o canal é "<cidade>_<lugar>"). */
const corDa = (e: Empresa) => e.canal.split("_")[0] as Cor;
const canalDa = (e: Empresa) => lerEstado().canais[e.canal];
const mencao = (e: Empresa) => (canalDa(e) ? `<#${canalDa(e)}>` : e.nome);
const saldos = (u: string) => `-# 💴 Carteira **${ienes(saldoDe(`carteira:${u}`))}** ・ 🏦 Conta **${ienes(saldoDe(`banco:${u}`))}**`;

// ---------------- O balcão: o cartão do lugar, já fixado no canal ----------------
// Pedido do dono (25/11/2026): o botão 🛒 Abrir loja vai no CARTÃO DO LUGAR que o montar-servidor
// fixou no canal (src/mensagens/lugares.ts), não numa mensagem à parte.

/** Onde ficavam os painéis à parte da primeira versão (id = empresa): o bot apaga ao ligar. */
const PAINEIS_ANTIGOS = colecao<{ canal: string; mensagem: string }>("paineis-lojas");

/** Redesenha o cartão fixado de um lugar (chave do canal). Devolve se conseguiu. */
export async function atualizarCartaoDoLugar(guild: Guild, chave: string): Promise<boolean> {
  const canalId = lerEstado().canais[chave];
  const lugar = lugarDoCanal(chave);
  const msgId = lerEstado().mensagens[chave]?.at(-1); // o cartão do lugar é a última fixa do canal
  if (!canalId || !lugar || !msgId) return false;
  const canal = await guild.channels.fetch(canalId).catch(() => null);
  const msg = canal?.isTextBased() ? await canal.messages.fetch(msgId).catch(() => null) : null;
  if (!msg) return false;
  await msg.edit(edicao(await cartaoDoLugar(lugar.cidade, lugar.lugar)));
  return true;
}

/** Edita o cartão do lugar da loja (preços em dia). Devolve se conseguiu. */
export async function atualizarPainelDaLoja(guild: Guild, empresa: string): Promise<boolean> {
  const e = empresaPorId(empresa);
  return !!e && !!lojaDa(empresa) && atualizarCartaoDoLugar(guild, e.canal);
}

/**
 * Ao ligar: apaga os painéis à parte da primeira versão e redesenha os cartões das lojas (preços em dia) e das
 * bilheterias (o 🚃 Passe de trem saiu da loja da Estação para a bilheteria, 26/11/2026).
 */
export async function garantirPaineisDasLojas(guild: Guild): Promise<void> {
  for (const [empresa, p] of PAINEIS_ANTIGOS.todos()) {
    const canal = await guild.channels.fetch(p.canal).catch(() => null);
    if (canal?.isTextBased()) await canal.messages.delete(p.mensagem).catch(() => {});
    PAINEIS_ANTIGOS.apagar(empresa);
  }
  const canais = new Set([...LOJAS.flatMap((l) => empresaPorId(l.empresa)?.canal ?? []), ...Object.keys(TERMINAIS)]);
  for (const c of canais) await atualizarCartaoDoLugar(guild, c).catch((err) => console.error(`Cartão do lugar ${c}:`, err));
}

// ---------------- App MiMarket ----------------

const nomeDaCidade = (e: Empresa) => [...CIDADES, ...ESCOLAS].find((c) => c.chave === e.canal.split("_")[0])?.nome ?? "";
const png = (b: Buffer) => [new AttachmentBuilder(b, { name: "app.png" })];
const ate = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

/** O app (imagem de celular): as lojas da cidade, com rolagem. Só no celular tier III+. */
async function telaAppSemAtalho(u: string, cor: number, inicio = 0, recado?: Recado): Promise<Payload> {
  const pode = tierDoCelular(u) >= TIER_DO_APP;
  const lojas = LOJAS.map((l) => empresaPorId(l.empresa)!);
  const janela = linhasDaLista({ resumo: true, rotulo: true });
  const i = inicioValido(inicio, lojas.length, janela);
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MiMarket", emoji: "🛒" }, "Tudo o que a cidade vende", {
    resumo: [{ rotulo: "Na sua conta", valor: ienes(saldoDe(`banco:${u}`)) }, { rotulo: "Entrega", valor: `+${taxaDaEntregaDe(tierDoCelular(u), u) * 100}%` }],
    rotulo: `Lojas ・ ${i + 1}-${Math.min(lojas.length, i + janela)} de ${lojas.length}`,
    linhas: lojas.slice(i, i + janela).map((e) => {
      const itens = prateleira(e.id);
      const vazia = itens.every((p) => !p.estoque);
      // O "desde M¥" vai na linha de baixo: na direita ele roubava o espaço do nome da loja ("Cafeteria Sa…").
      return { emoji: e.emoji, titulo: e.nome, sub: `${nomeDaCidade(e)} ・ ${vazia ? "esgotada" : `desde ${ienes(Math.min(...itens.map((p) => p.preco)))}`}`, apagada: vazia };
    }),
    posicao: { inicio: i, total: lojas.length },
  });
  return cartao(cor, [
    imagem("attachment://app.png", "MiMarket: lojas"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto(pode
      ? "-# 📦 Mesmo preço do balcão + entrega, pago pela **conta** do MiBank. No balcão (o cartão fixado no canal da loja) não tem entrega e dá para pagar com a carteira."
      : "-# 📵 O MiMarket é um app de **celular tier III ou IV**. Sem ele, compre no balcão: o painel fica fixado no canal de cada loja."),
    // O menu segue a rolagem (as lojas passam de 25, o teto de um menu do Discord).
    pode ? menu("loja:menu", "🏬 Escolha a loja", lojas.slice(i, i + janela).map((e) => ({
      valor: e.id, rotulo: e.nome, emoji: e.emoji, descricao: prateleira(e.id).map((p) => p.item.nome).join(", ").slice(0, 100),
    }))) : null,
    rolagem("loja:l", i, lojas.length, janela, Math.max(1, janela - 2)),
    navegacao(null, ...(pode ? [botao({ id: "cel:anuncio", rotulo: "Classificados", emoji: "📢", estilo: ButtonStyle.Primary })] : [])),
  ], { anexos: png(img), efemera: true, modulo: "celular" });
}

/** A prateleira de uma loja no app (imagem), com rolagem. */
async function telaLojaNoApp(u: string, e: Empresa, cor: number, inicio = 0, recado?: Recado): Promise<Payload> {
  const itens = prateleira(e.id);
  const janela = linhasDaLista({ resumo: true, rotulo: true });
  const i = inicioValido(inicio, itens.length, janela);
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: e.nome, emoji: e.emoji }, `MiMarket ・ ${nomeDaCidade(e)}`, {
    resumo: [{ rotulo: "Na sua conta", valor: ienes(saldoDe(`banco:${u}`)) }, { rotulo: "Entrega", valor: `+${taxaDaEntregaDe(tierDoCelular(u), u) * 100}%` }],
    rotulo: `Produtos ・ ${itens.length}`,
    linhas: itens.slice(i, i + janela).map((p) => ({
      emoji: p.item.emoji, titulo: p.item.nome, sub: p.estoque ? `${p.estoque} em estoque ・ ${ate(p.item.efeito, 60)}` : "Esgotado: volta quando a loja repuser",
      direita: ienes(p.preco), corDireita: "#3F8F5A", apagada: !p.estoque,
    })),
    posicao: { inicio: i, total: itens.length },
  });
  return cartao(cor, [
    imagem("attachment://app.png", e.nome),
    recado ? aviso(recado.tipo, recado.frase) : null,
    menu(`loja:s:${e.id}:a`, "🛒 O que vai levar?", itens.map((p) => ({
      valor: p.id, rotulo: `${p.item.nome} ・ ${ienes(p.preco)}`.slice(0, 100), emoji: p.item.emoji,
      descricao: (p.estoque ? `${p.estoque} em estoque ・ ${p.item.efeito}` : "Esgotado").slice(0, 100),
    }))),
    botaoDeRepetir(u, e, "app"),
    rolagem(`loja:pl:${e.id}`, i, itens.length, janela, Math.max(1, janela - 2)),
    navegacao({ id: "loja:app", rotulo: "Lojas" }),
  ], { anexos: png(img), efemera: true, modulo: "celular" });
}

// ---------------- O balcão em imagem (src/ui/loja-imagem.ts) ----------------

/** A cor da cidade da loja em número (a imagem não conhece os nomes de cor). */
const corDaLojaEmNumero = (e: Empresa) => { const c = corDa(e); return typeof c === "number" ? c : COR[c] ?? COR.personagens; };
const webp = (b: Buffer, nome: string) => new AttachmentBuilder(b, { name: nome });
const menorDeIdade = (u: string, p: NaPrateleira) => !!p.item.alcool && !ehContaAdmin(u) && (FICHAS.pegar(u)?.idade ?? 0) < IDADE_PARA_ALCOOL;
const saldosDaImagem = (u: string) => [
  { emoji: "💴", texto: ienes(saldoDe(`carteira:${u}`)) }, { emoji: "🏦", texto: ienes(saldoDe(`banco:${u}`)) },
];
const balcao = (e: Empresa) => `No balcão ・ ${nomeDaCidade(e)}`;

/** O cupom: quantidade, preço de cada e, se o traço da raça ou um Dote mudou o preço, a diferença (o total sai de `conta`). */
function linhasDoCupom(u: string, e: Empresa, p: NaPrateleira, q: number, como: "orcamento" | "confirmar"): LinhaDoCupom[] {
  const { total } = conta(e.id, p.id, q, "balcao", tierDoCelular(u), u);
  const cheio = p.preco * q;
  const traco = total - cheio;
  return [
    ...(como === "orcamento"
      ? [{ rotulo: "Quantidade", valor: q.toLocaleString("pt-BR") }, { rotulo: "Preço de cada", valor: ienes(p.preco) }]
      : [{ rotulo: p.item.nome, valor: `${q.toLocaleString("pt-BR")} × ${ienes(p.preco)}` }]),
    ...(traco ? [{ rotulo: traco > 0 ? "Traço da raça" : "Desconto (traços e dotes)", valor: `${traco > 0 ? "+" : "−"}${ienes(Math.abs(traco))}` }] : []),
  ];
}

/** Carteira ou conta: o saldo, o que sobra (ou o que falta) e se dá para pagar. */
function formaDePagar(u: string, pg: Pagamento, pagar: number, escolhida = false): FormaDePagar {
  const saldo = saldoDe(`${pg}:${u}`);
  const da = saldo >= pagar;
  return {
    emoji: pg === "banco" ? "🏦" : "💴", rotulo: pg === "banco" ? "Conta do MiBank" : "Carteira", saldo: ienes(saldo),
    depois: da ? ienes(saldo - pagar) : `faltam ${ienes(pagar - saldo)}`, da, escolhida,
  };
}

/** O item ao lado do cupom (no balcão). */
async function imagemDaNota(u: string, e: Empresa, p: NaPrateleira, q: number, como: "orcamento" | "confirmar", pg?: Pagamento): Promise<Buffer> {
  const { pagar } = conta(e.id, p.id, q, "balcao", tierDoCelular(u), u);
  const bloqueado = menorDeIdade(u, p);
  return desenharNota(corDaLojaEmNumero(e), {
    modo: como,
    loja: { emoji: e.emoji, nome: e.nome, sub: como === "confirmar" ? `Retirada no balcão ・ ${nomeDaCidade(e)}` : balcao(e) },
    item: {
      emoji: p.item.emoji, nome: p.item.nome, efeito: p.item.efeito, raridade: p.item.raridade, raridadeNome: RARIDADES[p.item.raridade].nome,
      estoque: p.estoque, adulto: !!p.item.alcool,
    },
    linhas: linhasDoCupom(u, e, p, q, como),
    total: ienes(pagar),
    ...(como === "confirmar" ? { extenso: `${porExtenso(pagar)} Mi-Yens`, rodape: "O item vai direto para a sua mochila." } : {}),
    pagamentos: pg ? [formaDePagar(u, pg, pagar, true)] : (["carteira", "banco"] as const).map((x) => formaDePagar(u, x, pagar)),
    ...(bloqueado ? { bloqueio: `Bebida alcoólica: só para quem tem ${IDADE_PARA_ALCOOL} anos ou mais.` } : {}),
  });
}

// ---------------- A loja, o item e a confirmação ----------------

export async function telaLoja(u: string, e: Empresa, via: Via, recado?: Recado, cor = 0xd9659f): Promise<Payload> {
  if (via === "app") return telaLojaNoApp(u, e, cor, 0, recado);
  const itens = prateleira(e.id);
  const v = LETRA[via];
  // A vitrine (fachada, prateleiras, preço, estoque, saldos) é a imagem: o texto não repete.
  const vitrine = await desenharVitrine(corDaLojaEmNumero(e), {
    emoji: e.emoji, nome: e.nome, sub: balcao(e), saldos: saldosDaImagem(u),
    produtos: itens.map((p) => ({
      emoji: p.item.emoji, nome: p.item.nome, preco: ienes(p.preco), estoque: p.estoque, raridade: p.item.raridade,
      adulto: !!p.item.alcool, bloqueado: menorDeIdade(u, p),
    })),
  });
  const descricao = `${e.nome}: ${itens.map((p) => `${p.item.nome} ${ienes(p.preco)}${p.estoque ? "" : " (esgotado)"}`).join(", ")}`.slice(0, 1000);
  return cartao(corDa(e), [
    imagem("attachment://vitrine.webp", descricao),
    recado ? aviso(recado.tipo, recado.frase) : null,
    menu(`loja:s:${e.id}:${v}`, "🛒 O que vai levar?", itens.map((p) => ({
      valor: p.id, rotulo: `${p.item.nome} ・ ${ienes(p.preco)}`.slice(0, 100), emoji: p.item.emoji,
      descricao: (p.estoque ? `${p.estoque} em estoque ・ ${p.item.efeito}` : "Esgotado").slice(0, 100),
    }))),
    botaoDeRepetir(u, e, via),
  ], { anexos: [webp(vitrine, "vitrine.webp")], efemera: true, modulo: "colecao", banner: BANNER_DA_LOJA[e.id] ?? null });
}

export async function telaItem(u: string, e: Empresa, via: Via, id: string, qtd: number, recado?: Recado): Promise<Payload> {
  const p = prateleira(e.id).find((x) => x.id === id);
  if (!p) return telaLoja(u, e, via, { tipo: "erro", frase: "Essa loja não vende esse item." });
  const a = anexos();
  const q = Math.max(1, Math.min(qtd, Math.max(1, p.estoque)));
  const { total, entrega, pagar } = conta(e.id, id, q, via, tierDoCelular(u), u);
  const base = `loja:i:${e.id}:${LETRA[via]}:${id}`;
  const pagar_ = (pg: Pagamento, rotulo: string, emoji: string) => botao({
    id: `loja:p:${e.id}:${LETRA[via]}:${id}:${q}:${LETRA_PAGA[pg]}`, rotulo, emoji, estilo: ButtonStyle.Success,
    desativado: !p.estoque || saldoDe(`${pg}:${u}`) < pagar,
  });
  const bloqueado = menorDeIdade(u, p);
  const app = via === "app";
  const botoesDaQuantidade = linha(
    botao({ id: `${base}:${q - 1}`, rotulo: "Menos", emoji: "➖", desativado: q <= 1 }),
    botao({ id: `${base}:${q + 1}`, rotulo: "Mais", emoji: "➕", desativado: q >= p.estoque }),
    botao({ id: `loja:q:${e.id}:${LETRA[via]}:${id}`, rotulo: "Digitar", emoji: "✏️", desativado: !p.estoque }),
  );
  if (!app) {
    // No balcão: o item e o cupom (quantidade, total, carteira e conta com o que sobra) em imagem.
    const nota = await imagemDaNota(u, e, p, q, "orcamento");
    return cartao(corDa(e), [
      imagem("attachment://nota.webp", `${q}× ${p.item.nome}: ${ienes(pagar)}`),
      recado ? aviso(recado.tipo, recado.frase) : null,
      botoesDaQuantidade,
      bloqueado ? null : linha(pagar_("carteira", "Pagar com a carteira", "💴"), pagar_("banco", "Pagar com a conta", "🏦")),
      linha(botao({ id: `loja:v:${e.id}:b`, rotulo: "Voltar", emoji: "↩️" })),
    ], { anexos: [webp(nota, "nota.webp")], efemera: true, modulo: "colecao", banner: BANNER_DA_LOJA[e.id] ?? null });
  }
  return cartao(corDa(e), [
    app ? barraDoApp("MiMarket", e.nome) : null,
    tituloComIcone(await a.icone(p.item.emoji), p.item.emoji, p.item.nome, `${e.nome} ・ ${ienes(p.preco)} cada`, "brilho", `-# ${p.item.efeito}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    bloqueado ? aviso("bloqueio", `Bebida alcoólica: só para quem tem ${IDADE_PARA_ALCOOL} anos ou mais.`) : null,
    divisoria(),
    texto([
      `🔢 Quantidade: **${q}** ・ 📦 ${p.estoque ? `${p.estoque} em estoque` : "esgotado"}`,
      `🧾 ${ienes(total)}${entrega ? ` + ${ienes(entrega)} de entrega` : ""} = **${ienes(pagar)}**`,
      saldos(u),
    ].join("\n")),
    divisoria(),
    botoesDaQuantidade,
    bloqueado ? null : via === "app"
      ? linha(pagar_("banco", "Pagar com a conta", "🏦"))
      : linha(pagar_("carteira", "Pagar com a carteira", "💴"), pagar_("banco", "Pagar com a conta", "🏦")),
    app ? navegacao({ id: `loja:v:${e.id}:a`, rotulo: "Voltar" }) : linha(botao({ id: `loja:v:${e.id}:b`, rotulo: "Voltar", emoji: "↩️" })),
  ], { anexos: a.lista, efemera: true, modulo: "colecao", banner: app ? null : BANNER_DA_LOJA[e.id] ?? null });
}

export async function telaConfirmar(u: string, e: Empresa, via: Via, id: string, qtd: number, pg: Pagamento): Promise<Payload> {
  const item = itemPorId(id)!;
  const a = anexos();
  const { pagar, entrega } = conta(e.id, id, qtd, via, tierDoCelular(u), u);
  const sufixo = `${e.id}:${LETRA[via]}:${id}:${qtd}:${LETRA_PAGA[pg]}`;
  const app = via === "app";
  const p = prateleira(e.id).find((x) => x.id === id);
  if (!app && p) {
    // No balcão: o cupom com o total por extenso e de onde sai (com o que sobra) em imagem.
    const nota = await imagemDaNota(u, e, p, qtd, "confirmar", pg);
    return cartao(corDa(e), [
      imagem("attachment://nota.webp", `Comprar ${qtd}× ${item.nome} por ${ienesPorExtenso(pagar)}`),
      linha(
        botao({ id: `loja:c:${sufixo}`, rotulo: "Confirmar compra", emoji: "✅", estilo: ButtonStyle.Success }),
        botao({ id: `loja:i:${e.id}:${LETRA[via]}:${id}:${qtd}`, rotulo: "Voltar", emoji: "↩️" }),
      ),
    ], { anexos: [webp(nota, "nota.webp")], efemera: true, modulo: "colecao" });
  }
  return cartao(corDa(e), [
    app ? barraDoApp("MiMarket", e.nome) : null,
    tituloComIcone(await a.icone(item.emoji), item.emoji, `Comprar ${qtd}× ${item.nome}?`, e.nome, "brilho"),
    divisoria(),
    texto([
      `💳 **${ienesPorExtenso(pagar)}**${entrega ? ` (com ${ienes(entrega)} de entrega)` : ""}`,
      `Sai da sua **${pg === "banco" ? "conta do MiBank" : "carteira"}** ・ o item vai para a 🎒 mochila`,
      via === "app" ? `-# Entrega em casa: o item chega na hora.` : `-# Retirada no balcão: ${mencao(e)}.`,
    ].join("\n")),
    divisoria(),
    app
      ? linha(botao({ id: `loja:c:${sufixo}`, rotulo: "Confirmar compra", emoji: "✅", estilo: ButtonStyle.Success }))
      : linha(
        botao({ id: `loja:c:${sufixo}`, rotulo: "Confirmar compra", emoji: "✅", estilo: ButtonStyle.Success }),
        botao({ id: `loja:i:${e.id}:${LETRA[via]}:${id}:${qtd}`, rotulo: "Voltar", emoji: "↩️" }),
      ),
    app ? navegacao({ id: `loja:i:${e.id}:a:${id}:${qtd}`, rotulo: "Voltar" }) : null,
  ], { anexos: a.lista, efemera: true, modulo: "colecao" });
}

// ---------------- Cliques ----------------

/** Quem está no meio de uma compra (dois cliques rápidos não compram duas vezes). */
const comprando = new Set<string>();

/** Trata `loja:*` e `lojaform:*`. Devolve true se era nosso. */
export async function tratarLoja(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("loja:") && !id.startsWith("lojaform:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu() || i.isModalSubmit())) return false;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) {
    await i.reply(cartao("aviso", [aviso("info", "Você ainda não tem ficha aprovada.")], { efemera: true, modulo: "colecao" }));
    return true;
  }
  const [prefixo, acao = "", emp = "", v = "", item = "", n = "", pg = ""] = id.split(":");
  const e = empresaPorId(emp);
  const via = VIA[v] ?? "balcao";
  // Quantidade digitada: o formulário abre sem adiar a resposta.
  if (prefixo === "loja" && acao === "q" && i.isButton() && e) {
    const p = prateleira(e.id).find((x) => x.id === item);
    if (p?.estoque) return void (await i.showModal(formularioDeQuantidade(`lojaform:q:${e.id}:${v}:${item}`, `Quantos ${p.item.nome}?`, { max: Math.min(p.estoque, MAX_QTD), ajuda: `${p.estoque} em estoque.` }))), true;
  }
  // O painel fixado é público: a tela abre só para quem clicou. Dentro da tela efêmera, edita ela.
  // Do cartão fixado ou do /mapa: tela nova só para quem clicou (o mapa não some); de uma tela só sua, no lugar.
  const publico = abreNovaMensagem(i);
  if (publico || acao === "abrir") await i.deferReply({ flags: MessageFlags.Ephemeral });
  else await (i as MessageComponentInteraction | ModalSubmitInteraction).deferUpdate();
  const mostrar = async (p: Payload) => void (await i.editReply(edicao(p)));
  const cor = await corDoUsuario(i.guild, u);

  if (acao === "app" || acao === "abrir") return void (await mostrar(await telaApp(u, cor))), true;
  if (acao === "l") return void (await mostrar(await telaApp(u, cor, Number(emp)))), true;
  if (acao === "menu" && i.isStringSelectMenu()) {
    const escolhida = empresaPorId(i.values[0]);
    return void (await mostrar(escolhida && tierDoCelular(u) >= TIER_DO_APP ? await telaLojaNoApp(u, escolhida, cor) : await telaApp(u, cor))), true;
  }
  if (!e || !lojaDa(e.id)) return void (await mostrar(await telaApp(u, cor, 0, { tipo: "erro", frase: "Essa loja não existe mais." }))), true;
  if ((via === "app" || acao === "pl") && tierDoCelular(u) < TIER_DO_APP) return void (await mostrar(await telaApp(u, cor))), true;
  if (acao === "pl") return void (await mostrar(await telaLojaNoApp(u, e, cor, Number(v)))), true;

  if (prefixo === "lojaform" && i.isModalSubmit()) {
    const p = prateleira(e.id).find((x) => x.id === item);
    const q = p ? quantidadeDoFormulario(i, Math.max(1, p.estoque)) : null;
    return void (await mostrar(await telaItem(u, e, via, item, q ?? 1, q ? undefined : { tipo: "erro", frase: `Digite um número de 1 a ${p?.estoque ?? 1}.` }))), true;
  }
  switch (acao) {
    case "v": await mostrar(await telaLoja(u, e, via, undefined, cor)); break;
    case "s": if (i.isStringSelectMenu()) await mostrar(await telaItem(u, e, via, i.values[0] ?? "", 1)); break;
    case "i": await mostrar(await telaItem(u, e, via, item, Number(n) || 1)); break;
    case "p": await mostrar(await telaConfirmar(u, e, via, item, Number(n) || 1, PAGA[pg] ?? "carteira")); break;
    case "c": {
      if (comprando.has(u)) break;
      comprando.add(u);
      try {
        const r = comprar(u, e.id, item, Number(n) || 1, via, PAGA[pg] ?? "carteira");
        // Comprou celular: já libera a 📱 MIHUB (o cargo do celular).
        if (r.ok && r.item.tier && i.guild) await sincronizarCelulares(i.guild, u).catch(() => 0);
        if (r.ok) ULTIMAS.gravar(`${u}:${e.id}`, { item, qtd: r.qtd, pg: PAGA[pg] ?? "carteira" });
        await mostrar(r.ok
          ? await telaLoja(u, e, via, { tipo: "sucesso", frase: `Comprou **${r.qtd}× ${r.item.nome}** por ${ienes(r.pago)}. Já está na sua 🎒 mochila!${r.brinde ? ` 🍀 Que sorte: o balcão deu **+1 ${r.item.nome}** de brinde!` : ""}` }, cor)
          : await telaItem(u, e, via, item, Number(n) || 1, { tipo: "erro", frase: r.erro }));
      } finally {
        comprando.delete(u);
      }
      break;
    }
  }
  return true;
}

// A tela inicial do app é UMA só (pedido do dono, 01/12/2026): com o ❓ Como funciona venha de onde vier (menu de apps,
// Voltar, depois de uma ação). O Voltar do guia é `cel:app:<app>`.
export async function telaApp(u: string, cor: number, inicio = 0, recado?: Recado): Promise<Payload> {
  return comAtalhoDoGuia(await telaAppSemAtalho(u, cor, inicio, recado), "lojas", "cel:app:market");
}
