// 🌠 Destinos e 🧩 Dotes no /guia (grupo Personagem). Tudo lido dos dados (src/data/destinos.ts, src/data/dotes.ts) e das
// regras (destino.ts, dotes.ts, tracos.ts): número que existe no código não é digitado aqui.

import {
  FRAGMENTOS_POR_ROLL, ORDEM_DAS_RARIDADES, PRECO_DO_PACOTE, PRECO_DO_ROLL, RARIDADES, RARIDADES_COM_PITY, ROLLS_NO_PACOTE, destinosDa,
} from "../data/destinos.ts";
import {
  CAIXAS_POR_SEMANA, CATEGORIAS_DE_DOTE, DEGRAUS_DE_ESPACO, DOTES, ESSENCIAS_POR_ESCOLHA, MAXIMO_DE_DOTES, MAXIMO_DE_PECULIARIDADES, MAXIMO_DE_PERDAO,
  MAXIMO_POR_CATEGORIA, PD, PRECO_DA_CAIXA, SINTONIA_MS, custoTotal, dotePorChave, dotesDa, type CategoriaDeDote,
} from "../data/dotes.ts";
import { CONQUISTAS_LISTA } from "../sistemas/missoes.ts";
import { MARCOS_COM_ROLL, NIVEIS_COM_ROLL, NIVEL_DO_ESTELAR, SEMANAS_POR_ROLL, contaDoDestino, destinoDe } from "../sistemas/destino.ts";
import { PRECO_DO_SLOT, TROCA_DO_SLOT_MS } from "../data/destinos.ts";
import { FEITOS, NIVEIS_COM_ESCOLHA, dotesDe, limitesDe } from "../sistemas/dotes.ts";
import { TETOS_DE_DESTINO_E_DOTES } from "../sistemas/tracos.ts";
import { fichaDoLeitor } from "./dados.ts";
import { lista, nota, num, type Guia, type Secao } from "./guia.ts";

const nomeDoMarco = (id: string) => CONQUISTAS_LISTA.find((c) => c.id === id)?.nome ?? id;
const porcento = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}%`;
const custo = (c: number) => (c > 0 ? `${c} PD` : c === 0 ? "0 PD" : `devolve ${-c} PD`);

export const DESTINOS_GUIA: Guia = {
  id: "destinos",
  titulo: "Destinos",
  emoji: "🌠",
  resumo: "Um poder grande, com raridade: rolls, chances, pity, Fragmentos e os 29 Destinos.",
  grupo: "personagem",
  secoes(ctx) {
    const f = fichaDoLeitor(ctx);
    const meu: Secao[] = [];
    if (f) {
      const d = destinoDe(f.usuario);
      const c = contaDoDestino(f.usuario);
      meu.push({
        emoji: "📌", titulo: f.nome,
        texto: d
          ? `${d.emoji} **${d.nome}** (${RARIDADES[d.raridade].nome}) ・ 🔹 ${num(c.fragmentos)} Fragmentos ・ 🎁 ${num(c.gratis)} grátis${c.estelares ? ` ・ ⭐ ${num(c.estelares)} Estelar` : ""}\n` +
            nota(`Pity: ${RARIDADES_COM_PITY.map((r) => `${RARIDADES[r].nome} em ${num(Math.max(1, RARIDADES[r].pity!.garantia - c.contadores[r]))}`).join(" ・ ")} rolls`)
          : "Seu Destino ainda não foi revelado: `/perfil` → 🌠 Destino.",
      });
    }
    return [
      ...meu,
      { emoji: "🌠", titulo: "O que é", texto: "Todo personagem tem **um Destino ativo**, sorteado: um poder grande que muda o jeito de jogar. Nada acumula entre Destinos: trocar desliga tudo do antigo. A ficha dá o **roll de nascimento**, de graça (o máximo nele é Lendário); depois, troca só rolando de novo ou pelo Recordar." },
      {
        emoji: "🎲", titulo: "Raridades e chances",
        texto: lista(ORDEM_DAS_RARIDADES.map((r) => `${RARIDADES[r].emoji} **${RARIDADES[r].nome}** ${porcento(RARIDADES[r].chance)} ・ ${num(destinosDa(r).length)} Destinos (${porcento(RARIDADES[r].chance / destinosDa(r).length)} cada)`)) +
          "\n" + nota("Dentro da raridade, todos têm a mesma chance. O roll nunca repete o Destino que você já tem."),
      },
      {
        emoji: "🧭", titulo: "Pity (garantia)",
        texto: lista(RARIDADES_COM_PITY.map((r) => {
          const p = RARIDADES[r].pity!;
          return `**${RARIDADES[r].nome} ou melhor**: garantido no ${num(p.garantia)}º roll seguido sem ela${p.suave ? `; do ${num(p.suave + 1)}º, a chance sobe ${porcento(p.passo!)} por roll` : ""}`;
        })) + "\n" + nota("Tirar uma raridade zera a contagem dela e das de baixo; as de cima continuam. O pity é da sua CONTA: não some no reset nem na troca de personagem. O roll de nascimento não conta."),
      },
      {
        emoji: "💎", titulo: "Rolls",
        texto: lista([
          `🔮 **1 roll** ・ 💎 ${num(PRECO_DO_ROLL)}`,
          `🔮 **${num(ROLLS_NO_PACOTE)} rolls** ・ 💎 ${num(PRECO_DO_PACOTE)} (você fica com 1 dos ${num(ROLLS_NO_PACOTE)} ou mantém o atual)`,
          `🎁 **Grátis**: níveis ${NIVEIS_COM_ROLL.map(num).join(", ")}; marcos ${MARCOS_COM_ROLL.map(nomeDoMarco).join(", ")}; e a cada ${num(SEMANAS_POR_ROLL)} semanas com as missões semanais resgatadas (uma vez por conta)`,
          `⭐ **Estelar** (Épico ou melhor garantido): nível ${num(NIVEL_DO_ESTELAR)} e eventos da equipe; não se vende`,
        ]) + "\n" + nota("O resultado espera a sua escolha por 24 h: fique com o novo ou mantenha o atual. Os rolls grátis e Estelares também contam no pity."),
      },
      {
        emoji: "🔹", titulo: "Fragmentos e Arquivo",
        texto: `O Destino que você deixa de lado vira Fragmentos: ${ORDEM_DAS_RARIDADES.map((r) => `${RARIDADES[r].nome} ${num(RARIDADES[r].fragmentos)}`).join(", ")}. **${num(FRAGMENTOS_POR_ROLL)} Fragmentos = 1 roll grátis.**\n` +
          `O 📚 Arquivo guarda todo Destino que você já tirou. **Recordar** volta a um deles: ${ORDEM_DAS_RARIDADES.filter((r) => RARIDADES[r].recordar !== null).map((r) => `${RARIDADES[r].nome} ${num(RARIDADES[r].recordar!)}`).join(", ")} Fragmentos (Lendário e Mítico só no roll).`,
      },
      {
        emoji: "🗄️", titulo: "Slot de Destino",
        texto: `Compra única de 💎 ${num(PRECO_DO_SLOT)}, que fica na conta (a troca de personagem não tira). Guarda um **2º Destino sem efeito**: ao tirar um num roll, você pode guardar o novo (o atual continua) ou ativar o novo e guardar o atual. ` +
          `Na tela 🌠 Destinos (ou em 📜 Meu Destino), **🔁 Trocar** põe o guardado ativo e guarda o outro, **1 vez a cada ${num(TROCA_DO_SLOT_MS / 3_600_000)} h** (não no meio de turno, aula, minigame ou viagem). ` +
          "Só um vale por vez: o slot não soma poder. Recarga do ativável e profecias não renovam na troca; potencial e escolhas do Destino saem e voltam com ele. Guardar outro por cima transforma o antigo em Fragmentos.",
      },
      ...ORDEM_DAS_RARIDADES.map((r) => ({
        emoji: RARIDADES[r].emoji, titulo: `${RARIDADES[r].nome} (${num(destinosDa(r).length)})`,
        texto: lista(destinosDa(r).map((d) => `${d.emoji} **${d.nome}**: ${d.texto}${d.futuro ? ` 🔒 ${d.futuro}` : ""}`)),
      })),
      { emoji: "🕹️", titulo: "Onde", texto: "`/perfil` → 🌠 Destino (a vitrine, os rolls e a sua carta) ou `/premium` → 🌠 Destinos. No `/perfil` de outra pessoa, o botão mostra a carta do Destino dela." },
    ];
  },
};

export const DOTES_GUIA: Guia = {
  id: "dotes",
  titulo: "Dotes",
  emoji: "🧩",
  resumo: "Talentos pequenos: até 6 equipados, pontos de Dote, Escolhas, caixas e os 70 Dotes.",
  grupo: "personagem",
  secoes(ctx) {
    const f = fichaDoLeitor(ctx);
    const meu: Secao[] = [];
    if (f) {
      const d = dotesDe(f.usuario);
      const l = limitesDe(f.usuario);
      meu.push({
        emoji: "📌", titulo: f.nome,
        texto: `🔷 **${num(custoTotal(d.equipados.map((e) => e.chave)))}/${num(l.pd)} PD** ・ ${num(d.equipados.length)}/${num(l.espacos)} espaços ・ coleção ${num(d.colecao.length)}/${num(DOTES.length)}${d.escolhas?.length ? ` ・ 🎁 ${num(d.escolhas.length)} Escolha(s)` : ""}\n` +
          (d.equipados.length ? nota(`Equipados: ${d.equipados.map((e) => dotePorChave(e.chave)?.nome).filter(Boolean).join(", ")}`) : nota("Nenhum equipado: `/perfil` → 🧩 Dotes.")),
      });
    }
    const t = TETOS_DE_DESTINO_E_DOTES;
    return [
      ...meu,
      { emoji: "🧩", titulo: "O que são", texto: `Talentos pequenos, sem raridade. A ficha dá 2; depois chegam mais. A coleção é para sempre: equipar e tirar é livre, mas o Dote recém-equipado só vale depois de **${num(SINTONIA_MS / 60_000)} min** de sintonia, e não dá para trocar no meio de um turno, aula, minigame ou viagem.` },
      {
        emoji: "🔷", titulo: "Pontos de Dote (PD)",
        texto: `PD = **${num(PD.base)}** + soma do potencial ÷ ${num(PD.potencialPorPonto)} + nível ÷ ${num(PD.nivelPorPonto)} + marcos ÷ ${num(PD.marcosPorPonto)} (até +${num(PD.maximoDeMarcos)}) + o Destino (A Anomalia do Mundo dá +2).\n` +
          nota("Cada Dote custa de −1 a 3 PD; a soma dos equipados cabe nos seus PD. Quanto mais rara a raça, maior o potencial, mais PD."),
      },
      {
        emoji: "🔲", titulo: "Espaços",
        texto: lista(DEGRAUS_DE_ESPACO.map((g) => `**${num(g.espacos)}** espaços: ${g.nivel <= 1 ? "na ficha" : `nível ${num(g.nivel)}${g.marcos ? ` e ${num(g.marcos)} marcos` : ""}`}`)) +
          "\n" + nota(`O teto absoluto é ${num(MAXIMO_DE_DOTES)}. A Anomalia do Mundo e o Livre das Amarras dão +1, sem passar disso.`),
      },
      {
        emoji: "📏", titulo: "Regras de montagem",
        texto: lista([
          `No máximo **${num(MAXIMO_POR_CATEGORIA)}** da mesma categoria`,
          `No máximo **${num(MAXIMO_DE_PERDAO)}** Dote de perdão (Gênio Natural ou Meticuloso)`,
          `No máximo **${num(MAXIMO_DE_PECULIARIDADES)}** peculiaridades (Azarado, Desastrado, Teimoso): têm desvantagem e devolvem PD, mas ocupam espaço`,
          "Pares que não combinam: Madrugador × Noturno, Sortudo × Azarado, Intimidador × Empático, Teimoso × Facilidade de Adaptação, Desastrado × Coordenação Excepcional, Desastrado × Mãos Habilidosas",
        ]),
      },
      {
        emoji: "🎁", titulo: "Como ganhar",
        texto: lista([
          `**Escolha de Dote** (3 opções, fica com 1): a cada nível ${NIVEIS_COM_ESCOLHA.map(num).join(", ")}`,
          "**Escolha temática**: a cada marco de momento (emprego, namoro, diploma...), da categoria dele",
          `**Caixa de Dotes** ・ 💎 ${num(PRECO_DA_CAIXA)}, até ${num(CAIXAS_POR_SEMANA)} por semana: 1 Dote sorteado; repetido vira 1 Essência`,
          `**${num(ESSENCIAS_POR_ESCOLHA)} Essências** = uma Escolha livre (qualquer Dote)`,
          "**Feitos**: alguns Dotes chegam fazendo a coisa (abaixo)",
        ]) + "\n" + nota("Fichas de antes dos Dotes recebem as Escolhas atrasadas dos níveis e marcos que já tinham."),
      },
      { emoji: "🏅", titulo: "Feitos", texto: lista(FEITOS.map((x) => `${dotePorChave(x.dote)!.emoji} **${dotePorChave(x.dote)!.nome}**: ${x.texto}`)) },
      ...(Object.keys(CATEGORIAS_DE_DOTE) as CategoriaDeDote[]).map((c) => ({
        emoji: CATEGORIAS_DE_DOTE[c].emoji, titulo: CATEGORIAS_DE_DOTE[c].nome,
        texto: lista(dotesDa(c).map((x) => `${x.emoji} **${x.nome}** (${custo(x.custo)}): ${x.texto}${x.futuro ? ` 🔒 ${x.futuro}` : ""}`)),
      })),
      {
        emoji: "📐", titulo: "Tetos (Destino + Dotes juntos)",
        texto: lista([
          `XP de RP +${num(t.xp)}% ・ salário +${num(t.salario)}% ・ XP profissional +${num(t.xpProfissional)}%`,
          `Lojas ${num(t.preco)}% ・ imóveis, veículos e obras ${num(t.precoGrande)}%`,
          `Afinidade +${num(t.afinidade)}% ・ viagem −${num(t.viagem)}% ・ vida +${num(t.vida)} ・ mochila +${num(t.mochila)}`,
          `Minigames: +${num(t.segundos)} s por rodada e +${num(t.perdao)} perdão ・ combate +${num(t.combate)} por status`,
        ]) + "\n" + nota("No mesmo efeito, Destino e Dote SOMAM (nunca multiplicam) até o teto. Raça e acessórios continuam como sempre."),
      },
      { emoji: "🕹️", titulo: "Onde", texto: "`/perfil` → 🧩 Dotes: equipar por categoria, tirar, conjuntos, Escolhas, caixa e Essência." },
    ];
  },
};


