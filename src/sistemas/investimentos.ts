// INVESTIMENTOS no MiBank (pedido do dono, 25/11/2026: renda passiva MUITO baixa; 26/11/2026: "diferentes investimentos,
// simplifique a vida real"). Quatro produtos, todos pela economia fechada:
//
//   🐷 POUPANÇA   0,03% ao dia, saca quando quiser. Abre no Celular Tsuki (tier II).
//   📜 CDB        prazo de 7, 30 ou 90 dias (0,10% / 0,13% / 0,16% ao dia); no vencimento volta sozinho para a conta;
//                 antes, só resgate do CDB inteiro, perdendo o rendimento e com 2% de multa. Até 5 CDBs.
//   📊 AÇÕES      das EMPRESAS DO SERVIDOR (os comércios; decisão do dono). O preço muda uma vez por dia: acompanha o
//                 MOVIMENTO do caixa da empresa (vendas, salários, reposição) nas últimas 24 h contra a média da semana,
//                 mais um sorteio e uma volta lenta ao preço base. Taxa de 0,5% na compra e na venda. Dividendo de 0,3%
//                 do valor por semana (domingo), na conta, para empresa que teve movimento na semana.
//   🪙 MICOIN     cripto: sobe e cai muito (sorteio de ~6% ao dia, até 25%), sem renda. Taxa de 1% na compra e na venda.
//
// O LIVRO-RAZÃO: tudo investido fica na conta `investimento:<usuário>` pelo valor de CUSTO (o que entrou): poupança +
// CDBs + custo das ações + custo das MiCoins = `saldo`. A variação de preço não existe no livro até vender: na venda, o
// ganho SAI DA RESERVA e a perda VOLTA PARA ELA. Rendimentos e dividendos saem da reserva; taxas e multas voltam a ela.
// Reserva sem dinheiro: não rende, não paga dividendo e a venda com lucro espera. A auditoria bate sempre.
//
// TETO pelo celular na SOMA do que está aplicado (pelo custo): Tsuki 10 mil (só poupança), Taiyo 60 mil, Ginga 150 mil.

import { randomUUID } from "node:crypto";
import { colecao, transacao } from "../data/banco.ts";
import { EMPRESAS, empresaPorId, type Empresa } from "../data/empresas.ts";
import { sorteador } from "../ui/banner.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { tierDe } from "./celular/dados.ts";
import { nomeSujo } from "./emprestimos.ts";
import { empregoDe } from "./empregos.ts";
import { temEspecial } from "./especiais.ts";
import { INVESTIMENTOS, SemSaldo, investimentoDe, lancamentosDesde, mover, saldoDe, type Investimento } from "./economia.ts";

const DIA = 24 * 60 * 60 * 1000;
export const TETO_POR_TIER = [0, 0, 10_000, 60_000, 150_000] as const;
/** Tier mínimo: poupança no II, o resto no III. */
export const TIER_DA_POUPANCA = 2;
export const TIER_DO_RESTO = 3;

export const POUPANCA_POR_DIA = 0.0003;
export const PRAZOS_DO_CDB = { 7: 0.001, 30: 0.0013, 90: 0.0016 } as const;
export type PrazoDoCdb = keyof typeof PRAZOS_DO_CDB;
export const CDB_MINIMO = 500;
export const MAX_CDBS = 5;
export const MULTA = 0.02;

export const TAXA_ACOES = 0.005;
export const DIVIDENDO_SEMANAL = 0.003;
export const TAXA_MICOIN = 0.01;
export const MICOIN_BASE = 1_000;
/** Teto da variação diária: ações ±8%, MiCoin ±25%. */
export const LIMITE_ACAO = 0.08;
export const LIMITE_MICOIN = 0.25;
const HISTORICO = 30;

// Compatibilidade com quem lia a regra antiga (guias).
export const TAXA_POR_DIA = PRAZOS_DO_CDB[7];
export const PRAZO_MS = 7 * DIA;

/** `fracao`: o rendimento de menos de M¥ 1 que ainda não foi pago (soma dia a dia; sem ela, CDB pequeno nunca rendia). */
export interface Cdb { id: string; valor: number; principal: number; desde: number; dias: PrazoDoCdb; fracao?: number }
export interface Posicao { qtd: number; custo: number }
/** O que fica em `Investimento` além do saldo (campos novos; o antigo `principal/desde` vira um CDB de 7 dias). */
export interface Carteira { poupanca: number; cdbs: Cdb[]; acoes: Record<string, Posicao>; micoin: Posicao; fracao?: number }

const vazia = (): Carteira => ({ poupanca: 0, cdbs: [], acoes: {}, micoin: { qtd: 0, custo: 0 } });
type InvestimentoNovo = Investimento & Partial<Carteira> & { ultimoDividendo?: string };

/** A carteira de investimentos (migra o investimento antigo para um CDB de 7 dias, sem gravar). */
export function carteiraDe(u: string): Carteira {
  const inv = investimentoDe(u) as InvestimentoNovo;
  if (inv.cdbs) return { poupanca: inv.poupanca ?? 0, cdbs: inv.cdbs, acoes: inv.acoes ?? {}, micoin: inv.micoin ?? { qtd: 0, custo: 0 }, fracao: inv.fracao ?? 0 };
  const c = vazia();
  if (inv.saldo > 0) c.cdbs.push({ id: "antigo", valor: inv.saldo, principal: Math.min(inv.principal || inv.saldo, inv.saldo), desde: inv.desde, dias: 7 });
  return c;
}
const gravarCarteira = (u: string, c: Carteira, extra: Partial<InvestimentoNovo> = {}) =>
  INVESTIMENTOS.gravar(u, { ...(investimentoDe(u) as InvestimentoNovo), ...c, ...extra });

export const tetoDe = (u: string) => TETO_POR_TIER[tierDe(u)] ?? 0;
/** Quanto ainda cabe no teto (pelo custo). */
export const espacoNoTeto = (u: string) => Math.max(0, tetoDe(u) - investimentoDe(u).saldo);

export type Resultado = { ok: true; frase: string } | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });
const m = (n: number) => `M¥ ${Math.round(n).toLocaleString("pt-BR")}`;
const inteiro = (v: number) => Number.isInteger(v) && v >= 1;

function podeAplicar(u: string, valor: number, tier: number): string | null {
  if (nomeSujo(u)) return "Nome sujo no MiBank: pague a parcela atrasada do empréstimo antes de investir.";
  if (tierDe(u) < tier) return tier === TIER_DA_POUPANCA ? "A poupança pede um Celular Tsuki (tier II) ou melhor." : "Isso pede um Celular Taiyo (tier III) ou melhor.";
  if (!inteiro(valor)) return "Digite um valor inteiro a partir de M¥ 1.";
  if (valor > espacoNoTeto(u)) return `O teto do seu celular é ${m(tetoDe(u))} aplicados (cabem ${m(espacoNoTeto(u))}).`;
  return null;
}
/** Roda `f`; SemSaldo vira erro. */
function tentar(f: () => Resultado): Resultado {
  try {
    return transacao(f);
  } catch (e) {
    if (e instanceof SemSaldo) return erro(e.message);
    throw e;
  }
}

// ---------------- 🐷 Poupança ----------------

export function guardarNaPoupanca(u: string, valor: number): Resultado {
  const p = podeAplicar(u, valor, TIER_DA_POUPANCA);
  if (p) return erro(p);
  return tentar(() => {
    const c = carteiraDe(u);
    mover(`banco:${u}`, `investimento:${u}`, valor, "aplicacao", "Poupança: depósito");
    gravarCarteira(u, { ...c, poupanca: c.poupanca + valor });
    return { ok: true, frase: `${m(valor)} na poupança.` };
  });
}

export function tirarDaPoupanca(u: string, valor: number): Resultado {
  const c = carteiraDe(u);
  if (!inteiro(valor) || valor > c.poupanca) return erro(`Digite um valor de 1 a ${c.poupanca.toLocaleString("pt-BR")}.`);
  return tentar(() => {
    mover(`investimento:${u}`, `banco:${u}`, valor, "resgate", "Poupança: retirada");
    gravarCarteira(u, { ...carteiraDe(u), poupanca: c.poupanca - valor });
    return { ok: true, frase: `${m(valor)} da poupança para a conta.` };
  });
}

// ---------------- 📜 CDB ----------------

export const venceEm = (c: Cdb) => c.desde + c.dias * DIA;

export function abrirCdb(u: string, valor: number, dias: PrazoDoCdb, agora = Date.now()): Resultado {
  if (!(dias in PRAZOS_DO_CDB)) return erro("Prazo inválido.");
  const p = podeAplicar(u, valor, TIER_DO_RESTO);
  if (p) return erro(p);
  if (valor < CDB_MINIMO) return erro(`O CDB começa em ${m(CDB_MINIMO)}.`);
  const c = carteiraDe(u);
  if (c.cdbs.length >= MAX_CDBS) return erro(`No máximo ${MAX_CDBS} CDBs ao mesmo tempo.`);
  return tentar(() => {
    mover(`banco:${u}`, `investimento:${u}`, valor, "aplicacao", `CDB de ${dias} dias`);
    gravarCarteira(u, { ...c, cdbs: [...c.cdbs, { id: randomUUID().slice(0, 8), valor, principal: valor, desde: agora, dias }] });
    return { ok: true, frase: `CDB de ${dias} dias aberto com ${m(valor)}.` };
  });
}

/** O que resgatar o CDB agora dá: vencido, tudo; antes, perde o rendimento e paga a multa (`semMulta`: o Pensamento Estratégico). */
export function cotarResgateDoCdb(cdb: Cdb, agora = Date.now(), semMulta = false) {
  if (agora >= venceEm(cdb)) return { recebe: cdb.valor, perde: 0, multa: 0, antecipado: false };
  const perde = Math.max(0, cdb.valor - cdb.principal);
  const multa = semMulta ? 0 : Math.ceil(Math.min(cdb.principal, cdb.valor) * MULTA);
  return { recebe: Math.max(0, cdb.valor - perde - multa), perde, multa, antecipado: true };
}

/** Pensamento Estratégico (Dote): resgatar um CDB antes do prazo não paga a multa (perde só o rendimento). */
export const cdbSemMulta = (u: string) => temEspecial(u, "cdb_sem_multa");

export function resgatarCdb(u: string, id: string, agora = Date.now()): Resultado {
  const c = carteiraDe(u);
  const cdb = c.cdbs.find((x) => x.id === id);
  if (!cdb) return erro("Esse CDB não existe mais.");
  const q = cotarResgateDoCdb(cdb, agora, cdbSemMulta(u));
  return tentar(() => {
    if (q.perde) mover(`investimento:${u}`, "mibank", q.perde, "multa", "CDB antecipado: o rendimento volta para a reserva");
    if (q.multa) mover(`investimento:${u}`, "mibank", q.multa, "multa", "CDB antecipado: multa de 2%");
    if (q.recebe) mover(`investimento:${u}`, `banco:${u}`, q.recebe, "resgate", `Resgate do CDB de ${cdb.dias} dias`);
    gravarCarteira(u, { ...carteiraDe(u), cdbs: c.cdbs.filter((x) => x.id !== id) });
    return { ok: true, frase: `CDB resgatado: ${m(q.recebe)} na conta${q.antecipado ? ` (multa ${m(q.multa)}, rendimento perdido ${m(q.perde)})` : ""}.` };
  });
}

// ---------------- Cotações (ações e MiCoin) ----------------

export interface Cotacao { preco: number; base: number; historico: number[]; dia: string; semana?: number }
export const COTACOES = colecao<Cotacao>("cotacoes");
export const ATIVO_MICOIN = "micoin";
export const ativoDaAcao = (empresa: string) => `acao:${empresa}`;

/** As empresas com ação: os comércios. */
export const EMPRESAS_DA_BOLSA = (): Empresa[] => EMPRESAS.filter((e) => e.tipo === "comercio");
/** Preço inicial da ação: um décimo do salário do primeiro cargo (empresa que paga mais vale mais). */
const precoBase = (e: Empresa) => Math.max(20, Math.round(e.cargos[0]!.salario / 10));

export function cotacaoDe(ativo: string): Cotacao {
  const c = COTACOES.pegar(ativo);
  if (c) return c;
  const base = ativo === ATIVO_MICOIN ? MICOIN_BASE : precoBase(empresaPorId(ativo.slice(5))!);
  return { preco: base, base, historico: [base], dia: "" };
}
/** Variação desde o fechamento anterior (fração). */
export const variacao = (c: Cotacao) => {
  const antes = c.historico.at(-2);
  return antes ? c.preco / antes - 1 : 0;
};

/** Um número com distribuição normal (Box-Muller), da semente. */
function normal(semente: string): number {
  const s = sorteador(semente);
  return Math.sqrt(-2 * Math.log(Math.max(1e-9, s()))) * Math.cos(2 * Math.PI * s());
}
const prender = (x: number, l: number) => Math.max(-l, Math.min(l, x));
const centavos = (x: number) => Math.round(x * 100) / 100;

/** O movimento do caixa de cada empresa (entradas + saídas): nas últimas 24 h e na média diária dos 7 dias antes. */
export function movimentoDasEmpresas(agora = Date.now()): Map<string, { dia: number; media: number }> {
  const r = new Map<string, { dia: number; media: number }>();
  const ontem = agora - DIA;
  const semana = agora - 8 * DIA;
  for (const l of lancamentosDesde(semana)) {
    const t = Date.parse(l.em);
    if (t < semana || t > agora) continue;
    // Só VENDAS contam, e não as de quem tem a ação ou trabalha lá: senão dava para comprar a ação, gastar na loja
    // (ou pagar salário, repor estoque) e vender a ação no dia seguinte mais cara.
    if (l.tipo !== "compra" || !l.para?.startsWith("empresa:")) continue;
    const id = l.para.slice(8);
    const quem = l.de?.split(":")[1];
    if (quem && (carteiraDe(quem).acoes[id]?.qtd || empregoDe(quem)?.empresa === id || empregoDe(quem, "meio")?.empresa === id)) continue;
    const x = r.get(id) ?? { dia: 0, media: 0 };
    if (t >= ontem) x.dia += l.valor;
    else x.media += l.valor / 7;
    r.set(id, x);
  }
  return r;
}

/** O retorno do dia de uma ação: desempenho do caixa + sorteio + volta ao preço base. */
export function retornoDaAcao(c: Cotacao, mov: { dia: number; media: number } | undefined, semente: string): number {
  const razao = ((mov?.dia ?? 0) + 100) / ((mov?.media ?? 0) + 100);
  // Peso pequeno de propósito: o desempenho do dia é quase previsível, e até ±1,5% não paga o 1% de taxa de ida e volta.
  const desempenho = prender(0.01 * Math.log2(razao), 0.015);
  return prender(desempenho + 0.015 * normal(semente) - 0.03 * Math.log(c.preco / c.base), LIMITE_ACAO);
}
export const retornoDaMicoin = (c: Cotacao, semente: string) => prender(0.06 * normal(semente) - 0.02 * Math.log(c.preco / c.base), LIMITE_MICOIN);

/** Uma vez por dia (Brasília): o novo preço de cada ação e da MiCoin. */
export function atualizarCotacoes(agora = Date.now()): boolean {
  const dia = hojeEmBrasilia(new Date(agora)).chave;
  if (cotacaoDe(ATIVO_MICOIN).dia === dia) return false;
  const mov = movimentoDasEmpresas(agora);
  const fechar = (ativo: string, retorno: number) => {
    const c = cotacaoDe(ativo);
    const preco = Math.max(1, centavos(c.preco * Math.exp(retorno)));
    COTACOES.gravar(ativo, { ...c, preco, dia, historico: [...c.historico, preco].slice(-HISTORICO) });
  };
  transacao(() => {
    for (const e of EMPRESAS_DA_BOLSA()) {
      const a = ativoDaAcao(e.id);
      fechar(a, retornoDaAcao(cotacaoDe(a), mov.get(e.id), `${a}:${dia}`));
    }
    fechar(ATIVO_MICOIN, retornoDaMicoin(cotacaoDe(ATIVO_MICOIN), `micoin:${dia}`));
  });
  return true;
}

// ---------------- 📊 Ações e 🪙 MiCoin: comprar e vender ----------------

/** Quanto vale a posição agora. */
export const valorDaPosicao = (p: Posicao, ativo: string) => Math.floor(p.qtd * cotacaoDe(ativo).preco);
const posicaoDe = (c: Carteira, ativo: string): Posicao => (ativo === ATIVO_MICOIN ? c.micoin : c.acoes[ativo.slice(5)] ?? { qtd: 0, custo: 0 });
function comPosicao(c: Carteira, ativo: string, p: Posicao): Carteira {
  if (ativo === ATIVO_MICOIN) return { ...c, micoin: p };
  const acoes = { ...c.acoes };
  if (p.qtd > 0) acoes[ativo.slice(5)] = p;
  else delete acoes[ativo.slice(5)];
  return { ...c, acoes };
}
const nomeDoAtivo = (ativo: string) => (ativo === ATIVO_MICOIN ? "MiCoin" : `ação da ${empresaPorId(ativo.slice(5))?.nome ?? ativo}`);
const taxaDo = (ativo: string) => (ativo === ATIVO_MICOIN ? TAXA_MICOIN : TAXA_ACOES);
/** Ação: inteiras. MiCoin: até 4 casas. */
const arredondarQtd = (ativo: string, q: number) => (ativo === ATIVO_MICOIN ? Math.floor(q * 10_000) / 10_000 : Math.floor(q));

/** Comprar: ação por QUANTIDADE, MiCoin por VALOR em M¥ (vira fração). Paga a taxa à parte. */
export function comprar(u: string, ativo: string, entrada: number): Resultado {
  if (ativo !== ATIVO_MICOIN && !EMPRESAS_DA_BOLSA().some((e) => ativoDaAcao(e.id) === ativo)) return erro("Esse ativo não existe.");
  const preco = cotacaoDe(ativo).preco;
  const qtd = arredondarQtd(ativo, ativo === ATIVO_MICOIN ? entrada / preco : entrada);
  if (!(qtd > 0)) return erro(ativo === ATIVO_MICOIN ? "Digite um valor em M¥ (a partir de M¥ 1)." : "Digite uma quantidade inteira de ações.");
  const custo = Math.ceil(qtd * preco);
  const p = podeAplicar(u, custo, TIER_DO_RESTO);
  if (p) return erro(p);
  const taxa = Math.max(1, Math.ceil(custo * taxaDo(ativo)));
  return tentar(() => {
    const c = carteiraDe(u);
    mover(`banco:${u}`, `investimento:${u}`, custo, "aplicacao", `Compra: ${qtd.toLocaleString("pt-BR")} ${nomeDoAtivo(ativo)}`);
    mover(`banco:${u}`, "mibank", taxa, "multa", `Taxa da compra (${(taxaDo(ativo) * 100).toLocaleString("pt-BR")}%)`);
    const atual = posicaoDe(c, ativo);
    gravarCarteira(u, comPosicao(c, ativo, { qtd: centavos4(atual.qtd + qtd), custo: atual.custo + custo }));
    return { ok: true, frase: `Comprou ${qtd.toLocaleString("pt-BR")} (${nomeDoAtivo(ativo)}) por ${m(custo)} + taxa ${m(taxa)}.` };
  });
}
const centavos4 = (x: number) => Math.round(x * 10_000) / 10_000;

/** Vender `qtd` (ou tudo com `qtd` = Infinity). O ganho sai da reserva; a perda volta para ela. */
export function vender(u: string, ativo: string, pedida: number): Resultado {
  const c = carteiraDe(u);
  const atual = posicaoDe(c, ativo);
  if (!atual.qtd) return erro("Você não tem esse ativo.");
  const qtd = pedida >= atual.qtd ? atual.qtd : arredondarQtd(ativo, pedida);
  if (!(qtd > 0)) return erro(`Digite de ${ativo === ATIVO_MICOIN ? "0,0001" : "1"} a ${atual.qtd.toLocaleString("pt-BR")}.`);
  const tudo = qtd >= atual.qtd;
  const valor = Math.floor(qtd * cotacaoDe(ativo).preco);
  const custo = tudo ? atual.custo : Math.round((atual.custo * qtd) / atual.qtd);
  const taxa = Math.min(valor, Math.max(1, Math.ceil(valor * taxaDo(ativo))));
  return tentar(() => {
    if (valor > custo) mover("mibank", `investimento:${u}`, valor - custo, "rendimento", `Lucro na venda (${nomeDoAtivo(ativo)})`);
    if (valor < custo) mover(`investimento:${u}`, "mibank", custo - valor, "multa", `Prejuízo na venda (${nomeDoAtivo(ativo)}): volta para a reserva`);
    if (valor) mover(`investimento:${u}`, `banco:${u}`, valor, "resgate", `Venda: ${qtd.toLocaleString("pt-BR")} ${nomeDoAtivo(ativo)}`);
    if (taxa) mover(`banco:${u}`, "mibank", taxa, "multa", `Taxa da venda (${(taxaDo(ativo) * 100).toLocaleString("pt-BR")}%)`);
    gravarCarteira(u, comPosicao(carteiraDe(u), ativo, tudo ? { qtd: 0, custo: 0 } : { qtd: centavos4(atual.qtd - qtd), custo: atual.custo - custo }));
    const resultado = valor - custo;
    return { ok: true, frase: `Vendeu por ${m(valor)} (taxa ${m(taxa)}): ${resultado >= 0 ? `lucro de ${m(resultado)}` : `prejuízo de ${m(-resultado)}`}.` };
  });
}

// ---------------- Resumo e a rotina do dia ----------------

/** Total a preço de hoje e o custo (o que entrou). */
export function resumoDe(u: string) {
  const c = carteiraDe(u);
  const cdbs = c.cdbs.reduce((s, x) => s + x.valor, 0);
  const acoes = Object.entries(c.acoes).reduce((s, [e, p]) => s + valorDaPosicao(p, ativoDaAcao(e)), 0);
  const custoAcoes = Object.values(c.acoes).reduce((s, p) => s + p.custo, 0);
  const micoin = valorDaPosicao(c.micoin, ATIVO_MICOIN);
  const total = c.poupanca + cdbs + acoes + micoin;
  const custo = c.poupanca + cdbs + custoAcoes + c.micoin.custo;
  return { c, cdbs, acoes, custoAcoes, micoin, total, custo, rendido: (investimentoDe(u) as InvestimentoNovo).rendido ?? 0 };
}

/**
 * Uma vez por dia (Brasília): cotações novas, rendimento da poupança e dos CDBs (pagos pela reserva), CDB vencido volta
 * à conta e, no domingo, o dividendo das ações. Devolve o total pago pela reserva.
 */
export function renderInvestimentos(agora = Date.now()): number {
  atualizarCotacoes(agora);
  const hoje = hojeEmBrasilia(new Date(agora));
  const domingo = new Date(agora - 3 * 60 * 60 * 1000).getUTCDay() === 0;
  // Só calcula se alguém ainda for receber hoje (a rotina roda a cada 10 min e o cálculo lê a semana do livro-razão).
  let mov: ReturnType<typeof movimentoDasEmpresas> | undefined;
  let total = 0;
  for (const [u, inv] of INVESTIMENTOS.todos() as [string, InvestimentoNovo][]) {
    if (inv.ultimoDia === hoje.chave) continue;
    transacao(() => {
      const c = carteiraDe(u);
      let pago = 0;
      const pagar = (valor: number, motivo: string) => {
        if (valor <= 0 || saldoDe("mibank") < valor) return false;
        mover("mibank", `investimento:${u}`, valor, "rendimento", motivo);
        pago += valor;
        return true;
      };
      // O rendimento vem em M¥ inteiros: o que não chega a M¥ 1 fica em `fracao` e soma no dia seguinte.
      const render = (valor: number, taxa: number, fracao: number | undefined, motivo: string) => {
        const bruto = valor * taxa + (fracao ?? 0);
        const j = Math.floor(bruto);
        if (j === 0) return { j: 0, fracao: bruto };
        return pagar(j, motivo) ? { j, fracao: bruto - j } : { j: 0, fracao };
      };
      const p = render(c.poupanca, POUPANCA_POR_DIA, c.fracao, "Rendimento da poupança");
      c.poupanca += p.j;
      c.fracao = c.poupanca > 0 ? p.fracao : 0;
      for (const cdb of c.cdbs) {
        if (agora >= venceEm(cdb)) continue;
        const r = render(cdb.valor, PRAZOS_DO_CDB[cdb.dias], cdb.fracao, `Rendimento do CDB de ${cdb.dias} dias`);
        cdb.valor += r.j;
        cdb.fracao = r.fracao;
      }
      gravarCarteira(u, c, { ultimoDia: hoje.chave });
      // CDB vencido: volta sozinho para a conta.
      for (const cdb of carteiraDe(u).cdbs.filter((x) => agora >= venceEm(x))) {
        mover(`investimento:${u}`, `banco:${u}`, cdb.valor, "resgate", `CDB de ${cdb.dias} dias venceu`);
        const d = carteiraDe(u);
        gravarCarteira(u, { ...d, cdbs: d.cdbs.filter((x) => x.id !== cdb.id) });
      }
      // Dividendo (domingo): 0,3% do valor, direto na conta, de empresa que teve movimento na semana.
      if (domingo && inv.ultimoDividendo !== hoje.chave) {
        mov ??= movimentoDasEmpresas(agora);
        for (const [e, p] of Object.entries(carteiraDe(u).acoes)) {
          if (!(mov.get(e)?.media || mov.get(e)?.dia)) continue;
          const d = Math.floor(valorDaPosicao(p, ativoDaAcao(e)) * DIVIDENDO_SEMANAL);
          if (d > 0 && saldoDe("mibank") >= d) {
            mover("mibank", `banco:${u}`, d, "rendimento", `Dividendo: ${empresaPorId(e)?.nome ?? e}`);
            pago += d;
          }
        }
        gravarCarteira(u, carteiraDe(u), { ultimoDividendo: hoje.chave });
      }
      const agoraInv = investimentoDe(u) as InvestimentoNovo;
      INVESTIMENTOS.gravar(u, { ...agoraInv, rendido: (agoraInv.rendido ?? 0) + pago });
      total += pago;
    });
  }
  return total;
}

/** Ficha apagada: tudo o que está investido volta para a reserva (o livro já tem o custo); a carteira zera. */
export function zerarCarteira(u: string): void {
  const inv = investimentoDe(u) as InvestimentoNovo;
  INVESTIMENTOS.gravar(u, { ...inv, ...vazia() });
}
