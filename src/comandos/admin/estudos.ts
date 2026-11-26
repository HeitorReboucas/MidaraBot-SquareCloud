// /admin-economia estudos <ação>: edição COMPLETA da equipe nos estudos (src/sistemas/estudos.ts), por comandos DIRETOS:
//   ver usuario                              — matrícula, aulas, período, vestibulares e diplomas
//   matricular usuario curso motivo          — matricula sem vestibular, requisito nem mensalidade (a regra do emprego vale)
//   aulas usuario quantidade motivo          — define as aulas do período atual
//   periodo usuario periodo motivo           — define o período atual (aulas voltam a 0; o período fica pago)
//   diploma usuario curso dar motivo         — dá ou tira um diploma (técnico em degraus: tirar o 2 tira o 3)
//   trancar usuario motivo                   — tranca a matrícula (o progresso fica)
//   cancelar usuario motivo                  — apaga a matrícula (ativa ou trancada)
//   liberar usuario motivo                   — libera hoje: vestibulares, prova, limite de aulas e cancela o minigame
// O curso vem numa lista fixa. Toda ação pede MOTIVO e vai para o 📋・logs. (Testar os minigames: /admin-economia
// empresas testar.)

import { MessageFlags, type ChatInputCommandInteraction, type SlashCommandSubcommandBuilder } from "discord.js";
import { AREAS, CURSOS, cursoPorId, type IdDoCurso } from "../../data/estudos.ts";
import { aprovacaoDe, concluirCurso, cursoDa, darDiploma, desistir, matricular, textoDosDiplomas, trancar } from "../../sistemas/estudos.ts";
import { MATRICULAS, VESTIBULARES, concluiu, matriculaAtiva, type Matricula } from "../../sistemas/estudos-dados.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import { PARTIDAS } from "../../sistemas/minigames/motor.ts";
import { ehEstudante } from "../../sistemas/moradia.ts";
import { sincronizarMatricula } from "../../sistemas/moradia-canais.ts";
import { registrar } from "../../sistemas/registro.ts";
import { cartao, divisoria, texto } from "../../ui/container.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder } from "./comum.ts";

const nome = (u: string) => FICHAS.pegar(u)?.nome ?? `<@${u}>`;
const comCurso = (s: SlashCommandSubcommandBuilder) =>
  s.addStringOption((o) => o.setName("curso").setDescription("Curso").setRequired(true).addChoices(...CURSOS.map((c) => ({ name: c.nome, value: c.id }))));
const cursoDoComando = (i: ChatInputCommandInteraction) => cursoPorId(i.options.getString("curso", true))!;

/** A matrícula em poucas palavras (para o antes → depois). */
function descrever(m: Matricula | null | undefined): string {
  if (!m) return "sem matrícula";
  const c = cursoDa(m);
  return `${c.nome}, ${m.periodo + 1}º período, ${m.aulas}/${c.aulasPorPeriodo} aulas${m.pago ? "" : ", sem pagar"}${m.trancada ? ", trancada" : ""}`;
}

const log = (i: ChatInputCommandInteraction, acao: string, alvo: string, antes: string, depois: string) =>
  registrar(i.guild, { quem: i.user.id, alvo, sistema: "Estudos", acao, antes, depois, motivo: motivoDoComando(i) });
const sincronizar = (i: ChatInputCommandInteraction, u: string) => (i.guild ? sincronizarMatricula(i.guild, u, ehEstudante(u)).catch(() => {}) : Promise.resolve());

export const GRUPO_ESTUDOS: Grupo = {
  nome: "estudos",
  descricao: "Estudos: matrículas, aulas, provas e diplomas",
  subcomandos: [
    {
      nome: "ver",
      descricao: "Matrícula, aulas, período, vestibulares e diplomas de alguém",
      opcoes: (s) => comUsuario(s, "De quem"),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const m = MATRICULAS.pegar(u);
        const vest = AREAS.map((a) => {
          const v = VESTIBULARES.pegar(`${u}:${a}`);
          const ok = aprovacaoDe(u, a);
          return v ? `${cursoPorId(a)!.emoji} ${cursoPorId(a)!.nome}: tentou em ${v.dia}${ok ? ` ・ aprovado(a)${ok.bolsa ? `, bolsa ${Math.round(ok.bolsa * 100)}%` : ""}` : ""}` : null;
        }).filter(Boolean);
        await i.reply(cartao("staff", [
          texto(`## 🎓 Estudos de ${nome(u)}\n-# ${ehEstudante(u) ? "É estudante (cargo 🎓 Matriculado(a))" : "Não é estudante agora"}`),
          divisoria(),
          texto([
            `**Matrícula:** ${descrever(m)}`,
            m?.aula ? `📖 Aula aberta: ${m.aula.caracteres} caracteres` : null,
            m?.bolsa ? `Bolsa de ${Math.round(m.bolsa * 100)}%` : null,
            m?.diaDaProva ? `📝 Última prova: ${m.diaDaProva}` : null,
            `**Diplomas:** ${textoDosDiplomas(u) ?? "nenhum"}`,
            vest.length ? `**Vestibulares:**\n${vest.join("\n")}` : null,
          ].filter(Boolean).join("\n")),
        ], { efemera: true }));
      },
    },
    {
      nome: "matricular",
      descricao: "Matricula sem vestibular, requisito nem mensalidade (estudante fica só com o meio período)",
      opcoes: (s) => comMotivo(comCurso(comUsuario(s))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const c = cursoDoComando(i);
        const antes = descrever(MATRICULAS.pegar(u));
        const r = matricular(u, c.id, "banco", { forcar: true });
        if (!r.ok) return responder(i, "erro", r.erro);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        await sincronizar(i, u);
        const depois = descrever(MATRICULAS.pegar(u));
        await log(i, "Matricular", u, antes, depois);
        await feito(i, `${nome(u)} matriculado(a) em **${c.nome}**.${r.viraMeio ? " O emprego virou meio período." : ""}`, antes, depois);
      },
    },
    {
      nome: "aulas",
      descricao: "Define as aulas do período atual (no máximo, libera a prova)",
      opcoes: (s) => comMotivo(comUsuario(s).addIntegerOption((o) => o.setName("quantidade").setDescription("Aulas no período").setRequired(true).setMinValue(0).setMaxValue(20))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const m = MATRICULAS.pegar(u);
        if (!m) return responder(i, "info", `${nome(u)} não tem matrícula.`);
        const aulas = Math.min(i.options.getInteger("quantidade", true), cursoDa(m).aulasPorPeriodo);
        const antes = descrever(m);
        MATRICULAS.gravar(u, { ...m, aulas });
        const depois = descrever(MATRICULAS.pegar(u));
        await log(i, "Definir aulas", u, antes, depois);
        await feito(i, `Aulas de ${nome(u)}: **${aulas}/${cursoDa(m).aulasPorPeriodo}**.`, antes, depois);
      },
    },
    {
      nome: "periodo",
      descricao: "Define o período atual (as aulas voltam a 0; o período fica pago)",
      opcoes: (s) => comMotivo(comUsuario(s).addIntegerOption((o) => o.setName("periodo").setDescription("Período (1 a 4)").setRequired(true).setMinValue(1).setMaxValue(4))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const m = MATRICULAS.pegar(u);
        if (!m) return responder(i, "info", `${nome(u)} não tem matrícula.`);
        const periodo = i.options.getInteger("periodo", true);
        if (periodo > cursoDa(m).periodos) return responder(i, "erro", `${cursoDa(m).nome} tem ${cursoDa(m).periodos} período(s).`);
        const antes = descrever(m);
        MATRICULAS.gravar(u, { ...m, periodo: periodo - 1, aulas: 0, pago: true });
        const depois = descrever(MATRICULAS.pegar(u));
        await log(i, "Definir período", u, antes, depois);
        await feito(i, `${nome(u)} agora está no **${periodo}º período**.`, antes, depois);
      },
    },
    {
      nome: "diploma",
      descricao: "Dá ou tira um diploma (técnico em degraus: dar o 3 dá o 1 e o 2)",
      opcoes: (s) => comMotivo(comCurso(comUsuario(s)).addBooleanOption((o) => o.setName("dar").setDescription("Sim: dá; não: tira").setRequired(true))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        if (!FICHAS.pegar(u)) return responder(i, "erro", "Essa pessoa não tem ficha aprovada.");
        const c = cursoDoComando(i);
        const dar = i.options.getBoolean("dar", true);
        if (concluiu(u, c.id) === dar) return responder(i, "info", `${nome(u)} ${dar ? "já tem" : "não tem"} o diploma de ${c.nome}.`);
        const antes = textoDosDiplomas(u) ?? "nenhum";
        // Dar o diploma do curso que a pessoa está cursando encerra a matrícula (sem notícia).
        if (dar && MATRICULAS.pegar(u)?.curso === c.id) concluirCurso(u, c, Date.now(), { noticia: false });
        else darDiploma(u, c.id as IdDoCurso, Date.now(), !dar);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        await sincronizar(i, u);
        const depois = textoDosDiplomas(u) ?? "nenhum";
        await log(i, dar ? "Dar diploma" : "Tirar diploma", u, antes, depois);
        await feito(i, `${dar ? "Diploma dado" : "Diploma tirado"}: ${c.nome}.`, antes, depois);
      },
    },
    {
      nome: "trancar",
      descricao: "Tranca a matrícula (o progresso fica; o meio período volta a ser o principal)",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const antes = descrever(MATRICULAS.pegar(u));
        const r = trancar(u);
        if (!r.ok) return responder(i, "info", `${nome(u)}: ${r.erro}`);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        await sincronizar(i, u);
        const depois = descrever(MATRICULAS.pegar(u));
        await log(i, "Trancar matrícula", u, antes, depois);
        await feito(i, `Matrícula de ${nome(u)} trancada.`, antes, depois);
      },
    },
    {
      nome: "cancelar",
      descricao: "Apaga a matrícula (ativa ou trancada); o progresso some, os diplomas ficam",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const m = desistir(u);
        if (!m) return responder(i, "info", `${nome(u)} não tem matrícula.`);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        await sincronizar(i, u);
        await log(i, "Cancelar matrícula", u, descrever(m), "sem matrícula");
        await feito(i, `Matrícula de ${nome(u)} cancelada.`, descrever(m), "sem matrícula");
      },
    },
    {
      nome: "liberar",
      descricao: "Libera hoje: vestibulares, a prova, o limite de aulas e cancela o minigame",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const vest = VESTIBULARES.todos().filter(([id, v]) => id.startsWith(`${u}:`) && v.dia);
        const m = matriculaAtiva(u);
        const tinha = PARTIDAS.pegar(u);
        for (const [id, v] of vest) VESTIBULARES.gravar(id, { ...v, dia: "" });
        if (m) {
          const { diaDaProva: _p, diaDaAula: _a, aulasNoDia: _n, ...sem } = m;
          MATRICULAS.gravar(u, sem);
        }
        PARTIDAS.apagar(u);
        const antes = `${vest.length} vestibular(es) marcado(s)${m ? ", prova e aulas de hoje" : ""}${tinha ? ", minigame em andamento" : ""}`;
        await log(i, "Liberar estudos de hoje", u, antes, "liberado");
        await feito(i, "Liberado: pode fazer vestibular, prova e aulas de novo hoje.", antes, "liberado");
      },
    },
  ],
};
