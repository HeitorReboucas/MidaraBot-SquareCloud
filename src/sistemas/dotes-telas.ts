// 🧩 As TELAS dos Dotes (regras em dotes.ts, dados em src/data/dotes.ts, imagens em src/ui/dotes-imagem.ts).
//
//   🧩 Dotes (/perfil): os 6 espaços, a barra de PD e a coleção em grade; menus para abrir uma categoria e para tirar um Dote,
//   e os botões das Escolhas guardadas, da Caixa (💎 120, até 3 por semana), da Essência e dos 3 conjuntos.
//   Uma categoria: os 10 cartões com o efeito e o estado de cada um, e o menu de equipar (Talentoso e Afinidade Elemental
//   pedem a escolha num segundo menu).
//   Escolha: 3 cartões e um botão para cada; a livre (Essência) pede a categoria primeiro.
//   Nascimento (ficha de antes dos Dotes): as 5 opções, escolher 2, um re-sorteio.
//
// IDs (o id da Escolha leva "~" no lugar de ":"): dote:ver | dote:cat (menu) | dote:eq (menu) | dote:esc:<chave> (menu)
//      dote:tirar (menu) | dote:conj (menu) | dote:escolha | dote:pega:<id>:<chave> | dote:livre:<id> (menu) | dote:caixa
//      dote:ess | dote:nascer | dote:nasc (menu) | dote:resortear

import { AttachmentBuilder, ButtonStyle, ContainerBuilder, MessageFlags, type Interaction } from "discord.js";
import { animarRevelacao } from "../ui/destino-imagem.ts";
import { colecao, transacao } from "../data/banco.ts";
import {
  CAIXAS_POR_SEMANA, CATEGORIAS_DE_DOTE, CONJUNTOS_DE_DOTES, DEGRAUS_DE_ESPACO, DOTES, ELEMENTOS, ESSENCIAS_POR_ESCOLHA, MAXIMO_DE_DOTES,
  PRECO_DA_CAIXA, SINTONIA_MS, custoTotal, dotePorChave, dotesDa, problemaAoEquipar, type CategoriaDeDote, type Dote,
} from "../data/dotes.ts";
import { ATRIBUTOS } from "../data/racas.ts";
import { aviso, botao, cartao, divisoria, edicao, imagem, linha, menu, rodape, texto, type Filho, type Payload, type TipoAviso } from "../ui/container.ts";
import { desenharCartoesDeDotes, desenharDotes, type CartaoDeDote } from "../ui/dotes-imagem.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { especiaisDoDestino } from "./destino.ts";
import {
  DOTES_DOS_PERSONAGENS, DOTES_DE_NASCIMENTO, RESORTEIOS_DE_NASCIMENTO, abrirCaixa, abrirEscolha, caixasNaSemana,
  contaDosDotes, desequipar, dotesDe, emSintonia, equipar, faltamDotesDeNascimento, feitoDo, jornadaDe, limitesDe, nascerComDotes,
  opcoesDeNascimento, progressoDoFeito, salvarConjunto, sincronizarEscolhas, trocarEssencia, usarConjunto, usarEscolha, conferirFeito,
} from "./dotes.ts";
import { FICHAS } from "./ficha/dados.ts";
import { CONQUISTAS_LISTA, contagemDaVida } from "./missoes.ts";
import { gemasDe } from "./onyra.ts";

type Recado = { tipo: TipoAviso; frase: string };
const webp = (b: Buffer, nome: string) => new AttachmentBuilder(b, { name: nome });
const voltarAoPerfil = (dono?: string) => botao({ id: dono ? `perfil:voltar:${dono}` : "perfil:voltar", rotulo: "Perfil", emoji: "↩️" });
const idNoBotao = (id: string) => id.replace(/:/g, "~");
const idDoBotao = (s: string) => s.replace(/~/g, ":");
const custoEmTexto = (c: number) => (c > 0 ? `${c} PD` : c === 0 ? "0 PD" : `devolve ${-c} PD`);
const NOMES_DOS_MARCOS = Object.fromEntries(CONQUISTAS_LISTA.filter((c) => c.marco).map((c) => [c.id, c.nome]));
const CATEGORIAS = Object.entries(CATEGORIAS_DE_DOTE) as [CategoriaDeDote, { nome: string; emoji: string }][];
const nomeDaEscolha = (x: Dote, escolha?: string) =>
  !escolha ? null : x.escolha === "atributo" ? ATRIBUTOS.find((a) => a.chave === escolha)?.nome ?? escolha : ELEMENTOS[escolha as keyof typeof ELEMENTOS]?.nome ?? escolha;

/** Os feitos que se medem na hora (posts do MiGram): liga o Dote se chegou. */
function conferirFeitosDaVida(u: string): void {
  conferirFeito(u, "talento_artistico", undefined, contagemDaVida(u).post ?? 0);
  // Poliglota: afinidade 200+ com personagens de 4 raças diferentes (as afinidades são do par, "a:b").
  if (!dotesDe(u).colecao.includes("poliglota")) {
    const racas = new Set<string>();
    for (const [par, a] of AFINIDADES.todos()) {
      const [x, y] = par.split(":");
      const outro = x === u ? y : y === u ? x : null;
      const raca = outro && a.pontos >= AFINIDADE_DO_POLIGLOTA ? FICHAS.pegar(outro)?.raca : null;
      if (raca) racas.add(raca);
    }
    conferirFeito(u, "poliglota", undefined, racas.size);
  }
}
const AFINIDADES = colecao<{ pontos: number }>("afinidades");
const AFINIDADE_DO_POLIGLOTA = 200;

/** Por que a pessoa não consegue equipar esse Dote agora (null: consegue). */
function porQueNao(u: string, x: Dote): string | null {
  const d = dotesDe(u);
  if (!d.colecao.includes(x.chave)) {
    const f = feitoDo(x.chave);
    return f ? `🔒 feito: ${f.texto}${f.meta ? ` (${progressoDoFeito(u, x.chave)}/${f.meta})` : ""}` : "🔒 não tem ainda";
  }
  if (d.equipados.some((e) => e.chave === x.chave)) return "✅ equipado";
  const p = problemaAoEquipar(d.equipados.map((e) => e.chave), x.chave, limitesDe(u));
  return p ? `❌ ${p}` : null;
}

// ---------------- Tela principal ----------------

export async function telaDotes(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const f = FICHAS.pegar(u);
  if (!f) return cartao("aviso", [aviso("info", "Você precisa de ficha aprovada para ter Dotes.")], { efemera: true, modulo: "dotes" });
  if (faltamDotesDeNascimento(u)) return telaNascimento(u, cor, recado);
  const novas = sincronizarEscolhas(u, NOMES_DOS_MARCOS);
  conferirFeitosDaVida(u);
  const d = dotesDe(u);
  const lim = limitesDe(u);
  const extra = especiaisDoDestino(u).has("espaco_de_dote") ? 1 : 0;
  const agora = Date.now();
  const conta = contaDosDotes(u);
  const png = await desenharDotes(cor, {
    nome: f.nome,
    pd: { usados: custoTotal(d.equipados.map((e) => e.chave)), total: lim.pd },
    espacos: Array.from({ length: MAXIMO_DE_DOTES }, (_, n) => {
      const e = d.equipados[n];
      const x = e && dotePorChave(e.chave);
      if (x) return { dote: { emoji: x.emoji, nome: x.nome, categoria: x.categoria, custo: x.custo, escolha: nomeDaEscolha(x, e!.escolha), sintonia: emSintonia(e!, agora) ? `vale em ${Math.ceil((e!.desde + SINTONIA_MS - agora) / 60_000)} min` : null } };
      if (n < lim.espacos) return { dote: null };
      const g = DEGRAUS_DE_ESPACO.find((x) => x.espacos === n + 1 - extra);
      return { dote: null, trava: g ? `nível ${g.nivel}${g.marcos ? ` + ${g.marcos} marcos` : ""}` : "—" };
    }),
    categorias: CATEGORIAS.map(([chave, c]) => ({
      chave, nome: c.nome, emoji: c.emoji,
      dotes: dotesDa(chave).map((x) => ({ emoji: x.emoji, nome: x.nome, categoria: x.categoria, custo: x.custo, tem: d.colecao.includes(x.chave), equipado: d.equipados.some((e) => e.chave === x.chave), novo: !!d.novos?.includes(x.chave) })),
    })),
    colecao: { tem: d.colecao.length, de: DOTES.length },
    escolhas: d.escolhas?.length ?? 0,
    essencia: conta.essencia,
  });
  if (d.novos?.length) DOTES_DOS_PERSONAGENS.gravar(u, { ...d, novos: [] });
  const caixas = caixasNaSemana(u);
  const j = jornadaDe(u);
  return cartao(cor, [
    imagem("attachment://dotes.webp", `Dotes: ${d.equipados.map((e) => dotePorChave(e.chave)?.nome).filter(Boolean).join(", ") || "nenhum equipado"}. ${lim.pd} PD, ${lim.espacos} espaços.`.slice(0, 1000)),
    novas ? aviso("sucesso", `🎁 ${novas} Escolha(s) de Dote nova(s) (níveis e marcos)!`) : null,
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto(`-# PD = 3 + potencial ${j.somaDoPotencial} ÷ 10 + nível ${j.nivel} ÷ 10 + ${j.marcos} marcos ÷ 5 (até +3)${j.extraPd ? ` + ${j.extraPd} do Destino` : ""} ・ Dote novo vale depois de 1 h de sintonia`),
    menu("dote:cat", "📂 Ver uma categoria (e equipar)", CATEGORIAS.map(([chave, c]) => ({
      valor: chave, rotulo: c.nome, emoji: c.emoji, descricao: `${dotesDa(chave).filter((x) => d.colecao.includes(x.chave)).length} de 10 na coleção`,
    }))),
    d.equipados.length ? menu("dote:tirar", "➖ Tirar um Dote", d.equipados.map((e) => {
      const x = dotePorChave(e.chave)!;
      return { valor: x.chave, rotulo: x.nome, emoji: x.emoji, descricao: `${custoEmTexto(x.custo)} ・ volta para a coleção` };
    })) : null,
    menu("dote:conj", "🧥 Conjuntos (salvar ou usar)", Array.from({ length: CONJUNTOS_DE_DOTES }, (_, n) => {
      const c = d.conjuntos?.[n];
      const nomes = c?.map((x) => dotePorChave(x.chave)?.nome).filter(Boolean).join(", ");
      return [
        { valor: `u${n}`, rotulo: `Usar o conjunto ${n + 1}`, emoji: "🧥", descricao: (nomes || "vazio").slice(0, 100) },
        { valor: `s${n}`, rotulo: `Salvar os de agora no conjunto ${n + 1}`, emoji: "💾", descricao: "troca o que estava guardado" },
      ];
    }).flat()),
    divisoria(),
    linha(
      ...(d.escolhas?.length ? [botao({ id: "dote:escolha", rotulo: `Escolha de Dote (${d.escolhas.length})`, emoji: "🎁", estilo: ButtonStyle.Success })] : []),
      botao({ id: "dote:caixa", rotulo: `Caixa ・ ${PRECO_DA_CAIXA} (${caixas}/${CAIXAS_POR_SEMANA})`, emoji: "💎", estilo: ButtonStyle.Primary, desativado: caixas >= CAIXAS_POR_SEMANA || gemasDe(u) < PRECO_DA_CAIXA }),
      botao({ id: "dote:ess", rotulo: `${ESSENCIAS_POR_ESCOLHA} Essências → Escolha`, emoji: "💧", desativado: conta.essencia < ESSENCIAS_POR_ESCOLHA }),
      botao({ id: "prem:inicio", rotulo: "Premium", emoji: "💎" }),
      voltarAoPerfil(u),
    ),
    rodape("Escolhas: a cada 5 níveis e a cada marco ・ a caixa dá 1 Dote (repetido vira Essência)", "fofo", u),
  ], { anexos: [webp(png, "dotes.webp")], efemera: true, modulo: "dotes" });
}

// ---------------- Uma categoria ----------------

async function telaCategoria(u: string, cor: number, cat: CategoriaDeDote, recado?: Recado, pedindo?: string): Promise<Payload> {
  const c = CATEGORIAS_DE_DOTE[cat];
  const d = dotesDe(u);
  const lista = dotesDa(cat);
  const cartoes: CartaoDeDote[] = lista.map((x, n) => ({
    emoji: x.emoji, nome: x.nome, categoria: x.categoria, custo: x.custo, texto: x.futuro ? `${x.texto} 🔒 ${x.futuro}` : x.texto,
    estado: porQueNao(u, x), apagado: !d.colecao.includes(x.chave), numero: String(n + 1),
  }));
  const png = await desenharCartoesDeDotes(cor, c.nome, `${lista.filter((x) => d.colecao.includes(x.chave)).length} de 10 na coleção ・ ${limitesDe(u).pd} PD, ${custoTotal(d.equipados.map((e) => e.chave))} usados`, cartoes, c.emoji);
  const podem = lista.filter((x) => d.colecao.includes(x.chave) && !d.equipados.some((e) => e.chave === x.chave));
  const x = pedindo ? dotePorChave(pedindo) : null;
  return cartao(cor, [
    imagem("attachment://categoria.webp", lista.map((x) => `${x.nome}: ${x.texto}`).join(" | ").slice(0, 1000)),
    recado ? aviso(recado.tipo, recado.frase) : null,
    x?.escolha
      ? menu(`dote:esc:${x.chave}`, x.escolha === "atributo" ? `${x.nome}: qual atributo?` : `${x.nome}: qual elemento?`, x.escolha === "atributo"
        ? ATRIBUTOS.map((a) => ({ valor: a.chave, rotulo: a.nome, emoji: a.emoji, descricao: `+3 s nos minigames de ${a.nome}` }))
        : Object.entries(ELEMENTOS).map(([k, e]) => ({ valor: k, rotulo: e.nome, emoji: e.emoji, descricao: e.texto })))
      : podem.length
        ? menu("dote:eq", "➕ Equipar um Dote desta categoria", podem.map((x) => {
          const p = porQueNao(u, x);
          return { valor: x.chave, rotulo: `${x.nome} ・ ${custoEmTexto(x.custo)}`.slice(0, 100), emoji: x.emoji, descricao: (p ?? x.texto).slice(0, 100) };
        }))
        : texto("-# Nenhum Dote desta categoria para equipar agora."),
    linha(botao({ id: "dote:ver", rotulo: "Dotes", emoji: "🧩", estilo: ButtonStyle.Primary }), voltarAoPerfil(u)),
  ], { anexos: [webp(png, "categoria.webp")], efemera: true, modulo: "dotes" });
}

// ---------------- Escolha ----------------

async function telaEscolha(u: string, cor: number, recado?: Recado, categoriaLivre?: CategoriaDeDote): Promise<Payload> {
  const d = dotesDe(u);
  const primeira = d.escolhas?.[0];
  if (!primeira) return telaDotes(u, cor, recado ?? { tipo: "info", frase: "Você não tem Escolha guardada." });
  const e = abrirEscolha(u, primeira.id)!;
  const restam = (d.escolhas?.length ?? 1) - 1;
  if (e.tipo === "livre") {
    const cat = categoriaLivre;
    const lista = cat ? dotesDa(cat).filter((x) => !x.peculiaridade && !d.colecao.includes(x.chave)) : [];
    const filhos: Filho[] = [
      texto(`## 🎁 Escolha livre\nDe: **${e.de}**. Qualquer Dote que você ainda não tem.${restam ? `\n-# Mais ${restam} Escolha(s) depois desta.` : ""}`),
      recado ? aviso(recado.tipo, recado.frase) : null,
      menu(`dote:livre:${idNoBotao(e.id)}`, "Primeiro, a categoria", CATEGORIAS.map(([chave, c]) => ({ valor: chave, rotulo: c.nome, emoji: c.emoji, padrao: chave === cat }))),
    ];
    let anexos: AttachmentBuilder[] = [];
    if (cat && lista.length) {
      const png = await desenharCartoesDeDotes(cor, CATEGORIAS_DE_DOTE[cat].nome, "escolha 1", lista.map((x, n) => ({ emoji: x.emoji, nome: x.nome, categoria: x.categoria, custo: x.custo, texto: x.texto, numero: String(n + 1) })), CATEGORIAS_DE_DOTE[cat].emoji);
      anexos = [webp(png, "livre.webp")];
      filhos.splice(1, 0, imagem("attachment://livre.webp", lista.map((x) => x.nome).join(", ")));
      filhos.push(menu(`dote:pega:${idNoBotao(e.id)}`, "Com qual você fica?", lista.map((x) => ({ valor: x.chave, rotulo: `${x.nome} ・ ${custoEmTexto(x.custo)}`, emoji: x.emoji, descricao: x.texto.slice(0, 100) }))));
    } else if (cat) filhos.push(texto("-# Você já tem todos desta categoria."));
    filhos.push(linha(botao({ id: "dote:ver", rotulo: "Dotes", emoji: "🧩" })));
    return cartao(cor, filhos, { anexos, efemera: true, modulo: "dotes" });
  }
  const opcoes = (e.opcoes ?? []).map((k) => dotePorChave(k)!).filter(Boolean);
  const png = await desenharCartoesDeDotes(cor, "Escolha de Dote", `de ${e.de}${e.categoria ? ` ・ ${CATEGORIAS_DE_DOTE[e.categoria].nome}` : ""} ・ fique com 1`, opcoes.map((x, n) => ({
    emoji: x.emoji, nome: x.nome, categoria: x.categoria, custo: x.custo, texto: x.futuro ? `${x.texto} 🔒 ${x.futuro}` : x.texto, numero: String(n + 1),
    estado: d.colecao.includes(x.chave) ? "já tem (pegue outro)" : null,
  })), "🎁");
  return cartao(cor, [
    imagem("attachment://escolha.webp", opcoes.map((x) => `${x.nome}: ${x.texto}`).join(" | ").slice(0, 1000)),
    recado ? aviso(recado.tipo, recado.frase) : null,
    restam ? texto(`-# Mais ${restam} Escolha(s) depois desta.`) : null,
    opcoes.length
      ? linha(...opcoes.map((x, n) => botao({ id: `dote:pega:${idNoBotao(e.id)}:${x.chave}`, rotulo: `${n + 1}. ${x.nome}`.slice(0, 80), emoji: x.emoji, estilo: ButtonStyle.Success, desativado: d.colecao.includes(x.chave) })))
      : texto("-# Não sobrou Dote novo para sortear."),
    linha(botao({ id: "dote:ver", rotulo: "Dotes", emoji: "🧩" })),
  ], { anexos: [webp(png, "escolha.webp")], efemera: true, modulo: "dotes" });
}

// ---------------- Nascimento (fichas de antes dos Dotes) ----------------

const NASCIMENTO = colecao<{ opcoes: string[]; resorteios: number }>("dotes-nascimento");
function opcoesGuardadas(u: string): { opcoes: string[]; resorteios: number } {
  const g = NASCIMENTO.pegar(u);
  if (g) return g;
  const f = FICHAS.pegar(u)!;
  return NASCIMENTO.gravar(u, { opcoes: opcoesDeNascimento(f.potencial, f.raca), resorteios: 0 });
}

async function telaNascimento(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const g = opcoesGuardadas(u);
  const lista = g.opcoes.map((k) => dotePorChave(k)!).filter(Boolean);
  const png = await desenharCartoesDeDotes(cor, "Os seus Dotes de nascimento", `puxados pelo seu potencial ・ escolha ${DOTES_DE_NASCIMENTO}`, lista.map((x, n) => ({
    emoji: x.emoji, nome: x.nome, categoria: x.categoria, custo: x.custo, texto: x.texto, numero: String(n + 1),
  })));
  return cartao(cor, [
    imagem("attachment://nascimento.webp", lista.map((x) => `${x.nome}: ${x.texto}`).join(" | ").slice(0, 1000)),
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto(`Dotes são talentos pequenos: você começa com **${DOTES_DE_NASCIMENTO}** equipados e ganha mais com o tempo (a cada 5 níveis, a cada marco, caixas e feitos).\n-# ${limitesDe(u).pd} pontos de Dote (PD) para gastar ・ dá para re-sortear as opções ${RESORTEIOS_DE_NASCIMENTO} vez.`),
    menu("dote:nasc", `Escolha ${DOTES_DE_NASCIMENTO}`, lista.map((x) => ({ valor: x.chave, rotulo: `${x.nome} ・ ${custoEmTexto(x.custo)}`, emoji: x.emoji, descricao: x.texto.slice(0, 100) })), { min: DOTES_DE_NASCIMENTO, max: DOTES_DE_NASCIMENTO }),
    linha(
      botao({ id: "dote:resortear", rotulo: "Re-sortear as opções", emoji: "🎲", desativado: g.resorteios >= RESORTEIOS_DE_NASCIMENTO }),
      voltarAoPerfil(u),
    ),
  ], { anexos: [webp(png, "nascimento.webp")], efemera: true, modulo: "dotes" });
}

// ---------------- Botões ----------------

export async function tratarDotes(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("dote:") || !(i.isButton() || i.isStringSelectMenu())) return false;
  const u = i.user.id;
  const [, acao, a1, a2] = id.split(":");
  const cor = await corDoUsuario(i.guild, u);
  const valor = i.isStringSelectMenu() ? i.values[0] ?? "" : "";
  const mostrar = async (tela: Payload) => {
    if (!i.deferred && !i.replied) await i.deferUpdate();
    await i.editReply(edicao(tela));
  };
  const ok = (frase: string): Recado => ({ tipo: "sucesso", frase });
  const ruim = (frase: string): Recado => ({ tipo: "erro", frase });

  switch (acao) {
    case "abrir":
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      await i.editReply(edicao(await telaDotes(u, cor)));
      return true;
    case "ver":
      return void (await mostrar(await telaDotes(u, cor))), true;
    case "cat":
      return void (await mostrar(await telaCategoria(u, cor, valor as CategoriaDeDote))), true;
    case "eq": {
      const x = dotePorChave(valor);
      if (!x) return true;
      if (x.escolha) return void (await mostrar(await telaCategoria(u, cor, x.categoria, undefined, x.chave))), true;
      const r = equipar(u, x.chave);
      await mostrar(await telaCategoria(u, cor, x.categoria, r.ok ? ok(`**${x.nome}** equipado: vale em 1 h (sintonia).`) : ruim(r.erro)));
      return true;
    }
    case "esc": {
      const x = dotePorChave(a1);
      if (!x) return true;
      const r = equipar(u, x.chave, valor);
      await mostrar(await telaCategoria(u, cor, x.categoria, r.ok ? ok(`**${x.nome}** (${nomeDaEscolha(x, valor)}) equipado: vale em 1 h (sintonia).`) : ruim(r.erro)));
      return true;
    }
    case "tirar": {
      const r = desequipar(u, valor);
      await mostrar(await telaDotes(u, cor, r.ok ? ok(`**${r.dote.nome}** voltou para a coleção.`) : ruim(r.erro)));
      return true;
    }
    case "conj": {
      const n = Number(valor.slice(1));
      const r = valor.startsWith("s") ? salvarConjunto(u, n) : usarConjunto(u, n);
      await mostrar(await telaDotes(u, cor, r.ok ? ok(valor.startsWith("s") ? `Conjunto ${n + 1} salvo (${r.quantos} Dote(s)).` : `Conjunto ${n + 1} em uso: os que entraram valem em 1 h.`) : ruim(r.erro)));
      return true;
    }
    case "escolha":
      return void (await mostrar(await telaEscolha(u, cor))), true;
    case "livre":
      return void (await mostrar(await telaEscolha(u, cor, undefined, valor as CategoriaDeDote))), true;
    case "pega": {
      const chave = i.isStringSelectMenu() ? valor : a2 ?? "";
      const r = usarEscolha(u, idDoBotao(a1 ?? ""), chave);
      const tem = dotesDe(u).escolhas?.length;
      const recado = r.ok ? ok(`**${r.dote.emoji} ${r.dote.nome}** entrou na sua coleção! Equipe pela categoria dele.`) : ruim(r.erro);
      await mostrar(tem ? await telaEscolha(u, cor, recado) : await telaDotes(u, cor, recado));
      return true;
    }
    case "caixa": {
      await i.deferUpdate();
      const r = abrirCaixa(u);
      if (!r.ok) return void (await i.editReply(edicao(await telaDotes(u, cor, ruim(r.erro))))), true;
      if (r.escolha) return void (await i.editReply(edicao(await telaEscolha(u, cor, ok("Filho da Fortuna: a caixa abriu 2. Fique com 1."))))), true;
      const tela = edicao(await telaDotes(u, cor, r.repetido
        ? { tipo: "info", frase: `Saiu **${r.dote!.emoji} ${r.dote!.nome}**, que você já tem: virou 1 Essência.` }
        : ok(`Saiu **${r.dote!.emoji} ${r.dote!.nome}**! Ele entrou na sua coleção.`)));
      // A caixa abrindo em GIF (pedido do dono, 30/11/2026: "tudo gacha podia ter animação"): o brilho pelo custo do Dote.
      const d = r.dote!;
      const gif = await animarRevelacao({
        emoji: d.emoji, nome: d.nome, raridade: d.custo >= 4 ? "epico" : d.custo === 3 ? "raro" : "incomum", selo: `${d.custo} PD`,
        antes: "A caixa está abrindo...", titulo: r.repetido ? "REPETIDO: +1 ESSÊNCIA" : `${d.nome.toUpperCase()}!`, sub: CATEGORIAS_DE_DOTE[d.categoria].nome,
      });
      if (gif) {
        tela.components = [new ContainerBuilder().setAccentColor(cor).addMediaGalleryComponents(imagem("attachment://caixa.gif", `A Caixa de Dotes abriu: ${d.nome}`)), ...tela.components];
        tela.files = [new AttachmentBuilder(gif, { name: "caixa.gif" }), ...(tela.files ?? [])];
      }
      await i.editReply(tela);
      return true;
    }
    case "ess": {
      const r = trocarEssencia(u);
      await mostrar(r.ok ? await telaEscolha(u, cor, ok("As Essências viraram uma Escolha livre: escolha a categoria.")) : await telaDotes(u, cor, ruim(r.erro)));
      return true;
    }
    case "nascer":
      if (!i.deferred && !i.replied) await i.deferUpdate();
      return void (await i.editReply(edicao(await telaDotes(u, cor)))), true;
    case "resortear": {
      const g = transacao(() => {
        const atual = opcoesGuardadas(u);
        if (atual.resorteios >= RESORTEIOS_DE_NASCIMENTO) return false;
        const f = FICHAS.pegar(u)!;
        NASCIMENTO.gravar(u, { opcoes: opcoesDeNascimento(f.potencial, f.raca), resorteios: atual.resorteios + 1 });
        return true;
      });
      await mostrar(await telaNascimento(u, cor, g ? ok("Opções novas! Esse era o único re-sorteio.") : ruim("Você já usou o re-sorteio.")));
      return true;
    }
    case "nasc": {
      if (!faltamDotesDeNascimento(u) || !i.isStringSelectMenu()) return void (await mostrar(await telaDotes(u, cor))), true;
      const g = opcoesGuardadas(u);
      const escolhidos = i.values.filter((v) => g.opcoes.includes(v));
      const lim = limitesDe(u);
      if (escolhidos.length !== DOTES_DE_NASCIMENTO) return void (await mostrar(await telaNascimento(u, cor, ruim(`Escolha ${DOTES_DE_NASCIMENTO}.`)))), true;
      if (custoTotal(escolhidos) > lim.pd) return void (await mostrar(await telaNascimento(u, cor, ruim(`Esses dois custam ${custoTotal(escolhidos)} PD e você tem ${lim.pd}.`)))), true;
      nascerComDotes(u, escolhidos);
      NASCIMENTO.apagar(u);
      return void (await mostrar(await telaDotes(u, cor, ok("Seus 2 Dotes de nascimento estão equipados! Escolhas de níveis e marcos que você já tinha chegaram também.")))), true;
    }
  }
  return true;
}

export const botaoDosDotes = () => botao({ id: "dote:ver", rotulo: "Dotes", emoji: "🧩" });


