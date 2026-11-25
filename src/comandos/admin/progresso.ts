// /admin progresso painel usuario: a equipe edita TUDO da progressão (pedido do dono, 25/11/2026):
// ± XP, definir XP, definir nível, desfazer os pontos distribuídos e zerar. Cada ação pede MOTIVO,
// vai para o 📋・logs (src/sistemas/registro.ts) e acerta os cargos Novato/Veterano.
//
// IDs: admprog:<xp|definir|nivel|pontos|zerar>:<usuário> | formulário admprogform:<ação>:<usuário>

import { ButtonStyle, type Guild, type Interaction, type ModalSubmitInteraction } from "discord.js";
import { transacao } from "../../data/banco.ts";
import { ATRIBUTOS } from "../../data/racas.ts";
import { ehEquipe } from "../../sistemas/equipe.ts";
import { aplicarPotencial } from "../../sistemas/ficha/analise.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import { retratoDe } from "../../sistemas/mochila.ts";
import {
  NIVEL_MAX, PROGRESSO, comXp, desfazerPontos, nivelDe, pontosLivres, progressoDe, sincronizarCargosDoNivel, tituloDe, xpNoComecoDo,
} from "../../sistemas/progresso.ts";
import { campoDeTexto, formularioDeAdmin, motivoDe, registrar } from "../../sistemas/registro.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, progresso, rodape, texto, tituloComIcone, type Payload, type TipoAviso } from "../../ui/container.ts";
import { anexos } from "../../ui/icone.ts";
import type { Grupo } from "../tipos.ts";

const efemera = (tipo: TipoAviso, frase: string) => cartao(tipo === "erro" ? "erro" : "staff", [aviso(tipo, frase)], { efemera: true });

/** Resumo de uma progressão em uma linha (antes/depois do registro). */
const resumo = (usuario: string) => {
  const p = progressoDe(usuario);
  return `Nível ${nivelDe(p.xp).nivel} ・ ${p.xp.toLocaleString("pt-BR")} XP ・ ${p.pontosGastos} ponto(s) usado(s)`;
};

async function painel(usuario: string, recado?: { tipo: TipoAviso; frase: string }): Promise<Payload> {
  const f = FICHAS.pegar(usuario);
  if (!f) return efemera("info", `<@${usuario}> não tem ficha aprovada.`);
  const a = anexos();
  const p = progressoDe(usuario);
  const { nivel, noNivel, precisa } = nivelDe(p.xp);
  const t = tituloDe(nivel);
  const onde = ATRIBUTOS.filter((at) => p.distribuidos?.[at.chave]).map((at) => `${at.emoji} ${at.nome} +${p.distribuidos![at.chave]}`);
  return cartao("staff", [
    tituloComIcone(await retratoDe(a, usuario, "🌟"), "🌟", `Progressão de ${f.nome}`, `Painel da equipe ・ <@${usuario}>`, "brilho"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto([
      `🌟 **Nível ${nivel}** ・ ${t.emoji} ${t.nome}`,
      `**XP total:** ${p.xp.toLocaleString("pt-BR")}${nivel < NIVEL_MAX ? ` ・ ${progresso(noNivel, precisa)}` : " ・ nível máximo"}`,
      `**Pontos:** ${p.pontosGastos} usado(s) ・ ${pontosLivres(p)} livre(s)${onde.length ? `\n-# ${onde.join(" ・ ")}` : ""}`,
    ].join("\n")),
    rodape("Toda mudança pede motivo e vai para o 📋 logs", "ok", usuario),
    divisoria(),
    linha(
      botao({ id: `admprog:xp:${usuario}`, rotulo: "Pôr/tirar XP", emoji: "➕", estilo: ButtonStyle.Primary }),
      botao({ id: `admprog:definir:${usuario}`, rotulo: "Definir XP", emoji: "✏️" }),
      botao({ id: `admprog:nivel:${usuario}`, rotulo: "Definir nível", emoji: "🌟" }),
    ),
    linha(
      botao({ id: `admprog:pontos:${usuario}`, rotulo: "Desfazer pontos", emoji: "↩️", desativado: !p.pontosGastos }),
      botao({ id: `admprog:zerar:${usuario}`, rotulo: "Zerar", emoji: "🗑️", estilo: ButtonStyle.Danger }),
    ),
  ], { anexos: a.lista, efemera: true });
}

const FORMULARIOS: Record<string, (u: string) => ReturnType<typeof formularioDeAdmin>> = {
  xp: (u) => formularioDeAdmin(`admprogform:xp:${u}`, "Pôr ou tirar XP", [campoDeTexto("valor", "Quanto?", { max: 9, ajuda: "Número com sinal: 500 põe, -500 tira." })]),
  definir: (u) => formularioDeAdmin(`admprogform:definir:${u}`, "Definir XP total", [campoDeTexto("valor", "XP total", { max: 9, valor: String(progressoDe(u).xp) })]),
  nivel: (u) => formularioDeAdmin(`admprogform:nivel:${u}`, "Definir nível", [campoDeTexto("valor", `Nível (1 a ${NIVEL_MAX})`, { max: 2, valor: String(nivelDe(progressoDe(u).xp).nivel), ajuda: "O XP vai para o começo desse nível." })]),
  pontos: (u) => formularioDeAdmin(`admprogform:pontos:${u}`, "Desfazer os pontos"),
  zerar: (u) => formularioDeAdmin(`admprogform:zerar:${u}`, "Zerar a progressão"),
};

const ACAO: Record<string, string> = { xp: "Pôr/tirar XP", definir: "Definir XP", nivel: "Definir nível", pontos: "Desfazer pontos", zerar: "Zerar" };

/** Aplica a ação numa transação (ficha e progresso juntos). Devolve o erro, ou um aviso extra. */
function aplicar(usuario: string, acao: string, valor: string): { ok: true; extra?: string } | { ok: false; erro: string } {
  const n = Number(valor.replace(/\./g, "").trim());
  if (["xp", "definir", "nivel"].includes(acao) && !Number.isInteger(n)) return { ok: false, erro: "Digite um número inteiro." };
  if (acao === "nivel" && (n < 1 || n > NIVEL_MAX)) return { ok: false, erro: `O nível vai de 1 a ${NIVEL_MAX}.` };
  return transacao(() => {
    const f = FICHAS.pegar(usuario);
    if (!f) return { ok: false as const, erro: "Essa pessoa não tem ficha aprovada." };
    const p = progressoDe(usuario);
    let r: { atributos: typeof f.atributos; progresso: typeof p; devolveu?: boolean };
    if (acao === "xp") r = comXp(f.atributos, p, p.xp + n);
    else if (acao === "definir") r = comXp(f.atributos, p, n);
    else if (acao === "nivel") r = comXp(f.atributos, p, xpNoComecoDo(n));
    else if (acao === "pontos") r = desfazerPontos(f.atributos, p);
    else if (acao === "zerar") {
      const d = desfazerPontos(f.atributos, p);
      r = { atributos: d.atributos, progresso: { xp: 0, pontosGastos: 0, distribuidos: {} } };
    } else return { ok: false as const, erro: "Ação desconhecida." };
    FICHAS.gravar(usuario, { ...f, atributos: r.atributos });
    PROGRESSO.gravar(usuario, r.progresso);
    return { ok: true as const, ...(r.devolveu ? { extra: "O nível novo dá menos pontos do que os usados: os pontos voltaram." } : {}) };
  });
}

async function depois(guild: Guild, usuario: string) {
  const f = FICHAS.pegar(usuario);
  if (f) await aplicarPotencial(guild, usuario, f.atributos, f.potencial).catch((e) => console.error("Progressão (cartão):", e));
  const membro = await guild.members.fetch(usuario).catch(() => null);
  if (membro) await sincronizarCargosDoNivel(membro, nivelDe(progressoDe(usuario).xp).nivel);
}

async function formulario(i: ModalSubmitInteraction<"cached">, acao: string, usuario: string) {
  const tela = async (p: Payload) => (i.isFromMessage() ? i.update(edicao(p)) : i.reply(p));
  const antes = resumo(usuario);
  const valor = ["xp", "definir", "nivel"].includes(acao) ? i.fields.getTextInputValue("valor") : "";
  const r = aplicar(usuario, acao, valor);
  if (!r.ok) return void (await tela(await painel(usuario, { tipo: "erro", frase: r.erro })));
  await depois(i.guild, usuario);
  await registrar(i.guild, { quem: i.user.id, alvo: usuario, sistema: "Progressão", acao: ACAO[acao] ?? acao, antes, depois: resumo(usuario), motivo: motivoDe(i) });
  await tela(await painel(usuario, { tipo: "sucesso", frase: `${ACAO[acao]}: feito. ${r.extra ?? ""}`.trim() }));
}

/** Trata `admprog:*` e `admprogform:*`. Só a equipe. Devolve true se era nosso. */
export async function tratarAdminProgresso(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("admprog:") && !id.startsWith("admprogform:")) return false;
  if (!i.isRepliable() || !i.inCachedGuild()) return true;
  if (!ehEquipe(i.member)) {
    await i.reply(efemera("bloqueio", "Só a equipe mexe na progressão."));
    return true;
  }
  const [, acao = "", usuario = ""] = id.split(":");
  if (i.isButton() && FORMULARIOS[acao]) await i.showModal(FORMULARIOS[acao](usuario));
  else if (i.isModalSubmit()) await formulario(i, acao, usuario);
  return true;
}

export const GRUPO_PROGRESSO: Grupo = {
  nome: "progresso",
  descricao: "Níveis, XP e pontos de atributo",
  subcomandos: [
    {
      nome: "painel",
      descricao: "Abre a progressão de alguém para editar (XP, nível, pontos)",
      opcoes: (s) => s.addUserOption((o) => o.setName("usuario").setDescription("De quem").setRequired(true)),
      async executar(i) {
        await i.reply(await painel(i.options.getUser("usuario", true).id));
      },
    },
  ],
};
