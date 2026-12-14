// Procedural, fully anonymous medical-style images drawn on a canvas, together
// with their exact ground-truth geometry. Used for the built-in sample scans and
// for the synthetic data sandbox. Browser-only: call from effects or handlers.
import type { Pt } from "./clinical";

export type { Pt };

export interface LabeledPolygon {
  label: string;
  polygon: Pt[];
}
export interface Box {
  cls: "rbc" | "wbc" | "platelet" | "malaria";
  x: number;
  y: number;
  w: number;
  h: number;
  confidence: number;
}
export interface SynthImage {
  src: string;
  w: number;
  h: number;
}

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function blob(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  r: () => number,
  n = 20,
  jitter = 0.16,
): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + (r() - 0.5) * 2 * jitter;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return pts;
}

function trace(ctx: CanvasRenderingContext2D, pts: Pt[], w: number, h: number) {
  ctx.beginPath();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    if (!p || !q) continue;
    const mx = ((p[0] + q[0]) / 2) * w;
    const my = ((p[1] + q[1]) / 2) * h;
    if (i === 0) {
      const l = pts[n - 1];
      if (l) ctx.moveTo(((l[0] + p[0]) / 2) * w, ((l[1] + p[1]) / 2) * h);
    }
    ctx.quadraticCurveTo(p[0] * w, p[1] * h, mx, my);
  }
  ctx.closePath();
}

function fillBlob(
  ctx: CanvasRenderingContext2D,
  pts: Pt[],
  w: number,
  h: number,
  fill: string | CanvasGradient,
  blur = 0,
) {
  ctx.save();
  if (blur) ctx.filter = `blur(${blur}px)`;
  ctx.fillStyle = fill;
  trace(ctx, pts, w, h);
  ctx.fill();
  ctx.restore();
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, r: () => number, amount: number) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * amount;
    d[i] = (d[i] ?? 0) + n;
    d[i + 1] = (d[i + 1] ?? 0) + n;
    d[i + 2] = (d[i + 2] ?? 0) + n;
  }
  ctx.putImageData(img, 0, 0);
}

function make(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { canvas, ctx };
}

// ---------------------------------------------------------------- chest X-ray
export type XrayPathology = "normal" | "nodule" | "effusion" | "pneumonia" | "combined";
export interface XrayScene extends SynthImage {
  targets: LabeledPolygon[]; // nodule | effusion | opacity | heart | left_lung | right_lung
}

export function drawXray(pathology: XrayPathology, severity: number, seed: number, size = 512): XrayScene {
  const { canvas, ctx } = make(size);
  const w = size;
  const h = size;
  const r = rng(seed);
  ctx.fillStyle = "#04060a";
  ctx.fillRect(0, 0, w, h);

  // Soft tissue of the torso
  const body = ctx.createRadialGradient(w / 2, h * 0.58, w * 0.05, w / 2, h * 0.58, w * 0.62);
  body.addColorStop(0, "rgba(176,184,192,0.85)");
  body.addColorStop(0.7, "rgba(120,128,138,0.7)");
  body.addColorStop(1, "rgba(30,34,40,0)");
  fillBlob(ctx, blob(0.5, 0.6, 0.47, 0.56, r, 24, 0.03), w, h, body, 6);

  // Lungs (patient's right is on the image left)
  const rightLung = blob(0.315, 0.47, 0.15, 0.27, r, 22, 0.05);
  const leftLung = blob(0.685, 0.46, 0.14, 0.26, r, 22, 0.05);
  for (const lung of [rightLung, leftLung]) fillBlob(ctx, lung, w, h, "rgba(6,8,12,0.9)", 9);

  // Spine + mediastinum
  const spine = ctx.createLinearGradient(w * 0.44, 0, w * 0.56, 0);
  spine.addColorStop(0, "rgba(200,206,212,0)");
  spine.addColorStop(0.5, "rgba(206,212,218,0.5)");
  spine.addColorStop(1, "rgba(200,206,212,0)");
  ctx.fillStyle = spine;
  ctx.fillRect(w * 0.44, h * 0.06, w * 0.12, h * 0.9);
  ctx.strokeStyle = "rgba(10,12,16,0.25)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const y = h * (0.1 + i * 0.068);
    ctx.beginPath();
    ctx.moveTo(w * 0.47, y);
    ctx.lineTo(w * 0.53, y);
    ctx.stroke();
  }

  // Heart
  const heart = blob(0.565, 0.615, 0.115, 0.125, r, 20, 0.06);
  fillBlob(ctx, heart, w, h, "rgba(186,192,198,0.62)", 8);

  // Diaphragm domes
  fillBlob(ctx, blob(0.31, 0.86, 0.2, 0.12, r, 18, 0.03), w, h, "rgba(170,178,186,0.75)", 8);
  fillBlob(ctx, blob(0.69, 0.87, 0.2, 0.12, r, 18, 0.03), w, h, "rgba(170,178,186,0.75)", 8);

  // Ribs + clavicles
  ctx.save();
  ctx.filter = "blur(1.2px)";
  ctx.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const y = 0.16 + i * 0.066;
    ctx.strokeStyle = `rgba(214,220,226,${0.2 - i * 0.008})`;
    ctx.lineWidth = w * 0.013;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(w * (0.5 + s * 0.03), h * y);
      ctx.quadraticCurveTo(w * (0.5 + s * 0.3), h * (y - 0.07), w * (0.5 + s * 0.415), h * (y + 0.085));
      ctx.stroke();
    }
  }
  ctx.strokeStyle = "rgba(220,226,232,0.34)";
  ctx.lineWidth = w * 0.02;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(w * (0.5 + s * 0.04), h * 0.17);
    ctx.quadraticCurveTo(w * (0.5 + s * 0.22), h * 0.12, w * (0.5 + s * 0.42), h * 0.14);
    ctx.stroke();
  }
  ctx.restore();

  const targets: LabeledPolygon[] = [
    { label: "heart", polygon: heart },
    { label: "right_lung", polygon: rightLung },
    { label: "left_lung", polygon: leftLung },
  ];
  const k = 0.75 + severity * 0.25;

  if (pathology === "nodule" || pathology === "combined") {
    const nod = blob(0.71 + (r() - 0.5) * 0.04, 0.63 + (r() - 0.5) * 0.03, 0.03 * k, 0.03 * k, r, 14, 0.12);
    fillBlob(ctx, nod, w, h, "rgba(232,236,240,0.78)", 3);
    targets.push({ label: "nodule", polygon: nod });
  }
  if (pathology === "effusion" || pathology === "combined") {
    const top = 0.7 - 0.05 * k;
    const eff: Pt[] = [
      [0.165, top - 0.035],
      [0.22, top + 0.01],
      [0.3, top + 0.03],
      [0.38, top + 0.02],
      [0.455, top - 0.02],
      [0.46, 0.78],
      [0.4, 0.8],
      [0.3, 0.8],
      [0.2, 0.79],
      [0.165, 0.76],
    ];
    fillBlob(ctx, eff, w, h, "rgba(196,202,208,0.74)", 7);
    targets.push({ label: "effusion", polygon: eff });
  }
  if (pathology === "pneumonia") {
    const op = blob(0.32, 0.45, 0.085 * k, 0.1 * k, r, 18, 0.28);
    fillBlob(ctx, op, w, h, "rgba(190,196,202,0.5)", 12);
    targets.push({ label: "opacity", polygon: op });
  }

  grain(ctx, w, h, r, 26);
  ctx.fillStyle = "rgba(230,236,242,0.75)";
  ctx.font = `${Math.round(w * 0.045)}px monospace`;
  ctx.fillText("R", w * 0.05, h * 0.09);
  return { src: canvas.toDataURL("image/png"), w, h, targets };
}

// ---------------------------------------------------------------- skin
function skin(ctx: CanvasRenderingContext2D, w: number, h: number, r: () => number) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#d2a583");
  g.addColorStop(1, "#b98468");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(120,70,50,0.07)";
  for (let i = 0; i < 90; i++) {
    ctx.beginPath();
    const x = r() * w;
    const y = r() * h;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60);
    ctx.stroke();
  }
}

export interface CoinRing {
  cx: number;
  cy: number;
  r: number; // radius as a fraction of image width
}
export interface WoundScene extends SynthImage {
  regions: LabeledPolygon[]; // granulation (outer), slough, necrotic
  coin: CoinRing;
}

export function drawWound(severity: number, seed: number, size = 512): WoundScene {
  const { canvas, ctx } = make(size);
  const w = size;
  const h = size;
  const r = rng(seed);
  skin(ctx, w, h, r);
  const k = 0.7 + severity * 0.18;
  const cx = 0.45;
  const cy = 0.47;
  fillBlob(ctx, blob(cx, cy, 0.3 * k, 0.25 * k, r, 22, 0.08), w, h, "rgba(190,70,70,0.4)", 18);
  const outer = blob(cx, cy, 0.215 * k, 0.17 * k, r, 22, 0.14);
  const gr = ctx.createRadialGradient(cx * w, cy * h, 4, cx * w, cy * h, 0.24 * k * w);
  gr.addColorStop(0, "#c2343c");
  gr.addColorStop(1, "#8f1d2a");
  fillBlob(ctx, outer, w, h, gr, 1.5);
  ctx.fillStyle = "rgba(255,150,150,0.35)";
  for (let i = 0; i < 160; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 0.15 * k;
    ctx.beginPath();
    ctx.arc((cx + Math.cos(a) * d * 1.2) * w, (cy + Math.sin(a) * d) * h, 1 + r() * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  const slough = blob(cx + 0.02, cy + 0.01, 0.115 * k, 0.085 * k, r, 18, 0.16);
  fillBlob(ctx, slough, w, h, "#cfae56", 2);
  const necrotic = blob(cx + 0.035, cy + 0.012, (0.03 + 0.012 * severity) * k, (0.024 + 0.01 * severity) * k, r, 14, 0.18);
  fillBlob(ctx, necrotic, w, h, "#2a1a15", 1.5);

  const coin: CoinRing = { cx: 0.83, cy: 0.82, r: 0.075 };
  const cg = ctx.createRadialGradient(coin.cx * w - 8, coin.cy * h - 8, 2, coin.cx * w, coin.cy * h, coin.r * w);
  cg.addColorStop(0, "#f2f2ee");
  cg.addColorStop(1, "#8f9498");
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(coin.cx * w, coin.cy * h, coin.r * w, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(70,74,80,0.6)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(coin.cx * w, coin.cy * h, coin.r * w * 0.82, 0, Math.PI * 2);
  ctx.stroke();
  grain(ctx, w, h, r, 14);
  return {
    src: canvas.toDataURL("image/png"),
    w,
    h,
    coin,
    regions: [
      { label: "granulation", polygon: outer },
      { label: "slough", polygon: slough },
      { label: "necrotic", polygon: necrotic },
    ],
  };
}

export interface LesionScene extends SynthImage {
  regions: LabeledPolygon[];
}

export function drawLesion(severity: number, seed: number, size = 512): LesionScene {
  const { canvas, ctx } = make(size);
  const r = rng(seed);
  skin(ctx, size, size, r);
  const jit = 0.08 + severity * 0.09;
  const poly = blob(0.5, 0.5, 0.15 + severity * 0.03, 0.12 + severity * 0.035, r, 22, jit);
  fillBlob(ctx, poly, size, size, "#6b4226", 3);
  fillBlob(ctx, blob(0.47, 0.48, 0.08, 0.07, r, 14, jit), size, size, "#3d2314", 6);
  if (severity > 1) fillBlob(ctx, blob(0.56, 0.54, 0.05, 0.04, r, 12, jit), size, size, "#1d1210", 5);
  if (severity > 2) fillBlob(ctx, blob(0.44, 0.56, 0.035, 0.03, r, 12, jit), size, size, "#8a5a6e", 5);
  grain(ctx, size, size, r, 14);
  return { src: canvas.toDataURL("image/png"), w: size, h: size, regions: [{ label: "lesion", polygon: poly }] };
}

export function drawPsoriasis(severity: number, seed: number, size = 512): LesionScene {
  const { canvas, ctx } = make(size);
  const r = rng(seed);
  skin(ctx, size, size, r);
  const regions: LabeledPolygon[] = [];
  const count = 2 + severity;
  for (let i = 0; i < count; i++) {
    const cx = 0.22 + r() * 0.56;
    const cy = 0.22 + r() * 0.56;
    const rx = 0.07 + r() * 0.05 * severity;
    const ry = 0.06 + r() * 0.04 * severity;
    const p = blob(cx, cy, rx, ry, r, 18, 0.2);
    fillBlob(ctx, p, size, size, `rgba(${178 + severity * 10},${70 - severity * 8},${74 - severity * 6},0.92)`, 3);
    ctx.fillStyle = "rgba(245,240,235,0.75)";
    for (let j = 0; j < 40 * severity; j++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 0.8;
      ctx.beginPath();
      ctx.ellipse((cx + Math.cos(a) * rx * d) * size, (cy + Math.sin(a) * ry * d) * size, 1 + r() * 3, 1 + r() * 1.6, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    regions.push({ label: "plaque", polygon: p });
  }
  grain(ctx, size, size, r, 12);
  return { src: canvas.toDataURL("image/png"), w: size, h: size, regions };
}

// ---------------------------------------------------------------- blood smear
export interface SmearScene extends SynthImage {
  boxes: Box[];
}

export function drawSmear(seed: number, opts: { malaria: boolean; anemia: boolean }, size = 512): SmearScene {
  const { canvas, ctx } = make(size);
  const w = size;
  const r = rng(seed);
  ctx.fillStyle = "#f4e3e6";
  ctx.fillRect(0, 0, w, w);
  const boxes: Box[] = [];
  const inField = (x: number, y: number) => Math.hypot(x - 0.5, y - 0.5) < 0.4;
  const place = () => {
    for (let i = 0; i < 40; i++) {
      const x = 0.08 + r() * 0.84;
      const y = 0.08 + r() * 0.84;
      if (inField(x, y)) return [x, y] as const;
    }
    return [0.5, 0.5] as const;
  };
  const conf = () => 0.82 + r() * 0.17;
  const nRbc = opts.anemia ? 30 : 62;
  const nMal = opts.malaria ? 3 + Math.floor(r() * 3) : 0;
  for (let i = 0; i < nRbc; i++) {
    const [x, y] = place();
    const rad = 0.026 + r() * 0.006;
    const infected = i < nMal;
    const g = ctx.createRadialGradient(x * w, y * w, rad * w * 0.15, x * w, y * w, rad * w);
    g.addColorStop(0, "rgba(246,214,214,0.95)");
    g.addColorStop(0.55, "rgba(222,128,138,0.92)");
    g.addColorStop(1, "rgba(196,96,112,0.95)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x * w, y * w, rad * w, 0, Math.PI * 2);
    ctx.fill();
    if (infected) {
      ctx.strokeStyle = "#5b2a86";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc((x + 0.006) * w, (y - 0.004) * w, rad * w * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#3d1466";
      ctx.beginPath();
      ctx.arc((x + 0.006 + rad * 0.36) * w, (y - 0.004) * w, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    boxes.push({ cls: infected ? "malaria" : "rbc", x: x - rad, y: y - rad, w: rad * 2, h: rad * 2, confidence: conf() });
  }
  const nWbc = 2 + Math.floor(r() * 3) + (opts.malaria ? 3 : 0);
  for (let i = 0; i < nWbc; i++) {
    const [x, y] = place();
    const rad = 0.045;
    ctx.fillStyle = "rgba(206,190,226,0.95)";
    ctx.beginPath();
    ctx.arc(x * w, y * w, rad * w, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5a3a96";
    for (let j = 0; j < 3; j++) {
      ctx.beginPath();
      ctx.arc((x + (r() - 0.5) * 0.035) * w, (y + (r() - 0.5) * 0.035) * w, rad * w * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    boxes.push({ cls: "wbc", x: x - rad, y: y - rad, w: rad * 2, h: rad * 2, confidence: conf() });
  }
  const nPlt = 8 + Math.floor(r() * 6);
  for (let i = 0; i < nPlt; i++) {
    const [x, y] = place();
    const rad = 0.008;
    ctx.fillStyle = "#7a55a8";
    ctx.beginPath();
    ctx.arc(x * w, y * w, rad * w, 0, Math.PI * 2);
    ctx.fill();
    boxes.push({ cls: "platelet", x: x - rad * 1.6, y: y - rad * 1.6, w: rad * 3.2, h: rad * 3.2, confidence: conf() });
  }
  // Eyepiece vignette
  const v = ctx.createRadialGradient(w / 2, w / 2, w * 0.4, w / 2, w / 2, w * 0.5);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(0.5, "rgba(0,0,0,0.92)");
  v.addColorStop(1, "#000");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, w);
  return { src: canvas.toDataURL("image/png"), w, h: w, boxes };
}

// ---------------------------------------------------------------- ground truth export
export function drawMask(polys: LabeledPolygon[], colors: Record<string, string>, size = 512): string {
  const { canvas, ctx } = make(size);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  for (const p of polys) {
    const c = colors[p.label];
    if (c) fillBlob(ctx, p.polygon, size, size, c);
  }
  return canvas.toDataURL("image/png");
}

export interface CocoImage {
  file_name: string;
  width: number;
  height: number;
  polys: LabeledPolygon[];
}

export function toCoco(images: CocoImage[], categories: string[]) {
  const annotations: unknown[] = [];
  let annId = 1;
  images.forEach((img, i) => {
    for (const p of img.polys) {
      const cat = categories.indexOf(p.label);
      if (cat < 0) continue;
      const xs = p.polygon.map((q) => q[0] * img.width);
      const ys = p.polygon.map((q) => q[1] * img.height);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      let area = 0;
      for (let j = 0; j < xs.length; j++) {
        const k = (j + 1) % xs.length;
        area += (xs[j] ?? 0) * (ys[k] ?? 0) - (xs[k] ?? 0) * (ys[j] ?? 0);
      }
      annotations.push({
        id: annId++,
        image_id: i + 1,
        category_id: cat + 1,
        segmentation: [p.polygon.flatMap((q) => [+(q[0] * img.width).toFixed(1), +(q[1] * img.height).toFixed(1)])],
        bbox: [x, y, Math.max(...xs) - x, Math.max(...ys) - y].map((n) => +n.toFixed(1)),
        area: +(Math.abs(area) / 2).toFixed(1),
        iscrowd: 0,
      });
    }
  });
  return {
    info: { description: "MedVision OS synthetic dataset (no real patient data)", version: "1.0" },
    images: images.map((img, i) => ({ id: i + 1, file_name: img.file_name, width: img.width, height: img.height })),
    categories: categories.map((name, i) => ({ id: i + 1, name })),
    annotations,
  };
}
