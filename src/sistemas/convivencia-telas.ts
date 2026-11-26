// Tela 👥 CONVIVÊNCIA da moradia (pedido do dono, 26/11/2026): quem entra, o cargo e o que cada um pode; convidar,
// adicionar e tirar pessoas; os pedidos dos convidados para usar um cômodo; e, para o dono, os responsáveis e as
// permissões de cada cargo. Regras em convivencia.ts.
//
// IDs: conviv:ver:<dono>:<tipo> | conviv:conv|mor:<dono>:<tipo> (escolher pessoa) | conviv:tirar:<dono>:<tipo> (menu)
//      conviv:resp:<dono>:<tipo> (menu: promove ou rebaixa) | conviv:perm:<dono>:<tipo>:<cargo> (menu múltiplo)
//      conviv:ped:<dono>:<tipo>:<de>:<cômodo>:<s|n> | conviv:rev:<dono>:<tipo> (menu, valor = <de>:<cômodo>)

import { ActionRowBuilder, AttachmentBuilder, ButtonStyle, MessageFlags, UserSelectMenuBuilder, type Interaction, type MessageComponentInteraction } from "discord.js";
import { COMODOS, ehComodo } from "../data/comodos.ts";
import { ehTipo, type TipoDeMoradia } from "../data/moradias.ts";
import { desenharLista } from "../ui/apps-imagem.ts";
import { aviso, botao, cartao, edicao, imagem, linha, menu, texto, type Payload, type TipoAviso } from "../ui/container.ts";
import { horaDeBrasilia, navegacao } from "./celular/nav.ts";
import {
  CARGOS, LISTA_DE_PERMISSOES, PERMISSOES, cargoNaCasa, definirPermissoes, definirResponsavel, pedidosDe, permissoesDe, pode, podeTirar,
  responderPedido, revogar, type CargoAjustavel,
} from "./convivencia.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { FICHAS, caminhoDaImagem } from "./ficha/dados.ts";
import { adicionarMorador, convidar, entraEm, maxMoradores, moradiaDe, nomeDaMoradia, tirarPessoa, type Moradia } from "./moradia.ts";
import { prepararCanal } from "./moradia-telas.ts";

type Recado = { tipo: TipoAviso; frase: string };
const nome = (u: string) => FICHAS.pegar(u)?.nome ?? "alguém";
const CURTO: Record<string, string> = {
  comodos: "cômodos", bau_guardar: "guarda", bau_pegar: "pega", convidar: "convida", moradores: "moradores", privacidade: "visitas", obras: "obras",
};
const hora = (ms: number) => new Date(ms).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
/** Até 3 pedidos por vez na tela (os botões ocupam espaço). */
const PEDIDOS_NA_TELA = 3;

function subDe(x: string, m: Moradia, agora: number): string {
  const cargo = cargoNaCasa(x, m);
  if (cargo === "dono") return "Dono(a): tudo";
  if (cargo === "responsavel" || cargo === "morador") {
    const p = permissoesDe(m, cargo);
    if (p.length === LISTA_DE_PERMISSOES.length) return `${CARGOS[cargo].nome}: tudo, menos vender`;
    return `${CARGOS[cargo].nome}: ${p.length ? p.map((k) => CURTO[k]).join(", ") : "só entra"}`;
  }
  const lib = Object.entries(m.liberados?.[x] ?? {}).filter(([, ate]) => (ate ?? 0) > agora).map(([t]) => COMODOS[t as keyof typeof COMODOS].nome.toLowerCase());
  return lib.length ? `Convidado(a): liberado ${lib.join(", ")}` : "Convidado(a): entra e usa o spa";
}

export async function telaConvivencia(u: string, cor: number, dono: string, tipo: TipoDeMoradia, recado?: Recado): Promise<Payload> {
  const m = moradiaDe(dono, tipo);
  if (!m || !entraEm(u, m)) return cartao("aviso", [aviso("bloqueio", "Essa moradia não é sua.")], { efemera: true, modulo: "celular" });
  const agora = Date.now();
  const id = `${dono}:${tipo}`;
  const ehDono = u === dono;
  const pedidos = pedidosDe(m);
  const responde = pode(u, m, "convidar");
  const linhaDe = (x: string, destaque = false) => ({
    foto: caminhoDaImagem(FICHAS.pegar(x)?.aparencia), emoji: CARGOS[cargoNaCasa(x, m) ?? "convidado"].emoji, titulo: nome(x), sub: subDe(x, m, agora), destaque,
  });
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "Convivência", emoji: "👥" }, nomeDaMoradia(m).replace(/^\S+ /, ""), {
    resumo: [
      { rotulo: "Moradores", valor: `${m.moradores.length}/${maxMoradores(m)}` },
      { rotulo: "Convidados", valor: String(m.convidados.length) },
      { rotulo: "Pedidos", valor: String(pedidos.length) },
    ],
    rotulo: "Quem entra e o que pode",
    linhas: [linhaDe(dono, true), ...m.moradores.map((x) => linhaDe(x, x === u)), ...m.convidados.map((x) => linhaDe(x, x === u))],
  });
  const tiraveis = [...m.moradores, ...m.convidados].filter((x) => x !== u && podeTirar(u, m, x));
  const liberacoes = Object.entries(m.liberados ?? {}).flatMap(([de, mapa]) =>
    Object.entries(mapa ?? {}).filter(([, ate]) => (ate ?? 0) > agora).map(([t, ate]) => ({ de, t: t as keyof typeof COMODOS, ate: ate! })));
  const mostrados = responde ? pedidos.slice(0, PEDIDOS_NA_TELA) : [];
  const seletor = (acao: string, espera: string) =>
    new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(new UserSelectMenuBuilder().setCustomId(`conviv:${acao}:${id}`).setPlaceholder(espera).setMinValues(1).setMaxValues(1));
  const menuDePermissoes = (cargo: CargoAjustavel) => menu(`conviv:perm:${id}:${cargo}`, `${CARGOS[cargo].emoji} O que ${cargo === "responsavel" ? "o responsável" : "o morador"} pode (marque)`,
    LISTA_DE_PERMISSOES.map((p) => ({ valor: p, rotulo: PERMISSOES[p].nome, emoji: PERMISSOES[p].emoji, descricao: PERMISSOES[p].descricao, padrao: permissoesDe(m, cargo).includes(p) })),
    { min: 0, max: LISTA_DE_PERMISSOES.length });
  return cartao(cor, [
    imagem("attachment://app.png", `Convivência de ${nomeDaMoradia(m)}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    mostrados.length ? texto(`🙋 **Pedidos de convidados** (liberam por 24 h)\n${mostrados.map((p) => `・ **${nome(p.de)}** quer usar ${COMODOS[p.comodo].emoji} ${COMODOS[p.comodo].nome}`).join("\n")}${pedidos.length > mostrados.length ? `\n-# e mais ${pedidos.length - mostrados.length}: responda estes primeiro.` : ""}`) : null,
    ...mostrados.map((p) => linha(
      botao({ id: `conviv:ped:${id}:${p.de}:${p.comodo}:s`, rotulo: `Liberar ${COMODOS[p.comodo].nome} (${nome(p.de).split(" ")[0]})`.slice(0, 80), emoji: "✅", estilo: ButtonStyle.Success }),
      botao({ id: `conviv:ped:${id}:${p.de}:${p.comodo}:n`, rotulo: "Recusar", emoji: "✖️" }),
    )),
    responde ? seletor("conv", "💌 Convidar alguém") : null,
    pode(u, m, "moradores") ? seletor("mor", "🫂 Adicionar morador") : null,
    tiraveis.length ? menu(`conviv:tirar:${id}`, "🚪 Tirar alguém da casa", tiraveis.map((x) => ({ valor: x, rotulo: nome(x), emoji: CARGOS[cargoNaCasa(x, m) ?? "convidado"].emoji, descricao: CARGOS[cargoNaCasa(x, m) ?? "convidado"].nome }))) : null,
    responde && liberacoes.length ? menu(`conviv:rev:${id}`, "⛔ Cortar o acesso de um convidado", liberacoes.slice(0, 25).map((l) => ({
      valor: `${l.de}:${l.t}`, rotulo: `${nome(l.de)} ・ ${COMODOS[l.t].nome}`, emoji: COMODOS[l.t].emoji, descricao: `Liberado até ${hora(l.ate)}`,
    }))) : null,
    ehDono && m.moradores.length ? menu(`conviv:resp:${id}`, "🔑 Promover a responsável (ou voltar a morador)", m.moradores.map((x) => {
      const r = (m.responsaveis ?? []).includes(x);
      return { valor: x, rotulo: nome(x), emoji: r ? "🫂" : "🔑", descricao: r ? "É responsável: voltar a morador" : "Morador: tornar responsável" };
    })) : null,
    ehDono ? menuDePermissoes("responsavel") : null,
    ehDono ? menuDePermissoes("morador") : null,
    texto(ehDono
      ? "-# 👑 Só você vende a casa, nomeia responsáveis e muda as permissões. Convidados pedem para usar quarto, banheiro, cozinha, horta e academia; o spa já é deles."
      : "-# O dono escolhe o que cada cargo pode. Convidados pedem para usar alguns cômodos pela página do cômodo."),
    navegacao({ id: `casa:p:${id}`, rotulo: "Painel" }),
  ], { anexos: [new AttachmentBuilder(img, { name: "app.png" })], efemera: true, modulo: "celular" });
}

const efemera = (i: MessageComponentInteraction) => i.message.flags.has(MessageFlags.Ephemeral);

/** Trata conviv:*. Devolve true se era nosso. */
export async function tratarConvivencia(i: Interaction): Promise<boolean> {
  const cid = "customId" in i ? i.customId : "";
  const [prefixo, acao = "", dono = "", tipo = "", ...resto] = cid.split(":");
  if (prefixo !== "conviv") return false;
  if (!(i.isButton() || i.isAnySelectMenu())) return true;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) return void (await i.reply(cartao("aviso", [aviso("info", "Você ainda não tem ficha aprovada.")], { efemera: true }))), true;
  if (!ehTipo(tipo)) return true;
  if (efemera(i)) await i.deferUpdate();
  else await i.deferReply({ flags: MessageFlags.Ephemeral });
  const guild = i.guild;
  const cor = await corDoUsuario(guild, u);
  const tela = async (r?: { ok: true; frase: string } | { ok: false; erro: string }) =>
    void (await i.editReply(edicao(await telaConvivencia(u, cor, dono, tipo, r ? (r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro }) : undefined))));
  const refazerCanal = () => prepararCanal(guild, dono, tipo).catch((e) => console.error("Moradia:", e));
  const valor = i.isAnySelectMenu() ? i.values[0] ?? "" : "";

  switch (acao) {
    case "ver": return void (await tela()), true;
    case "conv": case "mor": {
      const r = acao === "conv" ? convidar(u, dono, tipo, valor) : adicionarMorador(u, dono, tipo, valor);
      if (r.ok) await refazerCanal();
      return void (await tela(r)), true;
    }
    case "tirar": {
      const r = tirarPessoa(u, dono, tipo, valor);
      if (r.ok) await refazerCanal();
      return void (await tela(r)), true;
    }
    case "resp": {
      const m = moradiaDe(dono, tipo);
      const r = definirResponsavel(u, dono, tipo, valor, !(m?.responsaveis ?? []).includes(valor));
      return void (await tela(r.ok ? { ok: true, frase: `${nome(valor)}: ${r.frase}` } : r)), true;
    }
    case "perm": {
      const cargo = resto[0];
      if ((cargo !== "responsavel" && cargo !== "morador") || !i.isStringSelectMenu()) return true;
      return void (await tela(definirPermissoes(u, dono, tipo, cargo, i.values))), true;
    }
    case "ped": {
      const [de = "", t = "", sim = ""] = resto;
      if (!ehComodo(t)) return true;
      return void (await tela(responderPedido(u, dono, tipo, de, t, sim === "s"))), true;
    }
    case "rev": {
      const [de = "", t = ""] = valor.split(":");
      if (!ehComodo(t)) return true;
      return void (await tela(revogar(u, dono, tipo, de, t))), true;
    }
  }
  return true;
}
