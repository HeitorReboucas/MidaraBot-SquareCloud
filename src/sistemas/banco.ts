// PAINEL DO BANCO (MiBank) do jogador: /celular → 💳 MidaraPay (só no celular, pedido do dono).
// Saldo da conta e da carteira, depositar, sacar, transferir pela CHAVE (confirmação mostra o
// personagem dono da chave e o valor por extenso), escolher a chave (uma vez: não troca nunca) e o
// extrato de 10 em 10. Tudo grátis por enquanto (decisão do dono). O dinheiro só muda de lugar por
// `mover` (src/sistemas/economia.ts), com lançamento no livro-razão.
//
// RANKING (pedido do dono, 25/11/2026): os 10 personagens com mais dinheiro (carteira + conta, com o valor) e
// quanto dinheiro existe no servidor (jogadores, caixas das empresas e reserva do MiBank).
//
// INVESTIMENTOS (pedido do dono, 25/11/2026): botão 📈 no banco; regras em src/sistemas/investimentos.ts.
//
// IDs: banco:<abrir|voltar|depositar|sacar|transferir|chave|ranking> | banco:extrato:<página>
//      banco:<investir|aplicar|resgatar|resgatetudo> | formulários bancoform:<aplicar|resgatar>
//      banco:enviar:<ordem> (ordem de uso único: dois cliques não transferem duas vezes) | banco:confirmarchave:<chave>
//      formulários bancoform:<depositar|sacar|transferir|chave>

import { randomUUID } from "node:crypto";
import { AttachmentBuilder, ButtonStyle, ModalBuilder, type ButtonInteraction, type Interaction, type ModalSubmitInteraction } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { COR, aviso, botao, cabecalho, cartao, divisoria, edicao, imagem, linha, rodape, texto, tituloComIcone, type Payload, type TipoAviso } from "../ui/container.ts";
import { desenharLista, desenharPay, linhasDaLista } from "../ui/apps-imagem.ts";
import { barraDoApp, horaDeBrasilia, inicioValido, navegacao, rolagem } from "./celular/nav.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { anexos } from "../ui/icone.ts";
import {
  CHAVE, SemSaldo, auditoria, chaveDe, donoDaChave, escolherChave, extratoDe, mover, nomeDaConta, saldoDaConta, saldoDe, validarChave,
  type Conta, type Lancamento,
} from "./economia.ts";
import { FICHAS } from "./ficha/dados.ts";
import { MOEDA, ienes, ienesPorExtenso, retratoDe } from "./mochila.ts";
import { campoDeTexto } from "./registro.ts";
import { TAXA_POR_DIA, aplicar, custoAntecipado, liberado, rendimentoDoDia, resgatar, tetoDe, PRAZO_MS } from "./investimentos.ts";
import { investimentoDe } from "./economia.ts";
import { tierDe } from "./celular/dados.ts";

/** O que o MidaraPay libera por tier (pedido do dono, 25/11/2026): transferir no II, investir no III, ranking no IV. */
export const TIER_PARA = { transferir: 2, investir: 3, ranking: 4 } as const;
const falta = (u: string, o: keyof typeof TIER_PARA) => tierDe(u) < TIER_PARA[o];
const NOME_DO_TIER = ["", "I", "II", "III", "IV"];

type Recado = { tipo: TipoAviso; frase: string };

/** Transferência confirmada na tela, esperando o clique (coleção "transferencias", id = ordem). */
const ORDENS = colecao<{ de: string; para: string; valor: number; criada: number }>("transferencias");
const ORDEM_VALE_MS = 10 * 60 * 1000;

/** Executa a ordem uma vez só: some da coleção na mesma transação que move o dinheiro. */
export function executarOrdem(ordem: string, quem: string): { ok: true; para: string; valor: number } | { ok: false; erro: string } {
  try {
    return transacao(() => {
      const o = ORDENS.pegar(ordem);
      if (!o || o.de !== quem) return { ok: false as const, erro: "Essa transferência já foi feita ou cancelada." };
      ORDENS.apagar(ordem);
      if (Date.now() - o.criada > ORDEM_VALE_MS) return { ok: false as const, erro: "A confirmação venceu. Faça a transferência de novo." };
      mover(`banco:${o.de}`, `banco:${o.para}`, o.valor, "transferencia", `Transferência: ${nome(o.de)} → ${nome(o.para)}`);
      return { ok: true as const, para: o.para, valor: o.valor };
    });
  } catch (e) {
    if (e instanceof SemSaldo) return { ok: false, erro: e.message };
    throw e;
  }
}
export const POR_PAGINA_DO_EXTRATO = 10;

const nome = (u: string) => FICHAS.pegar(u)?.nome ?? "essa pessoa";

/** Barra do app no topo das telas do banco só de texto (as outras têm a imagem). */
const barraDoPay = () => barraDoApp("MidaraPay");
const png = (b: Buffer) => [new AttachmentBuilder(b, { name: "app.png" })];

/** A tela do MidaraPay (pedido do dono, 25/11/2026: "seguindo o celular"): o cartão do MiBank em imagem, na cor pessoal. */
export async function telaBanco(usuario: string, recado?: Recado, cor: number = COR.personagens): Promise<Payload> {
  const chave = chaveDe(usuario);
  const c: Conta = `banco:${usuario}`;
  const movimentos = extratoDe(c).slice(0, 8).map((l) => {
    const entrou = l.para === c;
    return { descricao: `${entrou ? "de" : "para"} ${nomeDaConta(entrou ? l.de : l.para)} ・ ${l.descricao}`, valor: ienes(l.valor), entrou };
  });
  const img = await desenharPay(cor, horaDeBrasilia(), {
    nome: nome(usuario), conta: ienes(saldoDaConta(usuario)), carteira: ienes(saldoDe(`carteira:${usuario}`)), investido: ienes(investimentoDe(usuario).saldo),
    chave: chave ?? null, movimentos,
  });
  return cartao(cor, [
    imagem("attachment://app.png", "MidaraPay"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto(chave
      ? `-# 🔑 Sua chave: **${chave}** ・ a carteira é o dinheiro do /dar e da mesa; a conta recebe salário e transferências`
      : "-# 🔑 Sem chave: escolha uma para receber transferências"),
    linha(
      botao({ id: "banco:depositar", rotulo: "Depositar", emoji: "⬇️", estilo: ButtonStyle.Primary }),
      botao({ id: "banco:sacar", rotulo: "Sacar", emoji: "⬆️" }),
      botao({ id: "banco:transferir", rotulo: falta(usuario, "transferir") ? "Transferir (tier II)" : "Transferir", emoji: "💸", estilo: ButtonStyle.Success, desativado: falta(usuario, "transferir") }),
      botao({ id: "banco:extrato:0:t", rotulo: "Extrato", emoji: "🧾" }),
      botao({ id: "banco:ranking", rotulo: falta(usuario, "ranking") ? "Ranking (tier IV)" : "Ranking", emoji: "🏆", desativado: falta(usuario, "ranking") }),
    ),
    navegacao(null,
      botao({ id: "banco:investir", rotulo: falta(usuario, "investir") ? "Investimentos (tier III)" : "Investimentos", emoji: "📈", estilo: ButtonStyle.Success, desativado: falta(usuario, "investir") && !investimentoDe(usuario).saldo }),
      ...(chave ? [] : [botao({ id: "banco:chave", rotulo: "Escolher minha chave", emoji: "🔑", estilo: ButtonStyle.Primary })]),
    ),
  ], { anexos: png(img), efemera: true, modulo: "banco" });
}

// ---------------- Investimentos ----------------

async function telaInvestimentos(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const inv = investimentoDe(u);
  const teto = tetoDe(u);
  const livre = liberado(u);
  const libera = inv.desde ? new Date(inv.desde + PRAZO_MS).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MidaraPay", emoji: "📈" }, `Investimentos ・ ${(TAXA_POR_DIA * 100).toLocaleString("pt-BR")}% ao dia`, {
    resumo: [{ rotulo: "Aplicado agora", valor: ienes(inv.saldo) }, { rotulo: "Rende amanhã", valor: `~${ienes(inv.saldo ? rendimentoDoDia(inv.saldo) : 0)}`, cor: "#3F8F5A" }],
    frase: "Renda passiva bem baixa, paga pela reserva do MiBank. Cada aplicação recomeça o prazo de 7 dias.",
    rotulo: "Sua aplicação",
    linhas: [
      { emoji: "💰", titulo: "Você aplicou", sub: "Soma das aplicações", direita: ienes(inv.principal) },
      { emoji: "🌱", titulo: "Já rendeu", sub: "No total, desde a primeira", direita: ienes(inv.rendido), corDireita: "#3F8F5A" },
      { emoji: "📱", titulo: "Teto do seu celular", sub: "Quanto dá para deixar aplicado", direita: ienes(teto) },
      { emoji: "🏦", titulo: "Na sua conta", sub: "De onde sai a aplicação", direita: ienes(saldoDaConta(u)) },
      ...(inv.saldo ? [livre
        ? { emoji: "✅", titulo: "Prazo cumprido", sub: "Resgate quanto quiser, sem multa", destaque: true }
        : { emoji: "⏳", titulo: `Libera em ${libera}`, sub: "Antes: só resgate total, sem o rendimento e com 2% de multa" }] : []),
    ],
  });
  return cartao(cor, [
    imagem("attachment://app.png", "Investimentos"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    linha(
      botao({ id: "banco:aplicar", rotulo: "Aplicar", emoji: "➕", estilo: ButtonStyle.Success, desativado: inv.saldo >= teto }),
      botao({ id: "banco:resgatar", rotulo: livre ? "Resgatar" : "Resgatar tudo (antecipado)", emoji: "➖", estilo: livre ? ButtonStyle.Primary : ButtonStyle.Danger, desativado: !inv.saldo }),
    ),
    navegacao({ id: "banco:voltar", rotulo: "MidaraPay" }),
  ], { anexos: png(img), efemera: true, modulo: "banco" });
}

/** Resgate antes do prazo: mostra o que se perde e pede confirmação. */
async function telaResgateAntecipado(u: string): Promise<Payload> {
  const a = anexos();
  const { perde, multa, recebe } = custoAntecipado(u);
  return cartao("personagens", [
    barraDoPay(),
    tituloComIcone(await a.icone("⚠️"), "⚠️", "Resgatar antes do prazo?", "O prazo de 7 dias ainda não acabou", "brilho"),
    divisoria(),
    texto([
      `Você recebe **${ienesPorExtenso(recebe)}** na conta.`,
      `-# Perde o rendimento: ${ienes(perde)} ・ multa de 2%: ${ienes(multa)} (os dois voltam para a reserva)`,
    ].join("\n")),
    divisoria(),
    linha(botao({ id: "banco:resgatetudo", rotulo: "Resgatar tudo mesmo assim", emoji: "➖", estilo: ButtonStyle.Danger })),
    navegacao({ id: "banco:investir", rotulo: "Voltar" }),
  ], { anexos: a.lista, efemera: true, modulo: "banco" });
}

// ---------------- Ranking ----------------

/** Patrimônio em dinheiro de cada personagem (carteira + conta), do maior para o menor. */
export function ranking(): { usuario: string; nome: string; total: number }[] {
  return FICHAS.todos()
    .map(([u, f]) => ({ usuario: u, nome: f.nome, total: saldoDe(`carteira:${u}`) + saldoDaConta(u) }))
    .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
}

const MEDALHAS = ["🥇", "🥈", "🥉"];

async function telaRanking(usuario: string, cor: number): Promise<Payload> {
  const lista = ranking();
  const minha = lista.findIndex((x) => x.usuario === usuario);
  const t = auditoria();
  const jogadores = t.carteiras + t.contas + t.investimentos;
  const pct = (v: number) => (t.emitido ? `${Math.round((v / t.emitido) * 100)}%` : "0%");
  const linhaDe = (x: { usuario: string; nome: string; total: number }, n: number) => ({
    emoji: MEDALHAS[n] ?? "🏅", numero: n >= 3 ? n + 1 : undefined, titulo: x.nome, direita: ienes(x.total), destaque: x.usuario === usuario,
    sub: x.usuario === usuario ? `Você ・ ${n + 1}º lugar` : `${n + 1}º lugar`,
  });
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MidaraPay", emoji: "🏆" }, "Ranking do MiBank ・ carteira + conta", {
    resumo: [{ rotulo: `Jogadores ${pct(jogadores)}`, valor: ienes(jogadores) }, { rotulo: `Empresas ${pct(t.caixas)}`, valor: ienes(t.caixas) }, { rotulo: `Reserva ${pct(t.reserva)}`, valor: ienes(t.reserva) }],
    rotulo: `Os mais ricos ・ ${ienes(t.emitido)} no servidor`,
    altura: 78,
    linhas: [...lista.slice(0, 10).map(linhaDe), ...(minha >= 10 ? [linhaDe(lista[minha]!, minha)] : [])],
    vazio: { emoji: "🏆", frase: "Ninguém tem dinheiro ainda." },
  });
  return cartao(cor, [
    imagem("attachment://app.png", "Ranking do MiBank"),
    texto("-# O dinheiro só muda de mãos: nada nasce nem some."),
    navegacao({ id: "banco:voltar", rotulo: "MidaraPay" }),
  ], { anexos: png(img), efemera: true, modulo: "banco" });
}

/** Uma linha do extrato, vista pela conta `c`. */
function linhaDoExtrato(l: Lancamento, c: Conta, saldoDepois: number): string {
  const entrou = l.para === c;
  const outro = entrou ? nomeDaConta(l.de) : nomeDaConta(l.para);
  const quando = `<t:${Math.floor(Date.parse(l.em) / 1000)}:d>`;
  return `${entrou ? "🟢 +" : "🔴 −"}**${ienes(l.valor)}** ・ ${entrou ? "de" : "para"} ${outro}\n-# ${quando} ・ ${l.descricao} ・ saldo ${ienes(saldoDepois)}`;
}

/** O extrato da conta `c`, 10 por página, com o saldo depois de cada movimento. Serve ao jogador e à equipe. */
export function blocoDoExtrato(c: Conta, pagina: number): { texto: string; paginas: number; pagina: number } {
  const todos = extratoDe(c);
  // Saldo depois de cada lançamento: anda do saldo atual para trás.
  let saldo = saldoDe(c);
  const comSaldo = todos.map((l) => {
    const depois = saldo;
    saldo -= l.para === c ? l.valor : -l.valor;
    return { l, depois };
  });
  const paginas = Math.max(1, Math.ceil(comSaldo.length / POR_PAGINA_DO_EXTRATO));
  const p = Math.min(Math.max(0, pagina), paginas - 1);
  const daPagina = comSaldo.slice(p * POR_PAGINA_DO_EXTRATO, (p + 1) * POR_PAGINA_DO_EXTRATO);
  return { texto: daPagina.length ? daPagina.map(({ l, depois }) => linhaDoExtrato(l, c, depois)).join("\n") : "-# Nenhuma movimentação ainda.", paginas, pagina: p };
}

/** O extrato no app (imagem), com rolagem: do mais novo para o mais antigo, com o saldo depois de cada um. */
async function telaExtrato(usuario: string, inicio: number, cor: number): Promise<Payload> {
  const c: Conta = `banco:${usuario}`;
  const todos = extratoDe(c);
  let saldo = saldoDe(c);
  const comSaldo = todos.map((l) => {
    const depois = saldo;
    saldo -= l.para === c ? l.valor : -l.valor;
    return { l, depois };
  });
  const janela = linhasDaLista({ resumo: true, rotulo: true });
  const i = inicioValido(inicio, comSaldo.length, janela);
  const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MidaraPay", emoji: "🧾" }, `Extrato de ${nome(usuario)}`, {
    resumo: [{ rotulo: "Saldo na conta", valor: ienes(saldoDaConta(usuario)) }, { rotulo: "Movimentos", valor: String(comSaldo.length) }],
    rotulo: comSaldo.length ? `Do mais novo ・ ${i + 1}-${Math.min(comSaldo.length, i + janela)} de ${comSaldo.length}` : "Movimentações",
    linhas: comSaldo.slice(i, i + janela).map(({ l, depois }) => {
      const entrou = l.para === c;
      return {
        emoji: entrou ? "📥" : "📤", titulo: `${entrou ? "de" : "para"} ${nomeDaConta(entrou ? l.de : l.para)}`,
        sub: `${dia(l.em)} ・ ${l.descricao} ・ saldo ${ienes(depois)}`, direita: `${entrou ? "+" : "−"} ${ienes(l.valor)}`, corDireita: entrou ? "#3F8F5A" : "#C2415B",
      };
    }),
    posicao: { inicio: i, total: comSaldo.length },
    vazio: { emoji: "🧾", frase: "Nenhuma movimentação ainda." },
  });
  return cartao(cor, [
    imagem("attachment://app.png", `Extrato de ${nome(usuario)}`),
    rolagem("banco:extrato", i, comSaldo.length, janela, Math.max(1, janela - 2), { topo: "Mais novos", fim: "Mais antigos" }),
    navegacao({ id: "banco:voltar", rotulo: "MidaraPay" }),
  ], { anexos: png(img), efemera: true, modulo: "banco" });
}

async function telaConfirmarTransferencia(de: string, para: string, chave: string, valor: number): Promise<Payload> {
  const a = anexos();
  const ordem = randomUUID();
  ORDENS.gravar(ordem, { de, para, valor, criada: Date.now() });
  return cartao("personagens", [
    barraDoPay(),
    tituloComIcone(await retratoDe(a, para, "💸"), "💸", `Transferir para ${nome(para)}?`, `Chave ${chave} ・ <@${para}>`, "brilho"),
    divisoria(),
    texto(`**Valor:** ${ienesPorExtenso(valor)}\n**Sai de:** sua conta (fica com ${ienes(saldoDaConta(de) - valor)})`),
    aviso("aviso", "Confira o NOME do personagem: transferência feita não volta."),
    divisoria(),
    linha(botao({ id: `banco:enviar:${ordem}`, rotulo: "Transferir", emoji: "✅", estilo: ButtonStyle.Success })),
    navegacao({ id: "banco:voltar", rotulo: "Cancelar" }),
  ], { anexos: a.lista, efemera: true, modulo: "banco" });
}

async function telaConfirmarChave(chave: string): Promise<Payload> {
  const a = anexos();
  return cartao("personagens", [
    barraDoPay(),
    tituloComIcone(await a.icone("🔑"), "🔑", `Sua chave será "${chave}"?`, "Quem souber a chave pode te transferir", "brilho"),
    divisoria(),
    aviso("aviso", "A chave NÃO troca nunca depois de escolhida. Confira a escrita."),
    divisoria(),
    linha(botao({ id: `banco:confirmarchave:${chave}`, rotulo: "Confirmar", emoji: "✅", estilo: ButtonStyle.Success })),
    navegacao({ id: "banco:voltar", rotulo: "Cancelar" }),
  ], { anexos: a.lista, efemera: true, modulo: "banco" });
}

const formulario = (acao: string, titulo: string, campos: ReturnType<typeof campoDeTexto>[]) =>
  new ModalBuilder().setCustomId(`bancoform:${acao}`).setTitle(titulo).addLabelComponents(...campos);

const valorDe = (t: string) => Number(t.replace(/\./g, "").trim());

/** Trata `banco:*` e `bancoform:*`. Sempre na conta de QUEM CLICOU. Devolve true se era nosso. */
export async function tratarBanco(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("banco:") && !id.startsWith("bancoform:")) return false;
  if (!i.isRepliable()) return true;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) {
    await i.reply(cartao("aviso", [aviso("info", "Você ainda não tem ficha aprovada: a conta é do personagem.")], { efemera: true, modulo: "banco" }));
    return true;
  }
  if (i.isButton()) await clique(i, id.split(":").slice(1));
  else if (i.isModalSubmit()) await formularioEnviado(i, id.slice("bancoform:".length));
  return true;
}

async function clique(i: ButtonInteraction, [acao = "", a1 = ""]: string[]) {
  const u = i.user.id;
  const cor = await corDoUsuario(i.guild, u);
  const inicioDoBanco = (r?: Recado) => telaBanco(u, r, cor);
  const tela = async (p: Promise<Payload>) => void (await i.update(edicao(await p)));
  if (acao === "abrir") return void (await i.reply(await inicioDoBanco()));
  // Botão antigo (celular trocado): o tier manda.
  // Quem trocou para um celular mais simples ainda resgata o que já aplicou; só não aplica mais.
  const bloqueio = acao === "transferir" ? "transferir" : acao === "ranking" ? "ranking"
    : acao === "aplicar" || (acao === "investir" && !investimentoDe(u).saldo) ? "investir" : null;
  if (bloqueio && falta(u, bloqueio)) return tela(inicioDoBanco({ tipo: "bloqueio", frase: `Isso pede um celular tier ${NOME_DO_TIER[TIER_PARA[bloqueio]]} ou melhor.` }));
  if (acao === "voltar") return tela(inicioDoBanco());
  if (acao === "extrato") return tela(telaExtrato(u, Number(a1) || 0, cor));
  if (acao === "ranking") return tela(telaRanking(u, cor));
  if (acao === "investir") return tela(telaInvestimentos(u, cor));
  if (acao === "aplicar") {
    const espaco = Math.max(0, tetoDe(u) - investimentoDe(u).saldo);
    return void (await i.showModal(formulario("aplicar", "Aplicar no investimento", [campoDeTexto("valor", `Quanto (até ${ienes(Math.min(espaco, saldoDaConta(u)))})`, { max: 12 })])));
  }
  if (acao === "resgatar") {
    if (!liberado(u)) return tela(telaResgateAntecipado(u));
    return void (await i.showModal(formulario("resgatar", "Resgatar para a conta", [campoDeTexto("valor", `Quanto (aplicado: ${ienes(investimentoDe(u).saldo)})`, { max: 12 })])));
  }
  if (acao === "resgatetudo") {
    const r = resgatar(u, investimentoDe(u).saldo);
    return tela(telaInvestimentos(u, cor, r.ok ? { tipo: "sucesso", frase: `Resgatado: ${ienes(r.recebido)} na conta${r.multa ? ` (multa ${ienes(r.multa)}, rendimento perdido ${ienes(r.perdeu)})` : ""}.` } : { tipo: "erro", frase: r.erro }));
  }
  if (acao === "depositar") return void (await i.showModal(formulario("depositar", "Depositar na conta", [campoDeTexto("valor", `Quanto (em mãos: ${ienes(saldoDe(`carteira:${u}`))})`, { max: 12 })])));
  if (acao === "sacar") return void (await i.showModal(formulario("sacar", "Sacar da conta", [campoDeTexto("valor", `Quanto (na conta: ${ienes(saldoDaConta(u))})`, { max: 12 })])));
  if (acao === "transferir") {
    return void (await i.showModal(formulario("transferir", "Transferir", [
      campoDeTexto("chave", "Chave de quem recebe", { max: CHAVE.max }),
      campoDeTexto("valor", `Quanto (na conta: ${ienes(saldoDaConta(u))})`, { max: 12 }),
    ])));
  }
  if (acao === "chave") {
    if (chaveDe(u)) return tela(inicioDoBanco({ tipo: "info", frase: "Sua chave já foi escolhida e não troca." }));
    return void (await i.showModal(formulario("chave", "Escolher minha chave", [
      campoDeTexto("chave", `Chave (${CHAVE.min} a ${CHAVE.max}: letras, números, . e _)`, { min: CHAVE.min, max: CHAVE.max, ajuda: "Não troca nunca depois de escolhida." }),
    ])));
  }
  if (acao === "confirmarchave") {
    const r = escolherChave(u, a1);
    return tela(inicioDoBanco(r.ok ? { tipo: "sucesso", frase: `Chave **${r.chave}** escolhida! Passe para quem for te transferir.` } : { tipo: "erro", frase: r.erro }));
  }
  if (acao === "enviar") {
    const r = executarOrdem(a1, u);
    return tela(inicioDoBanco(r.ok ? { tipo: "sucesso", frase: `${ienes(r.valor)} transferidos para **${nome(r.para)}**.` } : { tipo: "erro", frase: r.erro }));
  }
}

async function formularioEnviado(i: ModalSubmitInteraction, acao: string) {
  const u = i.user.id;
  const cor = await corDoUsuario(i.guild, u);
  const inicioDoBanco = (r?: Recado) => telaBanco(u, r, cor);
  const tela = async (p: Promise<Payload>) => void (await (i.isFromMessage() ? i.update(edicao(await p)) : i.reply(await p)));
  const erro = (frase: string) => tela(inicioDoBanco({ tipo: "erro", frase }));
  if (acao === "chave") {
    const v = validarChave(i.fields.getTextInputValue("chave"), u);
    return v.ok ? tela(telaConfirmarChave(v.chave)) : erro(v.erro);
  }
  const valor = valorDe(i.fields.getTextInputValue("valor"));
  if (acao === "aplicar") {
    const r = aplicar(u, valor);
    return tela(telaInvestimentos(u, cor, r.ok ? { tipo: "sucesso", frase: `Aplicado: ${ienes(valor)}. O prazo de 7 dias recomeçou.` } : { tipo: "erro", frase: r.erro }));
  }
  if (acao === "resgatar") {
    const r = resgatar(u, valor);
    return tela(telaInvestimentos(u, cor, r.ok ? { tipo: "sucesso", frase: `Resgatado: ${ienes(r.recebido)} na conta.` } : { tipo: "erro", frase: r.erro }));
  }
  if (acao === "transferir") {
    const chave = i.fields.getTextInputValue("chave").trim().toLowerCase();
    const para = donoDaChave(chave);
    if (!para) return erro("Não existe conta com essa chave.");
    if (para === u) return erro("Essa chave é a sua.");
    if (!FICHAS.pegar(para)) return erro("O dono dessa chave não tem ficha aprovada.");
    if (!Number.isInteger(valor) || valor < 1) return erro(`O valor é um número inteiro de ${MOEDA}.`);
    if (valor > saldoDaConta(u)) return erro(`Saldo insuficiente: tem ${ienes(saldoDaConta(u))} na conta.`);
    return tela(telaConfirmarTransferencia(u, para, chave, valor));
  }
  try {
    if (acao === "depositar") mover(`carteira:${u}`, `banco:${u}`, valor, "deposito", "Depósito");
    else if (acao === "sacar") mover(`banco:${u}`, `carteira:${u}`, valor, "saque", "Saque");
  } catch (e) {
    if (!(e instanceof SemSaldo)) throw e;
    return erro(e.message);
  }
  return tela(inicioDoBanco({ tipo: "sucesso", frase: `${acao === "depositar" ? "Depositado" : "Sacado"}: ${ienes(valor)}.` }));
}
