// /admin empresas <ação>: edição COMPLETA da equipe nos empregos (pedido do dono, 25/11/2026), por comandos
// DIRETOS (sem painel):
//   ver empresa                                       — caixa, pago no mês, cargos, funcionários e pendências
//   pessoa usuario                                    — o emprego de alguém, minigame e entrevistas
//   contratar usuario empresa motivo [cargo]          — contrata ou troca de empresa (sem pedir requisito)
//   cargo usuario cargo motivo                        — muda o cargo no emprego principal
//   desligar usuario motivo [meio-periodo]            — desliga do principal (ou do meio período)
//   liberar usuario motivo                            — libera as entrevistas de hoje e cancela o minigame em andamento
//   ponto usuario resultado motivo                    — define o ponto do turno aberto
//   editar-cargo empresa cargo motivo [vagas] [salario] [atributo] [nivel] [turnos]
//   caixa empresa valor motivo                        — positivo: sai da reserva para o caixa; negativo: volta à reserva
//   testar jogo [atividade]                           — a equipe joga qualquer minigame (entrevista/ponto de uma empresa,
//                                                       vestibular/prova de um curso) para ver como é; nada muda.
//                                                       atividade: abre na Activity do Discord (só a cozinha, por enquanto)
// empresa e cargo vêm pelo autocompletar. Toda ação pede MOTIVO e vai para o 📋・logs. Dinheiro só muda de
// lugar (nada nasce).

import { ApplicationFlags, MessageFlags, type AutocompleteInteraction, type ChatInputCommandInteraction, type SlashCommandSubcommandBuilder } from "discord.js";
import { EMPRESAS, empresaPorId, type Empresa } from "../../data/empresas.ts";
import { SemSaldo, mover, saldoDe } from "../../sistemas/economia.ts";
import { CONFIG, EMPREGOS, ENTREVISTAS, PENDENTES, cargosDe, contratar, desligar, empregados, empregoDe, pagoNoMes, resultadoDoPonto } from "../../sistemas/empregos.ts";
import { PARTIDAS, RESULTADOS, donoDoJogo, iniciarPartida, jogoDa, type Nivel } from "../../sistemas/minigames/motor.ts";
import { telaDoMinigame } from "../../sistemas/minigames/tela.ts";
import { JOGOS_DE_ESTUDO } from "../../sistemas/minigames/jogos-estudo.ts";
import { JOGOS_DA_COZINHA } from "../../sistemas/minigames/jogos-cozinha.ts";
import { JOGOS_DE_LAZER } from "../../sistemas/minigames/jogos-lazer.ts";
import { CURSOS } from "../../data/estudos.ts";
import { corDoUsuario } from "../../sistemas/cor-pessoal.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import { ienes, retratoDe } from "../../sistemas/mochila.ts";
import { registrar } from "../../sistemas/registro.ts";
import { cartao, divisoria, edicao, texto, tituloComIcone, type Payload } from "../../ui/container.ts";
import { anexos } from "../../ui/icone.ts";
import type { Grupo } from "../tipos.ts";
import { abreNaAtividade, comecarTesteNaAtividade } from "../../atividade/cozinha.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder, sugerir, usuarioDigitado } from "./comum.ts";

const nome = (u: string) => FICHAS.pegar(u)?.nome ?? `<@${u}>`;

async function telaDaEmpresa(e: Empresa): Promise<Payload> {
  const a = anexos();
  const cargos = cargosDe(e);
  const pendentes = PENDENTES.todos().filter(([, p]) => p.empresa === e.id);
  const gente = empregados(e.id).map(([u, emp]) => `${cargos[emp.cargo]!.nome}: **${nome(u)}** ・ experiência: ${emp.turnos} turno(s)${emp.turno ? " ・ 🕐 em turno" : ""}`);
  return cartao("staff", [
    tituloComIcone(await a.icone(e.emoji), e.emoji, e.nome, `${e.tipo === "publica" ? "Pública" : "Comércio"} ・ vista da equipe`, "brilho"),
    divisoria(),
    texto([
      `**Caixa:** ${ienes(saldoDe(`empresa:${e.id}`))} ・ **Pago este mês:** ${ienes(pagoNoMes(e.id))}`,
      `**Salários pendentes:** ${pendentes.length} (${ienes(pendentes.reduce((s, [, p]) => s + p.valor, 0))})`,
    ].join("\n")),
    divisoria(),
    texto(cargos.map((c, n) => `**${n + 1}. ${c.nome}** ・ ${ienes(c.salario)}/turno ・ ${empregados(e.id, n).length}/${c.vagas} vaga(s)\n-# requisitos: atributo ${c.reqAtributo}, nível ${c.reqNivel}, tempo de experiência de ${c.reqTurnos} turno(s)`).join("\n")),
    divisoria(),
    texto(gente.length ? `**Funcionários**\n${gente.join("\n")}` : "-# Ninguém trabalha aqui ainda."),
    texto("-# Mudar: /admin-economia empresas editar-cargo ou caixa."),
  ], { anexos: a.lista, efemera: true });
}

async function telaDaPessoa(u: string): Promise<Payload> {
  const a = anexos();
  const emp = empregoDe(u);
  const e = emp && empresaPorId(emp.empresa);
  const meio = empregoDe(u, "meio");
  const em = meio && empresaPorId(meio.empresa);
  const pendentes = PENDENTES.todos().filter(([, p]) => p.usuario === u);
  const partida = PARTIDAS.pegar(u);
  const entrevistas = ENTREVISTAS.todos().filter(([id]) => id.startsWith(`${u}:`)).map(([id, x]) => `${empresaPorId(id.split(":")[1])?.nome ?? id} (${x.dia})`);
  const ponto = emp?.turno?.nivel ? RESULTADOS[emp.turno.nivel] : null;
  return cartao("staff", [
    tituloComIcone(await retratoDe(a, u, "💼"), "💼", `Trabalho de ${nome(u)}`, `Vista da equipe ・ <@${u}>`, "brilho"),
    divisoria(),
    texto(emp && e
      ? `**${e.emoji} ${e.nome}** ・ ${cargosDe(e)[emp.cargo]!.nome}\n-# Tempo de experiência: ${emp.turnos} turno(s) ・ desde <t:${Math.floor(emp.desde / 1000)}:d>${emp.turno ? ` ・ 🕐 em turno (${emp.turno.caracteres} car.)` : ""}`
      : "Sem emprego."),
    meio && em ? texto(`⏱️ Meio período: **${em.emoji} ${em.nome}** ・ ${cargosDe(em)[meio.cargo]!.nome} ・ experiência: ${meio.turnos} turno(s)`) : null,
    pendentes.length ? texto(`-# Salários pendentes: ${pendentes.length} (${ienes(pendentes.reduce((s, [, p]) => s + p.valor, 0))})`) : null,
    texto([
      `🎮 **Minigame:** ${partida ? `${partida.modo === "entrevista" ? "entrevista" : "ponto"} na ${empresaPorId(partida.empresa)?.nome}, rodada ${partida.rodada + 1}` : "nenhum agora"}`,
      ponto ? `${ponto.emoji} Ponto do turno aberto: **${ponto.nome}**` : null,
      `-# Últimas entrevistas: ${entrevistas.length ? entrevistas.join(", ") : "nenhuma"}`,
    ].filter(Boolean).join("\n")),
    texto("-# Mudar: /admin-economia empresas contratar, cargo, desligar, liberar ou ponto."),
  ], { anexos: a.lista, efemera: true });
}

/** Emprego de alguém em texto (antes/depois do registro). */
const descrever = (u: string) => {
  const um = (v: "principal" | "meio") => {
    const emp = empregoDe(u, v);
    const x = emp && empresaPorId(emp.empresa);
    return emp && x ? `${x.nome} (${cargosDe(x)[emp.cargo]!.nome})${v === "meio" ? " meio período" : ""}` : null;
  };
  return [um("principal"), um("meio")].filter(Boolean).join(" + ") || "sem emprego";
};

const comEmpresa = (s: SlashCommandSubcommandBuilder) =>
  s.addStringOption((o) => o.setName("empresa").setDescription("Qual empresa (digite para buscar)").setRequired(true).setAutocomplete(true));
const opcaoCargo = (s: SlashCommandSubcommandBuilder, obrigatorio: boolean, descricao = "Cargo (digite para ver os da empresa)") =>
  s.addIntegerOption((o) => o.setName("cargo").setDescription(descricao).setRequired(obrigatorio).setMinValue(0).setAutocomplete(true));

/** Autocompletar: empresas e, na opção "cargo", os cargos da empresa escolhida (ou do emprego da pessoa). */
async function sugerirEmpresaOuCargo(i: AutocompleteInteraction) {
  if (i.options.getFocused(true).name !== "cargo") {
    return sugerir(i, EMPRESAS.map((e) => ({ name: `${e.emoji} ${e.nome} ・ ${e.tipo === "publica" ? "pública" : "comércio"}`, value: e.id })));
  }
  const escolhida = i.options.get("empresa")?.value;
  const e = empresaPorId(escolhida ? String(escolhida) : empregoDe(usuarioDigitado(i))?.empresa);
  await sugerir(i, e ? cargosDe(e).map((c, n) => ({ name: `${n + 1}. ${c.nome} ・ ${ienes(c.salario)}/turno`, value: n })) : []);
}

/** A empresa escolhida (ou responde o erro e devolve null). */
async function empresaEscolhida(i: ChatInputCommandInteraction): Promise<Empresa | null> {
  const e = empresaPorId(i.options.getString("empresa", true));
  if (!e) await responder(i, "erro", "Essa empresa não existe: escolha uma da lista.");
  return e;
}

const log = (i: ChatInputCommandInteraction, acao: string, alvo: string, antes: string, depois: string) =>
  registrar(i.guild, { quem: i.user.id, alvo, sistema: "Empresas", acao, antes, depois, motivo: motivoDoComando(i) });

/** Os minigames que a equipe pode testar: o de cada empresa, o de cada curso e o de cada receita da cozinha. */
function jogosParaTestar(): { name: string; value: string }[] {
  const cursos = Object.keys(JOGOS_DE_ESTUDO).map((id) => {
    const nomes = CURSOS.filter((c) => c.jogo === id).map((c) => c.nome);
    const d = donoDoJogo(id)!;
    return { name: `${d.emoji} ${jogoDa(id)!.nome}: vestibular/prova (${nomes.join(", ")})`, value: id };
  });
  const empresas = EMPRESAS.filter((e) => jogoDa(e.id)).map((e) => ({ name: `${e.emoji} ${jogoDa(e.id)!.nome}: entrevista/ponto (${e.nome})`, value: e.id }));
  const cozinha = Object.keys(JOGOS_DA_COZINHA).map((id) => ({ name: `🍳 ${jogoDa(id)!.nome}: cozinhar com capricho (Cozinha de casa)`, value: id }));
  const lazer = Object.keys(JOGOS_DE_LAZER).map((id) => ({ name: `🎟️ ${jogoDa(id)!.nome}: diversão (${donoDoJogo(id)!.nome})`, value: id }));
  // A cozinha primeiro: o menu do Discord só mostra 25 e as receitas ficavam de fora.
  return [...cozinha, ...cursos, ...lazer, ...empresas];
}

/** O app tem as Activities ligadas (a flag Embedded)? Guardado por 1 min, para o portal valer logo depois de ligar. */
let embutido: { sim: boolean; ate: number } | null = null;
async function atividadesLigadas(i: ChatInputCommandInteraction): Promise<boolean> {
  if (embutido && embutido.ate > Date.now()) return embutido.sim;
  const app = await i.client.application.fetch().catch(() => null);
  if (!app) return true; // na dúvida, tenta abrir
  embutido = { sim: app.flags.has(ApplicationFlags.Embedded), ate: Date.now() + 60_000 };
  return embutido.sim;
}

export const GRUPO_EMPRESAS: Grupo = {
  nome: "empresas",
  descricao: "Empresas e empregos: caixas, cargos e quem trabalha onde",
  subcomandos: [
    {
      nome: "testar",
      descricao: "Joga um minigame (entrevista, ponto, vestibular, prova, lazer) para ver como é: nada muda",
      opcoes: (s) => s.addStringOption((o) => o.setName("jogo").setDescription("Empresa, curso ou receita (🍳)").setRequired(true).setAutocomplete(true))
        .addBooleanOption((o) => o.setName("atividade").setDescription("Abrir na Activity do Discord (por enquanto, só as receitas da cozinha)"))
        .addIntegerOption((o) => o.setName("dificuldade").setDescription("Como no cargo: 0 primeiro, 1 do meio, 2 do topo (padrão 0)")
          .addChoices({ name: "0: primeiro cargo", value: 0 }, { name: "1: cargos do meio", value: 1 }, { name: "2: topo (e CEO)", value: 2 })),
      // Com atividade:true, só o que abre na Activity (as receitas).
      autocompletar: (i) => sugerir(i, jogosParaTestar().filter((j) => !i.options.getBoolean("atividade") || abreNaAtividade(j.value))),
      async executar(i) {
        const id = i.options.getString("jogo", true);
        if (!jogoDa(id) || !donoDoJogo(id)) return responder(i, "erro", "Esse minigame não existe: escolha um da lista.");
        const atual = PARTIDAS.pegar(i.user.id);
        if (atual && atual.modo !== "teste") return responder(i, "aviso", "Você está no meio de um minigame de verdade (ponto, entrevista, vestibular ou prova): termine antes de testar.");
        // Na Activity (src/atividade/): a resposta do comando É abrir a Activity (sem adiar: o Discord só aceita na 1ª resposta).
        if (i.options.getBoolean("atividade")) {
          if (!abreNaAtividade(id)) return responder(i, "aviso", "Por enquanto só as receitas da 🍳 cozinha abrem na Activity: no `jogo`, escolha uma das 🍳 (digite \"cozinhar\" para filtrar).");
          // Sem as Activities ligadas no app, o Discord aceita a resposta e só mostra "Esta interação falhou".
          if (!(await atividadesLigadas(i))) {
            return responder(i, "erro", "As Activities estão desligadas neste app. No Developer Portal: Activities → Settings → ligar \"Enable Activities\", e em URL Mappings apontar \"/\" para o site do bot.");
          }
          comecarTesteNaAtividade(i.user.id, id);
          const abriu = await i.launchActivity().then(() => true, (e: { code?: unknown; message?: string }) => {
            console.error("Abrir a Activity:", e);
            return false;
          });
          if (!abriu) {
            PARTIDAS.apagar(i.user.id);
            return responder(i, "erro", "O Discord não abriu a Activity. Confira no Developer Portal se as Activities estão ligadas no app (Activities → Settings) e o URL Mapping \"/\" aponta para o site do bot.");
          }
          return;
        }
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        // Usa os atributos da sua ficha (sem ficha, 1): o tempo e as chances extra saem como para qualquer jogador.
        const p = iniciarPartida(i.user.id, id, "teste", Date.now(), Math.random, 0, i.options.getInteger("dificuldade") ?? 0)!;
        await i.editReply(edicao(await telaDoMinigame(p, await corDoUsuario(i.guild, i.user.id))));
      },
    },
    {
      nome: "ver",
      descricao: "Caixa, cargos (vagas, salário, requisitos) e funcionários de uma empresa",
      opcoes: comEmpresa,
      autocompletar: sugerirEmpresaOuCargo,
      async executar(i) {
        const e = await empresaEscolhida(i);
        if (e) await i.reply(await telaDaEmpresa(e));
      },
    },
    {
      nome: "pessoa",
      descricao: "O emprego de alguém, o minigame em andamento e as entrevistas",
      opcoes: (s) => comUsuario(s, "De quem"),
      async executar(i) {
        await i.reply(await telaDaPessoa(i.options.getUser("usuario", true).id));
      },
    },
    {
      nome: "contratar",
      descricao: "Contrata ou troca de empresa (sem pedir requisito nem entrevista)",
      opcoes: (s) => opcaoCargo(comMotivo(comEmpresa(comUsuario(s))), false, "Cargo (padrão: o inicial)"),
      autocompletar: sugerirEmpresaOuCargo,
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const e = await empresaEscolhida(i);
        if (!e) return;
        const cargo = i.options.getInteger("cargo") ?? 0;
        if (cargo >= e.cargos.length) return responder(i, "erro", `A ${e.nome} só tem ${e.cargos.length} cargos.`);
        const antes = descrever(u);
        const tinha = empregoDe(u);
        desligar(u);
        const r = contratar(u, e.id, { cargo, forcar: true });
        if (!r.ok) {
          if (tinha) EMPREGOS.gravar(u, tinha); // não deu: volta ao emprego de antes
          return responder(i, "erro", r.erro);
        }
        await log(i, "Contratar", u, antes, descrever(u));
        await feito(i, `${nome(u)} agora trabalha na ${e.emoji} **${e.nome}**.`, antes, descrever(u));
      },
    },
    {
      nome: "cargo",
      descricao: "Muda o cargo de alguém no emprego principal",
      opcoes: (s) => comMotivo(opcaoCargo(comUsuario(s), true)),
      autocompletar: sugerirEmpresaOuCargo,
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const emp = empregoDe(u);
        const e = emp && empresaPorId(emp.empresa);
        if (!emp || !e) return responder(i, "erro", `${nome(u)} não tem emprego.`);
        const cargo = i.options.getInteger("cargo", true);
        if (cargo >= cargosDe(e).length) return responder(i, "erro", `A ${e.nome} só tem ${cargosDe(e).length} cargos.`);
        const antes = descrever(u);
        EMPREGOS.gravar(u, { ...emp, cargo });
        await log(i, "Mudar cargo", u, antes, descrever(u));
        await feito(i, `${nome(u)} agora é **${cargosDe(e)[cargo]!.nome}** na ${e.nome}.`, antes, descrever(u));
      },
    },
    {
      nome: "desligar",
      descricao: "Desliga alguém do emprego (a vaga volta a abrir)",
      opcoes: (s) => comMotivo(comUsuario(s))
        .addBooleanOption((o) => o.setName("meio-periodo").setDescription("Desligar do meio período em vez do principal")),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const vaga = i.options.getBoolean("meio-periodo") ? "meio" : "principal";
        if (!empregoDe(u, vaga)) return responder(i, "info", `${nome(u)} não tem emprego${vaga === "meio" ? " de meio período" : ""}.`);
        const antes = descrever(u);
        desligar(u, vaga);
        const acao = vaga === "meio" ? "Desligar do meio período" : "Desligar";
        await log(i, acao, u, antes, descrever(u));
        await feito(i, `${acao}: feito.`, antes, descrever(u));
      },
    },
    {
      nome: "liberar",
      descricao: "Libera as entrevistas de hoje e cancela o minigame em andamento",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const lista = ENTREVISTAS.todos().filter(([id]) => id.startsWith(`${u}:`));
        const tinha = PARTIDAS.pegar(u);
        if (!lista.length && !tinha) return responder(i, "info", `${nome(u)} não tem entrevista marcada nem minigame em andamento.`);
        for (const [id] of lista) ENTREVISTAS.apagar(id);
        PARTIDAS.apagar(u);
        const antes = `${lista.length} entrevista(s) marcada(s)${tinha ? ", minigame em andamento" : ""}`;
        await log(i, "Liberar entrevistas", u, antes, "liberado");
        await feito(i, "Entrevistas liberadas: pode tentar de novo hoje.", antes, "liberado");
      },
    },
    {
      nome: "ponto",
      descricao: "Define o resultado do ponto do turno aberto (o bônus do salário)",
      opcoes: (s) => comMotivo(comUsuario(s)
        .addStringOption((o) => o.setName("resultado").setDescription("Resultado").setRequired(true)
          .addChoices(...(Object.keys(RESULTADOS) as Nivel[]).map((n) => ({ name: `${RESULTADOS[n].emoji} ${RESULTADOS[n].nome} (${Math.round(RESULTADOS[n].bonus * 100)}%)`, value: n }))))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const nivel = i.options.getString("resultado", true) as Nivel;
        const antes = empregoDe(u)?.turno?.nivel;
        if (!RESULTADOS[nivel] || !resultadoDoPonto(u, nivel)) return responder(i, "erro", `${nome(u)} não tem turno aberto.`);
        PARTIDAS.apagar(u); // o minigame do ponto, se ainda estava aberto, não sobrescreve a decisão
        await log(i, "Ponto do turno", u, antes ? RESULTADOS[antes].nome : "-", RESULTADOS[nivel].nome);
        await feito(i, `Ponto do turno de ${nome(u)}: **${RESULTADOS[nivel].nome}**.`, antes ? RESULTADOS[antes].nome : "-", RESULTADOS[nivel].nome);
      },
    },
    {
      nome: "editar-cargo",
      descricao: "Muda vagas, salário ou requisitos de um cargo (o que não vier fica)",
      opcoes: (s) => comMotivo(opcaoCargo(comEmpresa(s), true))
        .addIntegerOption((o) => o.setName("vagas").setDescription("Vagas").setMinValue(0))
        .addIntegerOption((o) => o.setName("salario").setDescription("Salário por turno (M¥)").setMinValue(1))
        .addIntegerOption((o) => o.setName("atributo").setDescription("Atributo-chave pedido").setMinValue(1))
        .addIntegerOption((o) => o.setName("nivel").setDescription("Nível pedido").setMinValue(1))
        .addIntegerOption((o) => o.setName("turnos").setDescription("Tempo de experiência pedido (em turnos)").setMinValue(0)),
      autocompletar: sugerirEmpresaOuCargo,
      async executar(i) {
        const e = await empresaEscolhida(i);
        if (!e) return;
        const n = i.options.getInteger("cargo", true);
        const c = cargosDe(e)[n];
        if (!c) return responder(i, "erro", `A ${e.nome} só tem ${cargosDe(e).length} cargos.`);
        const novo = {
          vagas: i.options.getInteger("vagas") ?? c.vagas,
          salario: i.options.getInteger("salario") ?? c.salario,
          reqAtributo: i.options.getInteger("atributo") ?? c.reqAtributo,
          reqNivel: i.options.getInteger("nivel") ?? c.reqNivel,
          reqTurnos: i.options.getInteger("turnos") ?? c.reqTurnos,
        };
        const cfg = CONFIG.pegar(e.id)?.cargos ?? [];
        cfg[n] = novo;
        CONFIG.gravar(e.id, { cargos: cfg });
        const txt = (x: typeof novo) => `${x.vagas} vagas, ${ienes(x.salario)}, req atributo ${x.reqAtributo}, nível ${x.reqNivel}, experiência ${x.reqTurnos} turnos`;
        await log(i, `Editar cargo (${e.nome}: ${c.nome})`, "-", txt(c), txt(novo));
        await feito(i, `${e.nome}, **${c.nome}**: atualizado.`, txt(c), txt(novo));
      },
    },
    {
      nome: "caixa",
      descricao: "Mexe no caixa: positivo sai da reserva do MiBank, negativo volta para ela",
      opcoes: (s) => comMotivo(comEmpresa(s)
        .addIntegerOption((o) => o.setName("valor").setDescription("5000 reforça o caixa; -5000 recolhe para a reserva").setRequired(true))),
      autocompletar: sugerirEmpresaOuCargo,
      async executar(i) {
        const e = await empresaEscolhida(i);
        if (!e) return;
        const valor = i.options.getInteger("valor", true);
        if (!valor) return responder(i, "erro", "O valor não pode ser zero.");
        const antes = ienes(saldoDe(`empresa:${e.id}`));
        try {
          if (valor > 0) mover("mibank", `empresa:${e.id}`, valor, "caixa", `Equipe reforçou o caixa: ${motivoDoComando(i)}`);
          else mover(`empresa:${e.id}`, "mibank", -valor, "caixa", `Equipe recolheu o caixa: ${motivoDoComando(i)}`);
        } catch (err) {
          if (!(err instanceof SemSaldo)) throw err;
          return responder(i, "erro", err.message);
        }
        const depois = ienes(saldoDe(`empresa:${e.id}`));
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        await log(i, `${valor > 0 ? "Reforçar" : "Recolher"} caixa (${e.nome})`, "-", antes, depois);
        await feito(i, `Caixa da ${e.emoji} **${e.nome}**: ${valor > 0 ? "reforçado" : "recolhido"} em ${ienes(Math.abs(valor))}.`, antes, depois);
      },
    },
  ],
};
