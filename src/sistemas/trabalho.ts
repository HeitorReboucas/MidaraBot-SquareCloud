// Telas do 💼 TRABALHO (MiJobs), pelo /celular → 💼 (só no celular, pedido do dono). Imagens próprias
// (src/ui/trabalho-imagem.ts): o CRACHÁ de quem trabalha e o CARTAZ de cada vaga, na cor do cargo de
// cor do jogador. As regras ficam em src/sistemas/empregos.ts.
//
// IDs: trab:<abrir|jobs|vagas> | trab:<ponto|encerrar|demissao|demitir|ver>:<principal|meio> | trab:empresa (menu)
//      Dois empregos no máximo (pedido do dono): o segundo é de MEIO PERÍODO (metade do salário, turno de 150 caracteres).
//      trab:vaga:<empresa> | trab:candidatar:<empresa> | trab:contratar:<empresa> (começa a entrevista)
//      mg:* e o formulário "mgform": o MINIGAME do ponto e da entrevista (src/sistemas/minigames/).

import { comAtalhoDoGuia } from "../guias/atalho.ts";
import { segundosDoEscritorio } from "./casa-efeitos.ts";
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
import { desenharLista, linhasDaLista } from "../ui/apps-imagem.ts";
import { CIDADES, ESCOLAS } from "../data/cidades.ts";
import { barraDoApp, horaDeBrasilia, inicioValido, navegacao, rolagem } from "./celular/nav.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import {
  CARGO_MAXIMO_MEIO, CARREIRAS, FATOR_MEIO_PERIODO, baterPonto, bonusDoPlacar, cargosDe, ehCeo, contratar, desligar, empregoDe, encerrarTurno, entrevistouHoje,
  liberarOutraEntrevista, marcarEntrevista, minimoDoTurno, passaNaEntrevista, podeContratar, podeTentarDeNovo, requisitos, resultadoDoPonto, temCelular,
  tentativasPorDia, turnoAberto, turnosPedidos, vagasLivres, type Vaga,
  faltaParaEntrar,
} from "./empregos.ts";
import { podeUsarNaSemana, temEspecial } from "./especiais.ts";
import {
  PARTIDAS, RESULTADOS, dificuldadeDoCargo, donoDoJogo, guardarEscolha, iniciarPartida, jogoDa, responder, type Andamento, type Resposta,
} from "./minigames/motor.ts";
import { impedimento } from "./necessidades.ts";
import { telaDoMinigame, tirarLance, vantagemDoAtributo } from "./minigames/tela.ts";
import { caminhoDaImagem, FICHAS } from "./ficha/dados.ts";
import { racaPorChave } from "../data/racas.ts";
import { ienes, retratoDe } from "./mochila.ts";
import { enxergaCanal } from "./viagem.ts";
import { estudando } from "./estudos-dados.ts";
import { fimDoEstudo, linhaDosEstudos } from "./estudos-telas.ts";
import { servirPrato } from "./casa.ts";
import { resultadoDaLicenca } from "./equipamento.ts";
import { resultadoDoTreino } from "./artes-marciais.ts";
import { TECNICAS } from "../data/artes-marciais.ts";
import { telaDoPratoPronto } from "./casa-telas.ts";
import { atributoDe } from "./acessorios-dados.ts";
import { BONUS_DO_OPCIONAL, LAZERES, XP_DA_DIVERSAO, premioDaDiversao, telaDoPlacar } from "./lazer.ts";
import { JOGOS_DE_ESTUDO } from "./minigames/jogos-estudo.ts";

type Recado = { tipo: TipoAviso; frase: string };

const canalDe = (e: Empresa) => lerEstado().canais[e.canal];
// De outra cidade, vai pelo nome (o canal apareceria trancado).
const mencao = (e: Empresa, u: string) => (canalDe(e) && enxergaCanal(u, e.canal) ? `<#${canalDe(e)}>` : `**${e.nome}**`);

/** Candidatar-se agora é para qual vaga: a principal, ou o meio período de quem já trabalha ou estuda (estudante é a principal). */
const vagaNova = (u: string): Vaga => (empregoDe(u) || estudando(u) ? "meio" : "principal");
/** O botão dos 🎓 Estudos (src/sistemas/estudos-telas.ts). */
const botaoEstudos = () => botao({ id: "est:abrir", rotulo: "Estudos", emoji: "🎓" });
const ehVaga = (x: string): x is Vaga => x === "principal" || x === "meio";

// ---------------- Sem emprego: MiJobs ----------------

/** A tela do trabalho de quem abre (crachá se tem emprego, MiJobs se não): o app do celular usa. */
async function telaDoTrabalhoSemAtalho(u: string, cor: number, recado?: Recado, v: Vaga = "principal"): Promise<Payload> {
  // A vaga pedida; senão o principal; senão o meio período (o estudante só tem ele); senão as vagas.
  const vaga: Vaga | null = empregoDe(u, v) ? v : empregoDe(u) ? "principal" : empregoDe(u, "meio") ? "meio" : null;
  return vaga ? telaEmprego(u, cor, recado, vaga) : telaJobs(u, cor, recado);
}

const cidadeDa = (e: Empresa) => [...CIDADES, ...ESCOLAS].find((c) => c.chave === e.canal.split("_")[0])?.nome ?? "";
const png = (b: Buffer, nome = "app.png") => [new AttachmentBuilder(b, { name: nome })];
/** Uma empresa na lista do app: salário de entrada, cidade, atributo; contorno se você já pode entrar. */
function linhaDaEmpresa(u: string, e: Empresa) {
  const ok = podeContratar(u, e, vagaNova(u)).ok;
  const c = cargosDe(e)[0]!;
  const at = ATRIBUTOS.find((x) => x.chave === e.atributo);
  const salario = Math.round(c.salario * (vagaNova(u) === "meio" ? FATOR_MEIO_PERIODO : 1));
  return {
    emoji: e.emoji, titulo: e.nome, destaque: ok, apagada: !vagasLivres(e, 0),
    sub: ok
      ? `Você pode entrar ・ ${cidadeDa(e)} ・ ${at?.nome ?? ""} ・ ${vagasLivres(e, 0)} vaga(s)`
      : `${faltaParaEntrar(u, e).texto ? `Falta: ${faltaParaEntrar(u, e).texto}` : "Sem vaga ou orçamento agora"} ・ ${cidadeDa(e)}`,
    direita: ienes(salario), corDireita: "#3F8F5A",
  };
}

/**
 * 💼 MiJobs sem emprego: UMA tela (pedido do dono, 01/12/2026: a inicial era só o começo da "Ver todas as vagas"). Todas as vagas,
 * as que você já pode primeiro (com contorno) e depois pelo salário, o menu que abre o cartaz, a rolagem e como funciona.
 */
async function telaJobs(u: string, cor: number, recado?: Recado, inicio = 0): Promise<Payload> {
  const celular = temCelular(u);
  const opcoes = (lista: Empresa[]) => lista.map((e) => {
    const ok = podeContratar(u, e, vagaNova(u)).ok;
    const at = ATRIBUTOS.find((x) => x.chave === e.atributo)!;
    return {
      valor: e.id, rotulo: `${e.nome} (${vagasLivres(e, 0)} vaga(s))`.slice(0, 100), emoji: e.emoji,
      descricao: `${ok ? "✅ Você pode se candidatar" : faltaParaEntrar(u, e).texto ? `Falta: ${faltaParaEntrar(u, e).texto}` : "Sem vaga ou orçamento agora"} ・ ${at.nome}`.slice(0, 100),
    };
  });
  // Primeiro as que você já pode (pelo salário); depois as mais PERTO dos seus requisitos (pedido do dono, 01/12/2026: o iniciante
  // acha o trabalho mais próximo), e no empate o salário.
  const pode = (e: Empresa) => podeContratar(u, e, vagaNova(u)).ok;
  const peso = new Map(EMPRESAS.map((e) => [e.id, faltaParaEntrar(u, e).peso]));
  const todas = [...EMPRESAS].sort((a, b) => Number(pode(b)) - Number(pode(a)) || peso.get(a.id)! - peso.get(b.id)! || cargosDe(b)[0]!.salario - cargosDe(a)[0]!.salario);
  const abertas = todas.filter(pode).length;
  const janela = linhasDaLista({ rotulo: true, frase: true });
  const i = inicioValido(inicio, todas.length, janela);
  const meio = vagaNova(u) === "meio";
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MiJobs", emoji: "💼" }, meio ? "Vagas de meio período" : "O que você quer fazer da vida?", {
    frase: meio
      ? `Seu segundo emprego: metade do salário, turno de ${minimoDoTurno("meio", u)} caracteres e no máximo o 2º cargo.`
      : `${abertas ? `${abertas} vaga(s) para você agora (com contorno)` : "Ainda nenhuma vaga para você"}; depois, as mais perto dos seus requisitos. O salário é por turno.`,
    rotulo: `Empresas ・ ${i + 1}-${Math.min(todas.length, i + janela)} de ${todas.length}`,
    linhas: todas.slice(i, i + janela).map((e) => linhaDaEmpresa(u, e)),
    posicao: { inicio: i, total: todas.length },
  });
  return cartao(cor, [
    imagem("attachment://app.png", "MiJobs"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto([
      `🎤 Para entrar, passe na **entrevista** (o minigame da empresa, 1 tentativa por dia em cada) ・ 🕐 **Bata o ponto** e faça RP no lugar do trabalho: com **${minimoDoTurno("principal", u)}** caracteres, o turno vale e o salário cai na conta.`,
      `-# A promoção vem sozinha ・ até dois empregos (o segundo de meio período: metade do salário, ${minimoDoTurno("meio", u)} caracteres) ・ 14 dias sem turno e a vaga volta a abrir`,
    ].join("\n")),
    estudando(u) ? texto(`-# 🎓 ${linhaDosEstudos(u)} ・ estudante trabalha só de meio período`) : null,
    !celular ? texto("-# O MiJobs é um app: com um 📱 celular na mochila, dá para abrir o cartaz de cada vaga.") : null,
    // Em grupos de até 25 (o teto de um menu do Discord).
    ...(celular ? gruposDeEmpresas().map((g) => menu(`trab:empresa:${g.id}`, g.rotulo, opcoes(g.lista))) : []),
    rolagem("trab:vagas", i, todas.length, janela, Math.max(1, janela - 2)),
    navegacao(null, botaoEstudos()),
  ], { anexos: png(img), efemera: true, modulo: "sistema" });
}

/** A rolagem da lista (`trab:vagas:<início>`) é a mesma tela. */
const telaVagas = (u: string, cor: number, inicio = 0) => telaJobs(u, cor, undefined, inicio);

async function telaVaga(u: string, e: Empresa, cor: number): Promise<Payload> {
  const cargos = cargosDe(e);
  const png = await desenharCartaz({
    empresa: e.nome, emoji: e.emoji, tipo: e.tipo === "publica" ? "Pública" : "Comércio", resumo: e.resumo, cor,
    cargos: cargos.map((c, n) => ({ nome: c.nome, salario: c.salario, vagasLivres: vagasLivres(e, n), vagas: c.vagas, requisitos: requisitos(u, e, n, 0, n === 0) })),
  });
  const pode = podeContratar(u, e, vagaNova(u));
  return cartao(cor, [
    texto(`## ${e.emoji} ${e.nome}\n-# Trabalha-se em ${mencao(e, u)} ・ entra-se como **${cargos[0].nome}**; os outros cargos vêm por promoção`),
    imagem("attachment://vaga.png", `Vagas de ${e.nome}`),
    divisoria(),
    pode.ok ? null : texto(`-# ${pode.erro}`),
    navegacao({ id: "trab:vagas", rotulo: "Vagas" },
      botao({ id: `trab:candidatar:${e.id}`, rotulo: "Candidatar", emoji: "✍️", estilo: ButtonStyle.Success, desativado: !pode.ok })),
  ], { anexos: [new AttachmentBuilder(png, { name: "vaga.png" })], efemera: true });
}

async function telaConfirmar(u: string, e: Empresa): Promise<Payload> {
  const a = anexos();
  const c = cargosDe(e)[0];
  const jogo = jogoDa(e.id);
  // Gastou as tentativas de hoje; o Destino (Alma Indomável, Anomalia do Mundo) ainda pode liberar mais uma.
  const feita = entrevistouHoje(u, e.id);
  const deNovo = feita && podeTentarDeNovo(u);
  const tentativas = tentativasPorDia(u);
  return cartao("economia", [
    barraDoApp("MiJobs", "entrevista"),
    tituloComIcone(await a.icone(e.emoji), e.emoji, `Entrevista na ${e.nome}`, `Vaga de ${c.nome} ・ ${ienes(c.salario)} por turno`, "brilho"),
    divisoria(),
    texto([
      `🎤 **A entrevista é o minigame da empresa${jogo ? `: ${jogo.nome}` : ""}.**`,
      temEspecial(u, "entrevista_raspando")
        ? "3 rodadas com tempo. Para ser contratado(a), basta **Raspando** (1 acerto): a Alma de um Rei abre portas."
        : "3 rodadas com tempo. Para ser contratado(a), faça **Bom** (2 acertos) ou **Excelente** (3).",
      vantagemDoAtributo(e.id, atributoDe(u, e.atributo), segundosDoEscritorio(u)),
      tentativas > 1 ? `-# ${tentativas} tentativas por dia em cada empresa (Abençoado pelo Destino): começou, contou.` : "-# Uma tentativa por dia em cada empresa: começou, contou.",
    ].join("\n")),
    feita ? aviso("info", deNovo ? "Você já fez a entrevista daqui hoje, mas o seu Destino deixa tentar mais uma vez (1 vez por semana)." : "Você já fez a entrevista daqui hoje. Volte amanhã!") : null,
    divisoria(),
    texto(vagaNova(u) === "meio"
      ? `-# Meio período em ${mencao(e, u)}: metade do salário (${ienes(Math.round(c.salario * FATOR_MEIO_PERIODO))} por turno), turno de ${minimoDoTurno("meio")} caracteres, até o 2º cargo.`
      : `-# O trabalho acontece em ${mencao(e, u)}. Depois, dá para ter um segundo emprego, de meio período.`),
    linha(botao({ id: `trab:contratar:${e.id}`, rotulo: deNovo ? "Tentar de novo" : "Começar a entrevista", emoji: "🎤", estilo: ButtonStyle.Success, desativado: feita && !deNovo })),
    navegacao({ id: `trab:vaga:${e.id}`, rotulo: "Voltar" }),
  ], { anexos: a.lista, efemera: true, modulo: "sistema" });
}

// ---------------- Com emprego: o crachá ----------------

export async function imagemDoCracha(u: string, cor: number, vaga: Vaga = "principal"): Promise<Buffer | null> {
  const emp = empregoDe(u, vaga);
  const f = FICHAS.pegar(u);
  const e = emp && empresaPorId(emp.empresa);
  if (!emp || !f || !e) return null;
  const cargos = cargosDe(e);
  const hoje = emp.turno
    ? `Turno aberto: ${emp.turno.caracteres} de ${minimoDoTurno(vaga, u)} caracteres`
    : emp.diaDoTurno === hojeEmBrasilia().chave ? "Turno de hoje feito ✓" : "Pode bater o ponto hoje";
  return desenharCracha({
    nome: f.nome, foto: caminhoDaImagem(f.aparencia), emojiSemFoto: racaPorChave(f.raca)?.emoji ?? "🌸",
    empresa: vaga === "meio" ? `${e.nome} ・ meio período` : e.nome, emojiDaEmpresa: e.emoji, cargo: cargos[emp.cargo]!.nome,
    desde: new Date(emp.desde).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
    turnos: emp.turnos, salario: Math.round(cargos[emp.cargo]!.salario * (vaga === "meio" ? FATOR_MEIO_PERIODO : 1)), hoje,
    proximo: emp.cargo < (vaga === "meio" ? CARGO_MAXIMO_MEIO : cargos.length - 1) ? { nome: cargos[emp.cargo + 1]!.nome, turnos: turnosPedidos(u, cargos[emp.cargo + 1]!.reqTurnos ?? 0) } : null,
    xpProfissional: CARREIRAS.pegar(u)?.xp ?? 0, degrau: { n: emp.cargo + 1, total: cargos.length }, cor,
  });
}

async function telaEmprego(u: string, cor: number, recado?: Recado, vaga: Vaga = "principal"): Promise<Payload> {
  const emp = empregoDe(u, vaga);
  const e = emp && empresaPorId(emp.empresa);
  const cracha = await imagemDoCracha(u, cor, vaga);
  const outro = vaga === "meio" ? "principal" : "meio";
  const temOutro = !!empregoDe(u, outro);
  if (!emp || !e || !cracha) return telaJobs(u, cor, recado);
  const estudo = linhaDosEstudos(u);
  const feito = emp.diaDoTurno === hojeEmBrasilia().chave;
  const ponto = emp.turno?.nivel ? RESULTADOS[emp.turno.nivel] : null;
  // A Anomalia do Mundo: 1 vez por semana, um turno a mais no dia (paga 50%).
  const maisUm = feito && temEspecial(u, "quebra_regra") && podeUsarNaSemana(u, "quebra_regra");
  return cartao(cor, [
    texto(`## 💼 ${e.nome}${vaga === "meio" ? " ・ meio período" : ""}\n-# O trabalho acontece em ${mencao(e, u)}`),
    imagem("attachment://cracha.png", `Crachá de ${FICHAS.pegar(u)?.nome ?? ""}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(emp.turno
      ? `🕐 **Turno aberto${emp.turno.extra ? " (o a mais da semana, paga 50%)" : ""}.** Escreva RP em ${mencao(e, u)}; com **${minimoDoTurno(vaga, u)}** caracteres, encerre para receber.` +
        (ponto ? `\n${ponto.emoji} Ponto: **${ponto.nome}** (${bonusEmTexto(bonusDoPlacar(u, emp.turno.nivel))} no salário)` : "") + "\n-# Fecha sozinho em 3 h."
      : feito ? `✅ **Turno de hoje feito.** ${maisUm ? "O seu Destino deixa bater o ponto mais uma vez nesta semana (o turno a mais paga 50%)." : "Volte amanhã!"}` : `🕐 Bata o ponto e faça RP em ${mencao(e, u)}.`),
    estudo ? texto(`-# 🎓 ${estudo}`) : null,
    divisoria(),
    linha(
      emp.turno
        ? botao({ id: `trab:encerrar:${vaga}`, rotulo: "Encerrar turno", emoji: "🏁", estilo: ButtonStyle.Success })
        : botao({ id: `trab:ponto:${vaga}`, rotulo: maisUm ? "Turno a mais (50%)" : "Bater ponto", emoji: "🕐", estilo: ButtonStyle.Primary, desativado: (feito && !maisUm) || !!turnoAberto(u) }),
      ...(vaga === "principal" && ehCeo(emp) ? [botao({ id: "ceo:painel", rotulo: "Administrar", emoji: "👑", estilo: ButtonStyle.Success })] : []),
      ...(temOutro
        ? [botao({ id: `trab:ver:${outro}`, rotulo: outro === "meio" ? "Meio período" : "Emprego principal", emoji: "🔁" })]
        : vaga === "principal" ? [botao({ id: "trab:vagas", rotulo: "Meio período", emoji: "➕" })] : []),
      botao({ id: `trab:demissao:${vaga}`, rotulo: "Pedir demissão", emoji: "🚪", estilo: ButtonStyle.Danger }),
    ),
    navegacao(null, botaoEstudos()),
  ], { anexos: png(cracha, "cracha.png"), efemera: true });
}

async function telaDemissao(u: string, vaga: Vaga): Promise<Payload> {
  const a = anexos();
  const e = empresaPorId(empregoDe(u, vaga)?.empresa);
  return cartao("economia", [
    barraDoApp("MiJobs"),
    tituloComIcone(await a.icone("🚪"), "🚪", `Sair da ${e?.nome ?? "empresa"}?`, "Os turnos nela não voltam se você entrar de novo", "brilho"),
    divisoria(),
    aviso("aviso", "Você perde o cargo e os turnos desta empresa. O XP profissional e os salários pendentes continuam seus."),
    divisoria(),
    linha(botao({ id: `trab:demitir:${vaga}`, rotulo: "Pedir demissão", emoji: "🚪", estilo: ButtonStyle.Danger })),
    navegacao({ id: "trab:jobs", rotulo: "Cancelar" }),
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
  await i.editReply(edicao(e ? await telaVaga(i.user.id, e, cor) : await telaVagas(i.user.id, cor)));
}

async function clique(i: ButtonInteraction, acao: string, arg: string, cor: number, mostrar: (p: Payload) => Promise<void>) {
  const u = i.user.id;
  const vaga: Vaga = ehVaga(arg) ? arg : "principal";
  const inicio = async (recado?: Recado, v: Vaga = vaga) => mostrar(await telaDoTrabalho(u, cor, recado, v));
  switch (acao) {
    case "ver": return inicio();
    case "abrir": case "jobs": return inicio();
    case "vagas": return mostrar(temCelular(u) ? await telaVagas(u, cor, Number(arg) || 0) : await telaJobs(u, cor, { tipo: "info", frase: "Precisa de um celular na mochila." }));
    case "vaga": { const e = empresaPorId(arg); return mostrar(e ? await telaVaga(u, e, cor) : await telaVagas(u, cor)); }
    case "candidatar": { const e = empresaPorId(arg); return mostrar(e ? await telaConfirmar(u, e) : await telaVagas(u, cor)); }
    case "contratar": {
      // Começa a ENTREVISTA (o minigame); contrata só no fim, se passar.
      const e = empresaPorId(arg);
      const pode = e ? podeContratar(u, e, vagaNova(u)) : { ok: false as const, erro: "Empresa desconhecida." };
      if (!pode.ok) return inicio({ tipo: "erro", frase: pode.erro });
      const impede = impedimento(u, "trabalhar");
      if (impede) return inicio({ tipo: "bloqueio", frase: impede });
      // A tentativa do dia já foi: o Destino (Alma Indomável, Anomalia do Mundo) ainda pode liberar mais uma.
      if (entrevistouHoje(u, arg) && !liberarOutraEntrevista(u)) return inicio({ tipo: "info", frase: "Você já fez a entrevista daqui hoje. Volte amanhã!" });
      marcarEntrevista(u, arg);
      const p = iniciarPartida(u, arg, "entrevista");
      if (!p) return inicio({ tipo: "erro", frase: "Essa empresa ainda não tem entrevista." });
      return mostrar(await telaDoMinigame(p, cor));
    }
    case "ponto": {
      const r = baterPonto(u, Date.now(), vaga);
      if (!r.ok) return inicio({ tipo: "erro", frase: r.erro });
      // O Abençoado pela Fortuna achou dinheiro no caminho, e o turno a mais da Anomalia: um recado no minigame.
      const nota = [r.achado ? `🪙 No caminho você achou **${ienes(r.achado)}** (na carteira)!` : null, r.extra ? "🌀 Turno a mais da semana: este paga 50%." : null].filter(Boolean).join(" ");
      // Cargo mais alto, jogo mais difícil (motor.ts `dificuldadeDoCargo`).
      const emp = empregoDe(u, vaga)!;
      const e = empresaPorId(emp.empresa);
      const p = iniciarPartida(u, emp.empresa, "turno", Date.now(), Math.random, 0, e ? dificuldadeDoCargo(emp.cargo, cargosDe(e).length) : 0);
      return p ? mostrar(await telaDoMinigame(p, cor, nota ? { tipo: "sucesso", frase: nota } : undefined)) : inicio({ tipo: "sucesso", frase: `Ponto batido! Faça RP no seu trabalho.${nota ? ` ${nota}` : ""}` });
    }
    case "encerrar": {
      const r = encerrarTurno(u, Date.now(), vaga);
      if (!r.ok) return inicio({ tipo: "erro", frase: r.erro });
      if (!r.valido) return inicio({ tipo: "aviso", frase: `O turno não valeu: ${r.caracteres} de ${minimoDoTurno(vaga, u)} caracteres de RP. Ele não gastou o seu dia: bata o ponto de novo.` });
      const daEmpresa = r.salario - r.destino;
      const ponto = r.nivel && r.placar ? ` (${ienes(r.base)} ${bonusEmTexto(r.placar)} do ponto)` : "";
      const destino = r.destino ? ` 🌠 +${ienes(r.destino)} do seu Destino e Dotes.` : "";
      const pago = r.pago ? `${ienes(daEmpresa)}${ponto} na sua conta.${destino}` : `${ienes(daEmpresa)}${ponto} ficaram pendentes (o caixa está vazio); caem assim que entrar dinheiro.${destino}`;
      return inicio({ tipo: "sucesso", frase: `Turno feito! ${pago}${r.promovidoPara ? ` 🎉 Promoção: agora você é **${r.promovidoPara}**!` : ""}` });
    }
    case "demissao": return mostrar(await telaDemissao(u, vaga));
    case "demitir": {
      const antes = desligar(u, vaga);
      // Saiu do principal com um meio período: o meio período vira o principal (com as regras dele).
      const meio = vaga === "principal" && empregoDe(u, "meio");
      if (meio) { desligar(u, "meio"); contratar(u, meio.empresa, { cargo: meio.cargo, forcar: true }); }
      const frase = antes ? `Você saiu da ${empresaPorId(antes.empresa)?.nome}.${meio ? " O meio período virou o seu emprego principal." : ""}` : undefined;
      return inicio(frase ? { tipo: "info", frase } : undefined, "principal");
    }
  }
}

/** Fim do teste da equipe (`/admin-economia empresas testar`): só o placar, nada muda. A frase diz o que o placar
 *  valeria DAQUELE jogo (lazer, estudo, cozinha ou emprego): o salário não tem nada a ver com o karaokê. */
function fimDoTeste(a: Extract<Andamento, { estado: "fim" }>): Payload {
  const res = RESULTADOS[a.nivel];
  const dono = donoDoJogo(a.empresa);
  const placar = `${res.emoji} **${res.nome}** (${a.acertos}/3).`;
  const valeria = a.empresa.includes(":") && LAZERES[a.empresa.split(":")[0]!]
    ? `No opcional da noite, somaria **+${BONUS_DO_OPCIONAL[a.nivel]}%** ao XP de RP da entrada.`
    : LAZERES[a.empresa]
    ? `No lazer, daria **+${XP_DA_DIVERSAO[a.nivel]} XP** (em dupla, o dobro para os dois).`
    : JOGOS_DE_ESTUDO[a.empresa]
      ? "No vestibular e na prova, Bom ou mais passa (Excelente no vestibular ganha bolsa de 50%)."
      : empresaPorId(a.empresa)
        ? `Na entrevista, Bom ou mais passa; no ponto, o salário do turno ficaria com ${bonusEmTexto(res.bonus)}.`
        : "Na cozinha de casa, o placar decide as porções: Excelente faz uma a mais, Mal queima uma.";
  return cartao("staff", [
    texto(`## 🧪 Teste: ${dono?.emoji ?? "🎮"} ${jogoDa(a.empresa)?.nome ?? a.empresa}`),
    aviso("info", `${placar} ${valeria}\n-# Era só um teste: nada mudou no seu personagem.`),
  ], { efemera: true, modulo: "sistema" });
}

const bonusEmTexto = (b: number) => (b > 0 ? `+${Math.round(b * 100)}%` : b < 0 ? `−${Math.round(-b * 100)}%` : "±0%");

// ---------------- Minigame (ponto e entrevista) ----------------

/** Botões e menus do minigame (mg:*). O mg:f abre o formulário, então não pode adiar a resposta. */
async function cliqueNoMinigame(i: MessageComponentInteraction): Promise<void> {
  const u = i.user.id;
  const p = PARTIDAS.pegar(u);
  const jogo = p && jogoDa(p.empresa);
  const [id, lance] = tirarLance(i.customId);
  if (id === "mg:f") {
    if (p && jogo?.formulario) return void (await i.showModal(jogo.formulario(p.dados)));
  }
  await i.deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const [, tipo = "", arg = ""] = id.split(":");
  let r: Resposta | null = null;
  if (tipo === "b") r = { tipo: "botao", valor: arg, lance };
  else if (tipo === "s" && i.isStringSelectMenu()) r = { tipo: "menu", valores: { s: i.values }, lance };
  else if (tipo === "ok" && p) r = { tipo: "menu", valores: Object.fromEntries(Object.entries(p.escolhas).map(([k, v]) => [k, [v]])), lance };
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
  const v: Vaga = turnoAberto(u) ?? "principal";
  const inicio = async (recado: Recado, vv: Vaga = v) => mostrar(await telaDoTrabalho(u, cor, recado, vv));
  // Clique depois do fim (clique duplo no último botão, ou o tempo já tinha acabado): um aviso À PARTE, só para quem
  // clicou. Antes a mensagem virava a tela do 💼 emprego, por cima do resultado, até num jogo de lazer.
  if (a.estado === "sem-partida") {
    return void (await i.followUp(cartao(cor, [aviso("info", "Esse minigame já acabou (o tempo passou ou ele já tinha terminado).")], { efemera: true })));
  }
  if (a.estado === "continua") {
    const tipo = a.acertou ? "sucesso" : a.recado?.includes("outra chance") ? "aviso" : "erro";
    return mostrar(await telaDoMinigame(a.partida, cor, a.recado ? { tipo, frase: a.recado } : undefined));
  }
  // Vestibular e prova são dos estudos (src/sistemas/estudos-telas.ts); o teste da equipe só mostra o placar.
  if (a.modo === "vestibular" || a.modo === "prova") return fimDoEstudo(i, a, cor);
  // A 🍳 Cozinha de casa: as porções entram pelo placar (antes de qualquer await, para a rotina não servir junto).
  if (a.modo === "cozinha") return mostrar(await telaDoPratoPronto(cor, servirPrato(u, a.nivel), a.nivel, a.acertos));
  if (a.modo === "teste") return mostrar(fimDoTeste(a));
  // 🏋️ Treino no dojô (artes-marciais.ts): usos a mais na técnica treinada.
  if (a.modo === "treino") {
    const r = resultadoDoTreino(u, a.nivel);
    const placar = `${RESULTADOS[a.nivel].emoji} **${RESULTADOS[a.nivel].nome}** (${a.acertos}/3)`;
    const t = r ? TECNICAS[r.tecnica] : null;
    return mostrar(cartao(cor, [aviso(r?.usos ? "sucesso" : "aviso", r && t ? `${placar} no treino: **+${r.usos}** uso${r.usos === 1 ? "" : "s"} em ${t.emoji} ${t.nome}.` : `${placar}: o treino não contou.`),
      linha(botao({ id: "art:v", rotulo: "Artes marciais", emoji: "🥋" }))], { efemera: true }));
  }
  // 🪪 A prova da licença de arma (equipamento.ts): Bom+ paga a taxa e ganha 30 dias.
  if (a.modo === "licenca") {
    const r = resultadoDaLicenca(u, a.nivel);
    const placar = `${RESULTADOS[a.nivel].emoji} **${RESULTADOS[a.nivel].nome}** (${a.acertos}/3)`;
    return mostrar(cartao(cor, [aviso(r.ok ? "sucesso" : "aviso", r.ok ? `${placar}: 🪪 licença de arma até <t:${Math.floor(r.ate / 1000)}:d>.` : `${placar}: ${r.erro}`),
      linha(botao({ id: "eqp:v", rotulo: "Equipamento", emoji: "🗡️" }))], { efemera: true }));
  }
  // 🎮 Lazer de diversão (src/sistemas/lazer.ts): o placar vira XP.
  if (a.modo === "lazer") {
    const res = RESULTADOS[a.nivel];
    const premio = premioDaDiversao(u, a.nivel);
    // O 🏆 placar em imagem; se o desenho falhar, a linha de texto de antes.
    const placar = await telaDoPlacar(cor, a, premio);
    return mostrar(placar ?? cartao(cor, [aviso(a.nivel === "mal" ? "aviso" : "sucesso", `${res.emoji} **${res.nome}** (${a.acertos}/3): ${premio.frase}`)], { efemera: true }));
  }
  const res = RESULTADOS[a.nivel];
  const placar = `${res.emoji} **${res.nome}** (${a.acertos}/3)`;
  const e = empresaPorId(a.empresa);
  if (a.modo === "turno") {
    if (!resultadoDoPonto(u, a.nivel)) return inicio({ tipo: "info", frase: `${placar}, mas o turno já tinha fechado.` });
    return inicio({ tipo: a.nivel === "mal" ? "aviso" : "sucesso", frase: `${placar} no ponto: o salário deste turno fica com **${bonusEmTexto(bonusDoPlacar(u, a.nivel))}**. Agora faça RP em ${e ? mencao(e, u) : "seu trabalho"}.` });
  }
  if (!passaNaEntrevista(u, a.nivel)) return inicio({ tipo: "aviso", frase: `${placar} na entrevista: não foi dessa vez. Precisa de **Bom** ou mais; tente de novo amanhã.` });
  const nova = vagaNova(u);
  const r = contratar(u, a.empresa, { vaga: nova });
  return inicio(r.ok
    ? { tipo: "sucesso", frase: `${placar} na entrevista: contratado(a) na **${e?.nome}**${nova === "meio" ? " (meio período)" : ""}! Bata o ponto quando for trabalhar.` }
    : { tipo: "erro", frase: `${placar} na entrevista, mas: ${r.erro}` }, r.ok ? nova : "principal");
}

// A tela inicial do app é UMA só (pedido do dono, 01/12/2026): com o ❓ Como funciona venha de onde vier (menu de apps,
// Voltar, depois de uma ação). O Voltar do guia é `cel:app:<app>`.
export async function telaDoTrabalho(u: string, cor: number, recado?: Recado, v: Vaga = "principal"): Promise<Payload> {
  return comAtalhoDoGuia(await telaDoTrabalhoSemAtalho(u, cor, recado, v), "empregos", "cel:app:jobs");
}
