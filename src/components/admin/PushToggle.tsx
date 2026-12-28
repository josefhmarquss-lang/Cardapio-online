"use client";

import { BellRing, Loader2, Share, SquarePlus, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

type State = "loading" | "unsupported" | "needs-install" | "off" | "on" | "denied";

function b64ToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

/** Liga/desliga as notificações de pedido novo neste aparelho. */
export function usePush(apiBase = "/api/admin/push") {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    if (!supported) return setState(isIos() && !isStandalone() ? "needs-install" : "unsupported");
    if (Notification.permission === "denied") return setState("denied");
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    setState(sub && Notification.permission === "granted" ? "on" : "off");
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh().catch(() => setState("unsupported"));
  }, [refresh]);

  async function enable() {
    setBusy(true);
    setError("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setState(perm === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const { publicKey } = await api<{ publicKey: string }>(apiBase);
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) }));
      await api(apiBase, "POST", { subscription: sub.toJSON(), test: true });
      setState("on");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível ativar.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await api(apiBase, "DELETE", { endpoint: sub.endpoint }).catch(() => {});
        await sub.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  }

  return { state, busy, error, enable, disable };
}

function InstallSteps() {
  return (
    <ol className="mt-2 space-y-1.5 text-sm">
      <li className="flex items-center gap-2">
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-orange-600 text-[11px] font-bold text-white">1</span>
        No Safari, toque em <Share className="inline size-4" /> <strong>Compartilhar</strong>
      </li>
      <li className="flex items-center gap-2">
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-orange-600 text-[11px] font-bold text-white">2</span>
        Escolha <SquarePlus className="inline size-4" /> <strong>Adicionar à Tela de Início</strong>
      </li>
      <li className="flex items-center gap-2">
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-orange-600 text-[11px] font-bold text-white">3</span>
        Abra o painel pelo ícone novo e ative aqui
      </li>
    </ol>
  );
}

/** Aviso no topo da tela de pedidos enquanto as notificações estiverem desligadas. */
export function PushBanner() {
  const p = usePush();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHidden(localStorage.getItem("push-banner-hidden") === "1");
  }, []);
  if (hidden || p.state === "loading" || p.state === "on" || p.state === "unsupported") return null;
  const close = () => {
    localStorage.setItem("push-banner-hidden", "1");
    setHidden(true);
  };
  return (
    <div className="relative mb-5 rounded-2xl border border-orange-200 bg-orange-50 p-4 pr-10 text-orange-950">
      <button onClick={close} className="absolute right-2 top-2 rounded-lg p-1.5 text-orange-700 hover:bg-orange-100" aria-label="Fechar aviso">
        <X className="size-4" />
      </button>
      <p className="flex items-center gap-2 font-bold">
        <BellRing className="size-5" /> Receba aviso de pedido novo no celular
      </p>
      {p.state === "needs-install" ? (
        <>
          <p className="mt-1 text-sm">No iPhone, primeiro instale o painel como app:</p>
          <InstallSteps />
        </>
      ) : p.state === "denied" ? (
        <p className="mt-1 text-sm">
          As notificações estão bloqueadas para este site. Libere nas configurações do celular (Ajustes → Notificações) ou do navegador e volte aqui.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm">O celular avisa na hora, mesmo com o painel fechado.</p>
          <button onClick={p.enable} disabled={p.busy} className="btn-primary mt-3">
            {p.busy ? <Loader2 className="size-4 animate-spin" /> : <BellRing className="size-4" />} Ativar notificações
          </button>
        </>
      )}
      {p.error && <p className="mt-2 text-sm text-red-700">{p.error}</p>}
    </div>
  );
}

/** Linha no menu lateral (Mais) para ligar/desligar. */
export function PushMenuItem() {
  const p = usePush();
  if (p.state === "loading" || p.state === "unsupported") return null;
  const label =
    p.state === "on" ? "Notificações: ligadas" : p.state === "denied" ? "Notificações bloqueadas" : p.state === "needs-install" ? "Notificações: instale o app" : "Ativar notificações";
  return (
    <button
      onClick={() => (p.state === "on" ? p.disable() : p.state === "off" ? p.enable() : undefined)}
      disabled={p.busy}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-stone-300 hover:bg-white/5"
    >
      {p.busy ? <Loader2 className="size-[18px] animate-spin" /> : <BellRing className={`size-[18px] ${p.state === "on" ? "text-emerald-400" : ""}`} />}
      {label}
    </button>
  );
}

/** Sino no topo do painel da plataforma: avisos de conta nova e pagamento. */
export function SuperPushButton() {
  const p = usePush("/api/super/push");
  if (p.state === "loading" || p.state === "unsupported") return null;
  const on = p.state === "on";
  const title =
    on ? "Avisos ligados (toque para desligar)" : p.state === "denied" ? "Notificações bloqueadas neste navegador" : p.state === "needs-install" ? "No iPhone, adicione o site à Tela de Início para receber avisos" : "Ligar avisos de conta nova e pagamento";
  return (
    <button
      onClick={() => (on ? p.disable() : p.state === "off" ? p.enable() : alert(title))}
      disabled={p.busy}
      title={title}
      aria-label={title}
      className={`btn px-2.5 ${on ? "text-emerald-400 hover:bg-white/10" : "bg-orange-600 text-white hover:bg-orange-700"}`}
    >
      {p.busy ? <Loader2 className="size-4 animate-spin" /> : <BellRing className="size-4" />}
      <span className="hidden sm:inline">{on ? "Avisos ligados" : "Ligar avisos"}</span>
    </button>
  );
}
