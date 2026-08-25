import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Box3,
  BufferAttribute,
  CanvasTexture,
  Color,
  DynamicDrawUsage,
  FrontSide,
  Group,
  LinearFilter,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  NoColorSpace,
  Object3D,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

import { deformGarmentPositions, type GeometryBounds } from "../lib/deform";
import { buildGarmentModelFitFrame, type GarmentModelFitFrame } from "../lib/garmentFitFrame";
import { resolveGarmentSurface } from "../lib/garmentSurface";
import { runtimePerformanceProfile } from "../lib/performanceProfile";
import type { GarmentAppearance, GarmentDefinition, GarmentFit } from "../types/pose";

interface Props {
  garments: Array<{ definition: GarmentDefinition; appearance: GarmentAppearance; fit: GarmentFit | null }>;
  onCanvas: (canvas: HTMLCanvasElement, renderFrame: () => void) => void;
  onLoadingChange: (loading: boolean) => void;
  onLoadError: () => void;
}

interface GeometryBinding {
  geometry: Mesh["geometry"];
  rest: Float32Array;
  output: Float32Array;
  bounds: GeometryBounds;
}

interface LoadedGarment {
  definition: GarmentDefinition;
  object: Object3D;
  size: Vector3;
  fitFrame: GarmentModelFitFrame;
  materials: MeshStandardMaterial[];
  bindings: GeometryBinding[];
  normalTexture: Texture | null;
  detailTexture: Texture | null;
}

type PatternAppearance = Omit<GarmentAppearance, "sizeScale">;

const textureLoader = new TextureLoader();
const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

async function optionalTexture(path: string | undefined, color = false): Promise<Texture | null> {
  if (!path) return null;
  try {
    const texture = await textureLoader.loadAsync(path);
    texture.flipY = false;
    texture.colorSpace = color ? SRGBColorSpace : NoColorSpace;
    texture.minFilter = LinearFilter;
    return texture;
  } catch {
    return null;
  }
}

function materialClone(source: Mesh["material"]): MeshStandardMaterial[] {
  const sources = Array.isArray(source) ? source : [source];
  return sources.map((material) => {
    if (material instanceof MeshStandardMaterial) {
      const clone = material.clone();
      clone.side = FrontSide;
      clone.transparent = false;
      clone.opacity = 1;
      clone.depthWrite = true;
      clone.metalness = 0.02;
      clone.roughness = 0.78;
      return clone;
    }
    return new MeshStandardMaterial({
      side: FrontSide,
      transparent: false,
      opacity: 1,
      depthWrite: true,
      roughness: 0.78,
    });
  });
}

async function loadGarment(definition: GarmentDefinition): Promise<LoadedGarment> {
  const gltf = await gltfLoader.loadAsync(definition.modelPath);
  const object = gltf.scene.clone(true);
  const materials: MeshStandardMaterial[] = [];
  const bindings: GeometryBinding[] = [];

  object.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    child.geometry = child.geometry.clone();
    const clonedMaterials = materialClone(child.material);
    child.material = Array.isArray(child.material) ? clonedMaterials : clonedMaterials[0];
    materials.push(...clonedMaterials);
    child.castShadow = false;
    child.receiveShadow = false;
    child.frustumCulled = false;
    child.geometry.computeBoundingBox();
    if (!child.geometry.getAttribute("normal")) child.geometry.computeVertexNormals();
    const position = child.geometry.getAttribute("position") as BufferAttribute;
    position.setUsage(DynamicDrawUsage);
    const rest = new Float32Array(position.array as ArrayLike<number>);
    const box = child.geometry.boundingBox!;
    bindings.push({
      geometry: child.geometry,
      rest,
      output: new Float32Array(rest.length),
      bounds: {
        min: [box.min.x, box.min.y, box.min.z],
        max: [box.max.x, box.max.y, box.max.z],
      },
    });
  });

  object.updateMatrixWorld(true);
  const box = new Box3().setFromObject(object);
  const center = box.getCenter(new Vector3());
  const size = box.getSize(new Vector3());
  object.position.sub(center);
  object.updateMatrixWorld(true);
  const [normalTexture, detailTexture] = await Promise.all([
    optionalTexture(definition.normalTexturePath),
    optionalTexture(definition.detailTexturePath),
  ]);
  const fitFrame = buildGarmentModelFitFrame(size, definition.slot);
  return { definition, object, size, fitFrame, materials, bindings, normalTexture, detailTexture };
}

function disposeLoaded(loaded: LoadedGarment) {
  loaded.bindings.forEach(({ geometry }) => geometry.dispose());
  loaded.materials.forEach((material) => material.dispose());
  loaded.normalTexture?.dispose();
  loaded.detailTexture?.dispose();
}

function patternTexture(appearance: PatternAppearance): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d")!;
  context.fillStyle = appearance.baseColor;
  context.fillRect(0, 0, 256, 256);
  if (appearance.pattern === "stripes") {
    const stripe = Math.max(4, appearance.stripeWidth);
    const colors = [appearance.baseColor, ...appearance.stripeColors.slice(0, appearance.stripeColorCount)];
    if (appearance.stripeDirection === "horizontal") {
      for (let x = 0, index = 0; x < 256; x += stripe, index += 1) {
        context.fillStyle = colors[index % colors.length];
        context.fillRect(x, 0, stripe, 256);
      }
    } else if (appearance.stripeDirection === "diagonal") {
      context.save();
      context.translate(128, 128);
      context.rotate(Math.PI / 4);
      for (let y = -384, index = 0; y < 384; y += stripe, index += 1) {
        context.fillStyle = colors[index % colors.length];
        context.fillRect(-384, y, 768, stripe);
      }
      context.restore();
    } else {
      for (let y = 0, index = 0; y < 256; y += stripe, index += 1) {
        context.fillStyle = colors[index % colors.length];
        context.fillRect(0, y, 256, stripe);
      }
    }
  } else if (appearance.pattern === "dots") {
    context.fillStyle = appearance.stripeColors[0];
    const radius = Math.max(3, appearance.dotSize) / 2;
    const spacing = Math.max(12, appearance.dotSize * 2.1);
    const rowSpacing = spacing * 0.86;
    for (let y = rowSpacing / 2, row = 0; y < 256; y += rowSpacing, row += 1) {
      const offset = row % 2 === 0 ? spacing / 2 : spacing;
      for (let x = offset; x < 256; x += spacing) {
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
      }
    }
  }
  context.globalAlpha = 0.06;
  context.fillStyle = "#ffffff";
  for (let x = 0; x < 256; x += 4) context.fillRect(x, 0, 1, 256);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

function useLoadedGarment(
  definition: GarmentDefinition,
  onLoadingChange: (loading: boolean) => void,
  onLoadError: () => void,
) {
  const [loaded, setLoaded] = useState<LoadedGarment | null>(null);
  const loadedRef = useRef<LoadedGarment | null>(null);

  useEffect(() => {
    let cancelled = false;
    onLoadingChange(true);
    loadGarment(definition)
      .then((next) => {
        if (cancelled) {
          disposeLoaded(next);
          return;
        }
        const previous = loadedRef.current;
        loadedRef.current = next;
        setLoaded(next);
        onLoadingChange(false);
        if (previous) requestAnimationFrame(() => disposeLoaded(previous));
      })
      .catch(() => {
        if (!cancelled) {
          onLoadingChange(false);
          onLoadError();
        }
      });
    return () => {
      cancelled = true;
    };
  }, [definition, onLoadError, onLoadingChange]);

  useEffect(
    () => () => {
      if (loadedRef.current) disposeLoaded(loadedRef.current);
      loadedRef.current = null;
    },
    [],
  );
  return loaded;
}

function GarmentActor({ loaded, appearance, fit }: { loaded: LoadedGarment; appearance: GarmentAppearance; fit: GarmentFit | null }) {
  const groupRef = useRef<Group>(null);
  const patternRef = useRef<CanvasTexture | null>(null);
  const { viewport } = useThree();
  const targetPosition = useMemo(() => new Vector3(), []);
  const targetScale = useMemo(() => new Vector3(), []);
  const anchorOffset = useMemo(() => new Vector3(), []);
  const patternAppearance = useMemo<PatternAppearance>(() => ({
    baseColor: appearance.baseColor,
    stripeColors: appearance.stripeColors,
    stripeColorCount: appearance.stripeColorCount,
    pattern: appearance.pattern,
    stripeWidth: appearance.stripeWidth,
    stripeDirection: appearance.stripeDirection,
    dotSize: appearance.dotSize,
  }), [
    appearance.baseColor,
    appearance.dotSize,
    appearance.pattern,
    appearance.stripeColorCount,
    appearance.stripeColors,
    appearance.stripeDirection,
    appearance.stripeWidth,
  ]);

  useEffect(() => {
    patternRef.current?.dispose();
    patternRef.current = patternAppearance.pattern === "none" ? null : patternTexture(patternAppearance);
    const surface = resolveGarmentSurface(patternAppearance.baseColor, patternRef.current);
    loaded.materials.forEach((material) => {
      material.color.set(surface.color);
      material.map = surface.colorMap;
      material.normalMap = loaded.normalTexture;
      material.roughnessMap = loaded.detailTexture;
      material.needsUpdate = true;
    });
    return () => {
      patternRef.current?.dispose();
      patternRef.current = null;
    };
  }, [loaded, patternAppearance]);

  useEffect(() => {
    if (!fit) return;
    for (const binding of loaded.bindings) {
      deformGarmentPositions(binding.rest, binding.bounds, fit.deformation, loaded.definition.slot, binding.output);
      const position = binding.geometry.getAttribute("position") as BufferAttribute;
      (position.array as Float32Array).set(binding.output);
      position.needsUpdate = true;
    }
  }, [fit, loaded]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    group.visible = Boolean(fit);
    if (!fit) return;
    const targetWidth = fit.width * viewport.width * 0.5;
    const targetHeight = fit.height * viewport.height * 0.5;
    const widthScale = targetWidth / loaded.fitFrame.fitWidth;
    const heightScale = targetHeight / loaded.fitFrame.fitHeight;
    const scalar = MathUtils.lerp(widthScale, heightScale, fit.heightBlend);
    const alpha = 1 - Math.exp(-Math.min(delta, 0.12) * 12);
    const targetRotation = fit.rotation + loaded.definition.rotationOffset[2];
    group.rotation.x = loaded.definition.rotationOffset[0];
    group.rotation.y = loaded.definition.rotationOffset[1];
    group.rotation.z = MathUtils.lerp(group.rotation.z, targetRotation, alpha);
    targetScale.set(
      scalar * loaded.definition.scaleOffset[0] * appearance.sizeScale,
      scalar * loaded.definition.scaleOffset[1] * appearance.sizeScale,
      scalar * loaded.definition.scaleOffset[2] * appearance.sizeScale,
    );
    anchorOffset
      .set(
        loaded.fitFrame.anchorLocal.x * targetScale.x,
        loaded.fitFrame.anchorLocal.y * targetScale.y,
        loaded.fitFrame.anchorLocal.z * targetScale.z,
      )
      .applyEuler(group.rotation);
    targetPosition.set(
      fit.anchor.x * viewport.width * 0.5 - anchorOffset.x,
      fit.anchor.y * viewport.height * 0.5 - anchorOffset.y,
      0,
    );
    group.position.lerp(targetPosition, alpha);
    group.scale.lerp(targetScale, alpha);
  });

  return (
    <group ref={groupRef} visible={false}>
      <primitive object={loaded.object} />
    </group>
  );
}

function GarmentLayer({ garment, onLoadingChange, onLoadError }: {
  garment: Props["garments"][number];
  onLoadingChange: Props["onLoadingChange"];
  onLoadError: Props["onLoadError"];
}) {
  const loaded = useLoadedGarment(garment.definition, onLoadingChange, onLoadError);
  return loaded ? <GarmentActor loaded={loaded} appearance={garment.appearance} fit={garment.fit} /> : null;
}

function RenderScheduler({ active, fps }: { active: boolean; fps: number }) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    invalidate();
    if (!active) return;
    let animationFrame = 0;
    let lastRenderedAt = 0;
    const interval = 1000 / fps;
    const tick = (now: number) => {
      if (now - lastRenderedAt >= interval) {
        lastRenderedAt = now;
        invalidate();
      }
      animationFrame = requestAnimationFrame(tick);
    };
    animationFrame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationFrame);
  }, [active, fps, invalidate]);

  return null;
}

export function GarmentScene(props: Props) {
  const background = useMemo(() => new Color("#000000"), []);
  const performanceProfile = useMemo(runtimePerformanceProfile, []);
  const active = props.garments.some((garment) => garment.fit);
  return (
    <Canvas
      className="garment-canvas"
      orthographic
      camera={{ position: [0, 0, 10], zoom: 100, near: 0.01, far: 100 }}
      dpr={performanceProfile.renderDpr}
      frameloop="demand"
      gl={{
        alpha: true,
        antialias: performanceProfile.antialias,
        preserveDrawingBuffer: false,
        powerPreference: "high-performance",
      }}
      onCreated={({ gl, scene, camera }) => {
        gl.setClearColor(background, 0);
        props.onCanvas(gl.domElement, () => gl.render(scene, camera));
        scene.background = null;
      }}
    >
      <RenderScheduler active={active} fps={performanceProfile.renderFps} />
      <ambientLight intensity={1.35} />
      <directionalLight position={[1.5, 2.8, 5]} intensity={2.4} />
      <directionalLight position={[-2, 0.5, 3]} intensity={0.7} color="#d9f4e6" />
      {props.garments.map((garment) => (
        <GarmentLayer
          key={garment.definition.id}
          garment={garment}
          onLoadingChange={props.onLoadingChange}
          onLoadError={props.onLoadError}
        />
      ))}
    </Canvas>
  );
}
