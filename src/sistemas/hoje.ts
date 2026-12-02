// 📅 HOJE (pedido do dono, 26/11/2026): uma tela com tudo o que dá para fazer ou o que vence, juntando os sistemas, com
// atalho para cada coisa; as MISSÕES do dia e da semana (resgate), as CONQUISTAS, o 🍙 COMER RÁPIDO e o RESUMO DO DIA
// opcional por DM (desligado por padrão: notificação continua no celular; quem liga recebe uma DM por dia com o que venceu).
// Abre pelo /perfil e pela tela inicial do /celular.
//
// A tela é uma IMAGEM (src/ui/hoje-imagem.ts, pedido do dono 27/11/2026): agenda e missões; botões embaixo. SEM corpo e atributos:
// já estão no /perfil (o que está no perfil não se repete; seção 9 do CLAUDE.md). As conquistas abrem no 🏅.
// O 🎁 Resgatar põe em cima dela o BAÚ abrindo com o XP, os Mi-Yens e a Onyra do resgate (src/ui/recompensa-imagem.ts).
// IDs (o último pedaço é a ORIGEM: p = /perfil, c = celular; sem ele, perfil): hoje:ver:<o> | hoje:comer:<o> |
//      hoje:resgatar:<d|s>:<missão>:<o> | hoje:conquistas:<o> | hoje:grupo:<o> (menu: um grupo de conquistas, valor = n)
//      hoje:aviso:<o> (liga/desliga o resumo) | hoje:sorteio:<o> (Filho da Fortuna: o outro sorteio do dia)
//      hoje:trocar:<o> (menu do Planejador: a missão do dia que sai, valor = id)
// Do perfil, a última linha tem "↩️ Perfil"; do celular, a navegação dele (🏠 Início).

import { AttachmentBuilder, ButtonStyle, type Client, type Interaction, type MessageComponentInteraction } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { itemPorId } from "../data/itens.ts";
import { aviso, botao, cartao, edicao, imagem, linha, menu, texto, type Payload, type TipoAviso } from "../ui/container.ts";
import { desenharConquistas, desenharGrupoDeConquistas, desenharHoje, type MissaoNoPainel } from "../ui/hoje-imagem.ts";
import { desenharRecompensa, type Recompensa } from "../ui/recompensa-imagem.ts";
import { botaoDoPerfil } from "./perfil.ts";
import { navegacao } from "./celular/nav.ts";
import { lista } from "../ui/enfeites.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { semLuz } from "./casa-efeitos.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { mover, saldoDe } from "./economia.ts";
import { emprestimoDe } from "./emprestimos.ts";
import { empregoDe } from "./empregos.ts";
import { aulasHoje, limiteDeAulas } from "./estudos.ts";
import { matriculaAtiva } from "./estudos-dados.ts";
import { FICHAS } from "./ficha/dados.ts";
import {
  CONQUISTAS_LISTA, GRUPOS_DE_CONQUISTA, MISSAO_DO_TETO, ONYRA_DA_MISSAO, conferirConquistas, conquistasDe, contagemDaVida, ienesDaMissao, marcarResgate, missoesDe,
  podeTrocarMissao, sorteioDasMissoes, trocarMissao, trocarSorteio, type MissaoAgora, type Pode,
} from "./missoes.ts";
import { somarOnyra } from "./onyra.ts";
import { consumiveisDe, consumirUm, ienes, mochilaDe, resultadoDoConsumo, type Consumido } from "./mochila.ts";
import { fatorDoImpulso } from "./impulsos.ts";
import { MORADIAS_, moraEm } from "./moradia.ts";
import { necessidadesDe } from "./necessidades.ts";
import { PROGRESSO, nivelDe, progressoDe, sincronizarCargosDoNivel } from "./progresso.ts";
import { tierDe } from "./celular/dados.ts";
import { conferirMarcos } from "./marcos.ts";

/** `premio`: o resgate de uma missão (vira a imagem do 🎁 baú abrindo em cima do Hoje, src/ui/recompensa-imagem.ts). */
type Recado = { tipo: TipoAviso; frase: string; premio?: Recompensa };
const data = (ms: number) => new Date(ms).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** O que a pessoa consegue fazer (as missões saem só entre essas). */
export function podeDe(u: string): Pode {
  const casas = MORADIAS_.todos().map(([, m]) => m).filter((m) => moraEm(u, m));
  return { emprego: !!empregoDe(u) || !!empregoDe(u, "meio"), estudo: !!matriculaAtiva(u), cozinha: casas.length > 0, celular: tierDe(u) >= 2, luta: (contagemDaVida(u).luta ?? 0) > 0 };
}

/** As linhas "o que fazer / o que vence" (a tela e o resumo por DM usam). `urgente` = algo vencido ou parado. */
export function pendencias(u: string, agora = Date.now()): { linhas: string[]; urgentes: string[] } {
  const linhas: string[] = [];
  const urgentes: string[] = [];
  const dia = hojeEmBrasilia(new Date(agora)).chave;
  for (const v of ["principal", "meio"] as const) {
    const emp = empregoDe(u, v);
    if (!emp) continue;
    const nome = v === "meio" ? "meio período" : "trabalho";
    linhas.push(emp.turno ? `🕐 Em turno (${nome}): escreva o RP no canal da empresa` : emp.diaDoTurno === dia ? `✅ Turno de hoje feito (${nome})` : `💼 Turno disponível (${nome}): bata o ponto no MiJobs`);
  }
  const mat = matriculaAtiva(u);
  if (mat) {
    const feitas = aulasHoje(mat, agora);
    const limite = limiteDeAulas(u);
    linhas.push(mat.aula ? "📚 Em aula: escreva o RP na escola" : feitas >= limite ? "✅ Aulas de hoje feitas" : `📚 ${limite - feitas} aula(s) disponível(is) hoje (MiJobs → 🎓 Estudos)`);
  }
  const emp = emprestimoDe(u);
  if (emp?.vencido) urgentes.push(`⚠️ Parcela do empréstimo vencida: ${ienes(emp.vencido)} (nome sujo; o salário vai para a dívida)`);
  else if (emp) linhas.push(`💸 Próxima parcela: ${ienes(Math.min(emp.parcela, emp.restante))} em ${data(emp.proxima)}`);
  for (const [, m] of MORADIAS_.todos()) {
    if (!moraEm(u, m)) continue;
    if (semLuz(m)) urgentes.push(`⚠️ Casa sem luz e água: contas atrasadas (${ienes(m.devendo ?? 0)})`);
    if (m.obra) linhas.push(m.obra.ate <= agora ? "🏗️ Obra pronta: confira no MiHome" : `🏗️ Obra até ${data(m.obra.ate)}`);
  }
  const n = necessidadesDe(u, agora);
  if (n.fome < 25 || n.sede < 25) urgentes.push("🍙 Fome ou sede baixa: use 🍙 Consumo rápido");
  return { linhas, urgentes };
}

/** De onde a tela Hoje foi aberta: p = /perfil, c = celular (muda só a última linha: ↩️ Perfil ou 🏠 Início). */
export type OrigemDoHoje = "p" | "c";
const origemDe = (x: string | undefined): OrigemDoHoje => (x === "c" ? "c" : "p");
/** A última linha: volta para o perfil ou a navegação do celular. */
const voltar = (o: OrigemDoHoje, ...extras: ReturnType<typeof botao>[]) => (o === "c" ? navegacao(null, ...extras) : linha(...extras, botaoDoPerfil()));

const naImagem = (u: string) => (m: MissaoAgora): MissaoNoPainel => ({
  emoji: m.emoji, texto: m.texto, feito: m.feito, meta: m.meta, premio: [m.xp ? `+${m.xp} XP` : null, m.ienes ? ienes(ienesDaMissao(u, m)) : null, `${m.onyra ?? ONYRA_DA_MISSAO[m.periodo]} Onyra`].filter(Boolean).join(" ・ "),
  estado: m.resgatada ? "resgatada" : m.pronta ? "pronta" : "andando",
});

export async function telaHoje(u: string, cor: number, recado?: Recado, agora = Date.now(), o: OrigemDoHoje = "p"): Promise<Payload> {
  const f = FICHAS.pegar(u);
  if (!f) return cartao("aviso", [aviso("info", "Você ainda não tem ficha aprovada.")], { efemera: true });
  const novas = [...conferirConquistas(u, nivelDe(progressoDe(u).xp).nivel, agora), ...conferirMarcos(u, agora)];
  const p = pendencias(u, agora);
  const missoes = missoesDe(u, podeDe(u), agora);
  const prontas = missoes.filter((m) => m.pronta && !m.resgatada);
  // Destino e Dotes: o Filho da Fortuna escolhe entre 2 sorteios; o Planejador troca 1 missão do dia (a do teto não).
  const sorteio = sorteioDasMissoes(u, podeDe(u), agora);
  const trocaveis = podeTrocarMissao(u, agora) ? missoes.filter((m) => m.periodo === "d" && m.id !== MISSAO_DO_TETO.id && !m.resgatada) : [];
  const ligado = !!AVISOS.pegar(u)?.ligado;
  const comidas = consumiveisDe(mochilaDe(u)).length > 0;
  const minhas = conquistasDe(u);
  // A imagem (src/ui/hoje-imagem.ts) mostra agenda, corpo, missões e conquistas: o texto não repete.
  const png = await desenharHoje(cor, {
    titulo: `Hoje, ${f.nome}`, data: data(agora),
    urgentes: p.urgentes, agenda: p.linhas, vazio: "🌸 Nada marcado. Que tal um RP na cidade?",
    dia: missoes.filter((m) => m.periodo === "d").map(naImagem(u)),
    semana: missoes.filter((m) => m.periodo === "s").map(naImagem(u)),
    conquistas: { tem: minhas.length, de: CONQUISTAS_LISTA.length },
  });
  const resumo = [...p.urgentes, ...p.linhas, ...missoes.map((m) => `${m.texto} ${m.feito}/${m.meta}`)].join("; ");
  // Resgatou uma missão: o 🎁 baú abrindo em cima (no lugar do aviso; se o desenho falhar, o aviso volta).
  const bau = recado?.premio ? await desenharRecompensa(cor, recado.premio).catch((e) => (console.error("Recompensa:", e), null)) : null;
  const anexos = [new AttachmentBuilder(png, { name: "hoje.webp" }), ...(bau ? [new AttachmentBuilder(bau, { name: "recompensa.webp" })] : [])];
  return cartao(cor, [
    bau ? imagem("attachment://recompensa.webp", recado!.frase.replace(/\*\*/g, "")) : null,
    imagem("attachment://hoje.webp", `Hoje: ${resumo}`.slice(0, 1000)),
    recado && !bau ? aviso(recado.tipo, recado.frase) : null,
    novas.length ? aviso("sucesso", `Conquista nova: ${novas.map((c) => `${c.emoji} **${c.nome}**`).join(", ")}!`) : null,
    prontas.length ? linha(...prontas.slice(0, 5).map((m) => botao({ id: `hoje:resgatar:${m.periodo}:${m.id}:${o}`, rotulo: `Resgatar: ${m.texto.slice(0, 40)}`, emoji: "🎁", estilo: ButtonStyle.Success }))) : null,
    trocaveis.length ? menu(`hoje:trocar:${o}`, "🗓️ Trocar uma missão do dia (1 por dia)", trocaveis.map((m) => ({ valor: m.id, rotulo: m.texto.slice(0, 100), emoji: m.emoji, descricao: `${m.feito}/${m.meta} ・ sai e entra outra sorteada` }))) : null,
    sorteio?.podeTrocar ? linha(botao({ id: `hoje:sorteio:${o}`, rotulo: `Usar o ${sorteio.atual === 1 ? "2º" : "1º"} sorteio do dia`, emoji: "🎲" })) : null,
    linha(
      botao({ id: `hoje:comer:${o}`, rotulo: "Consumo rápido", emoji: "🍙", estilo: ButtonStyle.Primary, desativado: !comidas }),
      botao({ id: `hoje:conquistas:${o}`, rotulo: `Conquistas (${minhas.length}/${CONQUISTAS_LISTA.length})`, emoji: "🏅" }),
      botao({ id: `hoje:aviso:${o}`, rotulo: ligado ? "Resumo por DM: ligado" : "Resumo por DM: desligado", emoji: ligado ? "🔔" : "🔕" }),
    ),
    voltar(o, botao({ id: `hoje:ver:${o}`, rotulo: "Atualizar", emoji: "🔄" })),
  ], { anexos, efemera: true, modulo: "perfil" });
}

/** O menu dos grupos de conquistas (na visão geral e em cada grupo). */
function menuDosGrupos(u: string, o: OrigemDoHoje, atual?: number) {
  const tem = new Set(conquistasDe(u).map((c) => c.id));
  return menu(`hoje:grupo:${o}`, "📖 Ver um grupo: como ganhar cada conquista", GRUPOS_DE_CONQUISTA.map((g, n) => {
    const doGrupo = CONQUISTAS_LISTA.filter(g.de);
    const ganhas = doGrupo.filter((c) => tem.has(c.id)).length;
    return { valor: String(n), rotulo: `${g.nome} (${ganhas}/${doGrupo.length})`, emoji: g.emoji, descricao: n === atual ? "aberto agora" : undefined };
  }).slice(0, 25));
}
const voltarDasConquistas = (o: OrigemDoHoje, ...extras: ReturnType<typeof botao>[]) =>
  o === "c" ? navegacao({ id: `hoje:ver:${o}`, rotulo: "Hoje" }, ...extras) : linha(...extras, botao({ id: `hoje:ver:${o}`, rotulo: "Hoje", emoji: "📅" }), botaoDoPerfil());

/** 🏅 Visão geral (imagem): um cartão por grupo com os selos; o menu abre um grupo com como ganhar cada uma. */
export async function telaConquistas(u: string, cor: number, o: OrigemDoHoje = "p"): Promise<Payload> {
  const tem = new Set(conquistasDe(u).map((c) => c.id));
  const png = await desenharConquistas(cor, {
    titulo: "Conquistas", sub: "cada uma dá Onyra (a moeda do /premium) uma vez ・ abra um grupo no menu para ver como ganhar", tem: tem.size, de: CONQUISTAS_LISTA.length,
    grupos: GRUPOS_DE_CONQUISTA.map((g) => ({ emoji: g.emoji, nome: g.nome, selos: CONQUISTAS_LISTA.filter(g.de).map((c) => ({ emoji: c.emoji, tem: tem.has(c.id) })) })),
  });
  return cartao(cor, [
    imagem("attachment://conquistas.webp", `Conquistas: ${tem.size} de ${CONQUISTAS_LISTA.length}`),
    menuDosGrupos(u, o),
    voltarDasConquistas(o),
  ], { anexos: [new AttachmentBuilder(png, { name: "conquistas.webp" })], efemera: true, modulo: "perfil" });
}

/** 🏅 Um grupo (imagem): todas as conquistas dele, com como ganhar, a Onyra e o progresso de cada uma. */
export async function telaGrupoDeConquistas(u: string, cor: number, n: number, o: OrigemDoHoje = "p"): Promise<Payload> {
  const g = GRUPOS_DE_CONQUISTA[n] ?? GRUPOS_DE_CONQUISTA[0]!;
  const tem = new Set(conquistasDe(u).map((c) => c.id));
  const vida = contagemDaVida(u);
  const nivel = nivelDe(progressoDe(u).xp).nivel;
  const lista = CONQUISTAS_LISTA.filter(g.de);
  const png = await desenharGrupoDeConquistas(cor, {
    emoji: g.emoji, nome: g.nome, sub: "como ganhar cada uma ・ a Onyra cai uma vez, quando liga",
    conquistas: lista.map((c) => ({
      emoji: c.emoji, nome: c.nome, como: c.texto, onyra: c.onyra, tem: tem.has(c.id),
      progresso: c.nivel ? { feito: Math.min(nivel, c.nivel), meta: c.nivel } : c.acao ? { feito: Math.min(vida[c.acao] ?? 0, c.meta), meta: c.meta } : null,
    })),
  });
  return cartao(cor, [
    imagem("attachment://conquistas.webp", `${g.nome}: ${lista.map((c) => `${c.nome} (${c.texto})${tem.has(c.id) ? " ✓" : ""}`).join("; ")}`.slice(0, 1000)),
    menuDosGrupos(u, o, n),
    voltarDasConquistas(o, botao({ id: `hoje:conquistas:${o}`, rotulo: "Todas", emoji: "🏅" })),
  ], { anexos: [new AttachmentBuilder(png, { name: "conquistas.webp" })], efemera: true, modulo: "perfil" });
}

/** 🍙 Consumo rápido: o item da mochila que mais repõe a necessidade mais baixa (fome ou sede). */
export function comerRapido(u: string): Recado & { consumido?: Extract<Consumido, { ok: true }> } {
  const n = necessidadesDe(u);
  const campo = n.sede < n.fome ? "sede" : "fome";
  if (n[campo] >= 90) return { tipo: "info", frase: "Você está bem alimentado(a) e hidratado(a)." };
  const melhor = consumiveisDe(mochilaDe(u))
    .map((x) => ({ x, c: itemPorId(x.id)! }))
    .filter(({ c }) => (c[campo] ?? 0) > 0)
    .sort((a, b) => (b.c[campo] ?? 0) - (a.c[campo] ?? 0))[0];
  if (!melhor) return { tipo: "erro", frase: `Nada na mochila que mate a ${campo}. Passe numa loja!` };
  const r = consumirUm(u, melhor.x.nome);
  return r.ok ? { tipo: "sucesso", frase: r.frase, consumido: r } : { tipo: "erro", frase: r.erro };
}

/** Paga o resgate: XP no progresso e Mi-Yens da reserva (se a reserva tiver). */
export function resgatar(u: string, periodo: string, id: string, pode: Pode = podeDe(u)): Recado {
  const m = missoesDe(u, pode).find((x) => x.periodo === periodo && x.id === id);
  if (!m) return { tipo: "erro", frase: "Essa missão não é mais sua." };
  // Marcar e pagar juntos: dois cliques não pagam duas vezes, e um erro não deixa marcada sem pagar.
  return transacao(() => {
    if (!marcarResgate(u, m)) return { tipo: "erro" as const, frase: "Essa missão não está pronta ou já foi resgatada." };
    const p = progressoDe(u);
    const xp = m.xp * fatorDoImpulso(u, "xp");
    // Abençoado pela Fortuna: +10% (da reserva); o Bilhete 2× dobra por cima. Sem reserva para tudo, cai o que der.
    const base = ienesDaMissao(u, m);
    const cheio = base * fatorDoImpulso(u, "ienes");
    PROGRESSO.gravar(u, { ...p, xp: p.xp + xp });
    const din = [cheio, base, m.ienes].find((v) => saldoDe("mibank") >= v) ?? 0;
    if (din) mover("mibank", `banco:${u}`, din, "missao", `Missão: ${m.texto}`);
    const onyra = m.onyra ?? ONYRA_DA_MISSAO[m.periodo];
    somarOnyra(u, onyra);
    const premio: Recompensa = {
      titulo: `Missão ${m.periodo === "s" ? "da semana" : "do dia"} cumprida!`,
      missao: { emoji: m.emoji, texto: m.texto },
      premios: [
        ...(xp ? [{ emoji: "🌟", valor: `+${xp}`, rotulo: "XP" }] : []),
        ...(din ? [{ emoji: "💴", valor: ienes(din), rotulo: "na conta" }] : []),
        { emoji: "💎", valor: `+${onyra}`, rotulo: "Onyra" },
      ],
      ...(m.ienes && !din ? { nota: "A reserva do MiBank estava vazia: sem Mi-Yens desta vez." } : {}),
    };
    return { tipo: "sucesso" as const, frase: `Missão cumprida! ${[xp ? `+${xp} XP` : null, din ? `${ienes(din)} na conta` : null, `💎 ${onyra} Onyra`].filter(Boolean).join(", ")}.`, premio };
  });
}

// ---------------- Resumo do dia por DM (opcional) ----------------

const AVISOS = colecao<{ ligado: boolean; ultimo?: string }>("avisos-diarios");
/** A partir desta hora (Brasília) sai o resumo do dia. */
export const HORA_DO_RESUMO = 10;

/** Rotina: uma DM por dia para quem ligou, só se houver algo vencido ou pendente. */
export async function enviarResumos(client: Client, agora = Date.now()): Promise<number> {
  const hora = new Date(agora - 3 * 60 * 60 * 1000).getUTCHours();
  if (hora < HORA_DO_RESUMO) return 0;
  const dia = hojeEmBrasilia(new Date(agora)).chave;
  let n = 0;
  for (const [u, a] of AVISOS.todos()) {
    if (!a.ligado || a.ultimo === dia || !FICHAS.pegar(u)) continue;
    AVISOS.gravar(u, { ...a, ultimo: dia });
    const p = pendencias(u, agora);
    const prontas = missoesDe(u, podeDe(u), agora).filter((m) => m.pronta && !m.resgatada).length;
    if (!p.urgentes.length && !p.linhas.length && !prontas) continue;
    const msg = cartao(await corDoUsuario(null, u), [
      texto("## 📅 Seu dia em Midara"),
      p.urgentes.length ? aviso("aviso", p.urgentes.join("\n")) : null,
      p.linhas.length ? texto(lista(p.linhas)) : null,
      prontas ? texto(`🎁 ${prontas} missão(ões) pronta(s) para resgatar.`) : null,
      texto("-# Abra o `/perfil` → 📅 Hoje. Para parar estas mensagens: 🔕 na tela Hoje."),
    ]);
    const user = await client.users.fetch(u).catch(() => null);
    if (await user?.send(msg).catch(() => null)) n++;
  }
  return n;
}

/** Trata `hoje:*`. Devolve true se era nosso. */
export async function tratarHoje(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("hoje:") || !(i.isButton() || i.isStringSelectMenu())) return id.startsWith("hoje:");
  const u = i.user.id;
  const partes = id.split(":");
  const [, acao = "", a1 = "", a2 = ""] = partes;
  // A origem é o último pedaço (hoje:ver:c, hoje:resgatar:d:rp5:p); ids antigos sem ela abrem como do perfil.
  const o = origemDe(partes[acao === "resgatar" ? 4 : 2]);
  // Do /perfil ou do celular (efêmeras): edita a tela; o primeiro clique vem de outra tela, que vira esta.
  await (i as MessageComponentInteraction).deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  let recado: Recado | undefined;
  if (acao === "conquistas") return void (await i.editReply(edicao(await telaConquistas(u, cor, o)))), true;
  if (acao === "grupo" && i.isStringSelectMenu()) return void (await i.editReply(edicao(await telaGrupoDeConquistas(u, cor, Number(i.values[0]), o)))), true;
  if (acao === "comer") {
    // O resultado é a MESMA imagem do 🍽️ Consumir da mochila (antes → depois; pedido do dono, 01/12/2026: uma versão só), com ↩️ Hoje.
    const r = comerRapido(u);
    const feito = r.consumido ? await resultadoDoConsumo(u, r.consumido, cor) : null;
    if (feito && "consumo" in feito) {
      return void (await i.editReply(edicao(cartao(cor, [
        imagem(feito.consumo.url, feito.consumo.alt),
        linha(botao({ id: `hoje:ver:${o}`, rotulo: "Hoje", emoji: "↩️" })),
      ], { anexos: [feito.consumo.arquivo], efemera: true, modulo: "perfil" })))), true;
    }
    recado = r;
  }
  else if (acao === "resgatar") {
    const antes = nivelDe(progressoDe(u).xp).nivel;
    recado = resgatar(u, a1, a2);
    const depois = nivelDe(progressoDe(u).xp).nivel;
    if (depois > antes && recado.premio) recado.premio.nivel = depois; // o baú avisa "Subiu para o nível N!"
    // O XP da missão pode subir de nível: o cargo do nível vem junto (no RP isso é feito pelo registrarRP).
    if (depois !== antes && i.inCachedGuild()) await sincronizarCargosDoNivel(i.member, depois).catch(() => {});
  }
  else if (acao === "sorteio") {
    const r = trocarSorteio(u, podeDe(u));
    recado = r.ok ? { tipo: "sucesso", frase: `🎲 Valendo o ${r.sorteio}º sorteio de hoje (o progresso das ações continua).` } : { tipo: "erro", frase: r.erro };
  }
  else if (acao === "trocar" && i.isStringSelectMenu()) {
    const r = trocarMissao(u, podeDe(u), i.values[0] ?? "");
    recado = r.ok ? { tipo: "sucesso", frase: `🗓️ Missão trocada! Entrou: ${r.nova.emoji} **${r.nova.texto}**.` } : { tipo: "erro", frase: r.erro };
  }
  else if (acao === "aviso") {
    const ligado = !AVISOS.pegar(u)?.ligado;
    AVISOS.gravar(u, { ...AVISOS.pegar(u), ligado });
    recado = { tipo: "sucesso", frase: ligado ? `Resumo ligado: uma DM por dia (a partir das ${HORA_DO_RESUMO}h), só quando houver algo.` : "Resumo desligado." };
  }
  await i.editReply(edicao(await telaHoje(u, cor, recado, Date.now(), o)));
  return true;
}
