import { describe, expect, it } from "vitest";

import { resolvePerformanceProfile } from "./performanceProfile";

describe("resolvePerformanceProfile", () => {
  it("uses a balanced profile for a capable portrait tablet", () => {
    const profile = resolvePerformanceProfile({
      hardwareConcurrency: 8,
      deviceMemory: 8,
      coarsePointer: true,
      viewportWidth: 800,
      viewportHeight: 1280,
    });

    expect(profile.tier).toBe("balanced");
    expect(profile.renderDpr).toBe(1);
    expect(profile.renderFps).toBe(30);
    expect(profile.antialias).toBe(false);
  });

  it("protects low-memory devices even with a large viewport", () => {
    const profile = resolvePerformanceProfile({
      hardwareConcurrency: 8,
      deviceMemory: 4,
      coarsePointer: true,
      viewportWidth: 1200,
      viewportHeight: 1920,
    });

    expect(profile.tier).toBe("low");
    expect(profile.inferenceIntervalMs).toBe(67);
    expect(profile.renderFps).toBe(24);
  });

  it("keeps the high-quality profile on desktop", () => {
    const profile = resolvePerformanceProfile({
      hardwareConcurrency: 12,
      deviceMemory: 16,
      coarsePointer: false,
      viewportWidth: 1440,
      viewportHeight: 900,
    });

    expect(profile.tier).toBe("high");
    expect(profile.renderDpr).toBe(1.5);
    expect(profile.antialias).toBe(true);
  });
});
