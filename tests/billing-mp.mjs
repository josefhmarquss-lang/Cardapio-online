/**
 * Cobrança pelo Mercado Pago (BILLING_PROVIDER=mercadopago), com Asaas e Mercado Pago simulados.
 *   BASE_URL=http://localhost:3000 DATABASE_PATH=/tmp/x.db node tests/billing-mp.mjs
 * App com: BILLING_PROVIDER=mercadopago MP_ACCESS_TOKEN=TEST-fake MP_API_URL=http://localhost:3998
 *          NEXT_PUBLIC_SITE_URL=http://localhost:3000 (+ variáveis do Asaas simulado)
 */
import Database from "better-sqlite3";
import { chromium } from "playwright";
import { startFakeAsaas } from "./fake-asaas.mjs";
import { startFakeMp } from "./fake-mp.mjs";

const BASE = process.env.BASE_URL || "http://localhost:3000";
let fails = 0;
const check = (ok, msg) => { console.log(ok ? "✔" : "✖", msg); if (!ok) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const addMonth = (ymd) => { const [y, m, d] = ymd.split("-").map(Number); const t = new Date(Date.UTC(y, m, 1, 12)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0, 12)).getUTCDate(); t.setUTCDate(Math.min(d, last)); return t.toISOString().slice(0, 10); };
const asaas = await startFakeAsaas({ port: 3999, apiKey: "fake-key", webhookUrl: BASE + "/api/webhooks/asaas", webhookToken: "wh-token" });
const mp = await startFakeMp({ port: 3998, token: "TEST-fake", webhookUrl: BASE + "/api/webhooks/mercadopago" });
const db = new Database(process.env.DATABASE_PATH);
const b = await chromium.launch();
const errors = [];
const uniq = Date.now().toString(36);
const row = (slug) => db.prepare("SELECT b.* FROM store_billing b JOIN stores s ON s.id = b.store_id WHERE s.slug = ?").get(slug);
try {
  // ---- cadastro pelo site (teste grátis) e pagamento pelo Mercado Pago ----
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 } });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(BASE + "/assinar?plano=essencial", { waitUntil: "networkidle" });
  await p.getByRole("button", { name: "Entendi" }).click().catch(() => {});
  await p.fill("input[placeholder='Ex.: Pizzaria do Zé']", `Lanches MP ${uniq}`);
  await p.locator("label:has-text('Endereço do cardápio') + div input").fill(`lanchesmp${uniq}`);
  await p.fill("input[placeholder='(82) 99999-9999']", "(82) 99876-5432");
  await p.locator("label:has-text('Nome completo') + input").fill("João Souza");
  await p.locator("label:has-text('E-mail') + input").fill(`mp-${uniq}@exemplo.com`);
  await p.locator("input[autocomplete='new-password']").fill("senha12345");
  await p.locator("input[type=checkbox]").check();
  await p.getByRole("button", { name: "Criar meu cardápio" }).click();
  await p.waitForURL(/\/admin/, { timeout: 20000 });
  const slug = `lanchesmp${uniq}`;
  const r0 = row(slug);
  check(r0.mode === "asaas" && !!r0.trial_ends_at, `loja em teste grátis até ${r0.trial_ends_at}`);

  await p.goto(BASE + "/admin/assinatura", { waitUntil: "networkidle" });
  check((await p.getByText("página segura do Mercado Pago").count()) > 0, "tela de Assinatura fala do Mercado Pago");
  check((await p.getByText("R$ 39,90").count()) > 0, "mostra R$ 39,90 da promoção");
  check((await p.getByText("Cancelar assinatura").count()) === 0, "sem botão de cancelar (não há débito automático)");
  await p.getByRole("button", { name: /Pagar agora/ }).click();
  await p.waitForURL(/localhost:3998\/sandbox\//, { timeout: 15000 });
  const pref = mp.state.preferences.at(-1);
  check(pref.items[0].unit_price === 39.9, `cobrança criada no Mercado Pago a R$ ${pref.items[0].unit_price}`);
  check(pref.notification_url === BASE + "/api/webhooks/mercadopago" && pref.back_urls.success === BASE + "/admin/assinatura", "aviso e retorno apontam para o site");
  check(pref.payer?.email === `mp-${uniq}@exemplo.com`, "e-mail do dono já vai preenchido");

  // pagamento recusado não libera nada
  await fetch(`http://localhost:3998/__pay/${pref.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "rejected" }) });
  await wait(1200);
  check(!row(slug).paid_until, "pagamento recusado não libera a loja");

  // aprovado: aviso do Mercado Pago libera 1 mês depois do fim do teste
  const pay1 = await (await fetch(`http://localhost:3998/__pay/${pref.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })).json();
  await wait(1500);
  let r1 = row(slug);
  check(r1.paid_until === addMonth(r0.trial_ends_at), `pago até ${r1.paid_until} (fim do teste ${r0.trial_ends_at} + 1 mês)`);
  check(r1.promo === 1 && r1.promo_left === 2, `promoção: faltam ${r1.promo_left}`);
  // aviso repetido não soma de novo
  await fetch(BASE + "/api/webhooks/mercadopago", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "payment", data: { id: String(pay1.id) } }) });
  await wait(800);
  check(row(slug).paid_until === r1.paid_until, "aviso repetido não soma outro mês");

  // 2ª mensalidade sem aviso: o retorno da página de pagamento confere e libera
  await p.goto(BASE + "/admin/assinatura", { waitUntil: "networkidle" });
  check((await p.getByText(/Pago até/).count()) > 0, "painel mostra 'Pago até'");
  await p.getByRole("button", { name: /Pagar agora/ }).click();
  await p.waitForURL(/localhost:3998\/sandbox\//, { timeout: 15000 });
  const pref2 = mp.state.preferences.at(-1);
  const pay2 = await (await fetch(`http://localhost:3998/__pay/${pref2.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ notify: false }) })).json();
  await p.goto(BASE + `/admin/assinatura?payment_id=${pay2.id}&status=approved`, { waitUntil: "networkidle" });
  const r2 = row(slug);
  check(r2.paid_until === addMonth(r1.paid_until) && r2.promo_left === 1, `retorno do pagamento libera mais 1 mês (${r2.paid_until}, faltam ${r2.promo_left})`);
  check((await p.getByText("Histórico").count()) > 0, "histórico aparece no painel");

  // pagamento de outra loja não é aplicado pelo retorno desta
  // ---- loja criada pela plataforma (manual) paga e passa a ser cobrada ----
  const sup = await b.newContext();
  await sup.request.post(BASE + "/api/auth/login", { data: { email: "super@cardapio.local", password: "super12345" } });
  const cr = await sup.request.post(BASE + "/api/super/stores", { data: { name: `Doces MP ${uniq}`, owner_name: "Ana", owner_email: `ana-${uniq}@exemplo.com`, owner_password: "senha12345", whatsapp: "82999998888", plan: "essencial" } });
  check(cr.status() === 201, "loja manual criada pela plataforma");
  const own = await b.newContext({ viewport: { width: 420, height: 900 } });
  await own.request.post(BASE + "/api/auth/login", { data: { email: `ana-${uniq}@exemplo.com`, password: "senha12345" } });
  const q = await own.newPage();
  await q.goto(BASE + "/admin/assinatura", { waitUntil: "networkidle" });
  check((await q.getByText("Assinar pelo painel").count()) === 0 && (await q.getByRole("button", { name: /Assinar agora|Pagar agora/ }).count()) === 0, "dono de loja manual não consegue passar para automática");
  const anaId = db.prepare("SELECT id FROM stores WHERE name = ?").get(`Doces MP ${uniq}`).id;
  // o administrador liga a cobrança automática; vencimento no mesmo dia do primeiro pagamento
  const today = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  const first = (() => { const d = new Date(`${today}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 1); d.setUTCDate(d.getUTCDate() + 2); return d.toISOString().slice(0, 10); })();
  const own2 = await b.newContext();
  const deny = await (await own2.request.post(BASE + "/api/auth/login", { data: { email: `ana-${uniq}@exemplo.com`, password: "senha12345" } }), own2.request.patch(BASE + `/api/super/stores/${anaId}`, { data: { billing_mode: "automatic", first_payment_date: first } }));
  check(deny.status() === 401 || deny.status() === 403, `dono não pode usar a rota do administrador (${deny.status()})`);
  const sw = await sup.request.patch(BASE + `/api/super/stores/${anaId}`, { data: { billing_mode: "automatic", first_payment_date: first } });
  const swj = await sw.json();
  check(sw.ok() && swj.billing.mode === "asaas" && swj.billing.paid_until === addMonth(first), `admin passou para automática: vence ${swj.billing?.paid_until} (1º pagamento ${first})`);
  await q.goto(BASE + "/admin/produtos", { waitUntil: "networkidle" });
  const banner = await q.locator("span", { hasText: "vence" }).last().innerText().catch(() => "");
  console.log("  aviso:", banner);
  check(/Pague hoje/.test(banner) && /39,90|59,90/.test(banner), "aviso 3 dias antes com 'Pague hoje'");
  await q.screenshot({ path: process.env.SHOT || "/tmp/mp.png" });
  await q.getByRole("link", { name: "Pagar agora" }).click();
  await q.waitForURL(/\/admin\/assinatura/);
  await q.getByRole("button", { name: /Pagar agora/ }).click();
  await q.waitForURL(/localhost:3998\/sandbox\//, { timeout: 15000 });
  const pref3 = mp.state.preferences.at(-1);
  const pay3 = await (await fetch(`http://localhost:3998/__pay/${pref3.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ notify: false }) })).json();
  // o retorno da loja do João não aplica o pagamento da Ana
  await p.goto(BASE + `/admin/assinatura?payment_id=${pay3.id}`, { waitUntil: "networkidle" });
  check(row(slug).paid_until === r2.paid_until, "pagamento de outra loja não é aplicado na loja errada");
  await q.goto(BASE + `/admin/assinatura?payment_id=${pay3.id}`, { waitUntil: "networkidle" });
  const ana2 = db.prepare("SELECT * FROM store_billing WHERE store_id = ?").get(anaId);
  check(ana2.paid_until === addMonth(addMonth(first)), `pagou e o vencimento seguiu o mesmo dia: ${ana2.paid_until}`);
  // loja manual que ainda não pagou: teste grátis até a data da primeira cobrança
  await sup.request.post(BASE + "/api/super/stores", { data: { name: `Trial MP ${uniq}`, owner_name: "Teo", owner_email: `t-${uniq}@exemplo.com`, owner_password: "senha12345", whatsapp: "82999997777", plan: "essencial" } });
  const tId = db.prepare("SELECT id FROM stores WHERE name = ?").get(`Trial MP ${uniq}`)?.id;
  const due = (() => { const d = new Date(`${today}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 3); return d.toISOString().slice(0, 10); })();
  const tr = await (await sup.request.patch(BASE + `/api/super/stores/${tId}`, { data: { billing_mode: "automatic", first_due_date: due } })).json();
  check(tr.billing?.mode === "asaas" && tr.billing.trial_ends_at === due && !tr.billing.paid_until, `ainda não pagou: teste grátis até ${tr.billing?.trial_ends_at}`);
  const past = await sup.request.patch(BASE + `/api/super/stores/${tId}`, { data: { billing_mode: "automatic", first_due_date: "2020-01-01" } });
  check(!past.ok(), "não aceita loja que já está automática / data no passado");
  check(asaas.state.subscriptions.length === 0 && asaas.state.links.length === 0, "nada foi criado no Asaas");
} catch (e) {
  fails++;
  console.error(e);
} finally {
  check(errors.length === 0, `sem erros na página ${errors.join(" | ")}`);
  await b.close(); asaas.close(); mp.close();
}
console.log(fails ? `${fails} falha(s)` : "✔ tudo certo");
process.exit(fails ? 1 : 0);
