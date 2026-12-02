// Enfeites Amino do servidor: molduras, divisórias, ornamentos de título,
// kaomojis, marcadores de lista e pequenas artes ASCII.
//
// Guia de uso: skill `container-discord` (.claude/skills/container-discord).
// Todo texto daqui vai DENTRO de um container (CLAUDE.md, regra 1).
//
// Regras que os testes (tests/enfeites.test.ts) cobram em tudo que está aqui:
//   - Nada de caractere que o markdown do Discord interpreta: * _ ~ ` | \ < > [ ] #
//     (um `*` solto vira itálico e come metade da mensagem).
//   - Nada de caractere que o Discord pode trocar por emoji colorido
//     (♥ ❤ ☺ ☁ ☀ ❄ ✨ ⭐ ✉ ☕ ♨ ✂ ✔ ▪ ▫): o enfeite mudaria de cor e de tamanho.
//     O coração de enfeite é sempre o vazado ♡.
//   - Linha curta: no celular o texto quebra perto de 30 caracteres e a moldura
//     se desmonta. Divisória e moldura têm no máximo 26.
//   - Recuo é com o espaço braille "⠀" (U+2800): o Discord apaga espaço comum no
//     começo da linha, o braille fica. Mesmo assim, centralizar é aproximado — a
//     fonte do Discord não é monoespaçada.

/** Espaço braille: recuo que o Discord não apaga. */
export const RECUO = "⠀";

// ---------------- Ornamentos de título (pares esquerda/direita) ----------------

export const ORNAMENTOS = {
  sakura: ["˚₊‧", "‧₊˚"],
  estrela: ["⋆｡°✩", "✩°｡⋆"],
  laco: ["୨", "୧"],
  nuvem: ["꒰", "꒱"],
  flor: ["✿", "✿"],
  coracao: ["♡", "♡"],
  brilho: ["✦", "✦"],
  fita: ["⊹", "⊹"],
  lua: ["☾", "☽"],
  borboleta: ["ʚ", "ɞ"],
};

// ---------------- Divisórias (uma linha, até 26 caracteres) ----------------

export const DIVISORIAS = {
  laco: "──────୨୧──────",
  coracao: "⋆｡‧˚ʚ♡ɞ˚‧｡⋆",
  estrela: "✦ ─────── ♡ ─────── ✦",
  nuvem: "˚₊‧꒰ა ☆ ໒꒱ ‧₊˚",
  onda: "︶꒦꒷♡꒷꒦︶꒦꒷♡꒷꒦︶",
  pontilhado: "┈┈┈┈┈୨♡୧┈┈┈┈┈",
  flor: "⊹ ࣪ ˖ ✿ ˖ ࣪ ⊹",
  cerejeira: "❀ ⋆ ˚ ｡ ⋆ ❀ ⋆ ˚ ｡ ⋆ ❀",
  fita: "꒷꒦︶꒷꒦︶ ⭑ ︶꒦꒷︶꒦꒷",
  brilho: "✧･ﾟ: ✧･ﾟ: ♡ :ﾟ･✧ :ﾟ･✧",
  lua: "☾ ⋆ ｡ ﾟ ✩ ﾟ ｡ ⋆ ☽",
  noite: "⋆｡ﾟ✩｡⋆｡ ﾟ☾ ﾟ｡⋆｡✩ﾟ｡⋆",
  // Identidade MIDARA (documento do dono, 25/11/2026): as que o cartao() usa no lugar da linha do Discord.
  midara: "────── ♡ ──────",
  midara_fita: "୨୧・──────────・୨୧",
  midara_ghea: "ೋღ♡ღೋ──────ೋღ♡ღೋ",
  midara_estrela: "─────── ✧ ───────",
  midara_pontos: "♡・・・・・・・・・・♡",
  midara_nuvem: "꒰ঌ ───── ♡ ───── ໒꒱",
  midara_laco: "୨୧ ────── ✦ ────── ୨୧",
  midara_brilho: "₊˚⊹────────⊹˚₊",
  midara_flor: "❀ ───────────── ❀",
  midara_grossa: "━━━━━━ ♡ ━━━━━━",
};

/** As divisórias da identidade MIDARA (uma por mensagem, escolhida pela cor do contexto). */
export const DIVISORIAS_MIDARA = Object.entries(DIVISORIAS).filter(([k]) => k.startsWith("midara")).map(([, v]) => v);

// ---------------- Molduras de cabeçalho (topo / base) ----------------
// Usadas em mensagem FIXA de canal (boas-vindas, regras, portas de sistema).
// Entre o topo e a base vão 1 a 3 linhas curtas, recuadas com RECUO.

export const MOLDURAS = {
  laco: { topo: "╭───────୨୧───────╮", base: "╰───────୨୧───────╯" },
  estrela: { topo: "╭・˚₊‧꒰ა ☆ ໒꒱ ‧₊˚・╮", base: "╰・˚₊‧꒰ა ☆ ໒꒱ ‧₊˚・╯" },
  coracao: { topo: "╭━━━━━━ ♡ ━━━━━━╮", base: "╰━━━━━━ ♡ ━━━━━━╯" },
  flor: { topo: "┏━━━━ ✿ ━━━━┓", base: "┗━━━━ ✿ ━━━━┛" },
  nuvem: { topo: "︵‿︵‿୨♡୧‿︵‿︵", base: "︶‿︶‿୨♡୧‿︶‿︶" },
  sakura: { topo: "╭┈┈┈┈ ❀ ┈┈┈┈╮", base: "╰┈┈┈┈ ❀ ┈┈┈┈╯" },
  memoria: { topo: "──────୨୧──────", base: "──────୨୧──────" },
  noite: { topo: "╭─ ⋆｡ﾟ☾ ﾟ｡⋆ ─╮", base: "╰─ ⋆｡ﾟ✩ ﾟ｡⋆ ─╯" },
  // Identidade MIDARA: o cartao() põe uma destas em volta de toda mensagem.
  midara_fita: { topo: "╭・୨୧・──────────・୨୧・╮", base: "╰・୨୧・──────────・୨୧・╯" },
  midara_coracao: { topo: "╔════ ೋღ♡ღೋ ════╗", base: "╚════ ೋღ♡ღೋ ════╝" },
  midara_laco: { topo: "╭─────── ୨୧ ───────╮", base: "╰─────── ୨୧ ───────╯" },
  midara_nuvem: { topo: "꒰ঌ ──────────── ໒꒱", base: "꒰ঌ ──────────── ໒꒱" },
  midara_reta: { topo: "୨୧ ─────────────── ୨୧", base: "୨୧ ─────────────── ୨୧" },
};

/** As molduras da identidade MIDARA (uma por mensagem, pela cor do contexto). */
export const MOLDURAS_MIDARA = Object.entries(MOLDURAS).filter(([k]) => k.startsWith("midara")).map(([, v]) => v);

/** Cabeçalho de cada módulo (identidade MIDARA): vai logo abaixo do topo da moldura. */
export const CABECALHOS = {
  midara: "✧ M I D A R A ✧",
  ficha: "୨୧ CHARACTER ARCHIVE ୨୧",
  perfil: "♡ PERSONAL PROFILE ♡",
  sistema: "✦ SYSTEM INTERFACE ✦",
  colecao: "❀ MIDARA COLLECTION ❀",
  menu: "₊˚⊹ MAIN MENU ⊹˚₊",
  celular: "⋆｡‧˚ʚ DIGITAL WORLD ɞ˚‧｡⋆",
  magia: "꒰ა MAGIC ARCHIVE ໒꒱",
  mochila: "♡ PERSONAL BELONGINGS ♡",
  patrimonio: "꒰ა PERSONAL ASSETS ໒꒱",
  banco: "✧ FINANCIAL RECORD ✧",
  social: "୨୧ SOCIAL CONNECTION ୨୧",
  viagem: "₊˚⊹ TRAVEL CENTER ⊹˚₊",
  premium: "♡ PREMIUM SHOP ♡",
  destino: "✧ DESTINY ARCHIVE ✧",
  dotes: "❀ TALENT COLLECTION ❀",
  combate: "✦ BATTLE ARENA ✦",
};

/** Rodapés da identidade MIDARA. */
export const RODAPES = [
  "♡ Obrigado por visitar Midara! ♡",
  "୨୧・あなたの物語が始まる場所・୨୧",
  "⋆｡‧˚ʚ Até a próxima! ɞ˚‧｡⋆",
  "✧ MIDARA SYSTEM ・ 2026 ✧",
  "₊˚⊹ Made with love ♡",
  "♡ あなたの物語を紡ごう ♡",
];

// ---------------- Marcadores de lista ----------------
// No lugar do "- " do markdown (que vira bolinha cinza e quebra a estética).

export const MARCADORES = {
  coracao: "♡",
  flor: "✿",
  fita: "⊹",
  estrela: "✦",
  sakura: "❀",
  ponto: "˚",
  galho: "┊",
  seta: "➶",
  lua: "☾",
};

// ---------------- Kaomojis por humor ----------------

export const KAOMOJIS = {
  feliz: ["(˶ᵔ ᵕ ᵔ˶)", "(◕ᴗ◕✿)", "(｡•̀ᴗ-)✧", "ヾ(＾∇＾)", "(⁎˃ᴗ˂⁎)", "(๑˃ᴗ˂)ﻭ"],
  fofo: ["(˶˃ ᵕ ˂˶)", "ʕ•ᴥ•ʔ", "(ᵔᴥᵔ)", "(っ˘ω˘ς )", "₍ᐢ. .ᐢ₎", "૮₍ ˶ᵔ ᵕ ᵔ˶ ₎ა", "૮꒰ ˶• ༝ •˶꒱ა", "꒰ᐢ. .ᐢ꒱"],
  amor: ["(づ｡◕‿‿◕｡)づ", "(♡˙︶˙♡)", "(˘︶˘).｡.:♡", "(ɔˆ ³(ˆ⌣ˆc)", "♡(ӦｖӦ｡)"],
  animado: ["٩(◕‿◕)۶", "ヽ(°〇°)ﾉ", "(ﾉ◕ヮ◕)ﾉ", "o(≧▽≦)o"],
  timido: ["(⁄ ⁄•⁄ω⁄•⁄ ⁄)", "(〃▽〃)", "(,,˃﹏˂,,)", "(//ω//)"],
  sono: ["(￣o￣) zzZZ", "(－ω－) zzz", "(ᴗ˳ᴗ)"],
  comida: ["(っ˘ڡ˘ς)", "( ˘▽˘)っ旦", "ଘ(੭ˊᵕˋ)੭"],
  tchau: ["(｡•ᴗ•｡)ﾉ", "( ´ ▽ ｀ )ﾉ", "(っ◔◡◔)っ ♡"],
  triste: ["(｡•́︿•̀｡)", "(╥﹏╥)", "(っ- ‸ – ς)"],
  aviso: ["(・・;)", "(⊙ˍ⊙)", "(ーー;)", "(¬‿¬)"],
  ok: ["( •̀ ω •́ )✧", "(｀・ω・´)ゞ", "(๑•̀ㅂ•́)و✧", "(｡•̀ᴗ•́｡)", "(ง'̀-'́)ง"],
  gato: ["ฅ^•ﻌ•^ฅ", "(=^･ω･^=)", "ฅ(^◕ᴥ◕^)ฅ"],
  coelho: ["(˶ᵔ ᵕ ᵔ˶)", "⊂(・﹏・⊂)", "૮ ˶ᵔ ᵕ ᵔ˶ ა"],
  urso: ["ʕ•ᴥ•ʔ", "ʕっ•ᴥ•ʔっ", "ʕ ˵• ₒ •˵ ʔ"],
  noite: ["(ᴗ˳ᴗ)ᶻ𝗓𐰁", "( ˘ω˘ )☾", "(˘ᵕ˘)⋆｡˚"],
};

// ---------------- Chuvinhas (linha de brilho para começo/fim de painel) ----------------

export const CHUVAS = [
  "⋆｡ﾟ✩｡⋆｡ ﾟ☾ ﾟ｡⋆",
  "˚ ༘ ೀ⋆｡˚ ❀ ˚｡⋆ೀ ༘ ˚",
  "✧･ﾟ: ✧･ﾟ: ♡",
  "ʚ♡ɞ ˚₊‧ ʚ♡ɞ ‧₊˚ ʚ♡ɞ",
  "‧₊˚✩彡 ♡ 彡✩˚₊‧",
  "❀⋆.ೃ࿔ ♡ ࿔ೃ.⋆❀",
];

// ---------------- Artes pequenas (várias linhas) ----------------
// Recuadas com RECUO. Sem barra invertida, sublinhado nem ">" (markdown).

export const ARTES = {
  coelho: [`${RECUO}${RECUO}∩ ∩`, `${RECUO}(｡•ᴗ•｡)`, `${RECUO}(っ♡ c)`],
  gato: [`${RECUO}${RECUO}／ᐠ｡ꞈ｡ᐟ＼`, `${RECUO}${RECUO}( ♡ )`],
  urso: [`${RECUO}ʕ っ•ᴥ•ʔっ ♡`],
  coracoes: [`${RECUO}${RECUO}(˶ᵔ ᵕ ᵔ˶)`, `${RECUO}${RECUO}${RECUO}♡ ♡ ♡`],
  sakura: [`${RECUO}❀ ⋆ ˚ ｡ ⋆ ❀`, `${RECUO}${RECUO}🌸 ♡ 🌸`, `${RECUO}❀ ⋆ ˚ ｡ ⋆ ❀`],
  lua: [`${RECUO}${RECUO}☾ ⋆ ｡ﾟ`, `${RECUO}(ᴗ˳ᴗ)ᶻ𝗓𐰁`, `${RECUO}${RECUO}ﾟ｡ ⋆ ☽`],
  carta: [`${RECUO}╭───────╮`, `${RECUO}│ 💌 ♡ │`, `${RECUO}╰───────╯`],
};

// ---------------- Tipos ----------------
// Os nomes conhecidos aparecem no autocompletar; qualquer outro texto também é
// aceito (cai no padrão), porque muitos vêm de dados (cidade, sistema...).

type OuTexto<T extends string> = T | (string & {});
export type Ornamento = OuTexto<keyof typeof ORNAMENTOS>;
export type Divisoria = OuTexto<keyof typeof DIVISORIAS>;
export type Moldura = OuTexto<keyof typeof MOLDURAS>;
export type Marcador = OuTexto<keyof typeof MARCADORES>;
export type Humor = OuTexto<keyof typeof KAOMOJIS>;

/** Busca por nome num mapa de enfeites (undefined quando o nome não existe). */
export function pegar<T>(mapa: Record<string, T>, nome: string): T | undefined {
  return Object.hasOwn(mapa, nome) ? mapa[nome] : undefined;
}

// ---------------- Funções ----------------

/** Escolha estável por chave (mesmo canal = mesmo enfeite em toda edição). */
export function escolher<T>(lista: readonly T[], chave: unknown = ""): T {
  let h = 2166136261;
  for (const c of String(chave)) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return lista[Math.abs(h) % lista.length]!;
}

/** Kaomoji de um humor, estável pela chave. */
export function kaomoji(humor: Humor = "feliz", chave: unknown = ""): string {
  return escolher(pegar(KAOMOJIS, humor) ?? KAOMOJIS.feliz, `${humor}:${chave}`);
}

/** Divisória por nome, ou uma estável pela chave quando o nome não existe. */
export function divisoria(nome: Divisoria, chave: unknown = nome): string {
  return pegar(DIVISORIAS, nome) ?? escolher(Object.values(DIVISORIAS), chave);
}

/** Texto com ornamento dos dois lados: `˚₊‧ Texto ‧₊˚`. */
export function ornar(texto: string, nome: Ornamento = "sakura"): string {
  const [e, d] = pegar(ORNAMENTOS, nome) ?? ORNAMENTOS.sakura;
  return `${e} ${texto} ${d}`;
}

/**
 * Moldura de cabeçalho em volta de 1 a 3 linhas curtas (recuadas).
 *   ╭───────୨୧───────╮
 *   ⠀⠀🌸 𝐌𝐈𝐃𝐀𝐑𝐀 🌸
 *   ⠀⠀⠀ようこそ!
 *   ╰───────୨୧───────╯
 */
export function moldura(nome: Moldura, linhas: readonly string[], recuo = 2): string {
  const m = pegar(MOLDURAS, nome) ?? MOLDURAS.laco;
  const pad = RECUO.repeat(recuo);
  return [m.topo, ...linhas.map((l) => `${pad}${l}`), m.base].join("\n");
}

/** Lista com marcador Amino: `♡ item` por linha. */
export function lista(itens: readonly string[], marcador: Marcador = "coracao"): string {
  const m = pegar(MARCADORES, marcador) ?? marcador;
  return itens.map((i) => `${m} ${i}`).join("\n");
}

/** Árvore com galho: `┊ ✿ item` e `╰ ✿ último` — bom para listas de lugares. */
export function galhos(itens: readonly string[], marcador: Marcador = "flor"): string {
  const m = pegar(MARCADORES, marcador) ?? marcador;
  return itens.map((i, n) => `${n === itens.length - 1 ? "╰" : "┊"} ${m} ${i}`).join("\n");
}

const NEGRITO_A = 0x1d400; // 𝐀
const NEGRITO_a = 0x1d41a; // 𝐚

/** "SAKURA" -> "𝐒𝐀𝐊𝐔𝐑𝐀" (negrito matemático, do jeito Amino). Só A-Z/a-z; o resto passa. */
export function fancy(texto: string): string {
  return [...texto]
    .map((c) => {
      const n = c.codePointAt(0)!;
      if (n >= 65 && n <= 90) return String.fromCodePoint(NEGRITO_A + n - 65);
      if (n >= 97 && n <= 122) return String.fromCodePoint(NEGRITO_a + n - 97);
      return c;
    })
    .join("");
}

/** Remove acento para o `fancy` (o negrito matemático não tem Á, Ç...). */
export function semAcento(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "");
}
