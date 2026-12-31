import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { OrderTracker } from "@/components/menu/OrderTracker";
import { storeThemeVars } from "@/lib/colors";
import { toPublicStore } from "@/lib/public-store";
import { getOrderByToken } from "@/lib/repo/orders";
import { getStoreById, slugAliasTarget } from "@/lib/repo/stores";
import { redirectToStoreSubdomain, storePath } from "@/lib/subdomain-redirect";

export const dynamic = "force-dynamic";
export async function generateMetadata(props: PageProps<"/[slug]/pedido/[token]">): Promise<Metadata> {
  const { token } = await props.params;
  const order = getOrderByToken(token);
  const store = order ? getStoreById(order.store_id) : null;
  if (!order || !store) return { title: "Acompanhe seu pedido", robots: { index: false } };
  const title = `${store.name} — Pedido #${order.number}`;
  const image = store.logo_url || store.banner_url || undefined;
  return {
    title,
    description: "Acompanhe aqui o andamento do seu pedido.",
    robots: { index: false },
    openGraph: { title, description: "Acompanhe aqui o andamento do seu pedido.", siteName: store.name, images: image ? [image] : undefined },
    twitter: { card: "summary", title },
    icons: store.logo_url ? { icon: store.logo_url } : undefined,
  };
}

export default async function OrderPage(props: PageProps<"/[slug]/pedido/[token]">) {
  const { slug, token } = await props.params;
  const order = getOrderByToken(token);
  const store = order ? getStoreById(order.store_id) : null;
  if (!order || !store) notFound();
  if (store.slug !== slug) {
    // link antigo (a loja trocou de endereço): leva para o endereço atual
    if (slugAliasTarget(slug) === store.slug) permanentRedirect(storePath(store.slug, `/pedido/${token}`));
    notFound();
  }
  await redirectToStoreSubdomain(store.slug, `/pedido/${token}`);
  return (
    <div style={storeThemeVars(store)} className="min-h-dvh bg-page text-ink-main">
      <OrderTracker store={toPublicStore(store)} order={order} />
    </div>
  );
}
