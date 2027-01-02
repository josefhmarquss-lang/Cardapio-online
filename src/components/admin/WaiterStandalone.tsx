"use client";

import { LogOut } from "lucide-react";
import type { MenuCategory } from "@/components/menu/types";
import { ToastProvider } from "./ui";
import { WaiterApp } from "./WaiterApp";

/** App do garçom instalado à parte: só mesas, sem o resto do painel da loja. */
export function WaiterStandalone(props: { storeName: string; slug: string; waiterName: string; enabled: boolean; menu: MenuCategory[] }) {
  async function logout() {
    await fetch("/api/garcom/logout", { method: "POST" }).catch(() => {});
    window.location.href = `/garcom/${props.slug}`;
  }
  return (
    <ToastProvider>
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold">{props.storeName}</p>
          <p className="truncate text-xs text-stone-500">Garçom: {props.waiterName}</p>
        </div>
        <button type="button" onClick={logout} className="btn-ghost px-3 py-2 text-sm">
          <LogOut className="size-4" /> Sair
        </button>
      </header>
      <main className="px-4 py-5">
        <WaiterApp storeName={props.storeName} enabled={props.enabled} menu={props.menu} standalone />
      </main>
    </ToastProvider>
  );
}
