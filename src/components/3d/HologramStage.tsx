import { ClientOnly } from "@tanstack/react-router";
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { HOTSPOTS, type HotspotId } from "./hotspots";

const AnatomyHologram = lazy(() => import("./AnatomyHologram"));

interface StageProps {
  labels: Record<HotspotId, string>;
  onOpen: (id: HotspotId) => void;
  className?: string;
}

/** Flat SVG figure with the same hotspots, used when WebGL is unavailable or crashes. */
function Fallback({ labels, onOpen }: StageProps) {
  const pos: Record<HotspotId, [number, number]> = { thoracic: [50, 29], dermal: [72, 49], vascular: [44, 68] };
  const tone = { cyan: "bg-cyan", teal: "bg-teal", coral: "bg-coral" };
  return (
    <div className="absolute inset-0">
      <svg viewBox="0 0 100 100" className="h-full w-full fill-role/10 stroke-role" strokeWidth={0.5}>
        <circle cx="50" cy="12" r="6" />
        <rect x="39" y="20" width="22" height="30" rx="8" />
        <rect x="29" y="22" width="7" height="30" rx="3.5" transform="rotate(8 32 22)" />
        <rect x="64" y="22" width="7" height="30" rx="3.5" transform="rotate(-8 68 22)" />
        <rect x="40" y="50" width="9" height="42" rx="4.5" />
        <rect x="51" y="50" width="9" height="42" rx="4.5" />
        <ellipse cx="50" cy="95" rx="24" ry="2.5" className="fill-cyan/20 stroke-cyan" />
      </svg>
      {HOTSPOTS.map((h) => (
        <button
          key={h.id}
          type="button"
          onClick={() => onOpen(h.id)}
          className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-2"
          style={{ left: `${pos[h.id][0]}%`, top: `${pos[h.id][1]}%` }}
        >
          <span className={cn("size-3.5 animate-pulse rounded-full ring-4 ring-background/60", tone[h.tone])} />
          <span className="glass rounded-full px-2.5 py-1 text-xs font-semibold">{labels[h.id]}</span>
        </button>
      ))}
    </div>
  );
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function cssColor(name: string, scope: Element = document.body) {
  // Resolve the design token to an rgb() string three.js understands.
  const probe = document.createElement("canvas").getContext("2d");
  const raw = getComputedStyle(scope).getPropertyValue(name).trim();
  if (!probe) return "#06b6d4";
  probe.fillStyle = "#06b6d4";
  probe.fillStyle = raw;
  probe.fillRect(0, 0, 1, 1);
  const d = probe.getImageData(0, 0, 1, 1).data;
  return `rgb(${d[0] ?? 0}, ${d[1] ?? 0}, ${d[2] ?? 0})`;
}

function Stage(props: StageProps & { roleKey: string }) {
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [colors, setColors] = useState<{ cyan: string; teal: string; coral: string; role: string } | null>(null);
  useEffect(() => {
    try {
      const c = document.createElement("canvas");
      setWebgl(Boolean(c.getContext("webgl2") ?? c.getContext("webgl")));
    } catch {
      setWebgl(false);
    }
  }, []);
  useEffect(() => {
    const el = document.querySelector("[data-role]") ?? document.body;
    setColors({ cyan: cssColor("--cyan"), teal: cssColor("--teal"), coral: cssColor("--coral"), role: cssColor("--role", el) });
  }, [props.roleKey]);

  const fallback = <Fallback {...props} />;
  if (webgl === false) return fallback;
  if (!webgl || !colors) return null;
  return (
    <Boundary fallback={fallback}>
      <Suspense fallback={null}>
        <AnatomyHologram labels={props.labels} colors={colors} onOpen={props.onOpen} />
      </Suspense>
    </Boundary>
  );
}

export function HologramStage(props: StageProps & { roleKey: string }) {
  return (
    <div className={cn("relative overflow-hidden", props.className)}>
      <ClientOnly fallback={null}>
        <Stage {...props} />
      </ClientOnly>
    </div>
  );
}
