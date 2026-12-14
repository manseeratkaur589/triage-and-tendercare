import { motion } from "framer-motion";
import { Bluetooth, Droplets, Heart, PencilLine, Radio, Thermometer, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { BottomSheet } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthRole } from "@/context/AuthRoleContext";
import { useLanguage } from "@/context/LanguageContext";
import { useVitals } from "@/context/VitalsContext";
import { cToF, fToC } from "@/lib/clinical";
import { cn } from "@/lib/utils";

const BEAT = "l6 0l2-3l2 3l3 0l1.5 4l2.5-22l3 26l2-8l4 0l3-5l3 5l8 0"; // 40 units wide, returns to baseline

/** ECG trace that scrolls exactly one beat per heartbeat at the given BPM. */
export function Ecg({ bpm, alert, className }: { bpm: number; alert?: boolean; className?: string }) {
  const safe = Math.max(30, bpm);
  return (
    <svg viewBox="0 0 120 32" preserveAspectRatio="none" className={cn("h-8 w-full overflow-hidden", className)} aria-hidden>
      <motion.path
        key={safe}
        d={`M0 20${BEAT.repeat(5)}`}
        fill="none"
        strokeWidth={1.6}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        className={alert ? "stroke-coral" : "stroke-teal"}
        animate={{ x: [0, -40] }}
        transition={{ duration: 60 / safe, repeat: Infinity, ease: "linear" }}
      />
    </svg>
  );
}

export function formatTemp(tempC: number, unit: "C" | "F") {
  return unit === "C" ? tempC.toFixed(1) : cToF(tempC).toFixed(1);
}

export function VitalsBar() {
  const { vitals, setVitals, unit, toggleUnit, syncing, setSyncing, flags } = useVitals();
  const { role, userId } = useAuthRole();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ bpm: "", temp: "", spo2: "" });
  const hrAlert = flags.tachy || flags.brady;

  const openSheet = () => {
    setDraft({ bpm: String(vitals.bpm), temp: formatTemp(vitals.tempC, unit), spo2: String(vitals.spo2) });
    setOpen(true);
  };
  const save = () => {
    const bpm = Number(draft.bpm);
    const temp = Number(draft.temp);
    const spo2 = Number(draft.spo2);
    if (![bpm, temp, spo2].every(Number.isFinite)) return;
    setVitals({
      bpm: Math.round(Math.min(220, Math.max(25, bpm))),
      tempC: +Math.min(43, Math.max(33, unit === "C" ? temp : fToC(temp))).toFixed(1),
      spo2: Math.round(Math.min(100, Math.max(60, spo2))),
    });
    setOpen(false);
  };

  return (
    <section aria-label={t("vitals.title")} className="glass rounded-2xl p-2.5 md:p-3">
      <div className="grid grid-cols-3 gap-2 md:gap-3">
        <div className="min-w-0 rounded-xl bg-background/40 px-2.5 py-2">
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <motion.span animate={{ scale: [1, 1.3, 1] }} transition={{ duration: 60 / Math.max(30, vitals.bpm), repeat: Infinity }}>
              <Heart className={cn("size-3.5", hrAlert ? "fill-coral text-coral" : "fill-teal text-teal")} />
            </motion.span>
            <span className="truncate">{t("vitals.hr")}</span>
          </div>
          <div className="flex items-end gap-2">
            <span className={cn("font-mono text-xl font-semibold md:text-2xl", hrAlert && "text-coral")}>{vitals.bpm}</span>
            <span className="pb-1 text-[10px] text-muted-foreground">BPM</span>
          </div>
          <Ecg bpm={vitals.bpm} alert={hrAlert} className="h-5 md:h-7" />
        </div>

        <div className={cn("min-w-0 rounded-xl px-2.5 py-2", flags.fever ? "bg-coral/15 ring-1 ring-coral/50" : "bg-background/40")}>
          <div className="flex items-center justify-between gap-1 text-[11px] text-muted-foreground">
            <span className="flex min-w-0 items-center gap-1.5">
              <Thermometer className={cn("size-3.5 shrink-0", flags.fever ? "text-coral" : "text-teal")} />
              <span className="truncate">{t("vitals.temp")}</span>
            </span>
            <button type="button" onClick={toggleUnit} aria-label={t("vitals.toggleUnit")} className="rounded-md border border-border px-1.5 font-mono text-[10px] text-foreground hover:border-role">
              °{unit === "C" ? "C" : "F"}→°{unit === "C" ? "F" : "C"}
            </button>
          </div>
          <div className="flex items-end gap-1">
            <span className={cn("font-mono text-xl font-semibold md:text-2xl", flags.fever && "text-coral")}>{formatTemp(vitals.tempC, unit)}</span>
            <span className="pb-1 text-[10px] text-muted-foreground">°{unit}</span>
          </div>
          {flags.fever ? (
            <motion.span initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mt-1 inline-flex items-center gap-1 rounded-full bg-coral px-2 py-0.5 text-[10px] font-semibold text-on-accent">
              <TriangleAlert className="size-3" /> {t("vitals.fever")}
            </motion.span>
          ) : (
            <span className="mt-1 inline-block text-[10px] text-teal">{t("vitals.normal")}</span>
          )}
        </div>

        <div className={cn("min-w-0 rounded-xl px-2.5 py-2", flags.lowSpo2 ? "bg-coral/15 ring-1 ring-coral/50" : "bg-background/40")}>
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Droplets className={cn("size-3.5", flags.lowSpo2 ? "text-coral" : "text-cyan")} />
            <span className="truncate">{t("vitals.spo2")}</span>
          </div>
          <div className="flex items-end gap-1">
            <span className={cn("font-mono text-xl font-semibold md:text-2xl", flags.lowSpo2 && "text-coral")}>{vitals.spo2}</span>
            <span className="pb-1 text-[10px] text-muted-foreground">%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <motion.div className={cn("h-full rounded-full", flags.lowSpo2 ? "bg-coral" : "bg-cyan")} animate={{ width: `${Math.max(0, (vitals.spo2 - 80) * 5)}%` }} />
          </div>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        {role === "patient" ? (
          <>
            <Button size="sm" variant="glass" onClick={openSheet}>
              <PencilLine /> {t("vitals.log")}
            </Button>
            <Button size="sm" variant={syncing ? "teal" : "glass"} onClick={() => setSyncing(!syncing)}>
              <Bluetooth /> {syncing ? t("vitals.syncOn") : t("vitals.sync")}
            </Button>
            <span className="text-muted-foreground">{flags.critical ? t("vitals.doctorAlerted") : t("vitals.autoAlert")}</span>
          </>
        ) : (
          <span className="flex items-center gap-2 text-muted-foreground">
            <Radio className="size-3.5 animate-pulse text-indigo" />
            {t("vitals.streaming", { id: "PT-88317" })}
          </span>
        )}
        <span className="ml-auto hidden font-mono text-[10px] text-muted-foreground md:inline">{userId}</span>
      </div>

      <BottomSheet open={open} onClose={() => setOpen(false)} title={t("vitals.log")}>
        <div className="grid gap-3">
          {(
            [
              ["bpm", `${t("vitals.hr")} (BPM)`],
              ["temp", `${t("vitals.temp")} (°${unit})`],
              ["spo2", `${t("vitals.spo2")} (%)`],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="grid gap-1 text-sm">
              <span className="text-muted-foreground">{label}</span>
              <Input inputMode="decimal" className="h-12 font-mono text-lg" value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
            </label>
          ))}
          <Button variant="role" size="xl" onClick={save}>
            {t("common.save")}
          </Button>
        </div>
      </BottomSheet>
    </section>
  );
}
