// O minigame da 🍳 COZINHA de casa (pedido do dono, 26/11/2026): "Cozinhar com capricho". Usa o mesmo motor dos
// empregos (3 rodadas com relógio, margem de erro e placar pela DESTREZA); cada rodada é uma ETAPA da receita, sorteada
// entre as que a receita permite naquela vez, com a MESA DE PREPARO em imagem (GIF quando há movimento) redesenhada a
// cada clique (src/ui/cozinha-imagem.ts):
//   🧺 cesta       pegar da mesa só o que a ficha pede (um que a receita não leva estraga a etapa)
//   🔪 cortar      cortar cada ingrediente no número de pedaços da ficha e apertar Pronto (um corte a mais estraga)
//   🥄 panela      pôr na panela NA ORDEM da ficha, mexer até a barra encher (nem uma a mais) e tampar
//   🧂 temperar    as pitadas que a ficha pede de cada pote (nem uma a mais, nem pote errado) e provar
//   🔥 fogo        tirar a panela tampada do fogo no ponto (contagem ao vivo; o GIF brilha na hora)
//   🍳 frigideira  virar na hora certa e depois tirar na hora certa
// Os ingredientes da mesa são só a CENA: a mochila gasta os 🥕 Ingredientes de sempre (src/data/comodos.ts).
// Um jogo por receita (`cozinha_<prato>`), para a cena saber o prato. O que o placar faz: casa.ts (porcoesPeloPlacar).

import { AttachmentBuilder, ButtonStyle } from "discord.js";
import { RECEITAS } from "../../data/comodos.ts";
import { itemPorId } from "../../data/itens.ts";
import { botao, imagem, linha, texto, type Filho } from "../../ui/container.ts";
import { desenharMesa, registrarArtesDosIngredientes, type CenaDaCozinha, type IngredienteNaMesa } from "../../ui/cozinha-imagem.ts";
import { FOLGA_DO_FORNO_MS, entre, fim, passo } from "./jogos.ts";
import { embaralhar, escolher, registrarJogos, type Jogo, type Sorte } from "./motor.ts";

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
/** Os potes da prateleira, nesta ordem (a cor das pitadas na imagem segue a ordem). */
export const TEMPEROS: readonly (IngredienteNaMesa & { id: string })[] = [
  { id: "sal", emoji: "🧂", nome: "Sal" }, { id: "pimenta", emoji: "🌶️", nome: "Pimenta" }, { id: "alho", emoji: "🧄", nome: "Alho" },
  { id: "gengibre", emoji: "🫚", nome: "Gengibre" }, { id: "mel", emoji: "🍯", nome: "Mel" }, { id: "manteiga", emoji: "🧈", nome: "Manteiga" },
];
registrarArtesDosIngredientes([...Object.entries(INGREDIENTES_DA_MESA).map(([id, x]) => ({ id, emoji: x.emoji })), ...TEMPEROS]);

/** O que dá para cortar na tábua. */
const CORTAVEIS = new Set(["peixe", "frango", "brocolis", "cenoura", "batata", "cebola", "carne", "repolho", "cogumelo"]);

export type Etapa = "cesta" | "cortar" | "panela" | "temperar" | "fogo" | "frigideira";
interface DaReceita {
  ingredientes: readonly string[];
  /** As etapas possíveis em cada uma das 3 rodadas (sorteia uma). */
  etapas: readonly [readonly Etapa[], readonly Etapa[], readonly Etapa[]];
  /** O que vai na frigideira (quando a receita tem essa etapa). */
  frigideira?: string;
}
export const NA_RECEITA: Record<string, DaReceita> = {
  refeicao_caseira: { ingredientes: ["arroz", "ovo", "peixe"], etapas: [["cesta", "cortar"], ["temperar"], ["frigideira"]], frigideira: "peixe" },
  marmita_caseira: { ingredientes: ["arroz", "frango", "brocolis", "cenoura"], etapas: [["cesta", "cortar"], ["temperar", "panela"], ["frigideira", "fogo"]], frigideira: "frango" },
  curry_caseiro: { ingredientes: ["batata", "cenoura", "cebola", "carne"], etapas: [["cesta", "cortar"], ["panela", "temperar"], ["fogo"]] },
  nabe: { ingredientes: ["repolho", "cogumelo", "camarao", "peixe"], etapas: [["cesta", "cortar"], ["panela", "temperar"], ["fogo"]] },
};
const NAS_RECEITAS = new Set(Object.values(NA_RECEITA).flatMap((r) => r.ingredientes));
const DISTRACOES = Object.keys(INGREDIENTES_DA_MESA).filter((id) => !NAS_RECEITAS.has(id));
export const PRATINHOS = 8;
/** O GIF com relógio começa adiantado por isto (desenhar + chegar no Discord), para o brilho bater com a hora. */
const LATENCIA_S = 1.2;

export const idDoJogo = (prato: string) => `cozinha_${prato}`;
export const pratoDoJogo = (jogo: string) => (jogo.startsWith("cozinha_") ? jogo.slice("cozinha_".length) : null);

export interface DadosDaCozinha {
  etapas: Etapa[];
  // 🧺 cesta
  mesa: string[];
  pegos: number[];
  // 🔪 cortar
  cortes: { id: string; pedacos: number }[];
  atual: number;
  feitos: number;
  // 🥄 panela
  ordem: string[];
  /** Ordem dos botões do preparo (índices da ordem), para não entregar a resposta. */
  botoes: number[];
  naPanela: number;
  mexidas: number;
  precisa: number;
  // 🧂 temperar (por pote da prateleira)
  pede: number[];
  postos: number[];
  // 🔥 fogo e 🍳 frigideira (segundos)
  espera: number;
  virar: number;
  tirar: number;
  virouEm: number | null;
}

const ing = (id: string) => INGREDIENTES_DA_MESA[id]!;
/** Botão com o emoji Unicode "cru": o emoji próprio do 🥕 é o cesto de Ingredientes, e aqui é uma cenoura. */
const comEmoji = (b: ReturnType<typeof botao>, emoji: string) => b.setEmoji({ name: emoji });
const desde = (inicio: number) => Math.min(3, Math.max(0, (Date.now() - inicio) / 1000 + LATENCIA_S));
const quando = (ms: number) => `<t:${Math.round(ms / 1000)}:R>`;

function sortearDados(r: DaReceita, sorte: Sorte): DadosDaCozinha {
  const ordem = embaralhar(r.ingredientes, sorte);
  const cortaveis = embaralhar(r.ingredientes.filter((x) => CORTAVEIS.has(x)), sorte).slice(0, 2);
  const temperos = embaralhar(TEMPEROS.map((_, k) => k), sorte).slice(0, entre(2, 3, sorte));
  return {
    etapas: r.etapas.map((lista) => escolher(lista, sorte)),
    mesa: embaralhar([...r.ingredientes, ...embaralhar(DISTRACOES, sorte).slice(0, PRATINHOS - r.ingredientes.length)], sorte),
    pegos: [],
    cortes: cortaveis.map((id) => ({ id, pedacos: entre(3, 5, sorte) })), atual: 0, feitos: 0,
    ordem, botoes: embaralhar(ordem.map((_, k) => k), sorte), naPanela: 0, mexidas: 0, precisa: entre(3, 5, sorte),
    pede: TEMPEROS.map((_, k) => (temperos.includes(k) ? entre(1, 3, sorte) : 0)), postos: TEMPEROS.map(() => 0),
    espera: entre(6, 11, sorte), virar: entre(4, 6, sorte), tirar: entre(4, 6, sorte), virouEm: null,
  };
}

function jogoDaReceita(item: string): Jogo<DadosDaCozinha> {
  const prato = itemPorId(item)!;
  const r = NA_RECEITA[item]!;
  const cena = { nome: prato.nome, emoji: prato.emoji };
  const frigir = ing(r.frigideira ?? r.ingredientes[0]!);
  return {
    nome: prato.nome,
    instrucao: "Cozinhe com capricho: cada etapa da receita tem a sua vez, e o tempo corre.",
    dono: { nome: "Cozinha de casa", emoji: "🍳", atributo: "destreza" },
    sortear: (sorte) => sortearDados(r, sorte),
    async corpo(d, ctx) {
      const etapa = d.etapas[ctx.rodada] ?? "cesta";
      const n = `Etapa ${ctx.rodada + 1}`;
      let desenho: CenaDaCozinha;
      let topo: string;
      let botoes: Filho[];
      switch (etapa) {
        case "cesta": {
          desenho = { etapa, pedidos: r.ingredientes.map(ing), mesa: d.mesa.map(ing), pegos: d.pegos };
          topo = `### 🧺 ${n} ・ Separar os ingredientes\n-# Pegue da mesa só o que a ficha pede. Um que a receita não leva estraga a etapa.`;
          const bts = d.mesa.map((id, k) => comEmoji(botao({ id: `mg:b:p${k}`, rotulo: String(k + 1), desativado: d.pegos.includes(k) }), ing(id).emoji));
          botoes = [linha(...bts.slice(0, 4)), linha(...bts.slice(4))];
          break;
        }
        case "cortar": {
          desenho = { etapa, cortes: d.cortes.map((x) => ({ ing: ing(x.id), pedacos: x.pedacos })), atual: d.atual, feitos: d.feitos };
          topo = `### 🔪 ${n} ・ Cortar\n-# Corte no número de pedaços da ficha e aperte Pronto. Um corte a mais estraga.`;
          botoes = [linha(
            botao({ id: "mg:b:cortar", rotulo: "Cortar", emoji: "🔪", estilo: ButtonStyle.Primary }),
            botao({ id: "mg:b:pronto", rotulo: "Pronto", emoji: "✅", estilo: ButtonStyle.Success }),
          )];
          break;
        }
        case "panela": {
          const todos = d.naPanela >= d.ordem.length;
          desenho = { etapa, ordem: d.ordem.map(ing), naPanela: d.naPanela, mexidas: d.mexidas, precisa: d.precisa };
          topo = `### 🥄 ${n} ・ Panela\n-# ${todos ? `Mexa até a barra encher (**${d.precisa}** mexidas; uma a mais desmancha) e tampe.` : "Ponha na panela na ordem da ficha."}`;
          botoes = [
            linha(...d.botoes.map((k) => comEmoji(botao({ id: `mg:b:o${k}`, rotulo: ing(d.ordem[k]!).nome, desativado: k < d.naPanela }), ing(d.ordem[k]!).emoji))),
            linha(
              botao({ id: "mg:b:mexer", rotulo: "Mexer", emoji: "🥄", estilo: ButtonStyle.Primary, desativado: !todos }),
              botao({ id: "mg:b:tampar", rotulo: "Tampar e levar ao fogo", emoji: "🫕", estilo: ButtonStyle.Success }),
            ),
          ];
          break;
        }
        case "temperar": {
          desenho = { etapa, base: r.ingredientes.map(ing), prateleira: TEMPEROS, pede: d.pede, postos: d.postos };
          topo = `### 🧂 ${n} ・ Temperar\n-# As pitadas que a ficha pede de cada pote, nem uma a mais, e prove.`;
          const bts = TEMPEROS.map((t, k) => comEmoji(botao({ id: `mg:b:t${k}`, rotulo: t.nome }), t.emoji));
          botoes = [linha(...bts.slice(0, 3)), linha(...bts.slice(3)), linha(botao({ id: "mg:b:provar", rotulo: "Provar", emoji: "😋", estilo: ButtonStyle.Success }))];
          break;
        }
        case "fogo": {
          desenho = { etapa, ingredientes: r.ingredientes.map(ing), espera: d.espera, desde: desde(ctx.inicio) };
          topo = `### 🔥 ${n} ・ No fogo\n## Fica no ponto ${quando(ctx.inicio + d.espera * 1000)}`;
          botoes = [linha(botao({ id: "mg:b:tirar", rotulo: "Tirar do fogo", emoji: "🧤", estilo: ButtonStyle.Danger }))];
          break;
        }
        case "frigideira": {
          const virou = d.virouEm !== null;
          const base = virou ? d.virouEm! : ctx.inicio;
          const espera = virou ? d.tirar : d.virar;
          desenho = { etapa, ing: frigir, virou, espera, desde: desde(base) };
          topo = `### 🍳 ${n} ・ Na frigideira\n## ${virou ? "Tire" : "Vire"} ${quando(base + espera * 1000)}`;
          botoes = [linha(virou
            ? botao({ id: "mg:b:sair", rotulo: "Tirar da frigideira", emoji: "🍽️", estilo: ButtonStyle.Danger })
            : botao({ id: "mg:b:virar", rotulo: "Virar", emoji: "🔄", estilo: ButtonStyle.Primary }))];
          break;
        }
      }
      const d2 = await desenharMesa(cena, desenho);
      const nome = d2.gif ? "mesa.gif" : "mesa.png";
      return { filhos: [texto(topo), imagem(`attachment://${nome}`, "Mesa de preparo"), ...botoes], anexos: [new AttachmentBuilder(d2.imagem, { name: nome })] };
    },
    julgar(d, resposta, agora, ctx) {
      const v = resposta.tipo === "botao" ? resposta.valor : "";
      const num = (prefixo: string) => (v.startsWith(prefixo) ? Number(v.slice(prefixo.length)) : NaN);
      switch (d.etapas[ctx.rodada] ?? "cesta") {
        case "cesta": {
          const k = num("p");
          if (!Number.isInteger(k) || !d.mesa[k] || d.pegos.includes(k)) return passo(d);
          if (!r.ingredientes.includes(d.mesa[k]!)) return fim(false);
          const pegos = [...d.pegos, k];
          return pegos.length >= r.ingredientes.length ? fim(true) : passo({ ...d, pegos });
        }
        case "cortar": {
          const atual = d.cortes[d.atual];
          if (!atual) return fim(true);
          if (v === "cortar") return d.feitos >= atual.pedacos - 1 ? fim(false) : passo({ ...d, feitos: d.feitos + 1 });
          if (v !== "pronto") return passo(d);
          if (d.feitos !== atual.pedacos - 1) return fim(false);
          return d.atual + 1 >= d.cortes.length ? fim(true) : passo({ ...d, atual: d.atual + 1, feitos: 0 });
        }
        case "panela": {
          const todos = d.naPanela >= d.ordem.length;
          const k = num("o");
          if (Number.isInteger(k)) {
            if (k < d.naPanela || k >= d.ordem.length) return passo(d);
            return k === d.naPanela ? passo({ ...d, naPanela: d.naPanela + 1 }) : fim(false);
          }
          if (v === "mexer") {
            if (!todos) return passo(d);
            return d.mexidas >= d.precisa ? fim(false) : passo({ ...d, mexidas: d.mexidas + 1 });
          }
          if (v === "tampar") return fim(todos && d.mexidas === d.precisa);
          return passo(d);
        }
        case "temperar": {
          const k = num("t");
          if (Number.isInteger(k) && k >= 0 && k < TEMPEROS.length) {
            if (!d.pede[k] || d.postos[k]! >= d.pede[k]!) return fim(false);
            return passo({ ...d, postos: d.postos.map((x, j) => (j === k ? x + 1 : x)) });
          }
          if (v === "provar") return fim(d.pede.every((x, j) => d.postos[j] === x));
          return passo(d);
        }
        case "fogo":
          if (v !== "tirar") return passo(d);
          return fim(Math.abs(agora - (ctx.inicio + d.espera * 1000)) <= FOLGA_DO_FORNO_MS);
        case "frigideira": {
          if (d.virouEm === null) {
            if (v !== "virar") return passo(d);
            return Math.abs(agora - (ctx.inicio + d.virar * 1000)) <= FOLGA_DO_FORNO_MS ? passo({ ...d, virouEm: agora }) : fim(false);
          }
          if (v !== "sair") return passo(d);
          return fim(Math.abs(agora - (d.virouEm + d.tirar * 1000)) <= FOLGA_DO_FORNO_MS);
        }
      }
    },
  };
}

export const JOGOS_DA_COZINHA: Record<string, Jogo> = Object.fromEntries(RECEITAS.map((r) => [idDoJogo(r.item), jogoDaReceita(r.item)]));
// Toda receita tem a cena dela; frigideira e corte só com o que dá para usar.
for (const r of RECEITAS) {
  const x = NA_RECEITA[r.item];
  if (!x) throw new Error(`A receita ${r.item} não tem ingredientes na mesa (jogos-cozinha.ts).`);
  if (x.etapas.some((l) => l.includes("frigideira")) && !x.frigideira) throw new Error(`A receita ${r.item} vai à frigideira sem dizer o quê.`);
  if (x.etapas[0].includes("cortar") && !x.ingredientes.some((i) => CORTAVEIS.has(i))) throw new Error(`A receita ${r.item} não tem o que cortar.`);
}
registrarJogos(JOGOS_DA_COZINHA);
