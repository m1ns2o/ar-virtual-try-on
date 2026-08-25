import { describe, expect, it } from "vitest";

import { resolveGarmentSurface } from "./garmentSurface";

describe("garment surface color", () => {
  it("uses the selected color without an albedo map in solid mode", () => {
    expect(resolveGarmentSurface("#32C97B", null)).toEqual({
      color: "#32C97B",
      colorMap: null,
    });
  });

  it("uses a white tint so generated pattern colors remain unchanged", () => {
    const patternTexture = { id: "pattern" };
    expect(resolveGarmentSurface("#32C97B", patternTexture)).toEqual({
      color: "#ffffff",
      colorMap: patternTexture,
    });
  });
});
