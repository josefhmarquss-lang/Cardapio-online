/** Planos vendidos na plataforma. Preços em centavos. */
export type PlanId = "essencial" | "profissional";

/** Ciclo de cobrança: mensal ou anual (pago de uma vez, com desconto). */
export type Cycle = "monthly" | "yearly";
export const CYCLES: Cycle[] = ["monthly", "yearly"];

export const PLANS: Record<PlanId, { id: PlanId; name: string; price_cents: number; annual_cents: number; max_products: number | null }> = {
  essencial: { id: "essencial", name: "Essencial", price_cents: 5990, annual_cents: 61490, max_products: 50 },
  profissional: { id: "profissional", name: "Profissional", price_cents: 7990, annual_cents: 81990, max_products: null },
};

export const PLAN_IDS = Object.keys(PLANS) as PlanId[];

export function isPlanId(v: unknown): v is PlanId {
  return typeof v === "string" && v in PLANS;
}

export function isCycle(v: unknown): v is Cycle {
  return v === "monthly" || v === "yearly";
}

/** Valor cobrado por período (mês ou ano). */
export function priceOf(plan: PlanId, cycle: Cycle): number {
  return cycle === "yearly" ? PLANS[plan].annual_cents : PLANS[plan].price_cents;
}

/** Quanto o plano anual sai por mês (para mostrar a economia). */
export function annualPerMonth(plan: PlanId): number {
  return Math.round(PLANS[plan].annual_cents / 12);
}

/** Economia do anual em relação a 12 mensalidades. */
export function annualSavings(plan: PlanId): number {
  return PLANS[plan].price_cents * 12 - PLANS[plan].annual_cents;
}

/**
 * Meses que um pagamento cobre. Pagamentos de valor anual (3x a maior mensalidade ou mais)
 * cobrem 12 meses; os demais, 1. Assim a troca de ciclo não muda o que já foi pago.
 */
export function monthsCoveredBy(valueCents: number): number {
  const maxMonthly = Math.max(...PLAN_IDS.map((id) => PLANS[id].price_cents));
  return valueCents >= maxMonthly * 3 ? 12 : 1;
}

export const cycleLabel = (c: Cycle) => (c === "yearly" ? "/ano" : "/mês");

/**
 * Promoção de lançamento: Essencial mensal por R$ 39,90 nas 3 primeiras mensalidades
 * (depois volta ao preço normal), para as primeiras 50 lojas que assinarem.
 */
export const PROMO = { plan: "essencial" as PlanId, cycle: "monthly" as Cycle, price_cents: 3990, months: 3, slots: 50 };
export const isPromoChoice = (plan: PlanId, cycle: Cycle) => plan === PROMO.plan && cycle === PROMO.cycle;

export const TRIAL_DAYS = Math.max(0, Number(process.env.TRIAL_DAYS ?? 3) || 0);
