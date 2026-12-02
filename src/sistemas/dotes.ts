// 🧩 Os DOTES de cada personagem (dados em src/data/dotes.ts; plano de 28/11/2026, decisões do dono em 30/11/2026).
//
// Duas coleções:
//   - "dotes" (do PERSONAGEM, sai no reset): a coleção (para sempre), os equipados (com a hora da sintonia e a escolha), os 3
//     conjuntos, as Escolhas guardadas (nível, marco, profecia, livre, caixa dupla), o que já deu Escolha (nível 5, 10...; cada
//     marco) e o progresso dos feitos.
//   - "dotes-conta" (da CONTA, protegida: as caixas são pagas com Onyra): a Essência (o repetido da caixa) e quantas caixas
//     abriu na semana.
// Dote recém-equipado fica em SINTONIA por 1 h e não vale nada até lá (decisão do dono). Trocar trava durante uma atividade
// (turno, aula, minigame, viagem): o turno usa os Dotes de quando começou.

import { colecao, transacao } from "../data/banco.ts";
import {
  CAIXAS_POR_SEMANA, CATEGORIAS_DE_DOTE, CONJUNTOS_DE_DOTES, DOTES, DOTES_ESPECIAIS, ESSENCIAS_POR_ESCOLHA, PRECO_DA_CAIXA, SINTONIA_MS,
  ajustarAosLimites, dotePorChave, dotesDa, efeitoDoDote, escolhaValida, espacosDeDote, pontosDeDote, problemaAoEquipar,
  type CategoriaDeDote, type Dote, type EspecialDeDote, type Jornada, type Limites,
} from "../data/dotes.ts";
import { somarEfeitos, type Atributos, type ChaveAtributo, type ChaveRaca, type Efeito, type Sorte } from "../data/racas.ts";
import { especiaisDoDestino } from "./destino.ts";
import { FICHAS } from "./ficha/dados.ts";
import { PREMIUM } from "./onyra.ts";
import { nivelDe, progressoDe } from "./progresso.ts";

export interface DoteEquipado {
  chave: string;
  /** Quando foi equipado (ms): a sintonia conta daqui. */
  desde: number;
  /** Atributo (Talentoso) ou elemento (Afinidade Elemental). */
  escolha?: string;
}
export type TipoDeEscolhaDeDote = "nascimento" | "nivel" | "marco" | "livre" | "profecia" | "caixa";
export interface EscolhaDeDote {
  id: string;
  tipo: TipoDeEscolhaDeDote;
  /** De onde veio, para a tela ("nível 10", "Primeiro emprego"). */
  de: string;
  /** Escolha temática: as opções saem desta categoria. */
  categoria?: CategoriaDeDote;
  /** As opções sorteadas (ficam guardadas: reabrir não re-sorteia). A livre não tem: vale qualquer um. */
  opcoes?: string[];
  /** 💎 Veio de algo pago com Onyra (Caixa dupla, Essência): permanente (permanentes.ts). */
  paga?: true;
}
export interface DotesDoPersonagem {
  /** Todos os Dotes desbloqueados (para sempre). */
  colecao: string[];
  /** Os equipados, na ordem em que entraram (quando os limites caem, saem os últimos). */
  equipados: DoteEquipado[];
  /** Os 3 conjuntos salvos (null = vazio). */
  conjuntos?: ({ chave: string; escolha?: string }[] | null)[];
  /** Escolhas guardadas, sem prazo. */
  escolhas?: EscolhaDeDote[];
  /** O que já deu Escolha (uma vez por personagem): "nivel:10", "marco:m_emprego". */
  pagos?: string[];
  /** Progresso dos feitos: contadores e listas (lugares, cidades). */
  feitos?: Record<string, number | string[]>;
  /** Dotes que chegaram e ainda não foram vistos na tela (selo "novo"). */
  novos?: string[];
}
export const DOTES_DOS_PERSONAGENS = colecao<DotesDoPersonagem>("dotes");
/** `comprados`: Dotes que vieram de algo PAGO com Onyra (Caixa, Escolha paga): são permanentes, o personagem novo recebe de volta (permanentes.ts). */
export interface ContaDosDotes { essencia: number; caixas?: { semana: string; n: number }; comprados?: string[] }
export const CONTAS_DOS_DOTES = colecao<ContaDosDotes>("dotes-conta");
export const contaDosDotes = (u: string): ContaDosDotes => CONTAS_DOS_DOTES.pegar(u) ?? { essencia: 0 };

export const dotesDe = (u: string): DotesDoPersonagem => DOTES_DOS_PERSONAGENS.pegar(u) ?? { colecao: [], equipados: [] };
/** Ainda em sintonia (não vale)? */
export const emSintonia = (e: DoteEquipado, agora = Date.now()) => agora - e.desde < SINTONIA_MS;
/** Os equipados que já valem. */
export const dotesValendo = (u: string, agora = Date.now()) => dotesDe(u).equipados.filter((e) => !emSintonia(e, agora));

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });

/** Os números dos Dotes equipados que já passaram da sintonia. Sem o teto: quem limita é o tracos.ts. */
export function efeitoDosDotesDe(u: string, agora = Date.now()): Efeito {
  return somarEfeitos(...dotesValendo(u, agora).flatMap((e) => {
    const x = dotePorChave(e.chave);
    return x ? [efeitoDoDote(x, e.escolha)] : [];
  }), ...dotesEspeciaisDe(u).map((x) => efeitoDoDote(x)));
}
/** Os Dotes especiais que a pessoa ganhou (pelo marco de cada um); valem sempre. */
export const dotesEspeciaisDe = (u: string): Dote[] => DOTES_ESPECIAIS.filter((x) => x.marco && MARCOS.pegar(u)?.[x.marco]);
/** As mecânicas especiais dos Dotes que valem. */
export function especiaisDosDotes(u: string, agora = Date.now()): Set<EspecialDeDote> {
  return new Set(dotesValendo(u, agora).flatMap((e) => dotePorChave(e.chave)?.especiais ?? []));
}
/** O Dote está equipado e valendo? (com a escolha, para Afinidade Elemental). */
export const doteValendo = (u: string, chave: string, agora = Date.now()) => dotesValendo(u, agora).find((e) => e.chave === chave) ?? null;

// ---------------- Limites (PD e espaços) ----------------

const MARCOS = colecao<Record<string, number>>("conquistas");
/** Quantos marcos de momento (conquistas "m_") a pessoa tem. */
export const marcosDe = (u: string) => Object.keys(MARCOS.pegar(u) ?? {}).filter((k) => k.startsWith("m_")).length;

export function jornadaDe(u: string): Jornada {
  const f = FICHAS.pegar(u);
  const esp = especiaisDoDestino(u);
  return {
    somaDoPotencial: f ? Object.values(f.potencial).reduce((a, b) => a + b, 0) : 0,
    nivel: nivelDe(progressoDe(u).xp).nivel,
    marcos: marcosDe(u),
    extraPd: esp.has("pd_2") ? 2 : 0,
    extraEspacos: esp.has("espaco_de_dote") ? 1 : 0,
  };
}
export const limitesDe = (u: string): Limites => {
  const j = jornadaDe(u);
  return { pd: pontosDeDote(j), espacos: espacosDeDote(j) };
};

// ---------------- Atividade em curso (trava a troca) ----------------

// Lidas direto pelas coleções (sem importar trabalho/estudos/viagem/motor, que importam este arquivo pelo efeitoDe).
const PARTIDAS = colecao<{ empresa: string }>("partidas");
const LOCAIS = colecao<{ viagem?: unknown }>("localizacao");
const EMPREGOS = colecao<{ turno?: unknown }>("empregos");
const MEIO = colecao<{ turno?: unknown }>("empregos-meio");
const MATRICULAS = colecao<{ aula?: unknown }>("matriculas");
/** Por que não dá para trocar de Dote agora (null: dá). */
export function atividadeEmCurso(u: string): string | null {
  if (PARTIDAS.pegar(u)) return "Termine o minigame antes de trocar de Dote.";
  if (EMPREGOS.pegar(u)?.turno || MEIO.pegar(u)?.turno) return "Você está com um turno aberto: troque de Dote depois que ele fechar.";
  if (MATRICULAS.pegar(u)?.aula) return "Você está numa aula: troque de Dote depois que ela fechar.";
  if (LOCAIS.pegar(u)?.viagem) return "Você está viajando: troque de Dote quando chegar.";
  return null;
}

// ---------------- Equipar ----------------

/** Os limites caíram (troca de Destino, roll de potencial): tira os últimos até caber. Devolve os que saíram. */
export function ajustarEquipados(u: string): string[] {
  return transacao(() => {
    const d = dotesDe(u);
    const r = ajustarAosLimites(d.equipados.map((e) => e.chave), limitesDe(u));
    if (!r.saem.length) return [];
    DOTES_DOS_PERSONAGENS.gravar(u, { ...d, equipados: d.equipados.filter((e) => r.ficam.includes(e.chave)) });
    return r.saem;
  });
}

export function equipar(u: string, chave: string, escolha?: string, agora = Date.now()): Resultado<{ dote: Dote }> {
  return transacao(() => {
    const d = dotesDe(u);
    const x = dotePorChave(chave);
    if (!x) return erro("Esse Dote não existe.");
    if (!d.colecao.includes(chave)) return erro("Esse Dote não está na sua coleção.");
    if (!escolhaValida(x, escolha)) return erro(x.escolha === "atributo" ? "Escolha o atributo do Talentoso." : "Escolha o elemento.");
    const ocupado = atividadeEmCurso(u);
    if (ocupado) return erro(ocupado);
    const problema = problemaAoEquipar(d.equipados.map((e) => e.chave), chave, limitesDe(u));
    if (problema) return erro(problema);
    DOTES_DOS_PERSONAGENS.gravar(u, { ...d, equipados: [...d.equipados, { chave, desde: agora, ...(x.escolha ? { escolha } : {}) }] });
    return { ok: true as const, dote: x };
  });
}

export function desequipar(u: string, chave: string): Resultado<{ dote: Dote }> {
  return transacao(() => {
    const d = dotesDe(u);
    const x = dotePorChave(chave);
    if (!x || !d.equipados.some((e) => e.chave === chave)) return erro("Esse Dote não está equipado.");
    const ocupado = atividadeEmCurso(u);
    if (ocupado) return erro(ocupado);
    DOTES_DOS_PERSONAGENS.gravar(u, { ...d, equipados: d.equipados.filter((e) => e.chave !== chave) });
    return { ok: true as const, dote: x };
  });
}

/** Salva os equipados de agora no conjunto `n` (0 a 2). */
export function salvarConjunto(u: string, n: number): Resultado<{ quantos: number }> {
  if (!(n >= 0 && n < CONJUNTOS_DE_DOTES)) return erro("Esse conjunto não existe.");
  return transacao(() => {
    const d = dotesDe(u);
    const conjuntos = [...(d.conjuntos ?? [])];
    while (conjuntos.length < CONJUNTOS_DE_DOTES) conjuntos.push(null);
    conjuntos[n] = d.equipados.map((e) => ({ chave: e.chave, ...(e.escolha ? { escolha: e.escolha } : {}) }));
    DOTES_DOS_PERSONAGENS.gravar(u, { ...d, conjuntos });
    return { ok: true as const, quantos: d.equipados.length };
  });
}

/** Troca os equipados pelo conjunto `n`. O que já estava equipado igual mantém a sintonia; o que entra começa agora. */
export function usarConjunto(u: string, n: number, agora = Date.now()): Resultado<{ quantos: number }> {
  return transacao(() => {
    const d = dotesDe(u);
    const c = d.conjuntos?.[n];
    if (!c?.length) return erro("Esse conjunto está vazio.");
    const ocupado = atividadeEmCurso(u);
    if (ocupado) return erro(ocupado);
    const validos = c.filter((x) => d.colecao.includes(x.chave));
    const r = ajustarAosLimites(validos.map((x) => x.chave), limitesDe(u));
    const equipados = validos.filter((x) => r.ficam.includes(x.chave)).map((x) => {
      const ja = d.equipados.find((e) => e.chave === x.chave && e.escolha === x.escolha);
      return ja ?? { chave: x.chave, desde: agora, ...(x.escolha ? { escolha: x.escolha } : {}) };
    });
    DOTES_DOS_PERSONAGENS.gravar(u, { ...d, equipados });
    return { ok: true as const, quantos: equipados.length };
  });
}

// ---------------- Desbloquear e Escolhas ----------------

/** Põe Dotes na coleção (os que já tinha não mudam). Devolve os novos. Quem chama pode estar numa transação. */
export function desbloquear(u: string, chaves: readonly string[]): string[] {
  const d = dotesDe(u);
  const novos = chaves.filter((c) => dotePorChave(c) && !d.colecao.includes(c));
  if (novos.length) DOTES_DOS_PERSONAGENS.gravar(u, { ...d, colecao: [...d.colecao, ...novos], novos: [...(d.novos ?? []), ...novos] });
  return novos;
}

const naoPeculiar = (x: Dote) => !x.peculiaridade;
/** Sorteia `n` Dotes (sem repetir, fora `fora`), preferindo `de`; completa com os outros quando não há o bastante. */
function sortearDotes(n: number, sorte: Sorte, fora: readonly string[], de?: readonly Dote[]): string[] {
  const pool = (de ?? DOTES).filter((x) => naoPeculiar(x) && !fora.includes(x.chave));
  const resto = DOTES.filter((x) => naoPeculiar(x) && !fora.includes(x.chave) && !pool.includes(x));
  const tirar = (lista: Dote[]) => lista.splice(Math.floor(sorte() * lista.length), 1)[0]!;
  const a = [...pool];
  const b = [...resto];
  const out: string[] = [];
  while (out.length < n && (a.length || b.length)) out.push(tirar(a.length ? a : b).chave);
  return out;
}

/** A categoria temática de cada marco (Escolha temática). */
export const CATEGORIA_DO_MARCO: Readonly<Record<string, CategoriaDeDote>> = {
  m_emprego: "profissionais", m_promocao: "profissionais", m_ceo: "profissionais", m_dois: "profissionais",
  m_tecnico: "inteligencia", m_faculdade: "inteligencia", m_investidor: "inteligencia",
  m_amizade: "sociais", m_melhores: "sociais", m_namoro: "sociais", m_noivado: "sociais", m_casamento: "sociais", m_coracoes: "sociais", m_ship: "sociais",
  m_veiculo: "fisicos", m_aeronave: "fisicos", m_visual: "fisicos", m_luxo: "fisicos",
  m_apartamento: "sorte", m_casa: "sorte", m_mansao: "sorte", m_milhao: "sorte", m_ginga: "sorte", m_quitou: "sorte",
  m_filho: "afinidades", m_troca: "afinidades",
};
export const NIVEIS_COM_ESCOLHA = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50] as const;

/**
 * Dá as Escolhas que faltam: uma por nível múltiplo de 5 já alcançado e uma temática por marco já ganho (fichas antigas
 * recebem as atrasadas, decisão do dono). Cada uma uma vez por personagem. Devolve quantas novas.
 */
export function sincronizarEscolhas(u: string, nomesDosMarcos: Readonly<Record<string, string>> = {}): number {
  if (!FICHAS.pegar(u)) return 0;
  return transacao(() => {
    const d = dotesDe(u);
    const pagos = new Set(d.pagos ?? []);
    const nivel = nivelDe(progressoDe(u).xp).nivel;
    const novas: EscolhaDeDote[] = [];
    for (const n of NIVEIS_COM_ESCOLHA) if (nivel >= n && !pagos.has(`nivel:${n}`)) {
      pagos.add(`nivel:${n}`);
      novas.push({ id: `nivel:${n}`, tipo: "nivel", de: `nível ${n}` });
    }
    for (const m of Object.keys(MARCOS.pegar(u) ?? {})) {
      const categoria = CATEGORIA_DO_MARCO[m];
      if (!categoria || pagos.has(`marco:${m}`)) continue;
      pagos.add(`marco:${m}`);
      novas.push({ id: `marco:${m}`, tipo: "marco", de: nomesDosMarcos[m] ?? m, categoria });
    }
    if (!novas.length) return 0;
    DOTES_DOS_PERSONAGENS.gravar(u, { ...d, pagos: [...pagos], escolhas: [...(d.escolhas ?? []), ...novas] });
    return novas.length;
  });
}

/** Põe uma Escolha guardada (profecia, equipe). */
export function darEscolha(u: string, tipo: TipoDeEscolhaDeDote, de: string, categoria?: CategoriaDeDote, opcoes?: string[], paga = false): EscolhaDeDote {
  return transacao(() => {
    const d = dotesDe(u);
    const e: EscolhaDeDote = { id: `${tipo}:${Date.now().toString(36)}:${(d.escolhas ?? []).length}`, tipo, de, ...(categoria ? { categoria } : {}), ...(opcoes ? { opcoes } : {}), ...(paga ? { paga: true as const } : {}) };
    DOTES_DOS_PERSONAGENS.gravar(u, { ...d, escolhas: [...(d.escolhas ?? []), e] });
    return e;
  });
}

/** Abre uma Escolha: sorteia as 3 opções na primeira vez (ficam guardadas). A livre não sorteia. */
export function abrirEscolha(u: string, id: string, sorte: Sorte = Math.random): EscolhaDeDote | null {
  return transacao(() => {
    const d = dotesDe(u);
    const e = d.escolhas?.find((x) => x.id === id);
    if (!e) return null;
    if (e.opcoes || e.tipo === "livre") return e;
    const opcoes = sortearDotes(3, sorte, d.colecao, e.categoria ? dotesDa(e.categoria) : undefined);
    const aberta = { ...e, opcoes };
    DOTES_DOS_PERSONAGENS.gravar(u, { ...d, escolhas: d.escolhas!.map((x) => (x.id === id ? aberta : x)) });
    return aberta;
  });
}

/** Fica com um Dote da Escolha (a livre aceita qualquer um que a pessoa não tenha). */
export function usarEscolha(u: string, id: string, chave: string): Resultado<{ dote: Dote }> {
  return transacao(() => {
    const d = dotesDe(u);
    const e = d.escolhas?.find((x) => x.id === id);
    const x = dotePorChave(chave);
    if (!e || !x) return erro("Essa Escolha não existe mais.");
    if (e.tipo === "livre" ? x.peculiaridade : !e.opcoes?.includes(chave)) return erro("Esse Dote não está entre as opções.");
    if (d.colecao.includes(chave)) return erro("Você já tem esse Dote.");
    DOTES_DOS_PERSONAGENS.gravar(u, { ...d, escolhas: d.escolhas!.filter((y) => y.id !== id) });
    desbloquear(u, [chave]);
    if (e.paga || e.tipo === "caixa") marcarComprado(u, chave);
    return { ok: true as const, dote: x };
  });
}

// ---------------- Nascimento (a ficha) ----------------

const CATEGORIA_DO_ATRIBUTO: Record<ChaveAtributo, CategoriaDeDote | "destreza"> = { corpo: "fisicos", mental: "inteligencia", social: "sociais", destreza: "destreza" };
const RACAS_DAS_AFINIDADES: readonly string[] = ["anjo", "demonio", "feerico"];

/**
 * As 5 opções da ficha, puxadas pelo potencial: 2 da categoria do atributo de MAIOR potencial, 1 do segundo, 1 de Sorte
 * ou Afinidades (Afinidades garantida para Anjo, Demônio e Feérico) e 1 de qualquer categoria. Sem peculiaridades.
 * `extras`: Dotes dos pais (troca de personagem) que entram como opções a mais.
 */
export function opcoesDeNascimento(potencial: Atributos, raca: ChaveRaca | undefined, sorte: Sorte = Math.random, extras: readonly string[] = []): string[] {
  const ordem = (Object.entries(potencial) as [ChaveAtributo, number][]).sort((a, b) => b[1] - a[1] || sorte() - 0.5).map(([k]) => k);
  const cat = (k: ChaveAtributo): CategoriaDeDote => {
    const c = CATEGORIA_DO_ATRIBUTO[k];
    return c === "destreza" ? (sorte() < 0.5 ? "profissionais" : "combate") : c;
  };
  const sobrenatural = RACAS_DAS_AFINIDADES.some((r) => raca === r || (raca?.startsWith("hibrido:") && raca.includes(r)));
  const out: string[] = [];
  const pegar = (n: number, de?: readonly Dote[]) => out.push(...sortearDotes(n, sorte, out, de));
  pegar(2, dotesDa(cat(ordem[0]!)));
  pegar(1, dotesDa(cat(ordem[1]!)));
  pegar(1, sobrenatural ? dotesDa("afinidades") : [...dotesDa("sorte"), ...dotesDa("afinidades")]);
  pegar(1);
  for (const x of extras) if (dotePorChave(x) && !out.includes(x) && naoPeculiar(dotePorChave(x)!)) out.push(x);
  return out;
}
export const DOTES_DE_NASCIMENTO = 2;
export const RESORTEIOS_DE_NASCIMENTO = 1;

/** Ficha aprovada: a coleção nasce com os Dotes escolhidos, já equipados e sem sintonia. */
export function nascerComDotes(u: string, chaves: readonly string[]): DotesDoPersonagem {
  return DOTES_DOS_PERSONAGENS.gravar(u, {
    colecao: [...new Set(chaves)].filter((c) => dotePorChave(c)),
    equipados: chaves.filter((c) => dotePorChave(c)).map((chave) => ({ chave, desde: 0 })),
    novos: [],
  });
}
/** Fichas de antes dos Dotes ainda não escolheram os 2 de nascimento? */
export const faltamDotesDeNascimento = (u: string) => !!FICHAS.pegar(u) && !DOTES_DOS_PERSONAGENS.pegar(u);

// ---------------- Caixa de Dotes (só Onyra) e Essência ----------------

/** 💎 Guarda na CONTA que esse Dote foi pago (Caixa ou Escolha paga): o personagem novo recebe de volta. */
export function marcarComprado(u: string, chave: string): void {
  const c = contaDosDotes(u);
  if (!(c.comprados ?? []).includes(chave)) CONTAS_DOS_DOTES.gravar(u, { ...c, comprados: [...(c.comprados ?? []), chave] });
}

const semanaDe = (agora: number) => {
  const local = new Date(agora - 3 * 3_600_000);
  const domingo = new Date(local.getTime() - local.getUTCDay() * 86_400_000);
  return domingo.toISOString().slice(0, 10);
};
export const caixasNaSemana = (u: string, agora = Date.now()) => {
  const c = contaDosDotes(u).caixas;
  return c && c.semana === semanaDe(agora) ? c.n : 0;
};

/**
 * Abre uma Caixa de Dotes (💎 120, até 3 por semana): 1 Dote sorteado entre os 67 que não são peculiaridade. Repetido vira
 * 1 Essência. Com o Filho da Fortuna, abre 2 e vira uma Escolha entre os dois.
 */
export function abrirCaixa(u: string, sorte: Sorte = Math.random, agora = Date.now()): Resultado<{ dote?: Dote; repetido?: boolean; escolha?: EscolhaDeDote }> {
  return transacao(() => {
    if (!FICHAS.pegar(u)) return erro("Você precisa de ficha aprovada.");
    const n = caixasNaSemana(u, agora);
    if (n >= CAIXAS_POR_SEMANA) return erro(`Você já abriu ${CAIXAS_POR_SEMANA} caixas nesta semana (a semana vira no domingo).`);
    const p = PREMIUM.pegar(u) ?? { gemas: 0 };
    if (p.gemas < PRECO_DA_CAIXA) return erro(`Falta Onyra: a caixa custa 💎 ${PRECO_DA_CAIXA} e você tem 💎 ${p.gemas}.`);
    PREMIUM.gravar(u, { ...p, gemas: p.gemas - PRECO_DA_CAIXA, gastas: (p.gastas ?? 0) + PRECO_DA_CAIXA });
    const c = contaDosDotes(u);
    CONTAS_DOS_DOTES.gravar(u, { ...c, caixas: { semana: semanaDe(agora), n: n + 1 } });
    const todos = DOTES.filter(naoPeculiar);
    const tirar = () => todos[Math.floor(sorte() * todos.length)]!;
    if (especiaisDoDestino(u).has("caixa_dupla")) {
      const a = tirar();
      let b = tirar();
      for (let k = 0; k < 5 && b.chave === a.chave; k++) b = tirar();
      const escolha = darEscolha(u, "caixa", "Caixa dupla (Filho da Fortuna)", undefined, [a.chave, b.chave], true);
      return { ok: true as const, escolha };
    }
    const x = tirar();
    const tem = dotesDe(u).colecao.includes(x.chave);
    if (tem) CONTAS_DOS_DOTES.gravar(u, { ...contaDosDotes(u), essencia: contaDosDotes(u).essencia + 1 });
    else {
      desbloquear(u, [x.chave]);
      marcarComprado(u, x.chave);
    }
    return { ok: true as const, dote: x, repetido: tem };
  });
}

/** 5 Essências viram uma Escolha livre. */
export function trocarEssencia(u: string): Resultado<{ escolha: EscolhaDeDote }> {
  return transacao(() => {
    if (!FICHAS.pegar(u)) return erro("Você precisa de ficha aprovada.");
    const c = contaDosDotes(u);
    if (c.essencia < ESSENCIAS_POR_ESCOLHA) return erro(`Faltam Essências: são ${ESSENCIAS_POR_ESCOLHA} e você tem ${c.essencia}.`);
    CONTAS_DOS_DOTES.gravar(u, { ...c, essencia: c.essencia - ESSENCIAS_POR_ESCOLHA });
    return { ok: true as const, escolha: darEscolha(u, "livre", "Essência", undefined, undefined, true) };
  });
}

// ---------------- Feitos (o Dote exato do feito) ----------------

export interface Feito { dote: string; meta: number; texto: string }
export const FEITOS: readonly Feito[] = [
  { dote: "curioso_por_natureza", meta: 30, texto: "RP que vale XP em 30 lugares diferentes" },
  { dote: "espirito_aventureiro", meta: 0, texto: "Chegar a todas as cidades" },
  { dote: "poliglota", meta: 4, texto: "Afinidade 200+ com personagens de 4 raças diferentes" },
  { dote: "madrugador", meta: 30, texto: "30 mensagens de RP das 5h às 11h" },
  { dote: "noturno", meta: 30, texto: "30 mensagens de RP das 20h às 4h" },
  { dote: "mira_precisa", meta: 10, texto: "10 Excelentes no tiro ao alvo" },
  { dote: "memoria_fotografica", meta: 10, texto: "10 Excelentes em jogos de memória" },
  { dote: "bom_ouvinte", meta: 500, texto: "500 mensagens no MiChat" },
  { dote: "talento_artistico", meta: 40, texto: "40 posts no MiGram" },
  { dote: "sobrevivente", meta: 3, texto: "Voltar da inconsciência 3 vezes" },
];
export const feitoDo = (dote: string) => FEITOS.find((f) => f.dote === dote) ?? null;

/** Conta um passo de um feito (número ou um item de lista, sem repetir). Chegou à meta: o Dote entra na coleção. */
export function registrarFeito(u: string, dote: string, item?: string, meta?: number): boolean {
  try {
    const f = feitoDo(dote);
    if (!f || !FICHAS.pegar(u)) return false;
    const d = dotesDe(u);
    if (d.colecao.includes(dote)) return false;
    const feitos = { ...(d.feitos ?? {}) };
    const atual = feitos[dote];
    if (item !== undefined) {
      const lista = Array.isArray(atual) ? atual : [];
      if (lista.includes(item)) return false;
      feitos[dote] = [...lista, item];
    } else feitos[dote] = (typeof atual === "number" ? atual : 0) + 1;
    DOTES_DOS_PERSONAGENS.gravar(u, { ...d, feitos });
    return conferirFeito(u, dote, meta);
  } catch (e) {
    console.error("Feito:", e);
    return false;
  }
}
/** Já chegou? (`meta` para os de meta variável: todas as cidades). */
export function conferirFeito(u: string, dote: string, meta?: number, valor?: number): boolean {
  const f = feitoDo(dote);
  const d = dotesDe(u);
  if (!f || d.colecao.includes(dote)) return false;
  const atual = d.feitos?.[dote];
  const n = valor ?? (Array.isArray(atual) ? atual.length : typeof atual === "number" ? atual : 0);
  if (n < (meta ?? f.meta) || (meta ?? f.meta) <= 0) return false;
  return desbloquear(u, [dote]).length > 0;
}
export const progressoDoFeito = (u: string, dote: string): number => {
  const a = dotesDe(u).feitos?.[dote];
  return Array.isArray(a) ? a.length : typeof a === "number" ? a : 0;
};

// ---------------- Equipe ----------------

export function darDotePelaEquipe(u: string, chave: string): Resultado<{ dote: Dote }> {
  const x = dotePorChave(chave);
  if (!x) return erro("Esse Dote não existe.");
  if (!FICHAS.pegar(u)) return erro("Essa pessoa não tem ficha aprovada.");
  if (!desbloquear(u, [chave]).length) return erro("Essa pessoa já tem esse Dote.");
  return { ok: true, dote: x };
}
export function tirarDotePelaEquipe(u: string, chave: string): Resultado<{ dote: Dote }> {
  return transacao(() => {
    const x = dotePorChave(chave);
    const d = dotesDe(u);
    if (!x || !d.colecao.includes(chave)) return erro("Essa pessoa não tem esse Dote.");
    DOTES_DOS_PERSONAGENS.gravar(u, { ...d, colecao: d.colecao.filter((c) => c !== chave), equipados: d.equipados.filter((e) => e.chave !== chave) });
    return { ok: true as const, dote: x };
  });
}

export { CATEGORIAS_DE_DOTE };
