// Typed inference API.
//
// Every function first tries the live PyTorch/FastAPI backend when
// VITE_FASTAPI_URL is set, and otherwise (or on any network failure) returns a
// rich simulated result after a realistic delay, so the whole app works with no
// backend at all. Results carry `simulated: true` so the UI can say so.
import { labFlags, polygonArea, type CellCounts, type FindingKey, type PasiInput, type Pt, type Vitals } from "./clinical";
import { blob, rng, type Box, type LabeledPolygon } from "./synth";

const BASE: string | undefined = import.meta.env["VITE_FASTAPI_URL"] || undefined;
export const isLiveBackend = Boolean(BASE);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function infer<T extends { simulated: boolean }>(
  path: string,
  body: unknown,
  mock: () => Omit<T, "simulated">,
  latency = 1600,
): Promise<T> {
  if (BASE) {
    try {
      const res = await fetch(`${BASE.replace(/\/$/, "")}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20_000),
      });
      if (res.ok) return { ...((await res.json()) as Omit<T, "simulated">), simulated: false } as T;
    } catch {
      // fall through to the simulated result
    }
  }
  await sleep(latency + Math.random() * 500);
  return { ...mock(), simulated: true } as T;
}

export interface ImagePayload {
  src: string; // data URL
  w: number;
  h: number;
}
const seedOf = (img: ImagePayload) => (img.src.length * 31 + img.w * 7 + img.h) >>> 0;

// ------------------------------------------------------------ Module 1: dermatology
export interface HeatPoint {
  x: number;
  y: number;
  r: number;
  v: number; // 0..1 activation
}
export type Tissue = "necrotic" | "slough" | "granulation";
export interface WoundResult {
  model: string;
  simulated: boolean;
  regions: (LabeledPolygon & { confidence: number })[];
  tissuePct: Record<Tissue, number>;
  woundAreaFraction: number; // of the full image
  heat: HeatPoint[];
  /** Relative wound area for the previous weeks; last entry (1.0) is today. */
  timeline: { week: number; factor: number }[];
}

function centroid(p: Pt[]): Pt {
  const n = p.length || 1;
  return [p.reduce((s, q) => s + q[0], 0) / n, p.reduce((s, q) => s + q[1], 0) / n];
}

export function segmentWound(image: ImagePayload, truth?: LabeledPolygon[]): Promise<WoundResult> {
  return infer<WoundResult>("/v1/wound/segment", { image: image.src }, () => {
    const r = rng(seedOf(image));
    const polys: LabeledPolygon[] = truth ?? [
      { label: "granulation", polygon: blob(0.5, 0.5, 0.24, 0.19, r, 20, 0.15) },
      { label: "slough", polygon: blob(0.52, 0.51, 0.12, 0.09, r, 16, 0.16) },
      { label: "necrotic", polygon: blob(0.53, 0.51, 0.05, 0.04, r, 12, 0.18) },
    ];
    const area = (l: string) => polygonArea(polys.find((p) => p.label === l)?.polygon ?? []);
    const total = area("granulation") || 1;
    const nec = area("necrotic");
    const slo = Math.max(area("slough") - nec, 0);
    const tissuePct = {
      necrotic: Math.round((nec / total) * 100),
      slough: Math.round((slo / total) * 100),
      granulation: 0,
    };
    tissuePct.granulation = 100 - tissuePct.necrotic - tissuePct.slough;
    const heat: HeatPoint[] = polys.map((p) => {
      const [x, y] = centroid(p.polygon);
      return p.label === "necrotic"
        ? { x, y, r: 0.11, v: 1 }
        : p.label === "slough"
          ? { x: x - 0.03, y: y + 0.02, r: 0.17, v: 0.7 }
          : { x: x + 0.04, y: y - 0.03, r: 0.27, v: 0.4 };
    });
    return {
      model: "SegFormer-B2 + U-Net refinement",
      regions: polys.map((p) => ({ ...p, confidence: 0.86 + r() * 0.12 })),
      tissuePct,
      woundAreaFraction: total,
      heat,
      timeline: [1.92, 1.71, 1.48, 1.3, 1.12, 1].map((factor, i) => ({ week: i, factor })),
    };
  });
}

export interface PasiResult {
  model: string;
  simulated: boolean;
  scores: PasiInput;
  plaques: (LabeledPolygon & { confidence: number })[];
  heat: HeatPoint[];
}

export function scorePasi(image: ImagePayload, truth?: LabeledPolygon[], severity = 2): Promise<PasiResult> {
  return infer<PasiResult>("/v1/psoriasis/pasi", { image: image.src }, () => {
    const r = rng(seedOf(image));
    const plaques = truth ?? [
      { label: "plaque", polygon: blob(0.4, 0.42, 0.14, 0.11, r, 16, 0.2) },
      { label: "plaque", polygon: blob(0.64, 0.62, 0.1, 0.09, r, 16, 0.2) },
    ];
    const s = Math.min(Math.max(severity, 1), 3);
    const row = (b: number) => ({
      erythema: Math.min(4, s + b),
      induration: Math.min(4, Math.max(1, s - 1 + b)),
      desquamation: Math.min(4, s),
      area: Math.min(6, s + b),
    });
    return {
      model: "U-Net plaque segmentation + ordinal severity head",
      scores: { head: row(-1), upper: row(0), trunk: row(1), lower: row(0) },
      plaques: plaques.map((p) => ({ ...p, confidence: 0.84 + r() * 0.13 })),
      heat: plaques.map((p) => {
        const [x, y] = centroid(p.polygon);
        return { x, y, r: 0.16, v: 0.6 + r() * 0.4 };
      }),
    };
  });
}

export type LesionRisk = "low" | "moderate" | "high";
export interface LesionResult {
  model: string;
  simulated: boolean;
  regions: (LabeledPolygon & { confidence: number })[];
  asymmetry: number; // 0..1
  border: number;
  color: number;
  risk: LesionRisk;
  classes: { key: "nevus" | "melanoma" | "keratosis"; p: number }[];
  heat: HeatPoint[];
  lesionAreaFraction: number;
}

export function analyzeLesion(image: ImagePayload, truth?: LabeledPolygon[], severity = 2): Promise<LesionResult> {
  return infer<LesionResult>("/v1/lesion/analyze", { image: image.src }, () => {
    const r = rng(seedOf(image));
    const polys = truth ?? [{ label: "lesion", polygon: blob(0.5, 0.5, 0.18, 0.15, r, 20, 0.16) }];
    const s = Math.min(Math.max(severity, 1), 3);
    const mel = [0.06, 0.31, 0.68][s - 1] ?? 0.3;
    const ker = 0.12;
    const [x, y] = centroid(polys[0]?.polygon ?? [[0.5, 0.5]]);
    return {
      model: "BiomedCLIP encoder + SAM mask decoder",
      regions: polys.map((p) => ({ ...p, confidence: 0.9 + r() * 0.08 })),
      asymmetry: 0.2 + s * 0.22,
      border: 0.18 + s * 0.2,
      color: 0.15 + s * 0.24,
      risk: s === 1 ? "low" : s === 2 ? "moderate" : "high",
      classes: [
        { key: "nevus", p: +(1 - mel - ker).toFixed(2) },
        { key: "melanoma", p: mel },
        { key: "keratosis", p: ker },
      ],
      heat: [
        { x: x + 0.04, y: y + 0.03, r: 0.13, v: 1 },
        { x: x - 0.05, y: y - 0.02, r: 0.2, v: 0.5 },
      ],
      lesionAreaFraction: polygonArea(polys[0]?.polygon ?? []),
    };
  });
}

// ------------------------------------------------------------ Module 2: referring segmentation
export type TargetKey = "nodule" | "effusion" | "opacity" | "heart" | "left_lung" | "right_lung";
export interface ReferResult {
  model: string;
  simulated: boolean;
  found: boolean;
  target: TargetKey | null;
  polygon: Pt[];
  bbox: [number, number, number, number];
  confidence: number;
}

const PROMPT_RULES: [RegExp, TargetKey][] = [
  [/nodule|mass|tumou?r|結節|腫塊|गांठ|नोड्यूल|nódulo|masa/i, "nodule"],
  [/effusion|fluid|積液|胸水|द्रव|इफ्यूजन|derrame|líquido/i, "effusion"],
  [/opacity|consolidation|pneumonia|infiltrate|肺炎|實變|निमोनिया|neumon|opacidad/i, "opacity"],
  [/heart|cardiac|cardio|心臟|हृदय|दिल|corazón|cardíac/i, "heart"],
  [/right lung|右肺|दायां फेफड़ा|pulmón derecho/i, "right_lung"],
  [/left lung|lung|左肺|肺|फेफड़|pulmón/i, "left_lung"],
];

export function parsePrompt(prompt: string): TargetKey | null {
  for (const [re, key] of PROMPT_RULES) if (re.test(prompt)) return key;
  return null;
}

export function referSegment(
  image: ImagePayload,
  prompt: string,
  vitals: Vitals,
  truth?: LabeledPolygon[],
): Promise<ReferResult> {
  return infer<ReferResult>(
    "/v1/refer/segment",
    { image: image.src, prompt, vitals },
    () => {
      const r = rng(seedOf(image) + prompt.length);
      const target = parsePrompt(prompt);
      let polygon = truth?.find((t) => t.label === target)?.polygon;
      if (!polygon && target && !truth) {
        const guess: Record<TargetKey, [number, number, number, number]> = {
          nodule: [0.7, 0.62, 0.04, 0.04],
          effusion: [0.31, 0.72, 0.14, 0.07],
          opacity: [0.32, 0.45, 0.1, 0.11],
          heart: [0.56, 0.61, 0.12, 0.13],
          left_lung: [0.68, 0.46, 0.14, 0.26],
          right_lung: [0.32, 0.47, 0.15, 0.27],
        };
        const g = guess[target];
        polygon = blob(g[0], g[1], g[2], g[3], r, 18, 0.1);
      }
      if (!polygon || !target) {
        return { model: "BiomedCLIP + SAM (referring)", found: false, target, polygon: [], bbox: [0, 0, 0, 0], confidence: 0 };
      }
      const xs = polygon.map((p) => p[0]);
      const ys = polygon.map((p) => p[1]);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return {
        model: "BiomedCLIP + SAM (referring)",
        found: true,
        target,
        polygon,
        bbox: [x, y, Math.max(...xs) - x, Math.max(...ys) - y],
        confidence: +(0.84 + r() * 0.14).toFixed(2),
      };
    },
    1400,
  );
}

/** Whisper hook: returns a transcript from the backend, or null to keep the browser's own result. */
export async function transcribeAudio(audio: Blob): Promise<string | null> {
  if (!BASE) return null;
  try {
    const form = new FormData();
    form.append("file", audio, "command.webm");
    const res = await fetch(`${BASE.replace(/\/$/, "")}/v1/whisper/transcribe`, { method: "POST", body: form });
    if (!res.ok) return null;
    return ((await res.json()) as { text?: string }).text ?? null;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------ Module 3: multi-modal findings
export interface ScanFinding {
  key: FindingKey;
  polygon: Pt[];
  confidence: number;
}
export interface ScanAuditResult {
  model: string;
  simulated: boolean;
  findings: ScanFinding[];
}

export function auditScan(image: ImagePayload, vitals: Vitals, report: string, truth?: LabeledPolygon[]): Promise<ScanAuditResult> {
  return infer<ScanAuditResult>("/v1/report/verify", { image: image.src, vitals, report }, () => {
    const r = rng(seedOf(image));
    const src = truth ?? [{ label: "effusion", polygon: blob(0.31, 0.72, 0.14, 0.07, r, 16, 0.1) }];
    const findings: ScanFinding[] = [];
    for (const t of src) {
      if (t.label === "effusion" || t.label === "nodule" || t.label === "opacity") {
        findings.push({ key: t.label, polygon: t.polygon, confidence: +(0.83 + r() * 0.15).toFixed(2) });
      }
    }
    return { model: "BiomedCLIP vision encoder + clinical LLM auditor", findings };
  }, 2000);
}

// ------------------------------------------------------------ Module 4: lab
export interface CellResult {
  model: string;
  simulated: boolean;
  boxes: Box[];
  counts: CellCounts;
  flags: ReturnType<typeof labFlags>;
}

export function detectCells(image: ImagePayload, truth?: Box[]): Promise<CellResult> {
  return infer<CellResult>("/v1/microscopy/detect", { image: image.src }, () => {
    const r = rng(seedOf(image));
    const boxes: Box[] =
      truth ??
      Array.from({ length: 58 }, (_, i) => {
        const cls: Box["cls"] = i < 48 ? "rbc" : i < 51 ? "wbc" : "platelet";
        const s = cls === "rbc" ? 0.06 : cls === "wbc" ? 0.09 : 0.03;
        return { cls, x: 0.1 + r() * 0.74, y: 0.1 + r() * 0.74, w: s, h: s, confidence: 0.8 + r() * 0.18 };
      });
    const counts: CellCounts = { rbc: 0, wbc: 0, platelet: 0, malaria: 0 };
    for (const b of boxes) counts[b.cls]++;
    return { model: "YOLOv11-m (blood smear)", boxes, counts, flags: labFlags(counts) };
  }, 1500);
}

export interface SynthRequest {
  modality: "xray" | "skin";
  pathology: string;
  severity: number;
  count: number;
}
export interface SynthResult {
  model: string;
  simulated: boolean;
  /** Seeds for the local procedural generator, or image URLs from the diffusion backend. */
  seeds: number[];
  urls?: { image: string; mask: string }[];
}

export function generateSynthetic(req: SynthRequest): Promise<SynthResult> {
  return infer<SynthResult>("/v1/synthetic/generate", req, () => ({
    model: "Latent diffusion (procedural stand-in)",
    seeds: Array.from({ length: req.count }, () => Math.floor(Math.random() * 1e9)),
  }), 900 + req.count * 250);
}
