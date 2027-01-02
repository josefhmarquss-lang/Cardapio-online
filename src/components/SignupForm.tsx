"use client";

import { Camera, Check, Eye, EyeOff, Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { photoForReading } from "@/components/admin/api";
import { slugifyClient } from "@/components/admin/slug";
import { money, onlyDigits } from "@/lib/format";
import { annualPerMonth, annualSavings, isPromoChoice, PLANS, priceOf, PROMO, type Cycle, type PlanId } from "@/lib/plans";
import { publicHost } from "@/lib/public-url";

const MAX_PHOTOS = 10;

export function SignupForm({ initialPlan, initialCycle = "monthly", trialDays, firstDue, promo = false, photoImport = false }: { initialPlan: PlanId; initialCycle?: Cycle; trialDays: number; firstDue: string; promo?: boolean; photoImport?: boolean }) {
  const [plan, setPlan] = useState<PlanId>(initialPlan);
  const [cycle, setCycle] = useState<Cycle>(initialCycle);
  const [f, setF] = useState({ store_name: "", slug: "", whatsapp: "", owner_name: "", email: "", password: "" });
  const [slugTouched, setSlugTouched] = useState(false);
  const [show, setShow] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const photoInput = useRef<HTMLInputElement>(null);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(publicHost()), []);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => {
    let v = e.target.value;
    if (k === "slug") {
      setSlugTouched(true);
      v = slugifyClient(v, true);
    }
    setF((s) => ({ ...s, [k]: v, ...(k === "store_name" && !slugTouched ? { slug: slugifyClient(v) } : {}) }));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (onlyDigits(f.whatsapp).length < 10) return setError("Informe o WhatsApp com DDD.");
    if (f.password.length < 8) return setError("A senha precisa ter pelo menos 8 caracteres.");
    if (!accepted) return setError("Para continuar, aceite os Termos de Uso e a Política de Privacidade.");
    setBusy(true);
    try {
      const res = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, plan, cycle, accept_terms: accepted }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Não foi possível concluir o cadastro.");
      let redirect: string = data.redirect;
      if (photos.length) {
        // a conta já existe: se a leitura falhar, o dono importa depois pelo painel
        setStage("Lendo seu cardápio...");
        const created = await importMenu(photos).catch(() => -1);
        redirect = created > 0 ? `/admin/produtos?importados=${created}` : created === 0 ? redirect : "/admin/produtos?importar=falhou";
      }
      window.location.href = redirect;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro de conexão.");
      setBusy(false);
      setStage("");
    }
  }

  const selected = PLANS[plan];

  return (
    <form onSubmit={submit} className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <section className="card space-y-4 p-6">
          <h2 className="font-bold">1. Sua loja</h2>
          <div>
            <label className="label">Nome da loja</label>
            <input className="field" required maxLength={80} placeholder="Ex.: Pizzaria do Zé" value={f.store_name} onChange={set("store_name")} />
          </div>
          <div>
            <label className="label">Endereço do cardápio</label>
            <div className="flex items-center rounded-xl border border-stone-300 bg-white pl-3.5 text-[15px] text-stone-400 shadow-sm focus-within:border-orange-500 focus-within:ring-4 focus-within:ring-orange-500/15">
              <span className="shrink-0">{origin || "seusite"}/</span>
              <input className="w-full bg-transparent py-2.5 pr-3 text-stone-900 outline-none" required maxLength={48} value={f.slug} onChange={set("slug")} />
            </div>
            <p className="hint">É o link que você vai divulgar para os seus clientes.</p>
          </div>
          <div>
            <label className="label">WhatsApp da loja (recebe os pedidos)</label>
            <input className="field" required inputMode="tel" maxLength={20} placeholder="(82) 99999-9999" value={f.whatsapp} onChange={set("whatsapp")} />
          </div>
        </section>

        {photoImport && (
          <section className="card space-y-3 p-6">
            <h2 className="font-bold">
              2. Foto do cardápio <span className="font-normal text-stone-500">(opcional)</span>
            </h2>
            <p className="text-sm text-stone-600">Mande a foto do seu cardápio de papel. A gente lê os produtos e os preços, e o seu cardápio já abre pronto. Você revisa tudo depois no painel.</p>
            <input
              ref={photoInput}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? []);
                setPhotos((cur) => [...cur, ...picked].slice(0, MAX_PHOTOS));
                e.target.value = "";
              }}
            />
            {photos.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {photos.map((p, i) => (
                  <li key={`${p.name}-${i}`} className="flex items-center gap-1.5 rounded-full bg-stone-100 py-1 pl-3 pr-1.5 text-sm text-stone-700">
                    Foto {i + 1}
                    <button type="button" aria-label={`Remover foto ${i + 1}`} onClick={() => setPhotos((cur) => cur.filter((_, j) => j !== i))} className="rounded-full p-0.5 text-stone-500 hover:bg-stone-200">
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {photos.length < MAX_PHOTOS && (
              <button type="button" onClick={() => photoInput.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300 py-4 text-sm font-semibold text-stone-700 hover:border-orange-400 hover:text-orange-600">
                <Camera className="size-5" /> {photos.length ? "Adicionar outra página" : "Tirar foto ou escolher da galeria"}
              </button>
            )}
          </section>
        )}

        <section className="card space-y-4 p-6">
          <h2 className="font-bold">{photoImport ? 3 : 2}. Seus dados de acesso</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">Nome completo</label>
              <input className="field" required maxLength={80} autoComplete="name" value={f.owner_name} onChange={set("owner_name")} />
            </div>
            <div>
              <label className="label">E-mail</label>
              <input className="field" required type="email" maxLength={160} autoComplete="email" value={f.email} onChange={set("email")} />
            </div>
            <div>
              <label className="label">Senha</label>
              <div className="relative">
                <input
                  className="field pr-10"
                  required
                  minLength={8}
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="mín. 8 caracteres"
                  value={f.password}
                  onChange={set("password")}
                />
                <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400" aria-label="Mostrar senha">
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold">{photoImport ? 4 : 3}. Escolha o plano</h2>
            <CycleToggle cycle={cycle} onChange={setCycle} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(PLANS) as PlanId[]).map((id) => {
              const p = PLANS[id];
              const on = plan === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPlan(id)}
                  className={`rounded-xl border-2 p-4 text-left transition ${on ? "border-orange-500 bg-orange-50" : "border-stone-200 hover:border-stone-300"}`}
                >
                  <span className="flex items-center justify-between font-bold">
                    {p.name} {on && <Check className="size-5 text-orange-600" />}
                  </span>
                  {promo && isPromoChoice(id, cycle) && (
                    <span className="block text-xs font-bold text-orange-700">
                      🎁 Promoção: <s className="font-medium text-stone-400">{money(priceOf(id, cycle))}</s> nos {PROMO.months} primeiros meses
                    </span>
                  )}
                  <span className="block text-xl font-extrabold">
                    {money(promo && isPromoChoice(id, cycle) ? PROMO.price_cents : priceOf(id, cycle))}
                    <span className="text-sm font-medium text-stone-500">{cycle === "yearly" ? "/ano" : "/mês"}</span>
                  </span>
                  {cycle === "yearly" && (
                    <span className="block text-xs font-semibold text-emerald-700">
                      sai a {money(annualPerMonth(id))}/mês · economize {money(annualSavings(id))}
                    </span>
                  )}
                  <span className="text-sm text-stone-500">{p.max_products ? `Até ${p.max_products} produtos` : "Produtos ilimitados"}</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="card space-y-4 p-6">
          <h2 className="font-bold">Resumo</h2>
          <div className="flex justify-between text-sm">
            <span>Plano {selected.name}</span>
            <span className="font-semibold">
              {money(promo && isPromoChoice(plan, cycle) ? PROMO.price_cents : priceOf(plan, cycle))}
              {cycle === "yearly" ? "/ano" : "/mês"}
            </span>
          </div>
          {promo && isPromoChoice(plan, cycle) && (
            <p className="rounded-xl bg-orange-50 p-3 text-sm text-orange-900">
              🎁 <strong>Promoção de lançamento:</strong> {money(PROMO.price_cents)}/mês nas {PROMO.months} primeiras mensalidades. Depois, {money(priceOf(plan, cycle))}/mês.
            </p>
          )}
          {trialDays > 0 && (
            <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
              <strong>{trialDays} dias grátis.</strong> Não pedimos cartão nem CPF agora. Para continuar depois de {firstDue}, é só ativar a assinatura no painel (Pix, boleto ou cartão).
            </div>
          )}
          <label className="flex items-start gap-2.5 text-sm text-stone-700">
            <input
              type="checkbox"
              required
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-orange-600"
            />
            <span>
              Li e aceito os{" "}
              <a href="/termos" target="_blank" className="font-semibold text-orange-700 underline">
                Termos de Uso
              </a>
              , a{" "}
              <a href="/privacidade" target="_blank" className="font-semibold text-orange-700 underline">
                Política de Privacidade
              </a>{" "}
              e a{" "}
              <a href="/reembolso" target="_blank" className="font-semibold text-orange-700 underline">
                Política de Reembolso
              </a>
              .
            </span>
          </label>
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{error}</p>}
          <button className="btn-primary w-full py-3 text-[15px]" disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />} {stage || "Criar meu cardápio"}
          </button>
          <p className="text-xs text-stone-500">
            Pagamento por Pix, boleto ou cartão, processado pelo Mercado Pago. Sem fidelidade.
          </p>
        </div>
      </aside>
    </form>
  );
}

type Extracted = { categories: { name: string; products: { name: string; description: string; price_cents: number; sizes: { name: string; price_cents: number }[] }[] }[] };

/** Lê as fotos e grava os produtos na loja recém-criada. Devolve quantos produtos entraram. */
async function importMenu(photos: File[]): Promise<number> {
  const fd = new FormData();
  for (const [i, f] of photos.entries()) fd.append("files", await photoForReading(f), `pagina-${i + 1}.jpg`);
  const read = await fetch("/api/admin/menu-import", { method: "POST", body: fd });
  if (!read.ok) throw new Error("leitura");
  const menu = (await read.json()) as Extracted;
  const categories = menu.categories
    .map((c) => ({
      name: c.name.trim().slice(0, 60),
      products: c.products
        .filter((p) => p.name.trim())
        .map((p) => ({
          name: p.name.trim().slice(0, 80),
          description: p.description.trim().slice(0, 500),
          price_cents: Math.max(0, p.price_cents),
          sizes: p.sizes.filter((z) => z.name.trim()).slice(0, 12).map((z) => ({ name: z.name.trim().slice(0, 60), price_cents: Math.max(0, z.price_cents) })),
        })),
    }))
    .filter((c) => c.name && c.products.length);
  if (!categories.length) return 0;
  const save = await fetch("/api/admin/menu-import/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ categories }) });
  if (!save.ok) throw new Error("gravar");
  const data = (await save.json()) as { created?: number };
  return data.created ?? 0;
}

export function CycleToggle({ cycle, onChange, dark = false }: { cycle: Cycle; onChange: (c: Cycle) => void; dark?: boolean }) {
  const base = dark ? "bg-white/10 ring-white/15" : "bg-stone-100 ring-stone-200";
  const on = dark ? "bg-white text-stone-950" : "bg-white text-stone-950 shadow";
  const off = dark ? "text-stone-300 hover:text-white" : "text-stone-600 hover:text-stone-900";
  return (
    <div role="radiogroup" aria-label="Forma de cobrança" className={`inline-flex rounded-full p-1 text-sm font-bold ring-1 ${base}`}>
      {(["monthly", "yearly"] as Cycle[]).map((c) => (
        <button key={c} type="button" role="radio" aria-checked={cycle === c} onClick={() => onChange(c)} className={`rounded-full px-4 py-1.5 transition ${cycle === c ? on : off}`}>
          {c === "monthly" ? "Mensal" : "Anual"}
          {c === "yearly" && <span className="ml-1.5 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] text-white">-14%</span>}
        </button>
      ))}
    </div>
  );
}
