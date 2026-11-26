// Telas da MORADIA: o app 🏠 MidaraHome (/celular), o painel de cada moradia (do app ou do cartão fixado no
// canal dela), o baú, o hotel (cartão fixado dos 🛏️ Quartos do Lumière) e o descanso do dormitório.
// Regras em moradia.ts; canais em moradia-canais.ts.
//
// IDs: casa:app | casa:loja:<tipo>:<cidade> | casa:sel:<campo>:<tipo>:<cidade> (menu)
//      casa:co:<tipo>:<cidade> (comprar) | casa:p:<dono>:<tipo>[:c] (painel; :c = do canal)
//      casa:priv|abrir|sair|sairok:<tipo> | casa:conv|mor:<tipo> (menu de pessoas) ・ cômodos e obras: comodo:* (casa-telas.ts)
//      casa:tirar:<dono>:<tipo> (menu) | casa:desc:<dono>:<tipo> | casa:bau:<dono>:<tipo> | casa:bg|br:<dono>:<tipo> (menus)
//      formulários casaform:bg|br:<dono>:<tipo>:<item>
//      hotel:menu | hotel:sel:<campo>:<tipo>:<noites> (menu) | hotel:pagar:<tipo>:<noites>:<carteira|banco> | hotel:desc
//      dorm:desc

import {
  ActionRowBuilder, ButtonStyle, ChannelType, MessageFlags, UserSelectMenuBuilder, type Guild, type Interaction, type MessageComponentInteraction,
  type ModalSubmitInteraction,
} from "discord.js";
import { colecao } from "../data/banco.ts";
import {
  CIDADE_DOS_APARTAMENTOS, CIDADES_DE_MORADIA, CONTAS, MAX_NOITES, MORADIAS, PARTE_DA_VENDA, QUARTOS, TIPOS, ehQuarto, ehTipo, type TipoDeMoradia,
  type TipoDeQuarto,
} from "../data/moradias.ts";
import { ARMAZEM, COMODOS, PLANTAS, QUARTO } from "../data/comodos.ts";
import { comodosDe, espacosLivres, iptuDe, nomeDoComodo, textoDoBau, valorDe } from "./casa-efeitos.ts";
import { dormir, pratosEsquecidos } from "./casa.ts";
import { CARGOS, cargoNaCasa, pedidosDe, pode, podeUsarComodo } from "./convivencia.ts";
import { concluirEAvisar, postsDosComodos, usarAvisos } from "./casa-telas.ts";
import { AttachmentBuilder } from "discord.js";
import { aviso, botao, botaoLink, cartao, divisoria, edicao, imagem, linha, menu, rodape, secao, texto, tituloComIcone, type Payload, type TipoAviso } from "../ui/container.ts";
import { desenharImovel, desenharLista } from "../ui/apps-imagem.ts";
import { barraDoApp, horaDeBrasilia, navegacao } from "./celular/nav.ts";
import { anexos } from "../ui/icone.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { saldoDaConta, saldoDe } from "./economia.ts";
import { FICHAS, caminhoDaImagem } from "./ficha/dados.ts";
import { ienes, mochilaDe, formularioDeQuantidade, quantidadeDoFormulario } from "./mochila.ts";
import {
  DIAS_DE_ATRASO, comprar, alugarQuarto, cidadeDe, ehEstudante, entraEm, guardar, hospedado,
  hospedagemDe, maxMoradores, moradiaDe, moradiasDe, moraEm, mudarPrivacidade, naCidade, nomeDaMoradia, ondeEMorador, pagarContas, retirar, sair,
  HOSPEDAGENS, MORADIAS_, cobrarMoradias, hospedagensVencidas, semanalDe, tirarPessoa, type Moradia,
} from "./moradia.ts";
import { abrirQuarto, apagarCanal, fecharQuarto, garantirCanal } from "./moradia-canais.ts";
import { descansarAgora, fraseDoDescanso } from "./necessidades.ts";

type Recado = { tipo: TipoAviso; frase: string };
const nome = (u: string) => FICHAS.pegar(u)?.nome ?? "alguém";
const linkDoCanal = (guild: Guild | null, id: string | null) => (guild && id ? `https://discord.com/channels/${guild.id}/${id}` : null);

// ---------------- Avisos do app (cobrança, despejo): notificação só no celular ----------------

export const AVISOS_DA_CASA = colecao<{ lista: { frase: string; em: number }[] }>("moradias-avisos");
export const avisarNaCasa = (u: string, frase: string, agora = Date.now()) =>
  AVISOS_DA_CASA.gravar(u, { lista: [...(AVISOS_DA_CASA.pegar(u)?.lista ?? []), { frase, em: agora }].slice(-10) });
export const avisosDaCasa = (u: string) => AVISOS_DA_CASA.pegar(u)?.lista.length ?? 0;
// As obras prontas avisam pelo MidaraHome também quando concluem num clique (casa-telas.ts).
usarAvisos((dono, frase) => avisarNaCasa(dono, frase));

/** De 10 em 10 minutos: cobra as semanas, apaga o canal de quem perdeu a moradia e tranca os quartos vencidos. */
export async function rotinaDasMoradias(guild: Guild, agora = Date.now()): Promise<void> {
  // Obras prontas (cômodos): aviso no celular e, na mansão, o post do cômodo.
  await concluirEAvisar(guild, (dono, frase) => avisarNaCasa(dono, frase, agora), agora);
  // Panela esquecida (o minigame da cozinha largado no meio): conta como Mal e avisa no MidaraHome.
  for (const { usuario, prato } of pratosEsquecidos(agora)) avisarNaCasa(usuario, `🍳 Você largou a panela no fogo. ${prato.frase}`, agora);
  const { perdidas, avisos } = cobrarMoradias(agora);
  for (const m of perdidas) await apagarCanal(guild, m);
  for (const a of avisos) avisarNaCasa(a.dono, a.frase, agora);
  for (const [u, h] of hospedagensVencidas(agora)) {
    await fecharQuarto(guild, h.topico!);
    HOSPEDAGENS.gravar(u, { ...h, fechado: true });
    avisarNaCasa(u, "🛎️ Sua estadia no Hotel Lumière acabou: o quarto foi trancado. Pague de novo na recepção para voltar a ele.", agora);
  }
}

// ---------------- App 🏠 MidaraHome ----------------

export async function telaHome(u: string, cor: number, guild: Guild | null, recado?: Recado): Promise<Payload> {
  const minhas = moradiasDe(u).map(([, m]) => m);
  const avisos = AVISOS_DA_CASA.pegar(u)?.lista ?? [];
  AVISOS_DA_CASA.apagar(u);
  const morador = ondeEMorador(u).map(([, m]) => m);
  const h = hospedagemDe(u);
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MidaraHome", emoji: "🏠" }, "Apartamentos, casas, mansões e o hotel", {
    resumo: [{ rotulo: "Na sua conta", valor: ienes(saldoDaConta(u)) }, { rotulo: "Suas moradias", valor: `${minhas.length}/${TIPOS.length}` }],
    rotulo: "Onde você mora",
    linhas: [
      ...minhas.map((m) => {
        const semana = semanalDe(m);
        return {
          emoji: MORADIAS[m.tipo].emoji, titulo: MORADIAS[m.tipo].nome,
          sub: `${cidadeDe(m)} ・ ${comodosDe(m).length} cômodos ・ baú ${textoDoBau(m)} ・ ${m.privada ? "privada" : "aberta"}`,
          direita: m.devendo ? "sem luz" : m.obra ? "em obra" : `${ienes(semana)}/sem.`, corDireita: m.devendo ? "#C2415B" : undefined, destaque: !!m.devendo,
        };
      }),
      ...morador.map((m) => ({ emoji: CARGOS[cargoNaCasa(u, m) ?? "morador"].emoji, titulo: nomeDaMoradia(m).replace(/^\S+ /, ""), sub: `Você mora aqui ・ ${cidadeDe(m)}${m.devendo ? " ・ sem luz" : ""}`, direita: CARGOS[cargoNaCasa(u, m) ?? "morador"].nome.toLowerCase() })),
      ...(h ? [{ emoji: "🛎️", titulo: `Hotel Lumière ・ ${QUARTOS[h.tipo].nome}`, sub: h.ate > Date.now() ? `Hospedado(a) até ${new Date(h.ate).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : "Vencido: pague de novo na recepção", apagada: h.ate <= Date.now() }] : []),
    ],
    vazio: { emoji: "🏠", frase: "Nenhuma moradia ainda. Uma de cada tipo: apartamento, casa e mansão." },
  });
  const links = [...minhas, ...morador].flatMap((m) => {
    const l = linkDoCanal(guild, m.canal);
    return l ? [`[${MORADIAS[m.tipo].emoji} ${MORADIAS[m.tipo].nome}](${l})`] : [];
  });
  return cartao(cor, [
    imagem("attachment://app.png", "MidaraHome"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    avisos.length ? texto(avisos.map((x) => `🔔 ${x.frase}`).join("\n")) : null,
    links.length ? texto(`-# 🚪 Entrar: ${links.join(" ・ ")}`) : null,
    [...minhas, ...morador].length
      ? menu("casa:abrirpainel", "🏠 Abrir o painel de uma moradia", [...minhas, ...morador].map((m) => ({ valor: `${m.dono}:${m.tipo}`, rotulo: nomeDaMoradia(m).replace(/^\S+ /, ""), emoji: MORADIAS[m.tipo].emoji, descricao: cidadeDe(m) })))
      : null,
    navegacao(null, botao({ id: `casa:loja:apartamento:${CIDADE_DOS_APARTAMENTOS}`, rotulo: "Comprar uma moradia", emoji: "🔑", estilo: ButtonStyle.Primary })),
  ], { anexos: [new AttachmentBuilder(img, { name: "app.png" })], efemera: true, modulo: "celular" });
}

/** A vitrine: escolhe tipo e cidade; mostra o preço e paga. Vem com a planta inicial; o resto é obra. */
export async function telaLoja(u: string, cor: number, tipo: TipoDeMoradia, cidade: string, recado?: Recado): Promise<Payload> {
  const d = MORADIAS[tipo];
  const p = PLANTAS[tipo];
  const compra = d.compra;
  const iptu = d.iptu;
  const contas = CONTAS.porPeso[tipo] * p.iniciais.length;
  const ja = moradiaDe(u, tipo);
  const est = `${tipo}:${cidade}`;
  const saldo = saldoDaConta(u);
  const img = await desenharImovel(cor, horaDeBrasilia(), {
    nome: d.nome, emoji: d.emoji,
    resumo: `${d.resumo} Vem com quarto, banheiro, cozinha, sala e armazém, mais ${p.livres} espaço(s) para construir; os cômodos sobem até o nível ${p.nivelMaximo} por obra.`,
    preco: ienes(compra), iptu: iptu ? `IPTU e contas de ${ienes(iptu + contas)}/semana` : `contas de ${ienes(contas)}/semana`, venda: `${PARTE_DA_VENDA * 100}%`,
    cidade: tipo === "apartamento" ? "Tokyo" : CIDADES_DE_MORADIA.find((c) => c.chave === cidade)?.nome ?? cidade,
    bau: p.baseDoBau + ARMAZEM[0], moradores: p.baseDeMoradores + QUARTO.moradores[0], saldo: ienes(saldo), podePagar: saldo >= compra,
    aviso: ja ? `Você já tem um(a) ${d.nome.toLowerCase()}: é uma de cada tipo.` : undefined,
  });
  return cartao(cor, [
    imagem("attachment://app.png", `${d.nome} por ${ienes(compra)}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto(`-# 💡 Contas da casa (luz, água e gás) toda semana, da conta: sobem com os cômodos, o nível deles e os moradores. Sem saldo, a casa fica sem luz até pagar.${iptu ? ` A mansão paga também o IPTU: ${DIAS_DE_ATRASO} dias de atraso e ela é perdida (o baú volta para a mochila).` : ""}`),
    menu(`casa:sel:tipo:${est}`, "🏠 Tipo", TIPOS.map((t) => ({ valor: t, rotulo: MORADIAS[t].nome, emoji: MORADIAS[t].emoji, padrao: t === tipo, descricao: `${MORADIAS[t].formato === "topico" ? "Tópico" : MORADIAS[t].formato === "canal" ? "Canal" : "Fórum"} ・ ${ienes(MORADIAS[t].compra)} ・ ${PLANTAS[t].livres} espaço(s) livre(s), nível até ${PLANTAS[t].nivelMaximo}` }))),
    tipo === "apartamento" ? null : menu(`casa:sel:cidade:${est}`, "📍 Cidade", CIDADES_DE_MORADIA.map((c) => ({ valor: c.chave, rotulo: c.nome, padrao: c.chave === cidade }))),
    navegacao({ id: "casa:app", rotulo: "MidaraHome" }, botao({ id: `casa:co:${est}`, rotulo: `Comprar (${ienes(compra)})`, emoji: "🏷️", estilo: ButtonStyle.Success, desativado: !!ja })),
  ], { anexos: [new AttachmentBuilder(img, { name: "app.png" })], efemera: true, modulo: "celular" });
}

// ---------------- Painel da moradia ----------------

export async function telaPainel(u: string, cor: number, guild: Guild | null, dono: string, tipo: TipoDeMoradia, recado?: Recado, noCelular = true): Promise<Payload> {
  const m = moradiaDe(dono, tipo);
  if (!m || !entraEm(u, m)) return cartao("aviso", [aviso("bloqueio", "Essa moradia não é sua.")], { efemera: true, modulo: "celular" });
  const a = anexos();
  const ehDono = u === dono;
  const mora = moraEm(u, m);
  const link = linkDoCanal(guild, m.canal);
  const id = `${dono}:${tipo}`;
  const semana = semanalDe(m);
  const devendo = m.devendo ?? 0;
  const iptu = iptuDe(m);
  const obra = m.obra ? `🔨 Obra: ${COMODOS[m.obra.tipo].emoji} ${nomeDoComodo({ id: m.obra.comodo, tipo: m.obra.tipo })} no nível ${m.obra.nivel}, pronta <t:${Math.floor(m.obra.ate / 1000)}:R>` : null;
  const vence = new Date(m.vence).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
  const cargo = (x: string) => CARGOS[cargoNaCasa(x, m) ?? "convidado"];
  const linhaDe = (x: string, destaque = false) => ({ foto: caminhoDaImagem(FICHAS.pegar(x)?.aparencia), emoji: cargo(x).emoji, titulo: nome(x), sub: cargo(x).nome, destaque });
  // No celular, o painel é uma tela do MidaraHome em imagem; do canal da moradia, continua em texto.
  const img = noCelular ? await desenharLista(cor, horaDeBrasilia(), { nome: nomeDaMoradia(m).replace(/^\S+ /, ""), emoji: MORADIAS[tipo].emoji },
    `${cidadeDe(m)} ・ ${comodosDe(m).length} cômodos ・ ${m.privada ? "privada" : "aberta a visitas"}`, {
      resumo: [
        { rotulo: "Baú", valor: textoDoBau(m) }, { rotulo: "Moradores", valor: `${m.moradores.length}/${maxMoradores(m)}` },
        devendo ? { rotulo: "Sem luz", valor: ienes(devendo), cor: "#C2415B" } : { rotulo: "Contas/semana", valor: ienes(semana) },
      ],
      frase: devendo ? `Contas atrasadas: a casa está sem luz e água até alguém pagar.${iptu ? ` Em ${DIAS_DE_ATRASO} dias, a mansão é perdida.` : ""}`
        : naCidade(u, m) ? `Próximas contas em ${vence}${iptu ? ` (IPTU ${ienes(iptu)} + luz, água e gás ${ienes(semana - iptu)})` : " (luz, água e gás)"}.`
        : `Fica em ${cidadeDe(m)}: viaje até lá para entrar e usar os cômodos.`,
      rotulo: "Quem entra",
      linhas: [linhaDe(dono, true), ...m.moradores.map((x) => linhaDe(x)), ...m.convidados.map((x) => linhaDe(x))],
    }) : null;
  const pessoas = [...m.moradores, ...m.convidados].map((x) => `${cargo(x).emoji} **${nome(x)}** (${cargo(x).nome.toLowerCase()})`);
  const pedidos = pedidosDe(m).length && pode(u, m, "convidar") ? pedidosDe(m).length : 0;
  return cartao(cor, [
    ...(img ? [imagem("attachment://app.png", nomeDaMoradia(m))] : [
      tituloComIcone(await a.icone(MORADIAS[tipo].emoji), MORADIAS[tipo].emoji, nomeDaMoradia(m).replace(/^\S+ /, ""), `${cidadeDe(m)} ・ ${comodosDe(m).length} cômodos`, "brilho",
        `-# ${m.privada ? "🔒 Privada: só quem mora e quem foi convidado" : "🚪 Aberta a visitas (quem tem ficha)"}`),
    ]),
    recado ? aviso(recado.tipo, recado.frase) : null,
    img && obra ? texto(`-# ${obra}`) : null,
    ...(img ? [] : [divisoria(), texto([
      `📦 Baú: **${textoDoBau(m)}** ・ 🫂 Moradores: **${m.moradores.length}/${maxMoradores(m)}**`,
      obra,
      devendo ? `💡 **Sem luz e água**: contas atrasadas (${ienes(devendo)})` : `💡 Contas: **${ienes(semana)}/semana**${iptu ? ` (com o IPTU de ${ienes(iptu)})` : ""}, próximas <t:${Math.floor(m.vence / 1000)}:R>`,
      pessoas.length ? pessoas.join("\n") : "-# Ninguém mais entra aqui ainda.",
      naCidade(u, m) ? null : `📍 Fica em **${cidadeDe(m)}**: viaje até lá para entrar e usar os cômodos.`,
    ].filter(Boolean).join("\n"))]),
    pedidos ? texto(`-# 🙋 ${pedidos} pedido(s) de convidado esperando resposta em 👥 Convivência.`) : null,
    devendo && mora ? linha(botao({ id: `casa:contas:${id}`, rotulo: `Pagar as contas (${ienes(devendo)})`, emoji: "💡", estilo: ButtonStyle.Success })) : null,
    linha(
      botao({ id: `comodo:planta:${id}`, rotulo: pode(u, m, "obras") ? `Cômodos e obras${espacosLivres(m) ? ` (${espacosLivres(m)} livre${espacosLivres(m) > 1 ? "s" : ""})` : ""}` : "Cômodos", emoji: "🏗️", estilo: ButtonStyle.Primary }),
      botao({ id: `casa:desc:${id}`, rotulo: "Dormir", emoji: "😴", desativado: !podeUsarComodo(u, m, "quarto") }),
      botao({ id: `comodo:usar:${id}:banheiro`, rotulo: "Banho", emoji: "🚿", desativado: !podeUsarComodo(u, m, "banheiro") }),
      botao({ id: `casa:bau:${id}`, rotulo: "Baú", emoji: "📦", desativado: !(pode(u, m, "bau_guardar") || pode(u, m, "bau_pegar")) }),
    ),
    linha(
      botao({ id: `conviv:ver:${id}`, rotulo: `Convivência${pedidos ? ` (${pedidos})` : ""}`, emoji: "👥" }),
      ...(link ? [botaoLink("Entrar", link, "🚪")] : [botao({ id: `casa:abrir:${id}`, rotulo: "Criar o canal", emoji: "🚪", desativado: !ehDono })]),
      ...(pode(u, m, "privacidade") ? [botao({ id: `casa:priv:${id}`, rotulo: m.privada ? "Abrir a visitas" : "Deixar privada", emoji: m.privada ? "🚪" : "🔒" })] : []),
      ...(ehDono ? [botao({ id: `casa:sair:${tipo}`, rotulo: "Vender", emoji: "🏷️", estilo: ButtonStyle.Danger })] : [botao({ id: `casa:sairdela:${id}`, rotulo: "Sair desta moradia", emoji: "🚪", estilo: ButtonStyle.Danger })]),
    ),
    tipo === "apartamento" && pode(u, m, "privacidade") ? texto("-# Mudar a privacidade do apartamento abre um tópico novo: o antigo fica trancado, só para ler.") : null,
    noCelular ? navegacao({ id: "casa:app", rotulo: "MidaraHome" }) : null,
  ], { anexos: [...a.lista, ...(img ? [new AttachmentBuilder(img, { name: "app.png" })] : [])], efemera: true, modulo: "celular" });
}

async function telaSair(u: string, cor: number, tipo: TipoDeMoradia): Promise<Payload> {
  const m = moradiaDe(u, tipo);
  if (!m) return cartao("aviso", [aviso("erro", "Você não tem essa moradia.")], { efemera: true });
  const volta = Math.floor(valorDe(m) * PARTE_DA_VENDA);
  return cartao(cor, [
    texto(`## 🏷️ Vender ${nomeDaMoradia(m).replace(/^\S+ /, "")}?`),
    aviso("aviso", `Você recebe ${ienes(volta)} (${PARTE_DA_VENDA * 100}% do que ela vale: compra + obras). O canal é APAGADO e o baú volta para a sua mochila.${m.obra ? " A obra em andamento se perde." : ""}`),
    linha(botao({ id: `casa:sairok:${tipo}`, rotulo: "Confirmar", emoji: "✅", estilo: ButtonStyle.Danger })),
    navegacao({ id: `casa:p:${u}:${tipo}`, rotulo: "Cancelar" }),
  ], { efemera: true, modulo: "celular" });
}

async function telaBau(u: string, cor: number, dono: string, tipo: TipoDeMoradia, recado?: Recado): Promise<Payload> {
  const m = moradiaDe(dono, tipo);
  if (!m || !(pode(u, m, "bau_guardar") || pode(u, m, "bau_pegar"))) return cartao("aviso", [aviso("bloqueio", "Você não usa o baú desta casa.")], { efemera: true });
  const id = `${dono}:${tipo}`;
  const mochila = mochilaDe(u).itens;
  // O baú em imagem (lista do celular): o que tem, com a quantidade.
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "Baú", emoji: "📦" }, nomeDaMoradia(m).replace(/^\S+ /, ""), {
    resumo: [{ rotulo: "Ocupado", valor: textoDoBau(m) }, { rotulo: "Na mochila", valor: `${mochila.reduce((s, x) => s + x.qtd, 0)} itens` }],
    rotulo: "Guardado ・ moradores também usam",
    linhas: m.bau.map((x) => ({ emoji: x.emoji ?? "📦", titulo: x.nome, direita: `×${x.qtd}` })),
    vazio: { emoji: "📦", frase: "O baú está vazio. Guarde coisas da mochila pelo menu." },
  });
  return cartao(cor, [
    imagem("attachment://app.png", `Baú de ${nomeDaMoradia(m)}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    mochila.length && pode(u, m, "bau_guardar") ? menu(`casa:bg:${id}`, "⬇️ Guardar da mochila", mochila.slice(0, 25).map((x) => ({ valor: x.nome, rotulo: x.nome, emoji: x.emoji ?? undefined, descricao: `Na mochila: ${x.qtd}` }))) : null,
    m.bau.length && pode(u, m, "bau_pegar") ? menu(`casa:br:${id}`, "⬆️ Pegar para a mochila", m.bau.slice(0, 25).map((x) => ({ valor: x.nome, rotulo: x.nome, emoji: x.emoji ?? undefined, descricao: `No baú: ${x.qtd}` }))) : null,
    navegacao({ id: `casa:p:${id}`, rotulo: "Voltar" }),
  ], { anexos: [new AttachmentBuilder(img, { name: "app.png" })], efemera: true, modulo: "mochila" });
}

/** O cartão fixado no canal (ou no primeiro post) da moradia. */
export function cartaoDaMoradia(m: Moradia): Payload {
  const id = `${m.dono}:${m.tipo}`;
  return cartao("personagens", [
    texto(`## ${nomeDaMoradia(m)}\n-# ${cidadeDe(m)} ・ ${comodosDe(m).length} cômodos`),
    divisoria(),
    secao("🏠", "Como funciona", [
      "**😴 Dormir** (🛏️ Quarto): enche a energia e recupera vida; quarto melhor dá horas sem Cansaço",
      "**🚿 Banho** (Banheiro): higiene; com ofurô, energia também",
      "**🏗️ Cômodos**: cozinha, sala (RP aqui dá XP), armazém e o que mais for construído, com obras para subir de nível",
      "**🏠 Painel**: baú, moradores, convidados, privacidade e mais",
    ]),
    rodape("Lar, doce lar", "fofo", id),
    linha(
      botao({ id: `casa:p:${id}:c`, rotulo: "Painel", emoji: "🏠", estilo: ButtonStyle.Primary }),
      botao({ id: `casa:desc:${id}`, rotulo: "Dormir", emoji: "😴" }),
      botao({ id: `comodo:usar:${id}:banheiro`, rotulo: "Banho", emoji: "🚿" }),
      botao({ id: `comodo:planta:${id}`, rotulo: "Cômodos", emoji: "🏗️" }),
    ),
  ], { modulo: "colecao" });
}

/** Cria o canal (se precisar) e, se for novo, posta e fixa o cartão. Devolve o link. */
export async function prepararCanal(guild: Guild | null, dono: string, tipo: TipoDeMoradia, recriar = false): Promise<string | null> {
  if (!guild) return null;
  const r = await garantirCanal(guild, dono, tipo, { recriar });
  if (!r) return null;
  const m = moradiaDe(dono, tipo)!;
  if (r.novo) {
    const c = r.canal;
    if (c.type === 15 /* fórum */ && "threads" in c) {
      await (c as import("discord.js").ForumChannel).threads.create({ name: "🏠 Entrada", message: cartaoDaMoradia(m) as never }).catch((e) => console.error("Mansão:", e));
      // Um post para cada cômodo (os usos deles ficam lá).
      await postsDosComodos(guild, moradiaDe(dono, tipo)!).catch((e) => console.error("Mansão (cômodos):", e));
    } else if ("send" in c) {
      const msg = await c.send(cartaoDaMoradia(m)).catch((e) => console.error("Moradia:", e));
      await msg?.pin().catch(() => {});
    }
  }
  return linkDoCanal(guild, r.canal.id);
}

/**
 * Versão do cartão fixado e da descrição das moradias. 2: sem o "+18" repetido (pedido do dono, 26/11/2026).
 * 3: cômodos (Dormir, Banho, Cômodos; a mansão ganha um post por cômodo).
 */
const VERSAO_DO_CARTAO = 3;
const CARTOES_EM_DIA = colecao<{ v: number }>("moradias-cartao");

/** Ao ligar: refaz uma vez, por versão, o cartão fixado (e a descrição) das moradias que já existiam. */
export async function atualizarCartoesDasMoradias(guild: Guild): Promise<void> {
  const eu = guild.client.user.id;
  for (const [id, m] of MORADIAS_.todos()) {
    if (!m.canal || (CARTOES_EM_DIA.pegar(id)?.v ?? 1) >= VERSAO_DO_CARTAO) continue;
    const c = await guild.channels.fetch(m.canal).catch(() => null);
    if (!c) continue; // sumiu: não recria aqui
    // Casa e mansão: o garantirCanal reescreve a descrição do canal (apartamento é tópico, sem descrição).
    if (!c.isThread()) await garantirCanal(guild, m.dono, m.tipo).catch((e) => console.error("Moradia (descrição):", e));
    const marca = `casa:p:${m.dono}:${m.tipo}:c`;
    let msg: import("discord.js").Message | null = null;
    if (c.type === ChannelType.GuildForum) {
      const ativos = await c.threads.fetchActive().catch(() => null);
      const antigos = await c.threads.fetchArchived().catch(() => null);
      const entrada = [...(ativos?.threads.values() ?? []), ...(antigos?.threads.values() ?? [])].find((t) => t.ownerId === eu);
      if (entrada?.archived) await entrada.setArchived(false).catch(() => {});
      msg = entrada ? await entrada.fetchStarterMessage().catch(() => null) : null;
    } else if (c.isTextBased()) {
      const fixadas = await c.messages.fetchPinned().catch(() => null);
      msg = fixadas?.find((x) => x.author.id === eu && JSON.stringify(x.components).includes(marca)) ?? null;
    }
    if (msg) await msg.edit(edicao(cartaoDaMoradia(m))).catch((e) => console.error("Moradia (cartão):", e));
    await postsDosComodos(guild, m).catch((e) => console.error("Mansão (cômodos):", e));
    CARTOES_EM_DIA.gravar(id, { v: VERSAO_DO_CARTAO });
  }
}

// ---------------- Hotel e dormitório ----------------

export async function telaHotel(u: string, tipo: TipoDeQuarto, noites: number, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const h = hospedagemDe(u);
  const valor = QUARTOS[tipo].noite * noites;
  const est = `${tipo}:${noites}`;
  return cartao("yokohama", [
    tituloComIcone(await a.icone("🛎️"), "🛎️", "Hotel Lumière", "Recepção ・ quartos por noite", "brilho",
      h && h.ate > Date.now() ? `-# Você está hospedado(a) até <t:${Math.floor(h.ate / 1000)}:f>: pagar de novo soma as noites` : h ? "-# Pagar de novo reabre o seu quarto de antes" : null),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(Object.values(QUARTOS).map((q) => `${q.emoji} **${q.nome}** ・ ${ienes(q.noite)} por noite`).join("\n")),
    menu(`hotel:sel:tipo:${est}`, "🛏️ Quarto", (Object.keys(QUARTOS) as TipoDeQuarto[]).map((x) => ({ valor: x, rotulo: QUARTOS[x].nome, emoji: QUARTOS[x].emoji, padrao: x === tipo }))),
    menu(`hotel:sel:noites:${est}`, "🌙 Noites", Array.from({ length: MAX_NOITES }, (_, n) => ({ valor: String(n + 1), rotulo: `${n + 1} noite(s)`, padrao: n + 1 === noites }))),
    texto(`**Total:** ${ienes(valor)} ・ 💴 carteira ${ienes(saldoDe(`carteira:${u}`))} ・ 🏦 conta ${ienes(saldoDaConta(u))}\n-# O quarto é um tópico privado: marque alguém lá dentro para levar junto. Acabou o prazo, ele tranca.`),
    linha(
      botao({ id: `hotel:pagar:${est}:carteira`, rotulo: "Pagar com a carteira", emoji: "💴", estilo: ButtonStyle.Success }),
      botao({ id: `hotel:pagar:${est}:banco`, rotulo: "Pagar com a conta", emoji: "🏦", estilo: ButtonStyle.Primary }),
    ),
  ], { anexos: a.lista, efemera: true, modulo: "viagem" });
}

const efemera = (i: MessageComponentInteraction) => i.message.flags.has(MessageFlags.Ephemeral);

/** Trata casa:*, casaform:*, hotel:* e dorm:*. Devolve true se era nosso. */
export async function tratarMoradia(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  const [prefixo, acao = "", ...resto] = id.split(":");
  if (!["casa", "casaform", "hotel", "dorm"].includes(prefixo!)) return false;
  if (!(i.isButton() || i.isAnySelectMenu() || i.isModalSubmit())) return true;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) return void (await i.reply(cartao("aviso", [aviso("info", "Você ainda não tem ficha aprovada.")], { efemera: true }))), true;
  const guild = i.guild;

  // Formulários de quantidade (baú) abrem sem adiar.
  if (prefixo === "casa" && i.isStringSelectMenu() && (acao === "bg" || acao === "br")) {
    const [dono = "", tipo = ""] = resto;
    const nomeItem = i.values[0] ?? "";
    const m = ehTipo(tipo) ? moradiaDe(dono, tipo) : null;
    const max = acao === "bg" ? mochilaDe(u).itens.find((x) => x.nome === nomeItem)?.qtd ?? 1 : m?.bau.find((x) => x.nome === nomeItem)?.qtd ?? 1;
    return void (await i.showModal(formularioDeQuantidade(`casaform:${acao}:${dono}:${tipo}:${nomeItem}`.slice(0, 100), acao === "bg" ? "Guardar no baú" : "Pegar do baú", { max, ajuda: nomeItem }))), true;
  }

  // Do cartão público (lugar, canal da moradia): resposta nova e só para quem clicou. Do celular: edita a tela.
  const publico = !i.isModalSubmit() && !efemera(i as MessageComponentInteraction);
  if (publico) await i.deferReply({ flags: MessageFlags.Ephemeral });
  else if (i.isModalSubmit() && !i.isFromMessage()) await i.deferReply({ flags: MessageFlags.Ephemeral });
  else await (i as MessageComponentInteraction | ModalSubmitInteraction).deferUpdate();
  const mostrar = async (p: Payload) => void (await i.editReply(edicao(p)));
  const cor = await corDoUsuario(guild, u);

  if (prefixo === "dorm") {
    if (!ehEstudante(u)) return void (await mostrar(cartao("aviso", [aviso("bloqueio", "O dormitório é só para estudantes matriculados: matricule-se pelo /celular → 💼 MidaraJobs → 🎓 Estudos.")], { efemera: true }))), true;
    const r = descansarAgora(u);
    return void (await mostrar(cartao("aviso", [aviso("sucesso", `Você descansou e tomou banho no dormitório. ${fraseDoDescanso(r)}.`)], { efemera: true }))), true;
  }

  if (prefixo === "hotel") {
    if (acao === "desc") {
      if (!hospedado(u)) return void (await mostrar(cartao("aviso", [aviso("bloqueio", "Descansar aqui pede um quarto: alugue na recepção.")], { efemera: true }))), true;
      const r = descansarAgora(u);
      return void (await mostrar(cartao("aviso", [aviso("sucesso", `Uma boa noite (e um banho quente) no Lumière. ${fraseDoDescanso(r)}.`)], { efemera: true }))), true;
    }
    let [tipo = "standard", noites = "1", forma = ""] = acao === "sel" ? resto.slice(1) : resto;
    if (acao === "sel" && i.isStringSelectMenu()) {
      if (resto[0] === "tipo") tipo = i.values[0] ?? tipo;
      else noites = i.values[0] ?? noites;
    }
    const t = ehQuarto(tipo) ? tipo : "standard";
    const n = Math.min(MAX_NOITES, Math.max(1, Number(noites) || 1));
    if (acao === "pagar" && (forma === "carteira" || forma === "banco")) {
      const r = alugarQuarto(u, t, n, forma);
      if (!r.ok) return void (await mostrar(await telaHotel(u, t, n, { tipo: "erro", frase: r.erro }))), true;
      const quarto = guild ? await abrirQuarto(guild, u).catch((e) => (console.error("Hotel:", e), null)) : null;
      return void (await mostrar(await telaHotel(u, t, n, { tipo: "sucesso", frase: `${r.frase}${quarto ? ` Seu quarto: ${quarto}` : ""}` }))), true;
    }
    return void (await mostrar(await telaHotel(u, t, n))), true;
  }

  // ---- casa / casaform ----
  if (prefixo === "casaform" && i.isModalSubmit()) {
    const [dono = "", tipo = "", ...item] = resto;
    const nomeItem = item.join(":");
    if (!ehTipo(tipo)) return true;
    const m = moradiaDe(dono, tipo);
    const max = acao === "bg" ? mochilaDe(u).itens.find((x) => x.nome === nomeItem)?.qtd ?? 0 : m?.bau.find((x) => x.nome === nomeItem)?.qtd ?? 0;
    const qtd = quantidadeDoFormulario(i, max);
    const r = qtd === null ? { ok: false as const, erro: `Digite um número de 1 a ${max}.` } : acao === "bg" ? guardar(u, dono, tipo, nomeItem, qtd) : retirar(u, dono, tipo, nomeItem, qtd);
    return void (await mostrar(await telaBau(u, cor, dono, tipo, r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro }))), true;
  }

  if (acao === "app") return void (await mostrar(await telaHome(u, cor, guild))), true;
  if (acao === "abrirpainel" && i.isStringSelectMenu()) {
    const [dono = "", tipo = ""] = (i.values[0] ?? "").split(":");
    return void (await mostrar(ehTipo(tipo) ? await telaPainel(u, cor, guild, dono, tipo) : await telaHome(u, cor, guild))), true;
  }
  if (acao === "loja" || acao === "sel") {
    let [tipo = "apartamento", cidade = "hanazono"] = acao === "sel" ? resto.slice(1) : resto;
    if (acao === "sel" && i.isStringSelectMenu()) {
      const v = i.values[0] ?? "";
      if (resto[0] === "tipo") tipo = v;
      else cidade = v;
    }
    return void (await mostrar(await telaLoja(u, cor, ehTipo(tipo) ? tipo : "apartamento", cidade))), true;
  }
  if (acao === "co") {
    const [tipo = "", cidade = ""] = resto;
    if (!ehTipo(tipo)) return true;
    const r = comprar(u, tipo, cidade);
    if (!r.ok) return void (await mostrar(await telaLoja(u, cor, tipo, cidade, { tipo: "erro", frase: r.erro }))), true;
    const link = await prepararCanal(guild, u, tipo).catch((e) => (console.error("Moradia:", e), null));
    return void (await mostrar(await telaPainel(u, cor, guild, u, tipo, { tipo: "sucesso", frase: `${r.frase}${link ? ` [Entrar](${link})` : " O canal sai em instantes."}` }))), true;
  }

  // Painel e ações de uma moradia: casa:<ação>:<dono>:<tipo> ou casa:<ação>:<tipo> (do próprio dono).
  const [x1 = "", x2 = ""] = resto;
  const [dono, tipo] = ehTipo(x1) ? [u, x1] : [x1, x2];
  if (!ehTipo(tipo)) return true;
  const noCelular = !publico;
  const painel = async (recado?: Recado) => mostrar(await telaPainel(u, cor, guild, dono, tipo, recado, noCelular));
  const res = (r: { ok: true; frase: string } | { ok: false; erro: string }): Recado => (r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro });

  switch (acao) {
    case "p": return void (await painel()), true;
    case "bau": return void (await mostrar(await telaBau(u, cor, dono, tipo))), true;
    case "desc": {
      // Dormir no melhor 🛏️ Quarto (casa.ts): o banho é no Banheiro.
      const r = dormir(u, dono, tipo);
      return void (await (publico
        ? mostrar(cartao("aviso", [aviso(r.ok ? "sucesso" : "bloqueio", r.ok ? r.frase : r.erro)], { efemera: true }))
        : painel(r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "bloqueio", frase: r.erro }))), true;
    }
    case "abrir": {
      const link = await prepararCanal(guild, dono, tipo).catch((e) => (console.error("Moradia:", e), null));
      return void (await painel(link ? { tipo: "sucesso", frase: `Pronto: [entrar](${link}).` } : { tipo: "erro", frase: "Não consegui criar o canal. Avise a equipe." })), true;
    }
    case "contas": return void (await painel(res(pagarContas(u, dono, tipo)))), true;
    case "priv": {
      const m = moradiaDe(dono, tipo);
      if (!m) return true;
      const r = mudarPrivacidade(u, dono, tipo, !m.privada);
      if (r.ok) await prepararCanal(guild, dono, tipo, tipo === "apartamento").catch((e) => console.error("Moradia:", e));
      return void (await painel(res(r))), true;
    }
    case "sairdela": {
      const r = tirarPessoa(u, dono, tipo, u);
      if (r.ok) await prepararCanal(guild, dono, tipo).catch((e) => console.error("Moradia:", e));
      return void (await mostrar(noCelular ? await telaHome(u, cor, guild, res(r)) : cartao("aviso", [aviso(r.ok ? "sucesso" : "erro", r.ok ? r.frase : r.erro)], { efemera: true }))), true;
    }
    case "sair": return void (await mostrar(await telaSair(u, cor, tipo))), true;
    case "sairok": {
      const r = sair(u, tipo);
      if (r.ok && r.moradia && guild) await apagarCanal(guild, r.moradia);
      return void (await mostrar(noCelular ? await telaHome(u, cor, guild, res(r)) : cartao("aviso", [aviso(r.ok ? "sucesso" : "erro", r.ok ? r.frase : r.erro)], { efemera: true }))), true;
    }
  }
  return true;
}
