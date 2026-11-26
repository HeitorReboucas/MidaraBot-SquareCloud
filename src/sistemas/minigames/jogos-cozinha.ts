// O minigame da 🍳 COZINHA de casa (pedido do dono, 26/11/2026): "Cozinhar com capricho". Usa o mesmo motor dos
// empregos (3 rodadas com relógio, margem de erro e placar pela DESTREZA), e cada rodada é uma etapa da receita,
// com a MESA DE PREPARO em imagem redesenhada a cada clique (src/ui/cozinha-imagem.ts):
//   1. 🧺 Cesta: a ficha diz o que a receita leva; na mesa há 8 pratinhos numerados (os da receita e outros que não
//      são). Clicar põe na cesta; pegar um que a receita não leva estraga a etapa.
//   2. 🥄 Preparo: pôr na panela NA ORDEM da ficha, mexer até a barra do ponto encher (nem uma a mais) e tampar.
//   3. 🔥 Fogo: a panela tampada no fogão; tirar no ponto (a contagem ao vivo), com a mesma folga do forno.
// Os ingredientes da mesa são só a CENA: a mochila gasta os 🥕 Ingredientes de sempre (src/data/comodos.ts).
// Um jogo por receita (`cozinha_<prato>`), para a cena saber o prato. O que o placar faz: casa.ts (porcoesPeloPlacar).

import { AttachmentBuilder, ButtonStyle } from "discord.js";
import { RECEITAS } from "../../data/comodos.ts";
import { itemPorId } from "../../data/itens.ts";
import { botao, imagem, linha, texto, type Filho } from "../../ui/container.ts";
import { desenharMesa, type IngredienteNaMesa } from "../../ui/cozinha-imagem.ts";
import { FOLGA_DO_FORNO_MS, entre, fim, passo } from "./jogos.ts";
import { embaralhar, registrarJogos, type Jogo } from "./motor.ts";

export const INGREDIENTES_DA_MESA: Record<string, IngredienteNaMesa> = {
  arroz: { emoji: "🍚", nome: "Arroz" }, ovo: { emoji: "🥚", nome: "Ovo" }, peixe: { emoji: "🐟", nome: "Peixe" },
  frango: { emoji: "🍗", nome: "Frango" }, brocolis: { emoji: "🥦", nome: "Brócolis" }, cenoura: { emoji: "🥕", nome: "Cenoura" },
  batata: { emoji: "🥔", nome: "Batata" }, cebola: { emoji: "🧅", nome: "Cebola" }, carne: { emoji: "🥩", nome: "Carne" },
  repolho: { emoji: "🥬", nome: "Repolho" }, cogumelo: { emoji: "🍄", nome: "Cogumelo" }, camarao: { emoji: "🦐", nome: "Camarão" },
  // Os que não vão em receita nenhuma (sobram na mesa para confundir).
  morango: { emoji: "🍓", nome: "Morango" }, chocolate: { emoji: "🍫", nome: "Chocolate" }, banana: { emoji: "🍌", nome: "Banana" },
  queijo: { emoji: "🧀", nome: "Queijo" }, maca: { emoji: "🍎", nome: "Maçã" }, limao: { emoji: "🍋", nome: "Limão" },
  uva: { emoji: "🍇", nome: "Uva" }, milho: { emoji: "🌽", nome: "Milho" }, berinjela: { emoji: "🍆", nome: "Berinjela" },
  tomate: { emoji: "🍅", nome: "Tomate" }, pepino: { emoji: "🥒", nome: "Pepino" }, pessego: { emoji: "🍑", nome: "Pêssego" },
};

/** O que cada receita leva (na cena). */
export const NA_RECEITA: Record<string, readonly string[]> = {
  refeicao_caseira: ["arroz", "ovo", "peixe"],
  marmita_caseira: ["arroz", "frango", "brocolis", "cenoura"],
  curry_caseiro: ["batata", "cenoura", "cebola", "carne"],
  nabe: ["repolho", "cogumelo", "camarao", "peixe"],
};
const NAS_RECEITAS = new Set(Object.values(NA_RECEITA).flat());
const DISTRACOES = Object.keys(INGREDIENTES_DA_MESA).filter((id) => !NAS_RECEITAS.has(id));
export const PRATINHOS = 8;

export const idDoJogo = (prato: string) => `cozinha_${prato}`;
export const pratoDoJogo = (jogo: string) => (jogo.startsWith("cozinha_") ? jogo.slice("cozinha_".length) : null);

export interface DadosDaCozinha {
  /** Os pratinhos da mesa (ids), na ordem dos botões. */
  mesa: string[];
  pegos: number[];
  /** A ordem na panela (ids). */
  ordem: string[];
  /** Ordem dos botões do preparo (índices da ordem), para não entregar a resposta. */
  botoes: number[];
  naPanela: number;
  mexidas: number;
  precisa: number;
  /** Segundos até o ponto, no fogo. */
  espera: number;
}

const ing = (id: string) => INGREDIENTES_DA_MESA[id]!;
/** Botão com o emoji Unicode "cru": o emoji próprio do 🥕 é o cesto de Ingredientes, e aqui é uma cenoura. */
const comEmoji = (b: ReturnType<typeof botao>, emoji: string) => b.setEmoji({ name: emoji });

function jogoDaReceita(item: string): Jogo<DadosDaCozinha> {
  const prato = itemPorId(item)!;
  const pedidos = NA_RECEITA[item]!;
  const cena = { nome: prato.nome, emoji: prato.emoji };
  return {
    nome: prato.nome,
    instrucao: "Cozinhe com capricho: separe os ingredientes, prepare e tire do fogo no ponto.",
    dono: { nome: "Cozinha de casa", emoji: "🍳", atributo: "destreza" },
    sortear(sorte) {
      const ordem = embaralhar(pedidos, sorte);
      return {
        mesa: embaralhar([...pedidos, ...embaralhar(DISTRACOES, sorte).slice(0, PRATINHOS - pedidos.length)], sorte),
        pegos: [], ordem, botoes: embaralhar(ordem.map((_, k) => k), sorte), naPanela: 0, mexidas: 0,
        precisa: entre(3, 5, sorte), espera: entre(6, 11, sorte),
      };
    },
    async corpo(d, ctx) {
      let png: Buffer;
      let filhos: Filho[];
      if (ctx.rodada === 0) {
        png = await desenharMesa(cena, { etapa: "cesta", pedidos: pedidos.map(ing), mesa: d.mesa.map(ing), pegos: d.pegos });
        const bts = d.mesa.map((id, k) => comEmoji(botao({ id: `mg:b:p${k}`, rotulo: String(k + 1), desativado: d.pegos.includes(k) }), ing(id).emoji));
        filhos = [
          texto("### 🧺 Etapa 1 ・ Separar os ingredientes\n-# Pegue da mesa só o que a ficha pede. Um que a receita não leva estraga a etapa."),
          imagem("attachment://mesa.png", "Mesa de preparo"),
          linha(...bts.slice(0, 4)), linha(...bts.slice(4)),
        ];
      } else if (ctx.rodada === 1) {
        const todos = d.naPanela >= d.ordem.length;
        png = await desenharMesa(cena, { etapa: "preparo", ordem: d.ordem.map(ing), naPanela: d.naPanela, mexidas: d.mexidas, precisa: d.precisa });
        filhos = [
          texto(`### 🥄 Etapa 2 ・ Preparar\n-# ${todos ? `Mexa até a barra encher (**${d.precisa}** mexidas; uma a mais desmancha) e tampe.` : "Ponha na panela na ordem da ficha."}`),
          imagem("attachment://mesa.png", "Panela no fogão"),
          linha(...d.botoes.map((k) => comEmoji(botao({ id: `mg:b:o${k}`, rotulo: ing(d.ordem[k]!).nome, desativado: k < d.naPanela }), ing(d.ordem[k]!).emoji))),
          linha(
            botao({ id: "mg:b:mexer", rotulo: "Mexer", emoji: "🥄", estilo: ButtonStyle.Primary, desativado: !todos }),
            botao({ id: "mg:b:tampar", rotulo: "Tampar e levar ao fogo", emoji: "🫕", estilo: ButtonStyle.Success }),
          ),
        ];
      } else {
        png = await desenharMesa(cena, { etapa: "fogo", ingredientes: d.ordem.map(ing) });
        filhos = [
          texto(`### 🔥 Etapa 3 ・ No fogo\n## Fica no ponto <t:${Math.round((ctx.inicio + d.espera * 1000) / 1000)}:R>`),
          imagem("attachment://mesa.png", "Panela tampada no fogo"),
          linha(botao({ id: "mg:b:tirar", rotulo: "Tirar do fogo", emoji: "🧤", estilo: ButtonStyle.Danger })),
        ];
      }
      return { filhos, anexos: [new AttachmentBuilder(png, { name: "mesa.png" })] };
    },
    julgar(d, r, agora, ctx) {
      const v = r.tipo === "botao" ? r.valor : "";
      if (ctx.rodada === 0) {
        const k = v.startsWith("p") ? Number(v.slice(1)) : NaN;
        if (!Number.isInteger(k) || !d.mesa[k] || d.pegos.includes(k)) return passo(d);
        if (!pedidos.includes(d.mesa[k]!)) return fim(false);
        const pegos = [...d.pegos, k];
        return pegos.length >= pedidos.length ? fim(true) : passo({ ...d, pegos });
      }
      if (ctx.rodada === 1) {
        const todos = d.naPanela >= d.ordem.length;
        if (v.startsWith("o")) {
          const k = Number(v.slice(1));
          if (!Number.isInteger(k) || k < d.naPanela || k >= d.ordem.length) return passo(d);
          return k === d.naPanela ? passo({ ...d, naPanela: d.naPanela + 1 }) : fim(false);
        }
        if (v === "mexer") {
          if (!todos) return passo(d);
          return d.mexidas >= d.precisa ? fim(false) : passo({ ...d, mexidas: d.mexidas + 1 });
        }
        if (v === "tampar") return fim(todos && d.mexidas === d.precisa);
        return passo(d);
      }
      if (v !== "tirar") return passo(d);
      return fim(Math.abs(agora - (ctx.inicio + d.espera * 1000)) <= FOLGA_DO_FORNO_MS);
    },
  };
}

export const JOGOS_DA_COZINHA: Record<string, Jogo> = Object.fromEntries(RECEITAS.map((r) => [idDoJogo(r.item), jogoDaReceita(r.item)]));
// Toda receita tem a cena dela.
for (const r of RECEITAS) if (!NA_RECEITA[r.item]) throw new Error(`A receita ${r.item} não tem ingredientes na mesa (jogos-cozinha.ts).`);
registrarJogos(JOGOS_DA_COZINHA);
