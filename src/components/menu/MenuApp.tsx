"use client";

import { Bike, ChevronRight, Clock, Flame, Info, MapPin, Plus, Search, ShoppingBag, Store as StoreIcon, Tag, X } from "lucide-react";
import { BRAND } from "@/lib/brand";
import type { StorePromo } from "@/lib/repo/promo";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { money } from "@/lib/format";
import { isOpenNow, todayHoursLabel } from "@/lib/hours";
import type { Product } from "@/lib/types";
import { CartSheet } from "./CartSheet";
import { ActiveOrderBanner, MyOrdersButton, useMyOrders } from "./MyOrders";
import { hasPriceVariation, lineKey, minPrice, sanitizeCart, unitPrice } from "./cart-utils";
import { ProductSheet } from "./ProductSheet";
import { StoreInfoSheet } from "./StoreInfoSheet";
import type { CartLine, MenuCategory, PublicStore } from "./types";

export function MenuApp({
  store,
  menu,
  initialOpen,
  preview = false,
  promo = null,
}: {
  store: PublicStore;
  menu: MenuCategory[];
  initialOpen: boolean;
  preview?: boolean;
  promo?: StorePromo | null;
}) {
  const products = useMemo(() => new Map(menu.flatMap((c) => c.products).map((p) => [p.id, p])), [menu]);
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [activeCat, setActiveCat] = useState<number | null>(menu[0]?.id ?? null);
  const [toast, setToast] = useState("");
  const cartKey = `carrinho:${store.slug}`;
  const myOrders = useMyOrders(store.slug);

  // carrinho salvo no aparelho
  useEffect(() => {
    try {
      const raw = localStorage.getItem(cartKey);
      if (raw) setLines(sanitizeCart(JSON.parse(raw), products));
    } catch {}
    setLoaded(true);
  }, [cartKey, products]);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(cartKey, JSON.stringify(lines));
    } catch {}
  }, [lines, loaded, cartKey]);

  // reavalia se a loja está aberta a cada minuto
  useEffect(() => {
    const t = setInterval(() => setIsOpen(isOpenNow(store.opening_hours, store.open_mode, store.timezone)), 60_000);
    return () => clearInterval(t);
  }, [store]);

  const closedMessage =
    store.open_mode === "closed"
      ? "Estamos fechados no momento. Volte em breve!"
      : `Estamos fechados agora. ${todayHoursLabel(store.opening_hours, store.timezone)}.`;

  const count = lines.reduce((s, l) => s + l.quantity, 0);
  const subtotal = lines.reduce((s, l) => {
    const p = products.get(l.product_id);
    return p ? s + unitPrice(p, l.option_ids) * l.quantity : s;
  }, 0);

  const addToCart = useCallback(
    (p: Product, optionIds: string[], qty: number, notes: string) => {
      const key = lineKey(p.id, optionIds, notes);
      setLines((prev) => {
        const found = prev.find((l) => l.key === key);
        if (found) return prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, l.quantity + qty) } : l));
        return [...prev, { key, product_id: p.id, quantity: qty, option_ids: optionIds, notes }];
      });
      setSelected(null);
      setToast(`${qty}x ${p.name} adicionado`);
      setTimeout(() => setToast(""), 2200);
    },
    [],
  );

  const setQty = (key: string, qty: number) =>
    setLines((prev) => (qty <= 0 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, quantity: qty } : l))));

  // destaque da categoria visível no menu fixo
  const navRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setActiveCat(Number((vis.target as HTMLElement).dataset.cat));
      },
      { rootMargin: "-120px 0px -65% 0px" },
    );
    document.querySelectorAll("[data-cat]").forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [menu, query]);
  useEffect(() => {
    const el = navRef.current?.querySelector(`[data-nav="${activeCat}"]`) as HTMLElement | null;
    if (el && navRef.current) navRef.current.scrollTo({ left: el.offsetLeft - navRef.current.offsetLeft - 16, behavior: "smooth" });
  }, [activeCat]);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? menu
        .map((c) => ({ ...c, products: c.products.filter((p) => (p.name + " " + p.description).toLowerCase().includes(q)) }))
        .filter((c) => c.products.length)
    : menu;
  const featured = menu.flatMap((c) => c.products).filter((p) => p.is_featured && p.is_available);
  const fontClass = `font-store-${store.font_style}`;

  const minOrder = store.min_order_cents > 0 ? `Pedido mín. ${money(store.min_order_cents)}` : "";

  return (
    <div className="min-h-dvh bg-page pb-28 text-ink-main">
      {preview && (
        <div className="sticky top-0 z-40 bg-stone-900 px-4 py-2 text-center text-xs font-medium text-white">
          Pré-visualização do cardápio público
        </div>
      )}

      {/* ---------- capa ---------- */}
      <header className="relative">
        <div className="relative h-48 w-full overflow-hidden bg-brand sm:h-64 lg:h-80">
          {store.banner_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={store.banner_url} alt="" className="h-full w-full scale-105 object-cover" fetchPriority="high" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/45" />
        </div>
        <div className="mx-auto max-w-5xl px-4">
          <div className="relative -mt-16 rounded-[28px] bg-card px-5 pb-5 pt-14 text-center shadow-[0_18px_50px_-20px_rgba(0,0,0,.35)] ring-1 ring-line sm:-mt-24 sm:flex sm:items-center sm:gap-6 sm:p-7 sm:text-left">
            <div className="absolute -top-12 left-1/2 size-24 -translate-x-1/2 overflow-hidden rounded-full bg-white shadow-xl ring-4 ring-card sm:static sm:size-28 sm:translate-x-0">
              {store.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={store.logo_url} alt={`Logo ${store.name}`} className="h-full w-full object-cover" />
              ) : (
                <div className="grid h-full w-full place-items-center bg-brand text-3xl font-black text-brand-fg">{store.name.slice(0, 1)}</div>
              )}
            </div>
            <button
              onClick={() => setInfoOpen(true)}
              aria-label="Informações da loja"
              className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-page text-ink-main ring-1 ring-line transition hover:bg-black/5 sm:hidden"
            >
              <Info className="size-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className={`${fontClass} text-[1.9rem] font-bold leading-tight tracking-tight sm:text-4xl`}>{store.name}</h1>
              {store.tagline && <p className="mx-auto mt-1 max-w-md text-[14px] leading-snug text-ink-soft sm:mx-0 sm:text-base">{store.tagline}</p>}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[12.5px] font-medium sm:justify-start">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold ${
                    isOpen ? "bg-emerald-500/15 text-emerald-700" : "bg-stone-500/15 text-stone-600"
                  }`}
                >
                  <span className="relative flex size-2">
                    {isOpen && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />}
                    <span className={`relative inline-flex size-2 rounded-full ${isOpen ? "bg-emerald-500" : "bg-stone-500"}`} />
                  </span>
                  {isOpen ? "Aberto agora" : "Fechado"}
                </span>
                {store.open_mode === "auto" && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-page px-3 py-1.5 text-ink-soft ring-1 ring-line">
                    <Clock className="size-3.5" /> {todayHoursLabel(store.opening_hours, store.timezone)}
                  </span>
                )}
                {store.delivery_enabled && store.delivery_time && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-page px-3 py-1.5 text-ink-soft ring-1 ring-line">
                    <Bike className="size-3.5" /> {store.delivery_time}
                  </span>
                )}
                {store.pickup_enabled && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-page px-3 py-1.5 text-ink-soft ring-1 ring-line">
                    <StoreIcon className="size-3.5" /> Retirada
                  </span>
                )}
                {minOrder && <span className="inline-flex items-center gap-1.5 rounded-full bg-page px-3 py-1.5 text-ink-soft ring-1 ring-line">{minOrder}</span>}
              </div>
              {store.address_street && (
                <button onClick={() => setInfoOpen(true)} className="mt-3 inline-flex max-w-full items-center gap-1 text-[13px] text-ink-soft underline-offset-2 hover:underline sm:hidden">
                  <MapPin className="size-3.5 shrink-0" />
                  <span className="truncate">
                    {store.address_neighborhood || store.address_street}
                    {store.address_city && `, ${store.address_city}`}
                  </span>
                  <ChevronRight className="size-3.5 shrink-0" />
                </button>
              )}
            </div>
            <button
              onClick={() => setInfoOpen(true)}
              className="hidden items-center justify-between gap-2 rounded-2xl border border-line px-4 py-3 text-left text-sm transition hover:bg-black/[.03] sm:flex sm:w-64"
            >
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Info className="size-4 text-brand" /> Informações da loja
                </span>
                {store.address_street && (
                  <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-ink-soft">
                    <MapPin className="size-3 shrink-0" /> {store.address_neighborhood || store.address_street}
                    {store.address_city && `, ${store.address_city}`}
                  </span>
                )}
              </span>
              <ChevronRight className="size-4 shrink-0 text-ink-soft" />
            </button>
          </div>

          {!isOpen && (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-stone-900 px-4 py-3 text-sm text-white">
              <Clock className="size-5 shrink-0 text-accent" />
              <span>{closedMessage} Você pode ver o cardápio normalmente.</span>
            </div>
          )}

          {promo && (
            <div className="relative mt-4 overflow-hidden rounded-3xl bg-[linear-gradient(135deg,var(--color-brand),color-mix(in_oklab,var(--color-brand),black_28%))] px-5 py-4 text-brand-fg shadow-lg shadow-black/10">
              <div className="pointer-events-none absolute -right-8 -top-10 size-36 rounded-full bg-white/10" />
              <div className="pointer-events-none absolute -bottom-12 right-14 size-24 rounded-full bg-white/10" />
              <div className="relative flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/15">
                  <Tag className="size-5" />
                </span>
                <div className="min-w-0">
                  {promo.button && <p className="text-[11px] font-extrabold uppercase tracking-[.12em] opacity-85">{promo.button}</p>}
                  <p className="text-[17px] font-extrabold leading-tight">{promo.title}</p>
                  {promo.text && <p className="mt-0.5 text-[13px] opacity-85">{promo.text}</p>}
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* ---------- navegação por categorias ---------- */}
      <nav className="sticky top-0 z-30 mt-5 border-b border-line/70 bg-page/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-2.5">
          {searching ? (
            <div className="flex flex-1 items-center gap-2 rounded-full bg-card px-4 py-2 ring-1 ring-line">
              <Search className="size-4 text-ink-soft" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar no cardápio"
                className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-soft"
              />
              <button
                onClick={() => {
                  setQuery("");
                  setSearching(false);
                }}
                aria-label="Fechar busca"
              >
                <X className="size-4 text-ink-soft" />
              </button>
            </div>
          ) : (
            <>
              <MyOrdersButton slug={store.slug} orders={myOrders.orders} activeCount={myOrders.active.length} timezone={store.timezone} />
              <button onClick={() => setSearching(true)} className="grid size-9 shrink-0 place-items-center rounded-full bg-card ring-1 ring-line" aria-label="Buscar">
                <Search className="size-4" />
              </button>
              <div ref={navRef} className="no-scrollbar flex flex-1 gap-1.5 overflow-x-auto scroll-smooth">
                {menu.map((c) => (
                  <a
                    key={c.id}
                    data-nav={c.id}
                    href={`#cat-${c.id}`}
                    className={`shrink-0 rounded-full px-4 py-2 text-[13.5px] font-semibold transition ${
                      activeCat === c.id ? "bg-brand text-brand-fg shadow-md shadow-black/10" : "bg-card text-ink-soft ring-1 ring-line hover:text-ink-main"
                    }`}
                  >
                    {c.name}
                  </a>
                ))}
              </div>
            </>
          )}
        </div>
      </nav>

      <main className="mx-auto max-w-5xl px-4">
        {/* ---------- destaques ---------- */}
        {!q && featured.length > 0 && (
          <section className="pt-6">
            <h2 className={`${fontClass} mb-3 flex items-center gap-2 text-xl font-bold`}>
              <Flame className="size-5 text-brand" /> Destaques da casa
            </h2>
            <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3">
              {featured.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelected(p)}
                  className="group relative aspect-[4/5] w-48 shrink-0 snap-start overflow-hidden rounded-3xl bg-stone-900 text-left shadow-lg shadow-black/10 transition active:scale-[.98] sm:w-56"
                >
                  {p.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image_url} alt={p.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                  {p.tag && <span className="absolute left-3 top-3 rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold text-accent-fg shadow">{p.tag}</span>}
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3.5 text-white">
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-[15px] font-bold leading-tight">{p.name}</p>
                      <p className="mt-1 text-sm font-semibold text-white/90">
                        {hasPriceVariation(p) && <span className="text-[11px] font-normal text-white/70">a partir de </span>}
                        {money(minPrice(p))}
                      </p>
                    </div>
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-brand-fg shadow-lg">
                      <Plus className="size-5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* ---------- categorias ---------- */}
        {filtered.length === 0 && <p className="py-16 text-center text-ink-soft">Nenhum produto encontrado para “{query}”.</p>}
        {filtered.map((c) => (
          <section key={c.id} id={`cat-${c.id}`} data-cat={c.id} className="scroll-mt-20 pt-8">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className={`${fontClass} text-2xl font-bold tracking-tight`}>{c.name}</h2>
              <span className="shrink-0 text-xs font-medium text-ink-soft">
                {c.products.length} {c.products.length === 1 ? "item" : "itens"}
              </span>
            </div>
            {c.description && <p className="mt-0.5 text-sm text-ink-soft">{c.description}</p>}
            <div className="mt-3 overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-line md:grid md:grid-cols-2">
              {c.products.map((p) => (
                <ProductCard key={p.id} p={p} onOpen={() => p.is_available && setSelected(p)} />
              ))}
            </div>
          </section>
        ))}

        <footer className="mt-16 border-t border-line py-8 text-center text-xs text-ink-soft">
          <p className="font-semibold text-ink-main">{store.name}</p>
          <p className="mt-1">Pedidos confirmados diretamente pelo estabelecimento.</p>
          <a href={BRAND.siteUrl} target="_blank" rel="noopener" className="mt-4 inline-flex items-center gap-1 opacity-70 transition hover:opacity-100">
            Cardápio digital por <span className="font-semibold">{BRAND.searchName}</span>
          </a>
        </footer>
      </main>

      {/* ---------- pedido em andamento ---------- */}
      {count === 0 && !cartOpen && myOrders.active[0] && (
        <div className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <ActiveOrderBanner slug={store.slug} order={myOrders.active[0]} />
        </div>
      )}

      {/* ---------- barra do carrinho ---------- */}
      {count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            onClick={() => setCartOpen(true)}
            className="mx-auto flex w-full max-w-lg animate-slide-up items-center gap-3 rounded-full bg-brand py-2 pl-2 pr-5 font-bold text-brand-fg shadow-2xl shadow-black/30 transition active:scale-[.98]"
          >
            <span className="relative grid size-11 place-items-center rounded-full bg-white/15">
              <ShoppingBag className="size-5" />
              <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-accent text-[11px] text-accent-fg ring-2 ring-brand">{count}</span>
            </span>
            <span className="flex-1 text-left">Ver carrinho</span>
            <span className="tabular-nums">{money(subtotal)}</span>
          </button>
        </div>
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-center px-4">
          <div className="animate-pop rounded-full bg-stone-900 px-4 py-2.5 text-sm font-medium text-white shadow-xl">✓ {toast}</div>
        </div>
      )}

      <ProductSheet product={selected} canOrder={isOpen} closedMessage={closedMessage} onClose={() => setSelected(null)} onAdd={addToCart} />
      <CartSheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        store={store}
        lines={lines}
        products={products}
        canOrder={isOpen}
        closedMessage={closedMessage}
        setQty={setQty}
        clear={() => setLines([])}
      />
      <StoreInfoSheet store={store} open={infoOpen} onClose={() => setInfoOpen(false)} />
    </div>
  );
}

function ProductCard({ p, onOpen }: { p: Product; onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      disabled={!p.is_available}
      className="group flex w-full gap-4 border-b border-line p-4 text-left transition last:border-0 enabled:hover:bg-black/[.02] enabled:active:bg-black/[.04] disabled:cursor-not-allowed md:odd:border-r md:[&:nth-last-child(2):nth-child(odd)]:border-b-0"
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-1.5">
          <h3 className={`text-[15px] font-bold leading-snug ${p.is_available ? "" : "text-ink-soft"}`}>{p.name}</h3>
          {p.tag && p.is_available && <span className="rounded-full bg-accent px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-accent-fg">{p.tag}</span>}
        </div>
        {p.description && <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-ink-soft">{p.description}</p>}
        <div className="mt-auto pt-2.5">
          {p.is_available ? (
            <p className="text-[15px] font-extrabold text-brand">
              {hasPriceVariation(p) && <span className="text-[11px] font-medium text-ink-soft">a partir de </span>}
              {money(minPrice(p))}
            </p>
          ) : (
            <span className="inline-block rounded-md bg-stone-200 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-stone-600">Indisponível</span>
          )}
        </div>
      </div>
      <div className="relative size-[6.5rem] shrink-0 sm:size-28">
        <div className="size-full overflow-hidden rounded-2xl bg-stone-100 shadow-sm">
          {p.image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={p.image_url}
              alt={p.name}
              loading="lazy"
              className={`h-full w-full object-cover transition duration-500 group-enabled:group-hover:scale-105 ${p.is_available ? "" : "opacity-50 grayscale"}`}
            />
          )}
        </div>
        {p.is_available && (
          <span className="absolute -bottom-1.5 -right-1.5 grid size-8 place-items-center rounded-full bg-brand text-brand-fg shadow-md ring-[3px] ring-card transition group-active:scale-90">
            <Plus className="size-4" strokeWidth={3} />
          </span>
        )}
      </div>
    </button>
  );
}
