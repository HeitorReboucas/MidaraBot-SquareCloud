// Perfil do personagem (/perfil, 25/11/2026, pedido do dono): a ficha aprovada em IMAGEM
// (aparência + atributos) num container, com os botões 🎒 Mochila (o que carrega) e 💎 Patrimônio
// (dinheiro, imóveis, veículos e experiência: src/sistemas/patrimonio.ts). Tudo na cor do cargo de cor do dono
// da ficha (src/sistemas/cor-pessoal.ts): a barra do container e a imagem.
//
// IDs dos botões: perfil:mochila:<usuário dono da ficha> | perfil:patrimonio:<usuário dono da ficha>

import { ondeEsta, veiculosDe } from "./viagem.ts";
import { botaoDoVeiculo } from "./viagem-telas.ts";
import { AttachmentBuilder, ButtonStyle, MessageFlags, type Interaction } from "discord.js";
import { cidadePorChave } from "../data/cidades.ts";
import { ATRIBUTOS, racaPorChave } from "../data/racas.ts";
import { aviso, botao, cartao, COR, divisoria, edicao, imagem, linha, progresso, rodape, texto, type Payload } from "../ui/container.ts";
import { kaomoji, ornar } from "../ui/enfeites.ts";
import { desenharFicha } from "../ui/ficha-imagem.ts";
import { caminhoDaImagem, FICHAS } from "./ficha/dados.ts";
import { generoEmTexto, type Ficha } from "./ficha/regras.ts";
import { mochilaDe, telaMochila } from "./mochila.ts";
import { EMOJI_PATRIMONIO, telaPatrimonio } from "./patrimonio.ts";
import { necessidadesDe, textoDasNecessidades } from "./necessidades.ts";
import { NIVEL_MAX, nivelDe, pontosLivres, progressoDe, tituloDe } from "./progresso.ts";

import { corDoUsuario } from "./cor-pessoal.ts";
export { corDoMembro } from "./cor-pessoal.ts";

/** A imagem da ficha (PNG), na cor do cargo de cor do dono. */
export function imagemDaFicha(f: Ficha, cor: number = COR.personagens): Promise<Buffer> {
  const raca = racaPorChave(f.raca);
  const cidade = cidadePorChave(f.cidade);
  return desenharFicha({
    nome: f.nome,
    sub: [raca?.nome, generoEmTexto(f), `${f.idade} anos`, cidade.nome].filter(Boolean).join(" ・ "),
    foto: caminhoDaImagem(f.aparencia),
    emojiSemFoto: raca?.emoji ?? "🌸",
    atributos: ATRIBUTOS.map((at) => ({ nome: at.nome, emoji: at.emoji, atual: f.atributos[at.chave], maximo: f.potencial[at.chave] })),
    cor,
  });
}

/** Nível, título e a barra de XP (src/sistemas/progresso.ts). */
function blocoDoNivel(f: Ficha): string {
  const p = progressoDe(f.usuario);
  const { nivel, noNivel, precisa } = nivelDe(p.xp);
  const t = tituloDe(nivel);
  const livres = pontosLivres(p);
  return [
    `🌟 **Nível ${nivel}** ・ ${t.emoji} ${t.nome}`,
    nivel === NIVEL_MAX ? "-# Nível máximo!" : `-# ${progresso(noNivel, precisa)} XP`,
    livres ? `✨ **${livres}** ponto(s) de atributo para distribuir` : null,
  ].filter(Boolean).join("\n");
}

export async function telaPerfil(f: Ficha, cor: number = COR.personagens, dono = false): Promise<Payload> {
  const arquivo = new AttachmentBuilder(await imagemDaFicha(f, cor), { name: "perfil.png" });
  const cidade = cidadePorChave(f.cidade);
  return cartao(cor, [
    texto(`## ${ornar(f.nome, "fita")}\n-# ${cidade.emoji} mora em ${cidade.nome} ・ <@${f.usuario}>`),
    imagem("attachment://perfil.png", `Ficha de ${f.nome}`),
    rodape("Barras: atributo atual / potencial (o máximo que ele alcança)", "fofo", f.usuario),
    divisoria(),
    // Fome e sede (src/sistemas/necessidades.ts): comer e beber pela mochila.
    texto(`${ondeEsta(f.usuario)}\n${textoDasNecessidades(necessidadesDe(f.usuario))}`),
    divisoria(),
    texto(blocoDoNivel(f)),
    divisoria(),
    linha(
      botao({ id: `perfil:mochila:${f.usuario}`, rotulo: "Mochila", emoji: "🎒", estilo: ButtonStyle.Primary }),
      botao({ id: `perfil:patrimonio:${f.usuario}`, rotulo: "Patrimônio", emoji: EMOJI_PATRIMONIO, estilo: ButtonStyle.Primary }),
      // Banco, trabalho e lojas ficam só no /celular (MiBank, MidaraJobs, MidaraMarket): pedido do dono, 25/11/2026.
      ...(dono && veiculosDe(f.usuario).length ? [botaoDoVeiculo()] : []),
      ...(dono && pontosLivres(progressoDe(f.usuario)) ? [botao({ id: "nivel:abrir", rotulo: "Distribuir pontos", emoji: "✨", estilo: ButtonStyle.Success })] : []),
    ),
  ], { anexos: [arquivo], efemera: true, modulo: "perfil" });
}

export const semFicha = (usuario: string, proprio: boolean): Payload =>
  cartao("aviso", [aviso("info", proprio
    ? `Você ainda não tem ficha aprovada ${kaomoji("timido", usuario)} Crie a sua no painel de fichas.`
    : `<@${usuario}> ainda não tem ficha aprovada.`)], { efemera: true, modulo: "perfil" });

/** Tela do perfil de `usuario` (ou o aviso de que não tem ficha). `cor`: a do cargo de cor do dono (corDoMembro). */
export async function perfilDe(usuario: string, quemVe: string, cor: number = COR.personagens): Promise<Payload> {
  const f = FICHAS.pegar(usuario);
  return f ? telaPerfil(f, cor, usuario === quemVe) : semFicha(usuario, usuario === quemVe);
}

/** Botões do perfil. Devolve true se era nosso. */
export async function tratarPerfil(i: Interaction): Promise<boolean> {
  if (!i.isButton() || !i.customId.startsWith("perfil:")) return false;
  const [, acao, dono] = i.customId.split(":");
  if ((acao !== "mochila" && acao !== "patrimonio") || !dono) return true;
  const f = FICHAS.pegar(dono);
  if (!f) {
    await i.reply(semFicha(dono, dono === i.user.id));
    return true;
  }
  await i.deferReply({ flags: MessageFlags.Ephemeral }); // o banner leva um instante
  const opcoes = { dono: dono === i.user.id, cor: await corDoUsuario(i.guild, dono) };
  const tela = acao === "patrimonio" ? await telaPatrimonio(f, opcoes) : await telaMochila(f, mochilaDe(dono), opcoes);
  await i.editReply(edicao(tela, { trocarAnexos: false }));
  return true;
}
