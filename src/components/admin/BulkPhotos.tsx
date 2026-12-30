"use client";

import { CheckCircle2, Images, Loader2, X } from "lucide-react";
import { useState } from "react";
import type { Product } from "@/lib/types";
import { shrink } from "./api";
import { matchFiles } from "./photo-match";
import { useToast } from "./ui";

type Row = { file: File; preview: string; productId: number | null; status: "pendente" | "enviando" | "ok" | "erro"; error?: string };

/** Envia várias fotos de uma vez e liga cada uma ao produto pelo nome do arquivo. */
export function BulkPhotos({ products, onDone }: { products: Product[]; onDone: (updated: { id: number; image_url: string }[]) => void }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const sorted = [...products].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

  function pick(list: FileList | null) {
    const files = [...(list ?? [])].filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic)$/i.test(f.name));
    if (!files.length) return;
    const ids = matchFiles(files.map((f) => f.name), products);
    setRows(files.map((file, i) => ({ file, preview: URL.createObjectURL(file), productId: ids[i], status: "pendente" })));
  }

  function close() {
    rows.forEach((r) => URL.revokeObjectURL(r.preview));
    setRows([]);
    setOpen(false);
  }

  async function send() {
    setBusy(true);
    const done: { id: number; image_url: string }[] = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r.productId || r.status === "ok") continue;
      setRows((rs) => rs.map((x, j) => (j === i ? { ...x, status: "enviando" } : x)));
      try {
        const blob = await shrink(r.file, 1400);
        if (blob.size > 4 * 1024 * 1024) throw new Error("Imagem muito grande (máx. 4 MB).");
        const fd = new FormData();
        fd.append("file", blob, "foto");
        fd.append("product_id", String(r.productId));
        const res = await fetch("/api/admin/products/photos", { method: "POST", body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Falha no envio.");
        done.push(data);
        setRows((rs) => rs.map((x, j) => (j === i ? { ...x, status: "ok" } : x)));
      } catch (e) {
        setRows((rs) => rs.map((x, j) => (j === i ? { ...x, status: "erro", error: e instanceof Error ? e.message : "Erro." } : x)));
      }
    }
    setBusy(false);
    if (done.length) {
      onDone(done);
      toast("ok", `${done.length} foto(s) colocada(s) nos produtos.`);
    }
  }

  const ready = rows.filter((r) => r.productId && r.status !== "ok").length;
  const used = new Map<number, number>();
  rows.forEach((r) => r.productId && used.set(r.productId, (used.get(r.productId) ?? 0) + 1));

  return (
    <>
      <button className="btn-outline" onClick={() => setOpen(true)}>
        <Images className="size-4" /> Enviar fotos em lote
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-6" onClick={() => !busy && close()}>
          <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-3xl bg-white sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 border-b border-stone-100 p-5">
              <div>
                <h2 className="text-lg font-bold">Enviar fotos em lote</h2>
                <p className="text-sm text-stone-600">
                  Dê às fotos o nome do produto (ex.: <em>calabresa.jpg</em>, <em>x-bacon.jpg</em>). A gente coloca cada uma no produto certo. Confira antes de salvar.
                </p>
              </div>
              <button className="rounded-full p-1.5 hover:bg-stone-100" onClick={close} disabled={busy} aria-label="Fechar">
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {!rows.length ? (
                <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 p-10 text-center hover:border-orange-400 hover:bg-orange-50">
                  <Images className="size-8 text-orange-600" />
                  <span className="font-semibold">Escolher fotos</span>
                  <span className="text-sm text-stone-500">Pode selecionar várias de uma vez</span>
                  <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => pick(e.target.files)} />
                </label>
              ) : (
                <ul className="space-y-2">
                  {rows.map((r, i) => (
                    <li key={i} className="flex items-center gap-3 rounded-xl border border-stone-200 p-2">
                      <img src={r.preview} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs text-stone-500">{r.file.name}</p>
                        <select
                          className="field mt-1 py-1.5 text-sm"
                          value={r.productId ?? ""}
                          disabled={busy || r.status === "ok"}
                          onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, productId: e.target.value ? Number(e.target.value) : null } : x)))}
                        >
                          <option value="">— Não usar esta foto —</option>
                          {sorted.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                        {r.productId && (used.get(r.productId) ?? 0) > 1 && <p className="mt-0.5 text-xs text-amber-700">Mais de uma foto para este produto: vale a última.</p>}
                        {!r.productId && <p className="mt-0.5 text-xs text-stone-500">Não achamos o produto pelo nome. Escolha na lista.</p>}
                        {r.status === "erro" && <p className="mt-0.5 text-xs text-red-700">{r.error}</p>}
                      </div>
                      <span className="w-6 shrink-0">
                        {r.status === "enviando" && <Loader2 className="size-5 animate-spin text-orange-600" />}
                        {r.status === "ok" && <CheckCircle2 className="size-5 text-emerald-600" />}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {rows.length > 0 && (
              <div className="flex items-center justify-between gap-3 border-t border-stone-100 p-4">
                <p className="text-sm text-stone-600">
                  {rows.filter((r) => r.productId).length} de {rows.length} foto(s) ligada(s) a um produto
                </p>
                {ready > 0 ? (
                  <button className="btn-primary" onClick={send} disabled={busy}>
                    {busy && <Loader2 className="size-4 animate-spin" />} Salvar {ready} foto(s)
                  </button>
                ) : (
                  <button className="btn-primary" onClick={close} disabled={busy}>
                    Concluir
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
