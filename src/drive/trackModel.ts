import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Real 3D-modeled track scenery (mintdotgg/free-low-poly-models, CC0-1.0 —
 * see public/models/ATTRIBUTION.md) loaded once and instanced around the
 * spline circuits.
 *
 * Each GLB is baked ONCE into a single merged geometry so circuits can place
 * hundreds of instances with one draw call per prop kind:
 *  - single-material textured models (buildings, lamps, …) keep their texture
 *    map and UVs, submeshes merged under that one material;
 *  - multi-material flat-color models (trees, rocks, grandstand) have their
 *    material colors baked into vertex colors (textures — e.g. the billboard's
 *    brand artwork — are dropped) under one flat-shaded material.
 *
 * Baked geometries are ground-centered (min.y = 0, centered on x/z) so callers
 * can place instances by height. Loading never rejects: any prop that fails
 * simply stays missing and DriveGame falls back to procedural scenery.
 */

export type TrackPropKind =
  | "palmA" | "palmB" | "palmC"
  | "pineA" | "pineB" | "pineC" | "pineD"
  | "oak" | "greenTree"
  | "rockA" | "rockB"
  | "mountain"
  | "buildingGlass" | "buildingModern" | "buildingBusiness"
  | "buildingCommercial" | "buildingApartment" | "buildingOffice"
  | "grandstand"
  | "lamp" | "lampOld"
  | "cone" | "barrier" | "billboard";

export interface PreparedTrackProp {
  kind: TrackPropKind;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** Raw bounding-box size (geometry was translated to ground-center origin). */
  size: THREE.Vector3;
  /** +1 when the modeled front faces +Z, -1 when it faces -Z (grandstand/billboard). */
  faceSign: number;
  /** Lamps: head centroid in baked local units (after centering), else null. */
  headOffset: THREE.Vector3 | null;
}

const PROP_URLS: Record<TrackPropKind, string> = {
  // Relative paths: the game is served from arbitrary subpaths.
  palmA: "models/track/palm-a.glb",
  palmB: "models/track/palm-b.glb",
  palmC: "models/track/palm-c.glb",
  pineA: "models/track/pine-a.glb",
  pineB: "models/track/pine-b.glb",
  pineC: "models/track/pine-c.glb",
  pineD: "models/track/pine-d.glb",
  oak: "models/track/oak.glb",
  greenTree: "models/track/green-tree.glb",
  rockA: "models/track/rock-a.glb",
  rockB: "models/track/rock-b.glb",
  mountain: "models/track/mountain.glb",
  buildingGlass: "models/track/building-glass.glb",
  buildingModern: "models/track/building-modern.glb",
  buildingBusiness: "models/track/building-business.glb",
  buildingCommercial: "models/track/building-commercial.glb",
  buildingApartment: "models/track/building-apartment.glb",
  buildingOffice: "models/track/building-office.glb",
  grandstand: "models/track/grandstand.glb",
  lamp: "models/track/lamp.glb",
  lampOld: "models/track/lamp-old.glb",
  cone: "models/track/cone.glb",
  barrier: "models/track/barrier.glb",
  billboard: "models/track/billboard.glb",
};

const props = new Map<TrackPropKind, PreparedTrackProp>();
let loadPromise: Promise<void> | null = null;
let loaded = false;

export function getTrackProp(kind: TrackPropKind): PreparedTrackProp | null {
  return props.get(kind) ?? null;
}

export function areTrackModelsLoaded(): boolean {
  return loaded;
}

/** Kicks off (once) loading of every track prop. Never rejects. */
export function loadTrackModels(): Promise<void> {
  if (!loadPromise) {
    loadPromise = (async () => {
      const loader = new GLTFLoader();
      await Promise.all(
        (Object.keys(PROP_URLS) as TrackPropKind[]).map(async (kind) => {
          try {
            const gltf = await loader.loadAsync(PROP_URLS[kind]);
            props.set(kind, prepareProp(kind, gltf.scene));
          } catch (err) {
            console.warn(`[trackModel] failed to load ${kind} prop`, err);
          }
        })
      );
      loaded = true;
    })();
  }
  return loadPromise;
}

function prepareProp(kind: TrackPropKind, scene: THREE.Group): PreparedTrackProp {
  scene.updateMatrixWorld(true);

  // Shared textures must survive DriveGame's scene disposal (keep flag).
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || (mesh as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "aoMap"] as const) {
        const tex = (mat as unknown as Record<string, unknown>)[key] as THREE.Texture | undefined;
        if (tex) tex.userData.keep = true;
      }
    }
  });

  const { geometry, material } = bakeProp(scene, kind);
  // Cached prop materials are shared across every circuit rebuild; never dispose them on scene swap.
  material.userData.keep = true;

  // Ground-center the baked geometry: origin at ground center, min.y = 0.
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox!;
  const size = bb.getSize(new THREE.Vector3());
  geometry.translate(-(bb.min.x + size.x / 2), -bb.min.y, -(bb.min.z + size.z / 2));
  geometry.userData.keep = true;
  geometry.computeBoundingBox();

  // Facing sign for front-sensitive props (seats/board face direction).
  let faceSign = 1;
  const facePatterns: RegExp[] =
    kind === "grandstand" ? [/red/i] : kind === "billboard" ? [/tankco/i] : [];
  if (facePatterns.length) faceSign = detectFaceSign(scene, facePatterns);

  // Lamp head centroid (top region) in baked local space.
  let headOffset: THREE.Vector3 | null = null;
  if (kind === "lamp" || kind === "lampOld") {
    const pos = geometry.attributes.position;
    const yMin = 0.72 * size.y;
    const c = new THREE.Vector3();
    let n = 0;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) >= yMin) {
        c.x += pos.getX(i);
        c.y += pos.getY(i);
        c.z += pos.getZ(i);
        n++;
      }
    }
    if (n > 0) headOffset = c.multiplyScalar(1 / n);
  }

  return { kind, geometry, material, size, faceSign, headOffset };
}

function detectFaceSign(scene: THREE.Group, patterns: RegExp[]): number {
  const rootBox = new THREE.Box3().setFromObject(scene);
  const center = rootBox.getCenter(new THREE.Vector3());
  for (const pat of patterns) {
    const acc = new THREE.Vector3();
    let hits = 0;
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (mats.some((m) => pat.test(m.name ?? ""))) {
        const b = new THREE.Box3().setFromObject(mesh);
        acc.add(b.getCenter(new THREE.Vector3()));
        hits++;
      }
    });
    if (hits > 0) {
      acc.multiplyScalar(1 / hits);
      const dz = acc.z - center.z;
      if (Math.abs(dz) > 0.01) return Math.sign(dz);
    }
  }
  return 1;
}

function bakeProp(
  scene: THREE.Group,
  _kind: TrackPropKind
): { geometry: THREE.BufferGeometry; material: THREE.Material } {
  const meshes: THREE.Mesh[] = [];
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      if ((mesh as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh)
        throw new Error("skinned prop cannot be baked");
      meshes.push(mesh);
    }
  });
  if (!meshes.length) throw new Error("prop has no meshes");

  // Single shared material with a texture map -> keep texture + UVs.
  let singleMat: THREE.Material | null = null;
  let single = true;
  for (const mesh of meshes) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (singleMat && m !== singleMat) single = false;
      singleMat = m;
    }
  }
  const textured = single && !!singleMat && !!(singleMat as THREE.MeshStandardMaterial).map;

  if (textured && singleMat) {
    const geos = meshes.map((m) => prepGeometry(m, true));
    const merged = mergeGeometries(geos, false);
    if (!merged) throw new Error("texture bake merge failed");
    const mat = singleMat.clone() as THREE.MeshStandardMaterial;
    delete mat.userData.keep;
    mat.flatShading = true;
    mat.needsUpdate = true;
    return { geometry: merged, material: mat };
  }

  // Vertex-color bake: material base colors become the color attribute
  // (any texture artwork — branding etc. — is intentionally dropped).
  const geos = meshes.map((m) => prepGeometry(m, false));
  const merged = mergeGeometries(geos, false);
  if (!merged) throw new Error("vertex bake merge failed");
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0,
    flatShading: true,
  });
  return { geometry: merged, material: mat };
}

function prepGeometry(mesh: THREE.Mesh, keepUv: boolean): THREE.BufferGeometry {
  let geo = mesh.geometry.clone();
  if (geo.index) geo = geo.toNonIndexed();
  geo.applyMatrix4(mesh.matrixWorld);
  const keep = keepUv ? ["position", "normal", "uv"] : ["position", "normal"];
  for (const name of Object.keys(geo.attributes)) {
    if (!keep.includes(name)) delete geo.attributes[name];
  }
  if (!geo.attributes.normal) geo.computeVertexNormals();
  if (!keepUv) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const base = (mats[0] as THREE.MeshStandardMaterial | undefined)?.color ?? new THREE.Color(1, 1, 1);
    const existing = geo.getAttribute("color") as THREE.BufferAttribute | undefined;
    const ex = existing && existing.itemSize === 3 ? existing : null;
    const count = geo.attributes.position.count;
    const cols = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      if (ex) {
        cols[i * 3] = ex.getX(i) * base.r;
        cols[i * 3 + 1] = ex.getY(i) * base.g;
        cols[i * 3 + 2] = ex.getZ(i) * base.b;
      } else {
        cols[i * 3] = base.r;
        cols[i * 3 + 1] = base.g;
        cols[i * 3 + 2] = base.b;
      }
    }
    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  }
  return geo;
}
