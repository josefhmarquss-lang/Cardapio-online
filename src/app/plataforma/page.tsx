import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { getSessionUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Plataforma — ${BRAND.name}`, robots: { index: false } };
export const dynamic = "force-dynamic";

/** Login do dono da plataforma (separado do login dos donos de loja, em /admin/login). */
export default async function PlatformLoginPage() {
  const user = await getSessionUser();
  if (user?.role === "superadmin") redirect("/super");
  return (
    <div className="flex min-h-dvh items-center justify-center bg-stone-950 px-5 py-12 text-white">
      <div className="w-full max-w-sm">
        <div className="mb-10 flex items-center gap-2.5 text-lg font-extrabold">
          <span className="grid size-9 place-items-center rounded-xl bg-orange-600 text-sm">{BRAND.short}</span>
          {BRAND.name}
          <span className="rounded-md bg-violet-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide">Plataforma</span>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight">Entrar na plataforma</h1>
        <p className="mt-2 text-sm text-stone-400">Área do dono da plataforma: todas as lojas, financeiro e acessos.</p>
        {user && (
          <p className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            Este navegador está conectado como <strong>dono de uma loja</strong>. Entre com a sua conta da plataforma para abrir o painel geral.
          </p>
        )}
        <div className="mt-2 rounded-2xl bg-white p-5 text-stone-900 [&_form]:mt-0">
          <LoginForm area="super" />
        </div>
        <p className="mt-8 text-center text-xs text-stone-500">
          É dono de loja?{" "}
          <a href="/admin/login" className="font-semibold text-stone-300 underline">
            Entre no painel da sua loja
          </a>
        </p>
      </div>
    </div>
  );
}
