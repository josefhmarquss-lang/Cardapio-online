/**
 * Teste da promoção de lançamento (Essencial mensal R$ 39,90 nas 3 primeiras mensalidades).
 * Suba o app como em billing-e2e.mjs e rode:
 *   BASE_URL=http://localhost:3000 DATABASE_PATH=/tmp/x.db node tests/billing-promo.mjs
 */
import Database from "better-sqlite3";
import { chromium } from "playwright";
import { startFakeAsaas } from "./fake-asaas.mjs";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const fails = [];
const check = (ok, msg) => {
  console.log(`${ok ? "✔" : "✖"} ${msg}`);
  if (!ok) fails.push(msg);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fake = await startFakeAsaas({ port: 3999, apiKey: "fake-key", webhookUrl: `${BASE}/api/webhooks/asaas`, webhookToken: "wh-token" });
const db = new Database(process.env.DATABASE_PATH);
const b = await chromium.launch();
const errors = [];
const uniq = Date.now().toString(36);
try {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  p.on("pageerror", (e) => errors.push(e.message));

  await p.goto(BASE + "/#planos", { waitUntil: "networkidle" });
  check(await p.locator("#planos").getByText("R$ 39,90").first().isVisible(), "página de vendas mostra a promoção R$ 39,90");
  check(await p.locator("#planos").getByText(/3 primeiros meses/).first().isVisible(), "página de vendas explica os 3 primeiros meses");

  await p.goto(BASE + "/assinar?plano=essencial", { waitUntil: "networkidle" });
  check(await p.getByRole("complementary").getByText("R$ 39,90/mês").first().isVisible(), "resumo do cadastro mostra R$ 39,90/mês");
  await p.fill("input[placeholder='Ex.: Pizzaria do Zé']", `Pizza Promo ${uniq}`);
  await p.locator("label:has-text('Endereço do cardápio') + div input").fill(`pizzapromo${uniq}`);
  await p.fill("input[placeholder='(82) 99999-9999']", "(82) 99876-5432");
  await p.locator("label:has-text('Nome completo') + input").fill("Maria da Silva");
  await p.locator("label:has-text('E-mail') + input").fill(`promo-${uniq}@exemplo.com`);
  await p.locator("input[autocomplete='new-password']").fill("senha12345");
  await p.locator("input[type=checkbox]").check();
  const subsBefore = fake.state.subscriptions.length;
  await p.getByRole("button", { name: "Criar meu cardápio" }).click();
  await p.waitForURL(/\/admin/, { timeout: 20000 });
  check(fake.state.subscriptions.length === subsBefore, "cadastro sem CPF não cria cobrança ainda");
  await p.goto(BASE + "/admin/assinatura", { waitUntil: "networkidle" });
  check((await p.locator("input[placeholder='000.000.000-00']").count()) === 0, "painel não pede CPF");
  await p.getByRole("button", { name: "Assinar agora" }).click();
  await p.waitForURL(/localhost:3999\/c\//, { timeout: 15000 });
  const link = fake.state.links.at(-1);
  check(!!link && link.chargeType === "RECURRENT", `foi para o link de pagamento do Asaas (${link?.subscriptionCycle} R$ ${link?.value})`);
  // o cliente informa o CPF na página do Asaas; a primeira cobrança é criada (ainda não paga)
  await fetch(`http://localhost:3999/__link/${link.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cpfCnpj: "11144477735", pay: false }) });
  await new Promise((r) => setTimeout(r, 1500));
  check(link.deleted === true, "link desativado depois de usado");
  const sub = fake.state.subscriptions.at(-1);
  check(sub.value === 39.9 && sub.cycle === "MONTHLY", `assinatura criada a R$ ${sub.value} (${sub.cycle})`);
  const row = db.prepare("SELECT b.* FROM store_billing b JOIN stores s ON s.id = b.store_id WHERE s.slug = ?").get(`pizzapromo${uniq}`);
  check(row.promo === 1 && row.promo_left === 3, `banco: promo=${row.promo}, faltam ${row.promo_left}`);

  for (let i = 1; i <= 3; i++) {
    const pay = fake.state.payments.find((x) => x.subscription === sub.id && x.status === "PENDING");
    check(pay.value === 39.9, `mensalidade ${i} cobrada a R$ ${pay.value}`);
    await fetch(`http://localhost:3999/__pay/${pay.id}`, { method: "POST" });
    await wait(1500);
    const r = db.prepare("SELECT promo_left FROM store_billing WHERE store_id = ?").get(row.store_id);
    check(r.promo_left === 3 - i, `depois de pagar a ${i}ª: faltam ${r.promo_left}`);
    if (i === 1) {
      await p.goto(BASE + "/admin/assinatura", { waitUntil: "networkidle" });
      check(await p.getByText(/faltam 2 mensalidades/).isVisible(), "painel mostra 'faltam 2 mensalidades'");
    }
  }
  check(sub.value === 59.9, `depois das 3, assinatura volta a R$ ${sub.value}`);
  const next = fake.state.payments.find((x) => x.subscription === sub.id && x.status === "PENDING");
  check(next?.value === 59.9, `4ª mensalidade a R$ ${next?.value}`);
  check(errors.length === 0, `sem erros na página ${errors.join(" | ")}`);
} finally {
  await b.close();
  fake.close?.();
}
console.log(fails.length ? `\n${fails.length} falha(s)` : "\nTudo certo");
process.exit(fails.length ? 1 : 0);
