// /admin-mundo combate ver|encerrar|licenca|tecnica|dominio: a luta aberta de alguém (src/sistemas/luta-discord.ts). Encerrar acaba sem vencedor; o corpo
// paga o que já levou. Com motivo e registro.

import { MessageFlags } from "discord.js";
import { registrar } from "../../sistemas/registro.ts";
import { encerrarPelaEquipe, lutaDe } from "../../sistemas/luta-discord.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder, sugerir } from "./comum.ts";
import { GRAUS_DA_TECNICA, TECNICAS } from "../../data/artes-marciais.ts";
import { DEGRAUS, DEGRAU_MAXIMO, ESCOLAS, type Escola } from "../../data/magia.ts";
import { MARCIAIS, marcialDe } from "../../sistemas/artes-marciais.ts";
import { DOMINIOS, dominioDe } from "../../sistemas/magia.ts";
import { LICENCAS } from "../../sistemas/equipamento.ts";

const DIA = 86_400_000;

export const GRUPO_COMBATE: Grupo = {
  nome: "combate",
  descricao: "Lutas",
  subcomandos: [
    {
      nome: "ver",
      descricao: "A luta aberta de alguém",
      opcoes: (s) => comUsuario(s),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const l = lutaDe(u);
        if (!l) return void (await responder(i, "info", `<@${u}> não está em luta.`));
        await responder(i, "info", `Rodada ${l.rodada} em <#${l.canal}>: ${l.lutadores.map((x) => `${x.nome} ❤️ ${Math.ceil(x.vida)}/${x.vidaMax}`).join(" × ")}.`);
      },
    },
    {
      nome: "encerrar",
      descricao: "Encerra a luta de alguém, sem vencedor",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        await i.deferReply({ flags: MessageFlags.Ephemeral }); // redesenhar a arena leva um instante
        const l = await encerrarPelaEquipe(i.guild, u);
        if (!l) return void (await responder(i, "info", `<@${u}> não está em luta.`));
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Combate", acao: "Encerrar luta", antes: `rodada ${l.rodada}`, depois: "encerrada", motivo: motivoDoComando(i) });
        await feito(i, `A luta de <@${u}> foi encerrada.`, `rodada ${l.rodada}`, "encerrada");
      },
    },
    {
      nome: "licenca",
      descricao: "Dá ou tira a licença de arma (0 dias = tira e limpa a apreensão)",
      opcoes: (s) => comMotivo(comUsuario(s).addIntegerOption((o) => o.setName("dias").setDescription("Dias de licença (0 tira)").setRequired(true).setMinValue(0).setMaxValue(365))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const dias = i.options.getInteger("dias", true);
        const antes = LICENCAS.pegar(u)?.ate ?? 0;
        LICENCAS.gravar(u, dias ? { ate: Date.now() + dias * DIA } : {});
        const a = antes > Date.now() ? `até ${new Date(antes).toLocaleDateString("pt-BR")}` : "sem licença";
        const d = dias ? `${dias} dias` : "sem licença";
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Combate", acao: "Licença de arma", antes: a, depois: d, motivo: motivoDoComando(i) });
        await feito(i, `🪪 Licença de arma de <@${u}>.`, a, d);
      },
    },
    {
      nome: "tecnica",
      descricao: "Define o grau de uma técnica de alguém (ou tira)",
      opcoes: (s) => comMotivo(comUsuario(s)
        .addStringOption((o) => o.setName("tecnica").setDescription("Técnica (digite para buscar)").setRequired(true).setAutocomplete(true))
        .addIntegerOption((o) => o.setName("grau").setDescription("0 Aprendida, 1 Treinada, 2 Dominada, -1 tira").setRequired(true).setMinValue(-1).setMaxValue(2))),
      async autocompletar(i) {
        const q = String(i.options.getFocused()).toLowerCase();
        await sugerir(i, Object.entries(TECNICAS).filter(([, t]) => t.nome.toLowerCase().includes(q)).map(([id, t]) => ({ name: `${t.emoji} ${t.nome}`, value: id })));
      },
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const id = i.options.getString("tecnica", true);
        const grau = i.options.getInteger("grau", true);
        const t = TECNICAS[id];
        if (!t) return void (await responder(i, "erro", "Técnica desconhecida."));
        const m = marcialDe(u);
        const antes = id in m.tecnicas ? `${m.tecnicas[id]} usos` : "não sabe";
        const tecnicas = { ...m.tecnicas };
        if (grau < 0) delete tecnicas[id];
        else tecnicas[id] = GRAUS_DA_TECNICA[grau]!.usos;
        MARCIAIS.gravar(u, { ...m, tecnicas, ...(m.principal || !t.estilo || grau < 0 ? {} : { principal: t.estilo }) });
        const depois = grau < 0 ? "não sabe" : `${GRAUS_DA_TECNICA[grau]!.nome} (${tecnicas[id]} usos)`;
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Combate", acao: `Técnica: ${t.nome}`, antes, depois, motivo: motivoDoComando(i) });
        await feito(i, `${t.emoji} ${t.nome} de <@${u}>.`, antes, depois);
      },
    },
    {
      nome: "dominio",
      descricao: "Define o degrau de magia de alguém numa escola (completo)",
      opcoes: (s) => comMotivo(comUsuario(s)
        .addStringOption((o) => o.setName("escola").setDescription("Escola").setRequired(true).addChoices(...(Object.keys(ESCOLAS) as Escola[]).map((e) => ({ name: ESCOLAS[e].nome, value: e }))))
        .addIntegerOption((o) => o.setName("degrau").setDescription(`0 a ${DEGRAU_MAXIMO} (0 tira)`).setRequired(true).setMinValue(0).setMaxValue(DEGRAU_MAXIMO))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const escola = i.options.getString("escola", true) as Escola;
        const degrau = i.options.getInteger("degrau", true);
        const d = dominioDe(u);
        const antes = d.escolas[escola] ? DEGRAUS[d.escolas[escola]!.degrau]!.nome : "nada";
        const escolas = { ...d.escolas };
        if (degrau) escolas[escola] = { degrau, pratica: DEGRAUS[degrau]!.pratica, desde: Date.now() };
        else delete escolas[escola];
        DOMINIOS.gravar(u, { ...d, escolas });
        const depois = degrau ? DEGRAUS[degrau]!.nome : "nada";
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Combate", acao: `Magia: ${ESCOLAS[escola].nome}`, antes, depois, motivo: motivoDoComando(i) });
        await feito(i, `🔮 ${ESCOLAS[escola].nome} de <@${u}>.`, antes, depois);
      },
    },
  ],
};
