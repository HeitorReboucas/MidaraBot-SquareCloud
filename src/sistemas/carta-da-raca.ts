// 🧬 A CARTA DA RAÇA e a VITRINE das raças (pedido do dono, 27/11/2026): monta os dados das imagens de src/ui/racas-imagem.ts
// a partir de src/data/racas.ts (nada é digitado aqui: mudou a raça, a carta muda junto).
//   - A vitrine aparece na etapa 🎲 raça da ficha (antes do sorteio); a carta, na revelação ("Você é Elfo!").

import { ATRIBUTOS, RACAS, STATUS_DE_COMBATE, chanceEmTexto, faixaDeIdade, faixaDoPotencial, type Raca } from "../data/racas.ts";
import { desenharCartaDaRaca, desenharVitrineDasRacas, type CartaDaRaca, type RaridadeDaCarta } from "../ui/racas-imagem.ts";

/** Raridade pela chance (a mesma régua do 💎 Premium): a mais comum, as do meio e as mais raras; híbrido conta como rara. */
export function raridadeDaCarta(r: Raca): RaridadeDaCarta {
  if (!r.chance) return "rara";
  const chances = RACAS.map((x) => x.chance);
  return r.chance >= Math.max(...chances) ? "comum" : r.chance <= Math.min(...chances) ? "rarissima" : "rara";
}

const sinal = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);

export function cartaDa(r: Raca, selo?: string): CartaDaRaca {
  const hibrido = r.chave.startsWith("hibrido:");
  return {
    emoji: r.emoji,
    nome: r.nome,
    raridade: raridadeDaCarta(r),
    chance: hibrido ? "linhagem" : chanceEmTexto(r),
    idade: faixaDeIdade(r).replace(" anos", ""),
    vida: r.viveAte === null ? "não envelhece" : `até ${r.viveAte.toLocaleString("pt-BR")}`,
    destaque: r.destaque.replace(/\.$/, ""),
    origem: r.lore.origem,
    noJapao: r.lore.noJapao,
    aparencia: r.lore.aparencia,
    vantagens: r.vantagens.map((v) => ({ emoji: v.emoji, nome: v.nome, texto: v.texto })),
    desvantagem: { emoji: r.desvantagem.emoji, nome: r.desvantagem.nome, texto: r.desvantagem.texto },
    atributos: ATRIBUTOS.map((a) => ({ emoji: a.emoji, nome: a.nome, inicial: r.inicial[a.chave], teto: faixaDoPotencial(r.inicial[a.chave])[1] })),
    combate: STATUS_DE_COMBATE.filter((s) => r.combate[s.chave]).map((s) => ({ emoji: s.emoji, texto: `${s.nome} ${sinal(r.combate[s.chave]!)}` })),
    ganchos: r.lore.ganchos,
    selo: selo ?? (hibrido ? "HÍBRIDO" : "RAÇA"),
  };
}

export const imagemDaCarta = (cor: number, r: Raca, selo?: string) => desenharCartaDaRaca(cor, cartaDa(r, selo));

export const imagemDaVitrine = (cor: number) =>
  desenharVitrineDasRacas(cor, "As raças do sorteio", "o sorteio é uma vez só ・ quanto mais rara, mais forte", RACAS.map((r) => ({
    emoji: r.emoji,
    nome: r.nome,
    raridade: raridadeDaCarta(r),
    chance: chanceEmTexto(r),
    atributos: ATRIBUTOS.map((a) => ({ emoji: a.emoji, valor: r.inicial[a.chave] })),
    vantagens: r.vantagens.map((v) => ({ emoji: v.emoji, nome: v.nome })),
    desvantagem: { emoji: r.desvantagem.emoji, nome: r.desvantagem.nome },
  })));

/**
 * 💎 A vitrine da LOJA PREMIUM (pedido do dono, 30/11/2026: "muito feio essas coisas não serem por imagens"): as 6 com a chance
 * do roll comum → premium e o efeito de cada traço. `premium`: a chance de cada raça no Roll premium (chancesDoPremium).
 */
export const imagemDasRacasDaLoja = (cor: number, titulo: string, sub: string, premium: Readonly<Record<string, number>>) =>
  desenharVitrineDasRacas(cor, titulo, sub, RACAS.map((r) => ({
    emoji: r.emoji,
    nome: r.nome,
    raridade: raridadeDaCarta(r),
    chance: chanceEmTexto(r),
    chancePremium: `${(premium[r.chave] ?? r.chance).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`,
    atributos: ATRIBUTOS.map((a) => ({ emoji: a.emoji, valor: r.inicial[a.chave] })),
    vantagens: r.vantagens.map((v) => ({ emoji: v.emoji, nome: v.nome, texto: v.texto })),
    desvantagem: { emoji: r.desvantagem.emoji, nome: r.desvantagem.nome, texto: r.desvantagem.texto },
  })));
