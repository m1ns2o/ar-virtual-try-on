import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type {
  NormalizedLandmark,
  PoseLandmarker,
} from "@mediapipe/tasks-vision";

import { nextCameraIndex } from "../lib/cameraDevices";
import { mapPacketLandmarks, type MediaFitMode } from "../lib/coordinates";
import { evaluatePoseQuality, FitStabilizer } from "../lib/fit";
import { runtimePerformanceProfile } from "../lib/performanceProfile";
import { PoseFilter } from "../lib/poseFilter";
import type { GarmentDefinition, MediaPipePosePacket, PoseFrame, PoseLandmark } from "../types/pose";
import type { PoseWorkerRequest, PoseWorkerResponse } from "../types/poseWorker";

export type TrackerPhase = "idle" | "requesting" | "loadingModel" | "running" | "error";
export type TrackerErrorCode = "insecure" | "unsupported" | "denied" | "noCamera" | "camera" | "model";

interface Options {
  videoRef: RefObject<HTMLVideoElement | null>;
  stageRef: RefObject<HTMLElement | null>;
  definition: GarmentDefinition;
}

const EMPTY_FRAME: PoseFrame = {
  packet: null,
  points: Array.from({ length: 33 }, () => null),
  fit: null,
  quality: "ready",
  inferenceFps: 0,
  inferenceLatencyMs: 0,
  inferenceRoundTripMs: 0,
  inferenceSize: "—",
};

function isSupported() {
  if (!navigator.mediaDevices?.getUserMedia || typeof WebAssembly === "undefined") return false;
  const canvas = document.createElement("canvas");
  return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
}

function isSecure() {
  return window.isSecureContext || ["localhost", "127.0.0.1", "::1"].includes(location.hostname);
}

function cameraError(error: unknown): TrackerErrorCode {
  if (error instanceof DOMException) {
    if (["NotAllowedError", "SecurityError"].includes(error.name)) return "denied";
    if (["NotFoundError", "OverconstrainedError"].includes(error.name)) return "noCamera";
  }
  return "camera";
}

function cloneLandmark(landmark: NormalizedLandmark): PoseLandmark {
  const presence = (landmark as NormalizedLandmark & { presence?: number }).presence;
  return {
    x: landmark.x,
    y: landmark.y,
    z: landmark.z,
    visibility: landmark.visibility ?? 1,
    presence: presence ?? landmark.visibility ?? 1,
  };
}

function waitForVideo(video: HTMLVideoElement): Promise<void> {
  if (video.readyState >= HTMLMediaElement.HAVE_METADATA && video.videoWidth > 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => finish(new Error("Camera metadata timed out.")), 8000);
    const finish = (error?: Error) => {
      window.clearTimeout(timeout);
      video.removeEventListener("loadedmetadata", loaded);
      video.removeEventListener("error", failed);
      if (error) reject(error);
      else resolve();
    };
    const loaded = () => finish();
    const failed = () => finish(new Error("Camera video failed."));
    video.addEventListener("loadedmetadata", loaded, { once: true });
    video.addEventListener("error", failed, { once: true });
  });
}

export function usePoseTracker({ videoRef, stageRef, definition }: Options) {
  const [phase, setPhase] = useState<TrackerPhase>("idle");
  const [errorCode, setErrorCode] = useState<TrackerErrorCode | null>(null);
  const [frame, setFrame] = useState<PoseFrame>(EMPTY_FRAME);
  const [cameraIndex, setCameraIndex] = useState(0);
  const [cameraCount, setCameraCount] = useState(0);
  const [switchingCamera, setSwitchingCamera] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraDeviceIdRef = useRef<string | null>(null);
  const cameraIndexRef = useRef(0);
  const previewFitRef = useRef<MediaFitMode>("cover");
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const rafRef = useRef(0);
  const sessionRef = useRef(0);
  const startingRef = useRef(false);
  const definitionRef = useRef(definition);
  const filterRef = useRef(new PoseFilter());
  const fitRef = useRef(new FitStabilizer());
  const wasFittedRef = useRef(false);

  useEffect(() => {
    definitionRef.current = definition;
    fitRef.current.reset();
  }, [definition]);

  const refreshPreviewFit = useCallback(() => {
    const objectFit = videoRef.current ? window.getComputedStyle(videoRef.current).objectFit : "cover";
    previewFitRef.current = objectFit === "contain" ? "contain" : "cover";
  }, [videoRef]);

  useEffect(() => {
    refreshPreviewFit();
    window.addEventListener("resize", refreshPreviewFit);
    return () => window.removeEventListener("resize", refreshPreviewFit);
  }, [refreshPreviewFit]);

  const refreshCameraDevices = useCallback(async (stream = streamRef.current) => {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    try {
      const devices = (await navigator.mediaDevices.enumerateDevices()).filter(
        (device) => device.kind === "videoinput",
      );
      const activeDeviceId = stream?.getVideoTracks()[0]?.getSettings().deviceId;
      const activeIndex = activeDeviceId ? devices.findIndex((device) => device.deviceId === activeDeviceId) : -1;
      const resolvedIndex = activeIndex >= 0
        ? activeIndex
        : Math.min(cameraIndexRef.current, Math.max(0, devices.length - 1));
      cameraIndexRef.current = resolvedIndex;
      setCameraIndex(resolvedIndex);
      setCameraCount(devices.length);
      if (activeDeviceId) cameraDeviceIdRef.current = activeDeviceId;
      return devices;
    } catch {
      return [];
    }
  }, []);

  const release = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    workerRef.current?.terminate();
    workerRef.current = null;
    try {
      landmarkerRef.current?.close();
    } catch {
      // A partially initialized task may already be closed.
    }
    landmarkerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    filterRef.current.reset();
    fitRef.current.reset();
    wasFittedRef.current = false;
  }, [videoRef]);

  const start = useCallback(async () => {
    if (startingRef.current) return;
    startingRef.current = true;
    const session = sessionRef.current + 1;
    sessionRef.current = session;
    release();
    setErrorCode(null);
    setFrame(EMPTY_FRAME);

    if (!isSecure()) {
      setErrorCode("insecure");
      setPhase("error");
      startingRef.current = false;
      return;
    }
    if (!isSupported()) {
      setErrorCode("unsupported");
      setPhase("error");
      startingRef.current = false;
      return;
    }

    const device = runtimePerformanceProfile();
    const video = videoRef.current;
    if (!video) {
      setErrorCode("camera");
      setPhase("error");
      startingRef.current = false;
      return;
    }

    setPhase("requesting");
    try {
      const selectedDeviceId = cameraDeviceIdRef.current;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          ...(selectedDeviceId
            ? { deviceId: { exact: selectedDeviceId } }
            : { facingMode: { ideal: "user" } }),
          width: { ideal: device.cameraWidth },
          height: { ideal: device.cameraHeight },
          frameRate: { ideal: device.cameraFps, max: 30 },
        },
      });
      if (sessionRef.current !== session) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      video.srcObject = stream;
      await waitForVideo(video);
      await video.play();
      refreshPreviewFit();
      await refreshCameraDevices(stream);
      stream.getVideoTracks()[0]?.addEventListener(
        "ended",
        () => {
          if (sessionRef.current !== session) return;
          release();
          setErrorCode("camera");
          setPhase("error");
        },
        { once: true },
      );
    } catch (error) {
      if (sessionRef.current === session) {
        release();
        setErrorCode(cameraError(error));
        setPhase("error");
      }
      startingRef.current = false;
      return;
    }

    setPhase("loadingModel");
    const base = import.meta.env.BASE_URL;
    const wasmPath = new URL(`${base}mediapipe/wasm`, location.origin).href;
    const modelPath = new URL(`${base}models/pose_landmarker_lite.task`, location.origin).href;
    let poseWorker: Worker | null = null;
    try {
      if (typeof Worker !== "undefined" && typeof createImageBitmap === "function") {
        poseWorker = new Worker(new URL("../workers/poseLandmarker.worker.ts", import.meta.url), { type: "module" });
        workerRef.current = poseWorker;
        await waitForPoseWorker(poseWorker, wasmPath, modelPath);
      } else {
        const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
        const fileset = await FilesetResolver.forVisionTasks(wasmPath);
        landmarkerRef.current = await PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: modelPath, delegate: "CPU" },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
          outputSegmentationMasks: false,
        });
      }
      if (sessionRef.current !== session) {
        poseWorker?.terminate();
        landmarkerRef.current?.close();
        landmarkerRef.current = null;
        return;
      }
    } catch {
      if (sessionRef.current === session) {
        release();
        setErrorCode("model");
        setPhase("error");
      }
      startingRef.current = false;
      return;
    }

    if (sessionRef.current !== session) return;
    setPhase("running");
    startingRef.current = false;
    const inferenceCanvas = document.createElement("canvas");
    const context = inferenceCanvas.getContext("2d", { alpha: false });
    if (!context) {
      release();
      setErrorCode("unsupported");
      setPhase("error");
      return;
    }

    let lastInferenceAt = 0;
    let lastVideoTime = -1;
    let interval = device.inferenceIntervalMs;
    let longEdge = device.inferenceLongEdge;
    let durationEma = 0;
    let fastFrames = 0;
    let inferenceInFlight = false;
    let fpsWindowStarted = performance.now();
    let fpsFrames = 0;
    let measuredFps = 0;

    const publish = (
      landmarks: PoseLandmark[],
      worldLandmarks: PoseLandmark[] | undefined,
      timestampMs: number,
      frameWidth: number,
      frameHeight: number,
      latencyMs: number,
      roundTripMs: number,
    ) => {
      const packet: MediaPipePosePacket | null =
        landmarks.length >= 33
          ? {
              version: 1,
              timestamp: timestampMs / 1000,
              frameWidth,
              frameHeight,
              displayRotationDegrees: 0,
              inputMirrored: false,
              previewMirrored: true,
              landmarks,
              worldLandmarks,
            }
          : null;
      const stageRect = stageRef.current?.getBoundingClientRect();
      const mapped =
        packet && stageRect
          ? mapPacketLandmarks(
              packet,
              { width: stageRect.width, height: stageRect.height },
              previewFitRef.current,
            )
          : Array.from({ length: 33 }, () => null);
      const filtered = filterRef.current.update(mapped, timestampMs);
      const fit = fitRef.current.update(filtered, definitionRef.current, timestampMs);
      const quality = evaluatePoseQuality(filtered, fit, wasFittedRef.current);
      if (quality === "fitted") wasFittedRef.current = true;

      fpsFrames += 1;
      if (timestampMs - fpsWindowStarted >= 1000) {
        measuredFps = (fpsFrames * 1000) / (timestampMs - fpsWindowStarted);
        fpsFrames = 0;
        fpsWindowStarted = timestampMs;
      }
      setFrame({
        packet,
        points: filtered,
        fit,
        quality,
        inferenceFps: measuredFps,
        inferenceLatencyMs: latencyMs,
        inferenceRoundTripMs: roundTripMs,
        inferenceSize: `${frameWidth}×${frameHeight}`,
      });
    };

    const adaptInferenceBudget = (duration: number) => {
      durationEma = durationEma === 0 ? duration : durationEma * 0.85 + duration * 0.15;
      if (durationEma > 58) {
        longEdge = 224;
        interval = 67;
        fastFrames = 0;
      } else if (durationEma > 38) {
        longEdge = Math.min(longEdge, 256);
        interval = Math.max(device.inferenceIntervalMs, 50);
        fastFrames = 0;
      } else if (durationEma < 28) {
        fastFrames += 1;
        if (fastFrames >= 90) {
          longEdge = device.inferenceLongEdge;
          interval = device.inferenceIntervalMs;
          fastFrames = 0;
        }
      } else {
        fastFrames = 0;
      }
    };

    if (poseWorker) {
      poseWorker.onmessage = (event: MessageEvent<PoseWorkerResponse>) => {
        if (sessionRef.current !== session) return;
        const response = event.data;
        if (response.type === "result") {
          inferenceInFlight = false;
          adaptInferenceBudget(response.durationMs);
          publish(
            response.landmarks,
            response.worldLandmarks,
            response.timestampMs,
            response.frameWidth,
            response.frameHeight,
            response.durationMs,
            performance.now() - response.timestampMs,
          );
        } else if (response.type === "error") {
          inferenceInFlight = false;
        }
      };
      poseWorker.onerror = () => {
        if (sessionRef.current !== session) return;
        release();
        setErrorCode("model");
        setPhase("error");
      };
    }

    const scheduleInference = (callback: (now: number) => void) => {
      rafRef.current = requestAnimationFrame(callback);
    };

    const infer = (now: number) => {
      if (sessionRef.current !== session || (!poseWorker && !landmarkerRef.current)) return;
      scheduleInference(infer);
      if (document.visibilityState !== "visible") {
        return;
      }
      if (
        video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
        inferenceInFlight ||
        video.currentTime === lastVideoTime ||
        now - lastInferenceAt < interval
      ) {
        return;
      }
      lastInferenceAt = now;
      lastVideoTime = video.currentTime;
      const aspect = Math.max(0.1, video.videoWidth / Math.max(1, video.videoHeight));
      let inferenceWidth: number;
      let inferenceHeight: number;
      if (aspect >= 1) {
        inferenceWidth = longEdge;
        inferenceHeight = Math.max(1, Math.round(longEdge / aspect));
      } else {
        inferenceHeight = longEdge;
        inferenceWidth = Math.max(1, Math.round(longEdge * aspect));
      }
      if (poseWorker) {
        inferenceInFlight = true;
        if (inferenceCanvas.width !== inferenceWidth) inferenceCanvas.width = inferenceWidth;
        if (inferenceCanvas.height !== inferenceHeight) inferenceCanvas.height = inferenceHeight;
        context.drawImage(video, 0, 0, inferenceWidth, inferenceHeight);
        void createImageBitmap(inferenceCanvas).then((bitmap) => {
          if (sessionRef.current !== session || workerRef.current !== poseWorker) {
            bitmap.close();
            inferenceInFlight = false;
            return;
          }
          const request: PoseWorkerRequest = {
            type: "frame",
            bitmap,
            timestampMs: now,
            frameWidth: inferenceWidth,
            frameHeight: inferenceHeight,
          };
          poseWorker.postMessage(request, [bitmap]);
        }).catch(() => {
          inferenceInFlight = false;
        });
        return;
      }

      if (inferenceCanvas.width !== inferenceWidth) inferenceCanvas.width = inferenceWidth;
      if (inferenceCanvas.height !== inferenceHeight) inferenceCanvas.height = inferenceHeight;
      context.drawImage(video, 0, 0, inferenceWidth, inferenceHeight);
      const startedAt = performance.now();
      try {
        const result = landmarkerRef.current!.detectForVideo(inferenceCanvas, now);
        const duration = performance.now() - startedAt;
        publish(
          result.landmarks[0]?.map(cloneLandmark) ?? [],
          result.worldLandmarks[0]?.map(cloneLandmark),
          now,
          inferenceWidth,
          inferenceHeight,
          duration,
          duration,
        );
        adaptInferenceBudget(duration);
      } catch {
        // Ignore a single malformed frame while the camera rotates or resizes.
      }
    };
    scheduleInference(infer);
  }, [refreshCameraDevices, refreshPreviewFit, release, stageRef, videoRef]);

  const switchCamera = useCallback(async () => {
    if (startingRef.current || switchingCamera) return;
    setSwitchingCamera(true);
    try {
      const devices = await refreshCameraDevices();
      if (devices.length <= 1) return;
      const activeDeviceId = streamRef.current?.getVideoTracks()[0]?.getSettings().deviceId;
      const activeIndex = activeDeviceId
        ? devices.findIndex((device) => device.deviceId === activeDeviceId)
        : cameraIndexRef.current;
      const nextIndex = nextCameraIndex(activeIndex, devices.length);
      cameraIndexRef.current = nextIndex;
      cameraDeviceIdRef.current = devices[nextIndex].deviceId;
      setCameraIndex(nextIndex);
      await start();
    } finally {
      setSwitchingCamera(false);
    }
  }, [refreshCameraDevices, start, switchingCamera]);

  useEffect(() => {
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.addEventListener) return;
    const handleDeviceChange = () => void refreshCameraDevices();
    mediaDevices.addEventListener("devicechange", handleDeviceChange);
    return () => mediaDevices.removeEventListener("devicechange", handleDeviceChange);
  }, [refreshCameraDevices]);

  useEffect(
    () => () => {
      sessionRef.current += 1;
      release();
    },
    [release],
  );

  return {
    phase,
    errorCode,
    frame,
    start,
    switchCamera,
    cameraIndex,
    cameraCount,
    switchingCamera,
  };
}

function waitForPoseWorker(worker: Worker, wasmPath: string, modelPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => finish(new Error("Pose worker initialization timed out.")), 20000);
    const finish = (error?: Error) => {
      window.clearTimeout(timeout);
      worker.onmessage = null;
      worker.onerror = null;
      if (error) reject(error);
      else resolve();
    };
    worker.onmessage = (event: MessageEvent<PoseWorkerResponse>) => {
      if (event.data.type === "ready") finish();
      if (event.data.type === "error") {
        console.error("Pose worker initialization failed:", event.data.message);
        finish(new Error(event.data.message));
      }
    };
    worker.onerror = (event) => {
      console.error("Pose worker failed to load:", event.message);
      finish(new Error("Pose worker failed to load."));
    };
    const request: PoseWorkerRequest = { type: "init", wasmPath, modelPath };
    worker.postMessage(request);
  });
}
