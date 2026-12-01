// Sistema de FICHA: botões do painel (📝・criação-de-fichas), a tela do tópico privado e
// os botões da staff. Molde do Umamusume (capítulos, aceitar/refazer, sorteio que não se
// refaz, staff aprova ou pede ajustes por parte), mas SEM comando: tudo por botão,
// menu e formulário (pedido do dono, 24/11/2026). Toda mensagem é container (regra 1).
//
// O tópico tem UMA "tela" (mensagem) que o bot edita a cada passo. O estado fica no
// rascunho (banco), então qualquer botão antigo ainda funciona depois de reiniciar.

import {
  ChannelType,
  FileUploadBuilder,
  LabelBuilder,
  MessageFlags,
  ModalBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  ThreadAutoArchiveDuration,
  type ButtonInteraction,
  type Guild,
  type Interaction,
  type ModalSubmitInteraction,
  type StringSelectMenuInteraction,
} from "discord.js";
import { CIDADES, type ChaveCidade } from "../../data/cidades.ts";
import { lerEstado } from "../../data/estado.ts";
import { racaPorChave, rolarPotencial, sortearRaca } from "../../data/racas.ts";
import { aviso, cartao, edicao, opcoesDeMenu, type Payload, type TipoAviso } from "../../ui/container.ts";
import { ehEquipe } from "../equipe.ts";
import { VAGAS, liberadaPara, podeAssumir, soAMae } from "../familia.ts";
import { aplicarPotencial, aprovar, devolverCargos, enviarParaStaff, novaTela, pedirAjustes, recusar, topicoDe } from "./analise.ts";
import { FICHAS, RASCUNHOS, ROLAGENS, apagarImagemSemUso, chaveFinal, donoDe, salvarImagem } from "./dados.ts";
import {
  DOTES_NA_FICHA, ETAPAS, LIMITES, PARTES, PARTES_EDITAVEIS, ROTULO_DA_PARTE, ehParte, etapaFeita, generoPorChave, limparPartes, sexoPorChave, partesMudadas, proximaEtapa,
  validarIdade, validarTexto, type Etapa, type Ficha, type Rascunho,
} from "./regras.ts";
import { boasVindasDoTopico, telaDasRacas, telaDoTopico, telaMinhaFicha, telaRolando } from "./telas.ts";
import { gifDoNascimento, herdarDestino, manterRacaPaga, resortearDotesDaFicha, rolarDestinoDaFicha } from "./nascimento.ts";
import { custoTotal, pontosDeDote } from "../../data/dotes.ts";

const efemera = (tipo: TipoAviso, frase: string): Payload => cartao("aviso", [aviso(tipo, frase)], { efemera: true });
const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const ehEtapa = (e: string | undefined): e is Etapa => !!e && (ETAPAS as readonly string[]).includes(e);

/** Trata tudo que começa com `ficha:` ou `fichaform:`. Devolve true se era deste sistema. */
export async function tratarFicha(i: Interaction): Promise<boolean> {
  if (!(i.isButton() || i.isStringSelectMenu() || i.isModalSubmit())) return false;
  const id = i.customId;
  if (!id.startsWith("ficha:") && !id.startsWith("fichaform:")) return false;
  if (!i.inCachedGuild()) {
    await i.reply(efemera("erro", "Isso só funciona dentro do servidor."));
    return true;
  }
  const partes = id.split(":");
  if (partes[1] === "staff") {
    await tratarStaff(i, partes[2]!, partes[3]!);
    return true;
  }
  if (i.isModalSubmit()) await tratarFormulario(i, partes[1]!);
  else if (i.isStringSelectMenu()) await tratarMenu(i, partes[1]!);
  else await tratarBotao(i, partes[1]!, partes[2]);
  return true;
}

// ---------------- Painel ----------------

// Quem está abrindo tópico agora: clique duplo em "Criar" não abre dois.
const abrindo = new Set<string>();

async function abrirTopico(i: ButtonInteraction<"cached">, r: Rascunho): Promise<void> {
  if (abrindo.has(i.user.id)) {
    await responder(i, efemera("info", "Já estou abrindo o seu tópico, só um instante."));
    return;
  }
  abrindo.add(i.user.id);
  try {
    await abrirTopicoDeVerdade(i, r);
  } finally {
    abrindo.delete(i.user.id);
  }
}

/** Responde uma vez só: edita se já adiou, senão responde. */
async function responder(i: ButtonInteraction<"cached">, p: Payload) {
  if (i.deferred || i.replied) await i.editReply(edicao(p));
  else await i.reply(p);
}

async function abrirTopicoDeVerdade(i: ButtonInteraction<"cached">, r: Rascunho): Promise<void> {
  if (!i.deferred) await i.deferReply({ flags: MessageFlags.Ephemeral });
  const existente = await topicoDe(i.guild, r);
  if (existente) {
    // Quem sai do servidor sai também do tópico privado: na volta, entra de novo (e o progresso está lá).
    const estava = await existente.members.fetch({ member: i.user.id }).then(() => true).catch(() => false);
    if (existente.archived) await existente.setArchived(false).catch(() => {});
    if (existente.locked) await existente.setLocked(false).catch(() => {});
    if (!estava) await existente.members.add(i.user.id).catch((e) => console.error("Devolver tópico:", e));
    if (!r.tela) await novaTela(i.guild, r);
    await i.editReply(cartao("sucesso", [aviso("sucesso", estava
      ? `Seu tópico continua aqui: <#${existente.id}>.`
      : `Bem-vindo(a) de volta! Devolvi seu acesso ao tópico, com tudo que você já tinha feito: <#${existente.id}>.`)]));
    return;
  }
  // O tópico sumiu (apagado à mão): abre outro e o progresso continua, porque fica no banco.
  const canalId = lerEstado().canais.fichas;
  const canal = canalId ? await i.guild.channels.fetch(canalId).catch(() => null) : null;
  if (canal?.type !== ChannelType.GuildText) {
    await i.editReply(cartao("erro", [aviso("erro", "Não encontrei o canal de fichas. Avise a equipe.")]));
    return;
  }
  const topico = await canal.threads.create({
    name: `${r.tipo === "edicao" ? "✏️ Edição" : "📝 Ficha"} · ${i.user.username}`.slice(0, 100),
    type: ChannelType.PrivateThread,
    invitable: false,
    autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
  });
  await topico.members.add(i.user.id);
  // Já tinha respondido alguma coisa (o tópico velho sumiu por 2 h parado, ou foi apagado): retoma.
  const retomando = r.tipo === "criacao" && ETAPAS.some((e) => etapaFeita(r, e));
  await topico.send({ ...(await boasVindasDoTopico(i.user.id, r.tipo, retomando)), allowedMentions: { users: [i.user.id] } });
  const tela = await topico.send(await telaDoTopico(r));
  RASCUNHOS.gravar(r.usuario, { ...r, topico: topico.id, tela: tela.id });
  await i.editReply(cartao("sucesso", [aviso("sucesso", retomando
    ? `Continuando de onde você parou: <#${topico.id}>.`
    : `Seu tópico está aqui: <#${topico.id}>. Continue por lá!`)]));
}

/**
 * Tem personagem mas está sem os cargos dele (saiu do servidor e voltou: o Discord tira os
 * cargos, a ficha fica). Devolve 📜 Ficha Aprovada e a cidade. true se devolveu.
 */
async function devolverSeFaltar(i: ButtonInteraction<"cached">, ficha: Ficha | null): Promise<boolean> {
  const aprovada = lerEstado().cargos.ficha_aprovada;
  if (!ficha || !aprovada || i.member.roles.cache.has(aprovada)) return false;
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  return devolverCargos(i.guild, i.user.id, ficha.cidade);
}

async function botaoDoPainel(i: ButtonInteraction<"cached">, acao: string): Promise<void> {
  const ficha = FICHAS.pegar(i.user.id);
  const r = RASCUNHOS.pegar(i.user.id);

  if (acao === "racas") return void (await i.reply(await telaDasRacas()));
  const voltou = await devolverSeFaltar(i, ficha);
  // Faltava o cargo de ficha aprovada (saiu do servidor e voltou, ou alguém tirou): o bot devolveu. O texto não supõe o motivo.
  const deVolta = (f: Ficha) => `Os cargos de **${f.nome}** estavam faltando e voltaram (ficha aprovada, membro e a cidade). A ficha nunca se perde.`;

  if (acao === "minha") {
    if (!ficha) return void (await responder(i, efemera("info", r ? `Sua ficha ainda não foi aprovada. Continue em <#${r.topico}>.` : "Você ainda não tem ficha. Clique em **Criar personagem**.")));
    // O aviso vai DENTRO da tela da ficha (nada de mensagem a mais; seção 9 do CLAUDE.md).
    await responder(i, await telaMinhaFicha(ficha, voltou ? deVolta(ficha) : undefined));
    return;
  }
  if (acao === "criar") {
    if (ficha) return void (await responder(i, voltou ? efemera("sucesso", deVolta(ficha)) : efemera("aviso", "Você já tem um personagem. Para mudar algo, use **Editar ficha**.")));
    if (r) return abrirTopico(i, r);
    const rolagem = ROLAGENS.pegar(i.user.id);
    // Raça e potencial já sorteados (ficha recusada antes): continuam os mesmos.
    return abrirTopico(i, RASCUNHOS.gravar(i.user.id, {
      usuario: i.user.id, tipo: "criacao", status: "preenchendo", criadoEm: new Date().toISOString(),
      ...(rolagem ? {
        raca: rolagem.raca,
        ...(rolagem.potenciais ? { potenciais: rolagem.potenciais } : {}),
        ...(rolagem.potencial ? { potencial: rolagem.potencial, atributos: { ...racaPorChave(rolagem.raca)!.inicial } } : {}),
      } : {}),
    }));
  }
  if (acao === "editar") {
    if (!ficha) return void (await responder(i, efemera("info", r ? `Termine a criação primeiro: <#${r.topico}>.` : "Você ainda não tem ficha. Clique em **Criar personagem**.")));
    if (voltou) await i.followUp(efemera("sucesso", deVolta(ficha)));
    if (r) return abrirTopico(i, r);
    const { usuario: _u, aprovadaEm: _a, aprovadaPor: _p, arquivoMsg: _m, aparenciaLiberada, perdidaAvisada: _d, ...dados } = ficha;
    // Aparência liberada por inatividade: a pessoa precisa escolher de novo.
    const base = aparenciaLiberada ? limparPartes(dados, ["aparencia"]) : dados;
    return abrirTopico(i, RASCUNHOS.gravar(i.user.id, { ...base, usuario: i.user.id, tipo: "edicao", status: "preenchendo", criadoEm: new Date().toISOString() }));
  }
}

/**
 * Ficha de FILHO (troca de personagem, familia.ts): quem tem nível 10+ assume uma vaga. A raça já vem da vaga (só o potencial
 * é sorteado) e a ficha passa pela análise normal; a troca só acontece na aprovação.
 */
export async function criarFichaDeFilho(i: ButtonInteraction<"cached">, vagaId: string): Promise<void> {
  const u = i.user.id;
  const pode = podeAssumir(u);
  if (!pode.ok) return void (await responder(i, efemera("bloqueio", pode.erro)));
  const r = RASCUNHOS.pegar(u);
  if (r) return void (await responder(i, efemera("aviso", r.filho === vagaId ? `Continue em <#${r.topico}>.` : `Termine (ou deixe expirar) a sua ficha em andamento antes: <#${r.topico}>.`)));
  const vaga = VAGAS.pegar(vagaId);
  if (!vaga) return void (await responder(i, efemera("erro", "Esse filho já foi assumido.")));
  const mae = soAMae(vaga);
  if (mae && mae !== u) return void (await responder(i, efemera("bloqueio", `Os pais se separaram: só a mãe (${FICHAS.pegar(mae)?.nome ?? "ela"}) pode assumir este filho.`)));
  // O sim dos pais (pedido do dono, 27/11/2026): sem ele, não abre a ficha.
  if (!liberadaPara(vaga, u)) return void (await responder(i, efemera("bloqueio", "Os pais precisam aceitar antes: peça em 💞 Relações → 👶 Filhos esperando.")));
  const reservada = vaga.reservada && vaga.reservada !== u && RASCUNHOS.pegar(vaga.reservada)?.filho === vagaId;
  if (reservada) return void (await responder(i, efemera("bloqueio", "Alguém já está criando a ficha desse filho.")));
  VAGAS.gravar(vagaId, { ...vaga, reservada: u });
  // A raça é a da vaga; a rolagem antiga (do personagem atual) não vale para o filho.
  ROLAGENS.gravar(u, { raca: vaga.raca });
  return abrirTopico(i, RASCUNHOS.gravar(u, { usuario: u, tipo: "criacao", status: "preenchendo", criadoEm: new Date().toISOString(), raca: vaga.raca, filho: vagaId }));
}

// ---------------- Tópico ----------------

/** Rascunho da pessoa, se o clique veio do tópico dela. */
function rascunhoDoTopico(i: { user: { id: string }; channelId: string | null }): Rascunho | null {
  const r = RASCUNHOS.pegar(i.user.id);
  return r && r.topico === i.channelId ? r : null;
}

/** Mostra o rascunho na tela (edita a mensagem do clique ou a tela guardada). */
async function mostrar(i: ButtonInteraction<"cached"> | StringSelectMenuInteraction<"cached"> | ModalSubmitInteraction<"cached">, r: Rascunho, erro?: string) {
  if (i.isModalSubmit() && !i.isFromMessage()) {
    const p = edicao(await telaDoTopico(r, erro));
    if (!i.deferred && !i.replied) await i.reply(efemera("sucesso", "Salvo!"));
    if (r.tela) await i.channel?.messages.edit(r.tela, p).catch(() => {});
    return;
  }
  // Confirma o clique NA HORA (resposta mínima) e só depois manda a tela com banner e imagens:
  // subir os anexos na própria resposta passava dos 3 s do Discord ("Unknown interaction").
  if (!i.deferred && !i.replied) await i.deferUpdate();
  await i.editReply(edicao(await telaDoTopico(r, erro)));
  if (i.message && i.message.id !== r.tela) RASCUNHOS.gravar(r.usuario, { ...r, tela: i.message.id });
}

async function tratarBotao(i: ButtonInteraction<"cached">, acao: string, arg?: string): Promise<void> {
  if (["criar", "editar", "minha", "racas"].includes(acao)) return botaoDoPainel(i, acao);
  const r = rascunhoDoTopico(i);
  if (!r) return void (await i.reply(efemera("bloqueio", "Este tópico não é seu (ou a ficha já foi resolvida).")));
  if (r.status === "pendente") return mostrar(i, r);

  switch (acao) {
    case "form":
      if (!ehEtapa(arg)) return;
      // Etapas de menu não têm formulário: "Refazer" apaga a escolha e mostra o menu de novo.
      if (arg === "genero" || arg === "cidade") return mostrar(i, RASCUNHOS.gravar(r.usuario, { ...limparPartes(r, [arg]), confirmar: undefined }));
      // Os Dotes: escolhe de novo entre as MESMAS opções.
      if (arg === "dotes") {
        const { dotes: _, ...resto } = r;
        return mostrar(i, RASCUNHOS.gravar(r.usuario, { ...resto, confirmar: undefined }));
      }
      if (arg === "destino") return mostrar(i, r);
      return void (await i.showModal(formulario(arg, r)));
    case "destino": {
      // 🌠 O roll de nascimento (uma vez: fica em ROLAGENS). Raro para cima vira a animação da revelação.
      await i.deferUpdate();
      const { rascunho, destino, novo } = rolarDestinoDaFicha(r);
      const gif = novo ? await gifDoNascimento(destino).catch(() => null) : null;
      await i.editReply(edicao(await telaDoTopico(rascunho, undefined, gif)));
      if (i.message.id !== rascunho.tela) RASCUNHOS.gravar(r.usuario, { ...rascunho, tela: i.message.id });
      return;
    }
    case "manter": {
      const novo = manterRacaPaga(r);
      return mostrar(i, novo ?? r, novo ? undefined : "Não há raça e potencial pagos para manter.");
    }
    case "herdar": {
      const novo = herdarDestino(r);
      return mostrar(i, novo ?? r, novo ? undefined : "Não há Destino para herdar.");
    }
    case "redotes": {
      const novo = resortearDotesDaFicha(r);
      return mostrar(i, novo ?? r, novo ? undefined : "Você já usou o re-sorteio dos Dotes.");
    }
    case "continuar":
      return mostrar(i, RASCUNHOS.gravar(r.usuario, { ...r, confirmar: undefined }));
    case "origem": {
      const novo = { ...r, origem: "oc" as const, confirmar: "origem" as const };
      delete novo.personagem;
      delete novo.obra;
      delete novo.chavePersonagem;
      return mostrar(i, RASCUNHOS.gravar(r.usuario, novo));
    }
    case "rolar":
      return rolarNaTela(i, r, arg === "atributos" ? "atributos" : "raca");
    case "escolher":
      return escolherPotencial(i, r, Number(arg));
    case "enviar":
      return enviar(i, r);
    case "cancelar": {
      RASCUNHOS.apagar(r.usuario);
      const ficha = FICHAS.pegar(r.usuario);
      if (r.aparencia !== ficha?.aparencia) apagarImagemSemUso(r.aparencia);
      await i.update(edicao(cartao("aviso", [aviso("info", "Edição cancelada. Sua ficha continua como estava.")])));
      if (i.channel?.isThread()) await i.channel.setArchived(true).catch(() => {});
      return;
    }
  }
}

/** Rolagens de potencial por ficha (pedido do dono, 25/11/2026): rola até 2 vezes e escolhe uma. */
export const ROLAGENS_DE_POTENCIAL = 2;

async function rolarNaTela(i: ButtonInteraction<"cached">, r: Rascunho, oQue: "raca" | "atributos") {
  const guardada = ROLAGENS.pegar(r.usuario);
  if (oQue === "raca" && (r.raca || guardada?.raca)) {
    return mostrar(i, RASCUNHOS.gravar(r.usuario, { ...r, raca: r.raca ?? guardada!.raca, confirmar: "raca" }));
  }
  const raca = racaPorChave(r.raca);
  if (oQue === "atributos") {
    if (!raca) return mostrar(i, r, "Role a raça primeiro.");
    // Já escolheu (ou é uma rolagem única de antes das 2 rolagens): só mostra.
    const escolhido = r.potencial ?? guardada?.potencial;
    if (escolhido) {
      const novo = RASCUNHOS.gravar(r.usuario, { ...r, atributos: { ...raca.inicial }, potencial: escolhido, confirmar: "atributos" });
      await mostrar(i, novo);
      // Responde o clique primeiro (3 s); depois atualiza a ficha aprovada e o cartão dela.
      if (r.tipo === "edicao") await aplicarPotencial(i.guild, r.usuario, novo.atributos!, novo.potencial!);
      return;
    }
    const feitas = r.potenciais ?? guardada?.potenciais ?? [];
    if (feitas.length >= ROLAGENS_DE_POTENCIAL) {
      return mostrar(i, RASCUNHOS.gravar(r.usuario, { ...r, potenciais: feitas }), "Você já usou as 2 rolagens: escolha uma delas.");
    }
  }
  // Sorteia e GUARDA antes da animação: fechar o Discord no meio não deixa rolar de novo.
  const potenciais = oQue === "atributos" ? [...(r.potenciais ?? guardada?.potenciais ?? []), rolarPotencial(raca!)] : undefined;
  const novo: Rascunho = oQue === "raca"
    ? { ...r, raca: sortearRaca().chave, confirmar: "raca" }
    // Atributo inicial é o da raça; o sorteio é o POTENCIAL (máximo). Ainda não escolhido: a tela mostra as rolagens.
    : { ...r, atributos: { ...raca!.inicial }, potenciais, confirmar: undefined };
  ROLAGENS.gravar(r.usuario, { raca: novo.raca!, ...(potenciais ? { potenciais } : {}) });
  RASCUNHOS.gravar(r.usuario, { ...novo, tela: i.message.id });
  const passos = 5;
  await i.deferUpdate();
  try {
    for (let p = 0; p < passos; p++) {
      if (p) await esperar(600);
      await i.editReply(edicao(await telaRolando(r, oQue, p, passos)));
    }
    await esperar(600);
  } catch (e) {
    console.error("Animação do sorteio:", e); // a animação é enfeite: segue para o resultado
  }
  // O quadro "Sorteando..." não tem botão: o resultado TEM que entrar, senão a pessoa fica presa.
  try {
    await i.editReply(edicao(await telaDoTopico(novo)));
  } catch (e) {
    console.error("Resultado do sorteio (mandando tela nova):", e);
    await novaTela(i.guild, RASCUNHOS.pegar(r.usuario) ?? novo);
  }
}

/**
 * Ao ligar: refaz no lugar a tela de toda criação em andamento. Se o bot caiu ou reiniciou
 * no meio de uma animação, a mensagem ficou num quadro sem botões; aqui ela volta a ter.
 */
export async function consertarTelas(guild: Guild): Promise<void> {
  for (const [, r] of RASCUNHOS.todos()) {
    if (r.status !== "preenchendo" || !r.topico || !r.tela) continue;
    try {
      const t = await topicoDe(guild, r);
      const msg = t ? await t.messages.fetch(r.tela).catch(() => null) : null;
      if (msg) await msg.edit(edicao(await telaDoTopico(r)));
      else if (t) await novaTela(guild, r);
    } catch (e) {
      console.error(`Consertar tela de ${r.usuario}:`, e);
    }
  }
}

/** "Ficar com a 1ª / 2ª": fixa o potencial escolhido (não muda mais) e segue para o próximo capítulo. */
async function escolherPotencial(i: ButtonInteraction<"cached">, r: Rascunho, n: number) {
  const raca = racaPorChave(r.raca);
  const guardada = ROLAGENS.pegar(r.usuario);
  if (r.potencial || guardada?.potencial) return mostrar(i, r, "O potencial já foi escolhido.");
  const feitas = r.potenciais ?? guardada?.potenciais ?? [];
  const escolhido = feitas[n];
  if (!raca || !escolhido) return mostrar(i, r, "Essa rolagem não existe. Role o potencial primeiro.");
  ROLAGENS.gravar(r.usuario, { raca: raca.chave, potenciais: feitas, potencial: escolhido });
  const novo = RASCUNHOS.gravar(r.usuario, { ...r, atributos: { ...raca.inicial }, potencial: escolhido, potenciais: feitas, confirmar: undefined });
  await mostrar(i, novo);
  // Ficha aprovada de antes do potencial, escolhendo pela edição: vale na hora, sem esperar a staff.
  if (r.tipo === "edicao") await aplicarPotencial(i.guild, r.usuario, novo.atributos!, escolhido);
}

async function enviar(i: ButtonInteraction<"cached">, r: Rascunho) {
  const falta = proximaEtapa(r);
  if (falta) return mostrar(i, r, "Ainda falta preencher uma parte.");
  if (r.tipo === "edicao") {
    const ficha = FICHAS.pegar(r.usuario);
    if (ficha && !partesMudadas(ficha, r).length) return mostrar(i, r, "Nada mudou em relação à ficha atual.");
  }
  if (r.origem === "obra" && r.chavePersonagem) {
    const dono = donoDe(r.chavePersonagem, r.usuario);
    if (dono) return mostrar(i, r, `**${dono.personagem}** já é de <@${dono.usuario}>${dono.pendente ? " (em análise)" : ""}. Escolha outra aparência.`);
  }
  await i.deferUpdate();
  const pendente = RASCUNHOS.gravar(r.usuario, { ...r, status: "pendente", pendencias: undefined, motivo: undefined, confirmar: undefined });
  try {
    await enviarParaStaff(i.guild, pendente);
  } catch (e) {
    RASCUNHOS.gravar(r.usuario, r);
    return mostrar(i, r, (e as Error).message);
  }
  await i.editReply(edicao(await telaDoTopico(pendente)));
}

async function tratarMenu(i: StringSelectMenuInteraction<"cached">, acao: string) {
  const r = rascunhoDoTopico(i);
  if (!r) return void (await i.reply(efemera("bloqueio", "Este tópico não é seu (ou a ficha já foi resolvida).")));
  if (r.status === "pendente") return mostrar(i, r);
  const valor = i.values[0] ?? "";

  // Sexo e gênero: dois menus no mesmo capítulo; com os dois respondidos, vai para o "Ficou assim?".
  if (acao === "sexo" || acao === "genero") {
    const novo = { ...r };
    if (acao === "sexo") {
      const s = sexoPorChave(valor);
      if (!s) return;
      novo.sexo = s.chave;
    } else {
      const g = generoPorChave(valor);
      if (!g) return;
      novo.genero = g.chave;
    }
    if (sexoPorChave(novo.sexo) && generoPorChave(novo.genero)) novo.confirmar = "genero";
    return mostrar(i, RASCUNHOS.gravar(r.usuario, novo));
  }
  // 🧩 Os 2 Dotes de nascimento (entre as opções sorteadas, e cabendo nos PD de quem começa).
  if (acao === "dotes") {
    const escolhidos = i.values.filter((v) => r.opcoesDeDotes?.includes(v));
    if (escolhidos.length !== DOTES_NA_FICHA) return mostrar(i, r, `Escolha ${DOTES_NA_FICHA} Dotes entre as opções.`);
    const pd = pontosDeDote({ somaDoPotencial: r.potencial ? Object.values(r.potencial).reduce((s, v) => s + v, 0) : 0, nivel: 1, marcos: 0 });
    if (custoTotal(escolhidos) > pd) return mostrar(i, r, `Esses dois custam ${custoTotal(escolhidos)} PD e você tem ${pd}.`);
    return mostrar(i, RASCUNHOS.gravar(r.usuario, { ...r, dotes: escolhidos, confirmar: "dotes" }));
  }
  if (acao === "cidade") {
    if (!CIDADES.some((c) => c.chave === valor)) return;
    return mostrar(i, RASCUNHOS.gravar(r.usuario, { ...r, cidade: valor as ChaveCidade, confirmar: "cidade" }));
  }
  if (acao === "mudar") {
    if (!ehParte(valor)) return;
    if (r.tipo === "edicao" && !PARTES_EDITAVEIS.includes(valor)) return mostrar(i, r, "Essa parte não se edita por aqui.");
    // Personalidade e história ficam no mesmo formulário: abre direto, já preenchido.
    if (valor === "personalidade" || valor === "historia") return void (await i.showModal(formulario("textos", r)));
    return mostrar(i, RASCUNHOS.gravar(r.usuario, { ...limparPartes(r, [valor]), confirmar: undefined }));
  }
}

// ---------------- Formulários do jogador ----------------

const campo = (id: string, rotulo: string, estilo: TextInputStyle, [min, max]: readonly [number, number], valor?: string, descricao?: string) => {
  const entrada = new TextInputBuilder().setCustomId(id).setStyle(estilo).setMinLength(min).setMaxLength(max).setRequired(true);
  if (valor) entrada.setValue(valor.slice(0, max));
  const l = new LabelBuilder().setLabel(rotulo).setTextInputComponent(entrada);
  if (descricao) l.setDescription(descricao);
  return l;
};

function formulario(etapa: Etapa, r: Rascunho): ModalBuilder {
  const m = new ModalBuilder().setCustomId(`fichaform:${etapa}`);
  switch (etapa) {
    case "nome":
      return m.setTitle("Nome").addLabelComponents(
        campo("nome", "Nome do personagem", TextInputStyle.Short, LIMITES.nome, r.nome, "Sobrenome e nome, como no Japão, se quiser."),
      );
    case "origem":
      return m.setTitle("Personagem de outra obra").addLabelComponents(
        campo("personagem", "Personagem", TextInputStyle.Short, LIMITES.personagem, r.personagem, "Só o nome. Ex.: Goku, Frieren, Makima."),
        campo("obra", "Obra", TextInputStyle.Short, LIMITES.obra, r.obra, "Ex.: Dragon Ball, Sousou no Frieren."),
      );
    case "aparencia":
      return m.setTitle("Aparência").addLabelComponents(
        new LabelBuilder()
          .setLabel("Imagem do personagem")
          .setDescription("Arte (desenho, anime), nunca foto real. PNG, JPG, WEBP ou GIF.")
          .setFileUploadComponent(new FileUploadBuilder().setCustomId("arquivo").setMinValues(1).setMaxValues(1).setRequired(true)),
      );
    case "textos":
      return m.setTitle("Personalidade e história").addLabelComponents(
        campo("personalidade", "Personalidade", TextInputStyle.Paragraph, LIMITES.personalidade, r.personalidade, "O jeito, os gostos, as manias."),
        campo("historia", "História", TextInputStyle.Paragraph, LIMITES.historia, r.historia, "De onde veio e como chegou na cidade."),
      );
    case "idade": {
      const raca = racaPorChave(r.raca);
      return m.setTitle("Idade").addLabelComponents(
        campo("idade", "Idade", TextInputStyle.Short, [2, 4], r.idade?.toString(), raca ? `${raca.nome}: de ${raca.idade[0]} a ${raca.idade[1]} anos.` : undefined),
      );
    }
    default:
      return m.setTitle("Ficha");
  }
}

async function tratarFormulario(i: ModalSubmitInteraction<"cached">, etapa: string) {
  const r = rascunhoDoTopico(i);
  if (!r || r.status === "pendente" || !ehEtapa(etapa)) {
    // Registra o motivo: ajuda a entender quando alguém diz que "o formulário não foi".
    const dono = RASCUNHOS.pegar(i.user.id);
    console.warn(`[ficha] formulário ${etapa} recusado para ${i.user.tag}: ${!dono ? "sem rascunho" : dono.topico !== i.channelId ? `tópico ${i.channelId} não é o do rascunho (${dono.topico})` : dono.status === "pendente" ? "ficha já enviada" : "etapa desconhecida"}`);
    return void (await i.reply(efemera("bloqueio", "Este formulário não vale mais. Use os botões da tela mais recente do seu tópico (ou clique em **Criar personagem** no painel).")));
  }
  const f = i.fields;

  switch (etapa) {
    case "nome": {
      const nome = validarTexto("nome", "Nome", f.getTextInputValue("nome"));
      if (!nome.ok) return mostrar(i, r, nome.erro);
      return mostrar(i, RASCUNHOS.gravar(r.usuario, { ...r, nome: nome.valor, confirmar: "nome" }));
    }
    case "origem": {
      const pers = validarTexto("personagem", "Personagem", f.getTextInputValue("personagem"));
      const obra = validarTexto("obra", "Obra", f.getTextInputValue("obra"));
      if (!pers.ok) return mostrar(i, r, pers.erro);
      if (!obra.ok) return mostrar(i, r, obra.erro);
      const chave = chaveFinal(pers.valor);
      const dono = donoDe(chave, r.usuario);
      if (dono) return mostrar(i, r, `**${dono.personagem}** já é de <@${dono.usuario}>${dono.pendente ? " (em análise)" : ""}. Escolha outro personagem.`);
      return mostrar(i, RASCUNHOS.gravar(r.usuario, { ...r, origem: "obra", personagem: pers.valor, obra: obra.valor, chavePersonagem: chave, confirmar: "origem" }));
    }
    case "aparencia": {
      const anexo = f.getUploadedFiles("arquivo", true).first();
      if (!anexo) return mostrar(i, r, "Não recebi a imagem. Tente de novo.");
      if (i.isFromMessage()) await i.deferUpdate();
      else await i.deferReply({ flags: MessageFlags.Ephemeral });
      try {
        const nome = await salvarImagem(r.usuario, anexo);
        const velha = r.aparencia;
        const novo = RASCUNHOS.gravar(r.usuario, { ...r, aparencia: nome, confirmar: "aparencia" });
        if (velha && velha !== nome) apagarImagemSemUso(velha);
        return mostrar(i, novo);
      } catch (e) {
        return mostrar(i, r, (e as Error).message);
      }
    }
    case "textos": {
      const pers = validarTexto("personalidade", "Personalidade", f.getTextInputValue("personalidade"));
      const hist = validarTexto("historia", "História", f.getTextInputValue("historia"));
      if (!pers.ok) return mostrar(i, r, pers.erro);
      if (!hist.ok) return mostrar(i, r, hist.erro);
      return mostrar(i, RASCUNHOS.gravar(r.usuario, { ...r, personalidade: pers.valor, historia: hist.valor, confirmar: "textos" }));
    }
    case "idade": {
      const v = validarIdade(f.getTextInputValue("idade"), r.raca);
      if (!v.ok) return mostrar(i, r, v.erro);
      return mostrar(i, RASCUNHOS.gravar(r.usuario, { ...r, idade: v.valor, confirmar: "idade" }));
    }
    default:
      return mostrar(i, r);
  }
}

// ---------------- Staff ----------------

function formularioDaStaff(acao: "ajustes" | "recusar", usuario: string, r: Rascunho): ModalBuilder {
  const motivo = new LabelBuilder()
    .setLabel(acao === "ajustes" ? "O que precisa mudar" : "Motivo da recusa")
    .setDescription("O jogador lê isto no tópico dele.")
    .setTextInputComponent(new TextInputBuilder().setCustomId("motivo").setStyle(TextInputStyle.Paragraph).setMinLength(5).setMaxLength(900).setRequired(true));
  const m = new ModalBuilder().setCustomId(`fichaform:staff:${acao}:${usuario}`).setTitle(acao === "ajustes" ? "Pedir ajustes" : "Recusar ficha");
  if (acao === "recusar") return m.addLabelComponents(motivo);
  const partes = r.tipo === "edicao" ? PARTES_EDITAVEIS : PARTES;
  const menu = new StringSelectMenuBuilder()
    .setCustomId("partes")
    .setPlaceholder("Marque uma ou mais partes")
    .setMinValues(1)
    .setMaxValues(partes.length)
    .addOptions(opcoesDeMenu(partes.map((p) => ({ valor: p, rotulo: ROTULO_DA_PARTE[p].nome, emoji: ROTULO_DA_PARTE[p].emoji }))));
  return m.addLabelComponents(new LabelBuilder().setLabel("Partes para refazer").setStringSelectMenuComponent(menu), motivo);
}

async function tratarStaff(i: Interaction<"cached">, acao: string, usuario: string) {
  if (!(i.isButton() || i.isModalSubmit())) return;
  if (!ehEquipe(i.member)) return void (await i.reply(efemera("bloqueio", "Só a equipe pode analisar fichas.")));
  const r = RASCUNHOS.pegar(usuario);
  if (!r || r.status !== "pendente") return void (await i.reply(efemera("aviso", "Essa ficha já foi resolvida ou mudou.")));

  if (i.isButton()) {
    if (acao === "ajustes" || acao === "recusar") return void (await i.showModal(formularioDaStaff(acao, usuario, r)));
    if (acao !== "aprovar") return;
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const res = await aprovar(i.guild, usuario, i.user.id);
    return void (await i.editReply(res.ok ? cartao("sucesso", [aviso("sucesso", `Ficha de <@${usuario}> aprovada.`)]) : cartao("erro", [aviso("erro", res.erro)])));
  }

  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const motivo = i.fields.getTextInputValue("motivo").trim();
  const res = acao === "ajustes"
    ? await pedirAjustes(i.guild, usuario, i.user.id, i.fields.getStringSelectValues("partes").filter(ehParte), motivo)
    : await recusar(i.guild, usuario, i.user.id, motivo);
  await i.editReply(res.ok ? cartao("sucesso", [aviso("sucesso", acao === "ajustes" ? "Ajustes pedidos. O jogador foi avisado no tópico." : "Ficha recusada. O jogador foi avisado.")]) : cartao("erro", [aviso("erro", res.erro)]));
}

/** Para o /admin: abre de novo a tela de uma pessoa (ex.: depois de apagar a rolagem). */
export async function reabrirTela(guild: Guild, usuario: string): Promise<boolean> {
  const r = RASCUNHOS.pegar(usuario);
  if (!r) return false;
  await novaTela(guild, r);
  return true;
}
