"use client";

import { AlertTriangle, Check, ExternalLink, MessageCircle, KeyRound, LayoutDashboard, Loader2, Plus, Power, Store, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import { billingState, formatYmd } from "@/lib/billing-state";
import { PLANS, type PlanId } from "@/lib/plans";
import { slugifyClient } from "./slug";
import { api } from "./api";
import { SuperAdmins, MyPassword } from "./SuperAdmins";
import { PageHeader, Section, ToastProvider, useToast } from "./ui";
import { publicOrigin } from "@/lib/public-url";

type Row = {
  id: number;
  slug: string;
  name: string;
  is_active: number;
  created_at: string;
  logo_url: string | null;
  primary_color: string;
  owner_email: string | null;
  owner_name: string | null;
  /** Criada sem o acesso do dono: falta preencher nome, e-mail e senha. */
  owner_pending: boolean;
  products: number;
  orders: number;
  billing_mode: "manual" | "asaas";
  plan: string;
  trial_ends_at: string | null;
  paid_until: string | null;
  canceled_at: string | null;
};

function BillingBadge({ r }: { r: Row }) {
  const st = billingState({ mode: r.billing_mode, plan: r.plan, trial_ends_at: r.trial_ends_at, paid_until: r.paid_until, canceled_at: r.canceled_at });
  const map: Record<string, [string, string]> = {
    manual: ["Cobrança manual", "bg-stone-100 text-stone-600"],
    trial: [`Teste até ${"until" in st && st.until ? formatYmd(st.until) : ""}`, "bg-sky-100 text-sky-800"],
    active: [`Em dia até ${"until" in st && st.until ? formatYmd(st.until) : ""}`, "bg-emerald-100 text-emerald-800"],
    grace: ["Em atraso", "bg-amber-100 text-amber-800"],
    locked: ["Pausada (sem pagamento)", "bg-red-100 text-red-800"],
  };
  const [label, cls] = map[st.kind];
  return (
    <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${cls}`}>
      {label}
      {r.billing_mode === "asaas" && r.canceled_at ? " · cancelada" : ""}
    </span>
  );
}

type ResetRow = { id: number; created_at: string; store_id: number; store_name: string; store_slug: string; whatsapp: string; email: string; owner_name: string };

/** Senha fácil de ditar e digitar (sem letras parecidas como l/1, O/0). */
function newPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const r = crypto.getRandomValues(new Uint32Array(8));
  return "cp" + Array.from(r, (n) => chars[n % chars.length]).join("");
}

function waNumber(v: string) {
  const d = v.replace(/\D/g, "");
  return d.length >= 10 && d.length <= 11 ? `55${d}` : d;
}

function ResetRequests({ initial, onDone }: { initial: ResetRow[]; onDone: () => void }) {
  const [rows, setRows] = useState(initial);
  const [done, setDone] = useState<Record<number, { password: string; link: string }>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const toast = useToast();
  if (!rows.length) return null;

  async function reset(r: ResetRow) {
    if (!window.confirm(`Criar uma senha nova para ${r.store_name} (${r.email})? A senha antiga deixa de funcionar.`)) return;
    setBusy(r.id);
    try {
      const password = newPassword();
      await api(`/api/super/stores/${r.store_id}`, "PATCH", { new_password: password });
      const msg = `Olá${r.owner_name ? `, ${r.owner_name.split(" ")[0]}` : ""}! Aqui é do suporte do Cardápio Pronto.\nSua senha do painel foi redefinida.\n\nPainel: ${publicOrigin()}/admin/login\nE-mail: ${r.email}\nNova senha: ${password}\n\nDepois de entrar, você pode trocar a senha em "Minha conta".`;
      setDone((d) => ({ ...d, [r.id]: { password, link: r.whatsapp ? `https://wa.me/${waNumber(r.whatsapp)}?text=${encodeURIComponent(msg)}` : "" } }));
      toast("ok", "Senha nova criada. Agora envie para o cliente.");
      onDone();
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Erro.");
    } finally {
      setBusy(null);
    }
  }

  async function dismiss(r: ResetRow) {
    try {
      await api(`/api/super/stores/${r.store_id}`, "PATCH", { resolve_reset: true });
      setRows((l) => l.filter((x) => x.id !== r.id));
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Erro.");
    }
  }

  return (
    <div className="mb-6 rounded-2xl border border-orange-300 bg-orange-50 p-4 text-sm text-orange-950">
      <p className="mb-3 flex items-center gap-2 font-bold">
        <KeyRound className="size-4" /> {rows.length === 1 ? "1 pedido de nova senha" : `${rows.length} pedidos de nova senha`}
      </p>
      <ul className="space-y-2">
        {rows.map((r) => {
          const ok = done[r.id];
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3">
              <div className="min-w-0 flex-1">
                <p className="font-bold">{r.store_name}</p>
                <p className="truncate text-xs text-stone-500">
                  {r.email} · pedido em {new Date(r.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                </p>
                {ok && (
                  <p className="mt-1 text-xs">
                    Nova senha: <strong className="font-mono">{ok.password}</strong>
                  </p>
                )}
              </div>
              {ok ? (
                <>
                  {ok.link ? (
                    <a href={ok.link} target="_blank" rel="noopener noreferrer" className="btn-primary bg-emerald-600 hover:bg-emerald-700" onClick={() => setRows((l) => l.filter((x) => x.id !== r.id))}>
                      <MessageCircle className="size-4" /> Enviar no WhatsApp
                    </a>
                  ) : (
                    <span className="text-xs text-stone-500">Loja sem WhatsApp: envie a senha por outro meio.</span>
                  )}
                </>
              ) : (
                <>
                  <button className="btn-primary" disabled={busy === r.id} onClick={() => reset(r)}>
                    {busy === r.id ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />} Criar nova senha
                  </button>
                  <button className="btn-ghost px-2.5" title="Já resolvi" onClick={() => dismiss(r)}>
                    <Check className="size-4" />
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

type AdminRow = { id: number; email: string; name: string; created_at: string };

type Payments = { status: "production" | "sandbox" | "off"; homeButtons: boolean };

type Summary = { paying: number; trial: number; late: number; mrr_cents: number; month_cents: number; visitors7: number; signups7: number };

function SummaryTiles({ s }: { s: Summary }) {
  const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const tiles: { label: string; value: string; sub: string; href: string; tone?: string }[] = [
    { label: "Pagando", value: String(s.paying), sub: `${s.trial} em teste grátis`, href: "/super/financeiro" },
    { label: "Receita mensal", value: brl(s.mrr_cents), sub: `${brl(s.month_cents)} recebido este mês`, href: "/super/financeiro" },
    { label: "Atrasados", value: String(s.late), sub: s.late ? "cobrar hoje" : "tudo em dia", href: "/super/financeiro", tone: s.late ? "text-red-700" : "" },
    { label: "Visitas (7 dias)", value: String(s.visitors7), sub: `${s.signups7} conta(s) criada(s)`, href: "/super/acessos" },
  ];
  return (
    <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => (
        <a key={t.label} href={t.href} className="rounded-2xl border border-stone-200 bg-white p-4 transition hover:border-orange-300 hover:shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{t.label}</p>
          <p className={`mt-1 text-xl font-extrabold tabular-nums sm:text-2xl ${t.tone ?? ""}`}>{t.value}</p>
          <p className="mt-0.5 text-xs text-stone-500">{t.sub}</p>
        </a>
      ))}
    </div>
  );
}

export function SuperDashboard(props: { summary: Summary | null; email: string; myId: number; initial: Row[]; admins: AdminRow[]; payments: Payments | null; resets: ResetRow[]; storesOnly?: boolean }) {
  return (
    <ToastProvider>
      <Inner {...props} />
    </ToastProvider>
  );
}

function Inner({ summary, myId, initial, admins, payments, resets, storesOnly = false }: { summary: Summary | null; email: string; myId: number; initial: Row[]; admins: AdminRow[]; payments: Payments | null; resets: ResetRow[]; storesOnly?: boolean }) {
  const [rows, setRows] = useState(initial);
  const [form, setForm] = useState({ name: "", slug: "", owner_name: "", owner_email: "", owner_password: "", whatsapp: "", template: "blank" as "blank" | "pizzaria", plan: "profissional" as PlanId });
  const [slugTouched, setSlugTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ownerFor, setOwnerFor] = useState<number | null>(null);
  const [owner, setOwner] = useState({ name: "", email: "", password: "" });
  const toast = useToast();
  const pending = rows.filter((r) => r.owner_pending && r.is_active);

  async function saveOwner(e: React.FormEvent, r: Row) {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/api/super/stores/${r.id}`, "PATCH", { owner });
      toast("ok", "Acesso definido. Envie o link do painel, o e-mail e a senha ao cliente.");
      setOwnerFor(null);
      setOwner({ name: "", email: "", password: "" });
      await reload();
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Erro.");
    } finally {
      setBusy(false);
    }
  }

  async function enter(r: Row) {
    try {
      const res = await api<{ redirect: string }>(`/api/super/stores/${r.id}/enter`, "POST");
      window.location.href = res.redirect;
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Erro.");
    }
  }

  async function reload() {
    const { stores } = await api<{ stores: Row[] }>("/api/super/stores");
    setRows(stores);
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api<{ slug: string }>("/api/super/stores", "POST", form);
      toast("ok", form.owner_email ? `Loja criada: /${r.slug}` : `Loja criada: /${r.slug}. Falta definir o acesso do dono.`);
      setForm({ name: "", slug: "", owner_name: "", owner_email: "", owner_password: "", whatsapp: "", template: "blank", plan: "profissional" });
      setSlugTouched(false);
      await reload();
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Erro.");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(r: Row) {
    if (!window.confirm(r.is_active ? `Desativar "${r.name}"? O cardápio sai do ar e o dono perde o acesso.` : `Reativar "${r.name}"?`)) return;
    try {
      await api(`/api/super/stores/${r.id}`, "PATCH", { is_active: !r.is_active });
      await reload();
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Erro.");
    }
  }

  async function changePlan(r: Row, plan: PlanId) {
    if (!window.confirm(`Mudar "${r.name}" para o plano ${PLANS[plan].name}?${r.billing_mode === "asaas" ? " A mensalidade no Asaas também será ajustada." : ""}`)) return;
    try {
      await api(`/api/super/stores/${r.id}`, "PATCH", { plan });
      toast("ok", "Plano alterado.");
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Erro.");
    }
    await reload();
  }

  async function makeManual(r: Row) {
    if (!window.confirm(`Passar "${r.name}" para cobrança manual? A assinatura no Asaas será cancelada e a loja não será mais pausada automaticamente.`)) return;
    try {
      await api(`/api/super/stores/${r.id}`, "PATCH", { billing_mode: "manual" });
      toast("ok", "Loja em cobrança manual.");
      await reload();
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Erro.");
    }
  }

  async function makeAutomatic(r: Row) {
    const paid = window.confirm(
      `Passar "${r.name}" para cobrança automática.\n\nO dono JÁ FEZ o primeiro pagamento?\n\nOK = já pagou (você informa a data do pagamento)\nCancelar = ainda não pagou (você informa a data da primeira cobrança)`,
    );
    const typed = window.prompt(
      paid
        ? "Data em que o dono fez o primeiro pagamento (DD/MM/AAAA). A mensalidade vence todo mês nesse mesmo dia."
        : "Data da primeira cobrança (DD/MM/AAAA). Até lá a loja fica em teste grátis; nesse dia vence a primeira mensalidade.",
    );
    if (typed === null) return;
    const m = typed.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return toast("error", "Data inválida. Use DD/MM/AAAA.");
    const ymd = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    try {
      const r2 = (await api(`/api/super/stores/${r.id}`, "PATCH", paid ? { billing_mode: "automatic", first_payment_date: ymd } : { billing_mode: "automatic", first_due_date: ymd })) as {
        billing?: { paid_until?: string | null; trial_ends_at?: string | null };
      };
      const due = (r2.billing?.paid_until || r2.billing?.trial_ends_at || "").split("-").reverse().join("/");
      toast("ok", paid ? `Cobrança automática ligada. Próximo vencimento: ${due}.` : `Teste grátis até ${due}. Nesse dia vence a primeira mensalidade.`);
      await reload();
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Erro.");
    }
  }

  async function removeStore(r: Row) {
    const typed = window.prompt(
      `Excluir DEFINITIVAMENTE "${r.name}"?\n\nApaga a conta do dono, produtos, fotos, pedidos e a assinatura. Não dá para desfazer.\n\nPara confirmar, digite o endereço da loja: ${r.slug}`,
    );
    if (typed === null) return;
    if (typed.trim() !== r.slug) return toast("error", "O endereço digitado não confere. Nada foi excluído.");
    try {
      await api(`/api/super/stores/${r.id}`, "DELETE");
      toast("ok", "Loja excluída.");
      await reload();
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Erro.");
    }
  }

  async function resetPassword(r: Row) {
    const pwd = window.prompt(`Nova senha para ${r.owner_email} (mín. 8 caracteres):`);
    if (!pwd) return;
    try {
      await api(`/api/super/stores/${r.id}`, "PATCH", { new_password: pwd });
      toast("ok", "Senha redefinida. Envie a nova senha ao cliente.");
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Erro.");
    }
  }

  const input = (k: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label">{label}</label>
      <input
        {...props}
        className="field"
        value={form[k]}
        onChange={(e) => {
          const val = e.target.value;
          if (k === "slug") setSlugTouched(true);
          setForm((f) => ({ ...f, [k]: val, ...(k === "name" && !slugTouched ? { slug: slugifyClient(val) } : {}) }));
        }}
      />
    </div>
  );

  return (
    <>
        <PageHeader title="Estabelecimentos" description="Cadastre clientes e entregue o acesso ao painel de cada loja." />
        {summary && <SummaryTiles s={summary} />}
        <ResetRequests initial={resets} onDone={() => {}} />
        {payments && <div
          className={`mb-6 rounded-2xl border px-4 py-3 text-sm ${
            payments.status === "production" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : payments.status === "sandbox" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-stone-200 bg-white text-stone-700"
          }`}
        >
          <strong>Cobrança automática (Asaas): </strong>
          {payments.status === "production" && "ativa — pagamentos reais."}
          {payments.status === "sandbox" && "modo teste (sandbox) — pagamentos de mentira."}
          {payments.status === "off" && "desligada — só cadastro manual."}{" "}
          {payments.status !== "off" &&
            (payments.homeButtons
              ? "Os botões dos planos na página inicial levam para /assinar."
              : "Os botões dos planos na página inicial continuam em “Falar com a gente”.")}
        </div>}
        {pending.length > 0 && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">
                {pending.length === 1 ? "1 loja ainda sem o acesso do dono" : `${pending.length} lojas ainda sem o acesso do dono`}
              </p>
              <p className="mt-0.5">
                {pending.map((r) => r.name).join(", ")}. Quando o cliente mandar os dados, toque em <strong>Definir acesso</strong> na loja.
              </p>
            </div>
          </div>
        )}
        <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
          <div className="card overflow-hidden">
            {rows.length === 0 ? (
              <p className="p-8 text-center text-sm text-stone-500">Nenhuma loja cadastrada.</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {rows.map((r) => (
                  <li key={r.id} className={`flex flex-wrap items-center gap-3 px-5 py-4 ${r.is_active ? "" : "bg-stone-50 opacity-70"}`}>
                    {r.logo_url ? (
                       
                      <img src={r.logo_url} alt="" className="size-11 rounded-full object-cover" />
                    ) : (
                      <span className="grid size-11 place-items-center rounded-full font-bold text-white" style={{ background: r.primary_color }}>
                        {r.name[0]}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">
                        {r.name} {!r.is_active && <span className="ml-1 rounded bg-stone-300 px-1.5 py-0.5 text-[11px]">desativada</span>}
                      </p>
                      <p className="truncate text-xs text-stone-500">
                        /{r.slug} · {r.owner_pending ? "sem acesso do dono" : r.owner_email} · {r.products} produtos · {r.orders} pedidos
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {r.owner_pending && (
                          <button
                            className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-900 ring-1 ring-amber-300 hover:bg-amber-200"
                            onClick={() => {
                              setOwnerFor(ownerFor === r.id ? null : r.id);
                              setOwner({ name: "", email: "", password: "" });
                            }}
                          >
                            <UserPlus className="size-3" /> Definir acesso do dono
                          </button>
                        )}
                        {!storesOnly && <BillingBadge r={r} />}
                        {!storesOnly && <select
                          className="rounded border border-stone-200 bg-white px-1 py-0.5 text-[11px] font-semibold"
                          value={r.plan}
                          onChange={(e) => changePlan(r, e.target.value as PlanId)}
                          aria-label="Plano"
                        >
                          {(Object.keys(PLANS) as PlanId[]).map((id) => (
                            <option key={id} value={id}>
                              {PLANS[id].name}
                            </option>
                          ))}
                        </select>}
                        {!storesOnly && r.billing_mode === "asaas" && (
                          <button className="text-[11px] font-semibold text-stone-500 underline" onClick={() => makeManual(r)}>
                            passar para cobrança manual
                          </button>
                        )}
                        {!storesOnly && r.billing_mode === "manual" && (
                          <button className="text-[11px] font-semibold text-orange-700 underline" onClick={() => makeAutomatic(r)}>
                            passar para cobrança automática
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      {r.is_active === 1 && (
                        <button className="btn-ghost px-2.5 text-orange-700" onClick={() => enter(r)} title="Abrir o painel da loja (montar o cardápio)">
                          <LayoutDashboard className="size-4" />
                        </button>
                      )}
                      <a href={`/${r.slug}`} target="_blank" className="btn-ghost px-2.5" title="Abrir cardápio">
                        <ExternalLink className="size-4" />
                      </a>
                      {!r.owner_pending && (
                        <button className="btn-ghost px-2.5" onClick={() => resetPassword(r)} title="Redefinir senha do dono">
                          <KeyRound className="size-4" />
                        </button>
                      )}
                      {!storesOnly && <button className={`btn-ghost px-2.5 ${r.is_active ? "text-red-600" : "text-emerald-600"}`} onClick={() => toggle(r)} title={r.is_active ? "Desativar" : "Reativar"}>
                        <Power className="size-4" />
                      </button>}
                      {!storesOnly && !r.is_active && (
                        <button className="btn-ghost px-2.5 text-red-700 hover:bg-red-50" onClick={() => removeStore(r)} title="Excluir definitivamente">
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </div>
                    {ownerFor === r.id && (
                      <form onSubmit={(e) => saveOwner(e, r)} className="w-full space-y-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                        <p className="text-xs font-semibold text-amber-900">Acesso do dono de {r.name}</p>
                        <input className="field" placeholder="Nome do responsável" maxLength={80} value={owner.name} onChange={(e) => setOwner({ ...owner, name: e.target.value })} />
                        <input className="field" type="email" required placeholder="E-mail de acesso" maxLength={160} value={owner.email} onChange={(e) => setOwner({ ...owner, email: e.target.value })} />
                        <input className="field" type="text" required minLength={8} maxLength={128} placeholder="Senha inicial (mín. 8 caracteres)" value={owner.password} onChange={(e) => setOwner({ ...owner, password: e.target.value })} />
                        <div className="flex gap-2">
                          <button className="btn-primary flex-1" disabled={busy}>
                            {busy ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />} Salvar acesso
                          </button>
                          <button type="button" className="btn-ghost" onClick={() => setOwnerFor(null)}>
                            Cancelar
                          </button>
                        </div>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-6">
          <Section title="Nova loja" description="Cria o cardápio e o login do dono.">
            <form onSubmit={create} className="space-y-3">
              {input("name", "Nome do estabelecimento", { required: true, maxLength: 80, placeholder: "Ex.: Lanchonete do Zé" })}
              <div>
                <label className="label">Endereço do cardápio</label>
                <div className="flex items-center rounded-xl border border-stone-300 bg-white pl-3 text-sm text-stone-400 shadow-sm focus-within:border-orange-500">
                  /
                  <input
                    className="w-full bg-transparent px-1 py-2.5 text-[15px] text-stone-900 outline-none"
                    value={form.slug}
                    maxLength={48}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setForm((f) => ({ ...f, slug: slugifyClient(e.target.value, true) }));
                    }}
                  />
                </div>
              </div>
              {input("whatsapp", "WhatsApp da loja", { maxLength: 20, placeholder: "(11) 99999-9999" })}
              <hr className="border-stone-100" />
              <p className="text-xs text-stone-500">
                <strong>Acesso do dono (opcional agora).</strong> Se o cliente ainda não mandou, deixe em branco: a loja fica com um lembrete e você
                preenche depois em “Definir acesso do dono”.
              </p>
              {input("owner_name", "Nome do responsável", { maxLength: 80 })}
              {input("owner_email", "E-mail de acesso", { type: "email", maxLength: 160 })}
              {input("owner_password", "Senha inicial", { type: "text", required: !!form.owner_email, minLength: 8, maxLength: 128, placeholder: "mín. 8 caracteres" })}
              <div>
                <label className="label">Começar com</label>
                <select className="field" value={form.template} onChange={(e) => setForm({ ...form, template: e.target.value as "blank" | "pizzaria" })}>
                  <option value="blank">Cardápio em branco</option>
                  <option value="pizzaria">Modelo de pizzaria (produtos de exemplo)</option>
                </select>
              </div>
              {!storesOnly && <div>
                <label className="label">Plano</label>
                <select className="field" value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value as PlanId })}>
                  {(Object.keys(PLANS) as PlanId[]).map((id) => (
                    <option key={id} value={id}>
                      {PLANS[id].name}
                    </option>
                  ))}
                </select>
                <p className="hint">Lojas cadastradas aqui ficam em cobrança manual: você recebe do cliente por fora.</p>
              </div>}
              <button className="btn-primary w-full" disabled={busy}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Cadastrar loja
              </button>
              <p className="flex items-start gap-1.5 text-xs text-stone-500">
                <Store className="mt-0.5 size-3.5 shrink-0" /> Para montar o cardápio, toque no ícone do painel na loja. Depois envie ao cliente o link do painel (/admin/login), o e-mail e a senha.
              </p>
            </form>
          </Section>
          {!storesOnly && <SuperAdmins initial={admins} myId={myId} />}
          <MyPassword simple={storesOnly} />
          </div>
        </div>
    </>
  );
}
