// Guias do mundo: cidades, viagem, moradia e celular.

import { BONUS_DO_OPCIONAL, IDADE_DA_NOITE, LAZERES, TIPOS_DE_LAZER, textoDoEfeito, type TipoDeLazer } from "../sistemas/lazer.ts";
import { OPCIONAIS_DA_NOITE } from "../sistemas/minigames/jogos-lazer.ts";
import { PARTE_DA_LOJA } from "../sistemas/lojas.ts";
import { jogoDa } from "../sistemas/minigames/motor.ts";
import { CIDADES, ESCOLAS, type ChaveCidade } from "../data/cidades.ts";
import { COMODOS, HORAS_DE_OBRA, PLANTAS, TIPOS_DE_COMODO, efeitoDoNivel } from "../data/comodos.ts";
import { EMPRESAS, empresaPorId } from "../data/empresas.ts";
import { ITENS } from "../data/itens.ts";
import { LOJAS } from "../data/lojas.ts";
import { CIDADE_DOS_APARTAMENTOS, CONTAS, EMPRESA_DO_HOTEL, MAX_NOITES, MORADIAS, PARTE_DA_VENDA, QUARTOS, TIPOS, type TipoDeMoradia } from "../data/moradias.ts";
import { TIER_PARA } from "../sistemas/banco.ts";
import { contasDe, comodosIniciais, iptuDe } from "../sistemas/casa-efeitos.ts";
import { APPS, POR_TIER, TIERS, TIER_DA_FOTO_NO_JORNAL, tierDe } from "../sistemas/celular/dados.ts";
import { TETO_POR_TIER } from "../sistemas/investimentos.ts";
import { TIER_DO_APP, taxaDaEntrega } from "../sistemas/lojas.ts";
import { DIAS_DE_ATRASO, hospedado, moradiasDe, nomeDaMoradia, ondeEMorador, semanalDe, type Moradia } from "../sistemas/moradia.ts";
import { GRUPO_MAXIMO, MEIOS, MEIOS_PROPRIOS, MEIOS_PUBLICOS, PRECO_DO_PASSE, REGIAO, TERMINAIS, cotarPara, distancia, localDe, nomeDaCidade, veiculosDe, type Distancia } from "../sistemas/viagem.ts";
import { canal, cidadeDaEmpresa, cidadeDoLeitor, fichaDoLeitor, menorPreco, ondeFica } from "./dados.ts";
import { faixa, juntar, lista, my, nota, num, pct, qtd, type Guia, type Secao } from "./guia.ts";

const NOME_DA_REGIAO = { kanto: "Kanto", kansai: "Kansai", hokkaido: "Hokkaido" } as const;
const NOME_DA_DISTANCIA: Record<Distancia, string> = { perto: "perto", longe: "longe", muito: "muito longe" };
const DISTANCIAS: Distancia[] = ["perto", "longe", "muito"];

export const CIDADES_E_ESCOLAS: Guia = {
  id: "cidades",
  titulo: "Cidades e escolas",
  emoji: "🗾",
  resumo: "As cidades do mapa, as escolas e o que tem em cada uma.",
  grupo: "mundo",
  secoes(ctx) {
    const aqui = cidadeDoLeitor(ctx);
    const naCidade = (nome: string) => EMPRESAS.filter((e) => cidadeDaEmpresa(e) === nome);
    const lojas = new Set(LOJAS.map((l) => l.empresa));
    return [
      {
        emoji: "🏙️",
        titulo: `Cidades (${num(CIDADES.length)})`,
        texto: CIDADES.map((c) => {
          const emp = naCidade(c.nome);
          const comLoja = emp.filter((e) => lojas.has(e.id)).length;
          return `${c.emoji} **${c.nome}** (${c.jp}) · ${NOME_DA_REGIAO[REGIAO[c.chave]]}${c.chave === aqui ? " · 📍 você está aqui" : ""}\n${nota(`${c.lema} · ${num(c.lugares.length)} lugares · ${num(emp.length)} empresas, ${num(comLoja)} com loja`)}`;
        }).join("\n"),
      },
      {
        emoji: "🎓",
        titulo: "Escolas",
        texto: ESCOLAS.map((e) => `${e.emoji} **${e.nome}** · em ${e.local}\n${nota(`${e.lema} · ${num(e.lugares.length)} lugares`)}`).join("\n") + "\n" +
          nota("Cada escola tem categoria própria e aparece para quem está na cidade dela."),
      },
      {
        emoji: "🗺️",
        titulo: "Mapa e guia no celular",
        texto: lista([
          "`/celular` → 🗺️ MiMap: o mapa do Japão e, em cada cidade, o mapa de cima com as lojas e as empresas.",
          "📖 Guia da cidade: o que tem em cada lugar, ideias de cena e quanto custa o trem até lá.",
        ]),
      },
    ];
  },
};

export const VIAGEM: Guia = {
  id: "viagem",
  titulo: "Viagem",
  emoji: "🚆",
  resumo: "Distâncias, trem, ônibus, táxi e veículos próprios, com tempo e preço.",
  grupo: "mundo",
  secoes(ctx) {
    const regioes = [...new Set(Object.values(REGIAO))];
    const cidadesDa = (r: string) => CIDADES.filter((c) => REGIAO[c.chave] === r).map((c) => c.nome);
    const umaDa = (r: string) => CIDADES.find((c) => REGIAO[c.chave] === r)!.chave as ChaveCidade;
    const pares: string[] = [];
    for (const [i, a] of regioes.entries()) for (const b of regioes.slice(i + 1)) {
      const d = distancia(umaDa(a), umaDa(b));
      if (d) pares.push(`${NOME_DA_REGIAO[a]} ↔ ${NOME_DA_REGIAO[b]}: ${NOME_DA_DISTANCIA[d]}`);
    }
    const tabela = (meio: string, dinheiro: string) => {
      const m = MEIOS[meio]!;
      return DISTANCIAS.map((d) => {
        const min = m.minutos[d];
        const custo = m.custo[d];
        if (min === null || custo === null) return `${NOME_DA_DISTANCIA[d]}: não vai`;
        return `${NOME_DA_DISTANCIA[d]} ${m.instantaneo ? "na hora" : `${num(min)} min`}${custo ? ` · ${dinheiro ? `${dinheiro} ` : ""}M¥ ${num(custo)}` : m.instantaneo ? "" : " · grátis"}`;
      }).join(" ・ ");
    };
    const bilheterias = Object.entries(TERMINAIS).map(([chave, cidade]) => `${canal(chave, chave.split("_")[1] ?? chave)} (${nomeDaCidade(cidade)})`);
    const f = fichaDoLeitor(ctx);
    const voce: Secao[] = [];
    if (f) {
      const u = f.usuario;
      const l = localDe(u);
      const meus = veiculosDe(u);
      const linhas = CIDADES.filter((c) => c.chave !== l.cidade).map((c) => {
        const d = distancia(l.cidade, c.chave)!;
        const cotas = [...MEIOS_PUBLICOS, ...meus].map((m) => [m, cotarPara(u, l.cidade, c.chave, m)] as const).filter(([, q]) => q.ok)
          .map(([m, q]) => `${MEIOS[m]!.emoji} ${MEIOS[m]!.instantaneo ? "na hora" : `${num((q as { minutos: number }).minutos)} min`}${(q as { custo: number }).custo ? ` M¥ ${num((q as { custo: number }).custo)}` : ""}`);
        return `${c.emoji} **${c.nome}** · ${NOME_DA_DISTANCIA[d]}\n${nota(cotas.join(" · "))}`;
      });
      voce.push({
        emoji: "📌",
        titulo: l.viagem ? `${f.nome} está viajando para ${nomeDaCidade(l.viagem.destino)}` : `Saindo de ${nomeDaCidade(l.cidade)}`,
        texto: l.viagem ? `Chega <t:${Math.floor(l.viagem.chega / 1000)}:R>.` : `${linhas.join("\n")}${meus.length ? "" : `\n${nota("Sem veículo próprio: só o transporte público.")}`}`,
      });
    }
    return [
      ...voce,
      {
        emoji: "📍",
        titulo: "Distâncias",
        texto: lista([
          ...regioes.map((r) => `**${NOME_DA_REGIAO[r]}**: ${juntar(cidadesDa(r))}`),
          `Mesma região: perto. ${pares.join(". ")}.`,
          "A viagem demora minutos de verdade: em trânsito, nenhuma cidade aparece. Ao chegar, só a categoria da cidade nova.",
          "🚆 **Chat da viagem**: ao partir, abre um tópico privado em 🚆 EM VIAGEM com quem viaja junto. A janela muda com o caminho, o RP lá vale XP como nas cidades e o tópico fecha na chegada.",
        ]),
      },
      {
        emoji: "🚉",
        titulo: "Transporte público",
        texto: MEIOS_PUBLICOS.map((k) => {
          const m = MEIOS[k]!;
          return `${m.emoji} **${m.nome}**${m.passageiros ? ` · leva ${num(m.passageiros)}` : ""}\n${nota(tabela(k, ""))}`;
        }).join("\n") + "\n" + lista([
          `🎫 **Passe de trem**: ${my(PRECO_DO_PASSE)}, vale uma viagem de trem para qualquer cidade.`,
          `Passagem e passe só na bilheteria: ${juntar(bilheterias)}.`,
          `👥 **Em grupo** (trem e ônibus): chame até ${num(GRUPO_MAXIMO - 1)} amigos; cada um entra pagando a própria passagem (ou com o Passe) e vocês partem juntos. O táxi é um carro só: quem chama paga e leva até ${num(MEIOS.taxi!.passageiros)}.`,
        ]),
      },
      {
        emoji: "🚗",
        titulo: "Veículos próprios",
        texto: MEIOS_PROPRIOS.map((k) => {
          const m = MEIOS[k]!;
          const loja = menorPreco(k);
          const extras = [
            m.passageiros ? `leva ${num(m.passageiros)}` : "só você",
            m.manutencao ? `manutenção ${my(m.manutencao)} por semana` : null,
            loja ? `${my(loja.preco)} no ${loja.empresa.emoji} ${loja.empresa.nome}` : null,
          ].filter(Boolean).join(" · ");
          return `${m.emoji} **${m.nome}** · ${extras}\n${nota(tabela(k, "combustível"))}`;
        }).join("\n") + "\n" + nota("Sai pelo `/perfil` ou pelo `/celular` → MiMap; o combustível vai da conta para a reserva. Passageiros embarcam pelo convite no canal."),
      },
    ];
  },
};

/** Uma moradia nova do tipo, só para calcular as contas pelos números de verdade. */
const novaDoTipo = (tipo: TipoDeMoradia) => ({ tipo, comodos: comodosIniciais(tipo), moradores: [] }) as unknown as Moradia;
const FORMATO = { topico: "um tópico", canal: "um canal", forum: "um fórum (um post por cômodo)" } as const;

export const MORADIA: Guia = {
  id: "moradia",
  titulo: "Moradia",
  emoji: "🏠",
  resumo: "Apartamento, casa e mansão: preço, contas, cômodos, obras e o hotel.",
  grupo: "mundo",
  secoes(ctx) {
    const app = APPS.find((a) => a.id === "home");
    const f = fichaDoLeitor(ctx);
    const voce: Secao[] = [];
    if (f) {
      const u = f.usuario;
      const minhas = moradiasDe(u).map(([, m]) => `👑 **${nomeDaMoradia(m)}** · contas M¥ ${num(semanalDe(m))} por semana${m.devendo ? ` · ⚠️ devendo M¥ ${num(m.devendo)} (sem luz e água)` : ""}`);
      const moro = ondeEMorador(u).map(([, m]) => `🫂 Morador(a) em **${nomeDaMoradia(m)}**`);
      const hotel = hospedado(u) ? ["🏨 Hospedado(a) no hotel"] : [];
      voce.push({ emoji: "📌", titulo: `Onde ${f.nome} mora`, texto: [...minhas, ...moro, ...hotel].join("\n") || "Ainda sem moradia. O hotel aluga quartos por noite; para comprar, o MiHome." });
    }
    const hotel = empresaPorId(EMPRESA_DO_HOTEL);
    const horasDeObra = [Math.min(...HORAS_DE_OBRA.slice(1)), Math.max(...HORAS_DE_OBRA)] as const;
    return [
      ...voce,
      {
        emoji: "🏘️",
        titulo: "Tipos",
        texto: TIPOS.map((t) => {
          const d = MORADIAS[t];
          const p = PLANTAS[t];
          const m = novaDoTipo(t);
          const iptu = iptuDe(m);
          return `${d.emoji} **${d.nome}** · ${my(d.compra)}\n${nota(`${d.resumo} É ${FORMATO[d.formato]}. ${qtd(p.iniciais.length, "cômodo")} + ${qtd(p.livres, "espaço livre", "espaços livres")}, até o nível ${num(p.nivelMaximo)}. Contas: M¥ ${num(contasDe(m))} por semana${iptu ? ` + IPTU M¥ ${num(iptu)}` : ""}${t === "apartamento" ? `. Sempre em ${nomeDaCidade(CIDADE_DOS_APARTAMENTOS as ChaveCidade)}` : ""}.`)}`;
        }).join("\n"),
      },
      {
        emoji: "🔑",
        titulo: "Comprar e manter",
        texto: lista([
          `Tudo pelo \`/celular\` → 🏠 MiHome${app ? ` (pede ${TIERS[app.tier]})` : ""}, pagando pela conta. Uma de cada tipo.`,
          `Contas da casa (luz, água e gás) toda semana: o peso dos cômodos × M¥ ${Object.entries(CONTAS.porPeso).map(([t, v]) => `${num(v)} (${MORADIAS[t as TipoDeMoradia].nome.toLowerCase()})`).join(" / ")} + M¥ ${num(CONTAS.porMorador)} por morador.`,
          "Conta que não passa: a casa fica sem luz e água (os cômodos param) até alguém pagar; qualquer morador paga.",
          `A mansão também paga IPTU; ${num(DIAS_DE_ATRASO)} dias de atraso e ela é perdida.`,
          `Vender devolve ${pct(PARTE_DA_VENDA)} do que você pagou (compra + obras).`,
          "Só aparece para quem está na cidade dela. O dono convida, escolhe moradores e abre a visitas.",
        ]),
      },
      {
        emoji: "🛋️",
        titulo: "Cômodos",
        texto: TIPOS_DE_COMODO.map((t) => {
          const c = COMODOS[t];
          const onde = PLANTAS.apartamento.iniciais.includes(t) ? "vem em toda moradia" : `constrói ${c.onde.length === TIPOS.length ? "em qualquer uma" : `em ${juntar(c.onde.map((x) => MORADIAS[x].nome.toLowerCase()))}`} por M¥ ${num(c.construir)}`;
          return `${c.emoji} **${c.nome}** · ${c.resumo}\n${nota(`${onde} · nível 1: ${efeitoDoNivel(t, 1)}`)}`;
        }).join("\n") + "\n" + nota(`Obras: uma por vez, só o dono ou um responsável, de ${faixa(horasDeObra)} h. O cômodo segue funcionando no nível antigo até ficar pronto.`),
      },
      {
        emoji: "🏨",
        titulo: "Hotel e dormitório",
        texto: lista([
          `${hotel ? ondeFica(hotel) : "Hotel"}: ${Object.values(QUARTOS).map((q) => `${q.emoji} ${q.nome} ${my(q.noite)}`).join(" · ")} por noite, de 1 a ${num(MAX_NOITES)} noites.`,
          "Quarto é um tópico privado: tranca ao vencer e reabre ao pagar de novo. Descansar no hotel também dá banho.",
          "Dormitório da universidade: para quem está matriculado(a) numa faculdade (o bot dá o 🎓 Matriculado(a) sozinho e tira quando a matrícula acaba ou tranca).",
        ]),
      },
    ];
  },
};

export const CELULAR: Guia = {
  id: "celular",
  titulo: "Celular e MiHub",
  emoji: "📱",
  resumo: "Os tiers de celular, o preço, os apps e o que cada um libera.",
  grupo: "mundo",
  secoes(ctx) {
    const romano = ["", "I", "II", "III", "IV"];
    const f = fichaDoLeitor(ctx);
    const meu = f ? tierDe(f.usuario) : -1;
    const tiers = [1, 2, 3, 4].map((t) => {
      const item = ITENS.find((x) => x.tier === t);
      const loja = item ? menorPreco(item.id) : null;
      const apps = APPS.filter((a) => a.tier === t).map((a) => `${a.emoji} ${a.nome}`);
      const extras = [
        `${num(POR_TIER.contatos[t]!)} contatos`,
        `${num(POR_TIER.mensagens[t]!)} mensagens guardadas por conversa`,
        POR_TIER.legenda[t] ? `legenda de ${num(POR_TIER.legenda[t]!)} no Gram` : null,
        POR_TIER.anuncios[t] ? `${qtd(POR_TIER.anuncios[t]!, "anúncio")} nos classificados` : null,
        TIER_PARA.transferir === t ? "transferir no MiBank" : null,
        TETO_POR_TIER[t] ? `investir até M¥ ${num(TETO_POR_TIER[t]!)}` : null,
        TIER_PARA.ranking === t ? "ranking do banco" : null,
        TIER_DA_FOTO_NO_JORNAL === t ? "foto nas matérias do jornal" : null,
        t >= TIER_DO_APP ? `entrega do Market ${pct(taxaDaEntrega(t))}` : null,
      ].filter(Boolean).join(" · ");
      return `${item?.emoji ?? "📱"} **${TIERS[t]}** (tier ${romano[t]})${t === meu ? " · 📍 o seu" : ""}${loja ? ` · ${my(loja.preco)} no ${loja.empresa.emoji} ${loja.empresa.nome}` : ""}\n${apps.length ? `${t > 1 ? "+ " : ""}${apps.join(", ")}\n` : ""}${nota(extras)}`;
    });
    return [
      ...(f && meu === 0 ? [{ emoji: "📌", titulo: `${f.nome} ainda não tem celular`, texto: "Sem celular não há emprego, banco pelo app nem MiHub. O mais barato está logo abaixo." }] : []),
      { emoji: "📶", titulo: "Tiers", texto: tiers.join("\n") + "\n" + nota("Vale o melhor celular da mochila; cada tier tem tudo o dos de baixo.") },
      {
        emoji: "📲",
        titulo: "Apps",
        texto: lista(APPS.map((a) => `${a.emoji} **${a.nome}** · ${a.resumo} · tier ${romano[a.tier]}`)) + "\n" +
          nota("Quem tem celular vê a categoria 📱 MIHUB. Notificação só no celular, nunca por DM."),
      },
    ];
  },
};


// 🎟️ Lazer (pedido do dono, 27/11/2026): os lugares que vendem entrada e o que ela faz; tudo dos dados.
export const LAZER: Guia = {
  id: "lazer",
  titulo: "Lazer: onsen, karaokê, cinema...",
  emoji: "🎟️",
  resumo: "Os lugares de lazer: preço da entrada, o que ela faz e a entrada em dupla.",
  grupo: "mundo",
  secoes() {
    const lugar = (chave: string) => {
      const [c, slug] = chave.split("_") as [string, string];
      const cidade = CIDADES.find((x) => x.chave === c);
      return { cidade: cidade?.nome ?? c, lugar: cidade?.lugares.find((l) => l.slug === slug) };
    };
    return [
      {
        emoji: "🎟️",
        titulo: "Como funciona",
        texto: lista([
          "No cartão fixado do lugar: **🎟️ Entrar** (da carteira; sem dinheiro nela, da conta). Precisa estar na cidade.",
          "**💞 Em dupla**: convide alguém que está na mesma cidade; a pessoa **aceita** no canal, você paga as duas entradas e o efeito **dobra** para os dois. Na diversão, o jogo abre **no canal, para os dois**: você joga as rodadas 1 e 3, quem aceitou a 2, e vale o melhor tempo dos dois. Trocando RP ali depois, vira **encontro**.",
          `Uma entrada por dia em cada lugar. Bar e clube: só ${num(IDADE_DA_NOITE)}+.`,
          `**Opcional da noite**: no bar (🍸 fazer o seu drinque) e no clube (🎶 seguir a batida do DJ), quem já entrou hoje pode jogar uma vez, se quiser: Excelente soma **+${num(BONUS_DO_OPCIONAL.excelente)}%**, Bom +${num(BONUS_DO_OPCIONAL.bom)}%, Raspando +${num(BONUS_DO_OPCIONAL.raspando)}% ao XP de RP da entrada. Não jogar não tira nada.`,
          `Todo lugar de lazer é também uma **empresa**: dá para trabalhar lá (💼 MiJobs), e ${num(Math.round(PARTE_DA_LOJA * 100))}% da entrada vai para o caixa dela.`,
        ]),
      },
      ...(Object.keys(TIPOS_DE_LAZER) as TipoDeLazer[]).map((t) => ({
        emoji: TIPOS_DE_LAZER[t].emoji,
        titulo: TIPOS_DE_LAZER[t].nome,
        texto: lista(Object.entries(LAZERES).filter(([, l]) => l.tipo === t).map(([chave, l]) => {
          const x = lugar(chave);
          const jogo = l.tipo === "diversao" ? jogoDa(chave) : null;
          const opcional = OPCIONAIS_DA_NOITE[chave] ? jogoDa(OPCIONAIS_DA_NOITE[chave]!) : null;
          return `${x.lugar?.emoji ?? "🎟️"} **${x.lugar?.titulo ?? chave}** (${x.cidade}) · ${my(l.preco)} · ${jogo ? `🎮 ${jogo.nome}: ` : ""}${textoDoEfeito(l)}${opcional ? ` · opcional: ${opcional.nome}` : ""}`;
        })),
      })),
    ];
  },
};
