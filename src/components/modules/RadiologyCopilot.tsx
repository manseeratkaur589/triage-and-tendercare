import { AnimatePresence, motion } from "framer-motion";
import { Mic, MicOff, RotateCcw, ScanSearch, SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Chip, GlassCard, ImagePicker, ModuleHeader, Overlay, Poly, ScanViewport, SimBadge, spring } from "@/components/common";
import { formatTemp } from "@/components/modules/VitalsBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage, type Lang, type TKey } from "@/context/LanguageContext";
import { useVitals } from "@/context/VitalsContext";
import { isLiveBackend, referSegment, transcribeAudio, type ImagePayload, type ReferResult } from "@/lib/api";
import { drawXray, type LabeledPolygon } from "@/lib/synth";
import { cn } from "@/lib/utils";

const SPEECH_LANG: Record<Lang, string> = { en: "en-US", "zh-TW": "zh-TW", hi: "hi-IN", es: "es-ES" };
const EXAMPLES: TKey[] = ["radio.ex1", "radio.ex2", "radio.ex3"];

interface Recognition {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function RadiologyCopilot() {
  const { t, lang } = useLanguage();
  const { vitals, unit, flags } = useVitals();
  const [image, setImage] = useState<(ImagePayload & { truth?: LabeledPolygon[] }) | null>(null);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ReferResult | null>(null);
  const [log, setLog] = useState<{ prompt: string; result: ReferResult }[]>([]);
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0, contrast: 100, brightness: 100 });
  const [listening, setListening] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setImage(drawXray("combined", 2, 42));
    return () => stopRef.current?.();
  }, []);

  const run = async (text: string) => {
    const q = text.trim();
    if (!q || !image || busy) return;
    setBusy(true);
    setResult(null);
    try {
      const { truth, ...payload } = image;
      const res = await referSegment(payload, q, vitals, truth);
      setResult(res);
      setLog((l) => [{ prompt: q, result: res }, ...l].slice(0, 6));
    } finally {
      setBusy(false);
    }
  };

  const toggleMic = async () => {
    if (listening) {
      stopRef.current?.();
      return;
    }
    const heard = (text: string) => {
      setPrompt(text);
      void run(text);
    };
    // With a live backend the audio goes to Whisper; otherwise the browser's own speech engine is used.
    if (isLiveBackend && navigator.mediaDevices) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const rec = new MediaRecorder(stream);
        const chunks: Blob[] = [];
        rec.ondataavailable = (e) => chunks.push(e.data);
        rec.onstop = async () => {
          stream.getTracks().forEach((tr) => tr.stop());
          setListening(false);
          const text = await transcribeAudio(new Blob(chunks, { type: rec.mimeType }));
          if (text) heard(text);
          else toast.error(t("radio.noSpeech"));
        };
        stopRef.current = () => rec.state !== "inactive" && rec.stop();
        rec.start();
        setListening(true);
        window.setTimeout(() => stopRef.current?.(), 6000);
      } catch {
        toast.error(t("radio.micDenied"));
      }
      return;
    }
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SR) {
      toast.error(t("radio.noSpeech"));
      return;
    }
    const rec = new SR();
    rec.lang = SPEECH_LANG[lang];
    rec.interimResults = false;
    rec.onresult = (e) => {
      const text = e.results[0]?.[0]?.transcript;
      if (text) heard(text);
    };
    rec.onerror = () => toast.error(t("radio.micDenied"));
    rec.onend = () => setListening(false);
    stopRef.current = () => rec.stop();
    rec.start();
    setListening(true);
  };

  const b = result?.bbox;
  return (
    <div>
      <ModuleHeader title={t("radio.title")} subtitle={t("radio.subtitle")} icon={<ScanSearch />}>
        {result && <SimBadge simulated={result.simulated} />}
      </ModuleHeader>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <GlassCard className="space-y-3">
          <ImagePicker
            camera={false}
            onImage={(img) => {
              setImage(img);
              setResult(null);
            }}
            samples={[{ label: t("radio.sample"), onPick: () => (setImage(drawXray("combined", 2, 42)), setResult(null)) }]}
          />
          {image && (
            <div
              className="mx-auto max-w-[620px] cursor-grab touch-none overflow-hidden rounded-xl bg-scan active:cursor-grabbing"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { x: e.clientX - view.x, y: e.clientY - view.y };
              }}
              onPointerMove={(e) => drag.current && setView((v) => ({ ...v, x: e.clientX - (drag.current?.x ?? 0), y: e.clientY - (drag.current?.y ?? 0) }))}
              onPointerUp={() => (drag.current = null)}
              onWheel={(e) => setView((v) => ({ ...v, zoom: Math.min(4, Math.max(1, v.zoom - e.deltaY * 0.002)) }))}
            >
              <div style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`, filter: `contrast(${view.contrast}%) brightness(${view.brightness}%)` }}>
                <ScanViewport image={image} scanning={busy} className="rounded-none">
                  <AnimatePresence>
                    {result?.found && b && (
                      <Overlay key={result.target}>
                        <Poly polygon={result.polygon} className="fill-cyan/25 stroke-cyan" />
                        <motion.rect x={b[0] * 100 - 1} y={b[1] * 100 - 1} width={b[2] * 100 + 2} height={b[3] * 100 + 2} fill="none" strokeDasharray="5 4" strokeWidth={1.5} vectorEffect="non-scaling-stroke" className="stroke-indigo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} />
                      </Overlay>
                    )}
                  </AnimatePresence>
                  {result?.found && b && result.target && (
                    <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.4 }} className="absolute -translate-y-full whitespace-nowrap rounded-t-md bg-indigo px-1.5 py-0.5 font-mono text-[10px] text-on-accent" style={{ left: `${b[0] * 100 - 1}%`, top: `${b[1] * 100 - 1}%` }}>
                      {t(`target.${result.target}`)} · {Math.round(result.confidence * 100)}%
                    </motion.div>
                  )}
                </ScanViewport>
              </div>
            </div>
          )}
          <div className="grid gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
            {(
              [
                ["zoom", 1, 4, 0.05, "radio.zoom", `${view.zoom.toFixed(1)}×`],
                ["contrast", 50, 250, 1, "radio.contrast", `${view.contrast}%`],
                ["brightness", 50, 200, 1, "radio.brightness", `${view.brightness}%`],
              ] as const
            ).map(([k, min, max, step, label, shown]) => (
              <label key={k} className="grid gap-0.5">
                <span className="flex justify-between text-muted-foreground">
                  {t(label)} <span className="font-mono text-foreground">{shown}</span>
                </span>
                <input type="range" min={min} max={max} step={step} value={view[k]} onChange={(e) => setView({ ...view, [k]: Number(e.target.value) })} className="accent-role" />
              </label>
            ))}
          </div>
          <Button variant="ghost" size="sm" onClick={() => setView({ zoom: 1, x: 0, y: 0, contrast: 100, brightness: 100 })}>
            <RotateCcw /> {t("radio.reset")}
          </Button>
        </GlassCard>

        <div className="space-y-4">
          <GlassCard>
            <h2 className="mb-2 text-sm font-semibold">{t("radio.prompt")}</h2>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void run(prompt);
              }}
            >
              <Button type="button" size="icon" variant={listening ? "coral" : "glass"} className={cn("size-11 shrink-0 rounded-full", listening && "animate-pulse")} onClick={() => void toggleMic()} aria-label={t("radio.mic")}>
                {listening ? <MicOff /> : <Mic />}
              </Button>
              <Input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={t("radio.placeholder")} className="h-11" />
              <Button type="submit" variant="role" size="icon" className="size-11 shrink-0" disabled={busy || !prompt.trim()} aria-label={t("radio.run")}>
                <SendHorizontal />
              </Button>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              {EXAMPLES.map((k) => (
                <Chip key={k} active={false} onClick={() => (setPrompt(t(k)), void run(t(k)))}>
                  “{t(k)}”
                </Chip>
              ))}
            </div>
            <div className={cn("mt-3 rounded-xl p-2.5 text-xs", flags.critical ? "bg-coral/15 text-coral" : "bg-background/40 text-muted-foreground")}>
              {t("radio.context")}: <span className="font-mono">{vitals.bpm} BPM · {formatTemp(vitals.tempC, unit)}°{unit} · SpO₂ {vitals.spo2}%</span>
            </div>
          </GlassCard>

          <GlassCard>
            <h2 className="mb-2 text-sm font-semibold">{t("radio.results")}</h2>
            {busy && <p className="text-sm text-muted-foreground">{t("common.analyzing")}</p>}
            {!busy && log.length === 0 && <p className="text-sm text-muted-foreground">{t("radio.empty")}</p>}
            <ul className="space-y-2">
              {log.map((entry, i) => (
                <li key={i} className={cn("rounded-xl border p-3 text-sm", i === 0 ? "border-role/50 bg-role/10" : "border-border")}>
                  <div className="text-muted-foreground">“{entry.prompt}”</div>
                  {entry.result.found && entry.result.target ? (
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-medium">{t(`target.${entry.result.target}`)}</span>
                      <span className="font-mono text-cyan">{Math.round(entry.result.confidence * 100)}%</span>
                    </div>
                  ) : (
                    <div className="mt-1 text-coral">{t("radio.notFound")}</div>
                  )}
                </li>
              ))}
            </ul>
            {result && <div className="mt-3 font-mono text-[11px] text-muted-foreground">{result.model}</div>}
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
