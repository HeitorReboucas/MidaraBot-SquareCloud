// 🌠 As TELAS do Destino (regras em destino.ts, dados em src/data/destinos.ts, imagens em src/ui/destino-imagem.ts).
//
//   🌠 Destinos (/perfil ou /premium): a vitrine com o seu Destino, o saldo, o pity e as chances, e os botões de rolar.
//   Rolar: a REVELAÇÃO em GIF (Raro para cima; pedido do dono, 30/11/2026: "animação daora tipo pegar carta foda") e logo
//   abaixo a escolha (ficar com o novo / manter o atual; no pacote, um menu com as 10 e o atual).
//   📜 Meu Destino: a carta grande, o ativável, o que falta escolher (atributos, joia) e as Profecias do Escolhido.
//   📚 Arquivo: os 29, os já tirados coloridos, e o Recordar por Fragmentos.
//   Quem tinha ficha antes dos Destinos: "🌠 Revelar o Destino" (o roll de nascimento) e, depois, os 2 Dotes de nascimento.
//
// IDs: dest:abrir | dest:inicio | dest:ver:<dono> | dest:r:<onyra|pacote|gratis|estelar> | dest:d:<índice|atual> | dest:dp (menu)
//      dest:comparar | dest:frag | dest:arq | dest:rec (menu) | dest:meu | dest:ativar | dest:pot (menu) | dest:joia (menu)
//      dest:nascer | dest:prof:<id> | dest:slot:<comprar|trocar> (🗄️ Slot de Destino) | dest:dps (menu do slot no pacote)
//      dest:cofre (menu: resgatar um Destino pago do personagem anterior, permanentes.ts)
//      dest:carta e dest:carta:2 (menus do 📚 Arquivo: a carta de qualquer Destino, tirado ou não)

import { AttachmentBuilder, ButtonStyle, MessageFlags, type Interaction } from "discord.js";
import { girando, revelarEDepois } from "./revelacao.ts";
import { transacao } from "../data/banco.ts";
import {
  DESTINOS, FRAGMENTOS_POR_ROLL, ORDEM_DAS_RARIDADES, PRECO_DO_PACOTE, PRECO_DO_ROLL, PRECO_DO_SLOT, RARIDADES, RARIDADES_COM_PITY,
  chancesDoRoll, destinoPorChave, destinosDa, podeSerJoia, type Destino,
} from "../data/destinos.ts";
import { ATRIBUTOS } from "../data/racas.ts";
import { aviso, botao, cartao, divisoria, edicao, imagem, linha, menu, rodape, texto, type Filho, type Payload, type TipoAviso } from "../ui/container.ts";
import {
  animarPacote, animarRevelacao, desenharArquivoDoDestino, desenharCartaDoDestino, desenharEscolhaDoDestino, desenharVitrineDoDestino,
} from "../ui/destino-imagem.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import {
  DESTINOS_DOS_PERSONAGENS, MAXIMO_DA_SEQUENCIA, SEMANA_MS, ativarDestino, caprichoDoDia, contaAgora,
  comprarSlot, concederGratis, decidirDestino, destinoDe, diasDaSequencia, escolherJoia, escolherPotencialDoDestino, estadoDoDestino, melhorRaridade,
  momentoAtivo, recordar, revelarNascimento, resgatarDoCofre, rolarDestinos, trocaDoSlotEm, trocarComOSlot, trocarFragmentos, type Pagamento,
} from "./destino.ts";
import { ajustarEquipados, atividadeEmCurso, darEscolha, faltamDotesDeNascimento } from "./dotes.ts";
import { mover, saldoDe } from "./economia.ts";
import { FICHAS } from "./ficha/dados.ts";
import { podeDe } from "./hoje.ts";
import { conquistasDe, contagemDaSemana, semanaDe, semanasCompletas, type Acao, type Pode } from "./missoes.ts";
import { ienes } from "./mochila.ts";
import { NECESSIDADES, necessidadesDe } from "./necessidades.ts";
import { gemasDe } from "./onyra.ts";
import { publicarNoticia } from "./celular/dados.ts";
import { permanentesDe } from "./permanentes.ts";
import { PROGRESSO, progressoDe } from "./progresso.ts";
import { sorteador } from "../ui/banner.ts";

type Recado = { tipo: TipoAviso; frase: string };
const webp = (b: Buffer, nome: string) => new AttachmentBuilder(b, { name: nome });
const naTela = (d: Destino) => ({ emoji: d.emoji, nome: d.nome, raridade: d.raridade });
const FRAG = Object.fromEntries(ORDEM_DAS_RARIDADES.map((r) => [r, RARIDADES[r].fragmentos])) as Record<(typeof ORDEM_DAS_RARIDADES)[number], number>;
const voltarAoPerfil = (dono?: string) => botao({ id: dono ? `perfil:voltar:${dono}` : "perfil:voltar", rotulo: "Perfil", emoji: "↩️" });

// ---------------- Profecias (O Escolhido da Profecia) ----------------

export const PROFECIAS: readonly { id: string; acao: Acao; meta: number; texto: string; emoji: string; pede?: keyof Pode }[] = [
  { id: "p_rp", acao: "rp", meta: 80, texto: "80 mensagens de RP", emoji: "📜" },
  { id: "p_turno", acao: "turno", meta: 6, texto: "6 turnos", emoji: "💼", pede: "emprego" },
  { id: "p_aula", acao: "aula", meta: 6, texto: "6 aulas", emoji: "🎓", pede: "estudo" },
  { id: "p_presente", acao: "presente", meta: 4, texto: "4 presentes", emoji: "🎁" },
  { id: "p_viagem", acao: "viagem", meta: 3, texto: "3 viagens", emoji: "🚆" },
  { id: "p_capricho", acao: "capricho", meta: 3, texto: "3 pratos com capricho", emoji: "👩‍🍳", pede: "cozinha" },
  { id: "p_compra", acao: "compra", meta: 12, texto: "12 compras", emoji: "🛍️" },
  { id: "p_lazer", acao: "lazer", meta: 3, texto: "3 passeios de lazer", emoji: "🎟️" },
  { id: "p_post", acao: "post", meta: 4, texto: "4 posts no MiGram", emoji: "📸", pede: "celular" },
];
export const PREMIO_DA_PROFECIA = { xp: 300, ienes: 1_000 } as const;
export const SEMANAS_PROFETICAS_POR_ESCOLHA = 4;

/** As 3 profecias da semana (sorteadas por pessoa e semana, só entre as possíveis), com o progresso. */
export function profeciasDe(u: string, agora = Date.now()) {
  const semana = semanaDe(agora);
  const pode = podeDe(u);
  const s = sorteador(`profecia:${u}:${semana}`);
  const lista = PROFECIAS.filter((p) => !p.pede || pode[p.pede]).map((p) => [s(), p] as const).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, p]) => p);
  const feito = contagemDaSemana(u, agora);
  const e = estadoDoDestino(u);
  const resgatadas = e?.profecias?.semana === semana ? e.profecias.resgatadas : [];
  return lista.map((p) => ({ ...p, feito: Math.min(p.meta, feito[p.acao] ?? 0), resgatada: resgatadas.includes(p.id) }));
}

export function resgatarProfecia(u: string, id: string, agora = Date.now()): Recado {
  return transacao(() => {
    const e = estadoDoDestino(u);
    if (!e || !destinoDe(u)?.especiais?.includes("profecias")) return { tipo: "erro" as const, frase: "Só O Escolhido da Profecia recebe profecias." };
    const p = profeciasDe(u, agora).find((x) => x.id === id);
    if (!p) return { tipo: "erro" as const, frase: "Essa profecia não é desta semana." };
    if (p.resgatada) return { tipo: "erro" as const, frase: "Você já resgatou essa." };
    if (p.feito < p.meta) return { tipo: "erro" as const, frase: `Ainda falta: ${p.feito}/${p.meta}.` };
    const semana = semanaDe(agora);
    const resgatadas = [...(e.profecias?.semana === semana ? e.profecias.resgatadas : []), id];
    const completas = resgatadas.length >= 3 && !(e.semanasProfeticas ?? []).includes(semana) ? [...(e.semanasProfeticas ?? []), semana] : e.semanasProfeticas ?? [];
    DESTINOS_DOS_PERSONAGENS.gravar(u, { ...e, profecias: { semana, resgatadas }, semanasProfeticas: completas });
    const prog = progressoDe(u);
    PROGRESSO.gravar(u, { ...prog, xp: prog.xp + PREMIO_DA_PROFECIA.xp });
    const din = saldoDe("mibank") >= PREMIO_DA_PROFECIA.ienes ? PREMIO_DA_PROFECIA.ienes : 0;
    if (din) mover("mibank", `banco:${u}`, din, "missao", `Profecia: ${p.texto}`);
    let extra = "";
    if (completas.length !== (e.semanasProfeticas ?? []).length && completas.length % SEMANAS_PROFETICAS_POR_ESCOLHA === 0) {
      darEscolha(u, "profecia", `${completas.length} semanas de profecias`);
      extra = " E as profecias de 4 semanas viraram uma 🧩 Escolha de Dote!";
    }
    return { tipo: "sucesso" as const, frase: `Profecia cumprida: +${PREMIO_DA_PROFECIA.xp} XP${din ? ` e ${ienes(din)} na conta` : " (a reserva estava vazia: sem Mi-Yens)"}.${extra}` };
  });
}

// ---------------- Telas ----------------

/** Quem não revelou ainda (ficha de antes dos Destinos). */
function telaRevelar(u: string, cor: number, recado?: Recado): Payload {
  return cartao(cor, [
    texto("## 🌠 O seu Destino ainda não foi revelado"),
    texto("Todo personagem tem **um Destino**: um poder grande, com raridade, que muda o jeito de jogar. O seu é o **roll de nascimento**, de graça, uma vez (o máximo no nascimento é Lendário).\n-# Depois você pode rolar outros pelo 🌠 Destinos, com Onyra ou rolls grátis."),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    linha(botao({ id: "dest:nascer", rotulo: "Revelar o Destino", emoji: "🌠", estilo: ButtonStyle.Success }), voltarAoPerfil(u)),
  ], { efemera: true, modulo: "destino" });
}

/** A vitrine: o seu Destino, o saldo, o pity, as chances e os botões de rolar. */
export async function telaDestinos(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const f = FICHAS.pegar(u);
  if (!f) return cartao("aviso", [aviso("info", "Você precisa de ficha aprovada para ter um Destino.")], { efemera: true, modulo: "destino" });
  if (!estadoDoDestino(u)) return telaRevelar(u, cor, recado);
  const ganhos = concederGratis(u, conquistasDe(u).map((c) => c.id), semanasCompletas(u));
  const c = contaAgora(u);
  if (c.pendente) return telaPendente(u, cor, recado);
  const atual = destinoDe(u)!;
  const gemas = gemasDe(u);
  const ch = chancesDoRoll(c.contadores);
  const base = chancesDoRoll({ raro: 0, epico: 0, lendario: 0, mitico: 0 });
  const png = await desenharVitrineDoDestino(cor, {
    atual: naTela(atual), nomeDoPersonagem: f.nome, gemas, gratis: c.gratis, estelares: c.estelares, fragmentos: c.fragmentos,
    fragmentosPorRoll: FRAGMENTOS_POR_ROLL, precoDoRoll: PRECO_DO_ROLL, precoDoPacote: PRECO_DO_PACOTE,
    chances: ORDEM_DAS_RARIDADES.map((r) => ({ raridade: r, pct: ch[r], base: base[r] })),
    contadores: RARIDADES_COM_PITY.map((r) => ({ raridade: r, feitos: c.contadores[r], garantia: RARIDADES[r].pity!.garantia, ...(RARIDADES[r].pity!.suave ? { suave: RARIDADES[r].pity!.suave } : {}) })),
    arquivo: { tem: c.arquivo.length, de: DESTINOS.length }, rolls: c.rolls,
  });
  const guardado = destinoPorChave(estadoDoDestino(u)?.guardado);
  const livreEm = trocaDoSlotEm(u, Date.now());
  const slot = c.slot
    ? texto(`-# 🗄️ Slot de Destino: ${guardado ? `**${guardado.emoji} ${guardado.nome}** (${RARIDADES[guardado.raridade].nome}) guardado, sem efeito. Troque com o ativo no 🔁 aqui embaixo, 1 vez por dia${livreEm ? ` (de novo <t:${Math.floor(livreEm / 1000)}:R>)` : ""}.` : "vazio. Ao tirar um Destino num roll, você pode guardá-lo aqui."}`)
    : texto(`-# 🗄️ **Slot de Destino** (💎 ${PRECO_DO_SLOT.toLocaleString("pt-BR")}, uma vez, fica na conta): guarda um 2º Destino sem efeito para trocar com o ativo quando quiser (1 vez por dia).`);
  // 💎 Destinos de roll pago do personagem anterior (permanentes.ts): voltam sem custo.
  const guardadosPagos = (permanentesDe(u).destinos ?? []).map((k) => destinoPorChave(k)).filter((d): d is Destino => !!d);
  const cofre = guardadosPagos.length ? [
    texto(`💎 **Destinos pagos do seu personagem anterior** (${guardadosPagos.length}): pagos com Onyra, são seus para sempre. Resgatar põe o escolhido ativo, sem custo.`),
    menu("dest:cofre", "Resgatar um Destino pago (sem custo)", guardadosPagos.slice(0, 25).map((d) => ({ valor: d.chave, rotulo: d.nome, emoji: d.emoji, descricao: `${RARIDADES[d.raridade].nome} ・ ${d.texto}`.slice(0, 100) }))),
  ] : [];
  const ganhou = ganhos.motivos.length ?`🎁 Você ganhou ${ganhos.gratis ? `${ganhos.gratis} roll(s) grátis` : ""}${ganhos.gratis && ganhos.estelares ? " e " : ""}${ganhos.estelares ? `${ganhos.estelares} Estelar` : ""} (${ganhos.motivos.join(", ")})!` : null;
  return cartao(cor, [
    imagem("attachment://destinos.webp", `Destinos: o seu é ${atual.nome} (${RARIDADES[atual.raridade].nome}). Chances do próximo roll: ${ORDEM_DAS_RARIDADES.map((r) => `${RARIDADES[r].nome} ${ch[r].toLocaleString("pt-BR")}%`).join(", ")}`.slice(0, 1000)),
    ganhou ? aviso("sucesso", ganhou) : null,
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto(`🔹 **Fragmentos: ${c.fragmentos}**${c.fragmentos >= FRAGMENTOS_POR_ROLL ? ` ・ dá para trocar por ${Math.floor(c.fragmentos / FRAGMENTOS_POR_ROLL)} roll(s) grátis!` : ` ・ faltam ${FRAGMENTOS_POR_ROLL - c.fragmentos} para 1 roll grátis`}
-# Vêm do Destino que você deixa de lado (${ORDEM_DAS_RARIDADES.map((r) => `${RARIDADES[r].nome} ${RARIDADES[r].fragmentos}`).join(", ")}). Usam-se aqui (${FRAGMENTOS_POR_ROLL} = 1 roll grátis) ou no 📚 Arquivo, para Recordar um Destino que você já teve.`),
    slot,
    ...cofre,
    divisoria(),
    linha(
      botao({ id: "dest:r:onyra", rotulo: `Rolar ・ ${PRECO_DO_ROLL}`, emoji: "💎", estilo: ButtonStyle.Primary, desativado: gemas < PRECO_DO_ROLL }),
      botao({ id: "dest:r:pacote", rotulo: `10 rolls ・ ${PRECO_DO_PACOTE.toLocaleString("pt-BR")}`, emoji: "💎", estilo: ButtonStyle.Primary, desativado: gemas < PRECO_DO_PACOTE }),
      botao({ id: "dest:r:gratis", rotulo: `Grátis (${c.gratis})`, emoji: "🎁", estilo: ButtonStyle.Success, desativado: c.gratis < 1 }),
      ...(c.estelares ? [botao({ id: "dest:r:estelar", rotulo: `Estelar (${c.estelares})`, emoji: "⭐", estilo: ButtonStyle.Success })] : []),
      // 🗄️ No lugar do "comprar o Slot", quem já tem troca DAQUI (pedido do dono, 30/11/2026: "de fácil acesso").
      ...(c.slot && guardado ? [botao({ id: "dest:slot:trocar", rotulo: `Trocar com ${guardado.nome}`.slice(0, 80), emoji: "🔁", estilo: ButtonStyle.Success, desativado: !!livreEm })] : []),
      ...(!c.slot ? [botao({ id: "dest:slot:comprar", rotulo: `Slot de Destino ・ ${PRECO_DO_SLOT}`, emoji: "💎", desativado: gemas < PRECO_DO_SLOT })] : []),
    ),
    linha(
      botao({ id: "dest:meu", rotulo: "Meu Destino", emoji: "📜" }),
      botao({ id: "dest:arq", rotulo: "Arquivo", emoji: "📚" }),
      botao({ id: "dest:frag", rotulo: `Fragmentos ${c.fragmentos}/${FRAGMENTOS_POR_ROLL} → roll`, emoji: "🔹", estilo: c.fragmentos >= FRAGMENTOS_POR_ROLL ? ButtonStyle.Success : ButtonStyle.Secondary, desativado: c.fragmentos < FRAGMENTOS_POR_ROLL }),
      // Quem veio do /premium volta para lá (pedido do dono, 30/11/2026: melhorar a navegação do premium).
      botao({ id: "prem:inicio", rotulo: "Premium", emoji: "💎" }),
      voltarAoPerfil(u),
    ),
    rodape("Rolls grátis: níveis 10 a 50, marcos grandes e cada 4 semanas de missões ・ o resultado espera 24 h pela sua escolha", "fofo", u),
  ], { anexos: [webp(png, "destinos.webp")], efemera: true, modulo: "destino" });
}

/** O resultado esperando escolha. `gif`: a revelação (só logo depois de rolar). */
async function telaPendente(u: string, cor: number, recado?: Recado, gif?: Buffer | null, comparar = false): Promise<Payload> {
  const c = contaAgora(u);
  const atual = destinoDe(u);
  if (!c.pendente || !atual) return telaDestinos(u, cor, recado);
  const opcoes = c.pendente.opcoes.map((k) => destinoPorChave(k)!);
  const anexos: AttachmentBuilder[] = [];
  const filhos = [];
  if (gif && !comparar) {
    anexos.push(new AttachmentBuilder(gif, { name: "revelacao.gif" }));
    filhos.push(imagem("attachment://revelacao.gif", `Revelação: ${opcoes.map((d) => d.nome).join(", ")}`));
  } else {
    const png = await desenharEscolhaDoDestino(cor, { ...naTela(atual), texto: atual.texto }, opcoes.map((d) => ({ ...naTela(d), texto: d.texto })), FRAG);
    anexos.push(webp(png, "escolha.webp"));
    filhos.push(imagem("attachment://escolha.webp", `Atual: ${atual.nome}. Novo: ${opcoes.map((d) => `${d.nome} (${RARIDADES[d.raridade].nome})`).join(", ")}`.slice(0, 1000)));
  }
  const um = opcoes.length === 1;
  const novo = opcoes[0]!;
  const prazo = Math.floor((c.pendente.em + 24 * 3_600_000) / 1000);
  const guardado = destinoPorChave(estadoDoDestino(u)?.guardado);
  const noSlot = c.slot
    ? texto(`-# 🗄️ Slot: ${guardado ? `**${guardado.nome}** está guardado (se você guardar outro, ele vira Fragmentos)` : "vazio"}. Guardar o novo mantém o atual ativo; "novo + guardar o atual" faz o contrário.`)
    : null;
  // Com o slot: no pacote, um 2º menu (guardar uma das 10, ou ativá-la e guardar o atual).
  const menuDoSlot = c.slot && !um
    ? menu("dest:dps", "🗄️ Usar o slot", opcoes.flatMap((d, n) => [
      { valor: `s${n}`, rotulo: `${n + 1}. Ativar ${d.nome} e guardar o atual`.slice(0, 100), emoji: d.emoji, descricao: `${RARIDADES[d.raridade].nome} ・ ${atual.nome} vai para o slot`.slice(0, 100) },
      { valor: `g${n}`, rotulo: `${n + 1}. Guardar ${d.nome}`.slice(0, 100), emoji: "🗄️", descricao: `${RARIDADES[d.raridade].nome} ・ ${atual.nome} continua ativo`.slice(0, 100) },
    ]).slice(0, 25))
    : null;
  return cartao(cor, [
    ...filhos,
    um ? texto(`**${novo.emoji} ${novo.nome}** (${RARIDADES[novo.raridade].nome})\n${novo.texto}\n-# Seu atual: ${atual.emoji} ${atual.nome} (${RARIDADES[atual.raridade].nome}). O que você não ficar vira Fragmentos.`)
      : texto(`O melhor do pacote: **${opcoes.reduce((m, d) => (ORDEM_DAS_RARIDADES.indexOf(d.raridade) > ORDEM_DAS_RARIDADES.indexOf(m.raridade) ? d : m)).nome}**. Escolha 1 no menu (ou mantenha o atual); os outros viram Fragmentos.`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto(`-# A escolha espera até <t:${prazo}:R>; depois vale "manter o atual".`),
    noSlot,
    divisoria(),
    um
      ? linha(
        botao({ id: "dest:d:0", rotulo: "Ficar com o novo", emoji: "✨", estilo: ButtonStyle.Success }),
        ...(c.slot ? [
          botao({ id: "dest:d:s0", rotulo: "Novo + guardar o atual", emoji: "🗄️", estilo: ButtonStyle.Primary }),
          botao({ id: "dest:d:g0", rotulo: "Guardar o novo", emoji: "🗄️", estilo: ButtonStyle.Primary }),
        ] : []),
        botao({ id: "dest:d:atual", rotulo: "Manter o atual", emoji: "↩️" }),
        ...(gif && !comparar ? [botao({ id: "dest:comparar", rotulo: "Comparar", emoji: "🔎" })] : []),
      )
      : menu("dest:dp", "Com qual você fica?", [
        { valor: "atual", rotulo: `Manter: ${atual.nome}`.slice(0, 100), emoji: atual.emoji, descricao: `${RARIDADES[atual.raridade].nome} ・ o seu de agora` },
        ...opcoes.map((d, n) => ({ valor: String(n), rotulo: `${n + 1}. ${d.nome}`.slice(0, 100), emoji: d.emoji, descricao: `${RARIDADES[d.raridade].nome} ・ ${d.texto}`.slice(0, 100) })),
      ]),
    menuDoSlot,
    !um && gif && !comparar ? linha(botao({ id: "dest:comparar", rotulo: "Ver as 10", emoji: "🔎" })) : null,
  ], { anexos, efemera: true, modulo: "destino" });
}

/** A carta grande de alguém. `dono`: quem olha é o dono (mostra ativável, escolhas e profecias). */
export async function telaMeuDestino(u: string, cor: number, dono: boolean, recado?: Recado): Promise<Payload> {
  const e = estadoDoDestino(u);
  const d = destinoDe(u);
  const f = FICHAS.pegar(u);
  if (!e || !d || !f) {
    return dono ? telaRevelar(u, cor, recado) : cartao("aviso", [aviso("info", "O Destino dessa pessoa ainda não foi revelado."), linha(voltarAoPerfil(u))], { efemera: true, modulo: "destino" });
  }
  const agora = Date.now();
  const extras: { emoji: string; texto: string }[] = [];
  const joia = e.joia ? destinoPorChave(e.joia) : null;
  if (joia) extras.push({ emoji: joia.emoji, texto: `Joia: ${joia.nome} (${RARIDADES[joia.raridade].nome})` });
  const especiais = new Set([...(d.especiais ?? []), ...(joia?.especiais ?? [])]);
  if (especiais.has("capricho_do_dia")) {
    const cp = caprichoDoDia(u, agora);
    extras.push({ emoji: cp.emoji, texto: `Capricho de hoje: ${cp.texto}` });
  }
  if (especiais.has("sequencia")) extras.push({ emoji: "⛰️", texto: `Sequência: ${diasDaSequencia(e.sequencia, agora)} de ${MAXIMO_DA_SEQUENCIA} dias (+${diasDaSequencia(e.sequencia, agora)}% de XP e salário)` });
  if (e.potencialDado && Object.keys(e.potencialDado).length) {
    extras.push({ emoji: "✨", texto: `Potencial: ${ATRIBUTOS.filter((a) => e.potencialDado![a.chave]).map((a) => `+${e.potencialDado![a.chave]} ${a.nome}`).join(", ")}` });
  }
  if (momentoAtivo(u, agora)) extras.push({ emoji: "🎬", texto: `Momento de protagonista até ${new Date(e.momentoAte!).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })}` });
  if (e.fio) extras.push({ emoji: "🧵", texto: "Fio do destino esticado: o próximo minigame tem +1 perdão" });
  if (e.asas) extras.push({ emoji: "🪽", texto: "Asas do céu prontas: a próxima viagem chega na hora" });
  const pronta = (e.recarga ?? 0) <= agora;
  const png = await desenharCartaDoDestino(cor, {
    ...naTela(d), titulo: dono ? "SEU DESTINO" : `O DESTINO DE ${f.nome.toUpperCase()}`, sub: `${RARIDADES[d.raridade].nome} ・ desde ${new Date(e.desde).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}`,
    texto: d.texto, limites: d.limites, futuro: d.futuro ?? null, extras,
    ativavel: d.ativavel ? { emoji: d.ativavel.emoji, nome: d.ativavel.nome, texto: d.ativavel.texto, estado: pronta ? "pronta" : `volta ${new Date(e.recarga!).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` } : null,
  });
  const corpo: Filho[] = [
    imagem("attachment://destino.webp", `${d.nome}: ${d.texto}`.slice(0, 1000)),
    recado ? aviso(recado.tipo, recado.frase) : null,
  ];
  if (dono) {
    if (e.falta === "dois") corpo.push(menu("dest:pot", "✨ Escolha os 2 atributos que ganham +1 de potencial", ATRIBUTOS.map((a) => ({ valor: a.chave, rotulo: `${a.nome} (hoje ${f.potencial[a.chave]})`, emoji: a.emoji })), { min: 2, max: 2 }));
    if (e.falta === "legado") corpo.push(menu("dest:pot", "✨ Qual atributo ganha +2? (os outros +1)", ATRIBUTOS.map((a) => ({ valor: a.chave, rotulo: `${a.nome} (hoje ${f.potencial[a.chave]})`, emoji: a.emoji }))));
    if (d.especiais?.includes("joia_da_coroa") && (!e.joia || !e.joiaEm || agora - e.joiaEm >= SEMANA_MS)) {
      corpo.push(menu("dest:joia", e.joia ? "💠 Trocar a joia (1 vez por semana)" : "💠 Escolha a joia da Coroa", DESTINOS.filter(podeSerJoia).map((j) => ({
        valor: j.chave, rotulo: j.nome, emoji: j.emoji, descricao: `${RARIDADES[j.raridade].nome} ・ ${j.texto}`.slice(0, 100),
      }))));
    }
    if (especiais.has("profecias")) {
      const ps = profeciasDe(u, agora);
      corpo.push(divisoria(), texto(`🔮 **Profecias da semana** (cada uma ${PREMIO_DA_PROFECIA.xp} XP e ${ienes(PREMIO_DA_PROFECIA.ienes)})\n${ps.map((p) => `${p.resgatada ? "✅" : p.feito >= p.meta ? "🎁" : "▫️"} ${p.emoji} ${p.texto} ・ ${p.feito}/${p.meta}`).join("\n")}\n-# As 3 em 4 semanas dão uma 🧩 Escolha de Dote.`));
      const prontas = ps.filter((p) => p.feito >= p.meta && !p.resgatada);
      if (prontas.length) corpo.push(linha(...prontas.map((p) => botao({ id: `dest:prof:${p.id}`, rotulo: `Resgatar: ${p.texto}`, emoji: "🎁", estilo: ButtonStyle.Success }))));
    }
    if (faltamDotesDeNascimento(u)) corpo.push(aviso("info", "Falta escolher os seus 2 Dotes de nascimento."), linha(botao({ id: "dote:nascer", rotulo: "Escolher os 2 Dotes", emoji: "🧩", estilo: ButtonStyle.Success })));
    const temSlot = contaAgora(u).slot;
    const guardado = destinoPorChave(e.guardado);
    const livre = trocaDoSlotEm(u, agora);
    if (temSlot) {
      corpo.push(texto(guardado
        ? `🗄️ **Slot:** ${guardado.emoji} ${guardado.nome} (${RARIDADES[guardado.raridade].nome}), sem efeito.\n-# ${guardado.texto}\n-# Trocar põe ${guardado.nome} ativo e guarda ${d.nome}; 1 vez por dia${livre ? ` (de novo <t:${Math.floor(livre / 1000)}:R>)` : ""}. Recarga e profecias não renovam.`
        : "🗄️ **Slot:** vazio.\n-# Quando tirar um Destino num roll, escolha guardar o novo ou guardar o atual."));
    }
    corpo.push(divisoria(), linha(
      ...(d.ativavel ? [botao({ id: "dest:ativar", rotulo: d.ativavel.nome, emoji: d.ativavel.emoji, estilo: ButtonStyle.Success, desativado: !pronta })] : []),
      ...(temSlot && guardado ? [botao({ id: "dest:slot:trocar", rotulo: `Trocar com ${guardado.nome}`.slice(0, 80), emoji: "🔁", estilo: ButtonStyle.Primary, desativado: !!livre })] : []),
      botao({ id: "dest:inicio", rotulo: "Destinos", emoji: "🌠", estilo: ButtonStyle.Primary }),
      voltarAoPerfil(u),
    ));
  } else corpo.push(linha(voltarAoPerfil(u)));
  return cartao(cor, corpo, { anexos: [webp(png, "destino.webp")], efemera: true, modulo: "destino" });
}

async function telaArquivo(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const c = contaAgora(u);
  const ativo = destinoDe(u)?.chave;
  const tem = new Set(c.arquivo);
  const png = await desenharArquivoDoDestino(cor, DESTINOS.map((d) => ({ ...naTela(d), tem: tem.has(d.chave), ativo: d.chave === ativo, recordar: RARIDADES[d.raridade].recordar })), c.fragmentos);
  const recordaveis = DESTINOS.filter((d) => tem.has(d.chave) && d.chave !== ativo && RARIDADES[d.raridade].recordar !== null);
  return cartao(cor, [
    imagem("attachment://arquivo.webp", `Arquivo: ${c.arquivo.length} de ${DESTINOS.length} Destinos já tirados.`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    recordaveis.length && !c.pendente
      ? menu("dest:rec", `📚 Recordar um Destino (você tem ${c.fragmentos} Fragmentos)`, recordaveis.slice(0, 25).map((d) => ({
        valor: d.chave, rotulo: `${d.nome} ・ ${RARIDADES[d.raridade].recordar} Fragmentos`.slice(0, 100), emoji: d.emoji,
        descricao: `${RARIDADES[d.raridade].nome} ・ ${d.texto}`.slice(0, 100),
      })))
      : texto("-# Recordar volta a um Destino do Arquivo por Fragmentos (Incomum 40, Raro 100, Épico 250). Lendário e Mítico só no roll."),
    // 🔎 A carta de cada um dos 29 (antes nos "detalhes" da loja; a versão única agora é aqui, pedido do dono, 01/12/2026).
    ...MENUS_DAS_CARTAS.map(([id, rotulo, raridades]) => {
      const lista = DESTINOS.filter((d) => raridades.includes(d.raridade));
      return menu(id, `🔎 Ver a carta: ${rotulo} (${lista.length})`, lista.map((d) => ({
        valor: d.chave, rotulo: d.nome, emoji: d.emoji, descricao: `${tem.has(d.chave) ? "✓ já tirou ・ " : ""}${RARIDADES[d.raridade].nome}: ${d.texto}`.slice(0, 100),
      })));
    }),
    linha(botao({ id: "dest:inicio", rotulo: "Destinos", emoji: "🌠", estilo: ButtonStyle.Primary }), voltarAoPerfil(u)),
  ], { anexos: [webp(png, "arquivo.webp")], efemera: true, modulo: "destino" });
}

/** Os 29 não cabem num menu (25): Incomum e Raro num, Épico para cima no outro. */
export const MENUS_DAS_CARTAS: readonly [id: string, rotulo: string, raridades: readonly Destino["raridade"][]][] = [
  ["dest:carta", "Incomum e Raro", ["incomum", "raro"]],
  ["dest:carta:2", "Épico, Lendário e Mítico", ["epico", "lendario", "mitico"]],
];

/** A carta de um Destino qualquer (pelo 📚 Arquivo, tirado ou não), com a chance dele no próximo roll da pessoa. */
async function telaCarta(u: string, cor: number, chave: string): Promise<Payload> {
  const d = destinoPorChave(chave);
  if (!d) return telaArquivo(u, cor);
  const ch = chancesDoRoll(contaAgora(u).contadores);
  const chance = (ch[d.raridade] / destinosDa(d.raridade).length).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  const png = await desenharCartaDoDestino(cor, {
    ...naTela(d), titulo: "DESTINO", sub: `${RARIDADES[d.raridade].nome} ・ ${chance}% no seu próximo roll`,
    texto: d.texto, limites: d.limites, futuro: d.futuro ?? null,
    ativavel: d.ativavel ? { emoji: d.ativavel.emoji, nome: d.ativavel.nome, texto: d.ativavel.texto, estado: "ativável" } : null,
  });
  return cartao(cor, [
    imagem("attachment://carta.webp", `${d.nome} (${RARIDADES[d.raridade].nome}): ${d.texto}`.slice(0, 1000)),
    linha(botao({ id: "dest:arq", rotulo: "Arquivo", emoji: "↩️" }), botao({ id: "dest:inicio", rotulo: "Destinos", emoji: "🌠", estilo: ButtonStyle.Primary })),
  ], { anexos: [webp(png, "carta.webp")], efemera: true, modulo: "destino" });
}

/** A revelação em GIF de um Destino (Raro para cima; Incomum vira a carta parada). null = sem animação. */
export async function revelacaoDe(lista: readonly Destino[], antes = "O destino está se escrevendo..."): Promise<Buffer | null> {
  const r = melhorRaridade(lista);
  // Pacote de 10: as 10 cartas viram uma a uma, a melhor por último (pedido do dono, 30/11/2026).
  if (lista.length > 1) return animarPacote(lista.map(naTela), lista.findIndex((d) => d.raridade === r), "Dez estrelas caindo...");
  if (r === "incomum") return null;
  const melhor = lista.find((d) => d.raridade === r)!;
  return animarRevelacao({ ...naTela(melhor), antes, titulo: `${RARIDADES[r].nome.toUpperCase()}!`, sub: melhor.nome });
}

/** O que a Bênção (O Legado dos Deuses) faz no corpo: tira os debuffs e enche tudo. */
function encherCorpo(u: string): void {
  const n = necessidadesDe(u);
  const { zeroDesde: _z, doente: _d, ...resto } = n;
  NECESSIDADES.gravar(u, { ...resto, fome: 100, sede: 100, energia: 100, higiene: 100, dano: 0, em: Date.now() });
}

/** Trata `dest:*`. */
export async function tratarDestino(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("dest:") || !(i.isButton() || i.isStringSelectMenu())) return false;
  const u = i.user.id;
  const [, acao, arg] = id.split(":");
  const cor = await corDoUsuario(i.guild, u);
  const mostrar = async (tela: Payload) => {
    if (!i.deferred && !i.replied) await i.deferUpdate();
    await i.editReply(edicao(tela));
  };

  if (acao === "abrir") {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    await i.editReply(edicao(await telaDestinos(u, cor)));
    return true;
  }
  if (acao === "ver") {
    const dono = arg || u;
    await i.deferUpdate();
    await i.editReply(edicao(await telaMeuDestino(dono, await corDoUsuario(i.guild, dono), dono === u)));
    return true;
  }
  if (acao === "inicio") return void (await mostrar(await telaDestinos(u, cor))), true;
  if (acao === "meu") return void (await mostrar(await telaMeuDestino(u, cor, true))), true;
  if (acao === "arq") return void (await mostrar(await telaArquivo(u, cor))), true;
  if (acao === "carta" && i.isStringSelectMenu()) return void (await mostrar(await telaCarta(u, cor, i.values[0] ?? ""))), true;
  if (acao === "comparar") return void (await mostrar(await telaPendente(u, cor, undefined, null, true))), true;

  if (acao === "nascer") {
    await i.deferUpdate();
    const r = revelarNascimento(u);
    if (!r.ok) return void (await i.editReply(edicao(await telaDestinos(u, cor, { tipo: "erro", frase: r.erro })))), true;
    const frase = `O seu Destino é **${r.destino.emoji} ${r.destino.nome}** (${RARIDADES[r.destino.raridade].nome})!`;
    // Primeiro o GIF sozinho, depois a carta (o botão dos 2 Dotes de nascimento está nela). revelacao.ts
    const [, gif] = await Promise.all([girando(i, cor, "O seu Destino de nascimento..."), revelacaoDe([r.destino], "O seu Destino de nascimento...")]);
    await revelarEDepois(i, cor, gif, frase, telaMeuDestino(u, cor, true, { tipo: "sucesso", frase }));
    return true;
  }

  if (acao === "r") {
    const pag = arg as Pagamento;
    if (!["onyra", "pacote", "gratis", "estelar"].includes(pag)) return true;
    await i.deferUpdate();
    const r = rolarDestinos(u, pag);
    if (!r.ok) return void (await i.editReply(edicao(await telaDestinos(u, cor, { tipo: "erro", frase: r.erro })))), true;
    // Primeiro o GIF sozinho, depois a escolha (pedido do dono: "nunca os 2 juntos"; revelacao.ts).
    const [, gif] = await Promise.all([girando(i, cor, r.opcoes.length > 1 ? "Dez estrelas caindo..." : "O destino está se escrevendo..."), revelacaoDe(r.opcoes)]);
    await revelarEDepois(i, cor, gif, `Revelação: ${r.opcoes.map((d) => d.nome).join(", ")}`, telaPendente(u, cor));
    return true;
  }
  if (acao === "d" || acao === "dp" || acao === "dps") {
    const escolha = acao !== "d" && i.isStringSelectMenu() ? i.values[0] ?? "" : arg ?? "";
    const r = decidirDestino(u, escolha);
    const saiu = r.ok ? ajustarEquipados(u) : [];
    // Coroa do Destino: o servidor fica sabendo (MiNews automático).
    const tirado = r.ok ? (escolha[0] === "g" ? r.guardou : r.trocou ? r.ficou : undefined) : undefined;
    if (tirado?.especiais?.includes("noticia_coroa")) {
      const nome = FICHAS.pegar(u)?.nome ?? "Alguém";
      publicarNoticia({ titulo: "💠 Coroado(a) pelo destino", texto: `**${nome}** tirou o Destino Mítico **Coroa do Destino**. Raro como poucos no servidor!`, tipo: "auto" });
    }
    const noSlot = r.ok && r.guardou ? ` 🗄️ **${r.guardou.nome}** foi para o slot.` : "";
    const recado: Recado = !r.ok ? { tipo: "erro", frase: r.erro }
      : r.trocou ? { tipo: "sucesso", frase: `Seu Destino agora é **${r.ficou.emoji} ${r.ficou.nome}**!${noSlot} +${r.fragmentos} 🔹 Fragmentos (agora ${contaAgora(u).fragmentos}).${saiu.length ? ` (${saiu.length} Dote(s) saíram: os limites mudaram)` : ""}` }
        : { tipo: r.guardou ? "sucesso" : "info", frase: `Você manteve **${r.ficou.nome}**.${noSlot} +${r.fragmentos} 🔹 Fragmentos (agora ${contaAgora(u).fragmentos}).` };
    await mostrar(r.ok && r.trocou ? await telaMeuDestino(u, cor, true, recado) : await telaDestinos(u, cor, recado));
    return true;
  }
  if (acao === "cofre" && i.isStringSelectMenu()) {
    const r = resgatarDoCofre(u, i.values[0] ?? "");
    if (r.ok) ajustarEquipados(u);
    const para = r.ok ? (r.foiPara === "cofre" ? "voltou para os Destinos pagos guardados" : r.foiPara === "slot" ? "foi para o 🗄️ slot" : `virou ${RARIDADES[r.saiu.raridade].fragmentos} 🔹 Fragmentos`) : "";
    await mostrar(r.ok ? await telaMeuDestino(u, cor, true, { tipo: "sucesso", frase: r.saiu.chave === r.destino.chave ? `**${r.destino.nome}** já estava com você: agora é permanente.` : `Resgatado: **${r.destino.emoji} ${r.destino.nome}**! ${r.saiu.nome} ${para}.` }) : await telaDestinos(u, cor, { tipo: "erro", frase: r.erro }));
    return true;
  }
  if (acao === "slot" && arg === "comprar") {
    const r = comprarSlot(u);
    await mostrar(await telaDestinos(u, cor, r.ok ? { tipo: "sucesso", frase: `🗄️ Slot de Destino comprado (−💎 ${PRECO_DO_SLOT.toLocaleString("pt-BR")})! No próximo roll, você pode guardar o novo ou o atual.` } : { tipo: "erro", frase: r.erro }));
    return true;
  }
  if (acao === "slot" && arg === "trocar") {
    const ocupado = atividadeEmCurso(u)?.replace(/de Dote/g, "de Destino");
    const r = ocupado ? { ok: false as const, erro: ocupado } : trocarComOSlot(u);
    const saiu = r.ok ? ajustarEquipados(u) : [];
    await mostrar(await telaMeuDestino(u, cor, true, r.ok
      ? { tipo: "sucesso", frase: `Seu Destino agora é **${r.ativo.emoji} ${r.ativo.nome}**; ${r.guardado.nome} foi para o slot.${saiu.length ? ` (${saiu.length} Dote(s) saíram: os limites mudaram)` : ""}` }
      : { tipo: "erro", frase: r.erro }));
    return true;
  }
  if (acao === "frag") {
    const r = trocarFragmentos(u);
    await mostrar(await telaDestinos(u, cor, r.ok ? { tipo: "sucesso", frase: `Um roll grátis guardado (agora ${r.gratis}).` } : { tipo: "erro", frase: r.erro }));
    return true;
  }
  if (acao === "rec" && i.isStringSelectMenu()) {
    const r = recordar(u, i.values[0] ?? "");
    if (r.ok) ajustarEquipados(u);
    await mostrar(r.ok ? await telaMeuDestino(u, cor, true, { tipo: "sucesso", frase: `Recordado: **${r.destino.nome}** (−${r.custo} Fragmentos).` }) : await telaArquivo(u, cor, { tipo: "erro", frase: r.erro }));
    return true;
  }
  if (acao === "ativar") {
    const r = ativarDestino(u, encherCorpo);
    await mostrar(await telaMeuDestino(u, cor, true, r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro }));
    return true;
  }
  if (acao === "pot" && i.isStringSelectMenu()) {
    const r = escolherPotencialDoDestino(u, i.values);
    await mostrar(await telaMeuDestino(u, cor, true, r.ok ? { tipo: "sucesso", frase: `Potencial: ${Object.entries(r.dado).map(([k, v]) => `+${v} ${ATRIBUTOS.find((a) => a.chave === k)!.nome}`).join(", ")}.` } : { tipo: "erro", frase: r.erro }));
    return true;
  }
  if (acao === "joia" && i.isStringSelectMenu()) {
    const r = escolherJoia(u, i.values[0] ?? "");
    await mostrar(await telaMeuDestino(u, cor, true, r.ok ? { tipo: "sucesso", frase: `A Coroa agora carrega **${r.joia.emoji} ${r.joia.nome}**.` } : { tipo: "erro", frase: r.erro }));
    return true;
  }
  if (acao === "prof" && arg) {
    await mostrar(await telaMeuDestino(u, cor, true, resgatarProfecia(u, arg)));
    return true;
  }
  return true;
}

/** O botão do /perfil (de qualquer um: o dono vê a vitrine; quem visita vê a carta). */
export const botaoDoDestino = (dono: string, eDono: boolean) =>
  botao({ id: eDono ? "dest:inicio" : `dest:ver:${dono}`, rotulo: "Destino", emoji: "🌠", estilo: ButtonStyle.Primary });

