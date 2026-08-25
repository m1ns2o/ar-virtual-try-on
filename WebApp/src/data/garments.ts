import type { GarmentAppearance, GarmentDefinition } from "../types/pose";

export const GARMENT_SIZE_MIN = 0.85;
export const GARMENT_SIZE_MAX = 1.15;
export const GARMENT_SIZE_STEP = 0.01;
export const DEFAULT_LOWER_SIZE_SCALE = 1.05;

export function normalizeGarmentSize(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 1;
  return Math.min(GARMENT_SIZE_MAX, Math.max(GARMENT_SIZE_MIN, value));
}

export const GARMENTS: GarmentDefinition[] = [
  {
    id: "mh-polo-shirt",
    displayName: "클래식 폴로 셔츠",
    shortName: "폴로 셔츠",
    slot: "upper",
    author: "namuhekam",
    license: "CC0",
    sourceUrl: "https://static.makehumancommunity.org/assets/assetpacks/shirts01.html",
    modelPath: "/garments/mh-polo-shirt.glb",
    texturePath: "/textures/mh-polo-shirt-base.webp",
    normalTexturePath: "/textures/mh-polo-shirt-normal.webp",
    detailTexturePath: "/textures/mh-polo-shirt-roughness.webp",
    positionOffset: [0, 0, 0],
    rotationOffset: [0, 0, 0],
    scaleOffset: [1, 1, 1],
    fitAnchorOffset: { x: 0, y: 0 },
    fitWidthMultiplier: 1,
    fitHeightMultiplier: 1,
    fitVerticalBias: 0,
    heightBlend: 0.18,
    silhouette: "polo",
    defaultBaseColor: "#d9e6df",
    defaultStripeColor: "#213d35",
  },
  {
    id: "mh-fisherman-sweater",
    displayName: "피셔맨 니트 스웨터",
    shortName: "니트 스웨터",
    slot: "upper",
    author: "MargaretToigo",
    license: "CC0",
    sourceUrl: "https://static.makehumancommunity.org/assets/assetpacks/shirts01.html",
    modelPath: "/garments/mh-fisherman-sweater.glb",
    texturePath: "/textures/mh-fisherman-sweater-base.webp",
    normalTexturePath: "/textures/mh-fisherman-sweater-normal.webp",
    positionOffset: [0, -0.03, 0],
    rotationOffset: [0, 0, 0],
    scaleOffset: [1, 1, 1],
    fitAnchorOffset: { x: 0, y: 0 },
    fitWidthMultiplier: 1.06,
    fitHeightMultiplier: 1.02,
    fitVerticalBias: 0.02,
    heightBlend: 0.18,
    silhouette: "sweater",
    defaultBaseColor: "#d8cbb4",
    defaultStripeColor: "#705d48",
  },
  {
    id: "mh-wool-pants",
    displayName: "테일러드 울 팬츠",
    shortName: "울 팬츠",
    slot: "lower",
    author: "MargaretToigo",
    license: "CC0",
    sourceUrl: "https://static.makehumancommunity.org/assets/assetpacks/pants01.html",
    modelPath: "/garments/mh-wool-pants.glb",
    texturePath: "/textures/mh-wool-pants-base.webp",
    positionOffset: [0, -0.02, 0],
    rotationOffset: [0, 0, 0],
    scaleOffset: [1, 1, 1],
    fitAnchorOffset: { x: 0, y: -0.02 },
    fitWidthMultiplier: 1.06,
    fitHeightMultiplier: 1.03,
    fitVerticalBias: 0.01,
    heightBlend: 0.35,
    silhouette: "pants",
    defaultBaseColor: "#4d5150",
    defaultStripeColor: "#c8bda9",
  },
  {
    id: "mh-flapper-dress",
    displayName: "클래식 반팔 플래퍼 원피스",
    shortName: "반팔 플래퍼",
    slot: "onePiece",
    author: "Aethelraed_Unraed",
    license: "CC0",
    sourceUrl: "https://static.makehumancommunity.org/assets/assetpacks/dress01.html",
    modelPath: "/garments/mh-flapper-dress.glb",
    positionOffset: [0, 0, 0],
    rotationOffset: [0, 0, 0],
    scaleOffset: [1, 1, 1],
    fitAnchorOffset: { x: 0, y: 0.018 },
    fitWidthMultiplier: 1.08,
    fitHeightMultiplier: 1.03,
    fitVerticalBias: 0.01,
    heightBlend: 0.45,
    silhouette: "shortSleeveDress",
    defaultBaseColor: "#789b83",
    defaultStripeColor: "#dce8c8",
  },
  {
    id: "mh-shift-dress",
    displayName: "메이크휴먼 시프트 드레스",
    shortName: "시프트 드레스",
    slot: "onePiece",
    author: "MargaretToigo",
    license: "CC0",
    sourceUrl: "https://static.makehumancommunity.org/assets/assetpacks/dress01.html",
    modelPath: "/garments/mh-shift-dress.glb",
    texturePath: "/textures/mh-shift-dress-base.webp",
    positionOffset: [0, 0, 0],
    rotationOffset: [0, 0, 0],
    scaleOffset: [1, 1, 1],
    fitAnchorOffset: { x: 0, y: 0 },
    fitWidthMultiplier: 1.06,
    fitHeightMultiplier: 1.05,
    fitVerticalBias: 0.03,
    heightBlend: 0.45,
    silhouette: "dress",
    defaultBaseColor: "#b28f72",
    defaultStripeColor: "#fff0d2",
  },
];

export function createDefaultAppearance(definition: GarmentDefinition): GarmentAppearance {
  return {
    sizeScale: definition.slot === "lower" ? DEFAULT_LOWER_SIZE_SCALE : 1,
    baseColor: definition.defaultBaseColor,
    stripeColors: [definition.defaultStripeColor, "#e7b44a", "#6f8fb3"],
    stripeColorCount: 1,
    pattern: "none",
    stripeWidth: 28,
    stripeDirection: "horizontal",
    dotSize: 16,
  };
}

export function findGarment(id: string): GarmentDefinition {
  return GARMENTS.find((garment) => garment.id === id) ?? GARMENTS[0];
}
