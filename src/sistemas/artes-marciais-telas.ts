// 🥋 Telas das artes marciais e do ensino entre jogadores (abertas da ficha do `/combate`). Efêmeras, trocando no lugar; o convite
// da aula é a única mensagem pública (no canal onde o professor está, que é onde a aula acontece por RP).
//
// IDs: art:v[:<pag>] (estilos e técnicas) ・ art:d:<pag>:<dojô> (aula no dojô) ・ art:e:<pag> (trocar estilo) ・ art:en (ensinar) ・
// art:al (o aluno) ・ art:o (o que ensinar) ・ art:p (preço → artform:p) ・ aul:a|r:<aula> (aceitar, recusar/cancelar).

import { ActionRowBuilder, AttachmentBuilder, ButtonStyle, MessageFlags, ModalBuilder, UserSelectMenuBuilder, type Interaction, type Message } from "discord.js";
import { colecao } from "../data/banco.ts";
import { DOJOS, ESTILOS, NIVEL_DA_TECNICA_PROPRIA, TREINO_DO_DOJO, PARTE_DO_PROFESSOR, GRAUS_DA_TECNICA, TECNICAS, TROCAS_DA_AULA, TROCA_DE_ESTILO, precoNoDojo, type Estilo } from "../data/artes-marciais.ts";
import { DEGRAUS, ESCOLAS, type Escola } from "../data/magia.ts";
import { COR, aviso, botao, cartao, edicao, imagem, linha, menu, texto, type Payload } from "../ui/container.ts";
import { desenharCartas } from "../ui/cartas-imagem.ts";
import { desenharAula, type EstadoDaAula } from "../ui/aula-imagem.ts";
import { aulaNoDojo, comecarTreino, definirPropria, marcialDe, sabe, tecnicasDe, trocarEstilo, type Pagamento } from "./artes-marciais.ts";
import { iniciarPartida } from "./minigames/motor.ts";
import { telaDoMinigame } from "./minigames/tela.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { nivelDoPersonagem } from "./estudos.ts";
import {
  AULAS, aceitarAula, conferirAula, type Aula, desistirDoConvite, faixaDoPreco, oQueEnsina, oferecerAula, precoBase, rpNaAula, type TipoDeAula,
} from "./aulas.ts";
import { FICHAS, caminhoDaImagem } from "./ficha/dados.ts";
import { campoDeTexto } from "./registro.ts";
import { localDe } from "./viagem.ts";

const m$ = (v: number) => `M¥ ${v.toLocaleString("pt-BR")}`;
const voltar = () => botao({ id: "mag:c", rotulo: "Ficha de luta", emoji: "↩️" });
const ENSINO = colecao<{ aluno?: string; tipo?: TipoDeAula; alvo?: string }>("ensino-rascunho");

// ---------------- 🥋 Estilos e técnicas ----------------

const COR_DO_GRAU = ["#8FA3D9", "#5DB97C", "#E2A93B"] as const;

export async function telaArtes(u: string, cor: number, pag: Pagamento = "banco", recado: string | null = null): Promise<Payload> {
  const m = marcialDe(u);
  const lista = tecnicasDe(u);
  const aqui = localDe(u).viagem ? null : DOJOS.find((d) => d.cidade === localDe(u).cidade);
  const novas = aqui ? Object.entries(TECNICAS).filter(([id]) => !sabe(u, id)) : [];
  const png = await desenharCartas(cor, {
    emoji: m.principal ? ESTILOS[m.principal].emoji : "rp:estilo_karate", titulo: `Artes marciais de ${FICHAS.pegar(u)?.nome ?? "você"}`,
    sub: m.principal ? `Estilo principal: ${ESTILOS[m.principal].nome} ・ ${ESTILOS[m.principal].bonus}` : "sem estilo principal: a 1ª técnica de estilo escolhe (ou escolha no menu)",
    chips: [{ emoji: "rp:tec_soco", texto: `${lista.length} técnica${lista.length === 1 ? "" : "s"}` }, { emoji: "🏅", texto: `${lista.filter((x) => x.grau >= 2).length} dominada${lista.filter((x) => x.grau >= 2).length === 1 ? "" : "s"}` }],
    colunas: lista.length > 9 ? 4 : 3,
    cartas: lista.map((x) => {
      const t = TECNICAS[x.id]!, prox = GRAUS_DA_TECNICA[x.grau + 1];
      const propria = m.propria?.molde === x.id;
      return {
        emoji: t.emoji, titulo: propria ? m.propria!.nome : t.nome, sub: propria ? `técnica própria (molde: ${t.nome})` : t.estilo ? ESTILOS[t.estilo].nome : "todo mundo",
        faixa: { texto: GRAUS_DA_TECNICA[x.grau]!.nome, cor: COR_DO_GRAU[x.grau as 0 | 1 | 2] },
        destaque: !!t.estilo && t.estilo === m.principal,
        linhas: [t.efeito],
        pilulas: [`rp:luta_pa ${t.pa} PA`, ...(t.base ? [`rp:luta_socar base ${t.base}`] : [])],
        barra: prox ? { rotulo: `Para ${prox.nome}`, valor: `${x.usos}/${prox.usos} usos`, fracao: x.usos / prox.usos, cor: COR_DO_GRAU[(x.grau + 1) as 1 | 2] } : { rotulo: "Dominada: pode ensinar", valor: `${x.usos} usos`, fracao: 1, cor: COR_DO_GRAU[2] },
      };
    }),
    rodape: ["📈 Usos em lutas que valem (até 10 por dia) ・ Treinada +1 no acerto ・ Dominada +2 e CD maior, e você ensina"],
  });
  return cartao(COR.combate, [
    imagem("attachment://artes.webp", "Artes marciais"),
    texto([
      recado,
      aqui ? `🏋️ Você está perto do **${aqui.nome}**: aula de técnica pelo menu (até 2 por dia).` : `-# 🏋️ Dojôs: ${DOJOS.map((d) => `${d.nome} (${d.cidade})`).join(", ")}. As técnicas se aprendem lá ou com um jogador (🧑‍🏫 Ensinar).`,
      m.propria?.descricao ? `✨ **${m.propria.nome}**: ${m.propria.descricao}` : null,
      `-# Pagando com: **${pag === "banco" ? "🏦 conta" : "👛 carteira"}**`,
    ].filter(Boolean).join("\n")),
    ...(aqui && novas.length ? [menu(`art:d:${pag}:${aqui.id}`, "🏋️ Aprender no dojô", novas.slice(0, 25).map(([id, t]) => ({
      valor: id, rotulo: `${t.nome}: ${m$(precoNoDojo(aqui, t))}`, emoji: t.emoji, descricao: `${t.estilo ? ESTILOS[t.estilo].nome : "todos"} ・ ${t.pa} PA ・ ${t.efeito}`.slice(0, 100),
    })))] : []),
    ...(aqui && lista.length ? [menu(`art:tr:${aqui.id}`, `🏋️ Treinar no dojô (minigame, 1× por dia: até +${TREINO_DO_DOJO.excelente} usos)`, lista.slice(0, 25).map((x) => ({
      valor: x.id, rotulo: TECNICAS[x.id]!.nome, emoji: TECNICAS[x.id]!.emoji, descricao: `${GRAUS_DA_TECNICA[x.grau]!.nome} ・ ${x.usos} usos`,
    })))] : []),
    ...(nivelDoPersonagem(u) >= NIVEL_DA_TECNICA_PROPRIA && lista.length ? [menu("art:pm", m.propria ? "✨ Refazer a técnica própria (escolha o molde)" : "✨ Criar a técnica própria (escolha o molde)", lista.slice(0, 25).map((x) => ({
      valor: x.id, rotulo: TECNICAS[x.id]!.nome, emoji: TECNICAS[x.id]!.emoji, descricao: TECNICAS[x.id]!.efeito.slice(0, 100),
    })))] : []),
    menu(`art:e:${pag}`, m.principal ? `Trocar o estilo principal (${m$(TROCA_DE_ESTILO)})` : "Escolher o estilo principal", (Object.keys(ESTILOS) as Estilo[]).map((e) => ({
      valor: e, rotulo: ESTILOS[e].nome, emoji: ESTILOS[e].emoji, descricao: ESTILOS[e].bonus.slice(0, 100), padrao: m.principal === e,
    }))),
    linha(
      botao({ id: `art:v:${pag === "banco" ? "carteira" : "banco"}`, rotulo: pag === "banco" ? "Pagar da carteira" : "Pagar da conta", emoji: pag === "banco" ? "👛" : "🏦" }),
      botao({ id: "art:en", rotulo: "Ensinar", emoji: "🧑‍🏫" }),
      voltar(),
    ),
  ], { anexos: [new AttachmentBuilder(png, { name: "artes.webp" })], efemera: true, modulo: "combate" });
}

// ---------------- 🧑‍🏫 Ensinar ----------------

const nomeDoAlvo = (tipo: TipoDeAula, alvo: string) => (tipo === "magia" ? `${ESCOLAS[alvo as Escola].emoji} ${ESCOLAS[alvo as Escola].nome}` : `${TECNICAS[alvo]!.emoji} ${TECNICAS[alvo]!.nome}`);

function telaEnsinar(u: string, recado: string | null = null): Payload {
  const pode = oQueEnsina(u);
  const r = ENSINO.pegar(u) ?? {};
  const opcoes = [
    ...pode.magia.map((x) => ({ valor: `magia:${x.escola}`, rotulo: `${ESCOLAS[x.escola].nome} (até ${DEGRAUS[x.ate].nome})`, emoji: ESCOLAS[x.escola].emoji, padrao: r.tipo === "magia" && r.alvo === x.escola })),
    ...pode.tecnicas.map((id) => ({ valor: `tecnica:${id}`, rotulo: TECNICAS[id]!.nome, emoji: TECNICAS[id]!.emoji, padrao: r.tipo === "tecnica" && r.alvo === id })),
  ];
  const conf = r.aluno && r.tipo && r.alvo ? conferirAula(u, r.aluno, r.tipo, r.alvo) : null;
  const faixa = conf?.ok ? faixaDoPreco(precoBase(r.tipo!, r.alvo!, conf.degrau, u)) : null;
  return cartao(COR.combate, [
    texto([
      recado, "## 🧑‍🏫 Ensinar",
      opcoes.length ? "Você ensina o degrau de magia que tem **completo** e as técnicas **Dominadas**." : "-# Ainda não há o que ensinar: complete um degrau de magia (prática cheia) ou domine uma técnica (50 usos).",
      `-# O aluno paga pela conta ao aceitar; vocês trocam RP **neste canal**, ${TROCAS_DA_AULA} vezes cada um respondendo ao outro (até 10 min). Fechou: 90% para você e o aluno aprende; sem fechar em 2 h, o dinheiro volta. Magia sem dom pode falhar.`,
      r.aluno ? `**Aluno:** <@${r.aluno}>` : null,
      r.tipo && r.alvo ? `**Aula:** ${nomeDoAlvo(r.tipo, r.alvo)}` : null,
      conf && !conf.ok ? `⚠️ ${conf.erro}` : null,
      conf?.ok && faixa ? `✅ ${conf.nome} ・ preço entre **${m$(faixa[0])}** e **${m$(faixa[1])}**.` : null,
    ].filter(Boolean).join("\n")),
    ...(opcoes.length ? [
      new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(new UserSelectMenuBuilder().setCustomId("art:al").setPlaceholder(r.aluno ? "Trocar o aluno" : "Quem vai aprender?").setMinValues(1).setMaxValues(1)),
      menu("art:o", "O que ensinar", opcoes.slice(0, 25)),
    ] : []),
    linha(
      botao({ id: "art:p", rotulo: "Preço e convite", emoji: "💰", estilo: ButtonStyle.Success, desativado: !conf?.ok }),
      botao({ id: "art:v", rotulo: "Artes marciais", emoji: "rp:estilo_karate" }),
      voltar(),
    ),
  ], { efemera: true, modulo: "combate" });
}

/**
 * 🧑‍🏫 O cartão público da aula em imagem (aula-imagem.ts), em qualquer estado: convite (com os botões), começou, concluída, falhou,
 * devolvida, recusada, cancelada ou expirou. O texto só marca as pessoas e diz o que fazer; o resto está na imagem.
 */
export async function cartaoDaAula(id: string, a: Aula, estado: EstadoDaAula, frase: string): Promise<Payload> {
  const p = (u: string) => {
    const f = FICHAS.pegar(u);
    return { nome: f?.nome ?? "?", foto: f ? caminhoDaImagem(f.aparencia) : null };
  };
  const magia = a.tipo === "magia";
  const alvo = magia ? ESCOLAS[a.alvo as Escola] : TECNICAS[a.alvo]!;
  const nome = magia ? `${alvo.nome}${a.degrau !== undefined ? ` ・ ${DEGRAUS[a.degrau]!.nome}` : ""}` : `${alvo.nome}${a.alvo2 ? ` + ${TECNICAS[a.alvo2]?.nome ?? ""}` : ""}`;
  const png = await desenharAula(COR.combate, {
    professor: p(a.professor), aluno: p(a.aluno), aula: { emoji: alvo.emoji, nome, tipo: magia ? "Aula de magia" : "Aula de técnica" },
    preco: m$(a.preco), estado, frase,
    ...(estado === "comecou" ? { trocas: { feitas: a.trocas, total: TROCAS_DA_AULA } } : {}),
  });
  const instrucao: Partial<Record<EstadoDaAula, string>> = {
    convite: `<@${a.aluno}>, <@${a.professor}> oferece uma aula por **${m$(a.preco)}**.\n-# Aceitar paga pela conta (fica guardado até a aula fechar). A aula é RP aqui: ${TROCAS_DA_AULA} trocas, um respondendo ao outro em até 10 min. Sem fechar em 2 h, o dinheiro volta.`,
    comecou: `<@${a.professor}> e <@${a.aluno}>: troquem RP aqui, ${TROCAS_DA_AULA} vezes cada um respondendo ao outro (até 10 min entre as respostas).`,
  };
  return cartao(COR.combate, [
    imagem("attachment://aula.webp", "A aula"),
    ...(instrucao[estado] ? [texto(instrucao[estado]!)] : []),
    ...(estado === "convite" ? [linha(
      botao({ id: `aul:a:${id}`, rotulo: "Aceitar e pagar", emoji: "✅", estilo: ButtonStyle.Success }),
      botao({ id: `aul:r:${id}`, rotulo: "Recusar / cancelar", emoji: "✖️" }),
    )] : []),
  ], { anexos: [new AttachmentBuilder(png, { name: "aula.webp" })], modulo: "combate" });
}

// ---------------- Cliques ----------------

export async function tratarArtes(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("art:") && !id.startsWith("artform:") && !id.startsWith("aul:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu() || i.isUserSelectMenu() || i.isModalSubmit())) return true;
  const u = i.user.id;
  const nega = (frase: string) => i.reply(cartao("aviso", [aviso("bloqueio", frase)], { efemera: true }));
  if (!FICHAS.pegar(u)) return void (await nega("Você ainda não tem personagem aprovado.")), true;
  const [, acao, a1, a2] = id.split(":");
  // O desenho leva um tempo: responde antes e troca no lugar.
  const trocar = async (tela: (cor: number) => Payload | Promise<Payload>) => {
    if (i.isModalSubmit() && !i.isFromMessage()) await i.deferReply({ flags: MessageFlags.Ephemeral });
    else await i.deferUpdate();
    await i.editReply(edicao(await tela(await corDoUsuario(i.guild, u))));
  };

  // ---- O convite público ----
  if (id.startsWith("aul:")) {
    if (!i.isButton()) return true;
    const a = AULAS.pegar(a1 ?? "");
    if (acao === "a") {
      const r = aceitarAula(a1 ?? "", u);
      if (!r.ok) return void (await nega(r.erro)), true;
      await i.deferUpdate();
      await i.editReply(edicao(await cartaoDaAula(a1 ?? "", r.aula, "comecou", "A aula começou: troquem RP aqui, um respondendo ao outro.")));
      return true;
    }
    const r = desistirDoConvite(a1 ?? "", u);
    if (!r.ok) return void (await nega(r.erro)), true;
    const recusou = u === r.aula.aluno;
    const quem = FICHAS.pegar(u)?.nome.split(" ")[0] ?? "Alguém";
    await i.deferUpdate();
    await i.editReply(edicao(await cartaoDaAula(a1 ?? "", r.aula, recusou ? "recusada" : "cancelada", recusou ? `${quem} recusou a aula.` : `${quem} cancelou a aula.`)));
    return true;
  }

  // ✨ Técnica própria: o formulário do nome e da descrição.
  if (id.startsWith("artform:pr:") && i.isModalSubmit()) {
    const r = definirPropria(u, a1 ?? "", i.fields.getTextInputValue("nome"), i.fields.getTextInputValue("descricao"));
    await trocar((cor) => telaArtes(u, cor, "banco", r.ok ? "✨ Técnica própria salva: ela aparece com o seu nome nas lutas." : `🚫 ${r.erro}`));
    return true;
  }

  const rascunho = ENSINO.pegar(u) ?? {};
  if (id === "artform:p" && i.isModalSubmit()) {
    const preco = Number(i.fields.getTextInputValue("preco").replace(/\D/g, ""));
    if (!rascunho.aluno || !rascunho.tipo || !rascunho.alvo || !i.channel?.isSendable()) { await trocar(() => telaEnsinar(u, "🚫 Escolha o aluno e a aula de novo.")); return true; }
    const r = oferecerAula(u, rascunho.aluno, rascunho.tipo, rascunho.alvo, preco, i.channelId!);
    if (!r.ok) { await trocar(() => telaEnsinar(u, `🚫 ${r.erro}`)); return true; }
    const msg = await i.channel.send({ ...(await cartaoDaAula(r.id, r.aula, "convite", `Esperando o sim de ${FICHAS.pegar(rascunho.aluno)?.nome.split(" ")[0] ?? "quem aprende"} ・ o convite expira em 10 min.`)), allowedMentions: { users: [rascunho.aluno] } }).catch(() => null);
    if (!msg) { desistirDoConvite(r.id, u); await trocar(() => telaEnsinar(u, "🚫 Não consegui postar o convite neste canal.")); return true; }
    AULAS.gravar(r.id, { ...r.aula, mensagem: msg.id });
    ENSINO.apagar(u);
    await trocar(() => telaEnsinar(u, `📨 Convite enviado a <@${rascunho.aluno}> (expira em 10 min).`));
    return true;
  }
  switch (acao) {
    case "v": await trocar((cor) => telaArtes(u, cor, (a1 as Pagamento) || "banco")); return true;
    case "d": {
      if (!i.isStringSelectMenu()) return true;
      const r = aulaNoDojo(u, a2 ?? "", i.values[0]!, a1 as Pagamento);
      await trocar((cor) => telaArtes(u, cor, a1 as Pagamento, r.ok ? `🎉 Você aprendeu **${TECNICAS[i.values[0]!]!.nome}** (${m$(r.preco)}).` : `🚫 ${r.erro}`));
      return true;
    }
    case "e": {
      if (!i.isStringSelectMenu()) return true;
      const r = trocarEstilo(u, i.values[0] as Estilo, a1 as Pagamento);
      await trocar((cor) => telaArtes(u, cor, a1 as Pagamento, r.ok ? `🥋 Estilo principal: **${ESTILOS[i.values[0] as Estilo].nome}**.` : `🚫 ${r.erro}`));
      return true;
    }
    case "en": await trocar(() => telaEnsinar(u)); return true;
    case "tr": {
      if (!i.isStringSelectMenu()) return true;
      const r = comecarTreino(u, a1 ?? "", i.values[0]!);
      if (!r.ok) { await trocar((cor) => telaArtes(u, cor, "banco", `🚫 ${r.erro}`)); return true; }
      const p = iniciarPartida(u, r.empresa, "treino");
      if (!p) { await trocar((cor) => telaArtes(u, cor, "banco", "🚫 O treino não abriu agora.")); return true; }
      await i.deferUpdate();
      await i.editReply(edicao(await telaDoMinigame(p, await corDoUsuario(i.guild, u))));
      return true;
    }
    case "pm": {
      if (!i.isStringSelectMenu()) return true;
      const molde = i.values[0]!;
      const atual = marcialDe(u).propria;
      await i.showModal(new ModalBuilder().setCustomId(`artform:pr:${molde}`).setTitle(`Técnica própria (${TECNICAS[molde]?.nome ?? "molde"})`.slice(0, 45))
        .addLabelComponents(
          campoDeTexto("nome", "Nome da técnica", { valor: atual?.nome, max: 40 }),
          campoDeTexto("descricao", "Como ela é (até 200)", { valor: atual?.descricao, max: 200, min: 3, longo: true }),
        ));
      return true;
    }
    case "al": {
      if (!i.isUserSelectMenu()) return true;
      ENSINO.gravar(u, { ...rascunho, aluno: i.values[0] });
      await trocar(() => telaEnsinar(u));
      return true;
    }
    case "o": {
      if (!i.isStringSelectMenu()) return true;
      const [tipo, alvo] = i.values[0]!.split(":") as [TipoDeAula, string];
      ENSINO.gravar(u, { ...rascunho, tipo, alvo });
      await trocar(() => telaEnsinar(u));
      return true;
    }
    case "p": {
      if (!i.isButton() || !rascunho.aluno || !rascunho.tipo || !rascunho.alvo) return true;
      const c = conferirAula(u, rascunho.aluno, rascunho.tipo, rascunho.alvo);
      if (!c.ok) { await trocar(() => telaEnsinar(u, `🚫 ${c.erro}`)); return true; }
      const [min, max] = faixaDoPreco(precoBase(rascunho.tipo, rascunho.alvo, c.degrau, u));
      await i.showModal(new ModalBuilder().setCustomId("artform:p").setTitle("Preço da aula")
        .addLabelComponents(campoDeTexto("preco", `Preço em M¥ (de ${min} a ${max})`, { valor: String(precoBase(rascunho.tipo, rascunho.alvo, c.degrau, u)), max: 7 })));
      return true;
    }
  }
  return true;
}

/** Depois de cada RP que contou: a troca das aulas daquele canal; a que fechou ganha o cartão no canal (e a começada mostra a troca). */
export async function aulasNoRP(m: Message): Promise<void> {
  const antes = new Map(AULAS.todos().map(([id, a]) => [id, a.trocas]));
  const fins = rpNaAula(m.author.id, m.channelId);
  for (const f of fins) {
    const a = f.aula;
    const aluno = FICHAS.pegar(a.aluno)?.nome.split(" ")[0] ?? "Quem aprendeu";
    const prof = FICHAS.pegar(a.professor)?.nome.split(" ")[0] ?? "quem ensinou";
    const falhou = a.tipo === "magia" && f.falhou;
    const frase = falhou
      ? `A magia não pegou desta vez (sem dom, falha às vezes): ${aluno} tenta de novo em 3 dias.`
      : `${aluno} aprendeu ${f.nome}! ${prof} recebeu ${m$(Math.floor(a.preco * PARTE_DO_PROFESSOR))}.`;
    const tela = await cartaoDaAula("", a, falhou ? "falhou" : "concluida", frase);
    if (a.mensagem) {
      const msg = await m.channel.messages.fetch(a.mensagem).catch(() => null);
      await msg?.edit(edicao(tela)).catch(() => {});
    } else if (m.channel.isSendable()) await m.channel.send(tela).catch(() => {});
  }
  // A aula que segue: o cartão mostra as trocas feitas até agora.
  for (const [id, a] of AULAS.todos()) {
    if (!a.aceita || a.canal !== m.channelId || !a.mensagem || (a.professor !== m.author.id && a.aluno !== m.author.id)) continue;
    if (fins.some((f) => f.aula.mensagem === a.mensagem) || antes.get(id) === a.trocas) continue;
    const msg = await m.channel.messages.fetch(a.mensagem).catch(() => null);
    await msg?.edit(edicao(await cartaoDaAula(id, a, "comecou", "A aula está acontecendo: sigam trocando RP aqui."))).catch(() => {});
  }
}
