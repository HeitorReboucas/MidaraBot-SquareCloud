// Regras PURAS da ficha (sem Discord nem banco): tipos, etapas, validações e a chave
// do personagem de outra obra. O fluxo (fluxo.ts) e as telas (telas.ts) usam daqui.

import type { ChaveCidade } from "../../data/cidades.ts";
import { racaPorChave, type Atributos, type ChaveRaca } from "../../data/racas.ts";

export type Origem = "oc" | "obra";

// Sexo e gênero são duas escolhas (pedido do dono, 26/11/2026; antes era um "gênero" só, com
// Masculino/Feminino/Hermafrodita). SEXO é o biológico; GÊNERO é a identidade. Cisgênero/transgênero
// NÃO se escolhe: sai das duas respostas (`condicaoDeGenero`).

/** Sexo biológico. */
export type Sexo = "masculino" | "feminino" | "intersexo";
export const SEXOS: readonly { chave: Sexo; nome: string; emoji: string; descricao: string }[] = [
  { chave: "masculino", nome: "Masculino", emoji: "♂️", descricao: "Características biológicas masculinas" },
  { chave: "feminino", nome: "Feminino", emoji: "♀️", descricao: "Características biológicas femininas" },
  { chave: "intersexo", nome: "Intersexo", emoji: "🌗", descricao: "Combinação que não se encaixa só em um dos dois" },
];
export const sexoPorChave = (s: string | null | undefined) => SEXOS.find((x) => x.chave === s) ?? null;

/** Identidade de gênero: como o personagem se reconhece. */
export type Genero = "homem" | "mulher" | "nao-binario" | "fluido" | "agenero";
export const GENEROS: readonly { chave: Genero; nome: string; emoji: string; descricao: string }[] = [
  { chave: "homem", nome: "Homem", emoji: "👨", descricao: "Se reconhece como homem" },
  { chave: "mulher", nome: "Mulher", emoji: "👩", descricao: "Se reconhece como mulher" },
  { chave: "nao-binario", nome: "Não binário", emoji: "✨", descricao: "Nem só homem, nem só mulher" },
  { chave: "fluido", nome: "Gênero fluido", emoji: "🌈", descricao: "A identidade muda com o tempo" },
  { chave: "agenero", nome: "Agênero", emoji: "🌫️", descricao: "Não se identifica com nenhum gênero" },
];
export const generoPorChave = (g: string | null | undefined) => GENEROS.find((x) => x.chave === g) ?? null;

/**
 * Cis ou trans, calculado: homem de sexo masculino e mulher de sexo feminino são cis; homem de sexo
 * feminino e mulher de sexo masculino são trans. Intersexo e as identidades fora do binário ficam sem
 * rótulo (null): cada pessoa se nomeia, o bot não decide por ela.
 */
export function condicaoDeGenero(sexo: string | null | undefined, genero: string | null | undefined): "cis" | "trans" | null {
  const par: Record<string, Sexo> = { homem: "masculino", mulher: "feminino" };
  const esperado = genero ? par[genero] : undefined;
  if (!esperado || (sexo !== "masculino" && sexo !== "feminino")) return null;
  return sexo === esperado ? "cis" : "trans";
}

/** "Mulher trans", "Homem cis", "Não binário"; null sem gênero. */
export function generoEmTexto(d: { sexo?: string | undefined; genero?: string | undefined }): string | null {
  const g = generoPorChave(d.genero);
  if (!g) return null;
  const c = condicaoDeGenero(d.sexo, d.genero);
  return c ? `${g.nome} ${c}` : g.nome;
}

/**
 * Fichas e rascunhos de antes da divisão guardavam em `genero` o que hoje é o sexo. Masculino e
 * feminino viram também homem e mulher (era o que a escolha queria dizer); hermafrodita vira intersexo
 * e o gênero fica para a pessoa escolher. Devolve null quando não há o que mudar.
 */
export function migrarGeneroAntigo<T extends { sexo?: Sexo; genero?: Genero }>(d: T): T | null {
  const antigo = d.genero as string | undefined;
  if (d.sexo || !antigo || !["masculino", "feminino", "hermafrodita"].includes(antigo)) return null;
  const novo = { ...d };
  if (antigo === "masculino") Object.assign(novo, { sexo: "masculino", genero: "homem" });
  else if (antigo === "feminino") Object.assign(novo, { sexo: "feminino", genero: "mulher" });
  else {
    novo.sexo = "intersexo";
    delete novo.genero;
  }
  return novo;
}

/** O que forma o personagem (ficha aprovada, rascunho e edição usam os mesmos campos). */
export interface DadosDoPersonagem {
  nome: string;
  /** Sexo biológico. Ausente só em ficha aprovada antes de existir a escolha (a pessoa escolhe pela edição). */
  sexo?: Sexo;
  /** Identidade de gênero (idem). */
  genero?: Genero;
  origem: Origem;
  /** Só com origem "obra". */
  personagem?: string;
  obra?: string;
  /** Chave do personagem (ver `chavePersonagem`): é ela que tem um dono só. */
  chavePersonagem?: string;
  /** Nome do arquivo em dados/imagens/. */
  aparencia: string;
  personalidade: string;
  historia: string;
  cidade: ChaveCidade;
  raca: ChaveRaca;
  idade: number;
  /** Valor ATUAL de cada atributo (começa no inicial da raça e sobe evoluindo). */
  atributos: Atributos;
  /** POTENCIAL: o máximo de cada atributo, sorteado na criação (inicial até 3×). */
  potencial: Atributos;
}

/** Ficha aprovada (coleção "fichas", id = id do usuário). */
export interface Ficha extends DadosDoPersonagem {
  usuario: string;
  aprovadaEm: string;
  aprovadaPor: string;
  /** Mensagem do cartão no 🗂️・arquivo. */
  arquivoMsg?: string;
  /** A aparência de outra obra foi liberada por inatividade (o personagem ficou livre). */
  aparenciaLiberada?: boolean;
  /** Já foi avisada de que, na volta, o personagem estava com outra pessoa. */
  perdidaAvisada?: boolean;
  /** 💎 A raça e o potencial vieram de um roll PAGO (Premium): o personagem novo pode mantê-los (permanentes.ts). */
  pago?: true;
}

export type TipoRascunho = "criacao" | "edicao";
export type StatusRascunho = "preenchendo" | "pendente";

/** Ficha em construção, ou edição de uma aprovada (coleção "rascunhos", id = usuário). */
export interface Rascunho extends Partial<DadosDoPersonagem> {
  usuario: string;
  tipo: TipoRascunho;
  status: StatusRascunho;
  /** Tópico privado onde a pessoa preenche. */
  topico?: string;
  /** Mensagem "tela" do tópico (o bot edita a mesma mensagem a cada passo). */
  tela?: string;
  /** Rolagens de potencial já feitas (até 2), antes de escolher uma. */
  potenciais?: Atributos[];
  /** Etapa que acabou de ser respondida e espera Continuar / Refazer. */
  confirmar?: Etapa;
  /** Partes que a staff pediu para refazer, e o motivo. */
  pendencias?: Parte[];
  motivo?: string;
  /** Cartão no 📥・análise-de-fichas. */
  analise?: string;
  /** Ficha de FILHO (troca de personagem, familia.ts): a vaga assumida. A raça já vem dela. */
  filho?: string;
  /** 💎 Manteve a raça e o potencial pagos do personagem anterior (permanentes.ts): a aprovação marca a ficha como paga. */
  manteve?: true;
  /** 🌠 O Destino de nascimento (chave de DESTINOS; o filho pode herdar o de quem troca). */
  destino?: string;
  /** 🧩 Os 2 Dotes de nascimento escolhidos, e as opções sorteadas pelo potencial (ficam guardadas). */
  dotes?: string[];
  opcoesDeDotes?: string[];
  resorteiosDeDotes?: number;
  criadoEm: string;
}

/** Raça e potencial sorteados: guardados à parte, para nunca se refazerem (nem recomeçando). */
export interface Rolagem {
  raca: ChaveRaca;
  /** Potencial escolhido (uma das rolagens). */
  potencial?: Atributos;
  /** As rolagens de potencial (até 2): ficam guardadas, recomeçar não dá rolagens novas. */
  potenciais?: Atributos[];
  /** O roll de nascimento do Destino e as opções de Dotes: também não se refazem recomeçando. */
  destino?: string;
  opcoesDeDotes?: string[];
  resorteiosDeDotes?: number;
}

/** Personagem de outra obra em uso (coleção "aparencias", id = chave do personagem). */
export interface AparenciaEmUso {
  usuario: string;
  personagem: string;
  obra: string;
  desde: string;
}

// ---------------- Etapas ----------------

// A raça vem primeiro: idade, aparência e o resto dependem dela (pedido do dono, 25/11/2026).
// A origem (OC ou outra obra) vem DEPOIS da imagem: primeiro a arte, depois "de quem é?" (dono, 25/11/2026).
// Sexo e gênero (um capítulo, chave "genero") vêm logo depois do nome: é identidade (pedido do dono, 25/11/2026).
// 🌠 Destino e 🧩 Dotes (30/11/2026) vêm logo depois dos atributos: as opções de Dote saem do potencial sorteado.
export const ETAPAS = ["raca", "atributos", "destino", "dotes", "nome", "genero", "idade", "aparencia", "origem", "textos", "cidade"] as const;
export type Etapa = (typeof ETAPAS)[number];

/** Quantos Dotes a ficha escolhe (os de nascimento). */
export const DOTES_NA_FICHA = 2;
/** O que só o rascunho tem (Destino, Dotes e o tipo: a EDIÇÃO de ficha aprovada não refaz os dois). */
export interface ExtrasDaFicha { destino?: string; dotes?: readonly string[]; tipo?: TipoRascunho }

/** Etapa já respondida? */
export function etapaFeita(r: Partial<DadosDoPersonagem> & ExtrasDaFicha, etapa: Etapa): boolean {
  switch (etapa) {
    case "destino": return r.tipo === "edicao" || !!r.destino;
    case "dotes": return r.tipo === "edicao" || (r.dotes?.length ?? 0) >= DOTES_NA_FICHA;
    case "nome": return !!r.nome;
    case "genero": return !!sexoPorChave(r.sexo) && !!generoPorChave(r.genero);
    case "origem": return r.origem === "oc" || (r.origem === "obra" && !!r.personagem && !!r.chavePersonagem);
    case "aparencia": return !!r.aparencia;
    case "textos": return !!r.personalidade && !!r.historia;
    case "cidade": return !!r.cidade;
    case "raca": return !!r.raca;
    case "idade": return typeof r.idade === "number";
    case "atributos": return !!r.potencial && !!r.atributos;
  }
}

/** Primeira etapa por fazer; null quando tudo está pronto (vai para o resumo). */
export function proximaEtapa(r: Partial<DadosDoPersonagem> & ExtrasDaFicha): Etapa | null {
  return ETAPAS.find((e) => !etapaFeita(r, e)) ?? null;
}

// ---------------- Partes (correção pela staff e edição) ----------------

// Aparência e origem são UMA parte (pedido do dono, 25/11/2026): trocar a imagem pode trocar o
// personagem, e trocar de personagem exige outra imagem. Na criação seguem dois capítulos seguidos.
export const PARTES = ["nome", "genero", "idade", "aparencia", "personalidade", "historia", "cidade"] as const;
export type Parte = (typeof PARTES)[number];

export const ROTULO_DA_PARTE: Record<Parte, { nome: string; emoji: string }> = {
  nome: { nome: "Nome", emoji: "🌸" },
  genero: { nome: "Sexo e gênero", emoji: "🚻" },
  aparencia: { nome: "Aparência e origem", emoji: "🖼️" },
  personalidade: { nome: "Personalidade", emoji: "💭" },
  historia: { nome: "História", emoji: "📜" },
  cidade: { nome: "Cidade", emoji: "🏙️" },
  idade: { nome: "Idade", emoji: "🎂" },
};

/** O que a pessoa pode mudar sozinha numa ficha aprovada (passa pela staff). */
// Sexo e gênero entram: quem tinha ficha antes da escolha existir escolhe por aqui.
export const PARTES_EDITAVEIS: readonly Parte[] = ["nome", "genero", "aparencia", "personalidade", "historia"];

export const ehParte = (p: string): p is Parte => (PARTES as readonly string[]).includes(p);

/** Campos que cada parte apaga quando precisa ser refeita. */
const CAMPOS_DA_PARTE: Record<Parte, (keyof DadosDoPersonagem)[]> = {
  nome: ["nome"],
  genero: ["sexo", "genero"],
  aparencia: ["aparencia", "origem", "personagem", "obra", "chavePersonagem"],
  personalidade: ["personalidade"],
  historia: ["historia"],
  cidade: ["cidade"],
  idade: ["idade"],
};

/** Apaga do rascunho os campos das partes (a pessoa refaz só elas). */
export function limparPartes<T extends Partial<DadosDoPersonagem>>(r: T, partes: readonly Parte[]): T {
  const novo = { ...r };
  for (const p of partes) for (const c of CAMPOS_DA_PARTE[p]) delete novo[c];
  return novo;
}

/** Partes em que a edição difere da ficha aprovada. */
export function partesMudadas(ficha: DadosDoPersonagem, edicao: Partial<DadosDoPersonagem>): Parte[] {
  return PARTES.filter((p) => CAMPOS_DA_PARTE[p].some((c) => JSON.stringify(ficha[c] ?? null) !== JSON.stringify(edicao[c] ?? null)));
}

// ---------------- Validações ----------------

export type Validacao<T> = { ok: true; valor: T } | { ok: false; erro: string };

export const LIMITES = {
  nome: [2, 40],
  personagem: [2, 60],
  obra: [2, 80],
  personalidade: [30, 900],
  historia: [50, 1800],
} as const;

const limpo = (t: string) => t.trim().replace(/[ \t]+/g, " ");

export function validarTexto(campo: keyof typeof LIMITES, rotulo: string, texto: string): Validacao<string> {
  const v = campo === "personalidade" || campo === "historia" ? texto.trim() : limpo(texto);
  const [min, max] = LIMITES[campo];
  if (v.length < min) return { ok: false, erro: `**${rotulo}** precisa ter pelo menos **${min}** caracteres.` };
  if (v.length > max) return { ok: false, erro: `**${rotulo}** passou de **${max}** caracteres (tem ${v.length}).` };
  return { ok: true, valor: v };
}

export function validarIdade(texto: string, chaveRaca: string | undefined): Validacao<number> {
  const raca = racaPorChave(chaveRaca);
  if (!raca) return { ok: false, erro: "Role a raça antes de escolher a idade." };
  const m = /^\s*(\d{1,4})\s*(anos?)?\s*$/i.exec(texto);
  const idade = m ? Number(m[1]) : NaN;
  const [min, max] = raca.idade;
  if (!(idade >= min && idade <= max)) {
    return { ok: false, erro: `Para **${raca.nome}**, a idade é um número de **${min}** a **${max.toLocaleString("pt-BR")}**.` };
  }
  return { ok: true, valor: idade };
}

// ---------------- Personagem de outra obra ----------------
// O que tem dono é o PERSONAGEM, não a obra: Goku do Dragon Ball clássico e Goku do
// Super são a mesma aparência (pedido do dono). A chave tira acento, caixa, o que vem
// entre parênteses e as palavras que só dizem "versão" (jovem, clássico, super...).

const PALAVRAS_DE_VERSAO = new Set([
  "jovem", "crianca", "kid", "young", "adulto", "adulta", "adult", "velho", "velha", "old", "idoso", "idosa",
  "classico", "classica", "classic", "super", "original", "novo", "nova", "new", "mini",
  "versao", "version", "ver", "alt", "forma", "form", "modo", "mode",
]);

const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function chavePersonagem(nome: string): string {
  const base = normalizar(nome).replace(/[([{].*?[)\]}]/g, " ");
  const palavras = base.split(/[^a-z0-9]+/).filter(Boolean);
  const uteis = palavras.filter((p) => !PALAVRAS_DE_VERSAO.has(p));
  return (uteis.length ? uteis : palavras).join(" ");
}

function distancia(a: string, b: string): number {
  const ant = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = ant[0]!;
    ant[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const guardado = ant[j]!;
      ant[j] = Math.min(ant[j]! + 1, ant[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = guardado;
    }
  }
  return ant[b.length]!;
}

/**
 * Duas chaves PODEM ser o mesmo personagem ("goku" e "son goku", "naruto" e "naruto uzumaki",
 * "kakashi" e "kakashi hatake", erro de digitação). Só avisa; quem decide é a staff.
 */
export function parecidos(a: string, b: string): boolean {
  if (a === b) return true;
  const pa = a.split(" ");
  const pb = b.split(" ");
  const [curta, longa] = pa.length <= pb.length ? [pa, pb] : [pb, pa];
  if (curta.every((p) => p.length >= 3 && longa.includes(p))) return true;
  return Math.min(a.length, b.length) >= 5 && distancia(a, b) <= 2;
}
