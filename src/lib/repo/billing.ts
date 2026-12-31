import "server-only";
import { notifySuper } from "../push";
import { asaas, asaasConfigured, OPEN_STATUSES, PAID_STATUSES, type AsaasPayment } from "../asaas";
import { BRAND } from "../brand";
import { billingProvider, mp, mpTestMode } from "../mercadopago";
import { addDays, addMonths, billingState, maxYmd, todayYmd, type BillingInfo } from "../billing-state";
import { db } from "../db";
import { HttpError } from "../errors";
import { money } from "../format";
import { isCycle, isPlanId, isPromoChoice, monthsCoveredBy, PLANS, priceOf, PROMO, TRIAL_DAYS, type Cycle, type PlanId } from "../plans";
import { checkAvailability, createStoreWithOwner } from "./platform";

export type PaymentSummary = {
  id: string;
  value_cents: number;
  status: string;
  due_date: string;
  paid_date: string | null;
  invoice_url: string;
};

export type BillingRow = BillingInfo & {
  store_id: number;
  asaas_customer_id: string | null;
  asaas_subscription_id: string | null;
  open_payment: PaymentSummary | null;
  payments: PaymentSummary[];
  synced_at: string | null;
  promo?: number;
  promo_left?: number;
  payment_link_id?: string | null;
  payment_link_url?: string | null;
  payment_link_key?: string | null;
};

type Raw = Record<string, unknown>;

export function getBilling(storeId: number): BillingRow {
  const r = db().prepare("SELECT * FROM store_billing WHERE store_id = ?").get(storeId) as Raw | undefined;
  if (!r)
    return {
      store_id: storeId,
      mode: "manual",
      plan: "profissional",
      cycle: "monthly",
      trial_ends_at: null,
      paid_until: null,
      canceled_at: null,
      asaas_customer_id: null,
      asaas_subscription_id: null,
      open_payment: null,
      payments: [],
      synced_at: null,
    };
  const parse = <T,>(v: unknown, fb: T): T => {
    try {
      return v ? (JSON.parse(String(v)) as T) : fb;
    } catch {
      return fb;
    }
  };
  return {
    ...(r as unknown as BillingRow),
    open_payment: parse(r.open_payment, null),
    payments: parse(r.payments, []),
  };
}

export function planOf(storeId: number): PlanId {
  const p = getBilling(storeId).plan;
  return isPlanId(p) ? p : "profissional";
}

export function cycleOf(b: { cycle?: string | null }): Cycle {
  return isCycle(b.cycle) ? b.cycle : "monthly";
}

const asaasCycle = (c: Cycle) => (c === "yearly" ? "YEARLY" : "MONTHLY");
const describe = (planName: string, c: Cycle, storeName?: string) =>
  `Cardápio online — plano ${planName}${c === "yearly" ? " anual" : ""}${storeName ? ` (${storeName})` : ""}`;

function toSummary(p: AsaasPayment): PaymentSummary {
  return {
    id: p.id,
    value_cents: Math.round(p.value * 100),
    status: p.status,
    due_date: p.dueDate,
    paid_date: p.clientPaymentDate || p.paymentDate || null,
    invoice_url: p.invoiceUrl,
  };
}

/**
 * Atualiza a situação da assinatura consultando o Asaas. Os valores são sempre
 * recalculados a partir dos pagamentos (nada é somado duas vezes).
 */
export async function syncBilling(storeId: number): Promise<BillingRow> {
  const b = getBilling(storeId);
  if (b.mode !== "asaas" || !b.asaas_subscription_id || !asaasConfigured()) return b;
  const { data } = await asaas.subscriptionPayments(b.asaas_subscription_id);
  const payments = data.filter((p) => !p.deleted).sort((a, c) => (a.dueDate < c.dueDate ? 1 : -1));
  const paidUntil = maxYmd(b.paid_until, ...payments.filter((p) => PAID_STATUSES.has(p.status)).map((p) => addMonths(p.dueDate, monthsCoveredBy(Math.round(p.value * 100)))));
  const open = payments.filter((p) => OPEN_STATUSES.has(p.status)).sort((a, c) => (a.dueDate < c.dueDate ? -1 : 1))[0];
  db()
    .prepare(
      `UPDATE store_billing SET paid_until = ?, open_payment = ?, payments = ?, synced_at = ?,
              updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE store_id = ?`,
    )
    .run(paidUntil, open ? JSON.stringify(toSummary(open)) : null, JSON.stringify(payments.slice(0, 12).map(toSummary)), new Date().toISOString(), storeId);
  announcePayments(storeId, payments);
  await settlePromo(storeId, payments);
  return getBilling(storeId);
}

/** Ainda há vagas na promoção de lançamento? */
export function promoOpen(): boolean {
  const { n } = db().prepare("SELECT COUNT(*) AS n FROM store_billing WHERE promo = 1").get() as { n: number };
  return n < PROMO.slots;
}

/** Depois das mensalidades promocionais pagas, a assinatura volta ao preço normal. */
async function settlePromo(storeId: number, payments: AsaasPayment[]) {
  const b = getBilling(storeId);
  if (!b.promo_left || !b.asaas_subscription_id || b.canceled_at) return;
  const paid = payments.filter((p) => PAID_STATUSES.has(p.status) && Math.round(p.value * 100) === PROMO.price_cents).length;
  const left = Math.max(0, PROMO.months - paid);
  if (left > 0) {
    if (left !== b.promo_left) db().prepare("UPDATE store_billing SET promo_left = ? WHERE store_id = ?").run(left, storeId);
    return;
  }
  const plan = isPlanId(b.plan) ? b.plan : PROMO.plan;
  const cycle = cycleOf(b);
  await asaas.updateSubscription(b.asaas_subscription_id, { value: priceOf(plan, cycle) / 100, description: describe(PLANS[plan].name, cycle), updatePendingPayments: true });
  db().prepare("UPDATE store_billing SET promo_left = 0 WHERE store_id = ?").run(storeId);
}

/** Avisa o dono da plataforma uma única vez por pagamento recebido (só os dos últimos dias). */
function announcePayments(storeId: number, payments: AsaasPayment[]) {
  const recent = Date.now() - 3 * 24 * 60 * 60_000;
  for (const p of payments) {
    if (!PAID_STATUSES.has(p.status)) continue;
    const paidAt = p.clientPaymentDate || p.paymentDate || p.dueDate;
    if (!paidAt || new Date(paidAt + "T12:00:00Z").getTime() < recent) continue;
    const first = db().prepare("INSERT OR IGNORE INTO app_kv (k, v) VALUES (?, ?)").run(`pago:${p.id}`, new Date().toISOString()).changes > 0;
    if (!first) continue;
    const store = db().prepare("SELECT name, slug FROM stores WHERE id = ?").get(storeId) as { name: string; slug: string } | undefined;
    const value = `R$ ${p.value.toFixed(2).replace(".", ",")}`;
    void notifySuper({ title: `💰 Pagamento recebido: ${value}`, body: `${store?.name ?? "Loja"} pagou a assinatura.`, url: "/super/financeiro", tag: `pago-${p.id}` });
  }
}

/** Sincroniza se os dados estiverem mais velhos que `maxAgeMs` (erros do Asaas não derrubam a página). */
export async function refreshBilling(storeId: number, maxAgeMs: number): Promise<BillingRow> {
  const b = getBilling(storeId);
  if (b.mode !== "asaas" || !b.asaas_subscription_id) return b;
  const age = b.synced_at ? Date.now() - new Date(b.synced_at).getTime() : Infinity;
  if (age < maxAgeMs) return b;
  try {
    return await syncBilling(storeId);
  } catch (e) {
    console.error("[assinatura] falha ao sincronizar loja", storeId, e);
    db().prepare("UPDATE store_billing SET synced_at = ? WHERE store_id = ?").run(new Date().toISOString(), storeId);
    return getBilling(storeId);
  }
}

/** A loja pode receber pedidos e usar o painel? */
export async function storeIsOperational(storeId: number): Promise<boolean> {
  let b = getBilling(storeId);
  if (billingState(b).ok) return true;
  // pode ter sido paga agora: confere no Asaas (no máximo a cada 10 minutos)
  b = await refreshBilling(storeId, 10 * 60_000);
  return billingState(b).ok;
}

// ---------------- cadastro automático ----------------

export type SignupInput = {
  plan: PlanId;
  cycle: Cycle;
  store_name: string;
  slug: string;
  whatsapp: string;
  owner_name: string;
  /** Opcional: sem ele, a assinatura é criada depois, no painel (ativateSubscription). */
  cpf_cnpj?: string;
  email: string;
  password: string;
};

export async function signupStore(input: SignupInput): Promise<{ storeId: number; slug: string }> {
  if (!asaasConfigured()) throw new HttpError(503, "O cadastro automático ainda não está disponível. Fale com a gente pelo WhatsApp.");
  const plan = PLANS[input.plan];
  const slug = checkAvailability(input.slug || input.store_name, input.email);
  const trialEnds = addDays(todayYmd(), TRIAL_DAYS);

  // sem CPF/CNPJ: a loja nasce em teste e a cobrança é ativada depois, no painel
  if (!input.cpf_cnpj) {
    const created = createStoreWithOwner({
      name: input.store_name,
      slug,
      owner_name: input.owner_name,
      owner_email: input.email,
      owner_password: input.password,
      whatsapp: input.whatsapp,
      template: "blank",
      billing: { mode: "asaas", plan: plan.id, cycle: input.cycle, trial_ends_at: trialEnds },
    });
    return created;
  }

  const customer = await asaas.createCustomer({
    name: input.owner_name,
    email: input.email,
    cpfCnpj: input.cpf_cnpj,
    mobilePhone: input.whatsapp,
    externalReference: `loja:${slug}`,
  });
  const promo = isPromoChoice(plan.id, input.cycle) && promoOpen();
  const subscription = await asaas.createSubscription({
    customer: customer.id,
    value: (promo ? PROMO.price_cents : priceOf(plan.id, input.cycle)) / 100,
    nextDueDate: trialEnds,
    cycle: asaasCycle(input.cycle),
    description: describe(plan.name, input.cycle, input.store_name),
    externalReference: `loja:${slug}`,
  });
  try {
    const created = createStoreWithOwner({
      name: input.store_name,
      slug,
      owner_name: input.owner_name,
      owner_email: input.email,
      owner_password: input.password,
      whatsapp: input.whatsapp,
      template: "blank",
      billing: {
        mode: "asaas",
        plan: plan.id,
        cycle: input.cycle,
        trial_ends_at: trialEnds,
        asaas_customer_id: customer.id,
        asaas_subscription_id: subscription.id,
      },
    });
    if (promo) db().prepare("UPDATE store_billing SET promo = 1, promo_left = ? WHERE store_id = ?").run(PROMO.months, created.storeId);
    await refreshBilling(created.storeId, 0);
    return created;
  } catch (e) {
    // não deixa cobrança órfã se a loja não pôde ser criada
    await asaas.deleteSubscription(subscription.id).catch(() => {});
    throw e;
  }
}

/**
 * O dono toca em "Assinar agora" e vai para um link de pagamento do Asaas, onde informa
 * nome, CPF/CNPJ e a forma de pagamento. O painel não pede CPF. Quando o primeiro pagamento
 * chega (aviso do Asaas), a assinatura criada pelo link é ligada à loja (attachFromPaymentLink).
 * Lojas em cobrança manual continuam manuais até pagarem.
 */
export async function startCheckout(storeId: number, choice: { plan?: PlanId; cycle?: Cycle } = {}): Promise<string> {
  if (billingProvider() === "mercadopago") return mpCheckout(storeId, choice);
  if (!asaasConfigured()) throw new HttpError(503, "Pagamento indisponível no momento. Fale com a gente pelo WhatsApp.");
  const b = getBilling(storeId);
  if (b.mode === "asaas" && b.asaas_subscription_id && !b.canceled_at) throw new HttpError(400, "A assinatura já está ativa.");
  const store = db().prepare("SELECT name, slug FROM stores WHERE id = ?").get(storeId) as { name: string; slug: string };
  const plan = PLANS[b.mode === "manual" && choice.plan ? choice.plan : isPlanId(b.plan) ? b.plan : "essencial"];
  const cycle: Cycle = b.mode === "manual" && choice.cycle ? choice.cycle : cycleOf(b);
  const promo = isPromoChoice(plan.id, cycle) && !b.promo && promoOpen();
  const cents = promo ? PROMO.price_cents : priceOf(plan.id, cycle);
  const key = `${plan.id}:${cycle}:${cents}`;
  if (b.payment_link_url && b.payment_link_key === key) return b.payment_link_url;
  if (b.payment_link_id) await asaas.deletePaymentLink(b.payment_link_id).catch(() => {});
  const link = await asaas.createPaymentLink({
    name: describe(plan.name, cycle, store.name).slice(0, 100),
    description: promo ? `${money(cents)}/mês nos ${PROMO.months} primeiros meses, depois ${money(priceOf(plan.id, cycle))}/mês.` : describe(plan.name, cycle),
    value: cents / 100,
    subscriptionCycle: asaasCycle(cycle),
    externalReference: `loja:${store.slug}`,
  });
  upsertBilling(storeId, { payment_link_id: link.id, payment_link_url: link.url, payment_link_key: key });
  return link.url;
}

// ---------------- Mercado Pago (Checkout Pro, uma cobrança por mês) ----------------

/** Gera a cobrança do próximo período no Mercado Pago (Pix, cartão ou boleto) e devolve o link. */
async function mpCheckout(storeId: number, choice: { plan?: PlanId; cycle?: Cycle }): Promise<string> {
  const b = getBilling(storeId);
  const store = db().prepare("SELECT name FROM stores WHERE id = ?").get(storeId) as { name: string };
  const owner = db().prepare("SELECT email FROM users WHERE store_id = ? AND role = 'owner' ORDER BY id LIMIT 1").get(storeId) as { email: string } | undefined;
  const plan = PLANS[choice.plan ?? (isPlanId(b.plan) ? b.plan : "essencial")];
  const cycle: Cycle = choice.cycle ?? cycleOf(b);
  const promo = isPromoChoice(plan.id, cycle) && (b.promo ? !!b.promo_left : promoOpen());
  const cents = promo ? PROMO.price_cents : priceOf(plan.id, cycle);
  const pref = await mp.createPreference({
    title: describe(plan.name, cycle, store.name).slice(0, 250),
    unit_price: cents / 100,
    external_reference: `loja:${storeId}:${plan.id}:${cycle}:${cents}`,
    back_url: `${BRAND.siteUrl}/admin/assinatura`,
    notification_url: `${BRAND.siteUrl}/api/webhooks/mercadopago`,
    payer_email: owner?.email && !owner.email.endsWith(".local") ? owner.email : undefined,
  });
  return (mpTestMode() && pref.sandbox_init_point) || pref.init_point;
}

/**
 * Aplica um pagamento aprovado do Mercado Pago. O aviso não é confiável: consultamos o
 * pagamento na API com a nossa chave. Cada pagamento é aplicado uma única vez.
 * Com onlyStore, só aplica se o pagamento for daquela loja (retorno da página de pagamento).
 */
export async function applyMpPayment(paymentId: string, onlyStore?: number): Promise<number | null> {
  if (!/^\d{1,20}$/.test(paymentId)) return null;
  const d = db();
  if (d.prepare("SELECT 1 FROM mp_payments WHERE payment_id = ?").get(paymentId)) return null;
  const p = await mp.getPayment(paymentId);
  if (p.status !== "approved") return null;
  const m = String(p.external_reference || "").match(/^loja:(\d+):(\w+):(\w+):(\d+)$/);
  if (!m) return null;
  const storeId = Number(m[1]);
  if (onlyStore !== undefined && onlyStore !== storeId) return null;
  if (!d.prepare("SELECT 1 FROM stores WHERE id = ?").get(storeId)) return null;
  const plan: PlanId = isPlanId(m[2]) ? m[2] : "essencial";
  const cycle: Cycle = isCycle(m[3]) ? m[3] : "monthly";
  const cents = Number(m[4]);
  if (Math.round(p.transaction_amount * 100) < cents) return null; // valor menor que o cobrado
  const b = getBilling(storeId);
  const today = todayYmd();
  const from = maxYmd(b.mode === "asaas" ? b.trial_ends_at : null, b.paid_until, today)!;
  const until = addMonths(from, cycle === "yearly" ? 12 : 1);
  const paidDate = (p.date_approved || "").slice(0, 10) || today;
  d.transaction(() => {
    d.prepare("INSERT INTO mp_payments (payment_id, store_id, value_cents, paid_date, covers_until) VALUES (?, ?, ?, ?, ?)").run(paymentId, storeId, cents, paidDate, until);
    upsertBilling(storeId, { mode: "asaas", plan, cycle, paid_until: until, canceled_at: null });
    const promoPaid = cents === PROMO.price_cents && isPromoChoice(plan, cycle);
    if (promoPaid && !b.promo) d.prepare("UPDATE store_billing SET promo = 1, promo_left = ? WHERE store_id = ?").run(PROMO.months - 1, storeId);
    else if (promoPaid) d.prepare("UPDATE store_billing SET promo_left = MAX(0, promo_left - 1) WHERE store_id = ?").run(storeId);
    else if (b.promo_left) d.prepare("UPDATE store_billing SET promo_left = 0 WHERE store_id = ?").run(storeId);
    const hist = d.prepare("SELECT payment_id, value_cents, paid_date, covers_until FROM mp_payments WHERE store_id = ? ORDER BY created_at DESC LIMIT 24").all(storeId) as {
      payment_id: string; value_cents: number; paid_date: string; covers_until: string;
    }[];
    const payments: PaymentSummary[] = hist.map((h) => ({ id: h.payment_id, value_cents: h.value_cents, status: "RECEIVED", due_date: h.paid_date, paid_date: h.paid_date, invoice_url: "" }));
    d.prepare("UPDATE store_billing SET payments = ?, open_payment = NULL WHERE store_id = ?").run(JSON.stringify(payments), storeId);
  })();
  const name = (d.prepare("SELECT name FROM stores WHERE id = ?").get(storeId) as { name: string }).name;
  void notifySuper({ title: `💰 Pagamento recebido: ${money(cents)}`, body: `${name} pagou pelo Mercado Pago.`, url: "/super/financeiro", tag: `mp-${paymentId}` });
  return storeId;
}

/** Liga à loja a assinatura que o Asaas criou quando o cliente pagou pelo link. */
async function attachFromPaymentLink(paymentId: string) {
  const p = await asaas.getPayment(paymentId); // consulta o Asaas: o conteúdo do aviso não é confiável
  if (!p.paymentLink || !p.subscription) return;
  const row = db().prepare("SELECT store_id FROM store_billing WHERE payment_link_id = ?").get(p.paymentLink) as { store_id: number } | undefined;
  if (!row) return;
  const b = getBilling(row.store_id);
  if (b.asaas_subscription_id && !b.canceled_at) return;
  const [planId, cycleKey, centsKey] = String(b.payment_link_key || "").split(":");
  const plan: PlanId = isPlanId(planId) ? planId : "essencial";
  const cycle: Cycle = isCycle(cycleKey) ? cycleKey : "monthly";
  upsertBilling(row.store_id, {
    mode: "asaas",
    plan,
    cycle,
    asaas_customer_id: p.customer,
    asaas_subscription_id: p.subscription,
    canceled_at: null,
    // loja que era manual: segue funcionando enquanto o primeiro pagamento compensa
    ...(b.mode === "manual" ? { trial_ends_at: null, paid_until: maxYmd(b.paid_until, todayYmd()) } : {}),
    payment_link_id: null,
    payment_link_url: null,
    payment_link_key: null,
  });
  if (Number(centsKey) === PROMO.price_cents && isPromoChoice(plan, cycle) && !b.promo)
    db().prepare("UPDATE store_billing SET promo = 1, promo_left = ? WHERE store_id = ?").run(PROMO.months, row.store_id);
  await asaas.deletePaymentLink(p.paymentLink).catch(() => {}); // o link não cria uma segunda assinatura
  await syncBilling(row.store_id);
}

/** Ativa a cobrança de uma loja cadastrada sem CPF/CNPJ (cria cliente e assinatura no Asaas). */
export async function activateSubscription(storeId: number, cpfCnpj: string) {
  if (!asaasConfigured()) throw new HttpError(503, "Pagamento indisponível no momento. Fale com a gente pelo WhatsApp.");
  const b = getBilling(storeId);
  if (b.mode !== "asaas") throw new HttpError(400, "Sua loja não usa a cobrança automática.");
  if (b.asaas_subscription_id) throw new HttpError(400, "A assinatura já está ativa.");
  const store = db().prepare("SELECT name, slug, whatsapp FROM stores WHERE id = ?").get(storeId) as { name: string; slug: string; whatsapp: string };
  const owner = db().prepare("SELECT name, email FROM users WHERE store_id = ? AND role = 'owner' ORDER BY id LIMIT 1").get(storeId) as { name: string; email: string };
  const plan = PLANS[isPlanId(b.plan) ? b.plan : "essencial"];
  const cycle = cycleOf(b);
  const promo = isPromoChoice(plan.id, cycle) && !b.promo && promoOpen();
  const today = todayYmd();
  const customer =
    b.asaas_customer_id ??
    (
      await asaas.createCustomer({
        name: owner.name,
        email: owner.email,
        cpfCnpj: cpfCnpj,
        mobilePhone: (store.whatsapp || "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, ""),
        externalReference: `loja:${store.slug}`,
      })
    ).id;
  const sub = await asaas.createSubscription({
    customer,
    value: (promo ? PROMO.price_cents : priceOf(plan.id, cycle)) / 100,
    nextDueDate: b.trial_ends_at && b.trial_ends_at > today ? b.trial_ends_at : today,
    cycle: asaasCycle(cycle),
    description: describe(plan.name, cycle, store.name),
    externalReference: `loja:${store.slug}`,
  });
  upsertBilling(storeId, { asaas_customer_id: customer, asaas_subscription_id: sub.id, canceled_at: null });
  if (promo) db().prepare("UPDATE store_billing SET promo = 1, promo_left = ? WHERE store_id = ?").run(PROMO.months, storeId);
  return refreshBilling(storeId, 0);
}

// ---------------- ações do dono da loja ----------------

export async function changePlan(storeId: number, plan: PlanId, cycle?: Cycle) {
  const b = getBilling(storeId);
  const nextCycle = cycle ?? cycleOf(b);
  const max = PLANS[plan].max_products;
  if (max !== null) {
    const { n } = db().prepare("SELECT COUNT(*) AS n FROM products WHERE store_id = ?").get(storeId) as { n: number };
    if (n > max) throw new HttpError(409, `O plano ${PLANS[plan].name} permite até ${max} produtos e sua loja tem ${n}. Exclua alguns antes de mudar.`);
  }
  // trocar de plano ou de ciclo encerra a promoção
  const keepPromo = !!b.promo_left && isPromoChoice(plan, nextCycle);
  if (b.promo_left && !keepPromo) db().prepare("UPDATE store_billing SET promo_left = 0 WHERE store_id = ?").run(storeId);
  if (b.mode === "asaas" && b.asaas_subscription_id && !b.canceled_at) {
    await asaas.updateSubscription(b.asaas_subscription_id, {
      value: (keepPromo ? PROMO.price_cents : priceOf(plan, nextCycle)) / 100,
      cycle: asaasCycle(nextCycle),
      description: describe(PLANS[plan].name, nextCycle),
      updatePendingPayments: true,
    });
  }
  upsertBilling(storeId, { plan, cycle: nextCycle });
  return refreshBilling(storeId, 0);
}

export async function cancelSubscription(storeId: number) {
  const b = getBilling(storeId);
  if (b.mode !== "asaas" || !b.asaas_subscription_id || b.canceled_at) throw new HttpError(400, "Não há assinatura ativa para cancelar.");
  await asaas.deleteSubscription(b.asaas_subscription_id);
  upsertBilling(storeId, { canceled_at: new Date().toISOString(), open_payment: null });
  return getBilling(storeId);
}

export async function reactivateSubscription(storeId: number, storeName: string) {
  const b = getBilling(storeId);
  if (b.mode !== "asaas" || !b.asaas_customer_id) throw new HttpError(400, "Assinatura não encontrada.");
  if (!b.canceled_at) throw new HttpError(400, "A assinatura já está ativa.");
  const plan = PLANS[isPlanId(b.plan) ? b.plan : "profissional"];
  const cycle = cycleOf(b);
  const today = todayYmd();
  const nextDue = b.paid_until && b.paid_until > today ? b.paid_until : today;
  const sub = await asaas.createSubscription({
    customer: b.asaas_customer_id,
    value: priceOf(plan.id, cycle) / 100,
    nextDueDate: nextDue,
    cycle: asaasCycle(cycle),
    description: describe(plan.name, cycle, storeName),
    externalReference: `loja-id:${storeId}`,
  });
  upsertBilling(storeId, { asaas_subscription_id: sub.id, canceled_at: null });
  db().prepare("UPDATE store_billing SET promo_left = 0 WHERE store_id = ?").run(storeId);
  return refreshBilling(storeId, 0);
}

// ---------------- ações do administrador da plataforma ----------------

/** Passa a loja para cobrança manual (cancela a assinatura no Asaas, se houver). */
export async function setManualBilling(storeId: number) {
  const b = getBilling(storeId);
  if (b.mode === "asaas" && b.asaas_subscription_id && !b.canceled_at) {
    await asaas.deleteSubscription(b.asaas_subscription_id).catch((e) => console.error("[assinatura] cancelar", e));
  }
  upsertBilling(storeId, { mode: "manual", canceled_at: b.mode === "asaas" ? new Date().toISOString() : b.canceled_at, open_payment: null });
}

/**
 * O administrador passa uma loja manual para a cobrança automática. O vencimento segue o dia
 * do primeiro pagamento (ex.: pagou dia 10 → vence todo dia 10). O dono paga pelo painel.
 */
export function setAutomaticBilling(storeId: number, firstPaid: string) {
  const b = getBilling(storeId);
  if (b.mode !== "manual") throw new HttpError(400, "A loja já está na cobrança automática.");
  const today = todayYmd();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(firstPaid) || firstPaid > today) throw new HttpError(400, "Informe a data do primeiro pagamento (hoje ou antes).");
  const months = cycleOf(b) === "yearly" ? 12 : 1;
  let n = 1;
  let until = addMonths(firstPaid, months);
  while (until < today) until = addMonths(firstPaid, months * ++n);
  upsertBilling(storeId, { mode: "asaas", trial_ends_at: null, paid_until: until, canceled_at: null, open_payment: null });
  return getBilling(storeId);
}

/** Loja manual que ainda não pagou: fica em teste grátis até a data da primeira cobrança. */
export function setAutomaticBillingFromTrial(storeId: number, firstDue: string) {
  const b = getBilling(storeId);
  if (b.mode !== "manual") throw new HttpError(400, "A loja já está na cobrança automática.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(firstDue) || firstDue < todayYmd()) throw new HttpError(400, "Informe a data da primeira cobrança (hoje ou depois).");
  upsertBilling(storeId, { mode: "asaas", trial_ends_at: firstDue, paid_until: null, canceled_at: null, open_payment: null });
  return getBilling(storeId);
}

export function setPlan(storeId: number, plan: PlanId, cycle?: Cycle) {
  upsertBilling(storeId, cycle ? { plan, cycle } : { plan });
}

function upsertBilling(storeId: number, patch: Partial<Record<string, string | null>>) {
  const d = db();
  d.prepare("INSERT OR IGNORE INTO store_billing (store_id) VALUES (?)").run(storeId);
  const keys = Object.keys(patch).filter((k) =>
    [
      "mode", "plan", "cycle", "trial_ends_at", "paid_until", "asaas_customer_id", "asaas_subscription_id", "canceled_at", "open_payment",
      "payment_link_id", "payment_link_url", "payment_link_key",
    ].includes(k),
  );
  if (!keys.length) return;
  d.prepare(
    `UPDATE store_billing SET ${keys.map((k) => `${k} = ?`).join(", ")}, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE store_id = ?`,
  ).run(...keys.map((k) => patch[k] ?? null), storeId);
}

// ---------------- avisos do Asaas (webhook) ----------------

/** O conteúdo do aviso não é confiável: só usamos o ID da assinatura e consultamos o Asaas. */
export async function handleAsaasEvent(body: { event?: string; payment?: { id?: string; subscription?: string; paymentLink?: string | null } }) {
  const subId = body.payment?.subscription;
  if (!subId) return;
  const row = db().prepare("SELECT store_id FROM store_billing WHERE asaas_subscription_id = ?").get(subId) as { store_id: number } | undefined;
  if (row) return syncBilling(row.store_id);
  // assinatura nova, criada por um link de pagamento de uma loja
  if (body.payment?.id && body.payment.paymentLink) await attachFromPaymentLink(String(body.payment.id));
}

/**
 * Exclui de vez uma loja desativada e tudo dela (conta do dono, produtos, pedidos,
 * imagens e assinatura). Cancela a assinatura no Asaas, se ainda houver.
 */
export async function deleteStorePermanently(storeId: number, opts: { force?: boolean } = {}) {
  const d = db();
  const row = d.prepare("SELECT is_active FROM stores WHERE id = ?").get(storeId) as { is_active: number } | undefined;
  if (!row) throw new HttpError(404, "Loja não encontrada.");
  if (row.is_active && !opts.force) throw new HttpError(409, "Desative a loja antes de excluir.");
  const b = getBilling(storeId);
  if (b.mode === "asaas" && b.asaas_subscription_id && !b.canceled_at && asaasConfigured()) {
    await asaas.deleteSubscription(b.asaas_subscription_id).catch((e) => console.error("[excluir loja] cancelar assinatura", e));
  }
  // as tabelas ligadas à loja são apagadas junto (ON DELETE CASCADE)
  d.prepare("DELETE FROM stores WHERE id = ?").run(storeId);
}
