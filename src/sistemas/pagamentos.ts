// 💳 PAGAMENTOS de Onyra (pedido do dono, 27/11/2026). A pessoa escolhe um PACOTE no /premium → 💳 Comprar Onyra; o bot abre um
// TÓPICO PRIVADO no 🎫・suporte (como os tickets) com o pacote, o preço e o Pix (QR enviado pela equipe com /admin premium pix,
// guardado em dados/premium/, FORA do Git: tem os dados da chave), e avisa no 💳・pagamentos da equipe (o LOG). A pessoa paga e
// manda o comprovante no tópico; a equipe confere e aperta ✅ Confirmar (credita a Onyra, 📋 logs) ou ✖️ Recusar (com motivo).
// Primeira compra confirmada de cada pessoa vem com 50% A MAIS de Onyra (era em dobro; pedido do dono, 30/11/2026). Um pagamento aberto por pessoa.
//
// 30/11/2026 (pedido do dono: "Pix na hora"): com o MERCADOPAGO_ACCESS_TOKEN, cada pedido gera um Pix NOVO no Mercado Pago
// (mercadopago.ts), com o valor exato e prazo de 30 min, e a Onyra cai SOZINHA: o Mercado Pago avisa no site do bot e a rotina
// de 1 min pergunta os abertos (`conferirNoMercadoPago`, o mesmo caminho dos dois). Sem comprovante e sem a equipe. O tópico
// abre no 💎・loja-premium (categoria 💎 LOJA; sem ele, no 🎫・suporte). Se o Mercado Pago falhar na hora de gerar, cai no
// Pix fixo conferido pela equipe, como antes. Os botões da equipe continuam como saída de emergência.
//
// IDs: prem:loja (tabela, em premium.ts) | pag:pacote (menu) | pag:ver:<topico> (Já paguei) | pag:ok:<topico> | pag:nao:<topico>
// | pagform:nao:<topico> (motivo)

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  ActionRowBuilder, UserSelectMenuBuilder, AttachmentBuilder, ButtonStyle, ChannelType, LabelBuilder, MessageFlags, ModalBuilder, PermissionFlagsBits,
  TextInputBuilder, TextInputStyle, ThreadAutoArchiveDuration, type Guild, type Interaction,
} from "discord.js";
import { ARQUIVO_BANCO, colecao, transacao } from "../data/banco.ts";
import { lerEstado } from "../data/estado.ts";
import { STAFF } from "../data/cargos.ts";
import { aviso, botao, cartao, divisoria, edicao, imagem, linha, menu, secao, texto, titulo, type Payload } from "../ui/container.ts";
import { lista } from "../ui/enfeites.ts";
import { desenharPagamento, desenharVitrineDeOnyra, type ItemDaOnyra } from "../ui/loja-paga-imagem.ts";
import { CARGOS_DE_ADMIN, ehAdmin } from "./equipe.ts";
import { cancelarPix, consultarPagamento, criarPix, mercadoPagoLigado } from "./mercadopago.ts";
import { PREMIUM, somarVales } from "./onyra.ts";
import { ITENS_DA_LOJA, PRODUTOS } from "./premium.ts";
import { itemPorId } from "../data/itens.ts";
import { boostsQueContam, descontoDosBoosts, estaImpulsionando } from "./boosts.ts";
import { registrar } from "./registro.ts";

/** Os pacotes (pedido do dono: acessível para a maioria e ainda nichado; preços em reais, pagos por Pix). */
export const PACOTES = [
  { id: "p300", onyra: 300, valor: 5.9, preco: "R$ 5,90" },
  { id: "p650", onyra: 650, valor: 11.9, preco: "R$ 11,90" },
  { id: "p1400", onyra: 1_400, valor: 22.9, preco: "R$ 22,90" },
  { id: "p3000", onyra: 3_000, valor: 44.9, preco: "R$ 44,90" },
  { id: "p6500", onyra: 6_500, valor: 89.9, preco: "R$ 89,90" },
] as const;
/**
 * 🎁 PACOTE INICIAL (pedido do dono, 30/11/2026): compra ÚNICA por pessoa, R$ 14,99, com 1 Roll premium, 2 Rolls de potencial,
 * 1 Bilhete 2× XP e 1 Bilhete 2× Ganhos (💎 1.600 pelos preços da loja). Entra como VALES no /premium (onyra.ts), que pagam o
 * roll ou o bilhete no lugar da Onyra. Não ganha o bônus da primeira compra e não gasta esse bônus.
 */
export const PACOTE_INICIAL = {
  id: "inicial", onyra: 0, valor: 14.99, preco: "R$ 14,99", nome: "Pacote Inicial",
  vales: { raca_premium: 1, potencial: 2, impulso_xp: 1, impulso_ienes: 1 } as Readonly<Record<string, number>>,
} as const;
export type IdDoPacote = (typeof PACOTES)[number]["id"] | "inicial";
export interface Pacote { id: string; onyra: number; valor: number; preco: string; nome?: string; vales?: Readonly<Record<string, number>> }
export const pacotePorId = (id: string): Pacote | null => (id === PACOTE_INICIAL.id ? PACOTE_INICIAL : PACOTES.find((p) => p.id === id) ?? null);
/** R$ 14,99 → "R$ 14,99". */
export const reais = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** O valor de um pacote com o desconto (%), arredondado no centavo. */
export const comDesconto = (valor: number, desconto: number) => Math.round(valor * (100 - desconto)) / 100;
/** O que o pedido cobra (com o desconto de booster, se teve). */
const valorDo = (p: Pagamento) => p.valor ?? pacotePorId(p.pacote)!.valor;
const precoDo = (p: Pagamento) => reais(valorDo(p));
/** O que vem no pedido, por extenso ("💎 650 Onyra" ou "🎁 Pacote Inicial"). */
const oQueVem = (p: Pagamento) => { const pac = pacotePorId(p.pacote)!; return pac.nome ? `🎁 ${pac.nome}` : `💎 ${pac.onyra.toLocaleString("pt-BR")} Onyra`; };
/** Primeira compra confirmada: Onyra × isto (pedido do dono, 30/11/2026: "tira o dobro e coloca 50% a mais na primeira compra"). */
export const BONUS_DA_PRIMEIRA = 1.5;
/** A Onyra do pacote com o bônus da primeira compra. */
export const comBonusDaPrimeira = (onyra: number) => Math.round(onyra * BONUS_DA_PRIMEIRA);
/** "50% a mais", tirado do número. */
export const TEXTO_DO_BONUS = `${Math.round((BONUS_DA_PRIMEIRA - 1) * 100)}% a mais`;

export interface Pagamento {
  usuario: string; pacote: IdDoPacote; status: "aberto" | "pago" | "recusado" | "expirado"; abertoEm: number;
  /** Mensagens que o bot edita: a abertura no tópico e o log no 💳・pagamentos. */
  abertura?: string; log?: string;
  /** `por` = quem confirmou (id da equipe) ou AUTOMATICO (o Pix do Mercado Pago). */
  por?: string; em?: number; onyra?: number; motivo?: string;
  /** O nome de quem pediu (para o recibo em imagem). */
  nome?: string;
  /** O valor cobrado (R$) e o desconto de booster (%) que entrou nele. */
  valor?: number; desconto?: number;
  /** 🎁 De PRESENTE (pedido do dono, 30/11/2026): quem recebe a Onyra ou os vales, e o nome dela. Presente não tem o bônus da primeira compra. */
  para?: string; paraNome?: string;
  /** Pix do Mercado Pago: o id do pagamento lá, o copia e cola e quando vence. */
  mp?: string; copiaECola?: string; expiraEm?: number;
  /** Quando a pessoa apertou 🆘 Pedir ajuda a um admin (uma vez a cada 10 min). */
  ajudaEm?: number;
  /** O Mercado Pago devolveu o dinheiro depois de creditado (estorno ou contestação): a equipe já foi avisada. */
  estornado?: boolean;
  /** O Pix foi aprovado depois que o pedido venceu: a equipe já foi avisada para creditar à mão. */
  pagoDepois?: boolean;
}
/** `por` de quem confirmou sozinho: o Pix do Mercado Pago. */
export const AUTOMATICO = "mercadopago";
const quem = (por?: string) => por === AUTOMATICO ? "Pix automático (Mercado Pago)" : `<@${por}>`;
/** id = o tópico. Coleção em PROTEGIDAS (reset.ts): é registro de dinheiro real. */
export const PAGAMENTOS = colecao<Pagamento>("pagamentos");
const compradores = colecao<{ compras: number; inicial?: boolean }>("pagamentos-compradores");
export const ehPrimeiraCompra = (u: string) => !(compradores.pegar(u)?.compras);
export const jaComprouInicial = (u: string) => Boolean(compradores.pegar(u)?.inicial);

export const ARQUIVO_DO_PIX = path.join(path.dirname(ARQUIVO_BANCO), "premium", "pix.png");
const CONFIG = colecao<{ copiaECola?: string }>("premium-config");

/** Equipe: guarda o QR do Pix (e o "copia e cola", opcional) no servidor. */
export async function guardarPix(url: string, copiaECola?: string | null): Promise<void> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`não baixou a imagem (${r.status})`);
  mkdirSync(path.dirname(ARQUIVO_DO_PIX), { recursive: true });
  writeFileSync(ARQUIVO_DO_PIX, Buffer.from(await r.arrayBuffer()));
  CONFIG.gravar("pix", copiaECola ? { copiaECola } : {});
}

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };

/** Quem recebe o que foi pago: a pessoa do presente, ou quem pagou. */
export const quemRecebe = (p: Pagamento) => p.para ?? p.usuario;
/** Vem com o bônus? Só o primeiro pacote de Onyra que a pessoa compra para ELA mesma. */
const dobra = (p: Pagamento) => !p.para && ehPrimeiraCompra(p.usuario);

/** Credita a Onyra do pacote (com o bônus na primeira compra) e marca pago. Uma vez por pagamento. */
export function confirmarPagamento(topico: string, quem: string, agora = Date.now()): Resultado<{ p: Pagamento }> {
  return transacao(() => {
    const p = PAGAMENTOS.pegar(topico);
    if (!p || p.status !== "aberto") return { ok: false as const, erro: "Esse pagamento já foi resolvido." };
    const pac = pacotePorId(p.pacote)!;
    const alvo = quemRecebe(p);
    if (pac.vales) {
      // Pacote Inicial: os vales, uma vez por pessoa que RECEBE (o bônus da primeira compra continua guardado).
      // Já tinha (dois presentes pagos ao mesmo tempo): o Pix já foi pago, então vai o valor do pacote em Onyra.
      if (jaComprouInicial(alvo)) {
        const conta = PREMIUM.pegar(alvo) ?? { gemas: 0 };
        const onyra = valorDoInicialEmOnyra();
        PREMIUM.gravar(alvo, { ...conta, gemas: conta.gemas + onyra });
        return { ok: true as const, p: PAGAMENTOS.gravar(topico, { ...p, status: "pago", por: quem, em: agora, onyra }) };
      }
      somarVales(alvo, pac.vales);
      compradores.gravar(alvo, { ...(compradores.pegar(alvo) ?? { compras: 0 }), inicial: true });
      return { ok: true as const, p: PAGAMENTOS.gravar(topico, { ...p, status: "pago", por: quem, em: agora, onyra: 0 }) };
    }
    const onyra = dobra(p) ? comBonusDaPrimeira(pac.onyra) : pac.onyra;
    const conta = PREMIUM.pegar(alvo) ?? { gemas: 0 };
    PREMIUM.gravar(alvo, { ...conta, gemas: conta.gemas + onyra });
    // O bônus é da primeira compra para si: presente não gasta nem conta.
    if (!p.para) { const antes = compradores.pegar(p.usuario) ?? { compras: 0 }; compradores.gravar(p.usuario, { ...antes, compras: antes.compras + 1 }); }
    const novo = PAGAMENTOS.gravar(topico, { ...p, status: "pago", por: quem, em: agora, onyra });
    return { ok: true as const, p: novo };
  });
}
export function recusarPagamento(topico: string, quem: string, motivo: string, agora = Date.now(), status: "recusado" | "expirado" = "recusado"): Resultado<{ p: Pagamento }> {
  return transacao(() => {
    const p = PAGAMENTOS.pegar(topico);
    if (!p || p.status !== "aberto") return { ok: false as const, erro: "Esse pagamento já foi resolvido." };
    return { ok: true as const, p: PAGAMENTOS.gravar(topico, { ...p, status, por: quem, em: agora, motivo }) };
  });
}

/**
 * O que fazer com um Pix do Mercado Pago, pelo que a API respondeu: creditar (aprovado e com o valor certo), fechar (recusado,
 * cancelado, vencido), avisar o estorno ou esperar. Função pura, para o teste: quem chama já consultou a API.
 */
export function decidir(p: Pagamento, mp: { status: string; valor: number }, agora = Date.now()): "creditar" | "fechar" | "estorno" | "esperar" {
  const pac = pacotePorId(p.pacote);
  if (p.status === "pago") return (mp.status === "refunded" || mp.status === "charged_back") && !p.estornado ? "estorno" : "esperar";
  if (p.status !== "aberto" || !pac) return "esperar";
  if (mp.status === "approved") return Math.abs(mp.valor - (p.valor ?? pac.valor)) < 0.005 ? "creditar" : "esperar";
  if (mp.status === "rejected" || mp.status === "cancelled" || mp.status === "refunded" || mp.status === "charged_back") return "fechar";
  // Pendente depois do prazo (+2 min de folga para um pagamento do último segundo chegar): vence.
  if (p.expiraEm && agora > p.expiraEm + 2 * 60 * 1000) return "fechar";
  return "esperar";
}

// ---------------- Telas ----------------

/** A tabela dos pacotes (efêmera, do /premium) com o menu para escolher. */
export async function telaDosPacotes(u: string, desconto = 0, para?: { id: string; nome: string }): Promise<Payload> {
  const primeira = !para && ehPrimeiraCompra(u);
  const preco = (v: number) => reais(comDesconto(v, desconto));
  const escolha = menu(para ? `pag:pacote:${para.id}` : "pag:pacote", para ? `🎁 Escolha o presente para ${para.nome}`.slice(0, 150) : "💳 Escolha o pacote", [
    ...(jaComprouInicial(para?.id ?? u) ? [] : [{
      valor: PACOTE_INICIAL.id, rotulo: `${PACOTE_INICIAL.nome} por ${preco(PACOTE_INICIAL.valor)}`, emoji: "🎁",
      descricao: `Uma vez só: ${conteudoDoInicial()}`.slice(0, 100),
    }]),
    ...PACOTES.map((p) => ({
      valor: p.id, rotulo: `${p.onyra.toLocaleString("pt-BR")} Onyra por ${preco(p.valor)}`, emoji: "💎",
      descricao: primeira ? `Primeira compra: vem ${comBonusDaPrimeira(p.onyra).toLocaleString("pt-BR")} Onyra (${TEXTO_DO_BONUS})` : mercadoPagoLigado() ? "Pix na hora" : "Pago por Pix",
    })),
  ]);
  // 🎁 Presente: escolher a pessoa (menu de usuário) ou voltar a comprar para si.
  const presente = linha(para
    ? botao({ id: "pag:mim", rotulo: "Comprar para mim", emoji: "↩️" })
    : botao({ id: "pag:presente", rotulo: "Comprar de presente", emoji: "🎁", estilo: ButtonStyle.Success }),
    // Volta à central do /premium (a mesma tela de onde se chega aqui; troca no lugar).
    botao({ id: "prem:inicio", rotulo: "Premium", emoji: "💎" }));
  // A vitrine em imagem (pedido do dono, 30/11/2026); se o desenho falhar, a lista em texto.
  try {
    const buf = await vitrineDeOnyra(u, desconto, para?.id);
    return cartao("personagens", [
      imagem("attachment://onyra.webp", altDaVitrine()),
      para ? aviso("info", `🎁 De presente para **${para.nome}**: o que você pagar cai na conta dela(e). Presente não tem o bônus da primeira compra.`) : null,
      texto("-# Onyra não vira Mi-Yens nem se transfere."),
      escolha,
      presente,
    ], { efemera: true, modulo: "premium", anexos: [new AttachmentBuilder(buf, { name: "onyra.webp" })] });
  } catch (e) {
    console.error("Loja premium (imagem):", e);
  }
  return cartao("personagens", [
    titulo("💳", "Comprar Onyra", mercadoPagoLigado() ? "Pix na hora: a Onyra cai sozinha" : "Pagamento por Pix, conferido pela equipe", "brilho"),
    divisoria(),
    secao("💎", "Pacotes", lista(PACOTES.map((p) => `💎 **${p.onyra.toLocaleString("pt-BR")}** ・ **${p.preco}**`), "coracao")),
    primeira ? aviso("info", `Primeira compra: a Onyra vem com **${TEXTO_DO_BONUS}**.`) : null,
    texto(mercadoPagoLigado()
      ? "-# Escolha o pacote: o bot abre um tópico privado com um Pix só seu (QR e copia e cola, vale 30 min). Pagou, a Onyra cai sozinha em segundos. Onyra não vira dinheiro nem se transfere."
      : "-# Escolha o pacote: o bot abre um tópico privado com você e a equipe, com o Pix. Pague, mande o comprovante lá e a equipe credita. Onyra não vira dinheiro nem se transfere."),
    escolha,
  ], { efemera: true, modulo: "premium" });
}

/** A vitrine dos pacotes em imagem. `u` = tela pessoal (saldo e o bônus da 1ª compra); null = o painel do canal. */
export function vitrineDeOnyra(u: string | null, desconto = 0, para?: string): Promise<Buffer> {
  const base = PACOTES[0].onyra / PACOTES[0].valor;
  const primeira = u && !para ? ehPrimeiraCompra(u) : false;
  const precos = (v: number) => (desconto ? { preco: reais(comDesconto(v, desconto)), precoAntes: reais(v) } : { preco: reais(v) });
  return desenharVitrineDeOnyra({
    pacotes: PACOTES.map((p) => ({ onyra: p.onyra, ...precos(p.valor), aMais: Math.round(((p.onyra / p.valor) / base - 1) * 100), dobro: primeira })),
    inicial: {
      ...precos(PACOTE_INICIAL.valor), comprado: para ? jaComprouInicial(para) : u ? jaComprouInicial(u) : false, vale: valorDoInicialEmOnyra(),
      itens: Object.entries(PACOTE_INICIAL.vales).map(([k, q]) => ({ ...nomeDoVale(k), quantos: q })),
    },
    desconto, pixNaHora: mercadoPagoLigado(), saldo: u ? PREMIUM.pegar(u)?.gemas ?? 0 : null, bonusDaPrimeira: BONUS_DA_PRIMEIRA,
  });
}
/** O nome e o emoji de um vale (um roll de PRODUTOS ou um bilhete de ITENS_DA_LOJA). */
export function nomeDoVale(k: string): { emoji: string; nome: string } {
  const prod = (PRODUTOS as Record<string, { nome: string; emoji: string }>)[k];
  if (prod) return { emoji: prod.emoji, nome: prod.nome };
  const it = itemPorId(k);
  return { emoji: it?.emoji ?? "🎁", nome: it?.nome ?? k };
}
/** "1× Roll premium, 2× Roll de potencial, ..." */
export const conteudoDoInicial = () => Object.entries(PACOTE_INICIAL.vales).map(([k, q]) => `${q}× ${nomeDoVale(k).nome}`).join(", ");
/** Quanto o Pacote Inicial vale pelos preços da loja premium (💎 1.600 hoje). */
export const valorDoInicialEmOnyra = () => Object.entries(PACOTE_INICIAL.vales).reduce((s, [k, q]) =>
  s + q * ((PRODUTOS as Record<string, { preco: number }>)[k]?.preco ?? ITENS_DA_LOJA[k] ?? 0), 0);
export const altDaVitrine = () => `${PACOTE_INICIAL.nome} (uma vez só) por ${PACOTE_INICIAL.preco}: ${conteudoDoInicial()}. Pacotes de Onyra: ${PACOTES.map((p) => `${p.onyra} por ${p.preco}`).join(", ")}. A primeira compra vem com ${TEXTO_DO_BONUS} de Onyra.`;
const horaDeBrasilia = (ms: number) => new Date(ms).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });

const SITUACAO = { aberto: "⏳ Esperando o pagamento", pago: "✅ Pago e creditado", recusado: "✖️ Recusado", expirado: "⌛ Pix vencido" } as const;
const tipoDoCartao = (p: Pagamento) => p.status === "pago" ? "sucesso" as const : p.status === "aberto" ? "personagens" as const : "aviso" as const;

/**
 * A abertura do tópico em IMAGEM (o recibo com o QR dentro; fechado, o carimbo). O copia e cola continua em texto (tem que dar
 * para copiar). Se o desenho falhar, a versão em texto com o QR anexado.
 */
async function cartaoDoTopico(topico: string, p: Pagamento, qr: Buffer | null): Promise<Payload> {
  const pac = pacotePorId(p.pacote)!;
  const auto = Boolean(p.mp);
  const fechado = p.status !== "aberto";
  const copia = auto ? p.copiaECola : CONFIG.pegar("pix")?.copiaECola;
  try {
    const credito = p.status === "pago" ? (p.onyra ?? pac.onyra) : (dobra(p) ? comBonusDaPrimeira(pac.onyra) : pac.onyra);
    const buf = await desenharPagamento({
      numero: topico.slice(-5), quem: p.para ? `${p.nome ?? "você"} ・ 🎁 presente para ${p.paraNome ?? "alguém"}` : p.nome ?? "você", onyra: pac.onyra, credito, preco: precoDo(p), status: p.status, auto,
      ...(pac.nome ? { nome: pac.nome, conteudo: conteudoDoInicial() } : {}), ...(p.desconto ? { desconto: p.desconto } : {}),
      vence: p.expiraEm ? horaDeBrasilia(p.expiraEm) : null, qr: fechado ? null : qr, ...(p.motivo ? { motivo: p.motivo } : {}),
    });
    const alt = `Pagamento #${topico.slice(-5)}: ${oQueVem(p)} por ${precoDo(p)}. ${SITUACAO[p.status]}.`;
    return cartao(tipoDoCartao(p), [
      imagem("attachment://pagamento.webp", alt),
      texto(!fechado
        ? `<@${p.usuario}>, ${auto ? `seu Pix está pronto: vence <t:${Math.floor((p.expiraEm ?? 0) / 1000)}:R>.` : "pague o Pix e mande o comprovante aqui."}`
        : p.status === "pago" ? `<@${p.usuario}>, ${pac.vales ? "os vales do Pacote Inicial já estão no seu /premium" : "a Onyra já está na sua conta: use no /premium"} ♡` : `<@${p.usuario}>, quer ainda? Peça outro pela 💎 loja ou pelo /premium.`),
      !fechado && copia ? texto(`-# Pix copia e cola:\n\`\`\`${copia}\`\`\``) : null,
      !fechado ? linha(
        ...(auto ? [botao({ id: `pag:ver:${topico}`, rotulo: "Já paguei: conferir agora", emoji: "🔄", estilo: ButtonStyle.Primary })] : []),
        botao({ id: `pag:desistir:${topico}`, rotulo: "Desistir do pedido", emoji: "↩️" }),
        botao({ id: `pag:ajuda:${topico}`, rotulo: "Pedir ajuda a um admin", emoji: "🆘" }),
      ) : null,
      // Pix do Mercado Pago é automático: sem botões da equipe (pedido do dono, 30/11/2026). Ficam só no Pix fixo antigo.
      !auto ? linha(
        botao({ id: `pag:ok:${topico}`, rotulo: "Confirmar pagamento (equipe)", emoji: "✅", estilo: ButtonStyle.Success, desativado: fechado }),
        botao({ id: `pag:nao:${topico}`, rotulo: "Recusar (equipe)", emoji: "✖️", estilo: ButtonStyle.Danger, desativado: fechado }),
      ) : null,
    ], { efemera: false, anexos: [new AttachmentBuilder(buf, { name: "pagamento.webp" })] });
  } catch (e) {
    console.error("Pagamento (imagem):", e);
  }
  const comPix = Boolean(qr) && !fechado;
  return { ...cartaoDoTopicoEmTexto(topico, p, comPix), files: comPix ? [new AttachmentBuilder(qr!, { name: "pix.png" })] : [] };
}

function cartaoDoTopicoEmTexto(topico: string, p: Pagamento, comPix: boolean): Payload {
  const pac = pacotePorId(p.pacote)!;
  const auto = Boolean(p.mp);
  const copia = auto ? p.copiaECola : CONFIG.pegar("pix")?.copiaECola;
  const fechado = p.status !== "aberto";
  return cartao(tipoDoCartao(p), [
    titulo("💳", `Pagamento #${topico.slice(-5)}`, SITUACAO[p.status], "fita"),
    texto(`<@${p.usuario}>, você pediu **${oQueVem(p)}** por **${precoDo(p)}**.${!pac.vales && dobra(p) && !fechado ? ` Como é a sua primeira compra, vem com ${TEXTO_DO_BONUS}: **💎 ${comBonusDaPrimeira(pac.onyra).toLocaleString("pt-BR")}**.` : ""}`),
    !fechado && auto ? secao("📲", "Como pagar", lista([
      "No app do seu banco: **Pix → Ler QR code** ou **Pix copia e cola**, com o código abaixo",
      `O valor já vem certo: **${precoDo(p)}**`,
      "Pagou? A Onyra cai **sozinha** em alguns segundos e este tópico fecha. Não precisa mandar comprovante",
      `Este Pix vence <t:${Math.floor((p.expiraEm ?? 0) / 1000)}:R>: depois disso, peça outro pelo /premium`,
    ], "coracao")) : null,
    !fechado && !auto ? secao("📲", "Como pagar", lista([
      `Pague **${precoDo(p)}** por Pix${comPix ? " (QR abaixo)" : ": a equipe manda o Pix aqui"}`,
      "Mande o **comprovante** (print) neste tópico",
      "A equipe confere e credita a Onyra (pode levar um tempinho)",
    ], "coracao")) : null,
    !fechado && comPix ? imagem("attachment://pix.png", "QR do Pix") : null,
    !fechado && copia ? texto(`-# Pix copia e cola:\n\`\`\`${copia}\`\`\``) : null,
    p.status === "pago" ? aviso("sucesso", `Creditado: **💎 ${(p.onyra ?? 0).toLocaleString("pt-BR")}** por ${quem(p.por)}. Obrigado por apoiar o servidor! Use no /premium.`) : null,
    p.status === "recusado" ? aviso("erro", `Recusado por ${quem(p.por)}: ${p.motivo}`) : null,
    p.status === "expirado" ? aviso("aviso", `${p.motivo} Quer ainda? Peça outro pelo /premium.`) : null,
    !fechado && auto ? linha(botao({ id: `pag:ver:${topico}`, rotulo: "Já paguei: conferir agora", emoji: "🔄", estilo: ButtonStyle.Primary })) : null,
    // Pix do Mercado Pago é automático: sem botões da equipe (pedido do dono, 30/11/2026). Ficam só no Pix fixo antigo.
    !auto ? linha(
      botao({ id: `pag:ok:${topico}`, rotulo: "Confirmar pagamento (equipe)", emoji: "✅", estilo: ButtonStyle.Success, desativado: fechado }),
      botao({ id: `pag:nao:${topico}`, rotulo: "Recusar (equipe)", emoji: "✖️", estilo: ButtonStyle.Danger, desativado: fechado }),
    ) : null,
  ], { efemera: false });
}

function cartaoDoLog(topico: string, p: Pagamento): Payload {
  const pac = pacotePorId(p.pacote)!;
  return cartao(p.status === "aberto" ? "staff" : tipoDoCartao(p), [
    titulo("💳", `Pagamento #${topico.slice(-5)}`, SITUACAO[p.status], null),
    texto([
      `**Quem:** <@${p.usuario}>${p.para ? ` ・ 🎁 **para** <@${p.para}>` : ""} ・ **Pacote:** ${oQueVem(p)} por **${precoDo(p)}**${p.desconto ? ` (${p.desconto}% de booster, era ${pac.preco})` : ""} ・ **Tópico:** <#${topico}>`,
      `**Pedido:** <t:${Math.floor(p.abertoEm / 1000)}:f> ・ ${p.mp ? `**Pix automático** (Mercado Pago nº ${p.mp})` : "**Pix fixo** (a equipe confere)"}`,
      p.status === "pago" ? `**Creditado:** 💎 ${(p.onyra ?? 0).toLocaleString("pt-BR")} por ${quem(p.por)} em <t:${Math.floor((p.em ?? 0) / 1000)}:f>` : null,
      p.status === "recusado" ? `**Recusado** por ${quem(p.por)} em <t:${Math.floor((p.em ?? 0) / 1000)}:f>: ${p.motivo}` : null,
      p.status === "expirado" ? `**Vencido** em <t:${Math.floor((p.em ?? 0) / 1000)}:f>: ${p.motivo}` : null,
      p.estornado ? "⚠️ **O Mercado Pago devolveu este pagamento** (estorno ou contestação). A Onyra NÃO foi tirada: veja com /admin premium tirar." : null,
    ].filter(Boolean).join("\n")),
  ]);
}

const canalDoLog = (guild: Guild) => {
  const e = lerEstado();
  const id = e.canais.staff_pagamentos ?? e.canais.staff_denuncias;
  return id ? guild.channels.fetch(id).catch(() => null) : Promise.resolve(null);
};
/** O QR que a equipe mandou pelo /admin premium pix; sem ele, o padrão do dono (assets/premium/pix.png). */
const PIX_PADRAO = path.resolve(path.dirname(ARQUIVO_BANCO), "..", "assets", "premium", "pix.png");
const qrFixo = (): Buffer | null => {
  const arquivo = [ARQUIVO_DO_PIX, PIX_PADRAO].find((a) => existsSync(a));
  return arquivo ? readFileSync(arquivo) : null;
};

/** Atualiza a abertura no tópico e o log (depois de confirmar ou recusar) e tranca o tópico. */
async function fechar(guild: Guild, topico: string, p: Pagamento) {
  const t = await guild.channels.fetch(topico).catch(() => null);
  if (t?.isThread() && p.abertura) await t.messages.edit(p.abertura, { ...(await cartaoDoTopico(topico, p, null)), attachments: [] }).catch(() => {});
  const log = await canalDoLog(guild);
  if (log?.isTextBased() && p.log) await log.messages.edit(p.log, cartaoDoLog(topico, p)).catch(() => {});
  // 🎁 Presente pago: quem ganhou entra no tópico e é avisada ali (nada de DM).
  if (t?.isThread() && p.status === "pago" && p.para) {
    await t.members.add(p.para).catch(() => {});
    await t.send({ ...cartao("sucesso", [aviso("sucesso", `🎁 <@${p.para}>, você ganhou **${oQueVem(p)}** de presente de <@${p.usuario}>! Já está no seu /premium ♡`)]), allowedMentions: { users: [p.para] } }).catch(() => {});
  }
  if (t?.isThread()) {
    const fim = p.status === "pago" ? aviso("sucesso", pacotePorId(p.pacote)?.vales ? "Pacote entregue. Obrigado! ♡" : `💎 ${(p.onyra ?? 0).toLocaleString("pt-BR")} creditados. Obrigado! ♡`)
      : p.status === "expirado" ? aviso("aviso", `${p.motivo} Quer ainda? Peça outro pelo /premium.`)
      : aviso("erro", `Pagamento recusado: ${p.motivo}`);
    await t.send(cartao(tipoDoCartao(p), [fim])).catch(() => {});
    await t.setLocked(true).catch(() => {});
    await t.setArchived(true).catch(() => {});
  }
}

// ---------------- Mercado Pago ----------------

/** O servidor (o site do bot recebe o aviso do Mercado Pago sem interação: precisa saber onde fechar o tópico). */
let servidorDoBot: Guild | null = null;
/** Pedidos sendo conferidos agora (o aviso e a rotina podem chegar juntos). */
const conferindo = new Set<string>();

/** Pergunta ao Mercado Pago como está o Pix deste pedido e age: credita, fecha, avisa o estorno ou espera. Devolve o pedido depois. */
export async function conferirNoMercadoPago(guild: Guild, topico: string, agora = Date.now()): Promise<Pagamento | null> {
  const p = PAGAMENTOS.pegar(topico);
  if (!p?.mp || conferindo.has(topico)) return p;
  conferindo.add(topico);
  try {
    const mp = await consultarPagamento(p.mp);
    if (mp.referencia && mp.referencia !== topico) return p; // não é deste pedido
    const pac = pacotePorId(p.pacote)!;
    const acao = decidir(p, mp, agora);
    if (acao === "creditar") {
      const r = confirmarPagamento(topico, AUTOMATICO, agora);
      if (!r.ok) return PAGAMENTOS.pegar(topico);
      await registrar(guild, { quem: guild.client.user.id, alvo: quemRecebe(r.p), sistema: "Premium", acao: p.para ? "Pix pago (automático, presente)" : "Pix pago (automático)", antes: `pedido de ${oQueVem(p)} (${precoDo(p)})`, depois: pac.vales ? "vales do Pacote Inicial" : `+💎 ${r.p.onyra}`, motivo: `Mercado Pago nº ${p.mp}, tópico #${topico.slice(-5)}` });
      await fechar(guild, topico, r.p);
      return r.p;
    }
    if (acao === "fechar") {
      const motivo = mp.status === "pending" ? "O Pix venceu sem pagamento." : `O Mercado Pago marcou o Pix como "${mp.status}".`;
      const r = recusarPagamento(topico, AUTOMATICO, motivo, agora, "expirado");
      if (!r.ok) return PAGAMENTOS.pegar(topico);
      if (mp.status === "pending") await cancelarPix(p.mp);
      await fechar(guild, topico, r.p);
      return r.p;
    }
    if (acao === "estorno") {
      const novo = PAGAMENTOS.gravar(topico, { ...p, estornado: true });
      const log = await canalDoLog(guild);
      if (log?.isTextBased() && p.log) await log.messages.edit(p.log, cartaoDoLog(topico, novo)).catch(() => {});
      if (log?.isSendable()) await log.send(cartao("aviso", [aviso("aviso", `O Mercado Pago **devolveu** o pagamento de <@${p.usuario}> (💎 ${p.onyra ?? 0}, tópico <#${topico}>): ${mp.status}. A Onyra continua com a pessoa: decida e use /admin premium tirar se for o caso.`)])).catch(() => {});
      return novo;
    }
    return p;
  } finally {
    conferindo.delete(topico);
  }
}

/** O aviso do Mercado Pago (POST /mercadopago): só olha pedidos NOSSOS (o id tem que estar num pedido); o resto é ignorado. */
export async function avisoDoMercadoPago(idDoMP: string): Promise<void> {
  const guild = servidorDoBot;
  if (!guild || !/^\d{1,20}$/.test(idDoMP)) return;
  const achado = PAGAMENTOS.todos().find(([, p]) => p.mp === idDoMP && (p.status === "aberto" || (p.status === "pago" && !p.estornado)));
  if (achado) return void (await conferirNoMercadoPago(guild, achado[0]));
  // Pago DEPOIS que o pedido venceu (o relógio do Mercado Pago, ou entre a consulta e o cancelamento): o dinheiro entrou e a
  // Onyra não. Não credita sozinho (o pedido já foi fechado); avisa a equipe uma vez, para creditar com /admin premium dar.
  const vencido = PAGAMENTOS.todos().find(([, p]) => p.mp === idDoMP && p.status === "expirado" && !p.pagoDepois);
  if (!vencido) return;
  const [topico, p] = vencido;
  const mp = await consultarPagamento(idDoMP);
  if (mp.status !== "approved" || (mp.referencia && mp.referencia !== topico)) return;
  PAGAMENTOS.gravar(topico, { ...p, pagoDepois: true });
  const log = await canalDoLog(guild);
  if (log?.isSendable()) await log.send(cartao("aviso", [aviso("aviso", `O Pix de <@${p.usuario}> foi **pago depois de vencer** (${reais(mp.valor)}, Mercado Pago nº ${idDoMP}, tópico <#${topico}>): o pedido estava fechado, então a Onyra **não** caiu. Credite com /admin premium dar (${oQueVem(p)}).`)])).catch(() => {});
}

/**
 * Uma vez (pedido do dono, 30/11/2026: "só admin pra cima vê compra"): tira dos tópicos de pagamento quem é da equipe abaixo de
 * admin (o Moderator era chamado no tópico e entrava nele). Quem pagou e quem ganhou o presente ficam.
 */
const MIGRACOES = colecao<{ em: number }>("migracoes");
async function tirarEquipeDosTopicos(guild: Guild): Promise<void> {
  if (MIGRACOES.pegar("pagamentos-so-admin")) return;
  const e = lerEstado();
  const admins = new Set(CARGOS_DE_ADMIN.map((k) => e.cargos[k]).filter(Boolean));
  const abaixo = STAFF.filter((k) => !(CARGOS_DE_ADMIN as readonly string[]).includes(k)).map((k) => e.cargos[k]).filter(Boolean) as string[];
  for (const [topico, p] of PAGAMENTOS.todos()) {
    const t = await guild.channels.fetch(topico).catch(() => null);
    if (!t?.isThread()) continue;
    const membros = await t.members.fetch().catch(() => null);
    for (const m of membros?.values() ?? []) {
      if (m.id === p.usuario || m.id === p.para || m.id === guild.client.user.id) continue;
      const g = await guild.members.fetch(m.id).catch(() => null);
      if (!g || g.permissions.has(PermissionFlagsBits.Administrator) || g.roles.cache.some((r) => admins.has(r.id))) continue;
      if (g.roles.cache.some((r) => abaixo.includes(r.id))) await t.members.remove(m.id).catch(() => {});
    }
  }
  MIGRACOES.gravar("pagamentos-so-admin", { em: Date.now() });
}

/** Rotina de 1 min: pergunta os Pix abertos (cobre o aviso que não chegou) e fecha os vencidos. */
export async function rotinaDosPagamentos(guild: Guild, agora = Date.now()): Promise<void> {
  servidorDoBot = guild;
  await tirarEquipeDosTopicos(guild).catch((e) => console.error("Pagamentos (só admin):", e));
  if (!mercadoPagoLigado()) return;
  for (const [topico, p] of PAGAMENTOS.todos()) {
    if (p.status !== "aberto" || !p.mp) continue;
    await conferirNoMercadoPago(guild, topico, agora).catch((e) => console.error(`Pagamento ${topico}:`, e));
  }
}

/** Onde os tópicos de pagamento abrem: o 💎・loja-premium; sem ele, o 🎫・suporte. */
const canalDosTopicos = () => lerEstado().canais.loja_premium ?? lerEstado().canais.suporte;
const ultimaConferida = new Map<string, number>();

/** Trata `pag:*` e `pagform:*`. Devolve true se era nosso. */
export async function tratarPagamento(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("pag:") && !id.startsWith("pagform:")) return false;
  const guild = i.guild;
  if (!guild || !i.inGuild()) return true;
  const [, acao = "", topico = ""] = id.split(":");
  const erro = (frase: string) => cartao("aviso", [aviso("erro", frase)], { efemera: true });

  // A pessoa escolheu o pacote: abre o tópico privado.
  // 🎁 Comprar de presente: escolher a pessoa; depois a mesma tela dos pacotes, "para" ela.
  if (acao === "presente" && i.isButton()) {
    await i.update({ ...edicao(cartao("personagens", [
      titulo("🎁", "Comprar de presente", "a Onyra ou o pacote cai na conta de quem você escolher", "brilho"),
      new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(new UserSelectMenuBuilder().setCustomId("pag:para").setPlaceholder("Para quem é o presente?").setMinValues(1).setMaxValues(1)),
      linha(botao({ id: "pag:mim", rotulo: "Comprar para mim", emoji: "↩️" })),
    ], { efemera: true, modulo: "premium" })) });
    return true;
  }
  if ((acao === "para" && i.isUserSelectMenu()) || (acao === "mim" && i.isButton())) {
    await i.deferUpdate();
    const desconto = descontoDosBoosts(boostsQueContam(i.user.id, await estaImpulsionando(guild, i.user.id)));
    if (acao === "mim") return void (await i.editReply(edicao(await telaDosPacotes(i.user.id, desconto)))), true;
    const alvo = i.isUserSelectMenu() ? i.users.first() : undefined;
    const problema = !alvo ? "Escolha alguém." : alvo.bot ? "Bots não usam Onyra." : alvo.id === i.user.id ? "Para você mesmo(a) é o \"Comprar para mim\"." : null;
    if (problema || !alvo) return void (await i.followUp({ ...erro(problema ?? "Escolha alguém."), flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 })), true;
    const quemGanha = await guild.members.fetch(alvo.id).catch(() => null);
    await i.editReply(edicao(await telaDosPacotes(i.user.id, desconto, { id: alvo.id, nome: quemGanha?.displayName ?? alvo.displayName })));
    return true;
  }

  if (acao === "pacote" && i.isStringSelectMenu()) {
    const pac = pacotePorId(i.values[0] ?? "");
    if (!pac) return true;
    const para = topico && topico !== i.user.id ? topico : undefined;
    const aberto = PAGAMENTOS.todos().find(([, p]) => p.usuario === i.user.id && p.status === "aberto");
    if (aberto) return void (await i.reply(erro(`Você já tem um pagamento aberto: <#${aberto[0]}>.`))), true;
    if (pac.vales && jaComprouInicial(para ?? i.user.id)) return void (await i.reply(erro(para ? "Essa pessoa já tem o Pacote Inicial (é um por pessoa)." : "O Pacote Inicial é uma compra só, e você já levou o seu."))), true;
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    // Desconto de booster (boosts.ts): entra no valor do Pix.
    const desconto = descontoDosBoosts(boostsQueContam(i.user.id, await estaImpulsionando(guild, i.user.id)));
    const valor = comDesconto(pac.valor, desconto);
    servidorDoBot = guild;
    const onde = canalDosTopicos();
    const canal = onde ? await guild.channels.fetch(onde).catch(() => null) : null;
    if (!canal || canal.type !== ChannelType.GuildText) return void (await i.editReply(erro("Não encontrei o canal da loja. Avise a equipe."))), true;
    const t = await canal.threads.create({
      name: `${para ? "🎁 Presente" : "💳 Pagamento"} · ${i.user.username}`.slice(0, 100), type: ChannelType.PrivateThread, invitable: false,
      autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
    });
    await t.members.add(i.user.id);
    const nome = (i.member && "displayName" in i.member ? i.member.displayName : null) ?? i.user.displayName;
    const paraNome = para ? (await guild.members.fetch(para).catch(() => null))?.displayName : undefined;
    let p: Pagamento = { usuario: i.user.id, pacote: pac.id as IdDoPacote, status: "aberto", abertoEm: Date.now(), nome, valor, ...(desconto ? { desconto } : {}), ...(para ? { para, paraNome: paraNome ?? "alguém" } : {}) };
    // Pix na hora pelo Mercado Pago, SEMPRE (pedido do dono, 30/11/2026: "automatizar tudo", nada de comprovante). Se ele não
    // gerar, o pedido não abre: o tópico some, a pessoa ouve que a loja está fora do ar e os admins recebem o erro no 💳・pagamentos.
    let qr: Buffer;
    try {
      if (!mercadoPagoLigado()) throw new Error("MERCADOPAGO_ACCESS_TOKEN não configurado");
      const g = await criarPix({ valor, descricao: pac.nome ? `Midara: ${pac.nome}` : `Midara: ${pac.onyra} Onyra`, referencia: t.id, chave: `onyra-${t.id}` });
      p = { ...p, mp: g.id, copiaECola: g.copiaECola, expiraEm: g.expiraEm };
      qr = g.qr;
    } catch (e) {
      console.error("Mercado Pago: não gerou o Pix:", e);
      await t.delete().catch(() => {});
      const log = await canalDoLog(guild);
      if (log?.isSendable()) await log.send(cartao("aviso", [aviso("aviso", `O Mercado Pago **não gerou o Pix** do pedido de <@${i.user.id}> (${pac.nome ?? `${pac.onyra} Onyra`}): ${(e as Error).message.slice(0, 300)}. A compra ficou indisponível para a pessoa.`)])).catch(() => {});
      return void (await i.editReply(erro("A loja não conseguiu gerar o Pix agora. A equipe já foi avisada: tente de novo daqui a pouco."))), true;
    }
    PAGAMENTOS.gravar(t.id, p);
    const abertura = await t.send({ ...(await cartaoDoTopico(t.id, p, qr)), allowedMentions: { users: [i.user.id] } });
    const log = await canalDoLog(guild);
    const msgLog = log?.isSendable() ? await log.send({ ...cartaoDoLog(t.id, p), allowedMentions: { roles: [] } }).catch(() => null) : null;
    // Relê: o Pix pode ter sido pago (e creditado) entre gravar e aqui.
    PAGAMENTOS.gravar(t.id, { ...(PAGAMENTOS.pegar(t.id) ?? p), abertura: abertura.id, ...(msgLog ? { log: msgLog.id } : {}) });
    await i.editReply(cartao("sucesso", [aviso("sucesso", `Pagamento aberto: <#${t.id}>. O Pix e as instruções estão lá.`)]));
    return true;
  }

  // 🔄 Já paguei: quem pediu (ou a equipe) confere agora, sem esperar a rotina. Uma vez a cada 10 s por pedido.
  if (acao === "ver" && i.isButton()) {
    const p = PAGAMENTOS.pegar(topico);
    if (!p) return void (await i.reply(erro("Não achei esse pagamento."))), true;
    if (p.usuario !== i.user.id && !ehAdmin(i.member)) return void (await i.reply(erro("Esse pagamento não é seu."))), true;
    if (Date.now() - (ultimaConferida.get(topico) ?? 0) < 10_000) return void (await i.reply(erro("Acabei de conferir: espere uns segundinhos e tente de novo."))), true;
    ultimaConferida.set(topico, Date.now());
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const depois = await conferirNoMercadoPago(guild, topico).catch(() => null);
    const frase = !depois ? aviso("erro", "Não consegui falar com o Mercado Pago agora. A Onyra cai sozinha assim que ele confirmar.")
      : depois.status === "pago" ? aviso("sucesso", `Pago! 💎 ${(depois.onyra ?? 0).toLocaleString("pt-BR")} na sua conta.`)
      : depois.status === "aberto" ? aviso("info", "O Mercado Pago ainda não confirmou. Pix costuma cair em segundos: se acabou de pagar, tente de novo daqui a pouco.")
      : aviso("aviso", "Esse pagamento já fechou.");
    await i.editReply(cartao(depois?.status === "pago" ? "sucesso" : "personagens", [frase]));
    return true;
  }

  // 🆘 Pedir ajuda a um admin (pedido do dono, 30/11/2026: em vez de marcar admin em todo pedido). Quem comprou (ou quem ganhou o
  // presente) chama o cargo Administrator no tópico; uma vez a cada 10 min por pedido, para não virar spam.
  if (acao === "ajuda" && i.isButton()) {
    const p = PAGAMENTOS.pegar(topico);
    if (!p || (p.usuario !== i.user.id && p.para !== i.user.id)) return void (await i.reply(erro("Esse pedido não é seu."))), true;
    const espera = (p.ajudaEm ?? 0) + 10 * 60 * 1000 - Date.now();
    if (espera > 0) return void (await i.reply(erro(`Os admins já foram chamados. Dá para chamar de novo <t:${Math.floor((Date.now() + espera) / 1000)}:R>.`))), true;
    const admin = lerEstado().cargos.admin;
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    PAGAMENTOS.gravar(topico, { ...p, ajudaEm: Date.now() });
    const t = await guild.channels.fetch(topico).catch(() => null);
    if (t?.isThread()) {
      await t.send({ ...cartao("staff", [texto(`🆘 ${admin ? `<@&${admin}>` : "Equipe"}, <@${i.user.id}> pediu ajuda com este pagamento.`)]), allowedMentions: { roles: admin ? [admin] : [] } }).catch(() => {});
    }
    const log = await canalDoLog(guild);
    if (log?.isSendable()) await log.send(cartao("aviso", [aviso("aviso", `🆘 <@${i.user.id}> pediu ajuda no pagamento <#${topico}>.`)])).catch(() => {});
    await i.editReply(cartao("sucesso", [aviso("sucesso", "Pronto: um admin foi chamado aqui no tópico. Pode explicar o que aconteceu enquanto isso.")], { efemera: true }));
    return true;
  }

  // ✖️ Quem pediu desiste do próprio pedido aberto (não precisa da equipe).
  if (acao === "desistir" && i.isButton()) {
    const p = PAGAMENTOS.pegar(topico);
    if (!p || p.usuario !== i.user.id) return void (await i.reply(erro("Esse pedido não é seu."))), true;
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const r = recusarPagamento(topico, i.user.id, "Você desistiu deste pedido.", Date.now(), "expirado");
    if (!r.ok) return void (await i.editReply(erro(r.erro))), true;
    if (r.p.mp) await cancelarPix(r.p.mp);
    await fechar(guild, topico, r.p);
    await i.editReply(cartao("sucesso", [aviso("info", "Pedido cancelado. Quando quiser, é só pedir outro.")]));
    return true;
  }

  // Daqui para baixo: só a equipe.
  // Só admin para cima (Owner, Administrator): moderador e helper têm "Gerenciar tópicos", então isso não basta.
  if (!ehAdmin(i.member)) {
    if (i.isRepliable()) await i.reply(erro("Só a equipe confere pagamentos."));
    return true;
  }
  if (acao === "ok" && i.isButton()) {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    // Pix do Mercado Pago: o ✅ da equipe só CONFERE (pedido do dono, 30/11/2026: crédito à mão sem o dinheiro ter entrado não).
    // Aprovado, credita pelo mesmo caminho do automático; pendente, avisa. Crédito forçado: /admin premium dar.
    const pedido = PAGAMENTOS.pegar(topico);
    if (pedido?.mp && pedido.status === "aberto") {
      const depois = await conferirNoMercadoPago(guild, topico).catch(() => null);
      const frase = !depois ? aviso("erro", "Não consegui falar com o Mercado Pago agora. Tente de novo em instantes.")
        : depois.status === "pago" ? aviso("sucesso", `O Mercado Pago confirmou: creditado para <@${quemRecebe(depois)}>.`)
        : depois.status === "aberto" ? aviso("aviso", `O Mercado Pago **ainda não recebeu** esse Pix (nº ${pedido.mp}). Assim que o dinheiro entrar, o bot credita sozinho. Se a pessoa pagou por outro caminho, use /admin premium dar.`)
        : aviso("info", "Esse pedido já fechou.");
      await i.editReply(cartao(depois?.status === "pago" ? "sucesso" : "aviso", [frase], { efemera: true }));
      return true;
    }
    const r = confirmarPagamento(topico, i.user.id);
    if (!r.ok) return void (await i.editReply(erro(r.erro))), true;
    const pac = pacotePorId(r.p.pacote)!;
    await registrar(guild, { quem: i.user.id, alvo: quemRecebe(r.p), sistema: "Premium", acao: r.p.para ? "Pagamento confirmado (presente)" : "Pagamento confirmado", antes: `pedido de ${oQueVem(r.p)} (${precoDo(r.p)})`, depois: pac.vales ? "vales do Pacote Inicial" : `+💎 ${r.p.onyra}`, motivo: r.p.mp ? `Confirmado à mão (Mercado Pago nº ${r.p.mp}), tópico #${topico.slice(-5)}` : `Pix conferido no tópico #${topico.slice(-5)}` });
    await fechar(guild, topico, r.p);
    await i.editReply(cartao("sucesso", [aviso("sucesso", `Confirmado: ${pac.vales ? "o Pacote Inicial" : `💎 ${r.p.onyra}`} para <@${r.p.usuario}>.`)]));
    return true;
  }
  if (acao === "nao" && i.isButton()) {
    const motivo = new TextInputBuilder().setCustomId("motivo").setStyle(TextInputStyle.Paragraph).setMinLength(5).setMaxLength(300).setRequired(true);
    await i.showModal(new ModalBuilder().setCustomId(`pagform:nao:${topico}`).setTitle("Recusar pagamento")
      .addLabelComponents(new LabelBuilder().setLabel("Motivo (a pessoa vê)").setTextInputComponent(motivo)));
    return true;
  }
  if (acao === "nao" && i.isModalSubmit()) {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const motivo = i.fields.getTextInputValue("motivo").trim();
    const r = recusarPagamento(topico, i.user.id, motivo);
    if (!r.ok) return void (await i.editReply(erro(r.erro))), true;
    await registrar(guild, { quem: i.user.id, alvo: r.p.usuario, sistema: "Premium", acao: "Pagamento recusado", antes: "aberto", depois: "recusado", motivo });
    if (r.p.mp) await cancelarPix(r.p.mp);
    await fechar(guild, topico, r.p);
    await i.editReply(cartao("sucesso", [aviso("info", "Pagamento recusado e tópico encerrado.")]));
    return true;
  }
  return true;
}

export const linhaDaLoja = () => linha(botao({ id: "prem:loja", rotulo: "Comprar Onyra", emoji: "💳", estilo: ButtonStyle.Success }));
