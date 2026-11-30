// 🌠🧩 O Destino e os Dotes de NASCIMENTO na ficha (plano de 28/11/2026, decisões do dono em 30/11/2026). As telas (telas.ts) e
// o fluxo (fluxo.ts) usam daqui; a aprovação (analise.ts) grava no personagem.
//   - O roll do Destino fica em ROLAGENS (como a raça): recomeçar a ficha não refaz. O máximo no nascimento é Lendário.
//   - Filho (troca de personagem): depois de ver o roll, pode HERDAR o Destino de quem está trocando (que ia se perder).
//   - Os Dotes: 5 opções pelo potencial (+1 Dote equipado de cada pai ou mãe que joga; 2 de quem é Herdeiro de uma Lenda),
//     escolhe 2, um re-sorteio. Também ficam em ROLAGENS.

import { colecao } from "../../data/banco.ts";
import { RARIDADES, destinoPorChave, type Destino } from "../../data/destinos.ts";
import { animarRevelacao } from "../../ui/destino-imagem.ts";
import { dotePorChave } from "../../data/dotes.ts";
import { ATRIBUTOS, racaPorChave, type Atributos } from "../../data/racas.ts";
import { itemPorId } from "../../data/itens.ts";
import { definirDestino, destinoHerdavel, especiaisDoDestino, marcarDestinoPago, mudarPotencial, rolarNascimento } from "../destino.ts";
import { DOTES_DOS_PERSONAGENS, contaDosDotes, desbloquear, dotesDe, nascerComDotes, opcoesDeNascimento, RESORTEIOS_DE_NASCIMENTO } from "../dotes.ts";
import { MOCHILAS, adicionar, mochilaDe } from "../mochila.ts";
import { permanentesDe, racaPagaParaManter, tirarDoCofre } from "../permanentes.ts";
import { FICHAS, RASCUNHOS, ROLAGENS } from "./dados.ts";
import type { Rascunho } from "./regras.ts";

// Lida direto pela coleção: importar familia.ts daqui faria ciclo com as telas da ficha.
const VAGAS = colecao<{ pais: [string, string] }>("vagas-de-filho");

/** Rola (uma vez) o Destino da ficha. Devolve o rascunho com ele e se foi agora (para a animação). */
export function rolarDestinoDaFicha(r: Rascunho): { rascunho: Rascunho; destino: Destino; novo: boolean } {
  const rol = ROLAGENS.pegar(r.usuario);
  const ja = destinoPorChave(r.destino ?? rol?.destino);
  if (ja) return { rascunho: RASCUNHOS.gravar(r.usuario, { ...r, destino: ja.chave, confirmar: "destino" }), destino: ja, novo: false };
  const d = rolarNascimento();
  if (rol) ROLAGENS.gravar(r.usuario, { ...rol, destino: d.chave });
  return { rascunho: RASCUNHOS.gravar(r.usuario, { ...r, destino: d.chave, confirmar: "destino" }), destino: d, novo: true };
}

/** O Destino que o filho pode herdar (o de quem está trocando), se não for o que já está no rascunho. */
export function destinoParaHerdar(r: Rascunho): Destino | null {
  if (!r.filho) return null;
  const d = destinoHerdavel(r.usuario);
  return d && d.chave !== r.destino ? d : null;
}
export function herdarDestino(r: Rascunho): Rascunho | null {
  const d = destinoParaHerdar(r);
  return d ? RASCUNHOS.gravar(r.usuario, { ...r, destino: d.chave, confirmar: "destino" }) : null;
}

/**
 * 💎 A raça e o potencial PAGOS do personagem anterior que esta ficha pode manter (pedido do dono, 30/11/2026: "pode escolher
 * manter raça e potencial antigos ou os novos de filho"). Só na criação e antes de escolher o potencial.
 */
export function racaParaManter(r: Rascunho) {
  if (r.tipo !== "criacao" || r.potencial || r.manteve) return null;
  const a = racaPagaParaManter(r.usuario);
  return a && racaPorChave(a.raca) ? a : null;
}
export function manterRacaPaga(r: Rascunho): Rascunho | null {
  const a = racaParaManter(r);
  const raca = a ? racaPorChave(a.raca) : null;
  if (!a || !raca) return null;
  ROLAGENS.gravar(r.usuario, { ...(ROLAGENS.pegar(r.usuario) ?? {}), raca: raca.chave, potencial: a.potencial });
  const idade = r.idade === undefined ? {} : { idade: Math.min(raca.idade[1], Math.max(raca.idade[0], r.idade)) };
  return RASCUNHOS.gravar(r.usuario, { ...r, ...idade, raca: raca.chave, atributos: { ...raca.inicial }, potencial: { ...a.potencial }, manteve: true, confirmar: undefined });
}

/** Os Dotes equipados dos pais que jogam (1 de cada; 2 de quem tem o Herdeiro de uma Lenda). */
function dotesDosPais(r: Rascunho): string[] {
  const pais = r.filho ? VAGAS.pegar(r.filho)?.pais ?? [] : [];
  return pais.flatMap((p) => dotesDe(p).equipados.slice(0, especiaisDoDestino(p).has("heranca_dupla") ? 2 : 1).map((e) => e.chave))
    .filter((c) => dotePorChave(c));
}

/** As opções de Dote da ficha (sorteadas uma vez e guardadas). Quem chama pode gravar: é idempotente. */
export function garantirOpcoesDeDotes(r: Rascunho): Rascunho {
  if (r.opcoesDeDotes?.length || !r.potencial) return r;
  const rol = ROLAGENS.pegar(r.usuario);
  const opcoes = rol?.opcoesDeDotes?.length ? rol.opcoesDeDotes : opcoesDeNascimento(r.potencial, r.raca, Math.random, dotesDosPais(r));
  if (rol) ROLAGENS.gravar(r.usuario, { ...rol, opcoesDeDotes: opcoes });
  return RASCUNHOS.gravar(r.usuario, { ...r, opcoesDeDotes: opcoes, resorteiosDeDotes: rol?.resorteiosDeDotes ?? 0 });
}
export function resortearDotesDaFicha(r: Rascunho): Rascunho | null {
  if ((r.resorteiosDeDotes ?? 0) >= RESORTEIOS_DE_NASCIMENTO || !r.potencial) return null;
  const opcoes = opcoesDeNascimento(r.potencial, r.raca, Math.random, dotesDosPais(r));
  const resorteios = (r.resorteiosDeDotes ?? 0) + 1;
  const rol = ROLAGENS.pegar(r.usuario);
  if (rol) ROLAGENS.gravar(r.usuario, { ...rol, opcoesDeDotes: opcoes, resorteiosDeDotes: resorteios });
  const { dotes: _, ...resto } = r;
  return RASCUNHOS.gravar(r.usuario, { ...resto, opcoesDeDotes: opcoes, resorteiosDeDotes: resorteios });
}

/**
 * Herdeiro de uma Lenda (filho_potencial): o filho de quem tem esse Destino ganha +1 de potencial no atributo mais alto
 * (de potencial) desse pai ou mãe. Calcular ANTES da troca de personagem (ela limpa o Destino de quem troca).
 */
export function potencialDosPais(r: Rascunho): Partial<Atributos> {
  const pais = r.filho ? VAGAS.pegar(r.filho)?.pais ?? [] : [];
  const extra: Partial<Atributos> = {};
  for (const p of pais) {
    const f = FICHAS.pegar(p);
    if (!f || !especiaisDoDestino(p).has("filho_potencial")) continue;
    const maior = [...ATRIBUTOS].sort((a, b) => f.potencial[b.chave] - f.potencial[a.chave])[0]!.chave;
    extra[maior] = (extra[maior] ?? 0) + 1;
  }
  return extra;
}

/** Ficha aprovada (criação): o Destino e os 2 Dotes vão para o personagem. Rascunho de antes deles: o personagem revela depois. */
export function nascerPersonagem(usuario: string, r: Rascunho, potencialHerdado: Partial<Atributos> = {}): void {
  if (r.tipo !== "criacao") return;
  if (r.destino && destinoPorChave(r.destino)) definirDestino(usuario, r.destino);
  if (r.dotes?.length) nascerComDotes(usuario, r.dotes);
  if (Object.keys(potencialHerdado).length) mudarPotencial(usuario, potencialHerdado);
  devolverPermanentes(usuario, r);
}

/**
 * 💎 O personagem novo recebe o que foi PAGO pelo anterior (permanentes.ts): bilhetes 2× na mochila, os Dotes comprados e as
 * Escolhas pagas não usadas. Os Destinos pagos ficam no cofre para o resgate no 🌠 Destinos (o herdado na ficha sai de lá).
 */
export function devolverPermanentes(usuario: string, r: Rascunho): void {
  const c = permanentesDe(usuario);
  if (r.destino && c.destinos?.includes(r.destino)) {
    tirarDoCofre(usuario, { destino: r.destino });
    marcarDestinoPago(usuario, r.destino);
  }
  if (c.bilhetes) {
    let m = mochilaDe(usuario);
    for (const [id, n] of Object.entries(c.bilhetes)) {
      const it = itemPorId(id);
      const a = it && n > 0 ? adicionar(m, it.nome, n, it.emoji, id) : null;
      if (a?.ok) m = a.mochila;
    }
    MOCHILAS.gravar(usuario, m);
  }
  const comprados = contaDosDotes(usuario).comprados ?? [];
  if (comprados.length) desbloquear(usuario, comprados);
  if (c.escolhas?.length) {
    const d = dotesDe(usuario);
    DOTES_DOS_PERSONAGENS.gravar(usuario, { ...d, escolhas: [...(d.escolhas ?? []), ...(c.escolhas as NonNullable<typeof d.escolhas>)] });
  }
  tirarDoCofre(usuario, { bilhetes: true, escolhas: true, antigo: true });
}

/** O GIF da revelação do Destino de nascimento (Raro para cima; Incomum fica com a carta parada). */
export async function gifDoNascimento(d: Destino): Promise<Buffer | null> {
  if (d.raridade === "incomum") return null;
  return animarRevelacao({ emoji: d.emoji, nome: d.nome, raridade: d.raridade, antes: "O seu Destino de nascimento...", titulo: `${RARIDADES[d.raridade].nome.toUpperCase()}!`, sub: d.nome });
}
