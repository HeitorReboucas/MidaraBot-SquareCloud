// Telas da ficha: tudo que o sistema mostra, sempre em container (CLAUDE.md, regra 1),
// no padrão da skill container-discord (molde do Umamusume):
//   - capítulo com BANNER próprio no topo; revelação da raça e aprovação com banner de momento;
//   - cabeçalho com IMAGEM GRANDE à direita: o retrato do personagem (quando já tem aparência)
//     ou o ícone da raça/assunto (`tituloComIcone`);
//   - divisória entre os blocos e antes dos botões.
// Só monta aparência a partir de dados prontos; quem decide é o fluxo (fluxo.ts).
//
// IDs dos botões:  ficha:<ação>[:arg]            (painel e tópico do jogador)
//                  ficha:staff:<ação>:<usuário>  (cartão da staff)
// IDs de formulário: fichaform:<etapa>  e  fichaform:staff:<ação>:<usuário>

import { AttachmentBuilder, ButtonStyle } from "discord.js";
import { CIDADES, cidadePorChave } from "../../data/cidades.ts";
import { ATRIBUTOS, POTENCIAL_X, RACAS, chanceEmTexto, faixaDeIdade, faixaDoPotencial, racaPorChave, type Raca } from "../../data/racas.ts";
import type { Ctx } from "../../mensagens/tipos.ts";
import { desenharAnalise, descricaoDaAnalise, type CampoDaAnalise, type DadosDaAnalise } from "../../ui/analise-imagem.ts";
import {
  COR, aviso, barra, botao, cartao, divisoria, fatos, imagem, linha, menu, progresso, rodape, secao, secaoComIcone, texto, tituloComIcone,
  type Filho, type Payload,
} from "../../ui/container.ts";
import { galhos, kaomoji, lista, ornar } from "../../ui/enfeites.ts";
import { anexos, type Anexos } from "../../ui/icone.ts";
import { imagemDaCarta, imagemDaVitrine } from "../carta-da-raca.ts";
import { RARIDADES, destinoPorChave } from "../../data/destinos.ts";
import { dotePorChave, pontosDeDote, type Dote } from "../../data/dotes.ts";
import { desenharCartaDoDestino } from "../../ui/destino-imagem.ts";
import { desenharCartoesDeDotes } from "../../ui/dotes-imagem.ts";
import { destinoParaHerdar, garantirOpcoesDeDotes, racaParaManter } from "./nascimento.ts";
import { anexoDaImagem, caminhoDaImagem, IMAGEM_MAX_MB, type Uso } from "./dados.ts";
import {
  DOTES_NA_FICHA, ETAPAS, GENEROS, LIMITES, PARTES, PARTES_EDITAVEIS, ROTULO_DA_PARTE, SEXOS, etapaFeita, generoEmTexto, generoPorChave, proximaEtapa, sexoPorChave,
  type DadosDoPersonagem, type Etapa, type Ficha, type Parte, type Rascunho,
} from "./regras.ts";

const cortar = (t: string, max: number) => (t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t);
const citar = (t: string) => `> ${t.split("\n").join("\n> ")}`;

/** Emoji de cada capítulo (o banner é `ficha_<etapa>`, em src/data/banners.ts). */
const EMOJI_DA_ETAPA: Record<Etapa, string> = {
  raca: "🧬", atributos: "📊", destino: "🌠", dotes: "🧩", nome: "🌸", genero: "🚻", idade: "🎂", origem: "🎭", aparencia: "🖼️", textos: "💭", cidade: "🏙️",
};

/** Retrato para o canto do cabeçalho: a aparência; sem ela, o ícone da raça. */
async function retrato(a: Anexos, d: Partial<DadosDoPersonagem>): Promise<string | null> {
  const img = a.incluir(anexoDaImagem(d.aparencia, "retrato"));
  if (img) return img;
  const raca = racaPorChave(d.raca);
  return raca ? a.icone(raca.emoji) : null;
}

const nomeOu = (d: Partial<DadosDoPersonagem>, outro: string) => (d.nome ? `**${d.nome}**` : outro);

// ---------------- Painel fixo do 📝・criação-de-fichas ----------------

export function painelDaFicha(ctx: Ctx): Payload {
  return cartao("personagens", [
    texto(`-# Todo morador da cidade começa aqui. ${kaomoji("animado", "fichas")}`),
    divisoria(),
    secao("📏", "Antes de começar", lista([
      "Aparência com **arte** (desenho, anime, ilustração), nunca foto de pessoa real",
      "**Um personagem** por pessoa",
      `Personagem de outra obra: veja quem já usa em ${ctx.c("aparencias")}`,
    ], "flor")),
    divisoria(),
    secao("📚", "Como funciona", galhos([
      "Clique em **Criar personagem**: abre um **tópico privado** só seu",
      "Primeiro o 🎲 da **raça** (uma vez só) e o do **potencial**, até onde cada atributo pode chegar (**2 rolagens**, você escolhe uma)",
      "Depois os capítulos, pelos **botões** e **formulários**",
      `A equipe analisa e responde no seu tópico; aprovada, sai em ${ctx.c("aprovacao")}`,
    ])),
    // As raças ficam só no botão "Raças e atributos" (pedido do dono, 25/11/2026).
    texto(`-# Quer ver as raças e as chances de cada uma? Clique em **Raças e atributos**.`),
    rodape("Mal podemos esperar para conhecer seu personagem", "amor", "fichas-fim"),
    divisoria(),
    linha(
      botao({ id: "ficha:criar", rotulo: "Criar personagem", emoji: "✨", estilo: ButtonStyle.Primary }),
      botao({ id: "ficha:editar", rotulo: "Editar ficha", emoji: "✏️" }),
      botao({ id: "ficha:minha", rotulo: "Minha ficha", emoji: "📋" }),
      botao({ id: "ficha:racas", rotulo: "Raças e atributos", emoji: "🧬" }),
    ),
  ], { banner: "fichas" });
}

/**
 * 🧬 Raças e atributos (efêmera, botão do painel): a VITRINE das 6 em imagem, a mesma da etapa 🎲 da ficha (pedido do dono,
 * 01/12/2026: uma versão só; a lista em texto repetia as cartinhas). Se o desenho falhar, a lista em texto de antes.
 */
export async function telaDasRacas(): Promise<Payload> {
  const a = anexos();
  const vitrine = await desenhoOuNada(() => imagemDaVitrine(COR.personagens), a, "racas.webp");
  if (vitrine) {
    return cartao("personagens", [
      imagem(vitrine, RACAS.map((r) => `${r.nome}: ${chanceEmTexto(r)}`).join(", ")),
      texto(lista(ATRIBUTOS.map((at) => `${at.emoji} **${at.nome}**: ${at.resumo}`), "coracao") +
        `\n-# Cada atributo **começa** no valor da raça; o **potencial** (sorteado, do inicial até ${POTENCIAL_X.toLocaleString("pt-BR")}×) é até onde ele chega. A história, os traços e os números de cada raça: /guia → 🧬 Raças.`),
    ], { anexos: a.lista, efemera: true });
  }
  const filhos: Filho[] = [
    tituloComIcone(await a.icone("🧬"), "🧬", "Raças e atributos", "A raça é sorteada uma vez só", "fita"),
    texto(lista(ATRIBUTOS.map((at) => `${at.emoji} **${at.nome}** — ${at.resumo}`), "coracao") +
      `\n-# Cada atributo **começa** no valor da raça. O sorteio do **potencial** decide até onde ele chega evoluindo: do inicial até **${POTENCIAL_X.toLocaleString("pt-BR")}×**. Combate: d20 + atributo.\n-# ✅ Vantagens e ⚠️ desvantagem de cada raça têm efeito de verdade: os números no /guia → 🧬 Raças.`),
  ];
  for (const r of RACAS) {
    const url = await a.icone(r.emoji);
    const corpo = [
      ATRIBUTOS.map((at) => `${at.emoji} **${r.inicial[at.chave]}** ・ máx. até ${faixaDoPotencial(r.inicial[at.chave])[1]}`).join("\n"),
      `🎂 ${faixaDeIdade(r)}${r.nota ? ` ・ ${r.nota}` : ""}`,
      // Traços (pedido do dono, 26/11/2026): 2 vantagens e 1 desvantagem, com efeito de verdade.
      `✅ ${r.vantagens.map((t) => `${t.emoji} ${t.nome}`).join(" ・ ")} ・ ⚠️ ${r.desvantagem.emoji} ${r.desvantagem.nome}`,
    ];
    filhos.push(divisoria(), url
      ? secaoComIcone(url, `${r.nome} ・ ${chanceEmTexto(r)}`, corpo, r.destaque)
      : secao(r.emoji, `${r.nome} ・ ${chanceEmTexto(r)}`, corpo, r.destaque));
  }
  return cartao("personagens", filhos, { anexos: a.lista, efemera: true });
}

// ---------------- Ficha (perfil, arquivo, análise, resumo) ----------------

export function origemEmTexto(d: Partial<DadosDoPersonagem>): string {
  if (d.origem === "oc") return "Personagem original (OC)";
  if (d.origem === "obra") return `${d.personagem ?? "?"}${d.obra ? ` (${d.obra})` : ""}`;
  return "—";
}

/**
 * Atributos: com o potencial sorteado, "atual / máximo" e a barra de quanto já evoluiu até o
 * máximo; antes do sorteio (só a raça), o inicial e a faixa em que o máximo pode cair.
 */
export function atributosEmTexto(d: Partial<DadosDoPersonagem>, raca: Raca | null): string {
  return ATRIBUTOS.map((at) => {
    const pot = d.potencial?.[at.chave];
    const atual = d.atributos?.[at.chave] ?? raca?.inicial[at.chave];
    if (pot !== undefined && atual !== undefined) return `${at.emoji} **${at.nome}** ${barra(atual / pot)} **${atual}** / ${pot}`;
    if (atual === undefined) return `${at.emoji} **${at.nome}** ・ ?`;
    const [min, max] = faixaDoPotencial(atual);
    return `${at.emoji} **${at.nome}** começa em **${atual}** ・ máximo sorteado de ${min} a ${max}`;
  }).join("\n");
}

/**
 * Os blocos da ficha: o nome no título (sem ícone: a aparência grande logo embaixo já é a
 * imagem da ficha; o ícone da raça ao lado sobrava, pedido do dono 25/11/2026) e uma divisória
 * entre cada assunto. Os anexos entram em `a`.
 */
export async function blocosDaFicha(d: Partial<DadosDoPersonagem>, a: Anexos, { curto = false } = {}): Promise<Filho[]> {
  const raca = racaPorChave(d.raca);
  const cidade = d.cidade ? cidadePorChave(d.cidade) : null;
  const img = a.incluir(anexoDaImagem(d.aparencia));
  const sexo = sexoPorChave(d.sexo);
  const sub = [raca?.nome, generoEmTexto(d), d.idade !== undefined && `${d.idade} anos`, cidade && `${cidade.emoji} ${cidade.nome}`].filter(Boolean).join(" ・ ");
  return [
    texto([`## ${ornar(d.nome ?? "Sem nome", "fita")}`, sub && `-# ${sub}`, fatos([...(sexo ? [{ rotulo: "Sexo", valor: sexo.nome }] : []), { rotulo: "Origem", valor: origemEmTexto(d) }]).data.content].filter(Boolean).join("\n")),
    img ? imagem(img, d.nome ?? "aparência") : null,
    divisoria(),
    secao("📊", "Atributos", atributosEmTexto(d, raca), d.potencial ? "atual / máximo (potencial)" : null),
    divisoria(),
    secao("💭", "Personalidade", d.personalidade ? (curto ? cortar(d.personalidade, 400) : d.personalidade) : "—"),
    divisoria(),
    secao("📜", "História", d.historia ? (curto ? cortar(d.historia, 700) : d.historia) : "—"),
  ];
}

/** "Minha ficha" (efêmera). */
/**
 * 📋 Minha ficha: a MESMA folha em imagem do ✅・aprovação-de-fichas (pedido do dono, 01/12/2026: uma versão só; a ficha em texto
 * saiu daqui e fica só de reserva, se o desenho falhar), com personalidade e história em texto embaixo.
 */
export async function telaMinhaFicha(f: Ficha, recado?: string): Promise<Payload> {
  const a = anexos();
  const blocos = (await folhaDaFicha(f, a)) ?? await blocosDaFicha(f, a);
  return cartao("personagens", [
    recado ? aviso("sucesso", recado) : null,
    ...blocos,
    f.aparenciaLiberada && divisoria(),
    f.aparenciaLiberada && aviso("aviso", "Sua aparência foi liberada por inatividade. Use **Editar ficha** para escolher outra (ou volte a falar no servidor: se ninguém pegou, ela volta)."),
  ], { anexos: a.lista, efemera: true });
}

/**
 * Ficha APROVADA no ✅・aprovação-de-fichas: o resultado e a ficha completa num cartão só (o
 * aprovação e o arquivo viraram um canal, pedido do dono, 25/11/2026). Editado quando a ficha muda.
 * A ficha vai na MESMA folha em imagem da análise (tipo "arquivo", carimbo APROVADA, atributos de agora;
 * pedido do dono, 27/11/2026) e só personalidade e história ficam em texto. Imagem que falha volta ao texto.
 * `pais`: ficha de filho (troca de personagem), para o "Filho(a) de X & Y".
 */
/** A folha da ficha aprovada em imagem (tipo "arquivo", carimbo APROVADA) + personalidade e história em texto. null = o desenho falhou. */
async function folhaDaFicha(f: Ficha, a: Anexos, pais: readonly [string, string] | null = null): Promise<Filho[] | null> {
  const dados = dadosDaAnalise(f, "arquivo", { decisao: { tipo: "aprovada", por: f.aprovadaPor }, pais }, COR.sucesso, []);
  const doc = await desenharAnalise(dados).catch((e) => {
    console.error("Imagem da ficha aprovada:", e);
    return null;
  });
  const url = doc ? a.incluir({ arquivo: new AttachmentBuilder(doc, { name: "ficha.webp" }), url: "attachment://ficha.webp" }) : null;
  if (!url) return null;
  return [
    imagem(url, descricaoDaAnalise(dados)),
    divisoria(),
    secao("💭", "Personalidade", f.personalidade ? cortar(f.personalidade, 1000) : "—"),
    divisoria(),
    secao("📜", "História", f.historia ? cortar(f.historia, 2000) : "—"),
  ];
}

export async function cartaoDaFichaAprovada(f: Ficha, pais: readonly [string, string] | null = null): Promise<Payload> {
  const a = anexos();
  const cidade = cidadePorChave(f.cidade);
  const blocos: Filho[] = (await folhaDaFicha(f, a, pais)) ?? await blocosDaFicha(f, a, { curto: true });
  return cartao("sucesso", [
    texto(`✅ **Ficha aprovada** ・ ${cidade.emoji} ${f.nome} agora mora em **${cidade.nome}**! Deem as boas-vindas a <@${f.usuario}> ${kaomoji("animado", f.usuario)}`),
    divisoria(),
    ...blocos,
    divisoria(),
    rodape(`Jogado por <@${f.usuario}>`, "amor", f.usuario),
  ], { banner: "ficha_aprovada", anexos: a.lista });
}

/** Ficha nova que NÃO passou (ajustes ou recusa): só quem e o resultado; o motivo fica no tópico. */
export async function cartaoDoResultado(r: Rascunho, d: Exclude<DecisaoDaStaff, { tipo: "aprovada" }>): Promise<Payload> {
  const a = anexos();
  const ajustes = d.tipo === "ajustes";
  return cartao(ajustes ? "aviso" : "erro", [
    tituloComIcone(await retrato(a, r), ajustes ? "✏️" : "❌", r.nome ?? "Ficha", ajustes ? "Ajustes pedidos" : "Ficha recusada", null,
      `<@${r.usuario}>${ajustes ? ` ・ refazer: ${d.partes.map((p) => ROTULO_DA_PARTE[p].nome).join(", ")}` : ""}`),
    divisoria(),
    texto(`-# O motivo foi enviado só no tópico de quem fez a ficha.${ajustes ? " Depois de ajustar, ela volta para a equipe." : ""}`),
  ], { anexos: a.lista });
}

// ---------------- Tela do tópico (a mesma mensagem, editada a cada passo) ----------------

/** O título de cada capítulo é uma pergunta (como no Umamusume). */
function pergunta(r: Rascunho, etapa: Etapa): string {
  const raca = racaPorChave(r.raca);
  const nome = r.nome ?? "seu personagem";
  switch (etapa) {
    case "raca": return "Qual será a sua raça?";
    case "atributos": return "Até onde você pode chegar?";
    case "destino": return "Qual é o seu Destino?";
    case "dotes": return "Quais são os seus talentos?";
    case "nome": return `Como seu ${raca ? raca.nome.toLowerCase() : "personagem"} se chama?`;
    case "genero": return `Qual é o sexo e o gênero de ${nome}?`;
    case "idade": return `Quantos anos ${nome} tem?`;
    case "origem": return "De quem é essa aparência?";
    case "aparencia": return `Como ${nome} é?`;
    case "textos": return `Quem é ${nome}?`;
    case "cidade": return `Onde ${nome} mora?`;
  }
}

function linhasDoTopo(r: Rascunho): string {
  if (r.tipo === "edicao") return "-# Edição: a ficha atual continua valendo até a equipe aprovar.";
  const feitas = ETAPAS.filter((e) => etapaFeita(r, e)).length;
  return `-# ${progresso(feitas, ETAPAS.length)}`;
}

/** Ajustes pedidos pela staff (aparecem enquanto a pessoa refaz). */
function blocoDePendencias(r: Rascunho): Filho[] {
  if (!r.pendencias?.length) return [];
  return [
    divisoria(),
    texto(`✏️ **A equipe pediu ajustes em:** ${r.pendencias.map((p) => ROTULO_DA_PARTE[p]?.nome ?? p).join(", ")}${r.motivo ? `\n${citar(r.motivo)}` : ""}`),
  ];
}

/** 💎 Manter a raça e o potencial pagos do personagem anterior (permanentes.ts): o texto e o botão, ou nada. */
function manterPago(r: Rascunho): Filho[] {
  const a = racaParaManter(r);
  const rc = a ? racaPorChave(a.raca) : null;
  if (!a || !rc) return [];
  const soma = Object.values(a.potencial).reduce((x, v) => x + v, 0);
  return [
    divisoria(),
    texto(`💎 **${a.nome}** tinha raça e potencial de um roll **pago**: você pode **manter** (${rc.emoji} ${rc.nome}, potencial ${ATRIBUTOS.map((x) => `${x.emoji} ${a.potencial[x.chave]}`).join(" ")}, soma ${soma}) em vez de ${r.filho ? "ficar com os do filho" : "rolar de novo"}.
-# Escolheu, não volta. Rolls já usados não voltam; o que eles deram, sim.`),
    linha(botao({ id: "ficha:manter", rotulo: `Manter ${rc.nome} e o potencial`.slice(0, 80), emoji: "💎", estilo: ButtonStyle.Success })),
  ];
}

function corpoDaEtapa(r: Rascunho, etapa: Etapa, vitrine: string | null = null): Filho[] {
  const raca = racaPorChave(r.raca);
  switch (etapa) {
    case "raca":
      // A vitrine das raças em imagem (carta-da-raca.ts); sem ela, a lista em texto.
      return [
        vitrine ? imagem(vitrine, "As raças do sorteio") : texto(lista(RACAS.map((x) => `${x.emoji} **${x.nome}** ${chanceEmTexto(x)} — ${x.destaque}`), "fita")),
        texto("-# O sorteio acontece **uma vez só**: nem recomeçar a ficha refaz."),
        divisoria(),
        linha(botao({ id: "ficha:rolar:raca", rotulo: "Rolar raça", emoji: "🎲", estilo: ButtonStyle.Primary })),
        ...manterPago(r),
      ];
    case "atributos": {
      // Duas rolagens (pedido do dono): rola, pode usar a 2ª, e escolhe com qual fica.
      const feitas = r.potenciais ?? [];
      if (!feitas.length) {
        return [
          texto(`Seus atributos **começam** no valor de **${raca?.nome ?? "sua raça"}**. O sorteio decide o **potencial**: o máximo que cada um pode alcançar evoluindo.\n${atributosEmTexto({}, raca)}\n-# Você tem **2 rolagens** e escolhe com qual fica. Depois de escolher, não muda.`),
          divisoria(),
          linha(botao({ id: "ficha:rolar:atributos", rotulo: "Rolar potencial (1ª de 2)", emoji: "🎲", estilo: ButtonStyle.Primary })),
          ...manterPago(r),
        ];
      }
      const inicial = raca?.inicial;
      const blocos: Filho[] = feitas.flatMap((p, n) => [
        n > 0 ? divisoria() : null,
        secao("🎲", `${n + 1}ª rolagem`, atributosEmTexto({ ...(inicial ? { atributos: inicial } : {}), potencial: p }, raca), `soma dos máximos: ${Object.values(p).reduce((s, v) => s + v, 0)}`),
      ]);
      const botoes = feitas.length === 1
        ? [
            botao({ id: "ficha:escolher:0", rotulo: "Ficar com esta", emoji: "✅", estilo: ButtonStyle.Success }),
            botao({ id: "ficha:rolar:atributos", rotulo: "Usar a 2ª rolagem", emoji: "🎲", estilo: ButtonStyle.Primary }),
          ]
        : feitas.map((_, n) => botao({ id: `ficha:escolher:${n}`, rotulo: `Ficar com a ${n + 1}ª`, emoji: "✅", estilo: ButtonStyle.Success }));
      return [
        ...blocos,
        divisoria(),
        texto(feitas.length === 1
          ? "-# Gostou? Fique com esta. Ou use a **2ª rolagem**: depois você escolhe entre as duas."
          : "-# Escolha com qual rolagem você fica. **Não muda depois.**"),
        linha(...botoes),
        ...manterPago(r),
      ];
    }
    case "destino":
      return [
        texto("Todo personagem nasce com **um Destino**: um poder grande, com raridade (Incomum a Mítico), que muda o jeito de jogar. O de nascimento é de graça e o máximo é **Lendário**." +
          "\n-# Sai uma vez só (recomeçar a ficha não refaz). Depois, no jogo, dá para rolar outros no 🌠 Destinos."),
        divisoria(),
        linha(botao({ id: "ficha:destino", rotulo: "Revelar o Destino", emoji: "🌠", estilo: ButtonStyle.Primary })),
      ];
    case "dotes": {
      const opcoes = (r.opcoesDeDotes ?? []).map((k) => dotePorChave(k)).filter((x): x is Dote => !!x);
      const pd = pontosDeDote({ somaDoPotencial: r.potencial ? Object.values(r.potencial).reduce((s, v) => s + v, 0) : 0, nivel: 1, marcos: 0 });
      return [
        vitrine ? imagem(vitrine, opcoes.map((x) => `${x.nome}: ${x.texto}`).join(" | ").slice(0, 1000)) : texto(lista(opcoes.map((x) => `${x.emoji} **${x.nome}** (${x.custo} PD): ${x.texto}`), "flor")),
        texto(`Dotes são **talentos pequenos**, puxados pelo seu potencial. Escolha **${DOTES_NA_FICHA}** (você tem **${pd} PD**: a soma dos custos cabe nisso). Depois, no jogo, chegam mais.` +
          `\n-# Dá para re-sortear as opções ${Math.max(0, 1 - (r.resorteiosDeDotes ?? 0))} vez.`),
        divisoria(),
        menu("ficha:dotes", `Escolha ${DOTES_NA_FICHA}`, opcoes.map((x) => ({ valor: x.chave, rotulo: `${x.nome} ・ ${x.custo} PD`, emoji: x.emoji, descricao: x.texto.slice(0, 100) })), { min: DOTES_NA_FICHA, max: DOTES_NA_FICHA }),
        linha(botao({ id: "ficha:redotes", rotulo: "Re-sortear as opções", emoji: "🎲", desativado: (r.resorteiosDeDotes ?? 0) >= 1 })),
      ];
    }
    case "nome":
      return [
        texto(`Sobrenome e nome, como no Japão, se quiser.\n-# Até ${LIMITES.nome[1]} caracteres.`),
        divisoria(),
        linha(botao({ id: "ficha:form:nome", rotulo: "Escolher nome", emoji: "📝", estilo: ButtonStyle.Primary })),
      ];
    case "idade":
      return [
        texto(`Para **${raca?.nome ?? "a sua raça"}**, a idade vai de **${raca ? faixaDeIdade(raca) : "?"}**.` +
          `${raca?.nota ? `\n-# ${raca.nota}` : ""}\n-# Em qualquer idade, a aparência continua de adulto.`),
        divisoria(),
        linha(botao({ id: "ficha:form:idade", rotulo: "Escolher idade", emoji: "🎂", estilo: ButtonStyle.Primary })),
      ];
    case "origem":
      return [
        texto(lista([
          "**Original (OC)**: criado por você",
          "**De outra obra**: um personagem de anime, jogo, mangá... Cada um tem **um dono só**, e a aparência é liberada depois de **2 semanas** sem falar no servidor",
        ], "flor") + "\n-# Goku do clássico e Goku do Super contam como o mesmo personagem."),
        divisoria(),
        linha(
          botao({ id: "ficha:origem:oc", rotulo: "Original (OC)", emoji: "✨", estilo: ButtonStyle.Primary }),
          botao({ id: "ficha:form:origem", rotulo: "De outra obra", emoji: "📺" }),
        ),
      ];
    case "aparencia":
      return [
        texto(`Envie uma **arte** do personagem: desenho, anime, ilustração. **Nunca foto de pessoa real.**` +
          `${raca ? `\nA arte precisa combinar com a raça: ${raca.emoji} **${raca.nome}**.` : ""}\n-# PNG, JPG, WEBP ou GIF, até ${IMAGEM_MAX_MB} MB.`),
        divisoria(),
        linha(botao({ id: "ficha:form:aparencia", rotulo: "Enviar imagem", emoji: "🖼️", estilo: ButtonStyle.Primary })),
      ];
    case "textos":
      return [
        texto(`Conte o **jeito** do seu personagem e a **história** dele até chegar na cidade.\n-# Personalidade até ${LIMITES.personalidade[1]} caracteres, história até ${LIMITES.historia[1]}.`),
        divisoria(),
        linha(botao({ id: "ficha:form:textos", rotulo: "Escrever", emoji: "✍️", estilo: ButtonStyle.Primary })),
      ];
    case "genero":
      // Dois menus na mesma tela; quando os dois têm resposta, vai para o "Ficou assim?".
      return [
        texto(lista([
          "**Sexo**: o biológico (corpo, hormônios, cromossomos)",
          "**Gênero**: como seu personagem se reconhece",
        ], "flor") + "\n-# **Cis** ou **trans** a gente calcula sozinho pelas duas respostas."),
        divisoria(),
        menu("ficha:sexo", "Sexo biológico", SEXOS.map((x) => ({ valor: x.chave, rotulo: x.nome, emoji: x.emoji, descricao: x.descricao, padrao: x.chave === r.sexo }))),
        menu("ficha:genero", "Identidade de gênero", GENEROS.map((g) => ({ valor: g.chave, rotulo: g.nome, emoji: g.emoji, descricao: g.descricao, padrao: g.chave === r.genero }))),
      ];
    case "cidade":
      return [
        texto("É lá que a história começa; as outras cidades você visita viajando."),
        divisoria(),
        menu("ficha:cidade", "Escolha a cidade", CIDADES.map((c) => ({ valor: c.chave, rotulo: c.nome, emoji: c.emoji, descricao: cortar(c.lema, 100) }))),
      ];
  }
}

/** O que foi respondido na etapa (para Continuar / Refazer). */
function respostaDaEtapa(r: Rascunho, etapa: Etapa, a: Anexos): Filho[] {
  switch (etapa) {
    case "raca": {
      const raca = racaPorChave(r.raca);
      return [texto(raca
        ? `${raca.destaque}.${raca.nota ? `\n-# ${raca.nota}` : ""}\n🎂 Idade possível: **${faixaDeIdade(raca)}**\n` +
          `📊 Atributos iniciais: ${ATRIBUTOS.map((at) => `${at.emoji} **${raca.inicial[at.chave]}**`).join("  ")}`
        : "—")];
    }
    case "atributos":
      return [texto(`${atributosEmTexto(r, racaPorChave(r.raca))}\n-# atual / máximo. Os atributos sobem evoluindo, até o máximo.`)];
    case "destino": {
      const d = destinoPorChave(r.destino);
      return [texto(d ? `**${d.emoji} ${d.nome}** (${RARIDADES[d.raridade].nome})\n${d.texto}` : "—")];
    }
    case "dotes":
      return [texto(lista((r.dotes ?? []).map((k) => dotePorChave(k)).filter((x): x is Dote => !!x).map((x) => `${x.emoji} **${x.nome}** (${x.custo} PD): ${x.texto}`), "flor"))];
    case "nome":
      return [fatos([{ rotulo: "Nome", valor: r.nome ?? "—" }])];
    case "genero": {
      const s = sexoPorChave(r.sexo);
      const g = generoPorChave(r.genero);
      return [fatos([
        { rotulo: "Sexo", valor: s ? `${s.emoji} ${s.nome}` : "—" },
        { rotulo: "Gênero", valor: g ? `${g.emoji} ${generoEmTexto(r)}` : "—" },
      ])];
    }
    case "idade":
      return [fatos([{ rotulo: "Idade", valor: `${r.idade} anos` }])];
    case "origem":
      return [fatos([{ rotulo: "Origem", valor: origemEmTexto(r) }])];
    case "aparencia": {
      const img = a.incluir(anexoDaImagem(r.aparencia));
      return [img ? imagem(img, "aparência") : null];
    }
    case "textos":
      return [secao("💭", "Personalidade", cortar(r.personalidade ?? "", 500)), divisoria(), secao("📜", "História", cortar(r.historia ?? "", 900))];
    case "cidade": {
      const c = r.cidade ? cidadePorChave(r.cidade) : null;
      return [texto(c ? `${c.emoji} **${c.nome}** ${c.jp}\n-# ${c.lema}` : "—")];
    }
  }
}

const SO_CONTINUAR: Etapa[] = ["raca", "atributos", "destino"];

/** Desenha uma imagem e põe nos anexos; se o desenho falhar, devolve null (a tela cai no texto). */
async function desenhoOuNada(desenhar: () => Promise<Buffer>, a: Anexos, nome: string): Promise<string | null> {
  try {
    return a.incluir({ arquivo: new AttachmentBuilder(await desenhar(), { name: nome }), url: `attachment://${nome}` });
  } catch (e) {
    console.error(`Desenho ${nome}:`, e);
    return null;
  }
}

/** A tela do tópico no estado atual do rascunho. `erro`: aviso curto em cima dos botões. */
export async function telaDoTopico(r: Rascunho, erro?: string, gif?: Buffer | null): Promise<Payload> {
  const a = anexos();
  const alerta: Filho[] = erro ? [divisoria(), aviso("erro", erro)] : [];

  if (r.status === "pendente") {
    return cartao("personagens", [
      tituloComIcone(await retrato(a, r), "📨", r.nome ?? "Ficha enviada", "A equipe vai analisar e responder aqui", "fita"),
      divisoria(),
      aviso("info", r.tipo === "edicao" ? "Sua edição está com a equipe. A ficha atual continua valendo." : "Sua ficha está com a equipe. Você recebe a resposta neste tópico."),
    ], { banner: "ficha_enviada", anexos: a.lista });
  }

  if (r.confirmar && ETAPAS.includes(r.confirmar)) {
    const etapa = r.confirmar;
    const raca = racaPorChave(r.raca);
    // Revelação da raça: banner da raça que saiu (momento); o resto, o banner do capítulo.
    const banner = etapa === "raca" && raca ? `raca_${raca.chave}` : `ficha_${etapa}`;
    const nomeDoTitulo = etapa === "raca" && raca ? `Você é ${raca.nome}!` : etapa === "atributos" ? "Seu potencial" : "Ficou assim?";
    const sub = SO_CONTINUAR.includes(etapa) ? "Sorteado, não se refaz" : "Continue, ou refaça se quiser mudar";
    // A raça revelada vira a CARTA dela (lore, traços, atributos, combate); a nota da raça fica embaixo.
    const carta = etapa === "raca" && raca ? await desenhoOuNada(() => imagemDaCarta(COR.personagens, raca, "VOCÊ É"), a, "raca.webp") : null;
    // O Destino revelado: o GIF logo depois do roll (Raro para cima), senão a carta parada.
    const dest = etapa === "destino" ? destinoPorChave(r.destino) : null;
    const cartaDoDestino = !dest ? null
      : gif ? a.incluir({ arquivo: new AttachmentBuilder(gif, { name: "revelacao.gif" }), url: "attachment://revelacao.gif" })
        : await desenhoOuNada(() => desenharCartaDoDestino(COR.personagens, {
          emoji: dest.emoji, nome: dest.nome, raridade: dest.raridade, titulo: "SEU DESTINO", sub: `${RARIDADES[dest.raridade].nome} ・ o roll de nascimento`,
          texto: dest.texto, limites: dest.limites, futuro: dest.futuro ?? null,
          ativavel: dest.ativavel ? { emoji: dest.ativavel.emoji, nome: dest.ativavel.nome, texto: dest.ativavel.texto, estado: "pronta" } : null,
        }), a, "destino.webp");
    // Filho (troca de personagem): pode herdar o Destino de quem troca, depois de ver o roll.
    const herdar = etapa === "destino" ? destinoParaHerdar(r) : null;
    return cartao("personagens", [
      tituloComIcone(await retrato(a, r), "✅", nomeDoTitulo, sub, "coracao", linhasDoTopo(r)),
      divisoria(),
      ...(carta ? [imagem(carta, raca!.nome), raca!.nota ? texto(`-# ${raca!.nota}`) : null]
        : cartaDoDestino ? [imagem(cartaDoDestino, `${dest!.nome}: ${dest!.texto}`.slice(0, 1000)), ...(gif ? respostaDaEtapa(r, etapa, a) : [])]
          : respostaDaEtapa(r, etapa, a)),
      ...(herdar ? [texto(`-# Você pode ficar com este ou **herdar** o Destino do seu personagem de agora: **${herdar.emoji} ${herdar.nome}** (${RARIDADES[herdar.raridade].nome}).`)] : []),
      ...alerta,
      divisoria(),
      linha(
        botao({ id: "ficha:continuar", rotulo: "Continuar", emoji: "✅", estilo: ButtonStyle.Success }),
        ...(SO_CONTINUAR.includes(etapa) ? [] : [botao({ id: `ficha:form:${etapa}`, rotulo: "Refazer", emoji: "✏️" })]),
        ...(herdar ? [botao({ id: "ficha:herdar", rotulo: `Herdar ${herdar.nome}`.slice(0, 80), emoji: herdar.emoji })] : []),
      ),
    ], { banner, anexos: a.lista });
  }

  const etapa = proximaEtapa(r);
  if (etapa) {
    // Os Dotes: as opções são sorteadas na primeira vez que a etapa aparece (garantirOpcoesDeDotes grava e guarda).
    if (etapa === "dotes") r = garantirOpcoesDeDotes(r);
    const opcoes = (r.opcoesDeDotes ?? []).map((k) => dotePorChave(k)).filter((x): x is Dote => !!x);
    const vitrine = etapa === "raca" ? await desenhoOuNada(() => imagemDaVitrine(COR.personagens), a, "racas.webp")
      : etapa === "dotes" ? await desenhoOuNada(() => desenharCartoesDeDotes(COR.personagens, "Os seus Dotes de nascimento", `puxados pelo potencial ・ escolha ${DOTES_NA_FICHA}`,
        opcoes.map((x, n) => ({ emoji: x.emoji, nome: x.nome, categoria: x.categoria, custo: x.custo, texto: x.texto, numero: String(n + 1) }))), a, "dotes.webp")
        : null;
    return cartao("personagens", [
      tituloComIcone(await retrato(a, r), EMOJI_DA_ETAPA[etapa], pergunta(r, etapa), null, "sakura", linhasDoTopo(r)),
      ...blocoDePendencias(r),
      divisoria(),
      ...corpoDaEtapa(r, etapa, vitrine),
      ...alerta,
    ], { banner: `ficha_${etapa}`, anexos: a.lista });
  }

  // Resumo (epílogo): a ficha inteira, o menu para mudar uma parte e o envio.
  const editaveis = r.tipo === "edicao" ? PARTES_EDITAVEIS : PARTES;
  return cartao("personagens", [
    ...(await blocosDaFicha(r, a, { curto: true })),
    ...blocoDePendencias(r),
    ...alerta,
    divisoria(),
    texto(`-# ${r.tipo === "edicao" ? "Raça, potencial, idade e cidade não se editam por aqui." : "Raça e potencial não se refazem."} Para mudar outra parte, use o menu.`),
    menu("ficha:mudar", "Mudar uma parte...", editaveis.map((p) => ({ valor: p, rotulo: ROTULO_DA_PARTE[p].nome, emoji: ROTULO_DA_PARTE[p].emoji }))),
    linha(
      botao({ id: "ficha:enviar", rotulo: r.tipo === "edicao" ? "Enviar edição" : "Enviar para a equipe", emoji: "📨", estilo: ButtonStyle.Success }),
      ...(r.tipo === "edicao" ? [botao({ id: "ficha:cancelar", rotulo: "Cancelar edição", emoji: "🗑️", estilo: ButtonStyle.Danger })] : []),
    ),
  ], { banner: r.tipo === "edicao" ? "ficha_edicao" : "ficha_resumo", anexos: a.lista });
}

/** Quadro da roleta (animação do sorteio). Sem banner: cada quadro é uma edição rápida. */
export async function telaRolando(r: Rascunho, oQue: "raca" | "atributos", passo: number, total: number): Promise<Payload> {
  const a = anexos();
  const raca = RACAS[passo % RACAS.length]!;
  const quadro = oQue === "raca" ? `${raca.emoji} **${raca.nome}**` : ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"][passo % 6]!;
  // Na raça, o ícone grande gira entre as raças; nos atributos, é o dado.
  const icone = await a.icone(oQue === "raca" ? raca.emoji : "🎲");
  return cartao("personagens", [
    tituloComIcone(icone, "🎲", "Sorteando...", oQue === "raca" ? "A sua raça" : `O potencial de ${r.nome ?? "seu personagem"}`, "brilho", `-# ${progresso(passo, total)}`),
    divisoria(),
    texto(`## ${quadro}`),
  ], { anexos: a.lista });
}

/** Primeira mensagem do tópico (acima da tela). */
export async function boasVindasDoTopico(usuario: string, tipo: Rascunho["tipo"], retomando = false): Promise<Payload> {
  const a = anexos();
  const ola = retomando
    ? `Que bom te ver de volta, <@${usuario}>! Continuando **de onde você parou** ${kaomoji("animado", usuario)}`
    : tipo === "edicao"
      ? `Olá, <@${usuario}>! Aqui você muda partes da sua ficha. A equipe confere antes de valer ${kaomoji("fofo", usuario)}`
      : `Olá, <@${usuario}>! Vamos criar seu personagem, **um capítulo por vez** ${kaomoji("animado", usuario)}`;
  return cartao("personagens", [
    tituloComIcone(await a.icone(tipo === "edicao" ? "✏️" : "📝"), "📝", tipo === "edicao" ? "Editar ficha" : "Criação de ficha", "Tópico só seu (e da equipe)", "fita", ola),
    divisoria(),
    texto("-# Responda pelos botões da mensagem abaixo. Este tópico some depois de **2 h parado**, mas o progresso fica salvo: é só clicar em **Criar personagem** de novo."),
  ], { anexos: a.lista });
}

// ---------------- Staff ----------------

export type DecisaoDaStaff =
  | { tipo: "aprovada"; por: string }
  | { tipo: "ajustes"; por: string; partes: Parte[]; motivo: string }
  | { tipo: "recusada"; por: string; motivo: string };

export interface InfoDaAnalise {
  /** Ficha aprovada atual (na edição): mostra antes → depois. */
  antes?: Ficha | null;
  /** Personagens de nome parecido já em uso. */
  parecidos: Uso[];
  decisao?: DecisaoDaStaff;
  /** Ficha de filho (troca de personagem): os nomes dos pais, para o "Filho(a) de X & Y". */
  pais?: readonly [string, string] | null;
}

function valorDaParte(d: Partial<DadosDoPersonagem>, p: Parte): unknown {
  switch (p) {
    case "nome": return d.nome;
    case "genero": return [d.sexo, d.genero];
    case "aparencia": return [d.aparencia, d.origem, d.personagem, d.obra];
    case "personalidade": return d.personalidade;
    case "historia": return d.historia;
    case "cidade": return d.cidade;
    case "idade": return d.idade;
  }
}

const CAMPOS_DA_IMAGEM: readonly CampoDaAnalise[] = ["nome", "genero", "idade", "aparencia", "cidade"];

/** Os dados do formulário em imagem da análise (ui/analise-imagem.ts); `tipo` "arquivo" = a ficha aprovada no canal público. */
function dadosDaAnalise(r: Partial<DadosDoPersonagem>, tipo: DadosDaAnalise["tipo"], info: Pick<InfoDaAnalise, "decisao" | "pais">, cor: number, mudou: readonly Parte[]): DadosDaAnalise {
  const raca = racaPorChave(r.raca);
  const sexo = sexoPorChave(r.sexo);
  const genero = generoPorChave(r.genero);
  const cidade = r.cidade ? cidadePorChave(r.cidade) : null;
  const decisao = info.decisao;
  const hibrida = !!raca?.chave.startsWith("hibrido:");
  return {
    cor,
    tipo,
    situacao: decisao ? decisao.tipo : "pendente",
    nome: r.nome ?? "Sem nome",
    foto: caminhoDaImagem(r.aparencia),
    emojiSemFoto: raca?.emoji ?? "👤",
    sexo: sexo ? { emoji: sexo.emoji, nome: sexo.nome } : null,
    genero: genero ? { emoji: genero.emoji, nome: generoEmTexto(r) ?? genero.nome } : null,
    idade: r.idade ?? null,
    faixaDeIdade: raca ? faixaDeIdade(raca) : null,
    raca: raca ? { emoji: raca.emoji, nome: raca.nome, detalhe: hibrida ? "híbrida: só nasce por linhagem" : info.pais ? "herdada dos pais" : `sorteio: ${chanceEmTexto(raca)}` } : null,
    cidade: cidade ? { emoji: cidade.emoji, nome: cidade.nome } : null,
    origem: r.origem === "obra"
      ? { emoji: "🎭", texto: r.personagem ?? "?", detalhe: r.obra ? `personagem de ${r.obra}` : "personagem de outra obra" }
      : r.origem === "oc" ? { emoji: "🌸", texto: "Personagem original (OC)", detalhe: "criado(a) pelo jogador" } : { emoji: "❔", texto: "—", detalhe: "" },
    filhoDe: info.pais ?? null,
    atributos: ATRIBUTOS.map((at) => ({
      nome: at.nome,
      emoji: at.emoji,
      atual: r.atributos?.[at.chave] ?? raca?.inicial[at.chave] ?? 0,
      potencial: r.potencial?.[at.chave] ?? null,
      teto: raca ? faixaDoPotencial(raca.inicial[at.chave])[1] : 0,
    })),
    mudou: CAMPOS_DA_IMAGEM.filter((c) => mudou.includes(c)),
    mudouEmTexto: mudou.map((p) => ROTULO_DA_PARTE[p].nome),
  };
}

/**
 * Cartão no 📥・análise-de-fichas. A ficha vai num FORMULÁRIO EM IMAGEM (pedido do dono, 27/11/2026:
 * nome, sexo/gênero, idade, raça, cidade, origem, atributos e o carimbo da decisão); personalidade e
 * história, que podem ter milhares de caracteres, ficam em TEXTO embaixo. A aparência aparece uma vez só,
 * inteira na imagem (a cópia no tamanho original embaixo era repetida, pedido do dono 27/11/2026).
 * Se a imagem falhar, volta a ficha toda em texto.
 */
export async function cartaoDaAnalise(r: Rascunho, info: InfoDaAnalise): Promise<Payload> {
  const a = anexos();
  const edicao = r.tipo === "edicao";
  const raca = racaPorChave(r.raca);
  const avisos: string[] = [];
  if (raca && raca.chave !== "humano") avisos.push(`${raca.emoji} ${raca.nome} de **${r.idade} anos**: confira se a aparência é **adulta**`);
  for (const u of info.parecidos) avisos.push(`Possível repetido: **${u.personagem}**${u.obra ? ` (${u.obra})` : ""} de <@${u.usuario}>${u.pendente ? " (em análise)" : ""}`);
  const mudou = edicao && info.antes
    ? PARTES.filter((p) => JSON.stringify(valorDaParte(info.antes!, p)) !== JSON.stringify(valorDaParte(r, p)))
    : [];

  const decisao = info.decisao;
  const cor = !decisao ? "staff" : decisao.tipo === "aprovada" ? "sucesso" : decisao.tipo === "recusada" ? "erro" : "aviso";
  // Decidido: a ficha encolhe para caber o motivo (teto de 4.000 caracteres).
  const curto = edicao || !!decisao;
  const dados = dadosDaAnalise(r, edicao ? "edicao" : "nova", info, COR[cor], mudou);
  const doc = await desenharAnalise(dados).catch((e) => {
    console.error("Imagem da análise de ficha:", e);
    return null;
  });
  const docUrl = doc ? a.incluir({ arquivo: new AttachmentBuilder(doc, { name: "analise.webp" }), url: "attachment://analise.webp" }) : null;
  const blocos: Filho[] = docUrl
    ? [
        imagem(docUrl, descricaoDaAnalise(dados)),
        divisoria(),
        secao("💭", "Personalidade", r.personalidade ? (curto ? cortar(r.personalidade, 400) : r.personalidade) : "—"),
        divisoria(),
        secao("📜", "História", r.historia ? (curto ? cortar(r.historia, 700) : r.historia) : "—"),
      ]
    : await blocosDaFicha(r, a, { curto });
  const antesImg = edicao && info.antes && info.antes.aparencia !== r.aparencia ? a.incluir(anexoDaImagem(info.antes.aparencia, "antes")) : null;
  const blocoAntes: Filho[] = antesImg ? [divisoria(), texto("-# Aparência antes:"), imagem(antesImg, "aparência antes")] : [];
  // 🌠🧩 O Destino e os Dotes de nascimento (sorteio: a equipe vê, mas "pedir ajustes" não refaz).
  const destino = destinoPorChave(r.destino);
  const dotes = (r.dotes ?? []).map((k) => dotePorChave(k)).filter((x): x is Dote => !!x);
  if (destino || dotes.length) {
    blocos.push(divisoria(), texto([
      destino ? `🌠 **Destino:** ${destino.emoji} ${destino.nome} (${RARIDADES[destino.raridade].nome})` : null,
      dotes.length ? `🧩 **Dotes:** ${dotes.map((x) => `${x.emoji} ${x.nome}`).join(" ・ ")}` : null,
    ].filter(Boolean).join("\n")));
  }

  const fim: Filho[] = !decisao
    ? [
        divisoria(),
        linha(
          botao({ id: `ficha:staff:aprovar:${r.usuario}`, rotulo: "Aprovar", emoji: "✅", estilo: ButtonStyle.Success }),
          botao({ id: `ficha:staff:ajustes:${r.usuario}`, rotulo: "Pedir ajustes", emoji: "✏️", estilo: ButtonStyle.Primary }),
          botao({ id: `ficha:staff:recusar:${r.usuario}`, rotulo: "Recusar", emoji: "❌", estilo: ButtonStyle.Danger }),
        ),
      ]
    : [divisoria(), texto(
        decisao.tipo === "aprovada" ? `✅ **Aprovada** por <@${decisao.por}>`
          : decisao.tipo === "recusada" ? `❌ **Recusada** por <@${decisao.por}>\n${citar(decisao.motivo)}`
          : `✏️ **Ajustes pedidos** por <@${decisao.por}>: ${decisao.partes.map((p) => ROTULO_DA_PARTE[p].nome).join(", ")}\n${citar(decisao.motivo)}`,
      )];

  return cartao(cor, [
    texto(`${edicao ? "✏️ **Edição de ficha**" : "📥 **Ficha nova**"} de <@${r.usuario}>${docUrl && r.nome ? ` ・ **${r.nome}**` : ""}` +
      (edicao ? `\n${mudou.length ? `**Mudou:** ${mudou.map((p) => ROTULO_DA_PARTE[p].nome).join(", ")}` : "-# Nada mudou."}` : "")),
    avisos.length > 0 && texto(lista(avisos, "fita")),
    divisoria(),
    ...blocos,
    ...blocoAntes,
    ...fim,
  ], { anexos: a.lista });
}

/** Resposta da staff dentro do tópico do jogador. */
export async function avisoDeDecisao(r: Rascunho, d: DecisaoDaStaff): Promise<Payload> {
  const a = anexos();
  const edicao = r.tipo === "edicao";
  const foto = await retrato(a, r);
  if (d.tipo === "aprovada") {
    return cartao("sucesso", [
      tituloComIcone(foto, "🎉", edicao ? "Edição aprovada!" : `Bem-vindo(a), ${r.nome ?? "morador"}!`, null, "coracao",
        edicao ? "As mudanças já valem na sua ficha." : `As portas da sua cidade estão abertas ${kaomoji("animado", r.usuario)}`),
      divisoria(),
      texto("-# Este tópico vai ser arquivado. Para ver a ficha, use **Minha ficha** no painel."),
    ], { banner: edicao ? null : "ficha_aprovada", anexos: a.lista });
  }
  if (d.tipo === "recusada") {
    return cartao("erro", [
      tituloComIcone(foto, "❌", edicao ? "Edição recusada" : "Ficha recusada", null, null),
      divisoria(),
      texto(`**Motivo:**\n${citar(d.motivo)}`),
      divisoria(),
      texto(edicao ? "-# Sua ficha continua como estava." : "-# Você pode criar outra pelo painel. Raça e potencial continuam os mesmos."),
    ], { anexos: a.lista });
  }
  return cartao("aviso", [
    tituloComIcone(foto, "✏️", "A equipe pediu ajustes", null, null),
    divisoria(),
    texto(`**Partes:** ${d.partes.map((p) => `${ROTULO_DA_PARTE[p].emoji} ${ROTULO_DA_PARTE[p].nome}`).join(", ")}\n**O que mudar:**\n${citar(d.motivo)}`),
    divisoria(),
    texto("-# Refaça só essas partes na tela abaixo e envie de novo."),
  ], { anexos: a.lista });
}

// ---------------- Aparências em uso ----------------

/**
 * Cartão de UM personagem em uso no 🎭・aparências-em-uso (molde do One Piece Project, pedido do
 * dono): o personagem e a obra no título, quem usa embaixo e o RETRATO à direita. Um cartão por
 * personagem: entra quando a ficha é aprovada, muda junto com ela e some quando fica livre.
 */
export async function cartaoDeAparencia(
  uso: { usuario: string; personagem: string; obra: string; desde: string },
  ficha: Pick<Ficha, "nome" | "aparencia"> | null,
  diasParaLiberar: number,
): Promise<Payload> {
  const a = anexos();
  const retrato = a.incluir(anexoDaImagem(ficha?.aparencia, "retrato")) ?? (await a.icone("🎭"));
  const desde = Math.floor(Date.parse(uso.desde) / 1000);
  return cartao("personagens", [
    tituloComIcone(retrato, "🎭", uso.personagem, uso.obra || "Outra obra", "estrela",
      `**Quem usa:** <@${uso.usuario}>${ficha?.nome ? ` ・ ${ficha.nome}` : ""}`),
    divisoria(),
    texto(`-# Em uso desde ${Number.isFinite(desde) ? `<t:${desde}:D>` : "a aprovação"} ・ fica livre depois de ${diasParaLiberar} dias sem mensagem do dono no servidor`),
  ], { anexos: a.lista });
}

/** DM de inatividade. */
export async function dmDeInatividade(tipo: "aviso" | "liberada" | "devolvida" | "perdida", personagem: string, dias: number): Promise<Payload> {
  const frases = {
    aviso: `Faz **${dias} dias** que você não fala no servidor. Daqui a 2 dias, a aparência de **${personagem}** fica livre para outra pessoa. Uma mensagem qualquer no servidor já resolve.`,
    liberada: `Depois de **${dias} dias** sem falar no servidor, a aparência de **${personagem}** foi liberada. Se você voltar e ninguém tiver pegado, ela volta para você sozinha.`,
    devolvida: `Que bom te ver de volta! A aparência de **${personagem}** voltou para você.`,
    perdida: `Que bom te ver de volta! A aparência de **${personagem}** foi pega por outra pessoa enquanto você estava fora. Use **Editar ficha** no painel para escolher outra.`,
  };
  const a = anexos();
  const tipoAviso = tipo === "devolvida" ? "sucesso" : tipo === "aviso" ? "aviso" : "info";
  return cartao("personagens", [
    tituloComIcone(await a.icone("🎭"), "🎭", "Sua aparência", personagem, null),
    divisoria(),
    aviso(tipoAviso, frases[tipo]),
  ], { anexos: a.lista });
}
