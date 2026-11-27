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

import { ButtonStyle, type Interaction } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import {
  ATRIBUTOS, RACAS, faixaDoPotencial, racaPorChave, rolar, rolarPotencial, sortearRaca,
  type Atributos, type ChaveAtributo, type ChaveRaca, type Raca, type Sorte,
} from "../data/racas.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, menu, rodape, texto, tituloComIcone, type Payload, type TipoAviso } from "../ui/container.ts";
import { anexos } from "../ui/icone.ts";
import { aplicarPotencial } from "./ficha/analise.ts";
import { FICHAS, ROLAGENS } from "./ficha/dados.ts";
import type { Ficha } from "./ficha/regras.ts";
import { PROGRESSO, desfazerPontos, nivelDe, progressoDe } from "./progresso.ts";

export const PRODUTOS = {
  raca: { nome: "Roll de raça", emoji: "🧬", preco: 350, texto: "Raça nova pelas chances de sempre, com potencial novo para ela" },
  raca_premium: { nome: "Roll premium", emoji: "🌟", preco: 500, texto: "Raça nova com MENOS chance de Humano (as outras sobem na mesma proporção), com potencial novo" },
  potencial: { nome: "Roll de potencial", emoji: "🎲", preco: 300, texto: "Sorteia de novo o potencial dos 4 atributos" },
  atributo: { nome: "Roll de potencial(Único Atributo)", emoji: "🎯", preco: 100, texto: "Sorteia de novo o potencial de um atributo à sua escolha" },
} as const;
export type Produto = keyof typeof PRODUTOS;
export const NIVEL_MAX_DA_RACA = 10;
const ehRaca = (t: Produto) => t === "raca" || t === "raca_premium";

/**
 * Chances do 🌟 Roll premium (pedido do dono, 27/11/2026: "regra de 3"). Paga-se 500/350 do roll comum, então a chance de NÃO
 * sair Humano sobe na mesma razão: 20% × 500/350 ≈ 28,6%. Cada raça não humana sobe pelo mesmo fator (a ordem de raridade fica:
 * Anjo e Demônio continuam as mais raras) e o Humano fica com o resto. Assim a Onyra por raça não humana é a mesma nos dois rolls
 * (nenhum é "pegadinha") e as chances saem dos preços: mudou um preço, as chances acompanham.
 */
export function chancesDoPremium(): Record<string, number> {
  const fator = PRODUTOS.raca_premium.preco / PRODUTOS.raca.preco;
  const outras = Object.fromEntries(RACAS.filter((r) => r.chave !== "humano").map((r) => [r.chave, r.chance * fator]));
  const resto = 100 - Object.values(outras).reduce((a, b) => a + b, 0);
  return { humano: resto, ...outras };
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
const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
/** As chances, por extenso (transparência: quem paga vê as chances antes, como pedem as lojas de app). */
export const textoDasChances = () => {
  const ch = chancesDoPremium();
  return RACAS.filter((r) => r.chave in ch).map((r) => `${r.emoji} ${r.nome} ${pct(r.chance)} → **${pct(ch[r.chave]!)}**`).join(" ・ ");
};

export interface Pendente { tipo: Produto; raca?: ChaveRaca; potencial: Atributos; atributo?: ChaveAtributo }
export interface Premium { gemas: number; gastas?: number; pendente?: Pendente }
export const PREMIUM = colecao<Premium>("premium");
export const gemasDe = (u: string) => PREMIUM.pegar(u)?.gemas ?? 0;

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });
const ehProduto = (p: string): p is Produto => p in PRODUTOS;
const ehAtributo = (c: string): c is ChaveAtributo => ATRIBUTOS.some((a) => a.chave === c);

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
    if (p.gemas < preco) return erro(`Falta Onyra: custa 💎 ${preco} e você tem 💎 ${p.gemas}.`);
    if (ehRaca(tipo) && nivelDe(progressoDe(u).xp).nivel > NIVEL_MAX_DA_RACA) return erro(`A raça só pode ser trocada até o nível ${NIVEL_MAX_DA_RACA}.`);
    if (tipo === "atributo" && !atributo) return erro("Escolha o atributo.");
    let pendente: Pendente;
    if (ehRaca(tipo)) {
      const nova = tipo === "raca_premium" ? sortearRacaPremium(sorte) : sortearRaca(sorte);
      pendente = { tipo, raca: nova.chave, potencial: rolarPotencial(nova, sorte) };
    } else if (tipo === "potencial") {
      pendente = { tipo, potencial: rolarPotencial(raca, sorte) };
    } else {
      pendente = { tipo, atributo, potencial: { ...f.potencial, [atributo!]: rolar(faixaDoPotencial(raca.inicial[atributo!]), sorte) } };
    }
    PREMIUM.gravar(u, { ...p, gemas: p.gemas - preco, gastas: (p.gastas ?? 0) + preco, pendente });
    return { ok: true as const, pendente };
  });
}

/** Ficar com o novo (true) ou manter o atual (false). Devolve a ficha gravada quando mudou. */
export function decidir(u: string, ficarComNovo: boolean): Resultado<{ ficha?: Ficha }> {
  return transacao(() => {
    const p = PREMIUM.pegar(u);
    if (!p?.pendente) return erro("Não há roll esperando escolha.");
    const { pendente, ...resto } = p;
    PREMIUM.gravar(u, resto);
    const f = FICHAS.pegar(u);
    if (!ficarComNovo || !f) return { ok: true as const };
    let prog = progressoDe(u);
    let atributos = { ...f.atributos };
    let nova: Ficha;
    if (ehRaca(pendente.tipo)) {
      const r = racaPorChave(pendente.raca)!;
      prog = { ...prog, ...desfazerPontos(atributos, prog).progresso };
      atributos = { ...r.inicial };
      nova = { ...f, raca: r.chave, idade: Math.min(r.idade[1], Math.max(r.idade[0], f.idade)), atributos, potencial: pendente.potencial };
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
      nova = { ...f, atributos, potencial: pot };
    }
    PROGRESSO.gravar(u, prog);
    return { ok: true as const, ficha: FICHAS.gravar(u, nova) };
  });
}

// ---------------- Telas ----------------

const linhaDoPotencial = (pot: Atributos, outro?: Atributos) =>
  ATRIBUTOS.map((a) => `${a.emoji} ${a.nome} **${pot[a.chave]}**${outro && outro[a.chave] !== pot[a.chave] ? (pot[a.chave] > outro[a.chave] ? " ▲" : " ▼") : ""}`).join(" ・ ");

export async function telaPremium(u: string, recado?: { tipo: TipoAviso; frase: string }): Promise<Payload> {
  const a = anexos();
  const f = FICHAS.pegar(u);
  const p = PREMIUM.pegar(u) ?? { gemas: 0 };
  const raca = racaPorChave(f?.raca);
  const nivel = nivelDe(progressoDe(u).xp).nivel;
  const cab = tituloComIcone(await a.icone("💎"), "💎", "Premium", `Você tem 💎 **${p.gemas}** Onyra`, "brilho",
    "-# A Onyra é comprada com a equipe (abra um ticket no 🎫 suporte). Ela não vira Mi-Yens e só serve aqui.");

  // Roll esperando escolha: mostra lado a lado.
  if (p.pendente && f && raca) {
    const pe = p.pendente;
    const nova = racaPorChave(pe.raca);
    const blocos = ehRaca(pe.tipo)
      ? [
        `**Atual:** ${raca.emoji} ${raca.nome}\n-# ${linhaDoPotencial(f.potencial)}`,
        `**Novo:** ${nova!.emoji} **${nova!.nome}**\n-# ${linhaDoPotencial(pe.potencial)}`,
        "-# Ficar com a raça nova devolve todos os seus pontos de atributo (os iniciais mudam) e ajusta a idade à faixa dela.",
      ]
      : [
        `**Potencial atual:**\n-# ${linhaDoPotencial(f.potencial)}`,
        `**Potencial novo:**\n-# ${linhaDoPotencial(pe.potencial, f.potencial)}`,
        "-# Se um atributo estiver acima do potencial novo, ele desce até lá e os pontos que sobrarem voltam livres.",
      ];
    return cartao("personagens", [
      cab,
      recado ? aviso(recado.tipo, recado.frase) : null,
      divisoria(),
      texto(`## ${PRODUTOS[pe.tipo].emoji} Resultado: ${PRODUTOS[pe.tipo].nome}\n${blocos.join("\n\n")}`),
      aviso("aviso", "Escolha com calma: a opção que você deixar não volta."),
      linha(
        botao({ id: "prem:d:novo", rotulo: "Ficar com o novo", emoji: "✨", estilo: ButtonStyle.Success }),
        botao({ id: "prem:d:atual", rotulo: "Manter o atual", emoji: "↩️" }),
      ),
    ], { anexos: a.lista, efemera: true, modulo: "premium" });
  }

  const podeRaca = nivel <= NIVEL_MAX_DA_RACA;
  const botoes = (Object.keys(PRODUTOS) as Produto[]).filter((k) => k !== "atributo").map((k) => botao({
    id: `prem:r:${k}`, emoji: PRODUTOS[k].emoji, rotulo: `${PRODUTOS[k].nome} ・ 💎 ${PRODUTOS[k].preco}`,
    estilo: ButtonStyle.Primary, desativado: !f || p.gemas < PRODUTOS[k].preco || (ehRaca(k) && !podeRaca),
  }));
  return cartao("personagens", [
    cab,
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto((Object.keys(PRODUTOS) as Produto[]).map((k) => `${PRODUTOS[k].emoji} **${PRODUTOS[k].nome}** ・ 💎 ${PRODUTOS[k].preco}\n-# ${PRODUTOS[k].texto}${ehRaca(k) ? ` (só até o nível ${NIVEL_MAX_DA_RACA}${f ? `; você está no ${nivel}` : ""})` : ""}.`).join("\n")),
    texto(`-# 🌟 Chances do Roll premium (comum → premium): ${textoDasChances()}`),
    f && raca ? texto(`-# Hoje: ${raca.emoji} ${raca.nome} ・ potencial ${linhaDoPotencial(f.potencial)}`) : aviso("info", "Os rolls são do personagem: primeiro tenha uma ficha aprovada."),
    texto("-# Depois de rolar, você vê o resultado ao lado do atual e escolhe qual fica."),
    rodape("Obrigado por apoiar o servidor!", "fofo", u),
    divisoria(),
    linha(...botoes),
    f && p.gemas >= PRODUTOS.atributo.preco
      ? menu("prem:attr", `🎯 Roll de potencial(Único Atributo) (💎 ${PRODUTOS.atributo.preco}): escolha qual`, ATRIBUTOS.map((at) => ({
        valor: at.chave, rotulo: `${at.nome} (hoje ${f.potencial[at.chave]})`, emoji: at.emoji,
        descricao: `Sorteia de ${faixaDoPotencial(raca!.inicial[at.chave]).join(" a ")}`,
      })))
      : null,
  ], { anexos: a.lista, efemera: true, modulo: "premium" });
}

/** Trata `prem:*`, sempre para quem clicou. */
export async function tratarPremium(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("prem:") || !(i.isButton() || i.isStringSelectMenu())) return false;
  const u = i.user.id;
  const [, acao, arg] = id.split(":");
  const mostrar = async (recado?: { tipo: TipoAviso; frase: string }) => i.update(edicao(await telaPremium(u, recado)));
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
    await mostrar(r.ok ? { tipo: "info", frase: arg === "novo" ? "Pronto!" : "Você manteve o que tinha." } : { tipo: "erro", frase: r.erro });
    return true;
  }
  if (acao === "abrir") await i.reply(await telaPremium(u));
  return true;
}
