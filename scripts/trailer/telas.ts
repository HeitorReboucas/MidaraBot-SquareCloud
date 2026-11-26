// Telas de DEMONSTRAÇÃO para o trailer (pedido do dono, 26/11/2026): as mesmas funções de desenho que o bot usa
// (src/ui/*), com uma personagem fictícia (Akemi Kurogane, retrato da mascote). Nada aqui lê ou grava o banco.

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { desenharFicha } from "../../src/ui/ficha-imagem.ts";
import { desenharTelaInicial, type AppNaTela } from "../../src/ui/celular-imagem.ts";
import { desenharAnuncio, desenharGram, desenharImovel, desenharMapa, desenharMatch, desenharNews, desenharPapeis, desenharPay, desenharPost } from "../../src/ui/apps-imagem.ts";
import { desenharPostDoGram } from "../../src/ui/redes-imagem.ts";
import { desenharConversa, type MensagemNaTela } from "../../src/ui/chat-imagem.ts";
import { desenharMapaDaCidade } from "../../src/ui/mapa-cidade.ts";
import { desenharInventario, NOME_DO_FUNDO, type FundoDaBolsa, type ItemNaGrade } from "../../src/ui/mochila-imagem.ts";
import { desenharVitrine, type FundoDoPatrimonio, type ImovelNaVitrine, type VeiculoNaVitrine, type Vitrine } from "../../src/ui/patrimonio-imagem.ts";
import { CATEGORIAS_DE_ITEM, itemPorId } from "../../src/data/itens.ts";
import { CIDADES, cidadePorChave } from "../../src/data/cidades.ts";
import { EMPRESAS } from "../../src/data/empresas.ts";
import { lojaDa } from "../../src/data/lojas.ts";
import { CORES } from "../../src/data/cargos.ts";
import { COMODOS, type TipoDeComodo } from "../../src/data/comodos.ts";
import { APPS, TIERS } from "../../src/sistemas/celular/dados.ts";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const FOTO_MASCOTE = [
  path.join(RAIZ, "assets/emojis/_bruto/ref_mascote/ref3.png"),
  path.join(RAIZ, "assets/emojis/rp_mascote.png"),
].find((f) => existsSync(f)) ?? null;
const PAPEIS = path.join(RAIZ, "assets/celular/papeis");

export const NOME = "Akemi Kurogane";
export const HORA = "19:42";
const DATA = "quinta-feira, 26 de novembro";

/** As cores de cargo que o trailer mostra (as do servidor, com o nome e o emoji do cargo). */
export const CORES_DO_TRAILER = ["cor_rose_pink", "cor_purple", "cor_turquoise", "cor_green", "cor_orange", "cor_blue"]
  .map((c) => CORES.find((x) => x.chave === c)!)
  .map((c) => ({ hex: c.hex, nome: c.nome, emoji: c.emoji }));
export const ROSA = CORES_DO_TRAILER[0]!.hex;

// ---------------- Perfil ----------------

export function perfil(cor: number): Promise<Buffer> {
  return desenharFicha({
    nome: NOME, sub: "Demônio ・ Mulher ・ 24 anos", foto: FOTO_MASCOTE, emojiSemFoto: "😈", cor,
    atributos: [
      { nome: "Corpo", emoji: "💪", atual: 4, maximo: 9 },
      { nome: "Destreza", emoji: "🏃", atual: 6, maximo: 12 },
      { nome: "Mental", emoji: "🧠", atual: 5, maximo: 10 },
      { nome: "Social", emoji: "💬", atual: 7, maximo: 15 },
    ],
    nivel: { nivel: 12, titulo: "Rosto Conhecido", emoji: "🌸", noNivel: 640, precisa: 1200, maximo: false },
    corpo: [
      { emoji: "❤️", nome: "Vida", valor: 96, max: 124 }, { emoji: "🍙", nome: "Fome", valor: 72, max: 100 },
      { emoji: "💧", nome: "Sede", valor: 58, max: 100 }, { emoji: "⚡", nome: "Energia", valor: 84, max: 100 },
      { emoji: "🧼", nome: "Higiene", valor: 90, max: 100 },
    ],
    efeitos: [],
    etiquetas: [{ emoji: "📍", texto: "Tokyo" }, { emoji: "☕", texto: "Barista ・ Cafeteria Sakura" }, { emoji: "🎓", texto: "Técnico Geral 2" }],
  });
}

// ---------------- Celular ----------------

const NOTIF: Record<string, number> = { chat: 3, gram: 5, news: 1, match: 2, jobs: 1 };
const WIDGETS: string[][] = [
  ["Em Tokyo"],
  ["Em Tokyo", "Turno: Cafeteria Sakura"],
  ["Em Tokyo", "Turno: Cafeteria Sakura"],
  ["Em Tokyo", "Carteira M¥ 3.280 ・ Conta M¥ 48.320", "Turno: Cafeteria Sakura", "12 notificações novas"],
];

/** A tela inicial de um tier (1 a 4), na cor dada; `papel`: arquivo de papel de parede de assets/celular/papeis. */
export function telaInicial(tier: 1 | 2 | 3 | 4, cor: number, papel: string | null = null): Promise<Buffer> {
  const apps: AppNaTela[] = APPS.map((a) => ({ emoji: a.emoji, nome: a.nome, contador: a.tier <= tier ? NOTIF[a.id] ?? 0 : 0, bloqueado: a.tier > tier }));
  return desenharTelaInicial({
    nome: NOME, cor, hora: HORA, data: DATA, modelo: TIERS[tier], tier, apps, widget: WIDGETS[tier - 1],
    barras: tier === 4 ? [
      { emoji: "❤️", nome: "Vida", valor: 96, max: 124 }, { emoji: "🍙", nome: "Fome", valor: 72 }, { emoji: "💧", nome: "Sede", valor: 58 },
      { emoji: "⚡", nome: "Energia", valor: 84 }, { emoji: "🧼", nome: "Higiene", valor: 90 },
    ] : undefined,
    // Nome de um papel do catálogo (assets/celular/papeis) ou o caminho de uma foto (a do Gram).
    papel: papel ? (path.isAbsolute(papel) ? papel : path.join(PAPEIS, papel)) : null,
  });
}

export const NOMES_DOS_TIERS = [TIERS[1], TIERS[2], TIERS[3], TIERS[4]];

export function mibank(cor: number): Promise<Buffer> {
  return desenharPay(cor, HORA, {
    nome: NOME, conta: "M¥ 48.320", carteira: "M¥ 3.280", investido: "M¥ 20.000", chave: "akemi",
    movimentos: [
      { descricao: "Salário ・ Cafeteria Sakura", valor: "M¥ 1.540", entrou: true },
      { descricao: "Bubble Tea Momo", valor: "M¥ 320", entrou: false },
      { descricao: "Pix de Hana Sato", valor: "M¥ 2.000", entrou: true },
      { descricao: "Passe de trem", valor: "M¥ 345", entrou: false },
      { descricao: "Rendimento", valor: "M¥ 20", entrou: true },
      { descricao: "Contas da casa", valor: "M¥ 250", entrou: false },
    ],
  });
}

export function gram(cor: number): Promise<Buffer> {
  const fotos = ["sakura.webp", "cafe.webp", "praia.webp", "gatinho.webp", "torii.webp", "estrelas.webp", "shinjuku.webp", "neve.webp", "verao.webp", "yokohama.webp", "sakura.webp", "cafe.webp"];
  return desenharGram(cor, HORA, { nome: NOME, foto: FOTO_MASCOTE, emoji: "😈", posts: 12, curtidas: 348, seguidores: 57, seguindo: 41 },
    fotos.map((f, i) => ({ arquivo: path.join(PAPEIS, f), curtidas: [42, 31, 18, 77, 25, 12, 39, 20, 15, 28, 9, 14][i]!, numero: i + 1 })),
    { inicio: 0, total: 12 });
}

export function mapa(cor: number): Promise<Buffer> {
  return desenharMapa(cor, HORA, CIDADES.map((c) => ({ chave: c.chave, nome: c.nome })), null, "Em Tokyo", "tokyo");
}

export function mapaDeTokyo(cor: number): Promise<Buffer> {
  const r = cidadePorChave("tokyo");
  const lugares = r.lugares.map((l) => {
    const e = EMPRESAS.find((x) => x.canal === `${r.chave}_${l.slug}`);
    return { slug: l.slug, emoji: l.emoji, nome: l.titulo, marca: e ? (lojaDa(e.id) ? "loja" as const : "empresa" as const) : undefined };
  });
  return desenharMapaDaCidade(cor, { chave: r.chave, nome: r.nome, jp: r.jp, lugares, aqui: true, hora: HORA });
}

const CONVERSA: MensagemNaTela[] = [
  { minha: false, sistema: false, texto: "Akemi!! Você viu o festival de Tokyo? 🌸", quando: "19:30" },
  { minha: true, sistema: false, texto: "Vi sim! Saio do turno às 20h", quando: "19:31", vista: true },
  { minha: false, sistema: false, texto: "Então bora? Te espero na estação ✨", quando: "19:33" },
  { minha: true, sistema: false, texto: "Fechado! Levo bubble tea pra gente 🧋", quando: "19:34", vista: true },
  { minha: false, sistema: false, texto: "Você é a melhor 💕", quando: "19:35" },
  { minha: true, sistema: false, texto: "Eu sei 😌", quando: "19:35", vista: true, rotulo: "Visualizada" },
];
/** A conversa do Chat com as `n` primeiras mensagens (para as bolhas irem aparecendo). */
export async function chat(cor: number, n: number): Promise<Buffer> {
  const msgs = CONVERSA.slice(0, Math.max(1, n));
  const r = await desenharConversa(cor, { nome: "Hana Sato", numero: "090-2611-0042", retrato: null, emoji: "🧝", hora: HORA, msgs }, { ate: msgs.length - 1 });
  return r.png;
}
export const MENSAGENS_DO_CHAT = CONVERSA.length;

// ---------------- Postar no Gram ----------------

const POST = {
  foto: path.join(PAPEIS, "sakura.webp"),
  legenda: "Hanami com a Hana no parque. Primavera em Tokyo é outro nível!",
  comentarios: [{ nome: "Hana Sato", texto: "que foto linda!!" }, { nome: "Ren Aoki", texto: "saudade de Tokyo..." }, { nome: "Yui Mori", texto: "me chama na próxima!" }],
};
/** A postagem aberta no app (celular em pé). */
export function postNoApp(cor: number): Promise<Buffer> {
  return desenharPost(cor, HORA, {
    autor: NOME, retrato: FOTO_MASCOTE, emoji: "😈", onde: "Tokyo ・ agora", foto: POST.foto, legenda: POST.legenda,
    curtidas: 42, curtiu: true, comentarios: POST.comentarios.slice(0, 2), totalDeComentarios: 3, posicao: "1 de 12",
  });
}
/** O post como aparece no canal 📸・midaragram, com `curtidas` e os `n` primeiros comentários. */
export function postNoCanal(cor: number, curtidas: number, n: number): Promise<Buffer> {
  return desenharPostDoGram(cor, {
    autor: NOME, retrato: FOTO_MASCOTE, emoji: "😈", onde: "Tokyo", foto: POST.foto, legenda: POST.legenda, curtidas,
    comentarios: POST.comentarios.slice(Math.max(0, n - 2), n), totalDeComentarios: n, quando: "26 de novembro",
  });
}

// ---------------- Os outros apps ----------------

export function news(cor: number): Promise<Buffer> {
  return desenharNews(cor, HORA, {
    titulo: "Festival de inverno ilumina Shinjuku", foto: path.join(PAPEIS, "shinjuku.webp"), assinatura: "por Akemi Kurogane ・ Midara Shimbun", quando: "hoje, 18:20",
    texto: "As ruas de Shinjuku ganharam luzes, barracas de comida e música ao vivo. O festival vai até domingo, e a estação está lotada desde cedo.",
  }, ["Cafeteria Sakura lança bubble tea de morango", "Formatura na Universidade Seiran", "Moto Kaze em promoção"], "1 de 4", { inicio: 0, total: 4 });
}

export function match(cor: number): Promise<Buffer> {
  return desenharMatch(cor, HORA, {
    nome: "Ren Aoki", idade: 27, raca: "Elfo", cidade: "Yokohama", foto: null, emoji: "🧝",
    bio: "Fotógrafo nas horas vagas, viciado em takoyaki. Procuro alguém para ver a roda-gigante da baía à noite.",
  }, "Curta ou passe");
}

export function anuncio(cor: number): Promise<Buffer> {
  return desenharAnuncio(cor, HORA, {
    titulo: "Pelúcia de urso", emoji: itemPorId("pelucia")!.emoji, preco: "M¥ 900", efeito: itemPorId("pelucia")!.efeito,
    texto: "Ganhei duas no festival, vendo uma! Super fofa e cheirosa.", vendedor: "Hana Sato", retrato: null, emojiDoVendedor: "🧝",
    quando: "há 2 h", estado: "À venda",
  });
}

export function casaAVenda(cor: number): Promise<Buffer> {
  return desenharImovel(cor, HORA, {
    nome: "Casa", emoji: "🏡", cidade: "Yokohama", preco: "M¥ 84.000", bau: 30, moradores: 3, venda: "50%",
    resumo: "Um canal inteiro para a sua casa, com espaço para a família. Vem com quarto, banheiro, cozinha, sala e armazém, mais 3 espaços para construir.",
    iptu: "contas de M¥ 400/semana", saldo: "M¥ 112.400", podePagar: true,
  });
}

// ---------------- Papel de parede ----------------

/** Os papéis que o trailer passa na tela inicial (o último é uma foto da própria pessoa no Gram). */
export const PAPEIS_DO_TRAILER: { arquivo: string; nome: string; emoji: string }[] = [
  { arquivo: "sakura.webp", nome: "Sakura no parque", emoji: "🌸" },
  { arquivo: "shinjuku.webp", nome: "Neon de Shinjuku", emoji: "🌃" },
  { arquivo: "praia.webp", nome: "Praia ao pôr do sol", emoji: "🏖️" },
  { arquivo: "neve.webp", nome: "Cidade na neve", emoji: "❄️" },
  { arquivo: "torii.webp", nome: "Torii no outono", emoji: "⛩️" },
  { arquivo: "estrelas.webp", nome: "Céu estrelado", emoji: "🌌" },
  ...(FOTO_MASCOTE ? [{ arquivo: FOTO_MASCOTE, nome: "Sua foto do Gram", emoji: "📸" }] : []),
];

export function gradeDePapeis(cor: number): Promise<Buffer> {
  const catalogo = ["sakura", "shinjuku", "praia", "neve", "torii", "yokohama", "estrelas", "cafe"];
  const nomes = ["Sakura no parque", "Neon de Shinjuku", "Praia ao pôr do sol", "Cidade na neve", "Torii no outono", "Roda-gigante na baía", "Céu estrelado", "Café num dia de chuva"];
  return desenharPapeis(cor, HORA, [
    { arquivo: null, emoji: "🎨", nome: "Cor pessoal", atual: false, numero: 1 },
    ...catalogo.map((c, i) => ({ arquivo: path.join(PAPEIS, `${c}.webp`), emoji: "🖼️", nome: nomes[i]!, atual: c === "sakura", numero: i + 2 })),
  ], { inicio: 0, total: 12 });
}

// ---------------- Mochila ----------------

const NIVEIS_DA_MOCHILA: { fundo: FundoDaBolsa; extra: number; itens: [string, number][] }[] = [
  { fundo: "bolsos", extra: 0, itens: [["celular_basico", 1], ["onigiri", 2], ["agua", 2], ["curativo", 1], ["passe_de_trem", 1], ["carta", 1]] },
  { fundo: "bolsa", extra: 4, itens: [["bolsa", 1], ["celular_popular", 1], ["onigiri", 3], ["dango", 2], ["agua", 2], ["bubble_tea", 1], ["curativo", 2], ["desodorante", 1], ["passe_de_trem", 2], ["rosa", 1], ["chocolate", 2]] },
  { fundo: "mochila_escolar", extra: 8, itens: [["mochila_escolar", 1], ["celular_intermediario", 1], ["bento", 2], ["onigiri", 3], ["takoyaki", 2], ["cha_verde", 2], ["bubble_tea", 2], ["energetico", 1], ["remedio", 1], ["curativo", 2], ["kit_de_higiene", 1], ["passe_de_trem", 2], ["flores", 1], ["pelucia", 1], ["chocolate", 2]] },
  { fundo: "mala_de_viagem", extra: 12, itens: [["mala_de_viagem", 1], ["celular_top", 1], ["combinado_de_sushi", 2], ["bolo_de_morango", 1], ["bento", 2], ["onigiri", 3], ["sake", 1], ["bubble_tea", 2], ["cha_verde", 2], ["kit_primeiros_socorros", 1], ["remedio", 1], ["kit_de_higiene", 1], ["passe_de_trem", 3], ["caixa_de_bombons", 1], ["flores", 1], ["pelucia", 1], ["alianca", 1], ["caixa_misteriosa", 1], ["carta", 2], ["energetico", 1]] },
];
export const QUANTAS_MOCHILAS = NIVEIS_DA_MOCHILA.length;

/** A mochila do nível `n` (0-3) mostrando só os `quantos` primeiros itens (para irem entrando na grade). */
export function mochila(n: number, cor: number, quantos = Infinity): { png: Promise<Buffer>; total: number; espaco: number; usado: number } {
  const nivel = NIVEIS_DA_MOCHILA[n]!;
  const itens: ItemNaGrade[] = nivel.itens.map(([id, qtd]) => {
    const i = itemPorId(id)!;
    return { emoji: i.emoji, nome: i.nome, qtd, raridade: i.raridade };
  });
  const usado = nivel.itens.filter(([id]) => !["bolsa", "mochila_escolar", "mala_de_viagem"].includes(id)).reduce((s, [, q]) => s + q, 0);
  const espaco = 18 + nivel.extra;
  const mostrados = itens.slice(0, Math.min(itens.length, quantos));
  const png = desenharInventario(cor, {
    titulo: `${NOME_DO_FUNDO[nivel.fundo]} de ${NOME}`, fundo: nivel.fundo, dinheiro: "M¥ 3.280",
    espaco: { usado, total: espaco },
    abas: [
      { emoji: "🎒", nome: "Todos", qtd: usado, selecionada: true },
      ...CATEGORIAS_DE_ITEM.map((c) => ({ emoji: c.emoji, nome: c.nome, qtd: nivel.itens.filter(([id]) => itemPorId(id)!.categoria === c.chave).reduce((s, [, q]) => s + q, 0), selecionada: false })),
    ],
    itens: mostrados, pagina: 0, paginas: 1,
    dica: "Tudo o que você carrega, de todos os bolsos", vazio: "A mochila está vazia",
  });
  return { png, total: itens.length, espaco, usado };
}

// ---------------- Patrimônio ----------------

const comodos = (...c: TipoDeComodo[]) => c.map((x) => COMODOS[x].emoji);
const imovel = (emoji: string, titulo: string, linha: string, cs: string[], valor: string): ImovelNaVitrine =>
  ({ emoji, titulo, linha, comodos: cs, rodape: valor, selo: { texto: "Dono", tipo: "dono" } });
const veiculo = (id: string, valor: string, detalhe: string): VeiculoNaVitrine => ({ emoji: itemPorId(id)!.emoji, nome: itemPorId(id)!.nome, valor, detalhe, parado: false });

const APTO = imovel("🏢", "Apartamento", "Tokyo", comodos("quarto", "banheiro", "cozinha", "sala", "armazem"), "vale M¥ 21.000");
const CASA = imovel("🏡", "Casa", "Yokohama", comodos("quarto", "quarto", "banheiro", "cozinha", "sala", "armazem", "garagem", "horta"), "vale M¥ 112.000");
const MANSAO = imovel("🏰", "Mansão", "Kyoto", comodos("quarto", "quarto", "quarto", "banheiro", "cozinha", "sala", "armazem", "escritorio", "garagem", "spa", "academia", "adega", "heliponto"), "vale M¥ 1.480.000");

const NIVEIS_DO_PATRIMONIO: { fundo: FundoDoPatrimonio; nome: string; total: string; dinheiro: [string, string, string]; imoveis: ImovelNaVitrine[]; veiculos: VeiculoNaVitrine[]; nivel: number; titulo: [string, string]; xp: number }[] = [
  { fundo: "rua", nome: "Começando", total: "M¥ 3.400", dinheiro: ["M¥ 1.000", "M¥ 2.400", "M¥ 0"], imoveis: [], veiculos: [], nivel: 3, titulo: ["🌱", "Recém-chegado(a)"], xp: 120 },
  { fundo: "apartamento", nome: "Apartamento", total: "M¥ 48.600", dinheiro: ["M¥ 3.280", "M¥ 18.320", "M¥ 5.000"], imoveis: [APTO], veiculos: [veiculo("bicicleta", "M¥ 1.000", "só perto ・ grátis")], nivel: 12, titulo: ["🌸", "Rosto Conhecido"], xp: 640 },
  { fundo: "casa", nome: "Casa", total: "M¥ 312.000", dinheiro: ["M¥ 6.900", "M¥ 82.100", "M¥ 40.000"], imoveis: [CASA, APTO], veiculos: [veiculo("scooter", "M¥ 4.200", "1 passageiro"), veiculo("carro", "M¥ 49.000", "4 lugares")], nivel: 24, titulo: ["🦋", "Veterano(a)"], xp: 1500 },
  { fundo: "mansao", nome: "Mansão", total: "M¥ 4.870.000", dinheiro: ["M¥ 24.000", "M¥ 640.000", "M¥ 150.000"], imoveis: [MANSAO, CASA, APTO], veiculos: [veiculo("esportivo_luxo", "M¥ 175.000", "2 lugares ・ o mais rápido"), veiculo("helicoptero", "M¥ 560.000", "chega na hora"), veiculo("jato", "M¥ 1.400.000", "8 lugares")], nivel: 41, titulo: ["💎", "Lenda da Cidade"], xp: 3200 },
];
export const QUANTOS_PATRIMONIOS = NIVEIS_DO_PATRIMONIO.length;

export function patrimonio(n: number, cor: number): Promise<Buffer> {
  const p = NIVEIS_DO_PATRIMONIO[n]!;
  const v: Vitrine = {
    titulo: `Patrimônio de ${NOME}`, fundo: p.fundo, total: p.total,
    dinheiro: [{ emoji: "👛", rotulo: "Carteira", valor: p.dinheiro[0] }, { emoji: "🏦", rotulo: "Conta", valor: p.dinheiro[1] }, { emoji: "📈", rotulo: "Investido", valor: p.dinheiro[2] }],
    imoveis: p.imoveis, veiculos: p.veiculos,
    experiencia: {
      nivel: p.nivel, titulo: p.titulo[1], emojiDoTitulo: p.titulo[0], xp: `${(p.nivel * p.nivel * 50).toLocaleString("pt-BR")} XP acumulado`,
      noNivel: p.xp, precisa: (p.nivel + 1) * 100, maximo: false, xpProfissional: (p.nivel * 30).toLocaleString("pt-BR"),
      empregos: [{ emoji: "☕", texto: `Barista em Cafeteria Sakura ・ ${p.nivel * 3} turno(s)` }],
      estudos: p.nivel >= 20 ? "Técnico Geral 3 ・ cursando Faculdade de Exatas" : p.nivel >= 10 ? "cursando Técnico Geral 2" : "Nenhum diploma ainda",
    },
  };
  return desenharVitrine(cor, v);
}
