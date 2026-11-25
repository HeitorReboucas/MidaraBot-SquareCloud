// Mensagens das CIDADES: a porta de cada cidade (com banner, no primeiro lugar
// dela) e o cartão de cada lugar de RP (intensidade Festa, ícone grande à direita).
import { SectionBuilder, ThumbnailBuilder } from "discord.js";
import { cartao, divisoria, rodape, secao, texto } from "../ui/container.ts";
import { DIVISORIAS, ORNAMENTOS, escolher, galhos, kaomoji, lista } from "../ui/enfeites.ts";
import { iconeAnexo } from "../ui/icone.ts";
import type { Lugar, Regiao } from "../data/cidades.ts";
import type { Payload } from "../ui/container.ts";
import type { Ctx } from "./tipos.ts";

const ORNAMENTOS_DO_LUGAR = ["sakura", "estrela", "flor", "coracao", "brilho", "fita", "nuvem", "borboleta"] as const;
const MARCADORES_DO_LUGAR = ["coracao", "flor", "fita", "estrela", "sakura"] as const;
const HUMORES = ["feliz", "fofo", "amor", "animado", "comida", "gato", "urso"] as const;

/** Porta da cidade: banner + identidade + mapa dos lugares (menções de canal). */
export function portaDaCidade(cidade: Regiao, ctx: Ctx): Payload {
  const lugares = cidade.lugares.map((l) => ctx.c(`${cidade.chave}_${l.slug}`));
  const metade = Math.ceil(lugares.length / 2);
  return cartao(cidade.chave, [
    texto(`${cidade.identidade} ${kaomoji("feliz", cidade.chave)}`),
    divisoria(),
    secao("🗺️", "Lugares da cidade", galhos(lugares.slice(0, metade), "sakura")),
    texto(galhos(lugares.slice(metade), "sakura")),
    texto(`${escolher(Object.values(DIVISORIAS), cidade.chave)}\n-# Para escrever aqui: ficha aprovada ・ ${ctx.r("ficha_aprovada")}`),
  ], { banner: cidade.chave });
}

/** Cartão do lugar: ícone grande à direita, ambientação e ideias de cena. */
export async function cartaoDoLugar(cidade: Regiao, l: Lugar): Promise<Payload> {
  const ic = await iconeAnexo(l.emoji);
  const [e, d] = ORNAMENTOS[escolher(ORNAMENTOS_DO_LUGAR, l.slug)];
  const marcador = escolher(MARCADORES_DO_LUGAR, `${l.slug}:m`);
  const humor = escolher(HUMORES, `${l.slug}:h`);

  const cabeca = new SectionBuilder()
    .addTextDisplayComponents(
      texto(`## ${e} ${l.titulo} ${d}\n-# ${l.jp} ・ ${cidade.nome} ${cidade.jp}\n${l.topico}`),
    )
    .setThumbnailAccessory(new ThumbnailBuilder().setURL(ic.url).setDescription(l.titulo));

  return cartao(cidade.chave, [
    cabeca,
    divisoria(),
    secao("🎐", "Ambiente", l.cena),
    divisoria(),
    secao("💭", "Ideias de cena", lista(l.ganchos, marcador)),
    l.vinte ? texto("🍶 **Somente personagens com 20 anos ou mais** consomem bebida alcoólica aqui (lei japonesa).") : null,
    rodape(`📍 ${cidade.nome} ・ ${l.titulo}`, humor, l.slug),
  ], { anexos: [ic.arquivo] });
}
