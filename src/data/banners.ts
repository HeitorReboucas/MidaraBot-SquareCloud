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

/** Banner de cada porta, por id (o nome do arquivo em assets/banners/). */
export const BANNERS: Record<string, DefinicaoDeBanner> = {
  // ---- Informações ----
  boas_vindas: { rotulo: "Bem-vindo(a) a", titulo: MARCA.nome, jp: "ようこそ", resumo: "Uma cidade japonesa viva, feita de pequenos momentos.", cor: "info", emoji: "🌸" },
  regras: { rotulo: "Antes de tudo", titulo: "Regras", jp: "ルール", resumo: "Combinados para uma convivência fofa e segura.", cor: "info", emoji: "📜" },
  guia: { rotulo: "Primeiros passos", titulo: "Guia do Servidor", jp: "案内", resumo: "Cidades, lugares e como começar a sua história.", cor: "info", emoji: "🗺️" },
  anuncios: { rotulo: "Novidades", titulo: "Anúncios", jp: "お知らせ", resumo: "Tudo o que acontece na cidade passa por aqui.", cor: "info", emoji: "📢" },

  // ---- Central (sistemas) ----
  suporte: { rotulo: "Central", titulo: "Suporte", jp: "サポート", resumo: "Tickets privados com a equipe, para qualquer coisa.", cor: "central", emoji: "🎫" },
  cargos: { rotulo: "Central", titulo: "Cargos", jp: "ロール", resumo: "Pronomes, gostos, vida no RP e notificações.", cor: "central", emoji: "🎀" },
  cores: { rotulo: "Central", titulo: "Cores do Nome", jp: "カラー", resumo: `${CORES.length} tons para o seu nome brilhar.`, cor: "central", emoji: "🎨" },
  niveis: { rotulo: "Central", titulo: "Níveis", jp: "レベル", resumo: "Cada cena vivida faz a sua história crescer.", cor: "central", emoji: "🌟" },
  sugestoes: { rotulo: "Central", titulo: "Sugestões", jp: "アイデア", resumo: "Sua ideia pode mudar a cidade.", cor: "central", emoji: "💡" },
  aniversarios: { rotulo: "Central", titulo: "Aniversários", jp: "誕生日", resumo: "Ninguém faz aniversário sozinho por aqui.", cor: "central", emoji: "🎂" },

  // ---- Personagens e eventos ----
  fichas: { rotulo: "Personagens", titulo: "Criação de Fichas", jp: "キャラ", resumo: "Dê vida a quem vai morar na cidade.", cor: "personagens", emoji: "📝" },
  calendario: { rotulo: "Eventos", titulo: "Calendário", jp: "カレンダー", resumo: "Festivais e datas especiais do ano japonês.", cor: "eventos", emoji: "📅" },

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
