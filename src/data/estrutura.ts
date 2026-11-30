// Estrutura completa do servidor: categorias (cidades e categorias sociais) e
// canais, na ordem em que aparecem. `scripts/montar-servidor.ts` cria/atualiza
// tudo a partir daqui (idempotente).
//
// Perfis de permissão (o que @everyone pode em cada canal):
//   leitura  - lê e reage; só a equipe escreve (informações, eventos, painéis)
//   aberto   - lê e escreve (comunidade)
//   rp       - lê; só quem tem 📜 Ficha Aprovada (e a equipe) escreve (cidades)
//   oculto   - não vê; só a equipe (staff)
//   voz      - entra e fala
//
// Servidor +18 (pedido do dono, 27/11/2026; foi 16+ de 25 a 27/11). NSFW só em canal específico restrito por idade (regras).

import { CORES } from "./cargos.ts";
import { CIDADES, ESCOLAS, type Lugar, type Regiao } from "./cidades.ts";
import { EMPRESAS } from "./empresas.ts";
import { CANAL_DO_DORMITORIO, CIDADE_DOS_APARTAMENTOS } from "./moradias.ts";
import { COMPLEXO_DO_LUGAR, SECAO_DO_LUGAR, type SecaoDoGuia } from "./guia.ts";
import { lojaDa } from "./lojas.ts";

/** Canais de RP que têm loja (o painel do balcão também vai fixado). */
const CANAIS_DE_LOJA = new Set(EMPRESAS.filter((e) => lojaDa(e.id)).map((e) => e.canal));

/** Cidades e escolas: todas viram categoria de RP com o mesmo formato. */
export const REGIOES: Regiao[] = [...CIDADES, ...ESCOLAS];

/** O que @everyone pode no canal (ver o cabeçalho deste arquivo). */
/** "celular": como leitura, mas só quem tem o cargo 📱 Celular (dado pelo bot a quem tem celular) vê. */
/** "moradia": só quem tem ficha vê; ninguém escreve no canal, só nos tópicos (os apartamentos) que o bot abre. */
/** "viagem": só quem está viajando (cargo 🚆 Em viagem, dado pelo bot) vê; fala só nos tópicos privados das viagens. */
export type Perfil = "leitura" | "aberto" | "rp" | "oculto" | "voz" | "ticket" | "forum" | "celular" | "moradia" | "viagem";

/** Tag de fórum. `equipe`: só a equipe pode aplicar. */
export interface TagForum {
  nome: string;
  emoji: string;
  equipe?: boolean;
}

/** Opções que um canal pode ter além do básico. */
export interface ExtrasCanal {
  tipo?: "voz" | "forum";
  /** Sobrepõe o perfil da categoria. */
  perfil?: Perfil;
  /** Modo lento, em segundos. */
  lento?: number;
  /** Reação padrão do fórum. */
  reacao?: string;
  tags?: TagForum[];
  /** Lugar de RP que este canal representa. */
  lugar?: Lugar;
  /** Primeiro lugar da cidade: recebe a capa da cidade. */
  porta?: boolean;
  /** Fixar a mensagem do canal mesmo sem membros escrevendo (o bot posta muita coisa embaixo). */
  fixar?: boolean;
  /** A staff escolhe a categoria à mão: o montar cria aqui, mas depois não move nem reordena. */
  categoriaLivre?: boolean;
  /**
   * Compras com dinheiro real (pedido do dono, 30/11/2026): só Owner e Administrator. No "oculto", só eles veem o canal; no
   * "ticket", o resto da equipe perde "Gerenciar tópicos" ali (é o que deixa ver tópico privado dos outros).
   */
  soAdmin?: boolean;
  /** "Restrito por idade" (+18). O bot só consegue na CRIAÇÃO do canal; depois, nem marcar nem desmarcar (erro 50307). */
  adulto?: boolean;
  /** Canal de RP onde só quem tem este cargo escreve (o dormitório: 🎓 Matriculado(a)). */
  soCargo?: string;
  /** DIVISÓRIA (pedido do dono, 26/11/2026): canal trancado que só separa grupos de canais na lista. */
  divisoria?: boolean;
}

export interface Canal extends ExtrasCanal {
  /** Chave estável (dados/estado.json guarda o id por ela). */
  chave: string;
  emoji: string;
  /** Nome do canal sem o emoji (canais de texto). */
  slug?: string;
  /** Nome completo, com emoji: `🌸・boas-vindas`. */
  nome: string;
  topico?: string;
}

export interface Categoria {
  chave: string;
  nome: string;
  perfil: Perfil;
  canais: Canal[];
  /** Categoria de RP: a cidade ou escola que ela representa. */
  cidade?: Regiao;
  /** Perfil "moradia": só quem está nesta cidade vê (cargo loc_<cidade>); sem ele, quem tem ficha. */
  local?: string;
}

/** Canal com a categoria onde ele fica. */
export interface CanalNaCategoria extends Canal {
  categoria: Categoria;
}

/**
 * Chaves de canal que mudaram de lugar (a escola saiu de Hanazono e a
 * universidade de Tokyo). O montar-servidor renomeia no dados/estado.json, e o
 * canal antigo é MOVIDO para a categoria nova em vez de duplicado.
 */
export const MIGRACOES: Record<string, string> = {
  "hanazono_colégio-hanazono": "colegio_sala-de-aula",
  "hanazono_pátio-escolar": "colegio_pátio-escolar",
  "hanazono_terraço-da-escola": "colegio_terraço-da-escola",
  "hanazono_biblioteca-escolar": "colegio_biblioteca-escolar",
  "hanazono_laboratório-de-ciências": "colegio_laboratório-de-ciências",
  "hanazono_sala-de-artes": "colegio_sala-de-artes",
  "hanazono_sala-de-música": "colegio_sala-de-música",
  "hanazono_quadra-coberta": "colegio_quadra-coberta",
  "hanazono_campo-esportivo": "colegio_campo-esportivo",
  "hanazono_refeitório": "colegio_refeitório",
  "tokyo_universidade-seiran": "universidade_campus-central",
};

const canal = (chave: string, emoji: string, slug: string, topico: string, extra: ExtrasCanal = {}): Canal => ({
  chave, emoji, slug, nome: `${emoji}・${slug}`, topico, ...extra,
});
const voz = (chave: string, emoji: string, nome: string, extra: ExtrasCanal = {}): Canal => ({
  chave, emoji, nome: `${emoji}・${nome}`, tipo: "voz", ...extra,
});
const categoria = (
  chave: string,
  emoji: string,
  nome: string,
  jp: string,
  perfil: Perfil,
  canais: Canal[],
  extra: Pick<Categoria, "cidade" | "local"> = {},
): Categoria => ({
  chave, nome: `${emoji} ╭・${nome} ${jp}・╮`, perfil, canais, ...extra,
});

// ---------------- Divisórias ----------------
// Canal de TEXTO trancado (o Discord sempre põe os de voz abaixo dos de texto, então uma divisória de voz iria para o fim
// da categoria). O Discord deixa nome de canal de texto em minúsculas e troca espaço por hífen: as letras vão em caixa-alta
// pequena (ᴄᴏᴍᴇʀ, que ele não converte) e o espaço é o braille invisível (⠀). Na categoria de voz, a divisória é de voz.
const CAIXINHA: Record<string, string> = {
  a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ꜰ", g: "ɢ", h: "ʜ", i: "ɪ", j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ", q: "ǫ",
  r: "ʀ", s: "ꜱ", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ",
};
export const nomeDaDivisoria = (titulo: string, voz = false) =>
  voz ? `━━ ୨୧ ${titulo.toUpperCase()} ୨୧ ━━` : `୨୧・${[...titulo.toLowerCase()].map((c) => (c === " " ? "⠀" : CAIXINHA[c] ?? c)).join("")}・୨୧`;
const slugDe = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const div = (cat: string, titulo: string, voz = false): Canal =>
  ({ chave: `div_${cat}_${slugDe(titulo)}`, emoji: "", nome: nomeDaDivisoria(titulo, voz), divisoria: true, ...(voz ? { tipo: "voz" as const } : {}) });

/** Os grupos das cidades e das escolas, na ordem da lista (a primeira seção abre a categoria e leva a capa da cidade). */
const ORDEM_DA_CIDADE: [SecaoDoGuia, string][] = [["servicos", "Chegada e serviços"], ["turismo", "Pontos turísticos"], ["comida", "Comer e beber"],
  ["compras", "Compras"], ["lazer", "Lazer"], ["bairro", "Bairros"], ["estudo", "Estudo"]];
const ORDEM_DA_ESCOLA: [SecaoDoGuia, string][] = [["turismo", "Entrada"], ["estudo", "Aulas"], ["comida", "Comer"], ["lazer", "Lazer"],
  ["servicos", "Serviços"], ["bairro", "Moradia"]];
/** Transporte abre a seção de serviços: é por onde se chega. */
const TRANSPORTE = new Set(["🚉", "🚇", "🚌", "🚕", "🚆", "🚄"]);

/** Os lugares de uma cidade/escola em grupos com divisória; os complexos (3+ canais) no fim da seção, com a divisória deles. */
function lugaresEmGrupos(c: Regiao, escola: boolean): Canal[] {
  const k = (l: Lugar) => `${c.chave}_${l.slug}`;
  const ordem = escola ? ORDEM_DA_ESCOLA : ORDEM_DA_CIDADE;
  const porSecao = (s: SecaoDoGuia) => c.lugares.filter((l) => (SECAO_DO_LUGAR[k(l)] ?? "turismo") === s);
  const sobra = c.lugares.filter((l) => !ordem.some(([s]) => s === (SECAO_DO_LUGAR[k(l)] ?? "turismo")));
  const grupos = ordem.map(([s, titulo]) => [titulo, porSecao(s)] as const).filter(([, ls]) => ls.length);
  if (sobra.length) grupos.push(["Outros", sobra]);
  const saida: Canal[] = [];
  let primeiro = true;
  for (const [titulo, ls] of grupos) {
    saida.push(div(c.chave, titulo));
    const soltos = ls.filter((l) => !COMPLEXO_DO_LUGAR[k(l)]).sort((a, b) => Number(TRANSPORTE.has(b.emoji)) - Number(TRANSPORTE.has(a.emoji)));
    const complexos = [...new Set(ls.map((l) => COMPLEXO_DO_LUGAR[k(l)]).filter((x): x is string => !!x))];
    const blocos: (Canal | Lugar)[] = [...soltos, ...complexos.flatMap((nome) => [div(c.chave, nome), ...ls.filter((l) => COMPLEXO_DO_LUGAR[k(l)] === nome)])];
    for (const x of blocos) {
      if ("chave" in x) { saida.push(x); continue; }
      // A descrição do canal fica sempre visível no topo; o cartão completo vai fixado. A capa vai no primeiro lugar.
      saida.push(canal(k(x), x.emoji, x.slug, `${x.emoji} ${x.titulo} (${x.jp}) ・ ${x.topico} ・ 📌 ${CANAIS_DE_LOJA.has(k(x)) ? "ambientação, ideias de cena e o balcão da loja" : "ambientação e ideias de cena"} nos fixados`,
        { lugar: x, porta: primeiro, ...(k(x) === CANAL_DO_DORMITORIO ? { soCargo: "matriculado" } : {}) }));
      primeiro = false;
    }
  }
  return saida;
}

/** Acha a cidade/escola pela chave (erro na hora de montar, se não existir). */
function regiao(chave: Regiao["chave"]): Regiao {
  const c = REGIOES.find((x) => x.chave === chave);
  if (!c) throw new Error(`cidade/escola desconhecida: ${chave}`);
  return c;
}

export const CATEGORIAS: Categoria[] = [
  categoria("info", "🌸", "INFORMAÇÕES", "案内", "leitura", [
    div("info", "Primeiros passos"),
    canal("boas_vindas", "🌸", "boas-vindas", "Bem-vindo(a) à cidade! Comece por aqui ♡"),
    canal("regras", "📜", "regras", "Os combinados da cidade. Leia antes de tudo. Servidor +18."),
    canal("guia", "🗺️", "guia-do-servidor", "Mapa das cidades, primeiros passos e como tudo funciona."),
    div("info", "Novidades"),
    canal("anuncios", "📢", "anúncios", "Avisos importantes da equipe."),
    canal("atualizacoes", "🆕", "atualizações", "Novidades e mudanças no servidor, versão por versão."),
  ]),
  // Recepção (pedido do dono, 27/11/2026): o cartão de quem entra e o de quem sai, cada um no seu canal
  // (src/sistemas/entradas.ts). Só o bot escreve; sem mensagem fixa (os cartões falam por si).
  categoria("recepcao", "🛎️", "RECEPÇÃO", "受付", "leitura", [
    div("recepcao", "Chegadas e partidas"),
    canal("chegadas", "🛬", "chegadas", "Quem acabou de chegar à cidade: um cartão de boas-vindas para cada pessoa que entra ♡"),
    canal("partidas", "🛫", "partidas", "Quem pegou o último trem: um cartão de despedida para cada pessoa que sai."),
  ]),
  categoria("comunidade", "🎀", "COMUNIDADE", "広場", "aberto", [
    div("comunidade", "Conversa"),
    canal("apresentacoes", "💐", "apresentações", "Conte um pouco sobre você (a pessoa, não o personagem). 📌 Modelo nos fixados."),
    canal("chat_geral", "💬", "chat-geral", "Conversa livre entre membros, fora do personagem."),
    canal("conversas", "🫖", "conversas", "Conversas mais calmas e longas, com chá e paciência."),
    canal("off_topic", "🌀", "off-topic", "Qualquer assunto que não cabe nos outros canais."),
    div("comunidade", "Compartilhar"),
    canal("fotos", "📸", "fotos", "Fotos do seu dia: comida, pets, céu, setup."),
    canal("memes", "😹", "memes", "Memes e risadas. Nada ofensivo ou NSFW.", { lento: 5 }),
    canal("recomendacoes", "⭐", "recomendações", "Animes, mangás, doramas, livros e jogos que você recomenda. 📌 Formato nos fixados."),
  ]),
  categoria("central", "🧸", "CENTRAL", "窓口", "leitura", [
    div("central", "Ajuda"),
    // Tickets: o membro não posta no canal, só dentro do tópico privado dele (src/sistemas/tickets.ts).
    // Denúncia é um dos botões do painel do suporte (o dono preferiu assim, 24/11/2026).
    canal("suporte", "🎫", "suporte", "Abra um ticket privado com a equipe: denúncia, ficha, parceria ou dúvida.", { perfil: "ticket" }),
    div("central", "Seu perfil"),
    canal("cargos", "🎀", "cargos", "Pronomes, gostos, vida no RP, notificações e DM: escolha em Canais e Cargos (menu do servidor)."),
    canal("cores", "🎨", "cores", `${CORES.length} cores para o seu nome: escolha em Canais e Cargos (uma por vez).`),
    // 🌟・níveis foi apagado a pedido do dono (27/11/2026): como ganhar XP está no /guia. Não recriar.
    // Só botões (pedido do dono, 25/11/2026): marca o dia pelo painel; o bot comemora aqui.
    canal("aniversarios", "🎂", "aniversários", "Marque seu aniversário pelos botões. No dia, a cidade comemora com você ♡", { perfil: "leitura" }),
    div("central", "Ideias"),
    // Fórum (pedido do dono, 24/11/2026): um post por sugestão, tags de status, post-tutorial fixado e trancado.
    canal("sugestoes", "💡", "sugestões", "Um post por sugestão: título curto, explique o porquê e escolha uma tag. Leia o post fixado antes de postar.", {
      tipo: "forum", perfil: "forum", lento: 300, reacao: "👍",
      tags: [
        { nome: "Nova", emoji: "💡" }, { nome: "Em análise", emoji: "🔍", equipe: true }, { nome: "Aprovada", emoji: "✅", equipe: true },
        { nome: "Em andamento", emoji: "🛠️", equipe: true }, { nome: "Recusada", emoji: "❌", equipe: true },
        { nome: "RP", emoji: "🎭" }, { nome: "Servidor", emoji: "🏙️" }, { nome: "Eventos", emoji: "🎆" }, { nome: "Bot", emoji: "🤖" },
        { nome: "Tutorial", emoji: "📌", equipe: true },
      ],
    }),
    // Onde os membros usam os comandos de barra (/perfil, /ping...): pedido do dono, 25/11/2026.
    // O dono pode mudar de categoria à mão (25/11/2026): categoriaLivre, o montar não traz de volta.
    canal("comandos", "🤖", "comandos", "Use os comandos do bot aqui (digite /). 📌 Lista nos fixados.", { perfil: "aberto", categoriaLivre: true }),
  ]),
  // Loja (pedido do dono, 30/11/2026): a Onyra por Pix na hora (Mercado Pago, src/sistemas/pagamentos.ts; o tópico de cada
  // pagamento abre aqui) e as recompensas de quem impulsiona o servidor (ainda descritas: a proposta está com o dono).
  categoria("loja", "💎", "LOJA", "お店", "leitura", [
    div("loja", "Onyra"),
    canal("loja_premium", "💎", "loja-premium", "Compre Onyra por Pix (cai na hora) e veja o que ela compra. 📌 Painel nos fixados.", { perfil: "ticket", soAdmin: true }),
    div("loja", "Boosters"),
    // Cada boost vira um cartão aqui (src/sistemas/boosts.ts; o canal de sistema do servidor aponta para cá, só com os avisos de boost).
    canal("boosts", "🚀", "boosts", "Cada boost do servidor aparece aqui. Obrigado a quem impulsiona ♡"),
    canal("recompensas_boost", "🎁", "recompensas-booster", "Quem impulsiona o servidor ganha presentes. 📌 Como vai funcionar nos fixados."),
  ]),
  categoria("personagens", "💌", "PERSONAGENS", "人物", "aberto", [
    // Ficha por botões (src/sistemas/ficha/): o membro não posta aqui, só no tópico privado dele.
    div("personagens", "Fichas"),
    canal("fichas", "📝", "criação-de-fichas", "Crie seu personagem pelos botões do painel: abre um tópico privado só seu.", { perfil: "ticket" }),
    // Resultado de toda ficha nova; a aprovada sai completa (é o arquivo também). Pedido do dono, 25/11/2026.
    canal("aprovacao", "✅", "aprovação-de-fichas", "Resultado das fichas: aprovadas (com a ficha completa), ajustes e recusas. 📌 Como funciona nos fixados.", { perfil: "leitura", fixar: true }),
    // Só a equipe vê (perfil oculto), perto das fichas: pedido do dono, 25/11/2026.
    canal("staff_fichas", "📥", "análise-de-fichas", "Só a equipe vê: fichas novas e edições para aprovar, pedir ajustes ou recusar.", { perfil: "oculto" }),
    // 🗂️・arquivo-de-personagens juntou com a aprovação (25/11/2026): o montar não apaga, o dono apaga à mão.
    canal("aparencias", "🎭", "aparências-em-uso", "Personagens de outras obras e quem usa cada um. 📌 Como funciona nos fixados.", { perfil: "leitura", fixar: true }),
    // 💞・relações e 🤝・busca-por-parceiros foram apagados pelo dono em 25/11/2026: não recriar.
    div("personagens", "Cenas"),
    canal("busca_rp", "🔎", "busca-por-rp", "Procurando cena agora? Anuncie aqui. 📌 Modelo nos fixados.", { lento: 120 }),
  ]),
  // As redes do celular (pedido do dono, 25/11/2026): só o bot posta; o jogador publica pelo /celular. Só quem
  // TEM CELULAR vê (cargo 📱 Celular, que o bot dá e tira sozinho: src/sistemas/celular/cargo.ts).
  categoria("midarahub", "📱", "MIHUB", "スマホ", "celular", [
    div("midarahub", "Redes"),
    canal("midaragram", "📸", "migram", "As fotos dos personagens: publique pelo /celular → MiGram. Curta e comente pelos botões. 📌 Como funciona nos fixados.", { fixar: true }),
    canal("midaranews", "📰", "minews", "O jornal da cidade: notícias da equipe, dos jornalistas e do que acontece no mundo. 📌 Como funciona nos fixados.", { fixar: true }),
    canal("midaramarket", "🛍️", "mimarket", "Classificados: anuncie pelo /celular → MiMarket e combine pelo MiChat. 📌 Como funciona nos fixados.", { fixar: true }),
    // MiFans (pedido do dono, 26/11/2026): nasce restrito por idade; cada criador tem um tópico privado (src/sistemas/celular/fans.ts).
    div("midarahub", "Mais de 18"),
    canal("mifans", "🔞", "mifans", "🔞 +18 ・ Os tópicos privados dos criadores do MiFans: assine pelo /celular → 💋 MiFans. 📌 Regras nos fixados.", { fixar: true, adulto: true }),
  ]),
  // Em viagem (pedido do dono, 27/11/2026): durante a viagem nenhuma cidade aparece; cada viagem vira um tópico privado aqui,
  // com quem viaja junto, a janela e o RP valendo (src/sistemas/viagem-chat.ts). Só quem está viajando vê.
  categoria("viagem", "🚆", "EM VIAGEM", "旅の途中", "viagem", [
    canal("vagoes", "🚆", "vagões", "Os chats das viagens: cada viagem é um tópico privado com quem viaja junto, e fecha na chegada."),
  ]),
  // Moradias (pedido do dono, 25/11/2026): uma categoria por tipo, para todas as cidades, TODA +18 (decisão do dono).
  // Apartamento é um tópico no canal de apartamentos; casas (canais) e mansões (fóruns) o bot cria na categoria
  // delas, já +18. A chave "moradias" é a categoria dos apartamentos (era a única; o montar só renomeia).
  categoria("moradias", "🏢", "APARTAMENTOS", "マンション", "moradia", [
    canal("apartamentos", "🏢", "apartamentos", "🔞 +18 ・ 📍 Tokyo ・ Cada apartamento é um tópico: compre pelo /celular → 🏠 MiHome. 📌 Como funciona nos fixados.", { fixar: true, adulto: true }),
  ], { local: CIDADE_DOS_APARTAMENTOS }),
  categoria("casas", "🏡", "CASAS", "一軒家", "moradia", []),
  categoria("mansoes", "🏰", "MANSÕES", "豪邸", "moradia", []),
  // 🎆 EVENTOS foi apagada (pedido do dono, 25/11/2026): eventos e datas saem no 📰・minews.
  // Cidades e escolas: Hanazono (cidade natal) e o colégio dela primeiro; a
  // universidade logo depois de Tokyo, onde fica. Escola tem categoria própria.
  ...(["hanazono", "colegio", "tokyo", "universidade", "kyoto", "osaka", "yokohama", "sapporo"] as const).map((chave) => {
    const c = regiao(chave);
    const escola = "curto" in c;
    return categoria(
      c.chave, escola ? c.emoji : "🌸", escola ? c.curto : c.nome.toUpperCase(), c.jp, "rp",
      lugaresEmGrupos(c, escola),
      { cidade: c },
    );
  }),
  categoria("voz", "🎧", "CANAIS DE VOZ", "声", "voz", [
    div("voz", "Conversar", true),
    voz("voz_lounge", "🎧", "Lounge Sakura"),
    voz("voz_karaoke", "🎤", "Karaokê ao Vivo"),
    voz("voz_jogatina", "🎮", "Jogatina"),

    voz("voz_cinema", "🎬", "Cineminha"),
    div("voz", "RP", true),
    voz("voz_rp", "📖", "RP por Voz"),
    div("voz", "Salas", true),
    voz("voz_criar", "➕", "Criar Sala"),
    voz("voz_afk", "💤", "AFK"),
  ]),
  categoria("staff", "🛡️", "STAFF", "運営", "oculto", [
    div("staff", "Equipe"),
    canal("staff_chat", "💬", "chat-da-equipe", "Conversa da equipe."),
    canal("staff_planejamento", "🗓️", "planejamento", "Ideias e planejamento de eventos e mudanças."),
    canal("staff_relatorios", "📊", "relatórios", "Relatórios semanais da equipe."),
    div("staff", "Casos"),
    canal("staff_denuncias", "🚨", "denúncias", "Avisos de ticket novo (denúncias e suporte) e como tratar."),
    canal("staff_moderacao", "🛡️", "moderação", "Registro de punições e casos em andamento."),
    canal("staff_logs", "📋", "logs", "Toda edição da equipe no jogo: quem, de quem, antes → depois e motivo."),
    canal("staff_pagamentos", "💳", "pagamentos", "Pedidos de Onyra: aberto, pago ou recusado, com o tópico de cada um. Só admin para cima.", { soAdmin: true }),
    voz("staff_reuniao", "🔊", "Reunião da Equipe"),
  ]),
];

/** Todos os canais com a categoria de cada um. */
export const TODOS_OS_CANAIS: CanalNaCategoria[] = CATEGORIAS.flatMap((cat) => cat.canais.map((c) => ({ ...c, categoria: cat })));
