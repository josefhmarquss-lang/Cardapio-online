import { ShieldCheck } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { COMPANY } from "@/lib/legal";
import { CookieNotice } from "./CookieNotice";

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 bg-white py-8 text-center text-sm text-stone-600">
      <nav aria-label="Documentos legais" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-semibold">
        <a href="/termos" className="hover:text-stone-900 hover:underline">Termos de Uso</a>
        <a href="/privacidade" className="hover:text-stone-900 hover:underline">Política de Privacidade</a>
        <a href="/reembolso" className="hover:text-stone-900 hover:underline">Cancelamento e Reembolso</a>
      </nav>
      <p className="mt-4 flex items-center justify-center gap-1.5">
        <ShieldCheck className="size-4" aria-hidden="true" /> {COMPANY.legalName}
        {COMPANY.document ? ` · CNPJ ${COMPANY.document}` : ""}
        {COMPANY.email ? ` · ${COMPANY.email}` : ""}
      </p>
      <p className="mt-1 text-xs text-stone-500">{BRAND.searchName} ({BRAND.siteUrl.replace(/^https?:\/\//, "")}) · {BRAND.name} · Cardápio digital para restaurantes</p>
      <CookieNotice />
    </footer>
  );
}
