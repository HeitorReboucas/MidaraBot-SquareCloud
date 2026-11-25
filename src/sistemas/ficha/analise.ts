// Análise da staff: a ficha (ou edição) enviada vira um cartão no 📥・análise-de-fichas
// com Aprovar / Pedir ajustes / Recusar. A resposta chega no tópico do jogador; só a
// aprovação aparece em público (✅・aprovação-de-fichas).

import type { Guild, ThreadChannel } from "discord.js";
import { REGIOES } from "../../data/estrutura.ts";
import { lerEstado } from "../../data/estado.ts";
import { aviso, cartao as cartaoBase, edicao, type Payload } from "../../ui/container.ts";
import { atualizarListaDeAparencias } from "./aparencias.ts";
import { APARENCIAS, ATIVIDADE, FICHAS, RASCUNHOS, apagarImagemSemUso, donoDe, parecidosCom } from "./dados.ts";
import { limparPartes, type DadosDoPersonagem, type Ficha, type Parte, type Rascunho } from "./regras.ts";
import { avisoDeDecisao, cartaoDaAnalise, cartaoDaFichaAprovada, cartaoDoResultado, telaDoTopico, type DecisaoDaStaff } from "./telas.ts";

export type Resultado = { ok: true } | { ok: false; erro: string };

async function canalDe(guild: Guild, chave: string) {
  const id = lerEstado().canais[chave];
  const c = id ? await guild.channels.fetch(id).catch(() => null) : null;
  return c?.isTextBased() && c.isSendable() ? c : null;
}

export async function topicoDe(guild: Guild, r: Rascunho): Promise<ThreadChannel | null> {
  if (!r.topico) return null;
  const t = await guild.channels.fetch(r.topico).catch(() => null);
  return t?.isThread() ? t : null;
}

/** Tópico de criação/edição parado por mais que isso some (o progresso fica no banco). */
export const TOPICO_PARADO_MS = 2 * 60 * 60 * 1000;

/**
 * Roda de tempos em tempos: apaga o tópico de quem está PREENCHENDO e não mexe há 2 h
 * (pedido do dono). "Criar personagem" abre outro tópico, onde a pessoa parou.
 * Ficha enviada (pendente) não: a resposta da equipe chega no tópico.
 */
export async function fecharTopicosParados(guild: Guild): Promise<void> {
  const agora = Date.now();
  for (const [usuario, r, gravadoEm] of RASCUNHOS.todosComData()) {
    if (r.status !== "preenchendo" || !r.topico || agora - gravadoEm < TOPICO_PARADO_MS) continue;
    const t = await topicoDe(guild, r);
    if (t) await t.delete("Criação de ficha parada há 2 h (o progresso fica salvo)").catch((e) => console.error("Apagar tópico parado:", e));
    // Grava direto no banco sem o tópico: a data de gravação muda, mas sem tópico ele não volta aqui.
    const { topico: _t, tela: _m, ...resto } = r;
    RASCUNHOS.gravar(usuario, resto as Rascunho);
  }
}

/** Manda uma tela NOVA no tópico (no fim da conversa) e apaga a antiga. */
export async function novaTela(guild: Guild, r: Rascunho): Promise<Rascunho> {
  const t = await topicoDe(guild, r);
  if (!t) return r;
  if (t.archived) await t.setArchived(false).catch(() => {});
  const nova = await t.send(await telaDoTopico(r));
  if (r.tela) await t.messages.delete(r.tela).catch(() => {});
  return RASCUNHOS.gravar(r.usuario, { ...r, tela: nova.id });
}

async function cartao(r: Rascunho, decisao?: DecisaoDaStaff): Promise<Payload> {
  return cartaoDaAnalise(r, {
    antes: r.tipo === "edicao" ? FICHAS.pegar(r.usuario) : null,
    parecidos: r.origem === "obra" && r.chavePersonagem ? parecidosCom(r.chavePersonagem, r.usuario) : [],
    decisao,
  });
}

/** O jogador enviou: cartão novo para a staff (com aviso ao Moderator). */
export async function enviarParaStaff(guild: Guild, r: Rascunho): Promise<Rascunho> {
  const canal = await canalDe(guild, "staff_fichas");
  if (!canal) throw new Error("Não encontrei o canal de análise de fichas. Avise a equipe.");
  const moderador = lerEstado().cargos.moderator;
  const p = await cartao(r);
  const msg = await canal.send(p);
  // Marca a equipe numa mensagem curta à parte (o cartão não marca ninguém).
  if (moderador) await canal.send({ ...avisoParaEquipe(moderador), allowedMentions: { roles: [moderador] } }).catch(() => {});
  return RASCUNHOS.gravar(r.usuario, { ...r, analise: msg.id });
}

// Container mínimo, só para a marcação (regra 1: nada de content solto).
const avisoParaEquipe = (cargo: string): Payload => cartaoBase("staff", [aviso("info", `<@&${cargo}>, ficha nova para analisar.`)]);

/** Atualiza o cartão da staff com a decisão (some com os botões). */
async function marcarCartao(guild: Guild, r: Rascunho, decisao: DecisaoDaStaff) {
  if (!r.analise) return;
  const canal = await canalDe(guild, "staff_fichas");
  if (!canal) return;
  await canal.messages.edit(r.analise, edicao(await cartao(r, decisao))).catch((e) => console.error("Cartão da staff:", e));
}

/** Cargo de localização da cidade da ficha (tira os outros de cidade). */
/**
 * Cargos de quem tem ficha: 📜 Ficha Aprovada + a localização da cidade (tira as outras cidades,
 * inclusive o Hanazono que a Integração dá a quem entra). Usado na aprovação e quando alguém que
 * tem personagem SAI e VOLTA ao servidor (a ficha nunca é apagada por sair).
 * Quando existir o sistema de viagem, a cidade daqui passa a ser onde o personagem está.
 * Devolve true se precisou dar algum cargo.
 */
export async function devolverCargos(guild: Guild, usuario: string, cidade: string): Promise<boolean> {
  const estado = lerEstado();
  const membro = await guild.members.fetch(usuario).catch(() => null);
  if (!membro) return false;
  const daqui = estado.cargos[`loc_${cidade}`];
  const outros = REGIOES.map((r) => estado.cargos[`loc_${r.chave}`]).filter((id): id is string => !!id && id !== daqui);
  const faltam = [daqui, estado.cargos.ficha_aprovada].filter((id): id is string => !!id && !membro.roles.cache.has(id));
  await membro.roles.remove(outros.filter((id) => membro.roles.cache.has(id))).catch(() => {});
  if (faltam.length) await membro.roles.add(faltam).catch((e) => console.error("Cargos da ficha:", e));
  return faltam.length > 0;
}

const DADOS: (keyof DadosDoPersonagem)[] = [
  "nome", "origem", "personagem", "obra", "chavePersonagem", "aparencia", "personalidade", "historia", "cidade", "raca", "idade", "atributos", "potencial",
];
const soDados = (r: Partial<DadosDoPersonagem>) => Object.fromEntries(DADOS.filter((k) => r[k] !== undefined).map((k) => [k, r[k]])) as unknown as DadosDoPersonagem;

async function fecharTopico(guild: Guild, r: Rascunho, aviso: Payload) {
  const t = await topicoDe(guild, r);
  if (!t) return;
  await t.send(aviso).catch(() => {});
  if (r.tela) await t.messages.delete(r.tela).catch(() => {});
  await t.setLocked(true).catch(() => {});
  await t.setArchived(true).catch(() => {});
}

export async function aprovar(guild: Guild, usuario: string, staff: string): Promise<Resultado> {
  const r = RASCUNHOS.pegar(usuario);
  if (!r || r.status !== "pendente") return { ok: false, erro: "Essa ficha não está esperando análise." };
  if (r.origem === "obra" && r.chavePersonagem) {
    const dono = donoDe(r.chavePersonagem, usuario);
    if (dono && !dono.pendente) return { ok: false, erro: `**${dono.personagem}** já é de <@${dono.usuario}>. Peça ajuste na Origem.` };
  }
  const antes = FICHAS.pegar(usuario);
  if (r.tipo === "criacao" && antes) return { ok: false, erro: "Essa pessoa já tem ficha aprovada." };

  const decisao: DecisaoDaStaff = { tipo: "aprovada", por: staff };
  const ficha: Ficha = {
    ...(antes ?? {}),
    ...soDados(r),
    usuario,
    aprovadaEm: antes?.aprovadaEm ?? new Date().toISOString(),
    aprovadaPor: antes?.aprovadaPor ?? staff,
  };
  if (r.origem === "oc") {
    delete ficha.personagem;
    delete ficha.obra;
    delete ficha.chavePersonagem;
  }

  // Aparência de outra obra: a antiga sai da lista, a nova entra.
  if (antes?.chavePersonagem && antes.chavePersonagem !== ficha.chavePersonagem && APARENCIAS.pegar(antes.chavePersonagem)?.usuario === usuario) {
    APARENCIAS.apagar(antes.chavePersonagem);
  }
  if (ficha.origem === "obra" && ficha.chavePersonagem) {
    if (antes?.chavePersonagem !== ficha.chavePersonagem || !APARENCIAS.pegar(ficha.chavePersonagem)) {
      APARENCIAS.gravar(ficha.chavePersonagem, { usuario, personagem: ficha.personagem ?? "", obra: ficha.obra ?? "", desde: new Date().toISOString() });
    }
    ficha.aparenciaLiberada = false;
    ficha.perdidaAvisada = false;
  } else {
    delete ficha.aparenciaLiberada;
    delete ficha.perdidaAvisada;
  }

  // A ficha completa no ✅・aprovação-de-fichas (que também é o arquivo): edita a de antes (edição)
  // ou manda uma nova (`arquivoMsg` guarda o id).
  const resultado = await canalDe(guild, "aprovacao");
  if (resultado) {
    const velho = ficha.arquivoMsg ? await resultado.messages.fetch(ficha.arquivoMsg).catch(() => null) : null;
    const p = await cartaoDaFichaAprovada(ficha);
    const novo = velho ? await velho.edit(edicao(p)) : await resultado.send(p);
    ficha.arquivoMsg = novo.id;
  }
  FICHAS.gravar(usuario, ficha);
  RASCUNHOS.apagar(usuario);
  ATIVIDADE.gravar(usuario, { ultima: Date.now() });
  if (antes && antes.aparencia !== ficha.aparencia) apagarImagemSemUso(antes.aparencia);

  if (r.tipo === "criacao") {
    await devolverCargos(guild, usuario, ficha.cidade);
    // Economia (quando existir): +2.000 M¥ por ficha aprovada — 500 para o jogador, 1.500 para o MiBank.
  }
  await marcarCartao(guild, r, decisao);
  await fecharTopico(guild, r, await avisoDeDecisao(r, decisao));
  await atualizarListaDeAparencias(guild).catch((e) => console.error("Lista de aparências:", e));
  return { ok: true };
}

/** Ficha NOVA que não passou: o resultado também sai no ✅・aprovação-de-fichas (sem o motivo). Edição não. */
async function publicarResultado(guild: Guild, r: Rascunho, d: Exclude<DecisaoDaStaff, { tipo: "aprovada" }>) {
  if (r.tipo !== "criacao") return;
  const canal = await canalDe(guild, "aprovacao");
  await canal?.send(await cartaoDoResultado(r, d)).catch((e) => console.error("Resultado da ficha:", e));
}

export async function pedirAjustes(guild: Guild, usuario: string, staff: string, partes: Parte[], motivo: string): Promise<Resultado> {
  const r = RASCUNHOS.pegar(usuario);
  if (!r || r.status !== "pendente") return { ok: false, erro: "Essa ficha não está esperando análise." };
  if (!partes.length) return { ok: false, erro: "Marque pelo menos uma parte." };
  const decisao: DecisaoDaStaff = { tipo: "ajustes", por: staff, partes, motivo };
  await marcarCartao(guild, r, decisao);
  await publicarResultado(guild, r, decisao);
  const velhaImagem = r.aparencia;
  const novo = RASCUNHOS.gravar(usuario, { ...limparPartes(r, partes), status: "preenchendo", pendencias: partes, motivo, analise: undefined, confirmar: undefined });
  if (partes.includes("aparencia")) apagarImagemSemUso(velhaImagem);
  const t = await topicoDe(guild, novo);
  if (t) {
    if (t.archived) await t.setArchived(false).catch(() => {});
    await t.send({ ...(await avisoDeDecisao(novo, decisao)), allowedMentions: { users: [usuario] } }).catch(() => {});
  }
  await novaTela(guild, novo);
  return { ok: true };
}

export async function recusar(guild: Guild, usuario: string, staff: string, motivo: string): Promise<Resultado> {
  const r = RASCUNHOS.pegar(usuario);
  if (!r || r.status !== "pendente") return { ok: false, erro: "Essa ficha não está esperando análise." };
  const decisao: DecisaoDaStaff = { tipo: "recusada", por: staff, motivo };
  await marcarCartao(guild, r, decisao);
  await publicarResultado(guild, r, decisao);
  RASCUNHOS.apagar(usuario);
  apagarImagemSemUso(r.aparencia);
  await fecharTopico(guild, r, { ...(await avisoDeDecisao(r, decisao)), allowedMentions: { users: [usuario] } });
  return { ok: true };
}
