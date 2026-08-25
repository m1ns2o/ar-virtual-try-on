export function nextCameraIndex(currentIndex: number, cameraCount: number): number {
  if (cameraCount <= 1) return 0;
  const normalizedIndex = currentIndex >= 0 && currentIndex < cameraCount ? currentIndex : -1;
  return (normalizedIndex + 1) % cameraCount;
}
