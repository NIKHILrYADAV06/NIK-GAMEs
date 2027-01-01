import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/**
 * Real 3D-modeled cars (Khronos glTF Sample Assets, CC-BY-4.0 — see
 * public/models/ATTRIBUTION.md) loaded once and cloned per racer.
 *
 * Templates are prepared a single time: shadows on, shared GPU resources
 * flagged `keep` (DriveGame's scene disposal must never free geometry/textures
 * that every clone shares), wheel spin pivots installed, and the milk truck's
 * branded texture dropped. `buildDriveCar` (carFactory.ts) falls back to the
 * procedural car while a template is missing or failed to load.
 */

export type CarModelKind = "concept" | "truck";

export interface PreparedCarModel {
  kind: CarModelKind;
  /** Template root — clone this (SkeletonUtils.clone) per car. */
  root: THREE.Group;
  /** Raw bounding-box size in model units (length is along +Z, front = +Z). */
  size: THREE.Vector3;
  /** Raw bounding-box minimum (used to ground/center clones). */
  min: THREE.Vector3;
  /** Tire outer radius in model units (scale by the same factor as `size`). */
  wheelRadius: number;
  /** Node names of the front wheel groups (steering yaw is applied here). */
  steerNames: string[];
  /** Node names of the objects that spin about their local X axle. */
  spinNames: string[];
}

const MODEL_URLS: Record<CarModelKind, string> = {
  // Relative paths: the game is served from arbitrary subpaths (dev preview,
  // GitHub Pages project site), so never use a leading slash here.
  concept: "models/car-concept.glb",
  truck: "models/milk-truck.glb",
};

const templates = new Map<CarModelKind, PreparedCarModel>();
let loadPromise: Promise<void> | null = null;

export function getCarTemplate(kind: CarModelKind): PreparedCarModel | null {
  return templates.get(kind) ?? null;
}

/** Kicks off (once) loading of every car model. Never rejects. */
export function loadCarTemplates(): Promise<void> {
  if (!loadPromise) {
    loadPromise = (async () => {
      const loader = new GLTFLoader();
      await Promise.all(
        (Object.keys(MODEL_URLS) as CarModelKind[]).map(async (kind) => {
          try {
            const gltf = await loader.loadAsync(MODEL_URLS[kind]);
            templates.set(kind, prepareTemplate(kind, gltf.scene));
          } catch (err) {
            // Procedural fallback covers a missing/failed model file.
            console.warn(`[carModel] failed to load ${kind} model`, err);
          }
        })
      );
    })();
  }
  return loadPromise;
}

function prepareTemplate(kind: CarModelKind, scene: THREE.Group): PreparedCarModel {
  scene.updateMatrixWorld(true);

  // Shadows + keep-flags: clones share geometry/texture GPU buffers with the
  // template, so scene disposal (track rebuilds) must skip them.
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.geometry.userData.keep = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        // Shared template materials are reused directly on clones; clones that
        // call .clone() clear userData.keep so only unique per-car mats dispose.
        mat.userData.keep = true;
        for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "aoMap"] as const) {
          const tex = (mat as unknown as Record<string, unknown>)[key] as THREE.Texture | undefined;
          if (tex) tex.userData.keep = true;
        }
      }
    }
  });

  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());

  if (kind === "truck") {
    // The body texture carries Cesium branding; the license excludes
    // trademarks, so the truck ships with a plain tinted body material.
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat.name === "truck") {
          const std = mat as THREE.MeshStandardMaterial;
          std.map = null;
          std.color.set(0xffffff);
          std.needsUpdate = true;
        }
      }
    });
    const wheel = scene.getObjectByName("Wheels");
    const wheelRadius = wheel ? new THREE.Box3().setFromObject(wheel).getSize(new THREE.Vector3()).y / 2 : 0.5;
    return {
      kind,
      root: scene,
      size,
      min: box.min.clone(),
      wheelRadius,
      steerNames: [],
      spinNames: ["Wheels", "Wheels001"],
    };
  }

  // CarConcept: each wheel is a group at the hub center holding rim / brake
  // disc / brake pad / tire subgroups, all at the origin. Regroup the rolling
  // parts (rims, discs, tires) under one spin pivot per wheel; brake pads
  // stay put. Steering yaws the wheel group itself.
  const steerNames: string[] = [];
  const spinNames: string[] = [];
  let wheelRadius = 0.5;
  for (const wheelName of ["WheelFrontL", "WheelFrontR", "WheelRearL", "WheelRearR"]) {
    const wheel = scene.getObjectByName(wheelName);
    if (!wheel) continue;
    const spin = new THREE.Group();
    spin.name = `${wheelName}Spin`;
    wheel.add(spin);
    scene.updateMatrixWorld(true);
    for (const child of [...wheel.children]) {
      if (child === spin) continue;
      if (/rim|disc/i.test(child.name) || child.name === "") spin.attach(child);
    }
    if (wheelName.startsWith("WheelFront")) steerNames.push(wheelName);
    spinNames.push(spin.name);
    if (wheelName === "WheelRearL") {
      const s = new THREE.Box3().setFromObject(spin).getSize(new THREE.Vector3());
      wheelRadius = s.y / 2;
    }
  }

  return { kind, root: scene, size, min: box.min.clone(), wheelRadius, steerNames, spinNames };
}
