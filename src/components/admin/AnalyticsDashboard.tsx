import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { formatYmd } from "@/lib/billing-state";
import type { AnalyticsOverview } from "@/lib/repo/analytics";
import { Section } from "./ui";

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 1000) / 10}%` : "—");

function Bar({ value, max, color = "bg-orange-500" }: { value: number; max: number; color?: string }) {
  return (
    <div className="h-2 w-full rounded-full bg-stone-100">
      <div className={`h-2 rounded-full ${color}`} style={{ width: `${max ? Math.max(2, (value / max) * 100) : 0}%` }} />
    </div>
  );
}

export function AnalyticsDashboard({ email, data }: { email: string; data: AnalyticsOverview }) {
  const t = data.totals;
  const maxDay = Math.max(1, ...data.daily.map((d) => d.visitors));
  const maxSource = Math.max(1, ...data.sources.map((s) => s.visitors));
  const funnel: [string, number][] = [
    ["Visitaram a página de vendas", t.landing_visitors],
    ["Abriram a página de cadastro", t.signup_page_visitors],
    ["Criaram a conta (teste grátis)", t.signups],
  ];
  const kpis: [string, string, string?][] = [
    ["Visitantes", String(t.visitors), "pessoas diferentes por dia, somadas"],
    ["Visualizações de página", String(t.views)],
    ["Cliques em “Testar grátis”", String(t.cta), `${pct(t.cta, t.landing_visitors)} de quem viu a página de vendas`],
    ["Cliques no WhatsApp", String(t.whatsapp)],
    ["Contas criadas", String(t.signups), `${pct(t.signups, t.landing_visitors)} de conversão`],
  ];
  const periods: [string, string][] = [
    ["1", "Hoje"],
    ["7", "7 dias"],
    ["30", "30 dias"],
    ["90", "90 dias"],
  ];

  return (
    <div className="min-h-dvh bg-stone-100/70">
      <header className="bg-stone-950 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5 font-extrabold">
            <span className="grid size-8 place-items-center rounded-lg bg-orange-600 text-xs">{BRAND.short}</span>
            {BRAND.name} <span className="rounded bg-white/10 px-2 py-0.5 text-xs font-semibold">Acessos</span>
          </div>
          <span className="hidden text-sm text-stone-400 sm:inline">{email}</span>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="mb-2 flex gap-4 text-sm font-semibold text-stone-500">
              <Link href="/super" className="inline-flex items-center gap-1 hover:text-stone-800">
                <ArrowLeft className="size-4" /> Estabelecimentos
              </Link>
              <Link href="/super/financeiro" className="hover:text-stone-800">
                Financeiro
              </Link>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">Acessos do site</h1>
            <p className="text-sm text-stone-500">
              Página de vendas, cadastro e cardápio de exemplo · {formatYmd(data.from)} a {formatYmd(data.to)}
            </p>
          </div>
          <div className="flex rounded-xl bg-white p-1 ring-1 ring-stone-200">
            {periods.map(([v, l]) => (
              <Link
                key={v}
                href={`/super/acessos?dias=${v}`}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${String(data.days) === v ? "bg-stone-900 text-white" : "text-stone-600 hover:bg-stone-100"}`}
              >
                {l}
              </Link>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {kpis.map(([label, value, sub]) => (
            <div key={label} className="rounded-2xl border border-stone-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">{value}</p>
              {sub && <p className="mt-0.5 text-xs text-stone-500">{sub}</p>}
            </div>
          ))}
        </div>

        {data.days > 1 && (
          <Section title="Visitantes por dia">
            <div className="flex h-44 items-end gap-1">
              {data.daily.map((d) => (
                <div key={d.day} className="group flex flex-1 flex-col items-center gap-1" title={`${formatYmd(d.day)}: ${d.visitors} visitantes, ${d.views} visualizações`}>
                  <span className="text-[10px] font-semibold tabular-nums text-stone-600">{data.days <= 31 && d.visitors ? d.visitors : ""}</span>
                  <div className="w-full rounded-t bg-orange-500" style={{ height: `${Math.max(2, (d.visitors / maxDay) * 130)}px`, opacity: d.visitors ? 1 : 0.2 }} />
                  {data.days <= 14 && <span className="text-[10px] text-stone-500">{d.day.slice(8, 10)}/{d.day.slice(5, 7)}</span>}
                </div>
              ))}
            </div>
          </Section>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Section title="Funil de vendas" description="De quem chegou até quem criou a conta.">
            <div className="space-y-4">
              {funnel.map(([label, n], i) => (
                <div key={label}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-semibold">{label}</span>
                    <span className="tabular-nums">
                      <strong>{n}</strong>
                      {i > 0 && <span className="ml-2 text-stone-500">{pct(n, funnel[i - 1][1])} da etapa anterior</span>}
                    </span>
                  </div>
                  <Bar value={n} max={funnel[0][1]} color={i === 2 ? "bg-emerald-500" : "bg-orange-500"} />
                </div>
              ))}
            </div>
          </Section>
          <Section title="De onde vieram" description="Origem dos visitantes.">
            {data.sources.length ? (
              <div className="space-y-3">
                {data.sources.map((s) => (
                  <div key={s.source}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="font-semibold">{s.source}</span>
                      <span className="tabular-nums">{s.visitors}</span>
                    </div>
                    <Bar value={s.visitors} max={maxSource} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-stone-500">Nenhuma visita ainda neste período.</p>
            )}
          </Section>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Section title="Páginas">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-stone-500">
                  <th className="py-1.5">Página</th>
                  <th className="py-1.5 pl-2 text-right">Pessoas</th>
                  <th className="py-1.5 pl-2 text-right">Vistas</th>
                </tr>
              </thead>
              <tbody>
                {data.pages.map((p) => (
                  <tr key={p.name} className="border-t border-stone-100">
                    <td className="py-2 font-semibold">{p.label}</td>
                    <td className="py-2 text-right tabular-nums">{p.visitors}</td>
                    <td className="py-2 text-right tabular-nums">{p.views}</td>
                  </tr>
                ))}
                {!data.pages.length && (
                  <tr>
                    <td colSpan={3} className="py-4 text-center text-stone-500">
                      Sem visitas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Section>
          <Section title="Cliques">
            <ul className="space-y-2 text-sm">
              {data.clicks.map((c) => (
                <li key={c.name} className="flex justify-between">
                  <span>{c.label}</span>
                  <strong className="tabular-nums">{c.count}</strong>
                </li>
              ))}
              {!data.clicks.length && <li className="text-stone-500">Nenhum clique ainda.</li>}
            </ul>
          </Section>
          <Section title="Aparelho">
            <ul className="space-y-2 text-sm">
              {data.devices.map((d) => (
                <li key={d.device} className="flex justify-between">
                  <span>{d.device}</span>
                  <strong className="tabular-nums">
                    {d.visitors} <span className="font-normal text-stone-500">({pct(d.visitors, t.visitors)})</span>
                  </strong>
                </li>
              ))}
              {!data.devices.length && <li className="text-stone-500">—</li>}
            </ul>
          </Section>
        </div>

        <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950">
          <strong>Dica para saber de onde vem cada visita:</strong> use links com a origem no final. Na bio do Instagram:{" "}
          <code className="rounded bg-white px-1">seucardapioonline.com/?origem=instagram</code> · no WhatsApp:{" "}
          <code className="rounded bg-white px-1">?origem=whatsapp</code> · no panfleto: <code className="rounded bg-white px-1">?origem=panfleto</code>. Cliques vindos
          de anúncio são reconhecidos sozinhos. As suas visitas (logado no painel) não entram na conta.
        </div>
      </main>
    </div>
  );
}
