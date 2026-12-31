"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { CycleToggle } from "@/components/SignupForm";
import type { BRAND } from "@/lib/brand";
import { money } from "@/lib/format";
import { PROMO, type Cycle } from "@/lib/plans";

type Plan = (typeof BRAND.plans)[number];

/** Cards de planos da página de vendas, com a escolha entre mensal e anual. */
export function PricingPlans({ plans, signup, sales, promo = false }: { plans: readonly Plan[]; signup: boolean; sales: string; promo?: boolean }) {
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const yearly = cycle === "yearly";
  return (
    <>
      <div className="mt-8 flex flex-col items-center gap-2">
        <CycleToggle cycle={cycle} onChange={setCycle} />
        <p className="text-sm text-stone-500">{yearly ? "Pague uma vez por ano e economize quase 2 meses." : "No anual você economiza quase 2 meses."}</p>
      </div>
      <div className="mx-auto mt-10 grid max-w-5xl gap-5 md:grid-cols-3">
        {plans.map((p) => {
          const a = yearly ? p.annual : null;
          const pr = promo && !yearly && p.id === PROMO.plan;
          return (
            <div key={p.name} className={`relative flex flex-col rounded-3xl p-7 ${p.highlight ? "bg-stone-950 text-white shadow-2xl" : "bg-white ring-1 ring-stone-200"}`}>
              {p.badge && <span className="absolute -top-3 left-7 rounded-full bg-orange-600 px-3 py-1 text-xs font-bold text-white">{p.badge}</span>}
              <h3 className="text-lg font-bold">{p.name}</h3>
              <p className={`mt-1 text-sm ${p.highlight ? "text-stone-400" : "text-stone-500"}`}>{p.description}</p>
              {pr && (
                <p className={`mt-5 text-sm font-bold ${p.highlight ? "text-orange-400" : "text-orange-700"}`}>
                  🎁 Promoção de lançamento · <s className="font-medium opacity-70">{p.price}</s>
                </p>
              )}
              <p className={`${pr ? "mt-1" : "mt-5"} text-4xl font-extrabold tracking-tight`}>
                {pr ? money(PROMO.price_cents) : a ? a.price : p.price}
                <span className={`text-base font-medium ${p.highlight ? "text-stone-400" : "text-stone-500"}`}>{a ? "/ano" : p.period}</span>
              </p>
              {pr && (
                <p className={`mt-1 text-sm font-semibold ${p.highlight ? "text-stone-300" : "text-stone-600"}`}>
                  nos {PROMO.months} primeiros meses, depois {p.price}/mês
                  <span className="block font-medium opacity-80">para as primeiras {PROMO.slots} lojas</span>
                </p>
              )}
              {a && (
                <p className={`mt-1 text-sm font-semibold ${p.highlight ? "text-emerald-400" : "text-emerald-700"}`}>
                  Sai a {a.perMonth}/mês
                  <span className="block font-medium opacity-90">Economize {a.savings} no ano</span>
                </p>
              )}
              <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className={`size-4 shrink-0 ${p.highlight ? "text-orange-400" : "text-emerald-600"}`} /> {f}
                  </li>
                ))}
              </ul>
              <a
                href={signup && p.id ? `/assinar?plano=${p.id}${yearly ? "&ciclo=anual" : ""}` : sales}
                className={`mt-7 rounded-2xl py-3 text-center font-bold transition ${p.highlight ? "bg-orange-600 text-white hover:bg-orange-500" : "bg-stone-900 text-white hover:bg-stone-800"}`}
              >
                {signup && p.id ? "Começar meu teste grátis" : "Falar com a gente"}
              </a>
              {signup && p.id && sales !== "#planos" && (
                <a href={sales} className={`mt-2 text-center text-sm underline underline-offset-2 ${p.highlight ? "text-stone-400" : "text-stone-500"}`}>
                  ou fale com a gente
                </a>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
