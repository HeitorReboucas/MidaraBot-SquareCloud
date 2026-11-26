// Guias da economia: dinheiro e MiBank, empregos, lojas e estudos.

import { ESCOLAS } from "../data/cidades.ts";
import { EMPRESAS, NIVEIS_DE_CARGO, NIVEL_CEO, empresaPorId, type Nivel } from "../data/empresas.ts";
import { AULAS_POR_DIA, BOLSA_DO_EXCELENTE, CURSOS, DIAS_DA_APROVACAO, MINIMO_DA_AULA, cursoPorId, textoDaExigencia } from "../data/estudos.ts";
import { itemPorId } from "../data/itens.ts";
import { LOJAS } from "../data/lojas.ts";
import { ATRIBUTOS, type ChaveAtributo } from "../data/racas.ts";
import { POR_PAGINA_DO_EXTRATO, TIER_PARA } from "../sistemas/banco.ts";
import { TIERS } from "../sistemas/celular/dados.ts";
import { PRECO_MAXIMO, PRECO_MINIMO } from "../sistemas/ceo.ts";
import { CHAVE, POR_PERSONAGEM } from "../sistemas/economia.ts";
import {
  CARGO_MAXIMO_MEIO, DIAS_CEO_INATIVO, DIAS_PARA_AVISO, DIAS_PARA_DESLIGAR, FATOR_MEIO_PERIODO, MINIMO_DO_TURNO, MINIMO_MEIO_PERIODO,
  TURNO_MAXIMO_MS, XP_PROFISSIONAL_POR_TURNO, cargosDe,
} from "../sistemas/empregos.ts";
import { DIAS_PARA_TRANCAR, DIAS_PARA_AVISO as AVISO_DOS_ESTUDOS } from "../sistemas/estudos.ts";
import { MULTA, PRAZO_MS, TAXA_POR_DIA, TETO_POR_TIER } from "../sistemas/investimentos.ts";
import { IDADE_PARA_ALCOOL, REPOSICAO_DIARIA, REPOSICAO_POR_TURNO, TAXA_DO_APP, TIER_DO_APP, precoDe, taxaDaEntrega } from "../sistemas/lojas.ts";
import { RESULTADOS, RODADAS, margemDeErro, segundosPorRodada, type Nivel as Placar } from "../sistemas/minigames/motor.ts";
import { ondeFica } from "./dados.ts";
import { dias, faixa, horas, lista, my, nota, num, ordinal, pct, type Guia } from "./guia.ts";

const atributo = (c: ChaveAtributo) => ATRIBUTOS.find((a) => a.chave === c)!;
const tier = (n: number) => `${TIERS[n] ?? `tier ${n}`} (tier ${["", "I", "II", "III", "IV"][n] ?? n})`;
const sinalPct = (f: number) => (f > 0 ? `+${pct(f)}` : f < 0 ? `−${pct(-f)}` : "0%");

export const DINHEIRO: Guia = {
  id: "dinheiro",
  titulo: "Dinheiro e MiBank",
  emoji: "💳",
  resumo: "Carteira, conta, chave, transferências, investimentos e ranking.",
  grupo: "economia",
  secoes() {
    const tetos = TETO_POR_TIER.map((t, i) => [i, t] as const).filter(([, t]) => t > 0);
    return [
      {
        emoji: "💴",
        titulo: "Onde o dinheiro fica",
        texto: lista([
          "💴 **Carteira**: o que o personagem carrega. Paga no balcão das lojas, no `/dar` e na mesa de troca.",
          "💳 **Conta no MiBank**: salário cai aqui. Paga no balcão, no app e nas contas da casa.",
          "📈 **Investido**: rende devagar (abaixo).",
          `Personagem novo começa com ${my(POR_PERSONAGEM.carteira)} na carteira.`,
        ]) + "\n" + nota("Mi-Yens nunca nascem nem somem: salários saem da reserva do MiBank e compras voltam para ela."),
      },
      {
        emoji: "🏦",
        titulo: "MiBank (/celular → 💳)",
        texto: lista([
          "Depositar e sacar entre carteira e conta, grátis.",
          `Transferir pela **chave** (você escolhe, de ${num(CHAVE.min)} a ${num(CHAVE.max)} caracteres, e ela **não troca nunca**): pede ${tier(TIER_PARA.transferir)}.`,
          `Extrato de ${num(POR_PAGINA_DO_EXTRATO)} em ${num(POR_PAGINA_DO_EXTRATO)}.`,
          `🏆 Ranking dos mais ricos do servidor: pede ${tier(TIER_PARA.ranking)}.`,
        ]),
      },
      {
        emoji: "📈",
        titulo: "Investimentos",
        texto: lista([
          `Rende **${pct(TAXA_POR_DIA)} ao dia**, pago pela reserva (reserva vazia: não rende).`,
          `Prazo de **${dias(PRAZO_MS)}** desde a última aplicação. Antes disso, só resgate total, perdendo o rendimento e com **${pct(MULTA)} de multa**.`,
          `Teto aplicado: ${tetos.map(([i, t]) => `${TIERS[i]} ${my(t)}`).join(" · ")}.`,
        ]) + "\n" + nota(`Investir pede ${tier(TIER_PARA.investir)}.`),
      },
    ];
  },
};

/** "M¥ 960 a 1.600 (comércio) · M¥ 1.120 a 1.760 (público)". */
const salarios = (n: Nivel) => `comércio ${faixa(n.salario.comercio, (x) => `M¥ ${num(x)}`)} · público ${faixa(n.salario.publica, (x) => `M¥ ${num(x)}`)}`;

export const EMPREGOS: Guia = {
  id: "empregos",
  titulo: "Empregos",
  emoji: "💼",
  resumo: "Como entrar, os salários, o turno, os minigames, o meio período e o CEO.",
  grupo: "economia",
  secoes() {
    const margem1 = Array.from({ length: 20 }, (_, i) => i).find((a) => margemDeErro(a) >= 1);
    const margem2 = Array.from({ length: 20 }, (_, i) => i).find((a) => margemDeErro(a) >= 2);
    const degraus = [
      { nome: "Inicial", n: NIVEIS_DE_CARGO[0] },
      { nome: "Efetivo", n: NIVEIS_DE_CARGO[1] },
      { nome: "Chefe", n: NIVEIS_DE_CARGO[2] },
      { nome: "👑 CEO", n: NIVEL_CEO },
    ];
    const publicas = EMPRESAS.filter((e) => e.tipo === "publica").length;
    const tamanhos = EMPRESAS.map((e) => cargosDe(e).length);
    const qtdCargos = [Math.min(...tamanhos), Math.max(...tamanhos)] as const;
    return [
      {
        emoji: "📋",
        titulo: "Como entrar",
        texto: lista([
          `${num(EMPRESAS.length)} empresas (${num(publicas)} públicas, ${num(EMPRESAS.length - publicas)} comércios), cada uma num lugar de RP. Vagas no \`/celular\` → 💼 MidaraJobs.`,
          "Precisa de **celular** na mochila, do **atributo-chave** e do **nível** do cargo, e de vaga aberta.",
          "Depois, a **entrevista**: o minigame da empresa, precisa de Bom ou Excelente. Uma tentativa por empresa por dia.",
          "Alguns cargos pedem 🛠️ curso técnico ou 🎓 faculdade (guia 🎓 Estudos).",
        ]),
      },
      {
        emoji: "🪜",
        titulo: "Degraus de carreira",
        texto: degraus.map(({ nome, n }) =>
          `**${nome}** · ${salarios(n)} por turno\n${nota(`pede atributo ${faixa(n.atributo)}, nível ${faixa(n.nivel)}${n.turnos[1] ? `, ${faixa(n.turnos)} turnos na empresa` : ""} · ${faixa(n.vagas)} ${n.vagas[1] === 1 ? "vaga" : "vagas"}`)}`).join("\n") + "\n" +
          nota(`Cada empresa tem de ${faixa(qtdCargos)} cargos com números próprios dentro dessas faixas (veja a lista de empresas). Promoção é automática: turnos, requisitos e vaga.`),
      },
      {
        emoji: "⏱️",
        titulo: "O turno",
        texto: lista([
          "**Bater ponto** no MidaraJobs abre o turno e o minigame: o placar define o bônus do salário.",
          `Escreva **${num(MINIMO_DO_TURNO)} caracteres** de RP no canal da empresa (regras do XP). Fecha sozinho em ${horas(TURNO_MAXIMO_MS)}.`,
          "Um turno por dia. O salário cai na conta; caixa da empresa vazio deixa o pagamento pendente até entrar dinheiro.",
          `+${num(XP_PROFISSIONAL_POR_TURNO)} XP profissional por turno.`,
          `${num(DIAS_PARA_DESLIGAR)} dias sem turno: desligado(a) (aviso por DM no ${ordinal(DIAS_PARA_AVISO)} dia).`,
        ]),
      },
      {
        emoji: "🎮",
        titulo: "Minigames",
        texto: lista([
          `${num(RODADAS)} rodadas com tempo: **${num(segundosPorRodada(0))} s + ${num(segundosPorRodada(1) - segundosPorRodada(0))} s por ponto** do atributo-chave.`,
          margem1 !== undefined && margem2 !== undefined ? `Atributo ${num(margem1)}+ perdoa 1 erro; ${num(margem2)}+ perdoa 2.` : null,
          `Placar: ${(Object.keys(RESULTADOS) as Placar[]).map((k) => `${RESULTADOS[k].emoji} ${RESULTADOS[k].nome} ${sinalPct(RESULTADOS[k].bonus)}`).join(" · ")} no salário.`,
          "Largar o jogo no meio conta como Mal.",
        ]),
      },
      {
        emoji: "🔁",
        titulo: "Meio período (segundo emprego)",
        texto: lista([
          "Em outra empresa, só depois do principal, com entrevista.",
          `Paga **${pct(FATOR_MEIO_PERIODO)}** do salário; o turno pede **${num(MINIMO_MEIO_PERIODO)}** caracteres e não passa do ${ordinal(CARGO_MAXIMO_MEIO + 1)} cargo.`,
          "Quem estuda só tem o meio período (o estudo é a profissão principal).",
        ]),
      },
      {
        emoji: "👑",
        titulo: "CEO",
        texto: lista([
          "Último cargo, vaga única, chega por promoção.",
          "Administra pelo MidaraJobs: caixa, folha, promover, rebaixar e demitir (com motivo).",
          `Na loja da empresa, muda o preço (de ${pct(PRECO_MINIMO)} a ${pct(PRECO_MAXIMO)} do padrão) e repõe o estoque pelo caixa.`,
          `${num(DIAS_CEO_INATIVO)} dias sem turno: volta um cargo.`,
        ]),
      },
      {
        emoji: "🏢",
        titulo: "As empresas e o primeiro cargo",
        texto: EMPRESAS.map((e) => {
          const c = cargosDe(e)[0]!;
          const a = atributo(e.atributo);
          return `${ondeFica(e)} · ${a.emoji} ${a.nome}\n${nota(`${c.nome}: M¥ ${num(c.salario)} por turno · pede ${a.nome} ${num(c.reqAtributo)} e nível ${num(c.reqNivel)}${c.estudo ? ` · ${textoDaExigencia(c.estudo)}` : ""} · ${num(cargosDe(e).length)} cargos`)}`;
        }).join("\n"),
      },
    ];
  },
};

export const LOJAS_E_COMPRAS: Guia = {
  id: "lojas",
  titulo: "Lojas e compras",
  emoji: "🛒",
  resumo: "Balcão e app, estoque, álcool e o que cada loja vende, com o preço de agora.",
  grupo: "economia",
  secoes() {
    return [
      {
        emoji: "🛒",
        titulo: "Como comprar",
        texto: lista([
          "**Balcão**: no canal da loja, o botão 🛒 Abrir loja. Paga com a carteira ou a conta.",
          `**App MidaraMarket** (\`/celular\` → 🛒): de qualquer cidade, só pela conta, com **${pct(TAXA_DO_APP)} de entrega** (${pct(taxaDaEntrega(4))} no ${TIERS[4]}). Pede ${tier(TIER_DO_APP)}.`,
          `Bebida alcoólica só para personagem com ${num(IDADE_PARA_ALCOOL)} anos ou mais.`,
        ]),
      },
      {
        emoji: "📦",
        titulo: "Estoque",
        texto: lista([
          "Cada loja tem estoque limitado por item.",
          `Repõe ${pct(REPOSICAO_DIARIA)} por dia sozinho e ${pct(REPOSICAO_POR_TURNO)} a cada turno de funcionário.`,
          "O preço muda de loja para loja, e o CEO de cada uma pode ajustar.",
        ]),
      },
      {
        emoji: "🏪",
        titulo: "O que cada loja vende",
        texto: LOJAS.map((l) => {
          const e = empresaPorId(l.empresa);
          if (!e) return "";
          const itens = l.itens.map((x) => {
            const it = itemPorId(x.id);
            return it ? `${it.emoji} ${it.nome} M¥ ${num(precoDe(l.empresa, x.id))}` : "";
          }).filter(Boolean);
          return `${ondeFica(e)}\n${nota(itens.join(" · "))}`;
        }).filter(Boolean).join("\n"),
      },
    ];
  },
};

export const ESTUDOS: Guia = {
  id: "estudos",
  titulo: "Estudos",
  emoji: "🎓",
  resumo: "Curso técnico e faculdade: preço, aulas, vestibular, provas e diploma.",
  grupo: "economia",
  secoes() {
    const escola = (chave: string) => ESCOLAS.find((x) => x.chave === chave);
    return [
      {
        emoji: "📚",
        titulo: "Cursos",
        texto: CURSOS.map((c) => {
          const e = escola(c.escola);
          const pede = c.pede ? cursoPorId(c.pede)?.nome : null;
          return `${c.emoji} **${c.nome}** · ${c.resumo}\n${nota([
            e ? `${e.nome} (${e.local})` : null,
            c.periodos > 1 ? `${num(c.periodos)} períodos de ${num(c.aulasPorPeriodo)} aulas` : `${num(c.aulasPorPeriodo)} aulas`,
            `M¥ ${num(c.mensalidade)}${c.periodos > 1 ? " por período" : ""}`,
            `nível ${num(c.nivelMinimo)}+`,
            pede ? `depois do ${pede}` : null,
            c.vestibular ? `vestibular de ${atributo(c.atributo).nome}` : null,
          ].filter(Boolean).join(" · "))}`;
        }).join("\n"),
      },
      {
        emoji: "✏️",
        titulo: "Vestibular e provas",
        texto: lista([
          `A faculdade entra pelo **vestibular** (minigame da área): Bom aprova; **Excelente dá bolsa de ${pct(BOLSA_DO_EXCELENTE)}** em todos os períodos.`,
          `A aprovação vale ${num(DIAS_DA_APROVACAO)} dias. Um vestibular por área por dia.`,
          "No fim de cada período, a **prova** (Bom ou melhor, uma por dia) libera o próximo período ou o diploma.",
        ]),
      },
      {
        emoji: "🏫",
        titulo: "Aulas",
        texto: lista([
          `Abra a aula no MidaraJobs → 🎓 Estudos e escreva **${num(MINIMO_DA_AULA)} caracteres** de RP em qualquer canal da escola, estando na cidade dela.`,
          `**${num(AULAS_POR_DIA.soEstuda)} aulas por dia**, ou ${num(AULAS_POR_DIA.comMeioPeriodo)} para quem também tem o meio período.`,
          `${num(DIAS_PARA_TRANCAR)} dias sem aula: a matrícula tranca (aviso por DM no ${ordinal(AVISO_DOS_ESTUDOS)} dia). O progresso fica.`,
          "Estudante é a profissão principal: só pode ter o emprego de meio período.",
        ]) + "\n" + nota("Matrícula ativa dá o cargo 🎓 Matriculado(a), que libera o dormitório da universidade."),
      },
    ];
  },
};
