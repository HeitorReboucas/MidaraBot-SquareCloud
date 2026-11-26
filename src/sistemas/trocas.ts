// PRESENTES entre jogadores (/dar): o núcleo (proposta, aceite, transação). A tela de montar o
// presente fica em montagem.ts; a troca de duas vias é a mesa (mesa.ts).
//
// Sempre com o OUTRO jogador no meio (pedido do dono, 25/11/2026):
//   1. quem dá monta o presente (vários itens e Mi-Yens, e um bilhete) e CONFIRMA na tela dele;
//   2. o bot posta o presente no canal marcando quem recebe, que ACEITA ou RECUSA
//      (quem deu pode cancelar enquanto ninguém aceitou);
//   3. no aceite, tudo acontece numa TRANSAÇÃO: a proposta é apagada e as duas mochilas gravadas
//      juntas, conferindo de novo se quem deu ainda tem tudo. Dois cliques não duplicam nada, e o
//      dinheiro só muda de mão (src/sistemas/mochila.ts).
//
// IDs: oferta:<aceitar|recusar>:<id da proposta>

import { registrarPresente } from "./afinidade.ts";
import { randomUUID } from "node:crypto";
import { ButtonStyle, type ButtonInteraction, type Interaction } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { aviso, botao, cabecalho, cartao, divisoria, edicao, linha, rodape, texto, tituloComIcone, type Payload } from "../ui/container.ts";
import { kaomoji } from "../ui/enfeites.ts";
import { anexos } from "../ui/icone.ts";
import { FICHAS } from "./ficha/dados.ts";
import { MOCHILAS, mochilaDe, retratoDe, semEspaco, transferirVarias, type Coisa, type Mochila } from "./mochila.ts";
import { listaEmTexto } from "./oferecer.ts";
import { lancar } from "./economia.ts";

export interface Oferta {
  de: string;
  para: string;
  /** O que vai no presente (itens e Mi-Yens). */
  itens: Coisa[];
  /** Bilhete de quem dá (opcional). */
  bilhete?: string;
  estado: "aberta";
  criada: number;
}

/** Coleção "ofertas", id = uuid. */
export const OFERTAS = colecao<Oferta>("ofertas");

export const VALIDADE_MS = 10 * 60 * 1000;
export const BILHETE_MAX = 200;

export const efemera = (tipo: "erro" | "info" | "bloqueio", frase: string) =>
  cartao(tipo === "erro" ? "erro" : "aviso", [aviso(tipo, frase)], { efemera: true, modulo: "social" });

export const nomeDoPersonagem = (usuario: string) => FICHAS.pegar(usuario)?.nome ?? "essa pessoa";

/** Confere se dá para dar (sem gravar nada): mesma conta do aceite. Devolve o erro, ou null. */
export function simular(itens: readonly Coisa[], de: Mochila, para: Mochila): string | null {
  if (!itens.length) return "O presente está vazio.";
  const r = transferirVarias(de, para, itens);
  return r.ok ? null : r.erro;
}

/** Quem pode receber/trocar com `de`. Devolve o erro, ou null. */
export function conferirJogadores(de: string, para: string, paraEhBot: boolean): string | null {
  if (paraEhBot) return "Bots não têm mochila.";
  if (para === de) return "Escolha outro jogador.";
  if (!FICHAS.pegar(de)) return "Você ainda não tem ficha aprovada: a mochila é do personagem.";
  if (!FICHAS.pegar(para)) return `<@${para}> ainda não tem ficha aprovada.`;
  return null;
}

/** O bilhete como citação, com a assinatura. */
export const bilheteEmTexto = (bilhete: string, de: string) =>
  `${cabecalho("💌", "Bilhete")}\n> ${bilhete.split("\n").join("\n> ")}\n-# — ${nomeDoPersonagem(de)}`;

/** O conteúdo do presente (embrulho e bilhete). */
const blocoDoPresente = (o: Pick<Oferta, "de" | "itens" | "bilhete">) =>
  [`${cabecalho("🎁", "No embrulho")}\n${listaEmTexto(o.de, o.itens, "nada")}`, o.bilhete && bilheteEmTexto(o.bilhete, o.de)].filter(Boolean).join("\n\n");

/** Abre o presente (já confirmado por quem dá) e devolve a mensagem para postar no canal. */
export async function abrirOferta(o: Omit<Oferta, "estado" | "criada">): Promise<{ ok: true; id: string; mensagem: Payload } | { ok: false; erro: string }> {
  const erro = conferirJogadores(o.de, o.para, false) ?? simular(o.itens, mochilaDe(o.de), mochilaDe(o.para));
  if (erro) return { ok: false, erro };
  const id = randomUUID();
  const oferta: Oferta = { ...o, estado: "aberta", criada: Date.now() };
  OFERTAS.gravar(id, oferta);
  return { ok: true, id, mensagem: await presenteNoCanal(id, oferta) };
}

// ---------------- Botões ----------------

/** O presente no canal (momento: banner "dar"): retrato de quem dá, o embrulho, o bilhete, Aceitar/Recusar. */
async function presenteNoCanal(id: string, o: Oferta): Promise<Payload> {
  const a = anexos();
  const p = cartao("personagens", [
    tituloComIcone(await retratoDe(a, o.de, "🎁"), "🎁", "Um presente para você!", `${nomeDoPersonagem(o.de)} → ${nomeDoPersonagem(o.para)}`, "coracao",
      `<@${o.para}>, <@${o.de}> quer te dar um presente ${kaomoji("amor", id)}`),
    divisoria(),
    texto(blocoDoPresente(o)),
    rodape(`Só ${nomeDoPersonagem(o.para)} aceita ・ vale por ${VALIDADE_MS / 60000} minutos`, "fofo", id),
    divisoria(),
    linha(
      botao({ id: `oferta:aceitar:${id}`, rotulo: "Aceitar", emoji: "✅", estilo: ButtonStyle.Success }),
      botao({ id: `oferta:recusar:${id}`, rotulo: "Recusar", emoji: "✖️", estilo: ButtonStyle.Danger }),
    ),
  ], { banner: "dar", anexos: a.lista });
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
  // Proposta de antes desta versão (um item só, sem lista): não vale mais.
  if (!id || !o || !Array.isArray(o.itens)) {
    if (id && o) OFERTAS.apagar(id);
    await i.reply(efemera("info", "Essa proposta já foi resolvida ou não existe mais."));
    return true;
  }
  if (Date.now() - o.criada > VALIDADE_MS) {
    OFERTAS.apagar(id);
    await i.update(edicao(fim("aviso", `Esse presente passou de **${VALIDADE_MS / 60000} minutos** e expirou. Nada mudou nas mochilas.`)));
    return true;
  }
  if (acao === "aceitar") await aceitar(i, id, o);
  else if (acao === "recusar") await recusar(i, id, o);
  return true;
}

async function recusar(i: ButtonInteraction, id: string, o: Oferta) {
  if (i.user.id !== o.para && i.user.id !== o.de) return void (await i.reply(efemera("bloqueio", "Esse presente não é para você.")));
  OFERTAS.apagar(id);
  const quem = i.user.id === o.de ? `<@${o.de}> desistiu do presente.` : `<@${o.para}> recusou o presente.`;
  await i.update(edicao(fim("aviso", `${quem} Nada mudou nas mochilas.`)));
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
      if (!o || o.estado !== "aberta" || !Array.isArray(o.itens)) throw new Desfeita("Essa proposta já foi resolvida.");
      OFERTAS.apagar(id);
      // Afinidade (presentes): os ids saem da mochila de quem deu, antes de passar; cada unidade conta.
      const daMochila = mochilaDe(o.de).itens;
      const ids = o.itens.flatMap((c) => (c.tipo === "item" ? Array<string | undefined>(c.qtd).fill(daMochila.find((x) => x.nome === c.nome)?.id) : []));
      const r = transferirVarias(mochilaDe(o.de), mochilaDe(o.para), o.itens);
      if (!r.ok) throw new Desfeita(r.erro);
      const cheia = semEspaco(o.para, mochilaDe(o.para), r.para);
      if (cheia) throw new Desfeita(cheia);
      MOCHILAS.gravar(o.de, r.de);
      MOCHILAS.gravar(o.para, r.para);
      registrarPresente(o.de, o.para, ids);
      for (const c of o.itens) {
        if (c.tipo === "dinheiro") lancar({ de: `carteira:${o.de}`, para: `carteira:${o.para}`, valor: c.valor, tipo: "presente", descricao: "Presente (/dar)" });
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
    return void (await i.reply(efemera("bloqueio", i.user.id === o.de ? "Quem aceita é a outra pessoa. Você pode desistir com **Recusar**." : "Esse presente não é para você.")));
  }
  const bloco = blocoDoPresente(o); // antes de mexer nas mochilas (os emojis vêm delas)
  const r = concluirOferta(id);
  if (!r.ok) return void (await i.update(edicao(fim("erro", `Não deu para entregar: ${r.erro}\nNada mudou nas mochilas.`))));
  console.log(`[presentes] de ${o.de} para ${o.para}: ${JSON.stringify(o.itens)}`);
  const a = anexos();
  await i.update(edicao({
    ...cartao("sucesso", [
      tituloComIcone(await retratoDe(a, o.para, "🎁"), "🎁", "Presente entregue!", `${nomeDoPersonagem(o.de)} → ${nomeDoPersonagem(o.para)}`, "coracao",
        `<@${o.de}> e <@${o.para}> ${kaomoji("animado", id)}`),
      divisoria(),
      texto(bloco),
      rodape("Confira com /perfil → 🎒 Mochila", "amor", id),
    ], { banner: "dar", anexos: a.lista }),
    allowedMentions: { parse: [] },
  }));
}
