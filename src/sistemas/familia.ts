// FAMÍLIA, FILHOS e TROCA DE PERSONAGEM (relacionamentos, fase 2; decidido com o dono em 26/11/2026).
//
//   - ÁRVORE: cada personagem é um nó (id = o usuário; NPC = "npc:<id>"). Guarda os PAIS; filhos, irmãos, avós e netos saem
//     dos pais. A família é só a árvore e o sobrenome (o dono não quis canal nem cofre).
//   - SOBRENOME: o casal casado escolhe (um dos dois ou um novo); o filho nasce com ele.
//   - FILHO: casal noivo ou casado, com um de sexo masculino e um de sexo feminino, ou com alguém intersexo (decisão do dono);
//     um pede, o outro aceita; 7 dias reais de gestação (sem nada explícito: é um evento do sistema, servidor +18) e nasce uma
//     VAGA DE FILHO, com a raça do filho (racaDoFilho: igual ou híbrida). Um por vez por casal.
//   - A MÃE (quem gesta): quem tem sexo feminino; sem ninguém feminino, quem é intersexo; os dois intersexo, quem aceitou o pedido.
//     Se o casal se separar (não for mais noivo nem casado), a gestação CONTINUA, mas só a mãe pode assumir o filho.
//   - TROCA DE PERSONAGEM (o único jeito de mudar de personagem/raça): quem tem ficha e nível 10+ assume uma vaga; a ficha do
//     filho passa pela análise normal e, NA APROVAÇÃO, o personagem antigo vira NPC na árvore e o novo herda dinheiro, imóveis e
//     veículos com 10% de imposto sobre o dinheiro (para a reserva). Itens, nível, emprego, estudos e relações não passam.

import { randomUUID } from "node:crypto";
import { colecao, transacao } from "../data/banco.ts";
import { itemPorId } from "../data/itens.ts";
import { racaDoFilho, racaPorChave, type ChaveRaca } from "../data/racas.ts";
import { POSTS, avisoNaConversa, publicarNoticia } from "./celular/dados.ts";
import { mover, saldoDaConta, saldoDe } from "./economia.ts";
import { FICHAS } from "./ficha/dados.ts";
import type { Ficha } from "./ficha/regras.ts";
import { MOCHILAS, mochilaDe } from "./mochila.ts";
import { nivelDe, progressoDe } from "./progresso.ts";
import { RELACOES, relacaoEntre, relacoesDe } from "./relacionamentos.ts";
import { resetarDados } from "./reset.ts";
import { ATIVO_MICOIN, ativoDaAcao, carteiraDe, resgatarCdb, tirarDaPoupanca, vender } from "./investimentos.ts";
import { EMPRESTIMOS, cobrar, emprestimoDe } from "./emprestimos.ts";
import { ganharConquistas } from "./missoes.ts";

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

/** Cônjuges de alguém (casamento). */
export const conjugesDe = (x: string) => relacoesDe(x).filter(([, r]) => r.status === "casamento").map(([o]) => o);

/**
 * A árvore de alguém em grupos [ids, papel, emoji], incluindo o lado do cônjuge: sogros (pais do cônjuge), cunhados (irmãos do
 * cônjuge e cônjuges dos seus irmãos) e enteados (filhos do cônjuge que não são seus).
 */
export function parentesDe(u: string): [string[], string, string][] {
  const conjuges = conjugesDe(u);
  const meus = new Set(filhosDe(u));
  const sogros = [...new Set(conjuges.flatMap(paisDe))];
  const cunhados = [...new Set([...conjuges.flatMap(irmaosDe), ...irmaosDe(u).flatMap(conjugesDe)])].filter((x) => x !== u);
  const enteados = [...new Set(conjuges.flatMap(filhosDe))].filter((x) => !meus.has(x));
  return [
    [avosDe(u), "Avô/avó", "👴"], [paisDe(u), "Pai/mãe", "👪"], [[u], "Você", "⭐"], [irmaosDe(u), "Irmão(ã)", "🧒"],
    [conjuges, "Cônjuge", "💒"], [sogros, "Sogro(a)", "🫖"], [cunhados, "Cunhado(a)", "🤝"],
    [[...meus], "Filho(a)", "👶"], [enteados, "Enteado(a)", "🧸"], [netosDe(u), "Neto(a)", "🍼"],
  ];
}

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

export interface Gestacao { de: string; para: string; aceito: boolean; desde: number; nasce?: number; mae?: string }
export const GESTACOES = colecao<Gestacao>("gestacoes");
/** `reservada`: quem está criando a ficha do filho (vale enquanto a ficha dela for desta vaga). `mae`: quem gestou. */
/**
 * `pedido`: quem quer assumir e o sim dos pais (pedido do dono, 27/11/2026: "assumir um filho precisa da confirmação dos pais,
 * para ser algo divertido para os pais"); `liberadaPara`: os pais aceitaram, essa pessoa pode criar a ficha do filho.
 */
export interface PedidoDeAssumir { u: string; em: number; precisa: string[]; aceitaram: string[] }
export interface Vaga { pais: [string, string]; raca: ChaveRaca; sobrenome?: string; criada: number; reservada?: string; mae?: string; pedido?: PedidoDeAssumir; liberadaPara?: string }

/** A mãe do casal (quem gesta), ou null se o casal não pode ter filho (dois do mesmo sexo, sem ninguém intersexo). */
export function maeDoCasal(quemPede: string, quemAceita: string): string | null {
  const [sa, sb] = [FICHAS.pegar(quemPede)?.sexo, FICHAS.pegar(quemAceita)?.sexo];
  const valido = (sa === "masculino" && sb === "feminino") || (sa === "feminino" && sb === "masculino") || sa === "intersexo" || sb === "intersexo";
  if (!valido) return null;
  if (sa === "feminino") return quemPede;
  if (sb === "feminino") return quemAceita;
  if (sa === "intersexo" && sb !== "intersexo") return quemPede;
  return quemAceita;
}

/** Quem pode assumir a vaga: qualquer um de nível 10+ enquanto os pais forem noivos ou casados; separados, só a mãe. */
export function soAMae(v: Vaga): string | null {
  const r = relacaoEntre(v.pais[0], v.pais[1]);
  return r?.status === "noivado" || r?.status === "casamento" ? null : v.mae ?? null;
}
export const VAGAS = colecao<Vaga>("vagas-de-filho");
export const vagasAbertas = () => VAGAS.todos().sort(([, a], [, b]) => a.criada - b.criada);

// ---------------- O sim dos pais para assumir ----------------

/** Os pais que precisam aceitar quem quer assumir: os que ainda jogam (têm ficha e não viraram NPC), menos a própria pessoa.
 *  Separados, só a mãe decide (e só ela assume: `soAMae`). Sem ninguém para aceitar, não precisa de pedido. */
export function quemAprova(v: Vaga, u: string): string[] {
  const mae = soAMae(v);
  return (mae ? [mae] : v.pais).filter((p) => p !== u && !!FICHAS.pegar(p) && !ehNpc(p));
}
/** Pode criar a ficha do filho agora: os pais aceitaram (ou não há quem precise aceitar). */
export const liberadaPara = (v: Vaga, u: string) => !quemAprova(v, u).length || v.liberadaPara === u;
/** Os pedidos de assumir que esperam o sim de `p`: [id da vaga, vaga]. */
export const pedidosDeAssumirPara = (p: string) => VAGAS.todos().filter(([, v]) => v.pedido?.precisa.includes(p) && !v.pedido.aceitaram.includes(p));

export function pedirParaAssumir(u: string, id: string, agora = Date.now()): Resultado {
  const v = VAGAS.pegar(id);
  if (!v) return erro("Esse filho já foi assumido.");
  const pode = podeAssumir(u);
  if (!pode.ok) return pode;
  const precisa = quemAprova(v, u);
  if (!precisa.length || v.liberadaPara === u) return { ok: true, frase: "Os pais já deixaram: crie a ficha do filho." };
  if (v.pedido && v.pedido.u !== u) return erro(`${nomeDe(v.pedido.u)} já pediu para assumir este filho: espere a resposta dos pais.`);
  if (v.pedido?.u === u) return erro("Seu pedido já está com os pais.");
  VAGAS.gravar(id, { ...v, pedido: { u, em: agora, precisa, aceitaram: [] } });
  for (const p of precisa) avisoNaConversa(u, p, `👶 ${nomeDe(u)} quer assumir o filho de ${nomeNaArvore(v.pais[0])} & ${nomeNaArvore(v.pais[1])}. Responda em /perfil → 💞 Relações.`, agora);
  return { ok: true, frase: `Pedido feito: falta o sim de ${precisa.map(nomeDe).join(" e ")}.` };
}

export function responderAssumir(p: string, id: string, aceita: boolean, agora = Date.now()): Resultado {
  const v = VAGAS.pegar(id);
  const ped = v?.pedido;
  if (!v || !ped || !ped.precisa.includes(p) || ped.aceitaram.includes(p)) return erro("Não há pedido para você responder.");
  if (!aceita) {
    VAGAS.gravar(id, { ...v, pedido: undefined });
    avisoNaConversa(p, ped.u, `👶 ${nomeDe(p)} não deixou você assumir o filho deles desta vez.`, agora);
    return { ok: true, frase: "Pedido recusado." };
  }
  const aceitaram = [...ped.aceitaram, p];
  if (ped.precisa.every((x) => aceitaram.includes(x))) {
    VAGAS.gravar(id, { ...v, pedido: undefined, liberadaPara: ped.u });
    avisoNaConversa(p, ped.u, `👶 Os pais deixaram! Crie a ficha do filho em 💞 Relações → 👶 Filhos esperando.`, agora);
    return { ok: true, frase: `Aceito: ${nomeDe(ped.u)} já pode criar a ficha do filho de vocês.` };
  }
  VAGAS.gravar(id, { ...v, pedido: { ...ped, aceitaram } });
  return { ok: true, frase: "Aceito: falta o sim do outro pai ou mãe." };
}

export function pedirFilho(de: string, para: string, agora = Date.now()): Resultado {
  const r = relacaoEntre(de, para);
  if (r?.status !== "noivado" && r?.status !== "casamento") return erro("Ter um filho pede noivado ou casamento.");
  const mae = maeDoCasal(de, para);
  if (!mae) return erro("Ter um filho pede um casal com alguém de sexo masculino e alguém de sexo feminino, ou com alguém intersexo.");
  if (GESTACOES.pegar(par(de, para))) return erro("Vocês já têm um pedido ou uma gestação em andamento.");
  if (VAGAS.todos().some(([, v]) => par(...v.pais) === par(de, para))) return erro("O filho de vocês ainda está esperando alguém assumir.");
  GESTACOES.gravar(par(de, para), { de, para, aceito: false, desde: agora, mae });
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
    const mae = g.mae ?? maeDoCasal(g.de, g.para) ?? undefined;
    const raca = racaDoFilho(fa.raca, fb.raca);
    VAGAS.gravar(randomUUID().slice(0, 8), { pais: [g.de, g.para], raca, ...(sobrenome ? { sobrenome } : {}), ...(mae ? { mae } : {}), criada: agora });
    publicarNoticia({
      titulo: "👶 Nasceu!", texto: `**${fa.nome}** e **${fb.nome}** tiveram um bebê${sobrenome ? ` na família ${sobrenome}` : ""}. Quem vai assumir o novo personagem?`, tipo: "auto",
      momento: { tipo: "nascimento", a: mae === g.para ? g.para : g.de, b: mae === g.para ? g.de : g.para, raca, ...(sobrenome ? { sobrenome } : {}) },
    }, agora);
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

/**
 * Coleções que a troca GUARDA: dinheiro e o que sobrar de dívida, imóveis, veículos (mochila filtrada abaixo), árvore e a ficha
 * nova. A localização NÃO fica: o filho começa na cidade escolhida na ficha dele (e uma viagem do antigo não continua).
 */
const FICAM_NA_TROCA = new Set([
  "contas", "investimentos", "emprestimos", "moradias", "hospedagens", "manutencoes", "arvore", "mochilas",
  "rascunhos", "rolagens", "vagas-de-filho",
]);

/**
 * O personagem antigo de `u` vira NPC na árvore e `u` passa a ser o filho da vaga. Chamada pela aprovação da ficha, ANTES de
 * gravar a ficha nova. Devolve o imposto pago, ou erro se a vaga sumiu.
 */
/** Investimentos do espólio viram dinheiro na conta: poupança, CDB (como vencido, sem multa), ações e MiCoin (com a taxa da venda). */
function liquidarInvestimentos(u: string): void {
  const c = carteiraDe(u);
  if (c.poupanca) tirarDaPoupanca(u, c.poupanca);
  for (const cdb of c.cdbs) resgatarCdb(u, cdb.id, Number.MAX_SAFE_INTEGER);
  for (const e of Object.keys(c.acoes)) vender(u, ativoDaAcao(e), Infinity);
  if (c.micoin.qtd) vender(u, ATIVO_MICOIN, Infinity);
}
/** A dívida do empréstimo é paga primeiro com o dinheiro do espólio (conta, depois carteira); o resto passa ao filho. */
function quitarComOEspolio(u: string): void {
  cobrar(u);
  const e = emprestimoDe(u);
  if (!e) return;
  let falta = e.restante;
  for (const de of [`banco:${u}`, `carteira:${u}`] as const) {
    const pago = Math.min(falta, saldoDe(de));
    if (pago) mover(de, "mibank", pago, "emprestimo", "Empréstimo pago pelo espólio");
    falta -= pago;
  }
  if (falta <= 0) EMPRESTIMOS.apagar(u);
  else EMPRESTIMOS.gravar(u, { ...e, restante: falta, vencido: Math.min(e.vencido, falta) });
}

/**
 * O personagem `u` vira NPC na árvore (troca de personagem e ☠️ morte em luta): quem o tinha como pai/mãe (e as vagas de filho,
 * menos `fora`) passa a apontar para o NPC, e os posts do MiGram dele ficam com o NPC (não somem no reset). Devolve o id do NPC.
 */
export function virarNpc(u: string, antigo: Ficha, fora?: string): string {
  const npc = `npc:${randomUUID().slice(0, 8)}`;
  const meu = ARVORE.pegar(u);
  ARVORE.gravar(npc, { pais: meu?.pais ?? [], nome: antigo.nome, raca: antigo.raca, npc: true, ...(meu?.sobrenome ? { sobrenome: meu.sobrenome } : {}) });
  for (const [id, n] of ARVORE.todos()) if (n.pais.includes(u)) ARVORE.gravar(id, { ...n, pais: n.pais.map((p) => (p === u ? npc : p)) });
  for (const [id, v] of VAGAS.todos()) if (v.pais.includes(u) && id !== fora) VAGAS.gravar(id, { ...v, pais: v.pais.map((p) => (p === u ? npc : p)) as [string, string] });
  for (const [id, post] of POSTS.todos()) if (post.autor === u) POSTS.gravar(id, { ...post, autor: npc, nomeDoAutor: antigo.nome });
  return npc;
}

export function trocarDePersonagem(u: string, vagaId: string, antigo: Ficha): { ok: true; imposto: number } | { ok: false; erro: string } {
  const vaga = VAGAS.pegar(vagaId);
  if (!vaga) return erro("Esse filho já foi assumido por outra pessoa.");
  return transacao(() => {
    // 1. O antigo vira NPC: quem tinha ele como pai/mãe passa a apontar para o NPC.
    const npc = virarNpc(u, antigo, vagaId);
    const pais = vaga.pais.map((p) => (p === u ? npc : p));
    // 2. O espólio: os investimentos viram dinheiro (sem multa) e pagam a dívida do empréstimo; só o que sobrar de dívida passa.
    liquidarInvestimentos(u);
    quitarComOEspolio(u);
    // 3. Imposto da herança: 10% do dinheiro (carteira + conta), da conta primeiro.
    const conta = saldoDaConta(u);
    const carteira = saldoDe(`carteira:${u}`);
    const imposto = Math.floor((conta + carteira) * IMPOSTO_DA_HERANCA);
    const daConta = Math.min(conta, imposto);
    if (daConta) mover(`banco:${u}`, "mibank", daConta, "heranca", "Imposto da herança (10%)");
    if (imposto - daConta) mover(`carteira:${u}`, "mibank", imposto - daConta, "heranca", "Imposto da herança (10%)");
    // 4. O resto do antigo sai (nível, itens, emprego, estudos, relações...); fica o que a herança leva.
    resetarDados(u, { manter: FICAM_NA_TROCA, dinheiro: false });
    const m = mochilaDe(u);
    MOCHILAS.gravar(u, { ...m, itens: m.itens.filter((x) => itemPorId(x.id)?.veiculo) });
    // 5. O novo nó: filho dos pais da vaga, com o sobrenome da família.
    ARVORE.gravar(u, { pais, ...(vaga.sobrenome ? { sobrenome: vaga.sobrenome } : {}) });
    VAGAS.apagar(vagaId);
    ganharConquistas(u, ["m_troca"]); // marco: nova geração (depois do reset, que apaga as conquistas do antigo)
    return { ok: true as const, imposto };
  });
}
