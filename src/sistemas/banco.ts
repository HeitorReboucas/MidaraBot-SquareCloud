// PAINEL DO BANCO (MiBank) do jogador: /celular → 💳 MiBank (só no celular, pedido do dono).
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
//      banco:investir (abre src/sistemas/investir-telas.ts, IDs inv:*) | banco:<emprestimo|quitar> | banco:emp:<semanas>
//      (formulário bancoform:emp:<semanas>)
//      banco:enviar:<ordem> (ordem de uso único: dois cliques não transferem duas vezes) | banco:confirmarchave:<chave>
//      formulários bancoform:<depositar|sacar|transferir|chave>

import { comAtalhoDoGuia } from "../guias/atalho.ts";
import { randomUUID } from "node:crypto";
import { AttachmentBuilder, ButtonStyle, MessageFlags, ModalBuilder, type ButtonInteraction, type Interaction, type ModalSubmitInteraction } from "discord.js";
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
import { telaInvestir } from "./investir-telas.ts";
import { MINIMO, PRAZOS, SALARIOS_DE_LIMITE, cobrar, emprestimoDe, limiteDe, nomeSujo, pegar, quitar, simular, type Prazo } from "./emprestimos.ts";
import { investimentoDe } from "./economia.ts";
import { tierDe } from "./celular/dados.ts";
import { ehContaAdmin } from "./conta-admin.ts";

/** O que o MiBank libera por tier (pedido do dono, 25/11/2026): transferir no II, investir no II (poupança; o resto no III), ranking no IV. */
export const TIER_PARA = { transferir: 2, investir: 2, ranking: 4 } as const;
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
const barraDoPay = () => barraDoApp("MiBank");
const png = (b: Buffer) => [new AttachmentBuilder(b, { name: "app.png" })];

/** A tela do MiBank (pedido do dono, 25/11/2026: "seguindo o celular"): o cartão do MiBank em imagem, na cor pessoal. */
async function telaBancoSemAtalho(usuario: string, recado?: Recado, cor: number = COR.personagens): Promise<Payload> {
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
    imagem("attachment://app.png", "MiBank"),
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
      botao({ id: "banco:investir", rotulo: falta(usuario, "investir") ? "Investimentos (tier II)" : "Investimentos", emoji: "📈", estilo: ButtonStyle.Success, desativado: falta(usuario, "investir") && !investimentoDe(usuario).saldo }),
      botao({ id: "banco:emprestimo", rotulo: nomeSujo(usuario) ? "Empréstimo (atrasado)" : "Empréstimo", emoji: "💸", estilo: nomeSujo(usuario) ? ButtonStyle.Danger : ButtonStyle.Secondary }),
      ...(chave ? [] : [botao({ id: "banco:chave", rotulo: "Escolher minha chave", emoji: "🔑", estilo: ButtonStyle.Primary })]),
    ),
  ], { anexos: png(img), efemera: true, modulo: "banco" });
}

// ---------------- Empréstimo (src/sistemas/emprestimos.ts) ----------------

async function telaEmprestimo(u: string, cor: number, recado?: Recado): Promise<Payload> {
  cobrar(u);
  const e = emprestimoDe(u);
  const limite = limiteDe(u);
  const data = (ms: number) => new Date(ms).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MiBank", emoji: "💸" }, "Empréstimo", {
    resumo: [{ rotulo: "Seu limite", valor: ienes(e ? 0 : limite) }, { rotulo: "Você deve", valor: ienes(e?.restante ?? 0), cor: e ? "#B3445A" : undefined }],
    frase: e
      ? e.atrasoDesde ? "⚠️ Nome sujo: há parcela vencida. O salário vai direto para a dívida e o atraso tem juros de 1% ao dia." : "A parcela sai sozinha da sua conta toda semana."
      : `Até ${SALARIOS_DE_LIMITE} salários do seu cargo. O dinheiro cai na conta e você paga em parcelas semanais.`,
    rotulo: e ? "Seu empréstimo" : "Prazos",
    linhas: e
      ? [
        { emoji: "💰", titulo: `Pegou ${ienes(e.valor)}`, sub: `Em ${e.semanas} semanas, ${pctTexto(PRAZOS[e.semanas])} de juros`, direita: ienes(e.restante) },
        { emoji: "📅", titulo: "Próxima parcela", sub: `Vence ${data(e.proxima)}`, direita: ienes(Math.min(e.parcela, e.restante - e.vencido)) },
        ...(e.vencido ? [{ emoji: "⚠️", titulo: "Vencido", sub: "Com multa e juros de atraso", direita: ienes(e.vencido), corDireita: "#B3445A", destaque: true }] : []),
        { emoji: "🏦", titulo: "Na sua conta", sub: "De onde sai a parcela", direita: ienes(saldoDaConta(u)) },
      ]
      : (Object.keys(PRAZOS) as `${Prazo}`[]).map((s) => {
        const n = Number(s) as Prazo;
        const ex = simular(limite || 1_000, n);
        return { emoji: "📜", titulo: `${n} semanas ・ ${pctTexto(PRAZOS[n])} de juros`, sub: `Ex.: ${ienes(limite || 1_000)} → ${n}× ${ienes(ex.parcela)}`, direita: ienes(ex.total) };
      }),
  });
  return cartao(cor, [
    imagem("attachment://app.png", "Empréstimo"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    e
      ? linha(botao({ id: "banco:quitar", rotulo: `Quitar (${ienes(e.restante)})`, emoji: "✅", estilo: ButtonStyle.Success }))
      : linha(...(Object.keys(PRAZOS) as `${Prazo}`[]).map((s) => botao({ id: `banco:emp:${s}`, rotulo: `${s} semanas`, emoji: "💸", estilo: ButtonStyle.Primary, desativado: !limite }))),
    limite || e ? null : texto("-# O empréstimo é pelo salário: arrume um emprego no MiJobs para liberar."),
    navegacao({ id: "banco:voltar", rotulo: "MiBank" }),
  ], { anexos: png(img), efemera: true, modulo: "banco" });
}
const pctTexto = (x: number) => `${(x * 100).toLocaleString("pt-BR")}%`;

// ---------------- Ranking ----------------

/** Patrimônio em dinheiro de cada personagem (carteira + conta), do maior para o menor. */
export function ranking(): { usuario: string; nome: string; total: number }[] {
  return FICHAS.todos()
    .filter(([u]) => !ehContaAdmin(u)) // conta de admin fica fora do ranking (dinheiro infinito)
    .map(([u, f]) => ({ usuario: u, nome: f.nome, total: saldoDe(`carteira:${u}`) + saldoDaConta(u) }))
    .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
}

const MEDALHAS = ["🥇", "🥈", "🥉"];
/** Valor curto para as caixinhas do ranking (a cheia não cabe: "M¥ 95.000.000" virava "M¥ 95.00···"). */
export function ienesCurtos(n: number): string {
  const um = (v: number) => (v < 10 ? (Math.floor(v * 10) / 10).toLocaleString("pt-BR") : Math.floor(v).toLocaleString("pt-BR"));
  if (n >= 1e9) return `M¥ ${um(n / 1e9)} bi`;
  if (n >= 1e6) return `M¥ ${um(n / 1e6)} mi`;
  if (n >= 1e5) return `M¥ ${um(n / 1e3)} mil`;
  return ienes(n);
}
/** Linhas do ranking mais baixas e sem a linha de baixo (o lugar já está na medalha/número): cabem os 10 e "você". */
const ALTURA_DO_RANKING = 72;

async function telaRanking(usuario: string, cor: number): Promise<Payload> {
  const lista = ranking();
  const minha = lista.findIndex((x) => x.usuario === usuario);
  const t = auditoria();
  const jogadores = t.carteiras + t.contas + t.investimentos;
  const pct = (v: number) => (t.emitido ? `${Math.round((v / t.emitido) * 100)}%` : "0%");
  const linhaDe = (x: { usuario: string; nome: string; total: number }, n: number) => ({
    emoji: MEDALHAS[n] ?? "🏅", numero: n >= 3 ? n + 1 : undefined, titulo: x.usuario === usuario ? `Você ・ ${x.nome}` : x.nome,
    direita: ienes(x.total), destaque: x.usuario === usuario,
  });
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MiBank", emoji: "🏆" }, "Ranking ・ carteira + conta", {
    resumo: [{ rotulo: `Jogadores ${pct(jogadores)}`, valor: ienesCurtos(jogadores) }, { rotulo: `Empresas ${pct(t.caixas)}`, valor: ienesCurtos(t.caixas) }, { rotulo: `Reserva ${pct(t.reserva)}`, valor: ienesCurtos(t.reserva) }],
    rotulo: `Os mais ricos ・ ${ienes(t.emitido)} no servidor`,
    altura: ALTURA_DO_RANKING,
    linhas: [...lista.slice(0, 10).map(linhaDe), ...(minha >= 10 ? [linhaDe(lista[minha]!, minha)] : [])],
    vazio: { emoji: "🏆", frase: "Ninguém tem dinheiro ainda." },
  });
  return cartao(cor, [
    imagem("attachment://app.png", "Ranking do MiBank"),
    texto("-# O dinheiro só muda de mãos: nada nasce nem some."),
    navegacao({ id: "banco:voltar", rotulo: "MiBank" }),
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
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MiBank", emoji: "🧾" }, `Extrato de ${nome(usuario)}`, {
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
    navegacao({ id: "banco:voltar", rotulo: "MiBank" }),
  ], { anexos: png(img), efemera: true, modulo: "banco" });
}

async function telaConfirmarTransferencia(de: string, para: string, chave: string, valor: number): Promise<Payload> {
  const a = anexos();
  const ordem = randomUUID();
  ORDENS.gravar(ordem, { de, para, valor, criada: Date.now() });
  return cartao("banco", [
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
  return cartao("banco", [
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
  // Responde ao clique ANTES de desenhar a imagem: o Discord dá 3 s, e desenhar num servidor lento passa disso.
  const tela = async (p: Promise<Payload>) => {
    await i.deferUpdate();
    await i.editReply(edicao(await p));
  };
  if (acao === "abrir") return void (await i.reply(await inicioDoBanco()));
  // Botão antigo (celular trocado): o tier manda.
  // Quem trocou para um celular mais simples ainda resgata o que já aplicou; só não aplica mais.
  const bloqueio = acao === "transferir" ? "transferir" : acao === "ranking" ? "ranking"
    : acao === "investir" && !investimentoDe(u).saldo ? "investir" : null;
  if (bloqueio && falta(u, bloqueio)) return tela(inicioDoBanco({ tipo: "bloqueio", frase: `Isso pede um celular tier ${NOME_DO_TIER[TIER_PARA[bloqueio]]} ou melhor.` }));
  if (acao === "voltar") return tela(inicioDoBanco());
  if (acao === "extrato") return tela(telaExtrato(u, Number(a1) || 0, cor));
  if (acao === "ranking") return tela(telaRanking(u, cor));
  if (acao === "emprestimo") return tela(telaEmprestimo(u, cor));
  if (acao === "quitar") {
    const r = quitar(u);
    return tela(telaEmprestimo(u, cor, r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro }));
  }
  if (acao === "emp") {
    return void (await i.showModal(formulario(`emp:${a1}`, `Empréstimo de ${a1} semanas`, [campoDeTexto("valor", `Quanto (de ${ienes(MINIMO)} a ${ienes(limiteDe(u))})`, { max: 12 })])));
  }
  if (acao === "investir") return tela(telaInvestir(u, cor));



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
  const tela = async (p: Promise<Payload>) => {
    if (i.isFromMessage()) await i.deferUpdate();
    else await i.deferReply({ flags: MessageFlags.Ephemeral });
    await i.editReply(edicao(await p));
  };
  const erro = (frase: string) => tela(inicioDoBanco({ tipo: "erro", frase }));
  if (acao === "chave") {
    const v = validarChave(i.fields.getTextInputValue("chave"), u);
    return v.ok ? tela(telaConfirmarChave(v.chave)) : erro(v.erro);
  }
  const valor = valorDe(i.fields.getTextInputValue("valor"));
  if (acao.startsWith("emp:")) {
    const r = pegar(u, valor, Number(acao.slice(4)) as Prazo);
    return tela(telaEmprestimo(u, cor, r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro }));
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

// A tela inicial do app é UMA só (pedido do dono, 01/12/2026): com o ❓ Como funciona venha de onde vier (menu de apps,
// Voltar, depois de uma ação). O Voltar do guia é `cel:app:<app>`.
export async function telaBanco(usuario: string, recado?: Recado, cor: number = COR.personagens): Promise<Payload> {
  return comAtalhoDoGuia(await telaBancoSemAtalho(usuario, recado, cor), "dinheiro", "cel:app:pay");
}
