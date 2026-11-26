// /admin ficha <ação>: a equipe cuida das fichas.

import { MessageFlags, type ChatInputCommandInteraction } from "discord.js";
import { lerEstado } from "../../data/estado.ts";
import { racaPorChave } from "../../data/racas.ts";
import { aviso, cartao } from "../../ui/container.ts";
import { lista } from "../../ui/enfeites.ts";
import { atualizarListaDeAparencias } from "../../sistemas/ficha/aparencias.ts";
import { APARENCIAS, FICHAS, RASCUNHOS, ROLAGENS, apagarImagemSemUso } from "../../sistemas/ficha/dados.ts";
import { reabrirTela } from "../../sistemas/ficha/fluxo.ts";
import { telaMinhaFicha } from "../../sistemas/ficha/telas.ts";
import type { Grupo } from "../tipos.ts";
import { CAMPOS, formularioDoCampo } from "./ficha-editor.ts";
import { registrar } from "../../sistemas/registro.ts";
import { devolverAoMiBank } from "../../sistemas/economia.ts";
import { desligar } from "../../sistemas/empregos.ts";
import { ienes } from "../../sistemas/mochila.ts";
import { resetarPessoa } from "../../sistemas/reset.ts";

const resposta = (i: ChatInputCommandInteraction, tipo: "sucesso" | "erro" | "info" | "aviso", frase: string) =>
  i.reply(cartao(tipo === "erro" ? "erro" : tipo === "sucesso" ? "sucesso" : "staff", [aviso(tipo, frase)], { efemera: true }));

export const GRUPO_FICHA: Grupo = {
  nome: "ficha",
  descricao: "Fichas de personagem",
  subcomandos: [
    {
      nome: "reiniciar",
      descricao: "Zera a criação de ficha (rascunho, tópico e rolagem) para começar do zero",
      // O Discord exige as opções obrigatórias ANTES das opcionais (senão recusa o /admin inteiro).
      opcoes: (s) => s
        .addStringOption((o) => o.setName("motivo").setDescription("Vai para o 📋 logs").setRequired(true).setMinLength(5).setMaxLength(300))
        .addUserOption((o) => o.setName("usuario").setDescription("De quem (sem nada: você)"))
        .addBooleanOption((o) => o.setName("manter-rolagem").setDescription("Manter raça e potencial já sorteados (padrão: não, sorteia de novo)")),
      async executar(i) {
        const u = i.options.getUser("usuario") ?? i.user;
        const manterRolagem = i.options.getBoolean("manter-rolagem") ?? false;
        const r = RASCUNHOS.pegar(u.id);
        const rolagem = ROLAGENS.pegar(u.id);
        if (!r && (manterRolagem || !rolagem)) {
          const temFicha = FICHAS.pegar(u.id);
          return void (await resposta(i, "info", temFicha
            ? `<@${u.id}> não tem criação em andamento, só a ficha aprovada. Para apagar essa, use **/admin ficha apagar**.`
            : `<@${u.id}> não tem nada para reiniciar.`));
        }
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        if (r) {
          RASCUNHOS.apagar(u.id);
          apagarImagemSemUso(r.aparencia);
        }
        if (!manterRolagem) ROLAGENS.apagar(u.id);
        if (r?.status === "pendente") await atualizarListaDeAparencias(i.guild).catch(() => {});
        const feito = [r && "rascunho e tópico apagados", !manterRolagem && rolagem && "raça e potencial liberados para sortear de novo"].filter(Boolean).join("; ");
        await registrar(i.guild, { quem: i.user.id, alvo: u.id, sistema: "Ficha", acao: "Reiniciar criação", antes: r ? `criação ${r.status}` : "sem criação", depois: feito, motivo: i.options.getString("motivo", true) });
        await i.editReply(cartao("sucesso", [aviso("sucesso", `Criação de <@${u.id}> reiniciada: ${feito}. É só clicar em **Criar personagem** no painel.`)]));
        // Some com o tópico velho DEPOIS de responder: o comando pode ter sido usado dentro dele.
        const topico = r?.topico ? await i.guild.channels.fetch(r.topico).catch(() => null) : null;
        if (topico?.isThread()) await topico.delete("Ficha reiniciada pela equipe").catch(() => {});
      },
    },
    {
      nome: "ver",
      descricao: "Mostra a ficha aprovada de alguém",
      opcoes: (s) => s.addUserOption((o) => o.setName("usuario").setDescription("Dono da ficha").setRequired(true)),
      async executar(i) {
        const u = i.options.getUser("usuario", true);
        const f = FICHAS.pegar(u.id);
        if (!f) {
          const r = RASCUNHOS.pegar(u.id);
          return void (await resposta(i, "info", r ? `<@${u.id}> ainda não tem ficha aprovada (${r.status === "pendente" ? "em análise" : "preenchendo"} em <#${r.topico}>).` : `<@${u.id}> não tem ficha.`));
        }
        await i.reply(await telaMinhaFicha(f));
      },
    },
    {
      nome: "editar",
      descricao: "Edita um campo da ficha aprovada (menos raça e potencial): abre o formulário com motivo",
      opcoes: (s) => s
        .addUserOption((o) => o.setName("usuario").setDescription("Dono da ficha").setRequired(true))
        .addStringOption((o) => o.setName("campo").setDescription("O que editar").setRequired(true)
          .addChoices(...Object.entries(CAMPOS).map(([valor, c]) => ({ name: `${c.emoji} ${c.nome}`, value: valor })))),
      async executar(i) {
        const u = i.options.getUser("usuario", true);
        const f = FICHAS.pegar(u.id);
        const form = f && formularioDoCampo(i.options.getString("campo", true), f);
        if (!form) return void (await resposta(i, "info", `<@${u.id}> não tem ficha aprovada.`));
        await i.showModal(form);
      },
    },
    {
      nome: "pendentes",
      descricao: "Fichas e edições esperando a equipe ou em andamento",
      async executar(i) {
        const todos = RASCUNHOS.todos().map(([, r]) => r);
        const linhaDe = (r: (typeof todos)[number]) =>
          `<@${r.usuario}> ・ ${r.tipo === "edicao" ? "edição" : "ficha nova"}${r.topico ? ` ・ <#${r.topico}>` : ""}`;
        const pendentes = todos.filter((r) => r.status === "pendente");
        const andamento = todos.filter((r) => r.status === "preenchendo");
        await i.reply(cartao("staff", [
          aviso("info", `**${pendentes.length}** esperando análise ・ **${andamento.length}** sendo preenchidas`),
          pendentes.length > 0 && aviso("aviso", `Esperando a equipe:\n${lista(pendentes.slice(0, 25).map(linhaDe), "fita")}`),
          andamento.length > 0 && aviso("info", `Em andamento:\n${lista(andamento.slice(0, 25).map(linhaDe), "fita")}`),
        ], { efemera: true }));
      },
    },
    {
      nome: "apagar",
      descricao: "Apaga a ficha aprovada (tira o cargo e libera a aparência)",
      opcoes: (s) => s
        .addUserOption((o) => o.setName("usuario").setDescription("Dono da ficha").setRequired(true))
        .addStringOption((o) => o.setName("motivo").setDescription("Fica no registro da resposta").setRequired(true).setMaxLength(300)),
      async executar(i) {
        const u = i.options.getUser("usuario", true);
        const f = FICHAS.pegar(u.id);
        if (!f) return void (await resposta(i, "erro", `<@${u.id}> não tem ficha aprovada.`));
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        for (const [chave, a] of APARENCIAS.todos()) if (a.usuario === u.id) APARENCIAS.apagar(chave);
        const edicao = RASCUNHOS.pegar(u.id);
        if (edicao) RASCUNHOS.apagar(u.id);
        const devolvido = devolverAoMiBank(u.id);
        desligar(u.id); // a vaga volta a abrir (as duas: principal e meio período)
        desligar(u.id, "meio");
        FICHAS.apagar(u.id);
        apagarImagemSemUso(f.aparencia);
        if (edicao) apagarImagemSemUso(edicao.aparencia);
        const estado = lerEstado();
        const membro = await i.guild.members.fetch(u.id).catch(() => null);
        if (membro && estado.cargos.ficha_aprovada) await membro.roles.remove(estado.cargos.ficha_aprovada).catch(() => {});
        const arquivo = estado.canais.aprovacao ? await i.guild.channels.fetch(estado.canais.aprovacao).catch(() => null) : null;
        if (f.arquivoMsg && arquivo?.isTextBased()) await arquivo.messages.delete(f.arquivoMsg).catch(() => {});
        await atualizarListaDeAparencias(i.guild).catch(() => {});
        await registrar(i.guild, { quem: i.user.id, alvo: u.id, sistema: "Ficha", acao: "Apagar ficha", antes: `${f.nome} (aprovada)`, depois: `apagada; ${ienes(devolvido)} voltaram ao MiBank`, motivo: i.options.getString("motivo", true) });
        await i.editReply(cartao("sucesso", [aviso("sucesso", `Ficha de **${f.nome}** (<@${u.id}>) apagada. A raça e o potencial sorteados continuam guardados.`)]));
      },
    },
    {
      nome: "resetar",
      descricao: "Reseta 100% a pessoa: ficha, rolagem, dinheiro, itens, emprego, casa, celular... (não tem volta)",
      opcoes: (s) => s
        .addUserOption((o) => o.setName("usuario").setDescription("Quem volta do zero").setRequired(true))
        .addStringOption((o) => o.setName("confirmar").setDescription("Digite RESETAR").setRequired(true).setMaxLength(10))
        .addStringOption((o) => o.setName("motivo").setDescription("Vai para o 📋 logs").setRequired(true).setMinLength(5).setMaxLength(300)),
      async executar(i) {
        const u = i.options.getUser("usuario", true);
        if (i.options.getString("confirmar", true).trim().toUpperCase() !== "RESETAR") return void (await resposta(i, "erro", "Para resetar, digite **RESETAR** em `confirmar`. Não tem volta."));
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const f = FICHAS.pegar(u.id);
        const r = await resetarPessoa(i.guild, u.id);
        const depois = `do zero; ${ienes(r.devolvido)} voltaram ao MiBank, ${r.apagados} registro(s) apagado(s), ${r.limpos} limpo(s), ${r.moradias} moradia(s) e ${r.posts} post(s) apagados`;
        await registrar(i.guild, { quem: i.user.id, alvo: u.id, sistema: "Ficha", acao: "Reset total", antes: f ? `${f.nome} (aprovada)` : "sem ficha aprovada", depois, motivo: i.options.getString("motivo", true) });
        await i.editReply(cartao("sucesso", [aviso("sucesso", `<@${u.id}> foi resetado(a) 100%: ${depois}. Pode criar a ficha de novo, rolando raça e potencial.`)]));
      },
    },
    {
      nome: "apagar-rolagem",
      descricao: "Deixa a pessoa sortear raça e potencial de novo (só antes de aprovar)",
      opcoes: (s) => s.addUserOption((o) => o.setName("usuario").setDescription("Quem vai rolar de novo").setRequired(true))
        .addStringOption((o) => o.setName("motivo").setDescription("Vai para o 📋 logs").setRequired(true).setMinLength(5).setMaxLength(300)),
      async executar(i) {
        const u = i.options.getUser("usuario", true);
        if (FICHAS.pegar(u.id)) return void (await resposta(i, "erro", "Essa pessoa já tem ficha aprovada: a raça dela não muda por aqui."));
        const antes = ROLAGENS.pegar(u.id);
        if (!antes) return void (await resposta(i, "info", `<@${u.id}> ainda não rolou nada.`));
        ROLAGENS.apagar(u.id);
        const r = RASCUNHOS.pegar(u.id);
        if (r) {
          const novo = { ...r, confirmar: undefined };
          delete novo.raca;
          delete novo.atributos;
          delete novo.potencial;
          delete novo.potenciais;
          delete novo.idade;
          RASCUNHOS.gravar(u.id, novo);
          if (r.status === "preenchendo") await reabrirTela(i.guild, u.id).catch(() => {});
        }
        const raca = racaPorChave(antes.raca);
        await registrar(i.guild, { quem: i.user.id, alvo: u.id, sistema: "Ficha", acao: "Apagar rolagem", antes: `${raca?.nome ?? antes.raca}${antes.potencial ? " + potencial" : ""}`, depois: "sorteia de novo", motivo: i.options.getString("motivo", true) });
        await resposta(i, "sucesso", `Rolagem de <@${u.id}> apagada (era ${raca?.emoji ?? ""} ${raca?.nome ?? antes.raca}). Ela pode sortear de novo.`);
      },
    },
  ],
};
