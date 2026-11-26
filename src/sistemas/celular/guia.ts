// 📖 GUIA DAS CIDADES, dentro do 🗺️ MidaraMap (documento "Sistemas Fundamentais": regiões, estabelecimentos,
// serviços e pontos turísticos; 26/11/2026). Três telas, todas em imagem de celular (padrão do celular):
//   1. o guia da cidade (ou escola): região, distância e trem a partir de onde você está, e as seções;
//   2. uma seção (📸 pontos turísticos, 🍜 comer e beber, 🛍️ compras, 🎉 lazer, 🧭 serviços...): os lugares;
//   3. um lugar: descrição, ambiente, o que tem lá (loja, emprego, bilheteria, hotel, +20) e ideias de cena.
// O que cada lugar oferece sai dos próprios sistemas (empresas, lojas, viagem, moradia), então o guia não
// desatualiza. A seção de cada lugar fica em src/data/guia.ts.
//
// IDs: cel:guia:o:<região> (o guia) | cel:guia:sec (menu de seções) | cel:guia:s:<região>:<seção>:<início>:<k>
//      cel:guia:ver (menu de lugares). Voltar do guia: cel:map:c:<região> (o mapa da cidade).

import { AttachmentBuilder, PermissionFlagsBits, type GuildMember } from "discord.js";
import { CIDADES, ESCOLAS, type ChaveCidade, type Lugar, type Regiao } from "../../data/cidades.ts";
import { EMPRESAS } from "../../data/empresas.ts";
import { lerEstado } from "../../data/estado.ts";
import { NOME_DA_REGIAO, ORDEM_DAS_SECOES, SECAO_DO_LUGAR, SECOES, type SecaoDoGuia } from "../../data/guia.ts";
import { lojaDa } from "../../data/lojas.ts";
import { CANAL_DOS_QUARTOS, QUARTOS } from "../../data/moradias.ts";
import { desenharLista, desenharLugar, linhasDaLista } from "../../ui/apps-imagem.ts";
import { botaoLink, cartao, imagem, menu, texto, type Payload } from "../../ui/container.ts";
import { ienes } from "../mochila.ts";
import { REGIAO, TERMINAIS, cotar, localDe } from "../viagem.ts";
import { horaDeBrasilia, inicioValido, navegacao, rolagem } from "./nav.ts";

const REGIOES: Regiao[] = [...CIDADES, ...ESCOLAS];
export const regiaoPorChave = (chave: string | undefined) => REGIOES.find((x) => x.chave === chave);
/** A cidade onde fica (a escola, pela cidade dela). */
const cidadeDa = (r: Regiao): ChaveCidade => ("local" in r ? CIDADES.find((c) => c.nome === r.local)?.chave : r.chave) ?? "hanazono";
const chaveDoCanal = (r: Regiao, l: Lugar) => `${r.chave}_${l.slug}`;
export const secaoDe = (r: Regiao, l: Lugar): SecaoDoGuia => SECAO_DO_LUGAR[chaveDoCanal(r, l)] ?? "turismo";
const lugaresDa = (r: Regiao, s: SecaoDoGuia) => r.lugares.filter((l) => secaoDe(r, l) === s);
const secoesDa = (r: Regiao) => ORDEM_DAS_SECOES.filter((s) => lugaresDa(r, s).length);
const png = (b: Buffer, nome = "app.png") => [new AttachmentBuilder(b, { name: nome })];
const PERTO = { perto: "Perto", longe: "Longe", muito: "Muito longe" } as const;

/** O canal do lugar, se a pessoa enxerga (senão null: viajar até a cidade). */
function canalVisivel(membro: GuildMember | null, chave: string): string | null {
  const id = lerEstado().canais[chave];
  return id && membro?.guild.channels.cache.get(id)?.permissionsFor(membro)?.has(PermissionFlagsBits.ViewChannel) ? id : null;
}

/** O que o lugar oferece, tirado dos sistemas (para a página do lugar). */
export function servicosDoLugar(r: Regiao, l: Lugar): { emoji: string; texto: string }[] {
  const chave = chaveDoCanal(r, l);
  const e = EMPRESAS.find((x) => x.canal === chave);
  const loja = e ? lojaDa(e.id) : null;
  const s: { emoji: string; texto: string }[] = [];
  if (loja) s.push({ emoji: "🛒", texto: `Loja: ${loja.itens.length} produto${loja.itens.length === 1 ? "" : "s"} no balcão do canal` });
  if (TERMINAIS[chave]) s.push({ emoji: "🎫", texto: "Bilheteria: trem, ônibus e táxi para outras cidades" });
  if (chave === CANAL_DOS_QUARTOS) {
    const noites = Object.values(QUARTOS).map((q) => q.noite);
    s.push({ emoji: "🛏️", texto: `Hotel: quartos de ${ienes(Math.min(...noites))} a ${ienes(Math.max(...noites))} a noite` });
  }
  if (e) s.push({ emoji: "💼", texto: `${e.tipo === "publica" ? "Emprego público" : "Emprego"}: ${e.cargos.length} cargos no MidaraJobs` });
  if (l.vinte) s.push({ emoji: "🍸", texto: "Bebida alcoólica só para quem tem 20+" });
  if (!s.length) s.push({ emoji: "🌸", texto: "Lugar livre de RP: é só chegar e escrever" });
  return s;
}

/** 1. O guia da cidade (ou escola). */
export async function telaGuia(u: string, cor: number, membro: GuildMember | null, r: Regiao): Promise<Payload> {
  const cidade = cidadeDa(r);
  const local = localDe(u);
  const aqui = !local.viagem && local.cidade === cidade;
  const trem = local.viagem || aqui ? null : cotar(local.cidade, cidade, "trem");
  const secoes = secoesDa(r);
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MidaraMap", emoji: "📖" }, `Guia de ${r.nome}`, {
    resumo: [
      { rotulo: "Região", valor: NOME_DA_REGIAO[REGIAO[cidade]] },
      { rotulo: "Daqui", valor: local.viagem ? "Em viagem" : aqui ? "Você está aqui" : trem?.ok ? PERTO[trem.distancia] : "—" },
      trem?.ok ? { rotulo: `Trem, ${trem.minutos} min`, valor: ienes(trem.custo) } : { rotulo: "Trem", valor: "—" },
    ],
    frase: r.lema,
    rotulo: `O que tem em ${r.nome}`,
    linhas: secoes.map((s) => {
      const ls = lugaresDa(r, s);
      return { emoji: SECOES[s].emoji, titulo: SECOES[s].nome, sub: ls.map((l) => l.titulo).join(", "), direita: String(ls.length) };
    }),
  });
  // Como chegar: as bilheterias da cidade (a escola usa as da cidade dela).
  const estacoes = CIDADES.find((c) => c.chave === cidade)!.lugares.filter((l) => TERMINAIS[`${cidade}_${l.slug}`])
    .map((l) => { const id = canalVisivel(membro, `${cidade}_${l.slug}`); return id ? `<#${id}>` : `${l.emoji} ${l.titulo}`; });
  return cartao(cor, [
    imagem("attachment://app.png", `Guia de ${r.nome}`),
    texto(`-# ${r.identidade}${estacoes.length ? `\n-# 🎫 Para chegar ou sair: bilheteria em ${estacoes.join(" ・ ")}${"local" in r ? ` (${r.local})` : ""}.` : ""}`),
    menu("cel:guia:sec", "📖 Abrir uma seção do guia", secoes.map((s) => ({
      valor: `${r.chave}|${s}`, rotulo: SECOES[s].nome, emoji: SECOES[s].emoji, descricao: `${lugaresDa(r, s).length} lugar(es) ・ ${SECOES[s].resumo}`.slice(0, 100),
    }))),
    navegacao({ id: `cel:map:c:${r.chave}`, rotulo: "Mapa" }),
  ], { anexos: png(img), efemera: true, modulo: "celular" });
}

/** 2. Uma seção do guia: os lugares dela. */
export async function telaSecao(cor: number, r: Regiao, s: SecaoDoGuia, inicio = 0): Promise<Payload> {
  const todos = lugaresDa(r, s);
  const janela = linhasDaLista({ frase: true, rotulo: true });
  const i = inicioValido(inicio, todos.length, janela);
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MidaraMap", emoji: SECOES[s].emoji }, `Guia de ${r.nome}`, {
    frase: SECOES[s].resumo,
    rotulo: SECOES[s].nome,
    linhas: todos.slice(i, i + janela).map((l) => ({ emoji: l.emoji, titulo: l.titulo, sub: l.topico })),
    posicao: { inicio: i, total: todos.length },
    vazio: { emoji: SECOES[s].emoji, frase: "Nada nesta seção." },
  });
  return cartao(cor, [
    imagem("attachment://app.png", `${SECOES[s].nome} de ${r.nome}`),
    todos.length ? menu("cel:guia:ver", "🔎 Ver um lugar", todos.slice(0, 25).map((l) => ({
      valor: `${r.chave}|${l.slug}`, rotulo: l.titulo.slice(0, 100), emoji: l.emoji, descricao: l.topico.slice(0, 100),
    }))) : null,
    rolagem(`cel:guia:s:${r.chave}:${s}`, i, todos.length, janela),
    navegacao({ id: `cel:guia:o:${r.chave}`, rotulo: "Guia" }),
  ], { anexos: png(img), efemera: true, modulo: "celular" });
}

/** 3. A página de um lugar. */
export async function telaLugar(cor: number, membro: GuildMember | null, r: Regiao, l: Lugar): Promise<Payload> {
  const s = secaoDe(r, l);
  const img = await desenharLugar(cor, horaDeBrasilia(), {
    emoji: l.emoji, titulo: l.titulo, jp: l.jp, cidade: r.nome, secao: SECOES[s].nome,
    topico: l.topico, cena: l.cena, servicos: servicosDoLugar(r, l), ganchos: l.ganchos,
  });
  const id = canalVisivel(membro, chaveDoCanal(r, l));
  return cartao(cor, [
    imagem("attachment://lugar.png", `${l.titulo}: ${l.topico}`),
    id ? null : texto(`-# Você não está em ${"local" in r ? r.local : r.nome}: para entrar, viaje até lá (🎫 bilheteria das estações ou 🚗 seu veículo).`),
    navegacao({ id: `cel:guia:s:${r.chave}:${s}:0:v`, rotulo: SECOES[s].nome.slice(0, 40) },
      ...(id && membro ? [botaoLink("Ir até lá", `https://discord.com/channels/${membro.guild.id}/${id}`, "🚪")] : [])),
  ], { anexos: png(img, "lugar.png"), efemera: true, modulo: "celular" });
}
