"use client";

import { Armchair, Bell, BellOff, Bike, ClipboardList, ConciergeBell, CreditCard, ExternalLink, LayoutGrid, Lock, LogOut, Menu, Palette, Pizza, QrCode, Store, UserCog, X } from "lucide-react";
import Link from "next/link";
import { money } from "@/lib/format";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { BRAND } from "@/lib/brand";
import { formatYmd, type BillingState } from "@/lib/billing-state";
import { api } from "./api";
import { PushBanner, PushMenuItem } from "./PushToggle";
import { ToastProvider } from "./ui";

const TABS = [
  { href: "/admin", label: "Pedidos", icon: ClipboardList },
  { href: "/admin/produtos", label: "Produtos", icon: Pizza },
  { href: "/admin/loja", label: "Loja", icon: Store },
];

const NAV = [
  { href: "/admin", label: "Pedidos", icon: ClipboardList },
  { href: "/admin/produtos", label: "Produtos", icon: Pizza },
  { href: "/admin/categorias", label: "Categorias", icon: LayoutGrid },
  { href: "/admin/aparencia", label: "Aparência", icon: Palette },
  { href: "/admin/loja", label: "Loja e horários", icon: Store },
  { href: "/admin/entrega", label: "Entrega e retirada", icon: Bike },
  { href: "/admin/mesas", label: "Mesas e QR Code", icon: Armchair },
  { href: "/admin/garcom", label: "Garçom", icon: ConciergeBell },
  { href: "/admin/pagamento", label: "Pagamento e Pix", icon: QrCode },
  { href: "/admin/assinatura", label: "Assinatura", icon: CreditCard },
  { href: "/admin/conta", label: "Minha conta", icon: UserCog },
];

type Pulse = { last_id: number; unseen: number; awaiting: number };
const PulseCtx = createContext<{ pulse: Pulse | null; version: number }>({ pulse: null, version: 0 });
/** `version` muda sempre que chega pedido novo: as telas usam para recarregar. */
export const useOrderPulse = () => useContext(PulseCtx);

// ---------- som de alerta (gerado via Web Audio, sem arquivos) ----------
let audioCtx: AudioContext | null = null;
function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx?.state === "suspended") audioCtx.resume();
  return audioCtx;
}
function playChime() {
  const ctx = ensureAudio();
  if (!ctx) return;
  const notes = [880, 1175, 1568];
  for (let rep = 0; rep < 3; rep++) {
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + rep * 0.9 + i * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }
}

export function AdminShell({
  children,
  user,
  visiting = false,
  store,
  billing,
}: {
  children: React.ReactNode;
  user: { name: string; email: string };
  /** Superadmin dentro do painel da loja: mostra a faixa para voltar. */
  visiting?: boolean;
  store: { name: string; slug: string; logo_url: string | null; sound_enabled: boolean };
  billing: { state: BillingState; canceled: boolean; dueDate: string | null; needsActivation?: boolean; priceCents?: number; payUrl?: string | null };
}) {
  const path = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [version, setVersion] = useState(0);
  const [alert, setAlert] = useState<number>(0);
  const [sound, setSound] = useState(store.sound_enabled);
  const [audioReady, setAudioReady] = useState(false);
  const lastId = useRef<number | null>(null);
  const soundRef = useRef(sound);
  soundRef.current = sound;

  useEffect(() => setMenuOpen(false), [path]);

  // libera o áudio na primeira interação (exigência dos navegadores)
  useEffect(() => {
    const unlock = () => {
      ensureAudio();
      setAudioReady(true);
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const check = useCallback(async () => {
    try {
      const p = await api<Pulse>("/api/admin/orders/pulse");
      setPulse(p);
      if (lastId.current !== null && p.last_id > lastId.current) {
        setAlert((n) => n + 1);
        setVersion((v) => v + 1);
        if (soundRef.current) playChime();
      }
      lastId.current = p.last_id;
    } catch {}
  }, []);

  useEffect(() => {
    check();
    const t = setInterval(check, 8000);
    const vis = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [check]);

  // título da aba pisca enquanto houver pedidos aguardando confirmação
  useEffect(() => {
    const base = `Painel — ${store.name}`;
    if (!pulse?.awaiting) {
      document.title = base;
      return;
    }
    let on = false;
    const t = setInterval(() => {
      on = !on;
      document.title = on ? `🔔 (${pulse.awaiting}) Novo pedido!` : base;
    }, 1200);
    return () => {
      clearInterval(t);
      document.title = base;
    };
  }, [pulse?.awaiting, store.name]);

  async function toggleSound() {
    const next = !sound;
    setSound(next);
    if (next) {
      ensureAudio();
      playChime();
    }
    try {
      await api("/api/admin/store", "PATCH", { sound_enabled: next });
    } catch {}
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/admin/login";
  }

  const nav = (
    <nav className="flex flex-col gap-0.5">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = href === "/admin" ? path === "/admin" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
              active ? "bg-orange-600 text-white shadow-sm shadow-orange-600/30" : "text-stone-300 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Icon className="size-[18px]" />
            <span className="flex-1">{label}</span>
            {href === "/admin" && !!pulse?.awaiting && (
              <span className={`grid min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold ${active ? "bg-white text-orange-700" : "bg-orange-600 text-white"}`}>
                {pulse.awaiting}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const sidebar = (
    <div className="flex h-full flex-col bg-stone-950 p-4 text-white">
      <div className="flex items-center gap-2.5 px-2 pb-5 pt-1">
        <span className="grid size-8 place-items-center rounded-lg bg-orange-600 text-xs font-extrabold">{BRAND.short}</span>
        <span className="font-extrabold">{BRAND.name}</span>
      </div>
      <div className="mb-4 flex items-center gap-3 rounded-2xl bg-white/5 p-3">
        {store.logo_url ? (
           
          <img src={store.logo_url} alt="" className="size-10 rounded-full bg-white object-cover" />
        ) : (
          <span className="grid size-10 place-items-center rounded-full bg-orange-600 font-bold">{store.name[0]}</span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{store.name}</p>
          <a href={`/${store.slug}`} target="_blank" className="flex items-center gap-1 text-xs text-orange-300 hover:underline">
            Ver cardápio <ExternalLink className="size-3" />
          </a>
        </div>
      </div>
      {nav}
      <div className="mt-auto space-y-1 border-t border-white/10 pt-4">
        <PushMenuItem />
        <button onClick={toggleSound} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-stone-300 hover:bg-white/5">
          {sound ? <Bell className="size-[18px]" /> : <BellOff className="size-[18px]" />}
          Som de pedidos: {sound ? "ligado" : "desligado"}
        </button>
        <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-stone-300 hover:bg-white/5">
          <LogOut className="size-[18px]" /> Sair
        </button>
        <p className="truncate px-3 pt-2 text-xs text-stone-500">{user.email}</p>
      </div>
    </div>
  );

  return (
    <ToastProvider>
      <PulseCtx.Provider value={{ pulse, version }}>
        <div className="min-h-dvh bg-stone-100/70">
          <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">{sidebar}</aside>

          {/* topo no celular */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-stone-200 bg-white/90 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur lg:hidden">
            <button onClick={() => setMenuOpen(true)} className="relative rounded-lg p-1.5 hover:bg-stone-100" aria-label="Menu">
              <Menu className="size-6" />
              {!!pulse?.awaiting && <span className="absolute right-0 top-0 size-2.5 rounded-full bg-orange-600 ring-2 ring-white" />}
            </button>
            <span className="truncate font-bold">{store.name}</span>
            <button
              onClick={toggleSound}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-bold ${sound ? "bg-emerald-50 text-emerald-700" : "bg-stone-100 text-stone-500"}`}
              aria-label="Som de pedidos"
            >
              {sound ? <Bell className="size-4" /> : <BellOff className="size-4" />}
              {sound ? "Som" : "Mudo"}
            </button>
          </header>
          {menuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <div className="absolute inset-0 animate-fade bg-black/50" onClick={() => setMenuOpen(false)} />
              <div className="absolute inset-y-0 left-0 w-72 animate-slide-up pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] bg-stone-950">
                {sidebar}
                <button onClick={() => setMenuOpen(false)} className="absolute right-3 top-4 rounded-lg p-1 text-white/70" aria-label="Fechar">
                  <X className="size-5" />
                </button>
              </div>
            </div>
          )}

          <main className="pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-64">
            <BillingBanner billing={billing} path={path} />
            <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              {visiting && <VisitingBar storeName={store.name} />}
              {path === "/admin" && !visiting && <PushBanner />}
              {billing.state.kind === "locked" && !UNLOCKED_PATHS.includes(path) ? <LockedScreen /> : children}
            </div>
          </main>

          {/* barra de abas no celular, como um app */}
          <nav
            aria-label="Navegação principal"
            className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
          >
            {TABS.map(({ href, label, icon: Icon }) => {
              const active = href === "/admin" ? path === "/admin" : path.startsWith(href);
              return (
                <Link key={href} href={href} className={`relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${active ? "text-orange-600" : "text-stone-500"}`}>
                  <Icon className={`size-6 ${active ? "stroke-[2.4]" : ""}`} />
                  {label}
                  {href === "/admin" && !!pulse?.awaiting && (
                    <span className="absolute left-1/2 top-1.5 ml-2 grid min-w-5 place-items-center rounded-full bg-orange-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                      {pulse.awaiting}
                    </span>
                  )}
                </Link>
              );
            })}
            <a href={`/${store.slug}`} target="_blank" className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold text-stone-500">
              <ExternalLink className="size-6" />
              Cardápio
            </a>
            <button onClick={() => setMenuOpen(true)} className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold text-stone-500">
              <Menu className="size-6" />
              Mais
            </button>
          </nav>

          {sound && !audioReady && (
            <div className="pointer-events-none fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 right-4 z-40 flex items-center justify-center gap-2 rounded-full bg-amber-100 px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-lg ring-1 ring-amber-200 lg:bottom-4 lg:left-[17rem] lg:right-auto">
              <Bell className="size-3.5" /> Toque na tela para ativar o som de novos pedidos
            </div>
          )}

          {alert > 0 && (
            <div className="fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-[70] flex justify-center px-4">
              <div className="flex animate-pop items-center gap-3 rounded-2xl bg-orange-600 py-3 pl-4 pr-3 text-white shadow-2xl shadow-orange-900/30">
                <Bell className="size-6 animate-ring" />
                <div>
                  <p className="font-extrabold">Novo pedido recebido!</p>
                  <p className="text-sm text-orange-100">Confira e confirme o recebimento.</p>
                </div>
                {path !== "/admin" && (
                  <Link href="/admin" onClick={() => setAlert(0)} className="ml-2 rounded-xl bg-white px-3 py-2 text-sm font-bold text-orange-700">
                    Ver pedidos
                  </Link>
                )}
                <button onClick={() => setAlert(0)} className="rounded-lg p-1.5 hover:bg-white/15" aria-label="Fechar aviso">
                  <X className="size-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </PulseCtx.Provider>
    </ToastProvider>
  );
}

const UNLOCKED_PATHS = ["/admin/assinatura", "/admin/conta"];

function BillingBanner({ billing, path }: { billing: { state: BillingState; canceled: boolean; dueDate: string | null; needsActivation?: boolean; priceCents?: number; payUrl?: string | null }; path: string }) {
  const s = billing.state;
  if (path === "/admin/assinatura") return null;
  let tone = "";
  let text: React.ReactNode = null;
  const price = billing.priceCents ? money(billing.priceCents) : null;
  const left = (n: number) => (n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`);
  if (s.kind === "trial") {
    tone = "bg-sky-50 text-sky-900 border-sky-200";
    text = (
      <>
        <strong>Teste grátis:</strong> {s.daysLeft === 0 ? "termina hoje" : s.daysLeft === 1 ? "termina amanhã" : `faltam ${s.daysLeft} dias`}.{" "}
        {billing.canceled
          ? "Sua assinatura foi cancelada."
          : billing.needsActivation
            ? `Depois, assinatura${price ? ` de ${price}/mês` : ""}. Assine agora e não fique sem cardápio.`
            : `A primeira mensalidade${price ? ` de ${price}` : ""} vence em ${formatYmd(billing.dueDate ?? s.until)}.`}
      </>
    );
  } else if (s.kind === "active" && s.daysLeft <= 3 && !billing.canceled && (billing.dueDate || billing.payUrl)) {
    tone = "bg-amber-50 text-amber-900 border-amber-200";
    text = (
      <>
        <strong>Sua mensalidade{price ? ` de ${price}` : ""} vence {left(s.daysLeft)} ({formatYmd(billing.dueDate ?? s.until)}).</strong> Se não for paga, seu cardápio será pausado. Pague hoje.
      </>
    );
  } else if (s.kind === "grace") {
    tone = "bg-red-50 text-red-900 border-red-200";
    text = (
      <>
        <strong>Mensalidade{price ? ` de ${price}` : ""} vencida.</strong> Seu cardápio será pausado em {formatYmd(s.lockOn)}. Pague hoje.
      </>
    );
  } else if (s.kind === "locked") {
    tone = "bg-red-600 text-white border-red-700";
    text = <strong>Seu cardápio está pausado por falta de pagamento.</strong>;
  }
  if (!text) return null;
  return (
    <div className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b px-4 py-2.5 text-center text-sm ${tone}`}>
      <span>{text}</span>
      {billing.payUrl && s.kind !== "trial" && billing.payUrl.startsWith("/") ? (
        <Link href={billing.payUrl} className="font-bold underline underline-offset-2">
          Pagar agora
        </Link>
      ) : billing.payUrl && s.kind !== "trial" ? (
        <a href={billing.payUrl} target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-2">
          Pagar agora
        </a>
      ) : (
        <Link href="/admin/assinatura" className="font-bold underline underline-offset-2">
          {billing.needsActivation ? "Assinar agora" : "Ver assinatura"}
        </Link>
      )}
    </div>
  );
}

function LockedScreen() {
  return (
    <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
      <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-red-50 text-red-600">
        <Lock className="size-7" />
      </div>
      <h1 className="mt-4 text-xl font-extrabold">Painel pausado</h1>
      <p className="mt-2 text-stone-600">
        A mensalidade está em aberto e o seu cardápio foi pausado. Assim que o pagamento for confirmado, tudo volta a funcionar
        normalmente — seus produtos e pedidos continuam salvos.
      </p>
      <Link href="/admin/assinatura" className="btn-primary mt-6">
        Pagar mensalidade
      </Link>
    </div>
  );
}

/** Faixa mostrada quando o dono da plataforma está montando a loja pelo painel dela. */
function VisitingBar({ storeName }: { storeName: string }) {
  const [busy, setBusy] = useState(false);
  async function back() {
    setBusy(true);
    try {
      const r = await api<{ redirect: string }>("/api/auth/return-super", "POST");
      window.location.href = r.redirect;
    } catch {
      window.location.href = "/admin/login";
    }
  }
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-950">
      <p>
        Você está montando <strong>{storeName}</strong> pela plataforma.
      </p>
      <button onClick={back} disabled={busy} className="rounded-xl bg-violet-700 px-3 py-2 text-xs font-bold text-white hover:bg-violet-800 disabled:opacity-60">
        {busy ? "Voltando…" : "← Voltar para a plataforma"}
      </button>
    </div>
  );
}
