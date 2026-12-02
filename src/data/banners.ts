// Banners de capa (skill banner-discord). Cada um é ESTÁTICO: desenhado uma vez
// por `npm run banners` em assets/banners/<id>.webp e anexado pela mensagem com
// `cartao(cor, filhos, { banner: "id" })`.
//
// Quem ganha banner: PORTAS (boas-vindas, regras, guia, cada cidade, cada
// sistema) e, quando os sistemas existirem, MOMENTOS (ficha aprovada, nível,
// aniversário). Texto específico (nome de pessoa) fica no container, nunca aqui.
//
// O `emoji` vira a arte do medalhão: Twemoji por enquanto; quando o emoji
// ganhar arte própria (skill pedir-emoji, src/data/emojis.ts), basta rodar
// `npm run banners` de novo.

import { CORES } from "./cargos.ts";
import { CIDADES, ESCOLAS } from "./cidades.ts";
import { MARCA } from "./marca.ts";
import type { DadosBanner } from "../ui/banner.ts";
import type { CorNome } from "../ui/container.ts";

/** Banner de uma porta: a cor é a do contexto (a mesma do container embaixo). */
export type DefinicaoDeBanner = Omit<DadosBanner, "cor"> & { cor: CorNome };

/** Dados de cada banner; o estilo de cada grupo entra em `estiloDe`, no fim do arquivo. */
const BASE: Record<string, DefinicaoDeBanner> = {
  // ---- Informações ----
  boas_vindas: { rotulo: "Bem-vindo(a) a", titulo: MARCA.nome, jp: "ようこそ", resumo: "Uma cidade japonesa viva, feita de pequenos momentos.", cor: "info", emoji: "🌸" },
  regras: { rotulo: "Antes de tudo", titulo: "Regras", jp: "ルール", resumo: "Combinados para uma convivência fofa e segura.", cor: "info", emoji: "📜" },
  guia: { rotulo: "Primeiros passos", titulo: "Guia do Servidor", jp: "案内", resumo: "Cidades, lugares e como começar a sua história.", cor: "info", emoji: "🗺️" },
  // Capa das páginas do /guia, uma por grupo (src/guias/guia.ts, GRUPOS; a cor é a mesma do grupo).
  guia_comeco: { rotulo: "Guia de Midara", titulo: "Começo", jp: "はじめに", resumo: "Ficha, raças, primeiros passos e comandos.", cor: "info", emoji: "🌸" },
  guia_personagem: { rotulo: "Guia de Midara", titulo: "Personagem", jp: "キャラクター", resumo: "XP e níveis, o corpo e a mochila.", cor: "personagens", emoji: "🧸" },
  guia_economia: { rotulo: "Guia de Midara", titulo: "Economia", jp: "経済", resumo: "MiBank, empregos, lojas e estudos.", cor: "economia", emoji: "💴" },
  guia_mundo: { rotulo: "Guia de Midara", titulo: "Mundo", jp: "世界", resumo: "Cidades, viagem, moradia, cozinha e celular.", cor: "yokohama", emoji: "🗺️" },
  guia_social: { rotulo: "Guia de Midara", titulo: "Social", jp: "つながり", resumo: "Chat, Gram, Match, jornal e aniversários.", cor: "comunidade", emoji: "💬" },
  anuncios: { rotulo: "Novidades", titulo: "Anúncios", jp: "お知らせ", resumo: "Tudo o que acontece na cidade passa por aqui.", cor: "info", emoji: "📢" },
  // Update log (pedido do dono, 25/11/2026): o que chegou na cidade em cada atualização.
  atualizacao: { rotulo: "Update log", titulo: "Atualização", jp: "アップデート", resumo: "Tudo o que chegou na cidade nesta leva.", cor: "info", emoji: "🆕" },

  // ---- Central (sistemas) ----
  suporte: { rotulo: "Central", titulo: "Suporte", jp: "サポート", resumo: "Tickets privados com a equipe, para qualquer coisa.", cor: "central", emoji: "🎫" },
  cargos: { rotulo: "Central", titulo: "Cargos", jp: "ロール", resumo: "Pronomes, gostos, vida no RP e notificações.", cor: "central", emoji: "🎀" },
  cores: { rotulo: "Central", titulo: "Cores do Nome", jp: "カラー", resumo: `${CORES.length} tons para o seu nome brilhar.`, cor: "central", emoji: "🎨" },
  niveis: { rotulo: "Central", titulo: "Níveis", jp: "レベル", resumo: "Cada cena vivida faz a sua história crescer.", cor: "central", emoji: "🌟" },
  sugestoes: { rotulo: "Central", titulo: "Sugestões", jp: "アイデア", resumo: "Sua ideia pode mudar a cidade.", cor: "central", emoji: "💡" },
  aniversarios: { rotulo: "Central", titulo: "Aniversários", jp: "誕生日", resumo: "Ninguém faz aniversário sozinho por aqui.", cor: "central", emoji: "🎂" },

  // ---- Personagens e eventos ----
  fichas: { rotulo: "Personagens", titulo: "Criação de Fichas", jp: "キャラ", resumo: "Dê vida a quem vai morar na cidade.", cor: "personagens", emoji: "📝" },
  aparencias: { rotulo: "Personagens", titulo: "Aparências em Uso", jp: "外見", resumo: "Cada personagem de outra obra tem um dono só.", cor: "personagens", emoji: "🎭" },
  // Economia: o MiJobs (/celular → 💼), 25/11/2026.
  trabalho: { rotulo: "MiJobs", titulo: "Trabalho", jp: "仕事", resumo: "Vagas, crachá e o ponto do dia.", cor: "economia", emoji: "💼" },
  // Economia: o painel do banco (/celular → 💳 MiBank), 25/11/2026. Estilo cartão (é um cartão de banco).
  banco: { rotulo: "Banco central", titulo: "MiBank", jp: "銀行", resumo: "Sua conta, sua chave e o extrato.", cor: "banco", emoji: "🏦" },
  // Progressão: a tela de distribuir pontos de atributo (/perfil → Distribuir pontos), 25/11/2026.
  pontos: { rotulo: "Progressão", titulo: "Pontos de Atributo", jp: "能力", resumo: "A cada 3 níveis, um passo além.", cor: "economia", emoji: "✨" },
  // Economia, etapa 3: as lojas (balcão no canal e o app MiMarket pelo /celular → 🛒), 25/11/2026.
  lojas: { rotulo: "MiMarket", titulo: "Lojas", jp: "お店", resumo: "Compre no balcão ou receba em casa.", cor: "economia", emoji: "🛒" },
  // Veículos (pedido do dono, 25/11/2026): um banner por categoria, nas telas de viagem e nas concessionárias.
  motos: { rotulo: "Moto Kaze", titulo: "Motos", jp: "バイク", resumo: "Vento no rosto, de scooter a esportiva.", cor: "veiculos", emoji: "🏍️" },
  carros: { rotulo: "Minato Motors", titulo: "Carros", jp: "車", resumo: "Do compacto ao esportivo de luxo.", cor: "veiculos", emoji: "🚗" },
  luxo: { rotulo: "Hangar Haneda", titulo: "Luxo", jp: "ラグジュアリー", resumo: "Helicóptero e jato: chega na hora.", cor: "veiculos", emoji: "🚁" },
  // Mochila: presentes (/dar) e a mesa de troca (/trocar), 25/11/2026.
  dar: { rotulo: "Mochila", titulo: "Presente", jp: "贈り物", resumo: "Um carinho da sua mochila para alguém.", cor: "comunidade", emoji: "🎊" },
  trocar: { rotulo: "Mochila", titulo: "Mesa de Troca", jp: "交換", resumo: "Montem juntos, confiram e troquem.", cor: "comunidade", emoji: "🤝" },

  // ---- Ficha: um banner por capítulo (como o livro da ficha do Umamusume) e os momentos ----
  // A ordem e o "Capítulo N de 11" seguem ETAPAS (src/sistemas/ficha/regras.ts).
  ficha_raca: { rotulo: "Capítulo 1 de 11", titulo: "Raça", jp: "種族", resumo: "Sorteada uma vez só. Quem será você?", cor: "personagens", emoji: "🧬" },
  ficha_atributos: { rotulo: "Capítulo 2 de 11", titulo: "Potencial", jp: "潜在能力", resumo: "Até onde cada atributo pode chegar.", cor: "personagens", emoji: "📊" },
  ficha_destino: { rotulo: "Capítulo 3 de 11", titulo: "Destino", jp: "運命", resumo: "Um poder grande, com raridade. Qual é o seu?", cor: "personagens", emoji: "🌠" },
  ficha_dotes: { rotulo: "Capítulo 4 de 11", titulo: "Dotes", jp: "才能", resumo: "Dois talentos pequenos, pelo seu potencial.", cor: "personagens", emoji: "🧩" },
  ficha_nome: { rotulo: "Capítulo 5 de 11", titulo: "Nome", jp: "名前", resumo: "Como o seu personagem se chama?", cor: "personagens", emoji: "🌸" },
  ficha_genero: { rotulo: "Capítulo 6 de 11", titulo: "Sexo e gênero", jp: "性別", resumo: "O corpo e como se reconhece.", cor: "personagens", emoji: "🚻" },
  ficha_idade: { rotulo: "Capítulo 7 de 11", titulo: "Idade", jp: "年齢", resumo: "Cada raça tem a sua faixa.", cor: "personagens", emoji: "🎂" },
  ficha_origem: { rotulo: "Capítulo 9 de 11", titulo: "Origem", jp: "出身", resumo: "Essa aparência é sua ou de outra obra?", cor: "personagens", emoji: "🎭" },
  ficha_aparencia: { rotulo: "Capítulo 8 de 11", titulo: "Aparência", jp: "外見", resumo: "A arte do seu personagem.", cor: "personagens", emoji: "🖼️" },
  ficha_textos: { rotulo: "Capítulo 10 de 11", titulo: "História", jp: "物語", resumo: "O jeito dele e o caminho até a cidade.", cor: "personagens", emoji: "💭" },
  ficha_cidade: { rotulo: "Capítulo 11 de 11", titulo: "Cidade", jp: "街", resumo: "Onde a sua história começa.", cor: "personagens", emoji: "🏙️" },
  ficha_resumo: { rotulo: "Fim da ficha", titulo: "Epílogo", jp: "まとめ", resumo: "Confira tudo e envie para a equipe.", cor: "personagens", emoji: "📜" },
  ficha_edicao: { rotulo: "Personagens", titulo: "Editar Ficha", jp: "編集", resumo: "A ficha atual vale até a equipe aprovar.", cor: "personagens", emoji: "✏️" },
  ficha_enviada: { rotulo: "Quase lá", titulo: "Em Análise", jp: "審査中", resumo: "A equipe responde aqui no seu tópico.", cor: "personagens", emoji: "📨" },
  ficha_aprovada: { rotulo: "Bem-vindo(a)", titulo: "Ficha Aprovada", jp: "合格", resumo: "Um novo morador chegou na cidade!", cor: "sucesso", emoji: "🎉" },
  // Revelação da raça (momento): o banner da raça que saiu no sorteio.
  raca_humano: { rotulo: "Sua raça é", titulo: "Humano", jp: "人間", resumo: "Equilibrado em tudo, e aprende mais rápido.", cor: "personagens", emoji: "🧑" },
  raca_elfo: { rotulo: "Sua raça é", titulo: "Elfo", jp: "エルフ", resumo: "Ágil e inteligente, mas frágil.", cor: "personagens", emoji: "🧝" },
  raca_feerico: { rotulo: "Sua raça é", titulo: "Feérico", jp: "妖精", resumo: "Carismático e veloz, muito frágil.", cor: "personagens", emoji: "🧚" },
  raca_anjo: { rotulo: "Sua raça é", titulo: "Anjo", jp: "天使", resumo: "Mente e presença acima de todos.", cor: "personagens", emoji: "😇" },
  raca_demi_humano: { rotulo: "Sua raça é", titulo: "Demi-humano", jp: "獣人", resumo: "Sentidos aguçados e corpo ágil.", cor: "personagens", emoji: "🐾" },
  raca_slime: { rotulo: "Sua raça é", titulo: "Slime", jp: "スライム", resumo: "Corpo elástico que aguenta tudo.", cor: "personagens", emoji: "🪼" },
  raca_demonio: { rotulo: "Sua raça é", titulo: "Demônio", jp: "悪魔", resumo: "Força bruta, mente inquieta.", cor: "personagens", emoji: "😈", tema: "noite" },

  // ---- Staff ----
  staff: { rotulo: "Bastidores", titulo: "Sala da Equipe", jp: "スタッフ", resumo: "Quem cuida da cidade se encontra aqui.", cor: "staff", emoji: "🛡️", tema: "noite" },

  // ---- Cidades e escolas (porta de cada uma, no primeiro lugar da categoria) ----
  ...Object.fromEntries(
    [...CIDADES, ...ESCOLAS].map((c) => [
      c.chave,
      { rotulo: "rotulo" in c ? c.rotulo : (c.chave === "hanazono" ? "Cidade natal" : "Cidade"), titulo: c.nome, jp: c.jp, resumo: c.lema, cor: c.chave, emoji: c.emoji, tema: c.tema },
    ]),
  ),
};

// ---- Estilo de cada grupo (decisão do dono, 25/11/2026; src/ui/banner-estilos.ts) ----
// Sem estilo aqui = bordado: boas-vindas, escolas e raças ficam assim até ganharem
// o cenário ilustrado (pintura do Codex).

/** Linha de trem das cidades (placa de estação): a ordem dá as vizinhas de cada uma. */
const LINHA = ["sapporo", "tokyo", "yokohama", "hanazono", "kyoto", "osaka"];
const KANA: Record<string, string> = {
  sapporo: "さっぽろ", tokyo: "とうきょう", yokohama: "よこはま", hanazono: "はなぞの", kyoto: "きょうと", osaka: "おおさか",
};

function estiloDe(id: string, b: DefinicaoDeBanner): Partial<DefinicaoDeBanner> {
  const i = LINHA.indexOf(id);
  if (i >= 0) {
    const viz = (j: number): [string, string] | null => {
      const v = BASE[LINHA[j] ?? ""];
      return v ? [v.titulo, v.jp ?? ""] : null;
    };
    return { estilo: "placa", kana: KANA[id], vizinhos: [viz(i - 1), viz(i + 1)] };
  }
  const cap = /^Capítulo (\d+) de (\d+)$/.exec(b.rotulo);
  if (cap) return { estilo: "livro", pagina: [Number(cap[1]), Number(cap[2])] };
  if (["fichas", "ficha_resumo", "ficha_edicao", "ficha_enviada"].includes(id)) return { estilo: "livro" };
  // Revelação da raça: é o capítulo 1 da ficha, então também é página do livro (pedido do dono, 25/11/2026).
  if (id.startsWith("raca_")) return { estilo: "livro", pagina: [1, 11] };
  if (id === "cores") return { estilo: "scrapbook", amostras: CORES.filter((_, k) => k % 3 === 0).map((c) => `#${c.hex.toString(16).padStart(6, "0")}`) };
  if (["cargos", "niveis", "sugestoes", "aniversarios", "ficha_aprovada", "dar", "trocar", "pontos", "trabalho", "lojas", "motos", "carros", "luxo", "atualizacao"].includes(id)) return { estilo: "scrapbook" };
  if (id === "suporte" || id === "banco") return { estilo: "cartao" };
  if (b.cor === "eventos") return { estilo: "cartaz" };
  if (["regras", "guia", "anuncios", "staff"].includes(id) || id.startsWith("guia_")) return { estilo: "minimalista", tema: undefined };
  return {};
}

/** Banner de cada porta, por id (o nome do arquivo em assets/banners/). */
export const BANNERS: Record<string, DefinicaoDeBanner> = Object.fromEntries(
  Object.entries(BASE).map(([id, b]) => [id, { ...b, ...estiloDe(id, b) }]),
);
