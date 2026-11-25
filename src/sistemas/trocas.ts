// Dar e trocar entre jogadores (/dar e /trocar, 25/11/2026, pedido do dono).
//
// Sempre com o OUTRO jogador no meio:
//   1. quem usa o comando vê o resumo (só para ele) e CONFIRMA;
//   2. o bot posta a proposta no canal marcando quem recebe, que ACEITA ou RECUSA
//      (quem propôs pode cancelar enquanto ninguém aceitou);
//   3. no aceite, tudo acontece numa TRANSAÇÃO: a proposta é apagada e as duas mochilas gravadas
//      juntas, conferindo de novo se cada um ainda tem o que prometeu. Dois cliques não duplicam
//      nada, e o dinheiro só muda de mão (src/sistemas/mochila.ts).
//
// IDs: oferta:<enviar|cancelar|aceitar|recusar>:<id da proposta>

import { randomUUID } from "node:crypto";
import { ButtonStyle, type AutocompleteInteraction, type ButtonInteraction, type ChatInputCommandInteraction, type Interaction, type User } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, rodape, texto, type Payload } from "../ui/container.ts";
import { kaomoji } from "../ui/enfeites.ts";
import { FICHAS } from "./ficha/dados.ts";
import {
  EMOJI_DINHEIRO, MOCHILAS, MOEDA, acharItem, coisaEmTexto, dinheiroDe, ienes, mochilaDe, transferir, trocar,
  type Coisa, type Mochila,
} from "./mochila.ts";

export interface Oferta {
  tipo: "dar" | "troca";
  de: string;
  para: string;
  /** O que `de` entrega. */
  da: Coisa;
  /** O que `de` pede em troca (só na troca). */
  pede?: Coisa;
  /** rascunho: esperando quem propôs confirmar; aberta: esperando o outro aceitar. */
  estado: "rascunho" | "aberta";
  criada: number;
}

/** Coleção "ofertas", id = uuid. */
export const OFERTAS = colecao<Oferta>("ofertas");

export const VALIDADE_MS = 10 * 60 * 1000;
/** Valor do autocompletar que quer dizer "dinheiro" (nenhum item pode ter esse nome). */
export const VALOR_DINHEIRO = "¥dinheiro";

const efemera = (tipo: "erro" | "info" | "bloqueio", frase: string) =>
  cartao(tipo === "erro" ? "erro" : "aviso", [aviso(tipo, frase)], { efemera: true });

/** Lê a opção de item/dinheiro de um comando: `valor` vem do autocompletar. */
export function coisaDaOpcao(valor: string, qtd: number, m: Mochila): Coisa | { erro: string } {
  if (valor === VALOR_DINHEIRO) return { tipo: "dinheiro", valor: qtd };
  const item = acharItem(m, valor);
  if (!item) return { erro: `Não tem **${valor}** nessa mochila. Escolha um item da lista.` };
  return { tipo: "item", nome: item.nome, qtd };
}

/** Confere se dá para fazer (sem gravar nada): mesma conta do aceite. */
function simular(o: Oferta, de: Mochila, para: Mochila): string | null {
  const r = o.tipo === "troca" && o.pede ? trocar(de, para, o.da, o.pede) : transferir(de, para, o.da);
  return r.ok ? null : r.erro;
}

const emojiDe = (dono: string, c: Coisa) => (c.tipo === "item" ? acharItem(mochilaDe(dono), c.nome)?.emoji : undefined);
const resumo = (o: Oferta) => {
  const da = coisaEmTexto(o.da, emojiDe(o.de, o.da));
  return o.tipo === "troca" && o.pede ? `${da}  ⇄  ${coisaEmTexto(o.pede, emojiDe(o.para, o.pede))}` : da;
};

// ---------------- Comandos ----------------

/** Os dois jogadores têm ficha e não são a mesma pessoa. Devolve o erro, ou null. */
function conferirJogadores(i: ChatInputCommandInteraction, alvo: User): string | null {
  if (alvo.bot) return "Bots não têm mochila.";
  if (alvo.id === i.user.id) return "Escolha outro jogador.";
  if (!FICHAS.pegar(i.user.id)) return "Você ainda não tem ficha aprovada: a mochila é do personagem.";
  if (!FICHAS.pegar(alvo.id)) return `<@${alvo.id}> ainda não tem ficha aprovada.`;
  return null;
}

/** Cria a proposta (rascunho) e mostra a confirmação para quem usou o comando. */
export async function proporOferta(i: ChatInputCommandInteraction, o: Omit<Oferta, "estado" | "criada" | "de">, alvo: User): Promise<void> {
  const erro = conferirJogadores(i, alvo);
  if (erro) return void (await i.reply(efemera("bloqueio", erro)));
  const oferta: Oferta = { ...o, de: i.user.id, estado: "rascunho", criada: Date.now() };
  const problema = simular(oferta, mochilaDe(oferta.de), mochilaDe(oferta.para));
  if (problema) return void (await i.reply(efemera("erro", problema)));
  const id = randomUUID();
  OFERTAS.gravar(id, oferta);
  const troca = oferta.tipo === "troca";
  await i.reply(cartao("personagens", [
    texto(`## ${troca ? "⇄ Confirmar troca" : "🎁 Confirmar presente"}\n${troca ? `Você propõe a <@${o.para}>:` : `Você vai dar para <@${o.para}>:`}\n${resumo(oferta)}`),
    texto(`-# ${troca ? "Você entrega o da esquerda e recebe o da direita." : "Sai da sua mochila quando a pessoa aceitar."} Depois de confirmar, <@${o.para}> precisa aceitar (vale ${VALIDADE_MS / 60000} min).`),
    divisoria(),
    linha(
      botao({ id: `oferta:enviar:${id}`, rotulo: troca ? "Propor troca" : "Confirmar", emoji: "✅", estilo: ButtonStyle.Success }),
      botao({ id: `oferta:cancelar:${id}`, rotulo: "Cancelar", emoji: "↩️" }),
    ),
  ], { efemera: true }));
}

/** Autocompletar: os itens (e o dinheiro, se tiver) da mochila de `dono`. */
export async function sugerirDaMochila(i: AutocompleteInteraction, dono: string | null): Promise<void> {
  if (!dono) return void (await i.respond([]));
  const m = mochilaDe(dono);
  const digitado = String(i.options.getFocused()).toLowerCase();
  const opcoes = [
    ...(dinheiroDe(m) > 0 ? [{ name: `${EMOJI_DINHEIRO} ${MOEDA} (${ienes(dinheiroDe(m))})`, value: VALOR_DINHEIRO }] : []),
    ...[...m.itens].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).map((x) => ({ name: `${x.emoji} ${x.nome} (×${x.qtd})`, value: x.nome })),
  ];
  await i.respond(opcoes.filter((x) => x.name.toLowerCase().includes(digitado)).slice(0, 25).map((x) => ({ ...x, name: x.name.slice(0, 100) })));
}

// ---------------- Botões ----------------

function propostaNoCanal(id: string, o: Oferta): Payload {
  const troca = o.tipo === "troca";
  const p = cartao("personagens", [
    texto(`## ${troca ? "⇄ Proposta de troca" : "🎁 Um presente para você"}\n<@${o.para}>, <@${o.de}> ${troca ? "quer trocar com você:" : "quer te dar:"}\n${resumo(o)}`),
    texto(`-# ${troca ? `<@${o.de}> entrega o da esquerda e recebe o da direita.` : "Vai para a sua mochila."} Vale por ${VALIDADE_MS / 60000} minutos ${kaomoji("fofo", id)}`),
    divisoria(),
    linha(
      botao({ id: `oferta:aceitar:${id}`, rotulo: "Aceitar", emoji: "✅", estilo: ButtonStyle.Success }),
      botao({ id: `oferta:recusar:${id}`, rotulo: "Recusar", emoji: "✖️", estilo: ButtonStyle.Danger }),
    ),
  ]);
  return { ...p, allowedMentions: { users: [o.para] } };
}

const fim = (tipo: "sucesso" | "aviso" | "erro", frase: string): Payload => cartao(tipo, [texto(frase)]);

/** Trata `oferta:*`. Devolve true se era nosso. */
export async function tratarOferta(i: Interaction): Promise<boolean> {
  if (!i.isButton() || !i.customId.startsWith("oferta:")) return false;
  const [, acao, id] = i.customId.split(":");
  const o = id ? OFERTAS.pegar(id) : null;
  if (!id || !o) {
    await i.reply(efemera("info", "Essa proposta já foi resolvida ou não existe mais."));
    return true;
  }
  if (Date.now() - o.criada > VALIDADE_MS) {
    OFERTAS.apagar(id);
    await i.update(edicao(fim("aviso", `⌛ Essa proposta passou de ${VALIDADE_MS / 60000} minutos e expirou. Nada mudou nas mochilas.`)));
    return true;
  }
  if (acao === "enviar" || acao === "cancelar") await deQuemPropos(i, acao, id, o);
  else if (acao === "aceitar") await aceitar(i, id, o);
  else if (acao === "recusar") await recusar(i, id, o);
  return true;
}

async function deQuemPropos(i: ButtonInteraction, acao: "enviar" | "cancelar", id: string, o: Oferta) {
  if (i.user.id !== o.de) return void (await i.reply(efemera("bloqueio", "Só quem fez a proposta mexe nela.")));
  if (acao === "cancelar") {
    OFERTAS.apagar(id);
    return void (await i.update(edicao(fim("aviso", "↩️ Proposta cancelada. Nada mudou."))));
  }
  if (o.estado !== "rascunho") return void (await i.reply(efemera("info", "Essa proposta já foi enviada.")));
  const canal = i.channel;
  if (!canal?.isSendable()) return void (await i.reply(efemera("erro", "Não consigo mandar mensagem neste canal. Use o comando em outro.")));
  OFERTAS.gravar(id, { ...o, estado: "aberta", criada: Date.now() });
  await canal.send(propostaNoCanal(id, o));
  await i.update(edicao(fim("sucesso", `📨 Proposta enviada a <@${o.para}>. Ela aparece no canal; você pode cancelar lá enquanto ninguém aceitar.`)));
}

async function recusar(i: ButtonInteraction, id: string, o: Oferta) {
  if (i.user.id !== o.para && i.user.id !== o.de) return void (await i.reply(efemera("bloqueio", "Essa proposta não é para você.")));
  OFERTAS.apagar(id);
  const quem = i.user.id === o.de ? `<@${o.de}> cancelou a proposta.` : `<@${o.para}> recusou.`;
  await i.update(edicao({ ...fim("aviso", `✖️ ${quem} Nada mudou nas mochilas.\n-# ${resumo(o)}`), allowedMentions: { parse: [] } }));
}

class Desfeita extends Error {}

/**
 * Conclui a proposta aberta `id` (o aceite): numa transação, apaga a proposta e grava as duas
 * mochilas. Relê tudo lá dentro: um segundo clique não acha mais a proposta e não faz nada.
 */
export function concluirOferta(id: string): { ok: true; oferta: Oferta } | { ok: false; erro: string } {
  try {
    const oferta = transacao(() => {
      const o = OFERTAS.pegar(id);
      if (!o || o.estado !== "aberta") throw new Desfeita("Essa proposta já foi resolvida.");
      OFERTAS.apagar(id);
      const de = mochilaDe(o.de);
      const para = mochilaDe(o.para);
      if (o.tipo === "troca" && o.pede) {
        const r = trocar(de, para, o.da, o.pede);
        if (!r.ok) throw new Desfeita(r.erro);
        MOCHILAS.gravar(o.de, r.a);
        MOCHILAS.gravar(o.para, r.b);
      } else {
        const r = transferir(de, para, o.da);
        if (!r.ok) throw new Desfeita(r.erro);
        MOCHILAS.gravar(o.de, r.de);
        MOCHILAS.gravar(o.para, r.para);
      }
      return o;
    });
    return { ok: true, oferta };
  } catch (e) {
    if (!(e instanceof Desfeita)) throw e;
    OFERTAS.apagar(id); // a transação desfez a remoção: a proposta que falhou não fica pendurada
    return { ok: false, erro: e.message };
  }
}

async function aceitar(i: ButtonInteraction, id: string, o: Oferta) {
  if (i.user.id !== o.para) {
    return void (await i.reply(efemera("bloqueio", i.user.id === o.de ? "Quem aceita é a outra pessoa. Você pode cancelar com **Recusar**." : "Essa proposta não é para você.")));
  }
  const texto = resumo(o); // antes de mexer nas mochilas (os emojis vêm delas)
  const r = concluirOferta(id);
  if (!r.ok) return void (await i.update(edicao(fim("erro", `❌ Não deu para concluir: ${r.erro}
Nada mudou nas mochilas.`))));
  console.log(`[trocas] ${o.tipo} de ${o.de} para ${o.para}: ${JSON.stringify(o.da)}${o.pede ? ` por ${JSON.stringify(o.pede)}` : ""}`);
  await i.update(edicao({
    ...fim("sucesso", `✅ ${o.tipo === "troca" ? "Troca feita" : "Presente entregue"}! <@${o.de}> ${o.tipo === "troca" ? "⇄" : "→"} <@${o.para}>\n${texto}\n-# Confira com **/perfil** → 🎒 Mochila.`),
    allowedMentions: { parse: [] },
  }));
}
