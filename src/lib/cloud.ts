// Account mode: everything a signed-in patient or doctor shares between devices.
// Uses the browser client, so the database's access rules decide what each
// person can read or write (a patient's thread is visible only to that patient
// and the doctor they chose).
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { Message, Order, Prescription, RxItem } from "@/context/CareContext";
import type { Role } from "@/context/AuthRoleContext";
import type { CatalogItem } from "./catalog";
import type { Vitals } from "./clinical";

const must = <T>(res: { data: T; error: { message: string } | null }): NonNullable<T> => {
  if (res.error) throw new Error(res.error.message);
  if (res.data == null) throw new Error("No data returned");
  return res.data;
};
/** Like must(), for single-row lookups where "no row" is a valid answer. */
const maybe = <T>(res: { data: T; error: { message: string } | null }): T => {
  if (res.error) throw new Error(res.error.message);
  return res.data;
};
type JsonValue = NonNullable<Json>;

export interface Account {
  role: Role | null;
  name: string;
  doctorId: string | null;
}
export interface Person {
  id: string;
  name: string;
  vitals?: Vitals;
}

export async function fetchAccount(uid: string): Promise<Account> {
  const [roles, profile] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", uid).limit(1),
    supabase.from("profiles").select("display_name, doctor_id").eq("id", uid).maybeSingle(),
  ]);
  const p = maybe(profile);
  return { role: must(roles)[0]?.role ?? null, name: p?.display_name ?? "", doctorId: p?.doctor_id ?? null };
}

export async function claimRole(role: Role, name: string) {
  maybe(await supabase.rpc("claim_role", { _role: role, _name: name }));
}

export async function fetchDoctors(): Promise<Person[]> {
  const ids = must(await supabase.rpc("doctor_ids"));
  if (!ids.length) return [];
  const rows = must(await supabase.from("profiles").select("id, display_name").in("id", ids));
  return rows.map((r) => ({ id: r.id, name: r.display_name }));
}

export async function fetchPatients(doctorId: string): Promise<Person[]> {
  const rows = must(await supabase.from("profiles").select("id, display_name").eq("doctor_id", doctorId));
  if (!rows.length) return [];
  const vitals = must(await supabase.from("vitals").select("patient_id, bpm, temp_c, spo2").in("patient_id", rows.map((r) => r.id)));
  return rows.map((r) => {
    const v = vitals.find((x) => x.patient_id === r.id);
    return { id: r.id, name: r.display_name, ...(v ? { vitals: { bpm: v.bpm, tempC: Number(v.temp_c), spo2: v.spo2 } } : {}) };
  });
}

export async function setDoctor(uid: string, doctorId: string) {
  must(await supabase.from("profiles").update({ doctor_id: doctorId }).eq("id", uid).select("id"));
}

export async function fetchThread(patientId: string) {
  const [m, p, o] = await Promise.all([
    supabase.from("messages").select("id, sender_role, body, created_at").eq("patient_id", patientId).order("created_at").limit(500),
    supabase.from("prescriptions").select("id, items, note, created_at").eq("patient_id", patientId).order("created_at").limit(200),
    supabase.from("orders").select("id, item_ids, total, prescription_id, created_at").eq("patient_id", patientId).order("created_at").limit(200),
  ]);
  const messages: Message[] = must(m).map((r) => ({
    ...(r.body as unknown as Omit<Message, "id" | "at" | "from">),
    id: r.id,
    at: Date.parse(r.created_at),
    from: r.sender_role as Message["from"],
  }));
  const prescriptions: Prescription[] = must(p).map((r) => ({
    id: r.id,
    at: Date.parse(r.created_at),
    items: r.items as unknown as RxItem[],
    ...(r.note ? { note: r.note } : {}),
  }));
  const orders: Order[] = must(o).map((r) => ({
    id: r.id,
    at: Date.parse(r.created_at),
    itemIds: r.item_ids as unknown as CatalogItem["id"][],
    total: Number(r.total),
    ...(r.prescription_id ? { rxId: r.prescription_id } : {}),
  }));
  return { messages, prescriptions, orders };
}

export async function insertMessage(patientId: string, senderId: string, from: Message["from"], body: Omit<Message, "id" | "at" | "from">) {
  must(await supabase.from("messages").insert({ patient_id: patientId, sender_id: senderId, sender_role: from, body: body as unknown as JsonValue }).select("id"));
}

export async function insertPrescription(patientId: string, doctorId: string, items: RxItem[], note?: string) {
  const rx = must(
    await supabase
      .from("prescriptions")
      .insert({ patient_id: patientId, doctor_id: doctorId, items: items as unknown as JsonValue, note: note ?? null })
      .select("id")
      .single(),
  );
  await insertMessage(patientId, doctorId, "doctor", { rxId: rx.id });
}

export async function insertOrder(patientId: string, itemIds: string[], total: number, rxId?: string) {
  must(await supabase.from("orders").insert({ patient_id: patientId, item_ids: itemIds as unknown as JsonValue, total, prescription_id: rxId ?? null }).select("id"));
}

export async function fetchVitals(patientId: string): Promise<Vitals | null> {
  const v = maybe(await supabase.from("vitals").select("bpm, temp_c, spo2").eq("patient_id", patientId).maybeSingle());
  return v ? { bpm: v.bpm, tempC: Number(v.temp_c), spo2: v.spo2 } : null;
}

export async function upsertVitals(patientId: string, v: Vitals) {
  must(await supabase.from("vitals").upsert({ patient_id: patientId, bpm: v.bpm, temp_c: v.tempC, spo2: v.spo2, updated_at: new Date().toISOString() }).select("patient_id"));
}
