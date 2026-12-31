import type { NextRequest } from "next/server";
import { clientIp, rateLimit } from "@/lib/http";
import { applyMpPayment } from "@/lib/repo/billing";

/**
 * Avisos do Mercado Pago (pagamento aprovado). O conteúdo do aviso não é confiável:
 * só usamos o ID e consultamos o pagamento na API com a nossa chave.
 * Responde 200 para o Mercado Pago não ficar reenviando.
 */
export async function POST(req: NextRequest) {
  try {
    rateLimit(`mp-webhook:${clientIp(req)}`, 300, 60_000);
  } catch {
    return new Response("too many", { status: 429 });
  }
  const q = req.nextUrl.searchParams;
  const body = (await req.json().catch(() => ({}))) as { type?: string; action?: string; topic?: string; data?: { id?: string | number } };
  const type = body.type || body.topic || q.get("type") || q.get("topic") || "";
  const id = String(body.data?.id ?? q.get("data.id") ?? q.get("id") ?? "");
  if (type === "payment" && id) {
    try {
      await applyMpPayment(id);
    } catch (e) {
      console.error("[mercadopago webhook]", e);
      return new Response("retry", { status: 500 }); // o Mercado Pago tenta de novo depois
    }
  }
  return new Response("ok");
}
