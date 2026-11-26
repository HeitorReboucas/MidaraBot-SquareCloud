// /admin-mundo relacao <ação>: a equipe vê e corrige relacionamentos e afinidade (relacionamentos.ts), direto e com motivo.
//   ver usuario outro                          — status, afinidade, ship e torcida do par
//   status usuario outro status motivo         — define o status (ou "nenhum" para apagar)
//   afinidade usuario outro valor motivo       — define a afinidade (0 a 1.000)

import type { SlashCommandSubcommandBuilder } from "discord.js";
import { colecao } from "../../data/banco.ts";
import { MAX_AFINIDADE, afinidadeEntre } from "../../sistemas/afinidade.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import { ORDEM, RELACOES, STATUS, relacaoEntre, torcidaDe, type Status } from "../../sistemas/relacionamentos.ts";
import { registrar } from "../../sistemas/registro.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, feito, motivoDoComando, responder } from "./comum.ts";

const AFINIDADES = colecao<{ pontos: number }>("afinidades");
const par = (a: string, b: string) => [a, b].sort().join(":");
const dois = (s: SlashCommandSubcommandBuilder) =>
  s.addUserOption((o) => o.setName("usuario").setDescription("Uma pessoa").setRequired(true))
    .addUserOption((o) => o.setName("outro").setDescription("A outra pessoa").setRequired(true));
const texto = (a: string, b: string) => {
  const r = relacaoEntre(a, b);
  return `${r ? `${STATUS[r.status].emoji} ${STATUS[r.status].nome}` : "sem relação"} ・ afinidade ${afinidadeEntre(a, b)}`;
};

export const GRUPO_RELACAO: Grupo = {
  nome: "relacao",
  descricao: "Relacionamentos e afinidade",
  subcomandos: [
    {
      nome: "ver",
      descricao: "Status, afinidade, ship e torcida de um par",
      opcoes: (s) => dois(s),
      async executar(i) {
        const [a, b] = [i.options.getUser("usuario", true).id, i.options.getUser("outro", true).id];
        const r = relacaoEntre(a, b);
        await responder(i, "info", `<@${a}> e <@${b}>: ${texto(a, b)}${r?.ship ? ` ・ ship **${r.ship}**` : ""} ・ ${torcidaDe(a, b)} fã(s)`);
      },
    },
    {
      nome: "status",
      descricao: "Define o status do par (ou nenhum)",
      opcoes: (s) => comMotivo(dois(s).addStringOption((o) => o.setName("status").setDescription("O novo status").setRequired(true)
        .addChoices({ name: "Nenhum (apagar)", value: "nenhum" }, ...ORDEM.map((x) => ({ name: STATUS[x].nome, value: x }))))),
      async executar(i) {
        const [a, b] = [i.options.getUser("usuario", true).id, i.options.getUser("outro", true).id];
        if (a === b || !FICHAS.pegar(a) || !FICHAS.pegar(b)) return responder(i, "erro", "Duas pessoas diferentes, com ficha.");
        const antes = texto(a, b);
        const novo = i.options.getString("status", true);
        if (novo === "nenhum") RELACOES.apagar(par(a, b));
        else RELACOES.gravar(par(a, b), { ...relacaoEntre(a, b), status: novo as Status, desde: Date.now() });
        await registrar(i.guild, { quem: i.user.id, alvo: a, sistema: "Relacionamentos", acao: `Status com ${FICHAS.pegar(b)?.nome ?? b}`, antes, depois: texto(a, b), motivo: motivoDoComando(i) });
        await feito(i, `Status de <@${a}> e <@${b}> definido.`, antes, texto(a, b));
      },
    },
    {
      nome: "afinidade",
      descricao: "Define a afinidade do par",
      opcoes: (s) => comMotivo(dois(s).addIntegerOption((o) => o.setName("valor").setDescription(`0 a ${MAX_AFINIDADE}`).setRequired(true).setMinValue(0).setMaxValue(MAX_AFINIDADE))),
      async executar(i) {
        const [a, b] = [i.options.getUser("usuario", true).id, i.options.getUser("outro", true).id];
        if (a === b) return responder(i, "erro", "Duas pessoas diferentes.");
        const antes = texto(a, b);
        AFINIDADES.gravar(par(a, b), { pontos: i.options.getInteger("valor", true) });
        await registrar(i.guild, { quem: i.user.id, alvo: a, sistema: "Relacionamentos", acao: `Afinidade com ${FICHAS.pegar(b)?.nome ?? b}`, antes, depois: texto(a, b), motivo: motivoDoComando(i) });
        await feito(i, `Afinidade de <@${a}> e <@${b}> definida.`, antes, texto(a, b));
      },
    },
  ],
};
