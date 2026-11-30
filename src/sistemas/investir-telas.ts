// Telas dos INVESTIMENTOS (MiBank → 📈; regras em src/sistemas/investimentos.ts): o painel com os quatro produtos, a
// poupança, os CDBs, a bolsa (as ações das empresas do servidor, com rolagem) e a página de cada ativo (ação ou MiCoin).
//
// IDs: inv:hub | inv:poup | inv:cdb | inv:cdbres (menu) | inv:cdbok:<id> | inv:bolsa:<início> | inv:acao (menu)
//      inv:ativo:<ativo> | inv:vtudo:<ativo> | inv:<guardar|retirar|novo:<dias>|comprar:<ativo>|vender:<ativo>> (abrem formulário)
//      formulários invform:<guardar|retirar|cdb:<dias>|comprar:<ativo>|vender:<ativo>>

import { AttachmentBuilder, ButtonStyle, MessageFlags, ModalBuilder, type ButtonInteraction, type Interaction, type ModalSubmitInteraction, type StringSelectMenuInteraction } from "discord.js";
import { empresaPorId } from "../data/empresas.ts";
import { desenharLista, linhasDaLista } from "../ui/apps-imagem.ts";
import { aviso, botao, cartao, edicao, imagem, linha, menu, texto, type Payload, type TipoAviso } from "../ui/container.ts";
import { horaDeBrasilia, inicioValido, navegacao, rolagem } from "./celular/nav.ts";
import { tierDe } from "./celular/dados.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { saldoDaConta } from "./economia.ts";
import { FICHAS } from "./ficha/dados.ts";
import {
  ATIVO_MICOIN, CDB_MINIMO, EMPRESAS_DA_BOLSA, LIMITE_ACAO, MAX_CDBS, MULTA, POUPANCA_POR_DIA, PRAZOS_DO_CDB, TAXA_ACOES, TAXA_MICOIN, TIER_DA_POUPANCA,
  TIER_DO_RESTO, abrirCdb, ativoDaAcao, carteiraDe, comprar, cotacaoDe, cotarResgateDoCdb, cdbSemMulta, espacoNoTeto, guardarNaPoupanca, movimentoDasEmpresas,
  resgatarCdb, resumoDe, tetoDe, tirarDaPoupanca, valorDaPosicao, variacao, vender, venceEm, type PrazoDoCdb, type Resultado,
} from "./investimentos.ts";
import { ienes } from "./mochila.ts";
import { campoDeTexto } from "./registro.ts";

type Recado = { tipo: TipoAviso; frase: string };
const APP = { nome: "MiBank", emoji: "📈" };
const VERDE = "#3F8F5A";
const VERMELHO = "#B3445A";
const png = (b: Buffer) => [new AttachmentBuilder(b, { name: "app.png" })];
const pct = (x: number, casas = 2) => `${(x * 100).toLocaleString("pt-BR", { maximumFractionDigits: casas })}%`;
const sinal = (x: number) => `${x > 0 ? "+" : ""}${pct(x)}`;
const corDe = (x: number) => (x > 0 ? VERDE : x < 0 ? VERMELHO : undefined);
const resultado = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${ienes(Math.abs(n))}`;
const data = (ms: number) => new Date(ms).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
const recadoDe = (r: Resultado): Recado => (r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro });
const nomeDoAtivo = (ativo: string) => (ativo === ATIVO_MICOIN ? "MiCoin" : empresaPorId(ativo.slice(5))?.nome ?? ativo);
const emojiDoAtivo = (ativo: string) => (ativo === ATIVO_MICOIN ? "🪙" : empresaPorId(ativo.slice(5))?.emoji ?? "📊");

async function tela(cor: number, sub: string, o: Parameters<typeof desenharLista>[4], filhos: Parameters<typeof cartao>[1], recado?: Recado): Promise<Payload> {
  const img = await desenharLista(cor, horaDeBrasilia(), APP, sub, o);
  return cartao(cor, [imagem("attachment://app.png", sub), recado ? aviso(recado.tipo, recado.frase) : null, ...filhos], { anexos: png(img), efemera: true, modulo: "banco" });
}

// ---------------- Painel ----------------

export async function telaInvestir(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const r = resumoDe(u);
  const coin = cotacaoDe(ATIVO_MICOIN);
  const tier = tierDe(u);
  return tela(cor, "Investimentos", {
    resumo: [{ rotulo: "Investido hoje", valor: ienes(r.total) }, { rotulo: "Resultado", valor: resultado(r.total - r.custo), cor: corDe(r.total - r.custo) }],
    rotulo: "Seus investimentos",
    linhas: [
      { emoji: "🐷", titulo: "Poupança", sub: `${pct(POUPANCA_POR_DIA, 3)} ao dia ・ saca quando quiser`, direita: ienes(r.c.poupanca), apagada: tier < TIER_DA_POUPANCA },
      { emoji: "📜", titulo: "CDB", sub: `${r.c.cdbs.length} de ${MAX_CDBS} ・ de ${pct(PRAZOS_DO_CDB[7])} a ${pct(PRAZOS_DO_CDB[90])} ao dia`, direita: ienes(r.cdbs), apagada: tier < TIER_DO_RESTO },
      { emoji: "📊", titulo: "Ações", sub: `Empresas do servidor ・ ${Object.keys(r.c.acoes).length} na carteira`, direita: ienes(r.acoes), corDireita: corDe(r.acoes - r.custoAcoes), apagada: tier < TIER_DO_RESTO },
      { emoji: "🪙", titulo: "MiCoin", sub: `${ienes(Math.round(coin.preco))} ・ ${sinal(variacao(coin))} hoje`, direita: ienes(r.micoin), corDireita: corDe(r.micoin - r.c.micoin.custo), apagada: tier < TIER_DO_RESTO },
      { emoji: "📱", titulo: "Teto do celular", sub: `Cabem mais ${ienes(espacoNoTeto(u))} (pelo que você pôs)`, direita: ienes(tetoDe(u)) },
      { emoji: "🌱", titulo: "Já rendeu", sub: "Poupança, CDBs e dividendos", direita: ienes(r.rendido), corDireita: VERDE },
    ],
  }, [
    linha(
      botao({ id: "inv:poup", rotulo: "Poupança", emoji: "🐷", estilo: ButtonStyle.Primary, desativado: tier < TIER_DA_POUPANCA && !r.c.poupanca }),
      botao({ id: "inv:cdb", rotulo: "CDB", emoji: "📜", estilo: ButtonStyle.Primary, desativado: tier < TIER_DO_RESTO && !r.c.cdbs.length }),
      botao({ id: "inv:bolsa:0", rotulo: "Bolsa", emoji: "📊", estilo: ButtonStyle.Primary, desativado: tier < TIER_DO_RESTO && !r.custoAcoes }),
      botao({ id: `inv:ativo:${ATIVO_MICOIN}`, rotulo: "MiCoin", emoji: "🪙", estilo: ButtonStyle.Primary, desativado: tier < TIER_DO_RESTO && !r.c.micoin.qtd }),
    ),
    texto("-# Rendimento e lucro saem da reserva do MiBank; prejuízo, taxas e multas voltam para ela. Poupança no Tsuki (II), o resto no Taiyo (III)."),
    navegacao({ id: "banco:voltar", rotulo: "MiBank" }),
  ], recado);
}

// ---------------- 🐷 Poupança ----------------

async function telaPoupanca(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const c = carteiraDe(u);
  return tela(cor, "Poupança", {
    resumo: [{ rotulo: "Na poupança", valor: ienes(c.poupanca) }, { rotulo: "Rende amanhã", valor: `~${ienes(Math.floor(c.poupanca * POUPANCA_POR_DIA))}`, cor: VERDE }],
    frase: `Rende ${pct(POUPANCA_POR_DIA, 3)} ao dia e você tira quando quiser, sem multa. É a mais segura e a que menos rende.`,
    linhas: [
      { emoji: "🏦", titulo: "Na sua conta", sub: "De onde sai o depósito", direita: ienes(saldoDaConta(u)) },
      { emoji: "📱", titulo: "Cabe no teto", sub: "Soma de tudo que você investiu", direita: ienes(espacoNoTeto(u)) },
    ],
  }, [
    linha(
      botao({ id: "inv:guardar", rotulo: "Guardar", emoji: "➕", estilo: ButtonStyle.Success, desativado: tierDe(u) < TIER_DA_POUPANCA }),
      botao({ id: "inv:retirar", rotulo: "Retirar", emoji: "➖", desativado: !c.poupanca }),
    ),
    navegacao({ id: "inv:hub", rotulo: "Investimentos" }),
  ], recado);
}

// ---------------- 📜 CDB ----------------

async function telaCdb(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const c = carteiraDe(u);
  const agora = Date.now();
  const pode = tierDe(u) >= TIER_DO_RESTO && c.cdbs.length < MAX_CDBS;
  return tela(cor, "CDB", {
    resumo: [{ rotulo: "Nos CDBs", valor: ienes(c.cdbs.reduce((s, x) => s + x.valor, 0)) }, { rotulo: "CDBs", valor: `${c.cdbs.length} de ${MAX_CDBS}` }],
    frase: `Trava por 7, 30 ou 90 dias: quanto mais tempo, mais rende. No vencimento volta sozinho para a conta. Antes, perde o rendimento e paga ${pct(MULTA)}.`,
    rotulo: "Seus CDBs",
    linhas: c.cdbs.map((x, n) => ({
      numero: n + 1, emoji: agora >= venceEm(x) ? "✅" : "📜", titulo: `CDB ${x.dias} dias ・ ${pct(PRAZOS_DO_CDB[x.dias])} ao dia`,
      sub: `Vence ${data(venceEm(x))} ・ aplicou ${ienes(x.principal)}`, direita: ienes(x.valor), corDireita: x.valor > x.principal ? VERDE : undefined,
    })),
    vazio: { emoji: "📜", frase: "Nenhum CDB ainda." },
  }, [
    linha(...(Object.keys(PRAZOS_DO_CDB) as `${PrazoDoCdb}`[]).map((d) =>
      botao({ id: `inv:novo:${d}`, rotulo: `${d} dias (${pct(PRAZOS_DO_CDB[Number(d) as PrazoDoCdb])})`, emoji: "➕", estilo: ButtonStyle.Success, desativado: !pode }))),
    c.cdbs.length ? menu("inv:cdbres", "➖ Resgatar um CDB", c.cdbs.map((x, n) => {
      const q = cotarResgateDoCdb(x, agora, cdbSemMulta(u));
      return { valor: x.id, rotulo: `${n + 1}. CDB ${x.dias} dias ・ ${ienes(x.valor)}`, emoji: "📜", descricao: q.antecipado ? `Antecipado: recebe ${ienes(q.recebe)}` : "Vencido: recebe tudo" };
    })) : null,
    navegacao({ id: "inv:hub", rotulo: "Investimentos" }),
  ], recado);
}

async function telaConfirmarCdb(u: string, cor: number, id: string): Promise<Payload> {
  const cdb = carteiraDe(u).cdbs.find((x) => x.id === id);
  if (!cdb) return telaCdb(u, cor, { tipo: "erro", frase: "Esse CDB não existe mais." });
  const q = cotarResgateDoCdb(cdb, Date.now(), cdbSemMulta(u));
  if (!q.antecipado) return telaCdb(u, cor, recadoDe(resgatarCdb(u, id)));
  return tela(cor, "Resgatar antes do prazo?", {
    frase: `O CDB de ${cdb.dias} dias vence em ${data(venceEm(cdb))}. Resgatando agora:`,
    linhas: [
      { emoji: "💰", titulo: "Você recebe", sub: "Na conta", direita: ienes(q.recebe), destaque: true },
      { emoji: "🌱", titulo: "Perde o rendimento", sub: "Volta para a reserva", direita: ienes(q.perde), corDireita: VERMELHO },
      q.multa
        ? { emoji: "⚠️", titulo: `Multa de ${pct(MULTA)}`, sub: "Sobre o que você aplicou", direita: ienes(q.multa), corDireita: VERMELHO }
        : { emoji: "♟️", titulo: "Sem multa", sub: "Pensamento Estratégico", direita: ienes(0) },
    ],
  }, [
    linha(botao({ id: `inv:cdbok:${id}`, rotulo: "Resgatar mesmo assim", emoji: "➖", estilo: ButtonStyle.Danger })),
    navegacao({ id: "inv:cdb", rotulo: "Voltar" }),
  ]);
}

// ---------------- 📊 Bolsa ----------------

async function telaBolsa(u: string, cor: number, inicio: number, recado?: Recado): Promise<Payload> {
  const c = carteiraDe(u);
  const empresas = EMPRESAS_DA_BOLSA();
  const janela = linhasDaLista({ frase: true, rotulo: true });
  const i = inicioValido(inicio, empresas.length, janela);
  const visiveis = empresas.slice(i, i + janela);
  return tela(cor, "Bolsa de Midara", {
    frase: `As empresas do servidor: o preço segue as vendas delas (compra de quem tem a ação ou trabalha lá não conta) e muda uma vez por dia. Taxa de ${pct(TAXA_ACOES)} para comprar e vender; dividendo no domingo.`,
    rotulo: `Ações ・ ${i + 1}-${Math.min(empresas.length, i + janela)} de ${empresas.length}`,
    linhas: visiveis.map((e) => {
      const ct = cotacaoDe(ativoDaAcao(e.id));
      const minha = c.acoes[e.id];
      return { emoji: e.emoji, titulo: e.nome, sub: `${sinal(variacao(ct))} hoje${minha ? ` ・ você tem ${minha.qtd}` : ""}`, direita: ienes(Math.round(ct.preco)), corDireita: corDe(variacao(ct)), destaque: !!minha };
    }),
    posicao: { inicio: i, total: empresas.length },
  }, [
    menu("inv:acao", "📊 Ver uma ação", visiveis.map((e) => ({ valor: ativoDaAcao(e.id), rotulo: e.nome, emoji: e.emoji, descricao: `${ienes(Math.round(cotacaoDe(ativoDaAcao(e.id)).preco))} ・ ${sinal(variacao(cotacaoDe(ativoDaAcao(e.id))))} hoje` }))),
    rolagem("inv:bolsa", i, empresas.length, janela),
    navegacao({ id: "inv:hub", rotulo: "Investimentos" }),
  ], recado);
}

// ---------------- Página do ativo (ação ou MiCoin) ----------------

async function telaAtivo(u: string, cor: number, ativo: string, recado?: Recado): Promise<Payload> {
  const ct = cotacaoDe(ativo);
  const c = carteiraDe(u);
  const pos = ativo === ATIVO_MICOIN ? c.micoin : c.acoes[ativo.slice(5)] ?? { qtd: 0, custo: 0 };
  const valor = valorDaPosicao(pos, ativo);
  const h = ct.historico;
  const desde = (n: number) => (h.length > n ? ct.preco / h[h.length - 1 - n]! - 1 : h.length > 1 ? ct.preco / h[0]! - 1 : 0);
  const coin = ativo === ATIVO_MICOIN;
  const mov = coin ? null : movimentoDasEmpresas().get(ativo.slice(5));
  const qtd = pos.qtd.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
  return tela(cor, `${emojiDoAtivo(ativo)} ${nomeDoAtivo(ativo)}`, {
    resumo: [{ rotulo: "Preço", valor: ienes(Math.round(ct.preco)) }, { rotulo: "Hoje", valor: sinal(variacao(ct)), cor: corDe(variacao(ct)) }],
    // O gráfico dos fechamentos guardados (até 30) e o preço de agora.
    grafico: { valores: h.at(-1) === ct.preco ? h : [...h, ct.preco], inicio: `${h.length} fechamento${h.length === 1 ? "" : "s"} atrás`, fim: "agora" },
    rotulo: "Mercado e sua posição",
    linhas: [
      { emoji: "📅", titulo: "Na semana", sub: "Desde 7 fechamentos atrás", direita: sinal(desde(7)), corDireita: corDe(desde(7)) },
      { emoji: "🗓️", titulo: "No mês", sub: `Desde ${h.length - 1} fechamento(s) atrás`, direita: sinal(desde(30)), corDireita: corDe(desde(30)) },
      coin
        ? { emoji: "🎢", titulo: "Muito arriscada", sub: `Pode subir ou cair até 25% num dia ・ taxa de ${pct(TAXA_MICOIN)}` }
        : { emoji: "🏪", titulo: "Movimento do caixa", sub: `Média por dia na semana: ${ienes(Math.round(mov?.media ?? 0))}`, direita: `±${pct(LIMITE_ACAO, 0)}/dia` },
      { emoji: "💼", titulo: `Você tem ${qtd}`, sub: `Pagou ${ienes(pos.custo)}`, direita: ienes(valor), destaque: pos.qtd > 0 },
      { emoji: valor >= pos.custo ? "🌱" : "🥀", titulo: "Resultado se vender agora", sub: "Antes da taxa", direita: resultado(valor - pos.custo), corDireita: corDe(valor - pos.custo) },
    ],
  }, [
    linha(
      botao({ id: `inv:comprar:${ativo}`, rotulo: "Comprar", emoji: "➕", estilo: ButtonStyle.Success, desativado: tierDe(u) < TIER_DO_RESTO }),
      botao({ id: `inv:vender:${ativo}`, rotulo: "Vender", emoji: "➖", desativado: !pos.qtd }),
      botao({ id: `inv:vtudo:${ativo}`, rotulo: "Vender tudo", emoji: "💨", estilo: ButtonStyle.Danger, desativado: !pos.qtd }),
    ),
    navegacao(coin ? { id: "inv:hub", rotulo: "Investimentos" } : { id: "inv:bolsa:0", rotulo: "Bolsa" }),
  ], recado);
}

// ---------------- Botões e formulários ----------------

const formulario = (id: string, titulo: string, rotulo: string) =>
  new ModalBuilder().setCustomId(`invform:${id}`).setTitle(titulo).addLabelComponents(campoDeTexto("valor", rotulo, { max: 14 }));
/** Dinheiro: o ponto é de milhar ("1.500" = 1500). */
const numero = (t: string) => Number(t.replace(/\./g, "").replace(",", ".").trim());
/** Quantidade de MiCoin (fração): ponto OU vírgula é a casa decimal ("1.5" e "1,5" = 1,5). */
export const fracao = (t: string) => Number(t.trim().replace(",", "."));

/** Trata `inv:*` e `invform:*`. Devolve true se era nosso. */
export async function tratarInvestir(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("inv:") && !id.startsWith("invform:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu() || i.isModalSubmit())) return true;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) return void (await i.reply(cartao("aviso", [aviso("info", "Você ainda não tem ficha aprovada.")], { efemera: true }))), true;
  const cor = await corDoUsuario(i.guild, u);
  if (i.isModalSubmit()) await enviado(i, u, cor, id.slice("invform:".length).split(":"));
  else await clique(i, u, cor, id.split(":").slice(1));
  return true;
}

async function clique(i: ButtonInteraction | StringSelectMenuInteraction, u: string, cor: number, [acao = "", ...resto]: string[]) {
  const arg = resto.join(":");
  // Responde ao clique ANTES de desenhar a imagem: o Discord dá 3 s, e desenhar num servidor lento passa disso.
  const mostrar = async (p: Promise<Payload>) => {
    await i.deferUpdate();
    await i.editReply(edicao(await p));
  };
  if (acao === "hub") return mostrar(telaInvestir(u, cor));
  if (acao === "poup") return mostrar(telaPoupanca(u, cor));
  if (acao === "cdb") return mostrar(telaCdb(u, cor));
  if (acao === "bolsa") return mostrar(telaBolsa(u, cor, Number(resto[0]) || 0));
  if (acao === "ativo") return mostrar(telaAtivo(u, cor, arg));
  if (acao === "acao" && i.isStringSelectMenu()) return mostrar(telaAtivo(u, cor, i.values[0] ?? ""));
  if (acao === "cdbres" && i.isStringSelectMenu()) return mostrar(telaConfirmarCdb(u, cor, i.values[0] ?? ""));
  if (acao === "cdbok") return mostrar(telaCdb(u, cor, recadoDe(resgatarCdb(u, arg))));
  if (acao === "vtudo") return mostrar(telaAtivo(u, cor, arg, recadoDe(vender(u, arg, Infinity))));
  if (!i.isButton()) return;
  if (acao === "guardar") return void (await i.showModal(formulario("guardar", "Guardar na poupança", `Quanto (na conta: ${ienes(saldoDaConta(u))})`)));
  if (acao === "retirar") return void (await i.showModal(formulario("retirar", "Retirar da poupança", `Quanto (na poupança: ${ienes(carteiraDe(u).poupanca)})`)));
  if (acao === "novo") return void (await i.showModal(formulario(`cdb:${arg}`, `CDB de ${arg} dias`, `Quanto (de ${ienes(CDB_MINIMO)} a ${ienes(Math.min(espacoNoTeto(u), saldoDaConta(u)))})`)));
  if (acao === "comprar") {
    const coin = arg === ATIVO_MICOIN;
    const preco = cotacaoDe(arg).preco;
    return void (await i.showModal(formulario(`comprar:${arg}`, coin ? "Comprar MiCoin" : "Comprar ações",
      coin ? `Quantos M¥ (1 MiCoin = ${ienes(Math.round(preco))})` : `Quantas ações (cada: ${ienes(Math.round(preco))})`)));
  }
  if (acao === "vender") {
    const c = carteiraDe(u);
    const tem = arg === ATIVO_MICOIN ? c.micoin.qtd : c.acoes[arg.slice(5)]?.qtd ?? 0;
    return void (await i.showModal(formulario(`vender:${arg}`, "Vender", `Quantas (você tem ${tem.toLocaleString("pt-BR", { maximumFractionDigits: 4 })})`)));
  }
}

async function enviado(i: ModalSubmitInteraction, u: string, cor: number, [acao = "", ...resto]: string[]) {
  const arg = resto.join(":");
  const bruto = i.fields.getTextInputValue("valor");
  const v = acao === "vender" && arg === ATIVO_MICOIN ? fracao(bruto) : numero(bruto);
  const mostrar = async (p: Promise<Payload>) => {
    if (i.isFromMessage()) await i.deferUpdate();
    else await i.deferReply({ flags: MessageFlags.Ephemeral });
    await i.editReply(edicao(await p));
  };
  if (acao === "guardar") return mostrar(telaPoupanca(u, cor, recadoDe(guardarNaPoupanca(u, v))));
  if (acao === "retirar") return mostrar(telaPoupanca(u, cor, recadoDe(tirarDaPoupanca(u, v))));
  if (acao === "cdb") return mostrar(telaCdb(u, cor, recadoDe(abrirCdb(u, v, Number(arg) as PrazoDoCdb))));
  if (acao === "comprar") return mostrar(telaAtivo(u, cor, arg, recadoDe(comprar(u, arg, v))));
  if (acao === "vender") return mostrar(telaAtivo(u, cor, arg, recadoDe(vender(u, arg, v))));
}
