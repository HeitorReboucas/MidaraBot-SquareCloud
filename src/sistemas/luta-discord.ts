// ⚔️ A luta no Discord (etapa 6, fase 1; docs/combate/regras-do-combate.md §8 e §9). O motor é o luta.ts; aqui ficam o desafio, a
// ARENA (mensagem pública no canal: o mapa com os tokens, a vida e a mana, de quem é a vez e o que aconteceu), o PAINEL de quem
// joga (efêmero, troca no lugar), a rotina dos prazos e o fim (o corpo paga, o histórico guarda).
//
// IDs: cmb:aceitar|recusar|cancelar:<desafio> ・ cmb:j:<luta> (abre o painel) ・ cmb:m:<luta>:<lado>:<0|1 avançar> ・
// cmb:t:<luta>:<0|1> (liga o 🏃) ・ cmb:a|d|f:<luta> (atacar, defender, passar) ・ cmb:p:<luta> (menu da postura) ・
// cmb:r|rr:<luta> (render-se e confirmar) ・ cmb:le|so:<luta> (levantar, soltar-se) ・ cmb:fe:<luta> (menu do feitiço).

import { randomUUID } from "node:crypto";
import {
  AttachmentBuilder, ButtonStyle, MessageFlags, type ChatInputCommandInteraction, type Guild, type Interaction,
} from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import {
  ATAQUE_BASICO, DEFENDER, DIFERENCA_PARA_PREMIO, DISTANCIA_INICIAL, ESFORCO_POR_PA, LUTAS_COM_PREMIO_POR_DIA, PRAZO_AO_VIVO_MS, PRAZO_ASSINCRONO_MS, MAXIMO_POR_LADO, AFINIDADE_DE_LUTAR_JUNTO,
  MAXIMO_DE_TIMES, MAXIMO_NA_LUTA,
  PRAZO_DO_DESAFIO_MS, manaMaxima, paPorTurno,
} from "../data/combate.ts";
import { ESCOLAS } from "../data/cidades.ts";
import { MAPAS, nomeDaCasa, type MapaDoCanal } from "../data/mapas.ts";
import { lugarDoCanal } from "../mensagens/lugares.ts";
import { COR, aviso, barra, botao, cartao, edicao, imagem, linha, menu, texto, type Payload } from "../ui/container.ts";
import { periodoDa } from "../ui/janela-imagem.ts";
import { desenharMapa, type TokenNoMapa } from "../ui/mapa-imagem.ts";
import { cartoesDaLuta, desenharFimDaLuta, type LutadorNaArena } from "../ui/luta-imagem.ts";
import { atributoDe } from "./acessorios-dados.ts";
import { horaDeBrasilia } from "./celular/nav.ts";
import { statusDeCombate } from "./combate.ts";
import { ehContaAdmin } from "./conta-admin.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { atividadeEmCurso } from "./dotes.ts";
import { nivelDoPersonagem } from "./estudos.ts";
import { caminhoDaImagem, FICHAS } from "./ficha/dados.ts";
import {
  POSTURAS, agir, ativo, choqueDe, comecarLuta, d20, daVez, distancia, faltamAgir, inimigosDe, lutadorDe, podeAgir, posicoesDoGrupo, prazoPerdido,
  type Acao, type Ficha1, type FormatoDaLuta, type Luta, type Lutador, type ModoDaLuta, type Postura,
} from "./luta.ts";
import { chaveDoCanal, POSICOES } from "./mapa.ts";
import { energiaDe, ferirAgora, gastarAgora, necessidadesDe, vidaDe, vidaMaximaDe } from "./necessidades.ts";
import { iconesDe, selosDe, tem } from "./luta-efeitos.ts";
import { degrausDe, elementoDoDom, feiticosDe, praticar, temDom } from "./magia.ts";
import { marcialDe, praticarTecnicas, tecnicasDe } from "./artes-marciais.ts";
import { EQUIPAMENTOS, durabilidadeDe } from "../data/equipamento.ts";
import { DEGRAUS, ESCOLAS as ESCOLAS_DE_MAGIA, FORMAS, manaDo, paDo, tamanhoDoGrimorio, type Escola } from "../data/magia.ts";
import { ELEMENTOS } from "../data/condicoes.ts";
import { ESTILOS, TECNICAS } from "../data/artes-marciais.ts";
import { dadosDoCombate } from "./combate-tela.ts";
import { desenharCombate } from "../ui/combate-imagem.ts";
import { CORES_DOS_LADOS, TIMES, desenharDesafio } from "../ui/desafio-imagem.ts";
import { botaoDoPerfil } from "./perfil-botao.ts";
import { itemPorId } from "../data/itens.ts";
import { depoisDaLuta, equipadoDe, equipamentoNaLuta, restante, temLicenca } from "./equipamento.ts";
import { custoDaTecnica } from "./luta-tecnica.ts";
import { aulasVencidas } from "./aulas.ts";
import { cartaoDaAula } from "./artes-marciais-telas.ts";
import { estaNaCidade } from "./viagem.ts";
import { somarAfinidade } from "./afinidade.ts";
import { CONQUISTAS_LISTA, ganharConquistas, registrarAcao } from "./missoes.ts";
import { virarNpc } from "./familia.ts";
import { resetarPessoa } from "./reset.ts";

// ---------------- Dados ----------------

/** A luta aberta (o motor) + o que o Discord precisa: a mensagem da arena, o último aviso de vez e a vida de antes. */
export interface LutaGuardada extends Luta { mensagem: string; aviso?: string; vidaAntes: Record<string, number> }
export const LUTAS = colecao<LutaGuardada>("lutas");

/**
 * O desafio: quem chamou (de) e quem foi chamado (para) começam em times diferentes; outros entram pelo cartão. TIMES: até 4
 * cores de até 4 pessoas (`lados` tem sempre os 4, vazios incluídos); TODOS CONTRA TODOS: cada pessoa é um lado. Até 8 na luta.
 */
export interface Desafio {
  de: string; para: string; canal: string; lugar: string; mensagem?: string; ate: number; modo?: ModoDaLuta; lados?: string[][];
  formato?: FormatoDaLuta;
  /** ☠️ Até a morte (quem desafiou liga) e quem já disse sim (todos precisam, na tela do desafio). */
  morte?: boolean; simMorte?: string[];
}
/** Os lados do desafio: em times, sempre os 4 (o desafio antigo, de 2, ganha os vazios); no todos contra todos, um por pessoa. */
function ladosDo(d: Desafio): string[][] {
  const ls = (d.lados ?? [[d.de], [d.para]]).map((x) => [...x]);
  if ((d.formato ?? "times") === "todos") return ls.filter((x) => x.length);
  while (ls.length < MAXIMO_DE_TIMES) ls.push([]);
  return ls;
}
export const prazoDo = (modo: ModoDaLuta) => (modo === "assincrono" ? PRAZO_ASSINCRONO_MS : PRAZO_AO_VIVO_MS);
export const DESAFIOS = colecao<Desafio>("desafios-de-luta");

/** O resultado de cada luta (coleção protegida): base do anti-farm e, depois, dos torneios e do ranking. */
export interface LutaNoHistorico { lados: string[][]; vencedor: number | null; motivo: string; lugar: string; em: number; valeu: boolean }
export const HISTORICO = colecao<LutaNoHistorico>("historico-de-lutas");

export const lutaDe = (u: string): LutaGuardada | null => LUTAS.todos().find(([, l]) => !l.fim && l.lutadores.some((x) => x.u === u))?.[1] ?? null;
const desafioDe = (u: string) => DESAFIOS.todos().find(([, d]) => ladosDo(d).flat().includes(u)) ?? null;

// ---------------- Quem pode ----------------

/** Lugar onde ninguém luta: as escolas e o hotel (zonas seguras; moradias nem têm mapa). */
function zonaSegura(chave: string): boolean {
  const onde = lugarDoCanal(chave);
  if (!onde) return true;
  return ESCOLAS.some((e) => e.chave === onde.cidade.chave) || /hotel|lumi/i.test(onde.lugar.slug);
}

/** Por que `u` não pode lutar agora (null = pode). `voce`: o texto fala com a pessoa ou dela. */
function naoPodeLutar(u: string, cidade: string, voce: boolean): string | null {
  const quem = voce ? "Você" : `<@${u}>`;
  if (!FICHAS.pegar(u)) return `${quem} ainda não tem personagem aprovado.`;
  if (ehContaAdmin(u)) return `${quem} está com a conta de admin ligada: ela não luta PvP.`;
  if (vidaDe(necessidadesDe(u), vidaMaximaDe(u)) <= 0) return `${quem} está 💫 inconsciente: cure-se antes de lutar.`;
  if (lutaDe(u)) return `${quem} já está numa luta.`;
  if (atividadeEmCurso(u)) return `${quem} está ocupado(a) agora (minigame, turno, aula ou viagem).`;
  if (!estaNaCidade(u, cidade)) return `${quem} não está nesta cidade.`;
  return null;
}

/** O personagem como entra na luta (status de agora, vida do corpo). */
export function fichaDeLuta(u: string): Ficha1 {
  const f = FICHAS.pegar(u)!;
  const s = Object.fromEntries(statusDeCombate(u).map((v) => [v.chave, v.total])) as unknown as Ficha1["status"];
  const nivel = nivelDoPersonagem(u);
  const max = vidaMaximaDe(u);
  const n = necessidadesDe(u);
  // 🗡️ Equipamento (só peça inteira); a penalidade de Esquiva da armadura entra no status.
  const equip = equipamentoNaLuta(u);
  for (const id of [equip.armadura, equip.secundaria]) if (id) s.esquiva += EQUIPAMENTOS[id]?.esquiva ?? 0;
  return {
    u, nome: f.nome, nivel, status: s, postura: "esquivar",
    atributos: { corpo: atributoDe(u, "corpo"), destreza: atributoDe(u, "destreza"), mental: atributoDe(u, "mental"), social: atributoDe(u, "social") },
    // 😮‍💨 O corpo sem energia entra Exausto (−1 PA) a luta toda.
    ...(energiaDe(n) <= 0 ? { cond: { exausto: { turnos: null, pilhas: 1 } } } : {}),
    vida: vidaDe(n, max), vidaMax: max,
    manaMax: manaMaxima(atributoDe(u, "mental"), nivel),
    paMax: paPorTurno(nivel, f.potencial.destreza + f.potencial.mental),
    feiticos: feiticosDe(u), afinidade: elementoDoDom(u),
    ...(marcialDe(u).principal ? { estilo: marcialDe(u).principal } : {}),
    tecnicas: tecnicasDe(u).map(({ id, grau }) => ({ id, grau, ...(marcialDe(u).propria?.molde === id ? { nome: `✨ ${marcialDe(u).propria!.nome}` } : {}) })),
    ...(Object.keys(equip).length > 1 || equip.balas ? { equip } : {}),
  };
}

// ---------------- Telas ----------------

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
const CASA = (x: { col: number; lin: number }) => nomeDaCasa(x.col, x.lin);

/** A cor de cada lutador: no grupo e no todos contra todos, a do lado (a mesma do cartaz); no 1 contra 1, a pessoal. */
async function coresDaLuta(guild: Guild | null, l: Luta): Promise<Map<string, string>> {
  const grupo = l.lutadores.length > 2 || l.formato === "todos";
  const cores = new Map<string, string>();
  for (const x of l.lutadores) cores.set(x.u, grupo ? CORES_DOS_LADOS[x.lado % CORES_DOS_LADOS.length]! : hex(guild ? await corDoUsuario(guild, x.u) : COR.combate));
  return cores;
}

/**
 * A ARENA em imagem (a mesma vai à mensagem pública e ao painel): o cabeçalho com a rodada e de quem é a vez, o mapa da luta com
 * os tokens (barrinha de vida, selos das condições, aro dourado em quem joga, apagado quem saiu) e, embaixo, um cartão por
 * lutador (vida, mana, PA, postura, condições). No fim, a tela do resultado (`desenharFim`).
 */
export async function desenharArena(guild: Guild | null, l: Luta): Promise<Buffer> {
  if (l.fim) return desenharFim(guild, l);
  const onde = lugarDoCanal(l.lugar)!;
  const cores = await coresDaLuta(guild, l);
  const vez = new Set(faltamAgir(l).map((x) => x.u));
  const time = (x: Lutador) => (l.lutadores.length > 2 && l.formato !== "todos" ? TIMES[x.lado]?.icone ?? null : null);
  const tokens: TokenNoMapa[] = [];
  const cartoes: LutadorNaArena[] = [];
  for (const x of l.lutadores) {
    const f = FICHAS.pegar(x.u);
    const foto = f ? caminhoDaImagem(f.aparencia) : null;
    const cor = cores.get(x.u)!;
    const fora = x.vida <= 0 ? "caiu" as const : x.rendeu === "rendicao" ? "rendeu" as const : x.rendeu ? "prazo" as const : undefined;
    tokens.push({ col: x.col, lin: x.lin, nome: x.nome, foto, vida: x.vida / x.vidaMax, cor, selos: selosDe(x), vez: vez.has(x.u), fora: !ativo(x) });
    cartoes.push({
      nome: x.nome, foto, cor, time: time(x), vida: x.vida, vidaMax: x.vidaMax, mana: x.mana, manaMax: x.manaMax, pa: x.pa, paMax: x.paMax,
      vez: vez.has(x.u), ...(l.modo === "assincrono" ? { agiu: (l.agiram ?? []).includes(x.u) } : {}), ...(fora ? { fora } : {}),
      postura: POSTURAS[x.postura], defendendo: x.defendendo, selos: selosDe(x),
    });
  }
  const hora = horaDeBrasilia();
  const quem = l.modo === "assincrono"
    ? `faltam agir: ${faltamAgir(l).map((x) => x.nome.split(" ")[0]).join(", ")}`
    : `vez de ${daVez(l).nome.split(" ")[0]}`;
  return desenharMapa({
    mapa: MAPAS[onde.lugar.slug]!, cidade: onde.cidade.nome, periodo: periodoDa(Number(hora.slice(0, 2))), hora, corNumero: COR.combate, tokens,
    tatico: true, semLegenda: true,
    titulo: {
      emoji: "⚔️", texto: `Rodada ${l.rodada} ・ ${quem}`, sub: `${onde.lugar.titulo}, ${onde.cidade.nome}`,
      chips: [
        { emoji: l.modo === "assincrono" ? "rp:luta_assincrono" : "rp:luta_ao_vivo", texto: l.modo === "assincrono" ? "Assíncrona" : "Ao vivo" },
        ...(l.morte ? [{ emoji: "rp:luta_ate_a_morte", texto: "Até a morte" }] : []),
      ],
    },
    embaixo: (t, y) => cartoesDaLuta(t, y, cartoes),
  });
}

/** 🏁 A tela do fim: quem venceu, o motivo, cada um com a vida final, o que aconteceu e as conquistas que ganhou ali. */
async function desenharFim(guild: Guild | null, l: Luta): Promise<Buffer> {
  const onde = lugarDoCanal(l.lugar)!;
  const cores = await coresDaLuta(guild, l);
  const fim = l.fim!;
  const times = l.lutadores.length > 2 && l.formato !== "todos";
  const venceram = fim.vencedor === null ? [] : l.lutadores.filter((x) => x.lado === fim.vencedor);
  const morrem = !!l.morte && fim.motivo !== "equipe";
  const conquista = (id: string) => CONQUISTAS_LISTA.find((c) => c.id === id);
  // O que o fim gravou no histórico (depois de gravado, a própria luta já conta no anti-farm).
  const valeu = HISTORICO.pegar(l.id)?.valeu ?? valeOPremio(l);
  return desenharFimDaLuta(COR.combate, {
    lugar: { emoji: onde.lugar.emoji, nome: onde.lugar.titulo }, cidade: onde.cidade.nome,
    motivo: MOTIVOS_NA_TELA[fim.motivo], rodadas: l.rodada, morte: !!l.morte,
    vencedor: fim.vencedor === null ? null : times ? `Time ${TIMES[fim.vencedor]?.nome ?? ""}` : venceram[0]!.nome,
    lutadores: l.lutadores.map((x) => {
      const f = FICHAS.pegar(x.u);
      return {
        nome: x.nome, foto: f ? caminhoDaImagem(f.aparencia) : null, cor: cores.get(x.u)!, time: times ? TIMES[x.lado]?.icone ?? null : null,
        vida: x.vida, vidaMax: x.vidaMax, venceu: x.lado === fim.vencedor,
        fim: x.vida <= 0 ? (morrem ? "morreu" as const : "caiu" as const) : x.rendeu === "rendicao" ? "rendeu" as const : x.rendeu ? "prazo" as const : null,
        conquistas: valeu ? conquistasDaLuta(l, x).map(conquista).filter((c) => !!c).map((c) => ({ emoji: c!.emoji, nome: c!.nome })) : [],
      };
    }),
  });
}

/** O ícone do lado no texto: a hachimaki do time (no todos contra todos, ninguém tem time). */
const iconeDoLado = (l: { formato?: FormatoDaLuta }, lado: number) => (l.formato === "todos" ? "" : `${TIMES[lado]?.icone ?? ""} `);

const MOTIVOS_NA_TELA: Record<NonNullable<Luta["fim"]>["motivo"], { emoji: string; texto: string }> = {
  nocaute: { emoji: "rp:cond_atordoado", texto: "Nocaute" }, rendicao: { emoji: "rp:luta_render", texto: "Rendição" }, prazo: { emoji: "⌛", texto: "Turnos perdidos" },
  rodadas: { emoji: "⏱️", texto: "Fim das rodadas" }, equipe: { emoji: "🛡️", texto: "Encerrada pela equipe" },
};

const MOTIVOS: Record<NonNullable<Luta["fim"]>["motivo"], string> = {
  nocaute: "💫 nocaute", rendicao: "rp:luta_render rendição", prazo: "⌛ dois turnos perdidos", rodadas: "⏱️ fim das rodadas (vence quem tem mais vida)", equipe: "🛡️ encerrada pela equipe",
};

/** A mensagem pública da arena: a imagem (mapa + cartões, ou o resultado no fim), quem joga, o que aconteceu e os botões. */
export function telaDaArena(l: Luta, png: Buffer): Payload {
  const anexo = new AttachmentBuilder(png, { name: "arena.webp" });
  const vez = daVez(l);
  const venceram = l.fim && l.fim.vencedor !== null ? l.lutadores.filter((x) => x.lado === l.fim!.vencedor).map((x) => `**${x.nome}**`) : [];
  const estado = l.fim
    ? `## 🏁 Fim da luta ・ ${l.fim.vencedor === null ? "🤝 empate" : `🏆 ${venceram.join(" e ")} ${venceram.length > 1 ? "venceram" : "venceu"}`}\n-# por ${MOTIVOS[l.fim.motivo]}`
    : l.modo === "assincrono"
      ? `## ⚔️ Rodada ${l.rodada} ・ rp:luta_assincrono assíncrona\n-# Faltam agir: ${faltamAgir(l).map((x) => `<@${x.u}>`).join(" ")} ・ ⏳ a rodada fecha <t:${Math.ceil(l.prazo / 1000)}:R> (ou quando todos agirem)`
      : `## ⚔️ Rodada ${l.rodada} ・ vez de **${vez.nome}**\n-# <@${vez.u}> ・ ⏳ a vez acaba <t:${Math.ceil(l.prazo / 1000)}:R> ・ rp:luta_pa ${vez.pa} PA sobrando`;
  return cartao(COR.combate, [
    texto(estado),
    imagem("attachment://arena.webp", l.fim ? "O fim da luta" : "A arena"),
    texto(`### 📜 O que aconteceu\n${l.log.map((x) => `-# ${x}`).join("\n") || "-# A luta começou."}`),
    ...(l.fim ? [] : [linha(
      botao({ id: `cmb:j:${l.id}`, rotulo: "Jogar a minha vez", emoji: "🎮", estilo: ButtonStyle.Primary }),
      botao({ id: `cmb:r:${l.id}`, rotulo: "Render-se", emoji: "rp:luta_render" }),
    )]),
  ], { anexos: [anexo], modulo: "combate" });
}

const SETAS: Record<string, { dc: number; dl: number; emoji: string }> = {
  no: { dc: -1, dl: -1, emoji: "↖️" }, n: { dc: 0, dl: -1, emoji: "⬆️" }, ne: { dc: 1, dl: -1, emoji: "↗️" },
  o: { dc: -1, dl: 0, emoji: "⬅️" }, x: { dc: 0, dl: 0, emoji: "🔄" }, l: { dc: 1, dl: 0, emoji: "➡️" },
  so: { dc: -1, dl: 1, emoji: "↙️" }, s: { dc: 0, dl: 1, emoji: "⬇️" }, se: { dc: 1, dl: 1, emoji: "↘️" },
};

/** A arma de ataque equipada (o soco inglês não é ataque próprio). */
const armaDe = (x: Lutador) => (x.equip?.arma && EQUIPAMENTOS[x.equip.arma]?.pa ? EQUIPAMENTOS[x.equip.arma] : null);

const pips = (n: number, max: number) => `${"●".repeat(Math.max(0, n))}${"○".repeat(Math.max(0, max - n))}`;

/**
 * O painel de quem joga (efêmero, troca no lugar), com o mapa da luta em cima (o mesmo da arena). Os botões são um CONTROLE:
 * as 3 primeiras fileiras têm as setas à esquerda (o 🔄 no meio atualiza) e as ações à direita; condição e menus embaixo.
 * `avancar`: as setas viram o 🏃 Avançar (2 casas por 1 PA).
 */
export function telaDoPainel(l: Luta, u: string, png: Buffer, avancar = false, recado: string | null = null): Payload {
  const eu = lutadorDe(l, u)!;
  const mapa = imagem("attachment://painel.webp", "A luta");
  const anexos = [new AttachmentBuilder(png, { name: "painel.webp" })];
  if (l.fim) return cartao(COR.combate, [mapa, aviso("info", "A luta acabou: o resultado está na arena.")], { anexos, efemera: true, modulo: "combate" });
  const minhaVez = podeAgir(l, eu);
  const alvo = inimigosDe(l, eu).sort((a, b) => distancia(eu, a) - distancia(eu, b))[0];
  const perto = !!alvo && distancia(eu, alvo) <= 1;
  const sem = (pa: number) => !minhaVez || eu.pa < pa;
  const arma = armaDe(eu);
  const paArma = arma ? arma.pa! + (choqueDe(eu) ? 1 : 0) : 0;
  const primeiro = (n: string) => n.split(" ")[0]!;
  const seta = (d: string) => {
    const s = SETAS[d]!;
    return botao({ id: `cmb:m:${l.id}:${d}:${avancar ? 1 : 0}`, rotulo: "", emoji: s.emoji, estilo: d === "x" ? ButtonStyle.Primary : avancar ? ButtonStyle.Success : ButtonStyle.Secondary, desativado: d !== "x" && sem(1) });
  };
  const terceira = tem(eu, "desarmado")
    ? botao({ id: `cmb:pg:${l.id}`, rotulo: "Pegar a arma · 1", emoji: "rp:luta_pegar", desativado: sem(1) })
    : arma ? botao({ id: `cmb:w:${l.id}`, rotulo: `${itemPorId(eu.equip!.arma)!.nome} · ${paArma}`.slice(0, 40), emoji: itemPorId(eu.equip!.arma)?.emoji ?? "🗡️", estilo: ButtonStyle.Danger, desativado: sem(paArma) })
    : null;
  const cabeca = minhaVez
    ? `## 🎮 Sua vez ・ rp:luta_pa ${pips(eu.pa, eu.paMax)} ${eu.pa} PA`
    : l.modo === "assincrono" ? "## ✅ Você já agiu nesta rodada" : `## ⏳ Vez de ${daVez(l).nome}`;
  const sub = minhaVez
    ? `-# 🎯 ${alvo ? `${alvo.nome} em ${CASA(alvo)}, a ${distancia(eu, alvo)} casa${distancia(eu, alvo) === 1 ? "" : "s"}${perto ? " (ao alcance do soco)" : ""}` : "ninguém de pé do outro lado"} ・ 🚶 1 PA a casa (difícil e água: 2)${avancar ? " ・ 🏃 **AVANÇAR LIGADO**: 2 casas por 1 PA" : ""}`
    : l.modo === "assincrono" ? `-# A rodada fecha quando todos agirem ou <t:${Math.ceil(l.prazo / 1000)}:R>. Daqui você muda a postura ou se rende.` : `-# Daqui você muda a postura de reação ou se rende. 🔄 atualiza.`;
  return cartao(COR.combate, [
    mapa,
    texto([
      recado, cabeca,
      `❤️ ${barra(eu.vida / eu.vidaMax)} **${Math.ceil(eu.vida)}**/${eu.vidaMax} ・ rp:luta_mana ${eu.mana}/${eu.manaMax} ・ 📍 ${CASA(eu)} ・ ${POSTURAS[eu.postura].emoji} ${POSTURAS[eu.postura].nome}${iconesDe(eu) ? ` ・ ${iconesDe(eu)}` : ""}`,
      sub,
    ].filter(Boolean).join("\n")),
    linha(seta("no"), seta("n"), seta("ne"),
      botao({ id: `cmb:a:${l.id}`, rotulo: (perto ? `Socar ${primeiro(alvo!.nome)} · ${ATAQUE_BASICO.pa}` : `Atacar · ${ATAQUE_BASICO.pa}`).slice(0, 40), emoji: "rp:luta_socar", estilo: ButtonStyle.Danger, desativado: sem(ATAQUE_BASICO.pa) || !perto }),
      botao({ id: `cmb:d:${l.id}`, rotulo: `Defender · ${DEFENDER.pa}`, emoji: "🛡️", estilo: ButtonStyle.Primary, desativado: sem(DEFENDER.pa) || eu.defendendo })),
    linha(seta("o"), seta("x"), seta("l"),
      botao({ id: `cmb:t:${l.id}:${avancar ? 0 : 1}`, rotulo: avancar ? "Andar normal" : "Avançar", emoji: "🏃", estilo: avancar ? ButtonStyle.Success : ButtonStyle.Secondary, desativado: !minhaVez || eu.avancou }),
      botao({ id: `cmb:f:${l.id}`, rotulo: "Passar a vez", emoji: "rp:luta_passar", desativado: !minhaVez })),
    linha(seta("so"), seta("s"), seta("se"),
      ...(terceira ? [terceira] : []),
      botao({ id: `cmb:r:${l.id}`, rotulo: "Render-se", emoji: "rp:luta_render" })),
    ...(tem(eu, "derrubado") || tem(eu, "agarrado") ? [linha(
      ...(tem(eu, "derrubado") ? [botao({ id: `cmb:le:${l.id}`, rotulo: "Levantar · 1 PA", emoji: "⬆️", estilo: ButtonStyle.Success, desativado: sem(1) })] : []),
      ...(tem(eu, "agarrado") ? [botao({ id: `cmb:so:${l.id}`, rotulo: "Soltar-se · 1 PA", emoji: "rp:tec_agarrao", estilo: ButtonStyle.Success, desativado: sem(1) })] : []),
    )] : []),
    ...(minhaVez && eu.tecnicas?.length ? [menu(`cmb:tc:${l.id}`, "Usar uma técnica", eu.tecnicas.filter((x) => TECNICAS[x.id]).map((x) => {
      const t = TECNICAS[x.id]!, pa = custoDaTecnica(eu, x.id);
      return {
        valor: x.id, rotulo: `${x.nome ?? t.nome} · ${pa} PA`.slice(0, 100), emoji: t.emoji,
        descricao: `${eu.pa < pa ? "🚫 falta PA ・ " : ""}${t.base ? `base ${t.base} ・ ` : ""}${t.efeito}`.slice(0, 100),
      };
    }))] : []),
    ...(minhaVez && eu.feiticos?.length ? [menu(`cmb:fe:${l.id}`, "Lançar um feitiço", eu.feiticos.map((f, n) => ({
      valor: String(n), rotulo: `${f.nome} · ${paDo(f)} PA · ${manaDo(f, eu.afinidade)} mana`.slice(0, 100), emoji: FORMAS[f.forma].emoji,
      descricao: `${eu.pa < paDo(f) || eu.mana < manaDo(f, eu.afinidade) ? "🚫 falta PA ou mana ・ " : ""}${FORMAS[f.forma].nome} (${FORMAS[f.forma].como})`.slice(0, 100),
    })))] : []),
    menu(`cmb:p:${l.id}`, `Postura de reação: ${POSTURAS[eu.postura].nome}`, (Object.keys(POSTURAS) as Postura[]).map((p) => ({
      valor: p, rotulo: POSTURAS[p].nome, emoji: POSTURAS[p].emoji, descricao: POSTURAS[p].como.slice(0, 100), padrao: eu.postura === p,
    }))),
  ], { anexos, efemera: true, modulo: "combate" });
}

// ---------------- Arena: redesenhar e avisar a vez ----------------

async function atualizarArena(guild: Guild, l: LutaGuardada, avisarVez: boolean, png?: Buffer): Promise<void> {
  const canal = await guild.channels.fetch(l.canal).catch(() => null);
  if (!canal?.isSendable()) return;
  const msg = await canal.messages.fetch(l.mensagem).catch(() => null);
  // No fim, a imagem é a do resultado (o png do último lance é o do mapa).
  await msg?.edit(edicao(telaDaArena(l, l.fim || !png ? await desenharArena(guild, l) : png))).catch((e) => console.error("Arena:", e));
  if (!avisarVez && !l.fim) return;
  // O aviso da vez anterior sai; um novo marca quem joga agora (a edição da arena não notifica ninguém).
  if (l.aviso) await canal.messages.delete(l.aviso).catch(() => {});
  if (l.fim) return;
  const vez = faltamAgir(l).map((x) => x.u);
  const nova = await canal.send({ ...cartao(COR.combate, [texto(`🎯 ${vez.map((x) => `<@${x}>`).join(" ")}, ${l.modo === "assincrono" ? `rodada ${l.rodada} da luta: joguem a sua vez` : "é a sua vez na luta"}! ⏳ <t:${Math.ceil(l.prazo / 1000)}:R>`)]), allowedMentions: { users: vez } }).catch(() => null);
  if (nova) LUTAS.gravar(l.id, { ...(LUTAS.pegar(l.id) ?? l), aviso: nova.id });
}

/** O fim: o corpo paga (o dano da luta e o esforço), o histórico guarda e a luta sai da lista das abertas. */
async function encerrar(guild: Guild, l: LutaGuardada, png?: Buffer): Promise<void> {
  const agora = Date.now();
  for (const x of l.lutadores) {
    ferirAgora(x.u, (l.vidaAntes[x.u] ?? x.vidaMax) - x.vida, agora);
    if (x.gastos) gastarAgora(x.u, x.gastos * ESFORCO_POR_PA, agora);
  }
  const lados = [...new Set(l.lutadores.map((x) => x.lado))].sort((a, b) => a - b).map((lado) => l.lutadores.filter((x) => x.lado === lado).map((x) => x.u));
  // O vencedor no histórico é o índice em `lados` (o lado da luta pode pular números: o time Verde sem o Azul).
  const vencedor = l.fim!.vencedor === null ? null : lados.findIndex((g) => g.includes(l.lutadores.find((x) => x.lado === l.fim!.vencedor)!.u));
  const valeu = valeOPremio(l, agora);
  HISTORICO.gravar(l.id, { lados, vencedor, motivo: l.fim!.motivo, lugar: l.lugar, em: agora, valeu });
  // ✨ Prática de magia: os feitiços que acertaram (só luta que vale).
  if (valeu) for (const x of l.lutadores) {
    if (x.acertosMagia) praticar(x.u, x.acertosMagia, agora);
    // 🥋 Domínio das técnicas: os usos (até 10 por dia).
    if (x.usosTecnica) praticarTecnicas(x.u, x.usosTecnica, agora);
  }
  // 🏅 Missões e conquistas (o único prêmio das lutas, pedido do dono, 02/12/2026).
  if (valeu) for (const x of l.lutadores) {
    registrarAcao(x.u, "luta", 1, agora);
    if (l.fim!.vencedor === x.lado) registrarAcao(x.u, "vitoria", 1, agora);
    const ids = conquistasDaLuta(l, x);
    if (ids.length) ganharConquistas(x.u, ids, agora);
  }
  // 💞 Lutar do mesmo lado conta como interação (afinidade "luta", teto do dia).
  if (valeu) for (const lado of lados) for (let a = 0; a < lado.length; a++) for (let b = a + 1; b < lado.length; b++) somarAfinidade(lado[a]!, lado[b]!, AFINIDADE_DE_LUTAR_JUNTO, "luta");
  // 🗡️ Desgaste, balas e a 🚨 apreensão (vale em toda luta).
  const extras: string[] = [];
  for (const x of l.lutadores) if (x.equip) extras.push(...depoisDaLuta(x.u, { golpesArma: x.golpesArma, golpesRecebidos: x.golpesRecebidos, tiros: x.tiros }, Math.random, agora));
  if (extras.length) l.log = [...l.log, ...extras].slice(-8);
  LUTAS.apagar(l.id);
  await atualizarArena(guild, l, false, png);
  // ☠️ Até a morte: quem caiu morre (vira NPC na árvore e o resto sai pelo reset; o pago com Onyra fica no cofre da conta).
  if (l.morte && l.fim?.motivo !== "equipe") for (const x of l.lutadores.filter((y) => y.vida <= 0)) {
    const f = FICHAS.pegar(x.u);
    if (!f) continue;
    try {
      virarNpc(x.u, f);
      await resetarPessoa(guild, x.u);
      const canal = await guild.channels.fetch(l.canal).catch(() => null);
      if (canal?.isSendable()) await canal.send(cartao(COR.combate, [texto(`## ☠️ ${f.nome} morreu
<@${x.u}> caiu numa luta até a morte. ${f.nome} agora é lembrança na árvore da família.
-# Para jogar de novo, crie um personagem novo no 📝・criação-de-fichas.`)], { modulo: "combate" })).catch(() => {});
    } catch (e) {
      console.error("Morte em luta:", e);
    }
  }
}

/** As conquistas de momento que `x` fez nessa luta (ids de missoes.ts). */
export function conquistasDaLuta(l: Luta, x: Lutador): string[] {
  const venceu = !!l.fim && l.fim.vencedor === x.lado;
  const meus = l.lutadores.filter((y) => y.lado === x.lado).length, deles = l.lutadores.length - meus;
  return [
    venceu && x.vida > 0 && Math.ceil(x.vida) === 1 ? "m_por_um_fio" : null,
    venceu && x.vidaMin === undefined ? "m_intocavel" : null,
    venceu && (x.vidaMin ?? x.vidaMax) < x.vidaMax * 0.2 ? "m_virada" : null,
    venceu && meus === 1 && deles >= 2 ? "m_exercito" : null,
    // Trabalho em equipe: o 4 contra 4 de dois times.
    venceu && new Set(l.lutadores.map((y) => y.lado)).size === 2 && meus === MAXIMO_POR_LADO && deles === MAXIMO_POR_LADO ? "m_equipe" : null,
    venceu && l.modo === "assincrono" ? "m_paciencia" : null,
    venceu && l.fim!.motivo === "nocaute" && l.rodada <= 2 ? "m_relampago" : null,
    x.golpesArma && Object.keys(x.usosTecnica ?? {}).length && Object.keys(x.acertosMagia ?? {}).length ? "m_arsenal" : null,
    x.rendeu === "rendicao" ? "m_bandeira" : null,
  ].filter((c): c is string => !!c);
}

/** Prêmio (prática, missão, conquista, ranking) só vale com até 15 níveis de diferença e 3 lutas por dia contra a mesma pessoa. */
export function valeOPremio(l: Luta, agora = Date.now()): boolean {
  const niveis = l.lutadores.map((x) => x.nivel);
  if (Math.max(...niveis) - Math.min(...niveis) > DIFERENCA_PARA_PREMIO) return false;
  const hoje = new Date(agora - 3 * 3600 * 1000).toISOString().slice(0, 10); // dia de Brasília
  const doDia = HISTORICO.todos().filter(([, h]) => h.valeu && new Date(h.em - 3 * 3600 * 1000).toISOString().slice(0, 10) === hoje);
  // No grupo, conta cada par de lados opostos: nenhum par passa de 3 lutas com prêmio no dia.
  for (const a of l.lutadores) for (const b of l.lutadores.filter((x) => x.lado > a.lado)) {
    const vezes = doDia.filter(([, h]) => h.lados.flat().includes(a.u) && h.lados.flat().includes(b.u)).length;
    if (vezes >= LUTAS_COM_PREMIO_POR_DIA) return false;
  }
  return true;
}

// ---------------- /combate ----------------

/** ⚔️ A ficha de luta (o `/combate` sem ninguém e o ⚔️ Combate do próprio /perfil): o hexágono, os números da luta e os
 *  cartões de equipamento, artes marciais, grimório e lutas, em imagem; os botões abrem cada parte e voltam aqui (mag:c). */
export async function telaFichaDeLuta(u: string, cor: number): Promise<Payload | null> {
  const f = FICHAS.pegar(u);
  if (!f) return null;
  const fl = fichaDeLuta(u);
  const aberta = lutaDe(u);
  const d = dadosDoCombate(f);
  const e = equipadoDe(u);
  const peca = (id?: string) => (id ? `${itemPorId(id)?.nome ?? id} (${restante(e, id)}/${durabilidadeDe(id)})` : "vazio");
  const m = marcialDe(u);
  const tecs = tecnicasDe(u);
  const graus = degrausDe(u);
  const escolas = (Object.keys(graus) as Escola[]).filter((x) => graus[x]);
  const minhas = HISTORICO.todos().filter(([, h]) => h.lados.flat().includes(u));
  const vitorias = minhas.filter(([, h]) => h.vencedor !== null && h.lados[h.vencedor].includes(u)).length;
  const lic = temLicenca(u);
  const png = await desenharCombate(cor, {
    ...d,
    nome: `Ficha de luta de ${f.nome}`,
    sub: `nível ${fl.nivel} ・ a vida da luta é a do corpo ・ ${fl.paMax} PA por turno`,
    chips: [{ emoji: "❤️", texto: `${Math.ceil(fl.vida)}/${fl.vidaMax}` }, { emoji: "rp:luta_mana", texto: `${fl.manaMax} mana` }, { emoji: "rp:luta_pa", texto: `${fl.paMax} PA` }],
    arsenal: [
      { emoji: (e.arma && itemPorId(e.arma)?.emoji) || "rp:eqp_katana", titulo: "Equipamento", linhas: [`Arma: ${peca(e.arma)}`, `Secundária: ${peca(e.secundaria)}`, `Armadura: ${peca(e.armadura)}`, `${e.balas} balas ・ ${lic ? "com licença" : "sem licença"}`] },
      { emoji: m.principal ? ESTILOS[m.principal].emoji : "rp:estilo_karate", titulo: "Artes marciais", linhas: [m.principal ? `Estilo: ${ESTILOS[m.principal].nome}` : "Sem estilo principal", `${tecs.length} técnica${tecs.length === 1 ? "" : "s"} ・ ${tecs.filter((x) => x.grau >= 2).length} dominada${tecs.filter((x) => x.grau >= 2).length === 1 ? "" : "s"}`, m.propria ? `Própria: ${m.propria.nome}` : "Própria: no nível 30"] },
      { emoji: "rp:mag_escola_ataque", titulo: "Grimório", linhas: [`${fl.feiticos?.length ?? 0}/${tamanhoDoGrimorio(fl.nivel)} feitiços`, escolas.length ? escolas.map((x) => `${ESCOLAS_DE_MAGIA[x].nome} ${DEGRAUS[graus[x]!].nome}`).join(", ") : "Nenhuma escola estudada", fl.afinidade ? `Afinidade: ${ELEMENTOS[fl.afinidade].nome}` : temDom(u) ? "Dom: escolha a afinidade" : "Sem dom"] },
      { emoji: "🏆", titulo: "Lutas", linhas: [`${minhas.length} luta${minhas.length === 1 ? "" : "s"} ・ ${vitorias} vitória${vitorias === 1 ? "" : "s"}`, aberta ? "Numa luta agora!" : "Nenhuma luta aberta", "Prêmio: missões e conquistas"] },
    ],
  });
  return cartao(cor, [
    imagem("attachment://ficha-de-luta.webp", `Ficha de luta de ${f.nome}`),
    texto(aberta ? "🥊 **Você está numa luta agora**: o painel abre no botão." : "-# ⚔️ Para desafiar alguém: `/combate usuario` num lugar de RP com mapa (escolas e hotel são zonas seguras)."),
    ...(aberta ? [linha(botao({ id: `cmb:j:${aberta.id}`, rotulo: "Abrir o painel da luta", emoji: "🎮", estilo: ButtonStyle.Primary }))] : []),
    linha(
      botao({ id: "eqp:v", rotulo: "Equipamento", emoji: "rp:eqp_katana" }),
      botao({ id: "art:v", rotulo: "Artes marciais", emoji: "rp:estilo_karate" }),
      botao({ id: "mag:g", rotulo: "Grimório", emoji: "rp:mag_escola_ataque" }),
      botao({ id: "mag:a", rotulo: "Aprender magia", emoji: "rp:mag_mestre" }),
      botao({ id: "art:en", rotulo: "Ensinar", emoji: "rp:mag_professor" }),
    ),
    linha(botaoDoPerfil(u)),
  ], { anexos: [new AttachmentBuilder(png, { name: "ficha-de-luta.webp" })], efemera: true, modulo: "combate" });
}

export async function abrirCombate(i: ChatInputCommandInteraction<"cached">): Promise<void> {
  const alvo = i.options.getUser("usuario");
  const u = i.user.id;
  if (!alvo) {
    if (!FICHAS.pegar(u)) return void (await i.reply(cartao("aviso", [aviso("bloqueio", "Você ainda não tem personagem aprovado.")], { efemera: true })));
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    await i.editReply(edicao((await telaFichaDeLuta(u, await corDoUsuario(i.guild, u)))!));
    return;
  }
  const chave = chaveDoCanal(i.channelId);
  const onde = chave ? lugarDoCanal(chave) : null;
  const falha = (frase: string) => i.reply(cartao("aviso", [aviso("bloqueio", frase)], { efemera: true }));
  if (!chave || !onde || !MAPAS[onde.lugar.slug]) return void (await falha("Lutas acontecem nos lugares de RP que têm mapa (o `/mapa` mostra)."));
  if (zonaSegura(chave)) return void (await falha("Aqui é zona segura: ninguém luta nas escolas nem no hotel."));
  if (alvo.id === u || alvo.bot) return void (await falha("Escolha outra pessoa para desafiar."));
  const meu = naoPodeLutar(u, onde.cidade.chave, true) ?? naoPodeLutar(alvo.id, onde.cidade.chave, false);
  if (meu) return void (await falha(meu));
  if (desafioDe(u) || desafioDe(alvo.id)) return void (await falha("Já tem um desafio esperando resposta (seu ou dessa pessoa)."));
  const id = randomUUID().slice(0, 8);
  const d: Desafio = { de: u, para: alvo.id, canal: i.channelId, lugar: chave, ate: Date.now() + PRAZO_DO_DESAFIO_MS, modo: "vivo", lados: [[u], [alvo.id]] };
  DESAFIOS.gravar(id, d);
  await i.deferReply();
  await i.editReply({ ...edicao(await cartaoDoDesafio(id, d)), allowedMentions: { users: [alvo.id] } });
  const msg = await i.fetchReply().catch(() => null);
  if (msg) DESAFIOS.gravar(id, { ...d, mensagem: msg.id });
}

/**
 * O cartão do desafio: o CARTAZ (times com a hachimaki da cor, ou um cartão por pessoa no todos contra todos) e os botões por
 * papel: responder (quem foi desafiado), entrar/sair (quem está na cidade) e os ajustes de quem desafiou (formato, modo, até a
 * morte, cancelar).
 */
export async function cartaoDoDesafio(id: string, d: Desafio): Promise<Payload> {
  const onde = lugarDoCanal(d.lugar);
  const lados = ladosDo(d);
  const formato = d.formato ?? "times";
  const total = lados.flat().length;
  const modo = d.modo ?? "vivo";
  const pessoa = (x: string) => {
    const f = FICHAS.pegar(x);
    return { nome: f?.nome ?? "?", foto: f ? caminhoDaImagem(f.aparencia) : null, nivel: nivelDoPersonagem(x), sim: (d.simMorte ?? []).includes(x) };
  };
  const png = await desenharDesafio(COR.combate, {
    lugar: { emoji: onde?.lugar.emoji ?? "⚔️", nome: onde?.lugar.titulo ?? "Lugar" }, cidade: onde?.cidade.nome ?? "",
    modo: modo === "assincrono" ? `Assíncrona ・ ${PRAZO_ASSINCRONO_MS / 3_600_000} h por rodada` : `Ao vivo ・ ${PRAZO_AO_VIVO_MS / 1000} s por vez`,
    assincrona: modo === "assincrono", formato,
    lados: lados.map((g) => g.map(pessoa)), maximo: MAXIMO_POR_LADO, maximoNaLuta: MAXIMO_NA_LUTA, morte: !!d.morte,
  });
  const nome = (x: string) => FICHAS.pegar(x)?.nome.split(" ")[0] ?? "?";
  const cheia = total >= MAXIMO_NA_LUTA;
  const quem = formato === "todos"
    ? lados.flat().map((x) => `<@${x}>`).join(" ・ ")
    : lados.map((g, k) => (g.length ? `${TIMES[k]!.icone} ${g.map((x) => `<@${x}>`).join(" ")}` : "")).filter(Boolean).join(" ・ ");
  return cartao(COR.combate, [
    texto(`## ⚔️ ${nome(d.de)} desafiou ${nome(d.para)}${formato === "todos" ? " para um todos contra todos" : ""}!\n${quem}`),
    imagem("attachment://desafio.webp", "O desafio"),
    texto(`-# ${modo === "assincrono" ? "rp:luta_assincrono **Assíncrona**: todos agem na mesma rodada, cada um na sua hora" : "rp:luta_ao_vivo **Ao vivo**: um de cada vez, com prazo curto"} ・ ${formato === "todos" ? `cada um por si, até ${MAXIMO_NA_LUTA}` : `até ${MAXIMO_DE_TIMES} times de ${MAXIMO_POR_LADO} (${MAXIMO_NA_LUTA} na luta)`} ・ quem está na cidade entra ・ perder = nocaute (💫 inconsciente até se curar)${d.morte ? "" : ", nunca morte"} ・ a vida da luta é a do corpo
-# ⏳ Responda <t:${Math.ceil(d.ate / 1000)}:R> ・ recusar é sempre livre`),
    ...(d.morte ? [aviso("aviso", `rp:luta_ate_a_morte **ATÉ A MORTE**: quem cair (vida 0) MORRE. O personagem vira NPC na árvore e a ficha some (o que foi pago com Onyra fica na conta). Rendição não mata. Todos dizem sim aqui; o Aceitar vale como o sim de <@${d.para}>.`)] : []),
    linha(
      botao({ id: `cmb:aceitar:${id}`, rotulo: `Aceitar (${nome(d.para)})`.slice(0, 40), emoji: "⚔️", estilo: ButtonStyle.Success }),
      botao({ id: `cmb:recusar:${id}`, rotulo: "Recusar", emoji: "🙅", estilo: ButtonStyle.Danger }),
      ...(d.morte ? [botao({ id: `cmb:sim:${id}`, rotulo: "Aceito até a morte", emoji: "rp:luta_ate_a_morte", estilo: ButtonStyle.Danger })] : []),
    ),
    formato === "todos"
      ? linha(
        botao({ id: `cmb:entrar:${id}:x`, rotulo: cheia ? `Luta cheia (${MAXIMO_NA_LUTA})` : "Entrar na luta", emoji: "⚔️", estilo: ButtonStyle.Primary, desativado: cheia }),
        botao({ id: `cmb:sair:${id}`, rotulo: "Sair", emoji: "🚪" }),
      )
      : linha(
        ...TIMES.map((t, k) => botao({
          id: `cmb:entrar:${id}:${k}`, rotulo: `${t.nome} ${lados[k]!.length}/${MAXIMO_POR_LADO}`, emoji: t.icone, estilo: ButtonStyle.Secondary,
          desativado: cheia || lados[k]!.length >= MAXIMO_POR_LADO,
        })),
        botao({ id: `cmb:sair:${id}`, rotulo: "Sair", emoji: "🚪" }),
      ),
    linha(
      botao({ id: `cmb:formato:${id}`, rotulo: formato === "todos" ? "Mudar para times" : "Todos contra todos", emoji: formato === "todos" ? "rp:luta_time_azul" : "⚔️" }),
      botao({ id: `cmb:modo:${id}`, rotulo: modo === "assincrono" ? "Mudar para ao vivo" : "Mudar para assíncrona", emoji: modo === "assincrono" ? "rp:luta_ao_vivo" : "rp:luta_assincrono" }),
      botao({ id: `cmb:morte:${id}`, rotulo: d.morte ? "Tirar o até a morte" : "Até a morte", emoji: "rp:luta_ate_a_morte" }),
      botao({ id: `cmb:cancelar:${id}`, rotulo: "Cancelar", emoji: "✖️" }),
    ),
    texto(`-# 🔧 A última fileira é de quem desafiou (${nome(d.de)}).`),
  ], { anexos: [new AttachmentBuilder(png, { name: "desafio.webp" })], modulo: "combate" });
}

// ---------------- Botões ----------------

export async function tratarLuta(i: Interaction): Promise<boolean> {
  if (!(i.isButton() || i.isStringSelectMenu()) || !i.customId.startsWith("cmb:") || !i.inCachedGuild()) return false;
  const [, acao, id, a1, a2] = i.customId.split(":");
  const u = i.user.id;
  const nega = (frase: string) => i.reply(cartao("aviso", [aviso("bloqueio", frase)], { efemera: true }));

  // ---- Desafio: entrar num time, sair, o formato e o modo (o cartão se redesenha) ----
  if (acao === "entrar" || acao === "sair" || acao === "modo" || acao === "morte" || acao === "sim" || acao === "formato") {
    const d = DESAFIOS.pegar(id!);
    if (!d) return void (await nega("Esse desafio já foi respondido ou expirou.")), true;
    let lados = ladosDo(d);
    const formato = d.formato ?? "times";
    if (acao === "modo") {
      if (u !== d.de) return void (await nega("Só quem desafiou escolhe o modo.")), true;
      d.modo = d.modo === "assincrono" ? "vivo" : "assincrono";
    } else if (acao === "formato") {
      if (u !== d.de) return void (await nega("Só quem desafiou escolhe o formato.")), true;
      if (formato === "times") {
        // Cada um vira o seu lado (quem desafiou e quem foi desafiado primeiro).
        lados = [d.de, d.para, ...lados.flat().filter((x) => x !== d.de && x !== d.para)].map((x) => [x]);
        d.formato = "todos";
      } else {
        // De volta aos times: quem desafiou no Vermelho, quem foi desafiado no Azul, os outros alternando entre os dois.
        const outros = lados.flat().filter((x) => x !== d.de && x !== d.para);
        lados = [[d.de], [d.para], [], []];
        for (const [k, x] of outros.entries()) {
          const t = [k % 2, 0, 1, 2, 3].find((n) => lados[n]!.length < MAXIMO_POR_LADO)!;
          lados[t]!.push(x);
        }
        d.formato = "times";
      }
    } else if (acao === "morte") {
      if (u !== d.de) return void (await nega("Só quem desafiou liga ou tira o até a morte.")), true;
      d.morte = !d.morte;
      d.simMorte = d.morte ? [u] : [];
    } else if (acao === "sim") {
      if (!d.morte) return void (await nega("Esse desafio não é até a morte.")), true;
      if (!lados.flat().includes(u)) return void (await nega("Você não está nesse desafio.")), true;
      d.simMorte = [...new Set([...(d.simMorte ?? []), u])];
    } else if (acao === "sair") {
      if (u === d.de || u === d.para) return void (await nega("Quem desafiou cancela; quem foi desafiado recusa.")), true;
      if (!lados.flat().includes(u)) return void (await nega("Você não está nesse desafio.")), true;
      lados = lados.map((g) => g.filter((x) => x !== u));
      if (formato === "todos") lados = lados.filter((g) => g.length);
      d.simMorte = (d.simMorte ?? []).filter((x) => x !== u);
    } else {
      if (lados.flat().includes(u)) return void (await nega("Você já está nesse desafio (🚪 Sair para trocar de time).")), true;
      if (lados.flat().length >= MAXIMO_NA_LUTA) return void (await nega(`A luta já tem ${MAXIMO_NA_LUTA}.`)), true;
      const time = formato === "todos" ? -1 : Number(a1);
      if (formato === "times" && !(time >= 0 && time < MAXIMO_DE_TIMES)) return void (await nega("Escolha um time.")), true;
      if (time >= 0 && lados[time]!.length >= MAXIMO_POR_LADO) return void (await nega(`Esse time já tem ${MAXIMO_POR_LADO}.`)), true;
      if (desafioDe(u)) return void (await nega("Você já está em outro desafio.")), true;
      const onde = lugarDoCanal(d.lugar);
      const nao = onde ? naoPodeLutar(u, onde.cidade.chave, true) : "Esse lugar não tem mais mapa.";
      if (nao) return void (await nega(nao)), true;
      if (time >= 0) lados[time]!.push(u);
      else lados.push([u]);
    }
    const novo: Desafio = { ...d, lados };
    DESAFIOS.gravar(id!, novo);
    await i.deferUpdate();
    await i.editReply(edicao(await cartaoDoDesafio(id!, novo)));
    return true;
  }

  // ---- Desafio ----
  if (acao === "aceitar" || acao === "recusar" || acao === "cancelar") {
    const d = DESAFIOS.pegar(id!);
    if (!d) return void (await nega("Esse desafio já foi respondido ou expirou.")), true;
    if (acao === "cancelar" ? u !== d.de : u !== d.para) return void (await nega(acao === "cancelar" ? "Só quem desafiou cancela." : "Só quem foi desafiado responde.")), true;
    if (acao !== "aceitar") {
      DESAFIOS.apagar(id!);
      await i.update(edicao(cartao(COR.combate, [texto(acao === "recusar" ? `🙅 <@${d.para}> recusou o desafio de <@${d.de}>.` : `✖️ <@${d.de}> cancelou o desafio.`)], { modulo: "combate" })));
      return true;
    }
    const onde = lugarDoCanal(d.lugar);
    const m = onde ? MAPAS[onde.lugar.slug] : undefined;
    // Só os lados com gente (o time Verde vazio não entra); no todos contra todos, cada um é o seu.
    const ids = ladosDo(d).filter((g) => g.length);
    // ☠️ Até a morte: o "Aceitar" vale como o sim de quem foi desafiado; os outros precisam ter dito sim no cartão.
    const faltaSim = d.morte ? ids.flat().filter((x) => x !== u && !(d.simMorte ?? []).includes(x)) : [];
    if (faltaSim.length) return void (await nega(`☠️ Até a morte: falta o sim de ${faltaSim.map((x) => `<@${x}>`).join(", ")}.`)), true;
    const problema = !onde || !m ? "Esse lugar não tem mais mapa." : ids.flat().map((x) => naoPodeLutar(x, onde.cidade.chave, x === u)).find(Boolean) ?? null;
    if (problema) return void (await nega(problema)), true;
    const guardada = POSICOES.pegar(d.de);
    if (ids.length < 2) return void (await nega("A luta precisa de pelo menos dois lados.")), true;
    const pos = posicoesDoGrupo(m!, DISTANCIA_INICIAL, guardada?.chave === d.lugar ? guardada : null, ids.map((g) => g.length));
    if (!pos) return void (await nega("Não achei espaço livre no mapa para a luta.")), true;
    await i.deferUpdate();
    const agora = Date.now();
    const modo = d.modo ?? "vivo";
    const lados: Ficha1[][] = ids.map((g) => g.map(fichaDeLuta));
    const luta = comecarLuta({ id: id!, canal: d.canal, lugar: d.lugar, modo, formato: d.formato ?? "times", ...(d.morte ? { morte: true } : {}) }, lados, pos, d20, agora, prazoDo(modo));
    const l: LutaGuardada = { ...luta, mensagem: i.message.id, vidaAntes: Object.fromEntries(lados.flat().map((x) => [x.u, x.vida])) };
    DESAFIOS.apagar(id!);
    LUTAS.gravar(l.id, l);
    await atualizarArena(i.guild, l, true);
    return true;
  }

  const l = LUTAS.pegar(id!);
  if (!l || l.fim) return void (await nega("Essa luta já acabou.")), true;
  if (!lutadorDe(l, u)) return void (await nega("Você não está nessa luta.")), true;

  // Da arena (pública) abre uma efêmera nova; de dentro do painel, troca no lugar. O desenho do mapa leva um tempo: responde antes.
  if (i.message.flags.has(MessageFlags.Ephemeral)) await i.deferUpdate();
  else await i.deferReply({ flags: MessageFlags.Ephemeral });
  const mostrar = (p: Payload) => i.editReply(edicao(p));
  const painel = async (luta: Luta, av = false, recado: string | null = null) => mostrar(telaDoPainel(luta, u, await desenharArena(i.guild, luta), av, recado));

  if (acao === "j") return void (await painel(l)), true;
  if (acao === "r") {
    await mostrar(cartao(COR.combate, [
      aviso("aviso", l.lutadores.length > 2 ? "Render-se é sair da luta agora (sem nocaute: a vida fica como está); o seu lado segue sem você." : "Render-se é perder a luta agora (sem nocaute: a vida fica como está)."),
      linha(
        botao({ id: `cmb:rr:${l.id}`, rotulo: "Sim, me rendo", emoji: "rp:luta_render", estilo: ButtonStyle.Danger }),
        botao({ id: `cmb:j:${l.id}`, rotulo: "Voltar ao painel", emoji: "↩️" }),
      ),
    ], { efemera: true, modulo: "combate" }));
    return true;
  }

  // ---- Do painel: troca no lugar ----
  let feito: Acao | null = null;
  let avancar = false;
  if (acao === "m") {
    avancar = a2 === "1";
    const s = SETAS[a1 ?? ""];
    if (s && (s.dc || s.dl)) feito = { tipo: avancar ? "avancar" : "andar", dc: s.dc, dl: s.dl };
  } else if (acao === "t") {
    return void (await painel(l, a1 === "1")), true;
  } else if (acao === "a") {
    const eu = lutadorDe(l, u)!;
    const alvo = inimigosDe(l, eu).sort((x, y) => distancia(eu, x) - distancia(eu, y))[0];
    if (alvo) feito = { tipo: "atacar", alvo: alvo.u };
  } else if (acao === "d") feito = { tipo: "defender" };
  else if (acao === "f") feito = { tipo: "fim" };
  else if (acao === "rr") feito = { tipo: "render" };
  else if (acao === "le") feito = { tipo: "levantar" };
  else if (acao === "so") feito = { tipo: "soltar" };
  else if (acao === "w") feito = { tipo: "arma" };
  else if (acao === "pg") feito = { tipo: "pegar" };
  else if (acao === "tc" && i.isStringSelectMenu()) feito = { tipo: "tecnica", id: i.values[0]! };
  else if (acao === "fe" && i.isStringSelectMenu()) feito = { tipo: "feitico", indice: Number(i.values[0]) };
  else if (acao === "p" && i.isStringSelectMenu()) feito = { tipo: "postura", postura: i.values[0] as Postura };

  if (!feito) return void (await painel(l, avancar)), true;
  const m = MAPAS[lugarDoCanal(l.lugar)!.lugar.slug]!;
  // Ler, agir e gravar juntos: dois cliques ao mesmo tempo não agem duas vezes.
  const r = transacao(() => {
    const atual = LUTAS.pegar(l.id);
    if (!atual || atual.fim) return { ok: false as const, erro: "Essa luta já acabou." };
    const res = agir(atual, m, u, feito!, d20, Date.now(), prazoDo(atual.modo));
    if (res.ok) LUTAS.gravar(l.id, { ...atual, ...res.luta });
    return res.ok ? { ok: true as const, luta: { ...atual, ...res.luta }, antes: faltamAgir(atual).map((x) => x.u).join() } : res;
  });
  if (!r.ok) return void (await painel(l, avancar, `🚫 ${r.erro}`)), true;
  const depois = r.luta;
  // Um desenho só: vai ao painel e à arena.
  const png = await desenharArena(i.guild, depois);
  await mostrar(telaDoPainel(depois, u, png, avancar && !lutadorDe(depois, u)!.avancou));
  if (depois.fim) await encerrar(i.guild, depois, png);
  else await atualizarArena(i.guild, depois, faltamAgir(depois).map((x) => x.u).join() !== r.antes, png);
  return true;
}

// ---------------- Rotina (de 15 em 15 s) ----------------

export async function rotinaDasLutas(guild: Guild): Promise<void> {
  const agora = Date.now();
  for (const [id, d] of DESAFIOS.todos()) {
    if (agora < d.ate) continue;
    DESAFIOS.apagar(id);
    const canal = await guild.channels.fetch(d.canal).catch(() => null);
    if (canal?.isSendable() && d.mensagem) {
      const msg = await canal.messages.fetch(d.mensagem).catch(() => null);
      await msg?.edit(edicao(cartao(COR.combate, [texto(`⌛ O desafio de <@${d.de}> para <@${d.para}> expirou sem resposta.`)], { modulo: "combate" }))).catch(() => {});
    }
  }
  // 🧑‍🏫 Aulas entre jogadores: convite sem resposta some; aula sem fechar em 2 h devolve o dinheiro (aulas.ts).
  for (const v of aulasVencidas(agora)) {
    const canal = await guild.channels.fetch(v.aula.canal).catch(() => null);
    const msg = canal?.isSendable() && v.aula.mensagem ? await canal.messages.fetch(v.aula.mensagem).catch(() => null) : null;
    await msg?.edit(edicao(await cartaoDaAula(v.id, v.aula, v.devolveu ? "devolvida" : "expirou", v.devolveu
      ? "A aula não terminou em 2 h: o dinheiro voltou para a conta de quem ia aprender."
      : "O convite expirou sem resposta."))).catch(() => {});
  }
  for (const [, l] of LUTAS.todos()) {
    if (l.fim) { await encerrar(guild, l); continue; }
    if (agora < l.prazo) continue;
    const depois: LutaGuardada = { ...l, ...prazoPerdido(l, agora, prazoDo(l.modo)) };
    LUTAS.gravar(l.id, depois);
    if (depois.fim) await encerrar(guild, depois);
    else await atualizarArena(guild, depois, true);
  }
}

/** A equipe encerra uma luta (sem vencedor; o corpo paga o que já levou). */
export async function encerrarPelaEquipe(guild: Guild, u: string): Promise<Luta | null> {
  const l = lutaDe(u);
  if (!l) return null;
  const fim: LutaGuardada = { ...l, fim: { vencedor: null, motivo: "equipe" } };
  LUTAS.gravar(l.id, fim);
  await encerrar(guild, fim);
  return fim;
}
