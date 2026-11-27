// FAMÍLIA, FILHOS e TROCA DE PERSONAGEM (relacionamentos, fase 2; decidido com o dono em 26/11/2026).
//
//   - ÁRVORE: cada personagem é um nó (id = o usuário; NPC = "npc:<id>"). Guarda os PAIS; filhos, irmãos, avós e netos saem
//     dos pais. A família é só a árvore e o sobrenome (o dono não quis canal nem cofre).
//   - SOBRENOME: o casal casado escolhe (um dos dois ou um novo); o filho nasce com ele.
//   - FILHO: casal noivo ou casado; um pede, o outro aceita; 7 dias reais de gestação (sem nada explícito: é um evento do
//     sistema, servidor 16+) e nasce uma VAGA DE FILHO, com a raça do filho (racaDoFilho: igual ou híbrida). Um por vez por casal.
//   - TROCA DE PERSONAGEM (o único jeito de mudar de personagem/raça): quem tem ficha e nível 10+ assume uma vaga; a ficha do
//     filho passa pela análise normal e, NA APROVAÇÃO, o personagem antigo vira NPC na árvore e o novo herda dinheiro, imóveis e
//     veículos com 10% de imposto sobre o dinheiro (para a reserva). Itens, nível, emprego, estudos e relações não passam.

import { randomUUID } from "node:crypto";
import { colecao, transacao } from "../data/banco.ts";
import { itemPorId } from "../data/itens.ts";
import { racaDoFilho, racaPorChave, type ChaveRaca } from "../data/racas.ts";
import { avisoNaConversa, publicarNoticia } from "./celular/dados.ts";
import { mover, saldoDaConta, saldoDe } from "./economia.ts";
import { FICHAS } from "./ficha/dados.ts";
import type { Ficha } from "./ficha/regras.ts";
import { MOCHILAS, mochilaDe } from "./mochila.ts";
import { nivelDe, progressoDe } from "./progresso.ts";
import { RELACOES, relacaoEntre } from "./relacionamentos.ts";
import { resetarDados } from "./reset.ts";

const DIA = 24 * 60 * 60 * 1000;
export const GESTACAO_MS = 7 * DIA;
export const NIVEL_PARA_TROCAR = 10;
export const IMPOSTO_DA_HERANCA = 0.1;
const nomeDe = (u: string) => FICHAS.pegar(u)?.nome ?? ARVORE.pegar(u)?.nome ?? "alguém";
const par = (a: string, b: string) => [a, b].sort().join(":");
export type Resultado = { ok: true; frase: string } | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });

// ---------------- Árvore ----------------

/** Nó da árvore. Personagem ativo: só `pais` (nome e raça vêm da ficha). NPC (quem trocou): tudo guardado. */
export interface No { pais: string[]; nome?: string; raca?: ChaveRaca; npc?: boolean; sobrenome?: string }
export const ARVORE = colecao<No>("arvore");
export const paisDe = (x: string) => ARVORE.pegar(x)?.pais ?? [];
export const filhosDe = (x: string) => ARVORE.todos().filter(([, n]) => n.pais.includes(x)).map(([id]) => id);
export const irmaosDe = (x: string) => [...new Set(paisDe(x).flatMap(filhosDe))].filter((y) => y !== x);
export const avosDe = (x: string) => [...new Set(paisDe(x).flatMap(paisDe))];
export const netosDe = (x: string) => [...new Set(filhosDe(x).flatMap(filhosDe))];
export const ehNpc = (x: string) => !!ARVORE.pegar(x)?.npc;
export const nomeNaArvore = (x: string) => nomeDe(x);
export const racaNaArvore = (x: string) => racaPorChave(FICHAS.pegar(x)?.raca ?? ARVORE.pegar(x)?.raca);

/** O sobrenome do casal (casados escolhem); null se não escolheram. */
export const sobrenomeDoCasal = (a: string, b: string) => (relacaoEntre(a, b) as { sobrenome?: string } | null)?.sobrenome ?? null;
export function escolherSobrenome(u: string, outro: string, sobrenome: string): Resultado {
  const r = relacaoEntre(u, outro);
  if (r?.status !== "casamento") return erro("Só casados escolhem o sobrenome da família.");
  const limpo = sobrenome.trim().slice(0, 30);
  if (limpo.length < 2) return erro("O sobrenome precisa de pelo menos 2 letras.");
  RELACOES.gravar(par(u, outro), { ...r, sobrenome: limpo } as typeof r);
  return { ok: true, frase: `O sobrenome da família agora é **${limpo}**.` };
}

// ---------------- Gestação e vagas de filho ----------------

export interface Gestacao { de: string; para: string; aceito: boolean; desde: number; nasce?: number }
export const GESTACOES = colecao<Gestacao>("gestacoes");
/** `reservada`: quem está criando a ficha do filho (vale enquanto a ficha dela for desta vaga). */
export interface Vaga { pais: [string, string]; raca: ChaveRaca; sobrenome?: string; criada: number; reservada?: string }
export const VAGAS = colecao<Vaga>("vagas-de-filho");
export const vagasAbertas = () => VAGAS.todos().sort(([, a], [, b]) => a.criada - b.criada);

export function pedirFilho(de: string, para: string, agora = Date.now()): Resultado {
  const r = relacaoEntre(de, para);
  if (r?.status !== "noivado" && r?.status !== "casamento") return erro("Ter um filho pede noivado ou casamento.");
  if (GESTACOES.pegar(par(de, para))) return erro("Vocês já têm um pedido ou uma gestação em andamento.");
  if (VAGAS.todos().some(([, v]) => par(...v.pais) === par(de, para))) return erro("O filho de vocês ainda está esperando alguém assumir.");
  GESTACOES.gravar(par(de, para), { de, para, aceito: false, desde: agora });
  avisoNaConversa(de, para, `👶 ${nomeDe(de)} quer ter um filho com você. Responda em /perfil → 💞 Relação.`, agora);
  return { ok: true, frase: "Pedido feito: falta o sim de quem você ama." };
}
export function responderFilho(u: string, outro: string, aceita: boolean, agora = Date.now()): Resultado {
  const g = GESTACOES.pegar(par(u, outro));
  if (!g || g.aceito || g.para !== u) return erro("Não há pedido para você responder.");
  if (!aceita) {
    GESTACOES.apagar(par(u, outro));
    return { ok: true, frase: "Pedido recusado." };
  }
  GESTACOES.gravar(par(u, outro), { ...g, aceito: true, nasce: agora + GESTACAO_MS });
  avisoNaConversa(u, g.de, `👶 ${nomeDe(u)} aceitou: o filho de vocês nasce em 7 dias.`, agora);
  return { ok: true, frase: "Aceito! O filho nasce em 7 dias." };
}

/** Rotina: gestações que chegaram ao fim viram vagas de filho. Devolve quantas nasceram. */
export function nascimentos(agora = Date.now()): number {
  let n = 0;
  for (const [id, g] of GESTACOES.todos()) {
    if (!g.aceito || !g.nasce || g.nasce > agora) continue;
    const [fa, fb] = [FICHAS.pegar(g.de), FICHAS.pegar(g.para)];
    GESTACOES.apagar(id);
    if (!fa || !fb) continue;
    const sobrenome = sobrenomeDoCasal(g.de, g.para) ?? undefined;
    VAGAS.gravar(randomUUID().slice(0, 8), { pais: [g.de, g.para], raca: racaDoFilho(fa.raca, fb.raca), ...(sobrenome ? { sobrenome } : {}), criada: agora });
    publicarNoticia({ titulo: "👶 Nasceu!", texto: `**${fa.nome}** e **${fb.nome}** tiveram um bebê${sobrenome ? ` na família ${sobrenome}` : ""}. Quem vai assumir o novo personagem?`, tipo: "auto" }, agora);
    avisoNaConversa(g.de, g.para, "👶 O filho de vocês nasceu! Ele aparece em 💞 Relações → 👶 Filhos esperando: alguém de nível 10+ pode assumir.", agora);
    n++;
  }
  return n;
}

/** Quem pode assumir uma vaga (trocar de personagem). */
export function podeAssumir(u: string): Resultado {
  if (!FICHAS.pegar(u)) return erro("Assumir um filho é trocar de personagem: precisa ter uma ficha aprovada.");
  if (nivelDe(progressoDe(u).xp).nivel < NIVEL_PARA_TROCAR) return erro(`Trocar de personagem pede nível ${NIVEL_PARA_TROCAR}.`);
  return { ok: true, frase: "" };
}

// ---------------- Troca de personagem (na aprovação da ficha do filho) ----------------

/** Coleções que a troca GUARDA: dinheiro e dívida, imóveis, veículos (mochila filtrada abaixo), cidade, árvore e a ficha nova. */
const FICAM_NA_TROCA = new Set([
  "contas", "investimentos", "emprestimos", "moradias", "hospedagens", "manutencoes", "localizacao", "arvore", "mochilas",
  "rascunhos", "rolagens", "vagas-de-filho",
]);

/**
 * O personagem antigo de `u` vira NPC na árvore e `u` passa a ser o filho da vaga. Chamada pela aprovação da ficha, ANTES de
 * gravar a ficha nova. Devolve o imposto pago, ou erro se a vaga sumiu.
 */
export function trocarDePersonagem(u: string, vagaId: string, antigo: Ficha): { ok: true; imposto: number } | { ok: false; erro: string } {
  const vaga = VAGAS.pegar(vagaId);
  if (!vaga) return erro("Esse filho já foi assumido por outra pessoa.");
  return transacao(() => {
    // 1. O antigo vira NPC: quem tinha ele como pai/mãe passa a apontar para o NPC.
    const npc = `npc:${randomUUID().slice(0, 8)}`;
    const meu = ARVORE.pegar(u);
    ARVORE.gravar(npc, { pais: meu?.pais ?? [], nome: antigo.nome, raca: antigo.raca, npc: true, ...(meu?.sobrenome ? { sobrenome: meu.sobrenome } : {}) });
    for (const [id, n] of ARVORE.todos()) if (n.pais.includes(u)) ARVORE.gravar(id, { ...n, pais: n.pais.map((p) => (p === u ? npc : p)) });
    for (const [id, v] of VAGAS.todos()) if (v.pais.includes(u) && id !== vagaId) VAGAS.gravar(id, { ...v, pais: v.pais.map((p) => (p === u ? npc : p)) as [string, string] });
    const pais = vaga.pais.map((p) => (p === u ? npc : p));
    // 2. Imposto da herança: 10% do dinheiro (carteira + conta), da conta primeiro.
    const conta = saldoDaConta(u);
    const carteira = saldoDe(`carteira:${u}`);
    const imposto = Math.floor((conta + carteira) * IMPOSTO_DA_HERANCA);
    const daConta = Math.min(conta, imposto);
    if (daConta) mover(`banco:${u}`, "mibank", daConta, "heranca", "Imposto da herança (10%)");
    if (imposto - daConta) mover(`carteira:${u}`, "mibank", imposto - daConta, "heranca", "Imposto da herança (10%)");
    // 3. O resto do antigo sai (nível, itens, emprego, estudos, relações...); fica o que a herança leva.
    resetarDados(u, { manter: FICAM_NA_TROCA, dinheiro: false });
    const m = mochilaDe(u);
    MOCHILAS.gravar(u, { ...m, itens: m.itens.filter((x) => itemPorId(x.id)?.veiculo) });
    // 4. O novo nó: filho dos pais da vaga, com o sobrenome da família.
    ARVORE.gravar(u, { pais, ...(vaga.sobrenome ? { sobrenome: vaga.sobrenome } : {}) });
    VAGAS.apagar(vagaId);
    return { ok: true as const, imposto };
  });
}
