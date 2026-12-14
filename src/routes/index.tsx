import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowRight, Check, Stethoscope, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Chip, GlassCard, spring } from "@/components/common";
import { LanguageSwitcher, Logo, ThemeToggle } from "@/components/layout/Controls";
import { Ecg } from "@/components/modules/VitalsBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthRole, type Role } from "@/context/AuthRoleContext";
import { useLanguage, type TKey } from "@/context/LanguageContext";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const TITLE = "MedVision OS — AI clinical vision for patients and doctors";
const DESC = "One app, two portals: patients log vitals, scan wounds and order care; doctors get AI segmentation, report checks and telemedicine.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const PORTALS: { role: Role; icon: typeof Stethoscope; title: TKey; body: TKey; points: TKey[]; ring: string; text: string; variant: "teal" | "indigo" }[] = [
  { role: "patient", icon: UserRound, title: "land.patient.title", body: "land.patient.body", points: ["land.patient.p1", "land.patient.p2", "land.patient.p3"], ring: "hover:border-teal/70", text: "text-teal", variant: "teal" },
  { role: "doctor", icon: Stethoscope, title: "land.doctor.title", body: "land.doctor.body", points: ["land.doctor.p1", "land.doctor.p2", "land.doctor.p3"], ring: "hover:border-indigo/70", text: "text-indigo", variant: "indigo" },
];
const PENDING = "mv.pending";

function RolePicker({ value, onChange }: { value: Role; onChange: (r: Role) => void }) {
  const { t } = useLanguage();
  return (
    <div className="flex gap-2">
      <Chip active={value === "patient"} tone="teal" onClick={() => onChange("patient")}>
        <UserRound className="size-3.5" /> {t("role.patient")}
      </Chip>
      <Chip active={value === "doctor"} tone="indigo" onClick={() => onChange("doctor")}>
        <Stethoscope className="size-3.5" /> {t("role.doctor")}
      </Chip>
    </div>
  );
}

function AccountCard() {
  const { t } = useLanguage();
  const { needsRole, claimRole, email: signedInAs, signOut } = useAuthRole();
  const [tab, setTab] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("patient");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  // Someone who registered by email already chose a role: apply it on first sign-in.
  useEffect(() => {
    if (!needsRole) return;
    try {
      const raw = localStorage.getItem(PENDING);
      if (!raw) return;
      const p = JSON.parse(raw) as { role: Role; name: string };
      localStorage.removeItem(PENDING);
      setBusy(true);
      claimRole(p.role, p.name)
        .catch((e: unknown) => toast.error(e instanceof Error ? e.message : t("common.error")))
        .finally(() => setBusy(false));
    } catch {
      // fall back to the manual form below
    }
  }, [needsRole, claimRole, t]);

  const guard = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  };

  if (needsRole) {
    return (
      <GlassCard className="mx-auto max-w-md">
        <h2 className="text-lg font-semibold">{t("acct.finish")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("acct.finishBody", { email: signedInAs ?? "" })}</p>
        <div className="mt-4 grid gap-3">
          <Input placeholder={t("acct.name")} value={name} onChange={(e) => setName(e.target.value)} className="h-11" />
          <RolePicker value={role} onChange={setRole} />
          <Button variant={role === "doctor" ? "indigo" : "teal"} size="xl" disabled={busy || !name.trim()} onClick={() => void guard(() => claimRole(role, name))}>
            {t("acct.continue")} <ArrowRight />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void signOut()}>
            {t("nav.signOut")}
          </Button>
        </div>
      </GlassCard>
    );
  }

  const submit = () =>
    guard(async () => {
      if (tab === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return;
      }
      localStorage.setItem(PENDING, JSON.stringify({ role, name: name.trim() }));
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      if (error) throw error;
      if (!data.session) setSent(true);
    });

  return (
    <GlassCard className="mx-auto max-w-md">
      <h2 className="text-lg font-semibold">{t("acct.title")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("acct.body")}</p>
      {sent ? (
        <p className="mt-4 rounded-xl border border-teal/50 bg-teal/10 p-3 text-sm">{t("acct.checkEmail", { email })}</p>
      ) : (
        <form
          className="mt-4 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="flex gap-2">
            <Chip active={tab === "in"} onClick={() => setTab("in")}>
              {t("acct.signIn")}
            </Chip>
            <Chip active={tab === "up"} onClick={() => setTab("up")}>
              {t("acct.signUp")}
            </Chip>
          </div>
          {tab === "up" && (
            <>
              <Input placeholder={t("acct.name")} value={name} onChange={(e) => setName(e.target.value)} required className="h-11" autoComplete="name" />
              <RolePicker value={role} onChange={setRole} />
            </>
          )}
          <Input type="email" placeholder={t("acct.email")} value={email} onChange={(e) => setEmail(e.target.value)} required className="h-11" autoComplete="email" />
          <Input type="password" placeholder={t("acct.password")} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} className="h-11" autoComplete={tab === "in" ? "current-password" : "new-password"} />
          <Button type="submit" variant="default" size="xl" disabled={busy}>
            {tab === "in" ? t("acct.signIn") : t("acct.signUp")}
          </Button>
          <Button
            type="button"
            variant="glass"
            size="xl"
            disabled={busy}
            onClick={() =>
              void guard(async () => {
                const res = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
                if (res.error) throw res.error;
              })
            }
          >
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
              <path fill="currentColor" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3ZM12 22c2.7 0 5-.9 6.6-2.5l-3.2-2.5c-.9.6-2 1-3.4 1a5.9 5.9 0 0 1-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22ZM6.4 13.9a6 6 0 0 1 0-3.8V7.5H3.1a10 10 0 0 0 0 9l3.3-2.6ZM12 6c1.5 0 2.8.5 3.9 1.5l2.8-2.8A10 10 0 0 0 3.1 7.5l3.3 2.6A5.9 5.9 0 0 1 12 6Z" />
            </svg>
            {t("acct.google")}
          </Button>
        </form>
      )}
    </GlassCard>
  );
}

function Landing() {
  const { t } = useLanguage();
  const { role, ready, signIn } = useAuthRole();
  const navigate = useNavigate();
  useEffect(() => {
    if (ready && role) void navigate({ to: "/dashboard", replace: true });
  }, [ready, role, navigate]);

  return (
    <div className="canvas-bg min-h-dvh bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Logo />
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16">
        <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="pt-6 text-center md:pt-12">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-cyan">{t("land.kicker")}</p>
          <h1 className="mx-auto mt-3 max-w-3xl text-4xl font-bold leading-tight md:text-6xl">
            {t("land.title1")} <span className="text-gradient">{t("land.title2")}</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-muted-foreground">{t("land.body")}</p>
          <div className="mx-auto mt-6 max-w-md opacity-80">
            <Ecg bpm={72} className="h-10" />
          </div>
        </motion.section>

        <section className="mt-8 grid gap-4 md:grid-cols-2" aria-label={t("role.switch")}>
          {PORTALS.map((p, i) => (
            <motion.div key={p.role} initial={{ opacity: 0, x: i ? 40 : -40 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: 0.1 }} whileHover={{ y: -6 }} className={cn("glass flex flex-col rounded-3xl p-6 transition-colors md:p-8", p.ring)}>
              <div className={cn("flex items-center gap-3", p.text)}>
                <span className="grid size-12 place-items-center rounded-2xl bg-current/10">
                  <p.icon className="size-6" />
                </span>
                <h2 className="text-2xl font-semibold text-foreground">{t(p.title)}</h2>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{t(p.body)}</p>
              <ul className="mt-4 flex-1 space-y-2 text-sm">
                {p.points.map((k) => (
                  <li key={String(k)} className="flex gap-2">
                    <Check className={cn("mt-0.5 size-4 shrink-0", p.text)} /> {t(k)}
                  </li>
                ))}
              </ul>
              <Button variant={p.variant} size="xl" className="mt-6 w-full" onClick={() => signIn(p.role)}>
                {t(p.role === "doctor" ? "land.enterDoctor" : "land.enterPatient")} <ArrowRight />
              </Button>
              <p className="mt-2 text-center text-xs text-muted-foreground">{t("land.demoNote")}</p>
            </motion.div>
          ))}
        </section>

        <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.25 }} className="mt-8">
          <AccountCard />
        </motion.section>
        <p className="mx-auto mt-8 max-w-xl text-center text-xs text-muted-foreground">{t("common.disclaimer")}</p>
      </main>
    </div>
  );
}
