import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { CameraStage } from "./components/CameraStage";
import { ControlPanel } from "./components/ControlPanel";
import { StatusPill } from "./components/StatusPill";
import { createDefaultAppearance, findGarment, GARMENTS, normalizeGarmentSize } from "./data/garments";
import { usePoseTracker } from "./hooks/usePoseTracker";
import { ko } from "./i18n/ko";
import { captureTryOn, saveCapture } from "./lib/capture";
import { createDebugPoseFrame } from "./lib/debugPose";
import { buildGarmentFit } from "./lib/fit";
import type { GarmentAppearance, GarmentDefinition, PoseFrame } from "./types/pose";

const APPEARANCE_KEY = "ibobom-appearances-v2";
type EditorSlot = "upper" | "lower";
interface OutfitSelection { upperId: string; lowerId: string | null; }

function firstGarment(...slots: GarmentDefinition["slot"][]) {
  const garment = GARMENTS.find((item) => slots.includes(item.slot));
  if (!garment) throw new Error("Required garment slot is missing.");
  return garment.id;
}

function defaultAppearances(): Record<string, GarmentAppearance> {
  return Object.fromEntries(GARMENTS.map((garment) => [garment.id, createDefaultAppearance(garment)]));
}

function readAppearances(): Record<string, GarmentAppearance> {
  const defaults = defaultAppearances();
  try {
    const stored = JSON.parse(localStorage.getItem(APPEARANCE_KEY) ?? "{}") as Record<string, GarmentAppearance>;
    for (const garment of GARMENTS) {
      const saved = stored[garment.id] as (Partial<GarmentAppearance> & {
        stripeEnabled?: boolean;
        stripeColor?: string;
      }) | undefined;
      if (!saved) continue;
      const fallback = defaults[garment.id].stripeColors;
      const stripeColors: GarmentAppearance["stripeColors"] = [
        saved.stripeColors?.[0] ?? saved.stripeColor ?? fallback[0],
        saved.stripeColors?.[1] ?? fallback[1],
        saved.stripeColors?.[2] ?? fallback[2],
      ];
      defaults[garment.id] = {
        ...defaults[garment.id],
        ...saved,
        sizeScale: normalizeGarmentSize(saved.sizeScale),
        stripeColors,
        stripeColorCount: saved.stripeColorCount === 3 ? 3 : saved.stripeColorCount === 2 ? 2 : 1,
        pattern: saved.pattern ?? (saved.stripeEnabled ? "stripes" : "none"),
      };
    }
  } catch {
    // Invalid local preferences are safely ignored.
  }
  return defaults;
}

function runningFit(frame: PoseFrame, definition: GarmentDefinition, phase: string) {
  return phase === "running" ? buildGarmentFit(frame.points, definition) : null;
}

export function App() {
  const stageRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderGarmentFrameRef = useRef<(() => void) | null>(null);
  const [outfit, setOutfit] = useState<OutfitSelection>(() => ({
    upperId: firstGarment("upper", "outerwear"),
    lowerId: firstGarment("lower"),
  }));
  const [editorSlot, setEditorSlot] = useState<EditorSlot>("upper");
  const [appearances, setAppearances] = useState(readAppearances);
  const [garmentLoading, setGarmentLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const activeGarments = useMemo(() => {
    const upper = findGarment(outfit.upperId);
    return upper.slot === "onePiece" || !outfit.lowerId ? [upper] : [upper, findGarment(outfit.lowerId)];
  }, [outfit]);
  const selectedId = editorSlot === "upper" ? outfit.upperId : outfit.lowerId ?? outfit.upperId;
  const definition = useMemo(() => findGarment(selectedId), [selectedId]);
  const appearance = appearances[selectedId] ?? createDefaultAppearance(definition);
  const tracker = usePoseTracker({ videoRef, stageRef, definition: activeGarments[0] });
  const debugPose = import.meta.env.DEV && new URLSearchParams(window.location.search).get("debugPose") === "1";
  const debugFrame = useMemo<PoseFrame | null>(
    () => (debugPose ? createDebugPoseFrame(activeGarments[0]) : null),
    [activeGarments, debugPose],
  );
  const visibleFrame = debugFrame ?? tracker.frame;
  const visiblePhase = debugFrame ? "running" : tracker.phase;

  useEffect(() => {
    if (debugPose) return;
    const timeout = window.setTimeout(() => void tracker.start(), 0);
    return () => window.clearTimeout(timeout);
  }, [debugPose, tracker.start]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      try {
        localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearances));
      } catch {
        // The fitting experience remains usable when storage is unavailable or full.
      }
    }, 180);
    return () => window.clearTimeout(timeout);
  }, [appearances]);
  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const selectGarment = useCallback((garment: GarmentDefinition) => {
    if (garment.slot === "lower") {
      const deselecting = outfit.lowerId === garment.id;
      setOutfit((current) => ({ ...current, lowerId: deselecting ? null : garment.id }));
      setEditorSlot(deselecting ? "upper" : "lower");
    } else {
      setOutfit((current) => ({ ...current, upperId: garment.id }));
      setEditorSlot("upper");
    }
  }, [outfit.lowerId]);

  const updateAppearance = useCallback((next: GarmentAppearance) => {
    setAppearances((current) => ({ ...current, [selectedId]: next }));
  }, [selectedId]);

  const resetAppearance = useCallback(() => {
    setAppearances((current) => ({ ...current, [selectedId]: createDefaultAppearance(definition) }));
  }, [definition, selectedId]);

  const handleCanvas = useCallback((canvas: HTMLCanvasElement, renderFrame: () => void) => {
    webglCanvasRef.current = canvas;
    renderGarmentFrameRef.current = renderFrame;
  }, []);
  const handleGarmentLoading = useCallback((loading: boolean) => setGarmentLoading(loading), []);
  const handleGarmentError = useCallback(() => setToast(ko.errors.garment), []);

  const capture = async () => {
    if (
      tracker.phase !== "running" ||
      !tracker.frame.fit ||
      !videoRef.current ||
      !webglCanvasRef.current ||
      !renderGarmentFrameRef.current ||
      !stageRef.current
    ) {
      setToast(ko.capture.unavailable);
      return;
    }
    try {
      renderGarmentFrameRef.current();
      const blob = await captureTryOn(videoRef.current, webglCanvasRef.current, stageRef.current);
      saveCapture(blob);
      setToast(ko.capture.saved);
    } catch {
      setToast(ko.capture.failed);
    }
  };

  return (
    <div className="app-shell">
      <header className="top-bar">
        <StatusPill phase={visiblePhase} quality={visibleFrame.quality} garmentLoading={garmentLoading} />
        <div className="top-actions">
          <button
            type="button"
            className="camera-switch-button"
            onClick={() => void tracker.switchCamera()}
            disabled={Boolean(debugFrame) || visiblePhase !== "running" || tracker.cameraCount <= 1 || tracker.switchingCamera}
            aria-label={`${ko.camera.switchAction}: 현재 카메라 ${tracker.cameraIndex}, 전체 ${tracker.cameraCount}`}
            title={ko.camera.switchAction}
          >
            <span className="camera-switch-glyph" aria-hidden="true">
              <svg className="camera-switch-camera" viewBox="0 0 28 24">
                <path d="M8 8h2.2l1.5-2h4.6l1.5 2H20a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z" />
                <circle cx="14" cy="13.5" r="3" />
              </svg>
              <svg className="camera-switch-flip" viewBox="0 0 28 24">
                <path d="M4.5 8.5A10.5 10.5 0 0 1 22 5.5m-17.5 0v3h3" />
                <path d="M23.5 15.5A10.5 10.5 0 0 1 6 18.5m17.5 0v-3h-3" />
              </svg>
            </span>
            <span className="camera-switch-label">{ko.camera.switchLabel}</span>
            <span className="camera-switch-count">{tracker.cameraIndex}/{tracker.cameraCount}</span>
          </button>
          <button
            type="button"
            className="capture-button"
            onClick={capture}
            aria-disabled={visiblePhase !== "running" || !visibleFrame.fit || Boolean(debugFrame)}
            title={ko.capture.action}
          >
            <span className="capture-icon" aria-hidden="true">◎</span>
            <span className="capture-label">{ko.capture.action}</span>
          </button>
        </div>
      </header>

      <div className="workspace">
        <CameraStage
          stageRef={stageRef}
          videoRef={videoRef}
          phase={visiblePhase}
          errorCode={tracker.errorCode}
          frame={visibleFrame}
          garments={activeGarments.map((item) => ({
            definition: item,
            appearance: appearances[item.id] ?? createDefaultAppearance(item),
            fit: runningFit(visibleFrame, item, visiblePhase),
          }))}
          onStart={tracker.start}
          onCanvas={handleCanvas}
          onGarmentLoading={handleGarmentLoading}
          onGarmentError={handleGarmentError}
        />
        <ControlPanel
          outfit={outfit}
          editorSlot={editorSlot}
          selected={definition}
          appearance={appearance}
          onSelect={selectGarment}
          onEditorSlotChange={setEditorSlot}
          onAppearanceChange={updateAppearance}
          onReset={resetAppearance}
        />
      </div>

      {toast ? <div className="toast" role="status" aria-live="polite">{toast}</div> : null}
    </div>
  );
}
