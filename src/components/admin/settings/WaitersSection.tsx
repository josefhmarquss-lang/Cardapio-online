"use client";

import { Copy, Trash2, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { publicOrigin } from "@/lib/public-url";
import { api } from "../api";
import { Section, useToast } from "../ui";

type Waiter = { id: number; name: string };

/** Garçons com login próprio: entram no app do garçom com nome e PIN, sem acesso ao painel. */
export function WaitersSection({ slug }: { slug: string }) {
  const [list, setList] = useState<Waiter[]>([]);
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState("");
  const toast = useToast();

  useEffect(() => {
    setLink(`${publicOrigin()}/garcom/${slug}`);
    api<{ waiters: Waiter[] }>("/api/admin/waiters").then((d) => setList(d.waiters)).catch(() => {});
  }, [slug]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { waiter } = await api<{ waiter: Waiter }>("/api/admin/waiters", "POST", { name, pin });
      setList((l) => [...l, waiter].sort((a, b) => a.name.localeCompare(b.name)));
      toast("ok", `${waiter.name} cadastrado. PIN: ${pin}`);
      setName("");
      setPin("");
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(w: Waiter) {
    if (!confirm(`Remover o acesso de ${w.name}?`)) return;
    await api("/api/admin/waiters", "DELETE", { id: w.id }).catch(() => {});
    setList((l) => l.filter((x) => x.id !== w.id));
  }

  return (
    <Section title="Garçons" description="Cada garçom entra no app do garçom com o próprio nome e PIN. Ele só vê as mesas, sem acesso ao resto do painel.">
      <div className="rounded-2xl bg-orange-50 p-4 text-sm">
        <p className="font-bold text-orange-900">Link do app do garçom</p>
        <p className="mt-0.5 text-orange-900/80">Mande para o garçom abrir no celular e instalar (Adicionar à tela inicial).</p>
        <div className="mt-2 flex gap-2">
          <input readOnly value={link} className="field flex-1 bg-white text-sm" onFocus={(e) => e.target.select()} />
          <button
            type="button"
            className="btn-outline bg-white"
            onClick={() => navigator.clipboard?.writeText(link).then(() => toast("ok", "Link copiado!"))}
          >
            <Copy className="size-4" /> Copiar
          </button>
        </div>
      </div>

      {list.length > 0 && (
        <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200">
          {list.map((w) => (
            <li key={w.id} className="flex items-center justify-between px-4 py-3">
              <span className="font-semibold">{w.name}</span>
              <button type="button" onClick={() => remove(w)} className="btn-ghost px-2 py-1.5 text-red-600" aria-label={`Remover ${w.name}`}>
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} className="grid gap-3 sm:grid-cols-[1fr_9rem_auto] sm:items-end">
        <div>
          <label className="label">Nome do garçom</label>
          <input className="field" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Carlos" />
        </div>
        <div>
          <label className="label">PIN (4 a 6 números)</label>
          <input className="field tracking-widest" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} placeholder="1234" />
        </div>
        <button className="btn-primary" disabled={busy || name.trim().length < 2 || pin.length < 4}>
          <UserPlus className="size-4" /> Cadastrar
        </button>
      </form>
    </Section>
  );
}
