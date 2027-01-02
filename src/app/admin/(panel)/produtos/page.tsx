import { ProductsManager } from "@/components/admin/ProductsManager";
import { requireOwnerPage } from "@/lib/auth";
import { menuImportConfigured } from "@/lib/menu-import";
import { listCategories, listProducts } from "@/lib/repo/catalog";

export default async function ProductsPage(props: { searchParams: Promise<{ importados?: string; importar?: string }> }) {
  const { storeId } = await requireOwnerPage();
  const sp = await props.searchParams;
  const imported = Number(sp.importados) || 0;
  const failed = sp.importar === "falhou";
  return (
    <>
      {imported > 0 && (
        <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
          Pronto! Lemos o seu cardápio e {imported === 1 ? "1 produto entrou" : `${imported} produtos entraram`}. Confira os nomes e os preços abaixo.
        </p>
      )}
      {failed && (
        <p role="status" className="mb-4 rounded-xl bg-amber-50 p-4 text-sm font-medium text-amber-800">
          Sua conta foi criada, mas não conseguimos ler a foto do cardápio. Use o botão de importar cardápio abaixo para tentar de novo com uma foto mais nítida.
        </p>
      )}
      <ProductsManager initialCategories={listCategories(storeId)} initialProducts={listProducts(storeId)} importEnabled={menuImportConfigured()} />
    </>
  );
}
