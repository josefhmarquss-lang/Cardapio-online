import "server-only";
import { addDays, billingState, todayYmd, type BillingState } from "../billing-state";
import { db } from "../db";
import { HttpError } from "../errors";
import { isPlanId, PLANS } from "../plans";
import { DEMO_SLUG } from "../setup";
import type { PaymentSummary } from "./billing";
import { isPendingOwnerEmail } from "./platform";

/** Situação do cliente, do ponto de vista financeiro. */
export type ClientStatus = "pagando" | "teste" | "atrasado" | "pausado" | "cancelado" | "manual" | "desativado";

export const CLIENT_STATUS_LABEL: Record<ClientStatus, string> = {
  pagando: "Pagando (em dia)",
  teste: "Em teste grátis",
  atrasado: "Pagamento atrasado",
  pausado: "Pausado (não pagou)",
  cancelado: "Cancelou",
  manual: "Cobrança manual",
  desativado: "Desativado",
};

export type PaymentStatus = "pago" | "aguardando" | "vencido" | "estornado" | "outro";

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pago: "Pago",
  aguardando: "Aguardando",
  vencido: "Vencido",
  estornado: "Estornado",
  outro: "Outro",
};

function paymentStatus(s: string): PaymentStatus {
  if (["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"].includes(s)) return "pago";
  if (s === "PENDING" || s === "AWAITING_RISK_ANALYSIS") return "aguardando";
  if (s === "OVERDUE") return "vencido";
  if (s.startsWith("REFUND") || s.startsWith("CHARGEBACK")) return "estornado";
  return "outro";
}

export type FinanceClient = {
  id: number;
  slug: string;
  name: string;
  owner_email: string | null;
  whatsapp: string;
  created_at: string;
  plan: string;
  plan_name: string;
  cycle: "monthly" | "yearly";
  monthly_cents: number;
  mode: "manual" | "asaas";
  status: ClientStatus;
  status_detail: string;
  next_due: string | null;
  total_paid_cents: number;
  payments_count: number;
  last_paid_date: string | null;
  last_paid_cents: number;
  open_cents: number;
  open_due: string | null;
  open_url: string | null;
  orders: number;
  is_demo: boolean;
};

export type FinancePayment = {
  key: string;
  source: "asaas" | "manual";
  manual_id: number | null;
  store_id: number | null;
  store_name: string;
  value_cents: number;
  status: PaymentStatus;
  due_date: string;
  paid_date: string | null;
  invoice_url: string | null;
  note: string;
};

export type FinanceOverview = {
  generated_at: string;
  clients: FinanceClient[];
  payments: FinancePayment[];
  totals: {
    clients: number;
    by_status: Record<ClientStatus, number>;
    mrr_cents: number;
    received_month_cents: number;
    received_total_cents: number;
    open_cents: number;
    overdue_cents: number;
    trials_ending_soon: number;
  };
  months: { month: string; cents: number; count: number }[];
};

type Raw = {
  id: number;
  slug: string;
  name: string;
  whatsapp: string | null;
  is_active: number;
  created_at: string;
  owner_email: string | null;
  orders: number;
  mode: "manual" | "asaas" | null;
  plan: string | null;
  cycle: string | null;
  trial_ends_at: string | null;
  paid_until: string | null;
  canceled_at: string | null;
  open_payment: string | null;
  payments: string | null;
};

function parse<T>(v: string | null, fb: T): T {
  if (!v) return fb;
  try {
    return JSON.parse(v) as T;
  } catch {
    return fb;
  }
}

function statusOf(r: Raw, st: BillingState): [ClientStatus, string] {
  if (!r.is_active) return ["desativado", "Loja desativada no painel"];
  if ((r.mode ?? "manual") === "manual") return ["manual", "Sem cobrança automática"];
  if (r.canceled_at && !st.ok) return ["cancelado", `Cancelou em ${r.canceled_at.slice(0, 10)}`];
  switch (st.kind) {
    case "trial":
      return ["teste", `Teste termina em ${st.until}`];
    case "active":
      return [r.canceled_at ? "cancelado" : "pagando", r.canceled_at ? `Cancelou; acesso até ${st.until}` : `Pago até ${st.until}`];
    case "grace":
      return ["atrasado", `Venceu em ${st.until}; pausa em ${st.lockOn}`];
    case "locked":
      return ["pausado", st.until ? `Venceu em ${st.until}` : "Nunca pagou"];
    default:
      return ["manual", ""];
  }
}

export function financeOverview(now = new Date()): FinanceOverview {
  const d = db();
  const rows = d
    .prepare(
      `SELECT s.id, s.slug, s.name, s.whatsapp, s.is_active, s.created_at,
              (SELECT email FROM users u WHERE u.store_id = s.id AND u.role = 'owner' ORDER BY u.id LIMIT 1) AS owner_email,
              (SELECT COUNT(*) FROM orders o WHERE o.store_id = s.id) AS orders,
              b.mode, b.plan, b.cycle, b.trial_ends_at, b.paid_until, b.canceled_at, b.open_payment, b.payments
         FROM stores s LEFT JOIN store_billing b ON b.store_id = s.id ORDER BY s.id DESC`,
    )
    .all() as Raw[];
  const manual = d
    .prepare("SELECT id, store_id, store_name, value_cents, paid_date, note FROM manual_payments ORDER BY paid_date DESC, id DESC")
    .all() as { id: number; store_id: number | null; store_name: string; value_cents: number; paid_date: string; note: string }[];

  const payments: FinancePayment[] = [];
  const clients: FinanceClient[] = rows.map((r) => {
    const plan = isPlanId(r.plan) ? r.plan : "profissional";
    const mode = r.mode ?? "manual";
    const st = billingState({ mode, plan, trial_ends_at: r.trial_ends_at, paid_until: r.paid_until, canceled_at: r.canceled_at }, now);
    const [status, detailIso] = statusOf(r, st);
    const status_detail = detailIso.replace(/(\d{4})-(\d{2})-(\d{2})/g, "$3/$2/$1");
    const list = parse<PaymentSummary[]>(r.payments, []);
    const open = parse<PaymentSummary | null>(r.open_payment, null);
    if (open && !list.some((p) => p.id === open.id)) list.push(open);
    for (const p of list)
      payments.push({
        key: `a-${p.id}`,
        source: "asaas",
        manual_id: null,
        store_id: r.id,
        store_name: r.name,
        value_cents: p.value_cents,
        status: paymentStatus(p.status),
        due_date: p.due_date,
        paid_date: p.paid_date,
        invoice_url: p.invoice_url || null,
        note: "",
      });
    const mine = manual.filter((m) => m.store_id === r.id);
    const paidList = [
      ...list.filter((p) => paymentStatus(p.status) === "pago").map((p) => ({ date: p.paid_date || p.due_date, cents: p.value_cents })),
      ...mine.map((m) => ({ date: m.paid_date, cents: m.value_cents })),
    ].sort((a, b) => (a.date < b.date ? 1 : -1));
    const opens = list.filter((p) => ["aguardando", "vencido"].includes(paymentStatus(p.status))).sort((a, b) => (a.due_date < b.due_date ? -1 : 1));
    const next_due = st.kind === "trial" || st.kind === "active" || st.kind === "grace" ? st.until : null;
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      owner_email: isPendingOwnerEmail(r.owner_email) ? null : r.owner_email,
      whatsapp: r.whatsapp ?? "",
      created_at: r.created_at,
      plan,
      plan_name: PLANS[plan].name,
      cycle: r.cycle === "yearly" ? "yearly" : "monthly",
      // o anual entra na receita mensal pelo equivalente a 1 mês
      monthly_cents: r.cycle === "yearly" ? Math.round(PLANS[plan].annual_cents / 12) : PLANS[plan].price_cents,
      mode,
      status,
      status_detail,
      next_due,
      total_paid_cents: paidList.reduce((a, p) => a + p.cents, 0),
      payments_count: paidList.length,
      last_paid_date: paidList[0]?.date ?? null,
      last_paid_cents: paidList[0]?.cents ?? 0,
      open_cents: opens.reduce((a, p) => a + p.value_cents, 0),
      open_due: opens[0]?.due_date ?? null,
      open_url: opens[0]?.invoice_url || null,
      orders: r.orders,
      is_demo: r.slug === DEMO_SLUG,
    };
  });
  for (const m of manual)
    payments.push({
      key: `m-${m.id}`,
      source: "manual",
      manual_id: m.id,
      store_id: m.store_id,
      store_name: m.store_name,
      value_cents: m.value_cents,
      status: "pago",
      due_date: m.paid_date,
      paid_date: m.paid_date,
      invoice_url: null,
      note: m.note,
    });
  payments.sort((a, b) => ((b.paid_date || b.due_date) > (a.paid_date || a.due_date) ? 1 : -1));

  const today = todayYmd(now);
  const month = today.slice(0, 7);
  const paid = payments.filter((p) => p.status === "pago");
  const real = clients.filter((c) => !c.is_demo);
  const by_status = Object.fromEntries(Object.keys(CLIENT_STATUS_LABEL).map((k) => [k, 0])) as Record<ClientStatus, number>;
  for (const c of real) by_status[c.status]++;
  // receita mensal recorrente: quem está pagando (ou atrasado há poucos dias) + manuais que pagaram nos últimos 35 dias
  const recentManual = new Set(manual.filter((m) => m.paid_date >= addDays(today, -35)).map((m) => m.store_id));
  const mrr = real
    .filter((c) => c.status === "pagando" || c.status === "atrasado" || (c.status === "manual" && recentManual.has(c.id)))
    .reduce((a, c) => a + c.monthly_cents, 0);

  const months: FinanceOverview["months"] = [];
  for (let i = 5; i >= 0; i--) {
    const [y, m] = month.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1 - i, 1));
    const key = dt.toISOString().slice(0, 7);
    const inMonth = paid.filter((p) => (p.paid_date || p.due_date).startsWith(key));
    months.push({ month: key, cents: inMonth.reduce((a, p) => a + p.value_cents, 0), count: inMonth.length });
  }

  return {
    generated_at: now.toISOString(),
    clients,
    payments,
    totals: {
      clients: real.length,
      by_status,
      mrr_cents: mrr,
      received_month_cents: months.at(-1)!.cents,
      received_total_cents: paid.reduce((a, p) => a + p.value_cents, 0),
      open_cents: payments.filter((p) => p.status === "aguardando").reduce((a, p) => a + p.value_cents, 0),
      overdue_cents: payments.filter((p) => p.status === "vencido").reduce((a, p) => a + p.value_cents, 0),
      trials_ending_soon: real.filter((c) => c.status === "teste" && c.next_due && c.next_due <= addDays(today, 1)).length,
    },
    months,
  };
}

export function addManualPayment(input: { store_id: number; value_cents: number; paid_date: string; note: string }) {
  const d = db();
  const s = d.prepare("SELECT name FROM stores WHERE id = ?").get(input.store_id) as { name: string } | undefined;
  if (!s) throw new HttpError(404, "Loja não encontrada.");
  d.prepare("INSERT INTO manual_payments (store_id, store_name, value_cents, paid_date, note) VALUES (?, ?, ?, ?, ?)").run(
    input.store_id,
    s.name,
    input.value_cents,
    input.paid_date,
    input.note,
  );
}

export function deleteManualPayment(id: number) {
  const r = db().prepare("DELETE FROM manual_payments WHERE id = ?").run(id);
  if (!r.changes) throw new HttpError(404, "Lançamento não encontrado.");
}

// ---------- planilhas (CSV que abre direto no Excel / Google Planilhas) ----------

function cell(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  // evita fórmulas maliciosas ao abrir no Excel
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const brl = (c: number) => (c / 100).toFixed(2).replace(".", ",");
const br = (ymd: string | null) => (ymd ? ymd.slice(0, 10).split("-").reverse().join("/") : "");

function toCsv(header: string[], lines: (string | number | null)[][]): string {
  return "\uFEFF" + [header, ...lines].map((l) => l.map(cell).join(";")).join("\r\n") + "\r\n";
}

export function clientsCsv(o: FinanceOverview): string {
  return toCsv(
    ["Loja", "Endereço", "E-mail do dono", "WhatsApp", "Cliente desde", "Plano", "Mensalidade (R$)", "Cobrança", "Situação", "Detalhe", "Próximo vencimento", "Total pago (R$)", "Nº de pagamentos", "Último pagamento", "Valor do último (R$)", "Em aberto (R$)", "Vencimento em aberto", "Pedidos recebidos"],
    o.clients
      .filter((c) => !c.is_demo)
      .map((c) => [
        c.name,
        c.slug,
        c.owner_email,
        c.whatsapp,
        br(c.created_at),
        c.plan_name,
        brl(c.monthly_cents),
        c.mode === "asaas" ? "Automática (Asaas)" : "Manual",
        CLIENT_STATUS_LABEL[c.status],
        c.status_detail,
        br(c.next_due),
        brl(c.total_paid_cents),
        c.payments_count,
        br(c.last_paid_date),
        c.last_paid_cents ? brl(c.last_paid_cents) : "",
        c.open_cents ? brl(c.open_cents) : "",
        br(c.open_due),
        c.orders,
      ]),
  );
}

export function paymentsCsv(o: FinanceOverview): string {
  return toCsv(
    ["Loja", "Valor (R$)", "Situação", "Vencimento", "Pago em", "Origem", "Observação", "Link da cobrança"],
    o.payments.map((p) => [
      p.store_name,
      brl(p.value_cents),
      PAYMENT_STATUS_LABEL[p.status],
      br(p.due_date),
      br(p.paid_date),
      p.source === "asaas" ? "Mercado Pago" : "Lançado à mão",
      p.note,
      p.invoice_url,
    ]),
  );
}
