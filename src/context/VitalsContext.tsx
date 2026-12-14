import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchVitals, upsertVitals } from "@/lib/cloud";
import { vitalFlags, type Vitals } from "@/lib/clinical";
import { useAuthRole } from "./AuthRoleContext";
import { useCare } from "./CareContext";
import { useLanguage } from "./LanguageContext";
import { usePersistentState } from "./usePersistentState";

type Unit = "C" | "F";
interface VitalsValue {
  vitals: Vitals;
  setVitals: (v: Vitals) => void;
  unit: Unit;
  toggleUnit: () => void;
  /** Simulated Bluetooth wearable streaming new readings. */
  syncing: boolean;
  setSyncing: (on: boolean) => void;
  flags: ReturnType<typeof vitalFlags>;
}

const DEFAULT: Vitals = { bpm: 76, tempC: 36.8, spo2: 98 };
const Ctx = createContext<VitalsValue | null>(null);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function VitalsProvider({ children }: { children: ReactNode }) {
  const [vitals, setVitals, ready] = usePersistentState<Vitals>("mv.vitals", DEFAULT);
  const [unit, setUnit] = usePersistentState<Unit>("mv.unit", "C");
  const [syncing, setSyncing] = useState(false);
  const { role, uid } = useAuthRole();
  const { send, cloud, patientId } = useCare();
  const { t } = useLanguage();
  const flags = useMemo(() => vitalFlags(vitals), [vitals]);

  useEffect(() => {
    if (!syncing) return;
    const id = setInterval(() => {
      setVitals((v) => ({
        bpm: Math.round(clamp(v.bpm + (Math.random() - 0.5) * 6, 52, 138)),
        tempC: +clamp(v.tempC + (Math.random() - 0.48) * 0.2, 35.8, 40.2).toFixed(1),
        spo2: Math.round(clamp(v.spo2 + (Math.random() - 0.5) * 2, 88, 100)),
      }));
    }, 1500);
    return () => clearInterval(id);
  }, [syncing, setVitals]);

  // Account mode, patient: load the saved reading once, then save every change.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setLoaded(false);
    if (!cloud || role !== "patient" || !uid) return;
    let live = true;
    fetchVitals(uid)
      .then((v) => {
        if (!live) return;
        if (v) setVitals(v);
        setLoaded(true);
      })
      .catch(() => live && setLoaded(true));
    return () => {
      live = false;
    };
  }, [cloud, role, uid, setVitals]);
  useEffect(() => {
    if (!loaded || !uid) return;
    const id = setTimeout(() => void upsertVitals(uid, vitals).catch(() => {}), 700);
    return () => clearTimeout(id);
  }, [loaded, uid, vitals]);

  // Account mode, doctor: follow the selected patient's readings.
  const remote = useQuery({
    queryKey: ["vitals", patientId],
    enabled: cloud && role === "doctor" && !!patientId,
    queryFn: () => fetchVitals(patientId ?? ""),
    refetchInterval: 3000,
  });
  useEffect(() => {
    if (cloud && role === "doctor" && remote.data) setVitals(remote.data);
  }, [cloud, role, remote.data, setVitals]);

  // Patient side: the moment readings turn critical, the doctor is alerted in the chat.
  const wasCritical = useRef<boolean | null>(null);
  useEffect(() => {
    if (!ready) return;
    const prev = wasCritical.current;
    wasCritical.current = flags.critical;
    if (prev === false && flags.critical && role === "patient") {
      send("system", { alert: vitals });
      toast.error(t("vitals.alertSent"));
    }
  }, [flags.critical, ready, role, send, vitals, t]);

  const value = useMemo<VitalsValue>(
    () => ({
      vitals,
      setVitals,
      unit,
      toggleUnit: () => setUnit((u) => (u === "C" ? "F" : "C")),
      syncing,
      setSyncing,
      flags,
    }),
    [vitals, setVitals, unit, setUnit, syncing, flags],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useVitals() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useVitals must be used inside VitalsProvider");
  return v;
}
