// Dar e trocar entre jogadores: o NÚCLEO (proposta, aceite, transação). As telas de montar a
// proposta (/dar e /trocar abrem um container com menus e botões) ficam em montagem.ts.
//
// Sempre com o OUTRO jogador no meio (pedido do dono, 25/11/2026):
//   1. quem propõe monta e CONFIRMA na tela dele (só ele vê);
//   2. o bot posta a proposta no canal marcando quem recebe, que ACEITA ou RECUSA
//      (quem propôs pode cancelar enquanto ninguém aceitou);
//   3. no aceite, tudo acontece numa TRANSAÇÃO: a proposta é apagada e as duas mochilas gravadas
//      juntas, conferindo de novo se cada um ainda tem o que prometeu. Dois cliques não duplicam
//      nada, e o dinheiro só muda de mão (src/sistemas/mochila.ts).
//
// IDs: oferta:<aceitar|recusar>:<id da proposta>

import { randomUUID } from "node:crypto";
import { ButtonStyle, type ButtonInteraction, type Interaction } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { aviso, botao, cabecalho, cartao, divisoria, edicao, linha, rodape, texto, tituloComIcone, type Payload } from "../ui/container.ts";
import { anexos } from "../ui/icone.ts";
import { kaomoji } from "../ui/enfeites.ts";
import { FICHAS } from "./ficha/dados.ts";
import {
  MOCHILAS, acharItem, coisaEmTexto, mochilaDe, retratoDe, transferir, trocar,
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
  /** aberta: esperando o outro aceitar. (rascunho: de versões antigas; não se aceita.) */
  estado: "rascunho" | "aberta";
  criada: number;
}

/** Coleção "ofertas", id = uuid. */
export const OFERTAS = colecao<Oferta>("ofertas");

export const VALIDADE_MS = 10 * 60 * 1000;
/** Valor do autocompletar que quer dizer "dinheiro" (nenhum item pode ter esse nome). */
export const VALOR_DINHEIRO = "¥dinheiro";

export const efemera = (tipo: "erro" | "info" | "bloqueio", frase: string) =>
  cartao(tipo === "erro" ? "erro" : "aviso", [aviso(tipo, frase)], { efemera: true });

/** Confere se dá para fazer (sem gravar nada): mesma conta do aceite. Devolve o erro, ou null. */
export function simular(o: Pick<Oferta, "tipo" | "da" | "pede">, de: Mochila, para: Mochila): string | null {
  const r = o.tipo === "troca" && o.pede ? trocar(de, para, o.da, o.pede) : transferir(de, para, o.da);
  return r.ok ? null : r.erro;
}

const emojiDe = (dono: string, c: Coisa) => (c.tipo === "item" ? acharItem(mochilaDe(dono), c.nome)?.emoji : undefined);
export const textoDaCoisa = (dono: string, c: Coisa) => coisaEmTexto(c, emojiDe(dono, c));
const nome = (usuario: string) => FICHAS.pegar(usuario)?.nome ?? "?";

/** O que cada um entrega, em seções (quem entrega pelo nome do personagem). */
const blocoDaOferta = (o: Oferta) => o.tipo === "troca" && o.pede
  ? [`${cabecalho("📤", `${nome(o.de)} entrega`)}\n${textoDaCoisa(o.de, o.da)}`, `${cabecalho("📥", `${nome(o.para)} entrega`)}\n${textoDaCoisa(o.para, o.pede)}`].join("\n\n")
  : `${cabecalho("🎁", "O presente")}\n${textoDaCoisa(o.de, o.da)}`;

/** Uma linha só, para os avisos curtos. */
const resumo = (o: Oferta) => {
  const da = textoDaCoisa(o.de, o.da);
  return o.tipo === "troca" && o.pede ? `${da}  ⇄  ${textoDaCoisa(o.para, o.pede)}` : da;
};

/** Quem pode receber/trocar com `de`. Devolve o erro, ou null. */
export function conferirJogadores(de: string, para: string, paraEhBot: boolean): string | null {
  if (paraEhBot) return "Bots não têm mochila.";
  if (para === de) return "Escolha outro jogador.";
  if (!FICHAS.pegar(de)) return "Você ainda não tem ficha aprovada: a mochila é do personagem.";
  if (!FICHAS.pegar(para)) return `<@${para}> ainda não tem ficha aprovada.`;
  return null;
}

/** Abre a proposta (já confirmada por quem propôs) e devolve a mensagem para postar no canal. */
export async function abrirOferta(o: Omit<Oferta, "estado" | "criada">): Promise<{ ok: true; id: string; mensagem: Payload } | { ok: false; erro: string }> {
  const erro = conferirJogadores(o.de, o.para, false) ?? simular(o, mochilaDe(o.de), mochilaDe(o.para));
  if (erro) return { ok: false, erro };
  const id = randomUUID();
  const oferta: Oferta = { ...o, estado: "aberta", criada: Date.now() };
  OFERTAS.gravar(id, oferta);
  return { ok: true, id, mensagem: await propostaNoCanal(id, oferta) };
}

// ---------------- Botões ----------------

/** A proposta no canal: retrato do personagem de quem propõe, quem entrega o quê, Aceitar/Recusar. */
async function propostaNoCanal(id: string, o: Oferta): Promise<Payload> {
  const a = anexos();
  const troca = o.tipo === "troca";
  const p = cartao("personagens", [
    tituloComIcone(
      await retratoDe(a, o.de, troca ? "🔄" : "🎁"), troca ? "🔄" : "🎁",
      troca ? "Proposta de troca" : "Um presente para você!",
      `${nome(o.de)} → ${nome(o.para)}`, troca ? "brilho" : "coracao",
      `<@${o.para}>, <@${o.de}> ${troca ? "quer trocar com você" : "quer te dar um presente"} ${kaomoji(troca ? "animado" : "amor", id)}`,
    ),
    divisoria(),
    texto(blocoDaOferta(o)),
    rodape(`Só ${nome(o.para)} aceita ・ vale por ${VALIDADE_MS / 60000} minutos`, "fofo", id),
    divisoria(),
    linha(
      botao({ id: `oferta:aceitar:${id}`, rotulo: "Aceitar", emoji: "✅", estilo: ButtonStyle.Success }),
      botao({ id: `oferta:recusar:${id}`, rotulo: "Recusar", emoji: "✖️", estilo: ButtonStyle.Danger }),
    ),
  ], { anexos: a.lista });
  return { ...p, allowedMentions: { users: [o.para] } };
}

/** Resultado curto no lugar da proposta (sem marcar ninguém de novo). */
const fim = (tipo: "sucesso" | "aviso" | "erro", frase: string): Payload =>
  ({ ...cartao(tipo, [aviso(tipo === "aviso" ? "info" : tipo, frase)]), allowedMentions: { parse: [] } });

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
    await i.update(edicao(fim("aviso", `Essa proposta passou de **${VALIDADE_MS / 60000} minutos** e expirou. Nada mudou nas mochilas.`)));
    return true;
  }
  if (acao === "aceitar") await aceitar(i, id, o);
  else if (acao === "recusar") await recusar(i, id, o);
  return true;
}

async function recusar(i: ButtonInteraction, id: string, o: Oferta) {
  if (i.user.id !== o.para && i.user.id !== o.de) return void (await i.reply(efemera("bloqueio", "Essa proposta não é para você.")));
  OFERTAS.apagar(id);
  const quem = i.user.id === o.de ? `<@${o.de}> cancelou a proposta.` : `<@${o.para}> recusou.`;
  await i.update(edicao(fim("aviso", `${quem} Nada mudou nas mochilas.\n-# ${resumo(o)}`)));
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
  const bloco = blocoDaOferta(o); // antes de mexer nas mochilas (os emojis vêm delas)
  const r = concluirOferta(id);
  if (!r.ok) return void (await i.update(edicao(fim("erro", `Não deu para concluir: ${r.erro}\nNada mudou nas mochilas.`))));
  console.log(`[trocas] ${o.tipo} de ${o.de} para ${o.para}: ${JSON.stringify(o.da)}${o.pede ? ` por ${JSON.stringify(o.pede)}` : ""}`);
  const a = anexos();
  const troca = o.tipo === "troca";
  await i.update(edicao({
    ...cartao("sucesso", [
      tituloComIcone(await retratoDe(a, o.para, troca ? "🔄" : "🎁"), troca ? "🔄" : "🎁",
        troca ? "Troca feita!" : "Presente entregue!", `${nome(o.de)} ${troca ? "⇄" : "→"} ${nome(o.para)}`, "coracao",
        `<@${o.de}> e <@${o.para}> ${kaomoji("animado", id)}`),
      divisoria(),
      texto(bloco),
      rodape("Confira com /perfil → 🎒 Mochila", "amor", id),
    ], { anexos: a.lista }),
    allowedMentions: { parse: [] },
  }));
}
