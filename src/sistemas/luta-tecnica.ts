// 🥋 A técnica NA LUTA (fase 4, docs/combate/regras-do-combate.md §5). Puro como o motor: o luta.ts chama `usarTecnica` na ação
// "tecnica". O bônus do estilo só vale nas técnicas do estilo PRINCIPAL (o MMA leva os bônus de número dos outros pela metade);
// o domínio da técnica soma acerto (Treinada +1, Dominada +2) e entra na CD.

import { BONUS, ESTILOS, GRAUS_DA_TECNICA, TECNICAS, cdDaTecnica, type Estilo } from "../data/artes-marciais.ts";
import type { MapaDoCanal } from "../data/mapas.ts";
import { TECNICAS_DE_SOCO } from "../data/equipamento.ts";
import { distancia, golpe, inimigosDe, socoDe, type Dado, type Luta, type Lutador } from "./luta.ts";
import { aplicarCondicao, naoMira, tem, tirarCondicao } from "./luta-efeitos.ts";

const agarrando = (a: Lutador, b: Lutador) => b.cond?.agarrado?.de === a.u || a.cond?.agarrado?.de === b.u;

/** Quanto do bônus do estilo vale nessa técnica: 1 no estilo principal, ½ no MMA (técnica de outro estilo), 0 fora. */
function pesoDoEstilo(eu: Lutador, estilo: Estilo | null): number {
  if (!estilo || !eu.estilo) return 0;
  if (eu.estilo === estilo) return 1;
  return eu.estilo === "mma" ? 0.5 : 0;
}
const de = (b: number, peso: number) => Math.floor(b * peso);

/** O custo de PA de agora (combo do Boxe, chute do Taekwondo depois de andar, Agarrar do Wrestling). */
export function custoDaTecnica(eu: Lutador, id: string): number {
  const t = TECNICAS[id]!;
  const inteiro = eu.estilo === t.estilo;
  if (id === "agarrar" && eu.estilo === "wrestling" && !eu.agarrouGratis) return 0;
  if (inteiro && eu.estilo === "boxe" && (eu.golpesDoEstilo ?? 0) === 1) return 0;
  if (inteiro && eu.estilo === "taekwondo" && t.chute && eu.andou && !eu.tkdUsado) return Math.max(1, t.pa - 1);
  return t.pa;
}

export function usarTecnica(l: Luta, m: MapaDoCanal, eu: Lutador, id: string, dado: Dado): { ok: true; linhas: string[] } | { ok: false; erro: string } {
  const t = TECNICAS[id];
  const minha = eu.tecnicas?.find((x) => x.id === id);
  if (!t || !minha) return { ok: false, erro: "Você não sabe essa técnica." };
  const pa = custoDaTecnica(eu, id);
  if (eu.pa < pa) return { ok: false, erro: `${t.nome} custa ${pa} PA e você tem ${eu.pa}.` };
  const peso = pesoDoEstilo(eu, t.estilo);
  const inteiro = eu.estilo === t.estilo;
  const grau = GRAUS_DA_TECNICA[minha.grau]!;
  let alvo: Lutador | undefined;
  if (!t.emSi) {
    alvo = [...inimigosDe(l, eu)].sort((a, b) => distancia(eu, a) - distancia(eu, b))[0];
    const alcance = t.chute && inteiro && eu.estilo === "kickboxing" ? BONUS.alcanceDoChute : 1;
    if (!alvo || distancia(eu, alvo) > alcance) return { ok: false, erro: `Ninguém ao alcance (${alcance} casa${alcance > 1 ? "s" : ""}).` };
    const mira = naoMira(eu, alvo, true);
    if (mira) return { ok: false, erro: mira };
    if (t.exige === "agarrado" && !agarrando(eu, alvo)) return { ok: false, erro: `${t.nome} é só no agarrão.` };
    if (t.exige === "agarrado_e_derrubado" && !(alvo.cond?.agarrado?.de === eu.u && tem(alvo, "derrubado"))) return { ok: false, erro: `${t.nome} pede o alvo agarrado por você e no chão.` };
    if (t.exige === "derrubado" && !tem(alvo, "derrubado")) return { ok: false, erro: `${t.nome} é só no alvo Derrubado.` };
  }
  // Gasta e conta o uso (o domínio sobe no fim, se a luta valeu).
  eu.pa -= pa; eu.gastos += pa; eu.perdidos = 0;
  if (inteiro) eu.golpesDoEstilo = (eu.golpesDoEstilo ?? 0) + 1;
  if (inteiro && eu.estilo === "taekwondo" && t.chute && eu.andou) eu.tkdUsado = true;
  if (id === "agarrar" && eu.estilo === "wrestling" && !pa) eu.agarrouGratis = true;
  eu.usosTecnica = { ...eu.usosTecnica, [id]: (eu.usosTecnica?.[id] ?? 0) + 1 };

  const cd = cdDaTecnica(minha.grau, eu.status.ataque)
    + (t.projecao ? de(BONUS.judoCd, pesoDoEstilo(eu, "judo")) : 0)
    + (id === "agarrar" ? de(BONUS.jiuCd, eu.estilo === "jiu_jitsu" ? 1 : eu.estilo === "mma" ? 0.5 : 0) : 0);
  const nome = `${t.emoji} **${eu.nome}** usa **${minha.nome ?? t.nome}**${pa !== t.pa ? ` (${pa} PA, ${ESTILOS[eu.estilo!].nome})` : ""}`;

  if (t.emSi) return { ok: true, linhas: [`${nome}.`, ...aplicarCondicao(l, eu, t.condicao!, { dado, turnos: t.turnos })] };
  if (t.semAcerto) return { ok: true, linhas: [`${nome} em **${alvo!.nome}**.`, ...aplicarCondicao(l, alvo!, t.condicao!, { dado, cd, de: eu.u })] };

  const acerto = grau.acerto + (t.pa === 1 && t.estilo === "karate" ? de(BONUS.karateAcerto, peso) : 0);
  const danoExtra = (t.estilo === "muay_thai" ? de(BONUS.muayDano, peso) : 0)
    + (t.estilo === "jiu_jitsu" && tem(eu, "derrubado") && tem(alvo!, "derrubado") ? de(BONUS.jiuDanoNoChao, peso) : 0);
  const linhas = golpe(l, m, eu, alvo!, (t.base ?? 0) + (TECNICAS_DE_SOCO.has(id) ? socoDe(eu) : 0), dado, acerto, {
    pesado: t.pa >= 2, critMin: t.critico19 ? 19 : undefined, danoExtra,
    aoAcertar: (b) => {
      const extra: string[] = [];
      if (t.suplex) {
        tirarCondicao(b, "agarrado");
        extra.push(...aplicarCondicao(l, b, "derrubado", { dado }));
      } else if (t.condicao) extra.push(...aplicarCondicao(l, b, t.condicao, { dado, cd, de: eu.u, turnos: t.turnos }));
      // shortcut: o "falhou por 5+" do Sambo é um 2º teste com CD − 5 (o aplicarCondicao não devolve a margem); vale em todo
      // Derrubar do principal Sambo, porque o Sambo não tem técnica própria que derruba.
      if (eu.estilo === "sambo" && tem(b, "derrubado") && (t.projecao || t.suplex)) {
        const d = dado();
        if (d + b.atributos.destreza < cd - BONUS.sambaMargem) extra.push(...aplicarCondicao(l, b, "desarmado", { dado, de: eu.u }));
      }
      return extra;
    },
  });
  return { ok: true, linhas: [`${nome}:`, ...linhas] };
}
