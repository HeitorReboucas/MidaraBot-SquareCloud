// /admin aparencia <ação>: personagens de outra obra (um dono por personagem).

import type { AutocompleteInteraction } from "discord.js";
import { aviso, cartao } from "../../ui/container.ts";
import { atualizarListaDeAparencias } from "../../sistemas/ficha/aparencias.ts";
import { APARENCIAS, APELIDOS, FICHAS, chaveFinal } from "../../sistemas/ficha/dados.ts";
import { chavePersonagem } from "../../sistemas/ficha/regras.ts";
import type { Grupo } from "../tipos.ts";
import { registrar } from "../../sistemas/registro.ts";

/** Sugere os personagens em uso enquanto a equipe digita. */
async function sugerirEmUso(i: AutocompleteInteraction<"cached">) {
  const busca = chavePersonagem(String(i.options.getFocused()));
  const opcoes = APARENCIAS.todos()
    .filter(([chave, a]) => !busca || chave.includes(busca) || chavePersonagem(a.obra).includes(busca))
    .slice(0, 25)
    .map(([chave, a]) => ({ name: `${a.personagem} (${a.obra})`.slice(0, 100), value: chave }));
  await i.respond(opcoes);
}

const efemera = (tipo: "sucesso" | "erro" | "aviso", frase: string) =>
  cartao(tipo === "sucesso" ? "sucesso" : tipo === "erro" ? "erro" : "aviso", [aviso(tipo, frase)], { efemera: true });

export const GRUPO_APARENCIA: Grupo = {
  nome: "aparencia",
  descricao: "Personagens de outra obra em uso",
  subcomandos: [
    {
      nome: "liberar",
      descricao: "Libera um personagem em uso (o dono é avisado por DM)",
      opcoes: (s) => s
        .addStringOption((o) => o.setName("personagem").setDescription("Personagem em uso").setRequired(true).setAutocomplete(true))
        .addStringOption((o) => o.setName("motivo").setDescription("Vai na DM para o dono").setRequired(true).setMaxLength(300)),
      autocompletar: sugerirEmUso,
      async executar(i) {
        const chave = i.options.getString("personagem", true);
        const a = APARENCIAS.pegar(chave);
        if (!a) return void (await i.reply(efemera("erro", "Esse personagem não está em uso.")));
        APARENCIAS.apagar(chave);
        const f = FICHAS.pegar(a.usuario);
        // perdidaAvisada: não devolve sozinho quando a pessoa voltar a falar (foi a equipe que liberou).
        if (f) FICHAS.gravar(f.usuario, { ...f, aparenciaLiberada: true, perdidaAvisada: true });
        const motivo = i.options.getString("motivo", true);
        const dono = await i.client.users.fetch(a.usuario).catch(() => null);
        await dono?.send(cartao("personagens", [aviso("aviso", `A equipe liberou a aparência de **${a.personagem}**.\n> ${motivo}\nUse **Editar ficha** no painel de fichas para escolher outra.`)])).catch(() => {});
        await atualizarListaDeAparencias(i.guild).catch(() => {});
        await registrar(i.guild, { quem: i.user.id, alvo: a.usuario, sistema: "Aparências", acao: "Liberar aparência", antes: `${a.personagem} (${a.obra}) em uso`, depois: "livre", motivo });
        await i.reply(efemera("sucesso", `**${a.personagem}** liberado. <@${a.usuario}> foi avisado(a)${dono ? "" : " (não consegui mandar DM)"}.`));
      },
    },
    {
      nome: "juntar",
      descricao: "Diz que dois nomes são o mesmo personagem (ex.: Kakarotto = Goku)",
      opcoes: (s) => s
        .addStringOption((o) => o.setName("nome").setDescription("O outro nome, como as pessoas escrevem").setRequired(true).setMaxLength(60))
        .addStringOption((o) => o.setName("principal").setDescription("O personagem principal (em uso ou não)").setRequired(true).setAutocomplete(true).setMaxLength(100))
        .addStringOption((o) => o.setName("motivo").setDescription("Vai para o registro da equipe (📋 logs)").setRequired(true).setMinLength(5).setMaxLength(300)),
      autocompletar: sugerirEmUso,
      async executar(i) {
        const nome = i.options.getString("nome", true);
        const apelido = chavePersonagem(nome);
        const principal = APARENCIAS.pegar(i.options.getString("principal", true)) ? i.options.getString("principal", true) : chaveFinal(i.options.getString("principal", true));
        if (!apelido || apelido === principal) return void (await i.reply(efemera("aviso", "Esses nomes já contam como o mesmo personagem.")));
        APELIDOS.gravar(apelido, { alvo: principal, nome });
        // Alguém já usa o apelido: passa a contar como o principal.
        const doApelido = APARENCIAS.pegar(apelido);
        const doPrincipal = APARENCIAS.pegar(principal);
        let extra = "";
        if (doApelido && doPrincipal && doApelido.usuario !== doPrincipal.usuario) {
          extra = `\n⚠️ <@${doApelido.usuario}> e <@${doPrincipal.usuario}> agora usam o mesmo personagem. Resolva com **/admin aparencia liberar**.`;
        } else if (doApelido) {
          APARENCIAS.apagar(apelido);
          APARENCIAS.gravar(principal, doApelido);
          const f = FICHAS.pegar(doApelido.usuario);
          if (f) FICHAS.gravar(f.usuario, { ...f, chavePersonagem: principal });
          await atualizarListaDeAparencias(i.guild).catch(() => {});
        }
        await registrar(i.guild, { quem: i.user.id, alvo: "-", sistema: "Aparências", acao: "Juntar nomes", antes: `${nome} separado`, depois: `${nome} = ${principal}`, motivo: i.options.getString("motivo", true) });
        await i.reply(efemera("sucesso", `Daqui em diante, **${nome}** conta como o mesmo personagem que \`${principal}\`.${extra}`));
      },
    },
  ],
};
