import { normalizeHex } from "../lib/color";

export type KS195ColorGroup = "tone" | "wheel" | "basic" | "neutral";

export interface KS195ColorPreset {
  id: string;
  label: string;
  hex: string;
  munsell: string;
  group: KS195ColorGroup;
}

export interface KS195ColorFamily {
  id: string;
  label: string;
  symbol: string;
  anchor: string;
  presets: KS195ColorPreset[];
}

interface HueFamilyDefinition {
  id: string;
  label: string;
  symbol: string;
  index: number;
}

// KS195 uses 10 hues x 13 tones, 15 basic colors, 10 neutrals, and a
// 40-color wheel. HEX values are screen references converted from the
// published Munsell structure, not replacements for physical KS195 chips.
const HUE_FAMILIES: HueFamilyDefinition[] = [
  { id: "red", label: "빨강", symbol: "R", index: 0 },
  { id: "yellow-red", label: "주황", symbol: "YR", index: 1 },
  { id: "yellow", label: "노랑", symbol: "Y", index: 2 },
  { id: "green-yellow", label: "연두", symbol: "GY", index: 3 },
  { id: "green", label: "초록", symbol: "G", index: 4 },
  { id: "blue-green", label: "청록", symbol: "BG", index: 5 },
  { id: "blue", label: "파랑", symbol: "B", index: 6 },
  { id: "purple-blue", label: "남색", symbol: "PB", index: 7 },
  { id: "purple", label: "보라", symbol: "P", index: 8 },
  { id: "red-purple", label: "자주", symbol: "RP", index: 9 },
];

const TONE_ROWS = [
  { id: "base", label: "기본" },
  { id: "vivid", label: "선명한" },
  { id: "deep", label: "진한" },
  { id: "dark", label: "어두운" },
  { id: "dull", label: "탁한" },
  { id: "soft", label: "흐린" },
  { id: "light", label: "밝은" },
  { id: "pale", label: "연한" },
  { id: "whitish", label: "흰" },
  { id: "light-grayish", label: "밝은 회색조" },
  { id: "grayish", label: "회색조" },
  { id: "dark-grayish", label: "어두운 회색조" },
  { id: "blackish", label: "검은" },
] as const;

const TONE_MUNSELL = [
  ["5R 4/12", "5YR 6/14", "5Y 8/10", "5GY 6/10", "5G 4/8", "5BG 4/8", "5B 4/10", "5PB 4/12", "5P 3/10", "5RP 3/10"],
  ["5R 4/14", "5YR 7/14", "5Y 8.5/14", "5GY 7/12", "5G 5/10", "5BG 5/10", "5B 5/10", "5PB 5/12", "5P 4/12", "5RP 4/12"],
  ["5R 3/8", "5YR 3/6", "5Y 4/6", "5GY 4/8", "5G 3/8", "5BG 3/6", "5B 3/8", "5PB 3/8", "5P 3/8", "5RP 3/8"],
  ["5R 2/6", "5YR 2/4", "5Y 2/4", "5GY 2/4", "5G 2/4", "5BG 2/4", "5B 2/6", "5PB 2/4", "5P 2/4", "5RP 2/4"],
  ["5R 5/4", "5YR 5/4", "5Y 5/4", "5GY 5/4", "5G 5/4", "5BG 5/4", "5B 5/4", "5PB 5/4", "5P 5/4", "5RP 5/4"],
  ["5R 7/6", "5YR 7/6", "5Y 7/6", "5GY 7/6", "5G 7/6", "5BG 7/6", "5B 7/6", "5PB 7/6", "5P 7/6", "5RP 7/6"],
  ["5R 7/10", "5YR 8/8", "5Y 8.5/8", "5GY 8/8", "5G 7/8", "5BG 7/8", "5B 7/8", "5PB 7/8", "5P 7/8", "5RP 7/8"],
  ["5R 8/4", "5YR 8/4", "5Y 8/4", "5GY 8/4", "5G 8/4", "5BG 8/4", "5B 8/4", "5PB 8/4", "5P 8/4", "5RP 8/4"],
  ["5R 9/1", "5YR 9/1", "5Y 9/1", "5GY 9/1", "5G 9/1", "5BG 9/1", "5B 9/1", "5PB 9/2", "5P 9/1", "5RP 9/1"],
  ["5R 7/1", "5YR 7/1", "5Y 7/1", "5GY 7/1", "5G 7/1", "5BG 7/1", "5B 7/1", "5PB 7/2", "5P 7/1", "5RP 7/1"],
  ["5R 5/1", "5YR 5/1", "5Y 5/1", "5GY 5/1", "5G 5/1", "5BG 5/1", "5B 5/1", "5PB 5/1", "5P 5/1", "5RP 5/1"],
  ["5R 3/1", "5YR 3/1", "5Y 3/1", "5GY 3/1", "5G 3/1", "5BG 3/1", "5B 3/1", "5PB 3/1", "5P 3/1", "5RP 3/1"],
  ["5R 2/2", "5YR 2/2", "5Y 2/2", "5GY 2/2", "5G 2/2", "5BG 2/2", "5B 2/2", "5PB 2/2", "5P 2/2", "5RP 2/2"],
] as const;

const TONE_HEX = [
  ["#B12F39", "#E07800", "#E6C737", "#7FA000", "#00714B", "#00716D", "#006F98", "#0062B0", "#66307A", "#821D57"],
  ["#BC1933", "#FF9203", "#FAD400", "#96BC00", "#008F5E", "#008F88", "#0089B1", "#267CCB", "#82479B", "#A7326F"],
  ["#802830", "#6D3B19", "#735E15", "#4F6900", "#005636", "#005351", "#005274", "#15487E", "#603670", "#782A54"],
  ["#571D28", "#4A2817", "#3D2F04", "#293513", "#113829", "#003837", "#003850", "#21314B", "#3D2945", "#482638"],
  ["#9B6E6C", "#987158", "#887948", "#727F50", "#54836D", "#4B837E", "#50818E", "#6B7A94", "#84738E", "#956F7C"],
  ["#DF9D98", "#DBA177", "#C2AD5E", "#A2B667", "#70BD98", "#61BDB2", "#67B9CD", "#94AFD6", "#BCA5CD", "#D79EB1"],
  ["#FC8E89", "#FFB77A", "#EFD565", "#BAD364", "#53C192", "#2BC1B4", "#3DBCD9", "#87B0E5", "#C2A1D8", "#E596B2"],
  ["#EABDB9", "#E9C0A2", "#D6C891", "#C2CE95", "#9FD4B7", "#96D4CA", "#9CD0DD", "#B7C9E2", "#D0C3DD", "#E3BFC9"],
  ["#EAE1E0", "#ECE1D9", "#E8E3D3", "#E2E5D4", "#D8E7DD", "#D6E7E3", "#DAE5E7", "#DDE4ED", "#E4E2E7", "#E8E1E3"],
  ["#B6ABAA", "#B6ABA5", "#B2ADA0", "#ACAFA1", "#A4B1A9", "#A2B1AE", "#A5AFB2", "#A7AEB9", "#AFACB2", "#B4ABAE"],
  ["#827776", "#827771", "#7E796D", "#787B6F", "#717C76", "#6F7C7B", "#717B7E", "#767A80", "#7C787F", "#80777A"],
  ["#514544", "#504540", "#4C473E", "#464940", "#414A45", "#3F4A49", "#3F494D", "#44484F", "#4B464E", "#504549"],
  ["#412B2D", "#3F2D25", "#37301F", "#2E3325", "#26342D", "#223434", "#21343A", "#2A313F", "#372D3C", "#3F2B35"],
] as const;

const WHEEL_SPECS = [
  { value: 4, chroma: 14 },
  { value: 7, chroma: 14 },
  { value: 8.5, chroma: 14 },
  { value: 7, chroma: 12 },
  { value: 5, chroma: 10 },
  { value: 5, chroma: 10 },
  { value: 5, chroma: 10 },
  { value: 5, chroma: 12 },
  { value: 4, chroma: 12 },
  { value: 4, chroma: 12 },
] as const;

const WHEEL_STEPS = [2.5, 5, 7.5, 10] as const;
const WHEEL_HEX = [
  ["#BB1547", "#BC1933", "#BA2121", "#B52D00"],
  ["#FF892C", "#FF9203", "#F59900", "#EA9F00"],
  ["#FFCD00", "#FAD400", "#EED800", "#E3DC00"],
  ["#A9B700", "#96BC00", "#76C127", "#51C54D"],
  ["#008E4E", "#008F5E", "#008F68", "#008F71"],
  ["#008F7A", "#008F88", "#008E92", "#008D9E"],
  ["#008CA8", "#0089B1", "#0086B7", "#0083BA"],
  ["#0080CB", "#267CCB", "#6073CA", "#7C6DC4"],
  ["#774BA2", "#82479B", "#8D4192", "#963C89"],
  ["#9F377D", "#A7326F", "#AB2F62", "#AF2C55"],
] as const;

const BASIC_COLOR_DEFINITIONS = [
  { id: "red", label: "빨강", familyId: "red", munsell: "7.5R 4/14", hex: "#BA2121" },
  { id: "orange", label: "주황", familyId: "yellow-red", munsell: "2.5YR 6/14", hex: "#EB700D" },
  { id: "yellow", label: "노랑", familyId: "yellow", munsell: "5Y 8.5/12", hex: "#F7D403" },
  { id: "yellow-green", label: "연두", familyId: "green-yellow", munsell: "7.5GY 7/10", hex: "#80BF47" },
  { id: "green", label: "초록", familyId: "green", munsell: "2.5G 4/10", hex: "#007338" },
  { id: "blue-green", label: "청록", familyId: "blue-green", munsell: "10BG 3/8", hex: "#005565" },
  { id: "blue", label: "파랑", familyId: "blue", munsell: "2.5PB 4/10", hex: "#0065A2" },
  { id: "indigo", label: "남색", familyId: "purple-blue", munsell: "7.5PB 2/6", hex: "#282D57" },
  { id: "purple", label: "보라", familyId: "purple", munsell: "5P 3/10", hex: "#66307A" },
  { id: "red-purple", label: "자주", familyId: "red-purple", munsell: "7.5RP 3/10", hex: "#861A4D" },
  { id: "pink", label: "분홍", familyId: "red-purple", munsell: "10RP 7/8", hex: "#EB96A0" },
  { id: "brown", label: "갈색", familyId: "yellow-red", munsell: "5YR 4/8", hex: "#904F1B" },
  { id: "white", label: "하양", familyId: "neutral", munsell: "N 9.5", hex: "#F1F1F1" },
  { id: "gray", label: "회색", familyId: "neutral", munsell: "N 5", hex: "#797979" },
  { id: "black", label: "검정", familyId: "neutral", munsell: "N 0.5", hex: "#111111" },
] as const;

const NEUTRAL_MUNSELL = ["N 9.5", "N 9", "N 8", "N 7", "N 6", "N 5", "N 4", "N 3", "N 2", "N 1.5"] as const;
const NEUTRAL_HEX = ["#F1F1F1", "#E3E3E3", "#C8C8C8", "#ADADAD", "#939393", "#797979", "#606060", "#484848", "#313131", "#262626"] as const;

function buildTonePresets(family: HueFamilyDefinition): KS195ColorPreset[] {
  return TONE_ROWS.map((tone, toneIndex) => ({
    id: `tone-${family.id}-${tone.id}`,
    label: `${tone.label} ${family.label}`,
    hex: TONE_HEX[toneIndex][family.index],
    munsell: TONE_MUNSELL[toneIndex][family.index],
    group: "tone",
  }));
}

function buildWheelPresets(family: HueFamilyDefinition): KS195ColorPreset[] {
  const spec = WHEEL_SPECS[family.index];
  return WHEEL_STEPS.map((step, stepIndex) => ({
    id: `wheel-${family.id}-${step}`,
    label: `${step}${family.symbol} 대표색`,
    hex: WHEEL_HEX[family.index][stepIndex],
    munsell: `${step}${family.symbol} ${spec.value}/${spec.chroma}`,
    group: "wheel",
  }));
}

function buildBasicPresets(familyId: string): KS195ColorPreset[] {
  return BASIC_COLOR_DEFINITIONS
    .filter((color) => color.familyId === familyId)
    .map((color) => ({
      id: `basic-${color.id}`,
      label: `${color.label} 기본색`,
      hex: color.hex,
      munsell: color.munsell,
      group: "basic",
    }));
}

const chromaticFamilies: KS195ColorFamily[] = HUE_FAMILIES.map((family) => {
  const basics = buildBasicPresets(family.id);
  const tones = buildTonePresets(family);
  return {
    id: family.id,
    label: family.label,
    symbol: family.symbol,
    anchor: basics[0]?.hex ?? tones[0].hex,
    presets: [...tones, ...buildWheelPresets(family), ...basics],
  };
});

const neutralPresets: KS195ColorPreset[] = [
  ...NEUTRAL_MUNSELL.map((munsell, index) => ({
    id: `neutral-${munsell.replace(/\s|\./g, "-")}`,
    label: `무채색 ${munsell}`,
    hex: NEUTRAL_HEX[index],
    munsell,
    group: "neutral" as const,
  })),
  ...buildBasicPresets("neutral"),
];

export const KS195_COLOR_FAMILIES: KS195ColorFamily[] = [
  ...chromaticFamilies,
  {
    id: "neutral",
    label: "무채색",
    symbol: "N",
    anchor: "#797979",
    presets: neutralPresets,
  },
];

export const KS195_COLOR_PRESETS = KS195_COLOR_FAMILIES.flatMap((family) => family.presets);
export const KS195_COLOR_COUNT = KS195_COLOR_PRESETS.length;

function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHex(hex) ?? "#000000";
  return [
    Number.parseInt(normalized.slice(1, 3), 16),
    Number.parseInt(normalized.slice(3, 5), 16),
    Number.parseInt(normalized.slice(5, 7), 16),
  ];
}

function colorDistance(first: string, second: string): number {
  const [redA, greenA, blueA] = hexToRgb(first);
  const [redB, greenB, blueB] = hexToRgb(second);
  return (redA - redB) ** 2 + (greenA - greenB) ** 2 + (blueA - blueB) ** 2;
}

export function findClosestKS195Color(color: string) {
  let closestFamily = KS195_COLOR_FAMILIES[0];
  let closestPreset = closestFamily.presets[0];
  let closestDistance = Number.POSITIVE_INFINITY;

  for (const family of KS195_COLOR_FAMILIES) {
    for (const preset of family.presets) {
      const distance = colorDistance(color, preset.hex);
      if (distance >= closestDistance) continue;
      closestFamily = family;
      closestPreset = preset;
      closestDistance = distance;
    }
  }

  return { family: closestFamily, preset: closestPreset, distance: closestDistance };
}

export function findClosestPresetIndex(color: string, presets: KS195ColorPreset[]): number {
  let closestIndex = 0;
  let closestDistance = Number.POSITIVE_INFINITY;
  presets.forEach((preset, index) => {
    const distance = colorDistance(color, preset.hex);
    if (distance >= closestDistance) return;
    closestIndex = index;
    closestDistance = distance;
  });
  return closestIndex;
}

export function getSwatchInk(color: string): "#FFFFFF" | "#172016" {
  const [red, green, blue] = hexToRgb(color).map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue < 0.3 ? "#FFFFFF" : "#172016";
}
