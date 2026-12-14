import { Link, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowUpRight, FileCheck2, FlaskConical, MessagesSquare, ScanLine, ScanSearch, ShoppingBag, type LucideIcon } from "lucide-react";
import { HologramStage } from "@/components/3d/HologramStage";
import type { HotspotId } from "@/components/3d/hotspots";
import { GlassCard, spring } from "@/components/common";
import { formatTemp } from "@/components/modules/VitalsBar";
import { useAuthRole, type Role } from "@/context/AuthRoleContext";
import { useCare } from "@/context/CareContext";
import { useLanguage, type TKey } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useVitals } from "@/context/VitalsContext";
import { vitalFlags, type Vitals } from "@/lib/clinical";
import { cn } from "@/lib/utils";

type To = "/dermatology" | "/radiology" | "/verifier" | "/lab" | "/chat" | "/store";
const HOTSPOT_ROUTE: Record<Role, Record<HotspotId, To>> = {
  doctor: { thoracic: "/radiology", dermal: "/dermatology", vascular: "/lab" },
  patient: { thoracic: "/chat", dermal: "/dermatology", vascular: "/store" },
};
const MODULES: { to: To; title: TKey; desc: TKey; icon: LucideIcon; roles: Role[] }[] = [
  { to: "/dermatology", title: "nav.dermatology", desc: "dash.m.derm", icon: ScanLine, roles: ["doctor", "patient"] },
  { to: "/radiology", title: "nav.radiology", desc: "dash.m.radio", icon: ScanSearch, roles: ["doctor"] },
  { to: "/verifier", title: "nav.verifier", desc: "dash.m.verify", icon: FileCheck2, roles: ["doctor"] },
  { to: "/lab", title: "nav.lab", desc: "dash.m.lab", icon: FlaskConical, roles: ["doctor"] },
  { to: "/chat", title: "nav.chat", desc: "dash.m.chat", icon: MessagesSquare, roles: ["doctor", "patient"] },
  { to: "/store", title: "nav.store", desc: "dash.m.store", icon: ShoppingBag, roles: ["patient"] },
];
// Demo-mode queue: the first row is the live patient, the rest are sample cases.
const DEMO_QUEUE: { id: string; name: string; vitals: Vitals; reason: TKey }[] = [
  { id: "PT-70412", name: "R. Okafor", vitals: { bpm: 112, tempC: 38.6, spo2: 93 }, reason: "queue.r.cough" },
  { id: "PT-66190", name: "M. Santos", vitals: { bpm: 84, tempC: 37.1, spo2: 97 }, reason: "queue.r.wound" },
  { id: "PT-51873", name: "L. Chen", vitals: { bpm: 72, tempC: 36.6, spo2: 99 }, reason: "queue.r.psoriasis" },
];

function TriageQueue() {
  const { t } = useLanguage();
  const { vitals, unit } = useVitals();
  const { cloud, patients, patientId, setActivePatient } = useCare();
  const rows = cloud
    ? patients.map((p) => ({ id: p.id, name: p.name, vitals: p.id === patientId ? vitals : p.vitals, reason: null as TKey | null, live: p.id === patientId }))
    : [{ id: "PT-88317", name: "A. Sharma", vitals, reason: "queue.r.live" as TKey | null, live: true }, ...DEMO_QUEUE.map((q) => ({ ...q, reason: q.reason as TKey | null, live: false }))];
  const sorted = [...rows].sort((a, b) => Number(b.vitals ? vitalFlags(b.vitals).critical : false) - Number(a.vitals ? vitalFlags(a.vitals).critical : false));
  return (
    <GlassCard>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{t("queue.title")}</h2>
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{cloud ? t("queue.yours") : t("queue.demo")}</span>
      </div>
      {sorted.length === 0 && <p className="text-sm text-muted-foreground">{t("partner.noPatients")}</p>}
      <ul className="space-y-2">
        {sorted.map((r) => {
          const critical = r.vitals ? vitalFlags(r.vitals).critical : false;
          return (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => cloud && setActivePatient(r.id)}
                className={cn("flex w-full items-center gap-3 rounded-xl border p-3 text-left text-sm transition-colors", r.live ? "border-role/60 bg-role/10" : "border-border", cloud && "hover:border-role/60")}
              >
                <span className={cn("size-2.5 shrink-0 rounded-full", critical ? "animate-pulse bg-coral" : "bg-teal")} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{r.reason ? t(r.reason) : r.live ? t("queue.r.live") : t("queue.r.assigned")}</span>
                </span>
                {r.vitals && (
                  <span className={cn("shrink-0 text-right font-mono text-[11px]", critical ? "text-coral" : "text-muted-foreground")}>
                    {r.vitals.bpm} · {formatTemp(r.vitals.tempC, unit)}° · {r.vitals.spo2}%
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </GlassCard>
  );
}

function PatientCare() {
  const { t } = useLanguage();
  const { prescriptions, orders } = useCare();
  const { flags } = useVitals();
  return (
    <GlassCard>
      <h2 className="mb-3 text-sm font-semibold">{t("dash.today")}</h2>
      <div className={cn("rounded-xl border p-3 text-sm", flags.critical ? "border-coral bg-coral/15 text-coral" : "border-teal/50 bg-teal/10")}>{flags.critical ? t("dash.vitalsAlert") : t("dash.vitalsOk")}</div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-center">
        <Link to="/store" className="rounded-xl border border-border p-3 hover:border-role/60">
          <div className="font-mono text-2xl font-semibold text-indigo">{prescriptions.length}</div>
          <div className="text-xs text-muted-foreground">{t("store.prescriptions")}</div>
        </Link>
        <Link to="/store" className="rounded-xl border border-border p-3 hover:border-role/60">
          <div className="font-mono text-2xl font-semibold text-teal">{orders.length}</div>
          <div className="text-xs text-muted-foreground">{t("store.orders")}</div>
        </Link>
      </div>
    </GlassCard>
  );
}

export function Dashboard() {
  const { t } = useLanguage();
  const { role, userId } = useAuthRole();
  const { theme } = useTheme();
  const navigate = useNavigate();
  if (!role) return null;
  const open = (id: HotspotId) => void navigate({ to: HOTSPOT_ROUTE[role][id] });

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <GlassCard className="relative overflow-hidden p-0 md:p-0">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 p-4 md:p-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-role">{t(role === "doctor" ? "dash.kickerDoctor" : "dash.kickerPatient")}</p>
          <h1 className="mt-1 text-2xl font-semibold md:text-3xl">{t("dash.hello", { name: userId ?? "" })}</h1>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">{t("dash.tapHint")}</p>
        </div>
        <HologramStage
          className="h-[480px] md:h-[620px]"
          roleKey={role + theme}
          labels={{ thoracic: t("hot.thoracic"), dermal: t("hot.dermal"), vascular: t("hot.vascular") }}
          onOpen={open}
        />
      </GlassCard>

      <div className="space-y-4">
        {role === "doctor" ? <TriageQueue /> : <PatientCare />}
        <div className="grid gap-3 sm:grid-cols-2">
          {MODULES.filter((m) => m.roles.includes(role)).map((m, i) => (
            <motion.div key={m.to} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.05 * i }}>
              <Link to={m.to} className="glass group flex h-full flex-col rounded-2xl p-4 transition-colors hover:border-role/60">
                <div className="flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-xl bg-role/15 text-role">
                    <m.icon className="size-5" />
                  </span>
                  <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-role" />
                </div>
                <div className="mt-3 font-display font-semibold">{t(m.title)}</div>
                <p className="mt-1 text-xs text-muted-foreground">{t(m.desc)}</p>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
