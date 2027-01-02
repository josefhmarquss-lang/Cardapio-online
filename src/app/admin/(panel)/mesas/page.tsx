import { TablesForm } from "@/components/admin/settings/TablesForm";
import { requireOwnerPage } from "@/lib/auth";
import { getStoreById } from "@/lib/repo/stores";

export const metadata = { title: "Mesas e QR Code" };

export default async function Page() {
  const { storeId } = await requireOwnerPage();
  return <TablesForm store={getStoreById(storeId)!} />;
}
