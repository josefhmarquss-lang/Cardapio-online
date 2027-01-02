import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";
import { WelcomeCelebration } from "@/components/admin/WelcomeCelebration";
import { isSuperadminVisiting, requireOwnerPage } from "@/lib/auth";
import { isPendingOwnerEmail } from "@/lib/repo/platform";
import { billingState } from "@/lib/billing-state";
import { promoOpen, refreshBilling } from "@/lib/repo/billing";
import { billingProvider } from "@/lib/mercadopago";
import { isPlanId, isPromoChoice, priceOf, PROMO, TRIAL_DAYS } from "@/lib/plans";
import { getStoreById } from "@/lib/repo/stores";

export const metadata: Metadata = { title: "Painel", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const { user, storeId } = await requireOwnerPage();
  const store = getStoreById(storeId)!;
  const billing = await refreshBilling(storeId, 10 * 60_000);
  const state = billingState(billing);
  const plan = isPlanId(billing.plan) ? billing.plan : "essencial";
  const cycle = billing.cycle === "yearly" ? "yearly" : "monthly";
  const promo = !!billing.promo_left || (!billing.asaas_subscription_id && isPromoChoice(plan, cycle) && promoOpen());
  // loja que paga mês a mês pelo Mercado Pago (sem assinatura no Asaas)
  const mpStore = billingProvider() === "mercadopago" && !billing.asaas_subscription_id;
  const priceCents = billing.open_payment?.value_cents ?? (promo ? PROMO.price_cents : priceOf(plan, cycle));
  return (
    <AdminShell
      user={{ name: user.name, email: isPendingOwnerEmail(user.email) ? "Acesso do dono ainda não definido" : user.email }}
      visiting={await isSuperadminVisiting()}
      store={{ name: store.name, slug: store.slug, logo_url: store.logo_url, sound_enabled: store.sound_enabled }}
      billing={{ state, canceled: !!billing.canceled_at, dueDate: billing.open_payment?.due_date ?? null, needsActivation: billing.mode === "asaas" && !billing.asaas_subscription_id && !billing.canceled_at && !(mpStore && billing.paid_until), priceCents, payUrl: mpStore ? "/admin/assinatura" : (billing.open_payment?.invoice_url ?? null) }}
    >
      {children}
      <WelcomeCelebration storeName={store.name} slug={store.slug} trialDays={TRIAL_DAYS} />
    </AdminShell>
  );
}
