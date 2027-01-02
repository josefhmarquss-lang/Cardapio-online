"use client";

import { ExternalLink } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { publicHost, publicOrigin } from "@/lib/public-url";

const COLORS = ["#ea580c", "#f97316", "#fb923c", "#22c55e", "#fde68a", "#ffffff"];

/** Comemoração quando a loja acaba de ser criada (o cadastro manda ?bemvindo=1). */
export function WelcomeCelebration({ storeName, slug, trialDays }: { storeName: string; slug: string; trialDays: number }) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState({ href: "", label: "" });
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("bemvindo") !== "1") return;
    url.searchParams.delete("bemvindo");
    window.history.replaceState(null, "", url.pathname + url.search);
    const t = setTimeout(() => {
      setLink({ href: `${publicOrigin()}/${slug}`, label: `${publicHost()}/${slug}` });
      setOpen(true);
    }, 250);
    return () => clearTimeout(t);
  }, [slug]);

  useEffect(() => {
    const c = canvas.current;
    if (!open || !c || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = c.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    const W = window.innerWidth, H = window.innerHeight;
    c.width = W * dpr;
    c.height = H * dpr;
    ctx.scale(dpr, dpr);
    // dois jatos saindo dos cantos de baixo
    const bits = Array.from({ length: 160 }, (_, i) => {
      const left = i % 2 === 0;
      const ang = (left ? -60 : -120) + (Math.random() - 0.5) * 40;
      const sp = 11 + Math.random() * 9;
      return {
        x: left ? -10 : W + 10,
        y: H * 0.85,
        vx: Math.cos((ang * Math.PI) / 180) * sp,
        vy: Math.sin((ang * Math.PI) / 180) * sp,
        w: 6 + Math.random() * 6,
        h: 8 + Math.random() * 8,
        r: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 0.35,
        c: COLORS[i % COLORS.length],
        delay: Math.floor(Math.random() * 12),
      };
    });
    let frame = 0, raf = 0;
    const tick = () => {
      frame++;
      ctx.clearRect(0, 0, W, H);
      let alive = false;
      for (const b of bits) {
        if (frame < b.delay) { alive = true; continue; }
        b.vy += 0.32;
        b.vx *= 0.985;
        b.vy *= 0.985;
        b.x += b.vx;
        b.y += b.vy;
        b.r += b.vr;
        if (b.y < H + 30) alive = true;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.r);
        ctx.scale(1, Math.cos(frame * 0.12 + b.r));
        ctx.fillStyle = b.c;
        ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.restore();
      }
      if (alive && frame < 420) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] grid animate-fade place-items-center bg-stone-950/60 p-5 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="bemvindo-titulo">
      <canvas ref={canvas} className="pointer-events-none fixed inset-0 size-full" aria-hidden />
      <div className="relative w-full max-w-sm animate-pop rounded-3xl bg-white p-7 text-center shadow-2xl">
        <div className="mx-auto grid size-20 animate-glow place-items-center rounded-full bg-emerald-500">
          <svg viewBox="0 0 52 52" className="size-11" aria-hidden>
            <path d="M14 27 l8 8 l16 -18" fill="none" stroke="white" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="48" strokeDashoffset="48" className="animate-draw" />
          </svg>
        </div>
        <h2 id="bemvindo-titulo" className="mt-5 text-2xl font-extrabold tracking-tight">Seu cardápio está no ar!</h2>
        <p className="mt-2 text-stone-600">
          A <strong className="text-stone-900">{storeName}</strong> já pode receber pedidos pelo link:
        </p>
        <a href={link.href} target="_blank" className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-4 py-2 text-sm font-bold text-orange-700 ring-1 ring-orange-200">
          {link.label} <ExternalLink className="size-3.5" />
        </a>
        {trialDays > 0 && <p className="mt-4 text-sm text-stone-500">Seu teste grátis de {trialDays} dias começou agora.</p>}
        <button type="button" onClick={() => setOpen(false)} className="btn-primary mt-6 w-full py-3 text-[15px]">
          Começar
        </button>
      </div>
    </div>
  );
}
