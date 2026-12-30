"use client";

import { Download, ExternalLink, Loader2, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { formatYmd, todayYmd } from "@/lib/billing-state";
import { money } from "@/lib/format";
import type { ClientStatus, FinanceOverview, PaymentStatus } from "@/lib/repo/finance";
import { api } from "./api";
import { MoneyInput, Section, ToastProvider, useToast } from "./ui";

const STATUS: Record<ClientStatus, [string, string]> = {
  pagando: ["Pagando", "bg-emerald-100 text-emerald-800"],
  teste: ["Em teste", "bg-sky-100 text-sky-800"],
  atrasado: ["Atrasado", "bg-amber-100 text-amber-800"],
  pausado: ["Não pagou", "bg-red-100 text-red-800"],
  cancelado: ["Cancelou", "bg-stone-200 text-stone-700"],
  manual: ["Manual", "bg-violet-100 text-violet-800"],
  desativado: ["Desativado", "bg-stone-100 text-stone-500"],
};

const PAY: Record<PaymentStatus, [string, string]> = {
  pago: ["Pago", "bg-emerald-100 text-emerald-800"],
  aguardando: ["Aguardando", "bg-sky-100 text-sky-800"],
  vencido: ["Vencido", "bg-red-100 text-red-800"],
  estornado: ["Estornado", "bg-stone-200 text-stone-700"],
  outro: ["Outro", "bg-stone-100 text-stone-600"],
};

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]}/${ym.slice(2, 4)}`;

function Badge({ cls, children }: { cls: string; children: React.ReactNode }) {
  return <span className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold ${cls}`}>{children}</span>;
}

export function FinanceDashboard(props: { email: string; initial: FinanceOverview }) {
  return (
    <ToastProvider>
      <Inner {...props} />
    </ToastProvider>
  );
}

type SortKey = "name" | "status" | "total" | "created" | "due";

function Inner({ email, initial }: { email: string; initial: FinanceOverview }) {
  const [data, setData] = useState(initial);
  const [syncing, setSyncing] = useState(false);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<ClientStatus | "todos">("todos");
  const [sort, setSort] = useState<SortKey>("created");
  const [payFilter, setPayFilter] = useState<PaymentStatus | "todos">("todos");
  const [payMonth, setPayMonth] = useState("todos");
  const toast = useToast();
  const t = data.totals;

  async function sync() {
    setSyncing(true);
    try {
      const r = await api<FinanceOverview & { synced: number; failed: number }>("/api/super/finance", "POST");
      setData(r);
      toast(r.failed ? "error" : "ok", r.failed ? `${r.synced} atualizadas, ${r.failed} com erro (veja os logs).` : `Atualizado com o Asaas (${r.synced} assinaturas).`);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Erro.");
    } finally {
      setSyncing(false);
    }
  }

  const clients = useMemo(() => {
    const term = q.trim().toLowerCase();
    const order: ClientStatus[] = ["atrasado", "pausado", "teste", "pagando", "manual", "cancelado", "desativado"];
    return data.clients
      .filter((c) => !c.is_demo)
      .filter((c) => filter === "todos" || c.status === filter)
      .filter((c) => !term || `${c.name} ${c.slug} ${c.owner_email ?? ""} ${c.whatsapp}`.toLowerCase().includes(term))
      .sort((a, b) => {
        if (sort === "name") return a.name.localeCompare(b.name, "pt-BR");
        if (sort === "status") return order.indexOf(a.status) - order.indexOf(b.status);
        if (sort === "total") return b.total_paid_cents - a.total_paid_cents;
        if (sort === "due") return (a.next_due ?? "9999") < (b.next_due ?? "9999") ? -1 : 1;
        return a.created_at < b.created_at ? 1 : -1;
      });
  }, [data, q, filter, sort]);

  const payMonths = useMemo(() => [...new Set(data.payments.map((p) => (p.paid_date || p.due_date).slice(0, 7)))].sort().reverse(), [data]);
  const payments = data.payments.filter((p) => (payFilter === "todos" || p.status === payFilter) && (payMonth === "todos" || (p.paid_date || p.due_date).startsWith(payMonth)));
  const paymentsSum = payments.reduce((a, p) => a + p.value_cents, 0);
  const maxMonth = Math.max(1, ...data.months.map((m) => m.cents));

  const kpis: [string, string, string?][] = [
    ["Clientes cadastrados", String(t.clients), `${t.by_status.pagando} pagando · ${t.by_status.teste} em teste`],
    ["Receita mensal (recorrente)", money(t.mrr_cents), "quem está pagando hoje"],
    ["Recebido este mês", money(t.received_month_cents)],
    ["Recebido no total", money(t.received_total_cents)],
    ["A receber", money(t.open_cents), "cobranças ainda no prazo"],
    ["Vencido (não pago)", money(t.overdue_cents), `${t.by_status.atrasado + t.by_status.pausado} clientes sem pagar`],
  ];

  return (
    <>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Financeiro</h1>
            <p className="text-sm text-stone-500">Clientes, pagamentos e quanto entrou. Atualizado em {new Date(data.generated_at).toLocaleString("pt-BR")}.</p>
          </div>
          <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto sm:flex-wrap">
            <button className="btn btn-outline max-sm:flex-col max-sm:gap-1 max-sm:px-1 max-sm:text-xs" onClick={sync} disabled={syncing}>
              {syncing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              <span className="sm:hidden">Atualizar</span>
              <span className="hidden sm:inline">Atualizar com o Asaas</span>
            </button>
            <a className="btn btn-outline max-sm:flex-col max-sm:gap-1 max-sm:px-1 max-sm:text-xs" href="/api/super/finance/export?tipo=clientes">
              <Download className="size-4" />
              <span className="sm:hidden">Clientes</span>
              <span className="hidden sm:inline">Planilha de clientes</span>
            </a>
            <a className="btn btn-outline max-sm:flex-col max-sm:gap-1 max-sm:px-1 max-sm:text-xs" href="/api/super/finance/export?tipo=pagamentos">
              <Download className="size-4" />
              <span className="sm:hidden">Pagamentos</span>
              <span className="hidden sm:inline">Planilha de pagamentos</span>
            </a>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {kpis.map(([label, value, sub]) => (
            <div key={label} className="rounded-2xl border border-stone-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</p>
              <p className="mt-1 text-xl font-extrabold tabular-nums sm:text-2xl">{value}</p>
              {sub && <p className="mt-0.5 text-xs text-stone-500">{sub}</p>}
            </div>
          ))}
        </div>
        {t.trials_ending_soon > 0 && (
          <p className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
            <strong>{t.trials_ending_soon}</strong> {t.trials_ending_soon === 1 ? "cliente termina" : "clientes terminam"} o teste grátis até amanhã. Bom momento para mandar mensagem.
          </p>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <Section title="Clientes por situação" description="Toque para filtrar a tabela abaixo.">
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(STATUS) as ClientStatus[]).map((k) => (
                <button
                  key={k}
                  onClick={() => setFilter(filter === k ? "todos" : k)}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition ${filter === k ? "border-orange-500 ring-2 ring-orange-200" : "border-stone-200 hover:bg-stone-50"}`}
                >
                  <Badge cls={STATUS[k][1]}>{STATUS[k][0]}</Badge>
                  <span className="text-lg font-extrabold tabular-nums">{t.by_status[k]}</span>
                </button>
              ))}
            </div>
          </Section>
          <Section title="Recebido por mês" description="Últimos 6 meses (pagamentos confirmados).">
            <div className="flex h-44 items-end gap-2">
              {data.months.map((m) => (
                <div key={m.month} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[11px] font-semibold tabular-nums text-stone-600">{m.cents ? money(m.cents).replace(",00", "") : ""}</span>
                  <div className="w-full rounded-t-lg bg-orange-500" style={{ height: `${Math.max(2, (m.cents / maxMonth) * 120)}px`, opacity: m.cents ? 1 : 0.25 }} title={`${m.count} pagamentos`} />
                  <span className="text-xs text-stone-500">{monthLabel(m.month)}</span>
                </div>
              ))}
            </div>
          </Section>
        </div>

        <Section title={`Clientes (${clients.length})`}>
          <div className="mb-3 flex flex-wrap gap-2">
            <div className="relative min-w-52 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
              <input className="field pl-9" placeholder="Buscar loja, e-mail ou WhatsApp" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <select className="field w-auto" value={filter} onChange={(e) => setFilter(e.target.value as ClientStatus | "todos")}>
              <option value="todos">Todas as situações</option>
              {(Object.keys(STATUS) as ClientStatus[]).map((k) => (
                <option key={k} value={k}>
                  {STATUS[k][0]}
                </option>
              ))}
            </select>
            <select className="field w-auto" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="created">Mais recentes</option>
              <option value="status">Situação (atrasados primeiro)</option>
              <option value="due">Próximo vencimento</option>
              <option value="total">Quem mais pagou</option>
              <option value="name">Nome (A–Z)</option>
            </select>
          </div>
          {/* celular: cartões */}
          <ul className="space-y-2 md:hidden">
            {clients.map((c) => (
              <li key={c.id} className="rounded-xl border border-stone-200 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <a href={`/${c.slug}`} target="_blank" className="font-bold hover:underline">
                      {c.name}
                    </a>
                    <p className="truncate text-xs text-stone-500">{c.owner_email}</p>
                  </div>
                  <Badge cls={STATUS[c.status][1]}>{STATUS[c.status][0]}</Badge>
                </div>
                <p className="mt-1 text-xs text-stone-500">{c.status_detail}</p>
                <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <dt className="text-stone-500">Plano</dt>
                    <dd className="font-semibold">
                      {c.plan_name}{c.cycle === "yearly" ? " anual" : ""} · {money(c.monthly_cents)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-stone-500">Total pago</dt>
                    <dd className="font-semibold tabular-nums">{money(c.total_paid_cents)}</dd>
                  </div>
                  <div>
                    <dt className="text-stone-500">{c.open_cents ? "Em aberto" : "Vence em"}</dt>
                    <dd className={`font-semibold tabular-nums ${c.open_cents ? "text-red-700" : ""}`}>
                      {c.open_cents ? money(c.open_cents) : formatYmd(c.next_due)}
                      {c.open_url && (
                        <a href={c.open_url} target="_blank" rel="noreferrer" className="ml-1 inline-flex text-orange-700" aria-label="Abrir cobrança">
                          <ExternalLink className="size-3" />
                        </a>
                      )}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
            {!clients.length && <li className="py-8 text-center text-sm text-stone-500">Nenhum cliente encontrado.</li>}
          </ul>
          <div className="-mx-5 hidden overflow-x-auto sm:mx-0 md:block">
            <table className="w-full min-w-[860px] text-sm" id="tabela-clientes">
              <thead>
                <tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
                  <th className="px-2 py-2">Loja</th>
                  <th className="px-2 py-2">Plano</th>
                  <th className="px-2 py-2">Situação</th>
                  <th className="px-2 py-2">Vence em</th>
                  <th className="px-2 py-2 text-right">Último pagamento</th>
                  <th className="px-2 py-2 text-right">Total pago</th>
                  <th className="px-2 py-2 text-right">Em aberto</th>
                  <th className="px-2 py-2 text-right">Pedidos</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c.id} className="border-b border-stone-100 align-top last:border-0">
                    <td className="px-2 py-2.5">
                      <a href={`/${c.slug}`} target="_blank" className="font-semibold hover:underline">
                        {c.name}
                      </a>
                      <div className="text-xs text-stone-500">{c.owner_email}</div>
                      <div className="text-xs text-stone-400">desde {formatYmd(c.created_at.slice(0, 10))}</div>
                    </td>
                    <td className="px-2 py-2.5">
                      {c.plan_name}
                      {c.cycle === "yearly" && <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">ANUAL</span>}
                      <div className="text-xs text-stone-500">{money(c.monthly_cents)}/mês{c.cycle === "yearly" ? " (equiv.)" : ""}</div>
                    </td>
                    <td className="px-2 py-2.5">
                      <Badge cls={STATUS[c.status][1]}>{STATUS[c.status][0]}</Badge>
                      <div className="mt-1 text-xs text-stone-500">{c.status_detail}</div>
                    </td>
                    <td className="px-2 py-2.5 tabular-nums">{formatYmd(c.next_due)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">
                      {c.last_paid_date ? (
                        <>
                          {money(c.last_paid_cents)}
                          <div className="text-xs text-stone-500">{formatYmd(c.last_paid_date.slice(0, 10))}</div>
                        </>
                      ) : (
                        <span className="text-stone-400">—</span>
                      )}
                    </td>
                    <td className="px-2 py-2.5 text-right font-semibold tabular-nums">
                      {money(c.total_paid_cents)}
                      <div className="text-xs font-normal text-stone-500">{c.payments_count} pagto(s)</div>
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums">
                      {c.open_cents ? (
                        <>
                          <span className="font-semibold text-red-700">{money(c.open_cents)}</span>
                          <div className="text-xs text-stone-500">
                            vence {formatYmd(c.open_due)}
                            {c.open_url && (
                              <a href={c.open_url} target="_blank" rel="noreferrer" className="ml-1 inline-flex text-orange-700" title="Abrir cobrança">
                                <ExternalLink className="size-3" />
                              </a>
                            )}
                          </div>
                        </>
                      ) : (
                        <span className="text-stone-400">—</span>
                      )}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{c.orders}</td>
                  </tr>
                ))}
                {!clients.length && (
                  <tr>
                    <td colSpan={8} className="px-2 py-8 text-center text-stone-500">
                      Nenhum cliente encontrado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Pagamentos" description="Cobranças do Asaas e pagamentos que você lançou à mão (Pix direto, dinheiro).">
          <ManualForm clients={data.clients.filter((c) => !c.is_demo)} onSaved={setData} />
          <div className="my-3 flex flex-wrap items-center gap-2">
            <select className="field w-auto" value={payFilter} onChange={(e) => setPayFilter(e.target.value as PaymentStatus | "todos")}>
              <option value="todos">Todas as situações</option>
              {(Object.keys(PAY) as PaymentStatus[]).map((k) => (
                <option key={k} value={k}>
                  {PAY[k][0]}
                </option>
              ))}
            </select>
            <select className="field w-auto" value={payMonth} onChange={(e) => setPayMonth(e.target.value)}>
              <option value="todos">Todos os meses</option>
              {payMonths.map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m)}
                </option>
              ))}
            </select>
            <span className="ml-auto text-sm text-stone-600">
              {payments.length} lançamento(s) · <strong className="tabular-nums">{money(paymentsSum)}</strong>
            </span>
          </div>
          <ul className="space-y-2 md:hidden">
            {payments.map((p) => (
              <li key={p.key} className="flex items-center gap-3 rounded-xl border border-stone-200 p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{p.store_name}</p>
                  <p className="text-xs text-stone-500">
                    {p.paid_date ? `pago em ${formatYmd(p.paid_date.slice(0, 10))}` : `vence ${formatYmd(p.due_date)}`} · {p.source === "asaas" ? "Asaas" : "à mão"}
                    {p.note ? ` · ${p.note}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold tabular-nums">{money(p.value_cents)}</p>
                  <Badge cls={PAY[p.status][1]}>{PAY[p.status][0]}</Badge>
                </div>
                {p.invoice_url && (
                  <a href={p.invoice_url} target="_blank" rel="noreferrer" className="btn btn-ghost !px-2" aria-label="Abrir cobrança">
                    <ExternalLink className="size-4" />
                  </a>
                )}
                {p.manual_id && <DeleteManual id={p.manual_id} onDone={setData} />}
              </li>
            ))}
            {!payments.length && <li className="py-8 text-center text-sm text-stone-500">Nenhum pagamento por aqui ainda.</li>}
          </ul>
          <div className="-mx-5 hidden overflow-x-auto sm:mx-0 md:block">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
                  <th className="px-2 py-2">Loja</th>
                  <th className="px-2 py-2 text-right">Valor</th>
                  <th className="px-2 py-2">Situação</th>
                  <th className="px-2 py-2">Vencimento</th>
                  <th className="px-2 py-2">Pago em</th>
                  <th className="px-2 py-2">Origem</th>
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.key} className="border-b border-stone-100 last:border-0">
                    <td className="px-2 py-2">
                      {p.store_name}
                      {p.note && <div className="text-xs text-stone-500">{p.note}</div>}
                    </td>
                    <td className="px-2 py-2 text-right font-semibold tabular-nums">{money(p.value_cents)}</td>
                    <td className="px-2 py-2">
                      <Badge cls={PAY[p.status][1]}>{PAY[p.status][0]}</Badge>
                    </td>
                    <td className="px-2 py-2 tabular-nums">{formatYmd(p.due_date)}</td>
                    <td className="px-2 py-2 tabular-nums">{p.paid_date ? formatYmd(p.paid_date.slice(0, 10)) : "—"}</td>
                    <td className="px-2 py-2 text-stone-600">{p.source === "asaas" ? "Asaas" : "Lançado à mão"}</td>
                    <td className="px-2 py-2 text-right">
                      {p.invoice_url && (
                        <a href={p.invoice_url} target="_blank" rel="noreferrer" className="btn btn-ghost !px-2" title="Abrir cobrança">
                          <ExternalLink className="size-4" />
                        </a>
                      )}
                      {p.manual_id && <DeleteManual id={p.manual_id} onDone={setData} />}
                    </td>
                  </tr>
                ))}
                {!payments.length && (
                  <tr>
                    <td colSpan={7} className="px-2 py-8 text-center text-stone-500">
                      Nenhum pagamento por aqui ainda.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Section>
        <p className="text-xs text-stone-500">
          As planilhas baixam em formato CSV e abrem direto no Excel ou no Google Planilhas (Arquivo → Importar). A loja de demonstração não entra nas contas.
        </p>
    </>
  );
}

function ManualForm({ clients, onSaved }: { clients: FinanceOverview["clients"]; onSaved: (d: FinanceOverview) => void }) {
  const [today] = useState(() => todayYmd());
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ store_id: 0, value_cents: 0, paid_date: today, note: "" });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  if (!open)
    return (
      <button className="btn btn-outline" onClick={() => setOpen(true)}>
        <Plus className="size-4" /> Lançar pagamento recebido por fora
      </button>
    );
  return (
    <form
      className="grid gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-4 sm:grid-cols-[2fr_1fr_1fr]"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!f.store_id) return toast("error", "Escolha a loja.");
        setBusy(true);
        try {
          onSaved(await api<FinanceOverview>("/api/super/finance/manual", "POST", f));
          toast("ok", "Pagamento lançado.");
          setF({ store_id: 0, value_cents: 0, paid_date: today, note: "" });
          setOpen(false);
        } catch (err) {
          toast("error", err instanceof Error ? err.message : "Erro.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div>
        <label className="label">Loja</label>
        <select
          className="field"
          value={f.store_id}
          onChange={(e) => {
            const id = Number(e.target.value);
            const c = clients.find((x) => x.id === id);
            setF((v) => ({ ...v, store_id: id, value_cents: v.value_cents || c?.monthly_cents || 0 }));
          }}
        >
          <option value={0}>Escolha…</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Valor</label>
        <MoneyInput value={f.value_cents} onChange={(v) => setF((x) => ({ ...x, value_cents: v }))} />
      </div>
      <div>
        <label className="label">Pago em</label>
        <input type="date" className="field" value={f.paid_date} max={today} onChange={(e) => setF((x) => ({ ...x, paid_date: e.target.value }))} />
      </div>
      <div className="sm:col-span-3">
        <label className="label">Observação (opcional)</label>
        <input className="field" maxLength={200} placeholder="Ex.: Pix direto, mensalidade de janeiro" value={f.note} onChange={(e) => setF((x) => ({ ...x, note: e.target.value }))} />
      </div>
      <div className="flex gap-2 sm:col-span-3">
        <button className="btn btn-primary" disabled={busy}>
          {busy && <Loader2 className="size-4 animate-spin" />} Salvar
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function DeleteManual({ id, onDone }: { id: number; onDone: (d: FinanceOverview) => void }) {
  const toast = useToast();
  return (
    <button
      className="btn btn-ghost !px-2 text-red-700"
      title="Apagar lançamento"
      onClick={async () => {
        if (!window.confirm("Apagar este lançamento?")) return;
        try {
          onDone(await api<FinanceOverview>("/api/super/finance/manual", "DELETE", { id }));
        } catch (e) {
          toast("error", e instanceof Error ? e.message : "Erro.");
        }
      }}
    >
      <Trash2 className="size-4" />
    </button>
  );
}
