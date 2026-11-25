// Perfil do personagem (/perfil, 25/11/2026, pedido do dono): a ficha aprovada em IMAGEM
// (aparência + atributos) num container, com o botão 🎒 Mochila e um menu para ver o perfil de
// outra pessoa (o comando não tem opções: tudo pela tela, pedido do dono).
//
// IDs: perfil:mochila:<usuário dono da ficha> (botão) | perfil:ver (menu de pessoa)

import { AttachmentBuilder, ButtonStyle, type Interaction } from "discord.js";
import { cidadePorChave } from "../data/cidades.ts";
import { ATRIBUTOS, racaPorChave } from "../data/racas.ts";
import { aviso, botao, cartao, COR, divisoria, edicao, imagem, linha, menuDePessoa, rodape, texto, type Payload } from "../ui/container.ts";
import { kaomoji, ornar } from "../ui/enfeites.ts";
import { desenharFicha } from "../ui/ficha-imagem.ts";
import { caminhoDaImagem, FICHAS } from "./ficha/dados.ts";
import type { Ficha } from "./ficha/regras.ts";
import { mochilaDe, telaMochila } from "./mochila.ts";

/** A imagem da ficha (PNG). */
export function imagemDaFicha(f: Ficha): Promise<Buffer> {
  const raca = racaPorChave(f.raca);
  const cidade = cidadePorChave(f.cidade);
  return desenharFicha({
    nome: f.nome,
    sub: [raca?.nome, `${f.idade} anos`, cidade.nome].filter(Boolean).join(" ・ "),
    foto: caminhoDaImagem(f.aparencia),
    emojiSemFoto: raca?.emoji ?? "🌸",
    atributos: ATRIBUTOS.map((at) => ({ nome: at.nome, emoji: at.emoji, atual: f.atributos[at.chave], maximo: f.potencial[at.chave] })),
    cor: COR.personagens,
  });
}

export async function telaPerfil(f: Ficha): Promise<Payload> {
  const arquivo = new AttachmentBuilder(await imagemDaFicha(f), { name: "perfil.png" });
  const cidade = cidadePorChave(f.cidade);
  return cartao("personagens", [
    texto(`## ${ornar(f.nome, "fita")}\n-# ${cidade.emoji} mora em ${cidade.nome} ・ <@${f.usuario}>`),
    imagem("attachment://perfil.png", `Ficha de ${f.nome}`),
    rodape("Barras: atributo atual / potencial (o máximo que ele alcança)", "fofo", f.usuario),
    divisoria(),
    linha(botao({ id: `perfil:mochila:${f.usuario}`, rotulo: "Mochila", emoji: "🎒", estilo: ButtonStyle.Primary })),
    menuDePessoa("perfil:ver", "👤 Ver o perfil de outra pessoa"),
  ], { anexos: [arquivo], efemera: true });
}

/** Sem ficha aprovada: o aviso, e o menu para ver o perfil de outra pessoa. */
export const semFicha = (usuario: string, proprio: boolean): Payload =>
  cartao("aviso", [
    aviso("info", proprio
      ? `Você ainda não tem ficha aprovada ${kaomoji("timido", usuario)} Crie a sua no painel de fichas.`
      : `<@${usuario}> ainda não tem ficha aprovada.`),
    divisoria(),
    menuDePessoa("perfil:ver", "👤 Ver o perfil de outra pessoa"),
  ], { efemera: true });

/** Tela do perfil de `usuario` (ou o aviso de que não tem ficha). */
export async function perfilDe(usuario: string, quemVe: string): Promise<Payload> {
  const f = FICHAS.pegar(usuario);
  return f ? telaPerfil(f) : semFicha(usuario, usuario === quemVe);
}

/** Botões e menu do perfil. Devolve true se era nosso. */
export async function tratarPerfil(i: Interaction): Promise<boolean> {
  if (i.isUserSelectMenu() && i.customId === "perfil:ver") {
    await i.deferUpdate(); // desenhar a imagem leva um instante
    await i.editReply(edicao(await perfilDe(i.values[0]!, i.user.id)));
    return true;
  }
  if (!i.isButton() || !i.customId.startsWith("perfil:")) return false;
  const [, acao, dono] = i.customId.split(":");
  if (acao !== "mochila" || !dono) return true;
  const f = FICHAS.pegar(dono);
  await i.reply(f ? telaMochila(f, mochilaDe(dono), { dono: dono === i.user.id }) : semFicha(dono, dono === i.user.id));
  return true;
}
