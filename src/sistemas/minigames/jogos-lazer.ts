// Minigames do LAZER de diversão (src/sistemas/lazer.ts): um por lugar. O id do jogo é a chave do lugar
// ("osaka_boliche-strike"); o `dono` diz o nome, o emoji e o atributo que ajuda (como os jogos dos estudos).
//
// Refeitos em 27/11/2026 (pedido do dono: "têm que fazer sentido"): cada jogo é o que se FAZ no lugar, e cada rodada é
// uma situação nova (antes, karaokê e patinação tinham a mesma ordem fixa sempre, e o Yumeland era "atender um pedido"
// sendo que ali você é o visitante). Todos usam só botões e menus (nada de formulário), porque EM DUPLA o jogo é uma
// mensagem pública no canal e os dois jogam nela, revezando (lazer.ts, ids lazj:mg:...).
//   🎤 Karaokê: a letra passa na tela; cante os trechos na ordem (um trecho é de outra música).
//   🎳 Boliche: sobraram pinos; mire onde a bola derruba MAIS. Regra do DOMINÓ (escolhida pelo dono no mesmo dia: a regra
//      antiga, "a coluna e as vizinhas", não aparecia no desenho): a bola segue a linha reta e derruba os pinos EM CIMA dela;
//      cada pino que cai derruba os dois logo atrás dele, na diagonal (como no boliche de verdade).
//   🕹️ Fliperama: decore o combo do chefão e repita; o combo cresce a cada rodada (4, 5, 6 golpes).
//   ⛸️ Patinação: monte o programa que a técnica pediu (pontos e uma pista).
//   🎡 Yumeland: barraca de tiro ao alvo; acerte só os 3 alvos da rodada no meio dos parecidos.
// Cada um tem a sua CENA em imagem (src/ui/minigame-cenas.ts): a pista, a TV do karaokê, a tela do fliperama, a pista de gelo
// com a técnica e o quadro dos elementos, a barraca do tiro ao alvo. Sem a imagem, volta à tela de texto (`comCena`).

import { ButtonStyle } from "discord.js";
import { botao, linha, menu, texto } from "../../ui/container.ts";
import { embaralhar, escolher, registrarJogos, type Jogo, type Sorte } from "./motor.ts";
import { comCena, entre, fim, grade, passo, umaDe } from "./jogos.ts";
import { emojiPeloNome } from "../../data/emojis.ts";
import { desenharBalcao, desenharBarraca, desenharFliperama, desenharKaraoke, desenharPista } from "../../ui/minigame-cenas.ts";
import { pedidoDoJeitoDele } from "./jogos-atendimento.ts";
import { CAMPOS_DO_BAR, drinqueNoBalcao } from "./jogos-entretenimento.ts";

const comDono = <D>(j: Jogo<D>, nome: string, emoji: string, atributo: "corpo" | "destreza" | "mental" | "social"): Jogo => ({ ...(j as Jogo), dono: { nome, emoji, atributo } });
/** Sorteia um índice diferente do da rodada anterior (para não repetir a mesma situação). */
const outroIndice = (n: number, antes: number | undefined, sorte: Sorte) => {
  const i = Math.floor(sorte() * (n - (antes === undefined ? 0 : 1)));
  return antes !== undefined && i >= antes ? i + 1 : i;
};
const ANSI = { rosa: "\u001b[1;35m", cinza: "\u001b[0;30m", branco: "\u001b[1;37m", fim: "\u001b[0m" };

// ---------------- 🎤 Karaokê Utahime: Siga a letra ----------------

/** Músicas do karaokê (letras próprias do servidor), cada verso em 4 trechos. */
export const VERSOS: readonly (readonly [string, string, string, string])[] = [
  ["Na luz do neon", "eu canto sem medo", "a noite é nossa", "até o amanhecer"],
  ["Sakura caindo", "no meio da rua", "segura a minha mão", "e não solta mais"],
  ["O trem da meia-noite", "passou sem você", "mas a minha voz", "vai te alcançar"],
  ["Chuva em Shibuya", "guarda-chuva rosa", "seu sorriso brilha", "mais que o letreiro"],
  ["Um café no konbini", "um bilhete na mão", "hoje eu decido", "seguir o coração"],
  ["Estrelas de papel", "no teto do quarto", "cada uma guarda", "um sonho seu"],
  ["Se o mundo girar", "rápido demais", "dança comigo", "devagarinho"],
  ["Fogos de verão", "yukata azul", "o céu se abriu", "e eu te encontrei"],
  ["Lanternas de papel", "descendo o rio", "levam o meu pedido", "até você"],
  ["Microfone na mão", "coração disparado", "canta mais alto", "que hoje é o nosso dia"],
];
interface Karaoke { verso: number; botoes: string[]; feitos: number; vendo?: boolean }
const karaoke: Jogo<Karaoke> = {
  nome: "Siga a letra",
  segundosExtra: 15,
  // De memória (27/11/2026: com a letra inteira na tela era só copiar a ordem): decore o verso; depois ele some e você
  // canta os trechos na ordem. Um botão é de outra música.
  instrucao: "**Decore** o verso na tela. Depois ele some: cante os trechos **na ordem**. Um deles é de outra música!",
  sortear(sorte, antes) {
    const verso = outroIndice(VERSOS.length, antes?.verso, sorte);
    const outra = VERSOS[outroIndice(VERSOS.length, verso, sorte)]!;
    return { verso, botoes: embaralhar([...VERSOS[verso]!, escolher(outra, sorte)], sorte), feitos: 0, vendo: true };
  },
  corpo(d) {
    const v: readonly string[] = VERSOS[d.verso]!;
    if (d.vendo) {
      return comCena(
        () => desenharKaraoke({ trechos: v, feitos: 0, decorar: true }),
        `Decore o verso: ${v.join(" / ")}.`,
        [texto(`📺 **Decore o verso:**\n\`\`\`ansi\n♪ ${v.map((t) => `${ANSI.branco}${t}${ANSI.fim}`).join(" / ")} ♪\n\`\`\``)],
        [linha(botao({ id: "mg:b:pronto", rotulo: "Decorei! Cantar", emoji: "🎤", estilo: ButtonStyle.Primary }))],
      );
    }
    // Cantando: na tela só o que já foi cantado (rosa); o resto virou "♪ ♪ ♪".
    const tela = v.map((t, n) => (n < d.feitos ? `${ANSI.rosa}${t}${ANSI.fim}` : `${ANSI.cinza}♪ ♪ ♪${ANSI.fim}`)).join(" / ");
    return comCena(
      () => desenharKaraoke({ trechos: v, feitos: d.feitos, decorar: false }),
      `Cante o verso de memória: ${d.feitos} de ${v.length} trechos cantados.`,
      [texto(`📺 **Cante de memória:**\n\`\`\`ansi\n♪ ${tela} ♪\n\`\`\``)],
      grade(d.botoes.map((t, n) => botao({ id: `mg:b:${n}`, rotulo: t, emoji: "🎵", desativado: v.slice(0, d.feitos).includes(t) }))),
    );
  },
  julgar(d, r) {
    if (d.vendo) return umaDe(r, "b") === "pronto" ? passo({ ...d, vendo: false }) : passo(d);
    if (umaDe(r, "b") === "pronto") return passo(d); // clique duplo no "Decorei!": não é um trecho
    const t = d.botoes[Number(umaDe(r, "b"))] ?? "";
    const v: readonly string[] = VERSOS[d.verso]!;
    if (t !== v[d.feitos]) return { fim: true, certo: false, motivo: v.includes(t) ? "Atravessou a letra" : "Esse trecho era de outra música" };
    return d.feitos + 1 >= v.length ? fim(true) : passo({ ...d, feitos: d.feitos + 1 });
  },
};

// ---------------- 🎳 Boliche Strike: o spare ----------------

/** Coluna de cada pino (1 na frente, 7-10 no fundo), de −3 (esquerda) a +3 (direita). */
export const COLUNA_DO_PINO: Record<number, number> = { 1: 0, 2: -1, 3: 1, 4: -2, 5: 0, 6: 2, 7: -3, 8: -1, 9: 1, 10: 3 };
const FILEIRAS = [[7, 8, 9, 10], [4, 5, 6], [2, 3], [1]];
/** As miras: uma por coluna (A na esquerda, G na direita). */
export const MIRAS = [-3, -2, -1, 0, 1, 2, 3] as const;
const LETRA_DA_MIRA = ["A", "B", "C", "D", "E", "F", "G"];
/** Os dois pinos logo atrás de cada um, na diagonal (o de trás de fileira não derruba ninguém). */
export const PINOS_ATRAS: Readonly<Record<number, readonly number[]>> = { 1: [2, 3], 2: [4, 5], 3: [5, 6], 4: [7, 8], 5: [8, 9], 6: [9, 10] };
/** Quais caem: os em pé em cima da linha e, em cadeia, os em pé logo atrás de cada um que caiu. */
export function quedas(mira: number, emPe: readonly number[]): number[] {
  const caem = new Set(emPe.filter((p) => COLUNA_DO_PINO[p] === mira));
  // Da frente para o fundo: o pino só derruba quem está atrás dele, então uma passada em ordem crescente basta.
  for (const p of [...emPe].sort((a, b) => a - b)) {
    if (!caem.has(p)) continue;
    for (const q of PINOS_ATRAS[p] ?? []) if (emPe.includes(q)) caem.add(q);
  }
  return [...caem].sort((a, b) => a - b);
}
export const derrubados = (mira: number, emPe: readonly number[]) => quedas(mira, emPe).length;
/** A mira que derruba mais (null se houver empate no topo). */
export function melhorMira(emPe: readonly number[]): number | null {
  const contas = MIRAS.map((m) => derrubados(m, emPe));
  const max = Math.max(...contas);
  return contas.filter((c) => c === max).length === 1 ? contas.indexOf(max) : null;
}
interface Spare { emPe: number[] }
const boliche: Jogo<Spare> = {
  nome: "O spare",
  segundosExtra: 20,
  instrucao: "Sobraram pinos em pé: jogue a bola na seta que derruba **mais pinos**. Ela derruba os que estão **na linha**, e cada pino que cai derruba os **dois logo atrás** dele.",
  sortear(sorte) {
    // Sorteia sobras até ter uma mira melhor que todas (sem empate) que derrube 2 ou mais.
    for (let i = 0; i < 500; i++) {
      const emPe = embaralhar([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], sorte).slice(0, entre(3, 6, sorte)).sort((a, b) => a - b);
      const m = melhorMira(emPe);
      if (m !== null && derrubados(MIRAS[m]!, emPe) >= 2 && derrubados(MIRAS[m]!, emPe) < emPe.length) return { emPe };
    }
    return { emPe: [4, 7, 8, 10] };
  },
  corpo(d) {
    // A pista vista de cima, num bloco de largura fixa: ● em pé, · caído; embaixo, as setas A-G nas colunas delas.
    const pos = (col: number) => (col + 3) * 3 + 1;
    const fileira = (pinos: number[]) => {
      const l = Array(22).fill(" ");
      for (const p of pinos) l[pos(COLUNA_DO_PINO[p]!)] = d.emPe.includes(p) ? `${ANSI.branco}●${ANSI.fim}` : `${ANSI.cinza}·${ANSI.fim}`;
      return l.join("").trimEnd();
    };
    const miras = Array(22).fill(" ");
    MIRAS.forEach((m, n) => { miras[pos(m)] = `${ANSI.rosa}${LETRA_DA_MIRA[n]}${ANSI.fim}`; });
    const pista = [...FILEIRAS.map(fileira), "─".repeat(21), miras.join("").trimEnd()].join("\n");
    return comCena(
      () => desenharPista({ emPe: d.emPe, colunaDoPino: COLUNA_DO_PINO, miras: MIRAS, letras: LETRA_DA_MIRA }),
      `Pista do boliche: ${d.emPe.length} pinos em pé (${d.emPe.join(", ")}). Setas A a G, uma por coluna.`,
      [texto(`🎳 **Pinos em pé: ${d.emPe.length}**\n\`\`\`ansi\n${pista}\n\`\`\``)],
      grade(MIRAS.map((_, n) => botao({ id: `mg:b:${n}`, rotulo: `Seta ${LETRA_DA_MIRA[n]}`, emoji: "🎳", estilo: ButtonStyle.Primary }))),
    );
  },
  julgar(d, r) {
    const n = Number(umaDe(r, "b"));
    const certo = n === melhorMira(d.emPe);
    return { fim: true, certo, motivo: certo ? undefined : `Derrubou ${derrubados(MIRAS[n] ?? 0, d.emPe)}; dava ${derrubados(MIRAS[melhorMira(d.emPe) ?? 0]!, d.emPe)}` };
  },
};

// ---------------- 🕹️ Fliperama Game Center: Combo do chefão ----------------

/** [emoji, nome, arte]: a arte em pixel art (lote 41, pedido do dono: "8-16 bits") vai no botão e na cena PELO NOME. */
export const GOLPES: readonly [string, string, string][] = [
  ["⬆️", "Cima", "golpe_cima"], ["⬇️", "Baixo", "golpe_baixo"], ["⬅️", "Trás", "golpe_tras"], ["➡️", "Frente", "golpe_frente"],
  ["👊", "Soco", "golpe_soco"], ["🦵", "Chute", "golpe_chute"], ["🛡️", "Defesa", "golpe_defesa"], ["💥", "Especial", "golpe_especial"],
];
/** Tamanho do combo por rodada: cresce (4, 5, 6). */
export const tamanhoDoCombo = (rodada: number) => 4 + rodada;
interface Combo { combo: number[]; vendo: boolean; feitos: number }
const fliperama: Jogo<Combo> = {
  nome: "Combo do chefão",
  segundosExtra: 10,
  instrucao: "O chefão mostra o combo: **decore**. Depois ele some e você repete, golpe por golpe. A cada rodada o combo cresce.",
  sortear(sorte) {
    // Sem o mesmo golpe duas vezes seguidas (senão parece que o botão não pegou).
    const combo: number[] = [];
    while (combo.length < tamanhoDoCombo(2)) {
      const g = Math.floor(sorte() * GOLPES.length);
      if (g !== combo.at(-1)) combo.push(g);
    }
    return { combo, vendo: true, feitos: 0 };
  },
  corpo(d, ctx) {
    const combo = d.combo.slice(0, tamanhoDoCombo(ctx.rodada));
    const cena = () => desenharFliperama({ combo: combo.map((g) => `rp:${GOLPES[g]![2]}`), vendo: d.vendo, feitos: d.feitos, rodada: ctx.rodada });
    if (d.vendo) {
      return comCena(cena, `O chefão fez o combo: ${combo.map((g) => GOLPES[g]![1]).join(", ")}.`,
        [texto(`👾 **O chefão fez o combo (${combo.length} golpes):**\n# ${combo.map((g) => GOLPES[g]![0]).join(" ")}`)],
        [linha(botao({ id: "mg:b:pronto", rotulo: "Decorei! Lutar", emoji: "🧠", estilo: ButtonStyle.Primary }))]);
    }
    const barra = combo.map((g, n) => (n < d.feitos ? GOLPES[g]![0] : "▫️")).join(" ");
    return comCena(cena, `Repita o combo: ${d.feitos} de ${combo.length} golpes.`,
      [texto(`🕹️ **Seu combo:** ${barra}`)],
      grade(GOLPES.map(([e, nome, arte], n) => botao({ id: `mg:b:${n}`, rotulo: nome, emoji: emojiPeloNome(arte, e) }))));
  },
  julgar(d, r, _agora, ctx) {
    const v = umaDe(r, "b");
    if (d.vendo) return v === "pronto" ? passo({ ...d, vendo: false }) : passo(d);
    if (v === "pronto") return passo(d); // clique duplo no "Decorei!": não é um golpe
    const combo = d.combo.slice(0, tamanhoDoCombo(ctx.rodada));
    if (Number(v) !== combo[d.feitos]) return { fim: true, certo: false, motivo: `O golpe ${d.feitos + 1} era ${GOLPES[combo[d.feitos]!]![1].toLowerCase()}` };
    return d.feitos + 1 >= combo.length ? fim(true) : passo({ ...d, feitos: d.feitos + 1 });
  },
};

// ---------------- ⛸️ Pista de Patinação: o programa ----------------

export const ELEMENTOS = {
  salto: { nome: "Salto", emoji: "⤴️", lista: [["Salto simples", 1], ["Toe loop", 2], ["Salchow", 3], ["Lutz", 4], ["Axel", 5]] },
  giro: { nome: "Giro", emoji: "🌀", lista: [["Giro em pé", 1], ["Giro sentado", 2], ["Giro camel", 3], ["Giro Biellmann", 4]] },
  passo: { nome: "Passos", emoji: "🦢", lista: [["Espiral", 1], ["Sequência de passos", 2], ["Coreografia", 3]] },
} as const;
type Parte = keyof typeof ELEMENTOS;
const PARTES: Parte[] = ["salto", "giro", "passo"];
type Programa = Record<Parte, number>;
/** As pistas da técnica: além do total, uma frase que deixa só UM programa possível. */
const PISTAS: { frase: (p: Programa) => string; vale: (p: Programa, alvo: Programa) => boolean }[] = [
  { frase: (p) => `O salto vale **${p.salto - p.giro >= 0 ? `${p.salto - p.giro} a mais` : `${p.giro - p.salto} a menos`}** que o giro.`, vale: (p, a) => p.salto - p.giro === a.salto - a.giro },
  { frase: (p) => `O giro vale **${p.giro - p.passo >= 0 ? `${p.giro - p.passo} a mais` : `${p.passo - p.giro} a menos`}** que os passos.`, vale: (p, a) => p.giro - p.passo === a.giro - a.passo },
  { frase: (p) => `Os passos valem **${p.passo}**${p.passo === 1 ? " ponto" : " pontos"}.`, vale: (p, a) => p.passo === a.passo },
  { frase: (p) => `O salto vale **${p.salto}**${p.salto === 1 ? " ponto" : " pontos"}.`, vale: (p, a) => p.salto === a.salto },
];
const pontos = (p: Programa) => PARTES.reduce((s, k) => s + p[k], 0);
const todosOsProgramas = (): Programa[] => {
  const l: Programa[] = [];
  for (let s = 1; s <= 5; s++) for (let g = 1; g <= 4; g++) for (let p = 1; p <= 3; p++) l.push({ salto: s, giro: g, passo: p });
  return l;
};
/** Quantos programas cumprem o total e a pista (o jogo só usa pista que deixa um). */
export const programasPossiveis = (alvo: Programa, pista: number) =>
  todosOsProgramas().filter((p) => pontos(p) === pontos(alvo) && PISTAS[pista]!.vale(p, alvo));
interface Patinacao { alvo: Programa; pista: number; tecnica: string }
const TECNICAS = ["Técnica Aoyama", "Técnico Morita", "Técnica Hoshino", "Técnico Kuroda"];
const patinacao: Jogo<Patinacao> = {
  nome: "O programa",
  segundosExtra: 30,
  instrucao: "Monte o programa que a técnica pediu: **um salto, um giro e os passos**, com o total de pontos e a pista dela.",
  sortear(sorte) {
    for (let i = 0; i < 500; i++) {
      const alvo: Programa = { salto: entre(1, 5, sorte), giro: entre(1, 4, sorte), passo: entre(1, 3, sorte) };
      const pista = Math.floor(sorte() * PISTAS.length);
      if (programasPossiveis(alvo, pista).length === 1) return { alvo, pista, tecnica: escolher(TECNICAS, sorte) };
    }
    return { alvo: { salto: 4, giro: 2, passo: 1 }, pista: 0, tecnica: TECNICAS[0]! };
  },
  corpo(d, ctx) {
    const pronto = PARTES.every((k) => ctx.escolhas[k]);
    const soma = PARTES.reduce((s, k) => s + Number(ctx.escolhas[k] ?? 0), 0);
    const fala = `Quero um programa de **${pontos(d.alvo)} pontos**. ${PISTAS[d.pista]!.frase(d.alvo)}`;
    return comCena(
      () => desenharBalcao({
        lugar: { emoji: "⛸️", quadro: "Elementos e pontos", cor: "#6FB3DE", cenario: "pista_de_gelo" }, cliente: d.tecnica, fala, chao: "gelo", quadro: 470,
        pessoa: d.tecnica.startsWith("Técnica") ? "tecnica_patinacao" : "tecnico_patinacao",
        notas: PARTES.map((k) => ({ titulo: ELEMENTOS[k].nome, emoji: ELEMENTOS[k].emoji, itens: ELEMENTOS[k].lista.map(([nome, v]) => ({ nome, nota: `${v} pt${v === 1 ? "" : "s"}` })) })),
      }),
      `${d.tecnica}: ${fala.replace(/\*\*/g, "")}`,
      [texto(`💬 **${d.tecnica}:** "${fala}"`)],
      [
      // Os pontos montados ficam no texto (a cena não muda a cada menu: desenha uma vez por rodada).
      texto(`-# ⛸️ Você montou: **${soma}** ponto${soma === 1 ? "" : "s"} de **${pontos(d.alvo)}**`),
      ...PARTES.map((k) => menu(`mg:m:${k}`, `${ELEMENTOS[k].emoji} ${ELEMENTOS[k].nome}`,
        ELEMENTOS[k].lista.map(([nome, v]) => ({ valor: String(v), rotulo: `${nome} (${v} pt${v === 1 ? "" : "s"})`, padrao: ctx.escolhas[k] === String(v) })))),
      linha(botao({ id: "mg:ok", rotulo: "Patinar o programa", emoji: "⛸️", estilo: ButtonStyle.Success, desativado: !pronto })),
      ],
      `pat:${JSON.stringify(d)}`,
    );
  },
  julgar(d, r) {
    const p = Object.fromEntries(PARTES.map((k) => [k, Number(umaDe(r, k))])) as Programa;
    const certo = PARTES.every((k) => p[k] === d.alvo[k]);
    return { fim: true, certo, motivo: certo ? undefined : pontos(p) !== pontos(d.alvo) ? `Deu ${pontos(p)} pontos, não ${pontos(d.alvo)}` : "Os pontos batem, mas a pista não" };
  },
};

// ---------------- 🎡 Parque Yumeland: Tiro ao alvo ----------------

/** Famílias de alvos parecidos (os prêmios da barraca): em cada rodada um é o alvo e os outros enganam. Só emoji com ARTE
 *  PRÓPRIA do bot e do MESMO sentido (pedido do dono, 27/11/2026: o 🦈 saía genérico; e 🐟 é o unajū, 🐠 o aquário), para o
 *  botão mostrar o que o nome diz. O teste confere. */
export const FAMILIAS_DE_ALVO: readonly (readonly [string, string, "um" | "uma"][])[] = [
  [["🧸", "ursinho marrom", "um"], ["🐻", "ursinho bege", "um"], ["🦉", "coruja", "uma"], ["🦋", "borboleta", "uma"]],
  [["🍩", "donut", "um"], ["🧁", "cupcake", "um"], ["🍡", "dango", "um"], ["🍦", "sorvete", "um"]],
  [["🌸", "flor de sakura", "uma"], ["🌷", "tulipa", "uma"], ["🌹", "rosa vermelha", "uma"], ["💐", "buquê", "um"]],
];
export const ALVOS_POR_RODADA = 3;
interface TiroAoAlvo { familia: number; alvo: number; grade: number[]; acertos: number }
/** Embaralha sem sorteio de fora (o julgar não recebe sorte): a semente sai do estado, então é sempre o mesmo resultado. */
function embaralharPelaSemente<T>(lista: readonly T[], semente: number): T[] {
  let s = (semente * 2654435761) >>> 0 || 1;
  const prox = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  return embaralhar(lista, prox);
}
const yumeland: Jogo<TiroAoAlvo> = {
  nome: "Tiro ao alvo",
  segundosExtra: 5,
  // A cada acerto a barraca gira e os alvos mudam de lugar (27/11/2026: só achar 3 iguais era fácil demais).
  instrucao: `Barraca de tiro ao alvo: acerte **só** os ${ALVOS_POR_RODADA} alvos da rodada. A cada acerto a barraca **gira** e tudo muda de lugar!`,
  sortear(sorte, antes) {
    const familia = outroIndice(FAMILIAS_DE_ALVO.length, antes?.familia, sorte);
    const alvo = Math.floor(sorte() * FAMILIAS_DE_ALVO[familia]!.length);
    const outros = FAMILIAS_DE_ALVO[familia]!.map((_, n) => n).filter((n) => n !== alvo);
    const grade = embaralhar([...Array(ALVOS_POR_RODADA).fill(alvo), ...Array.from({ length: 12 - ALVOS_POR_RODADA }, () => escolher(outros, sorte))], sorte);
    return { familia, alvo, grade, acertos: 0 };
  },
  corpo(d) {
    const f = FAMILIAS_DE_ALVO[d.familia]!;
    const [emoji, nome] = f[d.alvo]!;
    return comCena(
      () => desenharBarraca({ alvo: emoji, nome, acertos: d.acertos, total: ALVOS_POR_RODADA }),
      `Tiro ao alvo: acerte só ${nome}. Acertou ${d.acertos} de ${ALVOS_POR_RODADA}.`,
      [texto(`🎯 **Alvo da rodada: ${emoji} ${nome}** ・ acertou ${d.acertos}/${ALVOS_POR_RODADA}`)],
      // A barraca: 3 prateleiras de 4 alvos (os botões). O id leva o GIRO (quantos acertos já houve): enquanto a tela nova
      // sobe, os botões antigos continuam clicáveis, e o clique neles cairia na grade já embaralhada (28/11/2026, o dono
      // clicava no certo e perdia). Clique de um giro antigo é ignorado.
      [0, 4, 8].map((i) => linha(...d.grade.slice(i, i + 4).map((g, k) => botao({ id: `mg:b:${d.acertos}-${i + k}`, rotulo: "", emoji: f[g]![0] })))),
      `yumeland:${d.familia}:${d.alvo}:${d.acertos}`,
    );
  },
  julgar(d, r) {
    const valor = umaDe(r, "b");
    const [giro, casa] = valor.includes("-") ? valor.split("-").map(Number) : [d.acertos, Number(valor)];
    if (giro !== d.acertos) return passo(d); // clique na barraca de antes do giro: só redesenha a de agora
    const n = casa!;
    if (d.grade[n] !== d.alvo) {
      const [, nome, art] = FAMILIAS_DE_ALVO[d.familia]![d.grade[n] ?? 0]!;
      const [, alvo, artAlvo] = FAMILIAS_DE_ALVO[d.familia]![d.alvo]!;
      return { fim: true, certo: false, motivo: `Acertou ${art} ${nome}, e o alvo era ${artAlvo === "um" ? "o" : "a"} ${alvo}` };
    }
    const acertos = d.acertos + 1;
    if (acertos >= ALVOS_POR_RODADA) return fim(true);
    // O alvo acertado vira outro prêmio e a barraca gira (tudo muda de lugar).
    const outros = FAMILIAS_DE_ALVO[d.familia]!.map((_, i) => i).filter((i) => i !== d.alvo);
    const nova = d.grade.map((g, i) => (i === n ? outros[(n + acertos) % outros.length]! : g));
    return passo({ ...d, acertos, grade: embaralharPelaSemente(nova, d.grade.join("").length * 31 + n * 7 + acertos) });
  },
};

// ---------------- 🌙 Os OPCIONAIS da noite (pedido do dono, 29/11/2026) ----------------
// Quem já entrou no bar ou no clube pode jogar UMA vez no dia, se quiser: o placar AUMENTA o +% de XP de RP da entrada
// (lazer.ts, `BONUS_DO_OPCIONAL`); não jogar, ou ir mal, deixa o efeito normal. A chave é "<lugar>:<jogo>".

/** 🍸 O seu drinque: o barman dita o drinque da casa pelo GOSTO e você monta (os mesmos ingredientes do trabalho no bar). */
const COMO_O_BARMAN_DIZ: Readonly<Record<string, readonly string[]>> = {
  "Gim": ["A base tem gosto de ervas."], "Uísque japonês": ["A base é amadeirada, de barril."], "Saquê": ["A base é o destilado de arroz."],
  "Sem álcool": ["Esse vai sem nada de álcool."], "Tônica": ["Termina amarguinho."], "Soda de yuzu": ["É bem cítrico."],
  "Xarope de pêssego": ["É docinho."], "Chá verde": ["É herbal, sem açúcar."], "Pedra grande": ["Vai com o gelo que não deixa aguado."],
  "Gelo picado": ["Tem que ficar o mais gelado possível."], "Taça gelada": ["Vai numa taça gelada, sem pedra dentro."],
};
export const NOMES_DOS_DRINQUES = ["Rosa da meia-noite", "Neon de Shibuya", "Brisa de yuzu", "Lua de Tokyo", "Pétala de sakura", "Último trem"] as const;
const drinque = pedidoDoJeitoDele({
  nome: "O seu drinque", instrucao: "Hoje é você atrás do balcão! O bartender dita o drinque da casa pelo **gosto**: ache cada parte nas notas da carta e monte.",
  abre: (nome) => `Hoje quem prepara é você! O drinque da casa é o **${nome}**.`, servir: ["Provar o drinque", "🍸"], verbo: "Vai",
  cena: { emoji: "🍸", quadro: "Seu drinque", cor: "#A98BD8", cenario: "bar" },
  falante: { nome: "Bartender Yoru", retrato: "barman" }, extras: NOMES_DOS_DRINQUES,
  quadro: (nome) => `Seu drinque: ${nome}`, errado: "esse não é o drinque da casa", objeto: drinqueNoBalcao,
  campos: CAMPOS_DO_BAR.map((c) => ({ ...c, opcoes: c.opcoes.map((o) => ({ ...o, frases: COMO_O_BARMAN_DIZ[o.nome] })) })),
});

/** 🪩 Siga a batida: o DJ solta a sequência de passos; decore e repita (cresce 4, 5, 6, como o combo do fliperama). */
export const PASSOS: readonly [string, string][] = [
  ["🙌", "Mãos pro alto"], ["👏", "Palma"], ["💃", "Giro"], ["🦶", "Pisão"], ["🕺", "Pose"], ["✌️", "Paz"],
];
const TEMA_DO_DJ = { cenario: "clube", icone: "rp:fones_de_dj", vendo: "O DJ SOLTOU A BATIDA!", vez: "SUA VEZ: SIGA A BATIDA", cor: "#B79BFF", fundo: "#2E2250", tela: "#150F2E" };
const batida: Jogo<Combo> = {
  nome: "Siga a batida",
  segundosExtra: 10,
  instrucao: "O DJ mostra a sequência de passos: **decore**. Depois ela some e você dança, passo por passo. A cada rodada cresce.",
  sortear(sorte) {
    const combo: number[] = [];
    while (combo.length < tamanhoDoCombo(2)) {
      const g = Math.floor(sorte() * PASSOS.length);
      if (g !== combo.at(-1)) combo.push(g);
    }
    return { combo, vendo: true, feitos: 0 };
  },
  corpo(d, ctx) {
    const combo = d.combo.slice(0, tamanhoDoCombo(ctx.rodada));
    const cena = () => desenharFliperama({ combo: combo.map((g) => PASSOS[g]![0]), vendo: d.vendo, feitos: d.feitos, rodada: ctx.rodada, tema: TEMA_DO_DJ, unidade: "PASSOS" });
    if (d.vendo) {
      return comCena(cena, `O DJ soltou a batida: ${combo.map((g) => PASSOS[g]![1]).join(", ")}.`,
        [texto(`🎧 **A batida (${combo.length} passos):**
# ${combo.map((g) => PASSOS[g]![0]).join(" ")}`)],
        [linha(botao({ id: "mg:b:pronto", rotulo: "Decorei! Dançar", emoji: "🧠", estilo: ButtonStyle.Primary }))]);
    }
    const barra = combo.map((g, n) => (n < d.feitos ? PASSOS[g]![0] : "▫️")).join(" ");
    return comCena(cena, `Siga a batida: ${d.feitos} de ${combo.length} passos.`,
      [texto(`🎶 **Sua dança:** ${barra}`)],
      grade(PASSOS.map(([e, nome], n) => botao({ id: `mg:b:${n}`, rotulo: nome, emoji: e }))));
  },
  julgar(d, r, _agora, ctx) {
    const v = umaDe(r, "b");
    if (d.vendo) return v === "pronto" ? passo({ ...d, vendo: false }) : passo(d);
    if (v === "pronto") return passo(d);
    const combo = d.combo.slice(0, tamanhoDoCombo(ctx.rodada));
    if (Number(v) !== combo[d.feitos]) return { fim: true, certo: false, motivo: `O passo ${d.feitos + 1} era ${PASSOS[combo[d.feitos]!]![1].toLowerCase()}` };
    return d.feitos + 1 >= combo.length ? fim(true) : passo({ ...d, feitos: d.feitos + 1 });
  },
};

/** Os opcionais da noite: a chave do jogo de cada lugar. */
export const OPCIONAIS_DA_NOITE: Readonly<Record<string, string>> = {
  "tokyo_bar-midnight-rose": "tokyo_bar-midnight-rose:drinque",
  "tokyo_clube-neon-heart": "tokyo_clube-neon-heart:batida",
};

export const JOGOS_DE_LAZER: Record<string, Jogo> = {
  "tokyo_bar-midnight-rose:drinque": comDono(drinque, "Bar Midnight Rose", "🍸", "destreza"),
  "tokyo_clube-neon-heart:batida": comDono(batida, "Clube Neon Heart", "🎶", "social"),
  "tokyo_karaokê-utahime": comDono(karaoke, "Karaokê Utahime", "🎤", "social"),
  "osaka_boliche-strike": comDono(boliche, "Boliche Strike", "🎳", "corpo"),
  "osaka_fliperama-game-center": comDono(fliperama, "Fliperama Game Center", "🕹️", "destreza"),
  "sapporo_pista-de-patinação": comDono(patinacao, "Pista de Patinação", "⛸️", "destreza"),
  "osaka_parque-yumeland": comDono(yumeland, "Parque Yumeland", "🎡", "destreza"),
};
registrarJogos(JOGOS_DE_LAZER);
