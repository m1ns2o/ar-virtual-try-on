export interface GarmentSurface<T> {
  color: string;
  colorMap: T | null;
}

/**
 * Solid colors must not be multiplied by an asset's original albedo map.
 * Normal and roughness maps are assigned separately by the renderer.
 */
export function resolveGarmentSurface<T>(baseColor: string, patternTexture: T | null): GarmentSurface<T> {
  return {
    color: patternTexture ? "#ffffff" : baseColor,
    colorMap: patternTexture,
  };
}
