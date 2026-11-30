// VIAGEM entre cidades (pedido do dono, 25/11/2026; tabela aprovada). As regras; as telas em viagem-telas.ts.
//
//   - Cada personagem está numa cidade (coleção "localizacao"; sem registro = Hanazono, a cidade natal) e SÓ VÊ
//     a categoria dela: o bot troca o cargo de localização (loc_<cidade>). As escolas seguem a cidade delas
//     (Hanazono mostra a Escola Técnica; Tokyo mostra a Universidade Seiran).
//   - Distância: perto (mesma região: Tokyo/Yokohama/Hanazono; Kyoto/Osaka), longe (Kanto ↔ Kansai), muito
//     longe (qualquer ↔ Sapporo).
//   - Transporte PÚBLICO (trem, ônibus, táxi): só nos canais de transporte (bilheteria no cartão fixado). A
//     passagem vai para o caixa da Estação (empresa). O Passe de trem vale qualquer trecho de trem.
//   - VEÍCULO PRÓPRIO (bicicleta, moto, carro): pelo /celular ou /perfil. Combustível volta para a reserva.
//     Moto leva 1, carro 4 e táxi 3 passageiros (convite no canal, "✅ Embarcar").
//   - A viagem DEMORA minutos reais: em trânsito, nenhuma cidade aparece; ao chegar, o cargo muda sozinho.

import type { Guild } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { CIDADES, ESCOLAS, type ChaveCidade } from "../data/cidades.ts";
import { lerEstado } from "../data/estado.ts";
import { itemPorId } from "../data/itens.ts";
import { descontoDaGaragem, descontoDoHeliponto } from "./casa-efeitos.ts";
import { SemSaldo, mover, saldoDe } from "./economia.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { FICHAS } from "./ficha/dados.ts";
import { MOCHILAS, darDoCatalogo, mochilaDe, remover, semEspaco } from "./mochila.ts";
import { impedimento } from "./necessidades.ts";
import { reajustado, reajustarTabela } from "../data/reajuste.ts";
import { registrarAcao } from "./missoes.ts";
import { efeitoDe } from "./tracos.ts";
import { ehContaAdmin } from "./conta-admin.ts";
import { temEspecial } from "./especiais.ts";
import { consumirAsas, destinoDe, estadoDoDestino } from "./destino.ts";
import { registrarFeito } from "./dotes.ts";
import { PROGRESSO, progressoDe } from "./progresso.ts";

export type Distancia = "perto" | "longe" | "muito";
/** Transporte público ("trem", "onibus", "taxi") ou o MODELO de um veículo próprio (o ID do item). */
export type Meio = string;
type PorDistancia = Record<Distancia, number | null>;
export type Classe = "bicicleta" | "moto" | "carro" | "aeronave";
export interface Transporte {
  nome: string; emoji: string; publico: boolean; minutos: PorDistancia; custo: PorDistancia; passageiros: number;
  classe?: Classe; instantaneo?: boolean; manutencao?: number;
}

/** A tabela aprovada pelo dono para o transporte público (minutos e M¥ por distância; null = não vai). */
const PUBLICOS: Record<string, Transporte> = {
  trem: { nome: "Trem", emoji: "🚇", publico: true, minutos: { perto: 10, longe: 20, muito: 35 }, custo: reajustarTabela({ perto: 40, longe: 300, muito: 600 }), passageiros: 0 },
  onibus: { nome: "Ônibus", emoji: "🚌", publico: true, minutos: { perto: 15, longe: 35, muito: 60 }, custo: reajustarTabela({ perto: 25, longe: 180, muito: 350 }), passageiros: 0 },
  taxi: { nome: "Táxi", emoji: "🚕", publico: true, minutos: { perto: 8, longe: 25, muito: null }, custo: reajustarTabela({ perto: 400, longe: 4000, muito: null }), passageiros: 3 },
};

/** Base de cada classe de veículo próprio (o modelo multiplica pela velocidade e pelo consumo). */
const BASE: Record<Classe, { minutos: PorDistancia; custo: PorDistancia }> = {
  bicicleta: { minutos: { perto: 25, longe: null, muito: null }, custo: reajustarTabela({ perto: 0, longe: null, muito: null }) },
  moto: { minutos: { perto: 8, longe: 22, muito: 45 }, custo: reajustarTabela({ perto: 30, longe: 90, muito: 180 }) },
  carro: { minutos: { perto: 8, longe: 22, muito: 45 }, custo: reajustarTabela({ perto: 50, longe: 150, muito: 300 }) },
  aeronave: { minutos: { perto: 0, longe: 0, muito: 0 }, custo: reajustarTabela({ perto: 0, longe: 0, muito: 0 }) },
};

/**
 * Os MODELOS (pedido do dono, 25/11/2026): cada um muda a velocidade (× no tempo), o consumo (× no
 * combustível), os lugares e o alcance. Aeronave chega NA HORA e paga MANUTENÇÃO toda semana.
 * O ID é o mesmo do item no catálogo ("moto" e "carro" ficaram como Moto urbana e Sedã).
 */
export interface Modelo { nome: string; emoji: string; classe: Classe; velocidade: number; consumo: number; passageiros: number; alcance?: Distancia; manutencao?: number }
export const MODELOS: Record<string, Modelo> = {
  bicicleta: { nome: "Bicicleta", emoji: "🚲", classe: "bicicleta", velocidade: 1, consumo: 0, passageiros: 0 },
  scooter: { nome: "Scooter", emoji: "🛵", classe: "moto", velocidade: 1.25, consumo: 0.6, passageiros: 1, alcance: "longe" },
  moto: { nome: "Moto urbana", emoji: "🏍️", classe: "moto", velocidade: 1, consumo: 1, passageiros: 1 },
  moto_esportiva: { nome: "Moto esportiva", emoji: "🛞", classe: "moto", velocidade: 0.7, consumo: 1.5, passageiros: 1 },
  carro_compacto: { nome: "Carro compacto", emoji: "🚙", classe: "carro", velocidade: 1.1, consumo: 0.8, passageiros: 3 },
  carro: { nome: "Sedã", emoji: "🚗", classe: "carro", velocidade: 1, consumo: 1, passageiros: 4 },
  minivan: { nome: "Minivan", emoji: "🚐", classe: "carro", velocidade: 1.15, consumo: 1.3, passageiros: 6 },
  esportivo_luxo: { nome: "Esportivo de luxo", emoji: "🏎️", classe: "carro", velocidade: 0.6, consumo: 2, passageiros: 2 },
  helicoptero: { nome: "Helicóptero", emoji: "🚁", classe: "aeronave", velocidade: 0, consumo: 0, passageiros: 3, manutencao: reajustado(3000) },
  jato: { nome: "Jato particular", emoji: "🛩️", classe: "aeronave", velocidade: 0, consumo: 0, passageiros: 8, manutencao: reajustado(8000) },
};

const ORDEM: Distancia[] = ["perto", "longe", "muito"];
function transporteDo(m: Modelo): Transporte {
  const b = BASE[m.classe];
  const vai = (d: Distancia) => !m.alcance || ORDEM.indexOf(d) <= ORDEM.indexOf(m.alcance);
  const por = (x: PorDistancia, f: number, arred: number): PorDistancia => Object.fromEntries(ORDEM.map((d) =>
    [d, x[d] === null || !vai(d) ? null : Math.round((x[d]! * f) / arred) * arred])) as PorDistancia;
  return {
    nome: m.nome, emoji: m.emoji, publico: false, passageiros: m.passageiros, classe: m.classe,
    minutos: por(b.minutos, m.velocidade || 1, 1), custo: por(b.custo, m.consumo, 5),
    instantaneo: m.classe === "aeronave", ...(m.manutencao ? { manutencao: m.manutencao } : {}),
  };
}

/** Tudo o que leva gente: o público e cada modelo de veículo. */
export const MEIOS: Record<string, Transporte> = { ...PUBLICOS, ...Object.fromEntries(Object.entries(MODELOS).map(([k, m]) => [k, transporteDo(m)])) };
export const MEIOS_PUBLICOS: Meio[] = Object.keys(PUBLICOS);
export const MEIOS_PROPRIOS: Meio[] = Object.keys(MODELOS);

export const REGIAO: Record<ChaveCidade, "kanto" | "kansai" | "hokkaido"> = { hanazono: "kanto", tokyo: "kanto", yokohama: "kanto", kyoto: "kansai", osaka: "kansai", sapporo: "hokkaido" };
export function distancia(a: ChaveCidade, b: ChaveCidade): Distancia | null {
  if (a === b) return null;
  if (REGIAO[a] === "hokkaido" || REGIAO[b] === "hokkaido") return "muito";
  return REGIAO[a] === REGIAO[b] ? "perto" : "longe";
}

/** Os canais de transporte (onde fica a bilheteria): chave do canal → cidade. */
export const TERMINAIS: Record<string, ChaveCidade> = {
  "hanazono_estação-de-hanazono": "hanazono", "tokyo_estação-de-shibuya": "tokyo", "tokyo_metrô-de-tóquio": "tokyo",
  "yokohama_estação-minato-mirai": "yokohama", "kyoto_terminal-de-ônibus": "kyoto", "osaka_estação-de-umeda": "osaka",
  "osaka_ponto-de-táxi": "osaka", "sapporo_estação-de-sapporo": "sapporo",
};

// ---------------- Onde cada um está ----------------

export interface Local { cidade: ChaveCidade; viagem?: { destino: ChaveCidade; meio: Meio; saiu: number; chega: number } }
export const LOCAIS = colecao<Local>("localizacao");
export const CIDADE_NATAL: ChaveCidade = "hanazono";
/** Sem registro (nunca viajou): a cidade escolhida na ficha (pedido do dono); sem ficha, Hanazono. */
export const localDe = (u: string): Local => LOCAIS.pegar(u) ?? { cidade: FICHAS.pegar(u)?.cidade ?? CIDADE_NATAL };
/** Está nessa cidade agora (parado nela)? A conta de admin está em todas. */
export const estaNaCidade = (u: string, cidade: string): boolean => {
  if (ehContaAdmin(u)) return true;
  const l = localDe(u);
  return !l.viagem && l.cidade === cidade;
};
export const nomeDaCidade = (c: ChaveCidade) => CIDADES.find((x) => x.chave === c)?.nome ?? c;
/** "📍 Em Tokyo" ou "🚆 Indo para Kyoto (chega <t:…:R>)". */
export function ondeEsta(u: string): string {
  const l = localDe(u);
  return l.viagem ? `${MEIOS[l.viagem.meio].emoji} Indo para **${nomeDaCidade(l.viagem.destino)}** (chega <t:${Math.ceil(l.viagem.chega / 1000)}:R>)` : `📍 Em **${nomeDaCidade(l.cidade)}**`;
}

/** Os modelos de veículo que a pessoa tem (na mochila; veículo não ocupa espaço). */
export const veiculosDe = (u: string): Meio[] => MEIOS_PROPRIOS.filter((m) => mochilaDe(u).itens.some((x) => itemPorId(x.id)?.veiculo === m));
export const temPasse = (u: string) => mochilaDe(u).itens.some((x) => x.id === "passe_de_trem");
export const passesDe = (u: string) => mochilaDe(u).itens.find((x) => x.id === "passe_de_trem")?.qtd ?? 0;

/**
 * O Passe de trem se compra na BILHETERIA (pedido do dono, 26/11/2026: a "loja" da estação só vendia ele, ao lado
 * do botão de passagem). Preço que a loja cobrava; o dinheiro vai para o caixa da Estação, como a passagem.
 */
export const PRECO_DO_PASSE = reajustado(345);
export function comprarPasse(u: string, pagamento: "carteira" | "banco"): { ok: true } | { ok: false; erro: string } {
  if (!FICHAS.pegar(u)) return { ok: false, erro: "Você ainda não tem ficha aprovada." };
  try {
    return transacao(() => {
      mover(`${pagamento}:${u}`, "empresa:estacao", PRECO_DO_PASSE, "passagem", "Passe de trem (bilheteria)");
      // A mochila é lida DEPOIS de pagar: a carteira mora nela.
      const antes = mochilaDe(u);
      const r = darDoCatalogo(antes, "passe_de_trem", 1);
      if (!r.ok) throw new Recusa(r.erro);
      const cheia = semEspaco(u, antes, r.mochila);
      if (cheia) throw new Recusa(cheia);
      MOCHILAS.gravar(u, r.mochila);
      return { ok: true as const };
    });
  } catch (e) {
    if (e instanceof Recusa || e instanceof SemSaldo) return { ok: false, erro: e.message };
    throw e;
  }
}

export type Cotacao = { ok: true; distancia: Distancia; minutos: number; custo: number; /** Desconto da Garagem (0 a 1). */ garagem?: number; /** Desconto de Destino e Dotes (0 a 1). */ dotes?: number } | { ok: false; erro: string };
export function cotar(origem: ChaveCidade, destino: ChaveCidade, meio: Meio): Cotacao {
  const d = distancia(origem, destino);
  if (!d) return { ok: false, erro: "Você já está nessa cidade." };
  const t = MEIOS[meio];
  if (!t) return { ok: false, erro: "Esse transporte não existe." };
  const minutos = t.minutos[d];
  const custo = t.custo[d];
  if (minutos === null || custo === null) return { ok: false, erro: `${t.nome} não vai tão longe (${d === "muito" ? "Sapporo" : "outra região"}).` };
  return { ok: true, distancia: d, minutos, custo };
}

// ---------------- Destino e Dotes na viagem (30/11/2026) ----------------
// Descontos na mesma conta SOMAM e não passam de 50%; o que a pessoa já tinha (Garagem, Heliponto) nunca piora.

/** O desconto mais alto a que Destino e Dotes levam uma conta da viagem. */
export const DESCONTO_MAXIMO_DA_VIAGEM = 0.5;
/** Agilidade Natural: bicicleta e moto 20% mais rápidas. */
export const AGILIDADE_NA_VIAGEM = 20;
/** Espírito Aventureiro: XP da primeira chegada do dia numa cidade diferente da anterior. */
export const XP_DA_CHEGADA = 40;
/** A pessoa tem o especial (barato: sem ficha, nem pergunta). */
const tem = (u: string, chave: Parameters<typeof temEspecial>[1]) => !!FICHAS.pegar(u) && temEspecial(u, chave);
/** Soma o desconto dos especiais (0 a 1) ao `base` da casa, até 50%; nunca abaixo do `base`. */
const somarDescontos = (base: number, extra: number) => (extra > 0 ? Math.max(base, Math.min(DESCONTO_MAXIMO_DA_VIAGEM, base + extra)) : base);
/** Desconto dos especiais na passagem (Poliglota −10%, Espírito Aventureiro −10%). */
export const descontoNaPassagem = (u: string) => (tem(u, "passagem_10") ? 0.1 : 0) + (tem(u, "passagem_combustivel_10") ? 0.1 : 0);
/** Desconto dos especiais no combustível (Espírito Aventureiro −10%, Inventivo −15%). */
export const descontoNoCombustivel = (u: string) => (tem(u, "passagem_combustivel_10") ? 0.1 : 0) + (tem(u, "combustivel_15") ? 0.15 : 0);
/** Desconto dos especiais na manutenção das aeronaves (Inventivo −15%, Herdeiro Celeste −50%). */
export const descontoNaManutencao = (u: string) => (tem(u, "combustivel_15") ? 0.15 : 0) + (tem(u, "manutencao_metade") ? 0.5 : 0);
/** As Asas do céu (Herdeiro Celeste) estão guardadas? Só olha; quem gasta é o `partir`. */
export const temAsas = (u: string) => !!FICHAS.pegar(u) && !!estadoDoDestino(u)?.asas && destinoDe(u)?.chave === "herdeiro_celeste";

/**
 * A cotação para ALGUÉM: com o veículo próprio, a 🅿️ Garagem de uma casa onde mora, na cidade de onde sai, dá
 * desconto no combustível (cômodos, src/data/comodos.ts). Destino e Dotes: passagem, combustível e Agilidade Natural.
 */
export function cotarPara(u: string, origem: ChaveCidade, destino: ChaveCidade, meio: Meio): Cotacao {
  const bruta = cotar(origem, destino, meio);
  // Traço da raça (feérico: asas, 20% mais rápido) encurta qualquer viagem que demora; a Agilidade Natural, bicicleta e moto.
  const raca = efeitoDe(u).viagem ?? 0;
  const classe = MEIOS[meio]?.classe;
  const rapido = (classe === "bicicleta" || classe === "moto") && tem(u, "viagem_bike_moto") ? Math.max(raca, Math.min(raca + AGILIDADE_NA_VIAGEM, 75)) : raca;
  const c: Cotacao = bruta.ok && bruta.minutos > 0 && rapido ? { ...bruta, minutos: Math.max(1, Math.round(bruta.minutos * (1 - rapido / 100))) } : bruta;
  if (!c.ok || !c.custo) return c;
  if (MEIOS[meio]?.publico) {
    const d = somarDescontos(0, descontoNaPassagem(u));
    return d ? { ...c, custo: Math.round(c.custo * (1 - d)), dotes: d } : c;
  }
  const garagem = descontoDaGaragem(u, origem);
  const total = somarDescontos(garagem, descontoNoCombustivel(u));
  if (!total) return c;
  return { ...c, custo: Math.round(c.custo * (1 - total)), ...(garagem ? { garagem } : {}), ...(total > garagem ? { dotes: total - garagem } : {}) };
}

/** A manutenção semanal da aeronave de alguém (o 🛬 Heliponto da mansão dá desconto; Destino e Dotes somam, até 50%). */
export const manutencaoDe = (u: string, modelo: Modelo) =>
  Math.round((modelo.manutencao ?? 0) * (1 - somarDescontos(descontoDoHeliponto(u), descontoNaManutencao(u))));

// ---------------- A chegada (Espírito Aventureiro) ----------------

/** id = usuário: a última cidade a que chegou e o dia em que a chegada já deu XP. Sai no reset. */
const CHEGADAS = colecao<{ cidade?: string; dia?: string }>("viagem-chegadas");

/**
 * Chegou numa cidade (rotina, aeronave ou Asas do céu): conta o feito do Espírito Aventureiro (todas as cidades) e, com o
 * especial, a primeira chegada do dia numa cidade diferente da anterior dá +40 XP. Devolve o XP. Nunca falha quem chamou.
 */
export function aoChegar(u: string, cidade: ChaveCidade, agora = Date.now()): number {
  try {
    if (!FICHAS.pegar(u)) return 0;
    registrarFeito(u, "espirito_aventureiro", cidade, CIDADES.length);
    const antes = CHEGADAS.pegar(u) ?? {};
    const hoje = hojeEmBrasilia(new Date(agora)).chave;
    const ganha = antes.dia !== hoje && antes.cidade !== cidade && temEspecial(u, "chegada_xp", agora) ? XP_DA_CHEGADA : 0;
    if (ganha) {
      const p = progressoDe(u);
      PROGRESSO.gravar(u, { ...p, xp: p.xp + ganha });
    }
    CHEGADAS.gravar(u, { cidade, ...(ganha ? { dia: hoje } : antes.dia ? { dia: antes.dia } : {}) });
    return ganha;
  } catch (e) {
    console.error("Chegada:", e);
    return 0;
  }
}

export type Pagamento = "carteira" | "banco" | "passe";
/** `instantaneo`: chegou na hora (aeronave, ou as Asas do céu). */
export type Partida = { ok: true; chega: number; viajantes: string[]; custo: number; instantaneo?: boolean } | { ok: false; erro: string };
class Recusa extends Error {}

/**
 * Parte agora: confere tudo, paga (passagem → caixa da Estação; combustível → reserva; passe gasta 1) e põe o
 * motorista e os passageiros em trânsito. Tudo ou nada.
 */
export function partir(u: string, destino: ChaveCidade, meio: Meio, pagamento: Pagamento, passageiros: string[] = [], agora = Date.now(), emGrupo = false): Partida {
  const t = MEIOS[meio];
  if (!FICHAS.pegar(u)) return { ok: false, erro: "Você ainda não tem ficha aprovada." };
  const l = localDe(u);
  if (l.viagem) return { ok: false, erro: "Você já está viajando." };
  const impede = impedimento(u, "viajar", agora);
  if (impede) return { ok: false, erro: impede };
  const c = cotarPara(u, l.cidade, destino, meio);
  if (!c.ok) return c;
  if (!t) return { ok: false, erro: "Esse transporte não existe." };
  if (!t.publico && !veiculosDe(u).includes(meio)) return { ok: false, erro: `Você não tem ${t.nome.toLowerCase()}.` };
  if (t.manutencao && parado(u, meio)) return { ok: false, erro: `${t.nome} está parado: pague a manutenção da semana (${manutencaoDe(u, MODELOS[meio]!).toLocaleString("pt-BR")} M¥).` };
  const extras = [...new Set(passageiros)].filter((p) => p !== u);
  if (extras.length > t.passageiros) return { ok: false, erro: `${t.nome} leva no máximo ${t.passageiros} passageiro(s).` };
  for (const p of extras) {
    const lp = localDe(p);
    if (!FICHAS.pegar(p) || lp.viagem || lp.cidade !== l.cidade) return { ok: false, erro: "Todo passageiro precisa estar na mesma cidade e parado." };
  }
  if (pagamento === "passe" && meio !== "trem") return { ok: false, erro: "O Passe de trem só vale no trem." };
  try {
    const r = transacao(() => {
      if (pagamento === "passe") {
        const r = remover(mochilaDe(u), "Passe de trem", 1);
        if (!r.ok) throw new Recusa("Você não tem Passe de trem.");
        MOCHILAS.gravar(u, r.mochila);
      } else if (c.custo > 0) {
        const desc = `${t.nome}: ${nomeDaCidade(l.cidade)} → ${nomeDaCidade(destino)}`;
        if (t.publico) mover(`${pagamento}:${u}`, "empresa:estacao", c.custo, "passagem", `Passagem (${desc})`);
        else mover(`${pagamento}:${u}`, "mibank", c.custo, "combustivel", `Combustível (${desc})`);
      }
      // Aeronave: chega na hora (sem trânsito). As Asas do céu (Herdeiro Celeste) também, na viagem sem passageiros.
      const instantaneo = !!t.instantaneo || (!extras.length && !emGrupo && consumirAsas(u));
      const chega = instantaneo ? agora : agora + c.minutos * 60 * 1000;
      for (const v of [u, ...extras]) LOCAIS.gravar(v, instantaneo ? { cidade: destino } : { cidade: localDe(v).cidade, viagem: { destino, meio, saiu: agora, chega } });
      registrarAcao(u, "viagem", 1, agora);
      return { ok: true as const, chega, viajantes: [u, ...extras], custo: pagamento === "passe" ? 0 : c.custo, ...(instantaneo ? { instantaneo } : {}) };
    });
    if (r.instantaneo) for (const v of r.viajantes) aoChegar(v, destino, agora);
    return r;
  } catch (e) {
    if (e instanceof Recusa || e instanceof SemSaldo) return { ok: false, erro: e.message };
    throw e;
  }
}

/** Quantos cabem num grupo de trem ou ônibus (quem abre + os convidados). */
export const GRUPO_MAXIMO = 8;
/** Trem e ônibus aceitam grupo (cada um paga a sua); o táxi é um carro só (carona, quem chama paga). */
export const aceitaGrupo = (meio: Meio) => meio === "trem" || meio === "onibus";

/**
 * VIAGEM EM GRUPO no transporte público (pedido do dono, 27/11/2026: "viajar de trem ou ônibus junto com amigo se todos
 * tiverem as passagens"): quem abre paga a dele e cada um que entrou paga a SUA (carteira, conta ou Passe, escolhido ao
 * entrar). Quem não pode (sem saldo, sem passe, em outra cidade, viajando, impedido) FICA, e o resto parte junto. A
 * cobrança de todos é uma transação só.
 */
export function partirEmGrupo(u: string, destino: ChaveCidade, meio: Meio, pagamento: Pagamento, membros: readonly { u: string; pagamento: Pagamento }[], agora = Date.now()): Partida & { ficaram?: string[] } {
  const t = MEIOS[meio];
  if (!t || !aceitaGrupo(meio)) return { ok: false, erro: "Grupo é só no trem e no ônibus." };
  const l = localDe(u);
  const c = cotarPara(u, l.cidade, destino, meio);
  if (!c.ok) return c;
  // Quem dá para levar: na mesma cidade, parado, sem impedimento e com como pagar (conferido antes; a transação cobra).
  const podePagar = (x: string, pg: Pagamento) => {
    if (pg === "passe") return meio === "trem" && passesDe(x) > 0;
    const cx = cotarPara(x, l.cidade, destino, meio);
    return cx.ok && saldoDe(`${pg}:${x}`) >= cx.custo;
  };
  const vao: { u: string; pagamento: Pagamento }[] = [];
  const ficaram: string[] = [];
  for (const m of membros.filter((x) => x.u !== u).slice(0, GRUPO_MAXIMO - 1)) {
    const lm = localDe(m.u);
    const ok = FICHAS.pegar(m.u) && !lm.viagem && lm.cidade === l.cidade && !impedimento(m.u, "viajar", agora) && podePagar(m.u, m.pagamento);
    if (ok) vao.push(m);
    else ficaram.push(m.u);
  }
  // Em grupo, as Asas do céu não valem (é viagem com mais gente): o grupo chega junto.
  const r = partir(u, destino, meio, pagamento, [], agora, vao.length > 0);
  if (!r.ok) return r;
  try {
    transacao(() => {
      for (const m of vao) {
        if (m.pagamento === "passe") {
          const x = remover(mochilaDe(m.u), "Passe de trem", 1);
          if (!x.ok) throw new Recusa(`${FICHAS.pegar(m.u)?.nome ?? "Alguém"} não tem mais Passe de trem.`);
          MOCHILAS.gravar(m.u, x.mochila);
        } else {
          const cx = cotarPara(m.u, l.cidade, destino, meio);
          if (cx.ok && cx.custo > 0) mover(`${m.pagamento}:${m.u}`, "empresa:estacao", cx.custo, "passagem", `Passagem (${t.nome}: ${nomeDaCidade(l.cidade)} → ${nomeDaCidade(destino)}, em grupo)`);
        }
        LOCAIS.gravar(m.u, { cidade: l.cidade, viagem: { destino, meio, saiu: agora, chega: r.chega } });
        registrarAcao(m.u, "viagem", 1, agora);
      }
    });
  } catch (e) {
    // A de quem abriu já foi; os outros ficam (o saldo mudou entre a conferência e a cobrança).
    if (e instanceof Recusa || e instanceof SemSaldo) return { ...r, ficaram: [...ficaram, ...vao.map((m) => m.u)] };
    throw e;
  }
  return { ...r, viajantes: [u, ...vao.map((m) => m.u)], ficaram };
}

/** Quem já chegou (o tempo da viagem acabou): muda a cidade. Devolve quem chegou. */
export function chegadas(agora = Date.now()): string[] {
  const chegaram: string[] = [];
  for (const [u, l] of LOCAIS.todos()) {
    if (!l.viagem || l.viagem.chega > agora) continue;
    LOCAIS.gravar(u, { cidade: l.viagem.destino });
    aoChegar(u, l.viagem.destino, agora);
    chegaram.push(u);
  }
  return chegaram;
}

/** A equipe muda alguém de cidade (ou cancela a viagem): chega na hora. */
export const definirCidade = (u: string, cidade: ChaveCidade) => LOCAIS.gravar(u, { cidade });

// ---------------- Manutenção semanal das aeronaves (pedido do dono) ----------------
// Toda semana (segunda, Brasília) sai da CONTA do dono para a reserva. Sem saldo, a aeronave fica PARADA até
// pagar (botão na tela de viajar). A semana da compra é de graça.

export const MANUTENCOES = colecao<{ semana: string; parado: boolean }>("manutencoes");
const DIA_MS = 24 * 60 * 60 * 1000;
export function semanaDe(agora = Date.now()): string {
  const d = hojeEmBrasilia(new Date(agora));
  return String(Math.floor((Math.floor(Date.UTC(d.ano, d.mes - 1, d.dia) / DIA_MS) + 3) / 7));
}
export const parado = (u: string, modelo: string) => MANUTENCOES.pegar(`${u}:${modelo}`)?.parado ?? false;

/** Cobra a semana de quem tem aeronave (uma vez por semana). Devolve quantas ficaram paradas. */
export function cobrarManutencoes(agora = Date.now()): number {
  const semana = semanaDe(agora);
  let paradas = 0;
  for (const [u, m] of MOCHILAS.todos()) {
    for (const x of m.itens) {
      const modelo = x.id ? MODELOS[x.id] : undefined;
      if (!modelo?.manutencao) continue;
      const id = `${u}:${x.id}`;
      const reg = MANUTENCOES.pegar(id);
      if (!reg) { MANUTENCOES.gravar(id, { semana, parado: false }); continue; }
      if (reg.semana === semana) continue;
      try {
        mover(`banco:${u}`, "mibank", manutencaoDe(u, modelo), "manutencao", `Manutenção da semana: ${modelo.nome}`);
        MANUTENCOES.gravar(id, { semana, parado: false });
      } catch (e) {
        if (!(e instanceof SemSaldo)) throw e;
        MANUTENCOES.gravar(id, { semana, parado: true });
        paradas++;
      }
    }
  }
  return paradas;
}

/** Paga a manutenção atrasada e libera a aeronave. */
export function pagarManutencao(u: string, modelo: string, agora = Date.now()): { ok: true } | { ok: false; erro: string } {
  const m = MODELOS[modelo];
  if (!m?.manutencao || !parado(u, modelo)) return { ok: false, erro: "Não há manutenção pendente." };
  try {
    mover(`banco:${u}`, "mibank", manutencaoDe(u, m), "manutencao", `Manutenção atrasada: ${m.nome}`);
  } catch (e) {
    if (e instanceof SemSaldo) return { ok: false, erro: `Saldo insuficiente na conta (a manutenção é ${manutencaoDe(u, m).toLocaleString("pt-BR")} M¥).` };
    throw e;
  }
  MANUTENCOES.gravar(`${u}:${modelo}`, { semana: semanaDe(agora), parado: false });
  return { ok: true };
}

// ---------------- Cargos de localização ----------------

/** Os cargos `loc_` que essa pessoa deve ter: a cidade e a escola dela (em trânsito, nenhum). */
export function cargosDeLocal(u: string): string[] {
  const l = localDe(u);
  // Em trânsito: nenhuma cidade, só o 🚆 Em viagem (a categoria do chat da viagem).
  if (l.viagem) return ["em_viagem"];
  const nome = nomeDaCidade(l.cidade);
  return [`loc_${l.cidade}`, ...ESCOLAS.filter((e) => e.local === nome).map((e) => `loc_${e.chave}`)];
}

/** Acerta os cargos de localização (de uma pessoa ou de todas com ficha). Devolve quantas mudaram. */
export async function sincronizarLocalizacao(guild: Guild, so?: string[]): Promise<number> {
  const cargos = lerEstado().cargos;
  const todos = [...[...CIDADES, ...ESCOLAS].map((r) => cargos[`loc_${r.chave}`]), cargos.em_viagem].filter((x): x is string => !!x);
  let mudou = 0;
  for (const u of so ?? FICHAS.todos().map(([x]) => x)) {
    const membro = await guild.members.fetch(u).catch(() => null);
    if (!membro) continue;
    const deve = new Set(cargosDeLocal(u).map((k) => cargos[k]).filter((x): x is string => !!x));
    const tirar = todos.filter((id) => !deve.has(id) && membro.roles.cache.has(id));
    const por = [...deve].filter((id) => !membro.roles.cache.has(id));
    if (!tirar.length && !por.length) continue;
    if (tirar.length) await membro.roles.remove(tirar, "Viagem: saiu da cidade").catch((e) => console.error("Localização:", e));
    if (por.length) await membro.roles.add(por, "Viagem: chegou na cidade").catch((e) => console.error("Localização:", e));
    mudou++;
  }
  return mudou;
}

/** O canal "<região>_<lugar>" é de uma região que a pessoa enxerga agora (a cidade onde está, ou a escola dessa cidade)?
 *  Serve para não marcar (#canal) um lugar que ela vê como "canal trancado". */
export function enxergaCanal(u: string, chave: string): boolean {
  if (ehContaAdmin(u)) return true;
  const l = localDe(u);
  if (l.viagem) return false;
  const regiao = chave.split("_")[0];
  if (regiao === l.cidade) return true;
  const escola = ESCOLAS.find((x) => x.chave === regiao);
  return !!escola && CIDADES.find((c) => c.nome === escola.local)?.chave === l.cidade;
}
