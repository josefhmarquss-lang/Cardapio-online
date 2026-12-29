"use client";

import { ChevronLeft, ChevronRight, ChevronsRight, SlidersHorizontal, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { money } from "@/lib/format";
import type { OptionGroup, Product } from "@/lib/types";
import { unitPrice } from "./cart-utils";

/**
 * Vitrine animada (plano Profissional): os destaques da loja em tela cheia,
 * um por vez. Arrasta para o lado para trocar de produto, o fundo assume a cor
 * da foto, o tamanho escolhido muda o tamanho da foto e o produto é adicionado
 * deslizando o botão.
 */
export function VitrineAnimada({
  products,
  canOrder,
  closedMessage,
  fontClass,
  onAdd,
  onCustomize,
}: {
  products: Product[];
  canOrder: boolean;
  closedMessage: string;
  fontClass: string;
  onAdd: (p: Product, optionIds: string[], qty: number, notes: string) => void;
  onCustomize: (p: Product) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [sizes, setSizes] = useState<Record<number, number>>({});
  const colors = useDominantColors(products);
  const imgRef = useRef<HTMLDivElement>(null);
  const p = products[idx];

  const sizeGroup = p ? sizeGroupOf(p) : null;
  const sizeIdx = p ? (sizes[p.id] ?? 0) : 0;
  // escolhas automáticas: o tamanho da vitrine + a 1ª opção de outros grupos obrigatórios de escolha única
  const optionIds = p ? autoOptions(p, sizeGroup, sizeIdx) : null;
  const price = p && optionIds ? unitPrice(p, optionIds) : 0;

  function go(step: 1 | -1) {
    if (products.length < 2) return;
    setDir(step);
    setIdx((i) => (i + step + products.length) % products.length);
  }

  // arrastar para o lado troca de produto
  const swipe = useRef<{ x: number; y: number } | null>(null);
  function onPointerDown(e: React.PointerEvent) {
    swipe.current = { x: e.clientX, y: e.clientY };
  }
  function onPointerUp(e: React.PointerEvent) {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(e.clientY - s.y)) go(dx < 0 ? 1 : -1);
  }

  function add() {
    if (!p) return;
    if (!optionIds) return onCustomize(p); // grupo obrigatório com várias escolhas: abre a ficha completa
    flyToCart(imgRef.current);
    onAdd(p, optionIds, 1, "");
  }

  if (!p) return null;
  const bg = colors[p.id] ?? "var(--brand)";
  const scale = sizeGroup ? 0.8 + (0.2 * sizeIdx) / Math.max(1, sizeGroup.items.length - 1) : 1;

  return (
    <section className="pt-5">
      <div
        className="relative overflow-hidden rounded-[2rem] text-white shadow-xl shadow-black/15 transition-[background-color] duration-700 ease-out"
        style={{ backgroundColor: bg }}
      >
        {/* brilho e textura */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(255,255,255,.28),transparent_60%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/45 to-transparent" />

        <div className="relative flex items-center justify-between px-5 pt-4 text-xs font-semibold uppercase tracking-wider text-white/85">
          <span className="flex items-center gap-1.5"><Sparkles className="size-3.5" /> Destaques</span>
          <span className="tabular-nums">{idx + 1} / {products.length}</span>
        </div>

        {/* foto */}
        <div
          className="relative mx-auto mt-1 grid h-64 touch-pan-y select-none place-items-center sm:h-72"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (swipe.current = null)}
        >
          <div className="absolute size-56 rounded-full bg-black/25 blur-2xl sm:size-64" style={{ transform: `translateY(18px) scale(${scale})` }} />
          <div
            ref={imgRef}
            className="relative size-56 transition-transform duration-500 ease-[cubic-bezier(.2,.9,.3,1.25)] sm:size-64"
            style={{ transform: `scale(${scale})` }}
          >
            <div key={p.id} className={dir === 1 ? "animate-vit-in-right" : "animate-vit-in-left"}>
              {p.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={p.image_url}
                  alt={p.name}
                  draggable={false}
                  className="size-56 rounded-full object-cover shadow-2xl ring-4 ring-white/25 sm:size-64"
                />
              ) : (
                <div className="grid size-56 place-items-center rounded-full bg-white/20 text-5xl font-black sm:size-64">{p.name[0]}</div>
              )}
            </div>
          </div>
          {products.length > 1 && (
            <>
              <button aria-label="Anterior" onClick={() => go(-1)} className="absolute left-3 grid size-10 place-items-center rounded-full bg-black/25 backdrop-blur transition active:scale-90">
                <ChevronLeft className="size-5" />
              </button>
              <button aria-label="Próximo" onClick={() => go(1)} className="absolute right-3 grid size-10 place-items-center rounded-full bg-black/25 backdrop-blur transition active:scale-90">
                <ChevronRight className="size-5" />
              </button>
            </>
          )}
        </div>

        {/* textos */}
        <div className="relative px-5 pb-5">
          <div key={p.id} className="animate-slide-up text-center">
            <span className={`mb-1.5 inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold backdrop-blur ${p.tag ? "" : "invisible"}`}>{p.tag || "·"}</span>
            <h3 className={`${fontClass} text-3xl font-bold leading-tight drop-shadow`}>{p.name}</h3>
            <p className="mx-auto mt-1 line-clamp-2 min-h-10 max-w-sm text-sm text-white/85">{p.description}</p>
          </div>
          <p key={`${p.id}-${price}`} className="mt-2 animate-pop text-center text-2xl font-extrabold tabular-nums drop-shadow">{money(price)}</p>

          {/* tamanhos */}
          {sizeGroup && (
            <div className="mt-3 flex justify-center gap-2">
              {sizeGroup.items.map((o, i) => (
                <button
                  key={o.id}
                  onClick={() => setSizes((s) => ({ ...s, [p.id]: i }))}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition ${i === sizeIdx ? "bg-white text-stone-900 shadow-lg" : "bg-white/15 text-white ring-1 ring-white/30"}`}
                >
                  {shortName(o.name)}
                </button>
              ))}
            </div>
          )}

          {/* pontos */}
          {products.length > 1 && (
            <div className="mt-4 flex justify-center gap-1.5">
              {products.map((x, i) => (
                <button
                  key={x.id}
                  aria-label={x.name}
                  onClick={() => { setDir(i > idx ? 1 : -1); setIdx(i); }}
                  className={`h-1.5 rounded-full transition-all duration-300 ${i === idx ? "w-6 bg-white" : "w-1.5 bg-white/45"}`}
                />
              ))}
            </div>
          )}

          <div className="mt-4">
            {canOrder ? (
              <SlideToAdd key={p.id} label={`Deslize para adicionar · ${money(price)}`} onDone={add} />
            ) : (
              <p className="rounded-full bg-black/30 py-3.5 text-center text-sm font-semibold">{closedMessage}</p>
            )}
          </div>
          <button onClick={() => onCustomize(p)} className="mx-auto mt-3 flex items-center gap-1.5 text-sm font-semibold text-white/90 underline-offset-4 hover:underline">
            <SlidersHorizontal className="size-4" /> Personalizar borda e adicionais
          </button>
        </div>
      </div>
    </section>
  );
}

/** Botão de arrastar: solte depois de 80% do caminho para adicionar. Toque/Enter também adiciona. */
function SlideToAdd({ label, onDone }: { label: string; onDone: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const start = useRef<number | null>(null);
  const [x, setX] = useState(0);
  const [done, setDone] = useState(false);
  const [dragging, setDragging] = useState(false);
  const KNOB = 52;

  function max() {
    return (track.current?.clientWidth ?? 300) - KNOB - 8;
  }
  function finish() {
    setDone(true);
    setX(max());
    onDone();
    setTimeout(() => { setDone(false); setX(0); }, 700);
  }

  return (
    <div ref={track} className="relative h-[60px] select-none overflow-hidden rounded-full bg-black/30 ring-1 ring-white/25 backdrop-blur">
      <div className="absolute inset-y-0 left-0 rounded-full bg-white/25" style={{ width: x + KNOB + 8 }} />
      <span className={`pointer-events-none absolute inset-0 grid place-items-center pl-12 text-sm font-bold transition-opacity ${x > 30 ? "opacity-40" : "opacity-100"}`}>
        {done ? "Adicionado ✓" : label}
      </span>
      <button
        aria-label="Adicionar ao carrinho"
        onClick={() => { if (!dragging && x === 0) finish(); }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); start.current = e.clientX - x; setDragging(true); }}
        onPointerMove={(e) => { if (start.current !== null) setX(Math.max(0, Math.min(max(), e.clientX - start.current))); }}
        onPointerUp={() => {
          const moved = start.current !== null && x > 4;
          start.current = null;
          setDragging(false);
          if (x > max() * 0.8) finish();
          else if (moved) setX(0);
        }}
        className={`absolute left-1 top-1 grid size-[52px] touch-none place-items-center rounded-full bg-white text-stone-900 shadow-lg ${dragging ? "" : "transition-transform duration-300"}`}
        style={{ transform: `translateX(${x}px)` }}
      >
        <ChevronsRight className="size-6" />
      </button>
    </div>
  );
}

function sizeGroupOf(p: Product): OptionGroup | null {
  return p.option_groups.find((g) => g.min === 1 && g.max === 1 && g.items.length > 1 && /tamanho|size|porç/i.test(g.name)) ?? null;
}

function autoOptions(p: Product, sizeGroup: OptionGroup | null, sizeIdx: number): string[] | null {
  const ids: string[] = [];
  for (const g of p.option_groups) {
    if (g === sizeGroup) ids.push(`${g.id}:${g.items[Math.min(sizeIdx, g.items.length - 1)].id}`);
    else if (g.min === 1 && g.max === 1 && g.items[0]) ids.push(`${g.id}:${g.items[0].id}`);
    else if (g.min > 0) return null;
  }
  return ids;
}

/** "Grande (8 fatias)" → "Grande" */
function shortName(n: string) {
  return n.replace(/\s*\(.*\)\s*$/, "");
}

/** Cor de fundo de cada produto, tirada da própria foto (mais escura, para o texto branco ler bem). */
function useDominantColors(products: Product[]) {
  const [colors, setColors] = useState<Record<number, string>>({});
  useEffect(() => {
    let alive = true;
    for (const p of products) {
      if (!p.image_url) continue;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const c = document.createElement("canvas");
          c.width = c.height = 48;
          const ctx = c.getContext("2d", { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(img, 0, 0, 48, 48); // SVG sem largura definida também funciona assim
          // só o miolo da foto (onde fica o produto)
          const d = ctx.getImageData(10, 10, 28, 28).data;
          // tom mais marcante da foto (histograma de matiz). Amarelo/bege de queijo e massa pesa menos,
          // para cada produto ganhar sua cor (vermelho do tomate, verde do manjericão...)
          const bins = new Array(24).fill(0);
          for (let i = 0; i < d.length; i += 4) {
            const mx = Math.max(d[i], d[i + 1], d[i + 2]), sat = mx - Math.min(d[i], d[i + 1], d[i + 2]);
            if (sat < 60 || mx < 60) continue;
            const h = rgbHue(d[i], d[i + 1], d[i + 2]);
            bins[Math.floor(h / 15) % 24] += sat * (h >= 30 && h < 60 ? 0.3 : 1);
          }
          const best = bins.indexOf(Math.max(...bins));
          const hue = bins[best] > 0 ? best * 15 + 7 : 24;
          // tom da foto, com saturação e brilho fixos: sempre bonito e com texto branco legível
          if (alive) setColors((s) => ({ ...s, [p.id]: `hsl(${Math.round(hue)} 58% 30%)` }));
        } catch {
          /* foto de outro domínio sem permissão: fica a cor da loja */
        }
      };
      img.src = p.image_url;
    }
    return () => { alive = false; };
  }, [products]);
  return colors;
}

function rgbHue(r: number, g: number, b: number) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (!d) return 20;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

/** Uma cópia da foto voa até a barra do carrinho. */
function flyToCart(el: HTMLElement | null) {
  if (!el || typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const img = el.querySelector("img");
  if (!img) return;
  const r = img.getBoundingClientRect();
  const ghost = img.cloneNode() as HTMLImageElement;
  Object.assign(ghost.style, {
    position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`,
    borderRadius: "9999px", objectFit: "cover", zIndex: "70", pointerEvents: "none",
  });
  document.body.appendChild(ghost);
  const tx = window.innerWidth / 2 - (r.left + r.width / 2) - Math.min(window.innerWidth, 512) / 2 + 40;
  const ty = window.innerHeight - 40 - (r.top + r.height / 2);
  ghost
    .animate(
      [
        { transform: "translate(0,0) scale(1) rotate(0deg)", opacity: 1 },
        { transform: `translate(${tx * 0.4}px, ${ty * 0.25 - 60}px) scale(.55) rotate(140deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${tx}px, ${ty}px) scale(.12) rotate(320deg)`, opacity: 0.6 },
      ],
      { duration: 750, easing: "cubic-bezier(.5,0,.4,1)" },
    )
    .finished.finally(() => ghost.remove());
}
