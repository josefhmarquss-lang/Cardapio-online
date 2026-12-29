"use client";

import { BarChart3, Eye, LogOut, Store } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BRAND } from "@/lib/brand";
import { SuperPushButton } from "./PushToggle";

const TABS = [
  { href: "/super", label: "Lojas", icon: Store },
  { href: "/super/financeiro", label: "Financeiro", icon: BarChart3 },
  { href: "/super/acessos", label: "Acessos", icon: Eye },
];

async function logout() {
  await fetch("/api/auth/logout", { method: "POST" });
  window.location.href = "/plataforma";
}

/** Moldura do painel do dono da plataforma: topo com abas no computador e barra de abas embaixo no celular. */
export function SuperShell({ email, storesOnly = false, children }: { email: string; storesOnly?: boolean; children: React.ReactNode }) {
  const path = usePathname();
  const tabs = storesOnly ? TABS.slice(0, 1) : TABS;
  const isActive = (href: string) => (href === "/super" ? path === "/super" : path.startsWith(href));
  return (
    <div className="min-h-dvh bg-stone-100/70">
      <header className="sticky top-0 z-30 bg-stone-950 pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 font-extrabold">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-orange-600 text-xs">{BRAND.short}</span>
            <span className="truncate">{BRAND.name}</span>
            {!storesOnly && <span className="hidden rounded bg-white/10 px-2 py-0.5 text-xs font-semibold sm:inline">Dono</span>}
          </div>
          {tabs.length > 1 && <nav className="hidden items-center gap-1 md:flex" aria-label="Seções">
            {tabs.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${isActive(href) ? "bg-orange-600 text-white" : "text-stone-300 hover:bg-white/10"}`}
              >
                <Icon className="size-4" /> {label}
              </Link>
            ))}
          </nav>}
          <div className="flex items-center gap-2 text-sm">
            <span className="hidden max-w-48 truncate text-stone-400 lg:inline">{email}</span>
            {!storesOnly && <SuperPushButton />}
            <button className="btn px-2.5 text-stone-300 hover:bg-white/10" onClick={logout} aria-label="Sair">
              <LogOut className="size-4" /> <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className={`mx-auto max-w-6xl space-y-6 px-4 ${tabs.length > 1 ? "pb-[calc(6rem+env(safe-area-inset-bottom))]" : "pb-10"} pt-6 sm:px-6 md:pb-10 md:pt-8`}>{children}</main>

      {tabs.length > 1 && <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {TABS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${isActive(href) ? "text-orange-600" : "text-stone-500"}`}>
            <Icon className={`size-6 ${isActive(href) ? "stroke-[2.4]" : ""}`} />
            {label}
          </Link>
        ))}
      </nav>}
    </div>
  );
}
