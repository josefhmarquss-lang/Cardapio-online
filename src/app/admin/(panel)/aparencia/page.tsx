import { AppearanceForm } from "@/components/admin/settings/AppearanceForm";
import { PromoForm } from "@/components/admin/settings/PromoForm";
import { requireOwnerPage } from "@/lib/auth";
import { getPromo } from "@/lib/repo/promo";
import { getStoreById } from "@/lib/repo/stores";

export default async function Page() {
  const { storeId } = await requireOwnerPage();
  return (
    <>
      <AppearanceForm store={getStoreById(storeId)!} />
      <div className="mt-6">
        <PromoForm initial={getPromo(storeId)} />
      </div>
    </>
  );
}
