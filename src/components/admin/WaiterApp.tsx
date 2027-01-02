"use client";

import { ArrowLeft, Check, ChefHat, Minus, Plus, Printer, Receipt, Search, Send, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatTime, money } from "@/lib/format";
import type { Order, Product } from "@/lib/types";
import { ProductSheet } from "@/components/menu/ProductSheet";
import { lineKey, optionLabels, unitPrice } from "@/components/menu/cart-utils";
import type { CartLine, MenuCategory } from "@/components/menu/types";
import { useToast } from "./ui";

type TableState = { table: string; orders: Order[]; total_cents: number; opened_at: string | null };

/** App do garçom: mesas abertas, lançar pedido na mesa e fechar a conta. */
export function WaiterApp({ storeName, enabled, menu, standalone = false }: { storeName: string; enabled: boolean; menu: MenuCategory[]; standalone?: boolean }) {
  const [tables, setTables] = useState<TableState[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const toast = useToast();
  const products = useMemo(() => new Map(menu.flatMap((c) => c.products).map((p) => [p.id, p])), [menu]);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/waiter", { cache: "no-store" });
      if (r.ok) setTables((await r.json()).tables);
    } catch {}
  }, []);
  useEffect(() => {
    void load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  const table = tables.find((t) => t.table === current) ?? null;
  const cartTotal = lines.reduce((s, l) => {
    const p = products.get(l.product_id);
    return p ? s + unitPrice(p, l.option_ids) * l.quantity : s;
  }, 0);
  const cartCount = lines.reduce((s, l) => s + l.quantity, 0);

  function add(p: Product, optionIds: string[], qty: number, notes: string) {
    const key = lineKey(p.id, optionIds, notes);
    setLines((ls) => (ls.some((l) => l.key === key) ? ls.map((l) => (l.key === key ? { ...l, quantity: l.quantity + qty } : l)) : [...ls, { key, product_id: p.id, quantity: qty, option_ids: optionIds, notes }]));
    setSelected(null);
  }
  function tap(p: Product) {
    if (!p.is_available) return;
    if (p.option_groups.length) setSelected(p);
    else add(p, [], 1, "");
  }
  const setQty = (key: string, q: number) => setLines((ls) => (q <= 0 ? ls.filter((l) => l.key !== key) : ls.map((l) => (l.key === key ? { ...l, quantity: q } : l))));

  async function post(body: unknown) {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/waiter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Não foi possível salvar.");
      await load();
      return true;
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Erro de conexão.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    if (!current || !lines.length) return;
    const ok = await post({ action: "order", table: current, items: lines.map((l) => ({ product_id: l.product_id, quantity: l.quantity, option_ids: l.option_ids, notes: l.notes })) });
    if (ok) {
      toast("ok", `Pedido enviado para a cozinha · Mesa ${current}`);
      setLines([]);
      setAdding(false);
    }
  }

  async function close() {
    if (!current) return;
    if (await post({ action: "close", table: current })) {
      toast("ok", `Conta da mesa ${current} fechada`);
      setConfirmClose(false);
      setCurrent(null);
    }
  }

  function printBill(t: TableState) {
    const w = window.open("", "_blank");
    if (!w) return;
    const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    const rows = t.orders.flatMap((o) => o.items).map((it) => `<div class="r"><span>${it.quantity}x ${esc(it.name)}</span><span>${money(it.total_cents)}</span></div>`).join("");
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Conta mesa ${t.table}</title><style>body{font:13px/1.4 monospace;width:280px;margin:0 auto;padding:8px}.r{display:flex;justify-content:space-between;gap:8px}h1{font-size:18px;margin:4px 0}hr{border:0;border-top:1px dashed #000}</style></head><body><p>${esc(storeName)}</p><h1>CONTA · MESA ${t.table}</h1><hr>${rows}<hr><div class="r"><b>TOTAL</b><b>${money(t.total_cents)}</b></div><p style="margin-top:12px;font-size:11px">Documento sem valor fiscal</p><script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  }

  if (!enabled)
    return (
      <div className="card mx-auto max-w-md p-6 text-center">
        <ChefHat className="mx-auto size-10 text-orange-500" />
        <h1 className="mt-3 text-xl font-extrabold">App do garçom</h1>
        <p className="mt-2 text-sm text-stone-600">{standalone ? "As mesas estão desativadas. Avise o responsável da loja." : "Para usar, primeiro ative as mesas e diga quantas você tem."}</p>
        {!standalone && (
          <a href="/admin/mesas" className="btn-primary mt-4">
            Ativar mesas
          </a>
        )}
      </div>
    );

  // ---------- lançar itens ----------
  if (current && adding) {
    const q = query.trim().toLowerCase();
    const cats = menu.map((c) => ({ ...c, products: c.products.filter((p) => !q || p.name.toLowerCase().includes(q)) })).filter((c) => c.products.length);
    return (
      <div className="mx-auto max-w-2xl pb-40">
        <div className="mb-4 flex items-center gap-3">
          <button type="button" onClick={() => setAdding(false)} className="grid size-10 place-items-center rounded-xl bg-white shadow-sm ring-1 ring-stone-200" aria-label="Voltar">
            <ArrowLeft className="size-5" />
          </button>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-orange-600">Novo pedido</p>
            <h1 className="text-xl font-extrabold">Mesa {current}</h1>
          </div>
        </div>
        <div className="relative mb-4">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
          <input className="field pl-10" placeholder="Buscar produto" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="space-y-5">
          {cats.map((c) => (
            <section key={c.id}>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-stone-500">{c.name}</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {c.products.map((p) => {
                  const inCart = lines.filter((l) => l.product_id === p.id).reduce((s, l) => s + l.quantity, 0);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => tap(p)}
                      disabled={!p.is_available}
                      className={`flex items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-sm ring-1 transition active:scale-[0.98] disabled:opacity-40 ${inCart ? "ring-2 ring-orange-500" : "ring-stone-200"}`}
                    >
                      {p.image_url ? (
                        <img src={p.image_url} alt="" className="size-12 shrink-0 rounded-xl object-cover" />
                      ) : (
                        <span className="size-12 shrink-0 rounded-xl bg-stone-100" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{p.name}</span>
                        <span className="text-sm text-stone-500">{p.is_available ? money(p.price_cents) : "Indisponível"}</span>
                      </span>
                      {inCart ? (
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-orange-600 text-sm font-bold text-white">{inCart}</span>
                      ) : (
                        <Plus className="size-5 shrink-0 text-orange-600" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {lines.length > 0 && (
          <div className={`fixed inset-x-0 z-30 px-4 ${standalone ? "bottom-[max(1rem,env(safe-area-inset-bottom))]" : "bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-4 lg:left-64"}`}>
            <div className="mx-auto max-w-2xl rounded-3xl bg-white p-4 shadow-2xl ring-1 ring-stone-200">
              <ul className="max-h-40 space-y-2 overflow-y-auto">
                {lines.map((l) => {
                  const p = products.get(l.product_id);
                  if (!p) return null;
                  const opts = optionLabels(p, l.option_ids);
                  return (
                    <li key={l.key} className="flex items-center gap-2 text-sm">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{p.name}</span>
                        {opts.length > 0 && <span className="block truncate text-xs text-stone-500">{opts.join(", ")}</span>}
                      </span>
                      <button type="button" onClick={() => setQty(l.key, l.quantity - 1)} className="grid size-8 place-items-center rounded-full bg-stone-100" aria-label="Menos">
                        {l.quantity === 1 ? <Trash2 className="size-4" /> : <Minus className="size-4" />}
                      </button>
                      <span className="w-5 text-center font-bold tabular-nums">{l.quantity}</span>
                      <button type="button" onClick={() => setQty(l.key, l.quantity + 1)} className="grid size-8 place-items-center rounded-full bg-stone-100" aria-label="Mais">
                        <Plus className="size-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button type="button" onClick={send} disabled={busy} className="btn-primary mt-3 w-full justify-between py-3.5 text-[15px]">
                <span className="flex items-center gap-2">
                  <Send className="size-4" /> Enviar para a cozinha ({cartCount})
                </span>
                <span className="tabular-nums">{money(cartTotal)}</span>
              </button>
            </div>
          </div>
        )}
        <ProductSheet product={selected} canOrder closedMessage="" onClose={() => setSelected(null)} onAdd={add} />
      </div>
    );
  }

  // ---------- mesa aberta ----------
  if (current) {
    const t = table ?? { table: current, orders: [], total_cents: 0, opened_at: null };
    return (
      <div className="mx-auto max-w-2xl">
        <div className="mb-5 flex items-center gap-3">
          <button type="button" onClick={() => setCurrent(null)} className="grid size-10 place-items-center rounded-xl bg-white shadow-sm ring-1 ring-stone-200" aria-label="Voltar">
            <ArrowLeft className="size-5" />
          </button>
          <div className="flex-1">
            <h1 className="text-2xl font-extrabold">Mesa {t.table}</h1>
            <p className="text-sm text-stone-500">{t.opened_at ? `Aberta às ${formatTime(t.opened_at, "America/Sao_Paulo")}` : "Mesa livre"}</p>
          </div>
        </div>

        <button type="button" onClick={() => setAdding(true)} className="btn-primary mb-5 w-full py-4 text-base">
          <Plus className="size-5" /> Lançar pedido
        </button>

        {t.orders.length === 0 ? (
          <p className="card p-6 text-center text-sm text-stone-500">Nenhum pedido nesta mesa ainda.</p>
        ) : (
          <div className="card divide-y divide-stone-100">
            {t.orders.map((o) => (
              <div key={o.id} className="p-4">
                <div className="mb-2 flex items-center justify-between text-xs text-stone-500">
                  <span className="font-bold text-stone-700">Pedido #{o.number}</span>
                  <span>{formatTime(o.created_at, "America/Sao_Paulo")}</span>
                </div>
                {o.items.map((it) => (
                  <div key={it.id} className="flex justify-between gap-2 py-0.5 text-sm">
                    <span>
                      {it.quantity}x {it.name}
                      {it.options.length > 0 && <span className="text-stone-500"> · {it.options.map((x) => x.name).join(", ")}</span>}
                    </span>
                    <span className="tabular-nums">{money(it.total_cents)}</span>
                  </div>
                ))}
              </div>
            ))}
            <div className="flex items-center justify-between p-4 text-lg font-extrabold">
              <span>Total da mesa</span>
              <span className="tabular-nums">{money(t.total_cents)}</span>
            </div>
          </div>
        )}

        {t.orders.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => printBill(t)} className="btn-outline py-3">
              <Printer className="size-4" /> Imprimir conta
            </button>
            <button type="button" onClick={() => setConfirmClose(true)} className="btn-dark py-3">
              <Receipt className="size-4" /> Fechar conta
            </button>
          </div>
        )}

        {confirmClose && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-5" onClick={() => setConfirmClose(false)}>
            <div className="w-full max-w-sm animate-pop rounded-3xl bg-white p-6 text-center" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-xl font-extrabold">Fechar a conta da mesa {t.table}?</h2>
              <p className="mt-2 text-stone-600">Total a receber</p>
              <p className="text-3xl font-extrabold tabular-nums">{money(t.total_cents)}</p>
              <p className="mt-2 text-xs text-stone-500">Os pedidos da mesa vão para Finalizados e ela fica livre.</p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <button type="button" onClick={() => setConfirmClose(false)} className="btn-outline">
                  Voltar
                </button>
                <button type="button" onClick={close} disabled={busy} className="btn-primary">
                  <Check className="size-4" /> Fechar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------- mapa de mesas ----------
  const busyCount = tables.filter((t) => t.orders.length).length;
  return (
    <div>
      <div className="mb-5">
        <h1 className="text-2xl font-extrabold tracking-tight">Garçom</h1>
        <p className="text-sm text-stone-500">
          {busyCount} de {tables.length} mesas ocupadas. Toque numa mesa para lançar pedido ou fechar a conta.
        </p>
      </div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {tables.map((t) => {
          const open = t.orders.length > 0;
          return (
            <button
              key={t.table}
              type="button"
              onClick={() => setCurrent(t.table)}
              className={`aspect-square rounded-3xl p-3 text-left shadow-sm transition active:scale-95 ${open ? "bg-orange-600 text-white shadow-orange-600/30" : "bg-white ring-1 ring-stone-200"}`}
            >
              <span className={`block text-xs font-semibold ${open ? "text-orange-100" : "text-stone-400"}`}>Mesa</span>
              <span className="block text-3xl font-extrabold leading-tight">{t.table}</span>
              <span className={`mt-1 block text-xs font-bold ${open ? "" : "text-emerald-600"}`}>{open ? money(t.total_cents) : "Livre"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
