// Telas dos RELACIONAMENTOS (regras em relacionamentos.ts): 💞 Relações (as suas, pedidos e convites para responder,
// abrir uma relação) pelo /perfil, e 💞 Relação com uma pessoa (o /perfil dela): pedir o próximo passo, encontro, ship,
// torcida e terminar. Tudo efêmero; os avisos para o outro vão pelo MiChat.
//
// IDs: rel:ver | rel:par:<alvo> | rel:resp (menu a|r:<pedido>) | rel:enc (menu: aceitar encontro) | rel:abrir (menu)
//      rel:pedir:<alvo> | rel:fim:<alvo> | rel:fimok:<alvo> | rel:ranking | rel:local:<alvo> (menu do lugar)
//      rel:shipcom:<alvo> (menu de usuário) | rel:nome:<alvo> (formulário relform:nome:<alvo>)

import {
  ActionRowBuilder, ButtonStyle, LabelBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, UserSelectMenuBuilder,
  type Interaction, type MessageComponentInteraction,
} from "discord.js";
import { CIDADES } from "../data/cidades.ts";
import { lerEstado } from "../data/estado.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, menu, secao, texto, type Payload, type TipoAviso } from "../ui/container.ts";
import { lista } from "../ui/enfeites.ts";
import { afinidadeEntre, textoDeCoracoes } from "./afinidade.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { FICHAS } from "./ficha/dados.ts";
import {
  ENCONTROS, MELHORES_AMIGOS, PEDIDOS, STATUS, aceitarEncontro, convidarEncontro, encontrosPara, nomeDoShip, pedidosPara, pedir, proximoPasso,
  rankingDeShips, relacaoEntre, relacoesDe, renomearShip, responder, shippa, shippar, terminar, torcidaDe, type Resultado,
} from "./relacionamentos.ts";
import { localDe } from "./viagem.ts";

type Recado = { tipo: TipoAviso; frase: string };
const nomeDe = (u: string) => FICHAS.pegar(u)?.nome ?? "alguém";
const res = (r: Resultado): Recado => (r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro });
const rotuloDo = (status: keyof typeof STATUS, af: number) =>
  status === "amizade" && af >= MELHORES_AMIGOS ? "🫶 Melhores amigos" : `${STATUS[status].emoji} ${STATUS[status].nome}`;

export async function telaRelacoes(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const minhas = relacoesDe(u).sort(([a], [b]) => afinidadeEntre(u, b) - afinidadeEntre(u, a));
  const pedidos = pedidosPara(u);
  const convites = encontrosPara(u);
  return cartao(cor, [
    texto(`## 💞 Relações de ${nomeDe(u)}\n-# A barra é a afinidade: presentes, RP juntos, encontros e MiChat sobem.`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    pedidos.length ? secao("📨", "Pedidos para você", lista(pedidos.map(([, p]) => `${STATUS[p.tipo].emoji} **${nomeDe(p.de)}** → ${p.para === u ? "você" : nomeDe(p.para)}: ${STATUS[p.tipo].acao.toLowerCase()}${p.para === u ? "" : " (precisa do seu sim)"}`))) : null,
    convites.length ? secao("🌸", "Convites de encontro", lista(convites.map(([, e]) => `**${nomeDe(e.de)}** em **${e.lugar}**`))) : null,
    secao("💗", "Suas relações", minhas.length
      ? lista(minhas.slice(0, 15).map(([o, r]) => `${rotuloDo(r.status, afinidadeEntre(u, o))} ・ **${nomeDe(o)}**${r.ship ? ` ・ 💘 ${r.ship}` : ""}\n${textoDeCoracoes(afinidadeEntre(u, o))}`))
      : "Nenhuma ainda. Abra o `/perfil` de alguém → 💞 Relação."),
    divisoria(),
    pedidos.length ? menu("rel:resp", "📨 Responder um pedido", pedidos.slice(0, 12).flatMap(([id, p]) => [
      { valor: `a:${id}`, rotulo: `Aceitar: ${nomeDe(p.de)} (${STATUS[p.tipo].nome})`, emoji: "✅" },
      { valor: `r:${id}`, rotulo: `Recusar: ${nomeDe(p.de)} (${STATUS[p.tipo].nome})`, emoji: "❌" },
    ])) : null,
    convites.length ? menu("rel:enc", "🌸 Aceitar um encontro", convites.slice(0, 25).map(([, e]) => ({ valor: e.de, rotulo: `${nomeDe(e.de)} em ${e.lugar}`.slice(0, 100), emoji: "🌸" }))) : null,
    minhas.length ? menu("rel:abrir", "💞 Abrir uma relação", minhas.slice(0, 25).map(([o, r]) => ({ valor: o, rotulo: nomeDe(o).slice(0, 100), emoji: STATUS[r.status].emoji }))) : null,
    linha(botao({ id: "rel:ranking", rotulo: "Ships mais shippados", emoji: "🏆" }), botao({ id: "rel:ver", rotulo: "Atualizar", emoji: "🔄" })),
  ], { efemera: true, modulo: "perfil" });
}

export async function telaPar(u: string, alvo: string, cor: number, recado?: Recado): Promise<Payload> {
  const r = relacaoEntre(u, alvo);
  const af = afinidadeEntre(u, alvo);
  const prox = proximoPasso(u, alvo);
  const aberto = PEDIDOS.pegar([u, alvo].sort().join(":"));
  const romance = !!r && STATUS[r.status].romance;
  const encontro = ENCONTROS.pegar([u, alvo].sort().join(":"));
  const cidade = CIDADES.find((c) => c.chave === localDe(u).cidade);
  const canais = lerEstado().canais;
  const lugares = (cidade?.lugares ?? []).filter((l) => canais[`${cidade!.chave}_${l.slug}`]).slice(0, 25);
  const fas = torcidaDe(u, alvo);
  return cartao(cor, [
    texto(`## 💞 Você e ${nomeDe(alvo)}\n${r ? rotuloDo(r.status, af) : "Ainda sem relação"} ・ afinidade **${af}**/1.000\n${textoDeCoracoes(af)}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    romance ? texto(`💘 Ship: **${r!.ship ?? nomeDoShip(u, alvo)}** ・ ${fas} pessoa(s) shippam vocês`) : fas ? texto(`💘 ${fas} pessoa(s) shippam vocês`) : null,
    aberto ? texto(`-# 📨 Pedido aberto: ${STATUS[aberto.tipo].acao.toLowerCase()} (esperando ${aberto.precisa.filter((x) => !aberto.aceitaram.includes(x)).map(nomeDe).join(", ")})`) : null,
    encontro && encontro.ate > Date.now() ? texto(`-# 🌸 Encontro em **${encontro.lugar}**: ${encontro.aceito ? "aceito, escrevam o RP lá" : "esperando resposta"}`) : null,
    prox ? texto(`-# Próximo passo: ${STATUS[prox].emoji} ${STATUS[prox].acao.toLowerCase()} (afinidade ${STATUS[prox].afinidade}${prox === "noivado" ? ", 💍 Aliança" : prox === "casamento" ? ", 3 dias de noivado" : ""})`) : null,
    divisoria(),
    linha(
      ...(prox ? [botao({ id: `rel:pedir:${alvo}`, rotulo: STATUS[prox].acao, emoji: STATUS[prox].emoji, estilo: ButtonStyle.Success, desativado: !!aberto || af < STATUS[prox].afinidade })] : []),
      ...(romance ? [botao({ id: `rel:nome:${alvo}`, rotulo: "Nome do ship", emoji: "✏️" })] : []),
      ...(r ? [botao({ id: `rel:fim:${alvo}`, rotulo: romance ? "Terminar" : "Desfazer amizade", emoji: "💔", estilo: ButtonStyle.Danger })] : []),
      botao({ id: "rel:ver", rotulo: "Minhas relações", emoji: "💞" }),
    ),
    lugares.length ? menu(`rel:local:${alvo}`, `🌸 Convidar para um encontro (${cidade!.nome})`, lugares.map((l) => ({ valor: l.slug, rotulo: l.titulo.slice(0, 100), emoji: l.emoji }))) : null,
    new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(
      new UserSelectMenuBuilder().setCustomId(`rel:shipcom:${alvo}`).setPlaceholder(`💘 Shippar ${nomeDe(alvo)} com… (escolha a pessoa)`.slice(0, 150)),
    ),
  ], { efemera: true, modulo: "perfil" });
}

async function telaRanking(cor: number): Promise<Payload> {
  const top = rankingDeShips();
  return cartao(cor, [
    texto("## 🏆 Ships mais shippados\n-# Qualquer um shippa qualquer par pelo /perfil → 💞 Relação"),
    texto(top.length ? lista(top.map((s, n) => `**${n + 1}.** 💘 **${s.nome}** (${nomeDe(s.a)} & ${nomeDe(s.b)}) ・ ${s.torcida} fã(s)`)) : "Ninguém shippou ninguém ainda."),
    linha(botao({ id: "rel:ver", rotulo: "Voltar", emoji: "↩️" })),
  ], { efemera: true, modulo: "perfil" });
}

async function telaConfirmarFim(u: string, alvo: string, cor: number): Promise<Payload> {
  const r = relacaoEntre(u, alvo);
  const romance = !!r && STATUS[r.status].romance;
  return cartao(cor, [
    aviso("aviso", romance ? `Terminar com **${nomeDe(alvo)}**? Vocês voltam a ser amigos e a afinidade cai 200.` : `Desfazer a amizade com **${nomeDe(alvo)}**?`),
    linha(botao({ id: `rel:fimok:${alvo}`, rotulo: "Sim, terminar", emoji: "💔", estilo: ButtonStyle.Danger }), botao({ id: `rel:par:${alvo}`, rotulo: "Voltar", emoji: "↩️" })),
  ], { efemera: true, modulo: "perfil" });
}

/** Trata `rel:*` e `relform:*`. Devolve true se era nosso. */
export async function tratarRelacoes(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("rel:") && !id.startsWith("relform:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu() || i.isUserSelectMenu() || i.isModalSubmit())) return true;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) return void (await i.reply(cartao("aviso", [aviso("info", "Você ainda não tem ficha aprovada.")], { efemera: true }))), true;
  const [, acao = "", alvo = ""] = id.split(":");
  if (acao === "nome" && i.isButton()) {
    const r = relacaoEntre(u, alvo);
    return void (await i.showModal(new ModalBuilder().setCustomId(`relform:nome:${alvo}`).setTitle("Nome do ship").addLabelComponents(
      new LabelBuilder().setLabel("Como o casal se chama?").setTextInputComponent(
        new TextInputBuilder().setCustomId("nome").setStyle(TextInputStyle.Short).setMinLength(2).setMaxLength(30).setValue((r?.ship ?? nomeDoShip(u, alvo)).slice(0, 30)),
      ),
    ))), true;
  }
  if (i.isModalSubmit()) {
    if (i.isFromMessage()) await i.deferUpdate();
    else await i.deferReply({ flags: 64 });
    const cor = await corDoUsuario(i.guild, u);
    return void (await i.editReply(edicao(await telaPar(u, alvo, cor, res(renomearShip(u, alvo, i.fields.getTextInputValue("nome"))))))), true;
  }
  await (i as MessageComponentInteraction).deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const mostrar = async (p: Promise<Payload>) => void (await i.editReply(edicao(await p)));
  if (acao === "ver") return mostrar(telaRelacoes(u, cor)), true;
  if (acao === "ranking") return mostrar(telaRanking(cor)), true;
  if (acao === "abrir" && i.isStringSelectMenu()) return mostrar(telaPar(u, i.values[0] ?? "", cor)), true;
  if (acao === "par") return mostrar(telaPar(u, alvo, cor)), true;
  if (acao === "resp" && i.isStringSelectMenu()) {
    const [o = "", pedido = ""] = (i.values[0] ?? "").split(/:(.*)/s);
    return mostrar(telaRelacoes(u, cor, res(responder(u, pedido, o === "a")))), true;
  }
  if (acao === "enc" && i.isStringSelectMenu()) return mostrar(telaRelacoes(u, cor, res(aceitarEncontro(u, i.values[0] ?? "")))), true;
  if (acao === "pedir") {
    const prox = proximoPasso(u, alvo);
    return mostrar(telaPar(u, alvo, cor, prox ? res(pedir(u, alvo, prox)) : { tipo: "info", frase: "Vocês já chegaram ao último passo." })), true;
  }
  if (acao === "fim") return mostrar(telaConfirmarFim(u, alvo, cor)), true;
  if (acao === "fimok") return mostrar(telaPar(u, alvo, cor, res(terminar(u, alvo)))), true;
  if (acao === "local" && i.isStringSelectMenu()) {
    const cidade = CIDADES.find((c) => c.chave === localDe(u).cidade);
    const l = cidade?.lugares.find((x) => x.slug === i.values[0]);
    const canal = l && lerEstado().canais[`${cidade!.chave}_${l.slug}`];
    return mostrar(telaPar(u, alvo, cor, l && canal ? res(convidarEncontro(u, alvo, canal, l.titulo)) : { tipo: "erro", frase: "Esse lugar não existe mais." })), true;
  }
  if (acao === "shipcom" && i.isUserSelectMenu()) {
    const outro = i.values[0] ?? "";
    const r = shippar(u, alvo, outro);
    const frase = r.ok && shippa(u, alvo, outro) ? `${r.frase} (${torcidaDe(alvo, outro)} fã(s))` : r.ok ? r.frase : r.erro;
    return mostrar(telaPar(u, alvo, cor, { tipo: r.ok ? "sucesso" : "erro", frase })), true;
  }
  return true;
}
