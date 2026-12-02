// 💎 PREMIUM (pedido do dono, 27/11/2026): microtransações. A pessoa paga por fora (Pix etc.) e a equipe credita ONYRA (a moeda premium) com
// /admin premium dar (motivo + 📋 logs). A Onyra NÃO é Mi-Yens: fica fora do livro-razão e não compra nada do jogo,
// só os rolls daqui. Pagas com dinheiro real, sobrevivem ao reset e à troca de personagem (coleção em PROTEGIDAS).
//
//   - 🧬 Roll de raça: sorteia raça nova (pelas chances de sempre) com potencial novo para ela. Só até o nível 10.
//   - 🎲 Roll de potencial: sorteia de novo o potencial dos 4 atributos.
//   - 🎯 Roll de potencial (Único Atributo): sorteia de novo o potencial de um atributo só.
// O resultado fica PENDENTE e a pessoa escolhe (decisão do dono): ficar com o novo ou manter o atual (a Onyra já foi gasta).
// Ficar com o novo: atributo acima do potencial novo desce até ele e os pontos que sobram voltam livres; raça nova volta
// TODOS os pontos (os iniciais mudam) e a idade entra na faixa dela.
//
// IDs: prem:abrir | prem:r:<raca|potencial|atributo> | prem:attr (menu do atributo) | prem:d:<novo|atual>

import { AttachmentBuilder, ButtonStyle, MessageFlags, type ButtonInteraction, type Interaction, type StringSelectMenuInteraction } from "discord.js";
import { girando, revelarEDepois } from "./revelacao.ts";
import { desenharFolheto, type Folheto } from "../ui/folheto-imagem.ts";
import { animarRevelacao } from "../ui/destino-imagem.ts";
import { botaoDoGuia } from "../guias/atalho.ts";
import { DESTINOS, PRECO_DO_PACOTE, PRECO_DO_ROLL, PRECO_DO_SLOT, RARIDADES, ROLLS_NO_PACOTE, TROCA_DO_SLOT_MS } from "../data/destinos.ts";
import { CAIXAS_POR_SEMANA, ESSENCIAS_POR_ESCOLHA, PRECO_DA_CAIXA } from "../data/dotes.ts";
import { desenharOQueAOnyraCompra, type ItemDaOnyra } from "../ui/loja-paga-imagem.ts";
import { contaAgora, destinoDe } from "./destino.ts";
import { caixasNaSemana } from "./dotes.ts";
import { ativarImpulso, impulsoAte } from "./impulsos.ts";
import { imagemDasRacasDaLoja } from "./carta-da-raca.ts";
import { colecao, transacao } from "../data/banco.ts";
import {
  ATRIBUTOS, POTENCIAL_X, RACAS, faixaDoPotencial, racaPorChave, rolar, rolarPotencial, sortearRaca,
  type Atributos, type ChaveAtributo, type ChaveRaca, type Raca, type Sorte,
} from "../data/racas.ts";
import { aviso, botao, cartao, COR, divisoria, edicao, imagem, linha, menu, rodape, texto, type Filho, type Payload, type TipoAviso } from "../ui/container.ts";
import { HORAS_DO_BILHETE, itemPorId } from "../data/itens.ts";
import { MOCHILAS, acharItem, darDoCatalogo, mochilaDe, semEspaco } from "./mochila.ts";
import { PACOTE_INICIAL, jaComprouInicial, telaDosPacotes } from "./pagamentos.ts";
import { boostsQueContam, descontoDosBoosts, estaImpulsionando } from "./boosts.ts";
import { desenharResultadoPremium, type Raridade } from "../ui/premium-imagem.ts";
import { aplicarPotencial } from "./ficha/analise.ts";
import { FICHAS, ROLAGENS, caminhoDaImagem } from "./ficha/dados.ts";
import type { Ficha } from "./ficha/regras.ts";
import { PROGRESSO, desfazerPontos, nivelDe, progressoDe } from "./progresso.ts";

export const PRODUTOS = {
  raca: { nome: "Roll de raça", emoji: "🧬", preco: 350, texto: "Sorteia raça nova (chances normais) e o potencial dela. Você escolhe: a nova ou a atual. Até o nível 10" },
  raca_premium: { nome: "Roll premium", emoji: "✳️", preco: 500, texto: "Sorteia raça nova com Humano em só 50% e o potencial dela. Você escolhe: a nova ou a atual. Até o nível 10" },
  potencial: { nome: "Roll de potencial", emoji: "🎲", preco: 300, texto: "Sorteia de novo o potencial (o máximo) dos 4 atributos de uma vez. Você escolhe: o novo ou o atual" },
  // Mais caro que o geral (pedido do dono, 30/11/2026: era 100): aqui a pessoa escolhe QUAL atributo tentar.
  atributo: { nome: "Roll de potencial (Único Atributo)", emoji: "🎯", preco: 400, texto: "Sorteia de novo o potencial (o máximo) de UM atributo à sua escolha. Você escolhe: o novo ou o atual" },
} as const;
export type Produto = keyof typeof PRODUTOS;
export const NIVEL_MAX_DA_RACA = 10;
const ehRaca = (t: Produto) => t === "raca" || t === "raca_premium";

/**
 * Chances do ✳️ Roll premium (pedido do dono, 27/11/2026): o Humano cai para 50% (`HUMANO_NO_PREMIUM`) e as outras raças dividem a
 * outra metade na MESMA proporção do roll comum (regra de 3: cada uma × 50/20), então Anjo e Demônio continuam as mais raras.
 */
export const HUMANO_NO_PREMIUM = 50;
export function chancesDoPremium(): Record<string, number> {
  const humano = RACAS.find((r) => r.chave === "humano")!.chance;
  const fator = (100 - HUMANO_NO_PREMIUM) / (100 - humano);
  return { humano: HUMANO_NO_PREMIUM, ...Object.fromEntries(RACAS.filter((r) => r.chave !== "humano").map((r) => [r.chave, r.chance * fator])) };
}
function sortearRacaPremium(sorte: Sorte): Raca {
  const ch = chancesDoPremium();
  let alvo = sorte() * 100;
  for (const r of RACAS) {
    alvo -= ch[r.chave] ?? 0;
    if (alvo < 0) return r;
  }
  return RACAS[0]!;
}
const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
/** As chances, por extenso (transparência: quem paga vê as chances antes, como pedem as lojas de app). */
export const textoDasChances = () => {
  const ch = chancesDoPremium();
  return RACAS.filter((r) => r.chave in ch).map((r) => `${r.emoji} ${r.nome} ${pct(r.chance)} → **${pct(ch[r.chave]!)}**`).join(" ・ ");
};

/**
 * O roll pago esperando a escolha. Guarda de QUAL ficha ele é (`ficha` = aprovadaEm, `racaDe` = a raça no roll) e o `preco`:
 * se o personagem mudou (reset, troca de personagem) ou a raça passou do nível 10 antes da escolha, não se aplica e a Onyra volta.
 */
export interface Pendente { tipo: Produto; raca?: ChaveRaca; potencial: Atributos; atributo?: ChaveAtributo; ficha?: string; racaDe?: ChaveRaca; preco?: number; /** Pago com um vale (Pacote Inicial), não com Onyra. */ vale?: boolean }
// A carteira mora em onyra.ts (as conquistas pagam por lá); aqui só se reexporta.
import { PREMIUM, gemasDe, type Premium } from "./onyra.ts";
export { PREMIUM, gemasDe, type Premium };

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });
const ehProduto = (p: string): p is Produto => p in PRODUTOS;
const ehAtributo = (c: string): c is ChaveAtributo => ATRIBUTOS.some((a) => a.chave === c);

/**
 * Bilhetes da loja premium (pedido do dono, 27/11/2026): compra com Onyra e o item vai para a mochila; a pessoa ativa quando quiser
 * (⏫ Ativar na ficha do item: HORAS_DO_BILHETE, src/sistemas/impulsos.ts). Preço em Onyra.
 */
export const ITENS_DA_LOJA: Readonly<Record<string, number>> = { impulso_xp: 250, impulso_ienes: 250 };

export function comprarItemPremium(u: string, id: string): Resultado<{ nome: string }> {
  const preco = ITENS_DA_LOJA[id];
  const c = itemPorId(id);
  if (!preco || !c) return erro("Esse item não está na loja premium.");
  if (!FICHAS.pegar(u)) return erro("O bilhete vai para a mochila do personagem: você precisa de ficha aprovada.");
  return transacao(() => {
    const p = PREMIUM.pegar(u) ?? { gemas: 0 };
    const vale = (p.vales?.[id] ?? 0) > 0;
    if (!vale && p.gemas < preco) return erro(`Falta Onyra: custa 💎 ${preco} e você tem 💎 ${p.gemas}.`);
    const antes = mochilaDe(u);
    const r = darDoCatalogo(antes, id, 1);
    if (!r.ok) return erro(r.erro);
    const cheia = semEspaco(u, antes, r.mochila);
    if (cheia) return erro(cheia);
    MOCHILAS.gravar(u, r.mochila);
    if (vale) PREMIUM.gravar(u, { ...p, vales: { ...p.vales, [id]: (p.vales?.[id] ?? 1) - 1 } });
    else PREMIUM.gravar(u, { ...p, gemas: p.gemas - preco, gastas: (p.gastas ?? 0) + preco });
    return { ok: true as const, nome: c.nome };
  });
}

/** Equipe: soma (ou tira, com n negativo) Onyra. Nunca deixa negativo. */
export function mudarGemas(u: string, n: number): Resultado<{ antes: number; depois: number }> {
  if (!Number.isInteger(n) || !n) return erro("Quantidade inválida.");
  return transacao(() => {
    const p = PREMIUM.pegar(u) ?? { gemas: 0 };
    if (p.gemas + n < 0) return erro(`A pessoa só tem ${p.gemas} Onyra.`);
    PREMIUM.gravar(u, { ...p, gemas: p.gemas + n });
    return { ok: true as const, antes: p.gemas, depois: p.gemas + n };
  });
}

/** Paga e sorteia; o resultado fica pendente até a pessoa escolher. */
export function rolarPremium(u: string, tipo: Produto, atributo?: ChaveAtributo, sorte: Sorte = Math.random): Resultado<{ pendente: Pendente }> {
  return transacao(() => {
    const f = FICHAS.pegar(u);
    const raca = racaPorChave(f?.raca);
    if (!f || !raca) return erro("Os rolls são do personagem: você precisa de ficha aprovada.");
    const p = PREMIUM.pegar(u) ?? { gemas: 0 };
    if (p.pendente) return erro("Escolha antes o resultado do roll anterior.");
    const { preco } = PRODUTOS[tipo];
    // Vale do Pacote Inicial: paga o roll no lugar da Onyra.
    const vale = (p.vales?.[tipo] ?? 0) > 0;
    if (!vale && p.gemas < preco) return erro(`Falta Onyra: custa 💎 ${preco} e você tem 💎 ${p.gemas}.`);
    if (ehRaca(tipo) && nivelDe(progressoDe(u).xp).nivel > NIVEL_MAX_DA_RACA) return erro(`A raça só pode ser trocada até o nível ${NIVEL_MAX_DA_RACA}.`);
    if (tipo === "atributo" && !atributo) return erro("Escolha o atributo.");
    let pendente: Pendente;
    if (ehRaca(tipo)) {
      const nova = tipo === "raca_premium" ? sortearRacaPremium(sorte) : sortearRaca(sorte);
      pendente = { tipo, raca: nova.chave, potencial: rolarPotencial(nova, sorte), ficha: f.aprovadaEm, racaDe: f.raca, preco };
    } else if (tipo === "potencial") {
      pendente = { tipo, potencial: rolarPotencial(raca, sorte), ficha: f.aprovadaEm, racaDe: f.raca, preco };
    } else {
      pendente = { tipo, atributo, potencial: { ...f.potencial, [atributo!]: rolar(faixaDoPotencial(raca.inicial[atributo!]), sorte) }, ficha: f.aprovadaEm, racaDe: f.raca, preco };
    }
    if (vale) {
      pendente = { ...pendente, preco: 0, vale: true };
      PREMIUM.gravar(u, { ...p, vales: { ...p.vales, [tipo]: (p.vales?.[tipo] ?? 1) - 1 }, pendente });
    } else PREMIUM.gravar(u, { ...p, gemas: p.gemas - preco, gastas: (p.gastas ?? 0) + preco, pendente });
    return { ok: true as const, pendente };
  });
}

/** Ficar com o novo (true) ou manter o atual (false). Devolve a ficha gravada quando mudou. */
export function decidir(u: string, ficarComNovo: boolean): Resultado<{ ficha?: Ficha; devolvido?: string }> {
  return transacao(() => {
    const p = PREMIUM.pegar(u);
    if (!p?.pendente) return erro("Não há roll esperando escolha.");
    const { pendente, ...resto } = p;
    PREMIUM.gravar(u, resto);
    const f = FICHAS.pegar(u);
    // O roll é de UM personagem e a raça só até o nível 10: senão não se aplica e a Onyra volta (nos dois botões).
    const outro = !f || (pendente.ficha !== undefined && pendente.ficha !== f.aprovadaEm) || (pendente.racaDe !== undefined && pendente.racaDe !== f.raca);
    const passou = !!f && ehRaca(pendente.tipo) && nivelDe(progressoDe(u).xp).nivel > NIVEL_MAX_DA_RACA;
    if (outro || passou) {
      if (pendente.vale) {
        PREMIUM.gravar(u, { ...resto, vales: { ...resto.vales, [pendente.tipo]: (resto.vales?.[pendente.tipo] ?? 0) + 1 } });
        return { ok: true as const, devolvido: `${outro ? "Esse roll era de outro personagem" : `A raça só troca até o nível ${NIVEL_MAX_DA_RACA}`}: não foi aplicado e o vale voltou.` };
      }
      const preco = pendente.preco ?? PRODUTOS[pendente.tipo].preco;
      PREMIUM.gravar(u, { ...resto, gemas: resto.gemas + preco, gastas: Math.max(0, (resto.gastas ?? 0) - preco) });
      return { ok: true as const, devolvido: `${outro ? "Esse roll era de outro personagem" : `A raça só troca até o nível ${NIVEL_MAX_DA_RACA}`}: não foi aplicado e os 💎 ${preco} voltaram.` };
    }
    if (!ficarComNovo) return { ok: true as const };
    if (!f) return { ok: true as const };
    let prog = progressoDe(u);
    let atributos = { ...f.atributos };
    let nova: Ficha;
    if (ehRaca(pendente.tipo)) {
      const r = racaPorChave(pendente.raca)!;
      prog = { ...prog, ...desfazerPontos(atributos, prog).progresso };
      atributos = { ...r.inicial };
      nova = { ...f, raca: r.chave, idade: Math.min(r.idade[1], Math.max(r.idade[0], f.idade)), atributos, potencial: pendente.potencial, pago: true }; // 💎 pago: o personagem novo pode manter (permanentes.ts)
      const rol = ROLAGENS.pegar(u);
      ROLAGENS.gravar(u, { ...(rol ?? {}), raca: r.chave, potencial: pendente.potencial });
    } else {
      // Roll de potencial (Único Atributo): só ele muda (o resto vem da ficha de agora, caso a equipe tenha mexido no meio).
      const pot = pendente.tipo === "atributo" ? { ...f.potencial, [pendente.atributo!]: pendente.potencial[pendente.atributo!] } : pendente.potencial;
      // Atributo acima do potencial novo desce até ele; a diferença volta como ponto livre.
      const dist = { ...prog.distribuidos };
      let volta = 0;
      for (const a of ATRIBUTOS) {
        const k = a.chave;
        const sobra = atributos[k] - pot[k];
        if (sobra <= 0) continue;
        atributos[k] = pot[k];
        const dk = Math.min(sobra, dist[k] ?? 0);
        dist[k] = (dist[k] ?? 0) - dk;
        volta += dk;
      }
      prog = { ...prog, pontosGastos: Math.max(0, prog.pontosGastos - volta), distribuidos: dist };
      nova = { ...f, atributos, potencial: pot, pago: true };
    }
    PROGRESSO.gravar(u, prog);
    return { ok: true as const, ficha: FICHAS.gravar(u, nova) };
  });
}

// ---------------- Telas ----------------
// As duas telas são IMAGENS (src/ui/premium-imagem.ts, pedido do dono 27/11/2026): a vitrine dos rolls com as chances e o
// resultado como carta de gacha com o ATUAL × NOVO. No container ficam só o recado, os botões e o menu.

/** Raridade pela chance: a mais comum, as do meio e as mais raras (híbrido, que não sai no sorteio, conta como rara). */
export function raridadeDaRaca(r: Raca): Raridade {
  const chances = RACAS.map((x) => x.chance);
  if (!r.chance) return "rara";
  return r.chance >= Math.max(...chances) ? "comum" : r.chance <= Math.min(...chances) ? "rarissima" : "rara";
}
const NOME_DA_RARIDADE: Record<Raridade, string> = { comum: "COMUM", rara: "RARA", rarissima: "RARÍSSIMA" };
const racaNaTela = (r: Raca) => ({ emoji: r.emoji, nome: r.nome, raridade: raridadeDaRaca(r) });
const ladoDoRoll = (r: Raca, atual: Atributos, potencial: Atributos) => ({
  raca: racaNaTela(r),
  atributos: ATRIBUTOS.map((a) => ({ emoji: a.emoji, nome: a.nome, atual: atual[a.chave], potencial: potencial[a.chave] })),
});
/** A sorte do roll de potencial: onde caiu na faixa de cada atributo sorteado (0 = o inicial, 1 = o teto), em média. */
export function sorteDoPotencial(raca: Raca, pot: Atributos, so?: ChaveAtributo): Raridade {
  const chaves = so ? [so] : ATRIBUTOS.map((a) => a.chave);
  const media = chaves.reduce((s, k) => {
    const [min, max] = faixaDoPotencial(raca.inicial[k]);
    return s + (max > min ? (pot[k] - min) / (max - min) : 1);
  }, 0) / chaves.length;
  return media >= 0.75 ? "rarissima" : media >= 0.4 ? "rara" : "comum";
}
const SELO_DA_SORTE: Record<Raridade, string> = { comum: "SORTE COMUM", rara: "SORTE BOA", rarissima: "SORTE GRANDE" };
const RODAPE_DA_LOJA = "Ganhe Onyra nas conquistas (/perfil → Hoje) ou com a equipe (ticket no suporte). Ela não vira Mi-Yens e só serve aqui.";
const somaDe = (a: Atributos) => ATRIBUTOS.reduce((s, x) => s + a[x.chave], 0);
const webp = (b: Buffer, nome: string) => new AttachmentBuilder(b, { name: nome });

export async function telaPremium(u: string, recado?: { tipo: TipoAviso; frase: string }): Promise<Payload> {
  const f = FICHAS.pegar(u);
  const p = PREMIUM.pegar(u) ?? { gemas: 0 };
  const raca = racaPorChave(f?.raca);
  const nivel = nivelDe(progressoDe(u).xp).nivel;

  // Roll esperando escolha: a carta e o ATUAL × NOVO.
  if (p.pendente && f && raca) {
    const pe = p.pendente;
    let img: Buffer;
    let alt: string;
    if (ehRaca(pe.tipo)) {
      const nova = racaPorChave(pe.raca) ?? raca;
      const rar = raridadeDaRaca(nova);
      img = await desenharResultadoPremium(COR.personagens, {
        produto: PRODUTOS[pe.tipo], gemas: p.gemas, ehRaca: true,
        carta: { emoji: nova.emoji, titulo: nova.nome, sub: `${pct(nova.chance)} no roll comum ・ ${pct(chancesDoPremium()[nova.chave] ?? 0)} no Roll premium`, selo: NOME_DA_RARIDADE[rar], raridade: rar },
        atual: ladoDoRoll(raca, f.atributos, f.potencial),
        // Raça nova: os atributos voltam ao inicial dela.
        novo: ladoDoRoll(nova, nova.inicial, pe.potencial),
        nota: "Ficar com a raça nova devolve todos os seus pontos de atributo (os iniciais mudam) e ajusta a idade à faixa dela.",
      });
      alt = `Resultado: ${nova.nome} (antes ${raca.nome}). Potencial novo: ${ATRIBUTOS.map((a) => `${a.nome} ${pe.potencial[a.chave]}`).join(", ")}`;
    } else {
      const so = pe.tipo === "atributo" ? pe.atributo : undefined;
      const pot = so ? { ...f.potencial, [so]: pe.potencial[so] } : pe.potencial;
      // Atributo acima do potencial novo desce até ele (como em decidir).
      const atual = Object.fromEntries(ATRIBUTOS.map((a) => [a.chave, Math.min(f.atributos[a.chave], pot[a.chave])])) as Atributos;
      const rar = sorteDoPotencial(raca, pot, so);
      const at = so ? ATRIBUTOS.find((a) => a.chave === so)! : null;
      img = await desenharResultadoPremium(COR.personagens, {
        produto: PRODUTOS[pe.tipo], gemas: p.gemas, ehRaca: false,
        carta: at
          ? { emoji: at.emoji, titulo: `${at.nome} ${pot[at.chave]}`, sub: `antes ${f.potencial[at.chave]} ・ faixa de ${faixaDoPotencial(raca.inicial[at.chave]).join(" a ")}`, selo: SELO_DA_SORTE[rar], raridade: rar }
          : { emoji: PRODUTOS.potencial.emoji, titulo: "Potencial novo", sub: `soma ${somaDe(pot)} ・ antes ${somaDe(f.potencial)}`, selo: SELO_DA_SORTE[rar], raridade: rar },
        atual: ladoDoRoll(raca, f.atributos, f.potencial),
        novo: ladoDoRoll(raca, atual, pot),
        ...(at ? { destaque: at.nome } : {}),
        nota: "Se um atributo estiver acima do potencial novo, ele desce até lá e os pontos que sobrarem voltam livres.",
      });
      alt = `Resultado: potencial ${ATRIBUTOS.map((a) => `${a.nome} ${f.potencial[a.chave]} → ${pot[a.chave]}`).join(", ")}`;
    }
    return cartao("personagens", [
      imagem("attachment://premium.webp", alt.slice(0, 1000)),
      recado ? aviso(recado.tipo, recado.frase) : null,
      aviso("aviso", "Escolha com calma: a opção que você deixar não volta."),
      linha(
        botao({ id: "prem:d:novo", rotulo: "Ficar com o novo", emoji: "✨", estilo: ButtonStyle.Success }),
        botao({ id: "prem:d:atual", rotulo: "Manter o atual", emoji: "↩️" }),
      ),
    ], { anexos: [webp(img, "premium.webp")], efemera: true, modulo: "premium" });
  }

  return telaCentral(u, recado);
}

// ---------------- A navegação (pedido do dono, 30/11/2026: "muito botão", "girar de novo", "melhore a navegação") ----------------
//
//   💎 Central: uma imagem com os 6 blocos (Raça, Potencial, Destinos, Dotes, Bilhetes, Comprar Onyra) e 2 fileiras de botões.
//   🧬 Raça / 🎲 Potencial / 🆙 Bilhetes: a seção com a sua imagem, só os botões dela e o ↩️ Premium. Depois de escolher o
//   resultado (ou comprar um bilhete), a pessoa volta para a seção com o 🔁 Girar de novo na frente.
//   Destinos e Dotes abrem as telas deles (dest:inicio, dote:ver).

export type Secao = "raca" | "pot" | "bil";
/** O que o 🔁 Girar de novo repete: um produto, o roll de um atributo ("atributo:corpo") ou um bilhete ("item:impulso_xp"). */
type DeNovo = string;
const n = (x: number) => x.toLocaleString("pt-BR");
const ONYRA = (x: number) => `${n(x)} Onyra`;
const voltarAoPremium = () => botao({ id: "prem:inicio", rotulo: "Premium", emoji: "↩️" });
const secaoDo = (tipo: Produto): Secao => (ehRaca(tipo) ? "raca" : "pot");

async function comFolheto(f: Folheto, alt: string, filhos: readonly Filho[], recado?: { tipo: TipoAviso; frase: string }): Promise<Payload> {
  const png = await desenharFolheto(COR.personagens, f);
  return cartao("personagens", [
    imagem("attachment://premium.webp", alt.slice(0, 1000)),
    recado ? aviso(recado.tipo, recado.frase) : null,
    ...filhos,
  ], { anexos: [webp(png, "premium.webp")], efemera: true, modulo: "premium" });
}

/**
 * 🛍️ TUDO o que a Onyra compra, com o que cada coisa faz: a MESMA lista (e a mesma imagem) no painel do 💎・loja-premium e na
 * central do /premium (pedido do dono, 01/12/2026: "não deixar 2 versões da mesma tela"). Com `u`, a etiqueta de cada item diz o
 * que vale para a pessoa (vale, comprado, fechado). Na ordem dos botões da central. Coisa nova paga com Onyra entra AQUI.
 */
export function itensDaOnyra(u?: string): ItemDaOnyra[] {
  const p = u ? PREMIUM.pegar(u) : undefined;
  const f = u ? FICHAS.pegar(u) : undefined;
  const vale = (k: string) => (p?.vales?.[k] ? { emoji: "🎁", texto: `vale (${p.vales[k]})` } : undefined);
  const racaFechada = u && f && nivelDe(progressoDe(u).xp).nivel > NIVEL_MAX_DA_RACA ? { emoji: "🔒", texto: `só até o nível ${NIVEL_MAX_DA_RACA}` } : undefined;
  const caixas = u && f ? caixasNaSemana(u) : 0;
  const produto = (k: Produto): ItemDaOnyra => ({
    emoji: PRODUTOS[k].emoji, nome: PRODUTOS[k].nome, preco: PRODUTOS[k].preco, efeito: `${PRODUTOS[k].texto}.`,
    etiqueta: (ehRaca(k) ? racaFechada : undefined) ?? vale(k),
  });
  return [
    produto("raca"), produto("raca_premium"), produto("potencial"), produto("atributo"),
    { emoji: "🌠", nome: "Roll de Destino", preco: PRECO_DO_ROLL, efeito: `Sorteia um dos ${DESTINOS.length} Destinos (o poder grande do personagem, um ativo por vez). Pity: Raro garantido a cada ${RARIDADES.raro.pity?.garantia ?? 10}. Você escolhe: o novo ou o atual.` },
    { emoji: "🎴", nome: `${ROLLS_NO_PACOTE} rolls de Destino`, preco: PRECO_DO_PACOTE, efeito: `${ROLLS_NO_PACOTE} sorteios de uma vez, ${n(PRECO_DO_ROLL * ROLLS_NO_PACOTE - PRECO_DO_PACOTE)} mais barato que um por um. Você fica com um dos ${ROLLS_NO_PACOTE} ou mantém o atual.` },
    {
      emoji: "🗄️", nome: "Slot de Destino", preco: PRECO_DO_SLOT, efeito: `Compra única, fica na conta (a troca de personagem não tira). Guarda um 2º Destino sem efeito para trocar com o ativo, 1 vez a cada ${TROCA_DO_SLOT_MS / 3_600_000} h.`,
      etiqueta: u && contaAgora(u).slot ? { emoji: "✅", texto: "comprado" } : undefined,
    },
    {
      emoji: "🧩", nome: "Caixa de Dotes", preco: PRECO_DA_CAIXA, efeito: `Sorteia 1 Dote (talento) para a sua coleção, até ${CAIXAS_POR_SEMANA} por semana. Repetido vira Essência; ${ESSENCIAS_POR_ESCOLHA} Essências = você escolhe um Dote.`,
      etiqueta: caixas >= CAIXAS_POR_SEMANA ? { emoji: "📅", texto: `${caixas}/${CAIXAS_POR_SEMANA} na semana` } : undefined,
    },
    ...Object.entries(ITENS_DA_LOJA).flatMap(([id, preco]) => {
      const it = itemPorId(id);
      return it ? [{ emoji: it.emoji, nome: it.nome, preco, efeito: `${it.efeito}.`, etiqueta: vale(id) }] : [];
    }),
  ];
}

/** 💎 A central: o "O que a Onyra compra" (a MESMA imagem do painel da loja) com o personagem, os vales e a Onyra em cima. */
async function telaCentral(u: string, recado?: { tipo: TipoAviso; frase: string }): Promise<Payload> {
  const f = FICHAS.pegar(u);
  const p = PREMIUM.pegar(u) ?? { gemas: 0 };
  const raca = racaPorChave(f?.raca);
  const nivel = nivelDe(progressoDe(u).xp).nivel;
  const vales = Object.values(p.vales ?? {}).reduce((s: number, x) => s + (x ?? 0), 0);
  const itens = itensDaOnyra(u);
  const botoes = [
    linha(
      botao({ id: "prem:sec:raca", rotulo: "Raça", emoji: "🧬", desativado: !f }),
      botao({ id: "prem:sec:pot", rotulo: "Potencial", emoji: "🎲", desativado: !f }),
      botao({ id: "dest:inicio", rotulo: "Destinos", emoji: "🌠", desativado: !f }),
      botao({ id: "dote:ver", rotulo: "Dotes", emoji: "🧩", desativado: !f }),
      botao({ id: "prem:sec:bil", rotulo: "Bilhetes", emoji: "🆙", desativado: !f }),
    ),
    linha(
      botao({ id: "prem:loja", rotulo: "Comprar Onyra", emoji: "💳", estilo: ButtonStyle.Success }),
      botaoDoGuia("premium", "prem:inicio"),
    ),
  ];
  const alt = `Premium: ${n(p.gemas)} Onyra${vales ? `, ${vales} vale(s)` : ""}. ${itens.map((x) => `${x.nome} (${x.etiqueta?.texto ?? `${n(x.preco)} Onyra`})`).join(", ")}.`;
  try {
    const png = await desenharOQueAOnyraCompra(itens, {
      emoji: "💎", titulo: "Premium",
      sub: f ? `${f.nome} ・ ${raca?.nome ?? ""} ・ nível ${nivel} ・ os botões abrem cada um` : "os rolls são do personagem: primeiro, a ficha aprovada",
      chips: [...(vales ? [{ emoji: "🎁", texto: `${vales} vale(s)` }] : []), { emoji: "💎", texto: ONYRA(p.gemas) }],
    });
    return cartao("personagens", [imagem("attachment://premium.webp", alt.slice(0, 1000)), recado ? aviso(recado.tipo, recado.frase) : null, ...botoes],
      { anexos: [webp(png, "premium.webp")], efemera: true, modulo: "premium" });
  } catch (e) {
    console.error("Premium (central):", e);
    return cartao("personagens", [
      texto(`💎 **Premium** ・ ${ONYRA(p.gemas)}${vales ? ` ・ 🎁 ${vales} vale(s)` : ""}`),
      recado ? aviso(recado.tipo, recado.frase) : null,
      texto(itens.map((x) => `${x.emoji} **${x.nome}** ・ ${x.etiqueta?.texto ?? ONYRA(x.preco)}`).join("\n")),
      ...botoes,
    ], { efemera: true, modulo: "premium" });
  }
}

/** Uma seção (Raça, Potencial ou Bilhetes), com o 🔁 Girar de novo na frente quando a pessoa acabou de rolar/comprar. */
export async function telaSecao(u: string, secao: Secao, recado?: { tipo: TipoAviso; frase: string }, deNovo?: DeNovo): Promise<Payload> {
  const f = FICHAS.pegar(u);
  const raca = racaPorChave(f?.raca);
  if (!f || !raca) return telaCentral(u, recado ?? { tipo: "erro", frase: "Os rolls são do personagem: você precisa de ficha aprovada." });
  const p = PREMIUM.pegar(u) ?? { gemas: 0 };
  const nivel = nivelDe(progressoDe(u).xp).nivel;
  const vale = (k: string) => p.vales?.[k] ?? 0;
  const pode = (k: Produto) => (vale(k) > 0 || p.gemas >= PRODUTOS[k].preco) && !(ehRaca(k) && nivel > NIVEL_MAX_DA_RACA);
  const precoDo = (k: Produto) => (vale(k) ? `vale (${vale(k)})` : ONYRA(PRODUTOS[k].preco));
  const botaoDo = (k: Produto) => botao({
    id: `prem:r:${k}`, emoji: deNovo === k ? "🔁" : PRODUTOS[k].emoji, rotulo: deNovo === k ? `Girar de novo ・ ${precoDo(k)}` : `${PRODUTOS[k].nome} ・ ${precoDo(k)}`,
    estilo: deNovo === k ? ButtonStyle.Success : ButtonStyle.Primary, desativado: !pode(k),
  });

  if (secao === "raca") {
    const sub = `Você é ${raca.nome} ・ nível ${nivel}${nivel > NIVEL_MAX_DA_RACA ? ` (a raça só troca até o ${NIVEL_MAX_DA_RACA})` : ` ・ troca até o nível ${NIVEL_MAX_DA_RACA}`} ・ ${ONYRA(p.gemas)}`;
    const png = await imagemDasRacasDaLoja(COR.personagens, "Rolls de raça", sub, chancesDoPremium());
    const ordem: Produto[] = deNovo === "raca_premium" ? ["raca_premium", "raca"] : ["raca", "raca_premium"];
    return cartao("personagens", [
      imagem("attachment://premium.webp", `Rolls de raça. Chances (comum → premium): ${textoDasChances().replace(/\*\*/g, "")}`.slice(0, 1000)),
      recado ? aviso(recado.tipo, recado.frase) : null,
      linha(...ordem.map(botaoDo), voltarAoPremium()),
    ], { anexos: [webp(png, "premium.webp")], efemera: true, modulo: "premium" });
  }

  if (secao === "pot") {
    const so = deNovo?.startsWith("atributo:") ? deNovo.slice(9) : null;
    const at = so ? ATRIBUTOS.find((a) => a.chave === so) : undefined;
    const folheto: Folheto = {
      emoji: "🎲", titulo: "Rolls de potencial", sub: `${raca.emoji} ${raca.nome} ・ o potencial é o máximo de cada atributo, entre o inicial e ${POTENCIAL_X}×`,
      chips: [{ emoji: "💎", texto: ONYRA(p.gemas) }], colunas: 4,
      caixas: ATRIBUTOS.map((a) => {
        const [min, max] = faixaDoPotencial(raca.inicial[a.chave]);
        return { emoji: a.emoji, titulo: a.nome, linhas: [
          { emoji: "📍", texto: "Hoje", destaque: String(f.atributos[a.chave]) },
          { emoji: "⭐", texto: "Potencial", destaque: String(f.potencial[a.chave]) },
          { emoji: "🎯", texto: "A faixa", destaque: `${min} a ${max}` },
        ], nota: f.potencial[a.chave] >= max ? "Já no máximo da raça." : `Pode subir até ${max}.` };
      }),
    };
    const explica = texto(`-# Rolou: o novo aparece ao lado do atual e você escolhe qual fica. Ficou com o novo e um atributo passou do potencial? Ele desce e os pontos que sobram voltam livres.`);
    return comFolheto(folheto, `Potencial de ${f.nome}: ${ATRIBUTOS.map((a) => `${a.nome} ${f.atributos[a.chave]}/${f.potencial[a.chave]}`).join(", ")}.`, [
      at && pode("atributo")
        ? linha(botao({ id: `prem:ra:${at.chave}`, emoji: "🔁", rotulo: `Girar de novo: ${at.nome} ・ ${vale("atributo") ? `vale (${vale("atributo")})` : ONYRA(PRODUTOS.atributo.preco)}`, estilo: ButtonStyle.Success }))
        : null,
      explica,
      linha(botaoDo("potencial"), voltarAoPremium()),
      pode("atributo")
        ? menu("prem:attr", `🎯 ${PRODUTOS.atributo.nome} (${vale("atributo") ? "vale" : ONYRA(PRODUTOS.atributo.preco)}): qual?`, ATRIBUTOS.map((a) => ({
          valor: a.chave, rotulo: `${a.nome} (hoje ${f.potencial[a.chave]})`, emoji: a.emoji,
          descricao: `Sorteia de ${faixaDoPotencial(raca.inicial[a.chave]).join(" a ")}`,
        })))
        : null,
    ], recado);
  }

  // 🆙 Bilhetes: o que tem na mochila, o que está ligado e comprar (o 🔁 compra outro igual).
  const m = mochilaDe(u);
  const agora = Date.now();
  const folheto: Folheto = {
    emoji: "🆙", titulo: "Bilhetes 2×", sub: `${HORAS_DO_BILHETE} h cada ・ vão para a mochila e você ativa quando quiser`, chips: [{ emoji: "💎", texto: ONYRA(p.gemas) }], colunas: 2,
    caixas: Object.entries(ITENS_DA_LOJA).map(([id, preco], k) => {
      const it = itemPorId(id)!;
      const ate = it.impulso ? impulsoAte(u, it.impulso, agora) : null;
      return { emoji: it.emoji, titulo: it.nome, direita: vale(id) ? `vale (${vale(id)})` : ONYRA(preco), cor: k ? "#8FE3B0" : "#FFC46E", linhas: [
        { emoji: "🎒", texto: "Na mochila", destaque: String(acharItem(m, it.nome)?.qtd ?? 0) },
        { emoji: "⏫", texto: "Ligado agora", destaque: ate ? `até ${new Date(ate).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })}` : "não" },
      ], nota: it.efeito };
    }),
  };
  const ids = Object.keys(ITENS_DA_LOJA);
  const ordem = deNovo?.startsWith("item:") ? [deNovo.slice(5), ...ids.filter((x) => x !== deNovo.slice(5))] : ids;
  return comFolheto(folheto, Object.entries(ITENS_DA_LOJA).map(([id, preco]) => `${itemPorId(id)?.nome} (${preco} Onyra): ${itemPorId(id)?.efeito}`).join(" "), [
    texto(`-# Só começa a contar no ⏫ Ativar (${HORAS_DO_BILHETE} h); ativar outro igual soma mais ${HORAS_DO_BILHETE} h. Na troca de personagem, os bilhetes continuam seus.`),
    linha(...ordem.map((id) => {
      const it = itemPorId(id)!;
      const de = deNovo === `item:${id}`;
      return botao({
        id: `prem:item:${id}`, emoji: de ? "🔁" : it.emoji, rotulo: `${de ? "Comprar outro" : it.nome} ・ ${vale(id) ? `vale (${vale(id)})` : ONYRA(ITENS_DA_LOJA[id]!)}`,
        estilo: de ? ButtonStyle.Success : ButtonStyle.Primary, desativado: !vale(id) && p.gemas < ITENS_DA_LOJA[id]!,
      });
    }), voltarAoPremium()),
    // Ativar direto daqui (o mesmo ⏫ da mochila).
    ids.some((id) => acharItem(m, itemPorId(id)!.nome)) ? linha(...ids.filter((id) => acharItem(m, itemPorId(id)!.nome)).map((id) =>
      botao({ id: `prem:at:${id}`, emoji: "⏫", rotulo: `Ativar ${itemPorId(id)!.nome.replace("Bilhete ", "")} (${HORAS_DO_BILHETE} h)` }))) : null,
  ], recado);
}

/** A revelação em GIF do roll que acabou de sair (o mesmo motor do Destino; a cor segue a raridade da raça ou a sorte do potencial). */
export async function revelacaoDoRoll(u: string): Promise<Buffer | null> {
  const f = FICHAS.pegar(u);
  const pe = PREMIUM.pegar(u)?.pendente;
  const raca = racaPorChave(f?.raca);
  if (!f || !pe || !raca) return null;
  const naCor: Record<Raridade, "incomum" | "epico" | "lendario"> = { comum: "incomum", rara: "epico", rarissima: "lendario" };
  if (ehRaca(pe.tipo)) {
    const nova = racaPorChave(pe.raca) ?? raca;
    const rar = raridadeDaRaca(nova);
    return animarRevelacao({ emoji: nova.emoji, nome: nova.nome, raridade: naCor[rar], selo: NOME_DA_RARIDADE[rar], antes: "Quem você vai ser...?", titulo: `${nova.nome.toUpperCase()}!`, sub: `${NOME_DA_RARIDADE[rar]} ・ ${pct(pe.tipo === "raca_premium" ? chancesDoPremium()[nova.chave] ?? nova.chance : nova.chance)} de chance` });
  }
  const so = pe.tipo === "atributo" ? pe.atributo : undefined;
  const pot = so ? { ...f.potencial, [so]: pe.potencial[so] } : pe.potencial;
  const rar = sorteDoPotencial(raca, pot, so);
  const at = so ? ATRIBUTOS.find((a) => a.chave === so)! : null;
  return animarRevelacao({
    emoji: at?.emoji ?? PRODUTOS.potencial.emoji, nome: at ? `${at.nome} ${pot[at.chave]}` : `Soma ${somaDe(pot)}`, raridade: naCor[rar], selo: SELO_DA_SORTE[rar],
    antes: at ? `Rolando ${at.nome}...` : "Os dados estão rolando...", titulo: `${SELO_DA_SORTE[rar]}!`,
    sub: at ? `${at.nome}: ${f.potencial[at.chave]} → ${pot[at.chave]}` : ATRIBUTOS.map((a) => `${a.nome} ${pot[a.chave]}`).join(" ・ "),
  });
}

/** Trata `prem:*`, sempre para quem clicou. */
export async function tratarPremium(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("prem:") || !(i.isButton() || i.isStringSelectMenu())) return false;
  const u = i.user.id;
  const [, acao, arg] = id.split(":");
  // As telas são imagem: responde ao clique antes de desenhar (3 s do Discord).
  const trocar = async (tela: Promise<Payload>) => {
    if (!i.deferred && !i.replied) await i.deferUpdate();
    await i.editReply(edicao(await tela));
  };
  const rolar = async (tipo: Produto, atributo?: ChaveAtributo) => {
    await i.deferUpdate();
    const r = rolarPremium(u, tipo, atributo);
    if (!r.ok) return trocar(telaSecao(u, secaoDo(tipo), { tipo: "erro", frase: r.erro }));
    // Primeiro o GIF sozinho, depois o ATUAL × NOVO (pedido do dono: "nunca os 2 juntos"; revelacao.ts).
    const clique = i as ButtonInteraction | StringSelectMenuInteraction;
    const [, gif] = await Promise.all([girando(clique, COR.personagens, "Sorteando..."), revelacaoDoRoll(u)]);
    await revelarEDepois(clique, COR.personagens, gif, "A revelação do roll", telaPremium(u));
  };
  if (acao === "r") {
    if (!ehProduto(arg ?? "")) return true;
    await rolar(arg as Produto);
    return true;
  }
  if (acao === "attr" || acao === "ra") {
    const atributo = acao === "attr" && i.isStringSelectMenu() ? i.values[0] ?? "" : arg ?? "";
    if (!ehAtributo(atributo)) return true;
    await rolar("atributo", atributo);
    return true;
  }
  if (acao === "d") {
    const tipo = PREMIUM.pegar(u)?.pendente?.tipo;
    const deNovo = tipo === "atributo" ? `atributo:${PREMIUM.pegar(u)?.pendente?.atributo}` : tipo;
    const r = decidir(u, arg === "novo");
    if (r.ok && r.ficha && i.inGuild() && i.guild) {
      // O cartão da ficha no ✅・aprovação acompanha (aplicarPotencial publica a ficha já gravada).
      await i.deferUpdate();
      await aplicarPotencial(i.guild, u, r.ficha.atributos, r.ficha.potencial).catch((e) => console.error("Premium (cartão):", e));
    }
    const recado = r.ok ? { tipo: (r.devolvido ? "info" : "sucesso") as TipoAviso, frase: r.devolvido ?? (arg === "novo" ? "Pronto! Sua ficha já está com o resultado novo." : "Você manteve o que tinha.") } : { tipo: "erro" as TipoAviso, frase: r.erro };
    await trocar(tipo ? telaSecao(u, secaoDo(tipo), recado, deNovo) : telaCentral(u, recado));
    return true;
  }
  if (acao === "sec" && (arg === "raca" || arg === "pot" || arg === "bil")) return void (await trocar(telaSecao(u, arg))), true;
  if (acao === "inicio") return void (await trocar(telaPremium(u))), true;
  if (acao === "loja") {
    // A vitrine é imagem: responde ao clique antes de desenhar (3 s do Discord). Do painel público abre só para quem clicou;
    // de dentro do /premium troca a tela no lugar (pedido do dono, 01/12/2026: navegação sem mensagens repetidas).
    if (i.message.flags.has(MessageFlags.Ephemeral)) await i.deferUpdate();
    else await i.deferReply({ flags: MessageFlags.Ephemeral });
    const impulsionando = i.inGuild() && i.guild ? await estaImpulsionando(i.guild, u) : false;
    await i.editReply(edicao(await telaDosPacotes(u, descontoDosBoosts(boostsQueContam(u, impulsionando)))));
    return true;
  }
  if (acao === "item") {
    const r = comprarItemPremium(u, arg ?? "");
    await trocar(telaSecao(u, "bil", r.ok ? { tipo: "sucesso", frase: `**${r.nome}** na sua mochila! Ative aqui embaixo (⏫) ou na mochila, quando quiser.` } : { tipo: "erro", frase: r.erro }, `item:${arg}`));
    return true;
  }
  if (acao === "at") {
    const it = itemPorId(arg ?? "");
    const r = it ? ativarImpulso(u, it.nome) : { ok: false as const, erro: "Bilhete desconhecido." };
    await trocar(telaSecao(u, "bil", r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro }));
    return true;
  }
  if (acao === "abrir") {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    await i.editReply(edicao(await telaPremium(u)));
  }
  return true;
}
