import type { PoseLandmark } from "./pose";

export type PoseWorkerRequest =
  | { type: "init"; wasmPath: string; modelPath: string }
  | {
      type: "frame";
      bitmap: ImageBitmap;
      timestampMs: number;
      frameWidth: number;
      frameHeight: number;
    }
  | { type: "close" };

export type PoseWorkerResponse =
  | { type: "ready" }
  | {
      type: "result";
      timestampMs: number;
      frameWidth: number;
      frameHeight: number;
      durationMs: number;
      landmarks: PoseLandmark[];
      worldLandmarks?: PoseLandmark[];
    }
  | { type: "error"; phase: "init" | "frame"; message: string };
