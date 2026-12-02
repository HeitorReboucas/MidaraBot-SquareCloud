// ⚔️ A luta no Discord (etapa 6, fase 1; docs/combate/regras-do-combate.md §8 e §9). O motor é o luta.ts; aqui ficam o desafio, a
// ARENA (mensagem pública no canal: o mapa com os tokens, a vida e a mana, de quem é a vez e o que aconteceu), o PAINEL de quem
// joga (efêmero, troca no lugar), a rotina dos prazos e o fim (o corpo paga, o histórico guarda).
//
// IDs: cmb:aceitar|recusar|cancelar:<desafio> ・ cmb:j:<luta> (abre o painel) ・ cmb:m:<luta>:<lado>:<0|1 avançar> ・
// cmb:t:<luta>:<0|1> (liga o 🏃) ・ cmb:a|d|f:<luta> (atacar, defender, passar) ・ cmb:p:<luta> (menu da postura) ・
// cmb:r|rr:<luta> (render-se e confirmar) ・ cmb:le|so:<luta> (levantar, soltar-se) ・ cmb:fe:<luta> (menu do feitiço).

import { randomUUID } from "node:crypto";
import {
  AttachmentBuilder, ButtonStyle, type ChatInputCommandInteraction, type Guild, type Interaction,
} from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import {
  ATAQUE_BASICO, DEFENDER, DIFERENCA_PARA_PREMIO, DISTANCIA_INICIAL, ESFORCO_POR_PA, LUTAS_COM_PREMIO_POR_DIA, PRAZO_AO_VIVO_MS, PRAZO_ASSINCRONO_MS, MAXIMO_POR_LADO, AFINIDADE_DE_LUTAR_JUNTO,
  PRAZO_DO_DESAFIO_MS, manaMaxima, paPorTurno,
} from "../data/combate.ts";
import { ESCOLAS } from "../data/cidades.ts";
import { MAPAS, nomeDaCasa, type MapaDoCanal } from "../data/mapas.ts";
import { lugarDoCanal } from "../mensagens/lugares.ts";
import { COR, aviso, barra, botao, cartao, edicao, imagem, linha, menu, texto, type Payload } from "../ui/container.ts";
import { periodoDa } from "../ui/janela-imagem.ts";
import { desenharMapa, type TokenNoMapa } from "../ui/mapa-imagem.ts";
import { atributoDe } from "./acessorios-dados.ts";
import { horaDeBrasilia } from "./celular/nav.ts";
import { statusDeCombate } from "./combate.ts";
import { ehContaAdmin } from "./conta-admin.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { atividadeEmCurso } from "./dotes.ts";
import { nivelDoPersonagem } from "./estudos.ts";
import { caminhoDaImagem, FICHAS } from "./ficha/dados.ts";
import {
  POSTURAS, agir, choqueDe, comecarLuta, d20, daVez, distancia, faltamAgir, inimigosDe, lutadorDe, podeAgir, posicoesDoGrupo, prazoPerdido,
  type Acao, type Ficha1, type Luta, type Lutador, type ModoDaLuta, type Postura,
} from "./luta.ts";
import { chaveDoCanal, POSICOES } from "./mapa.ts";
import { energiaDe, ferirAgora, gastarAgora, necessidadesDe, vidaDe, vidaMaximaDe } from "./necessidades.ts";
import { iconesDe, tem } from "./luta-efeitos.ts";
import { FORMAS, manaDo, paDo } from "../data/magia.ts";
import { elementoDoDom, feiticosDe, praticar } from "./magia.ts";
import { TECNICAS } from "../data/artes-marciais.ts";
import { marcialDe, praticarTecnicas, tecnicasDe } from "./artes-marciais.ts";
import { EQUIPAMENTOS } from "../data/equipamento.ts";
import { itemPorId } from "../data/itens.ts";
import { depoisDaLuta, equipamentoNaLuta } from "./equipamento.ts";
import { custoDaTecnica } from "./luta-tecnica.ts";
import { aulasVencidas } from "./aulas.ts";
import { estaNaCidade } from "./viagem.ts";
import { somarAfinidade } from "./afinidade.ts";
import { ganharConquistas, registrarAcao } from "./missoes.ts";
import { virarNpc } from "./familia.ts";
import { resetarPessoa } from "./reset.ts";

// ---------------- Dados ----------------

/** A luta aberta (o motor) + o que o Discord precisa: a mensagem da arena, o último aviso de vez e a vida de antes. */
export interface LutaGuardada extends Luta { mensagem: string; aviso?: string; vidaAntes: Record<string, number> }
export const LUTAS = colecao<LutaGuardada>("lutas");

/** O desafio: quem chamou (de) e quem foi chamado (para) lideram os lados; outros entram pelo cartão (até 4 por lado). */
export interface Desafio {
  de: string; para: string; canal: string; lugar: string; mensagem?: string; ate: number; modo?: ModoDaLuta; lados?: [string[], string[]];
  /** ☠️ Até a morte (quem desafiou liga) e quem já disse sim (todos precisam, na tela do desafio). */
  morte?: boolean; simMorte?: string[];
}
const ladosDo = (d: Desafio): [string[], string[]] => d.lados ?? [[d.de], [d.para]];
export const prazoDo = (modo: ModoDaLuta) => (modo === "assincrono" ? PRAZO_ASSINCRONO_MS : PRAZO_AO_VIVO_MS);
export const DESAFIOS = colecao<Desafio>("desafios-de-luta");

/** O resultado de cada luta (coleção protegida): base do anti-farm e, depois, dos torneios e do ranking. */
export interface LutaNoHistorico { lados: [string[], string[]]; vencedor: 0 | 1 | null; motivo: string; lugar: string; em: number; valeu: boolean }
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
function fichaDeLuta(u: string): Ficha1 {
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

/** A imagem do mapa com os lutadores. */
async function imagemDaArena(guild: Guild | null, l: Luta, m: MapaDoCanal, cidade: string, cor: number): Promise<AttachmentBuilder> {
  const tokens: TokenNoMapa[] = [];
  for (const x of l.lutadores) {
    if (x.vida <= 0 && l.fim) continue;
    const f = FICHAS.pegar(x.u);
    tokens.push({ col: x.col, lin: x.lin, nome: x.nome, foto: f ? caminhoDaImagem(f.aparencia) : null, cor: hex(guild ? await corDoUsuario(guild, x.u) : cor) });
  }
  const hora = horaDeBrasilia();
  const png = await desenharMapa({ mapa: m, cidade, periodo: periodoDa(Number(hora.slice(0, 2))), hora, corNumero: cor, tokens, tatico: true });
  return new AttachmentBuilder(png, { name: "arena.webp" });
}

const LADO = ["🔴", "🔵"] as const;

const MOTIVOS: Record<NonNullable<Luta["fim"]>["motivo"], string> = {
  nocaute: "💫 nocaute", rendicao: "🏳️ rendição", prazo: "⌛ dois turnos perdidos", rodadas: "⏱️ fim das rodadas (vence quem tem mais vida)", equipe: "🛡️ encerrada pela equipe",
};

/** A mensagem pública da arena. */
async function telaDaArena(guild: Guild | null, l: Luta): Promise<Payload> {
  const onde = lugarDoCanal(l.lugar)!;
  const m = MAPAS[onde.lugar.slug]!;
  const anexo = await imagemDaArena(guild, l, m, onde.cidade.nome, COR.combate);
  const grupo = l.lutadores.length > 2;
  const linhas = l.lutadores.map((x) =>
    `${grupo ? `${LADO[x.lado]} ` : ""}**${x.nome}** (<@${x.u}>)${x.rendeu ? " ・ 🏳️ fora da luta" : ""} ・ 📍 ${CASA(x)}\n-# ❤️ ${barra(x.vida / x.vidaMax)} ${Math.ceil(x.vida)}/${x.vidaMax} ・ 💧 ${x.mana}/${x.manaMax} ・ ${POSTURAS[x.postura].emoji} ${POSTURAS[x.postura].nome}${x.defendendo ? " ・ 🛡️ defendendo" : ""}${iconesDe(x) ? ` ・ ${iconesDe(x)}` : ""}`);
  const vez = daVez(l);
  const venceram = l.fim && l.fim.vencedor !== null ? l.lutadores.filter((x) => x.lado === l.fim!.vencedor).map((x) => `**${x.nome}**`) : [];
  const estado = l.fim
    ? `## 🏁 Fim da luta\n${l.fim.vencedor === null ? "🤝 **Empate**" : `🏆 ${venceram.join(" e ")} ${venceram.length > 1 ? "venceram" : "venceu"}`} por ${MOTIVOS[l.fim.motivo]}.`
    : l.modo === "assincrono"
      ? `## ⚔️ Rodada ${l.rodada} ・ 🐢 assíncrona\n-# Faltam agir: ${faltamAgir(l).map((x) => `**${x.nome}**`).join(", ")} ・ ⏳ a rodada fecha <t:${Math.ceil(l.prazo / 1000)}:R> (ou quando todos agirem)`
      : `## ⚔️ Rodada ${l.rodada} ・ vez de **${vez.nome}**\n-# ⏳ a vez acaba <t:${Math.ceil(l.prazo / 1000)}:R> ・ ${vez.pa} PA sobrando`;
  return cartao(COR.combate, [
    texto(`${estado}\n-# ${onde.lugar.emoji} ${onde.lugar.titulo}, ${onde.cidade.nome}`),
    imagem("attachment://arena.webp", "A arena"),
    texto(linhas.join("\n")),
    texto(l.log.map((x) => `-# ${x}`).join("\n") || "-# ..."),
    ...(l.fim ? [] : [linha(
      botao({ id: `cmb:j:${l.id}`, rotulo: "Jogar a minha vez", emoji: "🎮", estilo: ButtonStyle.Primary }),
      botao({ id: `cmb:r:${l.id}`, rotulo: "Render-se", emoji: "🏳️" }),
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

/** O painel de quem joga (efêmero). `avancar`: as setas viram o 🏃 Avançar (2 casas por 1 PA). */
function telaDoPainel(l: Luta, u: string, avancar = false, recado: string | null = null): Payload {
  const eu = lutadorDe(l, u)!;
  if (l.fim) return cartao(COR.combate, [aviso("info", "A luta acabou: o resultado está na arena.")], { efemera: true, modulo: "combate" });
  const minhaVez = podeAgir(l, eu);
  const alvo = inimigosDe(l, eu).sort((a, b) => distancia(eu, a) - distancia(eu, b))[0];
  const perto = !!alvo && distancia(eu, alvo) <= 1;
  const sem = (pa: number) => !minhaVez || eu.pa < pa;
  return cartao(COR.combate, [
    texto([
      recado,
      minhaVez
        ? `## 🎮 Sua vez ・ ${eu.pa} PA\n-# ❤️ ${Math.ceil(eu.vida)}/${eu.vidaMax} ・ 💧 ${eu.mana}/${eu.manaMax} ・ 📍 ${CASA(eu)}${iconesDe(eu) ? ` ・ ${iconesDe(eu)}` : ""}${alvo ? ` ・ 🎯 ${alvo.nome} em ${CASA(alvo)} (${distancia(eu, alvo)} casa${distancia(eu, alvo) === 1 ? "" : "s"})` : ""}`
        : l.modo === "assincrono"
          ? `## ✅ Você já agiu nesta rodada\n-# Ela fecha quando todos agirem ou <t:${Math.ceil(l.prazo / 1000)}:R>. Daqui você escolhe a postura de reação ou se rende.`
          : `## ⏳ Vez de ${daVez(l).nome}\n-# Daqui você só escolhe a postura de reação ou se rende. 🔄 atualiza.`,
      minhaVez ? `-# 🚶 andar: 1 PA a casa (difícil e água: 2) ・ 🏃 avançar: ${avancar ? "**LIGADO**, as setas andam 2 casas por 1 PA" : "2 casas por 1 PA, uma vez por turno"}` : null,
    ].filter(Boolean).join("\n")),
    ...[0, 1, 2].map((f) => linha(...Object.entries(SETAS).slice(f * 3, f * 3 + 3).map(([d, s]) =>
      botao({ id: `cmb:m:${l.id}:${d}:${avancar ? 1 : 0}`, rotulo: "", emoji: s.emoji, estilo: d === "x" ? ButtonStyle.Primary : avancar ? ButtonStyle.Success : ButtonStyle.Secondary, desativado: d !== "x" && sem(1) })))),
    linha(
      botao({ id: `cmb:a:${l.id}`, rotulo: `Atacar (${ATAQUE_BASICO.pa} PA)`, emoji: "👊", estilo: ButtonStyle.Danger, desativado: sem(ATAQUE_BASICO.pa) || !perto }),
      botao({ id: `cmb:t:${l.id}:${avancar ? 0 : 1}`, rotulo: avancar ? "Andar normal" : "Avançar", emoji: "🏃", desativado: !minhaVez || eu.avancou }),
      botao({ id: `cmb:d:${l.id}`, rotulo: `Defender (${DEFENDER.pa} PA)`, emoji: "🛡️", desativado: sem(DEFENDER.pa) || eu.defendendo }),
      botao({ id: `cmb:f:${l.id}`, rotulo: "Passar a vez", emoji: "⏭️", desativado: !minhaVez }),
    ),
    ...(armaDe(eu) || tem(eu, "desarmado") ? [linha(
      ...(armaDe(eu) ? [botao({ id: `cmb:w:${l.id}`, rotulo: `${itemPorId(eu.equip!.arma)!.nome} (${armaDe(eu)!.pa! + (choqueDe(eu) ? 1 : 0)} PA)`, emoji: "🗡️", estilo: ButtonStyle.Danger, desativado: sem(armaDe(eu)!.pa! + (choqueDe(eu) ? 1 : 0)) || tem(eu, "desarmado") })] : []),
      ...(tem(eu, "desarmado") ? [botao({ id: `cmb:pg:${l.id}`, rotulo: "Pegar a arma (1 PA)", emoji: "🤲", desativado: sem(1) })] : []),
    )] : []),
    ...(tem(eu, "derrubado") || tem(eu, "agarrado") ? [linha(
      ...(tem(eu, "derrubado") ? [botao({ id: `cmb:le:${l.id}`, rotulo: "Levantar (1 PA)", emoji: "⬆️", desativado: sem(1) })] : []),
      ...(tem(eu, "agarrado") ? [botao({ id: `cmb:so:${l.id}`, rotulo: "Soltar-se (1 PA)", emoji: "🤼", desativado: sem(1) })] : []),
    )] : []),
    ...(minhaVez && eu.tecnicas?.length ? [menu(`cmb:tc:${l.id}`, "🥋 Usar técnica", eu.tecnicas.filter((x) => TECNICAS[x.id]).map((x) => {
      const t = TECNICAS[x.id]!, pa = custoDaTecnica(eu, x.id);
      return {
        valor: x.id, rotulo: x.nome ?? t.nome, emoji: t.emoji,
        descricao: `${pa} PA${t.base ? ` ・ base ${t.base}` : ""} ・ ${t.efeito}${eu.pa < pa ? " ・ falta PA" : ""}`.slice(0, 100),
      };
    }))] : []),
    ...(minhaVez && eu.feiticos?.length ? [menu(`cmb:fe:${l.id}`, "✨ Lançar feitiço", eu.feiticos.map((f, n) => ({
      valor: String(n), rotulo: f.nome.slice(0, 100), emoji: FORMAS[f.forma].emoji,
      descricao: `${paDo(f)} PA ・ ${manaDo(f, eu.afinidade)} mana${eu.pa < paDo(f) || eu.mana < manaDo(f, eu.afinidade) ? " ・ falta PA ou mana" : ""}`,
    })))] : []),
    menu(`cmb:p:${l.id}`, "Postura de reação", (Object.keys(POSTURAS) as Postura[]).map((p) => ({
      valor: p, rotulo: POSTURAS[p].nome, emoji: POSTURAS[p].emoji, descricao: POSTURAS[p].como.slice(0, 100), padrao: eu.postura === p,
    }))),
  ], { efemera: true, modulo: "combate" });
}

// ---------------- Arena: redesenhar e avisar a vez ----------------

async function atualizarArena(guild: Guild, l: LutaGuardada, avisarVez: boolean): Promise<void> {
  const canal = await guild.channels.fetch(l.canal).catch(() => null);
  if (!canal?.isSendable()) return;
  const msg = await canal.messages.fetch(l.mensagem).catch(() => null);
  await msg?.edit(edicao(await telaDaArena(guild, l))).catch((e) => console.error("Arena:", e));
  if (!avisarVez && !l.fim) return;
  // O aviso da vez anterior sai; um novo marca quem joga agora (a edição da arena não notifica ninguém).
  if (l.aviso) await canal.messages.delete(l.aviso).catch(() => {});
  if (l.fim) return;
  const vez = faltamAgir(l).map((x) => x.u);
  const nova = await canal.send({ ...cartao(COR.combate, [texto(`🎯 ${vez.map((x) => `<@${x}>`).join(" ")}, ${l.modo === "assincrono" ? `rodada ${l.rodada} da luta: joguem a sua vez` : "é a sua vez na luta"}! ⏳ <t:${Math.ceil(l.prazo / 1000)}:R>`)]), allowedMentions: { users: vez } }).catch(() => null);
  if (nova) LUTAS.gravar(l.id, { ...(LUTAS.pegar(l.id) ?? l), aviso: nova.id });
}

/** O fim: o corpo paga (o dano da luta e o esforço), o histórico guarda e a luta sai da lista das abertas. */
async function encerrar(guild: Guild, l: LutaGuardada): Promise<void> {
  const agora = Date.now();
  for (const x of l.lutadores) {
    ferirAgora(x.u, (l.vidaAntes[x.u] ?? x.vidaMax) - x.vida, agora);
    if (x.gastos) gastarAgora(x.u, x.gastos * ESFORCO_POR_PA, agora);
  }
  const lados: [string[], string[]] = [l.lutadores.filter((x) => x.lado === 0).map((x) => x.u), l.lutadores.filter((x) => x.lado === 1).map((x) => x.u)];
  const valeu = valeOPremio(l, agora);
  HISTORICO.gravar(l.id, { lados, vencedor: l.fim!.vencedor, motivo: l.fim!.motivo, lugar: l.lugar, em: agora, valeu });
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
  await atualizarArena(guild, l, false);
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
    venceu && meus === MAXIMO_POR_LADO && deles === MAXIMO_POR_LADO ? "m_equipe" : null,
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
  for (const a of l.lutadores.filter((x) => x.lado === 0)) for (const b of l.lutadores.filter((x) => x.lado === 1)) {
    const vezes = doDia.filter(([, h]) => h.lados.flat().includes(a.u) && h.lados.flat().includes(b.u)).length;
    if (vezes >= LUTAS_COM_PREMIO_POR_DIA) return false;
  }
  return true;
}

// ---------------- /combate ----------------

/** /combate sem ninguém: a ficha de luta; com `usuario`: desafia essa pessoa aqui. */
/** ⚔️ A ficha de luta (o `/combate` sem ninguém): números, o painel da luta aberta, 📖 Grimório e 🔮 Aprender magia. */
export function telaFichaDeLuta(u: string): Payload | null {
  const f = FICHAS.pegar(u);
  if (!f) return null;
  const fl = fichaDeLuta(u);
  const aberta = lutaDe(u);
  const s = statusDeCombate(u);
  return cartao(COR.combate, [
    texto(`## ⚔️ Ficha de luta de ${f.nome}
-# ❤️ ${Math.ceil(fl.vida)}/${fl.vidaMax} ・ 💧 Mana ${fl.manaMax} ・ ⚡ ${fl.paMax} PA por turno ・ nível ${fl.nivel}`),
    texto(s.map((v) => `${v.emoji} **${v.nome}** ${v.total}`).join(" ・ ")),
    texto(aberta ? "🥊 Você está numa luta agora: o painel abre no botão." : "-# Para desafiar alguém: `/combate usuario` num lugar de RP com mapa (escolas e hotel são zonas seguras). "),
    linha(
      ...(aberta ? [botao({ id: `cmb:j:${aberta.id}`, rotulo: "Abrir o painel", emoji: "🎮", estilo: ButtonStyle.Primary })] : []),
      botao({ id: `perfil:combate:${u}`, rotulo: "Ver o hexágono", emoji: "⚔️" }),
    ),
    linha(
      botao({ id: "art:v", rotulo: `Artes marciais (${fl.tecnicas?.length ?? 0})`, emoji: "🥋" }),
      botao({ id: "mag:g", rotulo: `Grimório (${fl.feiticos?.length ?? 0})`, emoji: "📖" }),
      botao({ id: "mag:a", rotulo: "Aprender magia", emoji: "🔮" }),
      botao({ id: "art:en", rotulo: "Ensinar", emoji: "🧑‍🏫" }),
      botao({ id: "eqp:v", rotulo: "Equipamento", emoji: "🗡️" }),
    ),
  ], { efemera: true, modulo: "combate" });
}

export async function abrirCombate(i: ChatInputCommandInteraction<"cached">): Promise<void> {
  const alvo = i.options.getUser("usuario");
  const u = i.user.id;
  if (!alvo) {
    const tela = telaFichaDeLuta(u);
    await i.reply(tela ?? cartao("aviso", [aviso("bloqueio", "Você ainda não tem personagem aprovado.")], { efemera: true }));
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
  await i.reply({ ...cartaoDoDesafio(id, d), allowedMentions: { users: [alvo.id] } });
  const msg = await i.fetchReply().catch(() => null);
  if (msg) DESAFIOS.gravar(id, { ...d, mensagem: msg.id });
}

/** O cartão do desafio: os dois lados (até 4), o modo e quem pode fazer o quê. */
function cartaoDoDesafio(id: string, d: Desafio): Payload {
  const onde = lugarDoCanal(d.lugar);
  const [a, b] = ladosDo(d);
  const nome = (x: string) => `**${FICHAS.pegar(x)?.nome ?? "?"}** (<@${x}>)`;
  const modo = d.modo ?? "vivo";
  return cartao(COR.combate, [
    texto(`## ⚔️ Desafio!
${nome(d.de)} desafiou ${nome(d.para)} para uma luta aqui${onde ? `, em ${onde.lugar.emoji} ${onde.lugar.titulo}` : ""}.
${LADO[0]} ${a.map(nome).join(", ")}
${LADO[1]} ${b.map(nome).join(", ")}
-# ${modo === "assincrono" ? `🐢 Assíncrona: todos agem na mesma rodada, que fecha em até ${PRAZO_ASSINCRONO_MS / 3_600_000} h` : `⚡ Ao vivo: ${PRAZO_AO_VIVO_MS / 1000} s por vez`} ・ até ${MAXIMO_POR_LADO} de cada lado (quem está na cidade entra pelos botões). Perder = nocaute (💫 inconsciente até se curar), nunca morte. A vida da luta é a do corpo.
-# ⏳ Responda <t:${Math.ceil(d.ate / 1000)}:R>. Recusar é sempre livre; quem desafiou escolhe o modo.`),
    ...(d.morte ? [aviso("aviso", `☠️ **ATÉ A MORTE.** Quem cair (vida 0) MORRE: o personagem vira NPC na árvore e a ficha some (como um reset; o que foi pago com Onyra fica na conta). Rendição não mata. Todos precisam dizer sim aqui.
Sim: ${ladosDo(d).flat().map((x) => `${(d.simMorte ?? []).includes(x) ? "✅" : "⏳"} <@${x}>`).join(" ")}`)] : []),
    linha(
      botao({ id: `cmb:aceitar:${id}`, rotulo: "Aceitar", emoji: "⚔️", estilo: ButtonStyle.Success }),
      botao({ id: `cmb:recusar:${id}`, rotulo: "Recusar", emoji: "🙅" }),
      botao({ id: `cmb:cancelar:${id}`, rotulo: "Cancelar", emoji: "✖️" }),
      botao({ id: `cmb:modo:${id}`, rotulo: modo === "assincrono" ? "Mudar para ao vivo" : "Mudar para assíncrona", emoji: modo === "assincrono" ? "⚡" : "🐢" }),
    ),
    linha(
      botao({ id: `cmb:entrar:${id}:0`, rotulo: `Entrar no lado de ${FICHAS.pegar(d.de)?.nome ?? "quem desafiou"}`.slice(0, 80), emoji: LADO[0], desativado: a.length >= MAXIMO_POR_LADO }),
      botao({ id: `cmb:entrar:${id}:1`, rotulo: `Entrar no lado de ${FICHAS.pegar(d.para)?.nome ?? "quem foi desafiado"}`.slice(0, 80), emoji: LADO[1], desativado: b.length >= MAXIMO_POR_LADO }),
      botao({ id: `cmb:sair:${id}`, rotulo: "Sair", emoji: "🚪" }),
      botao({ id: `cmb:morte:${id}`, rotulo: d.morte ? "Tirar o até a morte" : "Até a morte", emoji: "☠️", estilo: d.morte ? ButtonStyle.Secondary : ButtonStyle.Danger }),
      ...(d.morte ? [botao({ id: `cmb:sim:${id}`, rotulo: "Aceito até a morte", emoji: "☠️", estilo: ButtonStyle.Danger })] : []),
    ),
  ], { modulo: "combate" });
}

// ---------------- Botões ----------------

export async function tratarLuta(i: Interaction): Promise<boolean> {
  if (!(i.isButton() || i.isStringSelectMenu()) || !i.customId.startsWith("cmb:") || !i.inCachedGuild()) return false;
  const [, acao, id, a1, a2] = i.customId.split(":");
  const u = i.user.id;
  const nega = (frase: string) => i.reply(cartao("aviso", [aviso("bloqueio", frase)], { efemera: true }));

  // ---- Desafio: entrar num lado, sair e o modo (o cartão se redesenha) ----
  if (acao === "entrar" || acao === "sair" || acao === "modo" || acao === "morte" || acao === "sim") {
    const d = DESAFIOS.pegar(id!);
    if (!d) return void (await nega("Esse desafio já foi respondido ou expirou.")), true;
    const lados = ladosDo(d).map((x) => [...x]) as [string[], string[]];
    if (acao === "modo") {
      if (u !== d.de) return void (await nega("Só quem desafiou escolhe o modo.")), true;
      d.modo = d.modo === "assincrono" ? "vivo" : "assincrono";
    } else if (acao === "morte") {
      if (u !== d.de) return void (await nega("Só quem desafiou liga ou tira o até a morte.")), true;
      d.morte = !d.morte;
      d.simMorte = d.morte ? [u] : [];
    } else if (acao === "sim") {
      if (!d.morte) return void (await nega("Esse desafio não é até a morte.")), true;
      if (!lados.flat().includes(u)) return void (await nega("Você não está nesse desafio.")), true;
      d.simMorte = [...new Set([...(d.simMorte ?? []), u])];
    } else if (acao === "sair") {
      if (u === d.de || u === d.para) return void (await nega("Quem lidera um lado cancela ou recusa o desafio.")), true;
      if (!lados.flat().includes(u)) return void (await nega("Você não está nesse desafio.")), true;
      for (const x of lados) x.splice(x.indexOf(u), x.includes(u) ? 1 : 0);
    } else {
      const lado = a1 === "1" ? 1 : 0;
      if (lados.flat().includes(u)) return void (await nega("Você já está nesse desafio (🚪 Sair para trocar de lado).")), true;
      if (lados[lado].length >= MAXIMO_POR_LADO) return void (await nega(`Esse lado já tem ${MAXIMO_POR_LADO}.`)), true;
      if (desafioDe(u)) return void (await nega("Você já está em outro desafio.")), true;
      const onde = lugarDoCanal(d.lugar);
      const nao = onde ? naoPodeLutar(u, onde.cidade.chave, true) : "Esse lugar não tem mais mapa.";
      if (nao) return void (await nega(nao)), true;
      lados[lado].push(u);
    }
    const novo: Desafio = { ...d, lados };
    DESAFIOS.gravar(id!, novo);
    await i.update(edicao(cartaoDoDesafio(id!, novo)));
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
    const ids = ladosDo(d);
    // ☠️ Até a morte: o "Aceitar" vale como o sim de quem foi desafiado; os outros precisam ter dito sim no cartão.
    const faltaSim = d.morte ? ids.flat().filter((x) => x !== u && !(d.simMorte ?? []).includes(x)) : [];
    if (faltaSim.length) return void (await nega(`☠️ Até a morte: falta o sim de ${faltaSim.map((x) => `<@${x}>`).join(", ")}.`)), true;
    const problema = !onde || !m ? "Esse lugar não tem mais mapa." : ids.flat().map((x) => naoPodeLutar(x, onde.cidade.chave, x === u)).find(Boolean) ?? null;
    if (problema) return void (await nega(problema)), true;
    const guardada = POSICOES.pegar(d.de);
    const pos = posicoesDoGrupo(m!, DISTANCIA_INICIAL, guardada?.chave === d.lugar ? guardada : null, [ids[0].length, ids[1].length]);
    if (!pos) return void (await nega("Não achei espaço livre no mapa para a luta.")), true;
    await i.deferUpdate();
    const agora = Date.now();
    const modo = d.modo ?? "vivo";
    const lados: [Ficha1[], Ficha1[]] = [ids[0].map(fichaDeLuta), ids[1].map(fichaDeLuta)];
    const luta = comecarLuta({ id: id!, canal: d.canal, lugar: d.lugar, modo, ...(d.morte ? { morte: true } : {}) }, lados, pos, d20, agora, prazoDo(modo));
    const l: LutaGuardada = { ...luta, mensagem: i.message.id, vidaAntes: Object.fromEntries(lados.flat().map((x) => [x.u, x.vida])) };
    DESAFIOS.apagar(id!);
    LUTAS.gravar(l.id, l);
    await atualizarArena(i.guild, l, true);
    return true;
  }

  const l = LUTAS.pegar(id!);
  if (!l || l.fim) return void (await nega("Essa luta já acabou.")), true;
  if (!lutadorDe(l, u)) return void (await nega("Você não está nessa luta.")), true;

  // ---- Da arena (mensagem pública): abre o painel ou pede para confirmar a rendição ----
  if (acao === "j") { await i.reply(telaDoPainel(l, u)); return true; }
  if (acao === "r") {
    await i.reply(cartao(COR.combate, [
      aviso("aviso", l.lutadores.length > 2 ? "Render-se é sair da luta agora (sem nocaute: a vida fica como está); o seu lado segue sem você." : "Render-se é perder a luta agora (sem nocaute: a vida fica como está)."),
      linha(botao({ id: `cmb:rr:${l.id}`, rotulo: "Sim, me rendo", emoji: "🏳️", estilo: ButtonStyle.Danger })),
    ], { efemera: true, modulo: "combate" }));
    return true;
  }

  // ---- Do painel (efêmero): troca no lugar ----
  let feito: Acao | null = null;
  let avancar = false;
  if (acao === "m") {
    avancar = a2 === "1";
    const s = SETAS[a1 ?? ""];
    if (s && (s.dc || s.dl)) feito = { tipo: avancar ? "avancar" : "andar", dc: s.dc, dl: s.dl };
  } else if (acao === "t") {
    await i.update(edicao(telaDoPainel(l, u, a1 === "1")));
    return true;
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

  if (!feito) { await i.update(edicao(telaDoPainel(l, u, avancar))); return true; }
  const m = MAPAS[lugarDoCanal(l.lugar)!.lugar.slug]!;
  // Ler, agir e gravar juntos: dois cliques ao mesmo tempo não agem duas vezes.
  const r = transacao(() => {
    const atual = LUTAS.pegar(l.id);
    if (!atual || atual.fim) return { ok: false as const, erro: "Essa luta já acabou." };
    const res = agir(atual, m, u, feito!, d20, Date.now(), prazoDo(atual.modo));
    if (res.ok) LUTAS.gravar(l.id, { ...atual, ...res.luta });
    return res.ok ? { ok: true as const, luta: { ...atual, ...res.luta }, antes: faltamAgir(atual).map((x) => x.u).join() } : res;
  });
  if (!r.ok) { await i.update(edicao(telaDoPainel(l, u, avancar, `🚫 ${r.erro}`))); return true; }
  const depois = r.luta;
  await i.update(edicao(telaDoPainel(depois, u, avancar && !lutadorDe(depois, u)!.avancou)));
  if (depois.fim) await encerrar(i.guild, depois);
  else await atualizarArena(i.guild, depois, faltamAgir(depois).map((x) => x.u).join() !== r.antes);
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
    await msg?.edit(edicao(cartao(COR.combate, [texto(v.devolveu
      ? `⌛ A aula de <@${v.aula.professor}> para <@${v.aula.aluno}> não terminou em 2 h: o dinheiro voltou para a conta do aluno.`
      : `⌛ O convite de aula de <@${v.aula.professor}> para <@${v.aula.aluno}> expirou.`)], { modulo: "combate" }))).catch(() => {});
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
