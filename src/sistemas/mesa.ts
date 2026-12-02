// MESA DE TROCA (/trocar usuario, 25/11/2026, pedido do dono). Estudado de jogos com troca entre
// jogadores (RuneScape, Guild Wars, Torn, EVE, Neverwinter) para dar qualidade de vida e evitar golpe:
//
//   - Mesa AO VIVO no canal: os dois montam juntos, cada um no seu lado (vários itens e Mi-Yens),
//     pelo botão ✏️ Minha oferta (tela só sua). Pôr e tirar à vontade: é a contra-proposta natural.
//   - ✅ PRONTO de cada um. QUALQUER mudança desmarca os dois e avisa quem mudou (o golpe mais comum
//     é trocar o item no último segundo; Guild Wars, Neverwinter e DDO fazem o mesmo).
//   - Com os dois prontos: REVISÃO FINAL (o segundo passo do RuneScape): tudo listado, Mi-Yens em
//     número E por extenso (o RuneScape fez isso por golpes de zero perdido) e alerta se um lado não
//     recebe nada. Os dois confirmam de novo; aí a troca sai numa TRANSAÇÃO, tudo ou nada.
//   - Uma mesa por pessoa; fecha sozinha depois de 15 min parada; qualquer um dos dois cancela.
//
// IDs: mesa:<editar|pronto|confirmar|voltar|cancelar>:<mesa>   (botões da mensagem no canal)
//      mesaed:<por|tirar>:<mesa> (menus) e mesaed:fechar:<mesa>  (tela "Minha oferta", efêmera)
//      formulário mesaform:<mesa>:<item ou VALOR_DINHEIRO>
//
// As telas são IMAGEM (pedido do dono, 27/11/2026; src/ui/mesa-imagem.ts): a mesa de madeira vista de cima, um lado para
// cada um (retrato, estado, os itens em quadradinhos, os Mi-Yens; na revisão, também por extenso), o carimbo PRONTO e as
// setas no meio. A mensagem no canal é redesenhada a cada mudança (o anexo vai junto na edição).

import { randomUUID } from "node:crypto";
import {
  AttachmentBuilder, ButtonStyle, type ButtonInteraction, type Client, type Interaction, type ModalSubmitInteraction, type StringSelectMenuInteraction, type User,
} from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { COR, aviso, botao, cartao, divisoria, edicao, imagem, linha, menu, rodape, texto, type Payload } from "../ui/container.ts";
import { kaomoji } from "../ui/enfeites.ts";
import { desenharMesa, type EstadoDoLado, type LadoDaMesa, type MesaNaImagem } from "../ui/mesa-imagem.ts";
import { FICHAS, caminhoDaImagem } from "./ficha/dados.ts";
import {
  MOCHILAS, MOEDA, formularioDeQuantidade, ienes, mochilaDe, porExtenso,
  quantidadeDoFormulario, semEspaco, trocarVarias, type Coisa, type Recado,
} from "./mochila.ts";
import { MAX_NA_LISTA, VALOR_DINHEIRO, coisasNaImagem, disponivel, opcoesParaPor, opcoesParaTirar, porNaLista, tirarDaLista } from "./oferecer.ts";
import { conferirJogadores, efemera, nomeDoPersonagem } from "./trocas.ts";
import { lancar } from "./economia.ts";
import { gastoQueNaoPassa } from "./equipamento.ts";

export interface Mesa {
  /** Quem abriu a mesa e quem foi chamado. */
  a: string;
  b: string;
  /** O que cada um põe na mesa (id do usuário → lista). */
  ofertas: Record<string, Coisa[]>;
  /** Quem marcou ✅ Pronto (fase "montando"). */
  prontos: string[];
  fase: "montando" | "revisao";
  /** Quem confirmou na revisão final. */
  confirmados: string[];
  canal: string;
  mensagem?: string;
  /** Última mexida (a mesa fecha sozinha depois de INATIVA_MS parada). */
  atualizada: number;
  /** "Fulano mudou a oferta": aparece na mesa até a próxima mexida. */
  aviso?: string;
}

/** Coleção "mesas", id = uuid. */
export const MESAS = colecao<Mesa>("mesas");
export const INATIVA_MS = 15 * 60 * 1000;

const ativa = (m: Mesa, agora = Date.now()) => agora - m.atualizada <= INATIVA_MS;
const participa = (m: Mesa, u: string) => m.a === u || m.b === u;
const outroDe = (m: Mesa, u: string) => (m.a === u ? m.b : m.a);
const ofertaDe = (m: Mesa, u: string) => m.ofertas[u] ?? [];

/** A mesa aberta (e não vencida) de alguém. */
export function mesaDe(usuario: string): [string, Mesa] | null {
  return MESAS.todos().find(([, m]) => participa(m, usuario) && ativa(m)) ?? null;
}

// ---------------- Regras (puras: recebem a mesa e devolvem a nova) ----------------

/** Mudou a oferta de alguém: desmarca os prontos e as confirmações dos dois e volta a montar. */
export function mudarOferta(m: Mesa, quem: string, novaLista: Coisa[], agora = Date.now()): Mesa {
  return {
    ...m, ofertas: { ...m.ofertas, [quem]: novaLista }, prontos: [], confirmados: [], fase: "montando", atualizada: agora,
    aviso: `${nomeDoPersonagem(quem)} mudou a oferta: os prontos foram desmarcados. Confiram de novo.`,
  };
}

export type Passo = { ok: true; mesa: Mesa } | { ok: false; erro: string };

/** ✅ Pronto (ou desmarcar). Com os dois prontos, a mesa vai para a revisão final. */
export function alternarPronto(m: Mesa, quem: string, agora = Date.now()): Passo {
  if (m.fase !== "montando") return { ok: false, erro: "A mesa já está na revisão final." };
  if (!ofertaDe(m, m.a).length && !ofertaDe(m, m.b).length) return { ok: false, erro: "A mesa está vazia: ponham alguma coisa antes." };
  const prontos = m.prontos.includes(quem) ? m.prontos.filter((x) => x !== quem) : [...m.prontos, quem];
  const dois = prontos.includes(m.a) && prontos.includes(m.b);
  const { aviso: _aviso, ...resto } = m;
  return { ok: true, mesa: { ...resto, prontos, fase: dois ? "revisao" : "montando", confirmados: [], atualizada: agora } };
}

/** Confirmar na revisão final. */
export function confirmarNaRevisao(m: Mesa, quem: string, agora = Date.now()): Passo {
  if (m.fase !== "revisao") return { ok: false, erro: "A mesa voltou a ser montada: confira de novo." };
  const confirmados = m.confirmados.includes(quem) ? m.confirmados : [...m.confirmados, quem];
  return { ok: true, mesa: { ...m, confirmados, atualizada: agora } };
}

/** Voltar a editar: sai da revisão e desmarca tudo. */
export const voltarAMontar = (m: Mesa, agora = Date.now()): Mesa =>
  ({ ...m, fase: "montando", prontos: [], confirmados: [], atualizada: agora });

export const osDoisConfirmaram = (m: Mesa) => m.confirmados.includes(m.a) && m.confirmados.includes(m.b);

class Desfeita extends Error {}

/** Lê, aplica e grava a mesa numa transação (dois cliques ao mesmo tempo não se atropelam). */
export function mexerNaMesa(id: string, quem: string, fn: (m: Mesa) => Passo | Mesa): Passo {
  try {
    const mesa = transacao(() => {
      const m = MESAS.pegar(id);
      if (!m || !ativa(m)) throw new Desfeita("Essa mesa já foi fechada.");
      if (!participa(m, quem)) throw new Desfeita("Essa mesa não é sua.");
      const r = fn(m);
      const nova = "ok" in r ? (r.ok ? r.mesa : (() => { throw new Desfeita(r.erro); })()) : r;
      return MESAS.gravar(id, nova);
    });
    return { ok: true, mesa };
  } catch (e) {
    if (e instanceof Desfeita) return { ok: false, erro: e.message };
    throw e;
  }
}

/**
 * A TROCA: numa transação, relê a mesa (os dois confirmaram?), passa tudo de uma vez e apaga a mesa.
 * Se alguém não tiver mais o que pôs, nada muda e a mesa volta a ser montada com o aviso.
 */
export function executarTroca(id: string): { ok: true; mesa: Mesa } | { ok: false; erro: string; mesa?: Mesa } {
  try {
    const mesa = transacao(() => {
      const m = MESAS.pegar(id);
      if (!m || !ativa(m)) throw new Desfeita("Essa mesa já foi fechada.");
      if (m.fase !== "revisao" || !osDoisConfirmaram(m)) throw new Desfeita("Os dois precisam confirmar na revisão.");
      const nomes = (u: string) => ofertaDe(m, u).flatMap((c) => (c.tipo === "item" ? [c.nome] : []));
      const gasto = gastoQueNaoPassa(m.a, nomes(m.a)) ?? gastoQueNaoPassa(m.b, nomes(m.b));
      if (gasto) throw new Desfeita(gasto);
      const r = trocarVarias(mochilaDe(m.a), mochilaDe(m.b), ofertaDe(m, m.a), ofertaDe(m, m.b));
      if (!r.ok) throw new Desfeita(r.erro);
      const cheia = semEspaco(m.a, mochilaDe(m.a), r.a) ?? semEspaco(m.b, mochilaDe(m.b), r.b);
      if (cheia) throw new Desfeita(cheia);
      MOCHILAS.gravar(m.a, r.a);
      MOCHILAS.gravar(m.b, r.b);
      for (const [de, para] of [[m.a, m.b], [m.b, m.a]] as const) {
        for (const c of ofertaDe(m, de)) {
          if (c.tipo === "dinheiro") lancar({ de: `carteira:${de}`, para: `carteira:${para}`, valor: c.valor, tipo: "troca", descricao: "Mesa de troca (/trocar)" });
        }
      }
      MESAS.apagar(id);
      return m;
    });
    return { ok: true, mesa };
  } catch (e) {
    if (!(e instanceof Desfeita)) throw e;
    const m = MESAS.pegar(id);
    if (!m) return { ok: false, erro: e.message };
    const volta = MESAS.gravar(id, { ...voltarAMontar(m), aviso: `A troca não saiu: ${e.message} Ajustem e marquem Pronto de novo.` });
    return { ok: false, erro: e.message, mesa: volta };
  }
}

// ---------------- Telas ----------------

type Coisas = ReturnType<typeof coisasNaImagem>;
const ARQUIVO_MESA = "mesa.webp";

/** Um lado da mesa para a imagem: retrato, estado, itens (arte da mochila de quem oferece) e Mi-Yens. */
function ladoNaImagem(m: Mesa, u: string, estado: EstadoDoLado, coisas: Coisas = coisasNaImagem(u, ofertaDe(m, u))): LadoDaMesa {
  return {
    pessoa: { nome: nomeDoPersonagem(u), foto: caminhoDaImagem(FICHAS.pegar(u)?.aparencia) },
    // Sem o 💗 da afinidade: ela só sobe com presente (/dar), troca não conta.
    itens: coisas.itens.map(({ afinidade: _af, ...x }) => x),
    dinheiro: coisas.dinheiro ? ienes(coisas.dinheiro) : null,
    // Na revisão final, o valor também por extenso: um zero perdido salta aos olhos (golpe clássico do RuneScape).
    extenso: coisas.dinheiro && m.fase === "revisao" ? porExtenso(coisas.dinheiro) : null,
    estado,
  };
}

/** A IMAGEM da mesa (src/ui/mesa-imagem.ts) pronta para o container: o anexo e a galeria. */
async function imagemDaMesa(m: Mesa, o: { titulo: string; sub: string; voce?: string; feita?: { a: Coisas; b: Coisas } }) {
  const revisao = m.fase === "revisao";
  const estado = (u: string): EstadoDoLado => o.feita ? "trocou" : revisao ? (m.confirmados.includes(u) ? "confirmou" : "conferindo") : m.prontos.includes(u) ? "pronto" : "montando";
  const semNada = revisao && !o.feita ? [m.a, m.b].filter((u) => !ofertaDe(m, outroDe(m, u)).length) : [];
  const dados: MesaNaImagem = {
    fase: o.feita ? "feita" : m.fase, titulo: o.titulo, sub: o.sub,
    aviso: semNada.length ? semNada.map((u) => `${nomeDoPersonagem(u)} não recebe nada nesta troca.`).join(" ") : o.feita ? null : m.aviso ?? null,
    alerta: semNada.length > 0,
    ...(o.voce === m.a ? { voce: "a" as const } : o.voce === m.b ? { voce: "b" as const } : {}),
    a: ladoNaImagem(m, m.a, estado(m.a), o.feita?.a), b: ladoNaImagem(m, m.b, estado(m.b), o.feita?.b),
  };
  const buf = await desenharMesa(COR.personagens, dados);
  const lado = (l: LadoDaMesa) => `${l.pessoa.nome} (${l.estado}) oferece ${[...l.itens.map((x) => `${x.nome} ×${x.qtd}`), ...(l.dinheiro ? [l.extenso ? `${l.dinheiro} (${l.extenso})` : l.dinheiro] : [])].join(", ") || "nada"}`;
  const alt = `${o.titulo}: ${lado(dados.a)}; ${lado(dados.b)}.${dados.aviso ? ` ${dados.aviso}` : ""}`;
  return { arquivo: new AttachmentBuilder(buf, { name: ARQUIVO_MESA }), filho: imagem(`attachment://${ARQUIVO_MESA}`, alt.slice(0, 1000)) };
}

/** A mesa no canal: a imagem (os dois lados, quem está pronto, o aviso) e os botões da fase. */
export async function telaMesa(id: string, m: Mesa): Promise<Payload> {
  const [na, nb] = [nomeDoPersonagem(m.a), nomeDoPersonagem(m.b)];
  const revisao = m.fase === "revisao";
  const img = await imagemDaMesa(m, {
    titulo: "Mesa de troca",
    sub: revisao ? `${na} ⇄ ${nb} ・ confiram tudo e confirmem` : `${na} ⇄ ${nb} ・ cada um põe o que oferece em Minha oferta`,
  });
  return {
    ...cartao("comunidade", [
      texto(`-# 🤝 <@${m.a}> ⇄ <@${m.b}>`),
      img.filho,
      rodape(`Só ${na} e ${nb} mexem ・ fecha sozinha depois de ${INATIVA_MS / 60000} min parada`, "fofo", id),
      divisoria(),
      revisao
        ? linha(
          botao({ id: `mesa:confirmar:${id}`, rotulo: "Confirmar troca", emoji: "✅", estilo: ButtonStyle.Success }),
          botao({ id: `mesa:voltar:${id}`, rotulo: "Voltar a editar", emoji: "✏️" }),
          botao({ id: `mesa:cancelar:${id}`, rotulo: "Cancelar", emoji: "✖️", estilo: ButtonStyle.Danger }),
        )
        : linha(
          botao({ id: `mesa:editar:${id}`, rotulo: "Minha oferta", emoji: "✏️", estilo: ButtonStyle.Primary }),
          botao({ id: `mesa:pronto:${id}`, rotulo: "Pronto", emoji: "✅", estilo: ButtonStyle.Success }),
          botao({ id: `mesa:cancelar:${id}`, rotulo: "Cancelar", emoji: "✖️", estilo: ButtonStyle.Danger }),
        ),
      revisao ? null : texto("-# **Pronto** marca ou desmarca o seu ✅. Qualquer mudança desmarca os dois."),
    ], { anexos: [img.arquivo], modulo: "social" }),
    allowedMentions: { users: [m.b] },
  };
}

/** "Minha oferta" (efêmera): a mesa com o seu lado em destaque, e os menus de pôr e tirar. */
export async function telaMinhaOferta(id: string, m: Mesa, quem: string, recado?: Recado): Promise<Payload> {
  const outro = nomeDoPersonagem(outroDe(m, quem));
  const minha = ofertaDe(m, quem);
  const paraPor = opcoesParaPor(mochilaDe(quem), minha);
  const img = await imagemDaMesa(m, { titulo: "O que você põe na mesa?", sub: `Troca com ${outro} ・ cada mudança desmarca os prontos`, voce: quem });
  return cartao("comunidade", [
    img.filho,
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    paraPor.length && minha.length < MAX_NA_LISTA
      ? menu(`mesaed:por:${id}`, "➕ Pôr na mesa", paraPor)
      : aviso("info", paraPor.length ? `Sua oferta já tem ${MAX_NA_LISTA} coisas diferentes.` : "Não sobrou nada na mochila para pôr."),
    minha.length ? menu(`mesaed:tirar:${id}`, "➖ Tirar da mesa", opcoesParaTirar(quem, minha)) : null,
    linha(botao({ id: `mesaed:fechar:${id}`, rotulo: "Fechar", emoji: "↩️" })),
  ], { anexos: [img.arquivo], efemera: true, modulo: "social" });
}

/** No lugar da mesa quando ela fecha sem troca (cancelada ou vencida). */
const mesaFechada = (frase: string): Payload => ({ ...cartao("aviso", [aviso("info", frase)]), allowedMentions: { parse: [] } });

/** A troca feita: a mesa com o carimbo TROCADO nos dois lados. `antes`: as ofertas lidas antes de passarem de mão (a arte vem de quem deu). */
async function trocaFeita(id: string, m: Mesa, antes: { a: Coisas; b: Coisas }): Promise<Payload> {
  const img = await imagemDaMesa(m, { titulo: "Troca feita!", sub: `${nomeDoPersonagem(m.a)} ⇄ ${nomeDoPersonagem(m.b)} ・ cada lado mostra o que entregou`, feita: antes });
  return {
    ...cartao("sucesso", [
      texto(`<@${m.a}> e <@${m.b}> ${kaomoji("animado", id)}`),
      img.filho,
      rodape("Confira com /perfil → 🎒 Mochila", "amor", id),
    ], { anexos: [img.arquivo], modulo: "social" }),
    allowedMentions: { parse: [] },
  };
}

/** Redesenha a mensagem da mesa no canal (quando a mudança veio da tela "Minha oferta"). */
async function atualizarNoCanal(client: Client, id: string, m: Mesa): Promise<void> {
  if (!m.mensagem) return;
  const canal = await client.channels.fetch(m.canal).catch(() => null);
  if (!canal?.isTextBased()) return;
  await canal.messages.edit(m.mensagem, edicao(await telaMesa(id, m))).catch((e) => console.error("Mesa de troca:", e));
}

// ---------------- Abrir (o comando) ----------------

/** /trocar usuario: abre a mesa no canal e devolve a tela "Minha oferta" de quem abriu. */
export async function abrirMesa(i: { user: User; channel: { id: string; isSendable(): boolean; send(p: Payload): Promise<{ id: string }> } | null }, alvo: User): Promise<Payload> {
  const erro = conferirJogadores(i.user.id, alvo.id, alvo.bot);
  if (erro) return efemera("bloqueio", erro);
  if (mesaDe(i.user.id)) return efemera("bloqueio", "Você já está numa mesa de troca. Termine ou cancele aquela antes.");
  if (mesaDe(alvo.id)) return efemera("bloqueio", `${nomeDoPersonagem(alvo.id)} já está numa mesa de troca com outra pessoa.`);
  const canal = i.channel;
  if (!canal?.isSendable()) return efemera("erro", "Não consigo mandar mensagem neste canal. Use o comando em outro.");
  const id = randomUUID();
  const m: Mesa = { a: i.user.id, b: alvo.id, ofertas: {}, prontos: [], fase: "montando", confirmados: [], canal: canal.id, atualizada: Date.now() };
  MESAS.gravar(id, m);
  const msg = await canal.send(await telaMesa(id, m));
  const salva = MESAS.gravar(id, { ...m, mensagem: msg.id });
  return telaMinhaOferta(id, salva, i.user.id, { tipo: "sucesso", frase: `Mesa aberta no canal! ${nomeDoPersonagem(alvo.id)} foi chamado(a). Ponha o que você oferece.` });
}

// ---------------- Cliques ----------------

/** Trata `mesa:*`, `mesaed:*` e `mesaform:*`. Devolve true se era nosso. */
export async function tratarMesa(i: Interaction): Promise<boolean> {
  const cid = "customId" in i ? i.customId : "";
  const [prefixo, ...partes] = cid.split(":");
  if (!["mesa", "mesaed", "mesaform"].includes(prefixo ?? "")) return false;
  if (!i.isRepliable()) return true;
  const id = prefixo === "mesaform" ? partes[0]! : partes[1]!;
  const m = MESAS.pegar(id);
  if (!m || !ativa(m)) {
    if (m) MESAS.apagar(id);
    const frase = m ? `Essa mesa ficou ${INATIVA_MS / 60000} minutos parada e fechou. Nada mudou nas mochilas.` : "Essa mesa já foi fechada.";
    if (i.isButton() && prefixo === "mesa") await i.update(edicao(mesaFechada(frase)));
    else await i.reply(efemera("info", frase));
    return true;
  }
  if (!participa(m, i.user.id)) {
    await i.reply(efemera("bloqueio", "Essa mesa não é sua. Use **/trocar** para abrir a sua."));
    return true;
  }
  if (i.isButton() && prefixo === "mesa") await botaoDaMesa(i, partes[0]!, id, m);
  else if (prefixo === "mesaed" && i.isButton()) await i.update(edicao(cartao("aviso", [aviso("info", "Oferta guardada. Ela continua na mesa do canal.")], { efemera: true, modulo: "social" })));
  else if (prefixo === "mesaed" && i.isStringSelectMenu()) await menuDaOferta(i, partes[0]!, id, m);
  else if (prefixo === "mesaform" && i.isModalSubmit()) await quantidadeDaOferta(i, id, partes.slice(1).join(":"));
  return true;
}

async function botaoDaMesa(i: ButtonInteraction, acao: string, id: string, m: Mesa) {
  const quem = i.user.id;
  const naTela = async (r: Passo) => {
    if (!r.ok) return void (await i.reply(efemera("info", r.erro)));
    await i.update(edicao(await telaMesa(id, r.mesa)));
  };
  if (acao === "editar") return void (await i.reply(await telaMinhaOferta(id, m, quem)));
  if (acao === "pronto") return naTela(mexerNaMesa(id, quem, (x) => alternarPronto(x, quem)));
  if (acao === "voltar") return naTela(mexerNaMesa(id, quem, (x) => voltarAMontar(x)));
  if (acao === "cancelar") {
    MESAS.apagar(id);
    return void (await i.update(edicao(mesaFechada(`${nomeDoPersonagem(quem)} cancelou a mesa de troca. Nada mudou nas mochilas.`))));
  }
  if (acao === "confirmar") {
    const r = mexerNaMesa(id, quem, (x) => confirmarNaRevisao(x, quem));
    if (!r.ok || !osDoisConfirmaram(r.mesa)) return naTela(r);
    // As ofertas antes de passar de mão (a arte e a raridade vêm das mochilas de quem dá).
    const antes = { a: coisasNaImagem(r.mesa.a, ofertaDe(r.mesa, r.mesa.a)), b: coisasNaImagem(r.mesa.b, ofertaDe(r.mesa, r.mesa.b)) };
    const t = executarTroca(id);
    if (!t.ok) return void (await (t.mesa ? i.update(edicao(await telaMesa(id, t.mesa))) : i.update(edicao(mesaFechada(t.erro)))));
    console.log(`[mesa] troca ${id}: ${t.mesa.a} deu ${JSON.stringify(ofertaDe(t.mesa, t.mesa.a))}; ${t.mesa.b} deu ${JSON.stringify(ofertaDe(t.mesa, t.mesa.b))}`);
    await i.update(edicao(await trocaFeita(id, t.mesa, antes)));
  }
}

/** Mudou a oferta pela tela "Minha oferta": grava, redesenha a tela e a mesa no canal. */
async function mudou(i: StringSelectMenuInteraction | ModalSubmitInteraction, id: string, novaLista: (atual: Coisa[]) => Coisa[] | string) {
  let erro = "";
  const r = mexerNaMesa(id, i.user.id, (x) => {
    const l = novaLista(ofertaDe(x, i.user.id));
    if (typeof l === "string") {
      erro = l;
      return x;
    }
    return mudarOferta(x, i.user.id, l);
  });
  const tela = async (p: Payload) => {
    if (i.isStringSelectMenu()) return i.update(edicao(p));
    return i.isFromMessage() ? i.update(edicao(p)) : i.reply(p);
  };
  if (!r.ok) return void (await tela(efemera("info", r.erro)));
  await tela(await telaMinhaOferta(id, r.mesa, i.user.id, erro ? { tipo: "erro", frase: erro } : undefined));
  if (!erro) await atualizarNoCanal(i.client, id, r.mesa);
}

async function menuDaOferta(i: StringSelectMenuInteraction, acao: string, id: string, m: Mesa) {
  const valor = i.values[0] ?? "";
  if (acao === "tirar") return mudou(i, id, (l) => tirarDaLista(l, valor));
  const livre = disponivel(mochilaDe(i.user.id), ofertaDe(m, i.user.id), valor);
  if (livre < 1) return void (await i.update(edicao(await telaMinhaOferta(id, m, i.user.id, { tipo: "erro", frase: "Isso não está mais livre na mochila." }))));
  // Item com 1 livre: não pergunta quantos.
  if (valor !== VALOR_DINHEIRO && livre === 1) return mudou(i, id, (l) => { const r = porNaLista(mochilaDe(i.user.id), l, valor, 1); return r.ok ? r.lista : r.erro; });
  await i.showModal(formularioDeQuantidade(`mesaform:${id}:${valor}`, `Pôr na mesa: ${valor === VALOR_DINHEIRO ? MOEDA : valor}`, {
    max: livre, padrao: 1, ajuda: `Livre na mochila: ${valor === VALOR_DINHEIRO ? ienes(livre) : livre}.`,
  }));
}

async function quantidadeDaOferta(i: ModalSubmitInteraction, id: string, valor: string) {
  const m = MESAS.pegar(id);
  const livre = m ? disponivel(mochilaDe(i.user.id), ofertaDe(m, i.user.id), valor) : 0;
  const qtd = quantidadeDoFormulario(i, Math.max(1, livre));
  await mudou(i, id, (l) => {
    if (!qtd) return `Digite um número de **1** a **${livre.toLocaleString("pt-BR")}**.`;
    const r = porNaLista(mochilaDe(i.user.id), l, valor, qtd);
    return r.ok ? r.lista : r.erro;
  });
}
