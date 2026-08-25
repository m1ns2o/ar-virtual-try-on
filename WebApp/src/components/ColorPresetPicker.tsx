import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

import {
  findClosestKS195Color,
  findClosestPresetIndex,
  getSwatchInk,
  KS195_COLOR_COUNT,
  KS195_COLOR_FAMILIES,
  type KS195ColorPreset,
} from "../data/ks195Colors";
import { ko } from "../i18n/ko";
import { normalizeHex } from "../lib/color";

interface Props {
  color: string;
  label: string;
  onChange: (color: string) => void;
}

function nextIndex(key: string, current: number, length: number): number | null {
  if (key === "ArrowLeft" || key === "ArrowUp") return (current - 1 + length) % length;
  if (key === "ArrowRight" || key === "ArrowDown") return (current + 1) % length;
  if (key === "Home") return 0;
  if (key === "End") return length - 1;
  return null;
}

export function ColorPresetPicker({ color, label, onChange }: Props) {
  const pickerId = useId();
  const closest = useMemo(() => findClosestKS195Color(color), [color]);
  const [activeFamilyId, setActiveFamilyId] = useState(closest.family.id);
  const familyRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const shadeRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const normalizedColor = normalizeHex(color);
  const activeFamily = KS195_COLOR_FAMILIES.find((family) => family.id === activeFamilyId) ?? closest.family;
  const tonePresets = activeFamily.presets.filter((preset) => preset.group === "tone");
  const referencePresets = activeFamily.presets.filter((preset) => preset.group !== "tone");
  const sections = activeFamily.id === "neutral"
    ? [{ label: ko.panel.neutralColors, presets: activeFamily.presets }]
    : [
        { label: ko.panel.toneColors, presets: tonePresets },
        { label: ko.panel.referenceColors, presets: referencePresets },
      ];
  const visiblePresets = sections.flatMap((section) => section.presets);
  const selectedIndex = visiblePresets.findIndex((preset) => preset.hex === normalizedColor);
  const rovingIndex = selectedIndex >= 0 ? selectedIndex : findClosestPresetIndex(color, visiblePresets);

  useEffect(() => {
    setActiveFamilyId(closest.family.id);
  }, [closest.family.id]);

  const focusFamily = (index: number) => {
    const family = KS195_COLOR_FAMILIES[index];
    setActiveFamilyId(family.id);
    window.requestAnimationFrame(() => familyRefs.current[index]?.focus({ preventScroll: true }));
  };

  const handleFamilyKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const targetIndex = nextIndex(event.key, index, KS195_COLOR_FAMILIES.length);
    if (targetIndex === null) return;
    event.preventDefault();
    focusFamily(targetIndex);
  };

  const choosePreset = (preset: KS195ColorPreset, index: number) => {
    onChange(preset.hex);
    window.requestAnimationFrame(() => shadeRefs.current[index]?.focus({ preventScroll: true }));
  };

  const handleShadeKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const targetIndex = nextIndex(event.key, index, visiblePresets.length);
    if (targetIndex === null) return;
    event.preventDefault();
    choosePreset(visiblePresets[targetIndex], targetIndex);
  };

  return (
    <div className="color-preset-picker">
      <div className="preset-picker-heading">
        <div>
          <span>{ko.panel.colorSystem}</span>
          <strong>{activeFamily.label} {ko.panel.colorFamily}</strong>
        </div>
        <span>{KS195_COLOR_FAMILIES.length}{ko.panel.familyUnit} · {KS195_COLOR_COUNT}{ko.panel.colorUnit}</span>
      </div>

      <div className="preset-family-grid" role="tablist" aria-label={ko.panel.colorFamily}>
        {KS195_COLOR_FAMILIES.map((family, index) => {
          const active = family.id === activeFamily.id;
          const tabId = `${pickerId}-${family.id}-tab`;
          const panelId = `${pickerId}-${family.id}-panel`;
          return (
            <button
              key={family.id}
              ref={(element) => { familyRefs.current[index] = element; }}
              id={tabId}
              type="button"
              role="tab"
              tabIndex={active ? 0 : -1}
              aria-selected={active}
              aria-controls={panelId}
              className={`preset-family-button${active ? " is-active" : ""}`}
              onClick={() => setActiveFamilyId(family.id)}
              onKeyDown={(event) => handleFamilyKeyDown(event, index)}
            >
              <span className="preset-family-chip" style={{ backgroundColor: family.anchor, color: getSwatchInk(family.anchor) }} aria-hidden="true">
                {active ? "✓" : null}
              </span>
              <span>{family.label}</span>
            </button>
          );
        })}
      </div>

      <div
        id={`${pickerId}-${activeFamily.id}-panel`}
        className="preset-family-panel"
        role="tabpanel"
        aria-labelledby={`${pickerId}-${activeFamily.id}-tab`}
      >
        <div role="radiogroup" aria-label={`${activeFamily.label} ${ko.panel.colorFamily}`}>
          {sections.map((section) => (
            <div className="preset-section" key={section.label}>
              <div className="preset-section-heading">
                <strong>{section.label}</strong>
                <span>{section.presets.length}{ko.panel.colorUnit}</span>
              </div>
              <div className="preset-shade-grid">
                {section.presets.map((preset) => {
                  const currentIndex = visiblePresets.indexOf(preset);
                  const selected = preset.hex === normalizedColor;
                  return (
                    <button
                      key={preset.id}
                      ref={(element) => { shadeRefs.current[currentIndex] = element; }}
                      type="button"
                      role="radio"
                      tabIndex={currentIndex === rovingIndex ? 0 : -1}
                      aria-checked={selected}
                      aria-label={`${label}, ${preset.label}, ${preset.munsell}, ${preset.hex}`}
                      title={`${preset.label} · ${preset.munsell} · ${preset.hex}`}
                      className={`preset-shade-button${selected ? " is-selected" : ""}`}
                      style={{ backgroundColor: preset.hex, color: getSwatchInk(preset.hex) }}
                      onClick={() => choosePreset(preset, currentIndex)}
                      onKeyDown={(event) => handleShadeKeyDown(event, currentIndex)}
                    >
                      <span aria-hidden="true">{selected ? "✓" : null}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="preset-current-color">
        <span className="preset-current-swatch" style={{ backgroundColor: normalizedColor ?? color }} aria-hidden="true" />
        <span>{label}</span>
        <output>{normalizedColor ?? color}</output>
      </div>
      <p className="preset-reference-note">{ko.panel.colorReferenceNote}</p>
    </div>
  );
}
