// 💳 PAGAMENTOS de Onyra (pedido do dono, 27/11/2026). A pessoa escolhe um PACOTE no /premium → 💳 Comprar Onyra; o bot abre um
// TÓPICO PRIVADO no 🎫・suporte (como os tickets) com o pacote, o preço e o Pix (QR enviado pela equipe com /admin premium pix,
// guardado em dados/premium/, FORA do Git: tem os dados da chave), e avisa no 💳・pagamentos da equipe (o LOG). A pessoa paga e
// manda o comprovante no tópico; a equipe confere e aperta ✅ Confirmar (credita a Onyra, 📋 logs) ou ✖️ Recusar (com motivo).
// Primeira compra confirmada de cada pessoa vem com Onyra em DOBRO. Um pagamento aberto por pessoa.
//
// IDs: prem:loja (tabela, em premium.ts) | pag:pacote (menu) | pag:ok:<topico> | pag:nao:<topico> | pagform:nao:<topico> (motivo)

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  AttachmentBuilder, ButtonStyle, ChannelType, LabelBuilder, MessageFlags, ModalBuilder, PermissionFlagsBits,
  TextInputBuilder, TextInputStyle, ThreadAutoArchiveDuration, type Guild, type Interaction,
} from "discord.js";
import { ARQUIVO_BANCO, colecao, transacao } from "../data/banco.ts";
import { lerEstado } from "../data/estado.ts";
import { aviso, botao, cartao, divisoria, imagem, linha, menu, secao, texto, titulo, type Payload } from "../ui/container.ts";
import { lista } from "../ui/enfeites.ts";
import { ehEquipe } from "./equipe.ts";
import { PREMIUM } from "./onyra.ts";
import { registrar } from "./registro.ts";

/** Os pacotes (pedido do dono: acessível para a maioria e ainda nichado; preços em reais, pagos por Pix). */
export const PACOTES = [
  { id: "p300", onyra: 300, preco: "R$ 5,90" },
  { id: "p650", onyra: 650, preco: "R$ 11,90" },
  { id: "p1400", onyra: 1_400, preco: "R$ 22,90" },
  { id: "p3000", onyra: 3_000, preco: "R$ 44,90" },
  { id: "p6500", onyra: 6_500, preco: "R$ 89,90" },
] as const;
export type IdDoPacote = (typeof PACOTES)[number]["id"];
export const pacotePorId = (id: string) => PACOTES.find((p) => p.id === id) ?? null;
/** Primeira compra confirmada: Onyra × isto. */
export const BONUS_DA_PRIMEIRA = 2;

export interface Pagamento {
  usuario: string; pacote: IdDoPacote; status: "aberto" | "pago" | "recusado"; abertoEm: number;
  /** Mensagens que o bot edita: a abertura no tópico e o log no 💳・pagamentos. */
  abertura?: string; log?: string;
  por?: string; em?: number; onyra?: number; motivo?: string;
}
/** id = o tópico. Coleção em PROTEGIDAS (reset.ts): é registro de dinheiro real. */
export const PAGAMENTOS = colecao<Pagamento>("pagamentos");
const compradores = colecao<{ compras: number }>("pagamentos-compradores");
export const ehPrimeiraCompra = (u: string) => !(compradores.pegar(u)?.compras);

export const ARQUIVO_DO_PIX = path.join(path.dirname(ARQUIVO_BANCO), "premium", "pix.png");
const CONFIG = colecao<{ copiaECola?: string }>("premium-config");

/** Equipe: guarda o QR do Pix (e o "copia e cola", opcional) no servidor. */
export async function guardarPix(url: string, copiaECola?: string | null): Promise<void> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`não baixou a imagem (${r.status})`);
  mkdirSync(path.dirname(ARQUIVO_DO_PIX), { recursive: true });
  writeFileSync(ARQUIVO_DO_PIX, Buffer.from(await r.arrayBuffer()));
  CONFIG.gravar("pix", copiaECola ? { copiaECola } : {});
}

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };

/** Credita a Onyra do pacote (em dobro na primeira compra) e marca pago. Uma vez por pagamento. */
export function confirmarPagamento(topico: string, quem: string, agora = Date.now()): Resultado<{ p: Pagamento }> {
  return transacao(() => {
    const p = PAGAMENTOS.pegar(topico);
    if (!p || p.status !== "aberto") return { ok: false as const, erro: "Esse pagamento já foi resolvido." };
    const pac = pacotePorId(p.pacote)!;
    const onyra = pac.onyra * (ehPrimeiraCompra(p.usuario) ? BONUS_DA_PRIMEIRA : 1);
    const conta = PREMIUM.pegar(p.usuario) ?? { gemas: 0 };
    PREMIUM.gravar(p.usuario, { ...conta, gemas: conta.gemas + onyra });
    compradores.gravar(p.usuario, { compras: (compradores.pegar(p.usuario)?.compras ?? 0) + 1 });
    const novo = PAGAMENTOS.gravar(topico, { ...p, status: "pago", por: quem, em: agora, onyra });
    return { ok: true as const, p: novo };
  });
}
export function recusarPagamento(topico: string, quem: string, motivo: string, agora = Date.now()): Resultado<{ p: Pagamento }> {
  const p = PAGAMENTOS.pegar(topico);
  if (!p || p.status !== "aberto") return { ok: false, erro: "Esse pagamento já foi resolvido." };
  return { ok: true, p: PAGAMENTOS.gravar(topico, { ...p, status: "recusado", por: quem, em: agora, motivo }) };
}

// ---------------- Telas ----------------

/** A tabela dos pacotes (efêmera, do /premium) com o menu para escolher. */
export function telaDosPacotes(u: string): Payload {
  const primeira = ehPrimeiraCompra(u);
  return cartao("personagens", [
    titulo("💳", "Comprar Onyra", "Pagamento por Pix, conferido pela equipe", "brilho"),
    divisoria(),
    secao("💎", "Pacotes", lista(PACOTES.map((p) => `💎 **${p.onyra.toLocaleString("pt-BR")}** ・ **${p.preco}**`), "coracao")),
    primeira ? aviso("info", `Primeira compra: a Onyra vem em **dobro** (×${BONUS_DA_PRIMEIRA}).`) : null,
    texto("-# Escolha o pacote: o bot abre um tópico privado com você e a equipe, com o Pix. Pague, mande o comprovante lá e a equipe credita. Onyra não vira dinheiro nem se transfere."),
    menu("pag:pacote", "💳 Escolha o pacote", PACOTES.map((p) => ({
      valor: p.id, rotulo: `💎 ${p.onyra.toLocaleString("pt-BR")} por ${p.preco}`, emoji: "💎",
      descricao: primeira ? `Primeira compra: vem 💎 ${(p.onyra * BONUS_DA_PRIMEIRA).toLocaleString("pt-BR")}` : "Pago por Pix",
    }))),
  ], { efemera: true, modulo: "premium" });
}

const SITUACAO = { aberto: "⏳ Esperando o pagamento", pago: "✅ Pago e creditado", recusado: "✖️ Recusado" } as const;

function cartaoDoTopico(topico: string, p: Pagamento, comPix: boolean): Payload {
  const pac = pacotePorId(p.pacote)!;
  const copia = CONFIG.pegar("pix")?.copiaECola;
  const fechado = p.status !== "aberto";
  return cartao(p.status === "pago" ? "sucesso" : p.status === "recusado" ? "aviso" : "personagens", [
    titulo("💳", `Pagamento #${topico.slice(-5)}`, SITUACAO[p.status], "fita"),
    texto(`<@${p.usuario}>, você pediu **💎 ${pac.onyra.toLocaleString("pt-BR")}** por **${pac.preco}**.${ehPrimeiraCompra(p.usuario) && !fechado ? ` Como é a sua primeira compra, vem em dobro: **💎 ${(pac.onyra * BONUS_DA_PRIMEIRA).toLocaleString("pt-BR")}**.` : ""}`),
    !fechado ? secao("📲", "Como pagar", lista([
      `Pague **${pac.preco}** por Pix${comPix ? " (QR abaixo)" : ": a equipe manda o Pix aqui"}`,
      "Mande o **comprovante** (print) neste tópico",
      "A equipe confere e credita a Onyra (pode levar um tempinho)",
    ], "coracao")) : null,
    !fechado && comPix ? imagem("attachment://pix.png", "QR do Pix") : null,
    !fechado && copia ? texto(`-# Pix copia e cola:\n\`\`\`${copia}\`\`\``) : null,
    p.status === "pago" ? aviso("sucesso", `Creditado: **💎 ${(p.onyra ?? 0).toLocaleString("pt-BR")}** por <@${p.por}>. Obrigado por apoiar o servidor! Use no /premium.`) : null,
    p.status === "recusado" ? aviso("erro", `Recusado por <@${p.por}>: ${p.motivo}`) : null,
    linha(
      botao({ id: `pag:ok:${topico}`, rotulo: "Confirmar pagamento (equipe)", emoji: "✅", estilo: ButtonStyle.Success, desativado: fechado }),
      botao({ id: `pag:nao:${topico}`, rotulo: "Recusar (equipe)", emoji: "✖️", estilo: ButtonStyle.Danger, desativado: fechado }),
    ),
  ], { efemera: false });
}

function cartaoDoLog(topico: string, p: Pagamento): Payload {
  const pac = pacotePorId(p.pacote)!;
  return cartao(p.status === "pago" ? "sucesso" : p.status === "recusado" ? "aviso" : "staff", [
    titulo("💳", `Pagamento #${topico.slice(-5)}`, SITUACAO[p.status], null),
    texto([
      `**Quem:** <@${p.usuario}> ・ **Pacote:** 💎 ${pac.onyra.toLocaleString("pt-BR")} por **${pac.preco}** ・ **Tópico:** <#${topico}>`,
      `**Pedido:** <t:${Math.floor(p.abertoEm / 1000)}:f>`,
      p.status === "pago" ? `**Creditado:** 💎 ${(p.onyra ?? 0).toLocaleString("pt-BR")} por <@${p.por}> em <t:${Math.floor((p.em ?? 0) / 1000)}:f>` : null,
      p.status === "recusado" ? `**Recusado** por <@${p.por}> em <t:${Math.floor((p.em ?? 0) / 1000)}:f>: ${p.motivo}` : null,
    ].filter(Boolean).join("\n")),
  ]);
}

const canalDoLog = (guild: Guild) => {
  const e = lerEstado();
  const id = e.canais.staff_pagamentos ?? e.canais.staff_denuncias;
  return id ? guild.channels.fetch(id).catch(() => null) : Promise.resolve(null);
};
/** O QR que a equipe mandou pelo /admin premium pix; sem ele, o padrão do dono (assets/premium/pix.png). */
const PIX_PADRAO = path.resolve(path.dirname(ARQUIVO_BANCO), "..", "assets", "premium", "pix.png");
const anexosDoPix = () => {
  const arquivo = [ARQUIVO_DO_PIX, PIX_PADRAO].find((a) => existsSync(a));
  return arquivo ? [new AttachmentBuilder(arquivo, { name: "pix.png" })] : [];
};

/** Atualiza a abertura no tópico e o log (depois de confirmar ou recusar) e tranca o tópico. */
async function fechar(guild: Guild, topico: string, p: Pagamento) {
  const t = await guild.channels.fetch(topico).catch(() => null);
  if (t?.isThread() && p.abertura) await t.messages.edit(p.abertura, { ...cartaoDoTopico(topico, p, false), files: [], attachments: [] }).catch(() => {});
  const log = await canalDoLog(guild);
  if (log?.isTextBased() && p.log) await log.messages.edit(p.log, cartaoDoLog(topico, p)).catch(() => {});
  if (t?.isThread()) {
    await t.send(cartao(p.status === "pago" ? "sucesso" : "aviso", [aviso(p.status === "pago" ? "sucesso" : "erro", p.status === "pago" ? `💎 ${(p.onyra ?? 0).toLocaleString("pt-BR")} creditados. Obrigado! ♡` : `Pagamento recusado: ${p.motivo}`)])).catch(() => {});
    await t.setLocked(true).catch(() => {});
    await t.setArchived(true).catch(() => {});
  }
}

/** Trata `pag:*` e `pagform:*`. Devolve true se era nosso. */
export async function tratarPagamento(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("pag:") && !id.startsWith("pagform:")) return false;
  const guild = i.guild;
  if (!guild || !i.inGuild()) return true;
  const [, acao = "", topico = ""] = id.split(":");
  const erro = (frase: string) => cartao("aviso", [aviso("erro", frase)], { efemera: true });

  // A pessoa escolheu o pacote: abre o tópico privado.
  if (acao === "pacote" && i.isStringSelectMenu()) {
    const pac = pacotePorId(i.values[0] ?? "");
    if (!pac) return true;
    const aberto = PAGAMENTOS.todos().find(([, p]) => p.usuario === i.user.id && p.status === "aberto");
    if (aberto) return void (await i.reply(erro(`Você já tem um pagamento aberto: <#${aberto[0]}>.`))), true;
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const suporte = lerEstado().canais.suporte;
    const canal = suporte ? await guild.channels.fetch(suporte).catch(() => null) : null;
    if (!canal || canal.type !== ChannelType.GuildText) return void (await i.editReply(erro("Não encontrei o canal de suporte. Avise a equipe."))), true;
    const t = await canal.threads.create({
      name: `💳 Pagamento · ${i.user.username}`.slice(0, 100), type: ChannelType.PrivateThread, invitable: false,
      autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
    });
    await t.members.add(i.user.id);
    const p: Pagamento = { usuario: i.user.id, pacote: pac.id, status: "aberto", abertoEm: Date.now() };
    const pix = anexosDoPix();
    const abertura = await t.send({ ...cartaoDoTopico(t.id, p, pix.length > 0), files: pix, allowedMentions: { users: [i.user.id] } });
    const log = await canalDoLog(guild);
    const mod = lerEstado().cargos.moderator;
    const msgLog = log?.isSendable() ? await log.send({ ...cartaoDoLog(t.id, p), allowedMentions: { roles: [] } }).catch(() => null) : null;
    PAGAMENTOS.gravar(t.id, { ...p, abertura: abertura.id, ...(msgLog ? { log: msgLog.id } : {}) });
    // A equipe é chamada no tópico (quem tem cargo vê tópicos privados) com uma menção só.
    if (mod) await t.send({ ...cartao("staff", [texto(`<@&${mod}>, pagamento novo para conferir.`)]), allowedMentions: { roles: [mod] } }).catch(() => {});
    await i.editReply(cartao("sucesso", [aviso("sucesso", `Pagamento aberto: <#${t.id}>. O Pix e as instruções estão lá.`)]));
    return true;
  }

  // Daqui para baixo: só a equipe.
  if (!ehEquipe(i.member) && !i.memberPermissions?.has(PermissionFlagsBits.ManageThreads)) {
    if (i.isRepliable()) await i.reply(erro("Só a equipe confere pagamentos."));
    return true;
  }
  if (acao === "ok" && i.isButton()) {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const r = confirmarPagamento(topico, i.user.id);
    if (!r.ok) return void (await i.editReply(erro(r.erro))), true;
    const pac = pacotePorId(r.p.pacote)!;
    await registrar(guild, { quem: i.user.id, alvo: r.p.usuario, sistema: "Premium", acao: "Pagamento confirmado", antes: `pedido de 💎 ${pac.onyra} (${pac.preco})`, depois: `+💎 ${r.p.onyra}`, motivo: `Pix conferido no tópico #${topico.slice(-5)}` });
    await fechar(guild, topico, r.p);
    await i.editReply(cartao("sucesso", [aviso("sucesso", `Confirmado: 💎 ${r.p.onyra} para <@${r.p.usuario}>.`)]));
    return true;
  }
  if (acao === "nao" && i.isButton()) {
    const motivo = new TextInputBuilder().setCustomId("motivo").setStyle(TextInputStyle.Paragraph).setMinLength(5).setMaxLength(300).setRequired(true);
    await i.showModal(new ModalBuilder().setCustomId(`pagform:nao:${topico}`).setTitle("Recusar pagamento")
      .addLabelComponents(new LabelBuilder().setLabel("Motivo (a pessoa vê)").setTextInputComponent(motivo)));
    return true;
  }
  if (acao === "nao" && i.isModalSubmit()) {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const motivo = i.fields.getTextInputValue("motivo").trim();
    const r = recusarPagamento(topico, i.user.id, motivo);
    if (!r.ok) return void (await i.editReply(erro(r.erro))), true;
    await registrar(guild, { quem: i.user.id, alvo: r.p.usuario, sistema: "Premium", acao: "Pagamento recusado", antes: "aberto", depois: "recusado", motivo });
    await fechar(guild, topico, r.p);
    await i.editReply(cartao("sucesso", [aviso("info", "Pagamento recusado e tópico encerrado.")]));
    return true;
  }
  return true;
}

export const linhaDaLoja = () => linha(botao({ id: "prem:loja", rotulo: "Comprar Onyra", emoji: "💳", estilo: ButtonStyle.Success }));
