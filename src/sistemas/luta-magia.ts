// 🔮 O feitiço NA LUTA (fase 3, docs/combate/regras-do-combate.md §4). Puro como o motor: o luta.ts chama `lancar` na ação
// "feitico". Alvo automático: ajuda vai em você; o resto no inimigo mais perto (Raio: todos os inimigos no alcance;
// Área: o círculo em volta do inimigo mais perto). Acerto: d20 + Foco contra a Esquiva.

import { CRITICO, DEFENDER, danoMagico, rolagem } from "../data/combate.ts";
import { CONDICOES, type Condicao } from "../data/condicoes.ts";
import {
  DANO_DA_BATIDA, EFEITOS_DE_FEITICO, TURNOS_DO_ESCUDO, TURNOS_NA_ARMA, alcanceDo, ehDeAjuda, escolaDoFeitico, manaDo, multDo, paDo,
  raioDaArea, turnosExtra, type Feitico,
} from "../data/magia.ts";
import type { MapaDoCanal } from "../data/mapas.ts";
import { custoDaCasa, distancia, inimigosDe, reducaoDe, type Dado, type Luta, type Lutador } from "./luta.ts";
import {
  acertoDe, aplicarCondicao, aplicarElemento, causarDano, cdDoFoco, curar, danoExtraDe, defesaDe, naoMira, semFeitico, tem, tirarCondicao,
} from "./luta-efeitos.ts";

const turnosDa = (f: Feitico) => {
  const d = f.condicao ? CONDICOES[f.condicao].duracao : null;
  return d === null ? undefined : d + turnosExtra(f);
};

/** Empurra (sinal +1) ou puxa (−1) `b` em relação a `a`, casa a casa; batida em parede/objeto/pessoa ao empurrar dói. */
function mover(l: Luta, m: MapaDoCanal, a: Lutador, b: Lutador, casas: number, sinal: 1 | -1): string[] {
  const dc = Math.sign(b.col - a.col) * sinal, dl = Math.sign(b.lin - a.lin) * sinal;
  if (!dc && !dl) return [];
  let andou = 0;
  for (let k = 0; k < casas; k++) {
    const col = b.col + dc, lin = b.lin + dl;
    const livre = custoDaCasa(m, col, lin) !== null && !l.lutadores.some((y) => y !== b && y.vida > 0 && y.col === col && y.lin === lin);
    if (!livre) {
      if (sinal === 1) {
        const tirou = causarDano(b, DANO_DA_BATIDA);
        return [`💨 **${b.nome}** é empurrado(a) ${andou} casa${andou === 1 ? "" : "s"} e bate: **${tirou}** de dano.`];
      }
      break;
    }
    b.col = col; b.lin = lin; andou++;
  }
  return andou ? [`${sinal === 1 ? "💨" : "🧲"} **${b.nome}** é ${sinal === 1 ? "empurrado(a)" : "puxado(a)"} ${andou} casa${andou === 1 ? "" : "s"}.`] : [];
}

/** O que a cura não tira (posição e o corpo). */
const NAO_CURA: ReadonlySet<Condicao> = new Set(["agarrado", "derrubado", "desarmado", "exausto"]);

/** Por que não dá para lançar (ou null). */
export function naoLanca(eu: Lutador, f: Feitico): string | null {
  if (semFeitico(eu)) return "🤐 Você está Silenciado(a): sem feitiço.";
  if (tem(eu, "cego") && f.forma !== "si") return "🙈 Cego(a), só feitiço 🧍 Em si.";
  const pa = paDo(f), mana = manaDo(f, eu.afinidade);
  if (eu.pa < pa) return `Esse feitiço custa ${pa} PA e você tem ${eu.pa}.`;
  if (eu.mana < mana) return `Esse feitiço custa ${mana} de mana e você tem ${eu.mana}.`;
  return null;
}

/** Lança o feitiço `f` de `eu`. Devolve as linhas, ou o erro (nada mudou). */
export function lancar(l: Luta, m: MapaDoCanal, eu: Lutador, f: Feitico, dado: Dado): { ok: true; linhas: string[] } | { ok: false; erro: string } {
  const nao = naoLanca(eu, f);
  if (nao) return { ok: false, erro: nao };
  const foco = eu.status.foco;
  const mult = multDo(f);
  const ajuda = ehDeAjuda(f);
  let alvos: Lutador[] = [];
  if (!ajuda && f.forma !== "arma") {
    const perto = [...inimigosDe(l, eu)].sort((a, b) => distancia(eu, a) - distancia(eu, b));
    const alcance = alcanceDo(f);
    const mais = perto[0];
    if (!mais || distancia(eu, mais) > alcance) return { ok: false, erro: `Ninguém no alcance (${alcance} casa${alcance === 1 ? "" : "s"}).` };
    alvos = f.forma === "raio" ? perto.filter((x) => distancia(eu, x) <= alcance)
      : f.forma === "area" ? perto.filter((x) => distancia(mais, x) <= raioDaArea(f))
      : [mais];
    const mira = naoMira(eu, mais, f.forma === "toque");
    if (mira) return { ok: false, erro: mira };
  }
  const pa = paDo(f), mana = manaDo(f, eu.afinidade);
  eu.pa -= pa; eu.gastos += pa; eu.mana -= mana; eu.perdidos = 0;
  const linhas = [`rp:mag_forma_projetil **${eu.nome}** lança **${f.nome}** (${mana} mana).`];

  if (f.forma === "arma") {
    const dano = f.efeitos.includes("dano") ? Math.max(1, Math.round(danoMagico(EFEITOS_DE_FEITICO.dano.base, foco) * mult)) : 0;
    eu.naArma = { elemento: f.elemento, dano, ...(f.condicao ? { condicao: f.condicao, cd: cdDoFoco(foco) } : {}), turnos: TURNOS_NA_ARMA + turnosExtra(f) };
    linhas.push(`rp:mag_forma_arma Os golpes de **${eu.nome}** ganham ${f.elemento ? "o elemento" : "magia"}${dano ? ` e +${dano} de dano` : ""} por ${eu.naArma.turnos} turnos.`);
    return { ok: true, linhas };
  }
  if (ajuda) {
    // No grupo, a ajuda chega aos aliados: 🧍 Em si só você; Raio, você e os aliados no alcance; Área, os aliados em volta de você;
    // as outras formas, quem do seu lado está com menos vida (em %) no alcance.
    const lado = l.lutadores.filter((x) => x.lado === eu.lado && x.vida > 0 && !x.rendeu && distancia(eu, x) <= alcanceDo(f));
    const quem = f.forma === "si" ? [eu]
      : f.forma === "raio" ? lado
      : f.forma === "area" ? lado.filter((x) => distancia(eu, x) <= raioDaArea(f))
      : [[...lado].sort((a, b) => a.vida / a.vidaMax - b.vida / b.vidaMax)[0] ?? eu];
    for (const x of quem.length ? quem : [eu]) for (const e of f.efeitos) {
      if (e === "curar") {
        linhas.push(`💚 **${x.nome}** recupera **${curar(x, Math.round(danoMagico(EFEITOS_DE_FEITICO.curar.base, foco) * mult))}**.`);
        // A cura também tira 1 condição ruim (a que dura mais); posição (agarrado, no chão, desarmado) e o cansaço do corpo, não.
        const ruim = (Object.entries(x.cond ?? {}) as [Condicao, { turnos: number | null }][])
          .filter(([c]) => !CONDICOES[c].buff && !NAO_CURA.has(c)).sort((a, b) => (b[1].turnos ?? 99) - (a[1].turnos ?? 99))[0];
        if (ruim) { tirarCondicao(x, ruim[0]); linhas.push(`✨ ${CONDICOES[ruim[0]].emoji} **${x.nome}** não está mais ${CONDICOES[ruim[0]].nome}.`); }
      }
      if (e === "escudo") {
        const pontos = Math.round(danoMagico(EFEITOS_DE_FEITICO.escudo.base, foco) * mult);
        x.escudo = { pontos: Math.max(pontos, x.escudo?.pontos ?? 0), turnos: TURNOS_DO_ESCUDO + turnosExtra(f) };
        linhas.push(`🔰 **${x.nome}** ganha um escudo de **${x.escudo.pontos}**.`);
      }
      if (e === "condicao" && f.condicao) linhas.push(...aplicarCondicao(l, x, f.condicao, { dado, turnos: turnosDa(f) }));
    }
    eu.acertosMagia = somarEscola(eu, f);
    return { ok: true, linhas };
  }
  let acertou = false;
  for (const b of alvos) {
    const defesa = defesaDe(b, false, b.defendendo ? DEFENDER.bonus : 0);
    const bonus = foco + acertoDe(eu, b, f.forma === "toque");
    const d = dado();
    const r = rolagem(d, bonus, defesa);
    const conta = `🎲 ${d} + ${bonus} = **${r.total}** contra ${r.alvo}`;
    if (!r.acertou) { linhas.push(`✨ Em **${b.nome}**: ${conta}, erra.`); continue; }
    acertou = true;
    let dano = 0;
    if (f.efeitos.includes("dano")) {
      dano = Math.max(1, Math.round(danoMagico(EFEITOS_DE_FEITICO.dano.base, foco) * mult) + danoExtraDe(eu));
      if (r.critico) dano = Math.floor(dano * CRITICO);
      dano = Math.max(1, dano - reducaoDe(b, "magia")); // 🪬 amuleto do templo
    }
    const el = aplicarElemento(l, m, eu, b, f.elemento, dano, { dado });
    const tirou = el.dano ? causarDano(b, el.dano) : 0;
    linhas.push(`✨ Em **${b.nome}**: ${conta}${r.critico ? ", ✨ **CRÍTICO**" : ""}${dano ? `, **${tirou}** de dano` : ", acerta"}.`, ...el.linhas);
    if (f.condicao) linhas.push(...aplicarCondicao(l, b, f.condicao, { dado, cd: cdDoFoco(foco), de: eu.u, turnos: turnosDa(f) }));
    if (f.efeitos.includes("empurrar")) linhas.push(...mover(l, m, eu, b, EFEITOS_DE_FEITICO.empurrar.base, 1));
    if (f.efeitos.includes("puxar")) linhas.push(...mover(l, m, eu, b, EFEITOS_DE_FEITICO.puxar.base, -1));
    if (b.vida === 0) linhas.push(`💫 **${b.nome}** caiu!`);
  }
  if (acertou) eu.acertosMagia = somarEscola(eu, f);
  return { ok: true, linhas };
}

/** +1 de prática na escola do feitiço (o luta-discord dá no fim, se a luta valeu). */
function somarEscola(eu: Lutador, f: Feitico) {
  const e = escolaDoFeitico(f);
  const s = { ...(eu.acertosMagia ?? {}) };
  if (e) s[e] = (s[e] ?? 0) + 1;
  return s;
}
