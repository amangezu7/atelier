"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { isSupabase } from "@/lib/supabase/config";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { Button, LinkButton } from "@/components/ui/Button";
import { Field, inputCls } from "@/components/ui/Field";
import { Segmented } from "@/components/wardrobe/ItemForm";

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}

function Login() {
  const params = useSearchParams();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "info"; text: string } | null>(params.get("error") ? { kind: "error", text: "That sign-in link is invalid or expired. Try again." } : null);

  if (!isSupabase())
    return (
      <Shell>
        <p className="text-sm text-muted">This app is running in local single-user mode, so there&apos;s nothing to sign in to.</p>
        <LinkButton href="/" variant="primary" className="mt-6">Open wardrobe</LinkButton>
      </Shell>
    );

  const next = params.get("next");
  const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const sb = supabaseBrowser();
    try {
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.assign(dest);
        return;
      }
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(dest)}` } });
      if (error) throw error;
      if (data.session) window.location.assign(dest);
      else setMsg({ kind: "info", text: "Check your inbox to confirm your email, then come back and sign in." });
    } catch (err) {
      setMsg({ kind: "error", text: err instanceof Error ? err.message : "Sign-in failed" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell>
      <Segmented value={mode} onChange={(m) => { setMode(m); setMsg(null); }} options={[{ value: "signin", label: "Sign in" }, { value: "signup", label: "Create account" }]} />
      <form onSubmit={submit} className="mt-6 grid gap-4">
        <Field label="Email">
          <input className={inputCls} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" hint={mode === "signup" ? "At least 8 characters." : undefined}>
          <input className={inputCls} type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} required minLength={mode === "signup" ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {msg && <p className={msg.kind === "error" ? "rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger" : "rounded-xl bg-good/10 px-3 py-2 text-sm text-good"} role={msg.kind === "error" ? "alert" : "status"}>{msg.text}</p>}
        <Button type="submit" variant="primary" size="lg" loading={busy}>{mode === "signin" ? "Sign in" : "Create account"}</Button>
      </form>
      {mode === "signup" && <p className="mt-4 text-xs text-muted">New accounts start with the sample wardrobe so you can explore. Remove it any time in Settings.</p>}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[80dvh] max-w-sm flex-col justify-center">
      <h1 className="font-display text-5xl leading-none">Atelier</h1>
      <p className="mt-2 mb-8 text-sm text-muted">Your wardrobe, considered.</p>
      {children}
    </div>
  );
}
