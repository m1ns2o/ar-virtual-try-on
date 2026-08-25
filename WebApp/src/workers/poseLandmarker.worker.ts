/// <reference lib="webworker" />

import type { NormalizedLandmark, PoseLandmarker } from "@mediapipe/tasks-vision";

import type { PoseLandmark } from "../types/pose";
import type { PoseWorkerRequest, PoseWorkerResponse } from "../types/poseWorker";

const workerScope = self as DedicatedWorkerGlobalScope;
let landmarker: PoseLandmarker | null = null;

function post(response: PoseWorkerResponse): void {
  workerScope.postMessage(response);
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

workerScope.onmessage = async (event: MessageEvent<PoseWorkerRequest>) => {
  const message = event.data;
  if (message.type === "close") {
    landmarker?.close();
    landmarker = null;
    workerScope.close();
    return;
  }

  if (message.type === "init") {
    try {
      const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
      const fileset = await FilesetResolver.forVisionTasks(message.wasmPath, true);
      landmarker = await PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: message.modelPath, delegate: "CPU" },
        runningMode: "VIDEO",
        numPoses: 1,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
        minTrackingConfidence: 0.45,
        outputSegmentationMasks: false,
      });
      post({ type: "ready" });
    } catch (error) {
      post({ type: "error", phase: "init", message: error instanceof Error ? error.message : "init failed" });
    }
    return;
  }

  if (!landmarker) {
    message.bitmap.close();
    post({ type: "error", phase: "frame", message: "Pose Landmarker is not ready." });
    return;
  }

  const startedAt = performance.now();
  try {
    const result = landmarker.detectForVideo(message.bitmap, message.timestampMs);
    post({
      type: "result",
      timestampMs: message.timestampMs,
      frameWidth: message.frameWidth,
      frameHeight: message.frameHeight,
      durationMs: performance.now() - startedAt,
      landmarks: result.landmarks[0]?.map(cloneLandmark) ?? [],
      worldLandmarks: result.worldLandmarks[0]?.map(cloneLandmark),
    });
  } catch (error) {
    post({ type: "error", phase: "frame", message: error instanceof Error ? error.message : "inference failed" });
  } finally {
    message.bitmap.close();
  }
};
