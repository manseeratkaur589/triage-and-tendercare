import { describe, expect, it } from "vitest";
import {
  areaCm2FromCoin,
  cToF,
  findContradictions,
  isFever,
  orderStatus,
  pasiTotal,
  type PasiInput,
} from "@/lib/clinical";
import en from "@/locales/en.json";
import es from "@/locales/es.json";
import hi from "@/locales/hi.json";
import zh from "@/locales/zh-TW.json";

describe("clinical rules", () => {
  it("raises the fever alert only above 38.0°C", () => {
    expect(isFever(38.0)).toBe(false);
    expect(isFever(38.1)).toBe(true);
    expect(isFever(39.1)).toBe(true);
  });

  it("converts °C to °F", () => {
    expect(cToF(38)).toBeCloseTo(100.4);
  });

  it("computes the PASI total with the standard region weights", () => {
    const max = { erythema: 4, induration: 4, desquamation: 4, area: 6 };
    const input: PasiInput = { head: max, upper: max, trunk: max, lower: max };
    expect(pasiTotal(input)).toBe(72);
    const zero = { erythema: 0, induration: 0, desquamation: 0, area: 0 };
    expect(
      pasiTotal({
        head: zero,
        upper: zero,
        trunk: { erythema: 2, induration: 1, desquamation: 3, area: 2 },
        lower: zero,
      }),
    ).toBe(3.6);
  });

  it("derives cm² from the reference coin", () => {
    // 100px ring around a 25mm coin = 4px/mm; 1600px² of wound = 100mm² = 1cm²
    expect(areaCm2FromCoin(1600 / (400 * 400), 400, 400, 100, 25)).toBeCloseTo(1);
  });

  it("flags 'Lungs clear, afebrile' against fluid opacity and a 39.1°C fever", () => {
    const found = findContradictions(
      "Lungs clear, afebrile.",
      { bpm: 96, tempC: 39.1, spo2: 95 },
      ["effusion"],
    );
    expect(found.map((c) => c.code).sort()).toEqual(["fever", "lungs"]);
    expect(
      findContradictions("Lungs clear, afebrile.", { bpm: 70, tempC: 36.8, spo2: 98 }, []),
    ).toEqual([]);
  });

  it("moves an order Confirmed -> Dispatched -> Out for Delivery", () => {
    expect(orderStatus(0, 0)).toBe("confirmed");
    expect(orderStatus(0, 12_000)).toBe("dispatched");
    expect(orderStatus(0, 30_000)).toBe("outForDelivery");
  });
});

describe("languages", () => {
  it("has every label in Traditional Chinese, Hindi and Spanish", () => {
    const keys = Object.keys(en).sort();
    expect(Object.keys(zh).sort()).toEqual(keys);
    expect(Object.keys(hi).sort()).toEqual(keys);
    expect(Object.keys(es).sort()).toEqual(keys);
  });
});
