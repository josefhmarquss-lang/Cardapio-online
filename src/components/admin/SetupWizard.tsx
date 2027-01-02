"use client";

import { Bike, Check, ChevronLeft, ChevronRight, Clock, CreditCard, ExternalLink, Loader2, MapPin, ShoppingBag, Store as StoreIcon, UtensilsCrossed, Wallet } from "lucide-react";
import { useState } from "react";
import { centsToInput, money, onlyDigits, parseMoney } from "@/lib/format";
import { PIX_KEY_TYPES } from "@/lib/pix";
import { publicHost, publicOrigin } from "@/lib/public-url";
import type { Store } from "@/lib/types";
import { MenuImporter } from "./MenuImporter";
import { Toggle } from "./ui";

const STEPS = [
  { title: "Sua loja", icon: StoreIcon },
  { title: "Horário", icon: Clock },
  { title: "Cardápio", icon: UtensilsCrossed },
  { title: "Entrega", icon: Bike },
  { title: "Pagamento", icon: Wallet },
] as const;
const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DAY_FULL = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

function hoursSummary(hours: { open: string; close: string; closed: boolean }[]) {
  const open = hours.filter((h) => !h.closed);
  const closedDays = hours.map((h, d) => (h.closed ? DAYS[d] : null)).filter(Boolean);
  const same = open.every((h) => h.open === open[0].open && h.close === open[0].close);
  const base = same && open[0] ? `Abre ${open[0].open} às ${open[0].close}` : "Horário diferente por dia";
  return closedDays.length ? `${base} · fecha ${closedDays.join(", ")}` : base;
}

/** Passo a passo depois do cadastro: deixa a loja pronta para receber pedidos. */
export function SetupWizard({ store, productCount, importEnabled, initialStep, imported, importFailed }: { store: Store; productCount: number; importEnabled: boolean; initialStep: number; imported: number; importFailed: boolean }) {
  const [step, setStep] = useState(Math.min(Math.max(initialStep, 0), STEPS.length));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cepBusy, setCepBusy] = useState(false);

  const firstOpen = store.opening_hours.find((h) => !h.closed) ?? { open: "18:00", close: "23:00" };
  const [v, setV] = useState({
    delivery_enabled: store.delivery_enabled,
    pickup_enabled: store.pickup_enabled,
    address_zip: store.address_zip,
    address_street: store.address_street,
    address_number: store.address_number,
    address_complement: store.address_complement,
    address_neighborhood: store.address_neighborhood,
    address_city: store.address_city,
    address_state: store.address_state,
    hours: DAYS.map((_, d) => {
      const h = store.opening_hours.find((x) => x.day === d);
      return { open: h?.open ?? firstOpen.open, close: h?.close ?? firstOpen.close, closed: h?.closed ?? false };
    }),
    open: firstOpen.open,
    close: firstOpen.close,
    fee: centsToInput(store.delivery_fee_cents),
    min: centsToInput(store.min_order_cents),
    delivery_time: store.delivery_time || "40 a 60 min",
    pickup_time: store.pickup_time || "20 a 30 min",
    pay_pix: store.pay_pix,
    pay_cash: store.pay_cash,
    pay_card: store.pay_card,
    pix_key_type: store.pix_key_type,
    pix_key: store.pix_key,
    pix_receiver_name: store.pix_receiver_name,
  });
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));

  function goTo(n: number) {
    setError("");
    setStep(n);
    const url = new URL(window.location.href);
    url.search = n > 0 && n < STEPS.length ? `?passo=${n + 1}` : "";
    window.history.replaceState(null, "", url.pathname + url.search);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function lookupCep(raw: string) {
    const cep = onlyDigits(raw);
    if (cep.length !== 8) return;
    setCepBusy(true);
    try {
      const r = await fetch(`/api/admin/cep?cep=${cep}`);
      const d = await r.json();
      if (d?.found)
        setV((s) => ({
          ...s,
          address_street: d.street || s.address_street,
          address_neighborhood: d.neighborhood || s.address_neighborhood,
          address_city: d.city || s.address_city,
          address_state: d.state || s.address_state,
        }));
    } catch {
      // sem internet ou CEP fora do ar: a pessoa digita o endereço
    } finally {
      setCepBusy(false);
    }
  }

  /** Confere o passo atual e devolve o que salvar (ou uma mensagem de erro). */
  function patchFor(s: number): Record<string, unknown> | string {
    if (s === 0) {
      if (!v.delivery_enabled && !v.pickup_enabled) return "Escolha pelo menos uma forma de venda.";
      if (v.pickup_enabled && (!v.address_street.trim() || !v.address_number.trim() || !v.address_city.trim()))
        return "Para retirada no local, informe rua, número e cidade.";
      const rest = v;
      return {
        delivery_enabled: rest.delivery_enabled,
        pickup_enabled: rest.pickup_enabled,
        address_zip: rest.address_zip.trim(),
        address_street: rest.address_street.trim(),
        address_number: rest.address_number.trim(),
        address_complement: rest.address_complement.trim(),
        address_neighborhood: rest.address_neighborhood.trim(),
        address_city: rest.address_city.trim(),
        address_state: rest.address_state.trim(),
      };
    }
    if (s === 1) {
      if (v.hours.every((h) => h.closed)) return "Deixe pelo menos um dia aberto.";
      const bad = v.hours.findIndex((h) => !h.closed && (!/^\d{2}:\d{2}$/.test(h.open) || !/^\d{2}:\d{2}$/.test(h.close)));
      if (bad >= 0) return `Informe o horário de abrir e de fechar de ${DAY_FULL[bad]}.`;
      return { opening_hours: v.hours.map((h, day) => ({ day, ...h })), open_mode: "auto" };
    }
    if (s === 3) {
      return {
        delivery_fee_cents: parseMoney(v.fee),
        min_order_cents: parseMoney(v.min),
        delivery_time: v.delivery_time.trim().slice(0, 40),
        pickup_time: v.pickup_time.trim().slice(0, 40),
      };
    }
    if (s === 4) {
      if (!v.pay_pix && !v.pay_cash && !v.pay_card) return "Ative pelo menos uma forma de pagamento.";
      if (v.pay_pix && (!v.pix_key_type || !v.pix_key.trim() || !v.pix_receiver_name.trim())) return "Preencha o tipo, a chave e o nome do recebedor do Pix.";
      return {
        pay_pix: v.pay_pix,
        pay_cash: v.pay_cash,
        pay_card: v.pay_card,
        pix_key_type: v.pix_key_type,
        pix_key: v.pix_key.trim(),
        pix_receiver_name: v.pix_receiver_name.trim(),
      };
    }
    return {};
  }

  async function next() {
    const patch = patchFor(step);
    if (typeof patch === "string") return setError(patch);
    if (Object.keys(patch).length) {
      setBusy(true);
      try {
        const res = await fetch("/api/admin/store", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Não foi possível salvar.");
      } catch (e) {
        setBusy(false);
        return setError(e instanceof Error ? e.message : "Erro de conexão.");
      }
      setBusy(false);
    }
    goTo(step + 1);
  }

  const pct = Math.round((step / STEPS.length) * 100);
  const done = step >= STEPS.length;
  const link = `${publicHost()}/${store.slug}`;

  return (
    <div className="mx-auto max-w-xl">
      {/* cabeçalho com progresso */}
      <div className="mb-6 flex items-center gap-4">
        <div className="relative grid size-16 shrink-0 place-items-center">
          <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="#e7e5e4" strokeWidth="3" />
            <circle cx="18" cy="18" r="15.5" fill="none" stroke={done ? "#10b981" : "#ea580c"} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 97.4} 97.4`} className="transition-all duration-500" />
          </svg>
          <span className="text-sm font-extrabold">{pct}%</span>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-orange-600">Configuração inicial</p>
          <h1 className="text-xl font-extrabold tracking-tight">{done ? "Loja pronta" : STEPS[step].title}</h1>
          <p className="text-sm text-stone-500">{done ? `${STEPS.length} de ${STEPS.length} etapas` : `${step + 1} de ${STEPS.length} etapas`}</p>
        </div>
      </div>

      {!done && (
        <ol className="mb-6 grid grid-cols-5 gap-1.5" aria-label="Etapas">
          {STEPS.map((s, i) => (
            <li key={s.title} className="text-center">
              <span className={`block h-1.5 rounded-full transition-colors ${i < step ? "bg-emerald-500" : i === step ? "bg-orange-500" : "bg-stone-200"}`} />
              <span className={`mt-1.5 hidden text-[11px] font-semibold sm:block ${i === step ? "text-stone-900" : "text-stone-400"}`}>{s.title}</span>
            </li>
          ))}
        </ol>
      )}

      <div key={step} className="animate-slide-up">
        {step === 0 && (
          <div className="space-y-5">
            <Card title="Como você vende?" hint="Escolha uma ou as duas.">
              <div className="grid gap-3 sm:grid-cols-2">
                <Choice on={v.delivery_enabled} onClick={() => set("delivery_enabled", !v.delivery_enabled)} icon={Bike} title="Delivery" text="O cliente recebe o pedido em casa." />
                <Choice on={v.pickup_enabled} onClick={() => set("pickup_enabled", !v.pickup_enabled)} icon={ShoppingBag} title="Retirada no local" text="O cliente pede e busca na loja." />
              </div>
            </Card>
            <Card title="Onde fica sua loja?" hint="Digite o CEP e a gente preenche o endereço para você.">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-3 sm:col-span-1">
                  <label className="label">CEP</label>
                  <div className="relative">
                    <input
                      className="field"
                      inputMode="numeric"
                      maxLength={9}
                      placeholder="00000-000"
                      value={v.address_zip}
                      onChange={(e) => {
                        const d = onlyDigits(e.target.value).slice(0, 8);
                        set("address_zip", d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d);
                        if (d.length === 8) void lookupCep(d);
                      }}
                    />
                    {cepBusy && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-stone-400" />}
                  </div>
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <label className="label">Rua</label>
                  <input className="field" maxLength={120} value={v.address_street} onChange={(e) => set("address_street", e.target.value)} />
                </div>
                <div>
                  <label className="label">Número</label>
                  <input className="field" maxLength={20} value={v.address_number} onChange={(e) => set("address_number", e.target.value)} />
                </div>
                <div className="col-span-2">
                  <label className="label">Complemento <span className="font-normal text-stone-400">(opcional)</span></label>
                  <input className="field" maxLength={80} value={v.address_complement} onChange={(e) => set("address_complement", e.target.value)} />
                </div>
                <div className="col-span-3 sm:col-span-1">
                  <label className="label">Bairro</label>
                  <input className="field" maxLength={80} value={v.address_neighborhood} onChange={(e) => set("address_neighborhood", e.target.value)} />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="label">Cidade</label>
                  <input className="field" maxLength={80} value={v.address_city} onChange={(e) => set("address_city", e.target.value)} />
                </div>
                <div>
                  <label className="label">UF</label>
                  <input className="field" maxLength={2} value={v.address_state} onChange={(e) => set("address_state", e.target.value.toUpperCase())} />
                </div>
              </div>
            </Card>
          </div>
        )}

        {step === 1 && (
          <Card title="Quando sua loja abre?" hint="Fora desse horário o cardápio mostra que a loja está fechada.">
            <div className="rounded-2xl bg-stone-50 p-4">
              <span className="label">Mesmo horário para todos os dias</span>
              <div className="flex items-end gap-2">
                <TimeSelect label="Abre às" value={v.open} onChange={(x) => set("open", x)} />
                <span className="pb-3 text-sm text-stone-500">às</span>
                <TimeSelect label="Fecha às" value={v.close} onChange={(x) => set("close", x)} />
              </div>
              <button type="button" onClick={() => set("hours", v.hours.map((h) => ({ ...h, open: v.open, close: v.close })))} className="btn-outline mt-3 w-full py-2 text-sm">
                Aplicar a todos os dias
              </button>
            </div>
            <p className="mb-2 mt-5 text-sm font-semibold text-stone-700">Algum dia é diferente? Ajuste aqui:</p>
            <ul className="divide-y divide-stone-100">
              {WEEK_ORDER.map((d) => {
                const h = v.hours[d];
                const upd = (patch: Partial<typeof h>) => set("hours", v.hours.map((x, j) => (j === d ? { ...x, ...patch } : x)));
                return (
                  <li key={d} className="flex items-center gap-2 py-2.5">
                    <span className={`w-[3.75rem] shrink-0 text-sm font-bold ${h.closed ? "text-stone-400" : ""}`}>{DAY_FULL[d].split("-")[0]}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={!h.closed}
                      aria-label={`${DAY_FULL[d]} aberto`}
                      onClick={() => upd({ closed: !h.closed })}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition ${h.closed ? "bg-stone-300" : "bg-emerald-500"}`}
                    >
                      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${h.closed ? "left-0.5" : "left-[22px]"}`} />
                    </button>
                    {h.closed ? (
                      <span className="flex-1 text-sm text-stone-400">Fechado</span>
                    ) : (
                      <div className="flex min-w-0 flex-1 items-center gap-1">
                        <TimeSelect small label={`${DAY_FULL[d]} abre`} value={h.open} onChange={(x) => upd({ open: x })} />
                        <span className="text-xs text-stone-400">às</span>
                        <TimeSelect small label={`${DAY_FULL[d]} fecha`} value={h.close} onChange={(x) => upd({ close: x })} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="hint mt-2">Fecha depois da meia-noite? Pode colocar, por exemplo, 18:00 às 02:00.</p>
          </Card>
        )}

        {step === 2 && (
          <Card title="Seu cardápio" hint="Os produtos que o cliente vai ver e pedir.">
            {productCount > 0 ? (
              <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-emerald-900">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
                  <Check className="size-5" />
                </span>
                <p className="text-sm">
                  <strong>{productCount === 1 ? "1 produto" : `${productCount} produtos`}</strong> no seu cardápio
                  {imported > 0 ? ", lidos da foto que você mandou" : ""}. Você confere nomes e preços depois, em Produtos.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {importFailed && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Não conseguimos ler a foto do cadastro. Tente de novo com uma foto mais nítida.</p>}
                {importEnabled ? (
                  <div className="rounded-2xl border-2 border-dashed border-orange-200 bg-orange-50/50 p-5 text-center">
                    <p className="font-bold">Mande a foto do seu cardápio de papel</p>
                    <p className="mt-1 text-sm text-stone-600">A gente lê os produtos e os preços e monta tudo para você.</p>
                    <div className="mt-4 flex justify-center">
                      <MenuImporter enabled primary />
                    </div>
                  </div>
                ) : null}
                <a href="/admin/produtos" className="block rounded-2xl border border-stone-200 p-4 text-sm hover:border-stone-300">
                  <span className="font-bold">Prefere cadastrar um por um?</span>
                  <span className="block text-stone-500">Dá para fazer isso em Produtos, a qualquer momento.</span>
                </a>
              </div>
            )}
          </Card>
        )}

        {step === 3 && (
          <div className="space-y-5">
            {v.delivery_enabled ? (
              <Card title="Entrega" hint="Taxa única para todos os bairros. Se preferir cobrar por bairro, ajuste depois em Entrega.">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Taxa de entrega</label>
                    <MoneyInput value={v.fee} onChange={(x) => set("fee", x)} />
                    {parseMoney(v.fee) === 0 && <p className="hint">R$ 0,00 = entrega grátis.</p>}
                  </div>
                  <div>
                    <label className="label">Pedido mínimo</label>
                    <MoneyInput value={v.min} onChange={(x) => set("min", x)} />
                  </div>
                  <div className="col-span-2">
                    <label className="label">Tempo de entrega</label>
                    <input className="field" maxLength={40} value={v.delivery_time} onChange={(e) => set("delivery_time", e.target.value)} placeholder="Ex.: 40 a 60 min" />
                  </div>
                </div>
                {store.delivery_zones.length > 0 && <p className="hint mt-3">Você já tem {store.delivery_zones.length} bairros com taxa própria. Eles continuam valendo.</p>}
              </Card>
            ) : (
              <Card title="Entrega" hint="">
                <p className="text-sm text-stone-600">Você escolheu só retirada no local, então não precisa configurar entrega.</p>
              </Card>
            )}
            {v.pickup_enabled && (
              <Card title="Retirada" hint="">
                <label className="label">Tempo para ficar pronto</label>
                <input className="field" maxLength={40} value={v.pickup_time} onChange={(e) => set("pickup_time", e.target.value)} placeholder="Ex.: 20 a 30 min" />
              </Card>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <Card title="Como o cliente paga?" hint="O cliente paga direto para você. O dinheiro não passa pela gente.">
              <div className="divide-y divide-stone-100">
                <Toggle checked={v.pay_pix} onChange={(x) => set("pay_pix", x)} label="Pix" description="QR Code com o valor certo de cada pedido." />
                <Toggle checked={v.pay_cash} onChange={(x) => set("pay_cash", x)} label="Dinheiro" description="O cliente pode pedir troco." />
                <Toggle checked={v.pay_card} onChange={(x) => set("pay_card", x)} label="Cartão na entrega ou retirada" description="Crédito ou débito na maquininha." />
              </div>
            </Card>
            {v.pay_pix && (
              <Card title="Dados do seu Pix" hint="Aparecem para o cliente depois que ele envia o pedido.">
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-3 sm:col-span-1">
                    <label className="label">Tipo de chave</label>
                    <select className="field" value={v.pix_key_type} onChange={(e) => set("pix_key_type", e.target.value)}>
                      <option value="">Selecione</option>
                      {PIX_KEY_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-3 sm:col-span-2">
                    <label className="label">Chave Pix</label>
                    <input className="field" maxLength={120} value={v.pix_key} onChange={(e) => set("pix_key", e.target.value)} />
                  </div>
                  <div className="col-span-3">
                    <label className="label">Nome do recebedor</label>
                    <input className="field" maxLength={80} value={v.pix_receiver_name} onChange={(e) => set("pix_receiver_name", e.target.value)} placeholder="Como aparece no banco" />
                  </div>
                </div>
              </Card>
            )}
          </div>
        )}

        {done && (
          <div className="card overflow-hidden text-center">
            <div className="bg-gradient-to-b from-orange-50 to-white px-6 pb-2 pt-8">
              <div className="mx-auto grid size-20 animate-pop place-items-center rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/30">
                <Check className="size-10 text-white" strokeWidth={3} />
              </div>
              <h2 className="mt-5 text-2xl font-extrabold tracking-tight">Sua loja está pronta para vender!</h2>
              <p className="mt-2 text-stone-600">Agora é só divulgar o link. Os pedidos chegam no painel e no seu WhatsApp.</p>
            </div>
            <div className="space-y-3 p-6">
              <a href={`${publicOrigin()}/${store.slug}`} target="_blank" className="flex items-center justify-center gap-2 rounded-2xl bg-stone-100 px-4 py-3 text-sm font-bold text-stone-800">
                {link} <ExternalLink className="size-4" />
              </a>
              <ul className="grid gap-2 text-left text-sm text-stone-600">
                <Done ok={v.delivery_enabled || v.pickup_enabled} text={[v.delivery_enabled && "Delivery", v.pickup_enabled && "Retirada"].filter(Boolean).join(" e ") || "Forma de venda"} icon={MapPin} />
                <Done ok text={hoursSummary(v.hours)} icon={Clock} />
                <Done ok={productCount > 0} text={productCount > 0 ? `${productCount} produtos no cardápio` : "Cardápio ainda sem produtos"} icon={UtensilsCrossed} />
                <Done ok text={v.delivery_enabled ? `Entrega ${parseMoney(v.fee) ? money(parseMoney(v.fee)) : "grátis"}` : "Só retirada"} icon={Bike} />
                <Done ok={v.pay_pix || v.pay_cash || v.pay_card} text={[v.pay_pix && "Pix", v.pay_cash && "Dinheiro", v.pay_card && "Cartão"].filter(Boolean).join(", ")} icon={CreditCard} />
              </ul>
              <a href="/admin?bemvindo=1" className="btn-primary mt-2 w-full py-3 text-[15px]">
                Entrar no painel e começar a vender <ChevronRight className="size-4" />
              </a>
            </div>
          </div>
        )}
      </div>

      {!done && (
        <div className="mt-6 space-y-3">
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{error}</p>}
          <button type="button" onClick={next} disabled={busy} className="btn-primary w-full py-3 text-[15px]">
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            {step === 2 && productCount === 0 ? "Pular por enquanto" : "Continuar"} {!busy && <ChevronRight className="size-4" />}
          </button>
          {step > 0 && (
            <button type="button" onClick={() => goTo(step - 1)} className="mx-auto flex items-center gap-1 text-sm font-semibold text-stone-500 hover:text-stone-800">
              <ChevronLeft className="size-4" /> Voltar
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Card({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="font-bold">{title}</h2>
      {hint && <p className="mb-4 mt-0.5 text-sm text-stone-500">{hint}</p>}
      {!hint && <div className="mb-3" />}
      {children}
    </section>
  );
}

function Choice({ on, onClick, icon: Icon, title, text }: { on: boolean; onClick: () => void; icon: typeof Bike; title: string; text: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${on ? "border-orange-500 bg-orange-50" : "border-stone-200 hover:border-stone-300"}`}>
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${on ? "bg-orange-600 text-white" : "bg-stone-100 text-stone-500"}`}>
        <Icon className="size-5" />
      </span>
      <span>
        <span className="flex items-center gap-2 font-bold">
          {title} {on && <Check className="size-4 text-orange-600" />}
        </span>
        <span className="text-sm text-stone-500">{text}</span>
      </span>
    </button>
  );
}

function MoneyInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center rounded-xl border border-stone-300 bg-white pl-3.5 shadow-sm focus-within:border-orange-500 focus-within:ring-4 focus-within:ring-orange-500/15">
      <span className="text-stone-400">R$</span>
      <input className="w-full bg-transparent px-2 py-2.5 outline-none" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} placeholder="0,00" />
    </div>
  );
}

function Done({ ok, text, icon: Icon }: { ok: boolean; text: string; icon: typeof Bike }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-stone-100 px-3 py-2.5">
      <Icon className="size-4 shrink-0 text-stone-400" />
      <span className="flex-1">{text}</span>
      {ok ? <Check className="size-4 text-emerald-600" /> : <span className="text-xs font-semibold text-amber-600">depois</span>}
    </li>
  );
}

const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

function TimeSelect({ label, value, onChange, small }: { label: string; value: string; onChange: (v: string) => void; small?: boolean }) {
  const opts = TIMES.includes(value) ? TIMES : [...TIMES, value].sort();
  return (
    <select aria-label={label} className={`field w-full min-w-0 tabular-nums ${small ? "px-2 py-2 text-sm" : ""}`} value={value} onChange={(e) => onChange(e.target.value)}>
      {opts.map((t) => (
        <option key={t} value={t}>
          {t}
        </option>
      ))}
    </select>
  );
}
