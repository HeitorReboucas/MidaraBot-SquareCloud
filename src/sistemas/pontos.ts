// Distribuir PONTOS DE ATRIBUTO (1 a cada 5 níveis, src/sistemas/progresso.ts). Pelo /perfil, só o
// dono: escolhe o atributo no menu, confirma, e ele sobe 1, nunca acima do potencial.
// Tudo numa transação (dois cliques não gastam dois pontos).
//
// IDs: nivel:abrir (botão do /perfil) | nivel:pontos (voltar) | nivel:attr (menu) | nivel:ok:<atributo> (confirma)

import { ButtonStyle, type Interaction } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { ATRIBUTOS, racaPorChave, reescalarPotencial, type ChaveAtributo } from "../data/racas.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, menu, rodape, texto, tituloComIcone, type Payload, type TipoAviso } from "../ui/container.ts";
import { anexos } from "../ui/icone.ts";
import { aplicarPotencial } from "./ficha/analise.ts";
import { FICHAS, RASCUNHOS, ROLAGENS } from "./ficha/dados.ts";
import type { Ficha } from "./ficha/regras.ts";
import { atributosEmTexto } from "./ficha/telas.ts";
import { retratoDe } from "./mochila.ts";
import { NIVEIS_POR_PONTO, PROGRESSO, nivelDe, pontosLivres, progressoDe } from "./progresso.ts";

const ehAtributo = (c: string): c is ChaveAtributo => ATRIBUTOS.some((a) => a.chave === c);

/** Quais atributos ainda podem subir (abaixo do potencial). */
export const podemSubir = (f: Ficha) => ATRIBUTOS.filter((a) => f.atributos[a.chave] < f.potencial[a.chave]);

/** Põe 1 ponto no atributo: confere pontos livres e potencial de novo, grava ficha e progresso juntos. */
export function porPonto(usuario: string, atributo: ChaveAtributo): { ok: true; ficha: Ficha } | { ok: false; erro: string } {
  return transacao(() => {
    const f = FICHAS.pegar(usuario);
    const p = progressoDe(usuario);
    if (!f) return { ok: false as const, erro: "Você não tem ficha aprovada." };
    if (pontosLivres(p) < 1) return { ok: false as const, erro: "Você não tem ponto livre agora." };
    if (f.atributos[atributo] >= f.potencial[atributo]) return { ok: false as const, erro: "Esse atributo já está no potencial." };
    const ficha = FICHAS.gravar(usuario, { ...f, atributos: { ...f.atributos, [atributo]: f.atributos[atributo] + 1 } });
    PROGRESSO.gravar(usuario, { ...p, pontosGastos: p.pontosGastos + 1, distribuidos: { ...p.distribuidos, [atributo]: (p.distribuidos?.[atributo] ?? 0) + 1 } });
    return { ok: true as const, ficha };
  });
}

export async function telaPontos(f: Ficha, recado?: { tipo: TipoAviso; frase: string }): Promise<Payload> {
  const a = anexos();
  const p = progressoDe(f.usuario);
  const livres = pontosLivres(p);
  const opcoes = podemSubir(f).map((at) => ({
    valor: at.chave, rotulo: `${at.nome}: ${f.atributos[at.chave]} → ${f.atributos[at.chave] + 1}`, emoji: at.emoji,
    descricao: `Potencial ${f.potencial[at.chave]} ・ ${at.resumo}`.slice(0, 100),
  }));
  return cartao("personagens", [
    tituloComIcone(await retratoDe(a, f.usuario, "✨"), "✨", "Onde vai o seu ponto?", `${f.nome} ・ Nível ${nivelDe(p.xp).nivel}`, "brilho",
      `-# **${livres}** ponto(s) livre(s) ・ 1 a cada ${NIVEIS_POR_PONTO} níveis`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(`${atributosEmTexto(f, racaPorChave(f.raca))}\n-# atual / potencial (o máximo). O ponto nunca passa do potencial.`),
    rodape("O ponto escolhido não volta: confira antes", "fofo", f.usuario),
    divisoria(),
    !livres
      ? aviso("info", `Sem ponto livre agora. O próximo vem no nível ${(Math.floor(nivelDe(p.xp).nivel / NIVEIS_POR_PONTO) + 1) * NIVEIS_POR_PONTO}.`)
      : opcoes.length ? menu("nivel:attr", "✨ Escolha o atributo", opcoes) : aviso("info", "Todos os atributos já estão no potencial."),
  ], { banner: "pontos", anexos: a.lista, efemera: true, modulo: "perfil" });
}

async function telaConfirmar(f: Ficha, atributo: ChaveAtributo): Promise<Payload> {
  const a = anexos();
  const at = ATRIBUTOS.find((x) => x.chave === atributo)!;
  return cartao("personagens", [
    tituloComIcone(await a.icone(at.emoji), at.emoji, `Pôr 1 ponto em ${at.nome}?`, at.resumo, "brilho"),
    divisoria(),
    texto(`**${at.nome}:** ${f.atributos[atributo]} → **${f.atributos[atributo] + 1}** ・ potencial ${f.potencial[atributo]}`),
    aviso("aviso", "Não tem volta: o ponto fica nesse atributo."),
    divisoria(),
    linha(
      botao({ id: `nivel:ok:${atributo}`, rotulo: "Confirmar", emoji: "✅", estilo: ButtonStyle.Success }),
      botao({ id: "nivel:pontos", rotulo: "Voltar", emoji: "↩️" }),
    ),
  ], { anexos: a.lista, efemera: true, modulo: "perfil" });
}

/** Trata `nivel:*`. Sempre na ficha de QUEM CLICOU. Devolve true se era nosso. */
export async function tratarPontos(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("nivel:") || !(i.isButton() || i.isStringSelectMenu())) return false;
  const f = FICHAS.pegar(i.user.id);
  if (!f) {
    await i.reply(cartao("aviso", [aviso("info", "Você ainda não tem ficha aprovada.")], { efemera: true, modulo: "perfil" }));
    return true;
  }
  // Do /perfil abre uma tela nova; o Voltar da confirmação troca a tela no lugar.
  if (id === "nivel:abrir") {
    await i.reply(await telaPontos(f));
    return true;
  }
  if (id === "nivel:pontos") {
    await i.update(edicao(await telaPontos(f)));
    return true;
  }
  if (i.isStringSelectMenu() && id === "nivel:attr") {
    const at = i.values[0] ?? "";
    if (!ehAtributo(at)) return true;
    await i.update(edicao(await telaConfirmar(f, at)));
    return true;
  }
  const at = id.slice("nivel:ok:".length);
  if (i.isButton() && ehAtributo(at)) {
    const r = porPonto(i.user.id, at);
    if (!r.ok) {
      await i.update(edicao(await telaPontos(f, { tipo: "erro", frase: r.erro })));
      return true;
    }
    // O cartão da ficha no ✅・aprovação acompanha os atributos.
    if (i.inGuild() && i.guild) await aplicarPotencial(i.guild, i.user.id, r.ficha.atributos, r.ficha.potencial).catch((e) => console.error("Pontos:", e));
    const nome = ATRIBUTOS.find((x) => x.chave === at)!.nome;
    await i.update(edicao(await telaPontos(r.ficha, { tipo: "sucesso", frase: `${nome} subiu para **${r.ficha.atributos[at]}**!` })));
  }
  return true;
}

/**
 * Potencial 2,5× → 3× (pedido do dono, 26/11/2026), uma vez: reescala o potencial das fichas, das fichas em criação e das
 * rolagens guardadas, mantendo a sorte de cada um. Devolve quantos documentos mudaram.
 */
export function migrarPotencial3x(): number {
  const MIGRACOES = colecao<{ em: number }>("migracoes");
  if (MIGRACOES.pegar("potencial-3x")) return 0;
  let n = 0;
  transacao(() => {
    for (const [u, f] of FICHAS.todos()) {
      const r = racaPorChave(f.raca);
      if (r && f.potencial) { FICHAS.gravar(u, { ...f, potencial: reescalarPotencial(r, f.potencial) }); n++; }
    }
    for (const [u, x] of RASCUNHOS.todos()) {
      const r = racaPorChave(x.raca);
      if (!r || (!x.potencial && !x.potenciais)) continue;
      RASCUNHOS.gravar(u, {
        ...x,
        ...(x.potencial ? { potencial: reescalarPotencial(r, x.potencial) } : {}),
        ...(x.potenciais ? { potenciais: x.potenciais.map((p) => reescalarPotencial(r, p)) } : {}),
      });
      n++;
    }
    for (const [u, x] of ROLAGENS.todos()) {
      const r = racaPorChave(x.raca);
      if (!r || (!x.potencial && !x.potenciais)) continue;
      ROLAGENS.gravar(u, {
        ...x,
        ...(x.potencial ? { potencial: reescalarPotencial(r, x.potencial) } : {}),
        ...(x.potenciais ? { potenciais: x.potenciais.map((p) => reescalarPotencial(r, p)) } : {}),
      });
      n++;
    }
    MIGRACOES.gravar("potencial-3x", { em: Date.now() });
  });
  return n;
}
