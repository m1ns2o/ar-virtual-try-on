import { describe, expect, it } from "vitest";

import {
  createDefaultAppearance,
  DEFAULT_LOWER_SIZE_SCALE,
  GARMENTS,
  GARMENT_SIZE_MAX,
  GARMENT_SIZE_MIN,
  normalizeGarmentSize,
} from "./garments";

describe("garment size appearance", () => {
  it("starts lower garments slightly larger than other garments", () => {
    for (const garment of GARMENTS) {
      const expected = garment.slot === "lower" ? DEFAULT_LOWER_SIZE_SCALE : 1;
      expect(createDefaultAppearance(garment).sizeScale).toBe(expected);
    }
  });

  it("keeps stored and slider values inside the subtle adjustment range", () => {
    expect(normalizeGarmentSize(0.5)).toBe(GARMENT_SIZE_MIN);
    expect(normalizeGarmentSize(1.5)).toBe(GARMENT_SIZE_MAX);
    expect(normalizeGarmentSize(1.07)).toBe(1.07);
    expect(normalizeGarmentSize(undefined)).toBe(1);
  });
});
