"use client";

import { useState, useSyncExternalStore } from "react";

const KEY = "aviso-cookies-v1";

/** Aviso de cookies. O site usa só cookies essenciais, então é informativo (sem rastreamento para aceitar ou recusar). */
export function CookieNotice() {
  const seen = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return !!localStorage.getItem(KEY);
      } catch {
        return true;
      }
    },
    () => true,
  );
  const [closed, setClosed] = useState(false);
  if (seen || closed) return null;
  const close = () => {
    try {
      localStorage.setItem(KEY, new Date().toISOString());
    } catch {}
    setClosed(true);
  };
  return (
    <div role="region" aria-label="Aviso de cookies" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-2xl bg-stone-900 p-4 text-sm text-stone-100 shadow-2xl sm:flex sm:items-center sm:gap-4">
      <p className="flex-1 leading-relaxed">
        Usamos apenas cookies essenciais, para manter seu login e lembrar seus pedidos neste aparelho. Não usamos cookies de rastreamento nem de anúncios; só contamos visitas de forma anônima.{" "}
        <a href="/privacidade" className="font-semibold text-orange-300 underline">
          Saiba mais
        </a>
      </p>
      <button type="button" onClick={close} className="mt-3 w-full rounded-xl bg-orange-500 px-4 py-2 font-bold text-white sm:mt-0 sm:w-auto">
        Entendi
      </button>
    </div>
  );
}
