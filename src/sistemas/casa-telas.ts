// Telas dos CÔMODOS (pedido do dono, 26/11/2026): a 🏗️ planta da moradia em imagem, a página de cada cômodo (os
// níveis, o que faz, usar, evoluir), construir num espaço livre, as receitas da cozinha e, na mansão, um post do
// fórum para cada cômodo. Regras em casa.ts; números em src/data/comodos.ts.
//
// IDs: comodo:planta:<dono>:<tipo> | comodo:ver:<dono>:<tipo> (menu, valor = cômodo) | comodo:c:<dono>:<tipo>:<cômodo>
//      comodo:usar:<dono>:<tipo>:<cômodo> | comodo:coz:<dono>:<tipo> (menu, valor = receita) → a página da receita, com
//      comodo:rap:<dono>:<tipo>:<receita> (rápido) e comodo:cap:<dono>:<tipo>:<receita> (com capricho: o minigame)
//      comodo:ev:<dono>:<tipo>:<cômodo> (confirma) → comodo:okev:… | comodo:con:<dono>:<tipo> (menu, valor = tipo) → comodo:okco:<dono>:<tipo>:<tipo do cômodo>
//      comodo:cancelar:<dono>:<tipo> (confirma) → comodo:okcancelar:… | comodo:pedir:<dono>:<tipo>:<cômodo> (convidado pede para usar)

import { AttachmentBuilder, ButtonStyle, ChannelType, MessageFlags, type ButtonBuilder, type Guild, type Interaction, type MessageComponentInteraction } from "discord.js";
import { COMODOS, HORAS_DE_OBRA, PLANTAS, efeitoDoNivel, ehComodo, type Comodo, type TipoDeComodo } from "../data/comodos.ts";
import { itemPorId } from "../data/itens.ts";
import { MORADIAS, ehTipo, type TipoDeMoradia } from "../data/moradias.ts";
import { desenharLista } from "../ui/apps-imagem.ts";
import { aviso, botao, cartao, divisoria, edicao, imagem, linha, menu, rodape, texto, type Payload, type TipoAviso } from "../ui/container.ts";
import { desenharPlanta } from "../ui/planta-imagem.ts";
import {
  cancelarObra, comecarNaAtividade, comodoDe, cozinheiroDe, concluirObras, construiveis, construir, cozinhar, custoDeConstruir, evoluir, podeCancelarObra, porcoesDa, porcoesPeloPlacar,
  proximoNivel, receitasDa, reembolsoDaObra, usar, type PratoServido,
} from "./casa.ts";
import { comodosDe, espacoDaAdega, espacoDoBau, espacosLivres, maxMoradores, nivelDo, nomeDoComodo, ocupadoNoBau, segundosDoEscritorio, semLuz } from "./casa-efeitos.ts";
import { RECEITAS, ID_DOS_INGREDIENTES } from "../data/comodos.ts";
import { desenharPrato, desenharReceita } from "../ui/cozinha-imagem.ts";
import { EMOJI_DA_ETAPA, INGREDIENTES_DA_MESA, NA_RECEITA, idDoJogo } from "./minigames/jogos-cozinha.ts";
import { RESULTADOS, type Nivel } from "./minigames/motor.ts";
import { vantagemDoAtributo } from "./minigames/tela.ts";
import { abrirAtividade, atividadesLigadas } from "../atividade/abrir.ts";
import { mochilaDe } from "./mochila.ts";
import { horaDeBrasilia, navegacao } from "./celular/nav.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { saldoDaConta } from "./economia.ts";
import { FICHAS } from "./ficha/dados.ts";
import { ienes } from "./mochila.ts";
import { MORADIAS_, entraEm, moradiaDe, nomeDaMoradia, semanalDe, type Moradia } from "./moradia.ts";
import { LIBERAVEIS, liberadoAte, pedidosDe, pedirParaUsar, pode, podeUsarComodo, quemResponde } from "./convivencia.ts";
import { sincronizarCargosDoNivel } from "./progresso.ts";
import { atributoDe } from "./acessorios-dados.ts";

type Recado = { tipo: TipoAviso; frase: string };
const curto = (m: Moradia) => nomeDaMoradia(m).replace(/^\S+ /, "");
const quando = (ms: number) => `<t:${Math.floor(ms / 1000)}:R>`;
/** "3 h", "1 dia", "4 dias" (para a imagem: o Discord não desenha <t:R> nela). */
function falta(ms: number): string {
  const h = Math.max(1, Math.ceil(ms / 3_600_000));
  return h < 24 ? `${h} h` : `${Math.round(h / 24)} dia${Math.round(h / 24) > 1 ? "s" : ""}`;
}
const horas = (h: number) => (h < 24 ? `${h} h` : `${h / 24} dia${h > 24 ? "s" : ""}`);
/** O rodapé de navegação: no celular, [Voltar] [Início]; do canal, só o Voltar. */
const rodapeNav = (noCelular: boolean, voltar: { id: string; rotulo: string }, ...extras: ButtonBuilder[]) =>
  noCelular ? navegacao(voltar, ...extras) : linha(...extras, botao({ id: voltar.id, rotulo: voltar.rotulo, emoji: "↩️" }));

// ---------------- 🏗️ Planta ----------------

export async function telaPlanta(u: string, cor: number, dono: string, tipo: TipoDeMoradia, recado?: Recado, noCelular = true): Promise<Payload> {
  const m = moradiaDe(dono, tipo);
  if (!m || !entraEm(u, m)) return cartao("aviso", [aviso("bloqueio", "Essa moradia não é sua.")], { efemera: true, modulo: "celular" });
  const lista = comodosDe(m);
  const teto = PLANTAS[m.tipo].nivelMaximo;
  const novo = m.obra && !lista.some((c) => c.id === m.obra!.comodo) ? m.obra : null;
  const semana = semanalDe(m);
  const img = await desenharPlanta(cor, horaDeBrasilia(), {
    nome: curto(m), emoji: MORADIAS[m.tipo].emoji, sub: `Nível até ${teto} ・ ${espacosLivres(m)} espaço${espacosLivres(m) === 1 ? "" : "s"} livre${espacosLivres(m) === 1 ? "" : "s"}`,
    resumo: [
      { rotulo: "Baú", valor: `${ocupadoNoBau(m)}/${espacoDoBau(m) + espacoDaAdega(m)}` },
      { rotulo: "Moradores", valor: `${m.moradores.length}/${maxMoradores(m)}` },
      m.obra ? { rotulo: "Obra", valor: `falta ${falta(m.obra.ate - Date.now())}` } : semLuz(m) ? { rotulo: "Sem luz", valor: ienes(m.devendo ?? 0), cor: "#C2415B" } : { rotulo: "Contas/semana", valor: ienes(semana) },
    ],
    comodos: lista.map((c, n) => ({
      emoji: COMODOS[c.tipo].emoji, nome: nomeDoComodo(c), nivel: c.nivel, maximo: teto, numero: n + 1,
      obra: m.obra?.comodo === c.id ? `obra: ${falta(m.obra.ate - Date.now())}` : null,
    })),
    novo: novo ? { emoji: COMODOS[novo.tipo].emoji, nome: nomeDoComodo({ id: novo.comodo, tipo: novo.tipo }), obra: `pronto em ${falta(novo.ate - Date.now())}` } : null,
    livres: espacosLivres(m),
  });
  const fazObra = pode(u, m, "obras");
  const id = `${dono}:${tipo}`;
  const novos = fazObra && !m.obra && espacosLivres(m) > 0 ? construiveis(m) : [];
  const volta = m.obra && podeCancelarObra(u, m) ? reembolsoDaObra(m) : null;
  return cartao(cor, [
    imagem("attachment://app.png", `Planta de ${nomeDaMoradia(m)}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    m.obra ? texto(`-# 🔨 Obra: ${COMODOS[m.obra.tipo].emoji} **${nomeDoComodo({ id: m.obra.comodo, tipo: m.obra.tipo })}** no nível ${m.obra.nivel}, pronta ${quando(m.obra.ate)}. Uma obra por vez.`) : null,
    menu(`comodo:ver:${id}`, "🔎 Ver um cômodo", lista.map((c, n) => ({
      valor: c.id, rotulo: `${n + 1}. ${nomeDoComodo(c)} ・ nível ${c.nivel}`, emoji: COMODOS[c.tipo].emoji, descricao: efeitoDoNivel(c.tipo, c.nivel).slice(0, 100),
    }))),
    novos.length ? menu(`comodo:con:${id}`, "🧱 Construir num espaço livre", novos.map((t) => ({
      valor: t, rotulo: `${COMODOS[t].nome} ・ ${ienes(custoDeConstruir(u, t))}`, emoji: COMODOS[t].emoji, descricao: `${horas(HORAS_DE_OBRA[0])} de obra ・ ${COMODOS[t].resumo}`.slice(0, 100),
    }))) : null,
    fazObra ? null : texto("-# Obras: o dono e quem ele liberar (🔑 responsáveis), pagando da própria conta."),
    volta !== null ? linha(botao({ id: `comodo:cancelar:${id}`, rotulo: `Cancelar a obra (volta ${ienes(volta)})`, emoji: "✖️", estilo: ButtonStyle.Danger })) : null,
    rodapeNav(noCelular, { id: `casa:p:${id}`, rotulo: "Painel" }),
  ], { anexos: [new AttachmentBuilder(img, { name: "app.png" })], efemera: true, modulo: "celular" });
}

// ---------------- Um cômodo ----------------

export async function telaComodo(u: string, cor: number, dono: string, tipo: TipoDeMoradia, comodo: string, recado?: Recado, noCelular = true): Promise<Payload> {
  const m = moradiaDe(dono, tipo);
  const c = m ? comodoDe(m, comodo) : null;
  if (!m || !c || !entraEm(u, m)) return telaPlanta(u, cor, dono, tipo, { tipo: "erro", frase: "Esse cômodo não existe mais." }, noCelular);
  const d = COMODOS[c.tipo];
  const teto = PLANTAS[m.tipo].nivelMaximo;
  const prox = proximoNivel(m, c, u);
  const emObra = m.obra?.comodo === c.id;
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: nomeDoComodo(c), emoji: d.emoji }, curto(m), {
    resumo: [
      { rotulo: "Nível", valor: `${c.nivel}/${teto}` },
      "erro" in prox ? { rotulo: "Obra", valor: "no máximo" } : { rotulo: "Próximo nível", valor: ienes(prox.custo) },
      "erro" in prox ? { rotulo: "Tempo", valor: "-" } : { rotulo: "Tempo de obra", valor: horas(prox.horas) },
    ],
    frase: d.resumo,
    rotulo: "O que cada nível faz",
    linhas: Array.from({ length: teto }, (_, k) => {
      const n = k + 1;
      return {
        emoji: n <= c.nivel ? d.emoji : "🔒", titulo: `Nível ${n}${n === c.nivel ? " ・ agora" : ""}`, sub: efeitoDoNivel(c.tipo, n),
        destaque: n === c.nivel, apagada: n > c.nivel,
        ...(emObra && n === m.obra!.nivel ? { direita: "em obra" } : {}),
      };
    }),
  });
  const fazObra = pode(u, m, "obras");
  const usa = podeUsarComodo(u, m, c.tipo);
  // Convidado sem permissão para um cômodo liberável: pede ao dono.
  const pedir = !usa && m.convidados.includes(u) && LIBERAVEIS.includes(c.tipo);
  const jaPediu = pedidosDe(m).some((x) => x.de === u && x.comodo === c.tipo);
  const id = `${dono}:${tipo}`;
  const receitas = c.tipo === "cozinha" ? receitasDa(c.nivel) : [];
  const botoes: ButtonBuilder[] = [];
  if (pedir) botoes.push(botao({ id: `comodo:pedir:${id}:${c.id}`, rotulo: jaPediu ? "Pedido enviado" : "Pedir para usar", emoji: "🙋", estilo: ButtonStyle.Primary, desativado: jaPediu }));
  else if (d.uso && c.tipo !== "cozinha") botoes.push(botao({ id: `comodo:usar:${id}:${c.id}`, rotulo: d.uso.rotulo, emoji: d.uso.emoji, estilo: ButtonStyle.Success, desativado: !usa }));
  if (fazObra && !("erro" in prox)) botoes.push(botao({ id: `comodo:ev:${id}:${c.id}`, rotulo: `Evoluir (${ienes(prox.custo)})`, emoji: "🔨", estilo: ButtonStyle.Primary, desativado: !!m.obra }));
  const ate = liberadoAte(u, m, c.tipo);
  return cartao(cor, [
    imagem("attachment://app.png", `${nomeDoComodo(c)} de ${nomeDaMoradia(m)}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    emObra ? texto(`-# 🔨 Em obra para o nível ${m.obra!.nivel}: pronto ${quando(m.obra!.ate)}. Até lá, funciona no nível ${c.nivel}.`) : null,
    usa && m.convidados.includes(u) && ate > Date.now() ? texto(`-# 💌 Liberado para você até ${quando(ate)}.`) : null,
    semLuz(m) ? texto(`-# 💡 Sem luz e água: as contas estão atrasadas (${ienes(m.devendo ?? 0)}). Quem mora aqui paga pelo painel.`) : null,
    m.obra && !emObra && fazObra && !("erro" in prox)
      ? texto(`-# 🔨 Já tem uma obra (${COMODOS[m.obra.tipo].emoji} ${nomeDoComodo({ id: m.obra.comodo, tipo: m.obra.tipo })}), pronta ${quando(m.obra.ate)}: é uma por vez, então o Evoluir libera depois dela.`)
      : null,
    receitas.length && usa ? menu(`comodo:coz:${id}`, "🍳 Cozinhar uma receita", receitas.map((r) => {
      const prato = itemPorId(r.item)!;
      return { valor: r.item, rotulo: `${prato.nome} ・ ${porcoesDa(r, c.nivel)} porção(ões)`, emoji: prato.emoji, descricao: `${r.ingredientes} Ingredientes ・ ${prato.efeito}`.slice(0, 100) };
    })) : null,
    receitas.length && usa ? texto("-# Escolha a receita: ⚡ rápido ou 👩‍🍳 com capricho (a cozinha abre numa Activity, com gestos, e pode dar uma porção a mais; lá dá para chamar alguém para cozinhar junto). Os Ingredientes saem da sua mochila e as porções entram nela. Tem Ingredientes no Mercado.") : null,
    botoes.length ? linha(...botoes) : null,
    rodapeNav(noCelular, { id: `comodo:planta:${id}`, rotulo: "Planta" }),
  ], { anexos: [new AttachmentBuilder(img, { name: "app.png" })], efemera: true, modulo: "celular" });
}

// ---------------- 🍳 A receita (rápido ou com capricho) ----------------

export async function telaReceita(u: string, cor: number, dono: string, tipo: TipoDeMoradia, item: string, recado?: Recado, noCelular = true): Promise<Payload> {
  const m = moradiaDe(dono, tipo);
  const r = RECEITAS.find((x) => x.item === item);
  const prato = itemPorId(item);
  const cena = NA_RECEITA[item];
  const id = `${dono}:${tipo}`;
  const voltar = { id: `comodo:c:${id}:cozinha`, rotulo: "Cozinha" };
  if (!m || !r || !prato || !cena || !entraEm(u, m)) return cartao("aviso", [aviso("erro", "Essa receita não está mais aqui."), rodapeNav(noCelular, voltar)], { efemera: true, modulo: "celular" });
  const nivel = nivelDo(m, "cozinha");
  const porcoes = porcoesDa(r, nivel);
  const tem = mochilaDe(u).itens.find((x) => x.id === ID_DOS_INGREDIENTES)?.qtd ?? 0;
  const falta = tem < r.ingredientes;
  const ck = cozinheiroDe(u);
  // A página da receita é uma imagem: o prato, o que leva, as etapas, as porções por nota e o nível de cozinheiro.
  const png = await desenharReceita({ nome: prato.nome, emoji: prato.emoji }, {
    ingredientes: cena.ingredientes.map((x) => INGREDIENTES_DA_MESA[x]!),
    etapas: cena.etapas.map((ops) => ops.map((e) => EMOJI_DA_ETAPA[e])),
    porcoes: { rapido: porcoes, excelente: porcoesPeloPlacar(porcoes, "excelente"), normal: porcoes, mal: porcoesPeloPlacar(porcoes, "mal") },
    tem, gasta: r.ingredientes, nivelDaCozinha: nivel,
    cozinheiro: { nome: ck.nome, pontos: ck.pontos, proximo: ck.proximo, segundos: ck.indice },
  });
  const destreza = atributoDe(u, "destreza");
  return cartao(cor, [
    texto(`## ${prato.emoji} ${prato.nome}
-# ${prato.efeito}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    imagem("attachment://receita.png", `Receita: ${prato.nome}`),
    texto(`-# ${vantagemDoAtributo(idDoJogo(item), destreza, segundosDoEscritorio(u) + ck.indice)}. Os Ingredientes vão para a panela quando você começa: largar no meio conta como Mal.`),
    // Só dois jeitos (pedido do dono, 27/11/2026): rápido aqui, ou com capricho na Activity (onde também se chama alguém
    // para cozinhar junto, na tela inicial).
    linha(
      botao({ id: `comodo:rap:${id}:${item}`, rotulo: "Rápido", emoji: "⚡", estilo: ButtonStyle.Primary, desativado: falta }),
      botao({ id: `comodo:cap:${id}:${item}`, rotulo: "Com capricho", emoji: "👩‍🍳", estilo: ButtonStyle.Success, desativado: falta }),
    ),
    rodapeNav(noCelular, voltar),
  ], { anexos: [new AttachmentBuilder(png, { name: "receita.png" })], efemera: true, modulo: "celular" });
}

/** O fim do capricho: o prato pronto (ou queimado) em imagem, com as estrelas e a mascote. trabalho.ts chama quando o minigame acaba. */
export async function telaDoPratoPronto(cor: number, servido: PratoServido | null, nivel: Nivel, acertos: number): Promise<Payload> {
  const res = RESULTADOS[nivel];
  if (!servido) return cartao("aviso", [aviso("info", `${res.emoji} ${res.nome}, mas a panela já tinha saído do fogo.`)], { efemera: true, modulo: "celular" });
  const prato = itemPorId(servido.item);
  const img = await desenharPrato({ nome: prato?.nome ?? servido.item, emoji: prato?.emoji ?? "🍳" }, {
    porcoes: servido.porcoes, nota: nivel, acertos, queimou: servido.queimou,
    cozinheiro: { nome: servido.pratica.nivel.nome, subiu: servido.pratica.subiu },
  });
  const nome = img.gif ? "prato.gif" : "prato.png";
  const id = `${servido.dono}:${servido.tipo}`;
  const ck = servido.pratica.nivel;
  const pratica = servido.pratica.ganhou ? ` ・ +${servido.pratica.ganhou} de prática${ck.proximo ? ` (${ck.pontos}/${ck.proximo.pontos})` : ""}` : "";
  return cartao(cor, [
    imagem(`attachment://${nome}`, servido.queimou ? "O prato queimou" : "Prato pronto"),
    aviso(servido.queimou || nivel === "mal" ? "aviso" : "sucesso", `${res.emoji} **${res.nome}** (${acertos}/3). ${servido.frase}`),
    texto(`-# 👩‍🍳 ${ck.nome}${pratica}`),
    linha(
      botao({ id: `comodo:cap:${id}:${servido.item}`, rotulo: "Cozinhar de novo", emoji: "👩‍🍳", estilo: ButtonStyle.Success }),
      botao({ id: `comodo:c:${id}:cozinha`, rotulo: "Voltar à cozinha", emoji: "↩️" }),
    ),
  ], { anexos: [new AttachmentBuilder(img.imagem, { name: nome })], efemera: true, modulo: "celular" });
}

// ---------------- Confirmar a obra ----------------

export function telaConfirmar(u: string, cor: number, m: Moradia, oque: string, custo: number, h: number, ok: string, voltar: string): Payload {
  const conta = saldoDaConta(u);
  return cartao(cor, [
    texto(`## 🔨 ${oque}\n-# ${nomeDaMoradia(m)}`),
    divisoria(),
    texto([
      `💳 Custa **${ienes(custo)}**, da conta (você tem ${ienes(conta)}).`,
      `🕐 A obra leva **${horas(h)}** (tempo real). Até ficar pronta, o cômodo funciona como está.`,
      "-# Uma obra por vez. O dinheiro vai para a reserva do MiBank; vender a moradia devolve metade do que ela vale (compra + obras).",
    ].join("\n")),
    linha(botao({ id: ok, rotulo: "Começar a obra", emoji: "✅", estilo: ButtonStyle.Success, desativado: conta < custo })),
    navegacao({ id: voltar, rotulo: "Cancelar" }),
  ], { efemera: true, modulo: "celular" });
}

// ---------------- Mansão: um post do fórum para cada cômodo ----------------

/** O cartão do post de um cômodo (e do botão rápido dele). */
export function cartaoDoComodo(m: Moradia, c: Comodo): Payload {
  const d = COMODOS[c.tipo];
  const id = `${m.dono}:${m.tipo}`;
  return cartao("personagens", [
    texto(`## ${d.emoji} ${nomeDoComodo(c)}\n-# Nível ${c.nivel} de ${PLANTAS[m.tipo].nivelMaximo} ・ ${curto(m)}`),
    divisoria(),
    texto(`${d.resumo}\n**Agora:** ${efeitoDoNivel(c.tipo, c.nivel)}`),
    rodape(d.convidados ? "Convidados também usam" : "Quem mora aqui usa", "fofo", `${id}:${c.id}`),
    linha(
      ...(d.uso ? [botao({ id: c.tipo === "cozinha" ? `comodo:c:${id}:${c.id}` : `comodo:usar:${id}:${c.id}`, rotulo: d.uso.rotulo, emoji: d.uso.emoji, estilo: ButtonStyle.Primary })] : []),
      botao({ id: `comodo:c:${id}:${c.id}`, rotulo: "Detalhes", emoji: "🔎" }),
    ),
  ], { modulo: "colecao" });
}

/** Na mansão (fórum), cria o post dos cômodos que ainda não têm e atualiza o de `so` (ou de todos). */
export async function postsDosComodos(guild: Guild, m: Moradia, so?: string): Promise<void> {
  if (MORADIAS[m.tipo].formato !== "forum" || !m.canal) return;
  const forum = await guild.channels.fetch(m.canal).catch(() => null);
  if (forum?.type !== ChannelType.GuildForum) return;
  const posts = { ...(m.posts ?? {}) };
  for (const c of comodosDe(m)) {
    const ja = posts[c.id] ? await guild.channels.fetch(posts[c.id]!).catch(() => null) : null;
    if (ja?.isThread()) {
      if (so && so !== c.id) continue;
      const inicial = await ja.fetchStarterMessage().catch(() => null);
      await inicial?.edit(edicao(cartaoDoComodo(m, c))).catch((e) => console.error("Mansão (cômodo):", e));
      continue;
    }
    const t = await forum.threads.create({ name: `${COMODOS[c.tipo].emoji} ${nomeDoComodo(c)}`, message: cartaoDoComodo(m, c) as never }).catch((e) => (console.error("Mansão (cômodo):", e), null));
    if (t) posts[c.id] = t.id;
  }
  const atual = MORADIAS_.pegar(`${m.dono}:${m.tipo}`);
  if (atual) MORADIAS_.gravar(`${m.dono}:${m.tipo}`, { ...atual, posts });
}

/** Conclui as obras vencidas: avisa o dono no celular e atualiza o post (mansão). */
export async function concluirEAvisar(guild: Guild | null, avisar: (dono: string, frase: string) => void, agora = Date.now()): Promise<void> {
  for (const { moradia, frase } of concluirObras(agora)) {
    avisar(moradia.dono, frase);
    if (guild) await postsDosComodos(guild, moradia).catch((e) => console.error("Mansão (cômodos):", e));
  }
}

// ---------------- Botões e menus ----------------

const efemera = (i: MessageComponentInteraction) => i.message.flags.has(MessageFlags.Ephemeral);
let avisarDono: (dono: string, frase: string) => void = () => {};
/** moradia-telas.ts passa o aviso do MiHome (sem import circular). */
export const usarAvisos = (f: (dono: string, frase: string) => void) => void (avisarDono = f);

/** 👩‍🍳 Com capricho: separa os Ingredientes, deixa a panela na tela inicial e abre a Activity da cozinha. Se o Discord
 *  não abrir, devolve tudo. */
async function caprichoNaAtividade(i: MessageComponentInteraction, u: string, dono: string, tipo: TipoDeMoradia, item: string): Promise<void> {
  const avisar = (tipo: "erro" | "aviso", frase: string) => i.reply(cartao("aviso", [aviso(tipo, frase)], { efemera: true }));
  if (!(await atividadesLigadas(i))) return void (await avisar("aviso", "A cozinha com capricho abre numa Activity do Discord, que está desligada no app agora. Use o ⚡ Rápido por enquanto."));
  const r = comecarNaAtividade(u, dono, tipo, item);
  if (!r.ok) return void (await avisar("erro", r.erro));
  if (await abrirAtividade(i)) return;
  r.desfazer();
  await avisar("erro", "O Discord não abriu a cozinha. Os Ingredientes voltaram para a sua mochila: tente de novo.");
}

/** Trata comodo:*. Devolve true se era nosso. */
export async function tratarComodo(i: Interaction): Promise<boolean> {
  const cid = "customId" in i ? i.customId : "";
  const [prefixo, acao = "", dono = "", tipo = "", extra = ""] = cid.split(":");
  if (prefixo !== "comodo") return false;
  if (!(i.isButton() || i.isStringSelectMenu())) return true;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) return void (await i.reply(cartao("aviso", [aviso("info", "Você ainda não tem ficha aprovada.")], { efemera: true }))), true;
  if (!ehTipo(tipo)) return true;
  // Com capricho = abrir a Activity, que tem de ser a PRIMEIRA resposta (antes de qualquer adiar).
  if (acao === "cap") return void (await caprichoNaAtividade(i, u, dono, tipo, extra)), true;
  const publico = !efemera(i);
  if (publico) await i.deferReply({ flags: MessageFlags.Ephemeral });
  else await i.deferUpdate();
  const mostrar = async (p: Payload) => void (await i.editReply(edicao(p)));
  const guild = i.guild;
  await concluirEAvisar(guild, avisarDono);
  const cor = await corDoUsuario(guild, u);
  const noCelular = !publico;
  const valor = i.isStringSelectMenu() ? i.values[0] ?? "" : "";
  const res = (r: { ok: true; frase: string } | { ok: false; erro: string }): Recado => (r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro });
  const m = moradiaDe(dono, tipo);
  const id = `${dono}:${tipo}`;

  switch (acao) {
    case "planta": return void (await mostrar(await telaPlanta(u, cor, dono, tipo, undefined, noCelular))), true;
    case "ver": return void (await mostrar(await telaComodo(u, cor, dono, tipo, valor, undefined, noCelular))), true;
    case "c": return void (await mostrar(await telaComodo(u, cor, dono, tipo, extra, undefined, noCelular))), true;
    case "usar": {
      const c = m ? comodoDe(m, extra) ?? comodosDe(m).find((x) => x.tipo === extra) ?? null : null;
      if (!m || !c) return void (await mostrar(cartao("aviso", [aviso("erro", "Esse cômodo não existe mais.")], { efemera: true }))), true;
      const r = usar(u, dono, tipo, c.tipo);
      if (r.ok && r.niveis && r.niveis[1] !== r.niveis[0] && guild) {
        const membro = await guild.members.fetch(u).catch(() => null);
        if (membro) await sincronizarCargosDoNivel(membro, r.niveis[1]);
      }
      // Do cartão do canal: só a resposta curta. Do celular: volta para o cômodo com o recado.
      if (publico) return void (await mostrar(cartao("aviso", [aviso(r.ok ? "sucesso" : "erro", r.ok ? r.frase : r.erro)], { efemera: true }))), true;
      return void (await mostrar(await telaComodo(u, cor, dono, tipo, c.id, res(r)))), true;
    }
    case "coz": return void (await mostrar(await telaReceita(u, cor, dono, tipo, valor, undefined, noCelular))), true;
    case "coz-volta": return void (await mostrar(await telaReceita(u, cor, dono, tipo, extra, undefined, noCelular))), true;
    case "rap": {
      const r = cozinhar(u, dono, tipo, extra);
      return void (await mostrar(await telaComodo(u, cor, dono, tipo, "cozinha", res(r), noCelular))), true;
    }
    case "ev": {
      const c = m ? comodoDe(m, extra) : null;
      if (!m || !c || !pode(u, m, "obras")) return void (await mostrar(await telaPlanta(u, cor, dono, tipo, { tipo: "bloqueio", frase: "Você não faz obras nesta casa." }, noCelular))), true;
      const o = proximoNivel(m, c, u);
      if ("erro" in o) return void (await mostrar(await telaComodo(u, cor, dono, tipo, c.id, { tipo: "aviso", frase: o.erro }, noCelular))), true;
      return void (await mostrar(telaConfirmar(u, cor, m, `${nomeDoComodo(c)}: nível ${c.nivel} → ${o.nivel}`, o.custo, o.horas, `comodo:okev:${id}:${c.id}`, `comodo:c:${id}:${c.id}`))), true;
    }
    case "okev": {
      const r = evoluir(u, dono, tipo, extra);
      return void (await mostrar(await telaPlanta(u, cor, dono, tipo, res(r)))), true;
    }
    case "con": {
      if (!m || !pode(u, m, "obras") || !ehComodo(valor)) return true;
      const t: TipoDeComodo = valor;
      return void (await mostrar(telaConfirmar(u, cor, m, `${COMODOS[t].emoji} ${COMODOS[t].nome} novo`, custoDeConstruir(u, t), HORAS_DE_OBRA[0], `comodo:okco:${id}:${t}`, `comodo:planta:${id}`))), true;
    }
    case "okco": {
      if (!ehComodo(extra)) return true;
      const r = construir(u, dono, tipo, extra);
      return void (await mostrar(await telaPlanta(u, cor, dono, tipo, res(r)))), true;
    }
    case "cancelar": {
      if (!m?.obra || !podeCancelarObra(u, m)) return void (await mostrar(await telaPlanta(u, cor, dono, tipo, { tipo: "bloqueio", frase: "Só quem pagou a obra (ou o dono) cancela." }, noCelular))), true;
      const o = m.obra;
      const volta = reembolsoDaObra(m);
      return void (await mostrar(cartao(cor, [
        texto(`## ✖️ Cancelar a obra?\n-# ${COMODOS[o.tipo].emoji} ${nomeDoComodo({ id: o.comodo, tipo: o.tipo })} no nível ${o.nivel} ・ ${nomeDaMoradia(m)}`),
        divisoria(),
        texto([
          `💳 Volta **${ienes(volta)}** de ${ienes(o.custo)} para a conta de quem pagou: a parte do tempo que falta (a parte feita se perdeu).`,
          "-# O cômodo fica como estava. Dá para começar outra obra logo depois.",
        ].join("\n")),
        linha(botao({ id: `comodo:okcancelar:${id}`, rotulo: "Cancelar a obra", emoji: "✖️", estilo: ButtonStyle.Danger })),
        navegacao({ id: `comodo:planta:${id}`, rotulo: "Voltar" }),
      ], { efemera: true, modulo: "celular" }))), true;
    }
    case "okcancelar": {
      const r = cancelarObra(u, dono, tipo);
      return void (await mostrar(await telaPlanta(u, cor, dono, tipo, res(r)))), true;
    }
    case "pedir": {
      const c = m ? comodoDe(m, extra) : null;
      if (!m || !c) return true;
      const r = pedirParaUsar(u, dono, tipo, c.tipo);
      if (r.ok) {
        const quem = FICHAS.pegar(u)?.nome ?? "Um(a) convidado(a)";
        for (const x of quemResponde(r.moradia)) avisarDono(x, `🙋 ${quem} pediu para usar ${COMODOS[c.tipo].emoji} ${COMODOS[c.tipo].nome} em ${nomeDaMoradia(r.moradia)}: responda em 👥 Convivência.`);
      }
      return void (await mostrar(await telaComodo(u, cor, dono, tipo, c.id, res(r), noCelular))), true;
    }
  }
  return true;
}
