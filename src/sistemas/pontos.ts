// Distribuir PONTOS DE ATRIBUTO (1 a cada 3 níveis, src/sistemas/progresso.ts). Pelo /perfil, só o
// dono: escolhe o atributo no menu, confirma, e ele sobe 1, nunca acima do potencial.
// Tudo numa transação (dois cliques não gastam dois pontos).
//
// IDs: nivel:abrir (botão do /perfil) | nivel:pontos (voltar) | nivel:attr (menu) | nivel:ok:<atributo> (confirma)

import { botaoDoPerfil } from "./perfil-botao.ts";
import { AttachmentBuilder, ButtonStyle, MessageFlags, type Interaction } from "discord.js";
import { colecao, transacao, type Colecao } from "../data/banco.ts";
import { ATRIBUTOS, INICIAL_ANTES_DA_RARIDADE, POTENCIAL_X, STATUS_DE_COMBATE, racaPorChave, reescalarPotencial, type Atributos, type ChaveAtributo, type ChaveOrdinaria } from "../data/racas.ts";
import { aviso, botao, cartao, COR, divisoria, edicao, imagem, linha, menu, rodape, type Payload, type TipoAviso } from "../ui/container.ts";
import { COR_PESSOAL_PADRAO } from "../ui/banner.ts";
import { desenharConfirmarPonto, desenharPontos, type Consequencia } from "../ui/pontos-imagem.ts";
import { atributoDe } from "./acessorios-dados.ts";
import { segundosDoEscritorio } from "./casa-efeitos.ts";
import { statusDeCombate } from "./combate.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { aplicarPotencial } from "./ficha/analise.ts";
import { FICHAS, RASCUNHOS, ROLAGENS } from "./ficha/dados.ts";
import type { Ficha, Rolagem } from "./ficha/regras.ts";
import { margemDeErro, segundosPorRodada } from "./minigames/motor.ts";
import { ESPACO_POR_CORPO, capacidade } from "./mochila.ts";
import { segundosDoBuff, vidaMaxima, vidaMaximaDe } from "./necessidades.ts";
import { NIVEL_MAX, PROGRESSO, niveisPorPontoDe, nivelDe, pontosLivres, pontosNoNivel, progressoDe, tituloDe } from "./progresso.ts";
import { prodigioAoChegar } from "./destino.ts";
import { efeitoDe } from "./tracos.ts";

const ehAtributo = (c: string): c is ChaveAtributo => ATRIBUTOS.some((a) => a.chave === c);

/** Quais atributos ainda podem subir (abaixo do potencial). */
export const podemSubir = (f: Ficha) => ATRIBUTOS.filter((a) => f.atributos[a.chave] < f.potencial[a.chave]);

/** Põe 1 ponto no atributo: confere pontos livres e potencial de novo, grava ficha e progresso juntos. */
export function porPonto(usuario: string, atributo: ChaveAtributo): { ok: true; ficha: Ficha } | { ok: false; erro: string } {
  return transacao(() => {
    const f = FICHAS.pegar(usuario);
    const p = progressoDe(usuario);
    if (!f) return { ok: false as const, erro: "Você não tem ficha aprovada." };
    if (pontosLivres(p, usuario) < 1) return { ok: false as const, erro: "Você não tem ponto livre agora." };
    if (f.atributos[atributo] >= f.potencial[atributo]) return { ok: false as const, erro: "Esse atributo já está no potencial." };
    const ficha = FICHAS.gravar(usuario, { ...f, atributos: { ...f.atributos, [atributo]: f.atributos[atributo] + 1 } });
    PROGRESSO.gravar(usuario, { ...p, pontosGastos: p.pontosGastos + 1, distribuidos: { ...p.distribuidos, [atributo]: (p.distribuidos?.[atributo] ?? 0) + 1 } });
    // Prodígio Inigualável: chegou ao potencial, ele sobe 1 (uma vez por atributo). Falhar não desfaz o ponto.
    try {
      if (prodigioAoChegar(usuario, atributo)) return { ok: true as const, ficha: FICHAS.pegar(usuario) ?? ficha };
    } catch (e) {
      console.error("Prodígio:", e);
    }
    return { ok: true as const, ficha };
  });
}

// ---------------- Telas ----------------
// As duas telas são IMAGENS (src/ui/pontos-imagem.ts, pedido do dono 27/11/2026), na cor pessoal: a medalha do nível (o
// aviso de nível: "subiu de nível!" quando há ponto livre) com os atributos em bolinhas, e a confirmação com o que muda.

const plural = (n: number, s: string) => `${n} ${s}${n === 1 ? "" : "s"}`;
const webp = (b: Buffer, nome: string) => new AttachmentBuilder(b, { name: nome });

/**
 * O que muda de verdade com +1 no atributo, calculado pelas MESMAS funções dos sistemas (nada de número digitado):
 * Corpo mexe na vida máxima e no espaço da mochila; todos mexem nos status de combate onde entram e no tempo/margem
 * dos minigames do atributo. Os acessórios limpos contam (o atributo que VALE, `atributoDe`).
 */
export function consequenciasDoPonto(f: Ficha, at: ChaveAtributo): Consequencia[] {
  const u = f.usuario;
  const agora = atributoDe(u, at);
  const depois = atributoDe(u, at, f.atributos[at] + 1);
  const nome = ATRIBUTOS.find((x) => x.chave === at)!.nome;
  const lista: Consequencia[] = [];
  const par = (emoji: string, rotulo: string, antes: number | string, novo: number | string) => {
    if (String(antes) !== String(novo)) lista.push({ emoji, nome: rotulo, antes: String(antes), depois: String(novo) });
  };
  if (at === "corpo") {
    const nivel = nivelDe(progressoDe(u).xp).nivel;
    const vida = vidaMaximaDe(u);
    par("❤️", "Vida máxima", vida, vida + vidaMaxima(depois, nivel) - vidaMaxima(agora, nivel));
    const cap = capacidade(u);
    par("🎒", "Espaço da mochila", cap, cap + ESPACO_POR_CORPO * (depois - agora));
  }
  for (const v of statusDeCombate(u)) {
    const vezes = STATUS_DE_COMBATE.find((s) => s.chave === v.chave)!.de.filter((a) => a === at).length;
    if (vezes) par(v.emoji, v.nome, v.total, Math.max(0, v.base + vezes * (depois - agora) + v.bonus - v.corpo));
  }
  // Os mesmos segundos que o motor dá (o escritório de casa, o buff de comida e o traço da raça somam igual nos dois lados).
  const extra = segundosDoEscritorio(u) + segundosDoBuff(u) + (efeitoDe(u).minigame?.[at] ?? 0);
  par("⏱️", `Minigames de ${nome}: tempo`, `${segundosPorRodada(agora) + extra} s`, `${segundosPorRodada(depois) + extra} s`);
  par("🛟", `Minigames de ${nome}: erros perdoados`, margemDeErro(agora), margemDeErro(depois));
  return lista;
}

export async function telaPontos(f: Ficha, recado?: { tipo: TipoAviso; frase: string }, cor: number = COR_PESSOAL_PADRAO): Promise<Payload> {
  const p = progressoDe(f.usuario);
  const livres = pontosLivres(p, f.usuario);
  const n = nivelDe(p.xp);
  const t = tituloDe(n.nivel);
  const passo = niveisPorPontoDe(f.usuario); // 3 (o Prodígio: 2)
  const proximo = (Math.floor(n.nivel / passo) + 1) * passo;
  const img = await desenharPontos(cor, {
    nome: f.nome,
    nivel: { nivel: n.nivel, titulo: t.nome, emoji: t.emoji, noNivel: n.noNivel, precisa: n.precisa, maximo: n.nivel >= NIVEL_MAX },
    livres,
    regra: `1 ponto a cada ${passo} níveis`,
    deuPonto: pontosNoNivel(n.nivel, f.usuario) > pontosNoNivel(n.nivel - 1, f.usuario),
    proximoPonto: proximo <= NIVEL_MAX ? proximo : null,
    atributos: ATRIBUTOS.map((at) => ({ emoji: at.emoji, nome: at.nome, resumo: at.resumo, atual: f.atributos[at.chave], potencial: f.potencial[at.chave] })),
    legenda: "bolinhas cheias: atual ・ vazadas: até o potencial (o máximo) ・ o ponto nunca passa do potencial",
  });
  const opcoes = podemSubir(f).map((at) => ({
    valor: at.chave, rotulo: `${at.nome}: ${f.atributos[at.chave]} → ${f.atributos[at.chave] + 1}`, emoji: at.emoji,
    descricao: `Potencial ${f.potencial[at.chave]} ・ ${at.resumo}`.slice(0, 100),
  }));
  return cartao(cor, [
    imagem("attachment://pontos.webp", `${f.nome}, nível ${n.nivel} (${t.nome}): ${plural(livres, "ponto")} livre(s). ${ATRIBUTOS.map((at) => `${at.nome} ${f.atributos[at.chave]}/${f.potencial[at.chave]}`).join(", ")}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    rodape("O ponto escolhido não volta: confira antes", "fofo", f.usuario),
    // A imagem mostra quando vem o próximo ponto; só o caso "tudo no potencial" pede aviso (sem menu).
    livres && opcoes.length ? divisoria() : null,
    livres && opcoes.length ? menu("nivel:attr", "✨ Escolha o atributo", opcoes) : null,
    livres && !opcoes.length ? aviso("info", "Todos os atributos já estão no potencial.") : null,
    linha(botaoDoPerfil(f.usuario)),
  ], { anexos: [webp(img, "pontos.webp")], efemera: true, modulo: "perfil" });
}

async function telaConfirmar(f: Ficha, atributo: ChaveAtributo, cor: number = COR_PESSOAL_PADRAO): Promise<Payload> {
  const at = ATRIBUTOS.find((x) => x.chave === atributo)!;
  const consequencias = consequenciasDoPonto(f, atributo);
  const img = await desenharConfirmarPonto(cor, {
    atributo: { emoji: at.emoji, nome: at.nome, resumo: at.resumo },
    atual: f.atributos[atributo], potencial: f.potencial[atributo], livres: pontosLivres(progressoDe(f.usuario), f.usuario),
    consequencias,
  });
  return cartao(cor, [
    imagem("attachment://ponto.webp", `${at.nome}: ${f.atributos[atributo]} → ${f.atributos[atributo] + 1} (potencial ${f.potencial[atributo]}). ${consequencias.map((c) => `${c.nome}: ${c.antes} → ${c.depois}`).join(", ")}`.slice(0, 1000)),
    aviso("aviso", "Não tem volta: o ponto fica nesse atributo."),
    divisoria(),
    linha(
      botao({ id: `nivel:ok:${atributo}`, rotulo: "Confirmar", emoji: "✅", estilo: ButtonStyle.Success }),
      botao({ id: "nivel:pontos", rotulo: "Voltar", emoji: "↩️" }),
    ),
  ], { anexos: [webp(img, "ponto.webp")], efemera: true, modulo: "perfil" });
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
  // As telas são imagem: responde ao clique antes de desenhar (3 s do Discord). Troca a tela NO LUGAR (do /perfil e do aviso
  // de nível, que são efêmeros; pedido do dono, 01/12/2026); só de uma mensagem pública abre uma nova. Na cor pessoal.
  if (!i.message.flags.has(MessageFlags.Ephemeral)) await i.deferReply({ flags: MessageFlags.Ephemeral });
  else await i.deferUpdate();
  const cor = await corDoUsuario(i.guild, i.user.id);
  if (id === "nivel:abrir" || id === "nivel:pontos") {
    await i.editReply(edicao(await telaPontos(f, undefined, cor)));
    return true;
  }
  if (i.isStringSelectMenu() && id === "nivel:attr") {
    const at = i.values[0] ?? "";
    if (ehAtributo(at)) await i.editReply(edicao(await telaConfirmar(f, at, cor)));
    return true;
  }
  const at = id.slice("nivel:ok:".length);
  if (i.isButton() && ehAtributo(at)) {
    const r = porPonto(i.user.id, at);
    if (!r.ok) {
      await i.editReply(edicao(await telaPontos(f, { tipo: "erro", frase: r.erro }, cor)));
      return true;
    }
    // O cartão da ficha no ✅・aprovação acompanha os atributos.
    if (i.inGuild() && i.guild) await aplicarPotencial(i.guild, i.user.id, r.ficha.atributos, r.ficha.potencial).catch((e) => console.error("Pontos:", e));
    const nome = ATRIBUTOS.find((x) => x.chave === at)!.nome;
    await i.editReply(edicao(await telaPontos(r.ficha, { tipo: "sucesso", frase: `${nome} subiu para **${r.ficha.atributos[at]}**!` }, cor)));
  }
  return true;
}

/**
 * Potencial 2,5× → 3× (pedido do dono, 26/11/2026), uma vez: reescala o potencial das fichas, das fichas em criação e das
 * rolagens guardadas, mantendo a sorte de cada um. Devolve quantos documentos mudaram.
 */
/**
 * "Quanto mais rara, mais forte" (pedido do dono, 27/11/2026), uma vez: os iniciais das raças subiram. Cada ficha (e ficha em
 * criação) ganha nos atributos a diferença do inicial, e o potencial é levado da faixa antiga [ini, 3×ini] para a nova mantendo
 * a sorte (o mesmo lugar na faixa). Rolagens guardadas: só o potencial. Devolve quantos documentos mudaram.
 */
export function migrarRacasPorRaridade(): number {
  const MIGRACOES = colecao<{ em: number }>("migracoes");
  if (MIGRACOES.pegar("racas-raridade")) return 0;
  const antes = (chave: string): Atributos | null => {
    if (!chave.startsWith("hibrido:")) return INICIAL_ANTES_DA_RARIDADE[chave as ChaveOrdinaria] ?? null;
    const [a, b] = chave.slice(8).split("+").map((x) => INICIAL_ANTES_DA_RARIDADE[x as ChaveOrdinaria]);
    if (!a || !b) return null;
    const m = (k: ChaveAtributo) => Math.ceil((a[k] + b[k]) / 2);
    return { corpo: m("corpo"), destreza: m("destreza"), mental: m("mental"), social: m("social") };
  };
  const levar = (velho: Atributos, novo: Atributos, pot: Atributos): Atributos => {
    const um = (k: ChaveAtributo) => {
      const [i0, i1] = [velho[k], novo[k]];
      if (i0 === i1) return pot[k];
      const [f0, f1] = [Math.floor(i0 * POTENCIAL_X) - i0, Math.floor(i1 * POTENCIAL_X) - i1];
      return Math.max(i1, i1 + (f0 ? Math.round(((pot[k] - i0) * f1) / f0) : 0));
    };
    return { corpo: um("corpo"), destreza: um("destreza"), mental: um("mental"), social: um("social") };
  };
  const somar = (atr: Atributos, velho: Atributos, novo: Atributos): Atributos =>
    ({ corpo: atr.corpo + novo.corpo - velho.corpo, destreza: atr.destreza + novo.destreza - velho.destreza, mental: atr.mental + novo.mental - velho.mental, social: atr.social + novo.social - velho.social });
  let n = 0;
  transacao(() => {
    for (const col of [FICHAS, RASCUNHOS, ROLAGENS] as unknown as Colecao<Partial<Ficha> & Rolagem>[]) {
      for (const [u, x] of col.todos()) {
        const r = racaPorChave(x.raca);
        const velho = x.raca ? antes(x.raca) : null;
        if (!r || !velho || ATRIBUTOS.every((a) => velho[a.chave] === r.inicial[a.chave])) continue;
        col.gravar(u, {
          ...x,
          ...(x.atributos ? { atributos: somar(x.atributos, velho, r.inicial) } : {}),
          ...(x.potencial ? { potencial: levar(velho, r.inicial, x.potencial) } : {}),
          ...(x.potenciais ? { potenciais: x.potenciais.map((p) => levar(velho, r.inicial, p)) } : {}),
        });
        n++;
      }
    }
    MIGRACOES.gravar("racas-raridade", { em: Date.now() });
  });
  return n;
}

export function migrarPotencial3x(): number {
  const MIGRACOES = colecao<{ em: number }>("migracoes");
  if (MIGRACOES.pegar("potencial-3x")) return 0;
  let n = 0;
  transacao(() => {
    for (const [u, f] of FICHAS.todos()) {
      const r = racaPorChave(f.raca);
      if (r && f.potencial) { FICHAS.gravar(u, { ...f, potencial: reescalarPotencial(r, f.potencial) }); n++; }
    }
    // Fichas em criação e rolagens guardadas têm os mesmos campos (raça, potencial escolhido e as rolagens).
    for (const col of [RASCUNHOS, ROLAGENS] as Colecao<Rolagem>[]) {
      for (const [u, x] of col.todos()) {
        const r = racaPorChave(x.raca);
        if (!r || (!x.potencial && !x.potenciais)) continue;
        col.gravar(u, {
          ...x,
          ...(x.potencial ? { potencial: reescalarPotencial(r, x.potencial) } : {}),
          ...(x.potenciais ? { potenciais: x.potenciais.map((p) => reescalarPotencial(r, p)) } : {}),
        });
        n++;
      }
    }
    MIGRACOES.gravar("potencial-3x", { em: Date.now() });
  });
  return n;
}
