import { describe, expect, it } from "vitest";

import { nextCameraIndex } from "./cameraDevices";

describe("camera device cycling", () => {
  it("cycles through every detected camera using zero-based indices", () => {
    for (const cameraCount of [2, 3, 5]) {
      let currentIndex = 0;
      const visited = [currentIndex];
      for (let step = 0; step < cameraCount; step += 1) {
        currentIndex = nextCameraIndex(currentIndex, cameraCount);
        visited.push(currentIndex);
      }
      expect(visited).toEqual([...Array.from({ length: cameraCount }, (_, index) => index), 0]);
    }
  });

  it("falls back safely for missing or stale device indices", () => {
    expect(nextCameraIndex(-1, 3)).toBe(0);
    expect(nextCameraIndex(5, 3)).toBe(0);
    expect(nextCameraIndex(0, 1)).toBe(0);
    expect(nextCameraIndex(0, 0)).toBe(0);
  });
});
