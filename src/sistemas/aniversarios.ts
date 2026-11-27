// ANIVERSÁRIOS (pedido do dono, 25/11/2026): o 🎂・aniversários é só de botões, como o suporte
// e a criação de ficha. A pessoa marca DIA e MÊS (o ano não: privacidade) e, à meia-noite de
// Brasília, a cidade comemora no canal: cartão com a foto e o cargo 🎂 Aniversariante por 24 h.
// Todo dia 1º sai a lista dos aniversariantes do mês. É o aniversário da PESSOA, não do personagem.
// Em IMAGEM (src/ui/aniversario-imagem.ts, pedido do dono 27/11/2026): os próximos e o mês viram calendário com os
// retratos nos dias, e o parabéns vira um cartão de aniversário; se o desenho falhar, sai a tela de texto.
//
// Proteção: uma comemoração por pessoa por ano (trocar a data não dá parabéns de novo).
// Toda mensagem é container (CLAUDE.md, regra 1).

import {
  AttachmentBuilder,
  ButtonStyle,
  LabelBuilder,
  ModalBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type Client,
  type Guild,
  type Interaction,
  type ModalSubmitInteraction,
} from "discord.js";
import { colecao } from "../data/banco.ts";
import { lerEstado } from "../data/estado.ts";
import type { Ctx } from "../mensagens/tipos.ts";
import { COR, aviso, botao, cartao, divisoria, imagem, linha, opcoesDeMenu, rodape, secao, texto, tituloComIcone, type Filho, type Payload } from "../ui/container.ts";
import { desenharMes, desenharParabens, desenharProximos, type Foto, type PessoaNoCalendario } from "../ui/aniversario-imagem.ts";
import { DIVISORIAS, galhos, kaomoji, lista } from "../ui/enfeites.ts";
import { anexos } from "../ui/icone.ts";

// ---------------- Dados ----------------

export interface Aniversario {
  dia: number;
  /** 1 a 12. */
  mes: number;
  marcadoEm: string;
  /** Ano da última comemoração (uma por ano). */
  comemoradoEm?: number;
}

const ANIVERSARIOS = colecao<Aniversario>("aniversarios");
/** O aniversário marcado de alguém (null se não marcou). */
export const aniversarioDe = (usuario: string) => ANIVERSARIOS.pegar(usuario);
/** "dia": último dia (AAAA-MM-DD, Brasília) já processado; "cargo": quem está com o cargo hoje. */
const CONTROLE = colecao<{ dia: string; comCargo: string[] }>("aniversarios-controle");

export const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"] as const;
const DIAS_NO_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const FUSO = "America/Sao_Paulo";

// ---------------- Regras puras ----------------

export type Validacao<T> = { ok: true; valor: T } | { ok: false; erro: string };

export function validarData(diaTexto: string, mes: number): Validacao<{ dia: number; mes: number }> {
  const dia = Number(diaTexto.trim());
  if (!(mes >= 1 && mes <= 12)) return { ok: false, erro: "Escolha o mês." };
  if (!Number.isInteger(dia) || dia < 1 || dia > DIAS_NO_MES[mes - 1]!) {
    return { ok: false, erro: `**${MESES[mes - 1]}** vai de 1 a ${DIAS_NO_MES[mes - 1]}. Confira o dia.` };
  }
  return { ok: true, valor: { dia, mes } };
}

/** Hoje em Brasília: { ano, mes, dia, chave: "AAAA-MM-DD" }. */
export function hojeEmBrasilia(agora = new Date()) {
  const chave = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
  const [ano, mes, dia] = chave.split("-").map(Number) as [number, number, number];
  return { ano, mes, dia, chave };
}

const bissexto = (ano: number) => (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;

/** Faz aniversário neste dia? 29/02 comemora no 28/02 quando o ano não é bissexto. */
export function fazAniversario(a: { dia: number; mes: number }, hoje: { ano: number; mes: number; dia: number }): boolean {
  if (a.mes === 2 && a.dia === 29 && !bissexto(hoje.ano)) return hoje.mes === 2 && hoje.dia === 28;
  return a.mes === hoje.mes && a.dia === hoje.dia;
}

/** Dias até o próximo aniversário (0 = hoje). */
export function diasAte(a: { dia: number; mes: number }, hoje: { ano: number; mes: number; dia: number }): number {
  const base = Date.UTC(hoje.ano, hoje.mes - 1, hoje.dia);
  for (let n = 0; n <= 366; n++) {
    const d = new Date(base + n * 86_400_000);
    if (fazAniversario(a, { ano: d.getUTCFullYear(), mes: d.getUTCMonth() + 1, dia: d.getUTCDate() })) return n;
  }
  return 366;
}

export const dataEmTexto = (a: { dia: number; mes: number }) => `${a.dia} de ${MESES[a.mes - 1]}`;

// ---------------- Telas ----------------

/** Painel fixo do 🎂・aniversários (montar-servidor). */
export function painelDeAniversarios(ctx: Ctx): Payload {
  return cartao("central", [
    texto(`-# Ninguém faz aniversário sozinho por aqui ${kaomoji("amor", "aniv")}`),
    divisoria(),
    secao("🎂", "Como funciona", galhos([
      "Clique em **Marcar meu aniversário** e escolha o **dia e o mês** (o ano não)",
      "À **meia-noite** (horário de Brasília) a cidade te parabeniza aqui",
      `Você ganha ${ctx.r("aniversariante")} por **24 horas**`,
      "Todo dia **1º** sai a lista dos aniversariantes do mês",
    ])),
    texto(`${DIVISORIAS.brilho}\n⚠️ É o aniversário **seu, da pessoa**, não o do personagem.\n⚠️ Só dá para marcar **uma vez**: confira antes de enviar. Errou? Abra um ticket no suporte.`),
    divisoria(),
    linha(
      botao({ id: "aniv:marcar", rotulo: "Marcar meu aniversário", emoji: "🎂", estilo: ButtonStyle.Primary }),
      botao({ id: "aniv:proximos", rotulo: "Próximos aniversários", emoji: "📅" }),
    ),
  ], { banner: "aniversarios" });
}

async function telaEfemera(emoji: string, titulo: string, sub: string | null, filhos: Filho[], cor: "central" | "sucesso" | "aviso" = "central"): Promise<Payload> {
  const a = anexos();
  return cartao(cor, [tituloComIcone(await a.icone(emoji), emoji, titulo, sub, "brilho"), divisoria(), ...filhos], { anexos: a.lista, efemera: true });
}

// ---------------- Telas em imagem (src/ui/aniversario-imagem.ts, pedido do dono 27/11/2026) ----------------
// Calendário dos próximos, calendário do mês e o cartão de parabéns. Se o desenho falhar, sai a tela de texto antiga.

/** Nome e retrato de alguém no calendário: o do personagem (ficha); sem ficha, o nome no servidor e o 👤. */
async function pessoaDe(id: string, guild?: Guild | null): Promise<{ nome: string; foto: string | null }> {
  // Import na hora (como em comemorar): as fichas não precisam carregar com os aniversários.
  const { FICHAS, caminhoDaImagem } = await import("./ficha/dados.ts");
  const f = FICHAS.pegar(id);
  return { nome: f?.nome ?? guild?.members.cache.get(id)?.displayName ?? "alguém", foto: caminhoDaImagem(f?.aparencia) };
}

const comImagem = (png: Buffer, nome: string, alt: string) =>
  ({ filho: imagem(`attachment://${nome}`, alt.slice(0, 1000)), anexo: new AttachmentBuilder(png, { name: nome }) });

/** Lista dos próximos (efêmera): o calendário das próximas semanas em imagem. */
export async function telaProximos(todos: [string, Aniversario][], usuario: string, agora = new Date(), guild?: Guild | null): Promise<Payload> {
  const hoje = hojeEmBrasilia(agora);
  const meu = todos.find(([id]) => id === usuario)?.[1];
  try {
    const ordem = todos.map(([id, a]) => ({ id, a, n: diasAte(a, hoje) })).sort((x, y) => x.n - y.n);
    const pessoas = await Promise.all(ordem.map(async ({ id, a, n }) => ({ ...(await pessoaDe(id, guild)), em: n, data: dataEmTexto(a), voce: id === usuario })));
    const png = await desenharProximos(COR.central, { hoje, pessoas, total: todos.length, seu: meu ? dataEmTexto(meu) : null });
    const alt = `Próximos aniversários: ${pessoas.slice(0, 15).map((p) => `${p.nome} (${p.data})`).join(", ") || "ninguém marcou ainda"}`;
    const { filho, anexo } = comImagem(png, "aniversarios.webp", alt);
    return cartao("central", [filho], { anexos: [anexo], efemera: true });
  } catch (e) {
    console.error("Calendário de aniversários:", e);
  }
  const ordem = todos.map(([id, a]) => ({ id, a, n: diasAte(a, hoje) })).sort((x, y) => x.n - y.n).slice(0, 15);
  const linhas = ordem.map(({ id, a, n }) => `**${dataEmTexto(a)}** ・ <@${id}>${n === 0 ? " 🎉 **hoje!**" : n === 1 ? " ・ amanhã" : ` ・ em ${n} dias`}`);
  return telaEfemera("📅", "Próximos aniversários", `${todos.length} marcados na cidade`, [
    texto(linhas.length ? lista(linhas, "coracao") : "Ninguém marcou o aniversário ainda. Seja o primeiro!"),
    divisoria(),
    texto(meu ? `-# O seu: **${dataEmTexto(meu)}**.` : "-# Você ainda não marcou o seu: use **Marcar meu aniversário**."),
  ]);
}

/**
 * Cartão de parabéns no canal: o CARTÃO DE ANIVERSÁRIO em imagem (retrato, nome e o bolo) e a marcação. `foto`: o retrato
 * do personagem ou o avatar já baixado. Se o desenho falhar, sai o cartão antigo (banner e o avatar à direita).
 */
export async function cartaoDeParabens(usuario: string, nome: string, avatar: string | null, foto: Foto = null, agora = new Date()): Promise<Payload> {
  try {
    const png = await desenharParabens(COR.central, { nome, foto, data: dataEmTexto(hojeEmBrasilia(agora)) });
    const { filho, anexo } = comImagem(png, "parabens.webp", `Feliz aniversário, ${nome}! Hoje a cidade inteira comemora com você.`);
    return cartao("central", [
      filho,
      texto(`<@${usuario}> ganhou um dia só dele(a) ${kaomoji("animado", usuario)}`),
      texto(lista(["Mande os parabéns no chat geral ou na DM ♡", "Bolo, velas e um pedido: hoje vale tudo"], "coracao")),
      rodape("Que o novo ano seja cheio de pequenos momentos bons", "amor", usuario),
    ], { anexos: [anexo], modulo: "social" });
  } catch (e) {
    console.error("Cartão de parabéns:", e);
  }
  return cartao("central", [
    tituloComIcone(avatar, "🎂", `Feliz aniversário, ${nome}!`, "Hoje a cidade inteira comemora com você", "coracao",
      `<@${usuario}> ganhou um dia só dele(a) ${kaomoji("animado", usuario)}`),
    divisoria(),
    texto(lista(["Mande os parabéns no chat geral ou na DM ♡", "Bolo, velas e um pedido: hoje vale tudo"], "coracao")),
    rodape("Que o novo ano seja cheio de pequenos momentos bons", "amor", usuario),
  ], { banner: "aniversarios" });
}

/** Lista do mês (todo dia 1º): o calendário do mês em imagem. */
export async function cartaoDoMes(mes: number, doMes: [string, Aniversario][], ano = hojeEmBrasilia().ano, guild?: Guild | null): Promise<Payload> {
  try {
    const porDia = new Map<number, PessoaNoCalendario[]>();
    const nomes: string[] = [];
    for (const [id, a] of [...doMes].sort(([, x], [, y]) => x.dia - y.dia)) {
      // 29/02 em ano que não é bissexto: comemora no 28 (como o fazAniversario).
      const dia = a.mes === 2 && a.dia === 29 && !fazAniversario(a, { ano, mes: 2, dia: 29 }) ? 28 : a.dia;
      const p = await pessoaDe(id, guild);
      porDia.set(dia, [...(porDia.get(dia) ?? []), p]);
      nomes.push(`${a.dia} ${p.nome}`);
    }
    const png = await desenharMes(COR.central, { mes, ano, porDia, total: doMes.length });
    const { filho, anexo } = comImagem(png, "aniversarios-mes.webp", `Aniversariantes de ${MESES[mes - 1]}: ${nomes.join(", ") || "ninguém"}`);
    return cartao("central", [filho, rodape("Marque o seu pelos botões do painel", "fofo", `mes-${mes}`)], { anexos: [anexo], modulo: "social" });
  } catch (e) {
    console.error("Calendário do mês:", e);
  }
  const linhas = doMes.sort(([, a], [, b]) => a.dia - b.dia).map(([id, a]) => `**${a.dia}** ・ <@${id}>`);
  const mostrar = linhas.slice(0, 80);
  const an = anexos();
  return cartao("central", [
    tituloComIcone(await an.icone("📅"), "📅", `Aniversariantes de ${MESES[mes - 1]}`, `${linhas.length} na cidade este mês`, "brilho"),
    divisoria(),
    texto(mostrar.length ? lista(mostrar, "coracao") + (linhas.length > mostrar.length ? `\n-# e mais ${linhas.length - mostrar.length}` : "") : "Ninguém marcou aniversário neste mês. Ainda dá tempo!"),
    rodape("Marque o seu pelos botões do painel", "fofo", `mes-${mes}`),
  ], { anexos: an.lista });
}

// ---------------- Botões e formulário ----------------

const efemera = (tipo: "sucesso" | "aviso" | "erro" | "info" | "bloqueio", frase: string) => cartao("aviso", [aviso(tipo, frase)], { efemera: true });

function formulario(): ModalBuilder {
  const mes = new StringSelectMenuBuilder()
    .setCustomId("mes")
    .setPlaceholder("Escolha o mês")
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(opcoesDeMenu(MESES.map((m, i) => ({ valor: String(i + 1), rotulo: m[0]!.toUpperCase() + m.slice(1) }))));
  const dia = new TextInputBuilder().setCustomId("dia").setStyle(TextInputStyle.Short).setMinLength(1).setMaxLength(2).setRequired(true).setPlaceholder("Ex.: 25");
  return new ModalBuilder()
    .setCustomId("anivform")
    .setTitle("Meu aniversário (o seu, não do personagem)")
    .addLabelComponents(
      new LabelBuilder().setLabel("Mês").setDescription("O SEU aniversário, da pessoa. Só dá para marcar uma vez.").setStringSelectMenuComponent(mes),
      new LabelBuilder().setLabel("Dia").setDescription("Só o número. O ano não precisa.").setTextInputComponent(dia),
    );
}

/** Já marcou: não troca (pedido do dono). Só a equipe libera, com /admin aniversario remover. */
const jaMarcou = (a: Aniversario) =>
  efemera("bloqueio", `Você já marcou o seu aniversário: **${dataEmTexto(a)}**. Ele não pode ser trocado; se errou, abra um ticket no suporte.`);

/** Trata `aniv:*` e o formulário `anivform`. Devolve true se era deste sistema. */
export async function tratarAniversario(i: Interaction): Promise<boolean> {
  if (i.isButton() && i.customId.startsWith("aniv:")) {
    await cliqueNoBotao(i as ButtonInteraction, i.customId.split(":")[1]!);
    return true;
  }
  if (i.isModalSubmit() && i.customId === "anivform") {
    await formularioEnviado(i);
    return true;
  }
  return false;
}

async function cliqueNoBotao(i: ButtonInteraction, acao: string) {
  const meu = ANIVERSARIOS.pegar(i.user.id);
  if (acao === "marcar") return void (await (meu ? i.reply(jaMarcou(meu)) : i.showModal(formulario())));
  if (acao === "proximos") return void (await i.reply(await telaProximos(ANIVERSARIOS.todos(), i.user.id, new Date(), i.guild)));
  // "tirar" (botão de versões antigas do painel): não existe mais; marcar é uma vez só.
  if (acao === "tirar") return void (await i.reply(meu ? jaMarcou(meu) : efemera("info", "Você ainda não marcou o seu aniversário.")));
}

/** Ano da última comemoração de quem tirou o aniversário (para não comemorar duas vezes). */
const ANOS = colecao<{ ano: number }>("aniversarios-anos");

async function formularioEnviado(i: ModalSubmitInteraction) {
  const mes = Number(i.fields.getStringSelectValues("mes")[0]);
  const v = validarData(i.fields.getTextInputValue("dia"), mes);
  if (!v.ok) return void (await i.reply(efemera("erro", v.erro)));
  // Dois formulários abertos ao mesmo tempo: vale só o primeiro.
  const antes = ANIVERSARIOS.pegar(i.user.id);
  if (antes) return void (await i.reply(jaMarcou(antes)));
  const comemoradoEm = ANOS.pegar(i.user.id)?.ano;
  const novo: Aniversario = { ...v.valor, marcadoEm: new Date().toISOString(), ...(comemoradoEm ? { comemoradoEm } : {}) };
  ANIVERSARIOS.gravar(i.user.id, novo);
  const hoje = hojeEmBrasilia();
  const ehHoje = fazAniversario(novo, hoje) && comemoradoEm !== hoje.ano;
  await i.reply(await telaEfemera("🎂", "Anotado!", dataEmTexto(novo), [
    aviso("sucesso", ehHoje
      ? "É **hoje**! Parabéns, a cidade já vai comemorar com você."
      : `À meia-noite do dia **${dataEmTexto(novo)}** (horário de Brasília), a cidade comemora com você.`),
  ], "sucesso"));
  // Marcou no próprio dia: comemora agora (uma vez por ano, então não tem como abusar).
  if (ehHoje && i.guild) await comemorar(i.guild, i.user.id, hoje.ano).catch((e) => console.error("Aniversário:", e));
}

// ---------------- Rotina (meia-noite de Brasília e dia 1º) ----------------

async function canalDeAniversarios(guild: Guild) {
  const id = lerEstado().canais.aniversarios;
  const c = id ? await guild.channels.fetch(id).catch(() => null) : null;
  return c?.isSendable() ? c : null;
}

/** Parabéns + cargo de 24 h para uma pessoa. */
async function comemorar(guild: Guild, usuario: string, ano: number): Promise<boolean> {
  const a = ANIVERSARIOS.pegar(usuario);
  if (!a || a.comemoradoEm === ano) return false;
  const membro = await guild.members.fetch(usuario).catch(() => null);
  if (!membro) return false; // saiu do servidor: fica marcado para quando voltar
  ANIVERSARIOS.gravar(usuario, { ...a, comemoradoEm: ano });
  const cargo = lerEstado().cargos.aniversariante;
  if (cargo) {
    await membro.roles.add(cargo).catch((e) => console.error("Cargo de aniversariante:", e));
    const ctl = CONTROLE.pegar("estado") ?? { dia: hojeEmBrasilia().chave, comCargo: [] };
    if (!ctl.comCargo.includes(usuario)) CONTROLE.gravar("estado", { ...ctl, comCargo: [...ctl.comCargo, usuario] });
  }
  // Import na hora: o celular depende da mochila e das fichas, que não precisam carregar com os aniversários.
  const { publicarNoticia } = await import("./celular/dados.ts");
  const { FICHAS, caminhoDaImagem } = await import("./ficha/dados.ts");
  const nome = FICHAS.pegar(usuario)?.nome ?? membro.displayName;
  publicarNoticia({ titulo: "🎂 Aniversário", texto: `Hoje é aniversário de **${nome}**! Mande os parabéns ♡`, tipo: "auto" });
  const canal = await canalDeAniversarios(guild);
  const avatar = membro.displayAvatarURL({ extension: "png", size: 256 });
  // O retrato do cartão: o do personagem; sem ficha, o avatar do Discord (baixado; falhou, sai o 👤).
  const foto = caminhoDaImagem(FICHAS.pegar(usuario)?.aparencia) ?? await baixar(avatar);
  await canal?.send({ ...(await cartaoDeParabens(usuario, nome, avatar, foto)), allowedMentions: { users: [usuario] } });
  return true;
}

/** Baixa uma imagem (o avatar) com prazo curto; null se não der. */
async function baixar(url: string): Promise<Buffer | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

/**
 * Roda ao ligar e de 10 em 10 minutos. Na virada do dia (Brasília): tira o cargo de ontem,
 * comemora quem faz aniversário hoje e, no dia 1º, posta a lista do mês. Bot desligado à
 * meia-noite? Comemora quando voltar, no mesmo dia.
 */
export async function rodarAniversarios(client: Client): Promise<void> {
  const guildId = process.env.DISCORD_GUILD_ID;
  const guild = guildId ? await client.guilds.fetch(guildId).catch(() => null) : null;
  if (!guild) return;
  const hoje = hojeEmBrasilia();
  const ctl = CONTROLE.pegar("estado");
  if (ctl?.dia === hoje.chave) return;

  // Virou o dia: o cargo de ontem sai.
  const cargo = lerEstado().cargos.aniversariante;
  for (const id of ctl?.comCargo ?? []) {
    const m = cargo ? await guild.members.fetch(id).catch(() => null) : null;
    if (m && cargo) await m.roles.remove(cargo).catch(() => {});
  }
  CONTROLE.gravar("estado", { dia: hoje.chave, comCargo: [] });

  for (const [id, a] of ANIVERSARIOS.todos()) {
    if (fazAniversario(a, hoje)) await comemorar(guild, id, hoje.ano).catch((e) => console.error("Aniversário:", e));
  }
  if (hoje.dia === 1) {
    const canal = await canalDeAniversarios(guild);
    const doMes = ANIVERSARIOS.todos().filter(([, a]) => a.mes === hoje.mes);
    await canal?.send(await cartaoDoMes(hoje.mes, doMes, hoje.ano, guild)).catch((e) => console.error("Lista do mês:", e));
  }
}

// ---------------- /admin aniversario ----------------

/** Para a equipe: tira o aniversário de alguém (ex.: data falsa). */
export function removerAniversario(usuario: string): Aniversario | null {
  const a = ANIVERSARIOS.pegar(usuario);
  if (a) {
    ANIVERSARIOS.apagar(usuario);
    if (a.comemoradoEm) ANOS.gravar(usuario, { ano: a.comemoradoEm });
  }
  return a;
}


/** A equipe define (ou corrige) a data de alguém. Guarda o ano da última comemoração: sem parabéns em dobro. */
export function definirAniversario(usuario: string, dia: number, mes: number): { antes: Aniversario | null; depois: Aniversario } {
  const antes = ANIVERSARIOS.pegar(usuario);
  const comemoradoEm = antes?.comemoradoEm ?? ANOS.pegar(usuario)?.ano;
  const depois = ANIVERSARIOS.gravar(usuario, { dia, mes, marcadoEm: new Date().toISOString(), ...(comemoradoEm ? { comemoradoEm } : {}) });
  return { antes, depois };
}
