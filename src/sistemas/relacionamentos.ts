// RELACIONAMENTOS entre personagens (pedido do dono, 26/11/2026; fase 1: família, filhos e troca de personagem vêm depois).
// A barra é a AFINIDADE do par (afinidade.ts, 0 a 1.000), que sobe com presentes, RP juntos, encontros e MiChat.
//
//   - STATUS do par (um de cada vez): 🤝 Amizade → 💓 Interesse → 💑 Namoro → 💟 Noivado → 💒 Casamento. Cada passo é um PEDIDO
//     que o outro aceita, com afinidade mínima (Noivado gasta uma 💒 Aliança de quem pede; Casamento pede 3 dias de noivado).
//   - POLIAMOR permitido (decisão do dono), com CONSENTIMENTO: pedido de Namoro ou mais só vale quando também aceitam os
//     parceiros (Namoro+) que os dois já têm.
//   - TERMINAR: romance volta para Amizade e a afinidade cai 200; Amizade termina de vez.
//   - SHIP: o casal (Interesse+) tem um nome de ship (gerado dos nomes, os dois mudam) e qualquer um pode SHIPPAR qualquer
//     par (torcida); há um ranking dos mais shippados.
//   - ENCONTRO: precisa da CONFIRMAÇÃO dos dois (um convida, o outro aceita) e da INTERAÇÃO dos dois (pedido do dono,
//     27/11/2026): no lugar, os dois trocam RP de verdade, um respondendo ao outro em até 10 min, TROCAS_DO_ENCONTRO vezes
//     (A, B, A, B = 3 respostas). Feito isso, sobe a afinidade e os dois ganham +10% de XP por 3 h. Vale 2 h depois de
//     aceito. Um por par por dia (o teto do dia da fonte "encontro"). A entrada de lazer em dupla também vira encontro só
//     assim (lazer.ts: a outra pessoa aceita o convite e depois os dois escrevem).
//   - RP JUNTOS: escrever RP no mesmo canal em até 10 min de outra pessoa sobe a afinidade dos dois (teto por dia).

import { colecao, transacao } from "../data/banco.ts";
import { afinidadeEntre, somarAfinidade, tirarAfinidade } from "./afinidade.ts";
import { avisoNaConversa, publicarNoticia } from "./celular/dados.ts";
import { FICHAS } from "./ficha/dados.ts";
import { estaNaCidade, localDe } from "./viagem.ts";
import { MOCHILAS, mochilaDe, remover } from "./mochila.ts";
import { NECESSIDADES, necessidadesDe } from "./necessidades.ts";
import { ehContaAdmin } from "./conta-admin.ts";
import { temEspecial } from "./especiais.ts";

export type Status = "amizade" | "interesse" | "namoro" | "noivado" | "casamento";
export const STATUS: Record<Status, { nome: string; emoji: string; ordem: number; afinidade: number; romance: boolean; acao: string }> = {
  amizade: { nome: "Amizade", emoji: "🤝", ordem: 1, afinidade: 0, romance: false, acao: "Pedir amizade" },
  interesse: { nome: "Interesse", emoji: "💓", ordem: 2, afinidade: 200, romance: true, acao: "Declarar interesse" },
  namoro: { nome: "Namoro", emoji: "💑", ordem: 3, afinidade: 400, romance: true, acao: "Pedir em namoro" },
  noivado: { nome: "Noivado", emoji: "💟", ordem: 4, afinidade: 700, romance: true, acao: "Pedir em noivado" },
  casamento: { nome: "Casamento", emoji: "💒", ordem: 5, afinidade: 900, romance: true, acao: "Pedir em casamento" },
};
export const ORDEM: Status[] = ["amizade", "interesse", "namoro", "noivado", "casamento"];
export const ALIANCA = "alianca";
const DIA = 24 * 60 * 60 * 1000;
export const NOIVADO_MINIMO_MS = 3 * DIA;
export const QUEDA_AO_TERMINAR = 200;
/**
 * Diplomático (Dote status_mais_perto): os status pedem 10% menos afinidade e terminar tira 100. A afinidade é do PAR, então
 * vale se QUALQUER UM dos dois tem (não soma se os dois tiverem).
 */
export const DESCONTO_DO_DIPLOMATICO = 0.1;
export const QUEDA_DO_DIPLOMATICO = 100;
const diplomatico = (a: string, b: string) => temEspecial(a, "status_mais_perto") || temEspecial(b, "status_mais_perto");
/** A afinidade que o status `s` pede a esse par. */
export const afinidadePedida = (a: string, b: string, s: Status) =>
  STATUS[s].afinidade && diplomatico(a, b) ? Math.round(STATUS[s].afinidade * (1 - DESCONTO_DO_DIPLOMATICO)) : STATUS[s].afinidade;
/** Quanto a afinidade cai se esse par terminar um romance. */
export const quedaAoTerminar = (a: string, b: string) => (diplomatico(a, b) ? QUEDA_DO_DIPLOMATICO : QUEDA_AO_TERMINAR);
/** "Melhores amigos": amizade com esta afinidade. */
export const MELHORES_AMIGOS = 600;

const par = (a: string, b: string) => [a, b].sort().join(":");
const nomeDe = (u: string) => FICHAS.pegar(u)?.nome ?? "alguém";

/** `sobrenome`: o da família, escolhido pelo casal casado (familia.ts). */
export interface Relacao { status: Status; desde: number; ship?: string; sobrenome?: string }
export const RELACOES = colecao<Relacao>("relacionamentos");
export const relacaoEntre = (a: string, b: string) => RELACOES.pegar(par(a, b));
/** Todas as relações de alguém: [o outro, a relação]. */
export const relacoesDe = (u: string): [string, Relacao][] =>
  RELACOES.todos().flatMap(([id, r]) => {
    const [x, y] = id.split(":") as [string, string];
    return x === u ? [[y, r]] : y === u ? [[x, r]] : [];
  });
/** Parceiros românticos firmes (Namoro ou mais). */
export const parceirosDe = (u: string) => relacoesDe(u).filter(([, r]) => STATUS[r.status].ordem >= STATUS.namoro.ordem).map(([o]) => o);

// ---------------- Pedidos ----------------

export interface Pedido { de: string; para: string; tipo: Status; em: number; precisa: string[]; aceitaram: string[] }
export const PEDIDOS = colecao<Pedido>("rel-pedidos");
const idDoPedido = (de: string, para: string) => `${par(de, para)}`;
/** Pedidos em que `u` precisa responder (ainda não respondeu). */
export const pedidosPara = (u: string) => PEDIDOS.todos().filter(([, p]) => p.precisa.includes(u) && !p.aceitaram.includes(u));

export type Resultado = { ok: true; frase: string } | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });

/** O próximo passo possível do par (null: já casados). */
export function proximoPasso(a: string, b: string): Status | null {
  const r = relacaoEntre(a, b);
  const i = r ? ORDEM.indexOf(r.status) + 1 : 0;
  return ORDEM[i] ?? null;
}

export function pedir(de: string, para: string, tipo: Status, agora = Date.now()): Resultado {
  if (de === para) return erro("Não dá para pedir isso a si mesmo(a).");
  if (!FICHAS.pegar(de) || !FICHAS.pegar(para)) return erro("Os dois precisam de ficha aprovada.");
  if (proximoPasso(de, para) !== tipo) return erro("Esse não é o próximo passo de vocês.");
  if (PEDIDOS.pegar(idDoPedido(de, para))) return erro("Já há um pedido aberto entre vocês dois.");
  const s = STATUS[tipo];
  const af = afinidadeEntre(de, para);
  const pede = afinidadePedida(de, para, tipo);
  if (af < pede) return erro(`${s.acao} pede afinidade ${pede} (vocês têm ${af}).`);
  if (tipo === "casamento") {
    const r = relacaoEntre(de, para)!;
    if (agora - r.desde < NOIVADO_MINIMO_MS) return erro("O casamento pede pelo menos 3 dias de noivado.");
  }
  if (tipo === "noivado" && !mochilaDe(de).itens.some((x) => x.id === ALIANCA)) return erro("O pedido de noivado pede uma 💒 Aliança na mochila (no Shopping).");
  // Poliamor com consentimento: para Namoro ou mais, os parceiros que os dois já têm também precisam aceitar.
  const outros = s.ordem >= STATUS.namoro.ordem ? [...new Set([...parceirosDe(de), ...parceirosDe(para)])].filter((x) => x !== de && x !== para) : [];
  PEDIDOS.gravar(idDoPedido(de, para), { de, para, tipo, em: agora, precisa: [para, ...outros], aceitaram: [] });
  avisoNaConversa(de, para, `${s.emoji} ${nomeDe(de)} fez um pedido: **${s.acao.toLowerCase()}**. Responda em /perfil → 💞 Relações.`, agora);
  for (const o of outros) avisoNaConversa(de, o, `${s.emoji} ${nomeDe(de)} quer ${s.acao.toLowerCase().replace("pedir em ", "começar um ")} com ${nomeDe(para)}. Como vocês têm um relacionamento, isso precisa do seu sim: /perfil → 💞 Relações.`, agora);
  return { ok: true, frase: `Pedido enviado: ${s.emoji} ${s.acao.toLowerCase()}${outros.length ? ` (também precisa do sim de ${outros.map(nomeDe).join(", ")})` : ""}.` };
}

/** Quem precisa responde: aceita ou recusa. Quando todos aceitam, o status muda. */
export function responder(u: string, id: string, aceita: boolean, agora = Date.now()): Resultado {
  return transacao(() => {
    const p = PEDIDOS.pegar(id);
    if (!p || !p.precisa.includes(u)) return erro("Esse pedido não é para você ou já acabou.");
    const s = STATUS[p.tipo];
    if (!aceita) {
      PEDIDOS.apagar(id);
      avisoNaConversa(u, p.de, `${s.emoji} ${nomeDe(u)} recusou o pedido (${s.acao.toLowerCase()}).`, agora);
      return { ok: true as const, frase: "Pedido recusado." };
    }
    const aceitaram = [...new Set([...p.aceitaram, u])];
    if (!p.precisa.every((x) => aceitaram.includes(x))) {
      PEDIDOS.gravar(id, { ...p, aceitaram });
      return { ok: true as const, frase: "Você aceitou. Falta o sim de mais alguém." };
    }
    // Todos aceitaram: noivado gasta a aliança de quem pediu (se ela não estiver mais lá, o pedido cai).
    if (p.tipo === "noivado") {
      const r = remover(mochilaDe(p.de), mochilaDe(p.de).itens.find((x) => x.id === ALIANCA)?.nome ?? "", 1);
      if (!r.ok) {
        PEDIDOS.apagar(id);
        return erro(`${nomeDe(p.de)} não tem mais a 💒 Aliança: o pedido caiu.`);
      }
      MOCHILAS.gravar(p.de, r.mochila);
    }
    PEDIDOS.apagar(id);
    const antes = relacaoEntre(p.de, p.para);
    RELACOES.gravar(par(p.de, p.para), { ...antes, status: p.tipo, desde: agora, ...(s.romance && !antes?.ship ? { ship: nomeDoShip(p.de, p.para) } : {}) });
    avisoNaConversa(u, p.de, `${s.emoji} Agora vocês estão em **${s.nome}**!`, agora);
    if (p.tipo === "casamento") publicarNoticia({ titulo: "💒 Casamento na cidade", texto: `**${nomeDe(p.de)}** e **${nomeDe(p.para)}** se casaram. Felicidades ao casal!`, tipo: "auto", momento: { tipo: "casamento", a: p.de, b: p.para } }, agora);
    return { ok: true as const, frase: `${s.emoji} ${nomeDe(p.de)} e ${nomeDe(p.para)}: ${s.nome}!` };
  });
}

/** Termina: romance volta para Amizade (afinidade −200); Amizade acaba. */
export function terminar(u: string, outro: string, agora = Date.now()): Resultado {
  const r = relacaoEntre(u, outro);
  if (!r) return erro("Vocês não têm um relacionamento.");
  return transacao(() => {
    PEDIDOS.apagar(idDoPedido(u, outro));
    if (STATUS[r.status].romance) {
      const queda = quedaAoTerminar(u, outro);
      RELACOES.gravar(par(u, outro), { status: "amizade", desde: agora });
      tirarAfinidade(u, outro, queda);
      avisoNaConversa(u, outro, `💔 ${nomeDe(u)} terminou o relacionamento (${STATUS[r.status].nome}). Vocês continuam amigos.`, agora);
      return { ok: true as const, frase: `Vocês terminaram (${STATUS[r.status].nome}). A afinidade caiu ${queda}.` };
    }
    RELACOES.apagar(par(u, outro));
    return { ok: true as const, frase: "A amizade acabou." };
  });
}

// ---------------- Ships ----------------

/** Metade do primeiro nome de um + o fim do outro ("Akemi" + "Haru" = "Akeru"). */
export function nomeDoShip(a: string, b: string): string {
  const [x, y] = [nomeDe(a).split(" ")[0]!, nomeDe(b).split(" ")[0]!].sort();
  return `${x.slice(0, Math.ceil(x.length / 2))}${y.slice(Math.floor(y.length / 2))}`;
}
export function renomearShip(u: string, outro: string, nome: string): Resultado {
  const r = relacaoEntre(u, outro);
  if (!r || !STATUS[r.status].romance) return erro("Só casais (Interesse ou mais) têm nome de ship.");
  const limpo = nome.trim().slice(0, 30);
  if (limpo.length < 2) return erro("O nome do ship precisa de pelo menos 2 letras.");
  RELACOES.gravar(par(u, outro), { ...r, ship: limpo });
  return { ok: true, frase: `O ship de vocês agora é **${limpo}**.` };
}

/** Torcida: id = par, valor = quem shippa. */
export const TORCIDA = colecao<{ fas: string[] }>("ships");
export function shippar(fa: string, a: string, b: string): Resultado {
  if (a === b) return erro("Um ship precisa de duas pessoas.");
  if (!FICHAS.pegar(a) || !FICHAS.pegar(b)) return erro("Os dois precisam de ficha aprovada.");
  const id = par(a, b);
  const fas = TORCIDA.pegar(id)?.fas ?? [];
  const tirou = fas.includes(fa);
  TORCIDA.gravar(id, { fas: tirou ? fas.filter((x) => x !== fa) : [...fas, fa] });
  return { ok: true, frase: tirou ? `Você parou de shippar ${nomeDe(a)} e ${nomeDe(b)}.` : `Você shippa ${nomeDe(a)} e ${nomeDe(b)}! 💘` };
}
export const torcidaDe = (a: string, b: string) => TORCIDA.pegar(par(a, b))?.fas.length ?? 0;
export const shippa = (fa: string, a: string, b: string) => !!TORCIDA.pegar(par(a, b))?.fas.includes(fa);
/** Os ships mais shippados: [a, b, torcida, nome]. */
export function rankingDeShips(n = 10): { a: string; b: string; torcida: number; nome: string }[] {
  return TORCIDA.todos()
    .map(([id, t]) => {
      const [a, b] = id.split(":") as [string, string];
      return { a, b, torcida: t.fas.length, nome: relacaoEntre(a, b)?.ship ?? nomeDoShip(a, b) };
    })
    .filter((x) => x.torcida > 0 && FICHAS.pegar(x.a) && FICHAS.pegar(x.b) && !ehContaAdmin(x.a) && !ehContaAdmin(x.b))
    .sort((x, y) => y.torcida - x.torcida)
    .slice(0, n);
}

// ---------------- Encontros e RP juntos ----------------

export const ENCONTRO_VALE_MS = 2 * 60 * 60 * 1000;
export const AFINIDADE_DO_ENCONTRO = 60;
export const BUFF_DO_ENCONTRO = { valor: 10, horas: 3 };
/** Quantas vezes um responde ao outro (em até JANELA_DO_RP_JUNTOS) para o encontro valer: A, B, A, B = 3. */
export const TROCAS_DO_ENCONTRO = 3;
export interface Encontro {
  de: string; para: string; canal: string; lugar: string; ate: number; aceito: boolean;
  /** A última mensagem de RP no encontro: de quem e quando (para contar as respostas). */
  ultimo?: { u: string; em: number };
  trocas?: number;
}
export const ENCONTROS = colecao<Encontro>("encontros");

export function convidarEncontro(de: string, para: string, canal: string, lugar: string, cidade: string, agora = Date.now()): Resultado {
  if (de === para) return erro("Encontro é a dois.");
  // Os dois na cidade do lugar e parados: quem está longe (ou viajando) nem vê o canal.
  for (const x of [de, para]) {
    if (!estaNaCidade(x, cidade)) return erro(`${nomeDe(x)} não está nessa cidade agora: o encontro é num lugar onde os dois estão.`);
  }
  const atual = ENCONTROS.pegar(par(de, para));
  if (atual && atual.ate > agora) return erro("Vocês já têm um encontro marcado.");
  ENCONTROS.gravar(par(de, para), { de, para, canal, lugar, ate: agora + ENCONTRO_VALE_MS, aceito: false });
  avisoNaConversa(de, para, `🌸 ${nomeDe(de)} te convidou para um encontro em **${lugar}** (vale 2 h). Aceite em /perfil → 💞 Relações.`, agora);
  return { ok: true, frase: `Convite enviado: encontro em **${lugar}**.` };
}
export function aceitarEncontro(u: string, outro: string, agora = Date.now()): Resultado {
  const e = ENCONTROS.pegar(par(u, outro));
  if (!e || e.para !== u || e.ate <= agora) return erro("Esse convite não existe mais.");
  ENCONTROS.gravar(par(u, outro), { ...e, aceito: true, ate: agora + ENCONTRO_VALE_MS });
  avisoNaConversa(u, e.de, `🌸 ${nomeDe(u)} aceitou o encontro em **${e.lugar}**. Troquem RP lá (um respondendo ao outro) nas próximas 2 h!`, agora);
  return { ok: true, frase: `Encontro aceito: troquem RP em **${e.lugar}** (um respondendo ao outro, ${TROCAS_DO_ENCONTRO} vezes) nas próximas 2 h.` };
}
/**
 * Encontro já confirmado pelos dois (o convite de lazer em dupla, aceito): só falta a interação. Devolve o encontro que VALE
 * para o par: o novo ou, se já havia um aceito valendo, aquele (com o lugar dele).
 */
export function marcarEncontro(de: string, para: string, canal: string, lugar: string, agora = Date.now()): Encontro {
  // Um encontro aceito ainda valendo não é trocado: o par perderia as respostas que já trocou.
  const atual = ENCONTROS.pegar(par(de, para));
  if (atual?.aceito && atual.ate > agora) return atual;
  avisoNaConversa(de, para, `🌸 Encontro em **${lugar}** confirmado pelos dois. Troquem RP lá (um respondendo ao outro) nas próximas 2 h!`, agora);
  return ENCONTROS.gravar(par(de, para), { de, para, canal, lugar, ate: agora + ENCONTRO_VALE_MS, aceito: true });
}
/** Convites de encontro esperando `u` responder. */
export const encontrosPara = (u: string, agora = Date.now()) => ENCONTROS.todos().filter(([, e]) => e.para === u && !e.aceito && e.ate > agora);

function darBuffDoEncontro(u: string, agora: number) {
  const n = necessidadesDe(u, agora);
  const atual = n.buffXp && n.buffXp.ate > agora ? n.buffXp : undefined;
  if (!atual || BUFF_DO_ENCONTRO.valor >= atual.valor) NECESSIDADES.gravar(u, { ...n, buffXp: { valor: BUFF_DO_ENCONTRO.valor, ate: agora + BUFF_DO_ENCONTRO.horas * 60 * 60 * 1000 } });
}

/** Últimas mensagens de RP por canal (quem e quando). shortcut: na memória do processo (um bot só); perde ao reiniciar, sem problema. */
const RECENTES = new Map<string, Map<string, number>>();
export const JANELA_DO_RP_JUNTOS = 10 * 60 * 1000;
export const AFINIDADE_POR_RP_JUNTOS = 4;

/** Quem escreveu RP neste canal nos últimos 10 min (menos `u`): o "RP juntos" de agora (o XP dos Dotes lê daqui). */
export function parceirosNoCanal(u: string, canal: string, agora = Date.now()): string[] {
  const recentes = RECENTES.get(canal);
  if (!recentes) return [];
  return [...recentes].filter(([v, t]) => v !== u && agora - t <= JANELA_DO_RP_JUNTOS && agora >= t).map(([v]) => v);
}

/** Quem escreveu RP que deu XP neste canal na última `janela` (ms), do mais recente ao mais antigo: os tokens do /mapa. */
export function quemEscreveuNoCanal(canal: string, janela: number, agora = Date.now()): string[] {
  const recentes = RECENTES.get(canal);
  if (!recentes) return [];
  return [...recentes].filter(([, t]) => agora - t <= janela && agora >= t).sort((a, b) => b[1] - a[1]).map(([v]) => v);
}

/** Chamado a cada RP que deu XP: RP juntos e o encontro marcado naquele canal. Devolve os encontros concluídos. */
export function rpNoCanal(u: string, canal: string, agora = Date.now()): string[] {
  const canalRecente = RECENTES.get(canal) ?? new Map<string, number>();
  for (const [v, t] of canalRecente) {
    if (v !== u && agora - t <= JANELA_DO_RP_JUNTOS) somarAfinidade(u, v, AFINIDADE_POR_RP_JUNTOS, "rp", agora);
  }
  canalRecente.set(u, agora);
  RECENTES.set(canal, canalRecente);
  const concluidos: string[] = [];
  for (const [id, e] of ENCONTROS.todos()) {
    if (!e.aceito || e.canal !== canal || e.ate <= agora || (e.de !== u && e.para !== u)) continue;
    // Interação dos dois: só conta a mensagem que RESPONDE à do outro (a última foi dele, há até 10 min).
    const respondeu = !!e.ultimo && e.ultimo.u !== u && agora - e.ultimo.em <= JANELA_DO_RP_JUNTOS;
    const trocas = (e.trocas ?? 0) + (respondeu ? 1 : 0);
    if (trocas < TROCAS_DO_ENCONTRO) {
      ENCONTROS.gravar(id, { ...e, trocas, ultimo: { u, em: agora } });
      continue;
    }
    ENCONTROS.apagar(id);
    somarAfinidade(e.de, e.para, AFINIDADE_DO_ENCONTRO, "encontro", agora);
    darBuffDoEncontro(e.de, agora);
    darBuffDoEncontro(e.para, agora);
    avisoNaConversa(e.de, e.para, `🌸 O encontro em **${e.lugar}** foi um sucesso: a afinidade subiu e os dois ganharam +${BUFF_DO_ENCONTRO.valor}% de XP por ${BUFF_DO_ENCONTRO.horas} h.`, agora);
    concluidos.push(id);
  }
  return concluidos;
}
