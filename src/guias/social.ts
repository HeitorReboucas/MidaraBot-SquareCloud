// Guias da vida em casa e social: cozinha, convivência na moradia, redes do celular (Chat, Gram, Match, News,
// classificados) e aniversários. Mesma regra dos outros: número do código é lido, nunca digitado.

import { ienes } from "../sistemas/mochila.ts";
import { MAX_AFINIDADE, POR_CORACAO, TETO_POR_DIA } from "../sistemas/afinidade.ts";
import { GESTACAO_MS, IMPOSTO_DA_HERANCA, NIVEL_PARA_TROCAR } from "../sistemas/familia.ts";
import { AFINIDADE_DO_ENCONTRO, BUFF_DO_ENCONTRO, ENCONTRO_VALE_MS, JANELA_DO_RP_JUNTOS, MELHORES_AMIGOS, NOIVADO_MINIMO_MS, ORDEM, QUEDA_AO_TERMINAR, STATUS, TROCAS_DO_ENCONTRO } from "../sistemas/relacionamentos.ts";
import { DIAS_DA_ASSINATURA, PRECO_MAX, PRECO_MIN, TAXA_DA_PLATAFORMA } from "../sistemas/celular/fans.ts";
import { COMODOS, HORTA, ID_DOS_INGREDIENTES, PLANTAS, PORCAO_EXTRA_NO_NIVEL, RECEITAS } from "../data/comodos.ts";
import { empresaPorId } from "../data/empresas.ts";
import { itemPorId } from "../data/itens.ts";
import { MORADIAS, TIPOS } from "../data/moradias.ts";
import {
  APPS, GUARDADAS, MAX_BIO, MAX_COMENTARIO, MAX_LEGENDA, MAX_MENSAGEM, NUMEROS, POR_TIER, TIERS, TIER_DA_FOTO_NO_JORNAL,
  contatosDe, matchesDe, maxContatos, seguidoresDe, seguindoDe, tierDe,
} from "../sistemas/celular/dados.ts";
import { CARGOS, HORAS_DA_LIBERACAO, LIBERAVEIS, PADRAO, PERMISSOES, type CargoAjustavel, type Permissao } from "../sistemas/convivencia.ts";
import { TIER_DO_APP } from "../sistemas/lojas.ts";
import { canal, fichaDoLeitor, menorPreco, ondeFica } from "./dados.ts";
import { juntar, lista, my, nota, num, type Guia } from "./guia.ts";

const romano = ["", "I", "II", "III", "IV"];
const tier = (n: number) => `${TIERS[n] ?? `tier ${n}`} (tier ${romano[n] ?? n})`;

export const COZINHA: Guia = {
  id: "cozinha",
  titulo: "Cozinha e receitas",
  emoji: "🍳",
  resumo: "As receitas da cozinha de casa: o que cada uma pede, quantas porções rende e o capricho.",
  grupo: "mundo",
  secoes() {
    const ing = itemPorId(ID_DOS_INGREDIENTES);
    const loja = menorPreco(ID_DOS_INGREDIENTES);
    const niveis = TIPOS.map((t) => `${MORADIAS[t].emoji} ${MORADIAS[t].nome.toLowerCase()} até o nível ${num(PLANTAS[t].nivelMaximo)}`);
    return [
      {
        emoji: "📖",
        titulo: "Receitas",
        texto: RECEITAS.map((r) => {
          const it = itemPorId(r.item);
          const efeito = [it?.fome !== undefined ? `Fome +${num(it.fome)}` : null, it?.sede ? `Sede +${num(it.sede)}` : null].filter(Boolean).join(" · ");
          return `${it?.emoji ?? "🍽️"} **${it?.nome ?? r.item}** · cozinha nível ${num(r.nivel)}+\n${nota(`${num(r.ingredientes)} Ingredientes → ${num(r.porcoes)} ${r.porcoes === 1 ? "porção" : "porções"}${efeito ? ` · cada uma: ${efeito}` : ""}`)}`;
        }).join("\n") + "\n" + nota(`A cozinha no nível ${num(PORCAO_EXTRA_NO_NIVEL)} rende uma porção a mais em toda receita. Teto da cozinha: ${juntar(niveis)}.`),
      },
      {
        emoji: "👩‍🍳",
        titulo: "Rápido ou com capricho",
        texto: lista([
          "⚡ **Rápido**: o prato sai na hora, com as porções da receita.",
          "👩‍🍳 **Com capricho**: a cozinha abre numa Activity do Discord, a mesa de preparo com gestos (arrastar à cesta, cortar, mexer, sacudir o tempero, tirar do fogo), com Destreza ajudando no tempo. Excelente rende mais; Mal queima.",
          "👫 **Junto**: na tela inicial da Activity, chame alguém que entrou nela (e usa esta cozinha): quem chamou faz as etapas 1 e 3, quem ajuda faz a 2, e sai uma porção a mais, dividida.",
          "Os Ingredientes saem ao começar: largar a panela no meio conta como Mal.",
        ]),
      },
      {
        emoji: ing?.emoji ?? "🥕",
        titulo: "Onde arrumar Ingredientes",
        texto: lista([
          loja ? `Comprando: ${my(loja.preco)} no ${ondeFica(loja.empresa)}.` : null,
          `Plantando: a ${COMODOS.horta.emoji} Horta (casa e mansão) colhe de ${num(HORTA.ingredientes[0])} a ${num(HORTA.ingredientes[HORTA.ingredientes.length - 1]!)} por dia, pelo nível, regando uma vez por dia.`,
        ]),
      },
    ];
  },
};

const NOMES_DOS_CARGOS: CargoAjustavel[] = ["responsavel", "morador"];

export const CONVIVENCIA: Guia = {
  id: "convivencia",
  titulo: "Convivência na moradia",
  emoji: "👥",
  resumo: "Dono, responsável, morador e convidado: o que cada um pode fazer na casa.",
  grupo: "mundo",
  secoes() {
    const permissoes = (Object.keys(PERMISSOES) as Permissao[]);
    const doCargo = (c: CargoAjustavel) => permissoes.filter((p) => PADRAO[c].includes(p)).map((p) => `${PERMISSOES[p].emoji} ${PERMISSOES[p].nome}`);
    const doSpa = (Object.keys(COMODOS) as (keyof typeof COMODOS)[]).filter((t) => COMODOS[t].convidados).map((t) => `${COMODOS[t].emoji} ${COMODOS[t].nome}`);
    return [
      {
        emoji: "🏠",
        titulo: "Quem é quem",
        texto: lista([
          `${CARGOS.dono.emoji} **${CARGOS.dono.nome}**: pode tudo. Só ele vende, nomeia responsáveis e muda as permissões. Ninguém tira o dono.`,
          ...NOMES_DOS_CARGOS.map((c) => `${CARGOS[c].emoji} **${CARGOS[c].nome}**: começa com ${juntar(doCargo(c)) || "nada"}.`),
          `${CARGOS.convidado.emoji} **${CARGOS.convidado.nome}**: entra e faz RP; os cômodos, só pedindo (abaixo).`,
        ]) + "\n" + nota("O dono liga e desliga cada permissão do responsável e do morador. Responsável não tira responsável. Todo mundo pode sair sozinho."),
      },
      {
        emoji: "🔑",
        titulo: "Permissões",
        texto: lista(permissoes.map((p) => `${PERMISSOES[p].emoji} **${PERMISSOES[p].nome}** · ${PERMISSOES[p].descricao}`)),
      },
      {
        emoji: "💌",
        titulo: "Convidados",
        texto: lista([
          `Pedem para usar ${juntar(LIBERAVEIS.map((t) => `${COMODOS[t].emoji} ${COMODOS[t].nome}`))}; o dono (ou quem convida) libera por **${num(HORAS_DA_LIBERACAO)} h** ou recusa, e corta quando quiser.`,
          doSpa.length ? `${juntar(doSpa)}: o convidado usa sem pedir.` : null,
          "Baú, adega, garagem e o resto: nunca.",
        ]),
      },
    ];
  },
};

export const REDES: Guia = {
  id: "redes",
  titulo: "Chat, Gram, Match e jornal",
  emoji: "💬",
  resumo: "Contatos e conversas, fotos e seguidores, match, notícias e classificados do celular.",
  grupo: "social",
  secoes(ctx) {
    const app = (id: string) => APPS.find((a) => a.id === id);
    const chat = app("chat");
    const gram = app("gram");
    const match = app("match");
    const fans = app("fans");
    const jornal = empresaPorId("jornal");
    const f = fichaDoLeitor(ctx);
    const u = f?.usuario;
    return [
      ...(f && u ? [{
        emoji: "📌",
        titulo: `O celular de ${f.nome}`,
        texto: tierDe(u)
          ? [
            NUMEROS.pegar(u)?.numero ? `☎️ Número: **${NUMEROS.pegar(u)!.numero}**` : null,
            `📇 ${num(contatosDe(u).length)} de ${num(maxContatos(u))} contatos`,
            `📸 ${num(seguidoresDe(u).length)} seguidores · seguindo ${num(seguindoDe(u).length)}`,
            `💞 ${num(matchesDe(u).length)} match(es)`,
          ].filter(Boolean).join("\n")
          : "Sem celular ainda: os apps abrem depois do primeiro (guia 📱 Celular).",
      }] : []),
      {
        emoji: chat?.emoji ?? "🗨️",
        titulo: chat?.nome ?? "MiChat",
        texto: lista([
          "Cada personagem tem um **número** e uma agenda de contatos.",
          "A **primeira mensagem** só vai para quem está nos seus contatos (salve pelo número). Quem recebeu responde sem salvar.",
          `Mensagens de até ${num(MAX_MENSAGEM)} caracteres; ficam guardadas as últimas ${POR_TIER.mensagens.slice(1).map((n, i) => `${num(n)} (${romano[i + 1]})`).join(" / ")} por conversa, pelo melhor celular dos dois (no máximo ${num(GUARDADAS)}).`,
          "✓ enviada, ✓✓ azul visualizada. Dá para bloquear. A equipe não lê o Chat.",
        ]) + "\n" + nota(`Contatos por tier: ${POR_TIER.contatos.slice(1).map((n, i) => `${romano[i + 1]} ${num(n)}`).join(" · ")}.`),
      },
      {
        emoji: gram?.emoji ?? "📷",
        titulo: gram?.nome ?? "MiGram",
        texto: lista([
          `Foto + legenda pelo app${gram ? ` (pede ${tier(gram.tier)})` : ""}; o post aparece no ${canal("midaragram", "canal do MiGram")}.`,
          `Legenda de até ${POR_TIER.legenda.slice(1).filter(Boolean).map((n) => num(n)).join(" / ")} caracteres pelo tier (máximo ${num(MAX_LEGENDA)}); comentário de até ${num(MAX_COMENTARIO)}.`,
          "Curtir, comentar e **seguir**: a aba 👥 Seguindo mostra só quem você segue. Só o autor apaga o post.",
          "🚫 Nada sensual no MiGram (isso é do 💋 MiFans, +18). Viu algo errado? 🚩 **Denunciar** no post manda para a equipe.",
        ]),
      },
      {
        emoji: match?.emoji ?? "💘",
        titulo: match?.nome ?? "MiMatch",
        texto: lista([
          `Perfil com bio de até ${num(MAX_BIO)} caracteres. Curtir ou passar.`,
          "Match só quando os dois curtem: abre a conversa no Chat e salva o contato.",
        ]),
      },
      {
        emoji: "💋",
        titulo: "MiFans (🔞 +18)",
        texto: lista([
          `Crie um perfil com preço (${ienes(PRECO_MIN)} a ${ienes(PRECO_MAX)} por semana) e bio, ou assine o de alguém${fans ? ` (pede ${tier(fans.tier)})` : ""}.`,
          `O conteúdo fica só no ${canal("mifans", "canal 🔞 mifans")} (restrito por idade), num tópico privado de cada criador. O criador posta só pelo 📸 Postar do app (foto e texto) e o bot publica em spoiler, com ❤️ Curtir; ninguém escreve à mão nos tópicos.`,
          `A assinatura dura ${DIAS_DA_ASSINATURA} dias e renova pela conta; ${Math.round((1 - TAXA_DA_PLATAFORMA) * 100)}% vai para o criador e ${Math.round(TAXA_DA_PLATAFORMA * 100)}% é a taxa. Cancelar só desliga a renovação.`,
        ]),
      },
      {
        emoji: "📰",
        titulo: "Jornal e classificados",
        texto: lista([
          `📰 Notícias da equipe, do bot (promoções, formaturas) e de quem trabalha no ${jornal ? ondeFica(jornal) : "jornal"}: jornalista é emprego. Foto na matéria a partir do ${tier(TIER_DA_FOTO_NO_JORNAL)}.`,
          `🛍️ Classificados: anuncie um item da mochila com preço; quem compra paga pela conta e o dinheiro cai na sua. Pede ${tier(TIER_DO_APP)}; anúncios ativos: ${POR_TIER.anuncios.map((n, i) => [i, n] as const).filter(([, n]) => n).map(([i, n]) => `${romano[i]} ${num(n)}`).join(" · ")}.`,
        ]),
      },
    ];
  },
};

export const ANIVERSARIOS: Guia = {
  id: "aniversarios",
  titulo: "Aniversários",
  emoji: "🎂",
  resumo: "Marque o seu dia e o servidor comemora com você.",
  grupo: "social",
  secoes() {
    return [
      {
        emoji: "🎂",
        titulo: "Como funciona",
        texto: lista([
          `Pelos botões do ${canal("aniversarios", "canal de aniversários")}: marcar dia e mês, ver os próximos e tirar.`,
          "À meia-noite de Brasília do seu dia, parabéns no canal e o cargo 🎂 Aniversariante por 24 h.",
          "Todo dia 1º sai a lista dos aniversariantes do mês.",
        ]) + "\n" + nota("É o aniversário da pessoa, não do personagem."),
      },
    ];
  },
};

// 💞 Relacionamentos (pedido do dono, 26/11/2026).
export const RELACOES: Guia = {
  id: "relacoes",
  titulo: "Relacionamentos, família e ships",
  emoji: "💞",
  resumo: "Amizade, interesse, namoro, noivado e casamento; a barra de afinidade, encontros e ships.",
  grupo: "social",
  secoes() {
    return [
      {
        emoji: "💗",
        titulo: "A barra (afinidade)",
        texto: lista([
          `Vai de 0 a ${num(MAX_AFINIDADE)} (${num(MAX_AFINIDADE / POR_CORACAO)} corações) e é do par.`,
          `Sobe com 🎁 presentes pelo \`/dar\`, ✍️ **RP juntos** (escrever no mesmo canal em até ${num(JANELA_DO_RP_JUNTOS / 60_000)} min um do outro, até ${num(TETO_POR_DIA.rp)} por dia), 🌸 **encontros** (até ${num(TETO_POR_DIA.encontro)} por dia) e 💬 **MiChat** (até ${num(TETO_POR_DIA.chat)} por dia).`,
        ]),
      },
      {
        emoji: "💟",
        titulo: "Os passos (cada um é um pedido que o outro aceita)",
        texto: lista(ORDEM.map((s) => `${STATUS[s].emoji} **${STATUS[s].nome}** · afinidade ${num(STATUS[s].afinidade)}${s === "noivado" ? " e uma 💒 Aliança" : s === "casamento" ? ` e ${num(NOIVADO_MINIMO_MS / 86_400_000)} dias de noivado` : ""}`)) + "\n" +
          nota(`Poliamor é permitido: Namoro ou mais com outra pessoa precisa do sim de quem já namora/é casado(a) com vocês. Terminar volta para Amizade e a afinidade cai ${num(QUEDA_AO_TERMINAR)}. Amizade com afinidade ${num(MELHORES_AMIGOS)}+ vira 🫶 Melhores amigos.`),
      },
      {
        emoji: "🌸",
        titulo: "Encontros",
        texto: lista([
          "No `/perfil` da pessoa → 💞 Relação, escolha um lugar da sua cidade. Ela aceita em 💞 Relações.",
          `Valem ${num(ENCONTRO_VALE_MS / 3_600_000)} h: os dois precisam ter confirmado (um convida, o outro aceita) e trocar RP lá, um respondendo ao outro em até ${num(JANELA_DO_RP_JUNTOS / 60_000)} min, ${num(TROCAS_DO_ENCONTRO)} vezes; aí a afinidade sobe ${num(AFINIDADE_DO_ENCONTRO)} e os dois ganham +${num(BUFF_DO_ENCONTRO.valor)}% de XP por ${num(BUFF_DO_ENCONTRO.horas)} h.`,
        ]),
      },
      {
        emoji: "🌳",
        titulo: "Família e filhos",
        texto: lista([
          "A família é a **árvore** (💞 Relações → 🌳 Minha família): pais, avós, irmãos, cônjuges, filhos e netos. Casados escolhem o **sobrenome**.",
          `👶 **Ter um filho**: noivos ou casados, com alguém de sexo masculino e alguém de sexo feminino (ou alguém intersexo); um pede e o outro aceita; nasce em ${num(GESTACAO_MS / 86_400_000)} dias. Se o casal se separar, a gestação continua, mas só a mãe (quem gesta) pode assumir o filho. Pais da mesma raça têm filho da mesma raça; de raças diferentes, um **híbrido** (Meio-X, ou Nefilim de anjo com demônio), com os atributos na média dos pais.`,
          `🔄 **Trocar de personagem** (o único jeito de mudar de personagem ou raça): com nível ${num(NIVEL_PARA_TROCAR)}+, assuma um filho em 💞 Relações → 👶 Filhos esperando. **Os pais decidem**: quem ainda joga recebe o pedido e precisa aceitar (separados, só a mãe). A ficha do filho passa pela análise; aprovada, o antigo vira NPC na árvore e o filho herda dinheiro, imóveis e veículos (${num(IMPOSTO_DA_HERANCA * 100)}% de imposto). Itens, nível, emprego, estudos e relações não passam.`,
        ]),
      },
      {
        emoji: "💘",
        titulo: "Ships",
        texto: lista([
          "Casais (Interesse ou mais) ganham um **nome de ship**, que os dois podem mudar.",
          "Qualquer um **shippa** qualquer par pelo 💞 Relação do `/perfil` de alguém; o ranking fica em 💞 Relações → 🏆.",
        ]),
      },
    ];
  },
};
