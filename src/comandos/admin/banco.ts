// /admin banco <ação>: a equipe ACOMPANHA a economia (decisão do dono, 25/11/2026: só ver; ninguém da
// equipe move dinheiro pelo banco nem congela conta).
//   auditoria   — total emitido × soma de carteiras, contas e reserva (tem que bater: nada nasce nem some)
//   ver usuario — saldos, chave e o extrato completo da conta de alguém
//
// IDs: admbanco:extrato:<usuário>:<página>

import { ButtonStyle, type Interaction } from "discord.js";
import { LANCAMENTOS, auditoria, chaveDe, saldoDaConta, saldoDe } from "../../sistemas/economia.ts";
import { blocoDoExtrato } from "../../sistemas/banco.ts";
import { ehEquipe } from "../../sistemas/equipe.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import { ienes, retratoDe } from "../../sistemas/mochila.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, rodape, texto, tituloComIcone, type Payload } from "../../ui/container.ts";
import { anexos } from "../../ui/icone.ts";
import type { Grupo } from "../tipos.ts";
import { EMPRESTIMOS, emprestimoDe } from "../../sistemas/emprestimos.ts";
import { registrar } from "../../sistemas/registro.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder } from "./comum.ts";

async function telaAuditoria(): Promise<Payload> {
  const a = anexos();
  const au = auditoria();
  const bate = au.diferenca === 0;
  return cartao("staff", [
    tituloComIcone(await a.icone("🏦"), "🏦", "Auditoria do MiBank", "Economia fechada: nada nasce nem some", "brilho"),
    divisoria(),
    texto([
      `**Emitido no total:** ${ienes(au.emitido)}`,
      `**Na reserva do MiBank:** ${ienes(au.reserva)}`,
      `**Nas contas dos jogadores:** ${ienes(au.contas)}`,
      `**Em mãos (carteiras):** ${ienes(au.carteiras)}`,
      `**Nos caixas das empresas:** ${ienes(au.caixas)}`,
      `**Investido no MiBank:** ${ienes(au.investimentos)}`,
      `**Lançamentos no livro-razão:** ${LANCAMENTOS.todos().length.toLocaleString("pt-BR")}`,
    ].join("\n")),
    aviso(bate ? "sucesso" : "erro", bate
      ? "Bate: emitido = reserva + contas + carteiras + caixas + investimentos."
      : `NÃO bate: diferença de ${ienes(Math.abs(au.diferenca))} (${au.diferenca > 0 ? "sumiu dinheiro" : "apareceu dinheiro"}). Avise quem cuida do bot.`),
    rodape("Emissão só acontece ao ligar a economia e a cada personagem novo (+2.000)", "ok", "auditoria"),
  ], { anexos: a.lista, efemera: true });
}

async function telaConta(usuario: string, pagina = 0): Promise<Payload> {
  const f = FICHAS.pegar(usuario);
  const a = anexos();
  const e = blocoDoExtrato(`banco:${usuario}`, pagina);
  const emp = emprestimoDe(usuario);
  return cartao("staff", [
    tituloComIcone(await retratoDe(a, usuario, "🏦"), "🏦", `Conta de ${f?.nome ?? "sem ficha"}`, `Painel da equipe ・ <@${usuario}>`, "brilho",
      `-# 🔑 Chave: **${chaveDe(usuario) ?? "não escolhida"}**`),
    divisoria(),
    texto(`**Na conta:** ${ienes(saldoDaConta(usuario))} ・ **Em mãos:** ${ienes(saldoDe(`carteira:${usuario}`))}` +
      (emp ? `
**💸 Empréstimo:** deve ${ienes(emp.restante)} (pegou ${ienes(emp.valor)} em ${emp.semanas} semanas)${emp.vencido ? ` ・ ⚠️ vencido ${ienes(emp.vencido)}, nome sujo` : ""}` : "")),
    divisoria(),
    texto(`**🧾 Extrato** ・ página ${e.pagina + 1} de ${e.paginas}\n${e.texto}`),
    divisoria(),
    linha(
      botao({ id: `admbanco:extrato:${usuario}:${e.pagina - 1}`, rotulo: "Mais novos", emoji: "◀️", desativado: e.pagina === 0 }),
      botao({ id: `admbanco:extrato:${usuario}:${e.pagina + 1}`, rotulo: "Mais antigos", emoji: "▶️", desativado: e.pagina >= e.paginas - 1, estilo: ButtonStyle.Secondary }),
    ),
  ], { anexos: a.lista, efemera: true });
}

/** Trata `admbanco:*`. Só a equipe. Devolve true se era nosso. */
export async function tratarAdminBanco(i: Interaction): Promise<boolean> {
  if (!i.isButton() || !i.customId.startsWith("admbanco:")) return false;
  if (!i.inCachedGuild()) return true;
  if (!ehEquipe(i.member)) {
    await i.reply(cartao("aviso", [aviso("bloqueio", "Só a equipe vê as contas.")], { efemera: true }));
    return true;
  }
  const [, , usuario = "", pagina = "0"] = i.customId.split(":");
  await i.update(edicao(await telaConta(usuario, Number(pagina) || 0)));
  return true;
}

export const GRUPO_BANCO: Grupo = {
  nome: "banco",
  descricao: "Economia: auditoria do MiBank e contas dos jogadores",
  subcomandos: [
    {
      nome: "auditoria",
      descricao: "Confere se o dinheiro emitido bate com o que existe (nada nasce nem some)",
      async executar(i) {
        await i.reply(await telaAuditoria());
      },
    },
    {
      nome: "ver",
      descricao: "Saldos, chave e extrato da conta de alguém",
      opcoes: (s) => s.addUserOption((o) => o.setName("usuario").setDescription("De quem").setRequired(true)),
      async executar(i) {
        await i.reply(await telaConta(i.options.getUser("usuario", true).id));
      },
    },
    {
      nome: "perdoar-emprestimo",
      descricao: "Apaga a dívida do empréstimo de alguém (o dinheiro emprestado fica com a pessoa)",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const emp = emprestimoDe(u);
        if (!emp) return responder(i, "info", `<@${u}> não tem empréstimo.`);
        EMPRESTIMOS.apagar(u);
        const antes = `devia ${ienes(emp.restante)}${emp.atrasoDesde ? " (nome sujo)" : ""}`;
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Banco", acao: "Perdoar empréstimo", antes, depois: "sem dívida", motivo: motivoDoComando(i) });
        await feito(i, `Empréstimo de <@${u}> perdoado.`, antes, "sem dívida");
      },
    },
  ],
};
