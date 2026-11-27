// Cargos do servidor, de cima para baixo na hierarquia, separados por cargos-
// divisória. Regras (pedido do dono):
//   - Divisórias são cargos reais, SEM permissão nenhuma.
//   - Só a Administração tem permissões, e cada uma tem só as que precisa
//     (Administrator apenas no Owner).
//   - Só Administração e Cores têm cor: o Discord pinta o nome pela cor do
//     cargo COLORIDO mais alto, então se Membro/Novato/etc. tivessem cor, a cor
//     escolhida pelo membro nunca apareceria.
//   - Cores: um por membro (o painel vai tirar a anterior ao trocar).

import { PermissionFlagsBits as P } from "discord.js";
import { CIDADES, ESCOLAS } from "./cidades.ts";

/** O que todo item da hierarquia tem (cargo comum ou divisória). */
export interface CargoBase {
  /** Chave estável (dados/estado.json guarda o id por ela). */
  chave: string;
  /** Nome no Discord, com emoji. */
  nome: string;
  divisoria?: boolean;
  /** Cor do cargo (só Administração e Cores têm). */
  cor?: number;
  /** Aparece separado na lista de membros. */
  separado?: boolean;
  perms?: bigint[];
  /** Só vale para cargos `ping_`: false desliga a menção. */
  mencionavel?: boolean;
}

export interface Cargo extends CargoBase {
  emoji: string;
  /** Nome sem o emoji. */
  rotulo: string;
  descricao?: string;
  /** Sobrepõe o `autoatribuivel` da seção. */
  autoatribuivel?: boolean;
  /** Só nos cargos de cor: `#FFB7C5`. */
  hexTexto?: string;
}

/** Cargo-divisória: sem permissão e sem cor, só separa as seções. */
export interface CargoDivisoria extends CargoBase {
  divisoria: true;
}

type ExtrasCargo = Omit<Cargo, "chave" | "emoji" | "nome" | "rotulo">;

export interface SecaoDeCargos {
  chave: string;
  titulo: string;
  emoji: string;
  /** O membro escolhe sozinho (pela Integração). */
  autoatribuivel: boolean;
  /** Só um cargo da seção por membro (cores). */
  umPorMembro?: boolean;
  cargos: Cargo[];
}

export interface Cor {
  chave: string;
  emoji: string;
  nome: string;
  hex: number;
}

const nomeDivisoria = (titulo: string) => {
  const barras = Math.min(7, Math.max(3, Math.round((20 - [...titulo].length) / 2)));
  const b = "━".repeat(barras);
  return `୨୧ ${b} ${titulo} ${b} ୨୧`;
};

const divisoria = (chave: string, titulo: string): CargoDivisoria => ({ chave: `div_${chave}`, nome: nomeDivisoria(titulo), divisoria: true });
const cargo = (chave: string, emoji: string, nome: string, extra: ExtrasCargo = {}): Cargo => ({
  chave, emoji, nome: `${emoji}・${nome}`, rotulo: nome, ...extra,
});

// Permissões da Administração (nada além do necessário para a função).
const PERM: Record<"owner" | "admin" | "manager" | "moderator" | "helper", bigint[]> = {
  owner: [P.Administrator],
  admin: [
    P.ManageGuild, P.ManageRoles, P.ManageChannels, P.ManageMessages, P.ManageThreads, P.ManageNicknames,
    P.ManageGuildExpressions, P.ManageEvents, P.ViewAuditLog, P.KickMembers, P.BanMembers, P.ModerateMembers,
    P.MentionEveryone, P.MoveMembers, P.MuteMembers, P.DeafenMembers, P.PrioritySpeaker,
  ],
  manager: [
    P.ManageChannels, P.ManageMessages, P.ManageThreads, P.ManageNicknames, P.ManageEvents, P.ViewAuditLog,
    P.KickMembers, P.ModerateMembers, P.MentionEveryone, P.MoveMembers, P.MuteMembers, P.DeafenMembers,
  ],
  moderator: [
    P.ManageMessages, P.ManageThreads, P.ManageNicknames, P.ViewAuditLog, P.KickMembers, P.ModerateMembers,
    P.MoveMembers, P.MuteMembers, P.DeafenMembers,
  ],
  helper: [P.ManageMessages, P.ManageThreads],
};

/**
 * Paleta de cores de nome, com HEX. Os rosas vêm primeiro (identidade do
 * servidor); o resto segue o arco-íris. As cores fortes (Red, Orange, Yellow,
 * Green, Turquoise, Blue, Purple, Brown) entraram a pedido do dono em 24/11/2026.
 * A ordem daqui é a da pergunta de cor, da cartela e da hierarquia. Mudar a ordem
 * é seguro: o que identifica o cargo é a `chave`.
 */
export const CORES: Cor[] = [
  { chave: "cor_baby_pink", emoji: "🎀", nome: "Baby Pink", hex: 0xf4c2c2 },
  { chave: "cor_sakura_pink", emoji: "🌸", nome: "Sakura Pink", hex: 0xffb7c5 },
  { chave: "cor_pastel_pink", emoji: "🩰", nome: "Pastel Pink", hex: 0xffd1dc },
  { chave: "cor_rose_pink", emoji: "🌹", nome: "Rose Pink", hex: 0xff66b2 },
  { chave: "cor_hot_pink", emoji: "🌺", nome: "Hot Pink", hex: 0xff3d9a },
  { chave: "cor_magenta", emoji: "💖", nome: "Magenta", hex: 0xe0218a },
  { chave: "cor_rose_gold", emoji: "💍", nome: "Rose Gold", hex: 0xd4a5a5 },
  { chave: "cor_red", emoji: "🍓", nome: "Red", hex: 0xe53935 },
  { chave: "cor_orange", emoji: "🍊", nome: "Orange", hex: 0xff8c1a },
  { chave: "cor_peach", emoji: "🍑", nome: "Peach", hex: 0xffcba4 },
  { chave: "cor_butter_yellow", emoji: "🧈", nome: "Butter Yellow", hex: 0xfdf1a1 },
  { chave: "cor_yellow", emoji: "🌻", nome: "Yellow", hex: 0xffd60a },
  { chave: "cor_mint_green", emoji: "🍃", nome: "Mint Green", hex: 0x98e5c1 },
  { chave: "cor_green", emoji: "🍀", nome: "Green", hex: 0x3cb371 },
  { chave: "cor_turquoise", emoji: "🐬", nome: "Turquoise", hex: 0x2ec4b6 },
  { chave: "cor_baby_blue", emoji: "🩵", nome: "Baby Blue", hex: 0x89cff0 },
  { chave: "cor_blue", emoji: "🫐", nome: "Blue", hex: 0x3b82f6 },
  { chave: "cor_lavender", emoji: "💜", nome: "Lavender", hex: 0xc3b1e1 },
  { chave: "cor_lilac", emoji: "🪻", nome: "Lilac", hex: 0xc8a2c8 },
  { chave: "cor_purple", emoji: "🍇", nome: "Purple", hex: 0x9b59d0 },
  { chave: "cor_brown", emoji: "🧸", nome: "Brown", hex: 0xa0522d },
  { chave: "cor_white", emoji: "🤍", nome: "White", hex: 0xffffff },
  { chave: "cor_gray", emoji: "🩶", nome: "Gray", hex: 0xa8a8b3 },
  { chave: "cor_black", emoji: "🖤", nome: "Black", hex: 0x1a1a1d },
];

const hexTexto = (n: number) => `#${n.toString(16).padStart(6, "0").toUpperCase()}`;
export { hexTexto };

/**
 * Seções de cargos, na ordem da hierarquia (de cima para baixo). `autoatribuivel`
 * diz se o membro vai poder escolher sozinho no painel (quando o sistema existir).
 */
export const SECOES_DE_CARGOS: SecaoDeCargos[] = [
  {
    chave: "administracao", titulo: "ADMINISTRAÇÃO", emoji: "👑", autoatribuivel: false,
    cargos: [
      cargo("owner", "👑", "Owner", { cor: 0xff3e9a, separado: true, perms: PERM.owner, descricao: "Dono(a) da cidade." }),
      cargo("admin", "💎", "Administrator", { cor: 0xf25aae, separado: true, perms: PERM.admin, descricao: "Cuida do servidor inteiro: cargos, canais e punições." }),
      cargo("manager", "🌸", "Manager", { cor: 0xf47fc0, separado: true, perms: PERM.manager, descricao: "Organiza eventos, canais e a equipe." }),
      cargo("moderator", "🛡️", "Moderator", { cor: 0xf6a2d0, separado: true, perms: PERM.moderator, descricao: "Mantém a paz: mensagens, silenciamentos e expulsões." }),
      cargo("helper", "🎀", "Helper", { cor: 0xf9c3e0, separado: true, perms: PERM.helper, descricao: "Ajuda novatos e organiza mensagens." }),
      // Pedido do dono (26/11/2026): agrupa os bots próprios (não oficiais). Sem permissão: cada bot
      // já tem o cargo da integração dele com o que precisa.
      cargo("bots", "🤖", "Bots", { cor: 0xfcdcee, separado: true, descricao: "Nossos bots próprios (não oficiais)." }),
    ],
  },
  {
    chave: "comunidade", titulo: "COMUNIDADE", emoji: "💗", autoatribuivel: false,
    cargos: [
      cargo("membro", "💗", "Membro", { separado: true, descricao: "Quem mora na cidade." }),
      cargo("novato", "🌷", "Novato", { descricao: "Chegou agora: do nível 1 ao 4 (dado pelos níveis)." }),
      cargo("veterano", "🦋", "Veterano", { descricao: "Já é rosto conhecido: nível 20 ou mais (dado pelos níveis)." }),
      cargo("vip", "💝", "VIP", { descricao: "Convidados especiais da equipe." }),
      cargo("booster", "⭐", "Booster", { descricao: "Quem impulsiona o servidor com Nitro." }),
      cargo("aniversariante", "🎂", "Aniversariante", { descricao: "Faz aniversário hoje!" }),
    ],
  },
  {
    chave: "identidade", titulo: "IDENTIDADE", emoji: "🌸", autoatribuivel: true,
    cargos: [
      cargo("ela", "🌸", "Ela/Dela"),
      cargo("ele", "💙", "Ele/Dele"),
      cargo("elu", "💜", "Elu/Delu"),
      cargo("qualquer_pronome", "🤍", "Qualquer pronome"),
    ],
  },
  {
    chave: "personalidade", titulo: "PERSONALIDADE", emoji: "✨", autoatribuivel: true,
    cargos: [
      cargo("gamer", "🎮", "Gamer"),
      cargo("artista", "🎨", "Artista"),
      cargo("music_lover", "🎵", "Music Lover"),
      cargo("reader", "📚", "Reader"),
      cargo("writer", "✍️", "Writer"),
      cargo("foodie", "🍰", "Foodie"),
      cargo("cinefilo", "🎬", "Cinéfilo"),
      cargo("otaku", "📺", "Otaku"),
    ],
  },
  {
    // Não é mais autoatribuível (pedido do dono, 26/11/2026): o que o personagem faz vem dos sistemas,
    // e a ficha aprovada dá 🧳 Visitante (BASE_DO_PERSONAGEM em comunidade.ts).
    chave: "vida_rp", titulo: "VIDA NO RP", emoji: "🏙️", autoatribuivel: false,
    cargos: [
      cargo("ficha_aprovada", "📜", "Ficha Aprovada", { descricao: "Libera escrever nos canais das cidades. Dado pela equipe.", autoatribuivel: false }),
      // O bot dá e tira sozinho (pedido do dono, 25/11/2026): quem tem celular na mochila vê a 📱 MIHUB.
      cargo("celular", "📱", "Celular", { descricao: "Tem celular na mochila: libera a categoria MIHUB. O bot dá e tira sozinho.", autoatribuivel: false }),
      // Em viagem (pedido do dono, 27/11/2026): o bot dá ao partir e tira ao chegar, junto com os cargos de localização.
      cargo("em_viagem", "🚆", "Em viagem", { descricao: "Está viajando: libera a categoria EM VIAGEM (o chat da viagem). O bot dá e tira sozinho.", autoatribuivel: false }),
      cargo("estudante", "🏫", "Estudante"),
      // Dormitório (moradia, 25/11/2026): só quem a equipe marca como estudante escreve lá (até os estudos existirem).
      cargo("matriculado", "🎓", "Matriculado(a)", { descricao: "Estudante de verdade no jogo: usa o dormitório. Dado pela equipe (/admin-mundo moradia).", autoatribuivel: false }),
      cargo("universitario", "🎓", "Universitário"),
      cargo("trabalhador", "💼", "Trabalhador"),
      cargo("morador", "🏠", "Morador"),
      cargo("visitante", "🧳", "Visitante", { descricao: "Personagem recém-chegado: vem com a ficha aprovada." }),
    ],
  },
  {
    // Onde o personagem ESTÁ: cada cargo libera VER uma categoria de RP (cidade
    // ou escola). Quem troca é o sistema de viagem ou a equipe; a ficha aprovada
    // dá a cidade escolhida nela (devolverCargos, ficha/analise.ts).
    chave: "localizacao", titulo: "LOCALIZAÇÃO", emoji: "📍", autoatribuivel: false,
    cargos: [...CIDADES, ...ESCOLAS].map((r) =>
      cargo(`loc_${r.chave}`, r.emoji, r.nome, { descricao: `Está em ${r.nome}: vê os canais da categoria.` })),
  },
  {
    chave: "notificacoes", titulo: "NOTIFICAÇÕES", emoji: "🔔", autoatribuivel: true,
    cargos: [
      cargo("ping_anuncios", "📢", "Anúncios", { mencionavel: false }),
      cargo("ping_eventos", "🎆", "Eventos"),
      cargo("ping_busca_rp", "💌", "Busca de RP"),
      cargo("ping_atualizacoes", "🆕", "Atualizações"),
    ],
  },
  {
    chave: "mensagens", titulo: "MENSAGENS DIRETAS", emoji: "📩", autoatribuivel: true,
    cargos: [
      cargo("dm_aberta", "📩", "DM Aberta"),
      cargo("dm_fechada", "🔒", "DM Fechada"),
      cargo("dm_pergunte", "❔", "Pergunte Antes"),
    ],
  },
  {
    chave: "cores", titulo: "CORES", emoji: "🎨", autoatribuivel: true, umPorMembro: true,
    cargos: CORES.map((c) => cargo(c.chave, c.emoji, c.nome, { cor: c.hex, hexTexto: hexTexto(c.hex) })),
  },
];

/** Lista plana na ordem da hierarquia (divisória de cada seção antes dos cargos dela). */
export const CARGOS: CargoBase[] = SECOES_DE_CARGOS.flatMap((s): CargoBase[] => [divisoria(s.chave, s.titulo), ...s.cargos]);

/** Cargos de uma seção pela chave (erro na hora de montar, se não existir). */
export function cargosDaSecao(chave: string): Cargo[] {
  const s = SECOES_DE_CARGOS.find((x) => x.chave === chave);
  if (!s) throw new Error(`seção de cargos desconhecida: ${chave}`);
  return s.cargos;
}

/** Cargos com acesso à sala da equipe e a escrever nos canais de leitura. */
export const STAFF = ["owner", "admin", "manager", "moderator", "helper"];
