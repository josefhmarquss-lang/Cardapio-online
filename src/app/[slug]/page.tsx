import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { MenuApp } from "@/components/menu/MenuApp";
import { Track } from "@/components/analytics/Track";
import { BRAND } from "@/lib/brand";
import { storeThemeVars } from "@/lib/colors";
import { isOpenNow } from "@/lib/hours";
import { toPublicStore } from "@/lib/public-store";
import { storeIsOperational } from "@/lib/repo/billing";
import { getPublicMenu } from "@/lib/repo/catalog";
import { publicPromo } from "@/lib/repo/promo";
import { getStoreBySlug, slugAliasTarget } from "@/lib/repo/stores";
import { redirectToStoreSubdomain, storePath } from "@/lib/subdomain-redirect";

// sempre renderiza com os dados atuais do banco: alterações do painel aparecem na hora
export const dynamic = "force-dynamic";

export async function generateMetadata(props: PageProps<"/[slug]">): Promise<Metadata> {
  const store = getStoreBySlug((await props.params).slug);
  if (!store || !store.is_active) return { title: "Cardápio não encontrado" };
  const image = store.banner_url || store.logo_url || undefined;
  return {
    title: { absolute: store.name },
    description: store.tagline || `Veja o cardápio e faça seu pedido na ${store.name}.`,
    openGraph: {
      title: store.name,
      description: store.tagline || `Veja o cardápio e faça seu pedido na ${store.name}.`,
      siteName: store.name,
      images: image ? [image] : undefined,
    },
    icons: store.logo_url ? { icon: store.logo_url } : undefined,
  };
}

export default async function StoreMenuPage(props: PageProps<"/[slug]">) {
  const { slug } = await props.params;
  const store = getStoreBySlug(slug);
  if (!store) {
    // link antigo (a loja trocou de endereço): leva para o endereço atual
    const target = slugAliasTarget(slug);
    if (target) permanentRedirect(storePath(target));
  }
  if (!store || !store.is_active) notFound();
  await redirectToStoreSubdomain(store.slug);
  if (!(await storeIsOperational(store.id)))
    return (
      <div style={storeThemeVars(store)} className="grid min-h-dvh place-items-center bg-page px-6 text-center text-ink-main">
        <div>
          {store.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={store.logo_url} alt="" className="mx-auto size-24 rounded-full object-cover" />
          )}
          <h1 className="mt-4 text-2xl font-extrabold">{store.name}</h1>
          <p className="mt-2 text-ink-soft">Este cardápio está temporariamente indisponível. Volte em breve!</p>
        </div>
      </div>
    );
  const menu = getPublicMenu(store.id);
  const mesa = String((await props.searchParams).mesa ?? "");
  const table = store.tables_enabled && /^\d{1,3}$/.test(mesa) && Number(mesa) >= 1 && Number(mesa) <= store.tables_count ? String(Number(mesa)) : undefined;
  return (
    <div style={storeThemeVars(store)}>
      <meta name="theme-color" content={store.primary_color} />
      {store.slug === BRAND.demoSlug && <Track page="demo" />}
      <MenuApp
        store={toPublicStore(store)}
        menu={menu} initialOpen={isOpenNow(store.opening_hours, store.open_mode, store.timezone)}
        promo={publicPromo(store.id)}
        table={table}
      />
    </div>
  );
}
