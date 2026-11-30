// Análise da staff: a ficha (ou edição) enviada vira um cartão no 📥・análise-de-fichas
// com Aprovar / Pedir ajustes / Recusar. A resposta chega no tópico do jogador; só a
// aprovação aparece em público (✅・aprovação-de-fichas).

import { MessageFlags, type Attachment, type Guild, type Message, type ThreadChannel } from "discord.js";
import { colecao } from "../../data/banco.ts";
import { REGIOES } from "../../data/estrutura.ts";
import { BASE_DO_PERSONAGEM } from "../../data/comunidade.ts";
import { lerEstado } from "../../data/estado.ts";
import { aviso, cartao as cartaoBase, edicao, type Payload } from "../../ui/container.ts";
import { cargosDaFichaNova } from "../progresso.ts";
import { creditarPersonagem } from "../economia.ts";
import { VAGAS, nomeNaArvore, paisDe, trocarDePersonagem } from "../familia.ts";
import { nascerPersonagem, potencialDosPais } from "./nascimento.ts";
import { LOCAIS, cargosDeLocal, definirCidade } from "../viagem.ts";
import type { ChaveCidade } from "../../data/cidades.ts";
import { atualizarListaDeAparencias } from "./aparencias.ts";
import { racaPorChave, type Atributos } from "../../data/racas.ts";
import { APARENCIAS, ATIVIDADE, FICHAS, RASCUNHOS, ROLAGENS, apagarImagemSemUso, donoDe, parecidosCom } from "./dados.ts";
import { limparPartes, migrarGeneroAntigo, type DadosDoPersonagem, type Ficha, type Parte, type Rascunho } from "./regras.ts";
import { avisoDeDecisao, cartaoDaAnalise, cartaoDaFichaAprovada, cartaoDoResultado, telaDoTopico, type DecisaoDaStaff } from "./telas.ts";
import { ehContaAdmin } from "../conta-admin.ts";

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

/** `antes`: a ficha de antes da edição (na aprovação, FICHAS já tem a nova; sem isso o cartão diria "Nada mudou"). */
async function cartao(r: Rascunho, decisao?: DecisaoDaStaff, antes?: Ficha | null): Promise<Payload> {
  return cartaoDaAnalise(r, {
    antes: r.tipo === "edicao" ? (antes !== undefined ? antes : FICHAS.pegar(r.usuario)) : null,
    parecidos: r.origem === "obra" && r.chavePersonagem ? parecidosCom(r.chavePersonagem, r.usuario) : [],
    decisao,
    pais: paisDoFilho(r, decisao),
  });
}

/**
 * Ficha de filho: os nomes dos pais (a imagem mostra "Filho(a) de X & Y"). Na aprovação a vaga já foi
 * consumida (trocarDePersonagem), então os pais vêm da árvore; em outro caso, sem vaga, não mostra.
 */
function paisDoFilho(r: Rascunho, decisao?: DecisaoDaStaff): readonly [string, string] | null {
  if (!r.filho) return null;
  const pais = VAGAS.pegar(r.filho)?.pais ?? (decisao?.tipo === "aprovada" ? paisDe(r.usuario) : []);
  return pais.length >= 2 ? [nomeNaArvore(pais[0]!), nomeNaArvore(pais[1]!)] : null;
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
async function marcarCartao(guild: Guild, r: Rascunho, decisao: DecisaoDaStaff, antes?: Ficha | null) {
  if (!r.analise) return;
  const canal = await canalDe(guild, "staff_fichas");
  if (!canal) return;
  await canal.messages.edit(r.analise, edicao(await cartao(r, decisao, antes))).catch((e) => console.error("Cartão da staff:", e));
}

/** Cargo de localização da cidade da ficha (tira os outros de cidade). */
/**
 * Cargos de quem tem ficha: 📜 Ficha Aprovada + a localização da cidade (tira as outras cidades)
 * + Membro, 🧳 Visitante e as divisórias (BASE_DO_PERSONAGEM). Usado na aprovação e quando alguém que
 * tem personagem SAI e VOLTA ao servidor (a ficha nunca é apagada por sair).
 * A cidade é onde o personagem ESTÁ (viagem); quem nunca viajou começa na cidade escolhida na ficha.
 * Devolve true se precisou dar algum cargo.
 */
export async function devolverCargos(guild: Guild, usuario: string, cidade: string): Promise<boolean> {
  const estado = lerEstado();
  const membro = await guild.members.fetch(usuario).catch(() => null);
  if (!membro) return false;
  // Onde o personagem está (viagem); quem nunca viajou começa na cidade da ficha. A escola da cidade vem junto.
  if (!LOCAIS.pegar(usuario)) definirCidade(usuario, cidade as ChaveCidade);
  const daqui = cargosDeLocal(usuario).map((k) => estado.cargos[k]).filter((id): id is string => !!id);
  const outros = REGIOES.map((r) => estado.cargos[`loc_${r.chave}`]).filter((id): id is string => !!id && !daqui.includes(id));
  const base = BASE_DO_PERSONAGEM.map((k) => estado.cargos[k]);
  const faltam = [...daqui, estado.cargos.ficha_aprovada, ...base].filter((id): id is string => !!id && !membro.roles.cache.has(id));
  await membro.roles.remove(outros.filter((id) => membro.roles.cache.has(id))).catch(() => {});
  if (faltam.length) await membro.roles.add(faltam).catch((e) => console.error("Cargos da ficha:", e));
  return faltam.length > 0;
}

const DADOS: (keyof DadosDoPersonagem)[] = [
  "nome", "sexo", "genero", "origem", "personagem", "obra", "chavePersonagem", "aparencia", "personalidade", "historia", "cidade", "raca", "idade", "atributos", "potencial",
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

/**
 * A ficha completa no ✅・aprovação-de-fichas (que também é o arquivo): edita a de antes ou manda
 * uma nova. Grava o id em `ficha.arquivoMsg` (quem chama salva a ficha).
 */
async function publicarFicha(guild: Guild, ficha: Ficha): Promise<void> {
  const resultado = await canalDe(guild, "aprovacao");
  if (!resultado) return;
  const velho = ficha.arquivoMsg ? await resultado.messages.fetch(ficha.arquivoMsg).catch(() => null) : null;
  // Conta de admin (conta-admin.ts): a ficha não fica junto das aprovadas.
  if (ehContaAdmin(ficha.usuario)) {
    await velho?.delete().catch(() => {});
    delete ficha.arquivoMsg;
    return;
  }
  const p = await cartaoDaFichaAprovada(ficha, paisDaFicha(ficha.usuario));
  const novo = velho ? await velho.edit(edicao(p)) : await resultado.send(p);
  ficha.arquivoMsg = novo.id;
}

/** Ficha de filho: os nomes dos pais pela árvore (o "Filho(a) de X & Y" da imagem). */
function paisDaFicha(usuario: string): readonly [string, string] | null {
  const pais = paisDe(usuario);
  return pais.length >= 2 ? [nomeNaArvore(pais[0]!), nomeNaArvore(pais[1]!)] : null;
}

const MIGRACOES = colecao<{ em: number; feitas?: string[] }>("migracoes");

/**
 * Fichas na folha em imagem (pedido do dono, 27/11/2026), uma vez ao ligar:
 *   - ✅・aprovação-de-fichas: cada cartão de ficha aprovada é redesenhado no modelo novo (só edita: mensagem
 *     que sumiu não é postada de novo). Quem já foi fica em `feitas`, então cair no meio não repete.
 *   - 📥・análise-de-fichas: os cartões antigos perdem a cópia da aparência "no tamanho original" (a imagem
 *     já mostra a aparência inteira). Só tira esse bloco: a decisão, o motivo e o "Mudou" ficam como estavam.
 */
export async function redesenharFichasNaImagem(guild: Guild): Promise<void> {
  const marca = MIGRACOES.pegar("fichas-img");
  if (marca?.em) return;
  const feitas = new Set(marca?.feitas ?? []);
  const aprovacao = await canalDe(guild, "aprovacao");
  if (aprovacao) {
    for (const [usuario, f] of FICHAS.todos()) {
      if (feitas.has(usuario) || !f.arquivoMsg) continue;
      const msg = await aprovacao.messages.fetch(f.arquivoMsg).catch(() => null);
      if (msg) {
        const ok = await msg.edit(edicao(await cartaoDaFichaAprovada(f, paisDaFicha(usuario)))).then(() => true, (e) => (console.error(`Ficha de ${f.nome} (imagem):`, e), false));
        if (!ok) continue;
      }
      feitas.add(usuario);
      MIGRACOES.gravar("fichas-img", { em: 0, feitas: [...feitas] });
    }
  }
  const staff = await canalDe(guild, "staff_fichas");
  let limpos = 0;
  if (staff) {
    let antes: string | undefined;
    for (;;) {
      const lote = await staff.messages.fetch({ limit: 100, ...(antes ? { before: antes } : {}) }).catch(() => null);
      if (!lote?.size) break;
      for (const msg of lote.values()) {
        if (msg.author.id !== guild.client.user.id) continue;
        if (await tirarAparenciaRepetida(msg)) limpos++;
      }
      antes = lote.last()!.id;
      if (lote.size < 100) break;
    }
  }
  MIGRACOES.gravar("fichas-img", { em: Date.now(), feitas: [...feitas] });
  console.log(`[ficha] folha em imagem: ${feitas.size} ficha(s) aprovada(s) redesenhada(s), ${limpos} cartão(ões) da análise sem a aparência repetida`);
}

type Bruto = { type: number; content?: string; components?: Bruto[]; items?: { media: { url: string } }[]; media?: { url: string }; file?: { url: string }; accessory?: Bruto; [k: string]: unknown };

/** O id do anexo numa URL da CDN (…/attachments/<canal>/<id>/<nome>). */
const idDoAnexo = (url: string) => /\/attachments\/\d+\/(\d+)\//.exec(url)?.[1] ?? null;

/**
 * Tira do cartão da análise o bloco "🖼️ Aparência enviada, no tamanho original" (o texto, a galeria
 * embaixo e a divisória de antes) e o anexo dele; o resto da mensagem fica igual. Devolve se mudou.
 */
async function tirarAparenciaRepetida(msg: Message): Promise<boolean> {
  const raiz = msg.components[0]?.toJSON() as Bruto | undefined;
  const filhos = raiz?.components;
  if (!raiz || raiz.type !== 17 || !filhos) return false;
  const i = filhos.findIndex((c) => c.type === 10 && c.content?.includes("no tamanho original"));
  if (i < 0) return false;
  const galeria = filhos[i + 1]?.type === 12 ? filhos[i + 1]! : null;
  const fora = new Set((galeria?.items ?? []).map((it) => idDoAnexo(it.media.url)).filter(Boolean));
  const ini = filhos[i - 1]?.type === 14 ? i - 1 : i;
  filhos.splice(ini, i - ini + 1 + (galeria ? 1 : 0));
  const ficam = [...msg.attachments.values()].filter((a) => !fora.has(a.id));
  // As outras imagens apontam para o anexo pelo nome (a URL da CDN expira).
  const porId = new Map<string, Attachment>(ficam.map((a) => [a.id, a]));
  const apontar = (m?: { url: string }) => {
    if (!m) return;
    const a = porId.get(idDoAnexo(m.url) ?? "");
    const url = a ? `attachment://${a.name}` : m.url;
    // Só a URL volta (largura, proxy_url etc. vêm da leitura e não fazem parte do envio).
    for (const k of Object.keys(m)) delete (m as Record<string, unknown>)[k];
    m.url = url;
  };
  const andar = (c: Bruto) => {
    c.items?.forEach((it) => apontar(it.media));
    apontar(c.media);
    apontar(c.file);
    if (c.accessory) andar(c.accessory);
    c.components?.forEach(andar);
  };
  andar(raiz);
  return msg.edit({ components: [raiz as never], attachments: ficam, flags: MessageFlags.IsComponentsV2 })
    .then(() => true, (e) => (console.error("Cartão da análise (aparência repetida):", e), false));
}

/**
 * Sorteio do potencial de uma ficha JÁ APROVADA (de antes do potencial existir): vai direto para
 * a ficha, sem passar pela staff (é sorteio, não escolha), e o cartão no ✅ é atualizado.
 */
export async function aplicarPotencial(guild: Guild, usuario: string, atributos: Atributos, potencial: Atributos): Promise<void> {
  const f = FICHAS.pegar(usuario);
  if (!f) return;
  const nova: Ficha = { ...f, atributos, potencial };
  await publicarFicha(guild, nova).catch((e) => console.error("Cartão da ficha:", e));
  FICHAS.gravar(usuario, nova);
}

/**
 * Fichas aprovadas antes do potencial (25/11/2026) guardam os atributos sorteados no formato
 * velho: passam a ter os INICIAIS da raça, e o potencial se a pessoa já tiver sorteado (senão ela
 * sorteia uma vez, pela edição). Roda ao ligar o bot; não mexe em ficha já no formato novo.
 */
export async function migrarFichasSemPotencial(guild: Guild): Promise<void> {
  for (const [usuario, f] of FICHAS.todos()) {
    const raca = racaPorChave(f.raca);
    if (!raca || (f.potencial && f.atributos)) continue;
    const pot = ROLAGENS.pegar(usuario)?.potencial;
    const nova: Ficha = { ...f, atributos: { ...raca.inicial }, ...(pot ? { potencial: pot } : {}) };
    await publicarFicha(guild, nova).catch((e) => console.error("Cartão da ficha:", e));
    FICHAS.gravar(usuario, nova);
    console.log(`[ficha] ${f.nome}: atributos no formato novo${pot ? " (com o potencial sorteado)" : " (falta sortear o potencial)"}`);
  }
}

/**
 * Sexo e gênero viraram duas escolhas (26/11/2026): fichas e rascunhos com o "gênero" antigo
 * (masculino/feminino/hermafrodita) passam para o formato novo (`migrarGeneroAntigo`). Roda ao ligar;
 * o cartão da ficha no ✅ acompanha.
 */
export async function migrarGenerosAntigos(guild: Guild): Promise<void> {
  for (const [usuario, r] of RASCUNHOS.todos()) {
    const novo = migrarGeneroAntigo(r);
    if (novo) RASCUNHOS.gravar(usuario, novo);
  }
  for (const [usuario, f] of FICHAS.todos()) {
    const nova = migrarGeneroAntigo(f);
    if (!nova) continue;
    await publicarFicha(guild, nova).catch((e) => console.error("Cartão da ficha:", e));
    FICHAS.gravar(usuario, nova);
    console.log(`[ficha] ${f.nome}: sexo e gênero no formato novo`);
  }
}

export async function aprovar(guild: Guild, usuario: string, staff: string): Promise<Resultado> {
  const r = RASCUNHOS.pegar(usuario);
  if (!r || r.status !== "pendente") return { ok: false, erro: "Essa ficha não está esperando análise." };
  if (r.origem === "obra" && r.chavePersonagem) {
    const dono = donoDe(r.chavePersonagem, usuario);
    if (dono && !dono.pendente) return { ok: false, erro: `**${dono.personagem}** já é de <@${dono.usuario}>. Peça ajuste na Origem.` };
  }
  const antes = FICHAS.pegar(usuario);
  if (r.tipo === "criacao" && antes && !r.filho) return { ok: false, erro: "Essa pessoa já tem ficha aprovada." };

  const decisao: DecisaoDaStaff = { tipo: "aprovada", por: staff };
  // Ficha de FILHO (troca de personagem, familia.ts): nasce do zero, não do personagem antigo.
  const base = r.filho ? undefined : antes;
  const ficha: Ficha = {
    ...(base ?? {}),
    ...soDados(r),
    usuario,
    aprovadaEm: base?.aprovadaEm ?? new Date().toISOString(),
    aprovadaPor: base?.aprovadaPor ?? staff,
  };
  // 💎 Manteve a raça e o potencial pagos do personagem anterior: continuam pagos (permanentes.ts).
  if (r.tipo === "criacao" && r.manteve) ficha.pago = true;
  // Atributos evoluem fora da edição (pontos de nível): a edição aprovada não volta o que já subiu.
  if (r.tipo === "edicao" && antes?.potencial) ficha.atributos = antes.atributos;
  if (r.origem === "oc") {
    delete ficha.personagem;
    delete ficha.obra;
    delete ficha.chavePersonagem;
  }

  // Aparência de outra obra: a antiga sai da lista, a nova entra.
  if (antes?.chavePersonagem && antes.chavePersonagem !== ficha.chavePersonagem && APARENCIAS.pegar(antes.chavePersonagem)?.usuario === usuario) {
    APARENCIAS.apagar(antes.chavePersonagem);
  }
  if (ficha.origem === "obra" && ficha.chavePersonagem && ehContaAdmin(usuario)) {
    // Conta de admin: a aparência fica livre (fora do 🎭・aparências-em-uso) e não volta sozinha.
    if (APARENCIAS.pegar(ficha.chavePersonagem)?.usuario === usuario) APARENCIAS.apagar(ficha.chavePersonagem);
    ficha.aparenciaLiberada = true;
    ficha.perdidaAvisada = true;
  } else if (ficha.origem === "obra" && ficha.chavePersonagem) {
    if (antes?.chavePersonagem !== ficha.chavePersonagem || !APARENCIAS.pegar(ficha.chavePersonagem)) {
      APARENCIAS.gravar(ficha.chavePersonagem, { usuario, personagem: ficha.personagem ?? "", obra: ficha.obra ?? "", desde: new Date().toISOString() });
    }
    ficha.aparenciaLiberada = false;
    ficha.perdidaAvisada = false;
  } else {
    delete ficha.aparenciaLiberada;
    delete ficha.perdidaAvisada;
  }

  // Troca de personagem: confere a vaga ANTES de publicar; o antigo só vira NPC depois que o cartão da ficha nova saiu
  // (se o Discord falhar ao publicar, nada mudou e a pessoa continua com o personagem dela).
  if (r.filho && !VAGAS.pegar(r.filho)) return { ok: false, erro: "Esse filho já foi assumido por outra pessoa." };
  await publicarFicha(guild, ficha);
  // Herdeiro de uma Lenda: o +1 de potencial do filho sai dos pais ANTES da troca (ela limpa o Destino de quem troca).
  const potencialHerdado = potencialDosPais(r);
  if (r.filho && antes) {
    const t = trocarDePersonagem(usuario, r.filho, antes);
    if (!t.ok) return t;
  }
  FICHAS.gravar(usuario, ficha);
  // 🌠🧩 O Destino e os 2 Dotes de nascimento vão para o personagem (depois da troca, que limpa os do antigo).
  nascerPersonagem(usuario, r, potencialHerdado);
  RASCUNHOS.apagar(usuario);
  ATIVIDADE.gravar(usuario, { ultima: Date.now() });
  if (antes && antes.aparencia !== ficha.aparencia) apagarImagemSemUso(antes.aparencia);

  if (r.tipo === "criacao") {
    await devolverCargos(guild, usuario, ficha.cidade);
    await cargosDaFichaNova(guild, usuario);
    // Economia: o personagem novo recebe o inicial (o filho não: ele herda).
    if (!r.filho) creditarPersonagem(usuario);
  }
  await marcarCartao(guild, r, decisao, antes ?? null);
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

/**
 * Conta de admin ligada ou desligada (/admin conta-admin): a ficha sai do (ou volta ao) ✅・aprovação-de-fichas e a
 * aparência de outra obra fica livre (ou volta, se ninguém pegou). Devolve o que aconteceu com a aparência.
 */
export async function ajustarFichaDaContaAdmin(guild: Guild, usuario: string): Promise<string | null> {
  const ficha = FICHAS.pegar(usuario);
  if (!ficha) return null;
  const f: Ficha = { ...ficha };
  let aparencia: string | null = null;
  if (f.origem === "obra" && f.chavePersonagem) {
    if (ehContaAdmin(usuario)) {
      if (APARENCIAS.pegar(f.chavePersonagem)?.usuario === usuario) APARENCIAS.apagar(f.chavePersonagem);
      f.aparenciaLiberada = true;
      f.perdidaAvisada = true;
      aparencia = `${f.personagem ?? "a aparência"} ficou livre`;
    } else if (!APARENCIAS.pegar(f.chavePersonagem)) {
      APARENCIAS.gravar(f.chavePersonagem, { usuario, personagem: f.personagem ?? "", obra: f.obra ?? "", desde: new Date().toISOString() });
      f.aparenciaLiberada = false;
      f.perdidaAvisada = false;
      aparencia = `${f.personagem ?? "a aparência"} voltou a ser sua`;
    } else if (APARENCIAS.pegar(f.chavePersonagem)?.usuario !== usuario) {
      aparencia = `${f.personagem ?? "a aparência"} já foi pega por outra pessoa: escolha outra em Editar ficha`;
    }
  }
  await publicarFicha(guild, f);
  FICHAS.gravar(usuario, f);
  await atualizarListaDeAparencias(guild).catch((e) => console.error("Lista de aparências:", e));
  return aparencia;
}

