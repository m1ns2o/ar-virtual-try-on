import { fitMediaToViewport, type MediaFitMode } from "./coordinates";

export async function captureTryOn(
  video: HTMLVideoElement,
  webglCanvas: HTMLCanvasElement,
  stage: HTMLElement,
): Promise<Blob> {
  if (!video.videoWidth || !video.videoHeight) throw new Error("Camera frame is unavailable.");
  const rect = stage.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(rect.width * pixelRatio));
  const height = Math.max(1, Math.round(rect.height * pixelRatio));
  const output = document.createElement("canvas");
  output.width = width;
  output.height = height;
  const context = output.getContext("2d");
  if (!context) throw new Error("Capture canvas is unavailable.");

  const fitMode: MediaFitMode = window.getComputedStyle(video).objectFit === "contain" ? "contain" : "cover";
  const fitted = fitMediaToViewport(
    { width: video.videoWidth, height: video.videoHeight },
    { width, height },
    fitMode,
  );

  context.fillStyle = "#10120e";
  context.fillRect(0, 0, width, height);
  context.save();
  context.translate(width, 0);
  context.scale(-1, 1);
  context.drawImage(
    video,
    0,
    0,
    video.videoWidth,
    video.videoHeight,
    fitted.x,
    fitted.y,
    fitted.width,
    fitted.height,
  );
  context.restore();
  context.drawImage(webglCanvas, 0, 0, width, height);

  return new Promise<Blob>((resolve, reject) => {
    output.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Capture encoding failed."))), "image/png");
  });
}

export function saveCapture(blob: Blob): void {
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
    "-",
    String(now.getHours()).padStart(2, "0"),
    String(now.getMinutes()).padStart(2, "0"),
    String(now.getSeconds()).padStart(2, "0"),
  ].join("");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `ibobom-try-on-${stamp}.png`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
