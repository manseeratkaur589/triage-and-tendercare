export type CatalogKind = "med" | "device";
export interface CatalogItem {
  id: "oximeter" | "thermometer" | "dressing" | "bpcuff" | "glucometer" | "nebulizer" | "amoxicillin" | "paracetamol" | "clobetasol" | "ibuprofen";
  kind: CatalogKind;
  price: number; // USD
}

export const CATALOG: CatalogItem[] = [
  { id: "oximeter", kind: "device", price: 29 },
  { id: "thermometer", kind: "device", price: 24 },
  { id: "dressing", kind: "device", price: 18 },
  { id: "bpcuff", kind: "device", price: 42 },
  { id: "glucometer", kind: "device", price: 35 },
  { id: "nebulizer", kind: "device", price: 58 },
  { id: "amoxicillin", kind: "med", price: 12 },
  { id: "paracetamol", kind: "med", price: 6 },
  { id: "clobetasol", kind: "med", price: 15 },
  { id: "ibuprofen", kind: "med", price: 7 },
];

export const catalogItem = (id: string) => CATALOG.find((c) => c.id === id);
export const money = (n: number) => `$${n.toFixed(2)}`;
