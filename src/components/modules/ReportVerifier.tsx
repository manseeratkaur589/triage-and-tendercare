import { AnimatePresence, motion } from "framer-motion";
import { CircleCheck, FileCheck2, ShieldAlert, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { GlassCard, ImagePicker, ModuleHeader, Overlay, Poly, ScanViewport, SimBadge, spring, Stat } from "@/components/common";
import { formatTemp } from "@/components/modules/VitalsBar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCare } from "@/context/CareContext";
import { useLanguage } from "@/context/LanguageContext";
import { useVitals } from "@/context/VitalsContext";
import { auditScan, type ImagePayload, type ScanAuditResult } from "@/lib/api";
import { findContradictions } from "@/lib/clinical";
import { drawXray, type LabeledPolygon } from "@/lib/synth";
import { cn } from "@/lib/utils";

const DEMO_REPORT = "Lungs clear, afebrile. No acute cardiopulmonary process. Normal heart rate.";

export function ReportVerifier() {
  const { t } = useLanguage();
  const { vitals, setVitals, unit, flags } = useVitals();
  const { cloud } = useCare();
  const [image, setImage] = useState<(ImagePayload & { truth?: LabeledPolygon[] }) | null>(null);
  const [report, setReport] = useState(DEMO_REPORT);
  const [audited, setAudited] = useState<{ result: ScanAuditResult; report: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => setImage(drawXray("effusion", 2, 91)), []);

  const run = async () => {
    if (!image || busy) return;
    setBusy(true);
    setAudited(null);
    try {
      const { truth, ...payload } = image;
      setAudited({ result: await auditScan(payload, vitals, report, truth), report });
    } finally {
      setBusy(false);
    }
  };
  const demoCase = () => {
    setReport(DEMO_REPORT);
    setImage(drawXray("effusion", 2, 91));
    setAudited(null);
    if (!cloud) setVitals({ bpm: 124, tempC: 39.1, spo2: 91 });
  };

  // Contradictions follow the live vitals, so a new fever reading updates the banner at once.
  const contradictions = useMemo(
    () => (audited ? findContradictions(audited.report, vitals, audited.result.findings.map((f) => f.key)) : []),
    [audited, vitals],
  );

  return (
    <div>
      <ModuleHeader title={t("verify.title")} subtitle={t("verify.subtitle")} icon={<FileCheck2 />}>
        {audited && <SimBadge simulated={audited.result.simulated} />}
      </ModuleHeader>

      <AnimatePresence>
        {audited && (
          <motion.div
            key={contradictions.length ? "bad" : "ok"}
            role="alert"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={spring}
            className={cn("mb-4 rounded-2xl border p-4", contradictions.length ? "border-coral bg-coral/15" : "border-teal/60 bg-teal/10")}
          >
            <div className={cn("flex items-center gap-2 font-semibold", contradictions.length ? "text-coral" : "text-teal")}>
              {contradictions.length ? <ShieldAlert className="size-5" /> : <CircleCheck className="size-5" />}
              {contradictions.length ? t("verify.mismatch", { n: contradictions.length }) : t("verify.consistent")}
            </div>
            {contradictions.length > 0 && (
              <ul className="mt-2 space-y-1.5 text-sm">
                {contradictions.map((c) => (
                  <li key={c.code}>
                    <span className="rounded bg-coral/20 px-1.5 py-0.5 font-mono text-xs">“{c.claim}”</span>{" "}
                    {t(`verify.c.${c.code}`, { temp: `${formatTemp(vitals.tempC, unit)}°${unit}`, spo2: vitals.spo2, bpm: vitals.bpm, finding: audited.result.findings.map((f) => t(`finding.${f.key}`)).join(", ") })}
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard className="space-y-3">
          <ImagePicker
            camera={false}
            onImage={(img) => {
              setImage(img);
              setAudited(null);
            }}
            samples={[{ label: t("verify.demo"), onPick: demoCase }]}
          />
          {image && (
            <ScanViewport image={image} scanning={busy} className="mx-auto max-w-[520px]">
              <AnimatePresence>
                {audited && (
                  <Overlay key="f">
                    {audited.result.findings.map((f, i) => (
                      <Poly key={i} polygon={f.polygon} className="fill-coral/25 stroke-coral" delay={i * 0.15} />
                    ))}
                  </Overlay>
                )}
              </AnimatePresence>
            </ScanViewport>
          )}
          <div className="grid grid-cols-3 gap-2">
            <Stat label="BPM" value={vitals.bpm} {...(flags.tachy || flags.brady ? { tone: "text-coral" } : {})} />
            <Stat label={`°${unit}`} value={formatTemp(vitals.tempC, unit)} {...(flags.fever ? { tone: "text-coral" } : {})} />
            <Stat label="SpO₂" value={`${vitals.spo2}%`} {...(flags.lowSpo2 ? { tone: "text-coral" } : {})} />
          </div>
        </GlassCard>

        <div className="space-y-4">
          <GlassCard>
            <h2 className="mb-2 text-sm font-semibold">{t("verify.draft")}</h2>
            <Textarea value={report} onChange={(e) => setReport(e.target.value)} rows={6} className="font-mono text-sm" placeholder={t("verify.placeholder")} />
            <p className="mt-2 text-xs text-muted-foreground">{t("verify.englishNote")}</p>
            <Button variant="role" size="xl" className="mt-3 w-full" onClick={() => void run()} disabled={busy || !image}>
              <Sparkles /> {busy ? t("common.analyzing") : t("verify.run")}
            </Button>
          </GlassCard>

          {audited && (
            <GlassCard>
              <h2 className="mb-3 text-sm font-semibold">{t("verify.summary")}</h2>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-xs uppercase tracking-wider text-muted-foreground">{t("verify.imaging")}</dt>
                  <dd className="mt-1 space-y-1">
                    {audited.result.findings.length === 0 && <span>{t("verify.noFindings")}</span>}
                    {audited.result.findings.map((f) => (
                      <div key={f.key} className="flex justify-between">
                        <span>{t(`finding.${f.key}`)}</span>
                        <span className="font-mono text-cyan">{Math.round(f.confidence * 100)}%</span>
                      </div>
                    ))}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wider text-muted-foreground">{t("verify.vitals")}</dt>
                  <dd className="mt-1">
                    {flags.critical
                      ? [flags.fever && t("verify.v.fever"), flags.lowSpo2 && t("verify.v.spo2"), flags.tachy && t("verify.v.tachy"), flags.brady && t("verify.v.brady")].filter(Boolean).join(" · ")
                      : t("verify.v.normal")}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wider text-muted-foreground">{t("verify.impression")}</dt>
                  <dd className="mt-1">{audited.result.findings.length ? (flags.fever ? t("verify.i.infective") : t("verify.i.followUp")) : t("verify.i.clear")}</dd>
                </div>
              </dl>
              <div className="mt-3 font-mono text-[11px] text-muted-foreground">{audited.result.model}</div>
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  );
}
