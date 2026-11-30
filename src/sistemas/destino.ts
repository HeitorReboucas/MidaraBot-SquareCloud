// 🌠 O DESTINO de cada personagem (dados em src/data/destinos.ts; plano de 28/11/2026, decisões do dono em 30/11/2026).
//
// Duas coleções:
//   - "destinos" (do PERSONAGEM, sai no reset): o Destino ativo e o estado dele (potencial dado, joia da Coroa, recargas,
//     sequência, capricho, profecias).
//   - "destino-conta" (da CONTA, em PROTEGIDAS: foi pago com Onyra): os contadores do pity, Fragmentos, rolls grátis e
//     Estelares guardados, o Arquivo (todo Destino já tirado), o que já foi pago uma vez (níveis, marcos, semanas) e o
//     resultado PENDENTE (a pessoa escolhe: ficar com o novo ou manter o atual; o que sobra vira Fragmentos).
//
// Regras do documento: um Destino ativo, troca só por roll (ou Recordar), nada acumula entre Destinos, o roll nunca repete o
// ativo, o nascimento não usa o pity e nunca dá Mítico. Nenhum Destino dá Onyra; dinheiro extra sai da reserva.

import { colecao, transacao } from "../data/banco.ts";
import {
  CONTADORES_ZERADOS, DESTINOS, FRAGMENTOS_POR_ROLL, PRAZO_DO_PENDENTE_MS, PRECO_DO_PACOTE, PRECO_DO_ROLL, PRECO_DO_SLOT, RARIDADES, ROLLS_NO_PACOTE,
  TROCA_DO_SLOT_MS,
  destinoPorChave, efeitoDoDestino, podeSerJoia, rolarDestino,
  type Contadores, type Destino, type EspecialDeDestino, type RaridadeDeDestino, type TabelaDoRoll,
} from "../data/destinos.ts";
import { ATRIBUTOS, somarEfeitos, type Atributos, type ChaveAtributo, type Efeito, type Sorte } from "../data/racas.ts";
import { sorteador } from "../ui/banner.ts";
import { FICHAS } from "./ficha/dados.ts";
import { PREMIUM } from "./onyra.ts";
import { devolverDestinoAoCofre, permanentesDe, tirarDoCofre } from "./permanentes.ts";
import { PROGRESSO, nivelDe, progressoDe } from "./progresso.ts";

// ---------------- Coleções ----------------

export interface DestinoDoPersonagem {
  /** O Destino ativo (chave de DESTINOS). */
  chave: string;
  /** Desde quando (ms). */
  desde: number;
  /** Potencial que ESTE Destino pôs na ficha (sai quando ele sai). */
  potencialDado?: Partial<Atributos>;
  /** Falta a pessoa escolher: os 2 atributos do Herdeiro, o do Legado ou a joia da Coroa. */
  falta?: "dois" | "legado" | "joia";
  /** Coroa do Destino: o Destino Incomum/Raro carregado e quando foi trocado. */
  joia?: string;
  joiaEm?: number;
  /** Ativáveis: quando podem de novo (ms). */
  recarga?: number;
  /** Momento de protagonista ligado até (ms). */
  momentoAte?: number;
  /** Fio do destino: o próximo minigame começa com +1 perdão. */
  fio?: boolean;
  /** Asas do céu: a próxima viagem chega na hora. */
  asas?: boolean;
  /** Persistência Extraordinária: dias seguidos e o último dia que contou ("2026-11-30"). */
  sequencia?: { dias: number; ultimo: string };
  /** Prodígio Inigualável: atributos que já ganharam +1 de potencial ao chegar nele. */
  prodigio?: ChaveAtributo[];
  /** Protagonista: o último nível múltiplo de 10 que já virou notícia. */
  noticiaNivel?: number;
  /** O Escolhido da Profecia: a semana e as profecias já resgatadas. */
  profecias?: { semana: string; resgatadas: string[] };
  /** Semanas com as 3 profecias resgatadas (a cada 4, uma Escolha de Dote). */
  semanasProfeticas?: string[];
  /** 🗄️ O Destino guardado no slot (sem efeito; só com o slot comprado) e quando foi a última troca com o ativo. */
  guardado?: string;
  slotEm?: number;
  /** 💎 Destinos deste personagem que vieram de roll PAGO (Onyra): na troca/reset vão para o cofre (permanentes.ts). */
  pagos?: string[];
}
export const DESTINOS_DOS_PERSONAGENS = colecao<DestinoDoPersonagem>("destinos");

export interface PendenteDoDestino {
  /** As chaves sorteadas (1 ou 10; pode repetir no pacote). */
  opcoes: string[];
  em: number;
  /** De qual ficha era (aprovadaEm): se o personagem mudou, vira tudo Fragmento. */
  ficha: string;
  /** Roll pago com Onyra (o que ficar é permanente). */
  pago?: true;
}
export interface ContaDoDestino {
  contadores: Contadores;
  fragmentos: number;
  /** Rolls grátis guardados (tabela normal). */
  gratis: number;
  /** Rolls Estelares guardados (Épico garantido). */
  estelares: number;
  /** Todo Destino já tirado (o Arquivo). */
  arquivo: string[];
  /** O que já deu roll grátis uma vez (por conta, para sempre): "nivel:10", "marco:m_ceo", "semanas:4". */
  pagos: string[];
  /** Total de rolls feitos (pagos e grátis). */
  rolls: number;
  pendente?: PendenteDoDestino;
  /** 🗄️ Comprou o Slot de Destino (uma vez, da conta). */
  slot?: boolean;
}
export const CONTAS_DO_DESTINO = colecao<ContaDoDestino>("destino-conta");
const CONTA_NOVA: ContaDoDestino = { contadores: { ...CONTADORES_ZERADOS }, fragmentos: 0, gratis: 0, estelares: 0, arquivo: [], pagos: [], rolls: 0 };
export const contaDoDestino = (u: string): ContaDoDestino => ({ ...CONTA_NOVA, ...(CONTAS_DO_DESTINO.pegar(u) ?? {}) });

export const estadoDoDestino = (u: string) => DESTINOS_DOS_PERSONAGENS.pegar(u);
export const destinoDe = (u: string) => destinoPorChave(DESTINOS_DOS_PERSONAGENS.pegar(u)?.chave);
const nivelDo = (u: string) => nivelDe(progressoDe(u).xp).nivel;

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });

// ---------------- O efeito (lido pelo tracos.ts) ----------------

/** O Capricho do dia d'O Improvável (semente pessoa + dia: não dá para re-sortear). */
export const CAPRICHOS: readonly { emoji: string; texto: string; efeito: Efeito }[] = [
  { emoji: "🌟", texto: "+20% de XP de RP", efeito: { xp: 20 } },
  { emoji: "💴", texto: "+15% de salário", efeito: { salario: 15 } },
  { emoji: "⏱️", texto: "+5 s em todo minigame", efeito: { segundosEm: { todos: 5 } } },
  { emoji: "🛍️", texto: "−12% nas lojas", efeito: { preco: -12 } },
  { emoji: "💞", texto: "+40% de afinidade", efeito: { afinidade: 40 } },
  { emoji: "🚄", texto: "Viagens 50% mais rápidas", efeito: { viagem: 50 } },
];
const diaDe = (agora: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(agora));
export const caprichoDoDia = (u: string, agora = Date.now()) => {
  const s = sorteador(`capricho:${u}:${diaDe(agora)}`);
  return CAPRICHOS[Math.floor(s() * CAPRICHOS.length)]!;
};

/** Dias da Persistência que VALEM hoje (um dia parado corta pela metade, a cada dia parado). */
export function diasDaSequencia(s: DestinoDoPersonagem["sequencia"], agora = Date.now()): number {
  if (!s) return 0;
  const parado = Math.round((Date.parse(diaDe(agora)) - Date.parse(s.ultimo)) / 86_400_000) - 1;
  let dias = s.dias;
  for (let i = 0; i < parado && dias > 0; i++) dias = Math.floor(dias / 2);
  return dias;
}
export const MAXIMO_DA_SEQUENCIA = 12;

/** Os números de um Destino para essa pessoa agora: o efeito dele, o da joia e os de estado (capricho, sequência). */
function efeitoDoEstado(u: string, d: Destino, e: DestinoDoPersonagem, agora: number): Efeito {
  const nivel = nivelDo(u);
  const partes: Efeito[] = [efeitoDoDestino(d, { nivel })];
  const lista = [d.chave, ...(d.especiais?.includes("joia_da_coroa") && e.joia ? [e.joia] : [])];
  if (e.joia && d.especiais?.includes("joia_da_coroa")) {
    const j = destinoPorChave(e.joia);
    if (j) partes.push(efeitoDoDestino(j, { nivel }));
  }
  for (const chave of lista) {
    const x = destinoPorChave(chave);
    if (x?.especiais?.includes("capricho_do_dia")) partes.push(caprichoDoDia(u, agora).efeito);
    if (x?.especiais?.includes("sequencia")) {
      const dias = diasDaSequencia(e.sequencia, agora);
      if (dias) partes.push({ xp: dias, salario: dias });
    }
  }
  return somarEfeitos(...partes);
}

/** Os números do Destino ativo de alguém (sem Destino: nada). Sem o teto: quem limita é o tracos.ts. */
export function efeitoDoDestinoDe(u: string, agora = Date.now()): Efeito {
  const e = DESTINOS_DOS_PERSONAGENS.pegar(u);
  const d = destinoPorChave(e?.chave);
  return d && e ? efeitoDoEstado(u, d, e, agora) : {};
}

/** As mecânicas especiais do Destino ativo (com as da joia, menos as de potencial, que a joia não traz). */
export function especiaisDoDestino(u: string): Set<EspecialDeDestino> {
  const e = DESTINOS_DOS_PERSONAGENS.pegar(u);
  const d = destinoPorChave(e?.chave);
  const s = new Set<EspecialDeDestino>(d?.especiais ?? []);
  if (d?.especiais?.includes("joia_da_coroa") && e?.joia) {
    for (const x of destinoPorChave(e.joia)?.especiais ?? []) if (!POTENCIAL.has(x)) s.add(x);
  }
  return s;
}
const POTENCIAL = new Set<EspecialDeDestino>(["potencial_dois", "potencial_maior", "potencial_legado", "potencial_ao_chegar"]);

// ---------------- Potencial (o que o Destino põe e tira da ficha) ----------------

/**
 * Soma `delta` ao potencial da ficha. Se um atributo ficar acima do potencial novo, ele desce e os pontos que foram
 * distribuídos nele voltam livres (como no roll de potencial do Premium). Quem chama está numa transação.
 */
export function mudarPotencial(u: string, delta: Partial<Atributos>): void {
  const f = FICHAS.pegar(u);
  if (!f || !Object.values(delta).some((v) => v)) return;
  const potencial = { ...f.potencial };
  const atributos = { ...f.atributos };
  const prog = progressoDe(u);
  const dist = { ...(prog.distribuidos ?? {}) };
  let volta = 0;
  for (const a of ATRIBUTOS) {
    const k = a.chave;
    potencial[k] = Math.max(1, potencial[k] + (delta[k] ?? 0));
    const sobra = atributos[k] - potencial[k];
    if (sobra <= 0) continue;
    atributos[k] = potencial[k];
    const dk = Math.min(sobra, dist[k] ?? 0);
    dist[k] = (dist[k] ?? 0) - dk;
    volta += dk;
  }
  FICHAS.gravar(u, { ...f, potencial, atributos });
  if (volta) PROGRESSO.gravar(u, { ...prog, pontosGastos: Math.max(0, prog.pontosGastos - volta), distribuidos: dist });
}
const negativo = (p?: Partial<Atributos>) => Object.fromEntries(Object.entries(p ?? {}).map(([k, v]) => [k, -(v ?? 0)])) as Partial<Atributos>;
const somarAtributos = (a: Partial<Atributos> = {}, b: Partial<Atributos> = {}) =>
  Object.fromEntries(ATRIBUTOS.map((x) => [x.chave, (a[x.chave] ?? 0) + (b[x.chave] ?? 0)]).filter(([, v]) => v)) as Partial<Atributos>;

/**
 * Troca o Destino ativo: tira o potencial do antigo, zera o estado e põe o do novo. O slot (guardado e a última troca) sempre
 * fica; `manter` leva mais campos (a troca com o slot leva recarga, profecias e joia, para trocar e voltar não renovar nada).
 * Quem chama está numa transação.
 */
function trocarAtivo(u: string, chave: string, agora: number, manter: Partial<DestinoDoPersonagem> = {}): DestinoDoPersonagem {
  const antes = DESTINOS_DOS_PERSONAGENS.pegar(u);
  if (antes?.potencialDado) mudarPotencial(u, negativo(antes.potencialDado));
  const d = destinoPorChave(chave)!;
  const novo: DestinoDoPersonagem = {
    chave, desde: agora,
    ...(antes?.guardado && antes.guardado !== chave ? { guardado: antes.guardado } : {}),
    ...(antes?.slotEm ? { slotEm: antes.slotEm } : {}),
    ...(antes?.pagos?.length ? { pagos: antes.pagos } : {}),
    ...manter,
  };
  const f = FICHAS.pegar(u);
  if (f && d.especiais?.includes("potencial_maior")) {
    const maior = [...ATRIBUTOS].sort((a, b) => f.potencial[b.chave] - f.potencial[a.chave])[0]!.chave;
    novo.potencialDado = { [maior]: 1 };
    mudarPotencial(u, novo.potencialDado);
  }
  if (d.especiais?.includes("potencial_dois")) novo.falta = "dois";
  if (d.especiais?.includes("potencial_legado")) novo.falta = "legado";
  if (d.especiais?.includes("joia_da_coroa") && !novo.joia) novo.falta = "joia";
  // A notícia do Protagonista conta dos níveis de agora para frente.
  if (d.especiais?.includes("noticia_nivel")) novo.noticiaNivel = Math.floor(nivelDo(u) / 10) * 10;
  return DESTINOS_DOS_PERSONAGENS.gravar(u, novo);
}

/** Herdeiro (2 atributos, +1 cada) ou Legado (1 atributo +2, os outros +1). */
export function escolherPotencialDoDestino(u: string, atributos: readonly string[]): Resultado<{ dado: Partial<Atributos> }> {
  return transacao(() => {
    const e = DESTINOS_DOS_PERSONAGENS.pegar(u);
    if (!e || (e.falta !== "dois" && e.falta !== "legado")) return erro("Não há atributo para escolher agora.");
    const validos = atributos.filter((a): a is ChaveAtributo => ATRIBUTOS.some((x) => x.chave === a));
    const precisa = e.falta === "dois" ? 2 : 1;
    if (new Set(validos).size !== precisa) return erro(e.falta === "dois" ? "Escolha 2 atributos diferentes." : "Escolha 1 atributo.");
    const dado: Partial<Atributos> = e.falta === "dois"
      ? Object.fromEntries(validos.map((a) => [a, 1]))
      : Object.fromEntries(ATRIBUTOS.map((a) => [a.chave, a.chave === validos[0] ? 2 : 1]));
    mudarPotencial(u, dado);
    const { falta: _, ...resto } = e;
    DESTINOS_DOS_PERSONAGENS.gravar(u, { ...resto, potencialDado: somarAtributos(e.potencialDado, dado) });
    return { ok: true as const, dado };
  });
}

export const SEMANA_MS = 7 * 24 * 60 * 60 * 1000;
/** Coroa do Destino: escolhe (ou troca, 1 vez por semana) a joia. */
export function escolherJoia(u: string, chave: string, agora = Date.now()): Resultado<{ joia: Destino }> {
  return transacao(() => {
    const e = DESTINOS_DOS_PERSONAGENS.pegar(u);
    const d = destinoPorChave(e?.chave);
    if (!e || !d?.especiais?.includes("joia_da_coroa")) return erro("Só a Coroa do Destino carrega uma joia.");
    const j = destinoPorChave(chave);
    if (!j || !podeSerJoia(j)) return erro("A joia é um Destino Incomum ou Raro.");
    if (e.joia && e.joiaEm && agora - e.joiaEm < SEMANA_MS) return erro(`A joia troca 1 vez por semana: de novo <t:${Math.floor((e.joiaEm + SEMANA_MS) / 1000)}:R>.`);
    const { falta: _, ...resto } = e;
    DESTINOS_DOS_PERSONAGENS.gravar(u, { ...resto, joia: j.chave, joiaEm: agora, sequencia: undefined });
    return { ok: true as const, joia: j };
  });
}

// ---------------- Nascimento ----------------

/** O roll da ficha (sem gravar nada: a ficha guarda em ROLAGENS para nunca se refazer). */
export const rolarNascimento = (sorte: Sorte = Math.random) => rolarDestino(CONTADORES_ZERADOS, "nascimento", sorte).destino;

/** Põe o Destino de um personagem que ainda não tem (ficha aprovada ou migração). Também entra no Arquivo. */
export function definirDestino(u: string, chave: string, agora = Date.now()): DestinoDoPersonagem {
  return transacao(() => {
    const e = trocarAtivo(u, chave, agora);
    const c = contaDoDestino(u);
    if (!c.arquivo.includes(chave)) CONTAS_DO_DESTINO.gravar(u, { ...c, arquivo: [...c.arquivo, chave] });
    return e;
  });
}

/** Quem já tinha ficha antes dos Destinos: o roll de nascimento, pela tela, uma vez. */
export function revelarNascimento(u: string, sorte: Sorte = Math.random, agora = Date.now()): Resultado<{ destino: Destino }> {
  if (!FICHAS.pegar(u)) return erro("Você precisa de ficha aprovada.");
  if (DESTINOS_DOS_PERSONAGENS.pegar(u)) return erro("Seu Destino já foi revelado.");
  const d = rolarNascimento(sorte);
  definirDestino(u, d.chave, agora);
  return { ok: true, destino: d };
}

// ---------------- Rolls ----------------

export type Pagamento = "onyra" | "pacote" | "gratis" | "estelar";

/** Pendente velho (24 h sem escolha) ou de outro personagem: vira Fragmentos e some. Quem chama está numa transação. */
function expirar(u: string, c: ContaDoDestino, agora: number): ContaDoDestino {
  const f = FICHAS.pegar(u);
  if (!c.pendente) return c;
  if (agora - c.pendente.em < PRAZO_DO_PENDENTE_MS && f?.aprovadaEm === c.pendente.ficha) return c;
  const frag = c.pendente.opcoes.reduce((s, k) => s + (RARIDADES[destinoPorChave(k)?.raridade ?? "incomum"].fragmentos), 0);
  const { pendente: _, ...resto } = c;
  return CONTAS_DO_DESTINO.gravar(u, { ...resto, fragmentos: c.fragmentos + frag });
}
export const contaAgora = (u: string, agora = Date.now()) => transacao(() => expirar(u, contaDoDestino(u), agora));

/** Paga e rola; o resultado fica pendente até a pessoa escolher. */
export function rolarDestinos(u: string, pag: Pagamento, sorte: Sorte = Math.random, agora = Date.now()): Resultado<{ opcoes: Destino[] }> {
  return transacao(() => {
    const f = FICHAS.pegar(u);
    const ativo = DESTINOS_DOS_PERSONAGENS.pegar(u);
    if (!f) return erro("Você precisa de ficha aprovada.");
    if (!ativo) return erro("Revele primeiro o seu Destino de nascimento.");
    const c = expirar(u, contaDoDestino(u), agora);
    if (c.pendente) return erro("Escolha antes o resultado do roll anterior.");
    const conta = { ...c };
    if (pag === "onyra" || pag === "pacote") {
      const preco = pag === "pacote" ? PRECO_DO_PACOTE : PRECO_DO_ROLL;
      const p = PREMIUM.pegar(u) ?? { gemas: 0 };
      if (p.gemas < preco) return erro(`Falta Onyra: custa 💎 ${preco.toLocaleString("pt-BR")} e você tem 💎 ${p.gemas.toLocaleString("pt-BR")}.`);
      PREMIUM.gravar(u, { ...p, gemas: p.gemas - preco, gastas: (p.gastas ?? 0) + preco });
    } else if (pag === "gratis") {
      if (conta.gratis < 1) return erro("Você não tem roll grátis guardado.");
      conta.gratis--;
    } else {
      if (conta.estelares < 1) return erro("Você não tem Roll Estelar guardado.");
      conta.estelares--;
    }
    const tabela: TabelaDoRoll = pag === "estelar" ? "estelar" : "normal";
    const quantos = pag === "pacote" ? ROLLS_NO_PACOTE : 1;
    let contadores = conta.contadores;
    const opcoes: Destino[] = [];
    for (let n = 0; n < quantos; n++) {
      const r = rolarDestino(contadores, tabela, sorte, ativo.chave);
      contadores = r.contadores;
      opcoes.push(r.destino);
    }
    CONTAS_DO_DESTINO.gravar(u, {
      ...conta, contadores, rolls: conta.rolls + quantos,
      arquivo: [...new Set([...conta.arquivo, ...opcoes.map((d) => d.chave)])],
      pendente: { opcoes: opcoes.map((d) => d.chave), em: agora, ficha: f.aprovadaEm, ...(pag === "onyra" || pag === "pacote" ? { pago: true as const } : {}) },
    });
    return { ok: true as const, opcoes };
  });
}

/** A melhor raridade de uma lista (para a animação). */
export const melhorRaridade = (lista: readonly Destino[]): RaridadeDeDestino =>
  lista.reduce<RaridadeDeDestino>((m, d) => (ORDEM.indexOf(d.raridade) > ORDEM.indexOf(m) ? d.raridade : m), "incomum");
const ORDEM: readonly RaridadeDeDestino[] = ["incomum", "raro", "epico", "lendario", "mitico"];

/**
 * Decide o pendente: `escolha` = o índice da opção ("0".."9") ou "atual". O que não ficou vira Fragmentos (o antigo também,
 * quando é trocado). Pendente de outro personagem ou vencido já virou Fragmento no `expirar`.
 */
export function decidirDestino(u: string, escolha: string, agora = Date.now()): Resultado<{ ficou: Destino; trocou: boolean; fragmentos: number; guardou?: Destino }> {
  return transacao(() => {
    const c = expirar(u, contaDoDestino(u), agora);
    const ativo = DESTINOS_DOS_PERSONAGENS.pegar(u);
    if (!c.pendente) return erro("Não há roll esperando escolha (o prazo de 24 h pode ter passado: virou Fragmentos).");
    if (!ativo) return erro("Revele primeiro o seu Destino de nascimento.");
    const atual = destinoPorChave(ativo.chave)!;
    // "atual" | "<n>" (o novo fica ativo) | "g<n>" (guarda o novo no slot, o atual continua) | "s<n>" (o novo fica ativo e o atual vai para o slot)
    const modo = escolha === "atual" ? "manter" : escolha[0] === "g" ? "guardar" : escolha[0] === "s" ? "subir" : "trocar";
    const idx = modo === "manter" ? -1 : Number(modo === "trocar" ? escolha : escolha.slice(1));
    if (modo !== "manter" && !(Number.isInteger(idx) && idx >= 0 && idx < c.pendente.opcoes.length)) return erro("Essa opção não existe.");
    if ((modo === "guardar" || modo === "subir") && !c.slot) return erro(`Você não tem o 🗄️ Slot de Destino (💎 ${PRECO_DO_SLOT}, no 🌠 Destinos).`);
    const nova = idx >= 0 ? destinoPorChave(c.pendente.opcoes[idx]!)! : null;
    // Como fica: o ativo e o guardado depois da escolha.
    const ativoDepois = modo === "manter" || modo === "guardar" ? atual : nova!;
    let guardadoDepois = modo === "guardar" ? nova!.chave : modo === "subir" ? atual.chave : ativo.guardado;
    if (guardadoDepois === ativoDepois.chave) guardadoDepois = undefined;
    // Vira Fragmento: as opções que não ficaram, o atual se saiu de tudo e o guardado antigo se saiu do slot.
    const descartadas = c.pendente.opcoes.filter((_, n) => n !== idx).map((k) => destinoPorChave(k)!);
    if (ativoDepois.chave !== atual.chave && guardadoDepois !== atual.chave) descartadas.push(atual);
    const velho = destinoPorChave(ativo.guardado);
    if (velho && velho.chave !== guardadoDepois && velho.chave !== ativoDepois.chave) descartadas.push(velho);
    const frag = descartadas.reduce((s, d) => s + RARIDADES[d.raridade].fragmentos, 0);
    const { pendente: _, ...resto } = c;
    CONTAS_DO_DESTINO.gravar(u, { ...resto, fragmentos: c.fragmentos + frag });
    const guardou = modo === "guardar" ? nova! : modo === "subir" ? atual : undefined;
    // 💎 O Destino de roll pago que ficou (ativo ou no slot) é permanente.
    const pagos = (lista?: string[]) => (nova && c.pendente!.pago ? [...new Set([...(lista ?? []), nova.chave])] : lista);
    const comPagos = (e: DestinoDoPersonagem) => { const p = pagos(e.pagos); return p?.length ? { ...e, pagos: p } : e; };
    if (ativoDepois.chave === atual.chave) {
      const { guardado: _g, ...semSlot } = comPagos(ativo);
      DESTINOS_DOS_PERSONAGENS.gravar(u, { ...semSlot, ...(guardadoDepois ? { guardado: guardadoDepois } : {}) });
      return { ok: true as const, ficou: atual, trocou: false, fragmentos: frag, ...(guardou ? { guardou } : {}) };
    }
    const e = trocarAtivo(u, ativoDepois.chave, agora);
    const { guardado: _g, ...semSlot } = comPagos(e);
    DESTINOS_DOS_PERSONAGENS.gravar(u, { ...semSlot, ...(guardadoDepois ? { guardado: guardadoDepois } : {}) });
    return { ok: true as const, ficou: ativoDepois, trocou: true, fragmentos: frag, ...(guardou ? { guardou } : {}) };
  });
}

// ---------------- 🗄️ Slot de Destino ----------------

/** Compra o Slot de Destino (uma vez por conta, com Onyra). */
export function comprarSlot(u: string): Resultado {
  return transacao(() => {
    const c = contaDoDestino(u);
    if (c.slot) return erro("Você já tem o 🗄️ Slot de Destino.");
    const p = PREMIUM.pegar(u) ?? { gemas: 0 };
    if (p.gemas < PRECO_DO_SLOT) return erro(`Falta Onyra: o slot custa 💎 ${PRECO_DO_SLOT.toLocaleString("pt-BR")} e você tem 💎 ${p.gemas.toLocaleString("pt-BR")}.`);
    PREMIUM.gravar(u, { ...p, gemas: p.gemas - PRECO_DO_SLOT, gastas: (p.gastas ?? 0) + PRECO_DO_SLOT });
    CONTAS_DO_DESTINO.gravar(u, { ...c, slot: true });
    return { ok: true as const };
  });
}

/** Quando a troca com o slot fica livre de novo (0 = agora). */
export function trocaDoSlotEm(u: string, agora = Date.now()): number {
  const em = DESTINOS_DOS_PERSONAGENS.pegar(u)?.slotEm;
  return em && agora - em < TROCA_DO_SLOT_MS ? em + TROCA_DO_SLOT_MS : 0;
}

/**
 * Troca o ativo pelo guardado (1 vez por dia). O que estava ativo vai para o slot. A recarga do ativável, as profecias e a joia
 * da Coroa ficam como estavam (trocar e voltar não renova nada); o potencial do Destino que sai sai junto.
 */
export function trocarComOSlot(u: string, agora = Date.now()): Resultado<{ ativo: Destino; guardado: Destino }> {
  return transacao(() => {
    const e = DESTINOS_DOS_PERSONAGENS.pegar(u);
    const c = contaDoDestino(u);
    if (!c.slot) return erro(`Você não tem o 🗄️ Slot de Destino (💎 ${PRECO_DO_SLOT}).`);
    if (!e) return erro("Revele primeiro o seu Destino de nascimento.");
    const guardado = destinoPorChave(e.guardado);
    if (!guardado) return erro("O slot está vazio: guarde um Destino quando tirar um num roll.");
    const livre = trocaDoSlotEm(u, agora);
    if (livre) return erro(`A troca com o slot é 1 vez por dia: de novo <t:${Math.floor(livre / 1000)}:R>.`);
    const antigo = destinoPorChave(e.chave)!;
    const manter: Partial<DestinoDoPersonagem> = { guardado: antigo.chave, slotEm: agora };
    if (e.recarga) manter.recarga = e.recarga;
    if (e.profecias) manter.profecias = e.profecias;
    if (e.semanasProfeticas) manter.semanasProfeticas = e.semanasProfeticas;
    if (e.joia) { manter.joia = e.joia; if (e.joiaEm) manter.joiaEm = e.joiaEm; }
    trocarAtivo(u, guardado.chave, agora, manter);
    return { ok: true as const, ativo: guardado, guardado: antigo };
  });
}

// ---------------- 💎 Destinos pagos do personagem anterior (permanentes.ts) ----------------

/** Marca um Destino que o personagem tem como pago (o herdado na ficha, o resgatado do cofre). Quem chama está numa transação. */
export function marcarDestinoPago(u: string, chave: string): void {
  const e = DESTINOS_DOS_PERSONAGENS.pegar(u);
  if (e) DESTINOS_DOS_PERSONAGENS.gravar(u, { ...e, pagos: [...new Set([...(e.pagos ?? []), chave])] });
}

/**
 * Resgata um Destino pago do cofre: ele fica ATIVO, sem custo. O que estava ativo: se também é pago, volta para o cofre; se
 * não é, vai para o 🗄️ slot (se houver e estiver vazio) ou vira Fragmentos, como numa troca normal.
 */
export function resgatarDoCofre(u: string, chave: string, agora = Date.now()): Resultado<{ destino: Destino; saiu: Destino; foiPara: "cofre" | "slot" | "fragmentos" }> {
  return transacao(() => {
    const e = DESTINOS_DOS_PERSONAGENS.pegar(u);
    const d = destinoPorChave(chave);
    if (!d || !permanentesDe(u).destinos?.includes(chave)) return erro("Esse Destino não está guardado para você.");
    if (!e) return erro("Revele primeiro o seu Destino de nascimento.");
    const c = expirar(u, contaDoDestino(u), agora);
    if (c.pendente) return erro("Escolha antes o resultado do roll pendente.");
    tirarDoCofre(u, { destino: chave });
    if (e.chave === chave || e.guardado === chave) {
      marcarDestinoPago(u, chave);
      return { ok: true as const, destino: d, saiu: d, foiPara: "cofre" as const };
    }
    const saiu = destinoPorChave(e.chave)!;
    let foiPara: "cofre" | "slot" | "fragmentos";
    let guardado = e.guardado;
    if (e.pagos?.includes(saiu.chave)) { devolverDestinoAoCofre(u, saiu.chave); foiPara = "cofre"; }
    else if (c.slot && !guardado) { guardado = saiu.chave; foiPara = "slot"; }
    else { CONTAS_DO_DESTINO.gravar(u, { ...c, fragmentos: c.fragmentos + RARIDADES[saiu.raridade].fragmentos }); foiPara = "fragmentos"; }
    const novo = trocarAtivo(u, chave, agora);
    const { guardado: _g, ...resto } = novo;
    DESTINOS_DOS_PERSONAGENS.gravar(u, {
      ...resto, ...(guardado ? { guardado } : {}),
      pagos: [...new Set([...(novo.pagos ?? []).filter((k) => k !== saiu.chave || foiPara === "slot"), chave])],
    });
    const arq = contaDoDestino(u);
    if (!arq.arquivo.includes(chave)) CONTAS_DO_DESTINO.gravar(u, { ...arq, arquivo: [...arq.arquivo, chave] });
    return { ok: true as const, destino: d, saiu, foiPara };
  });
}

/** /admin destino slot: dá ou tira o slot (tirar esvazia o slot do personagem, sem Fragmentos). */
export function slotPelaEquipe(u: string, ter: boolean): ContaDoDestino {
  return transacao(() => {
    const c = contaDoDestino(u);
    const e = DESTINOS_DOS_PERSONAGENS.pegar(u);
    if (!ter && e?.guardado) {
      const { guardado: _g, ...resto } = e;
      DESTINOS_DOS_PERSONAGENS.gravar(u, resto);
    }
    const { slot: _s, ...semSlot } = c;
    return CONTAS_DO_DESTINO.gravar(u, ter ? { ...c, slot: true } : semSlot);
  });
}

/** 50 Fragmentos = 1 roll grátis guardado. */
export function trocarFragmentos(u: string): Resultado<{ gratis: number }> {
  return transacao(() => {
    const c = contaDoDestino(u);
    if (c.fragmentos < FRAGMENTOS_POR_ROLL) return erro(`Faltam Fragmentos: são ${FRAGMENTOS_POR_ROLL} e você tem ${c.fragmentos}.`);
    CONTAS_DO_DESTINO.gravar(u, { ...c, fragmentos: c.fragmentos - FRAGMENTOS_POR_ROLL, gratis: c.gratis + 1 });
    return { ok: true as const, gratis: c.gratis + 1 };
  });
}

/** "Recordar" (decisão do dono: ligado): volta a um Destino do Arquivo por Fragmentos (Incomum a Épico). */
export function recordar(u: string, chave: string, agora = Date.now()): Resultado<{ destino: Destino; custo: number }> {
  return transacao(() => {
    const d = destinoPorChave(chave);
    const ativo = DESTINOS_DOS_PERSONAGENS.pegar(u);
    const c = expirar(u, contaDoDestino(u), agora);
    if (!d) return erro("Esse Destino não existe.");
    if (!ativo) return erro("Revele primeiro o seu Destino de nascimento.");
    if (c.pendente) return erro("Escolha antes o resultado do roll pendente.");
    if (!c.arquivo.includes(chave)) return erro("Esse Destino não está no seu Arquivo.");
    if (ativo.chave === chave) return erro("Esse já é o seu Destino.");
    if (ativo.guardado === chave) return erro("Esse está no seu 🗄️ slot: use o 🔁 Trocar com o slot.");
    const custo = RARIDADES[d.raridade].recordar;
    if (custo === null) return erro(`${RARIDADES[d.raridade].nome} não se recorda: só sai de novo no roll.`);
    if (c.fragmentos < custo) return erro(`Faltam Fragmentos: recordar custa ${custo} e você tem ${c.fragmentos}.`);
    const antigo = destinoPorChave(ativo.chave)!;
    CONTAS_DO_DESTINO.gravar(u, { ...c, fragmentos: c.fragmentos - custo + RARIDADES[antigo.raridade].fragmentos });
    trocarAtivo(u, chave, agora);
    return { ok: true as const, destino: d, custo };
  });
}

// ---------------- Rolls grátis (uma vez por CONTA) ----------------

export const NIVEIS_COM_ROLL = [10, 20, 30, 40, 50] as const;
export const NIVEL_DO_ESTELAR = 50;
export const MARCOS_COM_ROLL = ["m_casamento", "m_ceo", "m_mansao", "m_milhao"] as const;
export const SEMANAS_POR_ROLL = 4;

/**
 * Confere e paga os rolls grátis que a pessoa ganhou (nível, marcos, cada 4 semanas com as 2 missões semanais resgatadas;
 * o nível 50 dá também um Estelar). Cada um paga uma vez por conta, para sempre (trocar de personagem não repete).
 * `marcos`: as conquistas que a pessoa tem; `semanas`: quantas semanas completas.
 */
export function concederGratis(u: string, marcos: readonly string[], semanas: number): { gratis: number; estelares: number; motivos: string[] } {
  return transacao(() => {
    const c = contaDoDestino(u);
    const pagos = new Set(c.pagos);
    const nivel = nivelDo(u);
    const motivos: string[] = [];
    let gratis = 0;
    let estelares = 0;
    for (const n of NIVEIS_COM_ROLL) if (nivel >= n && !pagos.has(`nivel:${n}`)) {
      pagos.add(`nivel:${n}`);
      gratis++;
      motivos.push(`nível ${n}`);
      if (n === NIVEL_DO_ESTELAR) {
        estelares++;
        motivos.push("Estelar do nível 50");
      }
    }
    for (const m of MARCOS_COM_ROLL) if (marcos.includes(m) && !pagos.has(`marco:${m}`)) {
      pagos.add(`marco:${m}`);
      gratis++;
      motivos.push(`marco ${m.slice(2)}`);
    }
    for (let k = SEMANAS_POR_ROLL; k <= semanas; k += SEMANAS_POR_ROLL) if (!pagos.has(`semanas:${k}`)) {
      pagos.add(`semanas:${k}`);
      gratis++;
      motivos.push(`${k} semanas de missões`);
    }
    if (gratis || estelares) CONTAS_DO_DESTINO.gravar(u, { ...c, gratis: c.gratis + gratis, estelares: c.estelares + estelares, pagos: [...pagos] });
    return { gratis, estelares, motivos };
  });
}

// ---------------- Herança (troca de personagem) ----------------

/** O Destino que o filho pode herdar de quem está trocando (o antigo vira NPC; o Destino ia se perder). */
export const destinoHerdavel = (u: string) => destinoPorChave(DESTINOS_DOS_PERSONAGENS.pegar(u)?.chave);

// ---------------- Ativáveis ----------------

export const MOMENTO_MS = 3 * 60 * 60 * 1000;
export const BONUS_DO_MOMENTO = { xp: 50, segundos: 4 } as const;

export function recargaDe(u: string, agora = Date.now()): number {
  const r = DESTINOS_DOS_PERSONAGENS.pegar(u)?.recarga ?? 0;
  return r > agora ? r : 0;
}

/** Usa o ativável do Destino. `encher`: o que a Bênção faz no corpo (necessidades.ts passa, para não criar ciclo). */
export function ativarDestino(u: string, encher: (u: string) => void, agora = Date.now()): Resultado<{ destino: Destino; frase: string }> {
  return transacao(() => {
    const e = DESTINOS_DOS_PERSONAGENS.pegar(u);
    const d = destinoPorChave(e?.chave);
    if (!e || !d?.ativavel) return erro("O seu Destino não tem habilidade para ativar.");
    if ((e.recarga ?? 0) > agora) return erro(`${d.ativavel.nome} volta <t:${Math.floor(e.recarga! / 1000)}:R>.`);
    const novo: DestinoDoPersonagem = { ...e, recarga: agora + d.ativavel.recargaHoras * 3_600_000 };
    let frase = d.ativavel.texto;
    if (d.chave === "protagonista_de_sua_era") {
      novo.momentoAte = agora + MOMENTO_MS;
      frase = `Momento de protagonista até <t:${Math.floor(novo.momentoAte / 1000)}:t>: +${BONUS_DO_MOMENTO.xp}% de XP de RP e +${BONUS_DO_MOMENTO.segundos} s em todo minigame.`;
    } else if (d.chave === "legado_dos_deuses") {
      encher(u);
      frase = "A Bênção tirou todos os debuffs e encheu o seu corpo.";
    } else if (d.chave === "abencoado_pelo_destino") {
      novo.fio = true;
      frase = "O Fio do destino está esticado: o seu próximo minigame começa com +1 perdão.";
    } else if (d.chave === "herdeiro_celeste") {
      novo.asas = true;
      frase = "Asas do céu: a sua próxima viagem (sem passageiros) chega na hora.";
    }
    DESTINOS_DOS_PERSONAGENS.gravar(u, novo);
    return { ok: true as const, destino: d, frase };
  });
}
/** Momento de protagonista ligado agora? */
export const momentoAtivo = (u: string, agora = Date.now()) => (DESTINOS_DOS_PERSONAGENS.pegar(u)?.momentoAte ?? 0) > agora;
/** Gasta o Fio do destino (o motor chama ao começar uma partida). */
export function consumirFio(u: string): boolean {
  const e = DESTINOS_DOS_PERSONAGENS.pegar(u);
  if (!e?.fio) return false;
  DESTINOS_DOS_PERSONAGENS.gravar(u, { ...e, fio: false });
  return true;
}
/** Gasta as Asas do céu (a viagem chama ao partir sem passageiros). */
export function consumirAsas(u: string): boolean {
  const e = DESTINOS_DOS_PERSONAGENS.pegar(u);
  if (!e?.asas || destinoPorChave(e.chave)?.chave !== "herdeiro_celeste") return false;
  DESTINOS_DOS_PERSONAGENS.gravar(u, { ...e, asas: false });
  return true;
}

// ---------------- Persistência (sequência) ----------------

/** Um dia que conta (chegou ao teto de RP ou fechou um turno que valeu). Só para quem tem o especial. */
export function marcarDiaDaSequencia(u: string, agora = Date.now()): void {
  if (!especiaisDoDestino(u).has("sequencia")) return;
  const e = DESTINOS_DOS_PERSONAGENS.pegar(u);
  if (!e) return;
  const hoje = diaDe(agora);
  if (e.sequencia?.ultimo === hoje) return;
  const dias = Math.min(MAXIMO_DA_SEQUENCIA, diasDaSequencia(e.sequencia, agora) + 1);
  DESTINOS_DOS_PERSONAGENS.gravar(u, { ...e, sequencia: { dias, ultimo: hoje } });
}

// ---------------- Protagonista: notícia a cada 10 níveis ----------------

/** O nível múltiplo de 10 que ainda não virou notícia (e marca), ou null. */
export function nivelParaNoticia(u: string): number | null {
  if (!especiaisDoDestino(u).has("noticia_nivel")) return null;
  const e = DESTINOS_DOS_PERSONAGENS.pegar(u);
  const marco = Math.floor(nivelDo(u) / 10) * 10;
  if (!e || marco < 10 || (e.noticiaNivel ?? 0) >= marco) return null;
  DESTINOS_DOS_PERSONAGENS.gravar(u, { ...e, noticiaNivel: marco });
  return marco;
}

// ---------------- Prodígio: +1 de potencial ao chegar nele ----------------

/** Chamado quando um ponto entra num atributo: se ele chegou ao potencial, o Prodígio sobe +1 (uma vez por atributo). */
export function prodigioAoChegar(u: string, atributo: ChaveAtributo): boolean {
  const e = DESTINOS_DOS_PERSONAGENS.pegar(u);
  const f = FICHAS.pegar(u);
  if (!e || !f || !especiaisDoDestino(u).has("potencial_ao_chegar") || e.prodigio?.includes(atributo)) return false;
  if (f.atributos[atributo] < f.potencial[atributo]) return false;
  const dado = { [atributo]: 1 } as Partial<Atributos>;
  mudarPotencial(u, dado);
  DESTINOS_DOS_PERSONAGENS.gravar(u, { ...e, prodigio: [...(e.prodigio ?? []), atributo], potencialDado: somarAtributos(e.potencialDado, dado) });
  return true;
}

// ---------------- Equipe ----------------

/** /admin destino definir: troca o Destino ativo (sem pagar nem dar Fragmentos). */
export function definirPelaEquipe(u: string, chave: string, agora = Date.now()): Resultado<{ antes: string | null }> {
  if (!FICHAS.pegar(u)) return erro("Essa pessoa não tem ficha aprovada.");
  if (!destinoPorChave(chave)) return erro("Esse Destino não existe.");
  const antes = DESTINOS_DOS_PERSONAGENS.pegar(u)?.chave ?? null;
  definirDestino(u, chave, agora);
  return { ok: true, antes };
}
/** /admin destino dar-roll e fragmentos. */
export function darParaConta(u: string, o: { gratis?: number; estelares?: number; fragmentos?: number }): ContaDoDestino {
  return transacao(() => {
    const c = contaDoDestino(u);
    return CONTAS_DO_DESTINO.gravar(u, {
      ...c, gratis: Math.max(0, c.gratis + (o.gratis ?? 0)), estelares: Math.max(0, c.estelares + (o.estelares ?? 0)), fragmentos: Math.max(0, c.fragmentos + (o.fragmentos ?? 0)),
    });
  });
}
export function zerarPity(u: string): ContaDoDestino {
  return transacao(() => CONTAS_DO_DESTINO.gravar(u, { ...contaDoDestino(u), contadores: { ...CONTADORES_ZERADOS } }));
}

/** Todos os Destinos, para menus (Arquivo, joia, equipe). */
export const TODOS_OS_DESTINOS = DESTINOS;
