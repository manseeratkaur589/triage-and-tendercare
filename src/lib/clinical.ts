// Pure clinical rules shared by every module. No React, no DOM.

export interface Vitals {
  bpm: number;
  tempC: number;
  spo2: number;
}

/** Fever alert fires strictly above this temperature. */
export const FEVER_C = 38.0;
export const LOW_SPO2 = 92;
export const TACHY_BPM = 120;
export const BRADY_BPM = 45;

export const isFever = (tempC: number) => tempC > FEVER_C;
export const cToF = (c: number) => (c * 9) / 5 + 32;
export const fToC = (f: number) => ((f - 32) * 5) / 9;

export function vitalFlags(v: Vitals) {
  const fever = isFever(v.tempC);
  const lowSpo2 = v.spo2 < LOW_SPO2;
  const tachy = v.bpm > TACHY_BPM;
  const brady = v.bpm < BRADY_BPM;
  return { fever, lowSpo2, tachy, brady, critical: fever || lowSpo2 || tachy || brady };
}

// ---- Psoriasis Area and Severity Index ----
export type PasiRegion = "head" | "upper" | "trunk" | "lower";
export interface PasiRegionScore {
  erythema: number; // 0-4
  induration: number; // 0-4
  desquamation: number; // 0-4
  area: number; // 0-6
}
export type PasiInput = Record<PasiRegion, PasiRegionScore>;
export const PASI_WEIGHTS: Record<PasiRegion, number> = {
  head: 0.1,
  upper: 0.2,
  trunk: 0.3,
  lower: 0.4,
};

export function pasiTotal(input: PasiInput): number {
  let total = 0;
  for (const region of Object.keys(PASI_WEIGHTS) as PasiRegion[]) {
    const r = input[region];
    total += PASI_WEIGHTS[region] * (r.erythema + r.induration + r.desquamation) * r.area;
  }
  return Math.round(total * 10) / 10;
}

export function pasiSeverity(score: number): "mild" | "moderate" | "severe" {
  if (score < 5) return "mild";
  if (score <= 10) return "moderate";
  return "severe";
}

// ---- Geometry / calibration ----
export type Pt = [number, number];

/** Shoelace area of a polygon given in normalized (0..1) image coordinates. */
export function polygonArea(points: Pt[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (!a || !b) continue;
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(sum) / 2;
}

/**
 * Real-world area from a reference coin: the calibration ring is fitted around a
 * coin of known diameter, which gives pixels-per-millimetre for the photo.
 */
export function areaCm2FromCoin(
  areaFraction: number,
  imageW: number,
  imageH: number,
  ringDiameterPx: number,
  coinDiameterMm: number,
): number {
  if (ringDiameterPx <= 0 || coinDiameterMm <= 0) return 0;
  const pxPerMm = ringDiameterPx / coinDiameterMm;
  const areaMm2 = (areaFraction * imageW * imageH) / (pxPerMm * pxPerMm);
  return areaMm2 / 100;
}

// ---- Cross-modal consistency (report text vs. image findings vs. vitals) ----
export type FindingKey = "effusion" | "nodule" | "opacity" | "cardiomegaly";
export type ContradictionCode = "fever" | "lungs" | "spo2" | "heartRate";
export interface Contradiction {
  code: ContradictionCode;
  claim: string;
}

const CLAIMS: Record<ContradictionCode, RegExp> = {
  fever: /\b(afebrile|no fever|apyrexial|temperature (is )?normal)\b/i,
  lungs:
    /\b(lungs? (are |is |fields? )?clear|clear lungs?|no (pleural )?effusion|no (focal )?(opacity|consolidation|nodule)|chest (is )?clear)\b/i,
  spo2: /\b(normal (oxygen )?saturation|saturating well|spo2 (is )?normal|no hypoxia)\b/i,
  heartRate: /\b(no tachycardia|normal heart rate|heart rate (is )?normal)\b/i,
};

export function findContradictions(
  report: string,
  vitals: Vitals,
  findings: FindingKey[],
): Contradiction[] {
  const out: Contradiction[] = [];
  const check = (code: ContradictionCode, contradicted: boolean) => {
    const m = CLAIMS[code].exec(report);
    if (m && contradicted) out.push({ code, claim: m[0] });
  };
  check("fever", isFever(vitals.tempC));
  check(
    "lungs",
    findings.some((f) => f === "effusion" || f === "nodule" || f === "opacity"),
  );
  check("spo2", vitals.spo2 < LOW_SPO2);
  check("heartRate", vitals.bpm > TACHY_BPM);
  return out;
}

// ---- Delivery tracking ----
export const ORDER_STEPS = ["confirmed", "dispatched", "outForDelivery"] as const;
export type OrderStatus = (typeof ORDER_STEPS)[number];
/** Demo timeline: each stage lasts a few seconds so reviewers can watch it move. */
export const DISPATCH_AFTER_MS = 12_000;
export const OUT_FOR_DELIVERY_AFTER_MS = 30_000;

export function orderStatus(placedAt: number, now: number): OrderStatus {
  const elapsed = now - placedAt;
  if (elapsed >= OUT_FOR_DELIVERY_AFTER_MS) return "outForDelivery";
  if (elapsed >= DISPATCH_AFTER_MS) return "dispatched";
  return "confirmed";
}

// ---- Lab microscopy flags (per high-power field) ----
export interface CellCounts {
  rbc: number;
  wbc: number;
  platelet: number;
  malaria: number;
}
export function labFlags(c: CellCounts) {
  return { anemia: c.rbc < 40, infection: c.wbc > 4, malaria: c.malaria > 0 };
}
