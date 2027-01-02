import { notFound } from "next/navigation";
import { WaiterLogin } from "@/components/admin/WaiterLogin";
import { getStoreBySlug } from "@/lib/repo/stores";
import { listWaiters } from "@/lib/waiter-auth";

export const dynamic = "force-dynamic";

export default async function GarcomLoginPage(props: { params: Promise<{ slug: string }> }) {
  const store = getStoreBySlug((await props.params).slug);
  if (!store || !store.is_active) notFound();
  return <WaiterLogin storeName={store.name} logo={store.logo_url} slug={store.slug} waiters={listWaiters(store.id).map((w) => ({ id: w.id, name: w.name }))} />;
}
