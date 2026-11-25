// Perfil do personagem (/perfil, 25/11/2026, pedido do dono): a ficha aprovada em IMAGEM
// (aparência + atributos) num container, com o botão 🎒 Mochila.
//
// ID do botão: perfil:mochila:<usuário dono da ficha>

import { AttachmentBuilder, ButtonStyle, type GuildMember, type Interaction } from "discord.js";
import { CORES } from "../data/cargos.ts";
import { lerEstado } from "../data/estado.ts";
import { cidadePorChave } from "../data/cidades.ts";
import { ATRIBUTOS, racaPorChave } from "../data/racas.ts";
import { aviso, botao, cartao, COR, divisoria, imagem, linha, rodape, texto, type Payload } from "../ui/container.ts";
import { kaomoji, ornar } from "../ui/enfeites.ts";
import { desenharFicha } from "../ui/ficha-imagem.ts";
import { caminhoDaImagem, FICHAS } from "./ficha/dados.ts";
import type { Ficha } from "./ficha/regras.ts";
import { mochilaDe, telaMochila } from "./mochila.ts";
import { necessidadesDe, textoDasNecessidades } from "./necessidades.ts";

/**
 * Cor do cargo de COR da pessoa (as 24 cores de nome, src/data/cargos.ts), para tingir a imagem
 * do perfil (pedido do dono, 25/11/2026). Sem cargo de cor: o rosa dos personagens.
 */
export function corDoMembro(membro: GuildMember | null | undefined): number {
  if (!membro) return COR.personagens;
  const ids = lerEstado().cargos;
  return CORES.find((c) => ids[c.chave] && membro.roles.cache.has(ids[c.chave]!))?.hex ?? COR.personagens;
}

/** A imagem da ficha (PNG), na cor do cargo de cor do dono. */
export function imagemDaFicha(f: Ficha, cor: number = COR.personagens): Promise<Buffer> {
  const raca = racaPorChave(f.raca);
  const cidade = cidadePorChave(f.cidade);
  return desenharFicha({
    nome: f.nome,
    sub: [raca?.nome, `${f.idade} anos`, cidade.nome].filter(Boolean).join(" ・ "),
    foto: caminhoDaImagem(f.aparencia),
    emojiSemFoto: raca?.emoji ?? "🌸",
    atributos: ATRIBUTOS.map((at) => ({ nome: at.nome, emoji: at.emoji, atual: f.atributos[at.chave], maximo: f.potencial[at.chave] })),
    cor,
  });
}

export async function telaPerfil(f: Ficha, cor: number = COR.personagens): Promise<Payload> {
  const arquivo = new AttachmentBuilder(await imagemDaFicha(f, cor), { name: "perfil.png" });
  const cidade = cidadePorChave(f.cidade);
  return cartao("personagens", [
    texto(`## ${ornar(f.nome, "fita")}\n-# ${cidade.emoji} mora em ${cidade.nome} ・ <@${f.usuario}>`),
    imagem("attachment://perfil.png", `Ficha de ${f.nome}`),
    rodape("Barras: atributo atual / potencial (o máximo que ele alcança)", "fofo", f.usuario),
    divisoria(),
    // Fome e sede (src/sistemas/necessidades.ts): comer e beber pela mochila.
    texto(textoDasNecessidades(necessidadesDe(f.usuario))),
    divisoria(),
    linha(botao({ id: `perfil:mochila:${f.usuario}`, rotulo: "Mochila", emoji: "🎒", estilo: ButtonStyle.Primary })),
  ], { anexos: [arquivo], efemera: true });
}

export const semFicha = (usuario: string, proprio: boolean): Payload =>
  cartao("aviso", [aviso("info", proprio
    ? `Você ainda não tem ficha aprovada ${kaomoji("timido", usuario)} Crie a sua no painel de fichas.`
    : `<@${usuario}> ainda não tem ficha aprovada.`)], { efemera: true });

/** Tela do perfil de `usuario` (ou o aviso de que não tem ficha). `cor`: a do cargo de cor do dono (corDoMembro). */
export async function perfilDe(usuario: string, quemVe: string, cor: number = COR.personagens): Promise<Payload> {
  const f = FICHAS.pegar(usuario);
  return f ? telaPerfil(f, cor) : semFicha(usuario, usuario === quemVe);
}

/** Botões do perfil. Devolve true se era nosso. */
export async function tratarPerfil(i: Interaction): Promise<boolean> {
  if (!i.isButton() || !i.customId.startsWith("perfil:")) return false;
  const [, acao, dono] = i.customId.split(":");
  if (acao !== "mochila" || !dono) return true;
  const f = FICHAS.pegar(dono);
  await i.reply(f ? await telaMochila(f, mochilaDe(dono), { dono: dono === i.user.id }) : semFicha(dono, dono === i.user.id));
  return true;
}
