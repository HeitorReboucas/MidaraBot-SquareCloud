// Telas do 💼 TRABALHO (MidaraJobs), pelo /celular → 💼 (só no celular, pedido do dono). Imagens próprias
// (src/ui/trabalho-imagem.ts): o CRACHÁ de quem trabalha e o CARTAZ de cada vaga, na cor do cargo de
// cor do jogador. As regras ficam em src/sistemas/empregos.ts.
//
// IDs: trab:<abrir|jobs|vagas|ponto|encerrar|demissao|demitir> | trab:empresa (menu)
//      trab:vaga:<empresa> | trab:candidatar:<empresa> | trab:contratar:<empresa> (começa a entrevista)
//      mg:* e o formulário "mgform": o MINIGAME do ponto e da entrevista (src/sistemas/minigames/).

import {
  AttachmentBuilder, ButtonStyle, MessageFlags, type ButtonInteraction, type Interaction, type MessageComponentInteraction, type ModalSubmitInteraction,
  type StringSelectMenuInteraction,
} from "discord.js";
import { lerEstado } from "../data/estado.ts";
import { EMPRESAS, empresaPorId, gruposDeEmpresas, type Empresa } from "../data/empresas.ts";
import { ATRIBUTOS } from "../data/racas.ts";
import { aviso, botao, cartao, divisoria, edicao, imagem, linha, menu, rodape, texto, tituloComIcone, type Payload, type TipoAviso } from "../ui/container.ts";
import { anexos } from "../ui/icone.ts";
import { desenharCartaz, desenharCracha } from "../ui/trabalho-imagem.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import {
  CARREIRAS, MINIMO_DO_TURNO, baterPonto, cargosDe, ehCeo, contratar, desligar, empregoDe, encerrarTurno, entrevistouHoje, marcarEntrevista, podeContratar,
  requisitos, resultadoDoPonto, temCelular, vagasLivres,
} from "./empregos.ts";
import {
  PARTIDAS, RESULTADOS, guardarEscolha, iniciarPartida, jogoDa, passouNaEntrevista, responder, type Andamento, type Resposta,
} from "./minigames/motor.ts";
import { telaDoMinigame, vantagemDoAtributo } from "./minigames/tela.ts";
import { caminhoDaImagem, FICHAS } from "./ficha/dados.ts";
import { racaPorChave } from "../data/racas.ts";
import { ienes, retratoDe } from "./mochila.ts";
import { enxergaCanal } from "./viagem.ts";

type Recado = { tipo: TipoAviso; frase: string };

const canalDe = (e: Empresa) => lerEstado().canais[e.canal];
// De outra cidade, vai pelo nome (o canal apareceria trancado).
const mencao = (e: Empresa, u: string) => (canalDe(e) && enxergaCanal(u, e.canal) ? `<#${canalDe(e)}>` : `**${e.nome}**`);

// ---------------- Sem emprego: MidaraJobs ----------------

/** A tela do trabalho de quem abre (crachá se tem emprego, MidaraJobs se não): o app do celular usa. */
export async function telaDoTrabalho(u: string, cor: number): Promise<Payload> {
  return empregoDe(u) ? telaEmprego(u, cor) : telaJobs(u);
}

async function telaJobs(u: string, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const celular = temCelular(u);
  const abertas = EMPRESAS.filter((e) => podeContratar(u, e).ok).length;
  return cartao("personagens", [
    tituloComIcone(await retratoDe(a, u, "💼"), "💼", "O que você quer fazer da vida?", "MidaraJobs, o app de vagas da cidade", "brilho",
      celular ? `-# **${abertas}** vaga(s) em que você já cumpre os requisitos` : "-# 📵 Precisa de um celular para abrir o app"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto([
      "**Como funciona**",
      "🎤 Para entrar, passe na **entrevista**: o minigame da empresa (1 tentativa por dia em cada uma)",
      `🕐 **Bata o ponto** (o minigame mexe no salário: de −20% a +30%) e faça RP no lugar do trabalho: com **${MINIMO_DO_TURNO}** caracteres, o turno vale`,
      "💴 O salário cai na sua **conta** do MiBank (/celular → 💳 MidaraPay)",
      "📈 Juntando turnos e cumprindo os requisitos, a **promoção** vem sozinha",
      "-# Um emprego por vez ・ 1 turno por dia ・ 14 dias sem turno e a vaga volta a abrir",
    ].join("\n")),
    rodape("Toda cidade precisa de gente trabalhando", "animado", u),
    divisoria(),
    !celular ? texto("-# O MidaraJobs é um app: com um 📱 celular na mochila, as vagas aparecem aqui.") : null,
    linha(botao({ id: "trab:vagas", rotulo: "Ver vagas", emoji: "📋", estilo: ButtonStyle.Primary, desativado: !celular })),
  ], { banner: "trabalho", anexos: a.lista, efemera: true, modulo: "sistema" });
}

async function telaVagas(u: string): Promise<Payload> {
  const a = anexos();
  const opcoes = (lista: Empresa[]) => lista.map((e) => {
    const ok = podeContratar(u, e).ok;
    const at = ATRIBUTOS.find((x) => x.chave === e.atributo)!;
    return {
      valor: e.id, rotulo: `${e.nome} (${vagasLivres(e, 0)} vaga(s))`.slice(0, 100), emoji: e.emoji,
      descricao: `${ok ? "✅ Você pode se candidatar" : "Requisitos ou vaga faltando"} ・ ${e.tipo === "publica" ? "Pública" : "Comércio"} ・ ${at.nome}`.slice(0, 100),
    };
  });
  return cartao("personagens", [
    tituloComIcone(await a.icone("📋"), "📋", "Vagas abertas", `${EMPRESAS.length} empresas na cidade`, "brilho", "-# Escolha uma para ver o cartaz: salário, vagas e requisitos"),
    divisoria(),
    // Em grupos de até 25 (o teto de um menu do Discord).
    ...gruposDeEmpresas().map((g) => menu(`trab:empresa:${g.id}`, g.rotulo, opcoes(g.lista))),
    linha(botao({ id: "trab:jobs", rotulo: "Voltar", emoji: "↩️" })),
  ], { anexos: a.lista, efemera: true, modulo: "sistema" });
}

async function telaVaga(u: string, e: Empresa, cor: number): Promise<Payload> {
  const cargos = cargosDe(e);
  const png = await desenharCartaz({
    empresa: e.nome, emoji: e.emoji, tipo: e.tipo === "publica" ? "Pública" : "Comércio", resumo: e.resumo, cor,
    cargos: cargos.map((c, n) => ({ nome: c.nome, salario: c.salario, vagasLivres: vagasLivres(e, n), vagas: c.vagas, requisitos: requisitos(u, e, n) })),
  });
  const pode = podeContratar(u, e);
  return cartao(cor, [
    texto(`## ${e.emoji} ${e.nome}\n-# Trabalha-se em ${mencao(e, u)} ・ entra-se como **${cargos[0].nome}**; os outros cargos vêm por promoção`),
    imagem("attachment://vaga.png", `Vagas de ${e.nome}`),
    divisoria(),
    pode.ok ? null : texto(`-# ${pode.erro}`),
    linha(
      botao({ id: `trab:candidatar:${e.id}`, rotulo: "Candidatar", emoji: "✍️", estilo: ButtonStyle.Success, desativado: !pode.ok }),
      botao({ id: "trab:vagas", rotulo: "Outras vagas", emoji: "↩️" }),
    ),
  ], { anexos: [new AttachmentBuilder(png, { name: "vaga.png" })], efemera: true });
}

async function telaConfirmar(u: string, e: Empresa): Promise<Payload> {
  const a = anexos();
  const c = cargosDe(e)[0];
  const jogo = jogoDa(e.id);
  const feita = entrevistouHoje(u, e.id);
  return cartao("personagens", [
    tituloComIcone(await a.icone(e.emoji), e.emoji, `Entrevista na ${e.nome}`, `Vaga de ${c.nome} ・ ${ienes(c.salario)} por turno`, "brilho"),
    divisoria(),
    texto([
      `🎤 **A entrevista é o minigame da empresa${jogo ? `: ${jogo.nome}` : ""}.**`,
      "3 rodadas com tempo. Para ser contratado(a), faça **Bom** (2 acertos) ou **Excelente** (3).",
      vantagemDoAtributo(e.id, FICHAS.pegar(u)?.atributos[e.atributo] ?? 1),
      "-# Uma tentativa por dia em cada empresa: começou, contou.",
    ].join("\n")),
    feita ? aviso("info", "Você já fez a entrevista daqui hoje. Volte amanhã!") : null,
    divisoria(),
    texto(`-# O trabalho acontece em ${mencao(e, u)}. Um emprego por vez: para trocar depois, peça demissão.`),
    linha(
      botao({ id: `trab:contratar:${e.id}`, rotulo: "Começar a entrevista", emoji: "🎤", estilo: ButtonStyle.Success, desativado: feita }),
      botao({ id: `trab:vaga:${e.id}`, rotulo: "Voltar", emoji: "↩️" }),
    ),
  ], { anexos: a.lista, efemera: true, modulo: "sistema" });
}

// ---------------- Com emprego: o crachá ----------------

export async function imagemDoCracha(u: string, cor: number): Promise<Buffer | null> {
  const emp = empregoDe(u);
  const f = FICHAS.pegar(u);
  const e = emp && empresaPorId(emp.empresa);
  if (!emp || !f || !e) return null;
  const cargos = cargosDe(e);
  const hoje = emp.turno
    ? `Turno aberto: ${emp.turno.caracteres} de ${MINIMO_DO_TURNO} caracteres`
    : emp.diaDoTurno === hojeEmBrasilia().chave ? "Turno de hoje feito ✓" : "Pode bater o ponto hoje";
  return desenharCracha({
    nome: f.nome, foto: caminhoDaImagem(f.aparencia), emojiSemFoto: racaPorChave(f.raca)?.emoji ?? "🌸",
    empresa: e.nome, emojiDaEmpresa: e.emoji, cargo: cargos[emp.cargo].nome,
    desde: new Date(emp.desde).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
    turnos: emp.turnos, salario: cargos[emp.cargo].salario, hoje,
    proximo: emp.cargo < cargos.length - 1 ? { nome: cargos[emp.cargo + 1]!.nome, turnos: cargos[emp.cargo + 1]!.reqTurnos } : null,
    xpProfissional: CARREIRAS.pegar(u)?.xp ?? 0, degrau: { n: emp.cargo + 1, total: cargos.length }, cor,
  });
}

async function telaEmprego(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const emp = empregoDe(u);
  const e = emp && empresaPorId(emp.empresa);
  const png = await imagemDoCracha(u, cor);
  if (!emp || !e || !png) return telaJobs(u, recado);
  const feito = emp.diaDoTurno === hojeEmBrasilia().chave;
  const ponto = emp.turno?.nivel ? RESULTADOS[emp.turno.nivel] : null;
  return cartao(cor, [
    texto(`## 💼 ${e.nome}\n-# O trabalho acontece em ${mencao(e, u)}`),
    imagem("attachment://cracha.png", `Crachá de ${FICHAS.pegar(u)?.nome ?? ""}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(emp.turno
      ? `🕐 **Turno aberto.** Escreva RP em ${mencao(e, u)}; com **${MINIMO_DO_TURNO}** caracteres, encerre para receber.` +
        (ponto ? `\n${ponto.emoji} Ponto: **${ponto.nome}** (${bonusEmTexto(ponto.bonus)} no salário)` : "") + "\n-# Fecha sozinho em 3 h."
      : feito ? "✅ **Turno de hoje feito.** Volte amanhã!" : `🕐 Bata o ponto e faça RP em ${mencao(e, u)}.`),
    divisoria(),
    linha(
      emp.turno
        ? botao({ id: "trab:encerrar", rotulo: "Encerrar turno", emoji: "🏁", estilo: ButtonStyle.Success })
        : botao({ id: "trab:ponto", rotulo: "Bater ponto", emoji: "🕐", estilo: ButtonStyle.Primary, desativado: feito }),
      ...(ehCeo(emp) ? [botao({ id: "ceo:painel", rotulo: "Administrar", emoji: "👑", estilo: ButtonStyle.Success })] : []),
      botao({ id: "trab:demissao", rotulo: "Pedir demissão", emoji: "🚪", estilo: ButtonStyle.Danger }),
    ),
  ], { anexos: [new AttachmentBuilder(png, { name: "cracha.png" })], efemera: true });
}

async function telaDemissao(u: string): Promise<Payload> {
  const a = anexos();
  const e = empresaPorId(empregoDe(u)?.empresa);
  return cartao("personagens", [
    tituloComIcone(await a.icone("🚪"), "🚪", `Sair da ${e?.nome ?? "empresa"}?`, "Os turnos nela não voltam se você entrar de novo", "brilho"),
    divisoria(),
    aviso("aviso", "Você perde o cargo e os turnos desta empresa. O XP profissional e os salários pendentes continuam seus."),
    divisoria(),
    linha(
      botao({ id: "trab:demitir", rotulo: "Pedir demissão", emoji: "🚪", estilo: ButtonStyle.Danger }),
      botao({ id: "trab:jobs", rotulo: "Cancelar", emoji: "↩️" }),
    ),
  ], { anexos: a.lista, efemera: true, modulo: "sistema" });
}

// ---------------- Cliques ----------------

/** Trata `trab:*`. Sempre no trabalho de QUEM CLICOU. Devolve true se era nosso. */
export async function tratarTrabalho(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (id === "mgform" && i.isModalSubmit()) return void (await respostaDoFormulario(i)), true;
  if (id.startsWith("mg:") && (i.isButton() || i.isStringSelectMenu())) return void (await cliqueNoMinigame(i)), true;
  if (!id.startsWith("trab:") || !(i.isButton() || i.isStringSelectMenu())) return false;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) {
    await i.reply(cartao("aviso", [aviso("info", "Você ainda não tem ficha aprovada.")], { efemera: true, modulo: "sistema" }));
    return true;
  }
  // As telas com imagem levam um instante: confirma o clique antes (limite de 3 s).
  if (id === "trab:abrir") await i.deferReply({ flags: MessageFlags.Ephemeral });
  else await i.deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const mostrar = async (p: Payload) => void (await i.editReply(edicao(p)));
  const [, acao = "", arg = ""] = id.split(":");
  if (i.isStringSelectMenu()) await escolheuEmpresa(i, cor);
  else await clique(i as ButtonInteraction, acao, arg, cor, mostrar);
  return true;
}

async function escolheuEmpresa(i: StringSelectMenuInteraction, cor: number) {
  const e = empresaPorId(i.values[0]);
  await i.editReply(edicao(e ? await telaVaga(i.user.id, e, cor) : await telaVagas(i.user.id)));
}

async function clique(i: ButtonInteraction, acao: string, arg: string, cor: number, mostrar: (p: Payload) => Promise<void>) {
  const u = i.user.id;
  const inicio = async (recado?: Recado) => mostrar(empregoDe(u) ? await telaEmprego(u, cor, recado) : await telaJobs(u, recado));
  switch (acao) {
    case "abrir": case "jobs": return inicio();
    case "vagas": return mostrar(temCelular(u) ? await telaVagas(u) : await telaJobs(u, { tipo: "info", frase: "Precisa de um celular na mochila." }));
    case "vaga": { const e = empresaPorId(arg); return mostrar(e ? await telaVaga(u, e, cor) : await telaVagas(u)); }
    case "candidatar": { const e = empresaPorId(arg); return mostrar(e ? await telaConfirmar(u, e) : await telaVagas(u)); }
    case "contratar": {
      // Começa a ENTREVISTA (o minigame); contrata só no fim, se passar.
      const e = empresaPorId(arg);
      const pode = e ? podeContratar(u, e) : { ok: false as const, erro: "Empresa desconhecida." };
      if (!pode.ok) return inicio({ tipo: "erro", frase: pode.erro });
      if (entrevistouHoje(u, arg)) return inicio({ tipo: "info", frase: "Você já fez a entrevista daqui hoje. Volte amanhã!" });
      marcarEntrevista(u, arg);
      const p = iniciarPartida(u, arg, "entrevista");
      if (!p) return inicio({ tipo: "erro", frase: "Essa empresa ainda não tem entrevista." });
      return mostrar(await telaDoMinigame(p, cor));
    }
    case "ponto": {
      const r = baterPonto(u);
      if (!r.ok) return inicio({ tipo: "erro", frase: r.erro });
      const p = iniciarPartida(u, empregoDe(u)!.empresa, "turno");
      return p ? mostrar(await telaDoMinigame(p, cor)) : inicio({ tipo: "sucesso", frase: "Ponto batido! Faça RP no seu trabalho." });
    }
    case "encerrar": {
      const r = encerrarTurno(u);
      if (!r.ok) return inicio({ tipo: "erro", frase: r.erro });
      if (!r.valido) return inicio({ tipo: "aviso", frase: `O turno não valeu: ${r.caracteres} de ${MINIMO_DO_TURNO} caracteres de RP. Ele não gastou o seu dia: bata o ponto de novo.` });
      const ponto = r.nivel && r.salario !== r.base ? ` (${ienes(r.base)} ${bonusEmTexto(RESULTADOS[r.nivel].bonus)} do ponto)` : "";
      const pago = r.pago ? `${ienes(r.salario)}${ponto} na sua conta.` : `${ienes(r.salario)}${ponto} ficaram pendentes (o caixa está vazio); caem assim que entrar dinheiro.`;
      return inicio({ tipo: "sucesso", frase: `Turno feito! ${pago}${r.promovidoPara ? ` 🎉 Promoção: agora você é **${r.promovidoPara}**!` : ""}` });
    }
    case "demissao": return mostrar(await telaDemissao(u));
    case "demitir": {
      const antes = desligar(u);
      return mostrar(await telaJobs(u, antes ? { tipo: "info", frase: `Você saiu da ${empresaPorId(antes.empresa)?.nome}.` } : undefined));
    }
  }
}

const bonusEmTexto = (b: number) => (b > 0 ? `+${Math.round(b * 100)}%` : b < 0 ? `−${Math.round(-b * 100)}%` : "±0%");

// ---------------- Minigame (ponto e entrevista) ----------------

/** Botões e menus do minigame (mg:*). O mg:f abre o formulário, então não pode adiar a resposta. */
async function cliqueNoMinigame(i: MessageComponentInteraction): Promise<void> {
  const u = i.user.id;
  const p = PARTIDAS.pegar(u);
  const jogo = p && jogoDa(p.empresa);
  if (i.customId === "mg:f") {
    if (p && jogo?.formulario) return void (await i.showModal(jogo.formulario(p.dados)));
  }
  await i.deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const [, tipo = "", arg = ""] = i.customId.split(":");
  let r: Resposta | null = null;
  if (tipo === "b") r = { tipo: "botao", valor: arg };
  else if (tipo === "s" && i.isStringSelectMenu()) r = { tipo: "menu", valores: { s: i.values } };
  else if (tipo === "ok" && p) r = { tipo: "menu", valores: Object.fromEntries(Object.entries(p.escolhas).map(([k, v]) => [k, [v]])) };
  else if (tipo === "m" && i.isStringSelectMenu()) {
    const nova = guardarEscolha(u, arg, i.values[0] ?? "");
    if (nova) return void (await i.editReply(edicao(await telaDoMinigame(nova, cor))));
  }
  await seguir(i, r ? responder(u, r) : { estado: "sem-partida" }, cor);
}

async function respostaDoFormulario(i: ModalSubmitInteraction): Promise<void> {
  await i.deferUpdate();
  const campos: Record<string, string | readonly string[]> = {};
  for (const [id, f] of i.fields.fields) campos[id] = "values" in f && f.values ? [...f.values] : "value" in f ? String(f.value ?? "") : "";
  await seguir(i, responder(i.user.id, { tipo: "form", campos }), await corDoUsuario(i.guild, i.user.id));
}

/** Depois de uma resposta: a próxima rodada, ou o fim (abre o turno com bônus / contrata). */
async function seguir(i: MessageComponentInteraction | ModalSubmitInteraction, a: Andamento, cor: number): Promise<void> {
  const u = i.user.id;
  const mostrar = async (p: Payload) => void (await i.editReply(edicao(p)));
  const inicio = async (recado: Recado) => mostrar(empregoDe(u) ? await telaEmprego(u, cor, recado) : await telaJobs(u, recado));
  if (a.estado === "sem-partida") return inicio({ tipo: "info", frase: "Esse minigame já acabou." });
  if (a.estado === "continua") {
    const tipo = a.recado?.startsWith("Certo") ? "sucesso" : a.recado?.includes("outra chance") ? "aviso" : "erro";
    return mostrar(await telaDoMinigame(a.partida, cor, a.recado ? { tipo, frase: a.recado } : undefined));
  }
  const res = RESULTADOS[a.nivel];
  const placar = `${res.emoji} **${res.nome}** (${a.acertos}/3)`;
  const e = empresaPorId(a.empresa);
  if (a.modo === "turno") {
    if (!resultadoDoPonto(u, a.nivel)) return inicio({ tipo: "info", frase: `${placar}, mas o turno já tinha fechado.` });
    return inicio({ tipo: a.nivel === "mal" ? "aviso" : "sucesso", frase: `${placar} no ponto: o salário deste turno fica com **${bonusEmTexto(res.bonus)}**. Agora faça RP em ${e ? mencao(e, u) : "seu trabalho"}.` });
  }
  if (!passouNaEntrevista(a.nivel)) return inicio({ tipo: "aviso", frase: `${placar} na entrevista: não foi dessa vez. Precisa de **Bom** ou mais; tente de novo amanhã.` });
  const r = contratar(u, a.empresa);
  return inicio(r.ok
    ? { tipo: "sucesso", frase: `${placar} na entrevista: contratado(a) na **${e?.nome}**! Bata o ponto quando for trabalhar.` }
    : { tipo: "erro", frase: `${placar} na entrevista, mas: ${r.erro}` });
}
