"use client";

import { useState } from "react";
import type { StorePromo } from "@/lib/repo/promo";
import { api } from "../api";
import { Section, Toggle, useToast } from "../ui";

/** Faixa de promoção do topo do cardápio. Fica escondida até o dono ativar. */
export function PromoForm({ initial }: { initial: StorePromo }) {
  const [v, setV] = useState(initial);
  const [base, setBase] = useState(initial);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const dirty = JSON.stringify(v) !== JSON.stringify(base);
  const set = <K extends keyof StorePromo>(k: K, val: StorePromo[K]) => setV((s) => ({ ...s, [k]: val }));

  async function save() {
    setSaving(true);
    try {
      const { promo } = await api<{ promo: StorePromo }>("/api/admin/store/promo", "PUT", v);
      setBase(promo);
      setV(promo);
      toast("ok", promo.enabled ? "Promoção ativada no cardápio!" : "Promoção desativada.");
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section title="Faixa de promoção" description="Opcional. Mostra uma oferta no topo do cardápio, como “Terça: 2 pizzas por R$ 89,90”.">
      <Toggle checked={v.enabled} onChange={(on) => set("enabled", on)} label="Mostrar promoção no cardápio" description="Desligada, a faixa não aparece para os clientes." />
      {v.enabled && (
        <div className="mt-4 grid gap-4">
          <div>
            <label className="label">Título</label>
            <input className="field" maxLength={60} placeholder="2 pizzas grandes por R$ 89,90" value={v.title} onChange={(e) => set("title", e.target.value)} />
          </div>
          <div>
            <label className="label">Texto menor (opcional)</label>
            <input className="field" maxLength={120} placeholder="Toda terça-feira, no delivery e na retirada" value={v.text} onChange={(e) => set("text", e.target.value)} />
          </div>
          <div>
            <label className="label">Etiqueta (opcional)</label>
            <input className="field" maxLength={24} placeholder="PROMOÇÃO DE TERÇA" value={v.button} onChange={(e) => set("button", e.target.value)} />
          </div>
        </div>
      )}
      {(dirty || saving) && (
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn-outline" disabled={saving} onClick={() => setV(base)}>
            Desfazer
          </button>
          <button type="button" className="btn-primary" disabled={saving} onClick={save}>
            {saving ? "Salvando…" : "Salvar promoção"}
          </button>
        </div>
      )}
    </Section>
  );
}
