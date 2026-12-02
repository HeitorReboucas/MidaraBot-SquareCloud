// 🔮 Os números da MAGIA (docs/combate/regras-do-combate.md §4, aprovado pelo dono em 02/12/2026). Feitiço = 1 forma + 1 a 3
// efeitos + modificadores + 1 elemento, montado só FORA da luta. As regras (grimório, domínio, dom, aprender) ficam em
// src/sistemas/magia.ts; o feitiço na luta, em src/sistemas/luta-magia.ts. Número de magia novo entra AQUI.

import type { Condicao, Elemento } from "./condicoes.ts";
import type { ChaveOrdinaria } from "./racas.ts";

export type Escola = "ataque" | "protecao" | "cura" | "controle" | "ilusao";
export const ESCOLAS: Record<Escola, { nome: string; emoji: string; resumo: string }> = {
  ataque: { nome: "Ataque", emoji: "rp:mag_escola_ataque", resumo: "dano e as condições do elemento" },
  protecao: { nome: "Proteção", emoji: "rp:mag_escola_protecao", resumo: "escudos, Protegido e Focado" },
  cura: { nome: "Cura", emoji: "rp:mag_escola_cura", resumo: "curar, Regenerando e tirar condição" },
  controle: { nome: "Controle", emoji: "rp:mag_escola_controle", resumo: "empurrar, puxar, Lento, Enraizado, Derrubado, Silenciado" },
  ilusao: { nome: "Ilusão", emoji: "rp:mag_escola_ilusao", resumo: "Cego, Confuso, Amedrontado, Encantado e Oculto" },
};

export type Forma = "toque" | "projetil" | "raio" | "area" | "si" | "arma";
export const FORMAS: Record<Forma, { nome: string; emoji: string; mana: number; alcance: number; mult: number; como: string }> = {
  toque: { nome: "Toque", emoji: "rp:mag_forma_toque", mana: 1, alcance: 1, mult: 1.2, como: "vizinho" },
  projetil: { nome: "Projétil", emoji: "rp:mag_forma_projetil", mana: 2, alcance: 6, mult: 1, como: "6 casas, 1 alvo" },
  raio: { nome: "Raio", emoji: "rp:mag_forma_raio", mana: 3, alcance: 5, mult: 0.8, como: "linha de 5 casas, todos na linha" },
  area: { nome: "Área", emoji: "rp:mag_forma_area", mana: 4, alcance: 5, mult: 0.6, como: "círculo de raio 1 a até 5 casas" },
  si: { nome: "Em si", emoji: "rp:mag_forma_si", mana: 1, alcance: 0, mult: 1, como: "você" },
  arma: { nome: "Na arma", emoji: "rp:mag_forma_arma", mana: 2, alcance: 0, mult: 0.5, como: "seus golpes levam o elemento e metade do efeito por 2 turnos" },
};

export type EfeitoDeFeitico = "dano" | "curar" | "escudo" | "empurrar" | "puxar" | "condicao" | "marca";
export const EFEITOS_DE_FEITICO: Record<EfeitoDeFeitico, { nome: string; emoji: string; mana: number; base: number; escola: Escola | null; como: string }> = {
  dano: { nome: "Dano", emoji: "rp:mag_escola_ataque", mana: 3, base: 13, escola: "ataque", como: "13 + Foco ÷ 3" },
  curar: { nome: "Curar", emoji: "rp:mag_escola_cura", mana: 4, base: 10, escola: "cura", como: "cura 10 + Foco ÷ 3" },
  escudo: { nome: "Escudo", emoji: "rp:mag_escola_protecao", mana: 3, base: 10, escola: "protecao", como: "absorve 10 + Foco ÷ 3 por 2 turnos" },
  empurrar: { nome: "Empurrar", emoji: "rp:mag_efeito_empurrar", mana: 2, base: 2, escola: "controle", como: "2 casas para longe; bater em parede/objeto: +4" },
  puxar: { nome: "Puxar", emoji: "🧲", mana: 2, base: 2, escola: "controle", como: "2 casas para perto" },
  condicao: { nome: "Condição", emoji: "🎯", mana: 3, base: 0, escola: null, como: "1 condição da escola, com teste" },
  marca: { nome: "Marca elemental", emoji: "rp:mag_efeito_marca", mana: 1, base: 0, escola: null, como: "só a marca (prepara a reação)" },
};
/** Empurrar contra parede ou objeto: dano extra. */
export const DANO_DA_BATIDA = 4;

export type Modificador = "forte" | "longe" | "areaMaior" | "rapido" | "duradouro";
export const MODIFICADORES: Record<Modificador, { nome: string; emoji: string; mana: number; como: string }> = {
  forte: { nome: "Mais forte", emoji: "rp:mag_mod_forte", mana: 3, como: "base × 1,4" },
  longe: { nome: "Mais longe", emoji: "rp:mag_mod_longe", mana: 1, como: "+3 casas" },
  areaMaior: { nome: "Área maior", emoji: "rp:mag_mod_area_maior", mana: 3, como: "raio +1 (só Área)" },
  rapido: { nome: "Mais rápido", emoji: "rp:mag_mod_rapido", mana: 3, como: "−1 PA (mínimo 1)" },
  duradouro: { nome: "Duradouro", emoji: "rp:mag_mod_duradouro", mana: 2, como: "+1 turno na condição/escudo/arma" },
};
export const MAIS_FORTE = 1.4;
export const MAIS_LONGE = 3;
/** Turnos do escudo e da magia na arma. */
export const TURNOS_DO_ESCUDO = 2;
export const TURNOS_NA_ARMA = 2;

/** As condições que cada escola põe (a peça Condição escolhe uma). Ataque: a do elemento (`CONDICAO_DO_ELEMENTO`). */
export const CONDICOES_DA_ESCOLA: Record<Escola, readonly Condicao[]> = {
  ataque: [],
  controle: ["lento", "enraizado", "derrubado", "silenciado"],
  ilusao: ["cego", "confuso", "amedrontado", "encantado", "oculto"],
  protecao: ["protegido", "focado"],
  cura: ["regenerando"],
};
/** As condições "boas" vão em si (ou num aliado); as outras no inimigo. */
export const CONDICOES_EM_SI: ReadonlySet<Condicao> = new Set(["protegido", "focado", "regenerando", "oculto"]);
/** Escola Ataque + Condição: a condição do elemento. */
export const CONDICAO_DO_ELEMENTO: Partial<Record<Elemento, Condicao>> = {
  fogo: "queimando", agua: "molhado", raio: "eletrizado", gelo: "lento", natureza: "enraizado", sombra: "fraco", luz: "cego", terra: "derrubado", vento: "derrubado",
};

/** PA do feitiço pelas peças (forma + efeitos + modificadores; o elemento não conta). */
export const paDasPecas = (pecas: number) => (pecas <= 2 ? 1 : pecas <= 4 ? 2 : 3);

// ---------------- Domínio ----------------

/** Degraus por escola: peças por feitiço e a prática que completa o degrau (o último não completa: é o topo). */
export const DEGRAUS = [
  { nome: "Sem a escola", pecas: 0, pratica: 0 },
  { nome: "Aprendiz", pecas: 2, pratica: 20 },
  { nome: "Iniciado", pecas: 3, pratica: 40 },
  { nome: "Adepto", pecas: 4, pratica: 70 },
  { nome: "Mestre", pecas: 5, pratica: 0 },
] as const;
export const DEGRAU_MAXIMO = DEGRAUS.length - 1;
/** Prática por dia (por pessoa, somando as escolas). */
export const PRATICA_POR_DIA = 10;
/** Quantas escolas a pessoa pode ter, pelo nível (marcos 29C). */
export const ESCOLAS_POR_NIVEL = [{ nivel: 1, escolas: 1 }, { nivel: 10, escolas: 2 }, { nivel: 20, escolas: 3 }, { nivel: 40, escolas: 4 }] as const;
/** A partir deste nível o feitiço tem o nome que a pessoa der (antes, o nome sai das peças). */
export const NIVEL_DO_FEITICO_PROPRIO = 30;
/** Grimório: 3 + ⌊nível ÷ 10⌋ feitiços, até 8. */
export const tamanhoDoGrimorio = (nivel: number) => Math.min(8, 3 + Math.floor(nivel / 10));
export const escolasPermitidas = (nivel: number) => ESCOLAS_POR_NIVEL.filter((e) => nivel >= e.nivel).at(-1)!.escolas;

// ---------------- Aprender ----------------

/** Preço do degrau com o mestre NPC (antes do fator do mestre). */
export const PRECO_DO_DEGRAU = [0, 1_500, 3_000, 6_000, 12_000] as const;
/** Cada mestre cobra de 85% a 130% da tabela (sorteado pela semente do id, como as lojas). */
export const FAIXA_DO_MESTRE = [0.85, 1.3] as const;
/** Mestre: espera 3 dias reais; sem dom falha 40%. Autodidata: livro M¥ 1.500, 7 dias, sem dom falha 50%. */
export const MESTRE = { dias: 3, falha: 0.4 } as const;
export const AUTODIDATA = { dias: 7, falha: 0.5, preco: 1_500, loja: "livraria" } as const;

export interface Mestre { id: string; nome: string; emoji: string; cidade: string; escola: Escola; frase: string }
/** Um mestre por cidade, cada um com a sua escola. */
export const MESTRES: readonly Mestre[] = [
  { id: "kagura", nome: "Mestra Kagura", emoji: "⛩️", cidade: "kyoto", escola: "protecao", frase: "Uma barreira começa no silêncio da mente." },
  { id: "raiden", nome: "Mestre Raiden", emoji: "🌩️", cidade: "tokyo", escola: "ataque", frase: "A magia que bate tem de saber onde bater." },
  { id: "hotaru", nome: "Mestra Hotaru", emoji: "🌸", cidade: "hanazono", escola: "cura", frase: "Curar é escutar o corpo do outro." },
  { id: "kuroe", nome: "Mestra Kuroe", emoji: "🎭", cidade: "osaka", escola: "ilusao", frase: "Ninguém vê o que eu não deixo." },
  { id: "umi", nome: "Mestre Umi", emoji: "⚓", cidade: "yokohama", escola: "controle", frase: "A maré não briga: ela empurra." },
  { id: "yuki", nome: "Mestra Yuki", emoji: "❄️", cidade: "sapporo", escola: "ataque", frase: "O frio ensina paciência." },
];
export const fatorDoMestre = (id: string) => {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return FAIXA_DO_MESTRE[0] + ((h % 1000) / 999) * (FAIXA_DO_MESTRE[1] - FAIXA_DO_MESTRE[0]);
};
/** O preço que o mestre cobra pelo degrau `degrau` (o que a pessoa vai alcançar), redondo de 50 em 50. */
export const precoDoMestre = (m: Mestre, degrau: number) => Math.round((PRECO_DO_DEGRAU[degrau] ?? 0) * fatorDoMestre(m.id) / 50) * 50;

// ---------------- Dom ----------------

/** Raças com dom (híbrido herda de qualquer um dos lados) e o elemento que vem com elas (sem: a pessoa escolhe). */
export const RACAS_COM_DOM: ReadonlySet<ChaveOrdinaria> = new Set(["elfo", "feerico", "anjo", "demonio"]);
export const ELEMENTO_DA_RACA: Partial<Record<ChaveOrdinaria, Elemento>> = { anjo: "luz", demonio: "sombra" };
export const DOTES_COM_DOM: ReadonlySet<string> = new Set(["afinidade_magica", "instinto_arcano", "afinidade_elemental", "sensibilidade_sobrenatural"]);
export const DESTINOS_COM_DOM: ReadonlySet<string> = new Set(["herdeiro_celeste", "legado_dos_deuses", "escolhido_da_profecia", "herdeiro_de_uma_lenda", "prodigio_inigualavel"]);
/** Afinidade do dom: feitiço do elemento dela custa 1 a menos de mana (mínimo 1). */
export const DESCONTO_DA_AFINIDADE = 1;

// ---------------- O feitiço (puro: o construtor e o motor da luta usam as mesmas contas) ----------------

export interface Feitico {
  id: string;
  nome: string;
  forma: Forma;
  /** 1 a 3, sem repetir. */
  efeitos: EfeitoDeFeitico[];
  /** A condição da peça 🎯 Condição. */
  condicao?: Condicao;
  mods: Modificador[];
  elemento: Elemento | null;
}

/** Efeitos que ajudam (vão em si; aliados só na fase do grupo). Condição boa também. */
const AJUDA: ReadonlySet<EfeitoDeFeitico> = new Set(["curar", "escudo"]);
export const ehDeAjuda = (f: Pick<Feitico, "efeitos" | "condicao">) =>
  f.efeitos.some((e) => AJUDA.has(e)) || (f.efeitos.includes("condicao") && !!f.condicao && CONDICOES_EM_SI.has(f.condicao));

/** A escola de uma peça de efeito (marca não tem: vale em qualquer escola). */
export function escolaDoEfeito(e: EfeitoDeFeitico, f: Pick<Feitico, "condicao" | "elemento">): Escola | null {
  if (e === "condicao") {
    if (!f.condicao) return null;
    const escola = (Object.keys(CONDICOES_DA_ESCOLA) as Escola[]).find((x) => CONDICOES_DA_ESCOLA[x].includes(f.condicao!));
    return escola ?? (f.elemento && CONDICAO_DO_ELEMENTO[f.elemento] === f.condicao ? "ataque" : null);
  }
  return EFEITOS_DE_FEITICO[e].escola;
}
/** A escola do feitiço: a do primeiro efeito que tem escola (prática e o limite de peças vão para ela). */
export const escolaDoFeitico = (f: Pick<Feitico, "efeitos" | "condicao" | "elemento">): Escola | null =>
  f.efeitos.map((e) => escolaDoEfeito(e, f)).find((x) => x) ?? null;

export const pecasDo = (f: Pick<Feitico, "efeitos" | "mods">) => 1 + f.efeitos.length + f.mods.length;
export function manaDo(f: Pick<Feitico, "forma" | "efeitos" | "mods" | "elemento">, afinidade?: Elemento | null): number {
  const bruto = FORMAS[f.forma].mana + f.efeitos.reduce((s, e) => s + EFEITOS_DE_FEITICO[e].mana, 0) + f.mods.reduce((s, m) => s + MODIFICADORES[m].mana, 0);
  return Math.max(1, bruto - (afinidade && f.elemento === afinidade ? DESCONTO_DA_AFINIDADE : 0));
}
export const paDo = (f: Pick<Feitico, "efeitos" | "mods">) => Math.max(1, paDasPecas(pecasDo(f)) - (f.mods.includes("rapido") ? 1 : 0));
export const alcanceDo = (f: Pick<Feitico, "forma" | "mods">) => FORMAS[f.forma].alcance + (f.mods.includes("longe") ? MAIS_LONGE : 0);
export const raioDaArea = (f: Pick<Feitico, "mods">) => 1 + (f.mods.includes("areaMaior") ? 1 : 0);
export const multDo = (f: Pick<Feitico, "forma" | "mods">) => FORMAS[f.forma].mult * (f.mods.includes("forte") ? MAIS_FORTE : 1);
export const turnosExtra = (f: Pick<Feitico, "mods">) => (f.mods.includes("duradouro") ? 1 : 0);

/** Por que o feitiço não dá (ou null). `degraus`: o degrau de cada escola da pessoa. */
export function problemaDoFeitico(f: Feitico, degraus: Partial<Record<Escola, number>>): string | null {
  const n = f.efeitos.length;
  if (n < 1 || n > 3) return "O feitiço tem de 1 a 3 efeitos.";
  if (new Set(f.efeitos).size !== n || new Set(f.mods).size !== f.mods.length) return "Peça repetida.";
  if (f.efeitos.includes("empurrar") && f.efeitos.includes("puxar")) return "Empurrar e puxar ao mesmo tempo não dá.";
  if (f.efeitos.includes("condicao") !== !!f.condicao) return "Escolha a condição da peça 🎯 Condição.";
  if (f.efeitos.includes("condicao") && !escolaDoEfeito("condicao", f)) return "Essa condição não é de nenhuma escola (no Ataque, só a do elemento).";
  const ajuda = ehDeAjuda(f);
  if (ajuda && f.efeitos.some((e) => !AJUDA.has(e) && e !== "condicao" && e !== "marca")) return "Feitiço de ajuda não leva dano nem empurrão juntos.";
  if (ajuda !== (f.forma === "si")) return ajuda ? "Cura, escudo e condição boa vão 🧍 Em si." : "🧍 Em si é só para ajuda (cura, escudo, condição boa).";
  if (f.forma === "arma" && f.efeitos.some((e) => e !== "dano" && e !== "marca" && e !== "condicao")) return "rp:mag_forma_arma Na arma leva só dano, marca e condição.";
  if (f.forma === "arma" && !f.elemento) return "rp:mag_forma_arma Na arma precisa de um elemento.";
  if (f.efeitos.includes("marca") && !f.elemento) return "🔖 Marca elemental precisa de um elemento.";
  if (f.mods.includes("areaMaior") && f.forma !== "area") return "⭕ Área maior é só da forma Área.";
  if (f.mods.includes("longe") && FORMAS[f.forma].alcance <= 1) return "🎯 Mais longe não serve para essa forma.";
  if (f.mods.includes("duradouro") && !f.condicao && !f.efeitos.includes("escudo") && f.forma !== "arma") return "⏳ Duradouro precisa de condição, escudo ou Na arma.";
  const escolas = f.efeitos.map((e) => escolaDoEfeito(e, f)).filter((x): x is Escola => !!x);
  const falta = escolas.find((e) => !degraus[e]);
  if (falta) return `Você não estudou a escola de ${ESCOLAS[falta].nome}.`;
  const principal = escolaDoFeitico(f);
  const teto = principal ? DEGRAUS[degraus[principal] ?? 0].pecas : Math.max(0, ...Object.values(degraus).map((d) => DEGRAUS[d ?? 0].pecas));
  if (!teto) return "Você ainda não estudou nenhuma escola.";
  if (pecasDo(f) > teto) return `${pecasDo(f)} peças passam do seu degrau${principal ? ` em ${ESCOLAS[principal].nome}` : ""} (até ${teto}).`;
  return null;
}

/** O nome que sai das peças (antes do nível 30): "Projétil de Fogo", "Toque de Cura". */
export function nomeAutomatico(f: Pick<Feitico, "forma" | "efeitos" | "elemento" | "condicao">): string {
  const forma = FORMAS[f.forma].nome;
  const de = f.elemento ? ELEMENTO_NOME[f.elemento] : EFEITOS_DE_FEITICO[f.efeitos[0]!].nome;
  return `${forma} de ${de}`;
}
const ELEMENTO_NOME: Record<Elemento, string> = {
  fogo: "Fogo", agua: "Água", raio: "Raio", gelo: "Gelo", vento: "Vento", terra: "Terra", natureza: "Natureza", luz: "Luz", sombra: "Sombra",
};
