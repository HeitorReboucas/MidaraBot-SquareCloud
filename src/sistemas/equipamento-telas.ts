// 🗡️ A tela do EQUIPAMENTO (fase 5), aberta da ficha de luta (`/combate` sem ninguém). Regras em equipamento.ts.
// IDs: eqp:v (a tela) ・ eqp:e (menu equipar) ・ eqp:t (menu tirar) ・ eqp:c (menu consertar) ・ eqp:l (prova da licença)
// ・ eqp:d (menu da Delegacia) ・ eqp:i (menu do mercado ilegal). ↩️ Combate = mag:c.

import { AttachmentBuilder, ButtonStyle, type Interaction } from "discord.js";
import { DA_DELEGACIA, EQUIPAMENTOS, ESPACOS, LICENCA, MERCADO_ILEGAL, baseDaArma, durabilidadeDe, type EspacoDeEquipamento } from "../data/equipamento.ts";
import { TIERS_DE_ACESSORIO, itemPorId } from "../data/itens.ts";
import { desenharCartas } from "../ui/cartas-imagem.ts";
import { RARIDADE, type RaridadeNaGrade } from "../ui/mochila-imagem.ts";
import { COR, aviso, botao, cartao, edicao, imagem, linha, menu, texto, type Payload } from "../ui/container.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import {
  achouOMercado, apreendidoAte, comprarIlegal, comprarNaDelegacia, consertar, desequipar, equipadoDe, equipar, estoqueIlegal,
  podeTirarLicenca, precoDoConserto, precoIlegal, restante, temLicenca, LICENCAS,
} from "./equipamento.ts";
import { FICHAS } from "./ficha/dados.ts";
import { iniciarPartida } from "./minigames/motor.ts";
import { telaDoMinigame } from "./minigames/tela.ts";
import { ienes, mochilaDe } from "./mochila.ts";
import { estaNaCidade } from "./viagem.ts";

const nome = (id: string) => `${itemPorId(id)?.emoji ?? "rp:eqp_katana"} ${itemPorId(id)?.nome ?? id}`;

function detalhe(id: string): string {
  const e = EQUIPAMENTOS[id]!;
  return [
    e.pa ? `${e.pa} PA` : null, e.base ? `base ${e.base}${e.tiro ? " fixa" : ""}` : null, e.alcance && e.alcance > 1 ? `alcance ${e.alcance}` : null,
    e.soco ? `+${e.soco} nos socos` : null, e.choque ? `+${e.choque} Defesa ao bloquear, +1 PA na arma` : null,
    e.reducao?.fisico ? `−${e.reducao.fisico} físico` : null, e.reducao?.tiro ? `−${e.reducao.tiro} tiro` : null, e.reducao?.magia ? `−${e.reducao.magia} magia` : null,
    e.esquiva ? `${e.esquiva} Esquiva` : null, e.sangra ? "pode causar Sangrando" : null, e.licenca ? "🪪 licença" : null,
  ].filter(Boolean).join(" ・ ");
}

/** Cada número da peça numa linha curta (o cartão da imagem). */
function linhasDa(id: string): string[] {
  const e = EQUIPAMENTOS[id]!;
  return [
    e.pa ? `⚔️ ${e.pa} PA ・ base ${baseDaArma(id)}${e.tiro ? " (dano fixo)" : ""}${e.alcance && e.alcance > 1 ? ` ・ ${e.alcance} casas` : ""}` : null,
    e.soco ? `👊 +${e.soco} nos socos e técnicas de soco` : null,
    e.choque ? `🛡️ +${e.choque} Defesa ao bloquear ・ +1 PA na arma` : null,
    e.reducao ? `🔰 Reduz: ${[e.reducao.fisico ? `${e.reducao.fisico} físico` : null, e.reducao.tiro ? `${e.reducao.tiro} tiro` : null, e.reducao.magia ? `${e.reducao.magia} magia` : null].filter(Boolean).join(", ")}` : null,
    e.esquiva ? `💨 ${e.esquiva} na Esquiva` : null,
    e.sangra ? "🩸 Pode causar Sangrando" : null,
    e.perdePorCasa ? `📉 −${e.perdePorCasa} de base por casa de distância` : null,
    e.karate ? `🥋 +${e.karate} no acerto com Karatê` : null,
    e.licenca ? "🪪 Precisa de licença" : null,
  ].filter((x): x is string => !!x);
}

export async function telaEquipamento(u: string, cor: number, recado?: { tipo: "sucesso" | "erro" | "aviso" | "info"; frase: string }): Promise<Payload> {
  const e = equipadoDe(u);
  const agora = Date.now();
  const mochila = mochilaDe(u).itens.filter((x) => x.id && EQUIPAMENTOS[x.id]);
  const gastos = Object.keys(e.desgaste).filter((id) => (e.desgaste[id] ?? 0) > 0 && mochila.some((x) => x.id === id));
  const lic = LICENCAS.pegar(u);
  const emOsaka = estaNaCidade(u, LICENCA.cidade);
  const estoque = achouOMercado(u) && estaNaCidade(u, MERCADO_ILEGAL.cidade) ? estoqueIlegal(agora) : null;
  const caixas = mochila.find((x) => x.id === "municao")?.qtd ?? 0;
  const png = await desenharCartas(cor, {
    emoji: "rp:eqp_katana", titulo: `Equipamento de ${FICHAS.pegar(u)?.nome ?? "você"}`,
    sub: "a peça continua na mochila ・ cada golpe gasta 1 de durabilidade ・ quebrada não entra na luta",
    chips: [{ emoji: "🔩", texto: `${e.balas} balas + ${caixas} caixa${caixas === 1 ? "" : "s"}` }, { emoji: "🪪", texto: temLicenca(u, agora) ? "Com licença" : "Sem licença" }],
    colunas: 3,
    cartas: (Object.keys(ESPACOS) as EspacoDeEquipamento[]).map((k) => {
      const id = e[k];
      if (!id) return { emoji: ESPACOS[k].emoji, titulo: "Vazio", sub: ESPACOS[k].nome, apagada: true, linhas: ["Equipe pelo menu abaixo"] };
      const it = itemPorId(id);
      const tier = TIERS_DE_ACESSORIO[EQUIPAMENTOS[id]!.tier];
      const r = restante(e, id), max = durabilidadeDe(id);
      const quebrada = r === 0;
      return {
        emoji: it?.emoji ?? ESPACOS[k].emoji, titulo: it?.nome ?? id, sub: ESPACOS[k].nome,
        faixa: quebrada ? { texto: "Quebrada", cor: "#C2415B" } : { texto: `${tier.marca} ${tier.nome}`, cor: RARIDADE[tier.raridade as RaridadeNaGrade].borda },
        linhas: linhasDa(id),
        barra: { rotulo: "Durabilidade", valor: `${r}/${max}`, fracao: r / max, cor: r / max > 0.5 ? "#3F9A62" : r / max > 0.2 ? "#D9962B" : "#C2415B" },
      };
    }),
    rodape: [
      temLicenca(u, agora) ? `🪪 Licença de arma até ${new Date(lic?.ate ?? agora).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}`
        : apreendidoAte(u, agora) ? `🚨 Arma apreendida: ficha limpa em ${new Date(apreendidoAte(u, agora)).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}`
        : `🪪 Sem licença: arma de fogo arrisca apreensão (prova na Delegacia de Namba, Osaka, ${ienes(LICENCA.preco)})`,
      ...(estoque ? ["🕶️ Você conhece o mercado ilegal do Shinsekai: compra em dinheiro vivo, sem perguntas"] : []),
    ],
  });
  return cartao(COR.combate, [
    ...(recado ? [aviso(recado.tipo, recado.frase)] : []),
    imagem("attachment://equipamento.webp", "Equipamento"),
    ...(mochila.length ? [menu("eqp:e", "🎒 Equipar um item da mochila", mochila.slice(0, 25).map((x) => ({
      valor: x.id!, rotulo: x.nome.slice(0, 100), emoji: x.emoji, descricao: `${ESPACOS[EQUIPAMENTOS[x.id!]!.espaco].nome} ・ ${detalhe(x.id!)}`.slice(0, 100),
    })))] : [texto("-# 🎒 Nenhum equipamento na mochila: o Shopping, a 🏋️ Academia e a 💎 Galeria Midōsuji vendem.")]),
    ...(gastos.length ? [menu("eqp:c", "🔧 Consertar (pela conta)", gastos.slice(0, 25).map((id) => ({
      valor: id, rotulo: `${itemPorId(id)?.nome ?? id}: ${ienes(precoDoConserto(e, id))}`.slice(0, 100), emoji: itemPorId(id)?.emoji, descricao: `${restante(e, id)}/${durabilidadeDe(id)} de durabilidade`,
    })))] : []),
    ...(temLicenca(u, agora) && emOsaka ? [menu("eqp:d", "🚓 Comprar na Delegacia (pela conta)", DA_DELEGACIA.map((id) => ({
      valor: id, rotulo: `${itemPorId(id)!.nome}: ${ienes(itemPorId(id)!.preco ?? 0)}`, emoji: itemPorId(id)!.emoji,
    })))] : []),
    ...(estoque ? [menu("eqp:i", "🕶️ Mercado ilegal (dinheiro vivo)", MERCADO_ILEGAL.itens.map((id) => ({
      valor: id, rotulo: `${itemPorId(id)!.nome}: ${ienes(precoIlegal(id))}`, emoji: itemPorId(id)!.emoji, descricao: estoque[id] ? `${estoque[id]} hoje` : "acabou por hoje",
    })))] : []),
    ...((Object.keys(ESPACOS) as EspacoDeEquipamento[]).some((k) => e[k]) ? [linha(
      ...(Object.keys(ESPACOS) as EspacoDeEquipamento[]).filter((k) => e[k]).map((k) => botao({ id: `eqp:t:${k}`, rotulo: `Tirar ${itemPorId(e[k])?.nome ?? ESPACOS[k].nome}`.slice(0, 40), emoji: ESPACOS[k].emoji })),
    )] : []),
    linha(
      ...(!temLicenca(u, agora) ? [botao({ id: "eqp:l", rotulo: `Prova da licença (${ienes(LICENCA.preco)})`, emoji: "🪪", estilo: ButtonStyle.Primary, desativado: !!podeTirarLicenca(u, agora) })] : []),
      botao({ id: "mag:c", rotulo: "Ficha de luta", emoji: "↩️" }),
    ),
  ], { anexos: [new AttachmentBuilder(png, { name: "equipamento.webp" })], efemera: true, modulo: "combate" });
}

export async function tratarEquipamento(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("eqp:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu())) return true;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) return void (await i.reply(cartao("aviso", [aviso("bloqueio", "Você ainda não tem personagem aprovado.")], { efemera: true }))), true;
  const [, acao, a1] = id.split(":");
  const valor = i.isStringSelectMenu() ? i.values[0]! : "";
  await i.deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const tela = async (recado?: Parameters<typeof telaEquipamento>[2]) => i.editReply(edicao(await telaEquipamento(u, cor, recado)));
  const fim = (r: { ok: true } | { ok: false; erro: string }, frase: string) => tela(r.ok ? { tipo: "sucesso", frase } : { tipo: "erro", frase: r.erro });
  switch (acao) {
    case "v": await tela(); return true;
    case "e": { const r = equipar(u, valor); await fim(r, `${nome(valor)} equipado(a).`); return true; }
    case "t": desequipar(u, a1 as EspacoDeEquipamento); await tela({ tipo: "sucesso", frase: "Tirado(a)." }); return true;
    case "c": { const r = consertar(u, valor); await fim(r, r.ok ? `🔧 ${nome(valor)} consertado(a) por ${ienes(r.pago)}.` : ""); return true; }
    case "d": { const r = comprarNaDelegacia(u, valor); await fim(r, r.ok ? `🚓 ${nome(valor)} comprado(a) por ${ienes(r.preco)}.` : ""); return true; }
    case "i": { const r = comprarIlegal(u, valor); await fim(r, r.ok ? `🕶️ ${nome(valor)} comprado(a) por ${ienes(r.preco)}, sem perguntas.` : ""); return true; }
    case "l": {
      const nao = podeTirarLicenca(u);
      if (nao) return void (await tela({ tipo: "erro", frase: nao })), true;
      const p = iniciarPartida(u, LICENCA.empresa, "licenca");
      if (!p) return void (await tela({ tipo: "erro", frase: "A prova não abriu agora." })), true;
      await i.editReply(edicao(await telaDoMinigame(p, cor)));
      return true;
    }
  }
  return true;
}
