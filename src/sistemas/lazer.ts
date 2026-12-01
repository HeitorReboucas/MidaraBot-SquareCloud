// LAZER (pedido do dono, 27/11/2026: os lugares que eram só cenário ganham mecânica). O cartão fixado do lugar vende a
// ENTRADA (carteira; sem dinheiro nela, a conta). Desde 29/11/2026 (pedido do dono) cada lugar é uma EMPRESA (src/data/empresas.ts,
// com emprego e minigame de turno em jogos-entretenimento.ts): a entrada vai 70% para o CAIXA dela e 30% para a reserva, como nas
// lojas. Pelo tipo:
//   - 🧖 RELAXAR (onsen, mirante, aquário, zoológico): recupera energia e higiene na hora.
//   - 🎮 DIVERSÃO (karaokê, boliche, fliperama, patinação, Yumeland): um minigame curto (jogos-lazer.ts); o placar dá XP.
//   - 🌙 NOITE (bar, clube, cinema): +% de XP de RP por algumas horas (vale o efeito mais forte, como a comida). No bar e no
//     clube há um minigame OPCIONAL (pedido do dono, 29/11/2026): 🍸 fazer o seu drinque e 🪩 seguir a batida do DJ; uma vez
//     por dia, depois de entrar, e o placar soma ao +% (`BONUS_DO_OPCIONAL`). Não jogar não tira nada.
// EM DUPLA (com alguém que está na mesma cidade): é um CONVITE no canal que a outra pessoa aceita (pedido do dono, 27/11/2026:
// encontro com a confirmação dos dois). Aceito: quem convidou paga as duas entradas, o efeito DOBRA para os dois e fica marcado
// um ENCONTRO ali; a afinidade só sobe quando os dois trocam RP no lugar (relacionamentos.ts). O convite vira o 🎟️ ingresso dos
// dois, PÚBLICO (antes ia só para quem aceitou, e quem convidou não via nada). Na DIVERSÃO o jogo é COOP no canal (pedido do
// dono, 27/11/2026, no molde do cozinhar junto): uma mensagem pública, quem convidou joga as rodadas 1 e 3 e quem aceitou a 2,
// vale o melhor tempo e a melhor margem dos dois, o placar é um só e o XP dobra para os dois. Ids lazj:mg:<quem convidou>:…
// Uma entrada por pessoa por lugar por dia (Brasília). Bar e clube: 20+.
// Comprou sozinho: a resposta é um 🎟️ INGRESSO em imagem (src/ui/lazer-imagem.ts); na diversão o jogo abre numa efêmera logo abaixo.

import { abreNovaMensagem } from "./mapa-mensagens.ts";
import { ActionRowBuilder, AttachmentBuilder, ButtonStyle, MessageFlags, UserSelectMenuBuilder, type Interaction, type MessageComponentInteraction } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { CIDADES } from "../data/cidades.ts";
import { aviso, botao, cartao, edicao, imagem, linha, texto, type Payload, type TipoAviso } from "../ui/container.ts";
import { desenharIngresso, type EfeitoNoIngresso, type Ingresso } from "../ui/lazer-imagem.ts";
import { desenharPlacar } from "../ui/minigame-cenas.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { SemSaldo, mover, saldoDe } from "./economia.ts";
import { empresaDoCanal } from "../data/empresas.ts";
import { PARTE_DA_LOJA } from "./lojas.ts";
import { FICHAS, caminhoDaImagem } from "./ficha/dados.ts";
import { OPCIONAIS_DA_NOITE } from "./minigames/jogos-lazer.ts";
import { atributoDe } from "./acessorios-dados.ts";
import {
  PARTIDAS, RESULTADOS, RODADAS, donoDoJogo, guardarEscolha, iniciarPartida, jogoDa, margemDeErro, responder, segundosPorRodada, type Andamento, type Nivel,
  type Partida, type Resposta,
} from "./minigames/motor.ts";
import { idsDaDupla, telaDoMinigame, tirarLance, vezDe } from "./minigames/tela.ts";
import { registrarAcao } from "./missoes.ts";
import { ienes } from "./mochila.ts";
import { NECESSIDADES, necessidadesDe } from "./necessidades.ts";
import { PROGRESSO, progressoDe } from "./progresso.ts";
import { podeUsarNaSemana, quebrarRegra, temEspecial } from "./especiais.ts";
import { marcarEncontro } from "./relacionamentos.ts";
import { lugarDoCanal } from "../mensagens/lugares.ts";
import { localDe } from "./viagem.ts";
import { ehContaAdmin } from "./conta-admin.ts";

export type TipoDeLazer = "relaxar" | "diversao" | "noite";
export interface Lazer { tipo: TipoDeLazer; preco: number; energia?: number; higiene?: number; xp?: number; horas?: number; vinte?: boolean }
export const TIPOS_DE_LAZER: Record<TipoDeLazer, { nome: string; emoji: string }> = {
  relaxar: { nome: "Relaxar", emoji: "🧖" }, diversao: { nome: "Diversão", emoji: "🎮" }, noite: { nome: "Noite", emoji: "🌙" },
};
/** Chave = o canal do lugar ("<cidade>_<slug>"). */
export const LAZERES: Record<string, Lazer> = {
  "sapporo_onsen-jōzankei": { tipo: "relaxar", preco: 500, energia: 50, higiene: 60 },
  "sapporo_mirante-moiwa": { tipo: "relaxar", preco: 250, energia: 30, higiene: 0 },
  "yokohama_aquário-umi-no-hoshi": { tipo: "relaxar", preco: 400, energia: 25, higiene: 10 },
  "sapporo_zoológico-maruyama": { tipo: "relaxar", preco: 350, energia: 20, higiene: 5 },
  "tokyo_karaokê-utahime": { tipo: "diversao", preco: 350 },
  "osaka_boliche-strike": { tipo: "diversao", preco: 300 },
  "osaka_fliperama-game-center": { tipo: "diversao", preco: 200 },
  "sapporo_pista-de-patinação": { tipo: "diversao", preco: 300 },
  "osaka_parque-yumeland": { tipo: "diversao", preco: 600 },
  "tokyo_bar-midnight-rose": { tipo: "noite", preco: 500, xp: 10, horas: 2, vinte: true },
  "tokyo_clube-neon-heart": { tipo: "noite", preco: 600, xp: 15, horas: 2, vinte: true },
  "tokyo_cinema-starlight": { tipo: "noite", preco: 400, xp: 10, horas: 3 },
};
/** XP da diversão pelo placar do minigame (em dupla, o dobro). */
export const XP_DA_DIVERSAO: Record<Nivel, number> = { excelente: 80, bom: 50, raspando: 20, mal: 0 };
export const IDADE_DA_NOITE = 20;
/** O minigame opcional da noite (bar e clube): quantos pontos de % o placar soma ao XP de RP da entrada. */
export const BONUS_DO_OPCIONAL: Record<Nivel, number> = { excelente: 5, bom: 3, raspando: 1, mal: 0 };
/** O nome e o emoji do botão do opcional, por lugar. */
export const BOTAO_DO_OPCIONAL: Readonly<Record<string, { rotulo: string; emoji: string }>> = {
  "tokyo_bar-midnight-rose": { rotulo: "Preparar seu drinque", emoji: "🍸" },
  "tokyo_clube-neon-heart": { rotulo: "Seguir a batida do DJ", emoji: "🎶" },
};
/** Quem já jogou o opcional hoje: id = `${u}:${lugar}`. */
const OPCIONAIS = colecao<{ dia: string }>("lazer-opcionais");

const USOS = colecao<{ dia: string }>("lazer-usos");
/** A diversão em andamento (o prêmio sai no fim do minigame): id = quem joga. */
const DIVERSOES = colecao<{ chave: string; dupla?: string; em?: number; opcional?: boolean }>("lazer-partidas");
/** Partida de diversão aberta há mais que isso é largada: não segura a próxima. */
const PARTIDA_LARGADA_MS = 30 * 60 * 1000;
const nomeDe = (u: string) => FICHAS.pegar(u)?.nome ?? "alguém";
const dia = (agora: number) => hojeEmBrasilia(new Date(agora)).chave;

// ---------------- Destino e Dotes no lazer (30/11/2026) ----------------

/** % a mais de XP no placar da diversão: Predestinado à Vitória +30, Espírito Competitivo +25 (somam). */
export const XP_DO_LAZER_A_MAIS = { lazer_xp_30: 30, lazer_xp_25: 25 } as const;
/** Percepção Espiritual: o Relaxar recupera 30% a mais. */
export const RELAXAR_A_MAIS = 30;
export const bonusDeXpNoLazer = (u: string, agora = Date.now()) => !FICHAS.pegar(u) ? 0
  : (Object.entries(XP_DO_LAZER_A_MAIS) as [keyof typeof XP_DO_LAZER_A_MAIS, number][]).reduce((s, [k, v]) => s + (temEspecial(u, k, agora) ? v : 0), 0);
/** O XP do placar para essa pessoa (a base já com a dupla). */
export const xpDoPlacarDe = (u: string, base: number, agora = Date.now()) => (base > 0 ? Math.round(base * (1 + bonusDeXpNoLazer(u, agora) / 100)) : 0);
/** A regra de "uma por dia" barrou dentro da transação (a vez da semana da Anomalia já tinha ido). */
class JaVeio extends Error {}
/** Já entrou aqui hoje? */
const jaEntrouHoje = (u: string, chave: string, agora: number) => USOS.pegar(`${u}:${chave}`)?.dia === dia(agora);
/** A Anomalia do Mundo ainda pode quebrar a regra de "uma por dia" nesta semana? (só olha; `entrar` gasta) */
const podeQuebrar = (u: string, agora: number) => temEspecial(u, "quebra_regra", agora) && podeUsarNaSemana(u, "quebra_regra", agora);

export const cidadeDo = (chave: string) => chave.split("_")[0]!;
export const textoDoEfeito = (l: Lazer) =>
  l.tipo === "relaxar" ? `+${l.energia} de energia${l.higiene ? ` e +${l.higiene} de higiene` : ""}`
    : l.tipo === "noite" ? `+${l.xp}% de XP de RP por ${l.horas} h`
      : `um minigame que dá até ${XP_DA_DIVERSAO.excelente} XP`;

/** `pago`: de onde saiu (o ingresso mostra). */
export type Entrada = { ok: true; frase: string; jogo?: boolean; pago?: "carteira" | "conta"; encontro?: string } | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });

/** Pode entrar hoje? (ficha, na cidade, sem viajar, 20+ na noite, uma vez por dia por lugar) */
function podeEntrar(u: string, chave: string, l: Lazer, agora: number): string | null {
  const f = FICHAS.pegar(u);
  if (!f) return `${nomeDe(u)} não tem ficha aprovada.`;
  if (ehContaAdmin(u)) return null; // conta de admin: em toda cidade, sem idade e sem limite por dia
  const local = localDe(u);
  if (local.viagem || local.cidade !== cidadeDo(chave)) return `${f.nome} não está nesta cidade agora.`;
  if (l.vinte && f.idade < IDADE_DA_NOITE) return `Aqui é só para quem tem ${IDADE_DA_NOITE} anos ou mais (${f.nome} não tem).`;
  if (jaEntrouHoje(u, chave, agora) && !podeQuebrar(u, agora)) return `${f.nome} já veio aqui hoje: volte amanhã.`;
  return null;
}

/** Paga da carteira; sem dinheiro nela, da conta: 70% para o caixa da empresa do lugar, o resto para a reserva. */
function pagar(u: string, valor: number, chave: string): "carteira" | "conta" {
  const naCarteira = saldoDe(`carteira:${u}`) >= valor;
  const de = (naCarteira ? `carteira:${u}` : `banco:${u}`) as `carteira:${string}`;
  // Confere o total antes: a 1ª parte não pode passar e a 2ª falhar (a transação desfaz, mas o erro certo é "sem dinheiro").
  if (saldoDe(de) < valor) throw new SemSaldo(`Sem saldo para a entrada: ${chave}`);
  const e = empresaDoCanal(chave);
  const parte = e ? Math.round(valor * PARTE_DA_LOJA) : 0;
  if (e && parte > 0) mover(de, `empresa:${e.id}`, parte, "compra", `Entrada: ${e.nome}`);
  if (valor - parte > 0) mover(de, "mibank", valor - parte, "compra", e ? `Entrada (parte do MiBank): ${e.nome}` : `Lazer: ${chave}`);
  return naCarteira ? "carteira" : "conta";
}

function aplicar(u: string, l: Lazer, vezes: number, agora: number) {
  const n = necessidadesDe(u, agora);
  if (l.tipo === "relaxar") {
    // Percepção Espiritual: recupera 30% a mais.
    const f = vezes * (FICHAS.pegar(u) && temEspecial(u, "relaxar_30", agora) ? 1 + RELAXAR_A_MAIS / 100 : 1);
    NECESSIDADES.gravar(u, { ...n, energia: Math.min(100, (n.energia ?? 100) + Math.round((l.energia ?? 0) * f)), higiene: Math.min(100, (n.higiene ?? 100) + Math.round((l.higiene ?? 0) * f)) });
  } else if (l.tipo === "noite") {
    const valor = (l.xp ?? 0) * vezes;
    const atual = n.buffXp && n.buffXp.ate > agora ? n.buffXp : undefined;
    if (!atual || valor >= atual.valor) NECESSIDADES.gravar(u, { ...n, buffXp: { valor, ate: agora + (l.horas ?? 0) * 60 * 60 * 1000 } });
  }
}

/** Compra a entrada (e a do par, em dupla) e aplica o efeito. Diversão: começa o minigame de quem comprou. */
export function entrar(u: string, chave: string, par?: string, agora = Date.now(), quemJoga = u): Entrada {
  const l = LAZERES[chave];
  if (!l) return erro("Aqui não é um lugar de lazer.");
  if (par === u) return erro("Em dupla é com outra pessoa.");
  for (const x of par ? [u, par] : [u]) {
    const e = podeEntrar(x, chave, l, agora);
    if (e) return erro(e);
  }
  const aberta = l.tipo === "diversao" ? DIVERSOES.pegar(quemJoga) : null;
  if (aberta && agora - (aberta.em ?? 0) < PARTIDA_LARGADA_MS) return erro(`${nomeDe(quemJoga)} já tem um jogo de diversão aberto: termine ele antes.`);
  const vezes = par ? 2 : 1;
  let pago: "carteira" | "conta" = "carteira";
  try {
    transacao(() => {
      pago = pagar(u, l.preco * vezes, chave);
      for (const x of par ? [u, par] : [u]) {
        // Já veio hoje e passou do podeEntrar: é a Anomalia do Mundo (gasta a vez da semana).
        if (!ehContaAdmin(x) && jaEntrouHoje(x, chave, agora) && !quebrarRegra(x, agora)) throw new JaVeio(`${nomeDe(x)} já veio aqui hoje: volte amanhã.`);
        USOS.gravar(`${x}:${chave}`, { dia: dia(agora) });
        registrarAcao(x, "lazer", 1, agora);
        if (l.tipo !== "diversao") aplicar(x, l, vezes, agora);
      }
      if (l.tipo === "diversao") DIVERSOES.gravar(quemJoga, { chave, em: agora, ...(par ? { dupla: quemJoga === u ? par : u } : {}) });
    });
  } catch (e) {
    if (e instanceof JaVeio) return erro(e.message);
    if (e instanceof SemSaldo) return erro(`Sem dinheiro: a entrada custa ${ienes(l.preco * vezes)}${par ? " (as duas)" : ""}.`);
    throw e;
  }
  const comQuem = par ? ` com **${nomeDe(par)}** (efeito em dobro)` : "";
  if (l.tipo === "diversao") return { ok: true, frase: `Entrada paga${comQuem}. Boa sorte no jogo!`, jogo: true, pago };
  return { ok: true, frase: `Entrada paga${comQuem}: ${textoDoEfeito(l)}${par ? " em dobro" : ""}.`, pago };
}

export const CONVITE_ACABOU = "Esse convite não vale mais.";
/**
 * O que a mensagem PÚBLICA do convite mostra depois de um clique (null = não mexe). Um 2º clique rápido em Aceitar cai em
 * CONVITE_ACABOU (o 1º já apagou o convite) e não mexe: senão "encerrado" ficaria por cima do "aceitou". O motivo de uma
 * falha (ex.: quem convidou ficou sem dinheiro) só vai na resposta privada.
 */
export function fimDoConvite(r: Entrada, venceu: boolean, aceitou: boolean, quem: string, de: string): string | null {
  if (r.ok) return aceitou ? `💞 **${quem}** aceitou entrar em dupla com **${de}**.` : `${quem} recusou o convite.`;
  if (venceu) return "⌛ Convite expirado.";
  return r.erro === CONVITE_ACABOU ? null : "Convite encerrado.";
}
/** Convite de entrada em dupla (vale 10 min): id = `${quem convidou}:${chave}`. */
const CONVITES = colecao<{ para: string; ate: number }>("lazer-convites");
export const CONVITE_VALE_MS = 10 * 60 * 1000;
/** Abre o convite: confere os dois agora (a outra pessoa só confirma). */
export function convidarDupla(de: string, para: string, chave: string, agora = Date.now()): Entrada {
  const l = LAZERES[chave];
  if (!l) return erro("Aqui não é um lugar de lazer.");
  if (de === para) return erro("Em dupla é com outra pessoa.");
  for (const x of [de, para]) {
    const e = podeEntrar(x, chave, l, agora);
    if (e) return erro(e);
  }
  if ((CONVITES.pegar(`${de}:${chave}`)?.ate ?? 0) > agora) return erro("Você já tem um convite aberto aqui: espere a resposta (vale 10 min).");
  if (saldoDe(`carteira:${de}`) < l.preco * 2 && saldoDe(`banco:${de}`) < l.preco * 2) return erro(`Sem dinheiro: as duas entradas custam ${ienes(l.preco * 2)}.`);
  CONVITES.gravar(`${de}:${chave}`, { para, ate: agora + CONVITE_VALE_MS });
  return { ok: true, frase: `Convite enviado para **${nomeDe(para)}**: quando aceitar, você paga as duas entradas (${ienes(l.preco * 2)}).` };
}
/** A outra pessoa responde. Aceito: entra (quem convidou paga) e marca o encontro no canal. */
export function responderDupla(de: string, para: string, chave: string, aceitou: boolean, canal: string, agora = Date.now()): Entrada {
  const c = CONVITES.pegar(`${de}:${chave}`);
  if (!c || c.para !== para || c.ate <= agora) return erro(CONVITE_ACABOU);
  CONVITES.apagar(`${de}:${chave}`);
  if (!aceitou) return { ok: true, frase: `${nomeDe(para)} recusou o convite.` };
  const r = entrar(de, chave, para, agora, de);
  if (!r.ok) return r;
  // O encontro: aqui, ou o que o par já tinha aceito em outro lugar (ele não é trocado; dizer onde vale).
  const e = marcarEncontro(de, para, canal, lugarDoCanal(chave)?.lugar.titulo ?? "um lugar de lazer", agora);
  const encontro = e.canal === canal ? "💞 Troquem RP aqui, um respondendo ao outro, para contar como encontro." : `💞 Vocês já têm um encontro marcado em **${e.lugar}**: é lá que a troca de RP conta.`;
  return { ...r, frase: `${r.frase} ${encontro}`, encontro };
}

/**
 * Pode jogar o opcional da noite aqui? Precisa ter entrado HOJE (sozinho ou em dupla) e não ter jogado ainda. Devolve o erro,
 * ou null.
 */
export function podeJogarOpcional(u: string, chave: string, agora = Date.now()): string | null {
  if (!OPCIONAIS_DA_NOITE[chave]) return "Aqui não tem jogo opcional.";
  if (!FICHAS.pegar(u)) return "Você não tem ficha aprovada.";
  if (USOS.pegar(`${u}:${chave}`)?.dia !== dia(agora)) return "Primeiro compre a entrada (ou entre em dupla): o jogo é para quem está aqui hoje.";
  if (!ehContaAdmin(u) && OPCIONAIS.pegar(`${u}:${chave}`)?.dia === dia(agora)) return "Você já jogou aqui hoje: volte amanhã.";
  const aberta = DIVERSOES.pegar(u);
  if (aberta && agora - (aberta.em ?? 0) < PARTIDA_LARGADA_MS) return "Você já tem um jogo aberto: termine ele antes.";
  return null;
}

/** Começa o opcional da noite (a vez do dia já conta: largar no meio não devolve). */
export function comecarOpcional(u: string, chave: string, agora = Date.now()): Partida | { erro: string } {
  const e = podeJogarOpcional(u, chave, agora);
  if (e) return { erro: e };
  const p = iniciarPartida(u, OPCIONAIS_DA_NOITE[chave]!, "lazer", agora);
  if (!p) return { erro: "O jogo deste lugar não abriu." };
  OPCIONAIS.gravar(`${u}:${chave}`, { dia: dia(agora) });
  DIVERSOES.gravar(u, { chave, em: agora, opcional: true });
  return p;
}

/** O prêmio do opcional: soma os pontos de % ao XP de RP que está valendo (o da entrada). */
function premioDoOpcional(u: string, nivel: Nivel, agora: number): { frase: string; xp: number; rotulo?: string; sub?: string } {
  const pontos = BONUS_DO_OPCIONAL[nivel];
  const n = necessidadesDe(u, agora);
  const atual = n.buffXp && n.buffXp.ate > agora ? n.buffXp : undefined;
  if (!pontos || !atual) return { frase: pontos ? "O efeito da entrada já tinha acabado: nada a somar." : "Dessa vez não deu: o efeito da entrada fica como estava.", xp: 0, rotulo: "Sem bônus", sub: "o efeito da entrada continua" };
  NECESSIDADES.gravar(u, { ...n, buffXp: { ...atual, valor: atual.valor + pontos } });
  return { frase: `+${pontos}% no XP de RP: agora +${atual.valor + pontos}% até o efeito acabar.`, xp: 0, rotulo: `+${pontos}% de XP`, sub: `agora +${atual.valor + pontos}% de XP de RP` };
}

/** Fim do minigame de diversão: XP pelo placar (em dupla, o dobro para os dois). Devolve a frase. No opcional da noite, o +%. */
export function premioDaDiversao(u: string, nivel: Nivel, agora = Date.now()): { frase: string; xp: number; rotulo?: string; sub?: string } {
  const d = DIVERSOES.pegar(u);
  if (!d) return { frase: "O jogo acabou.", xp: 0 };
  DIVERSOES.apagar(u);
  if (d.opcional) return premioDoOpcional(u, nivel, agora);
  const base = XP_DA_DIVERSAO[nivel] * (d.dupla ? 2 : 1);
  // Destino e Dotes (Predestinado à Vitória, Espírito Competitivo): cada um ganha o seu %.
  const ganhos = (d.dupla ? [u, d.dupla] : [u]).map((x) => [x, xpDoPlacarDe(x, base, agora)] as const);
  for (const [x, xp] of ganhos) if (xp) PROGRESSO.gravar(x, { ...progressoDe(x), xp: progressoDe(x).xp + xp });
  const xp = ganhos[0]![1];
  const dele = ganhos[1];
  const frase = !xp ? "Dessa vez não deu: sem XP. Amanhã tem mais!"
    : !dele ? `+${xp} XP!`
    : dele[1] === xp ? `+${xp} XP para você e ${nomeDe(dele[0])}!`
    : `+${xp} XP para você e +${dele[1]} XP para ${nomeDe(dele[0])}!`;
  return { frase, xp };
}

/** O cenário de cada diversão (assets/minigames/cenarios/): o placar aparece desfocado no lugar do jogo. */
const CENARIO_DA_DIVERSAO: Record<string, string> = {
  "tokyo_karaokê-utahime": "karaoke", "osaka_boliche-strike": "boliche", "osaka_fliperama-game-center": "fliperama",
  "sapporo_pista-de-patinação": "pista_de_gelo", "osaka_parque-yumeland": "yumeland",
  "tokyo_bar-midnight-rose:drinque": "bar", "tokyo_clube-neon-heart:batida": "clube",
};

/** O 🏆 placar do fim em imagem (src/ui/minigame-cenas.ts); null se o desenho falhar (fica o texto). */
export async function telaDoPlacar(cor: number, a: Extract<Andamento, { estado: "fim" }>, premio: { frase: string; xp: number; rotulo?: string; sub?: string }, dupla?: readonly [string, string], efemera = true): Promise<Payload | null> {
  const res = RESULTADOS[a.nivel];
  const dono = donoDoJogo(a.empresa);
  const rodadas = a.resultados ?? Array.from({ length: RODADAS }, (_, n) => n < a.acertos);
  try {
    const png = await desenharPlacar({
      jogo: jogoDa(a.empresa)?.nome ?? "Diversão", emoji: dono?.emoji ?? "🎮", nota: res.nome, emojiDaNota: res.emoji, rodadas,
      premio: premio.rotulo ?? (premio.xp ? `+${premio.xp} XP` : "Sem XP"), sub: premio.sub ?? (premio.xp ? (dupla ? "para cada um dos dois" : "de experiência") : "amanhã tem mais!"),
      ...(dupla ? { dupla } : {}), cenario: CENARIO_DA_DIVERSAO[a.empresa],
    });
    return cartao(cor, [
      imagem("attachment://placar.webp", `${res.nome} (${a.acertos}/${RODADAS}). ${premio.frase}`),
    ], { anexos: [new AttachmentBuilder(png, { name: "placar.webp" })], efemera });
  } catch (e) {
    console.error("Placar do lazer:", e);
    return null;
  }
}

/** A diversão em dupla de quem convidou (a partida fica no nome dele): o parceiro, ou null. */
export const duplaDaDiversao = (u: string) => DIVERSOES.pegar(u)?.dupla ?? null;

/** Começa o jogo da dupla no nome de quem convidou, com o melhor tempo e a melhor margem dos dois (como o cozinhar junto). */
export function comecarJogoEmDupla(de: string, para: string, chave: string, agora = Date.now()): Partida | null {
  const at = donoDoJogo(chave)?.atributo;
  if (!at) return null;
  const extra = Math.max(0, segundosPorRodada(atributoDe(para, at)) - segundosPorRodada(atributoDe(de, at)));
  const p = iniciarPartida(de, chave, "lazer", agora, Math.random, extra);
  if (!p) return null;
  return PARTIDAS.gravar(de, { ...p, perdoes: Math.max(p.perdoes, margemDeErro(atributoDe(para, at))) });
}

// ---------------- Telas ----------------

type Recado = { tipo: TipoAviso; frase: string };
const res = (r: Entrada): Recado => (r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro });

async function abrirJogo(u: string, chave: string, cor: number, recado: Recado): Promise<Payload> {
  const p = iniciarPartida(u, chave, "lazer");
  if (!p) return cartao(cor, [aviso("erro", "O jogo deste lugar não abriu.")], { efemera: true });
  return telaDoMinigame(p, cor, recado);
}

/** Os dados do 🎟️ ingresso (src/ui/lazer-imagem.ts): o lugar, o que a entrada deu (os números das tabelas) e quem entrou. */
export function dadosDoIngresso(u: string, chave: string, r: Extract<Entrada, { ok: true }>, par?: string, agora = Date.now()): Ingresso {
  const l = LAZERES[chave]!;
  const [c, slug] = chave.split("_") as [string, string];
  const cidade = CIDADES.find((x) => x.chave === c);
  const lugar = cidade?.lugares.find((x) => x.slug === slug);
  const vezes = par ? 2 : 1;
  const hora = (ms: number) => new Date(ms).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  const efeitos: EfeitoNoIngresso[] = [];
  if (l.tipo === "relaxar") {
    // Sozinho, o ingresso mostra o que a pessoa recebeu (Percepção Espiritual: +30%); em dupla, o da tabela.
    const f = vezes * (!par && temEspecial(u, "relaxar_30", agora) ? 1 + RELAXAR_A_MAIS / 100 : 1);
    efeitos.push({ emoji: "⚡", valor: `+${Math.round((l.energia ?? 0) * f)}`, rotulo: "de energia" });
    if (l.higiene) efeitos.push({ emoji: "🧼", valor: `+${Math.round(l.higiene * f)}`, rotulo: "de higiene" });
  } else if (l.tipo === "noite") {
    efeitos.push({ emoji: "🌟", valor: `+${(l.xp ?? 0) * vezes}%`, rotulo: "de XP de RP" });
    efeitos.push({ emoji: "⏱️", valor: `${l.horas} h`, rotulo: `até as ${hora(agora + (l.horas ?? 0) * 60 * 60 * 1000)}` });
  } else {
    efeitos.push({ emoji: "🎮", valor: `${RODADAS} rodadas`, rotulo: "o jogo abre agora" });
    efeitos.push({ emoji: "🌟", valor: `até ${XP_DA_DIVERSAO.excelente * vezes} XP`, rotulo: `Bom ${XP_DA_DIVERSAO.bom * vezes} ・ Raspando ${XP_DA_DIVERSAO.raspando * vezes}` });
  }
  // Em dupla é um encontro: a afinidade sobe quando os dois trocam RP aqui (relacionamentos.ts), não na compra.
  if (par) efeitos.push({ emoji: "💞", valor: "Encontro", rotulo: "troquem RP aqui" });
  const dia = hojeEmBrasilia(new Date(agora));
  // Número do ingresso: fixo por pessoa, lugar e dia (só enfeite; o controle é a coleção de usos).
  let h = 7;
  for (const ch of `${u}:${chave}:${dia.chave}`) h = (h * 31 + ch.codePointAt(0)!) % 1_000_000;
  const pessoa = (x: string) => ({ nome: nomeDe(x), foto: caminhoDaImagem(FICHAS.pegar(x)?.aparencia) });
  return {
    lugar: lugar?.titulo ?? chave, jp: lugar?.jp ?? "", emoji: lugar?.emoji ?? TIPOS_DE_LAZER[l.tipo].emoji, cidade: cidade?.nome ?? c,
    tipo: TIPOS_DE_LAZER[l.tipo], efeitos, pessoas: par ? [pessoa(u), pessoa(par)] : [pessoa(u)],
    data: `${String(dia.dia).padStart(2, "0")}/${String(dia.mes).padStart(2, "0")}/${dia.ano}`, preco: ienes(l.preco * vezes),
    pago: r.pago === "conta" ? "da conta" : "da carteira", numero: String(h).padStart(6, "0"),
    ...(par ? { nota: "em dobro para os dois ・ troquem RP aqui para o encontro" } : {}),
  };
}

/** O 🎟️ ingresso (imagem) num container; null se o desenho falhar (aí sai o aviso de texto, como antes). */
async function telaDoIngresso(u: string, chave: string, r: Extract<Entrada, { ok: true }>, cor: number, par?: string, publico = false): Promise<Payload | null> {
  try {
    const d = dadosDoIngresso(u, chave, r, par);
    const png = await desenharIngresso(cor, d);
    const alt = `Ingresso: ${d.lugar} (${d.cidade}), ${d.tipo.nome}. ${d.efeitos.map((e) => `${e.valor} ${e.rotulo}`).join(", ")}. ${d.pessoas.map((p) => p.nome).join(" e ")}, ${d.data}, ${d.preco}.`;
    return cartao(cor, [
      publico && par ? texto(`💞 **${nomeDe(par)}** aceitou entrar em dupla com **${nomeDe(u)}**.`) : null,
      imagem("attachment://ingresso.webp", alt.slice(0, 1000)),
      r.encontro ? texto(`-# ${r.encontro}`) : null,
      ...linhaDoOpcional(chave, par),
    ], { anexos: [new AttachmentBuilder(png, { name: "ingresso.webp" })], efemera: !publico });
  } catch (e) {
    console.error("Ingresso do lazer:", e);
    return null;
  }
}

/** O convite para o opcional da noite (bar e clube), embaixo do ingresso. */
function linhaDoOpcional(chave: string, par?: string) {
  const b = BOTAO_DO_OPCIONAL[chave];
  if (!b) return [];
  return [
    texto(`-# ${b.emoji} Opcional: jogue uma vez hoje e some até +${BONUS_DO_OPCIONAL.excelente}% ao XP de RP${par ? " (cada um joga o seu)" : ""}. Não jogar não tira nada.`),
    linha(botao({ id: `lazer:op:${chave}`, rotulo: `${b.rotulo} (opcional)`, emoji: b.emoji })),
  ];
}

/** Trata `lazer:*`. Devolve true se era nosso. */
export async function tratarLazer(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("lazer:")) return false;
  if (!(i.isButton() || i.isUserSelectMenu())) return true;
  const [, acao = "", chave = ""] = id.split(":");
  const u = i.user.id;
  const l = LAZERES[chave];
  if (!l) return true;
  // Do cartão fixado e do /mapa: resposta nova só para quem clicou (o mapa não some); de uma tela só sua, no lugar.
  if (acao === "dupla" && i.isButton()) {
    const responder = (p: Payload) => (abreNovaMensagem(i) ? i.reply(p) : i.update(edicao(p)));
    return void (await responder(cartao("aviso", [
      texto(`**Entrada em dupla** ・ ${ienes(l.preco * 2)} (as duas)\n-# Escolha quem vai com você: a pessoa precisa estar nesta cidade e ACEITAR o convite. O efeito dobra para os dois; trocando RP aqui depois, conta como encontro.`),
      new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(new UserSelectMenuBuilder().setCustomId(`lazer:com:${chave}`).setPlaceholder("Quem vai com você?")),
    ], { efemera: true }))), true;
  }
  // Convite em dupla: sai no canal, marcando a pessoa, com Aceitar/Recusar só para ela.
  if (acao === "com" && i.isUserSelectMenu()) {
    const para = i.values[0] ?? "";
    const r = convidarDupla(u, para, chave);
    if (r.ok && i.channel?.isSendable()) {
      await i.channel.send({
        ...cartao("aviso", [
          texto(`💞 <@${para}>, **${nomeDe(u)}** te convidou para entrar em dupla aqui!\n-# ${textoDoEfeito(l)}, em dobro para os dois. Quem convidou paga as duas entradas. Depois, troquem RP aqui para contar como encontro. Vale 10 min.`),
          linha(
            botao({ id: `lazer:sim:${chave}:${u}`, rotulo: "Aceitar", emoji: "✅", estilo: ButtonStyle.Success }),
            botao({ id: `lazer:nao:${chave}:${u}`, rotulo: "Recusar", emoji: "✖️" }),
          ),
        ]),
        allowedMentions: { users: [para] },
      });
    }
    return void (await i.update(edicao(cartao("aviso", [aviso(r.ok ? "sucesso" : "erro", r.ok ? r.frase : r.erro)], { efemera: true })))), true;
  }
  if ((acao === "sim" || acao === "nao") && i.isButton()) {
    const de = id.split(":")[3] ?? "";
    const c = CONVITES.pegar(`${de}:${chave}`);
    if (!c || c.para !== u) return void (await i.reply(cartao("aviso", [aviso("erro", "Esse convite não é para você (ou já acabou).")], { efemera: true }))), true;
    const venceu = c.ate <= Date.now();
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const r = responderDupla(de, u, chave, acao === "sim", i.channelId);
    if (venceu) CONVITES.apagar(`${de}:${chave}`);
    const cor = await corDoUsuario(i.guild, de);
    // Aceito: o convite (público) vira o 🎟️ ingresso dos dois; na diversão, o jogo da dupla abre logo abaixo, no canal.
    if (r.ok && acao === "sim") {
      const ingresso = await telaDoIngresso(de, chave, r, cor, u, true);
      await i.message.edit(edicao(ingresso ?? cartao("aviso", [texto(fimDoConvite(r, false, true, nomeDe(u), nomeDe(de))!), texto(`-# ${r.frase}`)]))).catch(() => {});
      if (r.jogo) {
        const p = comecarJogoEmDupla(de, u, chave);
        const enviada = p && i.channel?.isSendable() ? await i.channel.send(await telaDaDupla(p, de, u, cor)).catch(() => null) : null;
        const frase = enviada
          ? `Vocês entraram! O jogo está no canal, para os dois: **${nomeDe(de)}** joga as rodadas 1 e 3, você a 2.`
          : "Vocês entraram, mas o jogo não abriu aqui. Chame a equipe: ela libera a entrada de hoje.";
        await i.editReply(edicao(cartao(cor, [aviso(enviada ? "sucesso" : "erro", frase)], { efemera: true })));
      } else await i.editReply(edicao(cartao(cor, [aviso("sucesso", r.frase)], { efemera: true })));
      return true;
    }
    // Recusado, vencido ou falhou: o convite público fica sem botões, com o resultado (fimDoConvite).
    const fim = fimDoConvite(r, venceu, acao === "sim", nomeDe(u), nomeDe(de));
    if (fim) await i.message.edit(cartao("aviso", [texto(fim)])).catch(() => {});
    await i.editReply(edicao(cartao(cor, [aviso(r.ok ? "sucesso" : "erro", r.ok ? r.frase : r.erro)], { efemera: true })));
    return true;
  }
  // O opcional da noite: de mensagem pública (ingresso da dupla, cartão fixado) e do /mapa numa efêmera nova; do ingresso só seu,
  // no lugar.
  if (acao === "op" && i.isButton()) {
    if (abreNovaMensagem(i)) await i.deferReply({ flags: MessageFlags.Ephemeral });
    else await i.deferUpdate();
    const cor = await corDoUsuario(i.guild, u);
    const p = comecarOpcional(u, chave);
    if ("erro" in p) return void (await i.editReply(edicao(cartao(cor, [aviso("erro", p.erro)], { efemera: true })))), true;
    return void (await i.editReply(edicao(await telaDoMinigame(p, cor)))), true;
  }
  const publico = i.isButton() && abreNovaMensagem(i); // o /mapa também: a tela dele não some
  if (publico) await i.deferReply({ flags: MessageFlags.Ephemeral });
  else await i.deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const r = entrar(u, chave);
  // Entrou: o 🎟️ ingresso em imagem. Na diversão ele fica nesta mensagem e o jogo abre logo abaixo (outra efêmera).
  const ingresso = r.ok ? await telaDoIngresso(u, chave, r, cor) : null;
  if (r.ok && r.jogo && ingresso) {
    await i.editReply(edicao(ingresso));
    await i.followUp(await abrirJogo(u, chave, cor, res(r)));
    return true;
  }
  const tela = r.ok && r.jogo ? await abrirJogo(u, chave, cor, res(r)) : ingresso ?? cartao(cor, [aviso(r.ok ? "sucesso" : "erro", r.ok ? r.frase : r.erro)], { efemera: true });
  await i.editReply(edicao(tela));
  return true;
}

/** Os botões do cartão fixado de um lugar de lazer. */
export const botoesDoLazer = (chave: string) => linha(
  botao({ id: `lazer:ir:${chave}`, rotulo: `Entrar (${ienes(LAZERES[chave]!.preco)})`, emoji: "🎟️", estilo: ButtonStyle.Primary }),
  botao({ id: `lazer:dupla:${chave}`, rotulo: "Em dupla", emoji: "💞" }),
  ...(BOTAO_DO_OPCIONAL[chave] ? [botao({ id: `lazer:op:${chave}`, rotulo: BOTAO_DO_OPCIONAL[chave]!.rotulo, emoji: BOTAO_DO_OPCIONAL[chave]!.emoji })] : []),
);

// ---------------- 👫 Diversão em dupla (mensagem pública, os dois jogam) ----------------

/** A tela do jogo da dupla (mensagem do canal): a tela padrão do minigame, com de quem é a vez e os ids lazj:mg:<quem convidou>:… */
export async function telaDaDupla(p: Partida, de: string, para: string, cor: number, recado?: { tipo: TipoAviso; frase: string }): Promise<Payload> {
  const vez = vezDe(p.rodada, de, para);
  const t = await telaDoMinigame(p, cor, recado, `👫 ${nomeDe(de)} e ${nomeDe(para)} ・ rodada ${p.rodada + 1}/${RODADAS} ・ vez de **${nomeDe(vez)}**`);
  const d = idsDaDupla(t, "lazj", de);
  return { ...d, flags: d.flags & ~MessageFlags.Ephemeral };
}

/** O fim do jogo da dupla (público): o placar e o XP dos dois. */
function telaDoFimDaDupla(cor: number, a: Extract<Andamento, { estado: "fim" }>, de: string, para: string, premio: string): Payload {
  const res = RESULTADOS[a.nivel];
  return cartao(cor, [
    texto(`## 👫 ${nomeDe(de)} e ${nomeDe(para)}`),
    aviso(a.nivel === "mal" ? "aviso" : "sucesso", `${res.emoji} **${res.nome}** (${a.acertos}/${RODADAS}): ${premio}`),
  ]);
}

/** Trata lazj:mg:<quem convidou>:<tipo>:<valor>. Devolve true se era nosso. */
export async function tratarDiversaoEmDupla(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("lazj:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu())) return true;
  const [semLance, lance] = tirarLance(id);
  const [, , de = "", tipo = "", arg = ""] = semLance.split(":");
  const u = i.user.id;
  const soParaVoce = (frase: string, t: "info" | "bloqueio" = "info") => i.reply(cartao("aviso", [aviso(t, frase)], { efemera: true }));
  const para = duplaDaDiversao(de);
  const p = PARTIDAS.pegar(de);
  if (!para || !p || p.modo !== "lazer") return void (await soParaVoce("Esse jogo já acabou.")), true;
  if (u !== de && u !== para) return void (await soParaVoce(`Esse jogo é de **${nomeDe(de)}** e **${nomeDe(para)}**. Só olhando! (˶ᵔ ᵕ ᵔ˶)`)), true;
  const vez = vezDe(p.rodada, de, para);
  if (u !== vez) return void (await soParaVoce(`É a vez de **${nomeDe(vez)}** (rodada ${p.rodada + 1}). Torça daí! ♡`, "bloqueio")), true;
  await i.deferUpdate();
  const cor = await corDoUsuario(i.guild, de);
  // Menu de várias escolhas (mg:m:<chave>): guarda e redesenha; o mg:ok responde com tudo que foi escolhido.
  if (tipo === "m" && i.isStringSelectMenu()) {
    const nova = guardarEscolha(de, arg, i.values[0] ?? "");
    if (nova) await i.editReply(edicao(await telaDaDupla(nova, de, para, cor)));
    return true;
  }
  let r: Resposta | null = null;
  if (tipo === "b") r = { tipo: "botao", valor: arg, lance };
  else if (tipo === "s" && i.isStringSelectMenu()) r = { tipo: "menu", valores: { s: i.values }, lance };
  else if (tipo === "ok") r = { tipo: "menu", valores: Object.fromEntries(Object.entries(p.escolhas).map(([k, v]) => [k, [v]])), lance };
  if (!r) return true;
  await seguirEmDupla(i, responder(de, r), de, para, cor);
  return true;
}

async function seguirEmDupla(i: MessageComponentInteraction, a: Andamento, de: string, para: string, cor: number): Promise<void> {
  if (a.estado === "sem-partida") return void (await i.followUp(cartao("aviso", [aviso("info", "Esse jogo já acabou.")], { efemera: true })));
  if (a.estado === "continua") {
    const tipo = a.acertou ? "sucesso" : a.recado?.includes("outra chance") ? "aviso" : "erro";
    return void (await i.editReply(edicao(await telaDaDupla(a.partida, de, para, cor, a.recado ? { tipo, frase: a.recado } : undefined))));
  }
  const premio = premioDaDiversao(de, a.nivel);
  const placar = await telaDoPlacar(cor, a, premio, [nomeDe(de), nomeDe(para)], false);
  await i.editReply(edicao(placar ?? telaDoFimDaDupla(cor, a, de, para, premio.frase)));
}
