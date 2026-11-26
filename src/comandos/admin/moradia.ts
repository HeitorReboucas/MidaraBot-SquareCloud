// /admin-mundo moradia <ação>: a equipe na moradia (regra do dono: todo sistema tem o seu /admin), por comandos
// DIRETOS (sem painel, pedido do dono 25/11/2026):
//   ver usuario                          — moradias, hospedagem e matrícula
//   estudante usuario matriculado motivo — marca/desmarca estudante (o dormitório)
//   tirar usuario tipo motivo            — tira uma moradia (o canal some e o baú volta para a mochila; nada de dinheiro volta)
//   refazer-canal usuario tipo motivo    — refaz permissões e membros do canal
//   encerrar-hotel usuario motivo        — encerra a hospedagem do hotel e tranca o quarto
//   comodo usuario tipo comodo nivel motivo [numero] — define o nível de um cômodo (cria se não existir)
//   obra usuario tipo acao motivo        — conclui agora ou cancela a obra (cancelar devolve TUDO a quem pagou, da reserva)
//   contas usuario tipo motivo           — perdoa as contas atrasadas (a luz volta; nenhum dinheiro se move)
//   responsavel usuario tipo pessoa sim motivo — põe ou tira um morador de 🔑 responsável
// Toda ação pede MOTIVO e vai para o 📋・logs.

import { MessageFlags, type SlashCommandSubcommandBuilder } from "discord.js";
import { COMODOS, TIPOS_DE_COMODO, ehComodo } from "../../data/comodos.ts";
import { MORADIAS, QUARTOS, ehTipo } from "../../data/moradias.ts";
import { cancelarObra, concluirObraAgora, definirNivel } from "../../sistemas/casa.ts";
import { comodosDe, iptuDe, nomeDoComodo, semanalTotal, textoDoBau, valorDe } from "../../sistemas/casa-efeitos.ts";
import { definirResponsavel } from "../../sistemas/convivencia.ts";
import { postsDosComodos } from "../../sistemas/casa-telas.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import { retratoDe } from "../../sistemas/mochila.ts";
import {
  ESTUDANTES, HOSPEDAGENS, MORADIAS_, cidadeDe, desocupar, ehEstudante, hospedagemDe, idDaMoradia, moradiaDe, moradiasDe, nomeDaMoradia,
} from "../../sistemas/moradia.ts";
import { apagarCanal, fecharQuarto, garantirCanal, sincronizarMatricula } from "../../sistemas/moradia-canais.ts";
import { registrar } from "../../sistemas/registro.ts";
import { cartao, divisoria, texto, tituloComIcone, type Payload } from "../../ui/container.ts";
import { anexos } from "../../ui/icone.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder } from "./comum.ts";

const nome = (u: string) => FICHAS.pegar(u)?.nome ?? `<@${u}>`;

async function telaDaMoradia(u: string): Promise<Payload> {
  const a = anexos();
  const minhas = moradiasDe(u).map(([, m]) => m);
  const h = hospedagemDe(u);
  const ativo = !!h && h.ate > Date.now();
  return cartao("staff", [
    tituloComIcone(await retratoDe(a, u, "🏠"), "🏠", `Moradia de ${nome(u)}`, `Vista da equipe ・ <@${u}>`, "brilho",
      `-# 🎓 ${ehEstudante(u) ? "Matriculado(a): usa o dormitório" : "Não é estudante matriculado(a)"}`),
    divisoria(),
    texto(minhas.length
      ? minhas.map((m) => [
        `${MORADIAS[m.tipo].emoji} **${MORADIAS[m.tipo].nome}** ・ ${cidadeDe(m)} ・ ${m.privada ? "privada" : "aberta"} ・ baú ${textoDoBau(m)} ・ ${m.moradores.length} morador(es)${m.canal ? ` ・ <#${m.canal}>` : " ・ sem canal"}${m.atrasada ? " ・ ⚠️ atrasada" : ""}`,
        `-# ${comodosDe(m).map((c) => `${COMODOS[c.tipo].emoji} ${nomeDoComodo(c)} ${c.nivel}`).join(" ・ ")} ・ vale ${valorDe(m).toLocaleString("pt-BR")} M¥`,
        m.obra ? `-# 🔨 Obra: ${COMODOS[m.obra.tipo].emoji} ${nomeDoComodo({ id: m.obra.comodo, tipo: m.obra.tipo })} → nível ${m.obra.nivel}, pronta <t:${Math.floor(m.obra.ate / 1000)}:R> (${m.obra.custo.toLocaleString("pt-BR")} M¥, pagou ${nome(m.obra.pagou ?? m.dono)})` : null,
        `-# 💡 Contas: ${semanalTotal(m).toLocaleString("pt-BR")} M¥/semana (IPTU ${iptuDe(m).toLocaleString("pt-BR")}), próximas <t:${Math.floor(m.vence / 1000)}:R>${m.devendo ? ` ・ ⚠️ SEM LUZ, devendo ${m.devendo.toLocaleString("pt-BR")} M¥` : ""}`,
        (m.responsaveis ?? []).length ? `-# 🔑 Responsáveis: ${(m.responsaveis ?? []).map(nome).join(", ")}` : null,
      ].filter(Boolean).join("\n")).join("\n")
      : "-# Nenhuma moradia."),
    texto(h ? `🛎️ Hotel: ${QUARTOS[h.tipo].nome} ${ativo ? `até <t:${Math.floor(h.ate / 1000)}:f>` : "(vencido)"}` : "-# Sem hospedagem."),
    texto("-# Mudar: /admin-mundo moradia estudante, tirar, refazer-canal, encerrar-hotel, comodo, obra, contas ou responsavel."),
  ], { anexos: a.lista, efemera: true });
}

/** Usuário + o tipo de moradia (os três tipos: apartamento, casa, mansão). */
const comTipo = (s: SlashCommandSubcommandBuilder) => comUsuario(s, "Dono da moradia")
  .addStringOption((o) => o.setName("tipo").setDescription("Qual moradia").setRequired(true)
    .addChoices(...Object.entries(MORADIAS).map(([valor, m]) => ({ name: `${m.emoji} ${m.nome}`, value: valor }))));

export const GRUPO_MORADIA: Grupo = {
  nome: "moradia",
  descricao: "Moradia: casas, hotel e estudantes (dormitório)",
  subcomandos: [
    {
      nome: "ver",
      descricao: "As moradias, a hospedagem e a matrícula de alguém",
      opcoes: (s) => comUsuario(s),
      async executar(i) {
        await i.reply(await telaDaMoradia(i.options.getUser("usuario", true).id));
      },
    },
    {
      nome: "estudante",
      descricao: "Marca ou desmarca alguém como estudante matriculado (usa o dormitório)",
      opcoes: (s) => comMotivo(comUsuario(s)
        .addBooleanOption((o) => o.setName("matriculado").setDescription("Sim: estudante; não: deixa de ser").setRequired(true))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const quer = i.options.getBoolean("matriculado", true);
        // A marca da equipe (o dormitório); quem está matriculado(a) num curso já é estudante por isso (src/sistemas/estudos.ts).
        const era = !!ESTUDANTES.pegar(u);
        if (era === quer) return responder(i, "info", `${nome(u)} ${era ? "já está marcado(a)" : "não está marcado(a)"} como estudante pela equipe.`);
        if (quer) ESTUDANTES.gravar(u, { desde: Date.now(), por: i.user.id });
        else ESTUDANTES.apagar(u);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        await sincronizarMatricula(i.guild, u, ehEstudante(u));
        const [antes, depois] = era ? ["estudante", "-"] : ["-", "estudante"];
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Moradia", acao: quer ? "Marcar estudante" : "Desmarcar estudante", antes, depois, motivo: motivoDoComando(i) });
        await feito(i, quer ? `${nome(u)} agora é estudante: usa o dormitório.` : `${nome(u)} não está mais marcado(a) como estudante${ehEstudante(u) ? " (mas continua matriculado(a) num curso)" : ""}.`, antes, depois);
      },
    },
    {
      nome: "tirar",
      descricao: "Tira uma moradia (o canal some e o baú volta para a mochila; o dinheiro não volta)",
      opcoes: (s) => comMotivo(comTipo(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const tipo = i.options.getString("tipo", true);
        if (!ehTipo(tipo) || !moradiaDe(u, tipo)) return responder(i, "erro", `${nome(u)} não tem essa moradia.`);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const m = desocupar(idDaMoradia(u, tipo));
        if (m) await apagarCanal(i.guild, m);
        const antes = m ? `${nomeDaMoradia(m)} (${cidadeDe(m)})` : "-";
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Moradia", acao: "Tirar moradia", antes, depois: "sem a moradia; baú na mochila", motivo: motivoDoComando(i) });
        await feito(i, "Moradia tirada; o baú voltou para a mochila.", antes, "sem a moradia");
      },
    },
    {
      nome: "refazer-canal",
      descricao: "Refaz o canal de uma moradia (permissões e membros)",
      opcoes: (s) => comMotivo(comTipo(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const tipo = i.options.getString("tipo", true);
        if (!ehTipo(tipo) || !moradiaDe(u, tipo)) return responder(i, "erro", `${nome(u)} não tem essa moradia.`);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        await garantirCanal(i.guild, u, tipo).catch((e) => console.error("Moradia:", e));
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Moradia", acao: `Refazer canal (${MORADIAS[tipo].nome})`, antes: "-", depois: "permissões e membros refeitos", motivo: motivoDoComando(i) });
        await responder(i, "sucesso", `Canal da ${MORADIAS[tipo].nome.toLowerCase()} de ${nome(u)} refeito.`);
      },
    },
    {
      nome: "comodo",
      descricao: "Nível de um cômodo (cria se faltar)",
      opcoes: (s) => comMotivo(comTipo(s)
        .addStringOption((o) => o.setName("comodo").setDescription("Qual cômodo").setRequired(true)
          .addChoices(...TIPOS_DE_COMODO.map((t) => ({ name: COMODOS[t].nome, value: t }))))
        .addIntegerOption((o) => o.setName("nivel").setDescription("Nível (1 a 5)").setRequired(true).setMinValue(1).setMaxValue(5)))
        .addIntegerOption((o) => o.setName("numero").setDescription("Qual deles (2 = o segundo)").setMinValue(1).setMaxValue(5)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const tipo = i.options.getString("tipo", true);
        const t = i.options.getString("comodo", true);
        if (!ehTipo(tipo) || !ehComodo(t)) return responder(i, "erro", "Tipo ou cômodo inválido.");
        const r = definirNivel(u, tipo, t, i.options.getInteger("numero") ?? 1, i.options.getInteger("nivel", true));
        if (!r.ok) return responder(i, "erro", r.erro);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const m = moradiaDe(u, tipo);
        if (m) await postsDosComodos(i.guild, m).catch((e) => console.error("Mansão (cômodos):", e));
        const antes = r.antes ? `nível ${r.antes}` : "sem o cômodo";
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Moradia", acao: `Cômodo (${MORADIAS[tipo].nome})`, antes, depois: r.frase, motivo: motivoDoComando(i) });
        await feito(i, r.frase, antes, r.frase);
      },
    },
    {
      nome: "obra",
      descricao: "Conclui ou cancela uma obra (cancelar devolve tudo)",
      opcoes: (s) => comMotivo(comTipo(s)
        .addStringOption((o) => o.setName("acao").setDescription("O que fazer").setRequired(true)
          .addChoices({ name: "Concluir agora", value: "concluir" }, { name: "Cancelar (devolve)", value: "cancelar" }))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const tipo = i.options.getString("tipo", true);
        const m = ehTipo(tipo) ? moradiaDe(u, tipo) : null;
        if (!ehTipo(tipo) || !m?.obra) return responder(i, "info", `${nome(u)} não tem obra nessa moradia.`);
        const o = m.obra;
        const antes = `${COMODOS[o.tipo].nome} → nível ${o.nivel} (pronta em ${new Date(o.ate).toISOString()})`;
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        let depois: string;
        if (i.options.getString("acao", true) === "concluir") {
          const nova = concluirObraAgora(u, tipo);
          if (nova) await postsDosComodos(i.guild, nova).catch((e) => console.error("Mansão (cômodos):", e));
          depois = "obra concluída";
        } else {
          const r = cancelarObra(null, u, tipo, Date.now(), true);
          if (!r.ok) return responder(i, "erro", r.erro);
          depois = r.frase;
        }
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Moradia", acao: `Obra (${MORADIAS[tipo].nome})`, antes, depois, motivo: motivoDoComando(i) });
        await feito(i, depois, antes, depois);
      },
    },
    {
      nome: "contas",
      descricao: "Perdoa as contas atrasadas (a luz volta)",
      opcoes: (s) => comMotivo(comTipo(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const tipo = i.options.getString("tipo", true);
        const m = ehTipo(tipo) ? moradiaDe(u, tipo) : null;
        if (!ehTipo(tipo) || !m) return responder(i, "erro", `${nome(u)} não tem essa moradia.`);
        if (!m.devendo) return responder(i, "info", "Não há conta atrasada.");
        const antes = `devendo ${m.devendo.toLocaleString("pt-BR")} M¥ (sem luz)`;
        const { devendo: _d, atrasada: _a, ...resto } = m;
        MORADIAS_.gravar(idDaMoradia(u, tipo), resto);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Moradia", acao: `Perdoar contas (${MORADIAS[tipo].nome})`, antes, depois: "sem dívida, com luz", motivo: motivoDoComando(i) });
        await feito(i, "Contas perdoadas: a luz e a água voltaram.", antes, "sem dívida");
      },
    },
    {
      nome: "responsavel",
      descricao: "Põe ou tira um morador de responsável",
      opcoes: (s) => comMotivo(comTipo(s)
        .addUserOption((o) => o.setName("pessoa").setDescription("O morador").setRequired(true))
        .addBooleanOption((o) => o.setName("sim").setDescription("Sim: responsável; não: morador").setRequired(true))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const tipo = i.options.getString("tipo", true);
        const alvo = i.options.getUser("pessoa", true).id;
        const sim = i.options.getBoolean("sim", true);
        if (!ehTipo(tipo) || !moradiaDe(u, tipo)) return responder(i, "erro", `${nome(u)} não tem essa moradia.`);
        const r = definirResponsavel(u, u, tipo, alvo, sim);
        if (!r.ok) return responder(i, "erro", r.erro);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const [antes, depois] = sim ? ["morador", "responsável"] : ["responsável", "morador"];
        await registrar(i.guild, { quem: i.user.id, alvo, sistema: "Moradia", acao: `Responsável (${MORADIAS[tipo].nome} de ${nome(u)})`, antes, depois, motivo: motivoDoComando(i) });
        await feito(i, `${nome(alvo)}: ${r.frase}`, antes, depois);
      },
    },
    {
      nome: "encerrar-hotel",
      descricao: "Encerra a hospedagem do hotel e tranca o quarto",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const h = hospedagemDe(u);
        if (!h || h.ate <= Date.now()) return responder(i, "info", `${nome(u)} não está hospedado(a).`);
        HOSPEDAGENS.gravar(u, { ...h, ate: Date.now(), fechado: true });
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        if (h.topico) await fecharQuarto(i.guild, h.topico);
        const antes = `${QUARTOS[h.tipo].nome} até ${new Date(h.ate).toISOString()}`;
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Moradia", acao: "Encerrar hospedagem", antes, depois: "encerrada", motivo: motivoDoComando(i) });
        await feito(i, "Hospedagem encerrada e quarto trancado.", antes, "encerrada");
      },
    },
  ],
};
