import { SetupWizard } from "@/components/admin/SetupWizard";
import { requireOwnerPage } from "@/lib/auth";
import { menuImportConfigured } from "@/lib/menu-import";
import { listProducts } from "@/lib/repo/catalog";
import { getStoreById } from "@/lib/repo/stores";

export const metadata = { title: "Configuração inicial" };

export default async function SetupPage(props: { searchParams: Promise<{ passo?: string; importados?: string; importar?: string }> }) {
  const { storeId } = await requireOwnerPage();
  const sp = await props.searchParams;
  const step = Number(sp.passo) || 1;
  return (
    <SetupWizard
      store={getStoreById(storeId)!}
      productCount={listProducts(storeId).length}
      importEnabled={menuImportConfigured()}
      initialStep={step - 1}
      imported={Number(sp.importados) || 0}
      importFailed={sp.importar === "falhou"}
    />
  );
}
