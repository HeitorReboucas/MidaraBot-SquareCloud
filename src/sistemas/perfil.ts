// Perfil do personagem (/perfil, 25/11/2026, pedido do dono): a ficha aprovada em IMAGEM, estilo diário
// scrapbook (26/11/2026: aparência, nível e XP, atributos, corpo, onde está, emprego e estudos) num container, com os botões 🎒 Mochila (o que carrega) e 💎 Patrimônio
// (dinheiro, imóveis, veículos e experiência: src/sistemas/patrimonio.ts). Tudo na cor do cargo de cor do dono
// da ficha (src/sistemas/cor-pessoal.ts): a barra do container e a imagem.
//
// IDs dos botões: perfil:mochila:<usuário dono da ficha> | perfil:patrimonio:<usuário dono da ficha> | perfil:combate:<dono>
//                 perfil:voltar[:<dono da ficha>] (o "↩️ Perfil" das telas que abrem do perfil: Acessórios, Relações, Hoje)

import { botaoDoPerfil } from "./perfil-botao.ts";
import { MAX_AFINIDADE, PRESENTES_POR_SEMANA, afinidadeEntre, textoDeCoracoes } from "./afinidade.ts";
import { temContato } from "./celular/dados.ts";
import { temEspecial } from "./especiais.ts";
import { localDe, MEIOS, nomeDaCidade, ondeEsta, veiculosDe } from "./viagem.ts";
import { botaoDaJanela, botaoDoVeiculo } from "./viagem-telas.ts";
import { AttachmentBuilder, ButtonStyle, MessageFlags, type Interaction } from "discord.js";
import { cidadePorChave } from "../data/cidades.ts";
import { ATRIBUTOS, racaPorChave } from "../data/racas.ts";
import { aviso, botao, cartao, COR, divisoria, edicao, imagem, linha, rodape, texto, type Payload } from "../ui/container.ts";
import { textoDosAcessorios } from "./acessorios-dados.ts";
import { telaCombate } from "./combate-tela.ts";
import { telaFichaDeLuta } from "./luta-discord.ts";
import { kaomoji, ornar } from "../ui/enfeites.ts";
import { desenharFicha, type DadosDaImagem } from "../ui/ficha-imagem.ts";
import { COR_PESSOAL_PADRAO, semEmoji } from "../ui/banner.ts";
import { empresaPorId } from "../data/empresas.ts";
import { cursoPorId } from "../data/estudos.ts";
import { cargosDe, empregoDe } from "./empregos.ts";
import { textoDosDiplomas } from "./estudos.ts";
import { matriculaAtiva } from "./estudos-dados.ts";
import { caminhoDaImagem, FICHAS } from "./ficha/dados.ts";
import { generoEmTexto, type Ficha } from "./ficha/regras.ts";
import { mochilaDe, telaMochila } from "./mochila.ts";
import { EMOJI_PATRIMONIO, telaPatrimonio } from "./patrimonio.ts";
import { DEBUFFS, debuffsDe, energiaDe, higieneDe, MAXIMO, necessidadesDe, vidaDe, vidaMaximaDe } from "./necessidades.ts";
import { NIVEL_MAX, nivelDe, pontosLivres, progressoDe, tituloDe } from "./progresso.ts";

import { corDoUsuario } from "./cor-pessoal.ts";
import { DESTINOS_DOS_PERSONAGENS } from "./destino.ts";
export { corDoMembro } from "./cor-pessoal.ts";

/** Nível, título e XP para a imagem (src/sistemas/progresso.ts). */
function nivelDaImagem(u: string): DadosDaImagem["nivel"] {
  const { nivel, noNivel, precisa } = nivelDe(progressoDe(u).xp);
  const t = tituloDe(nivel);
  return { nivel, titulo: t.nome, emoji: t.emoji, noNivel, precisa, maximo: nivel === NIVEL_MAX };
}

/** Vida, fome, sede, energia, higiene e os debuffs (src/sistemas/necessidades.ts). */
function corpoDaImagem(u: string): Pick<DadosDaImagem, "corpo" | "efeitos"> {
  const n = necessidadesDe(u);
  const vidaMax = vidaMaximaDe(u);
  return {
    corpo: [
      { emoji: "❤️", nome: "Vida", valor: vidaDe(n, vidaMax), max: vidaMax },
      { emoji: "🍙", nome: "Fome", valor: n.fome, max: MAXIMO },
      { emoji: "💧", nome: "Sede", valor: n.sede, max: MAXIMO },
      { emoji: "⚡", nome: "Energia", valor: energiaDe(n), max: MAXIMO },
      { emoji: "🧼", nome: "Higiene", valor: higieneDe(n), max: MAXIMO },
    ],
    efeitos: debuffsDe(n, vidaMax).map((d) => ({ emoji: DEBUFFS[d].emoji, nome: DEBUFFS[d].nome })),
  };
}

/**
 * Furtivo (Dote local_oculto): quem NÃO está nos contatos do MiChat dela não vê onde ela está. Ela mesma sempre vê; sem
 * `quemVe`, conta como ela.
 */
export const localOcultoPara = (u: string, quemVe?: string) =>
  !!quemVe && quemVe !== u && temEspecial(u, "local_oculto") && !temContato(u, quemVe);

/** Observador: o corpo de alguém em uma linha (vida exata e os debuffs, ou "tudo em dia"). */
function comoEsta(u: string): string {
  const n = necessidadesDe(u);
  const vidaMax = vidaMaximaDe(u);
  const debuffs = debuffsDe(n, vidaMax);
  return [
    `❤️ ${Math.floor(vidaDe(n, vidaMax))}/${vidaMax}`,
    debuffs.length ? debuffs.map((d) => `${DEBUFFS[d].emoji} ${DEBUFFS[d].nome}`).join(" ・ ") : "parece estar bem, tudo em dia",
  ].join(" ・ ");
}

/** As etiquetas de baixo: onde está, o emprego principal (ou o de meio período) e os estudos. */
function etiquetasDaImagem(u: string, ocultarLocal = false): DadosDaImagem["etiquetas"] {
  const l = localDe(u);
  const etiquetas: { emoji: string; texto: string }[] = [
    ocultarLocal ? { emoji: "📍", texto: "em algum lugar" }
      : l.viagem ? { emoji: MEIOS[l.viagem.meio]?.emoji ?? "🚆", texto: `indo para ${nomeDaCidade(l.viagem.destino)}` } : { emoji: "📍", texto: nomeDaCidade(l.cidade) },
  ];
  const emp = empregoDe(u) ?? empregoDe(u, "meio");
  const e = emp && empresaPorId(emp.empresa);
  if (emp && e) etiquetas.push({ emoji: e.emoji, texto: `${cargosDe(e)[emp.cargo]?.nome ?? "?"} ・ ${semEmoji(e.nome)}` });
  const cursando = matriculaAtiva(u);
  const diplomas = textoDosDiplomas(u);
  if (cursando) etiquetas.push({ emoji: "🎓", texto: semEmoji(cursoPorId(cursando.curso)?.nome ?? "Estudante") });
  else if (diplomas) etiquetas.push({ emoji: "🎓", texto: semEmoji(diplomas) });
  return etiquetas;
}

/**
 * A imagem da ficha (PNG), na cor do cargo de cor do dono. `quemVe`: quem está olhando (o Furtivo esconde onde está). O corpo
 * (vida, fome, sede, energia, higiene) é só de quem é dono(a): visita vê o post-it fechado, menos quem tem o Dote Observador
 * ("vê como o corpo dele está").
 */
export function imagemDaFicha(f: Ficha, cor: number = COR_PESSOAL_PADRAO, quemVe?: string): Promise<Buffer> {
  const veOCorpo = !quemVe || quemVe === f.usuario || (!!FICHAS.pegar(quemVe) && temEspecial(quemVe, "ver_afinidade"));
  const raca = racaPorChave(f.raca);
  return desenharFicha({
    nome: f.nome,
    sub: [raca?.nome, generoEmTexto(f), `${f.idade} anos`].filter(Boolean).join(" ・ "),
    foto: caminhoDaImagem(f.aparencia),
    emojiSemFoto: raca?.emoji ?? "🌸",
    atributos: ATRIBUTOS.map((at) => ({ nome: at.nome, emoji: at.emoji, atual: f.atributos[at.chave], maximo: f.potencial[at.chave] })),
    cor,
    nivel: nivelDaImagem(f.usuario),
    ...(veOCorpo ? corpoDaImagem(f.usuario) : { corpo: [], efeitos: [] }),
    etiquetas: etiquetasDaImagem(f.usuario, localOcultoPara(f.usuario, quemVe)),
  });
}

/** O que a imagem não mostra: chegada da viagem e os pontos para distribuir. */
function avisosDoPerfil(f: Ficha, quemVe?: string): string | null {
  const livres = pontosLivres(progressoDe(f.usuario), f.usuario);
  return [
    localDe(f.usuario).viagem && !localOcultoPara(f.usuario, quemVe) ? ondeEsta(f.usuario) : null,
    livres ? `✨ **${livres}** ponto(s) de atributo para distribuir` : null,
    // Ficha de antes dos Destinos (destino-telas.ts): o roll de nascimento espera no botão 🌠 Destino.
    !DESTINOS_DOS_PERSONAGENS.pegar(f.usuario) ? "🌠 O Destino ainda não foi revelado: botão **🌠 Destino**" : null,
  ].filter(Boolean).join("\n") || null;
}

export async function telaPerfil(f: Ficha, cor: number = COR_PESSOAL_PADRAO, dono = false, quemVe?: string): Promise<Payload> {
  const arquivo = new AttachmentBuilder(await imagemDaFicha(f, cor, quemVe), { name: "perfil.png" });
  const cidade = cidadePorChave(f.cidade);
  const avisos = avisosDoPerfil(f, quemVe);
  const observador = !dono && !!quemVe && !!FICHAS.pegar(quemVe) && temEspecial(quemVe, "ver_afinidade");
  return cartao(cor, [
    texto(`## ${ornar(f.nome, "fita")}\n-# ${cidade.emoji} mora em ${cidade.nome} ・ <@${f.usuario}>`),
    imagem("attachment://perfil.png", `Ficha de ${f.nome}`),
    rodape("Bolinhas cheias: atributo atual ・ vazadas: até o potencial (o máximo que ele alcança)", "fofo", f.usuario),
    // A imagem já mostra nível, XP, corpo e onde está: no texto, só o que ela não mostra.
    ...(avisos ? [divisoria(), texto(avisos)] : []),
    // Acessórios limpos somam no atributo (a imagem mostra só a ficha): src/sistemas/acessorios-dados.ts.
    ...(textoDosAcessorios(f.usuario) ? [texto(textoDosAcessorios(f.usuario)!)] : []),
    // Status de combate: só no botão ⚔️ Combate (pedido do dono, 30/11/2026: a linha saiu do perfil).
    // Conquistas: só no 📅 Hoje → 🏅 Conquistas (pedido do dono, 27/11/2026: o perfil não pode ficar lotado).
    // Afinidade com quem está olhando (presentes pelo /dar, src/sistemas/afinidade.ts).
    ...(!dono && quemVe && FICHAS.pegar(quemVe) ? [texto(`💞 **Afinidade com você** ${textoDeCoracoes(afinidadeEntre(quemVe, f.usuario))}${observador ? ` **${afinidadeEntre(quemVe, f.usuario).toLocaleString("pt-BR")}**/${MAX_AFINIDADE.toLocaleString("pt-BR")}` : ""}
-# Sobe com presentes pelo \`/dar\` (até ${PRESENTES_POR_SEMANA} por semana; no aniversário vale o dobro).`)] : []),
    // Observador (Dote ver_afinidade): o número exato da afinidade (acima) e como o corpo da pessoa está, em palavras.
    ...(observador ? [texto(`🧐 **Você repara:** ${comoEsta(f.usuario)}`)] : []),
    divisoria(),
    linha(
      botao({ id: `perfil:mochila:${f.usuario}`, rotulo: "Mochila", emoji: "🎒", estilo: ButtonStyle.Primary }),
      botao({ id: `perfil:patrimonio:${f.usuario}`, rotulo: "Patrimônio", emoji: EMOJI_PATRIMONIO, estilo: ButtonStyle.Primary }),
      botao({ id: `perfil:combate:${f.usuario}`, rotulo: "Combate", emoji: "⚔️" }),
      // 🌠 Destino (destino-telas.ts): o dono abre a vitrine dos rolls; quem visita vê a carta do Destino dele.
      botao({ id: dono ? "dest:inicio" : `dest:ver:${f.usuario}`, rotulo: "Destino", emoji: "🌠", estilo: ButtonStyle.Primary }),
      // Banco, trabalho e lojas ficam só no /celular (MiBank, MiJobs, MiMarket): pedido do dono, 25/11/2026.
      // Em viagem, o 🪟 mostra a janela (viagem-telas.ts); parado, quem tem veículo viaja daqui.
      ...(dono && localDe(f.usuario).viagem ? [botaoDaJanela()] : dono && veiculosDe(f.usuario).length ? [botaoDoVeiculo()] : []),
      // Relação com quem está olhando (relacionamentos-telas.ts).
      ...(!dono && quemVe && FICHAS.pegar(quemVe) ? [botao({ id: `rel:par:${f.usuario}`, rotulo: "Relação", emoji: "💞", estilo: ButtonStyle.Success })] : []),
    ),
    // Do dono: a segunda linha (uma linha do Discord leva no máximo 5 botões).
    dono ? linha(
      botao({ id: "hoje:ver", rotulo: "Hoje", emoji: "📅", estilo: ButtonStyle.Success }),
      botao({ id: "aces:ver", rotulo: "Acessórios", emoji: "🎀" }),
      botao({ id: "rel:ver", rotulo: "Relações", emoji: "💞" }),
      // 🧩 Dotes (dotes-telas.ts).
      botao({ id: "dote:ver", rotulo: "Dotes", emoji: "🧩" }),
      ...(pontosLivres(progressoDe(f.usuario), f.usuario) ? [botao({ id: "nivel:abrir", rotulo: "Distribuir pontos", emoji: "✨", estilo: ButtonStyle.Success })] : []),
    ) : null,
  ], { anexos: [arquivo], efemera: true, modulo: "perfil" });
}

/** O "↩️ Perfil" de toda tela que abre do perfil (em perfil-botao.ts; reexportado para quem já importava daqui). */
export { botaoDoPerfil } from "./perfil-botao.ts";

export const semFicha = (usuario: string, proprio: boolean): Payload =>
  cartao("aviso", [aviso("info", proprio
    ? `Você ainda não tem ficha aprovada ${kaomoji("timido", usuario)} Crie a sua no painel de fichas.`
    : `<@${usuario}> ainda não tem ficha aprovada.`)], { efemera: true, modulo: "perfil" });

/** Tela do perfil de `usuario` (ou o aviso de que não tem ficha). `cor`: a do cargo de cor do dono (corDoMembro). */
export async function perfilDe(usuario: string, quemVe: string, cor: number = COR_PESSOAL_PADRAO): Promise<Payload> {
  const f = FICHAS.pegar(usuario);
  return f ? telaPerfil(f, cor, usuario === quemVe, quemVe) : semFicha(usuario, usuario === quemVe);
}

/** Botões do perfil. Devolve true se era nosso. */
export async function tratarPerfil(i: Interaction): Promise<boolean> {
  if (!i.isButton() || !i.customId.startsWith("perfil:")) return false;
  const [, acao, dono] = i.customId.split(":");
  // ↩️ Perfil: as telas que abrem do perfil (efêmeras) voltam a ser ele, no lugar.
  if (acao === "voltar") {
    await i.deferUpdate();
    const de = dono || i.user.id;
    await i.editReply(edicao(await perfilDe(de, i.user.id, await corDoUsuario(i.guild, de))));
    return true;
  }
  // ⚔️ Combate: o hexágono no lugar do perfil, com o ↩️ Perfil (combate-tela.ts).
  if (acao === "combate" && dono) {
    await i.deferUpdate();
    // O próprio: a ficha de luta inteira (a mesma do /combate); de outra pessoa, só o hexágono.
    const cor = await corDoUsuario(i.guild, dono);
    await i.editReply(edicao(dono === i.user.id ? (await telaFichaDeLuta(dono, cor))! : await telaCombate(dono, cor, botaoDoPerfil(dono))));
    return true;
  }
  if ((acao !== "mochila" && acao !== "patrimonio") || !dono) return true;
  const f = FICHAS.pegar(dono);
  if (!f) {
    await i.reply(semFicha(dono, dono === i.user.id));
    return true;
  }
  // No lugar, como todo botão do perfil (pedido do dono, 01/12/2026); a tela aberta tem o ↩️ Perfil.
  await i.deferUpdate();
  const opcoes = { dono: dono === i.user.id, cor: await corDoUsuario(i.guild, dono) };
  const tela = acao === "patrimonio" ? await telaPatrimonio(f, opcoes) : await telaMochila(f, mochilaDe(dono), opcoes);
  await i.editReply(edicao(tela));
  return true;
}
