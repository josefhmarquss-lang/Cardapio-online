import { WaiterApp } from "@/components/admin/WaiterApp";
import { requireOwnerPage } from "@/lib/auth";
import { storeThemeVars } from "@/lib/colors";
import { getPublicMenu } from "@/lib/repo/catalog";
import { getStoreById } from "@/lib/repo/stores";

export const metadata = { title: "Garçom" };

export default async function WaiterPage() {
  const { storeId } = await requireOwnerPage();
  const store = getStoreById(storeId)!;
  return (
    <div style={storeThemeVars(store)}>
      <WaiterApp storeName={store.name} enabled={store.tables_enabled} menu={getPublicMenu(storeId)} />
    </div>
  );
}
