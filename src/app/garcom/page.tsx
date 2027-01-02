import { ChefHat } from "lucide-react";
import { WaiterStandalone } from "@/components/admin/WaiterStandalone";
import { storeThemeVars } from "@/lib/colors";
import { getPublicMenu } from "@/lib/repo/catalog";
import { getStoreById } from "@/lib/repo/stores";
import { getWaiter } from "@/lib/waiter-auth";

export const dynamic = "force-dynamic";

export default async function GarcomPage() {
  const waiter = await getWaiter();
  const store = waiter ? getStoreById(waiter.store_id) : null;
  if (!waiter || !store || !store.is_active)
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="max-w-sm">
          <ChefHat className="mx-auto size-12 text-orange-500" />
          <h1 className="mt-3 text-2xl font-extrabold">App do garçom</h1>
          <p className="mt-2 text-stone-600">Abra o link do garçom que o responsável da loja te mandou e entre com o seu PIN.</p>
        </div>
      </div>
    );
  return (
    <div style={storeThemeVars(store)}>
      <WaiterStandalone storeName={store.name} slug={store.slug} waiterName={waiter.name} enabled={store.tables_enabled} menu={getPublicMenu(store.id)} />
    </div>
  );
}
