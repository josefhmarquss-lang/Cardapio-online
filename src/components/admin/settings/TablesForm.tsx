"use client";

import { Printer, QrCode } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { storeUrl } from "@/lib/public-url";
import type { Store } from "@/lib/types";
import { PageHeader, SaveBar, Section, Toggle } from "../ui";
import { useStoreForm } from "./useStoreForm";
import { WaitersSection } from "./WaitersSection";

const FIELDS = ["tables_enabled", "tables_count"] as const;

/** Pedido na mesa: o cliente lê o QR Code da mesa e o pedido chega no painel com o número dela. */
export function TablesForm({ store }: { store: Store }) {
  const f = useStoreForm(store, FIELDS);
  const v = f.values;
  const [codes, setCodes] = useState<string[]>([]);
  const saved = store.tables_enabled && !f.dirty;
  const count = store.tables_count;

  useEffect(() => {
    if (!saved) return;
    let alive = true;
    Promise.all(
      Array.from({ length: count }, (_, i) => QRCode.toDataURL(storeUrl(store.slug, `?mesa=${i + 1}`), { margin: 1, width: 360, errorCorrectionLevel: "M" })),
    ).then((list) => alive && setCodes(list));
    return () => {
      alive = false;
    };
  }, [saved, count, store.slug]);

  function print() {
    const w = window.open("", "_blank");
    if (!w) return;
    const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    const cards = codes
      .map(
        (src, i) => `<div class="c"><p class="s">${esc(store.name)}</p><p class="m">MESA ${i + 1}</p><img src="${src}"><p class="h">Aponte a câmera do celular<br>para ver o cardápio e pedir</p></div>`,
      )
      .join("");
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>QR Codes das mesas</title><style>
      @page{margin:10mm}body{font-family:system-ui,sans-serif;margin:0}
      .g{display:grid;grid-template-columns:repeat(2,1fr);gap:8mm}
      .c{border:2px dashed #bbb;border-radius:6mm;padding:6mm;text-align:center;break-inside:avoid}
      .s{margin:0;font-size:13px;color:#555}.m{margin:2mm 0;font-size:30px;font-weight:800}
      img{width:55mm;height:55mm}.h{margin:2mm 0 0;font-size:12px;color:#444}
      </style></head><body><div class="g">${cards}</div><script>window.onload=()=>{window.print()}</script></body></html>`);
    w.document.close();
  }

  return (
    <div>
      <PageHeader title="Mesas e QR Code" description="Pedido no salão: o cliente lê o QR Code da mesa, escolhe no cardápio e o pedido chega aqui com o número da mesa." />
      <div className="space-y-6">
        <Section title="Pedido na mesa">
          <Toggle
            checked={v.tables_enabled}
            onChange={(x) => f.set("tables_enabled", x)}
            label="Aceitar pedidos pela mesa"
            description="O cliente não precisa informar endereço nem telefone. O pedido chega no painel com a etiqueta da mesa."
          />
          {v.tables_enabled && (
            <div className="max-w-xs">
              <label className="label">Quantas mesas você tem?</label>
              <input
                className="field"
                type="number"
                inputMode="numeric"
                min={1}
                max={200}
                value={v.tables_count}
                onChange={(e) => f.set("tables_count", Math.max(1, Math.min(200, Number(e.target.value) || 1)))}
              />
            </div>
          )}
        </Section>

        {saved && (
          <Section
            title="QR Codes para imprimir"
            description="Imprima, recorte e cole em cada mesa. Cada código já abre o cardápio marcando a mesa certa."
            actions={
              <button type="button" onClick={print} disabled={codes.length < count} className="btn-primary">
                <Printer className="size-4" /> Imprimir todos
              </button>
            }
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: count }, (_, i) => (
                <div key={i} className="rounded-2xl border border-stone-200 p-3 text-center">
                  <p className="text-xs text-stone-500">{store.name}</p>
                  <p className="text-lg font-extrabold">Mesa {i + 1}</p>
                  {codes[i] ? (
                    <img src={codes[i]} alt={`QR Code da mesa ${i + 1}`} className="mx-auto mt-1 aspect-square w-full max-w-36" />
                  ) : (
                    <div className="mx-auto mt-1 grid aspect-square w-full max-w-36 place-items-center rounded-xl bg-stone-100">
                      <QrCode className="size-8 text-stone-300" />
                    </div>
                  )}
                  <a href={storeUrl(store.slug, `?mesa=${i + 1}`)} target="_blank" className="mt-1 block text-xs font-semibold text-orange-600 underline">
                    Testar
                  </a>
                </div>
              ))}
            </div>
          </Section>
        )}
        {v.tables_enabled && !saved && <p className="text-sm text-stone-500">Salve para gerar os QR Codes.</p>}
        {saved && <WaitersSection slug={store.slug} />}
        {saved && (
          <a href="/admin/garcom" className="card flex items-center justify-between p-5 hover:ring-stone-300">
            <span>
              <span className="block font-bold">App do garçom</span>
              <span className="text-sm text-stone-500">Lance pedidos nas mesas pelo celular e feche a conta.</span>
            </span>
            <span className="btn-outline">Abrir</span>
          </a>
        )}
      </div>
      <SaveBar dirty={f.dirty} saving={f.saving} onSave={() => f.save()} onReset={f.reset} />
    </div>
  );
}
