// 🗡️ A tela do EQUIPAMENTO (fase 5), aberta da ficha de luta (`/combate` sem ninguém). Regras em equipamento.ts.
// IDs: eqp:v (a tela) ・ eqp:e (menu equipar) ・ eqp:t (menu tirar) ・ eqp:c (menu consertar) ・ eqp:l (prova da licença)
// ・ eqp:d (menu da Delegacia) ・ eqp:i (menu do mercado ilegal). ↩️ Combate = mag:c.

import { ButtonStyle, type Interaction } from "discord.js";
import { DA_DELEGACIA, EQUIPAMENTOS, ESPACOS, LICENCA, MERCADO_ILEGAL, durabilidadeDe, type EspacoDeEquipamento } from "../data/equipamento.ts";
import { itemPorId } from "../data/itens.ts";
import { COR, aviso, botao, cartao, edicao, linha, menu, texto, type Payload } from "../ui/container.ts";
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

const nome = (id: string) => `${itemPorId(id)?.emoji ?? "🗡️"} ${itemPorId(id)?.nome ?? id}`;
const data = (ms: number) => `<t:${Math.floor(ms / 1000)}:d>`;

function detalhe(id: string): string {
  const e = EQUIPAMENTOS[id]!;
  return [
    e.pa ? `${e.pa} PA` : null, e.base ? `base ${e.base}${e.tiro ? " fixa" : ""}` : null, e.alcance && e.alcance > 1 ? `alcance ${e.alcance}` : null,
    e.soco ? `+${e.soco} nos socos` : null, e.choque ? `+${e.choque} Defesa ao bloquear, +1 PA na arma` : null,
    e.reducao?.fisico ? `−${e.reducao.fisico} físico` : null, e.reducao?.tiro ? `−${e.reducao.tiro} tiro` : null, e.reducao?.magia ? `−${e.reducao.magia} magia` : null,
    e.esquiva ? `${e.esquiva} Esquiva` : null, e.sangra ? "pode causar Sangrando" : null, e.licenca ? "🪪 licença" : null,
  ].filter(Boolean).join(" ・ ");
}

export function telaEquipamento(u: string, recado?: { tipo: "sucesso" | "erro" | "aviso" | "info"; frase: string }): Payload {
  const e = equipadoDe(u);
  const agora = Date.now();
  const mochila = mochilaDe(u).itens.filter((x) => x.id && EQUIPAMENTOS[x.id]);
  const gastos = Object.keys(e.desgaste).filter((id) => (e.desgaste[id] ?? 0) > 0 && mochila.some((x) => x.id === id));
  const lic = LICENCAS.pegar(u);
  const emOsaka = estaNaCidade(u, LICENCA.cidade);
  const linhaLic = temLicenca(u, agora) ? `🪪 Licença de arma até ${data(lic?.ate ?? agora)}`
    : apreendidoAte(u, agora) ? `🚨 Sem licença: arma apreendida, ficha limpa em ${data(apreendidoAte(u, agora))}`
    : `🪪 Sem licença de arma (prova na 🚓 Delegacia de Namba, Osaka, ${ienes(LICENCA.preco)})`;
  const estoque = achouOMercado(u) && estaNaCidade(u, MERCADO_ILEGAL.cidade) ? estoqueIlegal(agora) : null;
  return cartao(COR.combate, [
    ...(recado ? [aviso(recado.tipo, recado.frase)] : []),
    texto([
      "## 🗡️ Equipamento",
      ...(Object.keys(ESPACOS) as EspacoDeEquipamento[]).map((k) => {
        const id = e[k];
        if (!id) return `${ESPACOS[k].emoji} **${ESPACOS[k].nome}**: vazio`;
        const r = restante(e, id);
        return `${ESPACOS[k].emoji} **${ESPACOS[k].nome}**: ${nome(id)} ・ 🔧 ${r}/${durabilidadeDe(id)}${r === 0 ? " **QUEBRADA**" : ""}\n-# ${detalhe(id)}`;
      }),
      `🔩 Balas soltas: **${e.balas}** (+ ${mochila.find((x) => x.id === "municao")?.qtd ?? 0} caixa(s) na mochila)`,
      linhaLic,
      "-# A peça continua na mochila. Cada golpe com a arma gasta 1 de durabilidade; cada golpe recebido, 1 da armadura. Quebrada não entra na luta.",
    ].join("\n")),
    ...(mochila.length ? [menu("eqp:e", "Equipar um item da mochila", mochila.slice(0, 25).map((x) => ({
      valor: x.id!, rotulo: x.nome.slice(0, 100), emoji: x.emoji, descricao: `${ESPACOS[EQUIPAMENTOS[x.id!]!.espaco].nome} ・ ${detalhe(x.id!)}`.slice(0, 100),
    })))] : [texto("-# Nenhum equipamento na mochila: Shopping, 🏋️ Academia e 💎 Galeria Midōsuji vendem.")]),
    ...(gastos.length ? [menu("eqp:c", "🔧 Consertar (pela conta)", gastos.slice(0, 25).map((id) => ({
      valor: id, rotulo: `${itemPorId(id)?.nome ?? id}: ${ienes(precoDoConserto(e, id))}`.slice(0, 100), emoji: itemPorId(id)?.emoji, descricao: `${restante(e, id)}/${durabilidadeDe(id)} de durabilidade`,
    })))] : []),
    ...(temLicenca(u, agora) && emOsaka ? [menu("eqp:d", "🚓 Comprar na Delegacia (pela conta)", DA_DELEGACIA.map((id) => ({
      valor: id, rotulo: `${itemPorId(id)!.nome}: ${ienes(itemPorId(id)!.preco ?? 0)}`, emoji: itemPorId(id)!.emoji,
    })))] : []),
    ...(estoque ? [menu("eqp:i", "🕶️ Mercado ilegal (dinheiro vivo)", MERCADO_ILEGAL.itens.map((id) => ({
      valor: id, rotulo: `${itemPorId(id)!.nome}: ${ienes(precoIlegal(id))}`, emoji: itemPorId(id)!.emoji, descricao: estoque[id] ? `${estoque[id]} hoje` : "acabou por hoje",
    })))] : []),
    linha(
      ...(Object.keys(ESPACOS) as EspacoDeEquipamento[]).filter((k) => e[k]).map((k) => botao({ id: `eqp:t:${k}`, rotulo: `Tirar ${ESPACOS[k].nome.split(" ")[0]!.toLowerCase()}`, emoji: ESPACOS[k].emoji })),
      ...(!temLicenca(u, agora) ? [botao({ id: "eqp:l", rotulo: "Prova da licença", emoji: "🪪", estilo: ButtonStyle.Primary, desativado: !!podeTirarLicenca(u, agora) })] : []),
      botao({ id: "mag:c", rotulo: "Combate", emoji: "↩️" }),
    ),
  ], { efemera: true, modulo: "combate" });
}

export async function tratarEquipamento(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("eqp:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu())) return true;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) return void (await i.reply(cartao("aviso", [aviso("bloqueio", "Você ainda não tem personagem aprovado.")], { efemera: true }))), true;
  const [, acao, a1] = id.split(":");
  const valor = i.isStringSelectMenu() ? i.values[0]! : "";
  const trocar = (p: Payload) => i.update(edicao(p));
  const fim = (r: { ok: true } | { ok: false; erro: string }, frase: string) => trocar(telaEquipamento(u, r.ok ? { tipo: "sucesso", frase } : { tipo: "erro", frase: r.erro }));
  switch (acao) {
    case "v": await trocar(telaEquipamento(u)); return true;
    case "e": { const r = equipar(u, valor); await fim(r, `${nome(valor)} equipado(a).`); return true; }
    case "t": desequipar(u, a1 as EspacoDeEquipamento); await trocar(telaEquipamento(u, { tipo: "sucesso", frase: "Tirado(a)." })); return true;
    case "c": { const r = consertar(u, valor); await fim(r, r.ok ? `🔧 ${nome(valor)} consertado(a) por ${ienes(r.pago)}.` : ""); return true; }
    case "d": { const r = comprarNaDelegacia(u, valor); await fim(r, r.ok ? `🚓 ${nome(valor)} comprado(a) por ${ienes(r.preco)}.` : ""); return true; }
    case "i": { const r = comprarIlegal(u, valor); await fim(r, r.ok ? `🕶️ ${nome(valor)} comprado(a) por ${ienes(r.preco)}, sem perguntas.` : ""); return true; }
    case "l": {
      const nao = podeTirarLicenca(u);
      if (nao) return void (await trocar(telaEquipamento(u, { tipo: "erro", frase: nao }))), true;
      const p = iniciarPartida(u, LICENCA.empresa, "licenca");
      if (!p) return void (await trocar(telaEquipamento(u, { tipo: "erro", frase: "A prova não abriu agora." }))), true;
      await i.deferUpdate();
      await i.editReply(edicao(await telaDoMinigame(p, await corDoUsuario(i.guild, u))));
      return true;
    }
  }
  return true;
}
