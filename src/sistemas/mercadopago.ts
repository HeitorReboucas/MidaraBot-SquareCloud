// 💳 MERCADO PAGO (pedido do dono, 30/11/2026: "Pix na hora"). Só fala com a API; quem decide o que fazer é o pagamentos.ts.
//
// Cada pedido de Onyra vira um Pix NOVO, com o valor exato do pacote e prazo de 30 min (POST /v1/payments, payment_method_id
// "pix"). O Mercado Pago avisa no site do bot (POST /mercadopago, em src/atividade/servidor.ts) e o bot PERGUNTA de volta o
// pagamento à API antes de creditar: o aviso só diz "olhe o pagamento X", nunca é a prova. Por isso a assinatura do aviso
// (MERCADOPAGO_WEBHOOK_SECRET) é só uma camada a mais: sem ela, um aviso falso no máximo faz o bot olhar um pagamento.
//
// Ambiente (.env, fora do Git; na Square Cloud o .env sobe à mão):
//   MERCADOPAGO_ACCESS_TOKEN     o token de acesso (sem ele, o pagamento volta ao Pix fixo conferido pela equipe)
//   MERCADOPAGO_WEBHOOK_URL      para onde o Mercado Pago avisa (o site do bot + /mercadopago)
//   MERCADOPAGO_WEBHOOK_SECRET   opcional: a assinatura secreta dos webhooks (painel → Suas integrações → Webhooks)
//   MERCADOPAGO_EMAIL_PAGADOR    opcional: o e-mail que vai como pagador (a API exige um; o banco preenche o pagador real)

import { createHmac, timingSafeEqual } from "node:crypto";

const API = "https://api.mercadopago.com";
/** Prazo do Pix gerado: depois disso ele vence e o pedido fecha. */
export const PRAZO_DO_PIX_MS = 30 * 60 * 1000;

export const mercadoPagoLigado = () => Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN);

export interface PixGerado {
  /** O id do pagamento no Mercado Pago. */
  id: string;
  copiaECola: string;
  /** O QR em PNG. */
  qr: Buffer;
  expiraEm: number;
}

/** Os estados do Mercado Pago que importam aqui. */
export type StatusDoMP = "pending" | "approved" | "authorized" | "in_process" | "in_mediation" | "rejected" | "cancelled" | "refunded" | "charged_back";
export interface PagamentoNoMP { id: string; status: StatusDoMP; valor: number; referencia: string }

/** A data no formato que a API pede ("2026-11-30T15:00:00.000-03:00"), no horário de Brasília (sem horário de verão). */
export function dataDoMP(ms: number): string {
  return new Date(ms - 3 * 60 * 60 * 1000).toISOString().replace("Z", "-03:00");
}

async function chamar(metodo: "GET" | "POST" | "PUT", caminho: string, corpo?: object, idempotencia?: string): Promise<Record<string, unknown>> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) throw new Error("MERCADOPAGO_ACCESS_TOKEN não configurado");
  const r = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(idempotencia ? { "X-Idempotency-Key": idempotencia } : {}),
    },
    ...(corpo ? { body: JSON.stringify(corpo) } : {}),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) throw new Error(`Mercado Pago ${r.status}: ${String(json.message ?? json.error ?? "sem detalhe")}`);
  return json;
}

/** Gera um Pix novo. `referencia` volta igual na consulta (confere que é o NOSSO pedido); `chave` evita dois Pix no clique repetido. */
export async function criarPix(o: { valor: number; descricao: string; referencia: string; chave: string; agora?: number }): Promise<PixGerado> {
  const expiraEm = (o.agora ?? Date.now()) + PRAZO_DO_PIX_MS;
  const aviso = process.env.MERCADOPAGO_WEBHOOK_URL;
  const r = await chamar("POST", "/v1/payments", {
    transaction_amount: o.valor,
    description: o.descricao,
    payment_method_id: "pix",
    external_reference: o.referencia,
    date_of_expiration: dataDoMP(expiraEm),
    payer: { email: process.env.MERCADOPAGO_EMAIL_PAGADOR ?? "pagamentos@midara-rp.com" },
    ...(aviso?.startsWith("https://") ? { notification_url: aviso } : {}),
  }, o.chave);
  const dados = (r.point_of_interaction as { transaction_data?: { qr_code?: string; qr_code_base64?: string } } | undefined)?.transaction_data;
  if (!r.id || !dados?.qr_code || !dados.qr_code_base64) throw new Error("Mercado Pago não devolveu o QR do Pix");
  return { id: String(r.id), copiaECola: dados.qr_code, qr: Buffer.from(dados.qr_code_base64, "base64"), expiraEm };
}

export async function consultarPagamento(id: string): Promise<PagamentoNoMP> {
  const r = await chamar("GET", `/v1/payments/${encodeURIComponent(id)}`);
  return { id: String(r.id), status: r.status as StatusDoMP, valor: Number(r.transaction_amount), referencia: String(r.external_reference ?? "") };
}

/** Cancela um Pix que ninguém pagou (vencido ou desistido). Falhar aqui não importa: o Pix vence sozinho. */
export async function cancelarPix(id: string): Promise<void> {
  await chamar("PUT", `/v1/payments/${encodeURIComponent(id)}`, { status: "cancelled" }).catch(() => {});
}

/**
 * Confere a assinatura do aviso (header x-signature "ts=...,v1=..."; o texto assinado é "id:<data.id>;request-id:<x-request-id>;ts:<ts>;").
 * Sem MERCADOPAGO_WEBHOOK_SECRET, aceita (o bot consulta a API de qualquer jeito).
 */
export function assinaturaValida(assinatura: string | undefined, requestId: string | undefined, dataId: string, segredo = process.env.MERCADOPAGO_WEBHOOK_SECRET): boolean {
  if (!segredo) return true;
  if (!assinatura) return false;
  const partes = Object.fromEntries(assinatura.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
  if (!partes.ts || !partes.v1) return false;
  const texto = `id:${dataId.toLowerCase()};${requestId ? `request-id:${requestId};` : ""}ts:${partes.ts};`;
  const esperado = createHmac("sha256", segredo).update(texto).digest("hex");
  const a = Buffer.from(esperado), b = Buffer.from(partes.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
