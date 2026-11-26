// 👫 COZINHAR JUNTO (pedido do dono, 26/11/2026): o "Cozinhar com capricho" a quatro mãos, no molde da mesa de troca e
// do convite de carona (mensagem PÚBLICA no canal, botão que só a pessoa certa usa).
//   - Na página da receita, 👫 Cozinhar junto → menu de quem pode (usa a cozinha daqui, está na cidade, não está em outro
//     jogo; casa.ts `parceirosPossiveis`) → o convite sai no CANAL DA CASA (o post da Cozinha na mansão), com menção.
//   - Quem foi chamado aperta 🍳 Entrar: a mesa de preparo vira essa mensagem, e os dois jogam nela. Quem chamou faz as
//     etapas 1 e 3; quem ajuda faz a 2. Quem não é da vez recebe "É a vez de…" (só para ele).
//   - Vale o melhor tempo e a melhor margem dos dois; juntos sai +1 porção, dividida (casa.ts `divisaoJunto`), e os dois
//     ganham prática. Quem chamou paga os Ingredientes. Convite vale 10 min.
// A partida e a panela ficam no nome de quem chamou (o motor dos minigames é por pessoa); os botões do jogo (mg:…) viram
// cozj:mg:<quem chamou>:… para não cair no clique do trabalho.
//
// IDs: cozj:convidar:<dono>:<tipo>:<receita> (botão da receita) | cozj:quem:<dono>:<tipo>:<receita> (menu, valor = pessoa)
//      cozj:entrar:<quem chamou> | cozj:recusar:<quem chamou> | cozj:mg:<quem chamou>:<b>:<valor> (o jogo)

import { AttachmentBuilder, ButtonStyle, ContainerBuilder, type Interaction, type MessageComponentInteraction } from "discord.js";
import { colecao } from "../data/banco.ts";
import { itemPorId } from "../data/itens.ts";
import { ehTipo, type TipoDeMoradia } from "../data/moradias.ts";
import { aviso, botao, cartao, edicao, imagem, linha, menu, texto, type Payload } from "../ui/container.ts";
import { desenharPrato } from "../ui/cozinha-imagem.ts";
import { COZINHANDO, comecarComCapricho, parceirosPossiveis, servirPrato, type PratoServido } from "./casa.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { FICHAS } from "./ficha/dados.ts";
import { PARTIDAS, RESULTADOS, responder, type Andamento, type Nivel, type Partida, type Resposta } from "./minigames/motor.ts";
import { telaDoMinigame } from "./minigames/tela.ts";
import { moradiaDe, nomeDaMoradia } from "./moradia.ts";

/** Coleção "cozinha-convites": o convite em aberto de cada um (quem chamou → quem, onde, qual receita). */
export const CONVITES_DA_COZINHA = colecao<{ parceiro: string; dono: string; tipo: TipoDeMoradia; item: string; em: number }>("cozinha-convites");
export const VALIDADE_DO_CONVITE_MS = 10 * 60_000;

const nome = (u: string) => FICHAS.pegar(u)?.nome ?? "alguém";
/** De quem é a vez: quem chamou faz as etapas 1 e 3; quem ajuda, a 2. */
export const vezDe = (rodada: number, quemChamou: string, parceiro: string) => (rodada === 1 ? parceiro : quemChamou);

/** Troca os ids do jogo (mg:…) pelos do cozinhar junto, que dizem de quem é a mesa. */
export function trocarIds(p: Payload, quemChamou: string): Payload {
  const troca = (o: unknown): unknown => {
    if (Array.isArray(o)) return o.map(troca);
    if (!o || typeof o !== "object") return o;
    return Object.fromEntries(Object.entries(o).map(([k, v]) =>
      [k, k === "custom_id" && typeof v === "string" && v.startsWith("mg:") ? `cozj:mg:${quemChamou}:${v.slice(3)}` : troca(v)]));
  };
  return { ...p, components: p.components.map((c) => new ContainerBuilder(troca(c.toJSON()) as ConstructorParameters<typeof ContainerBuilder>[0])) };
}

/** A mesa de preparo dos dois (pública), com de quem é a vez no título. */
export async function telaDaMesaJunta(p: Partida, quemChamou: string, parceiro: string, cor: number, recado?: { tipo: "sucesso" | "erro" | "aviso"; frase: string }): Promise<Payload> {
  const vez = vezDe(p.rodada, quemChamou, parceiro);
  const t = await telaDoMinigame(p, cor, recado, `👫 ${nome(quemChamou)} e ${nome(parceiro)} ・ etapa ${p.rodada + 1}/3 ・ vez de **${nome(vez)}**`);
  return trocarIds(t, quemChamou);
}

/** O prato dos dois, no fim (público). */
export async function telaDoPratoJunto(cor: number, s: PratoServido | null, nivel: Nivel, acertos: number, quemChamou: string): Promise<Payload> {
  const res = RESULTADOS[nivel];
  if (!s || !s.junto) return cartao("aviso", [aviso("info", `${res.emoji} ${res.nome}, mas a panela já tinha saído do fogo.`)], { modulo: "celular" });
  const prato = itemPorId(s.item);
  const divisao = `${s.porcoes} para ${nome(quemChamou).split(" ")[0]} ・ ${s.junto.porcoes} para ${nome(s.junto.quem).split(" ")[0]}`;
  const img = await desenharPrato({ nome: prato?.nome ?? s.item, emoji: prato?.emoji ?? "🍳" }, {
    porcoes: s.porcoes + s.junto.porcoes, nota: nivel, acertos, queimou: s.queimou, divisao,
    cozinheiro: s.pratica.subiu ? { nome: s.pratica.nivel.nome, subiu: true } : s.junto.pratica.subiu ? { nome: s.junto.pratica.nivel.nome, subiu: true } : undefined,
  });
  const arq = img.gif ? "prato.gif" : "prato.png";
  const pratica = s.pratica.ganhou ? `-# 👩‍🍳 +${s.pratica.ganhou} de prática para cada um ・ ${nome(quemChamou)}: ${s.pratica.nivel.nome} ・ ${nome(s.junto.quem)}: ${s.junto.pratica.nivel.nome}` : null;
  return cartao(cor, [
    texto(`## 👫 ${prato?.emoji ?? "🍳"} ${prato?.nome ?? s.item} a quatro mãos`),
    imagem(`attachment://${arq}`, s.queimou ? "O prato queimou" : "Prato pronto"),
    aviso(s.queimou || nivel === "mal" ? "aviso" : "sucesso", `${res.emoji} **${res.nome}** (${acertos}/3). ${s.frase}`),
    pratica ? texto(pratica) : null,
  ], { anexos: [new AttachmentBuilder(img.imagem, { name: arq })], modulo: "celular" });
}

/** O cartão do convite, no canal da casa. */
function cartaoDoConvite(quemChamou: string, parceiro: string, dono: string, tipo: TipoDeMoradia, item: string, cor: number, ate: number): Payload {
  const prato = itemPorId(item);
  const m = moradiaDe(dono, tipo);
  const p = cartao(cor, [
    texto(`## 👫 Cozinhar junto\n<@${parceiro}>, **${nome(quemChamou)}** te chamou para cozinhar **${prato?.emoji ?? "🍳"} ${prato?.nome ?? item}**${m ? ` na cozinha de ${nomeDaMoradia(m)}` : ""}!`),
    texto([
      `🧑‍🍳 **${nome(quemChamou)}** faz as etapas 1 e 3 ・ 🧑‍🍳 **${nome(parceiro)}** faz a etapa 2.`,
      "⏱️ Vale o melhor tempo dos dois ・ 🍽️ juntos sai **+1 porção**, dividida entre os dois ・ 👩‍🍳 os dois ganham prática.",
      `-# O convite vale até <t:${Math.floor(ate / 1000)}:t>. Os Ingredientes são de quem chamou.`,
    ].join("\n")),
    linha(
      botao({ id: `cozj:entrar:${quemChamou}`, rotulo: "Entrar na cozinha", emoji: "🍳", estilo: ButtonStyle.Success }),
      botao({ id: `cozj:recusar:${quemChamou}`, rotulo: "Agora não", emoji: "✖️", estilo: ButtonStyle.Secondary }),
    ),
  ], { modulo: "celular" });
  return { ...p, allowedMentions: { users: [parceiro] } };
}

/** A tela de escolher com quem (efêmera, a partir da receita). */
export function telaEscolherParceiro(u: string, cor: number, dono: string, tipo: TipoDeMoradia, item: string): Payload {
  const lista = parceirosPossiveis(u, dono, tipo);
  const prato = itemPorId(item);
  const id = `${dono}:${tipo}`;
  return cartao(cor, [
    texto(`## 👫 Cozinhar junto\n-# ${prato?.emoji ?? "🍳"} ${prato?.nome ?? item}: você faz as etapas 1 e 3, quem você chamar faz a 2.`),
    lista.length
      ? menu(`cozj:quem:${id}:${item}`, "Com quem?", lista.slice(0, 25).map((x) => ({ valor: x, rotulo: nome(x), emoji: x === dono ? "👑" : "🫂" })))
      : aviso("info", "Ninguém pode cozinhar com você agora: precisa ser alguém que usa a cozinha daqui (dono, morador ou convidado liberado), estar na cidade e não estar em outro jogo."),
    texto("-# O convite sai no canal da casa, com menção. Vale 10 minutos."),
    linha(botao({ id: `comodo:coz-volta:${id}:${item}`, rotulo: "Voltar à receita", emoji: "↩️" })),
  ], { efemera: true, modulo: "celular" });
}

/** Onde o convite sai: o post da Cozinha (mansão) ou o canal/tópico da casa; sem nada, o canal do clique. */
const canalDaCasa = (dono: string, tipo: TipoDeMoradia, reserva: string | null) => {
  const m = moradiaDe(dono, tipo);
  return m?.posts?.["cozinha"] ?? m?.canal ?? reserva;
};

/** Trata cozj:*. Devolve true se era nosso. */
export async function tratarCozinhaJunto(i: Interaction): Promise<boolean> {
  const cid = "customId" in i ? i.customId : "";
  if (!cid.startsWith("cozj:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu())) return true;
  const u = i.user.id;
  const [, acao = "", a1 = "", a2 = "", a3 = ""] = cid.split(":");
  const soParaVoce = (frase: string, tipo: "erro" | "info" | "bloqueio" = "info") => i.reply(cartao("aviso", [aviso(tipo, frase)], { efemera: true }));

  // Escolher com quem (da receita, efêmero).
  if (acao === "convidar") {
    if (!ehTipo(a2)) return true;
    return void (await i.update(edicao(telaEscolherParceiro(u, await corDoUsuario(i.guild, u), a1, a2, a3)))), true;
  }
  if (acao === "quem" && i.isStringSelectMenu()) {
    if (!ehTipo(a2)) return true;
    const parceiro = i.values[0] ?? "";
    if (!parceirosPossiveis(u, a1, a2).includes(parceiro)) return void (await soParaVoce("Essa pessoa não pode cozinhar aqui agora.", "erro")), true;
    await i.deferUpdate();
    const cor = await corDoUsuario(i.guild, u);
    const agora = Date.now();
    const onde = canalDaCasa(a1, a2, i.channelId);
    const canal = onde && i.guild ? await i.guild.channels.fetch(onde).catch(() => null) : null;
    if (!canal || !canal.isTextBased()) return void (await i.editReply(edicao(cartao("aviso", [aviso("erro", "Não achei o canal da casa para mandar o convite.")], { efemera: true })))), true;
    CONVITES_DA_COZINHA.gravar(u, { parceiro, dono: a1, tipo: a2, item: a3, em: agora });
    await canal.send(cartaoDoConvite(u, parceiro, a1, a2, a3, cor, agora + VALIDADE_DO_CONVITE_MS));
    return void (await i.editReply(edicao(cartao(cor, [
      aviso("sucesso", `Convite enviado para **${nome(parceiro)}** em <#${canal.id}>. Quando entrar, a mesa de preparo abre lá, para os dois.`),
      linha(botao({ id: `comodo:c:${a1}:${a2}:cozinha`, rotulo: "Voltar à cozinha", emoji: "↩️" })),
    ], { efemera: true, modulo: "celular" })))), true;
  }

  // O convite, no canal.
  if (acao === "entrar" || acao === "recusar") {
    const quemChamou = a1;
    const conv = CONVITES_DA_COZINHA.pegar(quemChamou);
    if (!conv) return void (await soParaVoce("Esse convite já acabou.")), true;
    if (u !== conv.parceiro && !(acao === "recusar" && u === quemChamou)) return void (await soParaVoce(`Esse convite é para **${nome(conv.parceiro)}**.`, "bloqueio")), true;
    const cor = await corDoUsuario(i.guild, quemChamou);
    if (acao === "recusar" || Date.now() > conv.em + VALIDADE_DO_CONVITE_MS) {
      CONVITES_DA_COZINHA.apagar(quemChamou);
      const frase = acao === "recusar" ? (u === quemChamou ? `${nome(quemChamou)} desfez o convite.` : `${nome(u)} não pôde cozinhar agora.`) : "O convite expirou.";
      return void (await i.update(edicao(cartao(cor, [texto(`## 👫 Cozinhar junto`), aviso("info", frase)], { modulo: "celular" })))), true;
    }
    await i.deferUpdate();
    const r = comecarComCapricho(quemChamou, conv.dono, conv.tipo, conv.item, Date.now(), conv.parceiro);
    if (!r.ok) return void (await i.followUp(cartao("aviso", [aviso("erro", r.erro)], { efemera: true }))), true;
    CONVITES_DA_COZINHA.apagar(quemChamou);
    return void (await i.editReply(edicao(await telaDaMesaJunta(r.partida, quemChamou, conv.parceiro, cor)))), true;
  }

  // O jogo: cozj:mg:<quem chamou>:<b|s|...>:<valor>
  if (acao === "mg") {
    const quemChamou = a1;
    const c = COZINHANDO.pegar(quemChamou);
    const p = PARTIDAS.pegar(quemChamou);
    if (!c?.junto || !p || p.modo !== "cozinha") return void (await soParaVoce("Essa panela já saiu do fogo.")), true;
    if (u !== quemChamou && u !== c.junto) return void (await soParaVoce(`Essa cozinha é de **${nome(quemChamou)}** e **${nome(c.junto)}**. Só olhando! (˶ᵔ ᵕ ᵔ˶)`)), true;
    const vez = vezDe(p.rodada, quemChamou, c.junto);
    if (u !== vez) return void (await soParaVoce(`É a vez de **${nome(vez)}** (etapa ${p.rodada + 1}). Torça daí! ♡`)), true;
    const r: Resposta | null = a2 === "b" ? { tipo: "botao", valor: a3 } : null;
    if (!r) return true;
    await i.deferUpdate();
    const a = responder(quemChamou, r);
    // Fim: as porções se dividem já (antes de qualquer await), para a rotina das panelas esquecidas não servir junto.
    const servido = a.estado === "fim" ? servirPrato(quemChamou, a.nivel) : null;
    await seguirJunto(i, a, servido, quemChamou, c.junto);
    return true;
  }
  return true;
}

async function seguirJunto(i: MessageComponentInteraction, a: Andamento, servido: PratoServido | null, quemChamou: string, parceiro: string): Promise<void> {
  const cor = await corDoUsuario(i.guild, quemChamou);
  if (a.estado === "sem-partida") return void (await i.followUp(cartao("aviso", [aviso("info", "Essa panela já saiu do fogo.")], { efemera: true })));
  if (a.estado === "continua") {
    const tipo = a.acertou ? "sucesso" : a.recado?.includes("outra chance") ? "aviso" : "erro";
    return void (await i.editReply(edicao(await telaDaMesaJunta(a.partida, quemChamou, parceiro, cor, a.recado ? { tipo, frase: a.recado } : undefined))));
  }
  await i.editReply(edicao(await telaDoPratoJunto(cor, servido, a.nivel, a.acertos, quemChamou)));
}

