"use client";
import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { isSupabase } from "@/lib/supabase/config";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { Button } from "./ui/Button";
import { Section } from "./ui/misc";

/** Signed-in account + sign out. Hidden in local single-user mode. */
export function AccountSection() {
  const [email, setEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (isSupabase()) supabaseBrowser().auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);
  if (!isSupabase()) return null;
  return (
    <Section title="Account">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface p-5">
        <p className="text-sm">Signed in as <strong className="font-medium">{email ?? "…"}</strong></p>
        <Button variant="outline" loading={busy} onClick={async () => { setBusy(true); await supabaseBrowser().auth.signOut(); window.location.assign("/login"); }}>
          <LogOut className="size-4" /> Sign out
        </Button>
      </div>
    </Section>
  );
}
