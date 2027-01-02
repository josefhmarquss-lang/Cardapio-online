"use client";

import { Camera, ClipboardPaste, Loader2, Sparkles, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { centsToInput, money, parseMoney } from "@/lib/format";
import { photoForReading } from "./api";
import { useToast } from "./ui";

type Size = { name: string; price_cents: number };
type Extra = { name: string; max: number; free: number; items: Size[] };
type Item = { name: string; description: string; price: string; sizes: Size[]; extras: Extra[] };
type Cat = { name: string; products: Item[] };
type Extracted = { categories: { name: string; products: { name: string; description: string; price_cents: number; sizes: Size[]; extras?: Extra[] }[] }[] };

/** Botão + janela: tira foto do cardápio de papel, a IA lê e o dono revisa antes de salvar. */
export function MenuImporter({ enabled, primary = false }: { enabled: boolean; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"" | "reading" | "saving">("");
  const [files, setFiles] = useState<File[]>([]);
  const [mode, setMode] = useState<"photo" | "text">("photo");
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<Cat[] | null>(null);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();

  if (!enabled) return null;

  const reset = () => {
    setFiles([]);
    setText("");
    setDraft(null);
    setError("");
    setBusy("");
  };

  async function read() {
    setError("");
    setBusy("reading");
    try {
      let res: Response;
      if (mode === "text") {
        res = await fetch("/api/admin/menu-import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
      } else {
        const fd = new FormData();
        for (const [i, f] of files.entries()) fd.append("files", await photoForReading(f), `pagina-${i + 1}.jpg`);
        res = await fetch("/api/admin/menu-import", { method: "POST", body: fd });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Não foi possível ler o cardápio.");
      const menu = data as Extracted;
      setDraft(
        menu.categories
          .filter((c) => c.products.length)
          .map((c) => ({
            name: c.name,
            products: c.products.map((p) => ({ name: p.name, description: p.description, price: centsToInput(p.price_cents), sizes: p.sizes, extras: p.extras ?? [] })),
          })),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro de conexão.");
    } finally {
      setBusy("");
    }
  }

  async function save() {
    if (!draft) return;
    setError("");
    setBusy("saving");
    try {
      const body = {
        categories: draft
          .filter((c) => c.name.trim() && c.products.length)
          .map((c) => ({
            name: c.name.trim(),
            products: c.products
              .filter((p) => p.name.trim())
              .map((p) => ({ name: p.name.trim(), description: p.description.trim(), price_cents: parseMoney(p.price), sizes: p.sizes, extras: p.extras })),
          })),
      };
      const res = await fetch("/api/admin/menu-import/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Não foi possível salvar.");
      toast(
        "ok",
        data.skipped
          ? `${data.created} produtos adicionados. ${data.skipped} ficaram de fora pelo limite do seu plano.`
          : `${data.created} produtos adicionados ao cardápio!`,
      );
      setTimeout(() => window.location.reload(), 900);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro de conexão.");
      setBusy("");
    }
  }

  const editItem = (ci: number, pi: number, patch: Partial<Item>) =>
    setDraft((d) => d!.map((c, i) => (i !== ci ? c : { ...c, products: c.products.map((p, j) => (j === pi ? { ...p, ...patch } : p)) })));
  const removeItem = (ci: number, pi: number) =>
    setDraft((d) => d!.map((c, i) => (i !== ci ? c : { ...c, products: c.products.filter((_, j) => j !== pi) })).filter((c) => c.products.length));
  const total = draft?.reduce((s, c) => s + c.products.length, 0) ?? 0;

  return (
    <>
      <button
        type="button"
        className={primary ? "btn-primary" : "btn-outline"}
        onClick={() => {
          reset();
          setOpen(true);
        }}
      >
        <Sparkles className="size-4" /> Importar cardápio
      </button>
      <Sheet
        open={open}
        onClose={() => !busy && setOpen(false)}
        wide
        title="Montar o cardápio automaticamente"
        footer={
          draft ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="button" className="btn-ghost" disabled={!!busy} onClick={reset}>
                Começar de novo
              </button>
              <button type="button" className="btn-primary" disabled={!!busy || !total} onClick={save}>
                {busy === "saving" && <Loader2 className="size-4 animate-spin" />} Adicionar {total} produtos
              </button>
            </div>
          ) : (
            <div className="flex justify-end">
              <button type="button" className="btn-primary" disabled={(mode === "photo" ? !files.length : text.trim().length < 10) || !!busy} onClick={read}>
                {busy === "reading" ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                {busy === "reading" ? "Lendo o cardápio… (até 1 minuto)" : "Ler cardápio"}
              </button>
            </div>
          )
        }
      >
        {error && (
          <p role="alert" className="mx-5 mt-5 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
            {error}
          </p>
        )}
        {!draft ? (
          <div className="space-y-4 p-5 text-left">
            <div role="tablist" className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1">
              {(
                [
                  ["photo", "Por foto", Camera],
                  ["text", "Colar texto", ClipboardPaste],
                ] as const
              ).map(([m, label, Icon]) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  disabled={!!busy}
                  onClick={() => setMode(m)}
                  className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold ${mode === m ? "bg-white shadow-sm" : "text-stone-500"}`}
                >
                  <Icon className="size-4" /> {label}
                </button>
              ))}
            </div>
            {mode === "text" ? (
              <>
                <p className="text-sm text-stone-600">
                  Copie o cardápio de onde ele estiver (WhatsApp, Instagram, site, bloco de notas) e cole tudo aqui de uma vez. A inteligência
                  artificial separa as categorias, os produtos e os preços para você revisar.
                </p>
                <textarea
                  aria-label="Texto do cardápio"
                  rows={12}
                  maxLength={20000}
                  className="field font-mono text-sm"
                  placeholder={"Ex.:\nLANCHES\nX-Burguer – pão, carne, queijo … R$ 18,00\nX-Tudo R$ 25\n\nBEBIDAS\nCoca lata 6,00"}
                  value={text}
                  disabled={!!busy}
                  onChange={(e) => setText(e.target.value)}
                />
                <p className="text-right text-xs text-stone-400">{text.length.toLocaleString("pt-BR")} / 20.000</p>
              </>
            ) : (
            <>
            <p className="text-sm text-stone-600">
              Tire foto do seu cardápio impresso (ou envie as imagens dele). Pode mandar todas as páginas de uma vez: a inteligência artificial lê
              os nomes, descrições e preços e separa tudo por categoria para você revisar.
            </p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-stone-500">
              <li>Uma foto por página, de frente, com boa luz e sem cortar as bordas.</li>
              <li>Até 10 fotos por vez (dá para escolher várias de uma vez na galeria).</li>
            </ul>
            <input
              ref={input}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => setFiles((f) => [...f, ...Array.from(e.target.files || [])].slice(0, 10))}
            />
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={!!busy}
              className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 p-8 text-stone-600 hover:border-orange-400 hover:bg-orange-50"
            >
              <Camera className="size-8" aria-hidden="true" />
              <span className="font-semibold">{files.length ? "Adicionar mais fotos" : "Tirar foto ou escolher imagens"}</span>
            </button>
            {files.length > 0 && (
              <ul className="space-y-2 text-sm">
                {files.map((f, i) => (
                  <li key={i} className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2">
                    <span className="truncate">{f.name || `Foto ${i + 1}`}</span>
                    <button type="button" aria-label={`Remover ${f.name || `foto ${i + 1}`}`} disabled={!!busy} onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))}>
                      <Trash2 className="size-4 text-stone-400" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            </>
            )}
          </div>
        ) : (
          <div className="space-y-6 p-5 text-left">
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              Confira nomes e preços antes de salvar: a leitura pode errar em fotos difíceis. Produtos com tamanhos viram uma opção “Tamanho”.
            </p>
            {draft.map((c, ci) => (
              <section key={ci}>
                <input
                  aria-label="Nome da categoria"
                  className="field mb-3 font-bold"
                  value={c.name}
                  onChange={(e) => setDraft((d) => d!.map((x, i) => (i === ci ? { ...x, name: e.target.value } : x)))}
                />
                <ul className="space-y-3">
                  {c.products.map((p, pi) => (
                    <li key={pi} className="rounded-xl border border-stone-200 p-3">
                      <div className="flex gap-2">
                        <input aria-label="Nome do produto" className="field flex-1" value={p.name} onChange={(e) => editItem(ci, pi, { name: e.target.value })} />
                        {!p.sizes.length && (
                          <input
                            aria-label="Preço"
                            inputMode="decimal"
                            className="field w-28"
                            value={p.price}
                            onChange={(e) => editItem(ci, pi, { price: e.target.value })}
                          />
                        )}
                        <button type="button" aria-label={`Remover ${p.name}`} className="px-1 text-stone-400 hover:text-red-600" onClick={() => removeItem(ci, pi)}>
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                      <textarea
                        aria-label="Descrição"
                        rows={2}
                        className="field mt-2 text-sm"
                        placeholder="Descrição (opcional)"
                        value={p.description}
                        onChange={(e) => editItem(ci, pi, { description: e.target.value })}
                      />
                      {p.sizes.length > 0 && (
                        <p className="mt-2 text-xs text-stone-600">
                          Tamanhos: {p.sizes.map((s) => `${s.name} ${money(s.price_cents)}`).join(" · ")}
                        </p>
                      )}
                      {p.extras.map((g, gi) => (
                        <p key={gi} className="mt-1 text-xs text-stone-600">
                          {g.name}
                          {g.free > 0 ? ` (${g.free} inclusos)` : ""}: {g.items.map((s) => (s.price_cents ? `${s.name} +${money(s.price_cents)}` : s.name)).join(" · ")}
                        </p>
                      ))}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Sheet>
    </>
  );
}
