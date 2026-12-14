import { AnimatePresence } from "framer-motion";
import { Flame, Layers, Ruler, ScanLine, Send } from "lucide-react";
import { useRef, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { Chip, GlassCard, HeatLayer, ImagePicker, Meter, ModuleHeader, Overlay, Poly, ScanViewport, SimBadge, Stat, thumbnail } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useAuthRole } from "@/context/AuthRoleContext";
import { useCare, type ReportCard } from "@/context/CareContext";
import { useLanguage } from "@/context/LanguageContext";
import { analyzeLesion, scorePasi, segmentWound, type ImagePayload, type LesionResult, type PasiResult, type WoundResult } from "@/lib/api";
import { areaCm2FromCoin, pasiSeverity, pasiTotal, PASI_WEIGHTS, type PasiInput, type PasiRegion } from "@/lib/clinical";
import { drawLesion, drawPsoriasis, drawWound, type CoinRing, type LabeledPolygon } from "@/lib/synth";
import { cn } from "@/lib/utils";

type Mode = "wound" | "pasi" | "lesion";
type Result = { mode: "wound"; r: WoundResult } | { mode: "pasi"; r: PasiResult } | { mode: "lesion"; r: LesionResult };
const COINS = [
  { id: "hk1", mm: 25.5 },
  { id: "inr5", mm: 23 },
  { id: "eur1", mm: 23.25 },
  { id: "usd25", mm: 24.26 },
] as const;
const TISSUE = {
  necrotic: { fill: "fill-coral/45 stroke-coral", bar: "bg-coral" },
  slough: { fill: "fill-amber/40 stroke-amber", bar: "bg-amber" },
  granulation: { fill: "fill-teal/30 stroke-teal", bar: "bg-teal" },
} as const;
const SEVERITY_TONE = { mild: "text-teal", moderate: "text-amber", severe: "text-coral", low: "text-teal", high: "text-coral" } as const;

function CalibrationRing({ ring, onChange, label }: { ring: CoinRing; onChange: (r: CoinRing) => void; label: string }) {
  const el = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    const box = el.current?.parentElement?.getBoundingClientRect();
    if (!box || !(e.buttons & 1)) return;
    onChange({ ...ring, cx: Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)), cy: Math.min(1, Math.max(0, (e.clientY - box.top) / box.height)) });
  };
  return (
    <div
      ref={el}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={move}
      className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full border-2 border-dashed border-cyan shadow-[0_0_0_2px_var(--scan)] active:cursor-grabbing"
      style={{ left: `${ring.cx * 100}%`, top: `${ring.cy * 100}%`, width: `${ring.r * 200}%` }}
    >
      <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-scan/80 px-1.5 font-mono text-[10px] text-cyan">{label}</span>
    </div>
  );
}

export function DermStudio() {
  const { t } = useLanguage();
  const { role } = useAuthRole();
  const { send } = useCare();
  const [mode, setMode] = useState<Mode>("wound");
  const [image, setImage] = useState<ImagePayload | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [scanning, setScanning] = useState(false);
  const [layers, setLayers] = useState({ seg: true, cam: false, ring: true });
  const [ring, setRing] = useState<CoinRing>({ cx: 0.82, cy: 0.82, r: 0.075 });
  const [coin, setCoin] = useState<(typeof COINS)[number]>(COINS[0]);
  const [pasi, setPasi] = useState<PasiInput | null>(null);
  const runId = useRef(0);

  const analyze = async (m: Mode, img: ImagePayload, truth?: LabeledPolygon[], severity = 2) => {
    const id = ++runId.current;
    setImage(img);
    setResult(null);
    setScanning(true);
    try {
      const res: Result = m === "wound" ? { mode: m, r: await segmentWound(img, truth) } : m === "pasi" ? { mode: m, r: await scorePasi(img, truth, severity) } : { mode: m, r: await analyzeLesion(img, truth, severity) };
      if (id !== runId.current) return;
      setResult(res);
      if (res.mode === "pasi") setPasi(res.r.scores);
    } finally {
      if (id === runId.current) setScanning(false);
    }
  };
  const sample = (m: Mode, severity: number) => {
    const seed = 7 + severity * 13;
    if (m === "wound") {
      const s = drawWound(severity, seed);
      setRing(s.coin);
      void analyze(m, s, s.regions);
    } else {
      const s = m === "pasi" ? drawPsoriasis(severity, seed) : drawLesion(severity, seed);
      void analyze(m, s, s.regions, severity);
    }
  };
  const switchMode = (m: Mode) => {
    runId.current++;
    setMode(m);
    setImage(null);
    setResult(null);
    setScanning(false);
  };

  const toCm2 = (fraction: number) => (image ? areaCm2FromCoin(fraction, image.w, image.h, ring.r * 2 * image.w, coin.mm) : 0);
  const woundArea = result?.mode === "wound" ? toCm2(result.r.woundAreaFraction) : 0;
  const pasiScore = pasi ? pasiTotal(pasi) : 0;
  const pasiSev = pasiSeverity(pasiScore);

  const share = async () => {
    if (!result || !image || !role) return;
    let card: ReportCard;
    if (result.mode === "wound") {
      card = {
        type: "wound",
        rows: [
          { label: "derm.area", value: `${woundArea.toFixed(1)} cm²` },
          { label: "tissue.granulation", value: `${result.r.tissuePct.granulation}%`, tone: "ok" },
          { label: "tissue.slough", value: `${result.r.tissuePct.slough}%`, tone: "warn" },
          { label: "tissue.necrotic", value: `${result.r.tissuePct.necrotic}%`, tone: "alert" },
        ],
      };
    } else if (result.mode === "pasi") {
      card = { type: "pasi", rows: [{ label: "derm.pasiTotal", value: pasiScore.toFixed(1), tone: pasiSev === "severe" ? "alert" : pasiSev === "moderate" ? "warn" : "ok" }, { label: "derm.severity", value: t(`sev.${pasiSev}`) }] };
    } else {
      card = { type: "lesion", rows: [{ label: "derm.risk", value: t(`sev.${result.r.risk}`), tone: result.r.risk === "high" ? "alert" : result.r.risk === "moderate" ? "warn" : "ok" }, { label: "derm.area", value: `${toCm2(result.r.lesionAreaFraction).toFixed(1)} cm²` }] };
    }
    send(role, { card: { ...card, image: await thumbnail(image.src) } });
    toast.success(t("common.shared"));
  };

  const heat = result?.r.heat ?? [];
  const polys = result?.mode === "wound" ? result.r.regions : result?.mode === "pasi" ? result.r.plaques : (result?.r.regions ?? []);

  return (
    <div>
      <ModuleHeader title={t("derm.title")} subtitle={t("derm.subtitle")} icon={<ScanLine />}>
        {result && <SimBadge simulated={result.r.simulated} />}
      </ModuleHeader>
      <div className="mb-3 flex flex-wrap gap-2">
        {(["wound", "pasi", "lesion"] as const).map((m) => (
          <Chip key={m} active={mode === m} onClick={() => switchMode(m)}>
            {t(`derm.mode.${m}`)}
          </Chip>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <GlassCard className="space-y-3">
          <ImagePicker
            onImage={(img) => void analyze(mode, img)}
            samples={[1, 2, 3].map((s) => ({ label: `${t("common.sample")} · ${t(`level.${s as 1 | 2 | 3}`)}`, onPick: () => sample(mode, s) }))}
          />
          {image ? (
            <ScanViewport image={image} scanning={scanning} className="mx-auto max-w-[560px]">
              <AnimatePresence>
                {layers.cam && result && <HeatLayer key="cam" points={heat} />}
                {layers.seg && result && (
                  <Overlay key="seg">
                    {polys.map((p, i) => (
                      <Poly key={i} polygon={p.polygon} delay={i * 0.15} className={p.label in TISSUE ? TISSUE[p.label as keyof typeof TISSUE].fill : "fill-cyan/25 stroke-cyan"} />
                    ))}
                  </Overlay>
                )}
              </AnimatePresence>
              {layers.ring && mode !== "pasi" && <CalibrationRing ring={ring} onChange={setRing} label={`${coin.mm} mm`} />}
            </ScanViewport>
          ) : (
            <div className="grid aspect-[4/3] place-items-center rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{t("derm.empty")}</div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Chip active={layers.seg} onClick={() => setLayers({ ...layers, seg: !layers.seg })} tone="cyan">
              <Layers className="size-3.5" /> {t("derm.layer.seg")}
            </Chip>
            <Chip active={layers.cam} onClick={() => setLayers({ ...layers, cam: !layers.cam })} tone="coral">
              <Flame className="size-3.5" /> {t("derm.layer.cam")}
            </Chip>
            {mode !== "pasi" && (
              <Chip active={layers.ring} onClick={() => setLayers({ ...layers, ring: !layers.ring })} tone="cyan">
                <Ruler className="size-3.5" /> {t("derm.layer.ring")}
              </Chip>
            )}
          </div>
          {mode !== "pasi" && layers.ring && image && (
            <div className="grid gap-2 rounded-xl bg-background/40 p-3 text-xs sm:grid-cols-2">
              <label className="grid gap-1">
                <span className="text-muted-foreground">{t("derm.coin")}</span>
                <select value={coin.id} onChange={(e) => setCoin(COINS.find((c) => c.id === e.target.value) ?? COINS[0])} className="h-9 rounded-md border border-input bg-background px-2">
                  {COINS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {t(`coin.${c.id}`)} — {c.mm} mm
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1">
                <span className="text-muted-foreground">{t("derm.ringSize")}</span>
                <input type="range" min={0.03} max={0.2} step={0.002} value={ring.r} onChange={(e) => setRing({ ...ring, r: Number(e.target.value) })} className="h-9 accent-cyan" />
              </label>
              <p className="text-muted-foreground sm:col-span-2">{t("derm.ringHint")}</p>
            </div>
          )}
        </GlassCard>

        <div className="space-y-4">
          {!result && <GlassCard className="text-sm text-muted-foreground">{scanning ? t("common.analyzing") : t("derm.waiting")}</GlassCard>}

          {result?.mode === "wound" && (
            <>
              <GlassCard>
                <div className="grid grid-cols-2 gap-3">
                  <Stat label={t("derm.area")} value={`${woundArea.toFixed(1)} cm²`} tone="text-cyan" />
                  <Stat label={t("derm.healing")} value={`−${Math.round((1 - 1 / (result.r.timeline[0]?.factor ?? 1)) * 100)}%`} tone="text-teal" />
                </div>
                <div className="mt-4 space-y-3">
                  {(["granulation", "slough", "necrotic"] as const).map((k) => (
                    <Meter key={k} label={t(`tissue.${k}`)} value={result.r.tissuePct[k]} display={`${result.r.tissuePct[k]}%`} tone={TISSUE[k].bar} />
                  ))}
                </div>
                <p className="mt-4 rounded-xl bg-background/40 p-3 text-sm">{result.r.tissuePct.necrotic >= 8 ? t("derm.plain.woundAlert") : t("derm.plain.woundOk")}</p>
              </GlassCard>
              <GlassCard>
                <h2 className="mb-2 text-sm font-semibold">{t("derm.timeline")}</h2>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={result.r.timeline.map((p, i, a) => ({ week: i === a.length - 1 ? t("common.today") : `${t("common.weekShort")}${i + 1}`, area: +(p.factor * woundArea).toFixed(2) }))} margin={{ left: -18, right: 8, top: 6 }}>
                      <defs>
                        <linearGradient id="heal" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--teal)" stopOpacity={0.5} />
                          <stop offset="100%" stopColor="var(--teal)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="week" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} unit="" />
                      <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--foreground)" }} formatter={(v) => [`${String(v)} cm²`, t("derm.area")]} />
                      <Area type="monotone" dataKey="area" stroke="var(--teal)" strokeWidth={2} fill="url(#heal)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </GlassCard>
            </>
          )}

          {result?.mode === "pasi" && pasi && (
            <GlassCard>
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">{t("derm.pasiTotal")}</div>
                  <div className={cn("font-mono text-5xl font-semibold", SEVERITY_TONE[pasiSev])}>{pasiScore.toFixed(1)}</div>
                </div>
                <span className={cn("rounded-full border px-3 py-1 text-sm font-semibold", SEVERITY_TONE[pasiSev])}>{t(`sev.${pasiSev}`)}</span>
              </div>
              <div className="mt-4 space-y-3">
                {(Object.keys(PASI_WEIGHTS) as PasiRegion[]).map((region) => (
                  <div key={region} className="rounded-xl bg-background/40 p-3">
                    <div className="mb-2 flex justify-between text-sm font-medium">
                      <span>{t(`pasi.region.${region}`)}</span>
                      <span className="font-mono text-xs text-muted-foreground">×{PASI_WEIGHTS[region]}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                      {(["erythema", "induration", "desquamation", "area"] as const).map((k) => (
                        <label key={k} className="grid gap-0.5">
                          <span className="flex justify-between text-muted-foreground">
                            {t(`pasi.${k}`)} <span className="font-mono text-foreground">{pasi[region][k]}</span>
                          </span>
                          <input type="range" min={0} max={k === "area" ? 6 : 4} step={1} value={pasi[region][k]} onChange={(e) => setPasi({ ...pasi, [region]: { ...pasi[region], [k]: Number(e.target.value) } })} className="accent-role" />
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">{t("derm.pasiHint")}</p>
            </GlassCard>
          )}

          {result?.mode === "lesion" && (
            <GlassCard>
              <div className="grid grid-cols-2 gap-3">
                <Stat label={t("derm.risk")} value={t(`sev.${result.r.risk}`)} tone={SEVERITY_TONE[result.r.risk]} />
                <Stat label={t("derm.area")} value={`${toCm2(result.r.lesionAreaFraction).toFixed(1)} cm²`} tone="text-cyan" />
              </div>
              <div className="mt-4 space-y-3">
                <Meter label={t("lesion.asymmetry")} value={result.r.asymmetry * 100} display={result.r.asymmetry.toFixed(2)} />
                <Meter label={t("lesion.border")} value={result.r.border * 100} display={result.r.border.toFixed(2)} />
                <Meter label={t("lesion.color")} value={result.r.color * 100} display={result.r.color.toFixed(2)} />
              </div>
              <h2 className="mb-2 mt-5 text-sm font-semibold">{t("lesion.classes")}</h2>
              <div className="space-y-2">
                {result.r.classes.map((c) => (
                  <Meter key={c.key} label={t(`lesion.class.${c.key}`)} value={c.p * 100} display={`${Math.round(c.p * 100)}%`} tone={c.key === "melanoma" ? "bg-coral" : "bg-teal"} />
                ))}
              </div>
              <p className="mt-4 rounded-xl bg-background/40 p-3 text-sm">{result.r.risk === "low" ? t("derm.plain.lesionOk") : t("derm.plain.lesionAlert")}</p>
            </GlassCard>
          )}

          {result && (
            <GlassCard className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-muted-foreground">
                <div className="font-mono">{result.r.model}</div>
                <div>{t("common.disclaimer")}</div>
              </div>
              <Button variant="role" onClick={() => void share()}>
                <Send /> {t("common.shareToChat")}
              </Button>
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  );
}
