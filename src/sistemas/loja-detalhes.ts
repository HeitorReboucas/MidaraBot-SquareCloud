// 🔎 DETALHES DA LOJA PREMIUM (pedido do dono, 30/11/2026: "conseguir ver mais informações sobre cada coisa, tipo clicar pra
// ver os dotes, destinos e tal"). O painel do 💎・loja-premium tem o menu "🔎 Ver os detalhes de…" e cada opção abre (só para
// quem clicou) o que aquilo é por dentro, tudo lido dos dados dos sistemas (nada digitado aqui):
//   🌠 Destinos: raridades, chances, pity e os 29 (menus) → a CARTA de um Destino (a mesma imagem da tela de Destinos).
//   🧩 Dotes: o que são, a Caixa e as 7 categorias (menu) → os 10 cartões da categoria (a mesma imagem da tela de Dotes).
//   🧬 Raças: as chances do roll comum e do premium e os traços de cada raça.
//   🎲 Potencial e 🎫 Bilhetes: o que fazem, com os números.
// Daqui a pessoa vai direto para a tela de rolar (🌠 Destinos, 🧩 Dotes, /premium) e para o guia.
//
// IDs: lojad:menu (menu do painel) | lojad:v:<destino|dotes|raca|potencial|bilhetes> | lojad:d (menu: um Destino)
//      lojad:c (menu: uma categoria de Dote)

import { AttachmentBuilder, ButtonStyle, MessageFlags, type Interaction } from "discord.js";
import {
  CONTADORES_ZERADOS, DESTINOS, ORDEM_DAS_RARIDADES, PRECO_DO_PACOTE, PRECO_DO_ROLL, RARIDADES, ROLLS_NO_PACOTE,
  chancesDoRoll, destinoPorChave, destinosDa, type Destino,
} from "../data/destinos.ts";
import {
  CAIXAS_POR_SEMANA, CATEGORIAS_DE_DOTE, DOTES, ESSENCIAS_POR_ESCOLHA, MAXIMO_DE_DOTES, PRECO_DA_CAIXA, dotesDa, type CategoriaDeDote,
} from "../data/dotes.ts";
import { HORAS_DO_BILHETE, itemPorId } from "../data/itens.ts";
import { ATRIBUTOS, POTENCIAL_X, RACAS } from "../data/racas.ts";
import { aviso, botao, cartao, divisoria, edicao, imagem, linha, menu, secao, texto, titulo, type Filho, type Payload } from "../ui/container.ts";
import { lista } from "../ui/enfeites.ts";
import { desenharCartaDoDestino } from "../ui/destino-imagem.ts";
import { desenharCartoesDeDotes } from "../ui/dotes-imagem.ts";
import { COR_DA_LOJA } from "../ui/loja-paga-imagem.ts";
import { botaoDoGuia } from "../guias/atalho.ts";
import { ITENS_DA_LOJA, NIVEL_MAX_DA_RACA, PRODUTOS, chancesDoPremium } from "./premium.ts";
import { imagemDasRacasDaLoja } from "./carta-da-raca.ts";

export type Assunto = "destino" | "dotes" | "raca" | "potencial" | "bilhetes";
export const ASSUNTOS: readonly { valor: Assunto; rotulo: string; emoji: string; descricao: string }[] = [
  { valor: "destino", rotulo: "Destinos", emoji: "🌠", descricao: "Raridades, chances, pity e os 29 Destinos" },
  { valor: "dotes", rotulo: "Dotes e a Caixa de Dotes", emoji: "🧩", descricao: "As 7 categorias e os 70 Dotes" },
  { valor: "raca", rotulo: "Rolls de raça", emoji: "🧬", descricao: "Chances do comum e do premium e os traços de cada raça" },
  { valor: "potencial", rotulo: "Rolls de potencial", emoji: "🎲", descricao: "O que é o potencial e como o roll funciona" },
  { valor: "bilhetes", rotulo: "Bilhetes 2×", emoji: "🎫", descricao: "O que cada bilhete dobra e por quanto tempo" },
];
/** O menu que vai no painel do 💎・loja-premium. */
export const menuDosDetalhes = () => menu("lojad:menu", "🔎 Ver os detalhes de…", ASSUNTOS.map((a) => ({ ...a })));

const n = (x: number) => x.toLocaleString("pt-BR");
const pct = (x: number) => `${x.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const voltar = (a: Assunto, rotulo: string, emoji: string) => botao({ id: `lojad:v:${a}`, rotulo, emoji });
const outros = (agora: Assunto) => menu("lojad:menu", "🔎 Ver outro…", ASSUNTOS.filter((a) => a.valor !== agora).map((a) => ({ ...a })));
const tela = (filhos: readonly Filho[], anexos: AttachmentBuilder[] = []) => cartao(COR_DA_LOJA, filhos, { efemera: true, modulo: "premium", anexos });

// ---------------- 🌠 Destinos ----------------

function telaDosDestinos(): Payload {
  const ch = chancesDoRoll(CONTADORES_ZERADOS);
  const raridades = ORDEM_DAS_RARIDADES.map((r) => {
    const x = RARIDADES[r];
    const garantia = x.pity ? ` ・ garantido em ${n(x.pity.garantia)} rolls` : "";
    return `${x.emoji} **${x.nome}** ・ ${pct(ch[r])} ・ ${n(destinosDa(r).length)} Destinos${garantia}`;
  });
  const opcao = (d: Destino) => ({ valor: d.chave, rotulo: d.nome, emoji: d.emoji, descricao: `${RARIDADES[d.raridade].nome}: ${d.texto}`.slice(0, 100) });
  const comuns = DESTINOS.filter((d) => d.raridade === "incomum" || d.raridade === "raro");
  const raros = DESTINOS.filter((d) => d.raridade !== "incomum" && d.raridade !== "raro");
  return tela([
    titulo("🌠", "Destinos", `${n(DESTINOS.length)} poderes, um ativo por personagem`, "brilho"),
    divisoria(),
    texto("O Destino é um poder grande que muda o jeito de jogar o personagem. Só um fica ativo: trocar desliga tudo do antigo. Ao rolar, você vê o novo e escolhe ficar com ele ou manter o atual."),
    secao("💎", "Preço", lista([`🔮 1 roll ・ 💎 ${n(PRECO_DO_ROLL)}`, `🔮 ${n(ROLLS_NO_PACOTE)} rolls ・ 💎 ${n(PRECO_DO_PACOTE)} (sai ${n(PRECO_DO_ROLL * ROLLS_NO_PACOTE - PRECO_DO_PACOTE)} mais barato)`], "coracao")),
    secao("🎲", "Raridades e chances", lista(raridades, "fita"), "O pity conta os rolls sem tirar aquela raridade e garante ela no fim; as chances sobem perto da garantia."),
    menu("lojad:d", `🟢🔵 Ver um Destino: Incomum e Raro (${comuns.length})`, comuns.map(opcao)),
    menu("lojad:d:2", `🟣🟡🔴 Ver um Destino: Épico, Lendário e Mítico (${raros.length})`, raros.map(opcao)),
    linha(botao({ id: "dest:inicio", rotulo: "Rolar Destinos", emoji: "🌠", estilo: ButtonStyle.Success }), botaoDoGuia("destinos", "lojad:v:destino")),
    outros("destino"),
  ]);
}

async function telaDeUmDestino(chave: string): Promise<Payload> {
  const d = destinoPorChave(chave);
  if (!d) return telaDosDestinos();
  const ch = chancesDoRoll(CONTADORES_ZERADOS);
  const png = await desenharCartaDoDestino(COR_DA_LOJA, {
    emoji: d.emoji, nome: d.nome, raridade: d.raridade, titulo: "DESTINO", sub: `${RARIDADES[d.raridade].nome} ・ ${pct(ch[d.raridade] / destinosDa(d.raridade).length)} por roll`,
    texto: d.texto, limites: d.limites, futuro: d.futuro ?? null,
    ativavel: d.ativavel ? { emoji: d.ativavel.emoji, nome: d.ativavel.nome, texto: d.ativavel.texto, estado: "ativável" } : null,
  });
  return tela([
    imagem("attachment://destino.webp", `${d.nome} (${RARIDADES[d.raridade].nome}): ${d.texto}`.slice(0, 1000)),
    linha(voltar("destino", "Todos os Destinos", "↩️"), botao({ id: "dest:inicio", rotulo: "Rolar Destinos", emoji: "🌠", estilo: ButtonStyle.Success })),
  ], [new AttachmentBuilder(png, { name: "destino.webp" })]);
}

// ---------------- 🧩 Dotes ----------------

const CATEGORIAS = Object.entries(CATEGORIAS_DE_DOTE) as [CategoriaDeDote, { nome: string; emoji: string }][];

function telaDosDotes(): Payload {
  return tela([
    titulo("🧩", "Dotes", `${n(DOTES.length)} talentos em ${n(CATEGORIAS.length)} categorias`, "brilho"),
    divisoria(),
    texto(`Dotes são talentos que o personagem coleciona e equipa: até **${n(MAXIMO_DE_DOTES)} ao mesmo tempo**, cada um custando PD (pontos de Dote, que sobem com o nível). Cada um tem um efeito com número, que vale no jogo todo.`),
    secao("🎁", `Caixa de Dotes ・ 💎 ${n(PRECO_DA_CAIXA)}`, lista([
      "Sorteia 1 Dote (menos as peculiaridades) e ele vai para a sua coleção",
      `Até ${n(CAIXAS_POR_SEMANA)} caixas por semana`,
      `Repetido vira 1 Essência; ${n(ESSENCIAS_POR_ESCOLHA)} Essências viram uma Escolha (você escolhe o Dote)`,
    ], "coracao")),
    secao("📂", "Categorias", lista(CATEGORIAS.map(([c, x]) => `${x.emoji} ${x.nome} ・ ${n(dotesDa(c).length)} Dotes`), "fita")),
    menu("lojad:c", "📂 Ver os Dotes de uma categoria", CATEGORIAS.map(([c, x]) => ({ valor: c, rotulo: x.nome, emoji: x.emoji, descricao: `${dotesDa(c).length} Dotes, com o efeito e o custo de cada um` }))),
    linha(botao({ id: "dote:ver", rotulo: "Meus Dotes e a Caixa", emoji: "🧩", estilo: ButtonStyle.Success }), botaoDoGuia("dotes", "lojad:v:dotes")),
    outros("dotes"),
  ]);
}

async function telaDeUmaCategoria(cat: CategoriaDeDote): Promise<Payload> {
  const c = CATEGORIAS_DE_DOTE[cat];
  const lista_ = dotesDa(cat);
  const png = await desenharCartoesDeDotes(COR_DA_LOJA, c.nome, `${lista_.length} Dotes ・ o custo de cada um em PD (pontos de Dote)`, lista_.map((x) => ({
    emoji: x.emoji, nome: x.nome, categoria: x.categoria, custo: x.custo, texto: x.futuro ? `${x.texto} 🔒 ${x.futuro}` : x.texto,
  })), c.emoji);
  return tela([
    imagem("attachment://dotes.webp", `${c.nome}: ${lista_.map((x) => `${x.nome} (${x.custo} PD): ${x.texto}`).join(" ")}`.slice(0, 1000)),
    menu("lojad:c", "📂 Ver outra categoria", CATEGORIAS.filter(([k]) => k !== cat).map(([k, x]) => ({ valor: k, rotulo: x.nome, emoji: x.emoji }))),
    linha(voltar("dotes", "Dotes", "↩️"), botao({ id: "dote:ver", rotulo: "Meus Dotes e a Caixa", emoji: "🧩", estilo: ButtonStyle.Success })),
  ], [new AttachmentBuilder(png, { name: "dotes.webp" })]);
}

// ---------------- 🧬 Raças, 🎲 potencial, 🎫 bilhetes ----------------

/** As raças em IMAGEM (pedido do dono, 30/11/2026: "muito feio essas coisas não serem por imagens"); sem o desenho, o texto. */
async function telaDasRacas(): Promise<Payload> {
  const premium = chancesDoPremium();
  try {
    const png = await imagemDasRacasDaLoja(COR_DA_LOJA, "Rolls de raça",
      `${PRODUTOS.raca.nome} ${n(PRODUTOS.raca.preco)} ・ ${PRODUTOS.raca_premium.nome} ${n(PRODUTOS.raca_premium.preco)} Onyra ・ só até o nível ${NIVEL_MAX_DA_RACA}`, premium);
    return tela([
      imagem("attachment://racas.webp", RACAS.map((r) => `${r.nome}: ${pct(r.chance)} → ${pct(premium[r.chave] ?? r.chance)}; ${r.vantagens.map((v) => `${v.nome} (${v.texto})`).join(", ")}; ${r.desvantagem.nome} (${r.desvantagem.texto})`).join(". ").slice(0, 1000)),
      texto(`-# ${PRODUTOS.raca.emoji} **${PRODUTOS.raca.nome}**: chances normais ・ ${PRODUTOS.raca_premium.emoji} **${PRODUTOS.raca_premium.nome}**: Humano cai para ${pct(premium.humano ?? 0)}. Você escolhe a nova ou a atual; raça nova devolve todos os pontos e a idade entra na faixa dela.`),
      linha(botao({ id: "prem:abrir", rotulo: "Abrir o /premium", emoji: "💎", estilo: ButtonStyle.Success }), botaoDoGuia("racas", "lojad:v:raca")),
      outros("raca"),
    ], [new AttachmentBuilder(png, { name: "racas.webp" })]);
  } catch (e) {
    console.error("Loja (raças em imagem):", e);
  }
  return tela([
    titulo("🧬", "Rolls de raça", `só até o nível ${NIVEL_MAX_DA_RACA}`, "brilho"),
    divisoria(),
    texto(`${PRODUTOS.raca.emoji} **${PRODUTOS.raca.nome}** ・ 💎 ${n(PRODUTOS.raca.preco)}: ${PRODUTOS.raca.texto}.\n${PRODUTOS.raca_premium.emoji} **${PRODUTOS.raca_premium.nome}** ・ 💎 ${n(PRODUTOS.raca_premium.preco)}: ${PRODUTOS.raca_premium.texto}.\n-# Raça nova devolve todos os pontos (os iniciais mudam) e a idade entra na faixa dela. Quanto mais rara, mais forte.`),
    ...RACAS.map((r) => secao(r.emoji, `${r.nome} ・ ${pct(r.chance)} → ${pct(premium[r.chave] ?? r.chance)} no premium`, [
      ...r.vantagens.map((v) => `${v.emoji} ${v.nome}: ${v.texto}`),
      `⚠️ ${r.desvantagem.nome}: ${r.desvantagem.texto}`,
    ].join("\n"))),
    linha(botao({ id: "prem:abrir", rotulo: "Abrir o /premium", emoji: "💎", estilo: ButtonStyle.Success }), botaoDoGuia("racas", "lojad:v:raca")),
    outros("raca"),
  ]);
}

function telaDoPotencial(): Payload {
  return tela([
    titulo("🎲", "Rolls de potencial", "o máximo de cada atributo", "brilho"),
    divisoria(),
    texto(`O **potencial** é até onde cada atributo (${ATRIBUTOS.map((a) => `${a.emoji} ${a.nome}`).join(", ")}) pode subir com os pontos de nível. Ele é sorteado entre o valor inicial da raça e ${POTENCIAL_X}× esse valor.`),
    secao(PRODUTOS.potencial.emoji, `${PRODUTOS.potencial.nome} ・ 💎 ${n(PRODUTOS.potencial.preco)}`, `${PRODUTOS.potencial.texto}.`),
    secao(PRODUTOS.atributo.emoji, `${PRODUTOS.atributo.nome} ・ 💎 ${n(PRODUTOS.atributo.preco)}`, `${PRODUTOS.atributo.texto}.`),
    texto("-# Ficando com o novo: atributo acima do potencial novo desce até ele e os pontos que sobram voltam livres para distribuir."),
    linha(botao({ id: "prem:abrir", rotulo: "Abrir o /premium", emoji: "💎", estilo: ButtonStyle.Success }), botaoDoGuia("premium", "lojad:v:potencial")),
    outros("potencial"),
  ]);
}

function telaDosBilhetes(): Payload {
  const itens = Object.entries(ITENS_DA_LOJA).flatMap(([id, preco]) => {
    const it = itemPorId(id);
    return it ? [secao(it.emoji, `${it.nome} ・ 💎 ${n(preco)}`, `${it.efeito}.`)] : [];
  });
  return tela([
    titulo("🎫", "Bilhetes 2×", `${HORAS_DO_BILHETE} h cada, você ativa quando quiser`, "brilho"),
    divisoria(),
    ...itens,
    texto(`-# Comprado, o bilhete vai para a mochila (🔮 Especiais) e só começa a contar quando você aperta ⏫ Ativar. Somam por cima dos efeitos de comida.`),
    linha(botao({ id: "prem:abrir", rotulo: "Abrir o /premium", emoji: "💎", estilo: ButtonStyle.Success }), botaoDoGuia("premium", "lojad:v:bilhetes")),
    outros("bilhetes"),
  ]);
}

async function telaDo(a: string): Promise<Payload> {
  if (a === "destino") return telaDosDestinos();
  if (a === "dotes") return telaDosDotes();
  if (a === "raca") return telaDasRacas();
  if (a === "potencial") return telaDoPotencial();
  return telaDosBilhetes();
}

/** Trata `lojad:*`. Do painel (mensagem pública) responde só para quem clicou; dentro da resposta, troca a tela. */
export async function tratarLojaDetalhes(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("lojad:") || !(i.isButton() || i.isStringSelectMenu())) return false;
  const [, acao] = id.split(":");
  const valor = i.isStringSelectMenu() ? i.values[0] ?? "" : id.split(":")[2] ?? "";
  const efemera = i.message.flags.has(MessageFlags.Ephemeral);
  if (efemera) await i.deferUpdate();
  else await i.deferReply({ flags: MessageFlags.Ephemeral });
  let tela_: Payload;
  try {
    tela_ = acao === "d" ? await telaDeUmDestino(valor)
      : acao === "c" ? await telaDeUmaCategoria(valor as CategoriaDeDote)
      : await telaDo(valor);
  } catch (e) {
    console.error("Loja (detalhes):", e);
    tela_ = cartao("aviso", [aviso("erro", "Não consegui abrir agora. Tente de novo.")], { efemera: true });
  }
  await i.editReply(edicao(tela_));
  return true;
}
