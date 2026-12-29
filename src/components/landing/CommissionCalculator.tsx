"use client";

import { useState } from "react";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

function Slider({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-sm font-semibold text-stone-700">
        {label}
        <span className="text-lg font-extrabold tabular-nums text-stone-900">{format(value)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 w-full accent-orange-600" />
    </label>
  );
}

/** Simulador: quanto a loja deixa no aplicativo de delivery por mês, comparado à mensalidade. */
export function CommissionCalculator({ monthlyCents, ctaHref, ctaLabel }: { monthlyCents: number; ctaHref: string; ctaLabel: string }) {
  const [orders, setOrders] = useState(300);
  const [ticket, setTicket] = useState(50);
  const [rate, setRate] = useState(20);
  const app = (orders * ticket * rate) / 100;
  const ours = monthlyCents / 100;
  const gross = orders * ticket;
  const saved = Math.max(0, app - ours);

  return (
    <div className="grid gap-6 rounded-[2rem] bg-white p-6 shadow-xl shadow-stone-200/70 ring-1 ring-stone-200 sm:p-8 lg:grid-cols-2 lg:gap-10">
      <div className="space-y-6">
        <Slider label="Pedidos por mês" value={orders} min={30} max={2000} step={10} onChange={setOrders} format={(v) => String(v)} />
        <Slider label="Valor médio do pedido" value={ticket} min={15} max={200} step={1} onChange={setTicket} format={(v) => brl(v)} />
        <Slider label="Comissão + taxas do app que você usa" value={rate} min={5} max={35} step={1} onChange={setRate} format={(v) => `${v}%`} />
        <p className="text-xs text-stone-500">
          Simulação ilustrativa. Os resultados variam conforme seu contrato, volume de pedidos e demais custos (ingredientes, entrega, embalagem). A conta vale para os
          pedidos que vierem pelo seu link.
        </p>
      </div>
      <div className="flex flex-col justify-between gap-5 rounded-3xl bg-stone-950 p-6 text-white">
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-stone-400">Vendas no mês (simulação)</span>
            <span className="text-lg font-bold tabular-nums">{brl(gross)}</span>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-stone-400">Comissão estimada no app</span>
            <span className="text-2xl font-extrabold tabular-nums text-red-400">{brl(app)}/mês</span>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-stone-400">Mensalidade do cardápio próprio</span>
            <span className="text-2xl font-extrabold tabular-nums text-emerald-400">{ours.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}/mês</span>
          </div>
          <div className="border-t border-white/10 pt-4">
            <p className="text-sm text-stone-400">Diferença estimada, antes dos outros custos</p>
            <p className="mt-1 text-4xl font-extrabold tabular-nums">{brl(saved)}<span className="text-base font-semibold text-stone-400">/mês</span></p>
            <p className="mt-1 text-sm font-semibold text-orange-300">{brl(saved * 12)} por ano</p>
          </div>
        </div>
        <a href={ctaHref} className="rounded-2xl bg-orange-600 py-3.5 text-center font-bold transition hover:bg-orange-500">
          {ctaLabel}
        </a>
      </div>
    </div>
  );
}
