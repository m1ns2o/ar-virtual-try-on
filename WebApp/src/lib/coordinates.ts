import type { MediaPipePosePacket, PoseLandmark, StageLandmark, Vec2 } from "../types/pose";

export interface ViewportSize {
  width: number;
  height: number;
}

export type MediaFitMode = "cover" | "contain";

export interface MediaFitRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CoordinateTransform {
  frameWidth: number;
  frameHeight: number;
  displayRotationDegrees: 0 | 90 | 180 | 270;
  inputMirrored: boolean;
  previewMirrored: boolean;
  viewport: ViewportSize;
  fitMode?: MediaFitMode;
}

export function fitMediaToViewport(
  media: ViewportSize,
  viewport: ViewportSize,
  fitMode: MediaFitMode,
): MediaFitRect {
  const mediaWidth = Math.max(1, media.width);
  const mediaHeight = Math.max(1, media.height);
  const viewportWidth = Math.max(1, viewport.width);
  const viewportHeight = Math.max(1, viewport.height);
  const scale = fitMode === "contain"
    ? Math.min(viewportWidth / mediaWidth, viewportHeight / mediaHeight)
    : Math.max(viewportWidth / mediaWidth, viewportHeight / mediaHeight);
  const width = mediaWidth * scale;
  const height = mediaHeight * scale;
  return {
    x: (viewportWidth - width) * 0.5,
    y: (viewportHeight - height) * 0.5,
    width,
    height,
  };
}

function rotateNormalized(point: Vec2, degrees: 0 | 90 | 180 | 270): Vec2 {
  switch (degrees) {
    case 90:
      return { x: 1 - point.y, y: point.x };
    case 180:
      return { x: 1 - point.x, y: 1 - point.y };
    case 270:
      return { x: point.y, y: 1 - point.x };
    default:
      return point;
  }
}

export function mapNormalizedToStage(point: Vec2, transform: CoordinateTransform): Vec2 {
  const rotated = rotateNormalized(point, transform.displayRotationDegrees);
  const mirrorForPreview = transform.inputMirrored !== transform.previewMirrored;
  const x = mirrorForPreview ? 1 - rotated.x : rotated.x;
  const y = rotated.y;
  const rotatedQuarterTurn = transform.displayRotationDegrees === 90 || transform.displayRotationDegrees === 270;
  const frameWidth = Math.max(1, rotatedQuarterTurn ? transform.frameHeight : transform.frameWidth);
  const frameHeight = Math.max(1, rotatedQuarterTurn ? transform.frameWidth : transform.frameHeight);
  const viewportWidth = Math.max(1, transform.viewport.width);
  const viewportHeight = Math.max(1, transform.viewport.height);
  const fitted = fitMediaToViewport(
    { width: frameWidth, height: frameHeight },
    { width: viewportWidth, height: viewportHeight },
    transform.fitMode ?? "cover",
  );
  const screenX = fitted.x + x * fitted.width;
  const screenY = fitted.y + y * fitted.height;

  return {
    x: (screenX / viewportWidth) * 2 - 1,
    y: 1 - (screenY / viewportHeight) * 2,
  };
}

export function mapLandmarkToStage(
  landmark: PoseLandmark,
  transform: CoordinateTransform,
): StageLandmark {
  const point = mapNormalizedToStage(landmark, transform);
  return {
    ...landmark,
    x: point.x,
    y: point.y,
    z: -landmark.z * 0.12,
    insideViewport: point.x >= -1.06 && point.x <= 1.06 && point.y >= -1.06 && point.y <= 1.06,
  };
}

export function mapPacketLandmarks(
  packet: MediaPipePosePacket,
  viewport: ViewportSize,
  fitMode: MediaFitMode = "cover",
): StageLandmark[] {
  const transform: CoordinateTransform = {
    frameWidth: packet.frameWidth,
    frameHeight: packet.frameHeight,
    displayRotationDegrees: packet.displayRotationDegrees,
    inputMirrored: packet.inputMirrored,
    previewMirrored: packet.previewMirrored,
    viewport,
    fitMode,
  };
  return packet.landmarks.map((landmark) => mapLandmarkToStage(landmark, transform));
}
