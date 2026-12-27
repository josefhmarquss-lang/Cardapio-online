"use client";

import { Loader2, LogOut, Trash2 } from "lucide-react";
import { useState } from "react";
import { api } from "../api";
import { PageHeader, Section, useToast } from "../ui";

export function AccountForm({ email, name }: { email: string; name: string }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 8) return toast("error", "A nova senha deve ter pelo menos 8 caracteres.");
    if (next !== confirm) return toast("error", "A confirmação não confere com a nova senha.");
    setBusy(true);
    try {
      await api("/api/auth/password", "POST", { current, next });
      toast("ok", "Senha alterada. Outras sessões foram desconectadas.");
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Erro.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Minha conta" />
      <div className="space-y-6">
        <Section title="Acesso">
          <p className="text-sm">
            {name && <strong className="block">{name}</strong>}
            <span className="text-stone-600">{email}</span>
          </p>
        </Section>
        <Section title="Alterar senha" description="Use pelo menos 8 caracteres. Evite senhas óbvias.">
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label">Senha atual</label>
              <input type="password" className="field" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Nova senha</label>
                <input type="password" className="field" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} />
              </div>
              <div>
                <label className="label">Confirmar nova senha</label>
                <input type="password" className="field" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
              </div>
            </div>
            <button className="btn-primary" disabled={busy}>
              {busy && <Loader2 className="size-4 animate-spin" />} Alterar senha
            </button>
          </form>
        </Section>
        <button
          className="btn-outline"
          onClick={async () => {
            await fetch("/api/auth/logout", { method: "POST" });
            window.location.href = "/admin/login";
          }}
        >
          <LogOut className="size-4" /> Sair do painel
        </button>
        <DeleteAccount />
      </div>
    </div>
  );
}

/** Exclusão da conta pelo próprio dono (LGPD). */
function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function remove(e: React.FormEvent) {
    e.preventDefault();
    if (confirm !== "EXCLUIR") return toast("error", "Digite EXCLUIR para confirmar.");
    setBusy(true);
    try {
      const data = (await api("/api/admin/account", "DELETE", { password, confirm })) as { redirect?: string };
      window.location.href = data?.redirect || "/";
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Erro.");
      setBusy(false);
    }
  }

  return (
    <Section
      title="Excluir conta"
      description="Apaga de vez a loja, o cardápio, os pedidos, as fotos e o seu acesso, e cancela a assinatura. Não dá para desfazer."
    >
      {!open ? (
        <button type="button" className="btn-outline text-red-700" onClick={() => setOpen(true)}>
          <Trash2 className="size-4" /> Quero excluir minha conta
        </button>
      ) : (
        <form onSubmit={remove} className="space-y-4">
          <div>
            <label className="label" htmlFor="del-pass">Sua senha</label>
            <input id="del-pass" type="password" className="field" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="del-confirm">Digite EXCLUIR para confirmar</label>
            <input id="del-confirm" className="field" required value={confirm} onChange={(e) => setConfirm(e.target.value.toUpperCase())} />
          </div>
          <div className="flex flex-wrap gap-3">
            <button className="btn-danger" disabled={busy || confirm !== "EXCLUIR"}>
              {busy && <Loader2 className="size-4 animate-spin" />} Excluir definitivamente
            </button>
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </Section>
  );
}
