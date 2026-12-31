/**
 * Simulador mínimo da API do Mercado Pago (Checkout Pro), para testes sem internet.
 * Rota de controle (só do teste): POST /__pay/:preferenceId  { status? }
 */
import http from "node:http";

export function startFakeMp({ port = 3998, token = "TEST-fake", webhookUrl } = {}) {
  const state = { preferences: [], payments: [], requests: [] };
  let seq = 1000;
  const send = (res, code, body) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };
  const server = http.createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : {};
    const path = new URL(req.url, "http://x").pathname;
    state.requests.push({ method: req.method, path, body });
    let m;
    if (req.method === "POST" && (m = path.match(/^\/__pay\/(.+)$/))) {
      const pref = state.preferences.find((p) => p.id === m[1]);
      if (!pref) return send(res, 404, { message: "not found" });
      const pay = {
        id: seq++,
        status: body.status || "approved",
        external_reference: pref.external_reference,
        transaction_amount: body.amount ?? pref.items[0].unit_price,
        date_approved: new Date().toISOString(),
      };
      state.payments.push(pay);
      if (webhookUrl && body.notify !== false)
        await fetch(webhookUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "payment", action: "payment.created", data: { id: String(pay.id) } }) }).catch(() => {});
      return send(res, 200, pay);
    }
    if (req.headers.authorization !== `Bearer ${token}`) return send(res, 401, { message: "invalid token" });
    if (req.method === "POST" && path === "/checkout/preferences") {
      if (!body.items?.[0]?.unit_price || !body.external_reference) return send(res, 400, { message: "preferência inválida" });
      const id = `pref-${seq++}`;
      const p = { id, ...body, init_point: `http://localhost:${port}/checkout/${id}`, sandbox_init_point: `http://localhost:${port}/sandbox/${id}` };
      state.preferences.push(p);
      return send(res, 201, p);
    }
    if (req.method === "GET" && (m = path.match(/^\/v1\/payments\/(\d+)$/))) {
      const p = state.payments.find((x) => String(x.id) === m[1]);
      return p ? send(res, 200, p) : send(res, 404, { message: "Payment not found" });
    }
    return send(res, 404, { message: `rota não simulada: ${req.method} ${path}` });
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ state, close: () => server.close() })));
}
