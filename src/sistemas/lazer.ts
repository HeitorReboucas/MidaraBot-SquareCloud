// LAZER (pedido do dono, 27/11/2026: os lugares que eram só cenário ganham mecânica). O cartão fixado do lugar vende a
// ENTRADA (carteira; sem dinheiro nela, a conta), que vai para a reserva do MiBank (um sumidouro da economia). Pelo tipo:
//   - 🧖 RELAXAR (onsen, mirante, aquário, zoológico): recupera energia e higiene na hora.
//   - 🎮 DIVERSÃO (karaokê, boliche, fliperama, patinação, Yumeland): um minigame curto (jogos-lazer.ts); o placar dá XP.
//   - 🌙 NOITE (bar, clube, cinema): +% de XP de RP por algumas horas (vale o efeito mais forte, como a comida).
// EM DUPLA (com alguém que está na mesma cidade): é um CONVITE no canal que a outra pessoa aceita (pedido do dono, 27/11/2026:
// encontro com a confirmação dos dois). Aceito: quem convidou paga as duas entradas, o efeito DOBRA para os dois (na diversão,
// joga quem aceitou) e fica marcado um ENCONTRO ali; a afinidade só sobe quando os dois trocam RP no lugar (relacionamentos.ts).
// Uma entrada por pessoa por lugar por dia (Brasília). Bar e clube: 20+.
// Comprou: a resposta é um 🎟️ INGRESSO em imagem (src/ui/lazer-imagem.ts); na diversão o jogo abre numa efêmera logo abaixo.

import { ActionRowBuilder, AttachmentBuilder, ButtonStyle, MessageFlags, UserSelectMenuBuilder, type Interaction } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { CIDADES } from "../data/cidades.ts";
import { aviso, botao, cartao, edicao, imagem, linha, texto, type Payload, type TipoAviso } from "../ui/container.ts";
import { desenharIngresso, type EfeitoNoIngresso, type Ingresso } from "../ui/lazer-imagem.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { SemSaldo, mover, saldoDe } from "./economia.ts";
import { FICHAS, caminhoDaImagem } from "./ficha/dados.ts";
import "./minigames/jogos-lazer.ts";
import { RODADAS, iniciarPartida, type Nivel } from "./minigames/motor.ts";
import { telaDoMinigame } from "./minigames/tela.ts";
import { registrarAcao } from "./missoes.ts";
import { ienes } from "./mochila.ts";
import { NECESSIDADES, necessidadesDe } from "./necessidades.ts";
import { PROGRESSO, progressoDe } from "./progresso.ts";
import { marcarEncontro } from "./relacionamentos.ts";
import { lugarDoCanal } from "../mensagens/lugares.ts";
import { localDe } from "./viagem.ts";

export type TipoDeLazer = "relaxar" | "diversao" | "noite";
export interface Lazer { tipo: TipoDeLazer; preco: number; energia?: number; higiene?: number; xp?: number; horas?: number; vinte?: boolean }
export const TIPOS_DE_LAZER: Record<TipoDeLazer, { nome: string; emoji: string }> = {
  relaxar: { nome: "Relaxar", emoji: "🧖" }, diversao: { nome: "Diversão", emoji: "🎮" }, noite: { nome: "Noite", emoji: "🌙" },
};
/** Chave = o canal do lugar ("<cidade>_<slug>"). */
export const LAZERES: Record<string, Lazer> = {
  "sapporo_onsen-jōzankei": { tipo: "relaxar", preco: 500, energia: 50, higiene: 60 },
  "sapporo_mirante-moiwa": { tipo: "relaxar", preco: 250, energia: 30, higiene: 0 },
  "yokohama_aquário-umi-no-hoshi": { tipo: "relaxar", preco: 400, energia: 25, higiene: 10 },
  "sapporo_zoológico-maruyama": { tipo: "relaxar", preco: 350, energia: 20, higiene: 5 },
  "tokyo_karaokê-utahime": { tipo: "diversao", preco: 350 },
  "osaka_boliche-strike": { tipo: "diversao", preco: 300 },
  "osaka_fliperama-game-center": { tipo: "diversao", preco: 200 },
  "sapporo_pista-de-patinação": { tipo: "diversao", preco: 300 },
  "osaka_parque-yumeland": { tipo: "diversao", preco: 600 },
  "tokyo_bar-midnight-rose": { tipo: "noite", preco: 500, xp: 10, horas: 2, vinte: true },
  "tokyo_clube-neon-heart": { tipo: "noite", preco: 600, xp: 15, horas: 2, vinte: true },
  "tokyo_cinema-starlight": { tipo: "noite", preco: 400, xp: 10, horas: 3 },
};
/** XP da diversão pelo placar do minigame (em dupla, o dobro). */
export const XP_DA_DIVERSAO: Record<Nivel, number> = { excelente: 80, bom: 50, raspando: 20, mal: 0 };
export const IDADE_DA_NOITE = 20;

const USOS = colecao<{ dia: string }>("lazer-usos");
/** A diversão em andamento (o prêmio sai no fim do minigame): id = quem joga. */
const DIVERSOES = colecao<{ chave: string; dupla?: string; em?: number }>("lazer-partidas");
/** Partida de diversão aberta há mais que isso é largada: não segura a próxima. */
const PARTIDA_LARGADA_MS = 30 * 60 * 1000;
const nomeDe = (u: string) => FICHAS.pegar(u)?.nome ?? "alguém";
const dia = (agora: number) => hojeEmBrasilia(new Date(agora)).chave;
export const cidadeDo = (chave: string) => chave.split("_")[0]!;
export const textoDoEfeito = (l: Lazer) =>
  l.tipo === "relaxar" ? `+${l.energia} de energia${l.higiene ? ` e +${l.higiene} de higiene` : ""}`
    : l.tipo === "noite" ? `+${l.xp}% de XP de RP por ${l.horas} h`
      : `um minigame que dá até ${XP_DA_DIVERSAO.excelente} XP`;

/** `pago`: de onde saiu (o ingresso mostra). */
export type Entrada = { ok: true; frase: string; jogo?: boolean; pago?: "carteira" | "conta"; encontro?: string } | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });

/** Pode entrar hoje? (ficha, na cidade, sem viajar, 20+ na noite, uma vez por dia por lugar) */
function podeEntrar(u: string, chave: string, l: Lazer, agora: number): string | null {
  const f = FICHAS.pegar(u);
  if (!f) return `${nomeDe(u)} não tem ficha aprovada.`;
  const local = localDe(u);
  if (local.viagem || local.cidade !== cidadeDo(chave)) return `${f.nome} não está nesta cidade agora.`;
  if (l.vinte && f.idade < IDADE_DA_NOITE) return `Aqui é só para quem tem ${IDADE_DA_NOITE} anos ou mais (${f.nome} não tem).`;
  if (USOS.pegar(`${u}:${chave}`)?.dia === dia(agora)) return `${f.nome} já veio aqui hoje: volte amanhã.`;
  return null;
}

/** Paga da carteira; sem dinheiro nela, da conta. Devolve de onde saiu. */
function pagar(u: string, valor: number, chave: string): "carteira" | "conta" {
  const naCarteira = saldoDe(`carteira:${u}`) >= valor;
  const de = naCarteira ? `carteira:${u}` : `banco:${u}`;
  mover(de as `carteira:${string}`, "mibank", valor, "compra", `Lazer: ${chave}`);
  return naCarteira ? "carteira" : "conta";
}

function aplicar(u: string, l: Lazer, vezes: number, agora: number) {
  const n = necessidadesDe(u, agora);
  if (l.tipo === "relaxar") {
    NECESSIDADES.gravar(u, { ...n, energia: Math.min(100, (n.energia ?? 100) + (l.energia ?? 0) * vezes), higiene: Math.min(100, (n.higiene ?? 100) + (l.higiene ?? 0) * vezes) });
  } else if (l.tipo === "noite") {
    const valor = (l.xp ?? 0) * vezes;
    const atual = n.buffXp && n.buffXp.ate > agora ? n.buffXp : undefined;
    if (!atual || valor >= atual.valor) NECESSIDADES.gravar(u, { ...n, buffXp: { valor, ate: agora + (l.horas ?? 0) * 60 * 60 * 1000 } });
  }
}

/** Compra a entrada (e a do par, em dupla) e aplica o efeito. Diversão: começa o minigame de quem comprou. */
export function entrar(u: string, chave: string, par?: string, agora = Date.now(), quemJoga = u): Entrada {
  const l = LAZERES[chave];
  if (!l) return erro("Aqui não é um lugar de lazer.");
  if (par === u) return erro("Em dupla é com outra pessoa.");
  for (const x of par ? [u, par] : [u]) {
    const e = podeEntrar(x, chave, l, agora);
    if (e) return erro(e);
  }
  const aberta = l.tipo === "diversao" ? DIVERSOES.pegar(quemJoga) : null;
  if (aberta && agora - (aberta.em ?? 0) < PARTIDA_LARGADA_MS) return erro(`${nomeDe(quemJoga)} já tem um jogo de diversão aberto: termine ele antes.`);
  const vezes = par ? 2 : 1;
  let pago: "carteira" | "conta" = "carteira";
  try {
    transacao(() => {
      pago = pagar(u, l.preco * vezes, chave);
      for (const x of par ? [u, par] : [u]) {
        USOS.gravar(`${x}:${chave}`, { dia: dia(agora) });
        registrarAcao(x, "lazer", 1, agora);
        if (l.tipo !== "diversao") aplicar(x, l, vezes, agora);
      }
      if (l.tipo === "diversao") DIVERSOES.gravar(quemJoga, { chave, em: agora, ...(par ? { dupla: quemJoga === u ? par : u } : {}) });
    });
  } catch (e) {
    if (e instanceof SemSaldo) return erro(`Sem dinheiro: a entrada custa ${ienes(l.preco * vezes)}${par ? " (as duas)" : ""}.`);
    throw e;
  }
  const comQuem = par ? ` com **${nomeDe(par)}** (efeito em dobro)` : "";
  if (l.tipo === "diversao") return { ok: true, frase: `Entrada paga${comQuem}. Boa sorte no jogo!`, jogo: true, pago };
  return { ok: true, frase: `Entrada paga${comQuem}: ${textoDoEfeito(l)}${par ? " em dobro" : ""}.`, pago };
}

export const CONVITE_ACABOU = "Esse convite não vale mais.";
/**
 * O que a mensagem PÚBLICA do convite mostra depois de um clique (null = não mexe). Um 2º clique rápido em Aceitar cai em
 * CONVITE_ACABOU (o 1º já apagou o convite) e não mexe: senão "encerrado" ficaria por cima do "aceitou". O motivo de uma
 * falha (ex.: quem convidou ficou sem dinheiro) só vai na resposta privada.
 */
export function fimDoConvite(r: Entrada, venceu: boolean, aceitou: boolean, quem: string, de: string): string | null {
  if (r.ok) return aceitou ? `💞 **${quem}** aceitou entrar em dupla com **${de}**.` : `${quem} recusou o convite.`;
  if (venceu) return "⌛ Convite expirado.";
  return r.erro === CONVITE_ACABOU ? null : "Convite encerrado.";
}
/** Convite de entrada em dupla (vale 10 min): id = `${quem convidou}:${chave}`. */
const CONVITES = colecao<{ para: string; ate: number }>("lazer-convites");
export const CONVITE_VALE_MS = 10 * 60 * 1000;
/** Abre o convite: confere os dois agora (a outra pessoa só confirma). */
export function convidarDupla(de: string, para: string, chave: string, agora = Date.now()): Entrada {
  const l = LAZERES[chave];
  if (!l) return erro("Aqui não é um lugar de lazer.");
  if (de === para) return erro("Em dupla é com outra pessoa.");
  for (const x of [de, para]) {
    const e = podeEntrar(x, chave, l, agora);
    if (e) return erro(e);
  }
  if ((CONVITES.pegar(`${de}:${chave}`)?.ate ?? 0) > agora) return erro("Você já tem um convite aberto aqui: espere a resposta (vale 10 min).");
  if (saldoDe(`carteira:${de}`) < l.preco * 2 && saldoDe(`banco:${de}`) < l.preco * 2) return erro(`Sem dinheiro: as duas entradas custam ${ienes(l.preco * 2)}.`);
  CONVITES.gravar(`${de}:${chave}`, { para, ate: agora + CONVITE_VALE_MS });
  return { ok: true, frase: `Convite enviado para **${nomeDe(para)}**: quando aceitar, você paga as duas entradas (${ienes(l.preco * 2)}).` };
}
/** A outra pessoa responde. Aceito: entra (quem convidou paga) e marca o encontro no canal. */
export function responderDupla(de: string, para: string, chave: string, aceitou: boolean, canal: string, agora = Date.now()): Entrada {
  const c = CONVITES.pegar(`${de}:${chave}`);
  if (!c || c.para !== para || c.ate <= agora) return erro(CONVITE_ACABOU);
  CONVITES.apagar(`${de}:${chave}`);
  if (!aceitou) return { ok: true, frase: `${nomeDe(para)} recusou o convite.` };
  const r = entrar(de, chave, para, agora, para);
  if (!r.ok) return r;
  // O encontro: aqui, ou o que o par já tinha aceito em outro lugar (ele não é trocado; dizer onde vale).
  const e = marcarEncontro(de, para, canal, lugarDoCanal(chave)?.lugar.titulo ?? "um lugar de lazer", agora);
  const encontro = e.canal === canal ? "💞 Troquem RP aqui, um respondendo ao outro, para contar como encontro." : `💞 Vocês já têm um encontro marcado em **${e.lugar}**: é lá que a troca de RP conta.`;
  return { ...r, frase: `${r.frase} ${encontro}`, encontro };
}

/** Fim do minigame de diversão: XP pelo placar (em dupla, o dobro para os dois). Devolve a frase. */
export function premioDaDiversao(u: string, nivel: Nivel): string {
  const d = DIVERSOES.pegar(u);
  if (!d) return "O jogo acabou.";
  DIVERSOES.apagar(u);
  const xp = XP_DA_DIVERSAO[nivel] * (d.dupla ? 2 : 1);
  for (const x of d.dupla ? [u, d.dupla] : [u]) if (xp) PROGRESSO.gravar(x, { ...progressoDe(x), xp: progressoDe(x).xp + xp });
  return xp ? `+${xp} XP${d.dupla ? ` para você e ${nomeDe(d.dupla)}` : ""}!` : "Dessa vez não deu: sem XP. Amanhã tem mais!";
}

// ---------------- Telas ----------------

type Recado = { tipo: TipoAviso; frase: string };
const res = (r: Entrada): Recado => (r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro });

async function abrirJogo(u: string, chave: string, cor: number, recado: Recado): Promise<Payload> {
  const p = iniciarPartida(u, chave, "lazer");
  if (!p) return cartao(cor, [aviso("erro", "O jogo deste lugar não abriu.")], { efemera: true });
  return telaDoMinigame(p, cor, recado);
}

/** Os dados do 🎟️ ingresso (src/ui/lazer-imagem.ts): o lugar, o que a entrada deu (os números das tabelas) e quem entrou. */
export function dadosDoIngresso(u: string, chave: string, r: Extract<Entrada, { ok: true }>, par?: string, agora = Date.now()): Ingresso {
  const l = LAZERES[chave]!;
  const [c, slug] = chave.split("_") as [string, string];
  const cidade = CIDADES.find((x) => x.chave === c);
  const lugar = cidade?.lugares.find((x) => x.slug === slug);
  const vezes = par ? 2 : 1;
  const hora = (ms: number) => new Date(ms).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  const efeitos: EfeitoNoIngresso[] = [];
  if (l.tipo === "relaxar") {
    efeitos.push({ emoji: "⚡", valor: `+${(l.energia ?? 0) * vezes}`, rotulo: "de energia" });
    if (l.higiene) efeitos.push({ emoji: "🧼", valor: `+${l.higiene * vezes}`, rotulo: "de higiene" });
  } else if (l.tipo === "noite") {
    efeitos.push({ emoji: "🌟", valor: `+${(l.xp ?? 0) * vezes}%`, rotulo: "de XP de RP" });
    efeitos.push({ emoji: "⏱️", valor: `${l.horas} h`, rotulo: `até as ${hora(agora + (l.horas ?? 0) * 60 * 60 * 1000)}` });
  } else {
    efeitos.push({ emoji: "🎮", valor: `${RODADAS} rodadas`, rotulo: "o jogo abre agora" });
    efeitos.push({ emoji: "🌟", valor: `até ${XP_DA_DIVERSAO.excelente * vezes} XP`, rotulo: `Bom ${XP_DA_DIVERSAO.bom * vezes} ・ Raspando ${XP_DA_DIVERSAO.raspando * vezes}` });
  }
  // Em dupla é um encontro: a afinidade sobe quando os dois trocam RP aqui (relacionamentos.ts), não na compra.
  if (par) efeitos.push({ emoji: "💞", valor: "Encontro", rotulo: "troquem RP aqui" });
  const dia = hojeEmBrasilia(new Date(agora));
  // Número do ingresso: fixo por pessoa, lugar e dia (só enfeite; o controle é a coleção de usos).
  let h = 7;
  for (const ch of `${u}:${chave}:${dia.chave}`) h = (h * 31 + ch.codePointAt(0)!) % 1_000_000;
  const pessoa = (x: string) => ({ nome: nomeDe(x), foto: caminhoDaImagem(FICHAS.pegar(x)?.aparencia) });
  return {
    lugar: lugar?.titulo ?? chave, jp: lugar?.jp ?? "", emoji: lugar?.emoji ?? TIPOS_DE_LAZER[l.tipo].emoji, cidade: cidade?.nome ?? c,
    tipo: TIPOS_DE_LAZER[l.tipo], efeitos, pessoas: par ? [pessoa(u), pessoa(par)] : [pessoa(u)],
    data: `${String(dia.dia).padStart(2, "0")}/${String(dia.mes).padStart(2, "0")}/${dia.ano}`, preco: ienes(l.preco * vezes),
    pago: r.pago === "conta" ? "da conta" : "da carteira", numero: String(h).padStart(6, "0"),
    ...(par ? { nota: "em dobro para os dois ・ troquem RP aqui para o encontro" } : {}),
  };
}

/** O 🎟️ ingresso (imagem) num container; null se o desenho falhar (aí sai o aviso de texto, como antes). */
async function telaDoIngresso(u: string, chave: string, r: Extract<Entrada, { ok: true }>, cor: number, par?: string): Promise<Payload | null> {
  try {
    const d = dadosDoIngresso(u, chave, r, par);
    const png = await desenharIngresso(cor, d);
    const alt = `Ingresso: ${d.lugar} (${d.cidade}), ${d.tipo.nome}. ${d.efeitos.map((e) => `${e.valor} ${e.rotulo}`).join(", ")}. ${d.pessoas.map((p) => p.nome).join(" e ")}, ${d.data}, ${d.preco}.`;
    return cartao(cor, [imagem("attachment://ingresso.webp", alt.slice(0, 1000)), r.encontro ? texto(`-# ${r.encontro}`) : null], { anexos: [new AttachmentBuilder(png, { name: "ingresso.webp" })], efemera: true });
  } catch (e) {
    console.error("Ingresso do lazer:", e);
    return null;
  }
}

/** Trata `lazer:*`. Devolve true se era nosso. */
export async function tratarLazer(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("lazer:")) return false;
  if (!(i.isButton() || i.isUserSelectMenu())) return true;
  const [, acao = "", chave = ""] = id.split(":");
  const u = i.user.id;
  const l = LAZERES[chave];
  if (!l) return true;
  // Do cartão fixado (público): resposta só para quem clicou.
  if (acao === "dupla" && i.isButton()) {
    return void (await i.reply(cartao("aviso", [
      texto(`**Entrada em dupla** ・ ${ienes(l.preco * 2)} (as duas)\n-# Escolha quem vai com você: a pessoa precisa estar nesta cidade e ACEITAR o convite. O efeito dobra para os dois; trocando RP aqui depois, conta como encontro.`),
      new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(new UserSelectMenuBuilder().setCustomId(`lazer:com:${chave}`).setPlaceholder("Quem vai com você?")),
    ], { efemera: true }))), true;
  }
  // Convite em dupla: sai no canal, marcando a pessoa, com Aceitar/Recusar só para ela.
  if (acao === "com" && i.isUserSelectMenu()) {
    const para = i.values[0] ?? "";
    const r = convidarDupla(u, para, chave);
    if (r.ok && i.channel?.isSendable()) {
      await i.channel.send({
        ...cartao("aviso", [
          texto(`💞 <@${para}>, **${nomeDe(u)}** te convidou para entrar em dupla aqui!\n-# ${textoDoEfeito(l)}, em dobro para os dois. Quem convidou paga as duas entradas. Depois, troquem RP aqui para contar como encontro. Vale 10 min.`),
          linha(
            botao({ id: `lazer:sim:${chave}:${u}`, rotulo: "Aceitar", emoji: "✅", estilo: ButtonStyle.Success }),
            botao({ id: `lazer:nao:${chave}:${u}`, rotulo: "Recusar", emoji: "✖️" }),
          ),
        ]),
        allowedMentions: { users: [para] },
      });
    }
    return void (await i.update(edicao(cartao("aviso", [aviso(r.ok ? "sucesso" : "erro", r.ok ? r.frase : r.erro)], { efemera: true })))), true;
  }
  if ((acao === "sim" || acao === "nao") && i.isButton()) {
    const de = id.split(":")[3] ?? "";
    const c = CONVITES.pegar(`${de}:${chave}`);
    if (!c || c.para !== u) return void (await i.reply(cartao("aviso", [aviso("erro", "Esse convite não é para você (ou já acabou).")], { efemera: true }))), true;
    const venceu = c.ate <= Date.now();
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const r = responderDupla(de, u, chave, acao === "sim", i.channelId);
    if (venceu) CONVITES.apagar(`${de}:${chave}`);
    // O convite público fica sem botões, com o resultado (fimDoConvite).
    const fim = fimDoConvite(r, venceu, acao === "sim", nomeDe(u), nomeDe(de));
    if (fim) await i.message.edit(cartao("aviso", [texto(fim)])).catch(() => {});
    const cor = await corDoUsuario(i.guild, u);
    // Aceito: o 🎟️ ingresso dos dois (pago por quem convidou); na diversão o jogo de quem aceitou abre logo abaixo.
    const ingresso = r.ok && acao === "sim" ? await telaDoIngresso(de, chave, r, cor, u) : null;
    if (r.ok && r.jogo && ingresso) {
      await i.editReply(edicao(ingresso));
      await i.followUp(await abrirJogo(u, chave, cor, res(r)));
      return true;
    }
    const tela = r.ok && r.jogo ? await abrirJogo(u, chave, cor, res(r)) : ingresso ?? cartao(cor, [aviso(r.ok ? "sucesso" : "erro", r.ok ? r.frase : r.erro)], { efemera: true });
    await i.editReply(edicao(tela));
    return true;
  }
  const publico = i.isButton() && !i.message.flags.has(MessageFlags.Ephemeral);
  if (publico) await i.deferReply({ flags: MessageFlags.Ephemeral });
  else await i.deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const r = entrar(u, chave);
  // Entrou: o 🎟️ ingresso em imagem. Na diversão ele fica nesta mensagem e o jogo abre logo abaixo (outra efêmera).
  const ingresso = r.ok ? await telaDoIngresso(u, chave, r, cor) : null;
  if (r.ok && r.jogo && ingresso) {
    await i.editReply(edicao(ingresso));
    await i.followUp(await abrirJogo(u, chave, cor, res(r)));
    return true;
  }
  const tela = r.ok && r.jogo ? await abrirJogo(u, chave, cor, res(r)) : ingresso ?? cartao(cor, [aviso(r.ok ? "sucesso" : "erro", r.ok ? r.frase : r.erro)], { efemera: true });
  await i.editReply(edicao(tela));
  return true;
}

/** Os botões do cartão fixado de um lugar de lazer. */
export const botoesDoLazer = (chave: string) => linha(
  botao({ id: `lazer:ir:${chave}`, rotulo: `Entrar (${ienes(LAZERES[chave]!.preco)})`, emoji: "🎟️", estilo: ButtonStyle.Primary }),
  botao({ id: `lazer:dupla:${chave}`, rotulo: "Em dupla", emoji: "💞" }),
);
