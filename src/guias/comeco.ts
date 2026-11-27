// Guias do começo: primeiros passos, ficha e raças, comandos.

import { COMANDOS } from "../comandos/index.ts";
import { CIDADES } from "../data/cidades.ts";
import { empresaPorId } from "../data/empresas.ts";
import { ATRIBUTOS, IDADE_MINIMA, POTENCIAL_X, RACAS, chanceEmTexto, faixaDeIdade, faixaDoPotencial, racaPorChave } from "../data/racas.ts";
import { POR_PERSONAGEM } from "../sistemas/economia.ts";
import { CIDADE_NATAL, nomeDaCidade } from "../sistemas/viagem.ts";
import { MINIMO_DE_CARACTERES } from "../sistemas/progresso.ts";
import { canal, fichaDoLeitor, menorPreco, ondeFica } from "./dados.ts";
import { empregoDe, temCelular } from "../sistemas/empregos.ts";
import { estudando } from "../sistemas/estudos-dados.ts";
import { nivelDe, progressoDe } from "../sistemas/progresso.ts";
import { lista, my, nota, num, type Contexto, type Guia, type Secao } from "./guia.ts";

export const PRIMEIROS_PASSOS: Guia = {
  id: "comecar",
  titulo: "Primeiros passos",
  emoji: "🌸",
  resumo: "Do zero ao primeiro emprego: ficha, cidade, dinheiro e celular.",
  grupo: "comeco",
  secoes(ctx) {
    const celular = menorPreco("celular_basico");
    const shopping = empresaPorId("shopping");
    return [
      ...seuComeco(ctx),
      {
        emoji: "📝",
        titulo: "1. Crie a ficha",
        texto: lista([
          `Pelos botões do ${canal("fichas", "canal de criação de fichas")}: abre um tópico privado só seu, por capítulos.`,
          "A raça e os atributos saem no 🎲 sorteio; o resto você escreve.",
          "A equipe analisa: aprova, pede ajustes ou recusa. Aprovada, você ganha os cargos de membro.",
        ]) + "\n" + nota("Um personagem por conta. Dúvidas: abra um ticket no suporte."),
      },
      {
        emoji: "🏙️",
        titulo: "2. Sua cidade",
        texto: lista([
          `Você começa na cidade escolhida na ficha (sem escolha: ${nomeDaCidade(CIDADE_NATAL)}).`,
          `Só aparece a categoria da cidade onde o personagem está (${num(CIDADES.length)} cidades no mapa).`,
          "Para ir a outra, compre a passagem na bilheteria (veja o guia 🚆 Viagem).",
        ]),
      },
      {
        emoji: "💴",
        titulo: "3. Seu dinheiro",
        texto: lista([
          `Todo personagem novo começa com ${my(POR_PERSONAGEM.carteira)} na carteira.`,
          celular && shopping
            ? `Primeira compra: o 📱 Celular Hoshi, ${my(celular.preco)} no ${ondeFica(shopping)}. Sem celular não há emprego (o MiJobs é um app).`
            : "Primeira compra: um celular. Sem celular não há emprego (o MiJobs é um app).",
          "Depois: `/celular` → 💼 MiJobs para procurar vaga.",
        ]),
      },
      {
        emoji: "✍️",
        titulo: "4. Escreva RP",
        texto: lista([
          `Mensagem de RP com ${num(MINIMO_DE_CARACTERES)} caracteres ou mais, num canal das cidades ou escolas, dá XP.`,
          "XP sobe o nível, e o nível abre empregos, cursos e pontos de atributo.",
          "`/perfil` mostra a ficha, a mochila e o patrimônio.",
        ]),
      },
    ];
  },
};

/** O checklist do leitor: o que ele já fez dos primeiros passos. */
function seuComeco(ctx: Contexto): Secao[] {
  const f = fichaDoLeitor(ctx);
  if (!f) return [];
  const u = ctx.usuario!;
  const marca = (ok: boolean, texto: string) => `${ok ? "✅" : "⬜"} ${texto}`;
  const nivel = nivelDe(progressoDe(u).xp).nivel;
  const trabalha = !!empregoDe(u) || !!empregoDe(u, "meio");
  return [{
    emoji: "📌",
    titulo: `Onde ${f.nome} está`,
    texto: [
      marca(true, "Ficha aprovada"),
      marca(temCelular(u), "Ter um celular"),
      marca(trabalha || estudando(u), "Arrumar um emprego (ou estudar)"),
      marca(nivel > 1, `Subir de nível (agora: nível **${num(nivel)}**)`),
    ].join("\n"),
  }];
}

export const FICHA_E_RACAS: Guia = {
  id: "ficha",
  titulo: "Ficha, raças e atributos",
  emoji: "🧬",
  resumo: "As raças do sorteio, as chances, as idades e o que cada atributo faz.",
  grupo: "comeco",
  secoes(ctx) {
    const nomes = (a: Record<string, number>) => ATRIBUTOS.map((x) => `${x.emoji} ${a[x.chave]}`).join(" · ");
    const f = fichaDoLeitor(ctx);
    const raca = f ? RACAS.find((r) => r.chave === f.raca) : null;
    return [
      ...(f ? [{
        emoji: "📌",
        titulo: `${f.nome}${raca ? ` · ${raca.emoji} ${raca.nome}` : ""}`,
        texto: lista(ATRIBUTOS.map((a) => `${a.emoji} **${a.nome}** ${num(f.atributos[a.chave])} de ${num(f.potencial[a.chave])}${f.atributos[a.chave] >= f.potencial[a.chave] ? " (no potencial)" : ""}`)) +
          "\n" + nota("O primeiro número é o atual; o segundo, o potencial (o teto). Os pontos de nível sobem o atual, pelo `/perfil`."),
      }] : []),
      {
        emoji: "📊",
        titulo: "Atributos",
        texto: lista(ATRIBUTOS.map((a) => `${a.emoji} **${a.nome}**: ${a.resumo}`)) + "\n" +
          nota(`Cada raça começa com os seus. O potencial (o teto) é sorteado entre o inicial e ${num(POTENCIAL_X)}× ele; os pontos de nível sobem até o potencial.`),
      },
      {
        emoji: "🎲",
        titulo: "Raças do sorteio",
        texto: RACAS.map((r) => [
          `${r.emoji} **${r.nome}** · ${chanceEmTexto(r)} de chance`,
          `${r.destaque}.`,
          `✅ ${r.vantagens.map((t) => `${t.nome} (${t.texto})`).join(" · ")} · ⚠️ ${r.desvantagem.nome} (${r.desvantagem.texto})`,
          nota(`Início: ${nomes(r.inicial)} · potencial até ${ATRIBUTOS.map((x) => faixaDoPotencial(r.inicial[x.chave])[1]).join("/")} · idade ${faixaDeIdade(r)}${r.nota ? ` · ${r.nota}` : ""}`),
        ].join("\n")).join("\n"),
      },
      {
        emoji: "🔞",
        titulo: "Maioridade",
        texto: lista([
          `Todo personagem é adulto: idade mínima ${num(IDADE_MINIMA)}, máxima pela raça.`,
          "Corpo, aparência e jeito de adulto, em qualquer raça.",
        ]),
      },
    ];
  },
};

/** Os comandos de barra que qualquer membro usa, lidos da lista registrada no Discord. */
export const COMANDOS_DE_MEMBRO: Guia = {
  id: "comandos",
  titulo: "Comandos",
  emoji: "📚",
  resumo: "Os poucos comandos de membro: o resto é por botões e menus.",
  grupo: "comeco",
  secoes() {
    const deMembro = COMANDOS.filter((c) => !c.soEquipe);
    const linhas = deMembro.map((c) => {
      if (!("grupos" in c)) return `\`/${c.nome}\` · ${c.descricao}`;
      return `**/${c.nome}** · ${c.descricao}\n${c.grupos.flatMap((g) => g.subcomandos.map((s) => `  \`/${c.nome} ${g.nome} ${s.nome}\` · ${s.descricao}`)).join("\n")}`;
    });
    return [
      { emoji: "⌨️", titulo: `Comandos (${num(deMembro.length)})`, texto: lista(linhas) },
      {
        emoji: "🔘",
        titulo: "E o resto?",
        texto: lista([
          "Ficha, tickets, aniversários, lojas, bilheterias e hotel: pelos botões fixados em cada canal.",
          "Banco, emprego, estudos, casa e redes sociais: pelos apps do `/celular` (veja o guia 📱 Celular).",
        ]),
      },
    ];
  },
};


// 🧬 Raças em detalhe (pedido do dono, 26/11/2026): lore, traços e os híbridos.
export const RACAS_GUIA: Guia = {
  id: "racas",
  titulo: "Raças: história e traços",
  emoji: "🧬",
  resumo: "De onde cada raça vem, como vive no Japão de hoje, os traços com efeito e os híbridos.",
  grupo: "comeco",
  secoes(ctx) {
    const f = fichaDoLeitor(ctx);
    const minha = f ? racaPorChave(f.raca) : null;
    return [
      ...(f && minha ? [{
        emoji: "📌",
        titulo: `A raça de ${f.nome}: ${minha.emoji} ${minha.nome}`,
        texto: lista([...minha.vantagens.map((t) => `✅ ${t.emoji} **${t.nome}**: ${t.texto}`), `⚠️ ${minha.desvantagem.emoji} **${minha.desvantagem.nome}**: ${minha.desvantagem.texto}`]),
      }] : []),
      ...RACAS.map((r) => ({
        emoji: r.emoji,
        titulo: `${r.nome} · ${chanceEmTexto(r)}`,
        texto: [
          r.lore.origem,
          `🏙️ ${r.lore.noJapao}`,
          `👀 ${r.lore.aparencia}`,
          lista([...r.vantagens.map((t) => `✅ ${t.emoji} **${t.nome}**: ${t.texto}`), `⚠️ ${r.desvantagem.emoji} **${r.desvantagem.nome}**: ${r.desvantagem.texto}`]),
          nota(`Ideias de RP: ${r.lore.ganchos.join(" · ")}`),
        ].join("\n"),
      })),
      {
        emoji: "🌗",
        titulo: "Híbridos",
        texto: lista([
          "Só nascem por linhagem (filho de pais de raças diferentes): Meio-X com humano, Nefilim de anjo com demônio, \"X-y\" nos outros pares.",
          "Atributos iniciais na média dos pais (para cima).",
          "Herdam a primeira vantagem de cada lado e uma das duas desvantagens.",
        ]),
      },
    ];
  },
};
