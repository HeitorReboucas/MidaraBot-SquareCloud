// 💎 PREMIUM (pedido do dono, 27/11/2026): microtransações. A pessoa paga por fora (Pix etc.) e a equipe credita ONYRA (a moeda premium) com
// /admin premium dar (motivo + 📋 logs). A Onyra NÃO é Mi-Yens: fica fora do livro-razão e não compra nada do jogo,
// só os rolls daqui. Pagas com dinheiro real, sobrevivem ao reset e à troca de personagem (coleção em PROTEGIDAS).
//
//   - 🧬 Roll de raça: sorteia raça nova (pelas chances de sempre) com potencial novo para ela. Só até o nível 10.
//   - 🎲 Roll de potencial: sorteia de novo o potencial dos 4 atributos.
//   - 🎯 Roll de potencial(Único Atributo): sorteia de novo o potencial de um atributo só.
// O resultado fica PENDENTE e a pessoa escolhe (decisão do dono): ficar com o novo ou manter o atual (a Onyra já foi gasta).
// Ficar com o novo: atributo acima do potencial novo desce até ele e os pontos que sobram voltam livres; raça nova volta
// TODOS os pontos (os iniciais mudam) e a idade entra na faixa dela.
//
// IDs: prem:abrir | prem:r:<raca|potencial|atributo> | prem:attr (menu do atributo) | prem:d:<novo|atual>

import { AttachmentBuilder, ButtonStyle, MessageFlags, type Interaction } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import {
  ATRIBUTOS, RACAS, faixaDoPotencial, racaPorChave, rolar, rolarPotencial, sortearRaca,
  type Atributos, type ChaveAtributo, type ChaveRaca, type Raca, type Sorte,
} from "../data/racas.ts";
import { aviso, botao, cartao, COR, divisoria, edicao, imagem, linha, menu, rodape, texto, type Payload, type TipoAviso } from "../ui/container.ts";
import { HORAS_DO_BILHETE, itemPorId } from "../data/itens.ts";
import { MOCHILAS, darDoCatalogo, mochilaDe, semEspaco } from "./mochila.ts";
import { linhaDaLoja, telaDosPacotes } from "./pagamentos.ts";
import { boostsQueContam, descontoDosBoosts } from "./boosts.ts";
import { desenharLojaPremium, desenharResultadoPremium, type Raridade } from "../ui/premium-imagem.ts";
import { aplicarPotencial } from "./ficha/analise.ts";
import { FICHAS, ROLAGENS, caminhoDaImagem } from "./ficha/dados.ts";
import type { Ficha } from "./ficha/regras.ts";
import { PROGRESSO, desfazerPontos, nivelDe, progressoDe } from "./progresso.ts";

export const PRODUTOS = {
  raca: { nome: "Roll de raça", emoji: "🧬", preco: 350, texto: "Sorteia raça nova (chances normais) e o potencial dela. Você escolhe: a nova ou a atual. Até o nível 10" },
  raca_premium: { nome: "Roll premium", emoji: "🌟", preco: 500, texto: "Sorteia raça nova com Humano em só 50% e o potencial dela. Você escolhe: a nova ou a atual. Até o nível 10" },
  potencial: { nome: "Roll de potencial", emoji: "🎲", preco: 300, texto: "Sorteia de novo o potencial (o máximo) dos 4 atributos de uma vez. Você escolhe: o novo ou o atual" },
  // Mais caro que o geral (pedido do dono, 30/11/2026: era 100): aqui a pessoa escolhe QUAL atributo tentar.
  atributo: { nome: "Roll de potencial(Único Atributo)", emoji: "🎯", preco: 400, texto: "Sorteia de novo o potencial (o máximo) de UM atributo à sua escolha. Você escolhe: o novo ou o atual" },
} as const;
export type Produto = keyof typeof PRODUTOS;
export const NIVEL_MAX_DA_RACA = 10;
const ehRaca = (t: Produto) => t === "raca" || t === "raca_premium";

/**
 * Chances do 🌟 Roll premium (pedido do dono, 27/11/2026): o Humano cai para 50% (`HUMANO_NO_PREMIUM`) e as outras raças dividem a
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
    if (!ficarComNovo) return { ok: true as const };
    // O roll é de UM personagem e a raça só até o nível 10: senão não se aplica e a Onyra volta.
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
      // Roll de potencial(Único Atributo): só ele muda (o resto vem da ficha de agora, caso a equipe tenha mexido no meio).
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

  const podeRaca = nivel <= NIVEL_MAX_DA_RACA;
  const vale = (k: string) => p.vales?.[k] ?? 0;
  const trava = (k: Produto) => !f ? "precisa de ficha aprovada"
    : ehRaca(k) && !podeRaca ? `só até o nível ${NIVEL_MAX_DA_RACA}`
      : !vale(k) && p.gemas < PRODUTOS[k].preco ? `faltam ${(PRODUTOS[k].preco - p.gemas).toLocaleString("pt-BR")} Onyra` : null;
  const ch = chancesDoPremium();
  const img = await desenharLojaPremium(COR.personagens, {
    gemas: p.gemas,
    produtos: (Object.keys(PRODUTOS) as Produto[]).map((k) => ({
      ...PRODUTOS[k], trava: trava(k),
    })),
    chances: RACAS.filter((r) => r.chave in ch).map((r) => ({ ...racaNaTela(r), comum: r.chance, premium: ch[r.chave]! })),
    personagem: f && raca ? {
      nome: f.nome, foto: caminhoDaImagem(f.aparencia), raca: racaNaTela(raca), nivel,
      potencial: ATRIBUTOS.map((a) => ({ emoji: a.emoji, nome: a.nome, valor: f.potencial[a.chave] })),
    } : null,
    rodape: RODAPE_DA_LOJA,
    subDasChances: `roll comum → Roll premium ・ raça só até o nível ${NIVEL_MAX_DA_RACA}`,
  });
  const botoes = (Object.keys(PRODUTOS) as Produto[]).filter((k) => k !== "atributo").map((k) => botao({
    id: `prem:r:${k}`, emoji: vale(k) ? PRODUTOS[k].emoji : "💎", rotulo: vale(k) ? `${PRODUTOS[k].nome} ・ 🎁 vale (${vale(k)})` : `${PRODUTOS[k].nome} ・ ${PRODUTOS[k].preco}`,
    estilo: vale(k) ? ButtonStyle.Success : ButtonStyle.Primary, desativado: !f || (!vale(k) && p.gemas < PRODUTOS[k].preco) || (ehRaca(k) && !podeRaca),
  }));
  // 🌠 Destinos (destino-telas.ts): os rolls de Destino também são com Onyra.
  botoes.push(botao({ id: "dest:inicio", emoji: "🌠", rotulo: "Destinos", estilo: ButtonStyle.Success, desativado: !f }));
  return cartao("personagens", [
    imagem("attachment://premium.webp", `Premium: você tem ${p.gemas} Onyra. Chances do Roll premium (comum → premium): ${textoDasChances().replace(/\*\*/g, "")}`.slice(0, 1000)),
    recado ? aviso(recado.tipo, recado.frase) : null,
    Object.values(p.vales ?? {}).some((x) => (x ?? 0) > 0)
      ? aviso("info", `🎁 Vales do Pacote Inicial: ${Object.entries(p.vales ?? {}).filter(([, x]) => (x ?? 0) > 0).map(([k, x]) => `${x}× ${(PRODUTOS as Record<string, { nome: string }>)[k]?.nome ?? itemPorId(k)?.nome ?? k}`).join(", ")}. Os botões verdes usam o vale no lugar da Onyra.`)
      : null,
    rodape("Obrigado por apoiar o servidor!", "fofo", u),
    divisoria(),
    linha(...botoes),
    linha(...Object.entries(ITENS_DA_LOJA).map(([id, preco]) => botao({
      id: `prem:item:${id}`, emoji: vale(id) ? itemPorId(id)!.emoji : "💎", rotulo: vale(id) ? `${itemPorId(id)!.nome} ・ 🎁 vale (${vale(id)})` : `${itemPorId(id)!.nome} ・ ${preco}`,
      estilo: vale(id) ? ButtonStyle.Success : ButtonStyle.Secondary, desativado: !f || (!vale(id) && p.gemas < preco),
    }))),
    linhaDaLoja(),
    texto(`-# ⏫ Os bilhetes vão para a mochila: ative quando quiser (🔮 Especiais → ⏫ Ativar). Cada um vale ${HORAS_DO_BILHETE} h; ativar outro igual soma mais ${HORAS_DO_BILHETE} h.`),
    f && p.gemas >= PRODUTOS.atributo.preco
      ? menu("prem:attr", `🎯 Roll de potencial(Único Atributo) (${PRODUTOS.atributo.preco} Onyra): escolha qual`, ATRIBUTOS.map((at) => ({
        valor: at.chave, rotulo: `${at.nome} (hoje ${f.potencial[at.chave]})`, emoji: at.emoji,
        descricao: `Sorteia de ${faixaDoPotencial(raca!.inicial[at.chave]).join(" a ")}`,
      })))
      : null,
  ], { anexos: [webp(img, "premium.webp")], efemera: true, modulo: "premium" });
}

/** Trata `prem:*`, sempre para quem clicou. */
export async function tratarPremium(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("prem:") || !(i.isButton() || i.isStringSelectMenu())) return false;
  const u = i.user.id;
  const [, acao, arg] = id.split(":");
  // A tela é imagem: responde ao clique antes de desenhar (3 s do Discord).
  const mostrar = async (recado?: { tipo: TipoAviso; frase: string }) => {
    if (!i.deferred && !i.replied) await i.deferUpdate();
    await i.editReply(edicao(await telaPremium(u, recado)));
  };
  if (acao === "r" || acao === "attr") {
    const tipo = acao === "attr" ? "atributo" : arg ?? "";
    const atributo = acao === "attr" && i.isStringSelectMenu() ? i.values[0] ?? "" : "";
    if (!ehProduto(tipo) || (acao === "attr" && !ehAtributo(atributo))) return true;
    const r = rolarPremium(u, tipo, ehAtributo(atributo) ? atributo : undefined);
    await mostrar(r.ok ? { tipo: "sucesso", frase: `💎 ${PRODUTOS[tipo].preco} usada(s). Veja o resultado e escolha.` } : { tipo: "erro", frase: r.erro });
    return true;
  }
  if (acao === "d") {
    const r = decidir(u, arg === "novo");
    if (r.ok && r.ficha && i.inGuild() && i.guild) {
      // O cartão da ficha no ✅・aprovação acompanha (aplicarPotencial publica a ficha já gravada).
      await i.deferUpdate();
      await aplicarPotencial(i.guild, u, r.ficha.atributos, r.ficha.potencial).catch((e) => console.error("Premium (cartão):", e));
      await i.editReply(edicao(await telaPremium(u, { tipo: "sucesso", frase: "Pronto! Sua ficha já está com o resultado novo." })));
      return true;
    }
    await mostrar(r.ok ? { tipo: "info", frase: r.devolvido ?? (arg === "novo" ? "Pronto!" : "Você manteve o que tinha.") } : { tipo: "erro", frase: r.erro });
    return true;
  }
  if (acao === "loja") {
    // A vitrine é imagem: responde ao clique antes de desenhar (3 s do Discord).
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const membro = i.inGuild() && i.guild ? await i.guild.members.fetch(u).catch(() => null) : null;
    await i.editReply(edicao(await telaDosPacotes(u, descontoDosBoosts(boostsQueContam(u, Boolean(membro?.premiumSinceTimestamp))))));
    return true;
  }
  if (acao === "item") {
    const r = comprarItemPremium(u, arg ?? "");
    await mostrar(r.ok ? { tipo: "sucesso", frase: `**${r.nome}** na sua mochila! Ative quando quiser: /perfil → 🎒 Mochila → 🔮 Especiais → ⏫ Ativar.` } : { tipo: "erro", frase: r.erro });
    return true;
  }
  if (acao === "abrir") {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    await i.editReply(edicao(await telaPremium(u)));
  }
  return true;
}
