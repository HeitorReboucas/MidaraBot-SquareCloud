// Guias da economia: dinheiro e MiBank, empregos, lojas e estudos.

import { PRECO_DO_BANDEJAO, REFEICOES_POR_DIA } from "../sistemas/bandejao.ts";
import { ESCOLAS } from "../data/cidades.ts";
import { EMPRESAS, NIVEIS_DE_CARGO, NIVEL_CEO, empresaPorId, type Nivel } from "../data/empresas.ts";
import { AULAS_POR_DIA, BOLSA_DO_EXCELENTE, CURSOS, DIAS_DA_APROVACAO, MINIMO_DA_AULA, cursoPorId, textoDaExigencia } from "../data/estudos.ts";
import { itemPorId } from "../data/itens.ts";
import { LOJAS } from "../data/lojas.ts";
import { ATRIBUTOS, type ChaveAtributo } from "../data/racas.ts";
import { POR_PAGINA_DO_EXTRATO, TIER_PARA } from "../sistemas/banco.ts";
import { TIERS, tierDe } from "../sistemas/celular/dados.ts";
import { PRECO_MAXIMO, PRECO_MINIMO } from "../sistemas/ceo.ts";
import { CHAVE, POR_PERSONAGEM, investimentoDe, saldoDaConta } from "../sistemas/economia.ts";
import {
  CARGO_MAXIMO_MEIO, DIAS_CEO_INATIVO, DIAS_PARA_AVISO, DIAS_PARA_DESLIGAR, FATOR_MEIO_PERIODO, MINIMO_DO_TURNO, MINIMO_MEIO_PERIODO,
  TURNO_MAXIMO_MS, XP_PROFISSIONAL_POR_TURNO, cargosDe, empregoDe, requisitos, type Emprego, type Vaga,
} from "../sistemas/empregos.ts";
import { DIAS_PARA_TRANCAR, DIAS_PARA_AVISO as AVISO_DOS_ESTUDOS, requisitosDoCurso } from "../sistemas/estudos.ts";
import { matriculaAtiva } from "../sistemas/estudos-dados.ts";
import { dinheiroDe, mochilaDe } from "../sistemas/mochila.ts";
import { JUROS_POR_DIA_DE_ATRASO, MINIMO, MULTA_DE_ATRASO, PRAZOS, SALARIOS_DE_LIMITE } from "../sistemas/emprestimos.ts";
import { CDB_MINIMO, DIVIDENDO_SEMANAL, LIMITE_ACAO, LIMITE_MICOIN, MAX_CDBS, MULTA, POUPANCA_POR_DIA, PRAZOS_DO_CDB, TAXA_ACOES, TAXA_MICOIN, TETO_POR_TIER, TIER_DA_POUPANCA, TIER_DO_RESTO } from "../sistemas/investimentos.ts";
import { IDADE_PARA_ALCOOL, REPOSICAO_DIARIA, REPOSICAO_POR_TURNO, TAXA_DO_APP, TIER_DO_APP, precoDe, taxaDaEntrega } from "../sistemas/lojas.ts";
import { RESULTADOS, RODADAS, SEGUNDOS_POR_DIFICULDADE, margemDeErro, segundosPorRodada, type Nivel as Placar } from "../sistemas/minigames/motor.ts";
import { cidadeDaChaveDoCanal, cidadeDoLeitor, fichaDoLeitor, filtrosDeCidade, ondeFica } from "./dados.ts";
import { progresso } from "../ui/container.ts";
import { dias, faixa, horas, lista, my, nota, num, ordinal, pct, type Contexto, type Guia, type Secao } from "./guia.ts";
import { CIDADES } from "../data/cidades.ts";

const atributo = (c: ChaveAtributo) => ATRIBUTOS.find((a) => a.chave === c)!;
const tier = (n: number) => `${TIERS[n] ?? `tier ${n}`} (tier ${["", "I", "II", "III", "IV"][n] ?? n})`;
const sinalPct = (f: number) => (f > 0 ? `+${pct(f)}` : f < 0 ? `−${pct(-f)}` : "0%");
const nomeDaCidade = (chave: string | undefined) => CIDADES.find((c) => c.chave === chave)?.nome ?? chave ?? "";
/** Guia com lista por cidade: o menu "Ver de…" e, sem escolha, a cidade onde o leitor está. */
const porCidade = { filtros: filtrosDeCidade, filtroPadrao: (ctx: Contexto) => cidadeDoLeitor(ctx) ?? "tokyo" };
/** "✅ você pode" ou "falta: 🌟 Nível 12 · 💬 Social 6". */
function marcaDosRequisitos(reqs: readonly { texto: string; ok: boolean }[]): string {
  const falta = reqs.filter((r) => !r.ok).map((r) => r.texto);
  return falta.length ? `🔒 falta: ${falta.join(" · ")}` : "✅ você já pode";
}

export const DINHEIRO: Guia = {
  id: "dinheiro",
  titulo: "Dinheiro e MiBank",
  emoji: "💳",
  resumo: "Carteira, conta, chave, transferências, investimentos e ranking.",
  grupo: "economia",
  secoes(ctx) {
    const tetos = TETO_POR_TIER.map((t, i) => [i, t] as const).filter(([, t]) => t > 0);
    const f = fichaDoLeitor(ctx);
    const voce: Secao[] = [];
    if (f) {
      const u = f.usuario;
      const t = tierDe(u);
      const libera = (nome: string, precisa: number) => `${t >= precisa ? "✅" : "🔒"} ${nome}`;
      voce.push({
        emoji: "📌",
        titulo: `O dinheiro de ${f.nome}`,
        texto: `💴 Carteira ${my(dinheiroDe(mochilaDe(u)))} · 💳 Conta ${my(saldoDaConta(u))}${investimentoDe(u).saldo ? ` · 📈 Investido ${my(investimentoDe(u).saldo)}` : ""}\n` +
          nota([libera("transferir", TIER_PARA.transferir), libera("investir", TIER_PARA.investir), libera("ranking", TIER_PARA.ranking)].join(" · ") + ` (pelo seu ${t ? TIERS[t]! : "celular: você ainda não tem um"})`),
      });
    }
    return [
      ...voce,
      {
        emoji: "💴",
        titulo: "Onde o dinheiro fica",
        texto: lista([
          "💴 **Carteira**: o que o personagem carrega. Paga no balcão das lojas, no `/dar` e na mesa de troca.",
          "💳 **Conta no MiBank**: salário cai aqui. Paga no balcão, no app e nas contas da casa.",
          "📈 **Investido**: poupança, CDB, ações e MiCoin (abaixo).",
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
        emoji: "💸",
        titulo: "Empréstimo (MiBank → 💸)",
        texto: lista([
          `Até **${num(SALARIOS_DE_LIMITE)} salários** do seu cargo (principal + meio período): sem emprego, sem empréstimo. Mínimo ${my(MINIMO)}, um por vez.`,
          `Prazos: ${Object.entries(PRAZOS).map(([s, j]) => `**${s} semanas** (${pct(j)} de juros)`).join(", ")}. A parcela semanal sai sozinha da conta.`,
          `Atrasou: multa de **${pct(MULTA_DE_ATRASO)}**, juros de **${pct(JUROS_POR_DIA_DE_ATRASO)} ao dia**, o salário vai direto para a dívida e o **nome fica sujo** (sem empréstimo nem investimento novo) até pagar.`,
          "Dá para **quitar** tudo de uma vez quando quiser.",
        ]) + "\n" + nota("O dinheiro sai da reserva do MiBank e os juros voltam para ela."),
      },
      {
        emoji: "📈",
        titulo: "Investimentos (MiBank → 📈)",
        texto: lista([
          `🐷 **Poupança**: ${pct(POUPANCA_POR_DIA)} ao dia, saca quando quiser (${tier(TIER_DA_POUPANCA)}).`,
          `📜 **CDB**: trava ${Object.entries(PRAZOS_DO_CDB).map(([d, t]) => `${d} dias (${pct(t)} ao dia)`).join(", ")}; a partir de ${my(CDB_MINIMO)}, até ${num(MAX_CDBS)}. Vence e volta sozinho para a conta; antes, perde o rendimento e paga **${pct(MULTA)}**.`,
          `📊 **Ações** das empresas do servidor: o preço muda uma vez por dia (até ±${pct(LIMITE_ACAO)}), acompanhando as vendas delas (as compras de quem tem a ação ou trabalha lá não contam). Taxa de ${pct(TAXA_ACOES)} na compra e na venda; dividendo de ${pct(DIVIDENDO_SEMANAL)} do valor no domingo.`,
          `🪙 **MiCoin**: cripto, sobe e cai até ${pct(LIMITE_MICOIN)} num dia, sem renda. Taxa de ${pct(TAXA_MICOIN)}.`,
          `Teto na soma do que você pôs: ${tetos.map(([i, t]) => `${TIERS[i]} ${my(t)}`).join(" · ")}.`,
        ]) + "\n" + nota(`Ações, CDB e MiCoin pedem ${tier(TIER_DO_RESTO)}. Rendimento e lucro saem da reserva do MiBank; prejuízo, taxas e multas voltam para ela.`),
      },
    ];
  },
};

/** "M¥ 960 a 1.600 (comércio) · M¥ 1.120 a 1.760 (público)". */
const salarios = (n: Nivel) => `comércio ${faixa(n.salario.comercio, (x) => `M¥ ${num(x)}`)} · público ${faixa(n.salario.publica, (x) => `M¥ ${num(x)}`)}`;

/** Os empregos do leitor: empresa, cargo, turnos e o que falta para a próxima promoção. */
function seusEmpregos(u: string, nome: string): Secao[] {
  const linhas: string[] = [];
  for (const [vaga, emp] of [["principal", empregoDe(u)], ["meio", empregoDe(u, "meio")]] as [Vaga, Emprego | undefined | null][]) {
    if (!emp) continue;
    const e = empresaPorId(emp.empresa);
    if (!e) continue;
    const cargos = cargosDe(e);
    const teto = vaga === "meio" ? Math.min(CARGO_MAXIMO_MEIO, cargos.length - 1) : cargos.length - 1;
    const proximo = emp.cargo < teto ? cargos[emp.cargo + 1] : null;
    linhas.push(`${e.emoji} **${e.nome}** · ${cargos[emp.cargo]?.nome ?? "?"}${vaga === "meio" ? " (meio período)" : ""} · tempo de experiência: ${num(emp.turnos)} turnos`);
    linhas.push(nota(proximo ? `Próximo: ${proximo.nome} · ${marcaDosRequisitos(requisitos(u, e, emp.cargo + 1, emp.turnos)).replace("você já pode", "falta só a vaga")}` : "No cargo mais alto que esta vaga permite."));
  }
  return [{ emoji: "📌", titulo: `O trabalho de ${nome}`, texto: linhas.join("\n") || "Sem emprego ainda. Veja abaixo as empresas da cidade e o que cada uma pede." }];
}

export const EMPREGOS: Guia = {
  id: "empregos",
  titulo: "Empregos",
  emoji: "💼",
  resumo: "As vagas da sua cidade, como entrar, os salários, o turno, os minigames e o CEO.",
  grupo: "economia",
  ...porCidade,
  secoes(ctx) {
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
    const f = fichaDoLeitor(ctx);
    const daCidade = EMPRESAS.filter((e) => cidadeDaChaveDoCanal(e.canal) === ctx.filtro);
    return [
      ...(f ? seusEmpregos(f.usuario, f.nome) : []),
      {
        emoji: "🏢",
        titulo: `Empresas de ${nomeDaCidade(ctx.filtro)} e o primeiro cargo`,
        texto: daCidade.map((e) => {
          const c = cargosDe(e)[0]!;
          const a = atributo(e.atributo);
          const marca = f ? `\n${nota(marcaDosRequisitos(requisitos(f.usuario, e, 0)))}` : "";
          return `${ondeFica(e)} · ${a.emoji} ${a.nome}\n${nota(`${c.nome}: M¥ ${num(c.salario)} por turno · pede ${a.nome} ${num(c.reqAtributo)} e nível ${num(c.reqNivel)}${c.estudo ? ` · ${textoDaExigencia(c.estudo)}` : ""} · ${num(cargosDe(e).length)} cargos`)}${marca}`;
        }).join("\n") || "Nenhuma empresa nesta cidade.",
      },
      {
        emoji: "📋",
        titulo: "Como entrar",
        texto: lista([
          `${num(EMPRESAS.length)} empresas (${num(publicas)} públicas, ${num(EMPRESAS.length - publicas)} comércios), cada uma num lugar de RP. Vagas no \`/celular\` → 💼 MiJobs.`,
          "Precisa de **celular** na mochila, do **atributo-chave** e do **nível** do cargo, e de vaga aberta.",
          "Depois, a **entrevista**: o minigame da empresa, precisa de Bom ou Excelente. Uma tentativa por empresa por dia.",
          "Alguns cargos pedem 🛠️ curso técnico ou 🎓 faculdade (guia 🎓 Estudos).",
        ]),
      },
      {
        emoji: "🪜",
        titulo: "Degraus de carreira",
        texto: degraus.map(({ nome, n }) =>
          `**${nome}** · ${salarios(n)} por turno\n${nota(`pede atributo ${faixa(n.atributo)}, nível ${faixa(n.nivel)}${n.turnos[1] ? `, tempo de experiência de ${faixa(n.turnos)} turnos na empresa` : ""} · ${faixa(n.vagas)} ${n.vagas[1] === 1 ? "vaga" : "vagas"}`)}`).join("\n") + "\n" +
          nota(`Cada empresa tem de ${faixa(qtdCargos)} cargos com números próprios dentro dessas faixas (veja a lista de empresas). Promoção é automática: tempo de experiência, requisitos e vaga.`),
      },
      {
        emoji: "⏱️",
        titulo: "O turno",
        texto: lista([
          "**Bater ponto** no MiJobs abre o turno e o minigame: o placar define o bônus do salário.",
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
          `Cargo mais alto, jogo mais difícil: 🔥 nos cargos do meio e 🔥🔥 nos dois do topo, cada um com **${num(SEGUNDOS_POR_DIFICULDADE)} s a menos** por rodada e situações mais exigentes (o cliente fala mais do jeito dele, mais itens para conferir). A entrevista é sempre no nível do primeiro cargo.`,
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
          "Administra pelo MiJobs: caixa, folha, promover, rebaixar e demitir (com motivo).",
          `Na loja da empresa, muda o preço (de ${pct(PRECO_MINIMO)} a ${pct(PRECO_MAXIMO)} do padrão) e repõe o estoque pelo caixa.`,
          `${num(DIAS_CEO_INATIVO)} dias sem turno: volta um cargo.`,
        ]),
      },
    ];
  },
};

export const LOJAS_E_COMPRAS: Guia = {
  id: "lojas",
  titulo: "Lojas e compras",
  emoji: "🛒",
  resumo: "O que cada loja da cidade vende, com o preço de agora; balcão, app e estoque.",
  grupo: "economia",
  ...porCidade,
  secoes(ctx) {
    const daCidade = LOJAS.filter((l) => { const e = empresaPorId(l.empresa); return e && cidadeDaChaveDoCanal(e.canal) === ctx.filtro; });
    return [
      {
        emoji: "🏪",
        titulo: `Lojas de ${nomeDaCidade(ctx.filtro)}`,
        texto: daCidade.map((l) => {
          const e = empresaPorId(l.empresa)!;
          const itens = l.itens.map((x) => {
            const it = itemPorId(x.id);
            return it ? `${it.emoji} ${it.nome} M¥ ${num(precoDe(l.empresa, x.id))}` : "";
          }).filter(Boolean);
          return `${ondeFica(e)}\n${nota(itens.join(" · "))}`;
        }).join("\n") || "Nenhuma loja nesta cidade.",
      },
      {
        emoji: "🛒",
        titulo: "Como comprar",
        texto: lista([
          "**Balcão**: no canal da loja, o botão 🛒 Abrir loja. Paga com a carteira ou a conta.",
          `**App MiMarket** (\`/celular\` → 🛒): de qualquer cidade, só pela conta, com **${pct(TAXA_DO_APP)} de entrega** (${pct(taxaDaEntrega(4))} no ${TIERS[4]}). Pede ${tier(TIER_DO_APP)}.`,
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
    ];
  },
};

export const ESTUDOS: Guia = {
  id: "estudos",
  titulo: "Estudos",
  emoji: "🎓",
  resumo: "Curso técnico e faculdade: preço, aulas, vestibular, provas e diploma.",
  grupo: "economia",
  secoes(ctx) {
    const escola = (chave: string) => ESCOLAS.find((x) => x.chave === chave);
    const f = fichaDoLeitor(ctx);
    const mat = f ? matriculaAtiva(f.usuario) : null;
    const curso = mat ? cursoPorId(mat.curso) : null;
    return [
      ...(f ? [{
        emoji: "📌",
        titulo: `Os estudos de ${f.nome}`,
        texto: mat && curso
          ? `${curso.emoji} **${curso.nome}**${curso.periodos > 1 ? ` · ${ordinal(mat.periodo + 1)} período de ${num(curso.periodos)}` : ""}\n${progresso(mat.aulas, curso.aulasPorPeriodo)} aulas${mat.pago ? "" : "\n-# ⚠️ A mensalidade deste período ainda não foi paga."}`
          : "Sem matrícula agora. Abaixo, cada curso diz se você já pode entrar.",
      }] : []),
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
          ].filter(Boolean).join(" · "))}${f && mat?.curso !== c.id ? `\n${nota(marcaDosRequisitos(requisitosDoCurso(f.usuario, c)))}` : ""}`;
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
          `Abra a aula no MiJobs → 🎓 Estudos e escreva **${num(MINIMO_DA_AULA)} caracteres** de RP em qualquer canal da escola, estando na cidade dela.`,
          `**${num(AULAS_POR_DIA.soEstuda)} aulas por dia**, ou ${num(AULAS_POR_DIA.comMeioPeriodo)} para quem também tem o meio período.`,
          `${num(DIAS_PARA_TRANCAR)} dias sem aula: a matrícula tranca (aviso por DM no ${ordinal(AVISO_DOS_ESTUDOS)} dia). O progresso fica.`,
          "Estudante é a profissão principal: só pode ter o emprego de meio período.",
        ]) + "\n" + nota(`Matrícula ativa numa faculdade dá o cargo 🎓 Matriculado(a) sozinho, que libera o dormitório da universidade (o técnico, em Hanazono, não). Quem estuda (técnico ou faculdade) come no 🍛 bandejão da Seiran por ${my(PRECO_DO_BANDEJAO)}, até ${num(REFEICOES_POR_DIA)} por dia.`),
      },
    ];
  },
};
