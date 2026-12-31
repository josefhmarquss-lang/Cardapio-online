/**
 * Teste do plano anual (com o simulador do Asaas). Suba o app como em billing-e2e.mjs e rode:
 *   BASE_URL=http://localhost:3000 DATABASE_PATH=/tmp/x.db node tests/billing-annual.mjs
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
const fake = await startFakeAsaas({ port: 3999, apiKey: "fake-key", webhookUrl: `${BASE}/api/webhooks/asaas`, webhookToken: "wh-token" });
const db = new Database(process.env.DATABASE_PATH);
const b = await chromium.launch();
const errors = [];
const uniq = Date.now().toString(36);
try {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));

  // página de vendas: alternar para anual
  await p.goto(BASE + "/#planos", { waitUntil: "networkidle" });
  await p.locator("#planos").getByRole("radio", { name: /Anual/ }).click();
  check(await p.locator("#planos").getByText("R$ 614,90").isVisible(), "página de vendas mostra Essencial anual R$ 614,90");
  check(await p.locator("#planos").getByText("R$ 819,90").isVisible(), "página de vendas mostra Profissional anual R$ 819,90");
  const href = await p.locator("#planos a", { hasText: "Começar meu teste grátis" }).first().getAttribute("href");
  check(href?.includes("ciclo=anual"), `botão leva ao cadastro anual (${href})`);

  // cadastro anual
  await p.goto(BASE + "/assinar?plano=essencial&ciclo=anual", { waitUntil: "networkidle" });
  check(await p.getByRole("complementary").getByText("R$ 614,90/ano").isVisible(), "resumo do cadastro mostra R$ 614,90/ano");
  await p.fill("input[placeholder='Ex.: Pizzaria do Zé']", `Lanche Anual ${uniq}`);
  await p.locator("label:has-text('Endereço do cardápio') + div input").fill(`lancheanual${uniq}`);
  await p.fill("input[placeholder='(82) 99999-9999']", "(82) 99876-5432");
  await p.locator("label:has-text('Nome completo') + input").fill("Maria da Silva");
  await p.locator("label:has-text('E-mail') + input").fill(`anual-${uniq}@exemplo.com`);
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
  check(sub.cycle === "YEARLY" && sub.value === 614.9, `assinatura anual no Asaas: ${sub.cycle} R$ ${sub.value}`);
  const row = db.prepare("SELECT b.* FROM store_billing b JOIN stores s ON s.id = b.store_id WHERE s.slug = ?").get(`lancheanual${uniq}`);
  check(row?.cycle === "yearly", "banco guarda o ciclo anual");

  // pagamento cobre 12 meses
  const pay = fake.state.payments.find((x) => x.subscription === sub.id && x.status === "PENDING");
  await fetch(`http://localhost:3999/__pay/${pay.id}`, { method: "POST" });
  await new Promise((r) => setTimeout(r, 1500));
  await p.goto(BASE + "/admin/assinatura", { waitUntil: "networkidle" });
  const r2 = db.prepare("SELECT paid_until FROM store_billing WHERE store_id = ?").get(row.store_id);
  const [y, m, d] = pay.dueDate.split("-");
  check(r2.paid_until === `${Number(y) + 1}-${m}-${d}`, `pagamento anual libera até ${r2.paid_until} (vencimento ${pay.dueDate} + 12 meses)`);
  check(await p.getByText("Essencial anual").first().isVisible(), "painel mostra 'Essencial anual'");

  // troca para Profissional anual pelo painel (mantém o ciclo)
  p.once("dialog", (dl) => dl.accept());
  await p.getByRole("button", { name: "Mudar para Profissional" }).click();
  await p.waitForTimeout(1500);
  check(fake.state.subscriptions.at(-1).value === 819.9 && fake.state.subscriptions.at(-1).cycle === "YEARLY", `troca para Profissional anual: R$ ${fake.state.subscriptions.at(-1).value}`);

  // volta para o mensal
  await p.getByRole("radio", { name: /Mensal/ }).click();
  p.once("dialog", (dl) => dl.accept());
  await p.getByRole("button", { name: "Mudar para o mensal" }).click();
  await p.waitForTimeout(1500);
  const s3 = fake.state.subscriptions.at(-1);
  check(s3.cycle === "MONTHLY" && s3.value === 79.9, `voltar para o mensal: ${s3.cycle} R$ ${s3.value}`);
  const r3 = db.prepare("SELECT paid_until, cycle FROM store_billing WHERE store_id = ?").get(row.store_id);
  check(r3.cycle === "monthly" && r3.paid_until === r2.paid_until, "trocar de ciclo não reduz o período já pago");
  await p.screenshot({ path: process.env.SHOT || "/tmp/anual.png", fullPage: true });
  check(errors.length === 0, `sem erros de JavaScript ${errors.join(" | ")}`);
} catch (e) {
  check(false, `erro: ${e.message}`);
} finally {
  await b.close();
  fake.close();
}
console.log(fails.length ? `\n✖ ${fails.length} falha(s)` : "\n✔ tudo certo");
process.exit(fails.length ? 1 : 0);
