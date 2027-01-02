"use client";

import { ChefHat, Delete, Loader2 } from "lucide-react";
import { useState } from "react";

/** Entrada do garçom: escolhe o nome e digita o PIN. */
export function WaiterLogin({ storeName, logo, slug, waiters }: { storeName: string; logo: string | null; slug: string; waiters: { id: number; name: string }[] }) {
  const [who, setWho] = useState<number | null>(waiters.length === 1 ? waiters[0].id : null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function enter(p = pin) {
    if (!who || p.length < 4) return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/garcom/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, waiter_id: who, pin: p }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Não foi possível entrar.");
      window.location.href = "/garcom";
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro de conexão.");
      setPin("");
      setBusy(false);
    }
  }

  const press = (k: string) => {
    if (busy) return;
    const next = (pin + k).slice(0, 6);
    setPin(next);
    setError("");
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col px-6 py-10">
      <div className="text-center">
        {logo ? (
          <img src={logo} alt="" className="mx-auto size-16 rounded-2xl object-cover" />
        ) : (
          <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-orange-600 text-white">
            <ChefHat className="size-8" />
          </span>
        )}
        <p className="mt-3 text-sm font-semibold text-stone-500">{storeName}</p>
        <h1 className="text-2xl font-extrabold">App do garçom</h1>
      </div>

      {waiters.length === 0 ? (
        <p className="card mt-8 p-5 text-center text-sm text-stone-600">O responsável da loja ainda não cadastrou garçons. Peça para ele cadastrar em Mesas e QR Code.</p>
      ) : !who ? (
        <div className="mt-8">
          <p className="mb-3 text-center font-semibold">Quem é você?</p>
          <div className="grid gap-2">
            {waiters.map((w) => (
              <button key={w.id} type="button" onClick={() => setWho(w.id)} className="card px-5 py-4 text-left text-lg font-bold active:scale-[0.98]">
                {w.name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-8">
          <p className="text-center font-semibold">
            Olá, {waiters.find((w) => w.id === who)?.name}! Digite seu PIN
          </p>
          <div className="my-5 flex justify-center gap-3" aria-label="PIN digitado">
            {Array.from({ length: Math.max(4, pin.length) }, (_, i) => (
              <span key={i} className={`size-4 rounded-full ${i < pin.length ? "bg-orange-600" : "bg-stone-300"}`} />
            ))}
          </div>
          {error && <p role="alert" className="mb-3 text-center text-sm font-semibold text-red-600">{error}</p>}
          <div className="grid grid-cols-3 gap-3">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((k) => (
              <button key={k} type="button" onClick={() => press(k)} className="h-16 rounded-2xl bg-white text-2xl font-bold shadow-sm ring-1 ring-stone-200 active:bg-stone-100">
                {k}
              </button>
            ))}
            <button type="button" onClick={() => setPin(pin.slice(0, -1))} aria-label="Apagar" className="grid h-16 place-items-center rounded-2xl text-stone-500">
              <Delete className="size-6" />
            </button>
            <button type="button" onClick={() => press("0")} className="h-16 rounded-2xl bg-white text-2xl font-bold shadow-sm ring-1 ring-stone-200 active:bg-stone-100">
              0
            </button>
            <button type="button" onClick={() => enter()} disabled={pin.length < 4 || busy} className="grid h-16 place-items-center rounded-2xl bg-orange-600 font-bold text-white disabled:opacity-40">
              {busy ? <Loader2 className="size-6 animate-spin" /> : "Entrar"}
            </button>
          </div>
          {waiters.length > 1 && (
            <button type="button" onClick={() => { setWho(null); setPin(""); setError(""); }} className="mx-auto mt-5 block text-sm font-semibold text-stone-500">
              Não sou eu
            </button>
          )}
        </div>
      )}
    </div>
  );
}
