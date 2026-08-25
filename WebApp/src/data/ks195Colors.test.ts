import { describe, expect, it } from "vitest";

import {
  findClosestKS195Color,
  KS195_COLOR_COUNT,
  KS195_COLOR_FAMILIES,
  KS195_COLOR_PRESETS,
} from "./ks195Colors";

describe("KS195 color references", () => {
  it("contains the complete 195-color structure", () => {
    expect(KS195_COLOR_FAMILIES).toHaveLength(11);
    expect(KS195_COLOR_COUNT).toBe(195);
    expect(KS195_COLOR_PRESETS).toHaveLength(195);

    const countGroup = (group: string) => KS195_COLOR_PRESETS.filter((preset) => preset.group === group).length;
    expect(countGroup("tone")).toBe(130);
    expect(countGroup("wheel")).toBe(40);
    expect(countGroup("basic")).toBe(15);
    expect(countGroup("neutral")).toBe(10);
  });

  it("provides valid screen colors and Munsell references", () => {
    for (const preset of KS195_COLOR_PRESETS) {
      expect(preset.hex).toMatch(/^#[0-9A-F]{6}$/);
      expect(preset.munsell.length).toBeGreaterThan(0);
    }
  });

  it("finds the nearest family for an existing preset", () => {
    expect(findClosestKS195Color("#0065A2").family.id).toBe("blue");
    expect(findClosestKS195Color("#797979").family.id).toBe("neutral");
  });
});
