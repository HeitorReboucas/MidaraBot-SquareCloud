// /admin destino <ação>: 🌠 Destinos e 🧩 Dotes (src/sistemas/destino.ts, dotes.ts). Um grupo só para os dois (o /admin tem o limite
// de 8000 caracteres do Discord). Tudo pede motivo e vai para o 📋・logs; `ver` só mostra.
//   ver usuario                       Destino, conta (pity, Fragmentos, grátis) e Dotes
//   definir usuario destino           troca o Destino ativo (sem pagar nem dar Fragmentos)
//   dar-roll usuario tipo quantidade  rolls grátis ou Estelares (eventos)
//   fragmentos usuario quantidade     soma (ou tira, negativo) Fragmentos
//   zerar-pity usuario                zera os contadores do pity
//   dar-dote / tirar-dote usuario dote    põe ou tira da coleção
//   dar-escolha usuario               uma Escolha livre de Dote (eventos)
//   slot usuario ter                  dá ou tira o 🗄️ Slot de Destino (tirar esvazia o slot)

import { DESTINOS, RARIDADES, destinoPorChave } from "../../data/destinos.ts";
import { CATEGORIAS_DE_DOTE, DOTES, dotePorChave } from "../../data/dotes.ts";
import { contaDoDestino, darParaConta, definirPelaEquipe, destinoDe, estadoDoDestino, slotPelaEquipe, zerarPity } from "../../sistemas/destino.ts";
import { ajustarEquipados, darDotePelaEquipe, darEscolha, dotesDe, limitesDe, tirarDotePelaEquipe } from "../../sistemas/dotes.ts";
import { registrar } from "../../sistemas/registro.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder, sugerir } from "./comum.ts";

const SISTEMA = "Destino e Dotes";
const comDestino = (s: Parameters<typeof comUsuario>[0]) =>
  s.addStringOption((o) => o.setName("destino").setDescription("O Destino").setRequired(true).setAutocomplete(true));
const comDote = (s: Parameters<typeof comUsuario>[0]) =>
  s.addStringOption((o) => o.setName("dote").setDescription("O Dote").setRequired(true).setAutocomplete(true));
const comQuantos = (s: Parameters<typeof comUsuario>[0], min: number) =>
  s.addIntegerOption((o) => o.setName("quantidade").setDescription("Quantos").setRequired(true).setMinValue(min).setMaxValue(1000));

export const GRUPO_DESTINO: Grupo = {
  nome: "destino",
  descricao: "Destinos e Dotes",
  subcomandos: [
    {
      nome: "ver",
      descricao: "Destino, pity, Fragmentos e Dotes de alguém",
      opcoes: (s) => comUsuario(s, "De quem"),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const d = destinoDe(u);
        const c = contaDoDestino(u);
        const dt = dotesDe(u);
        const l = limitesDe(u);
        await responder(i, "info", [
          `<@${u}>: 🌠 ${d ? `**${d.emoji} ${d.nome}** (${RARIDADES[d.raridade].nome})` : "sem Destino revelado"}`,
          `Pity: Raro ${c.contadores.raro} ・ Épico ${c.contadores.epico} ・ Lendário ${c.contadores.lendario} ・ Mítico ${c.contadores.mitico} ・ ${c.rolls} rolls`,
          `🔹 ${c.fragmentos} Fragmentos ・ 🎁 ${c.gratis} grátis ・ ⭐ ${c.estelares} Estelar ・ 📚 Arquivo ${c.arquivo.length}/${DESTINOS.length}${c.pendente ? " ・ resultado pendente" : ""} ・ 🗄️ ${c.slot ? `slot: ${destinoPorChave(estadoDoDestino(u)?.guardado)?.nome ?? "vazio"}` : "sem slot"}`,
          `🧩 Equipados (${l.pd} PD, ${l.espacos} espaços): ${dt.equipados.map((e) => dotePorChave(e.chave)?.nome).filter(Boolean).join(", ") || "nenhum"} ・ coleção ${dt.colecao.length}/${DOTES.length} ・ ${dt.escolhas?.length ?? 0} Escolha(s)`,
        ].join("\n"));
      },
    },
    {
      nome: "definir",
      descricao: "Troca o Destino ativo de alguém",
      opcoes: (s) => comMotivo(comDestino(comUsuario(s))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const chave = i.options.getString("destino", true);
        const r = definirPelaEquipe(u, chave);
        if (!r.ok) return responder(i, "erro", r.erro);
        ajustarEquipados(u);
        const antes = destinoPorChave(r.antes)?.nome ?? "nenhum";
        const depois = destinoPorChave(chave)!.nome;
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: SISTEMA, acao: "Definir Destino", antes, depois, motivo: motivoDoComando(i) });
        await feito(i, `Destino de <@${u}>: **${depois}**.`, antes, depois);
      },
      async autocompletar(i) {
        await sugerir(i, DESTINOS.map((d) => ({ name: `${d.emoji} ${d.nome} ・ ${RARIDADES[d.raridade].nome}`, value: d.chave })));
      },
    },
    {
      nome: "dar-roll",
      descricao: "Dá rolls grátis ou Estelares (eventos)",
      opcoes: (s) => comMotivo(comQuantos(comUsuario(s, "Para quem").addStringOption((o) => o.setName("tipo").setDescription("Qual roll").setRequired(true)
        .addChoices({ name: "Grátis (tabela normal)", value: "gratis" }, { name: "Estelar (Épico garantido)", value: "estelares" })), 1)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const tipo = i.options.getString("tipo", true) as "gratis" | "estelares";
        const n = i.options.getInteger("quantidade", true);
        const antes = contaDoDestino(u)[tipo];
        const c = darParaConta(u, { [tipo]: n });
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: SISTEMA, acao: `Dar ${tipo === "gratis" ? "rolls grátis" : "Estelares"}`, antes: String(antes), depois: String(c[tipo]), motivo: motivoDoComando(i) });
        await feito(i, `<@${u}> agora tem **${c[tipo]}** ${tipo === "gratis" ? "roll(s) grátis" : "Estelar(es)"}.`, String(antes), String(c[tipo]));
      },
    },
    {
      nome: "fragmentos",
      descricao: "Soma (ou tira, com negativo) Fragmentos do Destino",
      opcoes: (s) => comMotivo(comQuantos(comUsuario(s), -1000)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const n = i.options.getInteger("quantidade", true);
        const antes = contaDoDestino(u).fragmentos;
        const c = darParaConta(u, { fragmentos: n });
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: SISTEMA, acao: "Fragmentos", antes: String(antes), depois: String(c.fragmentos), motivo: motivoDoComando(i) });
        await feito(i, `Fragmentos de <@${u}>: **${c.fragmentos}**.`, String(antes), String(c.fragmentos));
      },
    },
    {
      nome: "zerar-pity",
      descricao: "Zera os contadores do pity de alguém",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const a = contaDoDestino(u).contadores;
        zerarPity(u);
        const antes = `${a.raro}/${a.epico}/${a.lendario}/${a.mitico}`;
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: SISTEMA, acao: "Zerar pity", antes, depois: "0/0/0/0", motivo: motivoDoComando(i) });
        await feito(i, `Pity de <@${u}> zerado.`, antes, "0/0/0/0");
      },
    },
    ...(["dar-dote", "tirar-dote"] as const).map((nome) => ({
      nome,
      descricao: nome === "dar-dote" ? "Põe um Dote na coleção de alguém" : "Tira um Dote da coleção de alguém",
      opcoes: (s: Parameters<typeof comUsuario>[0]) => comMotivo(comDote(comUsuario(s))),
      async executar(i: Parameters<Grupo["subcomandos"][number]["executar"]>[0]) {
        const u = i.options.getUser("usuario", true).id;
        const chave = i.options.getString("dote", true);
        const r = nome === "dar-dote" ? darDotePelaEquipe(u, chave) : tirarDotePelaEquipe(u, chave);
        if (!r.ok) return responder(i, "erro", r.erro);
        const [antes, depois] = nome === "dar-dote" ? ["sem", r.dote.nome] : [r.dote.nome, "sem"];
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: SISTEMA, acao: nome === "dar-dote" ? "Dar Dote" : "Tirar Dote", antes, depois, motivo: motivoDoComando(i) });
        await feito(i, `${nome === "dar-dote" ? "Dado" : "Tirado"}: **${r.dote.emoji} ${r.dote.nome}** (<@${u}>).`, antes, depois);
      },
      async autocompletar(i: Parameters<NonNullable<Grupo["subcomandos"][number]["autocompletar"]>>[0]) {
        await sugerir(i, DOTES.map((x) => ({ name: `${x.emoji} ${x.nome} ・ ${CATEGORIAS_DE_DOTE[x.categoria].nome}`, value: x.chave })));
      },
    })),
    {
      nome: "dar-escolha",
      descricao: "Dá uma Escolha livre de Dote (eventos)",
      opcoes: (s) => comMotivo(comUsuario(s, "Para quem")),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const antes = dotesDe(u).escolhas?.length ?? 0;
        darEscolha(u, "livre", "Evento da equipe");
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: SISTEMA, acao: "Dar Escolha de Dote", antes: String(antes), depois: String(antes + 1), motivo: motivoDoComando(i) });
        await feito(i, `<@${u}> ganhou uma Escolha livre de Dote.`, String(antes), String(antes + 1));
      },
    },
    {
      nome: "slot",
      descricao: "Dá ou tira o Slot de Destino",
      opcoes: (s) => comMotivo(comUsuario(s).addBooleanOption((o) => o.setName("ter").setDescription("Sim: dá; não: tira").setRequired(true))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const ter = i.options.getBoolean("ter", true);
        const antes = contaDoDestino(u).slot ? "com slot" : "sem slot";
        const depois = slotPelaEquipe(u, ter).slot ? "com slot" : "sem slot";
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: SISTEMA, acao: "Slot de Destino", antes, depois, motivo: motivoDoComando(i) });
        await feito(i, `Slot de Destino de <@${u}>: **${depois}**.`, antes, depois);
      },
    },
  ],
};
