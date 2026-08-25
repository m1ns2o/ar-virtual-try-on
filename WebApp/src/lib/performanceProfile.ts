export type PerformanceTier = "low" | "balanced" | "high";

export interface PerformanceSignals {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  coarsePointer: boolean;
  viewportWidth: number;
  viewportHeight: number;
}

export interface PerformanceProfile {
  tier: PerformanceTier;
  cameraWidth: number;
  cameraHeight: number;
  cameraFps: number;
  inferenceLongEdge: number;
  inferenceIntervalMs: number;
  renderDpr: number;
  overlayDpr: number;
  renderFps: number;
  antialias: boolean;
}

const PROFILES: Record<PerformanceTier, Omit<PerformanceProfile, "tier">> = {
  low: {
    cameraWidth: 720,
    cameraHeight: 1280,
    cameraFps: 24,
    inferenceLongEdge: 256,
    inferenceIntervalMs: 67,
    renderDpr: 1,
    overlayDpr: 1,
    renderFps: 24,
    antialias: false,
  },
  balanced: {
    cameraWidth: 720,
    cameraHeight: 1280,
    cameraFps: 24,
    inferenceLongEdge: 288,
    inferenceIntervalMs: 50,
    renderDpr: 1,
    overlayDpr: 1,
    renderFps: 30,
    antialias: false,
  },
  high: {
    cameraWidth: 1280,
    cameraHeight: 720,
    cameraFps: 30,
    inferenceLongEdge: 384,
    inferenceIntervalMs: 33,
    renderDpr: 1.5,
    overlayDpr: 1.5,
    renderFps: 60,
    antialias: true,
  },
};

export function resolvePerformanceProfile(signals: PerformanceSignals): PerformanceProfile {
  const cores = signals.hardwareConcurrency ?? 8;
  const memory = signals.deviceMemory ?? 8;
  const shortEdge = Math.min(signals.viewportWidth, signals.viewportHeight);
  const constrained = cores <= 4 || memory <= 4;
  const tabletOrPhone = signals.coarsePointer && shortEdge < 1100;
  const tier: PerformanceTier = constrained ? "low" : tabletOrPhone ? "balanced" : "high";
  return { tier, ...PROFILES[tier] };
}

export function runtimePerformanceProfile(): PerformanceProfile {
  const extended = navigator as Navigator & { deviceMemory?: number };
  return resolvePerformanceProfile({
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: extended.deviceMemory,
    coarsePointer: window.matchMedia?.("(pointer: coarse)").matches ?? false,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
  });
}
