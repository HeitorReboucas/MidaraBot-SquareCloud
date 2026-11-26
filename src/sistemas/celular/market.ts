// Telas dos CLASSIFICADOS do 🛒 MidaraMarket (compra direta, pedido do dono 26/11/2026). Regras em classificados.ts;
// o roteamento dos cliques fica em telas.ts (tratarCelular).
//
// IDs: cel:anuncio (lista) | cel:anuncio:l:<início>:<k> (rolagem) | cel:anuncio:ver (menu) | cel:anuncio:v:<anúncio>
//      cel:anuncio:comprar:<anúncio> (confirmar) | cel:anuncio:ok:<anúncio> (compra) | cel:anuncio:novo (formulário)
//      cel:anuncio:fim (menu: encerrar um seu) | no canal: cel:anuncio:c:<anúncio> (comprar) e cel:anuncio:quero:<anúncio>

import {
  AttachmentBuilder, ButtonStyle, LabelBuilder, ModalBuilder, StringSelectMenuBuilder, TextInputBuilder, TextInputStyle, type Guild, type ModalSubmitInteraction,
} from "discord.js";
import { itemPorId } from "../../data/itens.ts";
import { lerEstado } from "../../data/estado.ts";
import { racaPorChave } from "../../data/racas.ts";
import { aviso, botao, botaoLink, cartao, edicao, imagem, linha, menu, texto, tituloComIcone, type Payload, type TipoAviso } from "../../ui/container.ts";
import { desenharAnuncio, desenharLista, linhasDaLista } from "../../ui/apps-imagem.ts";
import { desenharClassificado } from "../../ui/redes-imagem.ts";
import { corDoUsuario } from "../cor-pessoal.ts";
import { anexos } from "../../ui/icone.ts";
import { saldoDe } from "../economia.ts";
import { FICHAS, caminhoDaImagem } from "../ficha/dados.ts";
import { ienes, ienesPorExtenso } from "../mochila.ts";
import { ANUNCIOS, anunciosDe, maxAnuncios, nomeDe, type Anuncio } from "./dados.ts";
import { PRECO_MAXIMO, aVenda, comprarAnuncio, validarAnuncio, vendaveis } from "./classificados.ts";
import { barraDoApp, horaDeBrasilia, inicioValido, navegacao, rolagem } from "./nav.ts";

type Recado = { tipo: TipoAviso; frase: string };
const png = (b: Buffer) => [new AttachmentBuilder(b, { name: "app.png" })];
const link = (guild: string, canal: string, msg: string) => `https://discord.com/channels/${guild}/${canal}/${msg}`;
const ha = (ms: number) => {
  const min = Math.max(1, Math.round((Date.now() - ms) / 60000));
  return min < 60 ? `há ${min} min` : min < 1440 ? `há ${Math.round(min / 60)} h` : `há ${Math.round(min / 1440)} dia(s)`;
};
const retrato = (u: string) => caminhoDaImagem(FICHAS.pegar(u)?.aparencia);
const emojiDe = (u: string) => racaPorChave(FICHAS.pegar(u)?.raca)?.emoji ?? "🌸";
const emojiDoAnuncio = (a: Anuncio) => (a.item ? itemPorId(a.item)?.emoji : null) ?? "🛍️";

// ---------------- No canal 🛍️・midaramarket ----------------

/** O anúncio no canal, em imagem (como num app de classificados). Com item: 🛒 Comprar (pelo app) e 💬 Tenho interesse. */
export async function cartaoDoAnuncio(id: string, a: Anuncio, guild: Guild | null = null): Promise<Payload> {
  const cor = await corDoUsuario(guild, a.autor);
  const c = a.item ? itemPorId(a.item) : null;
  const img = await desenharClassificado(cor, {
    titulo: a.titulo, emoji: emojiDoAnuncio(a), preco: a.preco ? ienes(a.preco) : null, qtd: a.qtd ?? null, texto: a.texto, efeito: c?.efeito ?? null,
    vendedor: nomeDe(a.autor), retrato: retrato(a.autor), emojiDoVendedor: emojiDe(a.autor),
    quando: `em ${new Date(a.em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" })}`,
    estado: a.comprador ? "vendido" : a.ativo ? "venda" : "encerrado", direta: !!a.item,
  });
  return cartao(cor, [
    imagem("attachment://anuncio.png", `${a.titulo}${a.preco ? ` por ${ienes(a.preco)}` : ""}, de ${nomeDe(a.autor)}`),
    a.comprador ? texto(`-# 🛒 Vendido para ${nomeDe(a.comprador)}.`) : null,
    linha(
      ...(a.item ? [botao({ id: `cel:anuncio:c:${id}`, rotulo: "Comprar", emoji: "🛒", estilo: ButtonStyle.Success, desativado: !a.ativo })] : []),
      botao({ id: `cel:anuncio:quero:${id}`, rotulo: "Tenho interesse", emoji: "💬", estilo: a.item ? ButtonStyle.Secondary : ButtonStyle.Primary, desativado: !a.ativo }),
    ),
  ], { anexos: [new AttachmentBuilder(img, { name: "anuncio.png" })] });
}

/** Encerra o anúncio e atualiza o cartão no canal. */
export async function encerrarAnuncio(guild: Guild, id: string): Promise<Anuncio | null> {
  const a = ANUNCIOS.pegar(id);
  if (!a?.ativo) return null;
  const novo = ANUNCIOS.gravar(id, { ...a, ativo: false });
  await atualizarCartaoNoCanal(guild, id);
  return novo;
}
export async function atualizarCartaoNoCanal(guild: Guild | null, id: string): Promise<void> {
  const a = ANUNCIOS.pegar(id);
  if (!guild || !a) return;
  const canal = await guild.channels.fetch(a.canal).catch(() => null);
  const msg = canal?.isTextBased() ? await canal.messages.fetch(a.mensagem).catch(() => null) : null;
  await msg?.edit(edicao(await cartaoDoAnuncio(id, a, guild))).catch(() => {});
}

// ---------------- No app ----------------

/** A lista dos anúncios à venda (imagem), com rolagem. */
export async function telaClassificados(u: string, cor: number, inicio: number, recado?: Recado): Promise<Payload> {
  const todos = aVenda();
  const meus = anunciosDe(u);
  const janela = linhasDaLista({ resumo: true, rotulo: true });
  const i = inicioValido(inicio, todos.length, janela);
  const visiveis = todos.slice(i, i + janela);
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MidaraMarket", emoji: "🛒" }, "Classificados ・ compra direta", {
    resumo: [{ rotulo: "Na sua conta", valor: ienes(saldoDe(`banco:${u}`)) }, { rotulo: "Seus anúncios", valor: `${meus.length}/${maxAnuncios(u)}` }],
    rotulo: todos.length ? `À venda ・ ${i + 1}-${i + visiveis.length} de ${todos.length}` : "À venda",
    linhas: visiveis.map(([, a]) => ({
      emoji: emojiDoAnuncio(a), titulo: a.titulo, sub: `${nomeDe(a.autor)} ・ ${ha(a.em)}${a.item ? "" : " ・ a combinar"}`,
      direita: a.preco ? ienes(a.preco) : "conversa", corDireita: a.preco ? "#3F8F5A" : undefined, destaque: a.autor === u,
    })),
    posicao: { inicio: i, total: todos.length },
    vazio: { emoji: "🛍️", frase: "Nenhum anúncio agora. Que tal anunciar algo da sua mochila?" },
  });
  return cartao(cor, [
    imagem("attachment://app.png", "MidaraMarket: classificados"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    visiveis.length ? menu("cel:anuncio:ver", "🛍️ Abrir um anúncio", visiveis.map(([id, a]) => ({
      valor: id, rotulo: a.titulo.slice(0, 100), emoji: emojiDoAnuncio(a),
      descricao: `${a.preco ? ienes(a.preco) : "a combinar"} ・ ${nomeDe(a.autor)}${a.autor === u ? " (você)" : ""}`.slice(0, 100),
    }))) : null,
    meus.length ? menu("cel:anuncio:fim", "🗑️ Encerrar um anúncio seu", meus.map(([id, x]) => ({ valor: id, rotulo: x.titulo.slice(0, 100), emoji: emojiDoAnuncio(x) }))) : null,
    rolagem("cel:anuncio:l", i, todos.length, janela, Math.max(1, janela - 2), { topo: "Mais novos", fim: "Mais antigos" }),
    navegacao({ id: "loja:app", rotulo: "Lojas" },
      botao({ id: "cel:anuncio:novo", rotulo: "Anunciar", emoji: "📢", estilo: ButtonStyle.Primary, desativado: meus.length >= maxAnuncios(u) || !vendaveis(u).length })),
  ], { anexos: png(img), efemera: true, modulo: "celular" });
}

/** Um anúncio aberto (imagem): comprar, conversar, ver no canal. */
export async function telaAnuncio(u: string, cor: number, id: string, guild: string, recado?: Recado): Promise<Payload> {
  const a = ANUNCIOS.pegar(id);
  if (!a) return telaClassificados(u, cor, 0, { tipo: "erro", frase: "Esse anúncio não existe mais." });
  const c = a.item ? itemPorId(a.item) : null;
  const estado = a.comprador ? (a.comprador === u ? "Você comprou" : "Vendido") : !a.ativo ? "Encerrado" : a.autor === u ? "Seu anúncio" : "À venda";
  const img = await desenharAnuncio(cor, horaDeBrasilia(), {
    titulo: a.titulo, emoji: emojiDoAnuncio(a), preco: a.preco ? ienes(a.preco) : null, texto: a.texto, efeito: c?.efeito ?? null,
    vendedor: nomeDe(a.autor), retrato: retrato(a.autor), emojiDoVendedor: emojiDe(a.autor), quando: ha(a.em),
    estado, corDoEstado: a.ativo ? undefined : "#8A7A86",
  });
  const pode = a.ativo && !!a.item && a.autor !== u;
  return cartao(cor, [
    imagem("attachment://app.png", a.titulo),
    recado ? aviso(recado.tipo, recado.frase) : null,
    pode ? texto(`-# 🏦 Na sua conta: **${ienes(saldoDe(`banco:${u}`))}** ・ o item vai para a 🎒 mochila na hora`) : null,
    linha(
      ...(a.item ? [botao({ id: `cel:anuncio:comprar:${id}`, rotulo: "Comprar", emoji: "🛒", estilo: ButtonStyle.Success, desativado: !pode })] : []),
      botao({ id: `cel:anuncio:quero:${id}`, rotulo: "Conversar", emoji: "💬", desativado: !a.ativo || a.autor === u }),
      ...(a.mensagem && guild ? [botaoLink("Ver no canal", link(guild, a.canal, a.mensagem), "🔗")] : []),
    ),
    navegacao({ id: "cel:anuncio", rotulo: "Classificados" }),
  ], { anexos: png(img), efemera: true, modulo: "celular" });
}

/** Confirmar a compra (valor por extenso). Também abre do botão 🛒 Comprar do canal. */
export async function telaConfirmarCompra(u: string, cor: number, id: string): Promise<Payload> {
  const a = ANUNCIOS.pegar(id);
  if (!a?.ativo || !a.item || !a.preco) return telaClassificados(u, cor, 0, { tipo: "erro", frase: "Esse anúncio já foi encerrado." });
  if (a.autor === u) return telaAnuncio(u, cor, id, "", { tipo: "info", frase: "Esse anúncio é seu." });
  const an = anexos();
  const conta = saldoDe(`banco:${u}`);
  return cartao(cor, [
    barraDoApp("MidaraMarket", "classificados"),
    tituloComIcone(await an.icone(emojiDoAnuncio(a)), emojiDoAnuncio(a), `Comprar ${a.titulo}?`, `De ${nomeDe(a.autor)}`, "brilho"),
    texto([
      `💳 **${ienesPorExtenso(a.preco)}**`,
      `Sai da sua **conta do MiBank** (tem ${ienes(conta)}) e vai para a conta de ${nomeDe(a.autor)}.`,
      "-# O item cai na sua 🎒 mochila na hora. Compra feita não volta.",
    ].join("\n")),
    conta < a.preco ? aviso("bloqueio", "Saldo insuficiente na conta. Deposite pelo 💳 MiBank.") : null,
    linha(botao({ id: `cel:anuncio:ok:${id}`, rotulo: "Confirmar compra", emoji: "✅", estilo: ButtonStyle.Success, desativado: conta < a.preco })),
    navegacao({ id: `cel:anuncio:v:${id}`, rotulo: "Voltar" }),
  ], { anexos: an.lista, efemera: true, modulo: "celular" });
}

/** Faz a compra e mostra o anúncio (vendido) ou o erro. */
export async function comprarPeloApp(u: string, cor: number, id: string, guild: Guild | null): Promise<Payload> {
  const r = comprarAnuncio(u, id);
  if (r.ok || ("encerrou" in r && r.encerrou)) await atualizarCartaoNoCanal(guild, id);
  return telaAnuncio(u, cor, id, guild?.id ?? "", r.ok
    ? { tipo: "sucesso", frase: `Comprou **${r.anuncio.titulo}** por ${ienes(r.anuncio.preco ?? 0)}. Já está na sua 🎒 mochila!` }
    : { tipo: "erro", frase: r.erro });
}

// ---------------- Anunciar ----------------

/** O formulário: item (menu com o que está livre na mochila), quantidade, preço e descrição. Null: nada para vender. */
export function formularioDeAnuncio(u: string): ModalBuilder | null {
  const itens = vendaveis(u).slice(0, 25);
  if (!itens.length) return null;
  return new ModalBuilder().setCustomId("celform:anuncio").setTitle("Anunciar no MidaraMarket").addLabelComponents(
    new LabelBuilder().setLabel("O que vai vender").setDescription("Um item da sua mochila").setStringSelectMenuComponent(
      new StringSelectMenuBuilder().setCustomId("item").setMinValues(1).setMaxValues(1)
        .addOptions(itens.map((x) => ({ label: x.nome.slice(0, 100), value: x.id, description: `${x.livre} livre(s) na mochila`, emoji: x.emoji })))),
    new LabelBuilder().setLabel("Quantidade").setTextInputComponent(new TextInputBuilder().setCustomId("qtd").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(4).setValue("1")),
    new LabelBuilder().setLabel("Preço do lote (M¥)").setDescription(`De 1 a ${PRECO_MAXIMO.toLocaleString("pt-BR")}: quem comprar paga isso pela conta`)
      .setTextInputComponent(new TextInputBuilder().setCustomId("preco").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(12)),
    new LabelBuilder().setLabel("Descrição (opcional)").setTextInputComponent(new TextInputBuilder().setCustomId("texto").setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(500)),
  );
}

const numero = (t: string) => Number(t.replace(/[.\s]/g, "").replace(/^M¥/i, "").trim());

/** Publica o anúncio do formulário no canal 🛍️・midaramarket. */
export async function publicarAnuncio(i: ModalSubmitInteraction, u: string): Promise<Recado> {
  if (!i.guild) return { tipo: "erro", frase: "Só dentro do servidor." };
  const v = validarAnuncio(u, {
    item: i.fields.getStringSelectValues("item")[0] ?? "", qtd: numero(i.fields.getTextInputValue("qtd")),
    preco: numero(i.fields.getTextInputValue("preco")), texto: i.fields.getTextInputValue("texto") ?? "",
  });
  if (!v.ok) return { tipo: "erro", frase: v.erro };
  const canalId = lerEstado().canais.midaramarket;
  const canal = canalId ? await i.guild.channels.fetch(canalId).catch(() => null) : null;
  if (!canal?.isTextBased()) return { tipo: "erro", frase: "O canal do MidaraMarket ainda não existe. Avise a equipe." };
  const id = `${Date.now().toString(36)}${u.slice(-4)}`;
  const anuncio: Anuncio = { ...v.anuncio, canal: canal.id, mensagem: "" };
  const msg = await canal.send(await cartaoDoAnuncio(id, anuncio, i.guild));
  ANUNCIOS.gravar(id, { ...anuncio, mensagem: msg.id });
  return { tipo: "sucesso", frase: `Anúncio publicado! [Ver no canal](${link(i.guild.id, canal.id, msg.id)}). O item continua na sua mochila até alguém comprar.` };
}

