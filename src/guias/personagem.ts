// Guias do personagem: níveis e XP, corpo (vida, fome, sede, energia, higiene) e mochila.

import { MAX_AFINIDADE, POR_CORACAO, PRESENTES_POR_SEMANA } from "../sistemas/afinidade.ts";
import { SALA } from "../data/comodos.ts";
import { CATEGORIAS_DE_ITEM, ITENS, MARCAS, RARIDADES, TIERS_DE_ACESSORIO, consumivel, textoDoEfeitoDoAcessorio, type EstiloDeAcessorio, type ItemDoCatalogo, type TierDeAcessorio } from "../data/itens.ts";
import { BONUS_MAXIMO, ESPACOS, ESTILOS, SUJO, textoDosAcessorios } from "../sistemas/acessorios-dados.ts";
import { BANHEIRO_QUE_LIMPA, PRECO_DA_LIMPEZA } from "../sistemas/acessorios.ts";
import { HORA_DO_RESUMO } from "../sistemas/hoje.ts";
import { CONQUISTAS_LISTA, DIARIAS, MISSAO_DO_TETO, ONYRA_DA_MISSAO, POR_DIA, POR_SEMANA, TETO_DE_RP_POR_DIA } from "../sistemas/missoes.ts";
import { ESPACO_BASE, ESPACO_POR_CORPO, capacidade, extraDaBolsa, mochilaDe, ocupado } from "../sistemas/mochila.ts";
import {
  CURA_DO_DESCANSO, DEBUFFS, ESFORCO, GASTO_POR_ESFORCO, HORAS_ATE_DOENCA, HORAS_ENTRE_CURAS, LIMITE_DEBUFF, LIMITE_FERIDO,
  MAXIMO, QUEDA_LIGADA, QUEDA_POR_HORA, VIDA_BASE, VIDA_POR_CORPO, VIDA_POR_NIVEL, textoDoCorpo, vidaMaximaDe, type Debuff,
} from "../sistemas/necessidades.ts";
import {
  CARACTERES_POR_MINUTO, MINIMO_DE_CARACTERES, NIVEIS_POR_PONTO, NIVEL_MAX, TITULOS, XP_MAX_POR_MENSAGEM, cargosDoNivel,
  nivelDe, pontosDoNivel, pontosLivres, progressoDe, tituloDe, xpNoComecoDo, xpParaSubir, xpPorCaracteres,
} from "../sistemas/progresso.ts";
import { fichaDoLeitor, menorPreco, ondeVende } from "./dados.ts";
import { RACAS, STATUS_DE_COMBATE } from "../data/racas.ts";
import { statusDeCombate } from "../sistemas/combate.ts";
import { PRECO_DO_PACOTE, PRECO_DO_ROLL, PRECO_DO_SLOT, ROLLS_NO_PACOTE } from "../data/destinos.ts";
import { CAIXAS_POR_SEMANA, PRECO_DA_CAIXA } from "../data/dotes.ts";
import { ITENS_DA_LOJA, NIVEL_MAX_DA_RACA, PRODUTOS, gemasDe, textoDasChances, type Produto } from "../sistemas/premium.ts";
import { itemPorId as itemDoCatalogo } from "../data/itens.ts";
import { DURACAO_DO_IMPULSO } from "../sistemas/impulsos.ts";
import { progresso } from "../ui/container.ts";
import { lista, my, nota, num, pct, type Guia, type Secao } from "./guia.ts";

export const NIVEIS: Guia = {
  id: "niveis",
  titulo: "Níveis e XP",
  emoji: "🌟",
  resumo: "Quanto XP cada mensagem de RP dá, quanto cada nível pede e os títulos.",
  grupo: "personagem",
  secoes(ctx) {
    const f = fichaDoLeitor(ctx);
    const voce: Secao[] = [];
    if (f) {
      const p = progressoDe(f.usuario);
      const n = nivelDe(p.xp);
      const t = tituloDe(n.nivel);
      const proximo = TITULOS.find((x) => x.nivel > n.nivel);
      voce.push({
        emoji: "📌",
        titulo: `${f.nome} · nível ${num(n.nivel)}`,
        texto: [
          n.nivel < NIVEL_MAX ? `${progresso(n.noNivel, n.precisa)} XP para o nível ${num(n.nivel + 1)}` : `Nível máximo (${num(p.xp)} XP)`,
          `${t.emoji} Título: **${t.nome}**${proximo ? ` · ${proximo.emoji} ${proximo.nome} no nível ${num(proximo.nivel)}` : ""}`,
          pontosLivres(p, f.usuario) ? `✨ **${num(pontosLivres(p, f.usuario))} ponto(s) de atributo** para distribuir no \`/perfil\`` : null,
        ].filter(Boolean).join("\n"),
      });
    }
    // Onde a mensagem bate no teto de XP (o primeiro tamanho que já dá o máximo).
    let teto = MINIMO_DE_CARACTERES;
    while (xpPorCaracteres(teto) < XP_MAX_POR_MENSAGEM && teto < 100_000) teto++;
    const exemplos = [MINIMO_DE_CARACTERES, 200, 500, 1000].filter((c) => c < teto);
    const primeiroSemNovato = Array.from({ length: NIVEL_MAX }, (_, i) => i + 1).find((n) => !cargosDoNivel(n).novato);
    const primeiroVeterano = Array.from({ length: NIVEL_MAX }, (_, i) => i + 1).find((n) => cargosDoNivel(n).veterano);
    return [
      ...voce,
      {
        emoji: "✍️",
        titulo: "XP por mensagem",
        texto: lista([
          `Só **RP** conta: canais das cidades e das escolas, mínimo de ${num(MINIMO_DE_CARACTERES)} caracteres.`,
          "Fala OFF entre `(( ))`, `[[ ]]` ou depois de `//` não conta, nem link, menção ou emoji.",
          `${exemplos.map((c) => `${num(c)} caracteres → **${num(xpPorCaracteres(c))} XP**`).join(" · ")} · ${num(teto)}+ → **${num(XP_MAX_POR_MENSAGEM)} XP** (o teto).`,
          `Tempo de escrita: conta no máximo ${num(CARACTERES_POR_MINUTO)} caracteres por minuto desde a sua mensagem anterior (texto colado vale só a parte que daria para escrever).`,
          `**Limite por dia:** só as primeiras ${num(TETO_DE_RP_POR_DIA)} mensagens de RP dão XP (o dia vira à meia-noite de Brasília). Depois o RP continua valendo para turno, aula e encontros, só sem XP. Chegar ao limite é uma missão fixa que dá 💎 ${num(MISSAO_DO_TETO.onyra ?? 0)} Onyra.`,
        ]) + "\n" + nota(`RP dentro da sua moradia dá de ${pct(SALA[0])} a ${pct(SALA[SALA.length - 1]!)} do XP, pelo nível da 🛋️ Sala.`),
      },
      {
        emoji: "📈",
        titulo: "Níveis",
        texto: lista([
          `Do nível n para o próximo: **${num(xpParaSubir(1))} × n** XP (1→2: ${num(xpParaSubir(1))}, 10→11: ${num(xpParaSubir(10))}, 30→31: ${num(xpParaSubir(30))}).`,
          `Nível máximo: **${num(NIVEL_MAX)}** (${num(xpNoComecoDo(NIVEL_MAX))} XP no total).`,
          `A cada ${num(NIVEIS_POR_PONTO)} níveis, **1 ponto de atributo** (${num(pontosDoNivel(NIVEL_MAX))} até o máximo), distribuído pelo \`/perfil\`, nunca acima do potencial.`,
          primeiroSemNovato && primeiroVeterano ? `Cargo Novato até o nível ${num(primeiroSemNovato - 1)}; Veterano a partir do ${num(primeiroVeterano)}.` : null,
        ]),
      },
      {
        emoji: "🏅",
        titulo: "Títulos",
        texto: lista(TITULOS.map((t) => `${t.emoji} **${t.nome}** · nível ${num(t.nivel)}`)),
      },
    ];
  },
};

const QUANDO: Record<Debuff, string> = {
  fome: `Fome abaixo de ${LIMITE_DEBUFF}`,
  inanicao: "Fome em 0",
  sede: `Sede abaixo de ${LIMITE_DEBUFF}`,
  desidratacao: "Sede em 0",
  cansaco: `Energia abaixo de ${LIMITE_DEBUFF}`,
  exaustao: "Energia em 0",
  mal_cheiroso: `Higiene abaixo de ${LIMITE_DEBUFF}`,
  imundo: "Higiene em 0",
  ferido: `Vida abaixo de ${pct(LIMITE_FERIDO)} do máximo`,
  inconsciente: "Vida em 0",
  doenca: `${HORAS_ATE_DOENCA} h com fome, sede ou higiene em 0`,
};

const dec = (n: number) => num(Math.round(n * 10) / 10);

/** "Fome +20 · Sede −10 · Vida +15 · cura a Doença". */
function efeitosDe(x: ItemDoCatalogo): string {
  const sinal = (n: number) => (n >= 0 ? `+${num(n)}` : `−${num(-n)}`);
  return [
    x.fome !== undefined && `Fome ${sinal(x.fome)}`,
    x.sede !== undefined && `Sede ${sinal(x.sede)}`,
    x.vida !== undefined && `Vida ${sinal(x.vida)}`,
    x.higiene !== undefined && `Higiene ${sinal(x.higiene)}`,
    x.semCansacoHoras && `sem Cansaço por ${num(x.semCansacoHoras)} h`,
    x.cura === "doenca" && "cura a Doença",
  ].filter(Boolean).join(" · ");
}

function linhaDoConsumivel(x: ItemDoCatalogo): string {
  const loja = menorPreco(x.id);
  return `${x.emoji} **${x.nome}** · ${efeitosDe(x)}${loja ? ` · ${my(loja.preco)}` : ""}`;
}

export const CORPO: Guia = {
  id: "corpo",
  titulo: "Corpo: vida, fome, sede, energia e higiene",
  emoji: "❤️",
  resumo: "O que gasta o corpo, os debuffs e o que cada comida, bebida e remédio recupera.",
  grupo: "personagem",
  secoes(ctx) {
    const gasto = (esforco: number) =>
      `fome −${dec(esforco * GASTO_POR_ESFORCO.fome)}, sede −${dec(esforco * GASTO_POR_ESFORCO.sede)}, energia −${dec(esforco * GASTO_POR_ESFORCO.energia)}, higiene −${dec(esforco * GASTO_POR_ESFORCO.higiene)}`;
    const consumiveis = (cat: string) => ITENS.filter((x) => x.categoria === cat && consumivel(x) && ondeVende(x.id).length);
    const f = fichaDoLeitor(ctx);
    return [
      ...(f ? [{
        emoji: "📌",
        titulo: `O corpo de ${f.nome} agora`,
        texto: `${textoDoCorpo(f.usuario)}\n${nota(`Vida máxima ${num(vidaMaximaDe(f.usuario))}: ${num(VIDA_BASE)} + ${num(VIDA_POR_CORPO)} × Corpo ${num(f.atributos.corpo)} + ${num(VIDA_POR_NIVEL)} × ${num(Math.max(0, nivelDe(progressoDe(f.usuario).xp).nivel - 1))} níveis.`)}`,
      }] : []),
      {
        emoji: "❤️",
        titulo: "Vida",
        texto: lista([
          `Vida máxima = **${num(VIDA_BASE)} + ${num(VIDA_POR_CORPO)} por Corpo + ${num(VIDA_POR_NIVEL)} por nível** acima do 1 (subir de nível ou de Corpo aumenta a vida junto).`,
          "Cai quando você faz atividade com fome ou sede em 0, e quando está doente.",
          `Volta com curativo, kit de primeiros socorros e descanso (${pct(CURA_DO_DESCANSO)} do máximo, uma vez a cada ${num(HORAS_ENTRE_CURAS)} h).`,
        ]),
      },
      {
        emoji: "🍙",
        titulo: "Fome, sede, energia e higiene",
        texto: lista([
          `Vão de 0 a ${num(MAXIMO)}. ${QUEDA_LIGADA
            ? `Caem com o tempo (por hora: fome −${dec(QUEDA_POR_HORA.fome)}, sede −${dec(QUEDA_POR_HORA.sede)}, energia −${dec(QUEDA_POR_HORA.energia)}) e com a atividade.`
            : "Caem **só com atividade**, nunca com o tempo parado."}`,
          `RP que dá XP gasta pelo XP ganho (${num(XP_MAX_POR_MENSAGEM)} XP: ${gasto(XP_MAX_POR_MENSAGEM)}).`,
          `Turno de trabalho: ${gasto(ESFORCO.turno)}.`,
          `Turno de meio período: ${gasto(ESFORCO.meioPeriodo)}.`,
          `Aula: ${gasto(ESFORCO.estudo)}.`,
          "Descansar em casa, no hotel ou no dormitório enche a energia; no hotel e no dormitório também dá banho.",
        ]),
      },
      {
        emoji: "🤒",
        titulo: "Debuffs",
        texto: (Object.keys(DEBUFFS) as Debuff[]).map((k) => `${DEBUFFS[k].emoji} **${DEBUFFS[k].nome}** (${QUANDO[k]})\n${nota(DEBUFFS[k].efeito)}`).join("\n"),
      },
      ...CATEGORIAS_DE_ITEM.filter((c) => consumiveis(c.chave).length).map((c) => ({
        emoji: c.emoji,
        titulo: `${c.nome}: o que recupera`,
        texto: lista(consumiveis(c.chave).map(linhaDoConsumivel)) + "\n" + nota("Consuma pela 🎒 mochila (🍽️ Consumir). O preço é o menor entre as lojas."),
      })),
    ];
  },
};

export const MOCHILA: Guia = {
  id: "mochila",
  titulo: "Mochila e itens",
  emoji: "🎒",
  resumo: "Espaço, bolsas, categorias, raridades e como passar itens a outros.",
  grupo: "personagem",
  secoes(ctx) {
    const bolsas = ITENS.filter((x) => x.espaco).sort((a, b) => a.espaco! - b.espaco!);
    const espacos = bolsas.map((b) => b.espaco!);
    const f = fichaDoLeitor(ctx);
    const m = f ? mochilaDe(f.usuario) : null;
    return [
      ...(f && m ? [{
        emoji: "📌",
        titulo: `A mochila de ${f.nome}`,
        texto: `${progresso(ocupado(m), capacidade(f.usuario, m))} de espaço\n${nota(`${num(ESPACO_BASE)} + ${num(ESPACO_POR_CORPO)} × Corpo ${num(f.atributos.corpo)}${extraDaBolsa(m) ? ` + ${num(extraDaBolsa(m))} da bolsa` : " (sem bolsa)"}.`)}`,
      }] : []),
      {
        emoji: "📦",
        titulo: "Espaço",
        texto: lista([
          `Cada unidade de item ocupa 1. Espaço = **${num(ESPACO_BASE)} + ${num(ESPACO_POR_CORPO)} por Corpo** + a maior bolsa.`,
          "Cheia, não entra mais nada (comprar, receber ou trocar); quem passou do limite ainda pode tirar coisas.",
          "Bolsas e veículos não ocupam espaço. Dinheiro não é item: fica na carteira.",
        ]),
      },
      {
        emoji: "👜",
        titulo: "Bolsas",
        texto: lista(bolsas.map((b) => {
          const loja = menorPreco(b.id);
          return `${b.emoji} **${b.nome}** · +${num(b.espaco!)} de espaço${loja ? ` · ${my(loja.preco)}` : ""}`;
        })) + "\n" + nota(espacos.length ? `Só a maior conta: ter duas não soma (máximo de +${num(Math.max(...espacos))}).` : "Só a maior conta."),
      },
      {
        emoji: "🗂️",
        titulo: "Categorias",
        texto: lista(CATEGORIAS_DE_ITEM.map((c) => `${c.emoji} **${c.nome}** · ${c.resumo}`)) + "\n" +
          nota(`Raridades: ${Object.values(RARIDADES).map((r) => `${r.marca} ${r.nome}`).join(" · ")}. Todo item tem uma função.`),
      },
      {
        emoji: "🎁",
        titulo: "Passar itens",
        texto: lista([
          "`/dar` monta um presente (itens, Mi-Yens e um bilhete); o outro aceita.",
          "`/trocar` abre a mesa de troca ao vivo: os dois montam, marcam ✅ Pronto e a troca sai de uma vez.",
          "Descartar é pelo botão da mochila.",
        ]),
      },
      {
        emoji: "💞",
        titulo: "Afinidade e efeitos",
        texto: lista([
          `Presente com 💗 afinidade dado pelo \`/dar\` sobe a afinidade de vocês dois (até ${num(MAX_AFINIDADE / POR_CORACAO)} corações).`,
          `Até ${num(PRESENTES_POR_SEMANA)} presentes por semana para a mesma pessoa contam (os mais valiosos primeiro); no aniversário dela, vale o dobro e sem limite.`,
          "A afinidade aparece no `/perfil` da pessoa e na conversa do MiChat.",
          "Algumas comidas e bebidas dão ✨ mais XP de RP ou 🎯 segundos a mais nos minigames por algumas horas: um efeito de cada tipo por vez, vale o mais forte.",
        ]),
      },
    ];
  },
};

// Acessórios (pedido do dono, 26/11/2026): tiers, marcas, onde comprar e como limpar; tudo dos dados.
const ESTILOS_DO_GUIA = Object.entries(ESTILOS) as [EstiloDeAcessorio, (typeof ESTILOS)[EstiloDeAcessorio]][];
export const ACESSORIOS: Guia = {
  id: "acessorios",
  titulo: "Acessórios",
  emoji: "🎀",
  resumo: "Os 3 espaços, os tiers do comum ao luxo, as marcas, onde comprar e como limpar.",
  grupo: "personagem",
  secoes(ctx) {
    const f = fichaDoLeitor(ctx);
    const meu = f ? textoDosAcessorios(f.usuario) : null;
    return [
      ...(f ? [{ emoji: "📌", titulo: `Os acessórios de ${f.nome}`, texto: meu ?? "Nada equipado: abra o `/perfil` → 🎀 Acessórios." }] : []),
      {
        emoji: "🎀",
        titulo: "Como funciona",
        texto: lista([
          `**${num(ESPACOS)} espaços.** Equipe pela mochila (🎀 Equipar no item) ou pelo \`/perfil\` → 🎀 Acessórios. Equipado não ocupa a mochila.`,
          `O bônus soma no atributo do estilo **em tudo**: requisitos de vaga, minigames, cozinha, vida e espaço (Corpo). Passa do potencial, até **+${num(BONUS_MAXIMO)}** por atributo.`,
          `Com o uso eles sujam; **sujo (${num(SUJO)}+), o bônus some** até limpar.`,
        ]),
      },
      {
        emoji: "✨",
        titulo: "Tiers",
        texto: lista((Object.entries(TIERS_DE_ACESSORIO) as [string, (typeof TIERS_DE_ACESSORIO)[TierDeAcessorio]][]).map(([, t]) =>
          `${t.marca} **${t.nome}** · +${num(t.bonus)} · suja ${pct(t.suja)} do normal · ${RARIDADES[t.raridade].nome.toLowerCase()} nas lojas`)) +
          "\n" + nota("O luxo tem estoque de 1 peça por loja: quando vende, demora para voltar."),
      },
      ...ESTILOS_DO_GUIA.map(([chave, e]) => ({
        emoji: e.emoji,
        titulo: `${e.nome}: ${e.onde}`,
        texto: lista(ITENS.filter((x) => x.acessorio?.estilo === chave).map((x) => {
          const t = TIERS_DE_ACESSORIO[x.acessorio!.tier];
          const loja = menorPreco(x.id);
          return `${x.emoji} **${x.nome}** · ${t.marca} ${MARCAS[chave][x.acessorio!.tier]} · +${num(t.bonus)}${loja ? ` · ${my(loja.preco)} na ${loja.empresa.nome}` : ""}`;
        })),
      })),
      {
        emoji: "🧺",
        titulo: "Limpar",
        texto: lista([
          `**🧺 Lavanderia Bolhas** (Hanazono): ${my(PRECO_DA_LIMPEZA)} por peça suja, pelo botão do cartão fixado.`,
          `**Em casa, de graça**: numa moradia onde você mora, estando na cidade dela, com 🚿 Banheiro nível ${num(BANHEIRO_QUE_LIMPA)}+ e luz.`,
        ]),
      },
    ];
  },
};

// 📅 Hoje, missões e conquistas (pedido do dono, 26/11/2026).
export const HOJE: Guia = {
  id: "hoje",
  titulo: "Hoje, missões e conquistas",
  emoji: "📅",
  resumo: "A agenda do dia, as missões que pagam XP e Mi-Yens, as conquistas e o resumo por DM.",
  grupo: "personagem",
  secoes() {
    return [
      {
        emoji: "📅",
        titulo: "A tela Hoje (`/perfil` → 📅 ou tela inicial do `/celular`)",
        texto: lista([
          "Junta o que dá para fazer e o que vence: turno, aulas, parcela do empréstimo, contas e obras da casa, fome e sede.",
          "🍙 **Consumo rápido**: consome o item da mochila que mais repõe a fome ou a sede, a que estiver mais baixa.",
          `🔔 **Resumo por DM** (desligado por padrão): uma mensagem por dia, a partir das ${num(HORA_DO_RESUMO)}h, só quando houver algo.`,
        ]),
      },
      {
        emoji: "🎯",
        titulo: "Missões",
        texto: lista([
          `**${num(POR_DIA)} do dia e ${num(POR_SEMANA)} da semana**, sorteadas entre as que você consegue fazer (turno pede emprego, aula pede matrícula...).`,
          `Cumpriu: 🎁 **Resgatar** na tela Hoje dá XP, Mi-Yens (da reserva do MiBank) e 💎 Onyra (${num(ONYRA_DA_MISSAO.d)} na do dia, ${num(ONYRA_DA_MISSAO.s)} na da semana).`,
          `${MISSAO_DO_TETO.emoji} **Fixa, todo dia, para todos:** chegar ao limite de ${num(TETO_DE_RP_POR_DIA)} mensagens de RP que valem XP dá 💎 ${num(MISSAO_DO_TETO.onyra ?? 0)} Onyra.`,
          `Do dia: ${DIARIAS.map((m) => `${m.emoji} ${m.texto.toLowerCase()} (+${num(m.xp)} XP, ${my(m.ienes)})`).join(" · ")}.`,
        ]),
      },
      {
        emoji: "🏅",
        titulo: "Conquistas",
        texto: lista(CONQUISTAS_LISTA.map((c) => `${c.emoji} **${c.nome}** · ${c.texto}`)) + "\n" + nota("Ligam sozinhas; a lista com o seu progresso fica no `/perfil` → 📅 Hoje → 🏅 Conquistas."),
      },
    ];
  },
};

// Premium (pedido do dono, 27/11/2026): Onyra e rolls; preços e regras dos dados de premium.ts.
export const PREMIUM_GUIA: Guia = {
  id: "premium",
  titulo: "Premium",
  emoji: "💎",
  resumo: "A Onyra e tudo o que ela compra: rolls, Destinos, Dotes e bilhetes.",
  grupo: "personagem",
  secoes(ctx) {
    const f = fichaDoLeitor(ctx);
    return [
      ...(f ? [{ emoji: "📌", titulo: `${f.nome}`, texto: `Você tem 💎 **${num(gemasDe(f.usuario))}** Onyra ・ nível ${num(nivelDe(progressoDe(f.usuario).xp).nivel)}` }] : []),
      { emoji: "💎", titulo: "Onyra", texto: `Ganha nas 🏅 conquistas (cada uma paga uma vez, de 💎 ${num(Math.min(...CONQUISTAS_LISTA.map((c) => c.onyra)))} a 💎 ${num(Math.max(...CONQUISTAS_LISTA.map((c) => c.onyra)))}) ou comprada com a equipe: abra um ticket no 🎫 suporte. Não vira Mi-Yens, não compra nada do jogo e não some no reset nem na troca de personagem.` },
      { emoji: "🆙", titulo: "Bilhetes 2×", texto: lista(Object.entries(ITENS_DA_LOJA).map(([id, preco]) => `${itemDoCatalogo(id)!.emoji} **${itemDoCatalogo(id)!.nome}** ・ 💎 ${num(preco)}: ${itemDoCatalogo(id)!.efeito}`)) + "\n" + nota(`Vão para a mochila e você ativa quando quiser (🔮 Especiais → ⏫ Ativar): valem ${num(DURACAO_DO_IMPULSO / 3_600_000)} h, e ativar outro igual soma mais esse tempo. O 2× XP não aumenta o limite de mensagens do dia.`) },
      { emoji: "🛍️", titulo: "Os rolls", texto: lista((Object.keys(PRODUTOS) as Produto[]).map((k) => `${PRODUTOS[k].emoji} **${PRODUTOS[k].nome}** ・ 💎 ${num(PRODUTOS[k].preco)}: ${PRODUTOS[k].texto}${k.startsWith("raca") ? ` (até o nível ${num(NIVEL_MAX_DA_RACA)})` : ""}`)) },
      { emoji: "🌠", titulo: "Destinos e Dotes", texto: lista([
        `🌠 **1 roll de Destino** ・ 💎 ${num(PRECO_DO_ROLL)}`,
        `🎴 **${num(ROLLS_NO_PACOTE)} rolls de Destino** ・ 💎 ${num(PRECO_DO_PACOTE)} (sai ${num(PRECO_DO_ROLL * ROLLS_NO_PACOTE - PRECO_DO_PACOTE)} mais barato)`,
        `🗄️ **Slot de Destino** ・ 💎 ${num(PRECO_DO_SLOT)}: compra única da conta; guarda um 2º Destino sem efeito para trocar com o ativo`,
        `🧩 **Caixa de Dotes** ・ 💎 ${num(PRECO_DA_CAIXA)}: 1 Dote sorteado, até ${num(CAIXAS_POR_SEMANA)} por semana`,
      ]) + "\n" + nota("Como funcionam, chances e pity: guias 🌠 Destinos e 🧩 Dotes. No `/premium`, botões 🌠 Destinos e 🧩 Dotes.") },
      { emoji: "✳️", titulo: "Chances do Roll premium", texto: `${textoDasChances()}\n-# Comum → premium. No premium o Humano cai para metade das chances; as outras raças dividem a outra metade na mesma proporção do comum.` },
      { emoji: "⚖️", titulo: "Você escolhe", texto: "Depois de rolar, o resultado aparece ao lado do atual e você escolhe qual fica (a Onyra já foi gasta). Raça nova devolve todos os pontos de atributo e ajusta a idade à faixa dela; potencial menor que o atributo faz ele descer e os pontos que sobram voltam livres." },
      { emoji: "♾️", titulo: "Pago é permanente", texto: "Tudo o que você ganhou com Onyra continua seu na **troca de personagem** (e num reset): bilhetes 2× guardados e o que estiver ativo, Dotes da caixa e Escolhas pagas, o 🗄️ Slot de Destino, os Destinos tirados em roll pago (resgate sem custo no 🌠 Destinos) e a Onyra que sobrou. A raça e o potencial de um roll pago: a ficha nova pode **manter** os do antigo ou ficar com os novos.\n-# Rolls já usados não voltam (foram usados): volta o que eles deram." },
      { emoji: "🕹️", titulo: "Onde", texto: "No comando `/premium`." },
    ];
  },
};

// Combate (pedido do dono, 27/11/2026): por enquanto só os status; tudo lido dos dados (racas.ts, itens.ts, combate.ts).
const NOME_DO_ATRIBUTO_GUIA: Record<string, string> = { corpo: "Corpo", destreza: "Destreza", mental: "Mental", social: "Social" };
const pontos = (c: Partial<Record<string, number>>) =>
  STATUS_DE_COMBATE.filter((s) => c[s.chave]).map((s) => `${c[s.chave]! > 0 ? "+" : ""}${c[s.chave]} ${s.nome}`).join(", ") || "nada";
export const COMBATE_GUIA: Guia = {
  id: "combate",
  titulo: "Combate",
  emoji: "⚔️",
  resumo: "Os status de combate: de onde vêm e o que raças e acessórios somam.",
  grupo: "personagem",
  secoes(ctx) {
    const f = fichaDoLeitor(ctx);
    return [
      ...(f ? [{ emoji: "📌", titulo: f.nome, texto: lista(statusDeCombate(f.usuario).map((v) => `${v.emoji} **${v.nome} ${num(v.total)}** · base ${num(v.base)}${v.bonus ? ` ${v.bonus > 0 ? "+" : ""}${num(v.bonus)} (raça e acessórios)` : ""}${v.corpo ? ` −${num(v.corpo)} (corpo)` : ""}`)) }] : []),
      { emoji: "🧭", titulo: "Ainda sem lutas", texto: "O combate e os poderes vêm depois. Os status já existem e já somam: quando chegarem, é deles que as rolagens vão partir." },
      { emoji: "📐", titulo: "De onde vêm", texto: lista(STATUS_DE_COMBATE.map((s) => `${s.emoji} **${s.nome}** (${s.texto}) = ${s.de.map((a) => NOME_DO_ATRIBUTO_GUIA[a]).join(" + ")}`)) + "\n" + nota("Os atributos que valem: ficha + acessórios limpos. Fome, sede, cansaço e ferimentos tiram pontos.") },
      { emoji: "🧬", titulo: "Raças", texto: lista(RACAS.map((r) => `${r.emoji} **${r.nome}**: ${pontos(r.combate)}`)) + "\n" + nota("Híbridos ficam com a média dos dois lados.") },
      { emoji: "🎀", titulo: "Acessórios (limpos)", texto: lista((Object.keys(ESTILOS) as EstiloDeAcessorio[]).map((e) => `${ESTILOS[e].emoji} **${ESTILOS[e].nome}**: ${([1, 2, 3, 4] as TierDeAcessorio[]).map((t) => `${TIERS_DE_ACESSORIO[t].marca} ${textoDoEfeitoDoAcessorio(e, t)}`).join(" · ")}`)) + "\n" + nota("Os 3 espaços somam. Sujo (70+) não dá nada até limpar.") },
    ];
  },
};
