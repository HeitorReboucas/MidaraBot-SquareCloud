// ⚔️ Condições, elementos e reações do combate (docs/combate/regras-do-combate.md §4.2 e §7; aprovados em §E das regras de
// balanceamento). Só dados: quem aplica e lê é o motor (src/sistemas/luta-efeitos.ts). Número novo de efeito entra AQUI.

import type { ChaveAtributo } from "./racas.ts";

export type Condicao =
  // elementais
  | "molhado" | "queimando" | "congelado" | "eletrizado" | "enraizado"
  // corpo a corpo
  | "agarrado" | "derrubado" | "desarmado" | "sangrando"
  // gerais
  | "envenenado" | "atordoado" | "lento" | "cego" | "silenciado" | "fraco" | "amedrontado" | "confuso" | "encantado" | "marcado" | "exausto"
  // buffs
  | "fortalecido" | "acelerado" | "protegido" | "regenerando" | "focado" | "oculto" | "inspirado"
  // estados das reações (não contam entre as 26)
  | "eletrocarregado" | "supercondutor";

/** renova = volta à duração cheia ・ soma = +1 pilha (até o teto) e renova ・ nao = quem já tem, fica como está. */
export type Acumulo = "renova" | "soma" | "nao";

export interface DadosDaCondicao {
  nome: string;
  emoji: string;
  efeito: string;
  /** Turnos do alvo (conta no começo da vez dele). null = até uma ação/condição tirar. */
  duracao: number | null;
  acumulo: Acumulo;
  teto?: number;
  /** Atributo que resiste (d20 + atributo ≥ CD). Sem ele, não se resiste. */
  resiste?: ChaveAtributo;
  /** Dano no começo da vez dele (por pilha); negativo = cura. */
  porTurno?: number;
  /** PA a mais ou a menos no turno (`zeraPa`: perde todos). */
  pa?: number;
  zeraPa?: boolean;
  /** No acerto de quem TEM a condição. */
  acerto?: number;
  /** Na Defesa / Esquiva de quem tem (contra quem ataca). */
  defesa?: number;
  esquiva?: number;
  /** No acerto de quem ATACA quem tem a condição. */
  acertoContra?: number;
  /** No dano que quem tem causa. */
  dano?: number;
  /** Não anda. */
  parado?: boolean;
  /** Cada casa custa isto a mais. */
  andarCusta?: number;
  /** Sem feitiço. */
  semFeitico?: boolean;
  buff?: boolean;
}

export const CONDICOES: Record<Condicao, DadosDaCondicao> = {
  molhado: { nome: "Molhado", emoji: "rp:cond_molhado", efeito: "marca de Água: o Raio vira rp:cond_eletrocarregado Eletrocarregado", duracao: 2, acumulo: "renova" },
  queimando: { nome: "Queimando", emoji: "rp:cond_queimando", efeito: "3 de dano por turno (até 3 pilhas); Molhado apaga", duracao: 2, acumulo: "soma", teto: 3, resiste: "corpo", porTurno: 3 },
  congelado: { nome: "Congelado", emoji: "rp:cond_congelado", efeito: "perde o PA do turno", duracao: 1, acumulo: "nao", resiste: "destreza", zeraPa: true },
  eletrizado: { nome: "Eletrizado", emoji: "rp:cond_eletrizado", efeito: "−1 PA", duracao: 1, acumulo: "nao", resiste: "corpo", pa: -1 },
  enraizado: { nome: "Enraizado", emoji: "rp:cond_enraizado", efeito: "não anda", duracao: 2, acumulo: "renova", resiste: "corpo", parado: true },
  agarrado: { nome: "Agarrado", emoji: "rp:cond_agarrado", efeito: "não anda; −2 no acerto contra quem agarra (1 PA: soltar-se)", duracao: null, acumulo: "nao", resiste: "corpo", parado: true },
  derrubado: { nome: "Derrubado", emoji: "rp:cond_derrubado", efeito: "−2 Esquiva; corpo a corpo contra ele +2 (1 PA: levantar)", duracao: null, acumulo: "nao", resiste: "destreza", esquiva: -2, acertoContra: 2 },
  desarmado: { nome: "Desarmado", emoji: "rp:cond_desarmado", efeito: "a arma caiu (1 PA pegar)", duracao: null, acumulo: "nao", resiste: "destreza" },
  sangrando: { nome: "Sangrando", emoji: "rp:cond_sangrando", efeito: "2 de dano por turno (até 3 pilhas)", duracao: 3, acumulo: "soma", teto: 3, resiste: "corpo", porTurno: 2 },
  envenenado: { nome: "Envenenado", emoji: "rp:cond_envenenado", efeito: "3 de dano por turno (até 2 pilhas) e cura pela metade", duracao: 3, acumulo: "soma", teto: 2, resiste: "corpo", porTurno: 3 },
  atordoado: { nome: "Atordoado", emoji: "rp:cond_atordoado", efeito: "−2 PA", duracao: 1, acumulo: "nao", resiste: "corpo", pa: -2 },
  lento: { nome: "Lento", emoji: "rp:cond_lento", efeito: "andar custa +1 PA", duracao: 2, acumulo: "renova", resiste: "destreza", andarCusta: 1 },
  cego: { nome: "Cego", emoji: "rp:cond_cego", efeito: "−5 no acerto; feitiço só em si", duracao: 1, acumulo: "renova", resiste: "mental", acerto: -5 },
  silenciado: { nome: "Silenciado", emoji: "rp:cond_silenciado", efeito: "sem feitiço", duracao: 1, acumulo: "renova", resiste: "mental", semFeitico: true },
  fraco: { nome: "Fraco", emoji: "rp:cond_fraco", efeito: "dano −3", duracao: 2, acumulo: "renova", resiste: "corpo", dano: -3 },
  amedrontado: { nome: "Amedrontado", emoji: "rp:cond_amedrontado", efeito: "não chega perto de quem assustou; −2 no acerto nele", duracao: 2, acumulo: "renova", resiste: "mental" },
  confuso: { nome: "Confuso", emoji: "rp:cond_confuso", efeito: "30% de chance da ação se perder", duracao: 1, acumulo: "renova", resiste: "mental" },
  encantado: { nome: "Encantado", emoji: "rp:cond_encantado", efeito: "não ataca quem encantou (1 vez por luta por alvo)", duracao: 1, acumulo: "nao", resiste: "social" },
  marcado: { nome: "Marcado", emoji: "rp:cond_marcado", efeito: "+2 no acerto de todos contra ele", duracao: 2, acumulo: "renova", acertoContra: 2 },
  exausto: { nome: "Exausto", emoji: "rp:cond_exausto", efeito: "−1 PA (o corpo sem energia)", duracao: null, acumulo: "nao", pa: -1 },
  fortalecido: { nome: "Fortalecido", emoji: "rp:cond_fortalecido", efeito: "dano +3", duracao: 2, acumulo: "renova", dano: 3, buff: true },
  acelerado: { nome: "Acelerado", emoji: "rp:cond_acelerado", efeito: "+1 PA", duracao: 1, acumulo: "nao", pa: 1, buff: true },
  protegido: { nome: "Protegido", emoji: "rp:cond_protegido", efeito: "+2 Defesa e +2 Esquiva", duracao: 2, acumulo: "renova", defesa: 2, esquiva: 2, buff: true },
  regenerando: { nome: "Regenerando", emoji: "rp:cond_regenerando", efeito: "cura 4 por turno", duracao: 3, acumulo: "renova", porTurno: -4, buff: true },
  focado: { nome: "Focado", emoji: "rp:cond_focado", efeito: "+2 no acerto", duracao: 1, acumulo: "renova", acerto: 2, buff: true },
  oculto: { nome: "Oculto", emoji: "rp:cond_oculto", efeito: "não pode ser alvo de longe até agir", duracao: null, acumulo: "nao", buff: true },
  inspirado: { nome: "Inspirado", emoji: "rp:cond_inspirado", efeito: "+1 nas resistências; aliados vizinhos +1 no acerto", duracao: 2, acumulo: "renova", buff: true },
  eletrocarregado: { nome: "Eletrocarregado", emoji: "rp:cond_eletrocarregado", efeito: "4 de dano por turno", duracao: 2, acumulo: "renova", porTurno: 4 },
  supercondutor: { nome: "Supercondutor", emoji: "rp:cond_supercondutor", efeito: "−3 Defesa", duracao: 2, acumulo: "renova", defesa: -3 },
};

/** Inspirado: +1 nas resistências. Confuso: a chance da ação se perder. Envenenado: cura pela metade. */
export const RESISTENCIA_INSPIRADO = 1;
export const CHANCE_DE_CONFUSAO = 0.3;
export const CURA_ENVENENADO = 0.5;
/** Amedrontado: −2 no acerto em quem assustou. Agarrado: −2 no acerto contra quem agarra. */
export const ACERTO_AMEDRONTADO = -2;
export const ACERTO_AGARRADO = -2;

export type Elemento = "fogo" | "agua" | "raio" | "gelo" | "vento" | "terra" | "natureza" | "luz" | "sombra";
export const ELEMENTOS: Record<Elemento, { nome: string; emoji: string }> = {
  fogo: { nome: "Fogo", emoji: "rp:elem_fogo" }, agua: { nome: "Água", emoji: "rp:elem_agua" }, raio: { nome: "Raio", emoji: "rp:elem_raio" },
  gelo: { nome: "Gelo", emoji: "rp:elem_gelo" }, vento: { nome: "Vento", emoji: "rp:elem_vento" }, terra: { nome: "Terra", emoji: "rp:elem_terra" },
  natureza: { nome: "Natureza", emoji: "rp:elem_natureza" }, luz: { nome: "Luz", emoji: "rp:elem_luz" }, sombra: { nome: "Sombra", emoji: "rp:elem_sombra" },
};
/** A marca do elemento no alvo dura isto (turnos do alvo). */
export const TURNOS_DA_MARCA = 2;

export type Reacao =
  | "vaporizar" | "derreter" | "sobrecarga" | "eletrocarregado" | "congelar" | "estilhacar" | "supercondutor" | "dispersar"
  | "cristalizar" | "incendiar" | "florescer" | "eclipse";

export const REACOES: Record<Reacao, { nome: string; emoji: string; efeito: string }> = {
  vaporizar: { nome: "Vaporizar", emoji: "♨️", efeito: "dano do golpe × 1,5" },
  derreter: { nome: "Derreter", emoji: "🫠", efeito: "Fogo sobre Gelo × 2; Gelo sobre Fogo × 1,5" },
  sobrecarga: { nome: "Sobrecarga", emoji: "💥", efeito: "explosão em volta e empurra 1 casa" },
  eletrocarregado: { nome: "Eletrocarregado", emoji: "rp:cond_eletrocarregado", efeito: "4 por turno, passa a molhados encostados e pela água" },
  congelar: { nome: "Congelar", emoji: "🧊", efeito: "Congelado 1 turno" },
  estilhacar: { nome: "Estilhaçar", emoji: "💎", efeito: "golpe pesado no Congelado: +8 de dano" },
  supercondutor: { nome: "Supercondutor", emoji: "rp:cond_supercondutor", efeito: "−3 Defesa por 2 turnos" },
  dispersar: { nome: "Dispersar", emoji: "🌀", efeito: "a marca passa para até 3 vizinhos" },
  cristalizar: { nome: "Cristalizar", emoji: "🛡️", efeito: "escudo para quem fez" },
  incendiar: { nome: "Incendiar", emoji: "🔥", efeito: "Queimando; o que queima no mapa pega fogo" },
  florescer: { nome: "Florescer", emoji: "🌸", efeito: "semente: o próximo golpe explode" },
  eclipse: { nome: "Eclipse", emoji: "🌗", efeito: "Cego e Silenciado 1 turno" },
};

/** Números das reações (§4.2). `foco` = o Foco de quem fez; ÷ DIVISOR_DO_FOCO como toda magia. */
export const NUMEROS_DAS_REACOES = {
  vaporizar: 1.5, derreterFogo: 2, derreterGelo: 1.5,
  sobrecargaBase: 6, estilhacar: 8, supercondutorDefesa: -3, cristalizarBase: 6, florescerBase: 6,
  /** Reação em cadeia: no máximo tantos alvos. */
  alvos: 3,
  /** Fogo no chão: dano a quem está nele ou encostado, por turno, e quantos turnos dura. */
  fogoNoChao: 3, turnosDoFogo: 3, turnosDoEscudo: 2,
  /** CD das condições que a reação põe: 10 + isto + ⌊Foco ÷ 5⌋. */
  cdExtra: 2,
} as const;

/** Objetos do mapa que pegam fogo (Incendiar). */
export const OBJETOS_QUE_QUEIMAM = new Set(["banco", "arbusto", "piquenique", "mesa", "cadeira", "prateleira", "barraca", "guardasol", "vaso", "lixeira"]);
