// /admin empresas <ação>: edição COMPLETA da equipe nos empregos (pedido do dono, 25/11/2026).
//   painel        — escolhe a empresa: caixa, pago no mês, funcionários, pendências e cargos; editar um
//                   cargo (vagas, salário, requisitos) e reforçar/recolher o caixa (reserva ↔ caixa)
//   pessoa usuario — o emprego de alguém: contratar ou trocar, mudar o cargo, desligar, liberar as
//                    entrevistas de hoje (e cancelar o minigame em andamento), definir o ponto do turno
// Toda ação pede MOTIVO e vai para o 📋・logs. Dinheiro só muda de lugar (nada nasce).
//
// IDs: admemp:empresa (menu) | admemp:<cargo|reforcar|recolher>:<empresa> | admemp:<contratar|cargopessoa|desligar|liberar|ponto>:<usuário>
//      formulários admempform:<ação>:<alvo>[:<cargo>]

import { LabelBuilder, StringSelectMenuBuilder, type Interaction, type ModalSubmitInteraction } from "discord.js";
import { EMPRESAS, empresaPorId, gruposDeEmpresas, indiceDoCeo, type Empresa } from "../../data/empresas.ts";
import { SemSaldo, mover, saldoDe } from "../../sistemas/economia.ts";
import { CONFIG, EMPREGOS, ENTREVISTAS, PENDENTES, cargosDe, contratar, desligar, empregados, empregoDe, pagoNoMes, resultadoDoPonto } from "../../sistemas/empregos.ts";
import { PARTIDAS, RESULTADOS, type Nivel } from "../../sistemas/minigames/motor.ts";
import { ehEquipe } from "../../sistemas/equipe.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import { ienes, retratoDe } from "../../sistemas/mochila.ts";
import { campoDeTexto, formularioDeAdmin, motivoDe, registrar } from "../../sistemas/registro.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, menu, opcoesDeMenu, texto, tituloComIcone, type Payload, type TipoAviso } from "../../ui/container.ts";
import { anexos } from "../../ui/icone.ts";
import type { Grupo } from "../tipos.ts";

type Recado = { tipo: TipoAviso; frase: string };
const efemera = (tipo: TipoAviso, frase: string) => cartao(tipo === "erro" ? "erro" : "staff", [aviso(tipo, frase)], { efemera: true });
const nome = (u: string) => FICHAS.pegar(u)?.nome ?? `<@${u}>`;

/** Duas listas (públicas e comércios): o Discord aceita até 25 opções por menu. */
const menuDeEmpresas = (padrao?: string) => gruposDeEmpresas().map((g) =>
  menu(`admemp:empresa:${g.id}`, g.rotulo, g.lista.map((e) => ({ valor: e.id, rotulo: e.nome, emoji: e.emoji, padrao: e.id === padrao }))));

async function painelInicial(): Promise<Payload> {
  const a = anexos();
  return cartao("staff", [
    tituloComIcone(await a.icone("🏢"), "🏢", "Empresas da cidade", "Painel da equipe", "brilho", `-# ${EMPRESAS.length} empresas ・ ${EMPREGOS.todos().length} pessoa(s) empregada(s)`),
    divisoria(),
    ...menuDeEmpresas(),
  ], { anexos: a.lista, efemera: true });
}

async function painelDaEmpresa(e: Empresa, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const cargos = cargosDe(e);
  const pendentes = PENDENTES.todos().filter(([, p]) => p.empresa === e.id);
  const gente = empregados(e.id).map(([u, emp]) => `${cargos[emp.cargo].nome}: **${nome(u)}** ・ ${emp.turnos} turno(s)${emp.turno ? " ・ 🕐 em turno" : ""}`);
  return cartao("staff", [
    tituloComIcone(await a.icone(e.emoji), e.emoji, e.nome, `${e.tipo === "publica" ? "Pública" : "Comércio"} ・ painel da equipe`, "brilho"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto([
      `**Caixa:** ${ienes(saldoDe(`empresa:${e.id}`))} ・ **Pago este mês:** ${ienes(pagoNoMes(e.id))}`,
      `**Salários pendentes:** ${pendentes.length} (${ienes(pendentes.reduce((s, [, p]) => s + p.valor, 0))})`,
    ].join("\n")),
    divisoria(),
    texto(cargos.map((c, n) => `**${n + 1}. ${c.nome}** ・ ${ienes(c.salario)}/turno ・ ${empregados(e.id, n).length}/${c.vagas} vaga(s)\n-# requisitos: atributo ${c.reqAtributo}, nível ${c.reqNivel}, ${c.reqTurnos} turno(s)`).join("\n")),
    divisoria(),
    texto(gente.length ? `**Funcionários**\n${gente.join("\n")}` : "-# Ninguém trabalha aqui ainda."),
    divisoria(),
    menu(`admemp:cargo:${e.id}`, "✏️ Editar um cargo (vagas, salário, requisitos)", cargos.map((c, n) => ({ valor: String(n), rotulo: `${n + 1}. ${c.nome}` }))),
    linha(
      botao({ id: `admemp:reforcar:${e.id}`, rotulo: "Reforçar caixa", emoji: "⬇️" }),
      botao({ id: `admemp:recolher:${e.id}`, rotulo: "Recolher caixa", emoji: "⬆️" }),
    ),
    ...menuDeEmpresas(e.id),
  ], { anexos: a.lista, efemera: true });
}

async function painelDaPessoa(u: string, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const emp = empregoDe(u);
  const e = emp && empresaPorId(emp.empresa);
  const pendentes = PENDENTES.todos().filter(([, p]) => p.usuario === u);
  const partida = PARTIDAS.pegar(u);
  const entrevistas = ENTREVISTAS.todos().filter(([id]) => id.startsWith(`${u}:`)).map(([id, x]) => `${empresaPorId(id.split(":")[1])?.nome ?? id} (${x.dia})`);
  const ponto = emp?.turno?.nivel ? RESULTADOS[emp.turno.nivel] : null;
  return cartao("staff", [
    tituloComIcone(await retratoDe(a, u, "💼"), "💼", `Trabalho de ${nome(u)}`, `Painel da equipe ・ <@${u}>`, "brilho"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(emp && e
      ? `**${e.emoji} ${e.nome}** ・ ${cargosDe(e)[emp.cargo].nome}\n-# ${emp.turnos} turno(s) ・ desde <t:${Math.floor(emp.desde / 1000)}:d>${emp.turno ? ` ・ 🕐 em turno (${emp.turno.caracteres} car.)` : ""}`
      : "Sem emprego."),
    (() => { const m = empregoDe(u, "meio"); const em = m && empresaPorId(m.empresa); return em ? texto(`⏱️ Meio período: **${em.emoji} ${em.nome}** ・ ${cargosDe(em)[m.cargo]!.nome} ・ ${m.turnos} turno(s)`) : null; })(),
    pendentes.length ? texto(`-# Salários pendentes: ${pendentes.length} (${ienes(pendentes.reduce((s, [, p]) => s + p.valor, 0))})`) : null,
    texto([
      `🎮 **Minigame:** ${partida ? `${partida.modo === "entrevista" ? "entrevista" : "ponto"} na ${empresaPorId(partida.empresa)?.nome}, rodada ${partida.rodada + 1}` : "nenhum agora"}`,
      ponto ? `${ponto.emoji} Ponto do turno aberto: **${ponto.nome}**` : null,
      `-# Últimas entrevistas: ${entrevistas.length ? entrevistas.join(", ") : "nenhuma"}`,
    ].filter(Boolean).join("\n")),
    divisoria(),
    linha(
      botao({ id: `admemp:contratar:${u}`, rotulo: emp ? "Trocar de empresa" : "Contratar", emoji: "✍️" }),
      botao({ id: `admemp:cargopessoa:${u}`, rotulo: "Mudar cargo", emoji: "📈", desativado: !emp }),
      botao({ id: `admemp:desligar:${u}`, rotulo: "Desligar", emoji: "🚪", desativado: !emp }),
      botao({ id: `admemp:liberar:${u}`, rotulo: "Liberar entrevistas", emoji: "🎤", desativado: !entrevistas.length && !partida }),
      botao({ id: `admemp:ponto:${u}`, rotulo: "Ponto do turno", emoji: "🎮", desativado: !emp?.turno }),
    ),
    empregoDe(u, "meio") ? linha(botao({ id: `admemp:desligarmeio:${u}`, rotulo: "Desligar do meio período", emoji: "🚪" })) : null,
  ], { anexos: a.lista, efemera: true });
}

const seletor = (id: string, rotulo: string, opcoes: { valor: string; rotulo: string; emoji?: string; padrao?: boolean }[], obrigatorio = true) =>
  new LabelBuilder().setLabel(rotulo).setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId(id)
    .setMinValues(obrigatorio ? 1 : 0).setMaxValues(1).setRequired(obrigatorio).addOptions(opcoesDeMenu(opcoes)));
const cargosComoOpcoes = (e: Empresa, atual?: number) => cargosDe(e).map((c, n) => ({ valor: String(n), rotulo: `${n + 1}. ${c.nome}`, padrao: n === atual }));

/** Trata `admemp:*` e `admempform:*`. Só a equipe. Devolve true se era nosso. */
export async function tratarAdminEmpresas(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("admemp:") && !id.startsWith("admempform:")) return false;
  if (!i.isRepliable() || !i.inCachedGuild()) return true;
  if (!ehEquipe(i.member)) {
    await i.reply(efemera("bloqueio", "Só a equipe mexe nas empresas."));
    return true;
  }
  const [prefixo, acao = "", alvo = "", extra = ""] = id.split(":");
  if (prefixo === "admempform" && i.isModalSubmit()) {
    await formulario(i, acao, alvo, extra);
    return true;
  }
  if (i.isStringSelectMenu() && acao === "empresa") {
    const e = empresaPorId(i.values[0]);
    await i.update(edicao(e ? await painelDaEmpresa(e) : await painelInicial()));
    return true;
  }
  const e = empresaPorId(alvo);
  if (i.isStringSelectMenu() && acao === "cargo" && e) {
    const n = Number(i.values[0]);
    const c = cargosDe(e)[n]!;
    await i.showModal(formularioDeAdmin(`admempform:cargo:${e.id}:${n}`, `${e.nome}: ${c.nome}`.slice(0, 45), [
      campoDeTexto("vagas", "Vagas", { valor: String(c.vagas), max: 3 }),
      campoDeTexto("salario", "Salário por turno (M¥)", { valor: String(c.salario), max: 6 }),
      campoDeTexto("req", "Requisitos: atributo, nível, turnos", { valor: `${c.reqAtributo}, ${c.reqNivel}, ${c.reqTurnos}`, max: 20, ajuda: "Três números separados por vírgula." }),
    ]));
    return true;
  }
  if (!i.isButton()) return true;
  if ((acao === "reforcar" || acao === "recolher") && e) {
    await i.showModal(formularioDeAdmin(`admempform:${acao}:${e.id}`, `${acao === "reforcar" ? "Reforçar" : "Recolher"} caixa`, [
      campoDeTexto("valor", acao === "reforcar" ? `Quanto sai da reserva (tem ${ienes(saldoDe("mibank"))})` : `Quanto volta à reserva (caixa ${ienes(saldoDe(`empresa:${e.id}`))})`, { max: 12 }),
    ]));
  } else if (acao === "contratar") {
    await i.showModal(formularioDeAdmin(`admempform:contratar:${alvo}`, `Contratar ${nome(alvo)}`.slice(0, 45), [
      // Duas listas (25 opções no máximo por menu): escolha a empresa em UMA delas.
      ...gruposDeEmpresas().map((g) => seletor(`empresa_${g.id}`, `${g.rotulo.replace(/^\S+ /, "")} (ou em branco)`.slice(0, 45), g.lista.map((x) => ({ valor: x.id, rotulo: x.nome, emoji: x.emoji })), false)),
      // As empresas têm de 4 a 6 cargos: "CEO" é sempre o último; um número acima do que a empresa tem é recusado.
      seletor("cargo", "Cargo", [...[0, 1, 2, 3, 4].map((n) => ({ valor: String(n), rotulo: n ? `${n + 1}º cargo` : "1º cargo (inicial)" })), { valor: "ceo", rotulo: "👑 CEO (o último)" }]),
    ]));
  } else if (acao === "cargopessoa") {
    const emp = empregoDe(alvo);
    const ee = emp && empresaPorId(emp.empresa);
    if (!emp || !ee) {
      await i.update(edicao(await painelDaPessoa(alvo)));
      return true;
    }
    await i.showModal(formularioDeAdmin(`admempform:cargopessoa:${alvo}`, "Mudar cargo", [seletor("cargo", "Cargo novo", cargosComoOpcoes(ee, emp.cargo))]));
  } else if (acao === "desligar" || acao === "desligarmeio") {
    await i.showModal(formularioDeAdmin(`admempform:${acao}:${alvo}`, `Desligar ${nome(alvo)}${acao === "desligarmeio" ? " (meio período)" : ""}`.slice(0, 45)));
  } else if (acao === "liberar") {
    await i.showModal(formularioDeAdmin(`admempform:liberar:${alvo}`, "Liberar entrevistas e minigame"));
  } else if (acao === "ponto") {
    const atual = empregoDe(alvo)?.turno?.nivel;
    await i.showModal(formularioDeAdmin(`admempform:ponto:${alvo}`, "Ponto do turno aberto", [seletor("nivel", "Resultado do ponto",
      (Object.keys(RESULTADOS) as Nivel[]).map((n) => ({ valor: n, rotulo: `${RESULTADOS[n].nome} (${Math.round(RESULTADOS[n].bonus * 100)}%)`, emoji: RESULTADOS[n].emoji, padrao: n === atual })))]));
  }
  return true;
}

async function formulario(i: ModalSubmitInteraction<"cached">, acao: string, alvo: string, extra: string) {
  const tela = async (p: Payload) => (i.isFromMessage() ? i.update(edicao(p)) : i.reply(p));
  const log = (sistema: string, quem: string, antes: string, depois: string) =>
    registrar(i.guild, { quem: i.user.id, alvo: quem, sistema: "Empresas", acao: sistema, antes, depois, motivo: motivoDe(i) });
  const e = empresaPorId(alvo);
  if (acao === "cargo" && e) {
    const n = Number(extra);
    const c = cargosDe(e)[n]!;
    const vagas = Number(i.fields.getTextInputValue("vagas").trim());
    const salario = Number(i.fields.getTextInputValue("salario").trim());
    const req = i.fields.getTextInputValue("req").split(",").map((x) => Number(x.trim()));
    const [reqAtributo, reqNivel, reqTurnos] = req;
    const inteiro = (v: number | undefined, min: number) => Number.isInteger(v) && v! >= min;
    if (!inteiro(vagas, 0) || !inteiro(salario, 1) || req.length !== 3 || !inteiro(reqAtributo, 1) || !inteiro(reqNivel, 1) || !inteiro(reqTurnos, 0)) {
      return void (await tela(await painelDaEmpresa(e, { tipo: "erro", frase: "Vagas ≥ 0, salário ≥ 1 e requisitos como \"3, 1, 0\"." })));
    }
    const cfg = CONFIG.pegar(e.id)?.cargos ?? [];
    cfg[n] = { vagas, salario, reqAtributo: reqAtributo!, reqNivel: reqNivel!, reqTurnos: reqTurnos! };
    CONFIG.gravar(e.id, { cargos: cfg });
    await log(`Editar cargo (${e.nome}: ${c.nome})`, "-", `${c.vagas} vagas, ${ienes(c.salario)}, req ${c.reqAtributo}/${c.reqNivel}/${c.reqTurnos}`, `${vagas} vagas, ${ienes(salario)}, req ${reqAtributo}/${reqNivel}/${reqTurnos}`);
    return void (await tela(await painelDaEmpresa(e, { tipo: "sucesso", frase: `${c.nome}: atualizado.` })));
  }
  if ((acao === "reforcar" || acao === "recolher") && e) {
    const valor = Number(i.fields.getTextInputValue("valor").replace(/\./g, "").trim());
    const antes = ienes(saldoDe(`empresa:${e.id}`));
    try {
      if (acao === "reforcar") mover("mibank", `empresa:${e.id}`, valor, "caixa", `Equipe reforçou o caixa: ${motivoDe(i)}`);
      else mover(`empresa:${e.id}`, "mibank", valor, "caixa", `Equipe recolheu o caixa: ${motivoDe(i)}`);
    } catch (err) {
      if (!(err instanceof SemSaldo)) throw err;
      return void (await tela(await painelDaEmpresa(e, { tipo: "erro", frase: err.message })));
    }
    await log(`${acao === "reforcar" ? "Reforçar" : "Recolher"} caixa (${e.nome})`, "-", antes, ienes(saldoDe(`empresa:${e.id}`)));
    return void (await tela(await painelDaEmpresa(e, { tipo: "sucesso", frase: `Caixa agora: ${ienes(saldoDe(`empresa:${e.id}`))}.` })));
  }
  // Pessoa
  if (acao === "liberar") {
    const lista = ENTREVISTAS.todos().filter(([id]) => id.startsWith(`${alvo}:`));
    const tinha = PARTIDAS.pegar(alvo);
    for (const [id] of lista) ENTREVISTAS.apagar(id);
    PARTIDAS.apagar(alvo);
    await log("Liberar entrevistas", alvo, `${lista.length} entrevista(s) marcada(s)${tinha ? ", minigame em andamento" : ""}`, "liberado");
    return void (await tela(await painelDaPessoa(alvo, { tipo: "sucesso", frase: "Entrevistas liberadas: pode tentar de novo hoje." })));
  }
  if (acao === "ponto") {
    const antes = empregoDe(alvo)?.turno?.nivel;
    const nivel = i.fields.getStringSelectValues("nivel")[0] as Nivel;
    if (!RESULTADOS[nivel] || !resultadoDoPonto(alvo, nivel)) return void (await tela(await painelDaPessoa(alvo, { tipo: "erro", frase: "Não há turno aberto." })));
    PARTIDAS.apagar(alvo); // o minigame do ponto, se ainda estava aberto, não sobrescreve a decisão
    await log("Ponto do turno", alvo, antes ? RESULTADOS[antes].nome : "-", RESULTADOS[nivel].nome);
    return void (await tela(await painelDaPessoa(alvo, { tipo: "sucesso", frase: `Ponto do turno: ${RESULTADOS[nivel].nome}.` })));
  }
  const descrever = (u: string) => {
    const um = (v: "principal" | "meio") => { const emp = empregoDe(u, v); const x = emp && empresaPorId(emp.empresa); return emp && x ? `${x.nome} (${cargosDe(x)[emp.cargo]!.nome})${v === "meio" ? " meio período" : ""}` : null; };
    return [um("principal"), um("meio")].filter(Boolean).join(" + ") || "sem emprego";
  };
  const antes = descrever(alvo);
  if (acao === "contratar") {
    const escolhidas = gruposDeEmpresas().flatMap((g) => i.fields.getStringSelectValues(`empresa_${g.id}`));
    if (escolhidas.length !== 1) return void (await tela(await painelDaPessoa(alvo, { tipo: "erro", frase: "Escolha UMA empresa (em uma das listas)." })));
    const empresa = escolhidas[0]!;
    const valor = i.fields.getStringSelectValues("cargo")[0];
    const ee = empresaPorId(empresa);
    const cargo = valor === "ceo" && ee ? indiceDoCeo(ee) : Number(valor);
    if (ee && cargo >= ee.cargos.length) return void (await tela(await painelDaPessoa(alvo, { tipo: "erro", frase: `A ${ee.nome} só tem ${ee.cargos.length} cargos.` })));
    desligar(alvo);
    const r = contratar(alvo, empresa, { cargo, forcar: true });
    if (!r.ok) return void (await tela(await painelDaPessoa(alvo, { tipo: "erro", frase: r.erro })));
  } else if (acao === "cargopessoa") {
    const emp = empregoDe(alvo);
    if (emp) EMPREGOS.gravar(alvo, { ...emp, cargo: Number(i.fields.getStringSelectValues("cargo")[0]) });
  } else if (acao === "desligar") desligar(alvo);
  else if (acao === "desligarmeio") desligar(alvo, "meio");
  const nomes: Record<string, string> = { contratar: "Contratar", cargopessoa: "Mudar cargo", desligar: "Desligar", desligarmeio: "Desligar do meio período" };
  await log(nomes[acao] ?? acao, alvo, antes, descrever(alvo));
  await tela(await painelDaPessoa(alvo, { tipo: "sucesso", frase: `${nomes[acao]}: feito.` }));
}

export const GRUPO_EMPRESAS: Grupo = {
  nome: "empresas",
  descricao: "Empresas e empregos: caixas, cargos e quem trabalha onde",
  subcomandos: [
    {
      nome: "painel",
      descricao: "Abre as empresas: caixa, funcionários, cargos (vagas, salário, requisitos)",
      async executar(i) {
        await i.reply(await painelInicial());
      },
    },
    {
      nome: "pessoa",
      descricao: "O emprego de alguém: contratar, trocar, mudar cargo, desligar",
      opcoes: (s) => s.addUserOption((o) => o.setName("usuario").setDescription("De quem").setRequired(true)),
      async executar(i) {
        await i.reply(await painelDaPessoa(i.options.getUser("usuario", true).id));
      },
    },
  ],
};
