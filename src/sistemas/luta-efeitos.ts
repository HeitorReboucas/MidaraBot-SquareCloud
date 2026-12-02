// ⚔️ Condições e reações elementais no motor da luta (fase 2; docs/combate/regras-do-combate.md §4.2 e §7). Puro como o luta.ts:
// mexe na luta que recebe (já é uma cópia) e devolve as linhas do log. Quem chama: o motor (começo do turno, andar, golpe) e,
// nas próximas fases, os feitiços e as técnicas (`aplicarCondicao`, `aplicarElemento`).

import {
  ACERTO_AGARRADO, ACERTO_AMEDRONTADO, CONDICOES, CURA_ENVENENADO, ELEMENTOS, NUMEROS_DAS_REACOES as N, OBJETOS_QUE_QUEIMAM,
  REACOES, RESISTENCIA_INSPIRADO, TURNOS_DA_MARCA, type Condicao, type Elemento, type Reacao,
} from "../data/condicoes.ts";
import { DEFESA_BASE, DIVISOR_DO_FOCO } from "../data/combate.ts";
import { casasDo, type MapaDoCanal } from "../data/mapas.ts";
import type { ChaveAtributo } from "../data/racas.ts";
import type { Dado, Luta, Lutador } from "./luta.ts";

export interface EstadoDaCondicao { turnos: number | null; pilhas: number; de?: string; cd?: number }

const dist = (a: { col: number; lin: number }, b: { col: number; lin: number }) => Math.max(Math.abs(a.col - b.col), Math.abs(a.lin - b.lin));
export const tem = (x: Lutador, c: Condicao) => !!x.cond?.[c];
/** Soma de um modificador de todas as condições de `x`. */
const somar = (x: Lutador, campo: "pa" | "acerto" | "defesa" | "esquiva" | "acertoContra" | "dano" | "andarCusta") =>
  Object.keys(x.cond ?? {}).reduce((s, c) => s + (CONDICOES[c as Condicao][campo] ?? 0), 0);

/** O que aparece na arena: os ícones das condições e a marca. */
export function iconesDe(x: Lutador): string {
  const cs = Object.entries(x.cond ?? {}).map(([c, e]) => `${CONDICOES[c as Condicao].emoji}${e!.pilhas > 1 ? `×${e!.pilhas}` : ""}`);
  if (x.marca && x.marca.elemento !== "agua") cs.unshift(`${ELEMENTOS[x.marca.elemento].emoji} marca`);
  if (x.escudo) cs.push(`🔰${x.escudo.pontos}`);
  if (x.semente) cs.push("🌱");
  return cs.join(" ");
}

/** Os selos da imagem (arena e cartões): a marca do elemento, as condições, o 🔰 escudo e a 🌱 semente, sem números. */
export function selosDe(x: Lutador): string[] {
  return [
    ...(x.marca && x.marca.elemento !== "agua" ? [ELEMENTOS[x.marca.elemento].emoji] : []),
    ...Object.keys(x.cond ?? {}).map((c) => CONDICOES[c as Condicao].emoji),
    ...(x.escudo ? ["🔰"] : []),
    ...(x.semente ? ["🌱"] : []),
  ];
}

// ---------------- Modificadores (o motor lê daqui) ----------------

/** PA do turno pelas condições (Congelado zera). */
export function paDoTurno(x: Lutador): number {
  if (Object.keys(x.cond ?? {}).some((c) => CONDICOES[c as Condicao].zeraPa)) return 0;
  return Math.max(0, x.paMax + somar(x, "pa"));
}
export const parado = (x: Lutador) => Object.keys(x.cond ?? {}).some((c) => CONDICOES[c as Condicao].parado);
export const custoExtraDeAndar = (x: Lutador) => somar(x, "andarCusta");
export const danoExtraDe = (x: Lutador) => somar(x, "dano");
export const semFeitico = (x: Lutador) => Object.keys(x.cond ?? {}).some((c) => CONDICOES[c as Condicao].semFeitico);

/** Bônus no acerto de `a` contra `b`. */
export function acertoDe(a: Lutador, b: Lutador, corpoACorpo: boolean): number {
  let s = somar(a, "acerto") + somar(b, "acertoContra");
  if (!corpoACorpo && tem(b, "derrubado")) s -= CONDICOES.derrubado.acertoContra ?? 0; // o +2 é só corpo a corpo
  if (a.cond?.amedrontado?.de === b.u) s += ACERTO_AMEDRONTADO;
  if (a.cond?.agarrado?.de === b.u) s += ACERTO_AGARRADO;
  return s;
}

/** A defesa de `b` (o número que o d20 + acerto precisa passar, sem o DEFESA_BASE). */
export function defesaDe(b: Lutador, bloqueia: boolean, defendendo: number): number {
  return (bloqueia ? b.status.defesa + somar(b, "defesa") : b.status.esquiva + somar(b, "esquiva")) + defendendo;
}

/** Por que `a` não pode mirar `b` (Encantado, Oculto de longe), ou null. */
export function naoMira(a: Lutador, b: Lutador, corpoACorpo: boolean): string | null {
  if (a.cond?.encantado?.de === b.u) return `💘 Encantado(a) por **${b.nome}**: não dá para atacar.`;
  if (!corpoACorpo && tem(b, "oculto")) return `🫥 **${b.nome}** está oculto(a): só de perto.`;
  return null;
}

/** Amedrontado não chega mais perto de quem assustou. */
export function medoImpede(x: Lutador, l: Luta, col: number, lin: number): string | null {
  const de = x.cond?.amedrontado?.de;
  const quem = de ? l.lutadores.find((y) => y.u === de) : null;
  if (quem && dist({ col, lin }, quem) < dist(x, quem)) return `😨 Com medo de **${quem.nome}**: não chega mais perto.`;
  return null;
}

// ---------------- Pôr e tirar condições ----------------

/** CD de uma reação/feitiço de quem tem esse Foco. */
export const cdDoFoco = (foco: number) => DEFESA_BASE + N.cdExtra + Math.floor(foco / 5);

/** Resistiu? d20 + atributo (+1 se Inspirado) ≥ CD. */
function resistiu(x: Lutador, atributo: ChaveAtributo, cd: number, dado: Dado): { ok: boolean; conta: string } {
  const d = dado();
  const t = d + (x.atributos?.[atributo] ?? 0) + (tem(x, "inspirado") ? RESISTENCIA_INSPIRADO : 0);
  return { ok: t >= cd, conta: `🎲 ${d} → ${t} contra CD ${cd}` };
}

/** Põe a condição (com teste de resistência se tem `cd` e a condição resiste). Molhado = a marca de Água (e apaga o fogo). */
export function aplicarCondicao(
  l: Luta, x: Lutador, c: Condicao, o: { dado: Dado; cd?: number; de?: string; turnos?: number | null } ,
): string[] {
  const d = CONDICOES[c];
  if (c === "encantado" && o.de && x.encantadoPor?.includes(o.de)) return [`💘 **${x.nome}** já foi encantado(a) por essa pessoa nesta luta.`];
  if (o.cd !== undefined && d.resiste) {
    const r = resistiu(x, d.resiste, o.cd, o.dado);
    if (r.ok) return [`${d.emoji} **${x.nome}** resistiu a ${d.nome} (${r.conta}).`];
  }
  if (c === "molhado") {
    x.marca = { elemento: "agua", turnos: TURNOS_DA_MARCA };
    const apagou = tem(x, "queimando");
    if (x.cond) delete x.cond.queimando;
    return [`💧 **${x.nome}** ficou Molhado(a)${apagou ? " e o fogo apagou" : ""}.`];
  }
  x.cond ??= {};
  const ja = x.cond[c];
  const turnos = o.turnos !== undefined ? o.turnos : d.duracao;
  if (ja && d.acumulo === "nao") return [];
  const pilhas = ja && d.acumulo === "soma" ? Math.min(d.teto ?? 1, ja.pilhas + 1) : 1;
  x.cond[c] = { turnos, pilhas, ...(o.de ? { de: o.de } : {}), ...(o.cd !== undefined ? { cd: o.cd } : {}) };
  if (c === "encantado" && o.de) x.encantadoPor = [...(x.encantadoPor ?? []), o.de];
  return [`${d.emoji} **${x.nome}** está ${d.nome}${pilhas > 1 ? ` (×${pilhas})` : ""}.`];
}

export function tirarCondicao(x: Lutador, c: Condicao): void {
  if (c === "molhado") { if (x.marca?.elemento === "agua") delete x.marca; return; }
  if (x.cond) delete x.cond[c];
}

/** Dano em `x`, passando pelo 🔰 escudo antes. Devolve o que tirou da vida. */
export function causarDano(x: Lutador, dano: number): number {
  let resto = Math.max(0, Math.floor(dano));
  if (x.escudo && resto) {
    const absorve = Math.min(x.escudo.pontos, resto);
    x.escudo.pontos -= absorve;
    resto -= absorve;
    if (x.escudo.pontos <= 0) delete x.escudo;
  }
  x.vida = Math.max(0, x.vida - resto);
  x.vidaMin = Math.min(x.vidaMin ?? x.vidaMax, x.vida); // 🔄 a Virada épica (conquista) lê o menor da luta
  return resto;
}

/** Cura (Envenenado cura pela metade). */
export function curar(x: Lutador, pontos: number): number {
  const p = Math.floor(pontos * (tem(x, "envenenado") ? CURA_ENVENENADO : 1));
  const antes = x.vida;
  x.vida = Math.min(x.vidaMax, x.vida + p);
  return x.vida - antes;
}

// ---------------- Começo do turno e rodada ----------------

/** Começo da vez de `x`: dano/cura por turno, fogo do chão, e as durações (das condições, da marca e do escudo) andam. */
export function inicioDoTurno(l: Luta, x: Lutador): string[] {
  const linhas: string[] = [];
  for (const [c, e] of Object.entries(x.cond ?? {}) as [Condicao, EstadoDaCondicao][]) {
    const por = CONDICOES[c].porTurno;
    if (!por) continue;
    if (por > 0) {
      const tirou = causarDano(x, por * e.pilhas);
      linhas.push(`${CONDICOES[c].emoji} **${x.nome}** perde ${tirou} (${CONDICOES[c].nome}).${x.vida === 0 ? ` 💫 **${x.nome}** caiu!` : ""}`);
    } else linhas.push(`${CONDICOES[c].emoji} **${x.nome}** recupera ${curar(x, -por * e.pilhas)} (${CONDICOES[c].nome}).`);
  }
  if (x.vida > 0 && (l.fogo ?? []).some((f) => dist(f, x) <= 1)) {
    const tirou = causarDano(x, N.fogoNoChao);
    linhas.push(`🔥 O fogo no chão queima **${x.nome}**: ${tirou}.${x.vida === 0 ? ` 💫 **${x.nome}** caiu!` : ""}`);
  }
  for (const [c, e] of Object.entries(x.cond ?? {}) as [Condicao, EstadoDaCondicao][]) {
    if (e.turnos === null) continue;
    if (--e.turnos <= 0) delete x.cond![c];
  }
  if (x.marca && --x.marca.turnos <= 0) delete x.marca;
  if (x.escudo && --x.escudo.turnos <= 0) delete x.escudo;
  return linhas;
}

/** Rodada nova: o fogo no chão vai apagando. */
export function novaRodada(l: Luta): void {
  if (!l.fogo) return;
  l.fogo = l.fogo.map((f) => ({ ...f, turnos: f.turnos - 1 })).filter((f) => f.turnos > 0);
  if (!l.fogo.length) delete l.fogo;
}

// ---------------- Reações ----------------

const PAR: Record<string, Reacao> = {
  "agua+fogo": "vaporizar", "fogo+gelo": "derreter", "fogo+raio": "sobrecarga", "agua+raio": "eletrocarregado",
  "agua+gelo": "congelar", "gelo+raio": "supercondutor", "fogo+natureza": "incendiar", "agua+natureza": "florescer", "luz+sombra": "eclipse",
};

/** A reação entre a marca que o alvo tem e o elemento que chegou (null: não reage, a marca troca). */
export function reacaoEntre(marca: Elemento, chegou: Elemento): Reacao | null {
  if (marca === chegou) return null;
  if (chegou === "vento") return "dispersar";
  if (chegou === "terra") return "cristalizar";
  return PAR[[marca, chegou].sort().join("+")] ?? null;
}

const pertoDe = (l: Luta, alvo: Lutador, menos: Lutador[] = []) =>
  l.lutadores.filter((y) => y !== alvo && y.vida > 0 && !menos.includes(y) && dist(y, alvo) <= 1);

/**
 * Um golpe (de feitiço ou físico) que acertou `alvo` com `dano`: Estilhaçar (golpe pesado no Congelado), a 🌱 semente, e o
 * elemento (marca ou reação). Devolve o dano final (antes do escudo) e as linhas. Quem tira a vida é quem chama (`causarDano`).
 */
export function aplicarElemento(
  l: Luta, m: MapaDoCanal, a: Lutador, alvo: Lutador, elemento: Elemento | null, dano: number,
  o: { dado: Dado; pesado?: boolean },
): { dano: number; linhas: string[] } {
  const linhas: string[] = [];
  const foco = a.status.foco;
  if (o.pesado && tem(alvo, "congelado")) {
    dano += N.estilhacar;
    delete alvo.cond!.congelado;
    linhas.push(`${REACOES.estilhacar.emoji} **Estilhaçar!** O gelo quebra: +${N.estilhacar}.`);
  }
  if (alvo.semente) {
    dano += alvo.semente;
    linhas.push(`🌸 A semente em **${alvo.nome}** explode: +${alvo.semente}.`);
    delete alvo.semente;
  }
  if (!elemento) return { dano, linhas };
  const marca = alvo.marca?.elemento;
  const reacao = marca ? reacaoEntre(marca, elemento) : null;
  if (!reacao) {
    if (elemento === "agua") linhas.push(...aplicarCondicao(l, alvo, "molhado", { dado: o.dado }));
    else alvo.marca = { elemento, turnos: TURNOS_DA_MARCA };
    return { dano, linhas };
  }
  delete alvo.marca;
  const r = REACOES[reacao];
  linhas.push(`${r.emoji} **${r.nome}!**`);
  const cd = cdDoFoco(foco);
  const extra = (base: number) => Math.floor(base + foco / DIVISOR_DO_FOCO);
  switch (reacao) {
    case "vaporizar": dano = Math.floor(dano * N.vaporizar); break;
    case "derreter": dano = Math.floor(dano * (elemento === "fogo" ? N.derreterFogo : N.derreterGelo)); break;
    case "sobrecarga": {
      const alvos = [alvo, ...pertoDe(l, alvo, [a])].slice(0, N.alvos);
      for (const y of alvos) {
        const t = causarDano(y, extra(N.sobrecargaBase));
        linhas.push(`💥 **${y.nome}** leva ${t} da explosão.${y.vida === 0 ? ` 💫 **${y.nome}** caiu!` : ""}`);
      }
      // Empurra o alvo 1 casa para longe de quem fez, se a casa estiver livre.
      const dc = Math.sign(alvo.col - a.col), dl = Math.sign(alvo.lin - a.lin);
      const c = casasDo(m).find((k) => k.col === alvo.col + dc && k.lin === alvo.lin + dl);
      const livre = c && c.terreno !== "bloqueia" && !c.objeto && !l.lutadores.some((y) => y.vida > 0 && y.col === c.col && y.lin === c.lin);
      if (livre) { alvo.col = c.col; alvo.lin = c.lin; linhas.push(`💨 **${alvo.nome}** é empurrado(a) 1 casa.`); }
      break;
    }
    case "eletrocarregado": {
      // Passa a quem está Molhado encostado e a quem está na água junto (até 3 alvos).
      const naAgua = (y: Lutador) => casasDo(m).find((k) => k.col === y.col && k.lin === y.lin)?.terreno === "agua";
      const outros = l.lutadores.filter((y) => y !== alvo && y.vida > 0 && ((y.marca?.elemento === "agua" && dist(y, alvo) <= 1) || (naAgua(y) && naAgua(alvo))));
      for (const y of [alvo, ...outros].slice(0, N.alvos)) linhas.push(...aplicarCondicao(l, y, "eletrocarregado", { dado: o.dado }));
      break;
    }
    case "congelar": linhas.push(...aplicarCondicao(l, alvo, "congelado", { dado: o.dado, cd, de: a.u })); break;
    case "supercondutor": linhas.push(...aplicarCondicao(l, alvo, "supercondutor", { dado: o.dado, de: a.u })); break;
    case "dispersar": {
      for (const y of pertoDe(l, alvo, [a]).slice(0, N.alvos)) {
        if (marca === "agua") linhas.push(...aplicarCondicao(l, y, "molhado", { dado: o.dado }));
        else { y.marca = { elemento: marca!, turnos: TURNOS_DA_MARCA }; linhas.push(`🌀 A marca de ${ELEMENTOS[marca!].nome} passa para **${y.nome}**.`); }
      }
      break;
    }
    case "cristalizar": {
      a.escudo = { pontos: extra(N.cristalizarBase), turnos: N.turnosDoEscudo };
      linhas.push(`🔰 **${a.nome}** ganha um escudo de ${a.escudo.pontos}.`);
      break;
    }
    case "incendiar": {
      linhas.push(...aplicarCondicao(l, alvo, "queimando", { dado: o.dado, cd, de: a.u }));
      const pegam = casasDo(m).filter((k) => k.ancora && k.objeto && OBJETOS_QUE_QUEIMAM.has(k.objeto) && dist(k, alvo) <= 1);
      const fogo = [{ col: alvo.col, lin: alvo.lin }, ...pegam.map((k) => ({ col: k.col, lin: k.lin }))].slice(0, N.alvos);
      l.fogo = [...(l.fogo ?? []), ...fogo.map((f) => ({ ...f, turnos: N.turnosDoFogo }))];
      if (pegam.length) linhas.push(`🔥 O fogo pega em ${pegam.length} objeto(s) em volta.`);
      break;
    }
    case "florescer": alvo.semente = extra(N.florescerBase); linhas.push(`🌱 Uma semente fica em **${alvo.nome}**.`); break;
    case "eclipse":
      linhas.push(...aplicarCondicao(l, alvo, "cego", { dado: o.dado, cd, de: a.u }), ...aplicarCondicao(l, alvo, "silenciado", { dado: o.dado, cd, de: a.u }));
      break;
  }
  return { dano, linhas };
}
