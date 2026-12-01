// ENTRADA E SAÍDA (pedido do dono, 27/11/2026): toda vez que alguém entra no servidor, um cartão de boas-vindas
// no 🛬・chegadas marcando a pessoa; quando alguém sai, um cartão de despedida no 🛫・partidas (sem marcar). Os dois
// canais ficam na categoria 🛎️ RECEPÇÃO.
// Versão 2 (pedido do dono, 27/11/2026: "melhor que a do Umamusume"):
//   - os cartões são IMAGENS (src/ui/recepcao-imagem.ts): a plataforma da estação com a polaroide e a placa da estação na
//     chegada; o bilhete carimbado PARTIU na saída. Desenho que falha volta ao cartão de texto.
//   - a RECEPÇÃO lembra de quem já passou (coleção "recepcao", protegida do reset): quem volta ganha o "De volta" com
//     quantas vezes voltou e quanto tempo ficou fora; quem sai, quanto tempo ficou.
//   - quem volta e TEM personagem recebe os cargos e a cidade NA HORA (devolverCargos e o 📱 Celular), sem precisar
//     clicar no painel da ficha; a polaroide mostra o retrato do personagem, com o avatar num selinho.
//   - número redondo de morador (10, 25, 50, 100, 200...) ganha o selo de MARCO.
//   - botões: 📖 Abrir os guias (efêmero) e os atalhos para as Regras e a criação de personagem.
// Bots não ganham cartão. Precisa da intent GuildMembers (Server Members Intent, ligada no Developer Portal) e do
// partial GuildMember (quem saiu sem estar no cache chega incompleto, mas com o usuário).

import { passosDoComeco } from "../mensagens/primeiros-passos.ts";
import { AttachmentBuilder, ButtonStyle, escapeMarkdown, type Guild, type GuildMember, type PartialGuildMember } from "discord.js";
import { colecao } from "../data/banco.ts";
import { lerEstado } from "../data/estado.ts";
import { MARCA } from "../data/marca.ts";
import { botao, botaoLink, cartao, divisoria, imagem, linha, rodape, secao, texto, tituloComIcone, type Payload } from "../ui/container.ts";
import { DIVISORIAS, galhos, kaomoji } from "../ui/enfeites.ts";
import { desenharChegada, desenharPartida, ehMarco, type Foto } from "../ui/recepcao-imagem.ts";
import { FICHAS, caminhoDaImagem } from "./ficha/dados.ts";

/** O que a recepção lembra de cada pessoa (não é do personagem: sobrevive ao reset). */
export interface Visita {
  /** Quantas vezes entrou (a primeira conta). */
  entradas: number;
  primeira: string;
  ultimaEntrada: string;
  ultimaSaida?: string;
}
export const VISITAS = colecao<Visita>("recepcao");

const COR_DA_RECEPCAO = 0xf06ba8;
const FUSO = "America/Sao_Paulo";

const canal = (chave: string) => {
  const id = lerEstado().canais[chave];
  return id ? `<#${id}>` : `#${chave}`;
};

/** Nome com o markdown escapado (asterisco, sublinhado... no apelido não quebram o cartão). */
const limpo = (s: string) => escapeMarkdown(s.trim()) || "alguém";

/** "27 de novembro" (Brasília). */
export const dataCurta = (d: Date) => d.toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: FUSO });

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Tempo por extenso, do jeito que se fala: "menos de uma hora", "5 horas", "12 dias", "3 meses e 2 dias", "1 ano e 4 meses". */
export function duracao(ms: number): string {
  const hora = 3_600_000;
  const dia = 24 * hora;
  if (ms < hora) return "menos de uma hora";
  if (ms < dia) return plural(Math.floor(ms / hora), "hora", "horas");
  const dias = Math.floor(ms / dia);
  if (dias < 30) return plural(dias, "dia", "dias");
  if (dias < 365) {
    const meses = Math.floor(dias / 30);
    const resto = dias - meses * 30;
    return plural(meses, "mês", "meses") + (resto ? ` e ${plural(resto, "dia", "dias")}` : "");
  }
  const anos = Math.floor(dias / 365);
  const meses = Math.floor((dias - anos * 365) / 30);
  return plural(anos, "ano", "anos") + (meses ? ` e ${plural(meses, "mês", "meses")}` : "");
}

/** Os atalhos embaixo do cartão: os guias (efêmero) e os canais do começo. */
function botoesDoComeco(guildId: string | null, volta: boolean) {
  const canais = lerEstado().canais;
  const link = (chave: string) => (guildId && canais[chave] ? `https://discord.com/channels/${guildId}/${canais[chave]}` : null);
  const regras = link("regras");
  const fichas = link("fichas");
  return linha(...[
    botao({ id: "guia:menu", rotulo: "Abrir os guias", emoji: "📖", estilo: ButtonStyle.Primary }),
    regras ? botaoLink("Regras", regras, "📜") : null,
    fichas ? botaoLink(volta ? "Meu personagem" : "Criar personagem", fichas, "📝") : null,
  ].filter((b) => b !== null));
}

// ---------------- Cartões ----------------

export interface DadosDaChegada {
  id: string;
  nome: string;
  usuario: string;
  avatar: string;
  total: number;
  guildId?: string | null;
  /** Bytes do avatar (baixado); null se não deu. */
  fotoAvatar?: Buffer | null;
  volta?: { vezes: number; fora: string | null } | null;
  /** Quem volta e tem personagem: o nome, o retrato e se os cargos voltaram. */
  personagem?: { nome: string; retrato: string | null; cidade: string | null; cargos: boolean } | null;
  agora?: Date;
}

/** O texto que acompanha a imagem (o que ela não mostra). */
function textoDaChegada(m: DadosDaChegada): string {
  if (m.personagem) {
    const onde = m.personagem.cidade ? ` em **${m.personagem.cidade}**` : "";
    return `<@${m.id}> voltou para a cidade ${kaomoji("animado", m.id)}\n**${limpo(m.personagem.nome)}** continua aqui${onde}` +
      (m.personagem.cargos ? ": os cargos e a cidade já voltaram, é só seguir a história ♡" : ": a ficha nunca se perde quando alguém sai ♡");
  }
  if (m.volta) return `<@${m.id}> voltou para a cidade ${kaomoji("animado", m.id)}\nQue bom te ver de novo: a plataforma estava esperando por você ♡`;
  return `<@${m.id}> acabou de descer do trem e chegou à cidade ${kaomoji("animado", m.id)}\nQue bom ter você aqui: a sua história começa agora ♡`;
}

// A MESMA lista do boas-vindas e do guia do servidor (mensagens/primeiros-passos.ts).
const passos = () => secao("🗺️", "Primeiros passos", galhos(passosDoComeco(canal)));

/** Cartão de boas-vindas: a imagem da plataforma; se o desenho falhar, o cartão de texto. */
export async function cartaoDeEntrada(m: DadosDaChegada): Promise<Payload> {
  const agora = m.agora ?? new Date();
  const volta = !!m.volta || !!m.personagem;
  const corpo = [
    texto(textoDaChegada(m)),
    ...(m.personagem ? [] : [passos()]),
    texto(`${DIVISORIAS.coracao}\n-# Dúvidas? Abra um ticket em ${canal("suporte")} ${kaomoji("fofo", m.usuario)}`),
    botoesDoComeco(m.guildId ?? null, volta),
  ];
  // Só a pessoa que entrou é marcada (o cartão bloqueia todas as menções por padrão).
  const mencao = { allowedMentions: { users: [m.id] } };
  try {
    const foto: Foto = m.personagem?.retrato ?? m.fotoAvatar ?? null;
    const png = await desenharChegada(COR_DA_RECEPCAO, {
      nome: m.nome,
      foto,
      legenda: m.personagem?.retrato ? m.personagem.nome : m.nome,
      ...(m.personagem?.retrato ? { selo: m.fotoAvatar ?? null } : {}),
      numero: m.total,
      data: dataCurta(agora),
      volta: volta ? { vezes: Math.max(1, m.volta?.vezes ?? 1), fora: m.volta?.fora ?? null } : null,
    });
    const alt = `${volta ? "De volta" : "Bem-vindo(a)"}: ${m.nome}, morador(a) nº ${m.total.toLocaleString("pt-BR")}${ehMarco(m.total) ? " (marco!)" : ""}`;
    const p = cartao("info", [imagem("attachment://chegada.webp", alt), ...corpo], { anexos: [new AttachmentBuilder(png, { name: "chegada.webp" })], modulo: "midara" });
    return { ...p, ...mencao };
  } catch (e) {
    console.error("Cartão de chegada:", e);
  }
  const p = cartao("info", [
    tituloComIcone(m.avatar, "🌸", volta ? `De volta, ${limpo(m.nome)}!` : `Bem-vindo(a), ${limpo(m.nome)}!`, `Morador(a) nº ${m.total.toLocaleString("pt-BR")} de ${MARCA.nome}`),
    divisoria(),
    ...corpo,
  ], { modulo: "midara" });
  return { ...p, ...mencao };
}

export interface DadosDaSaida {
  id: string;
  nome: string;
  usuario: string;
  avatar: string;
  total: number;
  fotoAvatar?: Buffer | null;
  /** Quanto tempo ficou (por extenso); null se não se sabe. */
  ficou?: string | null;
  personagem?: string | null;
  agora?: Date;
}

/** Cartão de despedida: o bilhete carimbado; se o desenho falhar, o cartão de texto. */
export async function cartaoDeSaida(m: DadosDaSaida): Promise<Payload> {
  const agora = m.agora ?? new Date();
  const extra = m.personagem ? `\n-# A ficha de **${limpo(m.personagem)}** fica guardada: se voltar, os cargos voltam junto.` : "";
  try {
    const png = await desenharPartida(COR_DA_RECEPCAO, {
      nome: m.nome, foto: m.fotoAvatar ?? null, ficou: m.ficou ?? null, total: m.total, personagem: m.personagem ?? null,
      data: agora.toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone: FUSO }).replace(/\./g, ""),
    });
    return cartao("info", [
      imagem("attachment://partida.webp", `${m.nome} saiu da cidade. Agora somos ${m.total.toLocaleString("pt-BR")}.`),
      texto(`**${limpo(m.nome)}** \`@${m.usuario}\` pegou o último trem ${kaomoji("triste", m.id)}${extra}`),
      rodape("As portas continuam abertas", "tchau", m.usuario),
    ], { anexos: [new AttachmentBuilder(png, { name: "partida.webp" })], modulo: "midara" });
  } catch (e) {
    console.error("Cartão de partida:", e);
  }
  return cartao("info", [
    tituloComIcone(m.avatar, "🍂", `Até logo, ${limpo(m.nome)}`, `\`@${m.usuario}\` ・ agora somos ${m.total.toLocaleString("pt-BR")}`),
    divisoria(),
    texto(`**${limpo(m.nome)}** pegou o último trem e saiu da cidade ${kaomoji("triste", m.id)}${m.ficou ? `\nFicou ${m.ficou} por aqui.` : ""}\nAs portas de ${MARCA.nome} continuam abertas: se voltar, a sua história espera por você.${extra}`),
    rodape("Boa viagem", "tchau", m.usuario),
  ], { modulo: "midara" });
}

// ---------------- Eventos ----------------

/** Baixa uma imagem (o avatar) com prazo curto; null se não der. */
async function baixar(url: string): Promise<Buffer | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

const basico = (m: GuildMember | PartialGuildMember) => ({
  id: m.id,
  nome: m.displayName ?? m.user.displayName ?? m.user.username,
  usuario: m.user.username,
  avatar: m.displayAvatarURL({ extension: "png", size: 256 }),
  total: m.guild.memberCount,
});

async function postar(guild: Guild, chave: "chegadas" | "partidas", payload: Payload) {
  const id = lerEstado().canais[chave];
  if (!id) return;
  const ch = await guild.channels.fetch(id).catch(() => null);
  if (ch?.isSendable()) await ch.send(payload);
}

/** Quem volta e tem personagem: devolve 📜 Ficha Aprovada, a cidade e o 📱 Celular na hora. */
async function devolverPersonagem(guild: Guild, usuario: string, cidade: string): Promise<boolean> {
  try {
    // Import na hora: a análise da ficha puxa meio projeto, e a recepção não precisa dele para carregar.
    const { devolverCargos } = await import("./ficha/analise.ts");
    const { sincronizarCelulares } = await import("./celular/cargo.ts");
    const deu = await devolverCargos(guild, usuario, cidade);
    await sincronizarCelulares(guild, usuario).catch((e) => console.error("Celular na volta:", e));
    const { ehEstudante } = await import("./moradia.ts");
    const { sincronizarMatricula } = await import("./moradia-canais.ts");
    await sincronizarMatricula(guild, usuario, ehEstudante(usuario)).catch((e) => console.error("Dormitório na volta:", e));
    return deu;
  } catch (e) {
    console.error("Cargos na volta:", e);
    return false;
  }
}

export async function aoEntrar(m: GuildMember) {
  if (m.user.bot) return;
  const agora = new Date();
  const antes = VISITAS.pegar(m.id);
  VISITAS.gravar(m.id, {
    entradas: (antes?.entradas ?? 0) + 1,
    primeira: antes?.primeira ?? agora.toISOString(),
    ultimaEntrada: agora.toISOString(),
    ...(antes?.ultimaSaida ? { ultimaSaida: antes.ultimaSaida } : {}),
  });
  const ficha = FICHAS.pegar(m.id);
  // Quem tem ficha já esteve aqui, mesmo de antes da recepção lembrar.
  const volta = antes || ficha
    ? { vezes: Math.max(1, antes?.entradas ?? 1), fora: antes?.ultimaSaida ? duracao(agora.getTime() - Date.parse(antes.ultimaSaida)) : null }
    : null;
  let personagem: DadosDaChegada["personagem"] = null;
  if (ficha) {
    const cargos = await devolverPersonagem(m.guild, m.id, ficha.cidade);
    const { localDe, nomeDaCidade } = await import("./viagem.ts");
    personagem = { nome: ficha.nome, retrato: caminhoDaImagem(ficha.aparencia), cidade: nomeDaCidade(localDe(m.id).cidade), cargos };
  }
  const dados = basico(m);
  await postar(m.guild, "chegadas", await cartaoDeEntrada({ ...dados, guildId: m.guild.id, fotoAvatar: await baixar(dados.avatar), volta, personagem, agora }));
}

export async function aoSair(m: GuildMember | PartialGuildMember) {
  if (m.user.bot) return;
  const agora = new Date();
  const antes = VISITAS.pegar(m.id);
  // Desde quando estava: o que a recepção lembra; senão, o joinedAt do Discord (quem saiu sem cache não tem).
  const desde = antes?.ultimaEntrada ? Date.parse(antes.ultimaEntrada) : m.joinedTimestamp ?? null;
  VISITAS.gravar(m.id, {
    entradas: antes?.entradas ?? 1,
    primeira: antes?.primeira ?? new Date(desde ?? agora.getTime()).toISOString(),
    ultimaEntrada: antes?.ultimaEntrada ?? new Date(desde ?? agora.getTime()).toISOString(),
    ultimaSaida: agora.toISOString(),
  });
  const dados = basico(m);
  await postar(m.guild, "partidas", await cartaoDeSaida({
    ...dados,
    fotoAvatar: await baixar(dados.avatar),
    ficou: desde ? duracao(agora.getTime() - desde) : null,
    personagem: FICHAS.pegar(m.id)?.nome ?? null,
    agora,
  }));
}
