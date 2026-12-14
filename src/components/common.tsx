import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { Camera, FlaskConical, ImageUp, Lock, Sparkles, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useAuthRole } from "@/context/AuthRoleContext";
import { useLanguage, type TKey } from "@/context/LanguageContext";
import type { HeatPoint, ImagePayload } from "@/lib/api";
import type { Pt } from "@/lib/clinical";
import { cn } from "@/lib/utils";

export const spring = { type: "spring", stiffness: 260, damping: 26 } as const;

export function GlassCard({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("glass rounded-2xl p-4 md:p-5", className)}>{children}</div>;
}

export function SimBadge({ simulated }: { simulated: boolean }) {
  const { t } = useLanguage();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider",
        simulated ? "border-amber/40 text-amber" : "border-teal/40 text-teal",
      )}
    >
      <FlaskConical className="size-3" />
      {simulated ? t("common.simulated") : t("common.live")}
    </span>
  );
}

export function ModuleHeader({ title, subtitle, icon, children }: { title: string; subtitle: string; icon: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-role/15 text-role [&_svg]:size-5">{icon}</div>
        <div>
          <h1 className="text-xl font-semibold md:text-2xl">{title}</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

export function Chip({ active, onClick, children, tone = "role" }: { active: boolean; onClick: () => void; children: ReactNode; tone?: "role" | "coral" | "teal" | "amber" | "cyan" | "indigo" }) {
  const tones = {
    role: "border-role/60 bg-role/15 text-role",
    coral: "border-coral/60 bg-coral/15 text-coral",
    teal: "border-teal/60 bg-teal/15 text-teal",
    amber: "border-amber/60 bg-amber/15 text-amber",
    cyan: "border-cyan/60 bg-cyan/15 text-cyan",
    indigo: "border-indigo/60 bg-indigo/15 text-indigo",
  };
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
        active ? tones[tone] : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export function Meter({ label, value, display, tone = "bg-role" }: { label: string; value: number; display: string; tone?: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono">{display}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <motion.div className={cn("h-full rounded-full", tone)} initial={{ width: 0 }} animate={{ width: `${Math.min(100, Math.max(0, value))}%` }} transition={spring} />
      </div>
    </div>
  );
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="rounded-xl border border-border bg-background/40 p-3">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn("mt-1 font-mono text-xl font-semibold", tone)}>{value}</div>
    </div>
  );
}

/** Mobile bottom-sheet drawer with spring physics; centred card on larger screens. */
export function BottomSheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const controls = useDragControls();
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
          <motion.div className="absolute inset-0 bg-background/70 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-label={title}
            className="glass safe-bottom relative max-h-[88dvh] w-full overflow-y-auto rounded-t-3xl bg-card p-5 md:max-w-lg md:rounded-3xl"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={spring}
            drag="y"
            dragControls={controls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120) onClose();
            }}
          >
            <div className="-mx-5 -mt-5 touch-none px-5 pt-5 md:hidden" onPointerDown={(e) => controls.start(e)}>
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-muted-foreground/40" />
            </div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{title}</h2>
              <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
                <X />
              </Button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

// ------------------------------------------------------------------ images
export async function readImage(file: File, max = 1024): Promise<ImagePayload> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * k);
    const h = Math.round(img.naturalHeight * k);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c.getContext("2d")?.drawImage(img, 0, 0, w, h);
    return { src: c.toDataURL("image/jpeg", 0.9), w, h };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function thumbnail(src: string, size = 120): Promise<string> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = size;
  c.height = Math.round((size * img.naturalHeight) / img.naturalWidth);
  c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.7);
}

export function ImagePicker({ onImage, samples, camera = true }: { onImage: (img: ImagePayload) => void; samples?: { label: string; onPick: () => void }[]; camera?: boolean }) {
  const { t } = useLanguage();
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const take = async (file: File | undefined) => {
    if (file && file.type.startsWith("image/")) onImage(await readImage(file));
  };
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        void take(e.dataTransfer.files[0]);
      }}
      className={cn("rounded-xl border border-dashed p-3 transition-colors", over ? "border-role bg-role/10" : "border-border")}
    >
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void take(e.target.files?.[0])} />
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void take(e.target.files?.[0])} />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="glass" size="sm" onClick={() => fileRef.current?.click()}>
          <ImageUp /> {t("common.upload")}
        </Button>
        {camera && (
          <Button variant="glass" size="sm" onClick={() => camRef.current?.click()}>
            <Camera /> {t("common.camera")}
          </Button>
        )}
        {samples?.map((s) => (
          <Button key={s.label} variant="outline" size="sm" onClick={s.onPick}>
            <Sparkles /> {s.label}
          </Button>
        ))}
        <span className="hidden text-xs text-muted-foreground sm:inline">{t("common.dropHint")}</span>
      </div>
    </div>
  );
}

/** Medical image with overlays and the laser sweep shown while the model runs. */
export function ScanViewport({ image, scanning, children, className }: { image: ImagePayload; scanning: boolean; children?: ReactNode; className?: string }) {
  return (
    <div className={cn("relative w-full overflow-hidden rounded-xl bg-scan", className)} style={{ aspectRatio: `${image.w} / ${image.h}` }}>
      <img src={image.src} alt="" draggable={false} className="absolute inset-0 h-full w-full select-none" />
      {children}
      <AnimatePresence>
        {scanning && (
          <motion.div
            className="laser pointer-events-none absolute inset-x-0 h-20"
            initial={{ top: "-20%", opacity: 0 }}
            animate={{ top: ["-20%", "100%"], opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ top: { duration: 1.3, repeat: Infinity, ease: "linear" }, opacity: { duration: 0.2 } }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export const polyPath = (p: Pt[]) => (p.length ? `M${p.map((q) => `${(q[0] * 100).toFixed(2)} ${(q[1] * 100).toFixed(2)}`).join("L")}Z` : "");

export function Overlay({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
      {children}
    </svg>
  );
}

export function Poly({ polygon, className, delay = 0 }: { polygon: Pt[]; className: string; delay?: number }) {
  return (
    <motion.path
      d={polyPath(polygon)}
      vectorEffect="non-scaling-stroke"
      strokeWidth={2}
      strokeLinejoin="round"
      className={className}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, delay }}
    />
  );
}

/** Grad-CAM style activation map. */
export function HeatLayer({ points }: { points: HeatPoint[] }) {
  return (
    <motion.div className="pointer-events-none absolute inset-0 mix-blend-screen" initial={{ opacity: 0 }} animate={{ opacity: 0.85 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }}>
      {points.map((p, i) => (
        <div
          key={i}
          className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full blur-md"
          style={{
            left: `${p.x * 100}%`,
            top: `${p.y * 100}%`,
            width: `${p.r * 200}%`,
            opacity: 0.45 + p.v * 0.55,
            background: `radial-gradient(circle, var(--coral) 0%, var(--amber) ${30 + p.v * 20}%, color-mix(in oklab, var(--cyan) 60%, transparent) 70%, transparent 78%)`,
          }}
        />
      ))}
    </motion.div>
  );
}

/** Shown to patients who open a clinician-only workspace. */
export function DoctorOnly({ children }: { children: ReactNode }) {
  const { role, switchRole } = useAuthRole();
  const { t } = useLanguage();
  if (role === "doctor") return <>{children}</>;
  return (
    <GlassCard className="mx-auto mt-10 max-w-md text-center">
      <Lock className="mx-auto mb-3 size-8 text-indigo" />
      <h1 className="text-xl font-semibold">{t("gate.title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("gate.body")}</p>
      <Button variant="indigo" className="mt-4" onClick={switchRole}>
        {t("role.switchDoctor")}
      </Button>
    </GlassCard>
  );
}

export function download(href: string, name: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export type { TKey };
