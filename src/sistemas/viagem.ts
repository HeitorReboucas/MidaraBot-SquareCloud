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
import { SemSaldo, mover } from "./economia.ts";
import { FICHAS } from "./ficha/dados.ts";
import { MOCHILAS, mochilaDe, remover } from "./mochila.ts";

export type Distancia = "perto" | "longe" | "muito";
export type Meio = "trem" | "onibus" | "taxi" | "bicicleta" | "moto" | "carro";
type PorDistancia = Record<Distancia, number | null>;
export interface Transporte { nome: string; emoji: string; publico: boolean; minutos: PorDistancia; custo: PorDistancia; passageiros: number; veiculo?: "bicicleta" | "moto" | "carro" }

/** A tabela aprovada pelo dono (minutos e M¥ por distância; null = não vai). */
export const MEIOS: Record<Meio, Transporte> = {
  trem: { nome: "Trem/metrô", emoji: "🚇", publico: true, minutos: { perto: 10, longe: 20, muito: 35 }, custo: { perto: 40, longe: 300, muito: 600 }, passageiros: 0 },
  onibus: { nome: "Ônibus", emoji: "🚌", publico: true, minutos: { perto: 15, longe: 35, muito: 60 }, custo: { perto: 25, longe: 180, muito: 350 }, passageiros: 0 },
  taxi: { nome: "Táxi", emoji: "🚕", publico: true, minutos: { perto: 8, longe: 25, muito: null }, custo: { perto: 400, longe: 4000, muito: null }, passageiros: 3 },
  bicicleta: { nome: "Bicicleta", emoji: "🚲", publico: false, minutos: { perto: 25, longe: null, muito: null }, custo: { perto: 0, longe: null, muito: null }, passageiros: 0, veiculo: "bicicleta" },
  moto: { nome: "Moto", emoji: "🏍️", publico: false, minutos: { perto: 8, longe: 22, muito: 45 }, custo: { perto: 30, longe: 90, muito: 180 }, passageiros: 1, veiculo: "moto" },
  carro: { nome: "Carro", emoji: "🚗", publico: false, minutos: { perto: 8, longe: 22, muito: 45 }, custo: { perto: 50, longe: 150, muito: 300 }, passageiros: 4, veiculo: "carro" },
};
export const MEIOS_PUBLICOS: Meio[] = ["trem", "onibus", "taxi"];
export const MEIOS_PROPRIOS: Meio[] = ["bicicleta", "moto", "carro"];

const REGIAO: Record<ChaveCidade, "kanto" | "kansai" | "hokkaido"> = { hanazono: "kanto", tokyo: "kanto", yokohama: "kanto", kyoto: "kansai", osaka: "kansai", sapporo: "hokkaido" };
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
export const localDe = (u: string): Local => LOCAIS.pegar(u) ?? { cidade: CIDADE_NATAL };
export const nomeDaCidade = (c: ChaveCidade) => CIDADES.find((x) => x.chave === c)?.nome ?? c;
/** "📍 Em Tokyo" ou "🚆 Indo para Kyoto (chega <t:…:R>)". */
export function ondeEsta(u: string): string {
  const l = localDe(u);
  return l.viagem ? `${MEIOS[l.viagem.meio].emoji} Indo para **${nomeDaCidade(l.viagem.destino)}** (chega <t:${Math.ceil(l.viagem.chega / 1000)}:R>)` : `📍 Em **${nomeDaCidade(l.cidade)}**`;
}

/** Veículos próprios na mochila. */
export const veiculosDe = (u: string): Meio[] => MEIOS_PROPRIOS.filter((m) => mochilaDe(u).itens.some((x) => itemPorId(x.id)?.veiculo === MEIOS[m].veiculo));
export const temPasse = (u: string) => mochilaDe(u).itens.some((x) => x.id === "passe_de_trem");

export type Cotacao = { ok: true; distancia: Distancia; minutos: number; custo: number } | { ok: false; erro: string };
export function cotar(origem: ChaveCidade, destino: ChaveCidade, meio: Meio): Cotacao {
  const d = distancia(origem, destino);
  if (!d) return { ok: false, erro: "Você já está nessa cidade." };
  const t = MEIOS[meio];
  const minutos = t.minutos[d];
  const custo = t.custo[d];
  if (minutos === null || custo === null) return { ok: false, erro: `${t.nome} não vai tão longe (${d === "muito" ? "Sapporo" : "outra região"}).` };
  return { ok: true, distancia: d, minutos, custo };
}

export type Pagamento = "carteira" | "banco" | "passe";
export type Partida = { ok: true; chega: number; viajantes: string[]; custo: number } | { ok: false; erro: string };
class Recusa extends Error {}

/**
 * Parte agora: confere tudo, paga (passagem → caixa da Estação; combustível → reserva; passe gasta 1) e põe o
 * motorista e os passageiros em trânsito. Tudo ou nada.
 */
export function partir(u: string, destino: ChaveCidade, meio: Meio, pagamento: Pagamento, passageiros: string[] = [], agora = Date.now()): Partida {
  const t = MEIOS[meio];
  if (!FICHAS.pegar(u)) return { ok: false, erro: "Você ainda não tem ficha aprovada." };
  const l = localDe(u);
  if (l.viagem) return { ok: false, erro: "Você já está viajando." };
  const c = cotar(l.cidade, destino, meio);
  if (!c.ok) return c;
  if (t.veiculo && !veiculosDe(u).includes(meio)) return { ok: false, erro: `Você não tem ${t.nome.toLowerCase()}.` };
  const extras = [...new Set(passageiros)].filter((p) => p !== u);
  if (extras.length > t.passageiros) return { ok: false, erro: `${t.nome} leva no máximo ${t.passageiros} passageiro(s).` };
  for (const p of extras) {
    const lp = localDe(p);
    if (!FICHAS.pegar(p) || lp.viagem || lp.cidade !== l.cidade) return { ok: false, erro: "Todo passageiro precisa estar na mesma cidade e parado." };
  }
  if (pagamento === "passe" && meio !== "trem") return { ok: false, erro: "O Passe de trem só vale no trem." };
  try {
    return transacao(() => {
      if (pagamento === "passe") {
        const r = remover(mochilaDe(u), "Passe de trem", 1);
        if (!r.ok) throw new Recusa("Você não tem Passe de trem.");
        MOCHILAS.gravar(u, r.mochila);
      } else if (c.custo > 0) {
        const desc = `${t.nome}: ${nomeDaCidade(l.cidade)} → ${nomeDaCidade(destino)}`;
        if (t.publico) mover(`${pagamento}:${u}`, "empresa:estacao", c.custo, "passagem", `Passagem (${desc})`);
        else mover(`${pagamento}:${u}`, "mibank", c.custo, "combustivel", `Combustível (${desc})`);
      }
      const chega = agora + c.minutos * 60 * 1000;
      for (const v of [u, ...extras]) LOCAIS.gravar(v, { cidade: localDe(v).cidade, viagem: { destino, meio, saiu: agora, chega } });
      return { ok: true as const, chega, viajantes: [u, ...extras], custo: pagamento === "passe" ? 0 : c.custo };
    });
  } catch (e) {
    if (e instanceof Recusa || e instanceof SemSaldo) return { ok: false, erro: e.message };
    throw e;
  }
}

/** Quem já chegou (o tempo da viagem acabou): muda a cidade. Devolve quem chegou. */
export function chegadas(agora = Date.now()): string[] {
  const chegaram: string[] = [];
  for (const [u, l] of LOCAIS.todos()) {
    if (!l.viagem || l.viagem.chega > agora) continue;
    LOCAIS.gravar(u, { cidade: l.viagem.destino });
    chegaram.push(u);
  }
  return chegaram;
}

/** A equipe muda alguém de cidade (ou cancela a viagem): chega na hora. */
export const definirCidade = (u: string, cidade: ChaveCidade) => LOCAIS.gravar(u, { cidade });

// ---------------- Cargos de localização ----------------

/** Os cargos `loc_` que essa pessoa deve ter: a cidade e a escola dela (em trânsito, nenhum). */
export function cargosDeLocal(u: string): string[] {
  const l = localDe(u);
  if (l.viagem) return [];
  const nome = nomeDaCidade(l.cidade);
  return [`loc_${l.cidade}`, ...ESCOLAS.filter((e) => e.local === nome).map((e) => `loc_${e.chave}`)];
}

/** Acerta os cargos de localização (de uma pessoa ou de todas com ficha). Devolve quantas mudaram. */
export async function sincronizarLocalizacao(guild: Guild, so?: string[]): Promise<number> {
  const cargos = lerEstado().cargos;
  const todos = [...CIDADES, ...ESCOLAS].map((r) => cargos[`loc_${r.chave}`]).filter((x): x is string => !!x);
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
