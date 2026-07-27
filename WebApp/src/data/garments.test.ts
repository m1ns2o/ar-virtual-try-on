import { describe, expect, it } from "vitest";

import {
  createDefaultAppearance,
  GARMENTS,
  GARMENT_SIZE_MAX,
  GARMENT_SIZE_MIN,
  normalizeGarmentSize,
} from "./garments";

describe("garment size appearance", () => {
  it("starts every garment at its natural fitted size", () => {
    for (const garment of GARMENTS) {
      expect(createDefaultAppearance(garment).sizeScale).toBe(1);
    }
  });

  it("keeps stored and slider values inside the subtle adjustment range", () => {
    expect(normalizeGarmentSize(0.5)).toBe(GARMENT_SIZE_MIN);
    expect(normalizeGarmentSize(1.5)).toBe(GARMENT_SIZE_MAX);
    expect(normalizeGarmentSize(1.07)).toBe(1.07);
    expect(normalizeGarmentSize(undefined)).toBe(1);
  });
});
