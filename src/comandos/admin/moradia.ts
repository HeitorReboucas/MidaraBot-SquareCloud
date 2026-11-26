// /admin moradia pessoa usuario: a equipe na moradia (regra do dono: todo sistema tem o seu /admin). Vê as
// moradias, a hospedagem e a matrícula; marca/desmarca estudante (o dormitório), tira uma moradia (o canal some e
// o baú volta para a mochila; nada de dinheiro volta), refaz o canal e encerra a hospedagem do hotel.
// Toda ação pede MOTIVO e vai para o 📋・logs.
//
// IDs: admcasa:<estudante|refazer|tirar|hotel>:<usuário>[:<tipo>] | formulários admcasaform:<ação>:<usuário>[:<tipo>]

import { ButtonStyle, type Interaction, type ModalSubmitInteraction } from "discord.js";
import { MORADIAS, QUALIDADES, QUARTOS, ehTipo, type TipoDeMoradia } from "../../data/moradias.ts";
import { ehEquipe } from "../../sistemas/equipe.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import { retratoDe } from "../../sistemas/mochila.ts";
import {
  ESTUDANTES, HOSPEDAGENS, cidadeDe, desocupar, ehEstudante, hospedagemDe, idDaMoradia, moradiaDe, moradiasDe, nomeDaMoradia, ocupadoNoBau,
  espacoDoBau,
} from "../../sistemas/moradia.ts";
import { apagarCanal, fecharQuarto, garantirCanal, sincronizarMatricula } from "../../sistemas/moradia-canais.ts";
import { formularioDeAdmin, motivoDe, registrar } from "../../sistemas/registro.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, menu, texto, tituloComIcone, type Payload, type TipoAviso } from "../../ui/container.ts";
import { anexos } from "../../ui/icone.ts";
import type { Grupo } from "../tipos.ts";

type Recado = { tipo: TipoAviso; frase: string };
const nome = (u: string) => FICHAS.pegar(u)?.nome ?? `<@${u}>`;

async function painel(u: string, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const minhas = moradiasDe(u).map(([, m]) => m);
  const h = hospedagemDe(u);
  const ativo = !!h && h.ate > Date.now();
  return cartao("staff", [
    tituloComIcone(await retratoDe(a, u, "🏠"), "🏠", `Moradia de ${nome(u)}`, `Painel da equipe ・ <@${u}>`, "brilho",
      `-# 🎓 ${ehEstudante(u) ? "Matriculado(a): usa o dormitório" : "Não é estudante matriculado(a)"}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(minhas.length
      ? minhas.map((m) => `${MORADIAS[m.tipo].emoji} **${MORADIAS[m.tipo].nome}** ${QUALIDADES[m.qualidade].nome} ・ ${cidadeDe(m)} ・ ${m.modo} ・ ${m.privada ? "privada" : "aberta"}${m.adulta ? " ・ +18" : ""} ・ baú ${ocupadoNoBau(m)}/${espacoDoBau(m)} ・ ${m.moradores.length} morador(es)${m.canal ? ` ・ <#${m.canal}>` : " ・ sem canal"}${m.atrasada ? " ・ ⚠️ atrasada" : ""}`).join("\n")
      : "-# Nenhuma moradia."),
    texto(h ? `🛎️ Hotel: ${QUARTOS[h.tipo].nome} ${ativo ? `até <t:${Math.floor(h.ate / 1000)}:f>` : "(vencido)"}` : "-# Sem hospedagem."),
    minhas.length ? menu(`admcasa:tirar:${u}`, "🏚️ Tirar uma moradia (o canal some, o baú volta)", minhas.map((m) => ({ valor: m.tipo, rotulo: MORADIAS[m.tipo].nome, emoji: MORADIAS[m.tipo].emoji }))) : null,
    minhas.length ? menu(`admcasa:refazer:${u}`, "🔧 Refazer o canal (permissões e membros)", minhas.map((m) => ({ valor: m.tipo, rotulo: MORADIAS[m.tipo].nome, emoji: MORADIAS[m.tipo].emoji }))) : null,
    linha(
      botao({ id: `admcasa:estudante:${u}`, rotulo: ehEstudante(u) ? "Desmarcar estudante" : "Marcar estudante", emoji: "🎓", estilo: ehEstudante(u) ? ButtonStyle.Secondary : ButtonStyle.Primary }),
      botao({ id: `admcasa:hotel:${u}`, rotulo: "Encerrar hospedagem", emoji: "🛎️", desativado: !ativo }),
    ),
  ], { anexos: a.lista, efemera: true });
}

/** Trata `admcasa:*` e `admcasaform:*`. Só a equipe. */
export async function tratarAdminMoradia(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("admcasa:") && !id.startsWith("admcasaform:")) return false;
  if (!i.isRepliable() || !i.inCachedGuild()) return true;
  if (!ehEquipe(i.member)) {
    await i.reply(cartao("aviso", [aviso("bloqueio", "Só a equipe mexe nas moradias dos outros.")], { efemera: true }));
    return true;
  }
  const [prefixo, acao = "", u = "", tipo = ""] = id.split(":");
  if (prefixo === "admcasaform" && i.isModalSubmit()) return void (await formulario(i, acao, u, tipo)), true;
  const escolhido = i.isStringSelectMenu() ? i.values[0] ?? "" : "";
  const titulos: Record<string, string> = {
    estudante: ehEstudante(u) ? `Desmarcar estudante: ${nome(u)}` : `Marcar estudante: ${nome(u)}`,
    hotel: `Encerrar hospedagem: ${nome(u)}`,
    tirar: `Tirar ${MORADIAS[escolhido as TipoDeMoradia]?.nome ?? ""} de ${nome(u)}`,
    refazer: `Refazer canal: ${nome(u)}`,
  };
  if (!titulos[acao] || !(i.isButton() || i.isStringSelectMenu())) return true;
  await i.showModal(formularioDeAdmin(`admcasaform:${acao}:${u}${escolhido ? `:${escolhido}` : ""}`, titulos[acao]!));
  return true;
}

async function formulario(i: ModalSubmitInteraction<"cached">, acao: string, u: string, tipo: string) {
  const tela = async (p: Payload) => (i.isFromMessage() ? i.update(edicao(p)) : i.reply(p));
  const log = (oque: string, antes: string, depois: string) =>
    registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Moradia", acao: oque, antes, depois, motivo: motivoDe(i) });
  if (acao === "estudante") {
    const era = ehEstudante(u);
    if (era) ESTUDANTES.apagar(u);
    else ESTUDANTES.gravar(u, { desde: Date.now(), por: i.user.id });
    await sincronizarMatricula(i.guild, u, !era);
    await log(era ? "Desmarcar estudante" : "Marcar estudante", era ? "estudante" : "-", era ? "-" : "estudante");
    return void (await tela(await painel(u, { tipo: "sucesso", frase: era ? "Não é mais estudante." : "Agora é estudante: usa o dormitório." })));
  }
  if (acao === "hotel") {
    const h = hospedagemDe(u);
    if (!h) return void (await tela(await painel(u)));
    HOSPEDAGENS.gravar(u, { ...h, ate: Date.now(), fechado: true });
    if (h.topico) await fecharQuarto(i.guild, h.topico);
    await log("Encerrar hospedagem", `${QUARTOS[h.tipo].nome} até ${new Date(h.ate).toISOString()}`, "encerrada");
    return void (await tela(await painel(u, { tipo: "sucesso", frase: "Hospedagem encerrada e quarto trancado." })));
  }
  if (!ehTipo(tipo) || !moradiaDe(u, tipo)) return void (await tela(await painel(u, { tipo: "erro", frase: "Essa moradia não existe mais." })));
  if (acao === "refazer") {
    await garantirCanal(i.guild, u, tipo).catch((e) => console.error("Moradia:", e));
    await log(`Refazer canal (${MORADIAS[tipo].nome})`, "-", "permissões e membros refeitos");
    return void (await tela(await painel(u, { tipo: "sucesso", frase: "Canal refeito." })));
  }
  if (acao === "tirar") {
    const m = desocupar(idDaMoradia(u, tipo));
    if (m) await apagarCanal(i.guild, m);
    await log(`Tirar moradia`, m ? `${nomeDaMoradia(m)} (${cidadeDe(m)})` : "-", "sem a moradia; baú na mochila");
    return void (await tela(await painel(u, { tipo: "sucesso", frase: "Moradia tirada; o baú voltou para a mochila." })));
  }
}

export const GRUPO_MORADIA: Grupo = {
  nome: "moradia",
  descricao: "Moradia: casas, hotel e estudantes (dormitório)",
  subcomandos: [
    {
      nome: "pessoa",
      descricao: "As moradias e a hospedagem de alguém; marcar estudante, tirar moradia, refazer canal",
      opcoes: (s) => s.addUserOption((o) => o.setName("usuario").setDescription("Quem").setRequired(true)),
      async executar(i) {
        await i.reply(await painel(i.options.getUser("usuario", true).id));
      },
    },
  ],
};
