// 🔎 DETALHES DA LOJA PREMIUM (pedido do dono, 30/11/2026: "conseguir ver mais informações sobre cada coisa, tipo clicar pra
// ver os dotes, destinos e tal"). O painel do 💎・loja-premium tem o menu "🔎 Ver os detalhes de…" e cada opção abre (só para
// quem clicou) o que aquilo é por dentro, tudo lido dos dados dos sistemas (nada digitado aqui):
//   🌠 Destinos: raridades, chances, pity e os 29 (menus) → a CARTA de um Destino (a mesma imagem da tela de Destinos).
//   🧩 Dotes: o que são, a Caixa e as 7 categorias (menu) → os 10 cartões da categoria (a mesma imagem da tela de Dotes).
//   🧬 Raças: as 6 cartinhas com a chance do roll comum e do premium e os traços (imagem, carta-da-raca.ts).
//   🎲 Potencial e 🎫 Bilhetes: o que fazem, com os números.
// Tudo em IMAGEM (pedido do dono, 30/11/2026): Destinos, Dotes, potencial e bilhetes no FOLHETO (ui/folheto-imagem.ts), com
// os menus e botões embaixo; se o desenho falhar, volta o texto.
// TODA tela de detalhe termina IGUAL (pedido do dono, 30/11/2026: "tem tela que dá pra comprar direto e outras não, vamos
// padronizar"): o botão verde leva à tela onde aquilo se COMPRA (🌠 Destinos, 🧩 Dotes, e as seções 🧬/🎲/🎫 do /premium, com
// saldo, vales e preço), depois ↩️ (só nas telas de dentro) e o ❓ guia; embaixo, o menu "Ver outro…". `rodape` monta isso.
//
// IDs: lojad:menu (menu do painel) | lojad:v:<destino|dotes|raca|potencial|bilhetes> | lojad:d (menu: um Destino)
//      lojad:c (menu: uma categoria de Dote)

import { AttachmentBuilder, ButtonStyle, MessageFlags, type Interaction } from "discord.js";
import {
  CONTADORES_ZERADOS, DESTINOS, FRAGMENTOS_POR_ROLL, ORDEM_DAS_RARIDADES, PRECO_DO_PACOTE, PRECO_DO_ROLL, PRECO_DO_SLOT, RARIDADES, ROLLS_NO_PACOTE,
  chancesDoRoll, destinoPorChave, destinosDa, type Destino,
} from "../data/destinos.ts";
import {
  CAIXAS_POR_SEMANA, CATEGORIAS_DE_DOTE, DOTES, ESSENCIAS_POR_ESCOLHA, MAXIMO_DE_DOTES, PRECO_DA_CAIXA, dotesDa, type CategoriaDeDote,
} from "../data/dotes.ts";
import { HORAS_DO_BILHETE, itemPorId } from "../data/itens.ts";
import { ATRIBUTOS, POTENCIAL_X, RACAS, faixaDoPotencial } from "../data/racas.ts";
import { aviso, botao, cartao, divisoria, edicao, imagem, linha, menu, secao, texto, titulo, type Filho, type Payload } from "../ui/container.ts";
import { lista } from "../ui/enfeites.ts";
import { ESTILO_DA_RARIDADE, desenharCartaDoDestino } from "../ui/destino-imagem.ts";
import { CORES_DAS_CATEGORIAS, desenharCartoesDeDotes } from "../ui/dotes-imagem.ts";
import { desenharFolheto, type CaixaDoFolheto, type Folheto } from "../ui/folheto-imagem.ts";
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
/** O botão verde de cada assunto: abre a tela onde ele se compra (a mesma do /premium, com saldo e vales). */
const COMPRAR: Record<Assunto, { id: string; rotulo: string; emoji: string }> = {
  destino: { id: "dest:inicio", rotulo: "Rolar Destinos", emoji: "🌠" },
  dotes: { id: "dote:ver", rotulo: "Abrir a Caixa de Dotes", emoji: "🧩" },
  raca: { id: "prem:sec:raca", rotulo: "Rolar raça", emoji: "🧬" },
  potencial: { id: "prem:sec:pot", rotulo: "Rolar potencial", emoji: "🎲" },
  bilhetes: { id: "prem:sec:bil", rotulo: "Comprar bilhetes", emoji: "🎫" },
};
const GUIA: Record<Assunto, string> = { destino: "destinos", dotes: "dotes", raca: "racas", potencial: "premium", bilhetes: "premium" };
/** O fim padrão de toda tela de detalhe: [comprar] [↩️ voltar, se for tela de dentro] [❓ guia] e o menu "Ver outro…". */
const rodape = (a: Assunto, volta?: ReturnType<typeof botao>): Filho[] => {
  const c = COMPRAR[a];
  return [
    linha(botao({ ...c, estilo: ButtonStyle.Success }), ...(volta ? [volta] : []), botaoDoGuia(GUIA[a], `lojad:v:${a}`)),
    outros(a),
  ];
};
const tela = (filhos: readonly Filho[], anexos: AttachmentBuilder[] = []) => cartao(COR_DA_LOJA, filhos, { efemera: true, modulo: "premium", anexos });

/**
 * A tela em IMAGEM (folheto; pedido do dono, 30/11/2026: "fazer tela pra tudo que tu clicar pra ver mais informações na loja
 * premium") com os menus e botões embaixo. Se o desenho falhar, o texto de antes (`emTexto`).
 */
async function comFolheto(f: Folheto, descricao: string, emTexto: readonly Filho[], controles: readonly Filho[]): Promise<Payload> {
  try {
    const png = await desenharFolheto(COR_DA_LOJA, f);
    return tela([imagem("attachment://detalhes.webp", descricao.slice(0, 1000)), ...controles], [new AttachmentBuilder(png, { name: "detalhes.webp" })]);
  } catch (e) {
    console.error("Loja (folheto):", e);
    return tela([...emTexto, ...controles]);
  }
}
const ONYRA = (x: number) => `${n(x)} Onyra`;

// ---------------- 🌠 Destinos ----------------

async function telaDosDestinos(): Promise<Payload> {
  const ch = chancesDoRoll(CONTADORES_ZERADOS);
  const raridades = ORDEM_DAS_RARIDADES.map((r) => {
    const x = RARIDADES[r];
    const garantia = x.pity ? ` ・ garantido em ${n(x.pity.garantia)} rolls` : "";
    return `${x.emoji} **${x.nome}** ・ ${pct(ch[r])} ・ ${n(destinosDa(r).length)} Destinos${garantia}`;
  });
  const opcao = (d: Destino) => ({ valor: d.chave, rotulo: d.nome, emoji: d.emoji, descricao: `${RARIDADES[d.raridade].nome}: ${d.texto}`.slice(0, 100) });
  const comuns = DESTINOS.filter((d) => d.raridade === "incomum" || d.raridade === "raro");
  const raros = DESTINOS.filter((d) => d.raridade !== "incomum" && d.raridade !== "raro");
  const folheto: Folheto = {
    emoji: "🌠", titulo: "Destinos", sub: `${n(DESTINOS.length)} poderes, um ativo por personagem ・ escolha um no menu para ver a carta`,
    caixas: [
      { emoji: "💎", titulo: "Preço", cor: "#B48CFF", linhas: [
        { emoji: "🔮", texto: "1 roll", destaque: ONYRA(PRECO_DO_ROLL) },
        { emoji: "🔮", texto: `${n(ROLLS_NO_PACOTE)} rolls (sai ${n(PRECO_DO_ROLL * ROLLS_NO_PACOTE - PRECO_DO_PACOTE)} mais barato)`, destaque: ONYRA(PRECO_DO_PACOTE) },
        { emoji: "🗄️", texto: "Slot de Destino (uma vez, da conta)", destaque: ONYRA(PRECO_DO_SLOT) },
      ], nota: "Rolls grátis também: níveis 10 a 50, marcos grandes e a cada 4 semanas de missões." },
      { emoji: "🌠", titulo: "Como funciona", cor: "#7FB8FF", linhas: [
        { emoji: "✨", texto: "Um poder grande que muda o jeito de jogar. Só um fica ativo." },
        { emoji: "⚖️", texto: "Rolou: você vê o novo e escolhe ficar com ele ou manter o atual (24 h)." },
        { emoji: "🔹", texto: `O que sai vira Fragmentos; ${n(FRAGMENTOS_POR_ROLL)} = 1 roll grátis.` },
      ] },
      { emoji: "♾️", titulo: "É seu para sempre", cor: "#8FE3B0", linhas: [
        { emoji: "🔄", texto: "Na troca de personagem, o Destino de roll pago volta sem custo." },
        { emoji: "📚", texto: "O Arquivo guarda todo Destino já tirado (Recordar por Fragmentos)." },
      ] },
      ...ORDEM_DAS_RARIDADES.map((r): CaixaDoFolheto => {
        const x = RARIDADES[r];
        return {
          emoji: x.emoji, titulo: x.nome, direita: pct(ch[r]), cor: ESTILO_DA_RARIDADE[r].cor,
          linhas: destinosDa(r).map((d) => ({ emoji: d.emoji, texto: d.nome })),
          nota: x.pity ? `Garantido em ${n(x.pity.garantia)} rolls sem ele (pity).` : "Sai em quase todo roll.",
        };
      }),
    ],
  };
  return comFolheto(folheto, `Destinos: ${raridades.join("; ").replace(/\*\*/g, "")}`, [
    titulo("🌠", "Destinos", `${n(DESTINOS.length)} poderes, um ativo por personagem`, "brilho"),
    divisoria(),
    texto("O Destino é um poder grande que muda o jeito de jogar o personagem. Só um fica ativo: trocar desliga tudo do antigo. Ao rolar, você vê o novo e escolhe ficar com ele ou manter o atual."),
    secao("💎", "Preço", lista([`🔮 1 roll ・ 💎 ${n(PRECO_DO_ROLL)}`, `🔮 ${n(ROLLS_NO_PACOTE)} rolls ・ 💎 ${n(PRECO_DO_PACOTE)} (sai ${n(PRECO_DO_ROLL * ROLLS_NO_PACOTE - PRECO_DO_PACOTE)} mais barato)`, `🗄️ Slot de Destino ・ 💎 ${n(PRECO_DO_SLOT)} (uma vez, da conta)`], "coracao")),
    secao("🎲", "Raridades e chances", lista(raridades, "fita"), "O pity conta os rolls sem tirar aquela raridade e garante ela no fim; as chances sobem perto da garantia."),
  ], [
    menu("lojad:d", `🟢🔵 Ver um Destino: Incomum e Raro (${comuns.length})`, comuns.map(opcao)),
    menu("lojad:d:2", `🟣🟡🔴 Ver um Destino: Épico, Lendário e Mítico (${raros.length})`, raros.map(opcao)),
    ...rodape("destino"),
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
    ...rodape("destino", voltar("destino", "Todos os Destinos", "↩️")),
  ], [new AttachmentBuilder(png, { name: "destino.webp" })]);
}

// ---------------- 🧩 Dotes ----------------

const CATEGORIAS = Object.entries(CATEGORIAS_DE_DOTE) as [CategoriaDeDote, { nome: string; emoji: string }][];

async function telaDosDotes(): Promise<Payload> {
  const folheto: Folheto = {
    emoji: "🧩", titulo: "Dotes", sub: `${n(DOTES.length)} talentos em ${n(CATEGORIAS.length)} categorias ・ escolha uma no menu para ver os efeitos`, colunas: 4,
    caixas: [
      { emoji: "🧩", titulo: "O que são", cor: "#8E72DB", linhas: [
        { emoji: "🎒", texto: `Talentos que você coleciona e equipa: até ${n(MAXIMO_DE_DOTES)} ao mesmo tempo.` },
        { emoji: "🔷", texto: "Cada um custa PD (pontos de Dote, sobem com o nível)." },
      ] },
      { emoji: "🎁", titulo: "Caixa de Dotes", direita: ONYRA(PRECO_DA_CAIXA), cor: "#E07AA6", largura: 2, linhas: [
        { emoji: "🎲", texto: "Sorteia 1 Dote (menos as peculiaridades) e ele vai para a sua coleção." },
        { emoji: "📅", texto: `Até ${n(CAIXAS_POR_SEMANA)} caixas por semana (vira no domingo).` },
        { emoji: "✨", texto: `Repetido vira 1 Essência; ${n(ESSENCIAS_POR_ESCOLHA)} Essências = 1 Escolha (você escolhe o Dote).` },
      ] },
      { emoji: "♾️", titulo: "É seu para sempre", cor: "#6FA86A", linhas: [
        { emoji: "🔄", texto: "O Dote da caixa continua seu na troca de personagem." },
      ] },
      ...CATEGORIAS.map(([c, x]): CaixaDoFolheto => ({
        emoji: x.emoji, titulo: x.nome.split(" e ")[0]!, cor: CORES_DAS_CATEGORIAS[c], // "Inteligência e Conhecimento" não cabe na coluna
        linhas: dotesDa(c).map((d) => ({ emoji: d.emoji, texto: d.nome, destaque: `${d.custo} PD` })),
      })),
    ],
  };
  return comFolheto(folheto, `Dotes: ${CATEGORIAS.map(([c, x]) => `${x.nome} (${dotesDa(c).map((d) => d.nome).join(", ")})`).join("; ")}`, [
    titulo("🧩", "Dotes", `${n(DOTES.length)} talentos em ${n(CATEGORIAS.length)} categorias`, "brilho"),
    divisoria(),
    texto(`Dotes são talentos que o personagem coleciona e equipa: até **${n(MAXIMO_DE_DOTES)} ao mesmo tempo**, cada um custando PD (pontos de Dote, que sobem com o nível).`),
  ], [
    menu("lojad:c", "📂 Ver os Dotes de uma categoria", CATEGORIAS.map(([c, x]) => ({ valor: c, rotulo: x.nome, emoji: x.emoji, descricao: `${dotesDa(c).length} Dotes, com o efeito e o custo de cada um` }))),
    ...rodape("dotes"),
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
    ...rodape("dotes", voltar("dotes", "Todos os Dotes", "↩️")),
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
      ...rodape("raca"),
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
    ...rodape("raca"),
  ]);
}

async function telaDoPotencial(): Promise<Payload> {
  const raridade = (r: (typeof RACAS)[number]) => (r.chance >= Math.max(...RACAS.map((x) => x.chance)) ? "#7FB8FF" : r.chance <= Math.min(...RACAS.map((x) => x.chance)) ? "#E0A526" : "#B48CFF");
  const folheto: Folheto = {
    emoji: "🎲", titulo: "Rolls de potencial", sub: `o máximo de cada atributo ・ sorteado entre o inicial da raça e ${POTENCIAL_X}× ele`,
    caixas: [
      { emoji: "📈", titulo: "O que é", cor: "#8FE3B0", largura: 2, linhas: [
        { emoji: "🎯", texto: `Até onde cada atributo (${ATRIBUTOS.map((a) => a.nome).join(", ")}) pode subir com os pontos de nível.` },
        { emoji: "⚖️", texto: "Rolou: o novo aparece ao lado do atual e você escolhe qual fica." },
        { emoji: "↩️", texto: "Ficou com o novo e um atributo passou do potencial? Ele desce e os pontos que sobram voltam livres." },
      ] },
      { emoji: "💎", titulo: "Os rolls", cor: "#B48CFF", linhas: [
        { emoji: PRODUTOS.potencial.emoji, texto: `${PRODUTOS.potencial.nome}: os 4 atributos`, destaque: ONYRA(PRODUTOS.potencial.preco) },
        { emoji: PRODUTOS.atributo.emoji, texto: `${PRODUTOS.atributo.nome}: você escolhe qual`, destaque: ONYRA(PRODUTOS.atributo.preco) },
      ], nota: "Ficou com o novo? Na troca de personagem, a ficha nova pode manter a raça e o potencial pagos." },
      ...RACAS.map((r): CaixaDoFolheto => ({
        emoji: r.emoji, titulo: r.nome, direita: "inicial → máx.", cor: raridade(r),
        linhas: ATRIBUTOS.map((a) => ({ emoji: a.emoji, texto: a.nome, destaque: `${r.inicial[a.chave]} → ${faixaDoPotencial(r.inicial[a.chave])[1]}` })),
      })),
    ],
  };
  return comFolheto(folheto, `Potencial: ${PRODUTOS.potencial.nome} ${PRODUTOS.potencial.preco} Onyra, ${PRODUTOS.atributo.nome} ${PRODUTOS.atributo.preco} Onyra. ${RACAS.map((r) => `${r.nome}: ${ATRIBUTOS.map((a) => `${a.nome} ${r.inicial[a.chave]} a ${faixaDoPotencial(r.inicial[a.chave])[1]}`).join(", ")}`).join("; ")}`, [
    titulo("🎲", "Rolls de potencial", "o máximo de cada atributo", "brilho"),
    divisoria(),
    texto(`O **potencial** é até onde cada atributo (${ATRIBUTOS.map((a) => `${a.emoji} ${a.nome}`).join(", ")}) pode subir com os pontos de nível. Ele é sorteado entre o valor inicial da raça e ${POTENCIAL_X}× esse valor.`),
    secao(PRODUTOS.potencial.emoji, `${PRODUTOS.potencial.nome} ・ 💎 ${n(PRODUTOS.potencial.preco)}`, `${PRODUTOS.potencial.texto}.`),
    secao(PRODUTOS.atributo.emoji, `${PRODUTOS.atributo.nome} ・ 💎 ${n(PRODUTOS.atributo.preco)}`, `${PRODUTOS.atributo.texto}.`),
  ], [
    ...rodape("potencial"),
  ]);
}

async function telaDosBilhetes(): Promise<Payload> {
  const bilhetes = Object.entries(ITENS_DA_LOJA).flatMap(([id, preco]) => {
    const it = itemPorId(id);
    return it ? [{ it, preco }] : [];
  });
  const folheto: Folheto = {
    emoji: "🎫", titulo: "Bilhetes 2×", sub: `${HORAS_DO_BILHETE} h cada ・ você ativa quando quiser`, colunas: 2,
    caixas: [
      ...bilhetes.map(({ it, preco }, k): CaixaDoFolheto => ({
        emoji: it.emoji, titulo: it.nome, direita: ONYRA(preco), cor: k ? "#8FE3B0" : "#FFC46E",
        linhas: it.efeito.split(/\.\s+|;\s*/).filter(Boolean).map((s) => ({ emoji: "✨", texto: s.replace(/\.$/, "") })),
      })),
      { emoji: "🎒", titulo: "Como usar", cor: "#7FB8FF", linhas: [
        { emoji: "🔮", texto: "Comprado, vai para a mochila (bolso Especiais)." },
        { emoji: "⏫", texto: `Só começa a contar no Ativar: ${HORAS_DO_BILHETE} h; ativar outro igual soma mais ${HORAS_DO_BILHETE} h.` },
        { emoji: "🍙", texto: "Soma por cima dos efeitos de comida." },
      ] },
      { emoji: "♾️", titulo: "É seu para sempre", cor: "#B48CFF", linhas: [
        { emoji: "🔄", texto: "Na troca de personagem, os bilhetes guardados vão para a mochila do novo e o ativo continua contando." },
      ] },
    ],
  };
  return comFolheto(folheto, bilhetes.map(({ it, preco }) => `${it.nome} (${preco} Onyra): ${it.efeito}`).join(" "), [
    titulo("🎫", "Bilhetes 2×", `${HORAS_DO_BILHETE} h cada, você ativa quando quiser`, "brilho"),
    divisoria(),
    ...bilhetes.map(({ it, preco }) => secao(it.emoji, `${it.nome} ・ 💎 ${n(preco)}`, `${it.efeito}.`)),
  ], [
    ...rodape("bilhetes"),
  ]);
}

export async function telaDo(a: string): Promise<Payload> {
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
