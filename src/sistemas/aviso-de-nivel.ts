// 🎉 AVISO DE "SUBIU DE NÍVEL" (pedido do dono, 27/11/2026: "o aviso de subiu de nível que só a pessoa vê").
//
// O XP vem do RP escrito no canal, e mensagem de canal não é interação: o Discord não deixa o bot responder ali algo que só
// a pessoa veja. Então o aviso sai na PRÓXIMA interação dela (qualquer comando ou botão): uma mensagem efêmera a mais, com a
// medalha (src/ui/pontos-imagem.ts), o que veio junto (pontos, título, vida) e o botão de distribuir os pontos.
// `Progresso.nivelVisto` guarda o último nível já avisado: uma vez por subida. Quem nunca teve o campo começa no nível de
// agora (sem aviso atrasado para todo mundo quando isso entrou). Nível que desceu (equipe) só acompanha, sem aviso.

import { ButtonStyle, type Interaction } from "discord.js";
import { AttachmentBuilder } from "discord.js";
import { botao, cartao, imagem, linha, type Payload } from "../ui/container.ts";
import { desenharSubiuDeNivel } from "../ui/pontos-imagem.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { FICHAS } from "./ficha/dados.ts";
import { vidaMaxima } from "./necessidades.ts";
import { NIVEL_MAX, PROGRESSO, nivelDe, pontosLivres, pontosNoNivel, progressoDe, tituloDe } from "./progresso.ts";

/** A subida que falta avisar ({ de, para }), ou null. Na primeira vez (sem `nivelVisto`) só marca o nível de agora. */
export function subidaPendente(u: string): { de: number; para: number } | null {
  if (!FICHAS.pegar(u)) return null;
  const p = PROGRESSO.pegar(u);
  if (!p) return null;
  const nivel = nivelDe(p.xp).nivel;
  if (p.nivelVisto === undefined || nivel < p.nivelVisto) {
    PROGRESSO.gravar(u, { ...p, nivelVisto: nivel });
    return null;
  }
  return nivel > p.nivelVisto ? { de: p.nivelVisto, para: nivel } : null;
}

export function marcarNivelVisto(u: string, nivel: number): void {
  const p = progressoDe(u);
  PROGRESSO.gravar(u, { ...p, nivelVisto: nivel });
}

/** O cartão do aviso (imagem + botão de distribuir os pontos, se houver). */
export async function telaSubiuDeNivel(u: string, de: number, cor: number): Promise<Payload> {
  const f = FICHAS.pegar(u)!;
  const p = progressoDe(u);
  const n = nivelDe(p.xp);
  const t = tituloDe(n.nivel);
  const livres = pontosLivres(p, u);
  // Pelo Destino dela (Prodígio: 1 ponto a cada 2 níveis).
  const ganhosDePonto = pontosNoNivel(n.nivel, u) - pontosNoNivel(de, u);
  const tituloAntes = tituloDe(de);
  const vida = vidaMaxima(f.atributos.corpo, n.nivel) - vidaMaxima(f.atributos.corpo, de);
  const niveis = n.nivel - de;
  const ganhos = [
    ...(ganhosDePonto > 0 ? [{ emoji: "✨", forte: `+${ganhosDePonto} ponto${ganhosDePonto > 1 ? "s" : ""} de atributo`, resto: `${livres} para distribuir`, destaque: true }] : []),
    ...(t.nome !== tituloAntes.nome ? [{ emoji: t.emoji, forte: `Título novo: ${t.nome}`, resto: `era ${tituloAntes.nome}` }] : []),
    ...(vida > 0 ? [{ emoji: "❤️", forte: `+${vida} de vida máxima`, resto: niveis > 1 ? `${niveis} níveis de uma vez` : "a cada nível" }] : []),
    n.nivel >= NIVEL_MAX
      ? { emoji: "👑", forte: "Nível máximo!", resto: "não tem mais para onde subir" }
      : { emoji: "🌟", forte: `Faltam ${(n.precisa - n.noNivel).toLocaleString("pt-BR")} XP`, resto: `para o nível ${n.nivel + 1}` },
  ];
  const img = await desenharSubiuDeNivel(cor, {
    nome: f.nome, de,
    nivel: { nivel: n.nivel, titulo: t.nome, emoji: t.emoji, noNivel: n.noNivel, precisa: n.precisa, maximo: n.nivel >= NIVEL_MAX },
    deuPonto: pontosNoNivel(n.nivel, u) > pontosNoNivel(n.nivel - 1, u),
    livres, ganhos,
  });
  return cartao(cor, [
    imagem("attachment://nivel.webp", `${f.nome} subiu do nível ${de} para o ${n.nivel}. ${ganhos.map((g) => `${g.forte} (${g.resto})`).join(", ")}`),
    livres ? linha(botao({ id: "nivel:abrir", rotulo: "Distribuir pontos", emoji: "✨", estilo: ButtonStyle.Success })) : null,
  ], { anexos: [new AttachmentBuilder(img, { name: "nivel.webp" })], efemera: true, modulo: "perfil" });
}

/**
 * Depois de tratar uma interação: se a pessoa subiu de nível desde o último aviso, manda o aviso como efêmera a mais.
 * Só quando a interação já foi respondida com mensagem (comando ou clique); formulário aberto e autocompletar ficam de fora.
 */
export async function avisarSubidaDeNivel(i: Interaction): Promise<void> {
  if (!i.isRepliable() || !(i.deferred || i.replied) || !i.inGuild()) return;
  if (i.isButton() && i.customId === "nivel:abrir") return; // já está indo distribuir os pontos
  const s = subidaPendente(i.user.id);
  if (!s) return;
  marcarNivelVisto(i.user.id, s.para); // antes de mandar: dois cliques seguidos não avisam duas vezes
  try {
    const cor = await corDoUsuario(i.guild, i.user.id);
    await i.followUp(await telaSubiuDeNivel(i.user.id, s.de, cor));
  } catch (e) {
    marcarNivelVisto(i.user.id, s.de); // não deu (ex.: a interação abriu um formulário): fica para a próxima
    console.error("Aviso de nível:", (e as Error).message);
  }
}
