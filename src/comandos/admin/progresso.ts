// /admin progresso <ação>: a equipe edita TUDO da progressão (pedido do dono, 25/11/2026), por comandos
// DIRETOS (sem painel):
//   ver usuario                          — nível, XP e pontos
//   xp usuario quantidade motivo         — põe (500) ou tira (-500) XP
//   definir-xp usuario xp motivo         — XP total
//   nivel usuario nivel motivo           — o XP vai para o começo desse nível
//   desfazer-pontos usuario motivo       — os pontos distribuídos voltam a ficar livres
//   zerar usuario motivo                 — XP 0 e pontos desfeitos
// Cada ação vai para o 📋・logs (src/sistemas/registro.ts) e acerta os cargos Novato/Veterano.

import { MessageFlags, type ChatInputCommandInteraction, type Guild, type SlashCommandSubcommandBuilder } from "discord.js";
import { transacao } from "../../data/banco.ts";
import { ATRIBUTOS } from "../../data/racas.ts";
import { aplicarPotencial } from "../../sistemas/ficha/analise.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import { retratoDe } from "../../sistemas/mochila.ts";
import {
  NIVEL_MAX, PROGRESSO, comXp, desfazerPontos, nivelDe, pontosLivres, progressoDe, sincronizarCargosDoNivel, tituloDe, xpNoComecoDo,
} from "../../sistemas/progresso.ts";
import { registrar } from "../../sistemas/registro.ts";
import { aviso, cartao, divisoria, progresso, texto, tituloComIcone, type Payload } from "../../ui/container.ts";
import { anexos } from "../../ui/icone.ts";
import type { Grupo, Subcomando } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder } from "./comum.ts";

/** Resumo de uma progressão em uma linha (antes/depois do registro). */
const resumo = (usuario: string) => {
  const p = progressoDe(usuario);
  return `Nível ${nivelDe(p.xp).nivel} ・ ${p.xp.toLocaleString("pt-BR")} XP ・ ${p.pontosGastos} ponto(s) usado(s)`;
};

async function telaDaProgressao(usuario: string): Promise<Payload> {
  const f = FICHAS.pegar(usuario);
  if (!f) return cartao("staff", [aviso("info", `<@${usuario}> não tem ficha aprovada.`)], { efemera: true });
  const a = anexos();
  const p = progressoDe(usuario);
  const { nivel, noNivel, precisa } = nivelDe(p.xp);
  const t = tituloDe(nivel);
  const onde = ATRIBUTOS.filter((at) => p.distribuidos?.[at.chave]).map((at) => `${at.emoji} ${at.nome} +${p.distribuidos![at.chave]}`);
  return cartao("staff", [
    tituloComIcone(await retratoDe(a, usuario, "🌟"), "🌟", `Progressão de ${f.nome}`, `Vista da equipe ・ <@${usuario}>`, "brilho"),
    divisoria(),
    texto([
      `🌟 **Nível ${nivel}** ・ ${t.emoji} ${t.nome}`,
      `**XP total:** ${p.xp.toLocaleString("pt-BR")}${nivel < NIVEL_MAX ? ` ・ ${progresso(noNivel, precisa)}` : " ・ nível máximo"}`,
      `**Pontos:** ${p.pontosGastos} usado(s) ・ ${pontosLivres(p, usuario)} livre(s)${onde.length ? `\n-# ${onde.join(" ・ ")}` : ""}`,
    ].join("\n")),
    texto("-# Mudar: /admin progresso xp, definir-xp, nivel, desfazer-pontos ou zerar."),
  ], { anexos: a.lista, efemera: true });
}

type Acao = "xp" | "definir" | "nivel" | "pontos" | "zerar";

/** Aplica a ação numa transação (ficha e progresso juntos). Devolve o erro, ou um aviso extra. */
function aplicar(usuario: string, acao: Acao, n = 0): { ok: true; extra?: string } | { ok: false; erro: string } {
  return transacao(() => {
    const f = FICHAS.pegar(usuario);
    if (!f) return { ok: false as const, erro: `<@${usuario}> não tem ficha aprovada.` };
    const p = progressoDe(usuario);
    let r: { atributos: typeof f.atributos; progresso: typeof p; devolveu?: boolean };
    if (acao === "xp") r = comXp(f.atributos, p, Math.max(0, p.xp + n), usuario);
    else if (acao === "definir") r = comXp(f.atributos, p, n, usuario);
    else if (acao === "nivel") r = comXp(f.atributos, p, xpNoComecoDo(n), usuario);
    else if (acao === "pontos") r = desfazerPontos(f.atributos, p);
    else {
      const d = desfazerPontos(f.atributos, p);
      r = { atributos: d.atributos, progresso: { xp: 0, pontosGastos: 0, distribuidos: {} } };
    }
    FICHAS.gravar(usuario, { ...f, atributos: r.atributos });
    PROGRESSO.gravar(usuario, r.progresso);
    return { ok: true as const, ...(r.devolveu ? { extra: "O nível novo dá menos pontos do que os usados: os pontos voltaram." } : {}) };
  });
}

/** Cartão da ficha e cargos de nível acompanham. */
async function depois(guild: Guild, usuario: string) {
  const f = FICHAS.pegar(usuario);
  if (f) await aplicarPotencial(guild, usuario, f.atributos, f.potencial).catch((e) => console.error("Progressão (cartão):", e));
  const membro = await guild.members.fetch(usuario).catch(() => null);
  if (membro) await sincronizarCargosDoNivel(membro, nivelDe(progressoDe(usuario).xp).nivel);
}

const NOMES: Record<Acao, string> = { xp: "Pôr/tirar XP", definir: "Definir XP", nivel: "Definir nível", pontos: "Desfazer pontos", zerar: "Zerar" };

/** Um subcomando que muda a progressão: `numero` é a opção numérica (se tiver). */
function acao(nome: string, descricao: string, a: Acao, numero?: (s: SlashCommandSubcommandBuilder) => SlashCommandSubcommandBuilder): Subcomando {
  return {
    nome,
    descricao,
    opcoes: (s) => comMotivo(numero ? numero(comUsuario(s)) : comUsuario(s)),
    async executar(i: ChatInputCommandInteraction<"cached">) {
      const u = i.options.getUser("usuario", true).id;
      const antes = resumo(u);
      const r = aplicar(u, a, i.options.getInteger("valor") ?? 0);
      if (!r.ok) return responder(i, "erro", r.erro);
      await i.deferReply({ flags: MessageFlags.Ephemeral }); // o cartão da ficha pode levar um instante
      await depois(i.guild, u);
      await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Progressão", acao: NOMES[a], antes, depois: resumo(u), motivo: motivoDoComando(i) });
      await feito(i, `${NOMES[a]} de <@${u}>: feito. ${r.extra ?? ""}`.trim(), antes, resumo(u));
    },
  };
}

export const GRUPO_PROGRESSO: Grupo = {
  nome: "progresso",
  descricao: "Níveis, XP e pontos de atributo",
  subcomandos: [
    {
      nome: "ver",
      descricao: "Nível, XP e pontos de alguém",
      opcoes: (s) => comUsuario(s, "De quem"),
      async executar(i) {
        await i.reply(await telaDaProgressao(i.options.getUser("usuario", true).id));
      },
    },
    acao("xp", "Põe ou tira XP (número negativo tira)", "xp",
      (s) => s.addIntegerOption((o) => o.setName("valor").setDescription("Quanto: 500 põe, -500 tira").setRequired(true))),
    acao("definir-xp", "Define o XP total", "definir",
      (s) => s.addIntegerOption((o) => o.setName("valor").setDescription("XP total").setRequired(true).setMinValue(0))),
    acao("nivel", "Define o nível (o XP vai para o começo dele)", "nivel",
      (s) => s.addIntegerOption((o) => o.setName("valor").setDescription(`Nível (1 a ${NIVEL_MAX})`).setRequired(true).setMinValue(1).setMaxValue(NIVEL_MAX))),
    acao("desfazer-pontos", "Desfaz os pontos de atributo distribuídos (voltam a ficar livres)", "pontos"),
    acao("zerar", "Zera a progressão (XP 0 e pontos desfeitos)", "zerar"),
  ],
};
