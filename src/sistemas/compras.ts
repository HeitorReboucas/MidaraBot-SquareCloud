// Telas das LOJAS (economia, etapa 3). As regras ficam em lojas.ts.
//   - BALCÃO: o cartão do lugar fixado no canal (src/mensagens/lugares.ts) mostra itens e preços + 🛒 Comprar.
//     O bot atualiza os preços ao ligar (garantirPaineisDasLojas) e quando a equipe muda um preço.
//   - App MIDARAMARKET (/celular → 🛒): escolhe a loja e compra de longe (tier III+, conta, +10%; tier IV +5%).
//   - Telas efêmeras: a loja → o item (quantidade, de onde paga) → confirmar (valor por extenso).
//
// IDs: loja:abrir (tela nova) | loja:app | loja:menu (menu de lojas do app) | loja:v:<empresa>:<b|a> (a loja)
//      loja:s:<empresa>:<via> (menu do item) | loja:i:<empresa>:<via>:<item>:<qtd> (o item)
//      loja:q:<empresa>:<via>:<item> (formulário da quantidade → lojaform:q:...)
//      loja:p:<empresa>:<via>:<item>:<qtd>:<c|b> (confirmar) | loja:c:... (comprar)

import { ButtonStyle, MessageFlags, type Guild, type Interaction, type MessageComponentInteraction, type ModalSubmitInteraction } from "discord.js";
import { colecao } from "../data/banco.ts";
import { empresaPorId, type Empresa } from "../data/empresas.ts";
import { lerEstado } from "../data/estado.ts";
import { itemPorId } from "../data/itens.ts";
import { LOJAS, lojaDa } from "../data/lojas.ts";
import { cartaoDoLugar, lugarDoCanal } from "../mensagens/lugares.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, menu, rodape, texto, tituloComIcone, type Cor, type Payload, type TipoAviso } from "../ui/container.ts";
import { anexos } from "../ui/icone.ts";
import { saldoDe } from "./economia.ts";
import { sincronizarCelulares } from "./celular/cargo.ts";
import { FICHAS } from "./ficha/dados.ts";
import { IDADE_PARA_ALCOOL, TIER_DO_APP, taxaDaEntrega, comprar, conta, prateleira, tierDoCelular, type Pagamento, type Via } from "./lojas.ts";
import { MAX_QTD, formularioDeQuantidade, ienes, ienesPorExtenso, quantidadeDoFormulario } from "./mochila.ts";

type Recado = { tipo: TipoAviso; frase: string };
const VIA: Record<string, Via> = { b: "balcao", a: "app" };
const LETRA: Record<Via, string> = { balcao: "b", app: "a" };
const PAGA: Record<string, Pagamento> = { c: "carteira", b: "banco" };
const LETRA_PAGA: Record<Pagamento, string> = { carteira: "c", banco: "b" };

/** Banner das concessionárias (pedido do dono: um por categoria de veículo). */
const BANNER_DA_LOJA: Record<string, string> = { motokaze: "motos", concessionaria: "carros", hangar: "luxo" };

/** A cor da cidade da loja (o canal é "<cidade>_<lugar>"). */
const corDa = (e: Empresa) => e.canal.split("_")[0] as Cor;
const canalDa = (e: Empresa) => lerEstado().canais[e.canal];
const mencao = (e: Empresa) => (canalDa(e) ? `<#${canalDa(e)}>` : e.nome);
const saldos = (u: string) => `-# 💴 Carteira **${ienes(saldoDe(`carteira:${u}`))}** ・ 🏦 Conta **${ienes(saldoDe(`banco:${u}`))}**`;

// ---------------- O balcão: o cartão do lugar, já fixado no canal ----------------
// Pedido do dono (25/11/2026): o botão 🛒 Comprar e os itens vão no CARTÃO DO LUGAR que o montar-servidor
// fixou no canal (src/mensagens/lugares.ts), não numa mensagem à parte.

/** Onde ficavam os painéis à parte da primeira versão (id = empresa): o bot apaga ao ligar. */
const PAINEIS_ANTIGOS = colecao<{ canal: string; mensagem: string }>("paineis-lojas");

/** Edita o cartão do lugar da loja (preços em dia). Devolve se conseguiu. */
export async function atualizarPainelDaLoja(guild: Guild, empresa: string): Promise<boolean> {
  const e = empresaPorId(empresa);
  const canalId = e && canalDa(e);
  const lugar = e && lugarDoCanal(e.canal);
  const msgId = e && lerEstado().mensagens[e.canal]?.at(-1); // o cartão do lugar é a última fixa do canal
  if (!e || !canalId || !lugar || !msgId || !lojaDa(empresa)) return false;
  const canal = await guild.channels.fetch(canalId).catch(() => null);
  const msg = canal?.isTextBased() ? await canal.messages.fetch(msgId).catch(() => null) : null;
  if (!msg) return false;
  await msg.edit(edicao(await cartaoDoLugar(lugar.cidade, lugar.lugar)));
  return true;
}

/** Ao ligar: apaga os painéis à parte da primeira versão e põe os preços em dia nos cartões. */
export async function garantirPaineisDasLojas(guild: Guild): Promise<void> {
  for (const [empresa, p] of PAINEIS_ANTIGOS.todos()) {
    const canal = await guild.channels.fetch(p.canal).catch(() => null);
    if (canal?.isTextBased()) await canal.messages.delete(p.mensagem).catch(() => {});
    PAINEIS_ANTIGOS.apagar(empresa);
  }
  for (const l of LOJAS) await atualizarPainelDaLoja(guild, l.empresa).catch((err) => console.error(`Cartão da loja ${l.empresa}:`, err));
}

// ---------------- App MidaraMarket ----------------

export async function telaApp(u: string, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const pode = tierDoCelular(u) >= TIER_DO_APP;
  const opcoes = LOJAS.map((l) => empresaPorId(l.empresa)!).map((e) => ({
    valor: e.id, rotulo: e.nome, emoji: e.emoji,
    descricao: prateleira(e.id).map((p) => p.item.nome).join(", ").slice(0, 100),
  }));
  return cartao("personagens", [
    tituloComIcone(await a.icone("🛒"), "🛒", "MidaraMarket", `${LOJAS.length} lojas da cidade, entrega em casa`, "brilho", saldos(u)),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(pode
      ? `📦 Mesmo preço do balcão, mais **${taxaDaEntrega(tierDoCelular(u)) * 100}% de entrega** (o top de linha paga 5%). Paga pela **conta** do MiBank (MidaraPay).\n-# Indo até a loja (o painel fixado no canal dela) não tem entrega e dá para pagar com a carteira.`
      : `📵 O MidaraMarket é um app de **celular tier III ou IV**.\n-# Sem ele, compre no balcão: o painel fica fixado no canal de cada loja.`),
    rodape("Tudo o que a cidade vende, na palma da mão", "comida", u),
    pode ? menu("loja:menu", "🏬 Escolha a loja", opcoes) : null,
    pode ? linha(botao({ id: "cel:anuncio", rotulo: "Classificados", emoji: "📢" })) : null,
  ], { banner: "lojas", anexos: a.lista, efemera: true, modulo: "colecao" });
}

// ---------------- A loja, o item e a confirmação ----------------

async function telaLoja(u: string, e: Empresa, via: Via, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const itens = prateleira(e.id);
  const v = LETRA[via];
  return cartao(corDa(e), [
    tituloComIcone(await a.icone(e.emoji), e.emoji, e.nome, via === "app" ? `MidaraMarket ・ entrega +${taxaDaEntrega(tierDoCelular(u)) * 100}%` : "No balcão", "brilho", saldos(u)),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(itens.map((p) => `${p.item.emoji} **${p.item.nome}** ・ ${ienes(p.preco)} ・ ${p.estoque ? `📦 ${p.estoque}` : "❌ esgotado"}`).join("\n")),
    divisoria(),
    menu(`loja:s:${e.id}:${v}`, "🛒 O que vai levar?", itens.map((p) => ({
      valor: p.id, rotulo: `${p.item.nome} ・ ${ienes(p.preco)}`.slice(0, 100), emoji: p.item.emoji,
      descricao: (p.estoque ? `${p.estoque} em estoque ・ ${p.item.efeito}` : "Esgotado").slice(0, 100),
    }))),
    via === "app" ? linha(botao({ id: "loja:app", rotulo: "Outras lojas", emoji: "↩️" })) : null,
  ], { anexos: a.lista, efemera: true, modulo: "colecao", banner: BANNER_DA_LOJA[e.id] ?? null });
}

async function telaItem(u: string, e: Empresa, via: Via, id: string, qtd: number, recado?: Recado): Promise<Payload> {
  const p = prateleira(e.id).find((x) => x.id === id);
  if (!p) return telaLoja(u, e, via, { tipo: "erro", frase: "Essa loja não vende esse item." });
  const a = anexos();
  const q = Math.max(1, Math.min(qtd, Math.max(1, p.estoque)));
  const { total, entrega, pagar } = conta(e.id, id, q, via, tierDoCelular(u));
  const base = `loja:i:${e.id}:${LETRA[via]}:${id}`;
  const pagar_ = (pg: Pagamento, rotulo: string, emoji: string) => botao({
    id: `loja:p:${e.id}:${LETRA[via]}:${id}:${q}:${LETRA_PAGA[pg]}`, rotulo, emoji, estilo: ButtonStyle.Success,
    desativado: !p.estoque || saldoDe(`${pg}:${u}`) < pagar,
  });
  const menorDeIdade = p.item.alcool && (FICHAS.pegar(u)?.idade ?? 0) < IDADE_PARA_ALCOOL;
  return cartao(corDa(e), [
    tituloComIcone(await a.icone(p.item.emoji), p.item.emoji, p.item.nome, `${e.nome} ・ ${ienes(p.preco)} cada`, "brilho", `-# ${p.item.efeito}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    menorDeIdade ? aviso("bloqueio", `Bebida alcoólica: só para quem tem ${IDADE_PARA_ALCOOL} anos ou mais.`) : null,
    divisoria(),
    texto([
      `🔢 Quantidade: **${q}** ・ 📦 ${p.estoque ? `${p.estoque} em estoque` : "esgotado"}`,
      `🧾 ${ienes(total)}${entrega ? ` + ${ienes(entrega)} de entrega` : ""} = **${ienes(pagar)}**`,
      saldos(u),
    ].join("\n")),
    divisoria(),
    linha(
      botao({ id: `${base}:${q - 1}`, rotulo: "Menos", emoji: "➖", desativado: q <= 1 }),
      botao({ id: `${base}:${q + 1}`, rotulo: "Mais", emoji: "➕", desativado: q >= p.estoque }),
      botao({ id: `loja:q:${e.id}:${LETRA[via]}:${id}`, rotulo: "Digitar", emoji: "✏️", desativado: !p.estoque }),
    ),
    menorDeIdade ? null : via === "app"
      ? linha(pagar_("banco", "Pagar com a conta", "🏦"))
      : linha(pagar_("carteira", "Pagar com a carteira", "💴"), pagar_("banco", "Pagar com a conta", "🏦")),
    linha(botao({ id: `loja:v:${e.id}:${LETRA[via]}`, rotulo: "Voltar", emoji: "↩️" })),
  ], { anexos: a.lista, efemera: true, modulo: "colecao", banner: BANNER_DA_LOJA[e.id] ?? null });
}

async function telaConfirmar(u: string, e: Empresa, via: Via, id: string, qtd: number, pg: Pagamento): Promise<Payload> {
  const item = itemPorId(id)!;
  const a = anexos();
  const { pagar, entrega } = conta(e.id, id, qtd, via, tierDoCelular(u));
  const sufixo = `${e.id}:${LETRA[via]}:${id}:${qtd}:${LETRA_PAGA[pg]}`;
  return cartao(corDa(e), [
    tituloComIcone(await a.icone(item.emoji), item.emoji, `Comprar ${qtd}× ${item.nome}?`, e.nome, "brilho"),
    divisoria(),
    texto([
      `💳 **${ienesPorExtenso(pagar)}**${entrega ? ` (com ${ienes(entrega)} de entrega)` : ""}`,
      `Sai da sua **${pg === "banco" ? "conta do MiBank" : "carteira"}** ・ o item vai para a 🎒 mochila`,
      via === "app" ? `-# Entrega em casa: o item chega na hora.` : `-# Retirada no balcão: ${mencao(e)}.`,
    ].join("\n")),
    divisoria(),
    linha(
      botao({ id: `loja:c:${sufixo}`, rotulo: "Confirmar compra", emoji: "✅", estilo: ButtonStyle.Success }),
      botao({ id: `loja:i:${e.id}:${LETRA[via]}:${id}:${qtd}`, rotulo: "Voltar", emoji: "↩️" }),
    ),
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
  const publico = "message" in i && i.message && !i.message.flags.has(MessageFlags.Ephemeral);
  if (publico || acao === "abrir") await i.deferReply({ flags: MessageFlags.Ephemeral });
  else await (i as MessageComponentInteraction | ModalSubmitInteraction).deferUpdate();
  const mostrar = async (p: Payload) => void (await i.editReply(edicao(p)));

  if (acao === "app" || acao === "abrir") return void (await mostrar(await telaApp(u))), true;
  if (acao === "menu" && i.isStringSelectMenu()) {
    const escolhida = empresaPorId(i.values[0]);
    return void (await mostrar(escolhida ? await telaLoja(u, escolhida, "app") : await telaApp(u))), true;
  }
  if (!e || !lojaDa(e.id)) return void (await mostrar(await telaApp(u, { tipo: "erro", frase: "Essa loja não existe mais." }))), true;
  if (via === "app" && tierDoCelular(u) < TIER_DO_APP) return void (await mostrar(await telaApp(u))), true;

  if (prefixo === "lojaform" && i.isModalSubmit()) {
    const p = prateleira(e.id).find((x) => x.id === item);
    const q = p ? quantidadeDoFormulario(i, Math.max(1, p.estoque)) : null;
    return void (await mostrar(await telaItem(u, e, via, item, q ?? 1, q ? undefined : { tipo: "erro", frase: `Digite um número de 1 a ${p?.estoque ?? 1}.` }))), true;
  }
  switch (acao) {
    case "v": await mostrar(await telaLoja(u, e, via)); break;
    case "s": if (i.isStringSelectMenu()) await mostrar(await telaItem(u, e, via, i.values[0] ?? "", 1)); break;
    case "i": await mostrar(await telaItem(u, e, via, item, Number(n) || 1)); break;
    case "p": await mostrar(await telaConfirmar(u, e, via, item, Number(n) || 1, PAGA[pg] ?? "carteira")); break;
    case "c": {
      if (comprando.has(u)) break;
      comprando.add(u);
      try {
        const r = comprar(u, e.id, item, Number(n) || 1, via, PAGA[pg] ?? "carteira");
        // Comprou celular: já libera a 📱 MIDARAHUB (o cargo do celular).
        if (r.ok && r.item.tier && i.guild) await sincronizarCelulares(i.guild, u).catch(() => 0);
        await mostrar(r.ok
          ? await telaLoja(u, e, via, { tipo: "sucesso", frase: `Comprou **${r.qtd}× ${r.item.nome}** por ${ienes(r.pago)}. Já está na sua 🎒 mochila!` })
          : await telaItem(u, e, via, item, Number(n) || 1, { tipo: "erro", frase: r.erro }));
      } finally {
        comprando.delete(u);
      }
      break;
    }
  }
  return true;
}
