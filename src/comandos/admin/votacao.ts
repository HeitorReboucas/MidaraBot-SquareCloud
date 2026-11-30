// /admin-mundo votacao criar|encerrar|ver (src/sistemas/votacao.ts). Direto, como todo comando de admin: a votação sai na
// hora no canal escolhido (ou neste), com a tela em imagem e um botão por opção; quem impulsiona o servidor vota com peso 2.

import { ChannelType, MessageFlags, type AutocompleteInteraction, type SlashCommandSubcommandBuilder } from "discord.js";
import { registrar } from "../../sistemas/registro.ts";
import {
  HORAS_DA_VOTACAO, OPCOES_DA_VOTACAO, PERGUNTA_MAX, VOTACOES, apurar, arteDaVotacao, encerrarVotacao, lerOpcoes, novaVotacao,
  pct, postarVotacao, resumoParaEquipe,
} from "../../sistemas/votacao.ts";
import { cartao, texto } from "../../ui/container.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, motivoDoComando, responder, sugerir } from "./comum.ts";

const comVotacao = (s: SlashCommandSubcommandBuilder) =>
  s.addStringOption((o) => o.setName("votacao").setDescription("Qual votação").setRequired(true).setAutocomplete(true));

/** Autocompletar: as abertas primeiro, depois as últimas encerradas. */
async function sugerirVotacoes(i: AutocompleteInteraction, soAbertas: boolean) {
  const todas = VOTACOES.todos().filter(([, v]) => !soAbertas || v.status === "aberta")
    .sort(([, a], [, b]) => Number(b.status === "aberta") - Number(a.status === "aberta") || b.criadaEm - a.criadaEm);
  await sugerir(i, todas.map(([id, v]) => ({ name: `${v.status === "aberta" ? "🟢" : "🔒"} ${v.pergunta}`, value: id })));
}

export const GRUPO_VOTACAO: Grupo = {
  nome: "votacao",
  descricao: "Votações com tela (booster vota com peso 2)",
  subcomandos: [
    {
      nome: "criar",
      descricao: "Posta uma votação com botões",
      opcoes: (s) => comMotivo(s
        .addStringOption((o) => o.setName("pergunta").setDescription("A pergunta").setRequired(true).setMaxLength(PERGUNTA_MAX))
        .addStringOption((o) => o.setName("opcoes").setDescription(`De ${OPCOES_DA_VOTACAO.min} a ${OPCOES_DA_VOTACAO.max}, separadas por ; (ex.: Sim; Não)`).setRequired(true).setMaxLength(1000)))
        .addIntegerOption((o) => o.setName("horas").setDescription(`Quanto dura (padrão ${HORAS_DA_VOTACAO.padrao} h)`).setMinValue(HORAS_DA_VOTACAO.min).setMaxValue(HORAS_DA_VOTACAO.max))
        .addChannelOption((o) => o.setName("canal").setDescription("Onde postar (padrão: aqui)").addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
        .addRoleOption((o) => o.setName("marcar").setDescription("Cargo para marcar")),
      async executar(i) {
        const lidas = lerOpcoes(i.options.getString("opcoes", true));
        if (!lidas.ok) return responder(i, "erro", lidas.erro);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const canal = i.options.getChannel("canal")?.id ?? i.channelId;
        const horas = i.options.getInteger("horas") ?? HORAS_DA_VOTACAO.padrao;
        const cargo = i.options.getRole("marcar")?.id ?? null;
        const v = novaVotacao({ pergunta: i.options.getString("pergunta", true), opcoes: lidas.opcoes, horas, criadaPor: i.user.id, canal, cargo });
        const r = await postarVotacao(i.guild, v);
        if (!r.ok) return responder(i, "erro", r.erro);
        await registrar(i.guild, { quem: i.user.id, alvo: "-", sistema: "Votação", acao: "Criar", antes: "-", depois: `${v.pergunta} (${v.opcoes.length} opções, ${horas} h) em <#${canal}>`, motivo: motivoDoComando(i) });
        await responder(i, "sucesso", `Votação postada em <#${canal}>: ${r.url}\n-# \`${r.id}\` ・ encerra <t:${Math.floor(v.fimEm / 1000)}:R>`);
      },
    },
    {
      nome: "encerrar",
      descricao: "Encerra uma votação antes do prazo",
      opcoes: (s) => comMotivo(comVotacao(s)),
      autocompletar: (i) => sugerirVotacoes(i, true),
      async executar(i) {
        const id = i.options.getString("votacao", true);
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const r = await encerrarVotacao(i.guild, id, i.user.id);
        if (!r.ok) return responder(i, "erro", r.erro);
        const a = apurar(r.votacao);
        const venceu = a.vencedoras.map((k) => `${r.votacao.opcoes[k]} (${pct(a.opcoes[k]!.fracao)})`).join(" e ") || "ninguém votou";
        await registrar(i.guild, { quem: i.user.id, alvo: "-", sistema: "Votação", acao: "Encerrar", antes: `aberta: ${r.votacao.pergunta}`, depois: `encerrada: ${venceu}`, motivo: motivoDoComando(i) });
        await responder(i, "sucesso", `Votação encerrada. Venceu: **${venceu}**.`);
      },
    },
    {
      nome: "ver",
      descricao: "A tela e quem votou em quê",
      opcoes: comVotacao,
      autocompletar: (i) => sugerirVotacoes(i, false),
      async executar(i) {
        const id = i.options.getString("votacao", true);
        const v = VOTACOES.pegar(id);
        if (!v) return responder(i, "erro", "Votação não encontrada.");
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        // A mesma tela do canal, sem os botões (só olhar), e a lista de quem votou.
        const arte = await arteDaVotacao(id, v);
        await i.editReply(cartao("staff", [arte?.componente ?? null, texto(resumoParaEquipe(id, v, i.guildId))], { anexos: arte ? [arte.arquivo] : [] }));
      },
    },
  ],
};
