import { BillingPanel } from "@/components/admin/BillingPanel";
import { requireOwnerPage } from "@/lib/auth";
import { billingState } from "@/lib/billing-state";
import { billingProvider } from "@/lib/mercadopago";
import { applyMpPayment, promoOpen, refreshBilling } from "@/lib/repo/billing";
import { listProducts } from "@/lib/repo/catalog";

export default async function BillingPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { storeId } = await requireOwnerPage();
  // volta da página do Mercado Pago: confere o pagamento na hora, sem esperar o aviso
  const sp = await props.searchParams;
  const paymentId = typeof sp.payment_id === "string" ? sp.payment_id : typeof sp.collection_id === "string" ? sp.collection_id : null;
  if (paymentId) await applyMpPayment(paymentId, storeId).catch((e) => console.error("[mercadopago retorno]", e));
  const billing = await refreshBilling(storeId, 60_000);
  return (
    <BillingPanel
      initial={billing}
      initialState={billingState(billing)}
      productCount={listProducts(storeId).length}
      promoOpen={promoOpen()}
      provider={billingProvider()}
    />
  );
}
