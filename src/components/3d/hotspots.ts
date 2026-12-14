export type HotspotId = "thoracic" | "dermal" | "vascular";

/** Position in the body's local space (the figure is ~3.4 units tall, centred on 0). */
export const HOTSPOTS: { id: HotspotId; position: [number, number, number]; tone: "cyan" | "teal" | "coral" }[] = [
  { id: "thoracic", position: [0, 0.78, 0.26], tone: "cyan" },
  { id: "dermal", position: [0.74, 0.02, 0.12], tone: "teal" },
  { id: "vascular", position: [-0.2, -0.72, 0.18], tone: "coral" },
];
