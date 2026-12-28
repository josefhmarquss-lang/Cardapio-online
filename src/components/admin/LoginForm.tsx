"use client";

import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, MessageCircle } from "lucide-react";
import { useState } from "react";

export function LoginForm({ supportWhatsapp = "", area = "store" }: { supportWhatsapp?: string; area?: "store" | "super" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, area }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Não foi possível entrar.");
      window.location.href = data.redirect;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro de conexão.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-4">
      <div>
        <label className="label" htmlFor="email">
          E-mail
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
          <input id="email" type="email" required autoComplete="username" className="field pl-10" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@sualoja.com" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="password">
          Senha
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
          <input
            id="password"
            type={show ? "text" : "password"}
            required
            autoComplete="current-password"
            className="field px-10"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400" aria-label="Mostrar senha">
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>
      {error && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">{error}</p>}
      <button className="btn-primary w-full py-3 text-[15px]" disabled={busy}>
        {busy && <Loader2 className="size-4 animate-spin" />} Entrar
      </button>
      {area === "store" && <ForgotPassword email={email} supportWhatsapp={supportWhatsapp} />}
    </form>
  );
}

/** "Esqueci minha senha": pede nova senha ao suporte ou chama no WhatsApp. */
function ForgotPassword({ email: typed, supportWhatsapp }: { email: string; supportWhatsapp: string }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"" | "sending" | "sent">("");
  const [error, setError] = useState("");

  const waText = `Olá! Esqueci a senha do painel do meu cardápio.${(email || typed).trim() ? ` Meu e-mail de acesso é ${(email || typed).trim()}.` : ""}`;
  const waLink = supportWhatsapp ? `https://wa.me/${supportWhatsapp}?text=${encodeURIComponent(waText)}` : "";

  async function request() {
    setError("");
    setState("sending");
    try {
      const res = await fetch("/api/auth/reset-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Não foi possível enviar o pedido.");
      setState("sent");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro de conexão.");
      setState("");
    }
  }

  if (!open)
    return (
      <button
        type="button"
        className="mx-auto block text-sm font-semibold text-orange-700 hover:underline"
        onClick={() => {
          setEmail(typed);
          setOpen(true);
        }}
      >
        Esqueci minha senha
      </button>
    );

  return (
    <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 text-sm">
      <p className="flex items-center gap-2 font-bold text-stone-900">
        <KeyRound className="size-4 text-orange-600" /> Esqueceu a senha?
      </p>
      {state === "sent" ? (
        <p className="flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-emerald-900">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          Pedido enviado! O suporte vai criar uma nova senha e te mandar no WhatsApp da loja.
        </p>
      ) : (
        <>
          <p className="text-stone-600">Peça uma nova senha: o suporte cria e te manda no WhatsApp da loja.</p>
          <input
            type="email"
            className="field"
            placeholder="Seu e-mail de acesso"
            aria-label="Seu e-mail de acesso"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {error && <p className="text-xs font-medium text-red-700">{error}</p>}
          <button type="button" className="btn-primary w-full" disabled={!email.includes("@") || state === "sending"} onClick={request}>
            {state === "sending" ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />} Pedir nova senha
          </button>
        </>
      )}
      {waLink && (
        <a href={waLink} target="_blank" rel="noopener noreferrer" className="btn-outline w-full border-emerald-300 text-emerald-800 hover:bg-emerald-50">
          <MessageCircle className="size-4" /> Falar com o suporte no WhatsApp
        </a>
      )}
    </div>
  );
}
