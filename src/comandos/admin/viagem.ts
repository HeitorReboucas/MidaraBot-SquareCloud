// /admin viagem pessoa usuario: a equipe na viagem (regra do dono: todo sistema tem o seu /admin). Vê onde a
// pessoa está, leva para outra cidade (chega na hora) ou cancela a viagem em andamento (fica na origem).
// Toda ação pede MOTIVO e vai para o 📋・logs.
//
// IDs: admvia:levar:<usuário> (menu) | admvia:cancelar:<usuário> | formulários admviaform:<levar|cancelar>:<usuário>[:<cidade>]

import { type Interaction, type ModalSubmitInteraction } from "discord.js";
import { CIDADES, type ChaveCidade } from "../../data/cidades.ts";
import { ehEquipe } from "../../sistemas/equipe.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import { retratoDe } from "../../sistemas/mochila.ts";
import { formularioDeAdmin, motivoDe, registrar } from "../../sistemas/registro.ts";
import { definirCidade, localDe, nomeDaCidade, ondeEsta, sincronizarLocalizacao } from "../../sistemas/viagem.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, menu, texto, tituloComIcone, type Payload, type TipoAviso } from "../../ui/container.ts";
import { anexos } from "../../ui/icone.ts";
import type { Grupo } from "../tipos.ts";
import { sincronizarMoradiasDe } from "../../sistemas/moradia-canais.ts";

type Recado = { tipo: TipoAviso; frase: string };
const nome = (u: string) => FICHAS.pegar(u)?.nome ?? `<@${u}>`;

async function painel(u: string, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const l = localDe(u);
  return cartao("staff", [
    tituloComIcone(await retratoDe(a, u, "🧭"), "🧭", `Onde está ${nome(u)}`, `Painel da equipe ・ <@${u}>`, "brilho"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(`${ondeEsta(u)}${l.viagem ? `\n-# Saiu de ${nomeDaCidade(l.cidade)}` : ""}`),
    menu(`admvia:levar:${u}`, "📍 Levar para outra cidade (chega na hora)", CIDADES.map((c) => ({ valor: c.chave, rotulo: c.nome, padrao: !l.viagem && c.chave === l.cidade }))),
    l.viagem ? linha(botao({ id: `admvia:cancelar:${u}`, rotulo: "Cancelar a viagem (fica na origem)", emoji: "⛔" })) : null,
  ], { anexos: a.lista, efemera: true });
}

/** Trata `admvia:*` e `admviaform:*`. Só a equipe. Devolve true se era nosso. */
export async function tratarAdminViagem(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("admvia:") && !id.startsWith("admviaform:")) return false;
  if (!i.isRepliable() || !i.inCachedGuild()) return true;
  if (!ehEquipe(i.member)) {
    await i.reply(cartao("aviso", [aviso("bloqueio", "Só a equipe muda alguém de cidade.")], { efemera: true }));
    return true;
  }
  const [prefixo, acao = "", u = "", cidade = ""] = id.split(":");
  if (prefixo === "admviaform" && i.isModalSubmit()) return void (await formulario(i, acao, u, cidade as ChaveCidade)), true;
  if (acao === "levar" && i.isStringSelectMenu()) {
    const destino = i.values[0] as ChaveCidade;
    await i.showModal(formularioDeAdmin(`admviaform:levar:${u}:${destino}`, `Levar ${nome(u)} para ${nomeDaCidade(destino)}`.slice(0, 45)));
  } else if (acao === "cancelar" && i.isButton()) {
    await i.showModal(formularioDeAdmin(`admviaform:cancelar:${u}`, `Cancelar a viagem de ${nome(u)}`.slice(0, 45)));
  }
  return true;
}

async function formulario(i: ModalSubmitInteraction<"cached">, acao: string, u: string, cidade: ChaveCidade) {
  const tela = async (p: Payload) => (i.isFromMessage() ? i.update(edicao(p)) : i.reply(p));
  const antes = ondeEsta(u).replace(/<t:\d+:R>/, "").replace(/\*\*/g, "");
  const l = localDe(u);
  const destino = acao === "levar" ? cidade : l.cidade;
  if (acao === "cancelar" && !l.viagem) return void (await tela(await painel(u, { tipo: "info", frase: "Essa pessoa não está viajando." })));
  definirCidade(u, destino);
  await sincronizarLocalizacao(i.guild, [u]).catch(() => 0);
  await sincronizarMoradiasDe(i.guild, [u]).catch(() => {});
  await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Viagem", acao: acao === "levar" ? "Levar para outra cidade" : "Cancelar viagem", antes, depois: `em ${nomeDaCidade(destino)}`, motivo: motivoDe(i) });
  await tela(await painel(u, { tipo: "sucesso", frase: `${nome(u)} agora está em ${nomeDaCidade(destino)}.` }));
}

export const GRUPO_VIAGEM: Grupo = {
  nome: "viagem",
  descricao: "Viagem: onde cada personagem está, levar para outra cidade, cancelar viagem",
  subcomandos: [
    {
      nome: "pessoa",
      descricao: "Onde a pessoa está; levar para outra cidade ou cancelar a viagem",
      opcoes: (s) => s.addUserOption((o) => o.setName("usuario").setDescription("Quem").setRequired(true)),
      async executar(i) {
        await i.reply(await painel(i.options.getUser("usuario", true).id));
      },
    },
  ],
};
