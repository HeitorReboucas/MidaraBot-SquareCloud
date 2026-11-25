// /admin aniversario <ação>: a equipe cuida dos aniversários marcados. Definir (corrigir a data) e
// remover pedem motivo e vão para o 📋・logs (src/sistemas/registro.ts).
//
// Formulário de definir: admanivform:<usuário> (mês em menu, dia em texto, motivo).

import { LabelBuilder, StringSelectMenuBuilder, type Interaction } from "discord.js";
import { aviso, cartao, opcoesDeMenu } from "../../ui/container.ts";
import { MESES, dataEmTexto, definirAniversario, removerAniversario, validarData } from "../../sistemas/aniversarios.ts";
import { ehEquipe } from "../../sistemas/equipe.ts";
import { campoDeTexto, formularioDeAdmin, motivoDe, registrar } from "../../sistemas/registro.ts";
import type { Grupo } from "../tipos.ts";

const efemera = (tipo: "sucesso" | "erro" | "info" | "bloqueio", frase: string) =>
  cartao(tipo === "sucesso" ? "sucesso" : tipo === "erro" ? "erro" : "staff", [aviso(tipo, frase)], { efemera: true });

/** Trata o formulário `admanivform:*`. Só a equipe. Devolve true se era nosso. */
export async function tratarAdminAniversario(i: Interaction): Promise<boolean> {
  if (!i.isModalSubmit() || !i.customId.startsWith("admanivform:")) return false;
  if (!i.inCachedGuild()) return true;
  if (!ehEquipe(i.member)) {
    await i.reply(efemera("bloqueio", "Só a equipe mexe nos aniversários."));
    return true;
  }
  const usuario = i.customId.slice("admanivform:".length);
  const v = validarData(i.fields.getTextInputValue("dia"), Number(i.fields.getStringSelectValues("mes")[0]));
  if (!v.ok) {
    await i.reply(efemera("erro", v.erro));
    return true;
  }
  const { antes, depois } = definirAniversario(usuario, v.valor.dia, v.valor.mes);
  await registrar(i.guild, { quem: i.user.id, alvo: usuario, sistema: "Aniversários", acao: "Definir data", antes: antes ? dataEmTexto(antes) : "sem data", depois: dataEmTexto(depois), motivo: motivoDe(i) });
  await i.reply(efemera("sucesso", `Aniversário de <@${usuario}>: **${dataEmTexto(depois)}**.`));
  return true;
}

export const GRUPO_ANIVERSARIO: Grupo = {
  nome: "aniversario",
  descricao: "Aniversários marcados",
  subcomandos: [
    {
      nome: "definir",
      descricao: "Define ou corrige a data de alguém (abre um formulário)",
      opcoes: (s) => s.addUserOption((o) => o.setName("usuario").setDescription("De quem").setRequired(true)),
      async executar(i) {
        const u = i.options.getUser("usuario", true);
        const mes = new StringSelectMenuBuilder().setCustomId("mes").setMinValues(1).setMaxValues(1)
          .addOptions(opcoesDeMenu(MESES.map((m, n) => ({ valor: String(n + 1), rotulo: m[0]!.toUpperCase() + m.slice(1) }))));
        await i.showModal(formularioDeAdmin(`admanivform:${u.id}`, `Aniversário de ${u.username}`, [
          new LabelBuilder().setLabel("Mês").setStringSelectMenuComponent(mes),
          campoDeTexto("dia", "Dia", { max: 2 }),
        ]));
      },
    },
    {
      nome: "remover",
      descricao: "Tira o aniversário de alguém (ex.: data falsa para ganhar parabéns)",
      opcoes: (s) => s
        .addUserOption((o) => o.setName("usuario").setDescription("De quem").setRequired(true))
        .addStringOption((o) => o.setName("motivo").setDescription("Vai para o registro da equipe (📋 logs)").setRequired(true).setMinLength(5).setMaxLength(300)),
      async executar(i) {
        const u = i.options.getUser("usuario", true);
        const a = removerAniversario(u.id);
        if (a) await registrar(i.guild, { quem: i.user.id, alvo: u.id, sistema: "Aniversários", acao: "Remover", antes: dataEmTexto(a), depois: "sem data", motivo: i.options.getString("motivo", true) });
        await i.reply(cartao(a ? "sucesso" : "staff", [
          aviso(a ? "sucesso" : "info", a ? `Tirei o aniversário de <@${u.id}> (era **${dataEmTexto(a)}**). Agora a pessoa pode marcar de novo (uma vez), mas não ganha outra comemoração neste ano.` : `<@${u.id}> não tem aniversário marcado.`),
        ], { efemera: true }));
      },
    },
  ],
};
