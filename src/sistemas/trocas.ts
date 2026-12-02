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
//
// As telas são IMAGEM (pedido do dono, 27/11/2026; src/ui/presente-imagem.ts): a caixa aberta com os itens, o envelope
// dos Mi-Yens e o bilhete; no canal, a tampa com o laço e a etiqueta "De / Para"; entregue, o carimbo e a afinidade ganha.

import { registrarPresente, type Ganho } from "./afinidade.ts";
import { randomUUID } from "node:crypto";
import { AttachmentBuilder, ButtonStyle, type ButtonInteraction, type Interaction } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { COR, aviso, botao, cartao, divisoria, edicao, imagem, linha, rodape, texto, type Payload } from "../ui/container.ts";
import { kaomoji } from "../ui/enfeites.ts";
import { desenharPresente, type Chip, type Presente } from "../ui/presente-imagem.ts";
import { FICHAS, caminhoDaImagem } from "./ficha/dados.ts";
import { MOCHILAS, ienes, mochilaDe, semEspaco, transferirVarias, type Coisa, type Mochila } from "./mochila.ts";
import { coisasNaImagem } from "./oferecer.ts";
import { gastoQueNaoPassa } from "./equipamento.ts";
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

const ARQUIVO_PRESENTE = "presente.webp";

/**
 * A IMAGEM do presente (src/ui/presente-imagem.ts) pronta para o container: o anexo e a galeria. `coisas` vem da
 * mochila de quem dá (a arte e a raridade dos itens): no aceite, leia ANTES de os itens mudarem de mão.
 */
export async function imagemDoPresente(
  o: Pick<Oferta, "de" | "para" | "itens" | "bilhete">, modo: Presente["modo"], cab: { titulo: string; sub: string; chips?: readonly Chip[] },
  coisas = coisasNaImagem(o.de, o.itens),
) {
  const retrato = (u: string) => ({ nome: nomeDoPersonagem(u), foto: caminhoDaImagem(FICHAS.pegar(u)?.aparencia) });
  const buf = await desenharPresente(COR.personagens, {
    modo, titulo: cab.titulo, sub: cab.sub, chips: cab.chips ?? [], de: retrato(o.de), para: retrato(o.para),
    itens: coisas.itens, dinheiro: coisas.dinheiro ? ienes(coisas.dinheiro) : null, bilhete: o.bilhete ?? null,
    vazio: "O embrulho está vazio: ponha algo pelo menu abaixo",
  });
  const conteudo = [...coisas.itens.map((x) => `${x.nome} ×${x.qtd}`), ...(coisas.dinheiro ? [ienes(coisas.dinheiro)] : [])].join(", ") || "vazio";
  const alt = `Presente de ${nomeDoPersonagem(o.de)} para ${nomeDoPersonagem(o.para)}: ${conteudo}${o.bilhete ? `. Bilhete: ${o.bilhete}` : ""}`;
  return { arquivo: new AttachmentBuilder(buf, { name: ARQUIVO_PRESENTE }), filho: imagem(`attachment://${ARQUIVO_PRESENTE}`, alt.slice(0, 1000)) };
}

/** Abre o presente (já confirmado por quem dá) e devolve a mensagem para postar no canal. */
export async function abrirOferta(o: Omit<Oferta, "estado" | "criada">): Promise<{ ok: true; id: string; mensagem: Payload } | { ok: false; erro: string }> {
  const erro = conferirJogadores(o.de, o.para, false) ?? simular(o.itens, mochilaDe(o.de), mochilaDe(o.para)) ?? gastoQueNaoPassa(o.de, nomesDosItens(o.itens));
  if (erro) return { ok: false, erro };
  const id = randomUUID();
  const oferta: Oferta = { ...o, estado: "aberta", criada: Date.now() };
  OFERTAS.gravar(id, oferta);
  return { ok: true, id, mensagem: await presenteNoCanal(id, oferta) };
}

// ---------------- Botões ----------------

/** O presente no canal: a marcação de quem recebe, a imagem (tampa com laço, "De / Para", o que tem dentro), Aceitar/Recusar. */
async function presenteNoCanal(id: string, o: Oferta): Promise<Payload> {
  const img = await imagemDoPresente(o, "fechado", {
    titulo: "Um presente para você!", sub: `${nomeDoPersonagem(o.de)} → ${nomeDoPersonagem(o.para)}`,
    chips: [{ emoji: "⏳", texto: `vale ${VALIDADE_MS / 60000} min` }],
  });
  const p = cartao("comunidade", [
    texto(`<@${o.para}>, <@${o.de}> quer te dar um presente ${kaomoji("amor", id)}`),
    img.filho,
    rodape(`Só ${nomeDoPersonagem(o.para)} aceita ・ quem deu pode desistir em Recusar`, "fofo", id),
    divisoria(),
    linha(
      botao({ id: `oferta:aceitar:${id}`, rotulo: "Aceitar", emoji: "✅", estilo: ButtonStyle.Success }),
      botao({ id: `oferta:recusar:${id}`, rotulo: "Recusar", emoji: "✖️", estilo: ButtonStyle.Danger }),
    ),
  ], { anexos: [img.arquivo], modulo: "social" });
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
const nomesDosItens = (itens: readonly Coisa[]) => itens.flatMap((c) => (c.tipo === "item" ? [c.nome] : []));

/**
 * Conclui a proposta aberta `id` (o aceite): numa transação, apaga a proposta e grava as duas
 * mochilas. Relê tudo lá dentro: um segundo clique não acha mais a proposta e não faz nada.
 */
export function concluirOferta(id: string): { ok: true; oferta: Oferta; ganho: Ganho } | { ok: false; erro: string } {
  try {
    const { oferta, ganho } = transacao(() => {
      const o = OFERTAS.pegar(id);
      if (!o || o.estado !== "aberta" || !Array.isArray(o.itens)) throw new Desfeita("Essa proposta já foi resolvida.");
      OFERTAS.apagar(id);
      const gasto = gastoQueNaoPassa(o.de, nomesDosItens(o.itens));
      if (gasto) throw new Desfeita(gasto);
      // Afinidade (presentes): os ids saem da mochila de quem deu, antes de passar; cada unidade conta.
      const daMochila = mochilaDe(o.de).itens;
      const ids = o.itens.flatMap((c) => (c.tipo === "item" ? Array<string | undefined>(c.qtd).fill(daMochila.find((x) => x.nome === c.nome)?.id) : []));
      const r = transferirVarias(mochilaDe(o.de), mochilaDe(o.para), o.itens);
      if (!r.ok) throw new Desfeita(r.erro);
      const cheia = semEspaco(o.para, mochilaDe(o.para), r.para);
      if (cheia) throw new Desfeita(cheia);
      MOCHILAS.gravar(o.de, r.de);
      MOCHILAS.gravar(o.para, r.para);
      const ganho = registrarPresente(o.de, o.para, ids);
      for (const c of o.itens) {
        if (c.tipo === "dinheiro") lancar({ de: `carteira:${o.de}`, para: `carteira:${o.para}`, valor: c.valor, tipo: "presente", descricao: "Presente (/dar)" });
      }
      return { oferta: o, ganho };
    });
    return { ok: true, oferta, ganho };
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
  const coisas = coisasNaImagem(o.de, o.itens); // antes de mexer nas mochilas (a arte vem da mochila de quem deu)
  const r = concluirOferta(id);
  if (!r.ok) return void (await i.update(edicao(fim("erro", `Não deu para entregar: ${r.erro}\nNada mudou nas mochilas.`))));
  console.log(`[presentes] de ${o.de} para ${o.para}: ${JSON.stringify(o.itens)}`);
  const g = r.ganho;
  // A afinidade que o presente rendeu (teto de 2 por semana; no aniversário, o dobro).
  const chips: Chip[] = g.pontos > 0 ? [{ emoji: "💗", texto: `+${g.pontos} de afinidade${g.aniversario ? " (em dobro)" : ""}` }]
    : g.foraDoTeto > 0 ? [{ emoji: "💗", texto: "afinidade: teto da semana" }] : [];
  const img = await imagemDoPresente(o, "entregue", { titulo: "Presente entregue!", sub: `${nomeDoPersonagem(o.de)} → ${nomeDoPersonagem(o.para)}`, chips }, coisas);
  await i.update(edicao({
    ...cartao("sucesso", [
      texto(`<@${o.de}> e <@${o.para}> ${kaomoji("animado", id)}`),
      img.filho,
      rodape("Confira com /perfil → 🎒 Mochila", "amor", id),
    ], { anexos: [img.arquivo], modulo: "social" }),
    allowedMentions: { parse: [] },
  }));
}
