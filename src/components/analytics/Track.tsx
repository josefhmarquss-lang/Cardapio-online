"use client";

import { useEffect } from "react";

/** Conta a visita da página (sem cookies) e os cliques nos botões principais. */
export function Track({ page, demoSlug }: { page: string; demoSlug?: string }) {
  useEffect(() => {
    if (window.self !== window.top) return; // dentro do celular de demonstração da página inicial
    const qs = new URLSearchParams(window.location.search);
    const utm = qs.get("utm_source") || qs.get("origem") || "";
    const ad = qs.has("fbclid") || qs.has("gclid") || (qs.get("utm_medium") || "").includes("paid");
    const send = (k: "view" | "click", n: string) => {
      const body = JSON.stringify({ k, n, r: document.referrer, u: utm, a: ad });
      try {
        if (!navigator.sendBeacon?.("/api/t", new Blob([body], { type: "text/plain" })))
          fetch("/api/t", { method: "POST", body, keepalive: true, headers: { "Content-Type": "text/plain" } }).catch(() => {});
      } catch {}
    };
    send("view", page);
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest("a");
      const href = a?.getAttribute("href") || "";
      if (!href) return;
      const tag = a?.getAttribute("data-track");
      if (tag === "montagem") send("click", "montagem");
      else if (href === "#planos") send("click", "planos");
      else if (href.startsWith("/assinar")) send("click", "cta");
      else if (href.includes("wa.me/") || href.includes("api.whatsapp.com")) send("click", "whatsapp");
      else if (demoSlug && href === `/${demoSlug}`) send("click", "demo");
      else if (href.startsWith("/admin/login")) send("click", "login");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [page, demoSlug]);
  return null;
}
