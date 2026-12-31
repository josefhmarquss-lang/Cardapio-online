import "server-only";
import { HttpError } from "./errors";

/**
 * Mercado Pago (Checkout Pro). A chave fica só no servidor (variável MP_ACCESS_TOKEN).
 * Para cobrar pelo Mercado Pago em vez do Asaas: BILLING_PROVIDER=mercadopago.
 */
function env(name: string): string {
  return (process.env[name] || "").trim().replace(/^["']+|["']+$/g, "").trim();
}

export const mpConfigured = () => !!env("MP_ACCESS_TOKEN");
export const mpTestMode = () => env("MP_ACCESS_TOKEN").startsWith("TEST-");

/** Cobranças novas vão para o Mercado Pago quando ligado e com chave configurada. */
export function billingProvider(): "mercadopago" | "asaas" {
  return env("BILLING_PROVIDER").toLowerCase() === "mercadopago" && mpConfigured() ? "mercadopago" : "asaas";
}

const base = () => (env("MP_API_URL") || "https://api.mercadopago.com").replace(/\/$/, "");

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const key = env("MP_ACCESS_TOKEN");
  if (!key) throw new HttpError(503, "Pagamentos não configurados. Fale com o suporte.");
  let res: Response;
  try {
    res = await fetch(base() + path, {
      method,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "User-Agent": "cardapio-online" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch (e) {
    console.error("[mercadopago] falha de conexão", method, path, e);
    throw new HttpError(502, "Não foi possível falar com o sistema de pagamentos. Tente novamente em instantes.");
  }
  const data = (await res.json().catch(() => ({}))) as T & { message?: string };
  if (!res.ok) {
    console.error("[mercadopago]", method, path, res.status, JSON.stringify(data).slice(0, 500));
    throw new HttpError(res.status >= 500 ? 502 : 400, data.message || `Erro ${res.status} no sistema de pagamentos.`);
  }
  return data;
}

export type MpPayment = {
  id: number | string;
  status: string; // approved, pending, in_process, rejected, refunded, cancelled, charged_back
  external_reference?: string | null;
  transaction_amount: number;
  date_approved?: string | null;
};

export const mp = {
  createPreference: (p: {
    title: string;
    unit_price: number;
    external_reference: string;
    back_url: string;
    notification_url: string;
    payer_email?: string;
  }) =>
    call<{ id: string; init_point: string; sandbox_init_point?: string }>("POST", "/checkout/preferences", {
      items: [{ id: "assinatura", title: p.title, quantity: 1, unit_price: p.unit_price, currency_id: "BRL" }],
      external_reference: p.external_reference,
      back_urls: { success: p.back_url, pending: p.back_url, failure: p.back_url },
      auto_return: "approved",
      notification_url: p.notification_url,
      statement_descriptor: "CARDAPIOONLINE",
      payer: p.payer_email ? { email: p.payer_email } : undefined,
    }),

  getPayment: (id: string) => call<MpPayment>("GET", `/v1/payments/${encodeURIComponent(id)}`),
};
