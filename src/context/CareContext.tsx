import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Vitals } from "@/lib/clinical";
import type { CatalogItem } from "@/lib/catalog";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchDoctors, fetchPatients, fetchThread, insertMessage, insertOrder, insertPrescription, setDoctor, type Person } from "@/lib/cloud";
import { useAuthRole, type Role } from "./AuthRoleContext";
import type { TKey } from "./LanguageContext";
import { usePersistentState } from "./usePersistentState";

/** An analysed result either side can attach to the chat in one click. */
export interface ReportCard {
  type: "wound" | "pasi" | "lesion" | "vitals";
  rows: { label: TKey; value: string; tone?: "ok" | "warn" | "alert" }[];
  image?: string;
}
export interface RxItem {
  itemId: CatalogItem["id"];
  dosage?: string;
  schedule?: string;
}
export interface Prescription {
  id: string;
  at: number;
  items: RxItem[];
  note?: string;
}
export interface Order {
  id: string;
  at: number;
  itemIds: CatalogItem["id"][];
  total: number;
  rxId?: string;
}
export interface Message {
  id: string;
  at: number;
  from: Role | "system";
  text?: string;
  textKey?: TKey; // seeded demo messages follow the selected language
  audio?: string;
  card?: ReportCard;
  rxId?: string;
  alert?: Vitals;
}
interface CareState {
  messages: Message[];
  prescriptions: Prescription[];
  orders: Order[];
}

const NONE: Person[] = [];
const T0 = 1_797_000_000_000; // fixed timestamps keep server and client markup identical
const INITIAL: CareState = {
  messages: [
    { id: "seed-1", at: T0, from: "patient", textKey: "chat.seed1" },
    { id: "seed-2", at: T0 + 90_000, from: "doctor", textKey: "chat.seed2" },
  ],
  prescriptions: [],
  orders: [],
};

const EMPTY: CareState = { messages: [], prescriptions: [], orders: [] };

interface CareValue extends CareState {
  ready: boolean;
  now: number;
  /** True when signed in with a real account: data is shared between devices. */
  cloud: boolean;
  /** Whose thread is open: the signed-in patient, or the doctor's selected patient. */
  patientId: string | null;
  patients: Person[]; // doctor accounts: patients who chose this doctor
  doctors: Person[]; // patient accounts: doctors to choose from
  setActivePatient: (id: string) => void;
  chooseDoctor: (id: string) => Promise<void>;
  send: (from: Message["from"], body: Omit<Message, "id" | "at" | "from">) => void;
  prescribe: (items: RxItem[], note?: string) => void;
  placeOrder: (itemIds: CatalogItem["id"][], total: number, rxId?: string) => void;
  orderFor: (rxId: string) => Order | undefined;
}
const Ctx = createContext<CareValue | null>(null);
const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function CareProvider({ children }: { children: ReactNode }) {
  const auth = useAuthRole();
  const cloud = auth.mode === "account";
  const me = auth.uid;
  const [local, setLocal, ready] = usePersistentState<CareState>("mv.care", INITIAL);
  const [active, setActive] = usePersistentState<string | null>("mv.activePatient", null);
  const [now, setNow] = useState(T0);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 2000);
    return () => clearInterval(id);
  }, []);

  const roster = useQuery({
    queryKey: ["roster", me, auth.role],
    enabled: cloud && !!me && !!auth.role,
    queryFn: () => (auth.role === "doctor" ? fetchPatients(me ?? "") : fetchDoctors()),
    refetchInterval: 8000,
  });
  const patients = cloud && auth.role === "doctor" ? (roster.data ?? []) : NONE;
  const doctors = cloud && auth.role === "patient" ? (roster.data ?? []) : NONE;
  const patientId = !cloud ? null : auth.role === "patient" ? me : ((patients.find((p) => p.id === active) ?? patients[0])?.id ?? null);

  const thread = useQuery({
    queryKey: ["thread", patientId],
    enabled: cloud && !!patientId,
    queryFn: () => fetchThread(patientId ?? ""),
    refetchInterval: 3000,
  });
  const refetch = thread.refetch;
  const run = useCallback(
    (work: (patient: string, user: string) => Promise<void>) => {
      if (!patientId || !me) {
        toast.error("No patient selected");
        return;
      }
      work(patientId, me)
        .then(() => refetch())
        .catch((e: unknown) => toast.error(e instanceof Error ? e.message : "Could not save"));
    },
    [patientId, me, refetch],
  );

  const send = useCallback<CareValue["send"]>(
    (from, body) => {
      if (cloud) return run((p, u) => insertMessage(p, u, from, body));
      setLocal((s) => ({ ...s, messages: [...s.messages, { ...body, id: uid(), at: Date.now(), from }] }));
    },
    [cloud, run, setLocal],
  );
  const prescribe = useCallback<CareValue["prescribe"]>(
    (items, note) => {
      if (cloud) return run((p, u) => insertPrescription(p, u, items, note));
      setLocal((s) => {
        const rx: Prescription = { id: uid(), at: Date.now(), items, ...(note ? { note } : {}) };
        return {
          ...s,
          prescriptions: [...s.prescriptions, rx],
          messages: [...s.messages, { id: uid(), at: Date.now(), from: "doctor", rxId: rx.id }],
        };
      });
    },
    [cloud, run, setLocal],
  );
  const placeOrder = useCallback<CareValue["placeOrder"]>(
    (itemIds, total, rxId) => {
      if (cloud) return run((p) => insertOrder(p, itemIds, total, rxId));
      setLocal((s) => ({
        ...s,
        orders: [...s.orders, { id: uid(), at: Date.now(), itemIds, total, ...(rxId ? { rxId } : {}) }],
      }));
    },
    [cloud, run, setLocal],
  );

  const state = cloud ? (thread.data ?? EMPTY) : local;
  const { refreshAccount } = auth;
  const value = useMemo<CareValue>(
    () => ({
      ...state,
      ready,
      now,
      cloud,
      patientId,
      patients,
      doctors,
      setActivePatient: setActive,
      chooseDoctor: async (id) => {
        if (!me) return;
        await setDoctor(me, id);
        await refreshAccount();
      },
      send,
      prescribe,
      placeOrder,
      orderFor: (rxId) => state.orders.find((o) => o.rxId === rxId),
    }),
    [state, ready, now, cloud, patientId, patients, doctors, setActive, me, refreshAccount, send, prescribe, placeOrder],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCare() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCare must be used inside CareProvider");
  return v;
}
