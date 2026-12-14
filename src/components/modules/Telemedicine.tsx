import { motion } from "framer-motion";
import { Activity, MessagesSquare, Mic, Pill, SendHorizontal, Square, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { BottomSheet, GlassCard, ModuleHeader, spring } from "@/components/common";
import { CarePartner, ReportCardView, RxCard } from "@/components/modules/CareCards";
import { formatTemp } from "@/components/modules/VitalsBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuthRole } from "@/context/AuthRoleContext";
import { useCare, type Message, type RxItem } from "@/context/CareContext";
import { useLanguage } from "@/context/LanguageContext";
import { useVitals } from "@/context/VitalsContext";
import { CATALOG, money, type CatalogItem } from "@/lib/catalog";
import { cn } from "@/lib/utils";

function PrescribeDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLanguage();
  const { prescribe } = useCare();
  const [picked, setPicked] = useState<Partial<Record<CatalogItem["id"], { dosage: string; schedule: string }>>>({});
  const [note, setNote] = useState("");
  const ids = Object.keys(picked) as CatalogItem["id"][];
  const toggle = (id: CatalogItem["id"]) =>
    setPicked((p) => {
      const next = { ...p };
      if (next[id]) delete next[id];
      else next[id] = { dosage: "", schedule: "" };
      return next;
    });
  const submit = () => {
    const items: RxItem[] = ids.map((id) => {
      const d = picked[id];
      return { itemId: id, ...(d?.dosage ? { dosage: d.dosage } : {}), ...(d?.schedule ? { schedule: d.schedule } : {}) };
    });
    prescribe(items, note.trim() || undefined);
    setPicked({});
    setNote("");
    onClose();
    toast.success(t("rx.sent"));
  };
  return (
    <BottomSheet open={open} onClose={onClose} title={t("rx.issue")}>
      {(["med", "device"] as const).map((kind) => (
        <div key={kind} className="mb-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t(`rx.kind.${kind}`)}</h3>
          <div className="space-y-2">
            {CATALOG.filter((c) => c.kind === kind).map((c) => {
              const sel = picked[c.id];
              return (
                <div key={c.id} className={cn("rounded-xl border p-3 transition-colors", sel ? "border-indigo bg-indigo/10" : "border-border")}>
                  <button type="button" onClick={() => toggle(c.id)} aria-pressed={Boolean(sel)} className="flex min-h-8 w-full items-center justify-between gap-3 text-left text-sm">
                    <span className="font-medium">{t(`item.${c.id}`)}</span>
                    <span className="font-mono text-xs text-muted-foreground">{money(c.price)}</span>
                  </button>
                  {sel && kind === "med" && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <Input placeholder={t("rx.dosage")} value={sel.dosage} onChange={(e) => setPicked({ ...picked, [c.id]: { ...sel, dosage: e.target.value } })} />
                      <Input placeholder={t("rx.schedule")} value={sel.schedule} onChange={(e) => setPicked({ ...picked, [c.id]: { ...sel, schedule: e.target.value } })} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <Textarea placeholder={t("rx.note")} value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
      <Button variant="indigo" size="xl" className="mt-3 w-full" disabled={ids.length === 0} onClick={submit}>
        <Pill /> {t("rx.send", { n: ids.length })}
      </Button>
    </BottomSheet>
  );
}

function Bubble({ m }: { m: Message }) {
  const { t } = useLanguage();
  const { role } = useAuthRole();
  const { prescriptions } = useCare();
  const { unit } = useVitals();
  const rx = m.rxId ? prescriptions.find((p) => p.id === m.rxId) : undefined;
  if (m.from === "system" && m.alert) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={spring} className="mx-auto flex max-w-sm items-start gap-2 rounded-xl border border-coral bg-coral/15 p-3 text-xs text-coral">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        <div>
          <div className="font-semibold">{t("chat.alert")}</div>
          <div className="font-mono">
            {m.alert.bpm} BPM · {formatTemp(m.alert.tempC, unit)}°{unit} · SpO₂ {m.alert.spo2}%
          </div>
        </div>
      </motion.div>
    );
  }
  const mine = m.from === role;
  const text = m.textKey ? t(m.textKey) : m.text;
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={spring} className={cn("flex flex-col gap-1", mine ? "items-end" : "items-start")}>
      <span className="px-1 text-[10px] text-muted-foreground">
        {t(m.from === "doctor" ? "role.doctor" : "role.patient")} · {new Date(m.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
      </span>
      {text && <div className={cn("max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm", mine ? "rounded-br-md bg-role text-on-accent" : "rounded-bl-md bg-muted")}>{text}</div>}
      {m.audio && <audio controls src={m.audio} className="h-10 max-w-full" />}
      {m.card && <ReportCardView card={m.card} />}
      {rx && <RxCard rx={rx} />}
    </motion.div>
  );
}

export function Telemedicine() {
  const { t } = useLanguage();
  const { role } = useAuthRole();
  const { messages, send, cloud, patientId } = useCare();
  const { vitals, unit, flags } = useVitals();
  const [text, setText] = useState("");
  const [rxOpen, setRxOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const recRef = useRef<MediaRecorder | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const blocked = cloud && !patientId;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages.length]);
  useEffect(() => () => recRef.current?.stop(), []);

  if (!role) return null;
  const submit = () => {
    const body = text.trim();
    if (!body) return;
    send(role, { text: body });
    setText("");
  };
  const shareVitals = () => {
    send(role, {
      card: {
        type: "vitals",
        rows: [
          { label: "vitals.hr", value: `${vitals.bpm} BPM`, tone: flags.tachy || flags.brady ? "alert" : "ok" },
          { label: "vitals.temp", value: `${formatTemp(vitals.tempC, unit)}°${unit}`, tone: flags.fever ? "alert" : "ok" },
          { label: "vitals.spo2", value: `${vitals.spo2}%`, tone: flags.lowSpo2 ? "alert" : "ok" },
        ],
      },
    });
  };
  const toggleVoice = async () => {
    if (recording) {
      recRef.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        setRecording(false);
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" && send(role, { audio: reader.result });
        reader.readAsDataURL(new Blob(chunks, { type: rec.mimeType }));
      };
      recRef.current = rec;
      rec.start();
      setRecording(true);
      window.setTimeout(() => rec.state !== "inactive" && rec.stop(), 30_000);
    } catch {
      toast.error(t("radio.micDenied"));
    }
  };

  return (
    <div>
      <ModuleHeader title={t("chat.title")} subtitle={t(cloud ? "chat.subtitleCloud" : "chat.subtitleDemo")} icon={<MessagesSquare />} />
      <CarePartner />
      <GlassCard className="flex h-[calc(100dvh-25rem)] min-h-[420px] flex-col p-0 md:p-0">
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{t(blocked ? "chat.blocked" : "chat.empty")}</p>}
          {messages.map((m) => (
            <Bubble key={m.id} m={m} />
          ))}
          <div ref={endRef} />
        </div>
        <div className="border-t border-border p-3">
          <div className="no-scrollbar mb-2 flex gap-2 overflow-x-auto">
            <Button variant="glass" size="sm" onClick={shareVitals} disabled={blocked}>
              <Activity /> {t("chat.shareVitals")}
            </Button>
            {role === "doctor" && (
              <Button variant="indigo" size="sm" onClick={() => setRxOpen(true)} disabled={blocked}>
                <Pill /> {t("rx.issue")}
              </Button>
            )}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <Button type="button" size="icon" variant={recording ? "coral" : "glass"} className={cn("size-11 shrink-0 rounded-full", recording && "animate-pulse")} onClick={() => void toggleVoice()} disabled={blocked} aria-label={t("chat.voice")}>
              {recording ? <Square /> : <Mic />}
            </Button>
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("chat.placeholder")} className="h-11" disabled={blocked} />
            <Button type="submit" variant="role" size="icon" className="size-11 shrink-0" disabled={blocked || !text.trim()} aria-label={t("chat.send")}>
              <SendHorizontal />
            </Button>
          </form>
        </div>
      </GlassCard>
      <PrescribeDrawer open={rxOpen} onClose={() => setRxOpen(false)} />
    </div>
  );
}
