import { BRAND } from "@/lib/brand";
import { COMPANY, LEGAL_UPDATED } from "@/lib/legal";
import { SiteFooter } from "./SiteFooter";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-stone-50">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <a href="/" className="flex items-center gap-2.5 text-lg font-extrabold">
            <span className="grid size-9 place-items-center rounded-xl bg-orange-600 text-sm text-white" aria-hidden="true">
              {BRAND.short}
            </span>
            {BRAND.name}
          </a>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-stone-500">
          Última atualização: {LEGAL_UPDATED}. Responsável: {COMPANY.legalName}
          {COMPANY.document ? ` (CNPJ ${COMPANY.document})` : ""}.
        </p>
        <article className="legal mt-8 space-y-4 text-[15px] leading-relaxed text-stone-700">{children}</article>
      </main>
      <SiteFooter />
    </div>
  );
}
